import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";

const root = new URL("../../", import.meta.url);
const read = (path) => readFile(new URL(path, root), "utf8");
const plain = (value) => JSON.parse(JSON.stringify(value));

function makeContext(extra = {}) {
  const ctx = {
    clearInterval,
    clearTimeout,
    console,
    performance,
    setImmediate,
    setInterval,
    setTimeout,
    TextDecoder,
    TextEncoder,
    ...extra
  };
  ctx.global = ctx;
  ctx.globalThis = ctx;
  ctx.window = ctx;
  vm.createContext(ctx);
  return ctx;
}

async function loadScripts(ctx, files) {
  const sources = await Promise.all(files.map(read));
  sources.forEach((source, i) => {
    vm.runInContext(source, ctx, { filename: files[i] });
  });
}

async function makeRuntimeContext() {
  const ctx = makeContext();
  await loadScripts(ctx, [
    "signal-runner-node/vendor/skulpt-1.2.0.min.js",
    "signal-runner-node/world-rules.js",
    "signal-runner-node/town-rules.js",
    "signal-runner-node/town-actions/registry.js",
    "signal-runner-node/town-actions/cannon.js",
    "signal-runner-node/python-runtime-core.js"
  ]);
  return ctx;
}

function makeWorld(grid = ["gggggggggg", "gSgggggggg", "gggggggggg", "gggggggggg", "gggggggggg"]) {
  return { grid, start: { x: 1, y: 1 }, startDir: "E", required: 0 };
}

// ---------------------------------------------------------------------------
// 1. Registered actions & currentCannon selection (distance + id tie-break)
// ---------------------------------------------------------------------------
{
  const ctx = await makeRuntimeContext();
  const Actions = ctx.CodeQuestTownActions;
  assert.deepEqual(
    plain(Actions.list()).sort(),
    ["aim", "balloon_in_range", "fire", "has_ammo"]
  );
  assert.equal(Actions.get("aim").sensing, false);
  assert.equal(Actions.get("fire").sensing, false);
  assert.equal(Actions.get("balloon_in_range").sensing, true);
  assert.equal(Actions.get("has_ammo").sensing, true);

  const Runtime = ctx.CodeQuestPythonRuntime;

  // Closest cannon wins even when Nova is not standing on it; tie breaks by lexicographical id ("C10" < "C2")
  const rtTie = Runtime.create({
    Sk: ctx.Sk,
    allowedFunctions: new Set(["move", "aim", "fire", "balloon_in_range", "has_ammo"]),
    town: {
      version: "2.2",
      cannons: [
        { id: "C2", at: { x: 3, y: 1 }, facing: "E", range: 3, ammo: 2 },
        { id: "C10", at: { x: 1, y: 3 }, facing: "E", range: 3, ammo: 5 },
        { id: "C9", at: { x: 8, y: 4 }, facing: "W", range: 4, ammo: 1 }
      ]
    },
    world: makeWorld()
  });

  // Nova starts at (1,1): dist to C2=(3,1) is 2, dist to C10=(1,3) is 2 -> "C10" < "C2"
  const tieRes = await rtTie.compile("has_ammo()\naim(2, 3)\nmove()\naim(4, 1)");
  const ammoEvt = tieRes.events.find((e) => e.type === "town-has_ammo");
  assert.equal(ammoEvt.town.cannonId, "C10");
  assert.equal(ammoEvt.town.ammo, 5);
  assert.equal(ammoEvt.value, true);
  const aim1 = tieRes.events.filter((e) => e.type === "town-aim")[0];
  assert.equal(aim1.town.cannonId, "C10");
  // After move() East, Nova is at (2,1): dist to C2=(3,1) is 1, dist to C10=(1,3) is 3 -> C2 wins
  const aim2 = tieRes.events.filter((e) => e.type === "town-aim")[1];
  assert.equal(aim2.town.cannonId, "C2");

  // No cannons on map -> ctx.fail("no-cannon")
  const rtNoCannon = Runtime.create({
    Sk: ctx.Sk,
    allowedFunctions: new Set(["aim", "fire", "balloon_in_range", "has_ammo"]),
    town: { version: "2.2", cannons: [] },
    world: makeWorld()
  });
  let noCannonErr = null;
  try {
    await rtNoCannon.compile("has_ammo()");
  } catch (err) {
    noCannonErr = err;
  }
  assert.ok(noCannonErr);
  assert.equal(noCannonErr.partialEvents.at(-1).failure, "no-cannon");
  assert.match(noCannonErr.partialEvents.at(-1).message, /没有可用炮塔/);
}

// ---------------------------------------------------------------------------
// 2. aim() normal, out-of-range, out-of-bounds, and pre-run syntax check
// ---------------------------------------------------------------------------
{
  const ctx = await makeRuntimeContext();
  const Runtime = ctx.CodeQuestPythonRuntime;
  const rt = Runtime.create({
    Sk: ctx.Sk,
    allowedFunctions: new Set(["aim", "fire"]),
    town: {
      version: "2.2",
      cannons: [{ id: "C1", at: { x: 2, y: 3 }, facing: "E", range: 2, ammo: 2 }]
    },
    world: makeWorld(["ggggg", "gSggg", "ggggg", "ggggg", "ggggg"])
  });

  // Out of range (manhattan distance 3 > range 2) fails without advancing tick
  let rangeErr = null;
  try {
    await rt.compile("aim(5, 3)");
  } catch (err) {
    rangeErr = err;
  }
  assert.ok(rangeErr);
  assert.equal(rangeErr.partialState.ticks, 0);
  assert.equal(rangeErr.partialEvents.at(-1).failure, "out-of-range");
  assert.match(rangeErr.partialEvents.at(-1).message, /太远了，炮弹打不到/);
  assert.equal(rangeErr.partialState.town.lastFailure.code, "out-of-range");

  // Within range (dist 2 <= 2) but outside 5x5 grid fails
  let boundsErr = null;
  try {
    await rt.compile("aim(2, 5)");
  } catch (err) {
    boundsErr = err;
  }
  assert.ok(boundsErr);
  assert.equal(boundsErr.partialState.ticks, 0);
  assert.equal(boundsErr.partialEvents.at(-1).failure, "out-of-bounds");

  // Negative coordinate rejected before execution
  await assert.rejects(() => rt.compile("aim(-1, 2)"), (err) => err.category === "syntax");

  // Valid aim advances tick by 1
  const okRes = await rt.compile("aim(4, 3)");
  assert.equal(okRes.finalState.ticks, 1);
  assert.deepEqual(plain(okRes.finalState.town.cannons[0].aim), { x: 4, y: 3 });
}

// ---------------------------------------------------------------------------
// 3. fire() without args: hit, miss (still spends ammo), no-aim, no-ammo
// ---------------------------------------------------------------------------
{
  const ctx = await makeRuntimeContext();
  const Runtime = ctx.CodeQuestPythonRuntime;
  const baseTown = {
    version: "2.2",
    cannons: [{ id: "C1", at: { x: 1, y: 1 }, facing: "E", range: 4, ammo: 2 }],
    balloons: [
      { id: "B1", path: [{ x: 3, y: 1 }, { x: 2, y: 1 }], spawnTick: 0 }
    ],
    gate: { at: { x: 2, y: 1 }, hp: 2 }
  };
  const rt = Runtime.create({
    Sk: ctx.Sk,
    allowedFunctions: new Set(["aim", "fire"]),
    town: baseTown,
    world: makeWorld()
  });

  // Unaimed fire() stops with no-aim and does not spend ammo or tick
  let noAimErr = null;
  try {
    await rt.compile("fire()");
  } catch (err) {
    noAimErr = err;
  }
  assert.ok(noAimErr);
  assert.equal(noAimErr.partialState.ticks, 0);
  assert.equal(noAimErr.partialEvents.at(-1).failure, "no-aim");
  assert.match(noAimErr.partialEvents.at(-1).message, /还没瞄准/);
  assert.equal(noAimErr.partialState.town.cannons[0].ammo, 2);

  // Misses when balloon already moved away, still spends 1 ammo and advances tick; then runs out of ammo on 3rd shot
  // Tick 1: aim(3,1) -> B1 moves from (3,1) to (2,1) hitting gate!
  // Tick 2: fire() at (3,1) -> misses! ammo 2 -> 1
  // Tick 3: fire() at (3,1) -> misses! ammo 1 -> 0
  // Tick 4 attempt: fire() -> no-ammo failure without advancing tick
  let noAmmoErr = null;
  try {
    await rt.compile("aim(3, 1)\nfire()\nfire()\nfire()");
  } catch (err) {
    noAmmoErr = err;
  }
  assert.ok(noAmmoErr);
  assert.equal(noAmmoErr.partialState.ticks, 3);
  const fireEvents = noAmmoErr.partialEvents.filter((e) => e.type === "town-fire");
  assert.equal(fireEvents.length, 3);
  assert.equal(fireEvents[0].hit, false);
  assert.equal(fireEvents[0].town.ammo, 1);
  assert.equal(fireEvents[1].hit, false);
  assert.equal(fireEvents[1].town.ammo, 0);
  assert.equal(fireEvents[2].failure, "no-ammo");
  assert.match(fireEvents[2].message, /炮弹用完了/);

  // Re-running compile() resets state cleanly (ammo restored to 2, gate.hp restored to 2)
  const resetCheck = await rt.compile("aim(2, 1)\nfire()");
  assert.equal(resetCheck.finalState.ticks, 2);
  assert.equal(resetCheck.finalState.town.cannons[0].ammo, 1);
  assert.equal(resetCheck.finalState.town.gate.hp, 1, "B1 hit gate on tick 1 before tick 2 fire()");
}

// ---------------------------------------------------------------------------
// 4. fire(power) across all 4 facings, power=0, power=8 boundary, invalid args
// ---------------------------------------------------------------------------
{
  const ctx = await makeRuntimeContext();
  const Runtime = ctx.CodeQuestPythonRuntime;

  const grid10 = [
    "gggggggggg",
    "gSgggggggg",
    "gggggggggg",
    "gggggggggg",
    "gggggggggg",
    "gggggggggg",
    "gggggggggg",
    "gggggggggg",
    "gggggggggg",
    "gggggggggg"
  ];

  for (const [facing, vx, vy, power] of [
    ["E", 1, 0, 8],
    ["W", -1, 0, 2],
    ["N", 0, -1, 3],
    ["S", 0, 1, 0]
  ]) {
    const at = { x: 1, y: 4 };
    const target = { x: at.x + vx * power, y: at.y + vy * power };
    if (facing === "W") {
      at.x = 4;
      target.x = 4 + vx * power;
    }
    const rt = Runtime.create({
      Sk: ctx.Sk,
      allowedFunctions: new Set(["fire"]),
      town: {
        version: "2.2",
        cannons: [{ id: "C1", at, facing, range: 3, ammo: 2 }],
        balloons: [{ id: "B1", path: [target], spawnTick: 0 }]
      },
      world: makeWorld(grid10)
    });

    const res = await rt.compile(`fire(${power})`);
    const evt = res.events.find((e) => e.type === "town-fire");
    assert.equal(evt.hit, true, `fire(${power}) facing ${facing} should hit`);
    assert.deepEqual(plain(evt.shot.to), target);
    assert.equal(evt.shot.power, power);
    assert.deepEqual(plain(res.finalState.town.cannons[0].aim), target);
    assert.equal(res.finalState.town.poppedCount, 1);
    const popped = res.finalState.town.balloons[0];
    assert.equal(popped.status, "popped");
    assert.equal(popped.poppedAtTick, evt.tick);
  }

  // Pre-run and runtime validation of power range (<0, >8, non-int)
  const rtVal = Runtime.create({
    Sk: ctx.Sk,
    allowedFunctions: new Set(["fire"]),
    town: {
      version: "2.2",
      cannons: [{ id: "C1", at: { x: 1, y: 1 }, facing: "E", range: 3, ammo: 3 }]
    },
    world: makeWorld(grid10)
  });
  await assert.rejects(() => rtVal.compile("fire(-1)"), (err) => err.category === "syntax");
  await assert.rejects(() => rtVal.compile("fire(9)"), (err) => err.category === "syntax");
  await assert.rejects(() => rtVal.compile("fire(2.5)"), (err) => err.category === "syntax");
  await assert.rejects(() => rtVal.compile("p = 9\nfire(p)"), /不能大于 8/);
}

// ---------------------------------------------------------------------------
// 5. Same-tick hit-before-move, balloon_in_range() sensing/auto-aim, has_ammo(), ammoDrops
// ---------------------------------------------------------------------------
{
  const ctx = await makeRuntimeContext();
  const Runtime = ctx.CodeQuestPythonRuntime;

  // Lesson-14 style defense:
  // Tick 0: B1 at (3,1) heading to gate (2,1). B2 pending until tick 2 at (4,1) -> (3,1) -> (2,1).
  // C1 at (1,1), range 2, ammo 1 initially, ammoDrop +1 at tick 2.
  const rt = Runtime.create({
    Sk: ctx.Sk,
    allowedFunctions: new Set(["wait", "aim", "fire", "balloon_in_range", "has_ammo"]),
    languageFeatures: ["if-else"],
    town: {
      version: "2.2",
      cannons: [{ id: "C1", at: { x: 1, y: 1 }, facing: "E", range: 2, ammo: 1 }],
      balloons: [
        { id: "B1", path: [{ x: 3, y: 1 }, { x: 2, y: 1 }], spawnTick: 0 },
        { id: "B2", path: [{ x: 4, y: 1 }, { x: 3, y: 1 }, { x: 2, y: 1 }], spawnTick: 2 }
      ],
      ammoDrops: [{ tick: 2, cannon: "C1", amount: 1 }],
      gate: { at: { x: 2, y: 1 }, hp: 2 }
    },
    world: makeWorld()
  });

  const code = [
    "r0 = balloon_in_range()",
    "a0 = has_ammo()",
    "if r0 and a0:",
    "    fire()",
    "r1 = balloon_in_range()",
    "a1 = has_ammo()",
    "wait()",
    "a2 = has_ammo()",
    "r2 = balloon_in_range()",
    "wait()",
    "r3 = balloon_in_range()",
    "if r3 and a2:",
    "    fire()"
  ].join("\n");

  const res = await rt.compile(code);
  const vars = res.finalState.variables;

  // r0 & a0 read at tick 0 -> True, True without advancing tick
  assert.equal(vars.r0, true);
  assert.equal(vars.a0, true);
  const firstSense = res.events.find((e) => e.type === "town-balloon_in_range");
  assert.equal(firstSense.tick, 0);
  assert.equal(firstSense.sensing, true);
  assert.deepEqual(plain(firstSense.town.aim), { x: 3, y: 1 });

  // fire() at tick 0->1 hits B1 BEFORE B1 advances into gate at (2,1)
  const firstFire = res.events.find((e) => e.type === "town-fire");
  assert.equal(firstFire.tick, 1);
  assert.equal(firstFire.hit, true);
  assert.equal(firstFire.town.balloonId, "B1");
  assert.equal(res.finalState.town.gate.hp, 2, "B1 was popped before advanceTick could move it to gate");
  // Popped balloon object stays in balloons array for 3D pop burst rendering
  assert.equal(res.finalState.town.balloons[0].status, "popped");
  assert.equal(res.finalState.town.balloons[0].poppedAtTick, 1);

  // At tick 1: B2 is still pending (spawnTick=2), so r1=False, a1=False (ammo=0), ticks still 1
  assert.equal(vars.r1, false);
  assert.equal(vars.a1, false);

  // wait() advances tick 1->2: ammoDrop delivers +1 -> a2=True! B2 spawns at (4,1), dist=3 > range=2 -> r2=False
  assert.equal(vars.a2, true);
  assert.equal(vars.r2, false);

  // wait() advances tick 2->3: B2 moves (4,1)->(3,1), now dist=2 <= range=2 -> r3=True, and fire() pops B2!
  assert.equal(vars.r3, true);
  assert.equal(res.finalState.town.poppedCount, 2);
  assert.equal(res.finalState.town.gate.hp, 2);

  // Tie-break in balloon_in_range: nearest distance, then largest stepIndex, then smallest id
  const rtNearest = Runtime.create({
    Sk: ctx.Sk,
    allowedFunctions: new Set(["wait", "balloon_in_range"]),
    town: {
      version: "2.2",
      cannons: [{ id: "C1", at: { x: 2, y: 2 }, facing: "E", range: 3, ammo: 1 }],
      balloons: [
        { id: "B_slow", path: [{ x: 4, y: 2 }, { x: 3, y: 2 }, { x: 2, y: 2 }], spawnTick: 0 },
        { id: "B_fast", path: [{ x: 3, y: 1 }, { x: 3, y: 2 }, { x: 2, y: 2 }], spawnTick: 0 },
        { id: "B_far", path: [{ x: 5, y: 2 }, { x: 4, y: 2 }, { x: 3, y: 2 }], spawnTick: 0 }
      ]
    },
    world: makeWorld()
  });
  // After wait() (tick 1): B_slow moved to (3,2) [dist 1, stepIndex 1], B_fast moved to (3,2) [dist 1, stepIndex 1], B_far at (4,2) [dist 2]
  const nearRes = await rtNearest.compile("wait()\nballoon_in_range()");
  const nearEvt = nearRes.events.find((e) => e.type === "town-balloon_in_range");
  assert.equal(nearEvt.value, true);
  assert.equal(nearEvt.town.balloonId, "B_fast", "equal dist and stepIndex breaks tie by id lexicographical order");

  // Also verify equal distance breaks tie by larger stepIndex first
  const rtStepTie = Runtime.create({
    Sk: ctx.Sk,
    allowedFunctions: new Set(["wait", "balloon_in_range"]),
    town: {
      version: "2.2",
      cannons: [{ id: "C1", at: { x: 2, y: 2 }, facing: "E", range: 3, ammo: 1 }],
      balloons: [
        { id: "A_new", path: [{ x: 3, y: 2 }, { x: 3, y: 3 }], spawnTick: 1 },
        { id: "Z_progressed", path: [{ x: 4, y: 2 }, { x: 3, y: 2 }, { x: 2, y: 2 }], spawnTick: 0 }
      ]
    },
    world: makeWorld()
  });
  const stepTieRes = await rtStepTie.compile("wait()\nballoon_in_range()");
  const stepTieEvt = stepTieRes.events.find((e) => e.type === "town-balloon_in_range");
  assert.equal(stepTieEvt.value, true);
  assert.equal(stepTieEvt.town.balloonId, "Z_progressed", "equal dist picks larger stepIndex before id");
}

// ---------------------------------------------------------------------------
// 6. 3D props: cannon-live & balloon (gate + pending/active/popped/reached-gate)
// ---------------------------------------------------------------------------
{
  function createTrackingThree() {
    const counts = { materials: 0, geometries: 0 };
    function Vec3(x = 0, y = 0, z = 0) {
      return {
        x, y, z,
        set(nx, ny, nz) { this.x = nx; this.y = ny; this.z = nz; return this; },
        setScalar(s) { this.x = s; this.y = s; this.z = s; return this; }
      };
    }
    class MockNode {
      constructor() {
        this.children = [];
        this.position = Vec3();
        this.rotation = Vec3();
        this.scale = Vec3(1, 1, 1);
        this.userData = {};
        this.visible = true;
      }
      add(child) { this.children.push(child); }
      traverse(fn) {
        fn(this);
        this.children.forEach((c) => c.traverse?.(fn));
      }
    }
    class MockGeo {
      constructor() { counts.geometries += 1; }
      translate() { return this; }
      rotateX() { return this; }
      rotateY() { return this; }
      rotateZ() { return this; }
      computeVertexNormals() { return this; }
    }
    class MockMat {
      constructor(opts = {}) {
        counts.materials += 1;
        this.opts = opts;
      }
    }
    class MockShape {
      moveTo() {}
      lineTo() {}
      quadraticCurveTo() {}
      closePath() {}
    }
    const THREE = {
      Group: class extends MockNode {},
      Mesh: class extends MockNode {
        constructor(geo, mat) {
          super();
          this.isMesh = true;
          this.geometry = geo;
          this.material = mat;
        }
      },
      Sprite: class extends MockNode {
        constructor(mat) {
          super();
          this.isSprite = true;
          this.material = mat;
        }
      },
      MeshStandardMaterial: MockMat,
      MeshPhysicalMaterial: MockMat,
      MeshBasicMaterial: MockMat,
      TorusGeometry: MockGeo,
      CylinderGeometry: MockGeo,
      SphereGeometry: MockGeo,
      BoxGeometry: MockGeo,
      ExtrudeGeometry: MockGeo,
      Shape: MockShape
    };
    return { THREE, counts };
  }

  const { THREE, counts } = createTrackingThree();
  const propCtx = makeContext({ THREE });
  await loadScripts(propCtx, [
    "signal-runner-node/world-props/registry.js",
    "signal-runner-node/world-props/cannon-live.js",
    "signal-runner-node/world-props/balloon.js"
  ]);

  const sharedMats = {
    stone: { id: "stone" },
    stoneDark: { id: "stoneDark" },
    roofBlue: { id: "roofBlue" },
    roofOrange: { id: "roofOrange" },
    cannon: { id: "cannon" },
    cannonDark: { id: "cannonDark" },
    wood: { id: "wood" },
    woodDark: { id: "woodDark" },
    crate: { id: "crate" },
    catEye: { id: "catEye" }
  };
  const sharedGeos = {
    box: { id: "box" },
    cylinder: { id: "cylinder" },
    disc: { id: "disc" },
    ball: { id: "ball" },
    pineCone: { id: "pineCone" },
    catEye: { id: "catEye" }
  };

  function makeBuildCtx(ambients, labels) {
    return {
      THREE,
      materials: sharedMats,
      geometry: sharedGeos,
      part(group, geo, material, scale, position, rotation = [0, 0, 0], shadow = true) {
        const m = new THREE.Mesh(geo, material);
        m.scale.set(...scale);
        m.position.set(...position);
        m.rotation.set(...rotation);
        m.castShadow = shadow;
        group.add(m);
        return m;
      },
      addAmbient(obj, fn) { ambients.push({ obj, fn }); },
      makeLabel(text) { labels.push(text); return { label: text }; },
      spacing: 0.78,
      terrainLift: (pt) => (pt.x === 4 ? 0.3 : 0),
      headingFor: (dxOrDir, dy = 0) => (
        typeof dxOrDir === "string"
          ? ({ N: Math.PI / 2, E: 0, S: -Math.PI / 2, W: Math.PI }[dxOrDir] ?? 0)
          : Math.atan2(-dy, dxOrDir)
      )
    };
  }

  const Props = propCtx.CodeQuestWorldProps;

  // Test cannon-live: ammo=0, ammo=3, ammo=7 (>5 label), aim reticle with facing="S" + terrain lift, fire arc
  {
    const ambients0 = [];
    const labels0 = [];
    const obj0 = Props.build(
      "cannon-live",
      makeBuildCtx(ambients0, labels0),
      { kind: "cannon-live", facing: "S", cannon: { id: "C1", at: { x: 1, y: 1 }, facing: "S", ammo: 0, aim: null } },
      {}
    );
    assert.ok(obj0);
    assert.equal(labels0.length, 0);

    const matCountAfterFirst = counts.materials;
    const geoCountAfterFirst = counts.geometries;

    const ambients7 = [];
    const labels7 = [];
    const fireEvent = {
      type: "town-fire",
      tick: 1,
      shot: { cannonId: "C1", from: { x: 1, y: 1 }, to: { x: 4, y: 2 }, power: null, hit: true },
      town: { cannonId: "C1", ammo: 7, target: { x: 4, y: 2 }, hit: true, balloonId: "B1" }
    };
    const obj7 = Props.build(
      "cannon-live",
      makeBuildCtx(ambients7, labels7),
      {
        kind: "cannon-live",
        facing: "S",
        cannon: { id: "C1", at: { x: 1, y: 1 }, facing: "S", ammo: 7, aim: { x: 4, y: 2 } },
        event: fireEvent
      },
      { event: fireEvent }
    );
    assert.ok(obj7);
    assert.deepEqual(labels7, ["×7"], "ammo > 5 must show quantity label");
    assert.equal(counts.materials, matCountAfterFirst, "cannon-live must reuse cached materials");
    assert.equal(counts.geometries, geoCountAfterFirst, "cannon-live must reuse cached geometries");
    // Verify worldAligned group cancels facing="S" rotation (-pi/2 -> +pi/2)
    const worldAligned = obj7.children.find((c) => Math.abs(c.rotation.y - Math.PI / 2) < 1e-6);
    assert.ok(worldAligned, "worldAligned group must counter-rotate facing='S'");
    // Aim reticle and firing projectile both register ambient callbacks and run cleanly
    assert.ok(ambients7.length >= 2);
    ambients7.forEach(({ obj, fn }) => {
      fn(obj, { x: obj.position.x, y: obj.position.y, z: obj.position.z, ry: obj.rotation.y }, 1.0);
      fn(obj, { x: obj.position.x, y: obj.position.y, z: obj.position.z, ry: obj.rotation.y }, 1.25);
    });
  }

  // Test balloon: gate (full/partial/hit), pending, active, popped (this tick vs old tick), reached-gate
  {
    const ambientsGate = [];
    const labelsGate = [];
    const gateHitEvent = {
      tick: 2,
      worldEvents: [{ type: "town-gate-hit", tick: 2, balloonId: "B1", hp: 1 }]
    };
    const gateObj = Props.build(
      "balloon",
      makeBuildCtx(ambientsGate, labelsGate),
      {
        kind: "balloon",
        isGate: true,
        facing: "W",
        gate: { at: { x: 2, y: 1 }, hp: 1, maxHp: 3 },
        event: gateHitEvent
      },
      { event: gateHitEvent }
    );
    assert.ok(gateObj);
    assert.equal(sharedMats.stone.id, "stone", "must not mutate shared ctx.materials on gate hit");
    assert.ok(ambientsGate.length >= 1, "gate hit registers shake ambient");
    ambientsGate.forEach(({ obj, fn }) => {
      fn(obj, { x: 0, y: 0, z: 0, ry: 0 }, 10.0);
      fn(obj, { x: 0, y: 0, z: 0, ry: 0 }, 10.2);
      fn(obj, { x: 0, y: 0, z: 0, ry: 0 }, 10.8);
    });

    const matCountAfterGate = counts.materials;
    const geoCountAfterGate = counts.geometries;

    // Pending balloon shows T2 label and future path dots
    const ambPend = [];
    const labelsPend = [];
    const pendingObj = Props.build(
      "balloon",
      makeBuildCtx(ambPend, labelsPend),
      {
        kind: "balloon",
        at: { x: 5, y: 1 },
        balloon: {
          id: "B_pend",
          status: "pending",
          spawnTick: 2,
          stepIndex: -1,
          at: null,
          path: [{ x: 5, y: 1 }, { x: 4, y: 1 }, { x: 3, y: 1 }]
        }
      },
      {}
    );
    assert.ok(pendingObj);
    assert.deepEqual(labelsPend, ["T2"]);

    // Active balloon draws cute body + bobbing ambient
    const ambActive = [];
    const activeObj = Props.build(
      "balloon",
      makeBuildCtx(ambActive, []),
      {
        kind: "balloon",
        at: { x: 4, y: 1 },
        balloon: {
          id: "B_act",
          status: "active",
          spawnTick: 0,
          stepIndex: 0,
          at: { x: 4, y: 1 },
          path: [{ x: 4, y: 1 }, { x: 3, y: 1 }, { x: 2, y: 1 }]
        }
      },
      {}
    );
    assert.ok(activeObj);
    assert.ok(ambActive.length >= 1);
    ambActive.forEach(({ obj, fn }) => fn(obj, { x: 0, y: obj.position.y, z: 0, ry: 0 }, 1.5));

    // Popped on current tick renders burst and hides after 0.4s
    const ambPop = [];
    const popEvent = { type: "town-fire", tick: 1, town: { balloonId: "B_pop" } };
    const popObj = Props.build(
      "balloon",
      makeBuildCtx(ambPop, []),
      {
        kind: "balloon",
        at: { x: 3, y: 1 },
        balloon: {
          id: "B_pop",
          status: "popped",
          poppedAtTick: 1,
          at: { x: 3, y: 1 },
          path: [{ x: 3, y: 1 }]
        },
        event: popEvent
      },
      { event: popEvent }
    );
    assert.ok(popObj);
    assert.equal(ambPop.length, 1);
    ambPop[0].fn(ambPop[0].obj, { x: 0, y: 0.29, z: 0, ry: 0 }, 5.0);
    assert.equal(ambPop[0].obj.visible, true);
    ambPop[0].fn(ambPop[0].obj, { x: 0, y: 0.29, z: 0, ry: 0 }, 5.25);
    assert.equal(ambPop[0].obj.visible, true);
    ambPop[0].fn(ambPop[0].obj, { x: 0, y: 0.29, z: 0, ry: 0 }, 5.45);
    assert.equal(ambPop[0].obj.visible, false, "popped burst hides after 0.4s");

    // Popped on an earlier tick returns null
    const stalePop = Props.build(
      "balloon",
      makeBuildCtx([], []),
      {
        kind: "balloon",
        at: { x: 3, y: 1 },
        balloon: { id: "B_pop", status: "popped", poppedAtTick: 1, at: { x: 3, y: 1 }, path: [{ x: 3, y: 1 }] },
        event: { type: "wait", tick: 2 }
      },
      { event: { type: "wait", tick: 2 } }
    );
    assert.equal(stalePop, null);

    // Reached-gate returns null
    const reachedObj = Props.build(
      "balloon",
      makeBuildCtx([], []),
      {
        kind: "balloon",
        at: { x: 2, y: 1 },
        balloon: { id: "B_done", status: "reached-gate", at: { x: 2, y: 1 }, path: [{ x: 2, y: 1 }] }
      },
      {}
    );
    assert.equal(reachedObj, null);

    assert.equal(counts.materials, matCountAfterGate, "balloon must reuse cached materials");
    assert.equal(counts.geometries, geoCountAfterGate, "balloon must reuse cached geometries");
  }
}

console.log("action-cannon: all cannon actions and 3D prop tests passed.");
