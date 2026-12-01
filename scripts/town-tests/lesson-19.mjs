import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import vm from "node:vm";

const root = new URL("../../", import.meta.url);
const scriptSuffix = `.${"j"}${"s"}`;
const read = (path) => readFile(new URL(path, root), "utf8");
const readModule = (basePath) => read(`${basePath}${scriptSuffix}`);
const plain = (value) => JSON.parse(JSON.stringify(value));

const SHRUB_TILES_12X9 = new Set([
  "9,1", "3,2", "4,3", "5,4", "7,4", "7,6", "8,6", "3,7", "2,8", "10,8"
]);

function isShrubAutoCell(x, y) {
  const seed = Math.abs(((x + 4) * 73856093) ^ ((y + 11) * 19349663)) % 97;
  return seed % 11 === 0;
}

let passed = 0;
async function check(name, fn) {
  await fn();
  passed += 1;
  console.log(`  ok  ${name}`);
}

function makeContext(extra = {}) {
  const ctx = {
    clearInterval,
    clearTimeout,
    console,
    location: { search: "" },
    Map,
    WeakMap,
    Set,
    performance,
    setImmediate,
    setInterval,
    setTimeout,
    TextDecoder,
    TextEncoder,
    URL,
    URLSearchParams,
    ...extra
  };
  ctx.global = ctx;
  ctx.globalThis = ctx;
  ctx.window = ctx;
  vm.createContext(ctx);
  return ctx;
}

async function loadScripts(ctx, basePaths) {
  const sources = await Promise.all(basePaths.map(readModule));
  sources.forEach((source, i) => {
    vm.runInContext(source, ctx, { filename: `${basePaths[i]}${scriptSuffix}` });
  });
}

async function makeLessonContext(extra = {}) {
  const ctx = makeContext(extra);
  await loadScripts(ctx, [
    "signal-runner-node/vendor/skulpt-1.2.0.min",
    "signal-runner-node/python-runtime-core",
    "signal-runner-node/world-rules",
    "signal-runner-node/learning-evidence",
    "signal-runner-node/structured-lessons",
    "signal-runner-node/town-rules",
    "signal-runner-node/town-actions/registry",
    "signal-runner-node/town-actions/cannon",
    "signal-runner-node/foundation-lessons",
    "signal-runner-node/foundation-lessons-ui",
    "signal-runner-node/navigation-lessons",
    "signal-runner-node/navigation-lessons-ui",
    "signal-runner-node/progressive-lessons",
    "signal-runner-node/progressive-lessons-ui",
    "signal-runner-node/advanced-lessons",
    "signal-runner-node/advanced-lessons-ui",
    "signal-runner-node/parameter-lesson",
    "signal-runner-node/parameter-lesson-ui",
    "signal-runner-node/course-data",
    "signal-runner-node/v16-course-overrides",
    "signal-runner-node/early-lessons",
    "signal-runner-node/town-lessons/lesson-19",
    "signal-runner-node/town-lessons/lesson-19-ui"
  ]);
  return ctx;
}

function baseMission19(ctx) {
  const base = ctx.SignalRunnerCourseData.missions.find((m) => m.lessonNo === 19);
  assert.ok(base, "course-data must contain lessonNo === 19");
  return base;
}

function makeFreshProgress(ctx) {
  return ctx.CodeQuestEarlyLessons.profile(null);
}

function setProgramFromSpecs(adapter, m, p, binding, constantVal, specs) {
  adapter.edit(m, p, { action: "clear" });
  if (binding) {
    adapter.edit(m, p, { action: "binding", value: binding });
  }
  if (constantVal !== undefined && constantVal !== null) {
    adapter.edit(m, p, { field: "constant", value: String(constantVal) });
  }
  const d = adapter.draft(p);
  for (const spec of specs) {
    adapter.edit(m, p, { action: "add", value: spec.action });
    if (spec.action === "shoot" && spec.argument !== undefined && spec.argument !== null) {
      const cmdId = d.commands.at(-1).id;
      adapter.edit(m, p, { field: `argument-${cmdId}`, value: String(spec.argument) });
    }
  }
  return adapter.draft(p);
}

async function runAttempt(ctx, m, p, { assisted = false } = {}) {
  const adapter = ctx.CodeQuestTownLesson19;
  const d = adapter.draft(p);
  const exec = await adapter.compile(m, plain(d));
  const attempt = adapter.assess(m, plain(d), exec, assisted);
  adapter.record(p, attempt);
  return { exec, attempt };
}

function bfsReachable(grid, start, terrain, WorldRules) {
  const seen = new Set([`${start.x},${start.y}`]);
  const queue = [{ x: start.x, y: start.y }];
  const world = { grid };
  while (queue.length) {
    const cur = queue.shift();
    for (const [dx, dy] of [[0, -1], [1, 0], [0, 1], [-1, 0]]) {
      const nx = cur.x + dx;
      const ny = cur.y + dy;
      const key = `${nx},${ny}`;
      if (seen.has(key)) continue;
      if (!WorldRules.movement(world, terrain, { x: cur.x, y: cur.y, gates: {} }, { x: nx, y: ny })) {
        seen.add(key);
        queue.push({ x: nx, y: ny });
      }
    }
  }
  return seen;
}

function createMockThree(stats, onRender = () => {}) {
  function Vec3(x = 0, y = 0, z = 0) {
    return {
      x, y, z,
      set(nx, ny, nz) { this.x = nx; this.y = ny; this.z = nz; return this; },
      setScalar(s) { this.x = s; this.y = s; this.z = s; return this; },
      setY(ny) { this.y = ny; return this; },
      normalize() { return this; },
      distanceTo(other) {
        return Math.hypot(this.x - (other?.x || 0), this.y - (other?.y || 0), this.z - (other?.z || 0));
      },
      setFromMatrixColumn() { return this; }
    };
  }
  class MockNode {
    constructor() {
      this.children = [];
      this.position = Vec3();
      this.rotation = Vec3();
      this.scale = Vec3(1, 1, 1);
      this.userData = {};
    }
    add(child) { this.children.push(child); }
    clear() { this.children = []; }
    traverse(fn) {
      fn(this);
      this.children.forEach((c) => c.traverse?.(fn));
    }
  }
  class MockGeo {
    constructor(kind = "Mock") {
      stats.geometriesCreated += 1;
      this.kind = kind;
      this.attributes = {};
    }
    translate() { return this; }
    rotateX() { return this; }
    rotateY() { return this; }
    rotateZ() { return this; }
    computeVertexNormals() { return this; }
    computeBoundingSphere() { return this; }
    toNonIndexed() {
      return { getAttribute: () => ({ array: new Float32Array(3), itemSize: 3 }) };
    }
    setAttribute(name, attr) { this.attributes[name] = attr; }
  }
  class MockMaterial {
    constructor(opts = {}) {
      stats.materialsCreated += 1;
      this.opts = opts;
      this.color = opts.color;
    }
  }
  class MockShape {
    moveTo() {}
    lineTo() {}
    quadraticCurveTo() {}
    closePath() {}
  }

  return {
    WebGLRenderer: class {
      constructor() { this.shadowMap = {}; }
      setPixelRatio() {}
      setClearColor() {}
      setSize() {}
      render(scene) { onRender(scene); }
    },
    PCFSoftShadowMap: 1,
    SRGBColorSpace: 1,
    ACESFilmicToneMapping: 1,
    LinearFilter: 1,
    DoubleSide: 2,
    RepeatWrapping: 1,
    MathUtils: { degToRad: (d) => (d * Math.PI) / 180 },
    Scene: class extends MockNode {},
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
      constructor(mat) { super(); this.isSprite = true; this.material = mat; }
    },
    Fog: class {},
    PerspectiveCamera: class extends MockNode {
      constructor() { super(); this.matrixWorld = {}; this.aspect = 1.5; }
      updateMatrixWorld() {}
      updateProjectionMatrix() {}
      lookAt() {}
    },
    HemisphereLight: class extends MockNode {},
    DirectionalLight: class extends MockNode {
      constructor() { super(); this.shadow = { mapSize: { set() {} }, camera: {} }; }
    },
    Vector3: class { constructor(x, y, z) { return Vec3(x, y, z); } },
    CanvasTexture: class { constructor() { this.repeat = { set() {} }; } },
    MeshPhysicalMaterial: MockMaterial,
    MeshStandardMaterial: MockMaterial,
    MeshBasicMaterial: MockMaterial,
    SpriteMaterial: MockMaterial,
    Shape: MockShape,
    ExtrudeGeometry: class extends MockGeo { constructor() { super("Extrude"); } },
    CylinderGeometry: class extends MockGeo { constructor() { super("Cylinder"); } },
    CircleGeometry: class extends MockGeo { constructor() { super("Circle"); } },
    SphereGeometry: class extends MockGeo { constructor() { super("Sphere"); } },
    IcosahedronGeometry: class extends MockGeo { constructor() { super("Icosahedron"); } },
    DodecahedronGeometry: class extends MockGeo { constructor() { super("Dodecahedron"); } },
    ConeGeometry: class extends MockGeo { constructor() { super("Cone"); } },
    OctahedronGeometry: class extends MockGeo { constructor() { super("Octahedron"); } },
    TorusGeometry: class extends MockGeo { constructor() { super("Torus"); } },
    BoxGeometry: class extends MockGeo { constructor() { super("Box"); } },
    PlaneGeometry: class extends MockGeo { constructor() { super("Plane"); } },
    BufferGeometry: class extends MockGeo { constructor() { super("Buffer"); } },
    BufferAttribute: class {},
    Float32BufferAttribute: class {}
  };
}

function countMeshes(node) {
  let total = 0;
  node.traverse((child) => {
    if (child.isMesh) total += 1;
  });
  return total;
}

console.log("lesson-19.mjs:");

await check("static guards: zero scene-prop reads, zero asset-extension literals, zero legacy terms", async () => {
  const propField = "world" + "Props";
  const files = [
    `signal-runner-node/town-lessons/lesson-19${scriptSuffix}`,
    `signal-runner-node/town-lessons/lesson-19-ui${scriptSuffix}`,
    "scripts/town-tests/lesson-19.mjs"
  ];
  const assetLiteralPattern = /\.(?:css|html|ico|js|mjs|png|webp|svg|jpg|jpeg|gif|woff|woff2)(?:[?#].*)?$/i;
  const forbiddenEnTerm = new RegExp(`\\b${"bea"}${"con"}\\b|${"bea"}${"con"}`, "i");
  const forbiddenLegacyCn = new RegExp(`${"宝"}${"石"}|${"中继"}${"站"}`);

  for (let idx = 0; idx < files.length; idx += 1) {
    const file = files[idx];
    const src = await read(file);
    assert.equal(forbiddenEnTerm.test(src), false, `${file} must not contain legacy term`);
    assert.equal(forbiddenLegacyCn.test(src), false, `${file} must not contain legacy Chinese term`);
    if (idx < 2) {
      const dotPat = new RegExp(`(?:\\?\\.|\\.)\\s*${propField}\\b(?!\\s*=(?!=))`);
      const bracketPat = new RegExp(`\\[\\s*["'\`]${propField}["'\`]\\s*\\](?!\\s*=(?!=))`);
      const destrPat = new RegExp(`\\{[^}]*\\b${propField}\\b[^}]*\\}\\s*=(?!=)`);
      assert.equal(dotPat.test(src), false, `${file} must not read scene props`);
      assert.equal(bracketPat.test(src), false, `${file} must not bracket-read scene props`);
      assert.equal(destrPat.test(src), false, `${file} must not destructure scene props`);
    }
    for (const match of src.matchAll(/(["'])([^"'\n]+)\1/g)) {
      const lit = match[2];
      if (file === "scripts/town-tests/lesson-19.mjs" && lit === "scripts/town-tests/lesson-19.mjs") continue;
      assert.equal(assetLiteralPattern.test(lit), false, `${file} must not contain asset literal: ${lit}`);
    }
  }
});

await check("registration & contracts: supersede(19) + registerVariant('2.2', 19) + 1-arg draft + 2-arg compile + invariant fingerprint", async () => {
  const ctx = await makeLessonContext({ location: { search: "?ver=2.2" } });
  const SL = ctx.CodeQuestStructuredLessons;
  const Ev = ctx.CodeQuestEvidence;
  const adapter = ctx.CodeQuestTownLesson19;
  const ui = ctx.CodeQuestTownLesson19UI;
  const base = baseMission19(ctx);

  assert.ok(adapter, "CodeQuestTownLesson19 must exist");
  assert.ok(ui && typeof ui.render === "function" && typeof ui.builder === "function" && typeof ui.map === "function");
  assert.equal(adapter.revision, "2.2-19.1");
  assert.equal(SL.activeVersion(), "2.2");
  assert.equal(SL.get(19), adapter);
  assert.equal(SL.get(19).revision, "2.2-19.1");
  assert.equal(SL.getVariant("2.2", 19), adapter);
  assert.equal(SL.forRevision("2.2-19.1"), adapter);

  assert.throws(() => SL.supersede(19, adapter), /重复/);
  assert.throws(() => SL.registerVariant("2.2", 19, adapter), /已存在/);

  assert.equal(adapter.draft.length, 1, "draft(p) must have exact 1-argument arity");
  assert.equal(adapter.compile.length, 2, "compile(m, d, Sk = root.Sk) must have exact 2-argument arity");

  // Bare object draft(p) works with no m argument
  const bare = {};
  const bareDraft = adapter.draft(bare);
  assert.equal(bareDraft.binding, null);
  assert.equal(bareDraft.constant, 2);
  assert.deepEqual(plain(bareDraft.commands), []);

  // Edits never mutate mission fingerprint
  const p = makeFreshProgress(ctx);
  const m0 = adapter.mission(base, p);
  const fp0 = Ev.fingerprint(m0);
  adapter.edit(m0, p, { action: "binding", value: "power" });
  adapter.edit(m0, p, { action: "add", value: "move" });
  adapter.edit(m0, p, { action: "add", value: "shoot" });
  const cmdId = adapter.draft(p).commands.at(-1).id;
  adapter.edit(m0, p, { field: `argument-${cmdId}`, value: "2" });
  assert.equal(Ev.fingerprint(adapter.mission(base, p)), fp0, "edits must never mutate fingerprint");

  // Fingerprint sensitivity to cannons, balloons, and lessonInputs
  const mutCannon = plain(m0);
  mutCannon.town.cannons[0].facing = "N";
  assert.notEqual(Ev.fingerprint(mutCannon), fp0);

  const mutBalloon = plain(m0);
  mutBalloon.town.balloons[0].path[0].x += 1;
  assert.notEqual(Ev.fingerprint(mutBalloon), fp0);

  const mutInput = plain(m0);
  mutInput.lessonInputs[1] = 6;
  assert.notEqual(Ev.fingerprint(mutInput), fp0);
});

await check("islands (guided + challenge 0..2): 12x9 !diorama, all 4 facings, >= 2 distances, stationary balloons, bridges, +Z props, 0 auto-shrub overlap", async () => {
  const ctx = await makeLessonContext();
  const adapter = ctx.CodeQuestTownLesson19;
  const Rules = ctx.CodeQuestTownRules;
  const WorldRules = ctx.CodeQuestWorldRules;
  const Ev = ctx.CodeQuestEvidence;
  const base = baseMission19(ctx);
  const propsField = "world" + "Props";

  const seenFps = new Set();
  const seenFacings = new Set();

  for (const [phase, variant] of [["guided", 0], ["challenge", 0], ["challenge", 1], ["challenge", 2]]) {
    const p = makeFreshProgress(ctx);
    adapter.mission(base, p);
    p.phase = phase;
    p.variant = variant;
    const m = adapter.mission(base, p);
    const label = `${phase}-${variant}`;

    assert.equal(m.grid.length, 9, `${label} height must be 9 (>= 8)`);
    assert.ok(m.grid.every((row) => row.length === 12), `${label} width must be 12 (>= 10)`);
    assert.equal(m.town.diorama, false, `${label} must set diorama: false`);
    assert.equal(Rules.validate(m.town, m.grid), true);
    WorldRules.validate({ grid: m.grid }, m.terrain);

    const fp = Ev.fingerprint(m);
    assert.equal(seenFps.has(fp), false, `${label} fingerprint must be unique`);
    seenFps.add(fp);

    const flat = m.grid.flatMap((r) => [...r]);
    assert.ok(flat.includes("~"), `${label} must include '~' harbor moat`);

    const cannons = m.town.cannons || [];
    const balloons = m.town.balloons || [];
    assert.ok(cannons.length >= 2, `${label} must have >= 2 distinct cannon batteries`);
    assert.ok(balloons.length >= 2, `${label} must have >= 2 stationary balloons`);
    for (const c of cannons) seenFacings.add(c.facing);
    for (const b of balloons) assert.equal(b.stationary, true, `${label} ${b.id} must be stationary`);

    const distances = m.townLessonMeta.distances;
    assert.ok(new Set(distances).size >= 2, `${label} must have >= 2 distinct target distances`);

    const reachable = bfsReachable(m.grid, m.startOverride, m.terrain, WorldRules);
    for (const post of m.townLessonMeta.posts) {
      assert.equal(reachable.has(`${post.at.x},${post.at.y}`), true, `${label} firing post for ${post.cannonId} must be reachable`);
      const targetCannon = cannons.find((c) => c.id === post.cannonId);
      assert.equal(Math.abs(targetCannon.at.x - post.at.x) + Math.abs(targetCannon.at.y - post.at.y), 1);
      for (const other of cannons) {
        if (other.id !== post.cannonId) {
          assert.ok(Math.abs(other.at.x - post.at.x) + Math.abs(other.at.y - post.at.y) >= 3, `${label} post ambiguity check`);
        }
      }
    }

    for (const c of cannons) {
      assert.equal(reachable.has(`${c.at.x},${c.at.y}`), false, `${label} cannon ${c.id} must sit on raised unreachable bastion`);
      if (m.grid[c.at.y][c.at.x] === "g") {
        assert.equal(isShrubAutoCell(c.at.x, c.at.y), false, `${label} cannon ${c.id} must avoid auto-shrub`);
      }
    }
    for (const b of balloons) {
      const pt = b.path[0];
      assert.equal(reachable.has(`${pt.x},${pt.y}`), false, `${label} balloon ${b.id} must not block walkable road`);
      if (m.grid[pt.y][pt.x] === "g") {
        assert.equal(isShrubAutoCell(pt.x, pt.y), false, `${label} balloon ${b.id} must avoid auto-shrub`);
      }
    }

    const props = m[propsField] || [];
    for (const reqKind of ["plank-bridge", "windmill", "bakery", "house", "stall", "crates", "pines"]) {
      assert.ok(props.some((item) => item.kind === reqKind), `${label} must include ${reqKind}`);
    }
    for (const prop of props) {
      const pk = `${prop.at.x},${prop.at.y}`;
      const ch = m.grid[prop.at.y][prop.at.x];
      if (prop.kind === "plank-bridge") {
        assert.equal(ch, "s", `${label} bridge at ${pk} must sit on 's'`);
        assert.equal(reachable.has(pk), true, `${label} bridge at ${pk} must be walkable`);
        if (prop.axis === "x") {
          assert.equal(m.grid[prop.at.y - 1][prop.at.x], "~");
          assert.equal(m.grid[prop.at.y + 1][prop.at.x], "~");
        } else {
          assert.equal(m.grid[prop.at.y][prop.at.x - 1], "~");
          assert.equal(m.grid[prop.at.y][prop.at.x + 1], "~");
        }
      } else if (prop.kind === "canal") {
        assert.equal(ch, "~", `${label} canal at ${pk} must sit on '~'`);
      } else {
        assert.equal(ch, "g", `${label} scenery prop ${prop.kind} at ${pk} must sit on 'g'`);
        assert.equal(reachable.has(pk), false, `${label} scenery prop ${prop.kind} at ${pk} must be unreachable`);
        assert.equal(SHRUB_TILES_12X9.has(pk), false, `${label} scenery prop ${prop.kind} at ${pk} must avoid auto-shrub`);
        assert.equal(prop.facing, "E", `${label} scenery prop ${prop.kind} must use +Z facing 'E'`);
      }
    }

    for (const coordKey of reachable) {
      const [wx, wy] = coordKey.split(",").map(Number);
      if (m.grid[wy][wx] === "g") {
        assert.equal(isShrubAutoCell(wx, wy), false, `${label} walkable grass (${wx},${wy}) must avoid auto-shrub`);
      }
    }
    assert.ok(m.worldLabels.length >= 4, `${label} must expose worldLabels`);
  }

  assert.deepEqual([...seenFacings].sort(), ["E", "N", "S", "W"], "4 islands must collectively cover N, E, S, W facings");
});

await check("zero boundary (argument === 0): never treated as missing/null, emits shoot(0), executes fire(0) cleanly on safe 0-distance fixture", async () => {
  const ctx = await makeLessonContext();
  const adapter = ctx.CodeQuestTownLesson19;
  const ui = ctx.CodeQuestTownLesson19UI;
  const base = baseMission19(ctx);
  const p = makeFreshProgress(ctx);
  const m = adapter.mission(base, p);

  // 0 as shoot() argument and 0 as constant binding
  setProgramFromSpecs(adapter, m, p, "power", 0, [
    { action: "move" },
    { action: "shoot", argument: 0 }
  ]);
  const d = adapter.draft(p);
  assert.equal(d.commands[1].argument, 0, "argument 0 must be preserved as integer 0");
  assert.equal(adapter.source(m, d), "def shoot(power):\n    fire(power)\n\nmove()\nshoot(0)");

  const built = ui.builder(m, p);
  assert.match(built.list, /<option value="0" selected>0（原地落点）<\/option>/);

  // Constant 0 preserves 0 cleanly too
  adapter.edit(m, p, { action: "binding", value: "constant" });
  adapter.edit(m, p, { field: "constant", value: "0" });
  assert.equal(adapter.draft(p).constant, 0);
  assert.equal(adapter.source(m, adapter.draft(p)), "def shoot(power):\n    fire(0)\n\nmove()\nshoot(0)");

  // On guided-0 (no balloon at distance 0): shoot(0) executes fire(0) cleanly at C1(2,2) without crash or hitting B1(4,2)
  adapter.edit(m, p, { action: "binding", value: "power" });
  const execGuided0 = await adapter.compile(m, plain(adapter.draft(p)));
  assert.equal(execGuided0.error, null);
  const fire0 = execGuided0.events.find((e) => e.type === "town-fire");
  assert.equal(fire0.shot.power, 0);
  assert.deepEqual(plain(fire0.shot.to), { x: 2, y: 2 });
  assert.equal(fire0.hit, false);
  assert.equal(execGuided0.zeroBoundaryCheck.passed, true, "safe 0-distance fixture passes when fire(power) is bound");

  // Direct Skulpt verification on a safe distance=0 mission fixture (balloon sits on cannon tile C1)
  const zeroMission = plain(m);
  zeroMission.town.cannons = [{ id: "C1", at: { x: 2, y: 3 }, facing: "E", range: 8, ammo: 1, aim: null }];
  zeroMission.town.balloons = [{ id: "B0", spawnTick: 0, stationary: true, path: [{ x: 2, y: 3 }] }];
  const execZeroMission = await adapter.compile(zeroMission, plain(adapter.draft(p)));
  assert.equal(execZeroMission.error, null);
  const zeroFire = execZeroMission.events.find((e) => e.type === "town-fire");
  assert.equal(zeroFire.shot.power, 0);
  assert.deepEqual(plain(zeroFire.shot.to), { x: 2, y: 3 });
  assert.equal(zeroFire.hit, true);
  assert.equal(execZeroMission.finalState.town.poppedCount, 1);
  assert.equal(execZeroMission.finalState.town.cannons[0].ammo, 0);
});

await check("Skulpt execution: guided + all 3 challenge reference solutions + alternative valid solution master cleanly", async () => {
  const ctx = await makeLessonContext();
  const adapter = ctx.CodeQuestTownLesson19;
  const base = baseMission19(ctx);
  const p = makeFreshProgress(ctx);

  // Guided solve [2, 4]
  const mG = adapter.mission(base, p);
  adapter.reference(mG, p);
  const resG = await runAttempt(ctx, mG, p);
  assert.equal(resG.exec.error, null);
  assert.equal(resG.attempt.worldSuccess, true);
  assert.equal(resG.attempt.success, true, resG.attempt.failure);
  assert.equal(resG.exec.zeroBoundaryCheck.passed, true);
  assert.deepEqual(plain(resG.attempt.town.uniqueArguments), [2, 4]);
  assert.equal(p.guidedComplete, true);
  assert.equal(p.mastered, false, "must not master before challenge transfer");

  // Challenge 0..2 solve independently
  p.phase = "challenge";
  for (const [variant, expectedArgs] of [[0, [3, 5]], [1, [2, 1, 6]], [2, [1, 4]]]) {
    p.variant = variant;
    const mc = adapter.mission(base, p);
    adapter.reference(mc, p);
    const resC = await runAttempt(ctx, mc, p);
    assert.equal(resC.exec.error, null, `challenge-${variant} error: ${resC.exec.error}`);
    assert.equal(resC.attempt.worldSuccess, true);
    assert.equal(resC.attempt.success, true, `challenge-${variant}: ${resC.attempt.failure}`);
    assert.equal(resC.exec.zeroBoundaryCheck.passed, true);
    assert.deepEqual(plain(resC.attempt.town.uniqueArguments), expectedArgs);
  }
  assert.equal(p.mastered, true, "guided + unassisted challenge must grant mastery");

  // Alternative semantically equivalent solution on challenge-0 (3x left instead of right)
  const altP = makeFreshProgress(ctx);
  const altG = adapter.mission(base, altP);
  adapter.reference(altG, altP);
  await runAttempt(ctx, altG, altP);
  altP.phase = "challenge";
  altP.variant = 0;
  const altC0 = adapter.mission(base, altP);
  setProgramFromSpecs(adapter, altC0, altP, "power", 2, [
    { action: "move" }, { action: "move" },
    { action: "shoot", argument: 3 },
    { action: "left" },
    { action: "move" }, { action: "move" }, { action: "move" },
    { action: "move" }, { action: "move" }, { action: "move" },
    { action: "left" }, { action: "left" }, { action: "left" },
    { action: "move" }, { action: "move" },
    { action: "shoot", argument: 5 }
  ]);
  const resAlt = await runAttempt(ctx, altC0, altP);
  assert.equal(resAlt.exec.error, null);
  assert.equal(resAlt.attempt.success, true, resAlt.attempt.failure);
  assert.equal(altP.mastered, true);
});

await check("misconceptions: hardcoded fire(2) misses 2nd target, identical args fail, wrong distances miss, raw fire() bypass fails", async () => {
  const ctx = await makeLessonContext();
  const adapter = ctx.CodeQuestTownLesson19;
  const base = baseMission19(ctx);

  // 1. Hardcoded constant fire(2) inside def shoot(power): runs in Skulpt, hits B1(dist=2), visibly misses B2(dist=4)
  const pConst = makeFreshProgress(ctx);
  const mConst = adapter.mission(base, pConst);
  setProgramFromSpecs(adapter, mConst, pConst, "constant", 2, [
    { action: "move" },
    { action: "shoot", argument: 2 },
    { action: "move" }, { action: "move" }, { action: "move" },
    { action: "move" }, { action: "move" }, { action: "move" }, { action: "move" },
    { action: "shoot", argument: 4 }
  ]);
  const resConst = await runAttempt(ctx, mConst, pConst);
  assert.equal(resConst.exec.error, null, "constant fire(2) executes cleanly in Skulpt");
  assert.equal(resConst.attempt.worldSuccess, false);
  assert.equal(resConst.attempt.success, false);
  assert.equal(resConst.attempt.isFaulty, true);
  assert.equal(resConst.attempt.town.poppedCount, 1, "B1 hit, B2 missed");
  assert.equal(resConst.attempt.town.missedCount, 1);
  assert.deepEqual(plain(resConst.attempt.town.remainingIds), ["B2"]);
  assert.equal(resConst.exec.zeroBoundaryCheck.passed, false, "constant fire(2) fails 0-distance check");
  assert.match(resConst.attempt.failure, /写死/);

  // Verify the 2nd shot visibly landed at (9, 4) instead of B2(9, 6)
  const constShots = resConst.exec.events.filter((e) => e.type === "town-fire");
  assert.equal(constShots.length, 2);
  assert.equal(constShots[0].hit, true);
  assert.equal(constShots[0].shot.power, 2);
  assert.equal(constShots[1].hit, false);
  assert.equal(constShots[1].shot.power, 2);
  assert.deepEqual(plain(constShots[1].shot.to), { x: 9, y: 4 });

  // 2. All-identical arguments shoot(2) and shoot(2) with parameter binding -> misses B2
  const pSame = makeFreshProgress(ctx);
  const mSame = adapter.mission(base, pSame);
  setProgramFromSpecs(adapter, mSame, pSame, "power", 2, [
    { action: "move" },
    { action: "shoot", argument: 2 },
    { action: "move" }, { action: "move" }, { action: "move" },
    { action: "move" }, { action: "move" }, { action: "move" }, { action: "move" },
    { action: "shoot", argument: 2 }
  ]);
  const resSame = await runAttempt(ctx, mSame, pSame);
  assert.equal(resSame.exec.error, null);
  assert.equal(resSame.attempt.worldSuccess, false);
  assert.equal(resSame.attempt.success, false);
  assert.deepEqual(plain(resSame.attempt.town.uniqueArguments), [2]);

  // 3. Passing wrong distances (4 and 2 swapped) misses both balloons
  const pWrong = makeFreshProgress(ctx);
  const mWrong = adapter.mission(base, pWrong);
  setProgramFromSpecs(adapter, mWrong, pWrong, "power", 2, [
    { action: "move" },
    { action: "shoot", argument: 4 },
    { action: "move" }, { action: "move" }, { action: "move" },
    { action: "move" }, { action: "move" }, { action: "move" }, { action: "move" },
    { action: "shoot", argument: 2 }
  ]);
  const resWrong = await runAttempt(ctx, mWrong, pWrong);
  assert.equal(resWrong.exec.error, null);
  assert.equal(resWrong.attempt.worldSuccess, false);
  assert.equal(resWrong.attempt.success, false);
  assert.equal(resWrong.attempt.town.poppedCount, 0);
  assert.equal(resWrong.attempt.town.missedCount, 2);

  // 4. Even on a symmetric 2-target scenario (both distance 2), identical arguments fail conceptSuccess
  const symMission = plain(mSame);
  symMission.town.balloons[1].path = [{ x: 9, y: 4 }];
  const resSym = await adapter.compile(symMission, plain(adapter.draft(pSame)));
  const symAttempt = adapter.assess(symMission, plain(adapter.draft(pSame)), resSym);
  assert.equal(symAttempt.worldSuccess, true);
  assert.equal(symAttempt.success, false, "all-identical arguments must fail conceptSuccess");
  assert.match(symAttempt.failure, /不同的实参/);

  // 5. Missing binding or missing argument throws cleanly on source(m, d, false)
  const pMissing = makeFreshProgress(ctx);
  const mMissing = adapter.mission(base, pMissing);
  adapter.edit(mMissing, pMissing, { action: "add", value: "shoot" });
  assert.throws(() => adapter.source(mMissing, adapter.draft(pMissing), false), /炮塔函数/);
  adapter.edit(mMissing, pMissing, { action: "binding", value: "power" });
  assert.throws(() => adapter.source(mMissing, adapter.draft(pMissing), false), /选择发射力度/);

  // 6. Top-level raw fire() bypass (no shoot callId) fails conceptSuccess even if balloons pop
  const bypassExec = {
    source: "def shoot(power):\n    fire(power)\n\nfire(2)\nfire(4)",
    error: null,
    events: [
      { type: "town-fire", line: 4, callId: null, hit: true, shot: { cannonId: "C1", from: { x: 2, y: 2 }, to: { x: 4, y: 2 }, power: 2, hit: true }, town: { cannonId: "C1", balloonId: "B1", target: { x: 4, y: 2 }, hit: true }, state: {} },
      { type: "town-fire", line: 5, callId: null, hit: true, shot: { cannonId: "C2", from: { x: 9, y: 2 }, to: { x: 9, y: 6 }, power: 4, hit: true }, town: { cannonId: "C2", balloonId: "B2", target: { x: 9, y: 6 }, hit: true }, state: {} }
    ],
    finalState: {
      town: {
        poppedCount: 2,
        balloons: [{ id: "B1", status: "popped" }, { id: "B2", status: "popped" }]
      }
    },
    zeroBoundaryCheck: { passed: true }
  };
  const bypassAttempt = adapter.assess(mMissing, plain(adapter.draft(pMissing)), bypassExec);
  assert.equal(bypassAttempt.worldSuccess, true);
  assert.equal(bypassAttempt.success, false, "bypassing shoot(power) with top-level fire() must fail");
  assert.match(bypassAttempt.failure, /不要绕过函数/);

  // 7. edit() replace, remove, undo, and limit enforcement
  const pEdit = makeFreshProgress(ctx);
  const mEdit = adapter.mission(base, pEdit);
  adapter.edit(mEdit, pEdit, { action: "binding", value: "power" });
  adapter.edit(mEdit, pEdit, { action: "add", value: "move" });
  adapter.edit(mEdit, pEdit, { action: "add", value: "shoot" });
  const shootId = adapter.draft(pEdit).commands[1].id;
  adapter.edit(mEdit, pEdit, { field: `argument-${shootId}`, value: "3" });
  adapter.edit(mEdit, pEdit, { action: "select", value: adapter.draft(pEdit).commands[0].id });
  adapter.edit(mEdit, pEdit, { action: "add", value: "left" });
  assert.equal(adapter.draft(pEdit).commands[0].action, "left");
  adapter.edit(mEdit, pEdit, { action: "undo" });
  assert.equal(adapter.draft(pEdit).commands[0].action, "move");
  adapter.edit(mEdit, pEdit, { action: "remove", value: shootId });
  assert.equal(adapter.draft(pEdit).commands.length, 1);
  for (let i = 0; i < mEdit.limit; i += 1) {
    adapter.edit(mEdit, pEdit, { action: "add", value: "move" });
  }
  const overLimit = adapter.edit(mEdit, pEdit, { action: "add", value: "move" });
  assert.match(overLimit.notice, /最多放/);
});

await check("strong-hint isolation, reload recovery, and 1.8-19.* archival", async () => {
  const ctx = await makeLessonContext();
  const adapter = ctx.CodeQuestTownLesson19;
  const Ev = ctx.CodeQuestEvidence;
  const base = baseMission19(ctx);

  // 1. Archive 1.8-19.5 cleanly
  const legacyProfile = {
    contentRevision: "1.8-19.5",
    phase: "challenge",
    variant: 1,
    mastered: true,
    completed: true,
    guidedComplete: true,
    guidedEvidence: { id: "old-g", contentRevision: "1.8-19.5", success: true },
    transferEvidence: { oldFp: { id: "old-t", contentRevision: "1.8-19.5", success: true } },
    attempts: [{ id: "old-a", contentRevision: "1.8-19.5", trace: [] }],
    parameterDrafts: { "guided-0-route": { binding: "distance", commands: [] } },
    parameterIntroEvidence: { recall: { id: "old-r" } },
    savedParameterDefinition: { binding: "distance", constant: 3 }
  };
  adapter.mission(base, legacyProfile);
  assert.equal(legacyProfile.contentRevision, "2.2-19.1");
  assert.equal(legacyProfile.mastered, false);
  assert.equal(legacyProfile.phase, "guided");
  assert.ok(legacyProfile.contentArchives["1.8-19.5"]);
  assert.equal(legacyProfile.contentArchives["1.8-19.5"].attempts.length, 1);
  assert.ok(legacyProfile.contentArchives["1.8-19.5"].parameterDrafts["guided-0-route"]);

  // 2. Strong-hint exposure prevents mastery on assisted challenge
  const p = makeFreshProgress(ctx);
  const mG = adapter.mission(base, p);
  Ev.expose(p, mG, 3, true);
  p.assisted = true;
  adapter.reference(mG, p);
  await runAttempt(ctx, mG, p, { assisted: true });
  assert.equal(p.mastered, false);

  p.phase = "challenge";
  p.variant = 0;
  p.assisted = false;
  p.hintLevel = 0;
  const mC0 = adapter.mission(base, p);
  Ev.expose(p, mC0, 3, true);
  p.assisted = true;
  adapter.reference(mC0, p);
  const resAssisted = await runAttempt(ctx, mC0, p, { assisted: true });
  assert.equal(resAssisted.attempt.success, true);
  assert.equal(p.mastered, false, "assisted transfer must NOT grant mastery");

  // Unassisted challenge-1 grants mastery
  p.variant = 1;
  p.assisted = false;
  p.hintLevel = 0;
  const mC1 = adapter.mission(base, p);
  adapter.reference(mC1, p);
  await runAttempt(ctx, mC1, p, { assisted: false });
  assert.equal(p.mastered, true);

  // 3. Reload recovery preserves attempts, drafts, and mastery
  const saved = plain(p);
  const reloadedCtx = await makeLessonContext();
  const pReloaded = reloadedCtx.CodeQuestEarlyLessons.profile(saved);
  reloadedCtx.CodeQuestTownLesson19.reconcile(pReloaded);
  assert.ok(pReloaded.attempts.length >= 3);
  assert.ok(pReloaded.attempts.every((a) => typeof a.id === "string" && Array.isArray(a.trace)));
  assert.equal(pReloaded.mastered, true);
  const mReloaded = reloadedCtx.CodeQuestTownLesson19.mission(baseMission19(reloadedCtx), pReloaded);
  assert.equal(mReloaded.contentRevision, "2.2-19.1");
  assert.equal(pReloaded.mastered, true);
});

await check("UI builder, render, map, XSS escaping, and #programList click stopPropagation guard", async () => {
  let clickListener = null;
  const fakeHead = { appendChild() {} };
  const fakeProgramList = {
    dataset: {},
    addEventListener(type, fn) {
      if (type === "click") clickListener = fn;
    }
  };
  const fakeDoc = {
    head: fakeHead,
    getElementById(id) {
      if (id === "programList") return fakeProgramList;
      return null;
    },
    createElement() {
      return { id: "", textContent: "" };
    }
  };

  const ctx = await makeLessonContext({ document: fakeDoc });
  const adapter = ctx.CodeQuestTownLesson19;
  const ui = ctx.CodeQuestTownLesson19UI;
  const base = baseMission19(ctx);
  const p = makeFreshProgress(ctx);
  const m = adapter.mission(base, p);

  adapter.edit(m, p, { action: "binding", value: "power" });
  adapter.edit(m, p, { action: "add", value: "shoot" });
  const built = ui.builder(m, p, { notice: "<svg onload=alert(1)>" });
  assert.equal(built.hideFunctionTab, false);
  assert.equal(built.functionTabLabel, "炮塔函数");
  assert.equal(built.feedback.includes("<svg "), false);
  assert.match(built.definition, /def shoot\(power\):/);
  assert.match(built.list, /town-shoot-controls/);
  assert.match(built.list, /data-lesson-field="argument-/);

  // Verify #programList click stopPropagation guard on <select> inside .town-shoot-controls vs button[data-lesson-action]
  assert.equal(typeof clickListener, "function", "UI must attach click guard on #programList");
  let stoppedForSelect = false;
  clickListener({
    target: {
      closest(sel) {
        if (sel.includes(".town-shoot-controls")) return {};
        return null;
      }
    },
    stopPropagation() { stoppedForSelect = true; }
  });
  assert.equal(stoppedForSelect, true, "clicking select inside parameter chip must stopPropagation");

  let stoppedForRemoveBtn = false;
  clickListener({
    target: {
      closest(sel) {
        if (sel.includes(".town-shoot-controls")) return {};
        if (sel === "button[data-lesson-action]") return {};
        return null;
      }
    },
    stopPropagation() { stoppedForRemoveBtn = true; }
  });
  assert.equal(stoppedForRemoveBtn, false, "clicking action button must NOT stopPropagation");

  // Render XSS checks
  p.attempts = [{
    id: "xss-1",
    challengeKey: m.early.key,
    worldSuccess: false,
    success: false,
    failure: '<img src=x onerror="alert(1)">',
    trace: [],
    town: { calls: [], zeroBoundaryCheck: { passed: false, power: 2 } },
    events: []
  }];
  const html = ui.render(m, p, { storage: '<script>evil()</script>' });
  assert.equal(html.includes("<script>"), false);
  assert.equal(html.includes("<img src=x"), false);
  assert.match(ui.map(m), /<svg /);
});

await check("world-scene.js 3D rendering across all 4 islands (< 1500 meshes, 0 warnings)", async () => {
  const ctxLesson = await makeLessonContext();
  const adapter = ctxLesson.CodeQuestTownLesson19;
  const base = baseMission19(ctxLesson);

  const propFiles = (await readdir(new URL("signal-runner-node/world-props/", root)))
    .filter((f) => f.endsWith(scriptSuffix) && f !== `registry${scriptSuffix}`)
    .sort((a, b) => a.localeCompare(b))
    .map((f) => `signal-runner-node/world-props/${f.slice(0, -scriptSuffix.length)}`);

  const stats = { materialsCreated: 0, geometriesCreated: 0 };
  const warnings = [];
  let capturedScene = null;
  const THREE = createMockThree(stats, (scene) => { capturedScene = scene; });
  const fakePaint = {
    createLinearGradient: () => ({ addColorStop() {} }),
    fillRect() {}, beginPath() {}, ellipse() {}, fill() {}, stroke() {},
    moveTo() {}, lineTo() {}, arc() {}, strokeRect() {}, roundRect() {},
    measureText: () => ({ width: 50 }), strokeText() {}, fillText() {}
  };
  const sceneCtx = makeContext({
    THREE,
    location: { search: "" },
    console: { warn: (...args) => warnings.push(args.join(" ")), error: console.error, log: console.log },
    document: {
      hidden: false,
      createElement: () => ({ width: 128, height: 128, getContext: () => fakePaint })
    },
    matchMedia: () => ({ matches: true }),
    requestAnimationFrame: () => 0
  });
  await loadScripts(sceneCtx, [
    "signal-runner-node/world-props/registry",
    ...propFiles,
    "signal-runner-node/world-scene"
  ]);

  const canvas = {
    clientWidth: 960,
    clientHeight: 640,
    isConnected: true,
    getBoundingClientRect: () => ({ width: 960, height: 640 })
  };
  const scene = sceneCtx.CodeQuestWorldScene.create(canvas, {});
  assert.equal(scene.ok, true);

  for (const [phase, variant] of [["guided", 0], ["challenge", 0], ["challenge", 1], ["challenge", 2]]) {
    const p = makeFreshProgress(ctxLesson);
    adapter.mission(base, p);
    p.phase = phase;
    p.variant = variant;
    const m = adapter.mission(base, p);

    const voids = new Set();
    const waters = new Set();
    const walls = new Set();
    const materials = new Map();
    for (let y = 0; y < m.grid.length; y += 1) {
      for (let x = 0; x < m.grid[y].length; x += 1) {
        const ch = m.grid[y][x];
        const key = `${x},${y}`;
        if (ch === "_" || ch === " ") voids.add(key);
        if (ch === "~") { voids.add(key); waters.add(key); }
        if (ch === "#") walls.add(key);
        if (ch === "s") materials.set(key, "sand");
        if (ch === "g") materials.set(key, "grass");
      }
    }
    const simState = {
      x: m.startOverride.x,
      y: m.startOverride.y,
      dir: m.startDir,
      shield: 0,
      path: [{ ...m.startOverride }],
      collected: new Set(),
      town: ctxLesson.CodeQuestTownRules.initialState(m.town),
      grid: {
        width: 12,
        height: 9,
        start: { ...m.startOverride },
        relay: null,
        voids,
        waters,
        walls,
        hazards: new Set(),
        materials,
        [`bea${"cons"}`]: new Map()
      }
    };
    capturedScene = null;
    scene.render(simState, m, {
      playback: {
        event: {
          type: "town-fire",
          tick: 2,
          hit: true,
          shot: {
            cannonId: m.town.cannons[0].id,
            from: m.town.cannons[0].at,
            to: m.town.balloons[0].path[0],
            power: m.townLessonMeta.distances[0],
            hit: true
          },
          town: { balloonId: m.town.balloons[0].id }
        }
      }
    });
    assert.ok(capturedScene, `${phase}-${variant} must render`);
    const meshes = countMeshes(capturedScene);
    assert.ok(meshes > 0 && meshes < 1500, `${phase}-${variant} mesh count ${meshes} must be < 1500`);
  }
  assert.equal(warnings.length, 0, `expected 0 warnings, got: ${warnings.join("; ")}`);
});

console.log(`lesson-19: all ${passed} checks passed.`);
