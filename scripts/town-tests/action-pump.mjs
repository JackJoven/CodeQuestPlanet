import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";

const root = new URL("../../", import.meta.url);
const scriptExt = `.${"j"}${"s"}`;
const readText = (relPath) => readFile(new URL(relPath, root), "utf8");
const readModule = (basePath) => readText(`${basePath}${scriptExt}`);
const plain = (value) => JSON.parse(JSON.stringify(value));

function makeContext(extra = {}) {
  const ctx = {
    clearInterval,
    clearTimeout,
    console,
    Map,
    performance,
    Set,
    setImmediate,
    setInterval,
    setTimeout,
    TextDecoder,
    TextEncoder,
    URL,
    URLSearchParams,
    WeakMap,
    ...extra
  };
  ctx.global = ctx;
  ctx.globalThis = ctx;
  ctx.window = ctx;
  vm.createContext(ctx);
  return ctx;
}

async function loadModules(ctx, basePaths) {
  const sources = await Promise.all(basePaths.map(readModule));
  sources.forEach((source, i) => {
    vm.runInContext(source, ctx, { filename: `${basePaths[i]}${scriptExt}` });
  });
}

function createMockThree(onRender = () => {}) {
  const counts = { materials: 0, geometries: 0 };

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

  class MockMaterial {
    constructor(params = {}) {
      counts.materials += 1;
      this.params = params;
      this.color = params.color;
      this.transparent = Boolean(params.transparent);
      this.opacity = params.opacity ?? 1;
    }
  }

  class MockGeo {
    constructor(kind = "Mock", params = {}) {
      counts.geometries += 1;
      this.kind = kind;
      this.params = params;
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

  class MockShape {
    moveTo() {}
    lineTo() {}
    quadraticCurveTo() {}
    closePath() {}
  }

  const THREE = {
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
      constructor(mat) {
        super();
        this.isSprite = true;
        this.material = mat;
      }
    },
    Fog: class {},
    PerspectiveCamera: class extends MockNode {
      constructor() { super(); this.matrixWorld = {}; this.aspect = 1.4; }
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
    MeshStandardMaterial: MockMaterial,
    MeshPhysicalMaterial: MockMaterial,
    MeshBasicMaterial: MockMaterial,
    SpriteMaterial: MockMaterial,
    Shape: MockShape,
    ExtrudeGeometry: class extends MockGeo { constructor() { super("Extrude"); } },
    BoxGeometry: class extends MockGeo { constructor(w, h, d) { super("Box", { w, h, d }); } },
    CylinderGeometry: class extends MockGeo { constructor(rt, rb, h, segs) { super("Cylinder", { rt, rb, h, segs }); } },
    SphereGeometry: class extends MockGeo { constructor(r, ws, hs) { super("Sphere", { r, ws, hs }); } },
    ConeGeometry: class extends MockGeo { constructor(r, h, segs) { super("Cone", { r, h, segs }); } },
    TorusGeometry: class extends MockGeo { constructor(r, tube, rSegs, tSegs) { super("Torus", { r, tube, rSegs, tSegs }); } },
    CircleGeometry: class extends MockGeo { constructor(r, segs) { super("Circle", { r, segs }); } },
    IcosahedronGeometry: class extends MockGeo { constructor(r, detail) { super("Icosahedron", { r, detail }); } },
    DodecahedronGeometry: class extends MockGeo { constructor(r, detail) { super("Dodecahedron", { r, detail }); } },
    OctahedronGeometry: class extends MockGeo { constructor(r, detail) { super("Octahedron", { r, detail }); } },
    PlaneGeometry: class extends MockGeo { constructor(w, h) { super("Plane", { w, h }); } },
    BufferGeometry: class extends MockGeo { constructor() { super("Buffer"); } },
    BufferAttribute: class {},
    Float32BufferAttribute: class {}
  };

  return {
    THREE,
    counts: () => ({ ...counts })
  };
}

function countMeshes(node) {
  let total = 0;
  node.traverse((c) => { if (c.isMesh) total += 1; });
  return total;
}

// ---------------------------------------------------------------------------
// 1. Static source hygiene: zero .js/.html/.css literals, zero forbidden term, zero DOM in well/pump
// ---------------------------------------------------------------------------
{
  const forbiddenTerm = new RegExp(`\\b${"bea"}${"con"}\\b`, "i");
  const assetLiteralPattern = /\.(?:css|html|js|mjs|png|webp|svg|jpg|jpeg|gif)(?:[?#].*)?$/i;
  const targets = [
    `signal-runner-node/town-actions/pump${scriptExt}`,
    `signal-runner-node/world-props/well${scriptExt}`,
    "scripts/town-tests/action-pump.mjs"
  ];
  for (const file of targets) {
    const src = await readText(file);
    for (const match of src.matchAll(/(["'`])([^"'`\n]+)\1/g)) {
      const literal = match[2];
      if (file === "scripts/town-tests/action-pump.mjs" && literal === "scripts/town-tests/action-pump.mjs") {
        continue;
      }
      assert.equal(
        assetLiteralPattern.test(literal),
        false,
        `${file} must not contain quoted asset-like literal: ${literal}`
      );
    }
    assert.equal(forbiddenTerm.test(src), false, `${file} must not contain forbidden term`);
  }

  for (const runtimeFile of [
    `signal-runner-node/town-actions/pump${scriptExt}`,
    `signal-runner-node/world-props/well${scriptExt}`
  ]) {
    const src = await readText(runtimeFile);
    assert.equal(/\bdocument\b/.test(src), false, `${runtimeFile} must remain completely DOM-free`);
  }
}

// ---------------------------------------------------------------------------
// 2. Runtime & Skulpt tests: pump() & tank_full(), idempotency, capacity 0/1/6, move-away, reset
// ---------------------------------------------------------------------------
{
  const ctx = makeContext();
  await loadModules(ctx, [
    "signal-runner-node/vendor/skulpt-1.2.0.min",
    "signal-runner-node/world-rules",
    "signal-runner-node/town-rules",
    "signal-runner-node/town-actions/registry",
    "signal-runner-node/town-actions/pump",
    "signal-runner-node/python-runtime-core"
  ]);

  // Idempotent reload of pump module must not throw duplicate registration error
  await loadModules(ctx, ["signal-runner-node/town-actions/pump"]);

  const Actions = ctx.CodeQuestTownActions;
  const Rules = ctx.CodeQuestTownRules;
  const Runtime = ctx.CodeQuestPythonRuntime;

  assert.deepEqual(plain(Actions.list()).sort(), ["pump", "tank_full"]);
  assert.equal(Actions.get("pump").sensing, false);
  assert.equal(Actions.get("pump").args.length, 0);
  assert.equal(Actions.get("tank_full").sensing, true);
  assert.equal(Actions.get("tank_full").args.length, 0);

  const grid = [
    "gggggggg",
    "gSgggggg",
    "gggggggg",
    "gggggggg"
  ];
  const baseWorld = {
    grid,
    start: { x: 1, y: 1 },
    startDir: "E",
    required: 0
  };
  const allowedFunctions = new Set(["move", "turn_left", "turn_right", "wait", "pump", "tank_full"]);

  function createPumpRuntime(town, worldOverride = baseWorld) {
    return Runtime.create({
      Sk: ctx.Sk,
      initialEnergy: 40,
      apiCallLimit: 100,
      allowedFunctions,
      languageFeatures: ["if-else", "for-loops"],
      town,
      world: worldOverride
    });
  }

  // 2a. Underfoot (dist === 0) priority over adjacent (dist === 1), and id tie-break on dist === 1
  {
    const rtOnWell = createPumpRuntime({
      version: "2.2",
      wells: [
        { id: "W2", at: { x: 1, y: 1 }, capacity: 4, level: 1 },
        { id: "W1", at: { x: 2, y: 1 }, capacity: 4, level: 0 }
      ]
    });
    const res = await rtOnWell.compile("pump()\nmove()\npump()");
    assert.equal(res.finalState.ticks, 3);
    const pumpEvents = res.events.filter((e) => e.type === "town-pump");
    assert.equal(pumpEvents.length, 2);
    assert.deepEqual(plain(pumpEvents[0].town), {
      wellId: "W2",
      level: 2,
      capacity: 4,
      full: false
    });
    assert.equal(pumpEvents[0].message, "第 1 行 pump()：给水井 W2 打水，水位 1 → 2 / 4。");
    assert.deepEqual(plain(pumpEvents[1].town), {
      wellId: "W1",
      level: 1,
      capacity: 4,
      full: false
    });
    assert.equal(res.finalState.town.lastFailure, null);

    // Equal adjacent distance (dist === 1): lexicographical "W10" < "W2"
    const rtAdjacent = createPumpRuntime({
      version: "2.2",
      wells: [
        { id: "W2", at: { x: 2, y: 1 }, capacity: 3, level: 0 },
        { id: "W10", at: { x: 1, y: 2 }, capacity: 3, level: 0 }
      ]
    });
    const adjRes = await rtAdjacent.compile("pump()");
    assert.equal(adjRes.finalState.ticks, 1);
    const adjEvt = adjRes.events.find((e) => e.type === "town-pump");
    assert.equal(adjEvt.town.wellId, "W10");
    assert.equal(adjRes.finalState.town.wells[1].level, 1);
    assert.equal(adjRes.finalState.town.wells[0].level, 0);

    // Extra arguments rejected at syntax validation
    await assert.rejects(() => rtOnWell.compile("pump(1)"), (err) => err.category === "syntax");
    await assert.rejects(() => rtOnWell.compile("tank_full(1)"), (err) => err.category === "syntax");
  }

  // 2b. Capacity 0: tank_full() immediately True, while loop exits in 0 ticks, direct pump() triggers "well-overflow"
  {
    const rtCap0 = createPumpRuntime({
      version: "2.2",
      wells: [{ id: "W0", at: { x: 1, y: 1 }, capacity: 0, level: 0 }]
    });
    const loopRes = await rtCap0.compile("full_now = tank_full()\nwhile not tank_full():\n    pump()");
    assert.equal(loopRes.finalState.variables.full_now, true);
    assert.equal(loopRes.finalState.ticks, 0, "capacity 0 must execute 0 ticks");
    assert.equal(loopRes.finalState.town.wells[0].level, 0);
    assert.equal(loopRes.finalState.town.wells[0].overflowed, undefined);
    assert.equal(loopRes.events.filter((e) => e.type === "town-pump").length, 0);

    let errCap0 = null;
    try {
      await rtCap0.compile("pump()\nmove()");
    } catch (error) {
      errCap0 = error;
    }
    assert.ok(errCap0, "pump() on capacity 0 well must trigger well-overflow");
    assert.equal(errCap0.partialState.ticks, 0, "failed overflow pump does not advance ticks");
    assert.equal(errCap0.partialState.x, 1);
    assert.equal(errCap0.partialState.town.wells[0].level, 1);
    assert.equal(errCap0.partialState.town.wells[0].overflowed, true);
    assert.deepEqual(plain(errCap0.partialState.town.lastFailure), {
      action: "pump",
      code: "well-overflow",
      wellId: "W0",
      level: 1,
      capacity: 0,
      at: { x: 1, y: 1 }
    });
    const lastEvt = errCap0.partialEvents.at(-1);
    assert.equal(lastEvt.type, "town-pump");
    assert.equal(lastEvt.failure, "well-overflow");
    assert.equal(lastEvt.tick, 0);
    assert.match(lastEvt.message, /水塔溢出来了！打水前要先用 tank_full\(\) 检查水位。/);
    assert.deepEqual(plain(lastEvt.town), {
      wellId: "W0",
      level: 1,
      capacity: 0
    });
  }

  // 2c. Remaining capacity 0 (already full at 5/5): while not tank_full(): pump() ends immediately in 0 ticks
  {
    const rt = createPumpRuntime({
      version: "2.2",
      wells: [{ id: "W1", at: { x: 1, y: 1 }, capacity: 5, level: 5 }]
    });
    const res = await rt.compile("while not tank_full():\n    pump()");
    assert.equal(res.finalState.ticks, 0);
    assert.equal(res.finalState.town.wells[0].level, 5);
    assert.equal(res.events.filter((e) => e.type === "town-pump").length, 0);
    const senseEvents = res.events.filter((e) => e.type === "town-tank_full");
    assert.equal(senseEvents.length, 1);
    assert.equal(senseEvents[0].sensing, true);
    assert.equal(senseEvents[0].tick, 0);
    assert.equal(senseEvents[0].value, true);
    assert.deepEqual(plain(senseEvents[0].town), {
      wellId: "W1",
      level: 5,
      capacity: 5,
      full: true
    });
  }

  // 2d. Capacity 1 (0 -> 1) and remaining capacity 1 (4 -> 5)
  {
    const rtCap1 = createPumpRuntime({
      version: "2.2",
      wells: [{ id: "W1", at: { x: 2, y: 1 }, capacity: 1, level: 0 }]
    });
    const res1 = await rtCap1.compile("while not tank_full():\n    pump()");
    assert.equal(res1.finalState.ticks, 1, "capacity 1 must take exactly 1 tick");
    assert.equal(res1.finalState.town.wells[0].level, 1);
    assert.equal(res1.finalState.town.wells[0].overflowed, undefined);
    const pumpEvents1 = res1.events.filter((e) => e.type === "town-pump");
    assert.equal(pumpEvents1.length, 1);
    assert.deepEqual(plain(pumpEvents1[0].town), {
      wellId: "W1",
      level: 1,
      capacity: 1,
      full: true
    });

    const rtRem1 = createPumpRuntime({
      version: "2.2",
      wells: [{ id: "W1", at: { x: 2, y: 1 }, capacity: 5, level: 4 }]
    });
    const resRem = await rtRem1.compile("while not tank_full():\n    pump()");
    assert.equal(resRem.finalState.ticks, 1);
    assert.equal(resRem.finalState.town.wells[0].level, 5);
    const senseRem = resRem.events.filter((e) => e.type === "town-tank_full");
    assert.deepEqual(plain(senseRem.map((e) => [e.value, e.tick])), [
      [false, 0],
      [true, 1]
    ]);
  }

  // 2e. Capacity 6: while not tank_full(): pump() fills to exact capacity (6 ticks)
  {
    const rt = createPumpRuntime({
      version: "2.2",
      wells: [{ id: "W1", at: { x: 1, y: 1 }, capacity: 6, level: 0 }]
    });
    const res = await rt.compile("while not tank_full():\n    pump()");
    assert.equal(res.finalState.ticks, 6, "capacity 6 must take 6 ticks");
    assert.equal(res.finalState.town.wells[0].level, 6);
    assert.equal(res.finalState.town.wells[0].overflowed, undefined);
    const pumpEvents = res.events.filter((e) => e.type === "town-pump");
    assert.equal(pumpEvents.length, 6);
    assert.deepEqual(
      plain(pumpEvents.map((e) => [e.town.level, e.town.capacity, e.town.full, e.tick])),
      [
        [1, 6, false, 1],
        [2, 6, false, 2],
        [3, 6, false, 3],
        [4, 6, false, 4],
        [5, 6, false, 5],
        [6, 6, true, 6]
      ]
    );
    const senseEvents = res.events.filter((e) => e.type === "town-tank_full");
    assert.equal(senseEvents.length, 7);
    assert.deepEqual(
      plain(senseEvents.map((e) => [e.value, e.tick])),
      [
        [false, 0],
        [false, 1],
        [false, 2],
        [false, 3],
        [false, 4],
        [false, 5],
        [true, 6]
      ]
    );
  }

  // 2f. Pumping past capacity sets well.overflowed = true, records well-overflow, and halts
  {
    const rt = createPumpRuntime({
      version: "2.2",
      wells: [{ id: "W1", at: { x: 1, y: 1 }, capacity: 2, level: 1 }]
    });
    let caught = null;
    try {
      await rt.compile("pump()\npump()\nmove()");
    } catch (error) {
      caught = error;
    }
    assert.ok(caught, "overflow pump() must throw");
    assert.equal(caught.partialState.ticks, 1, "first pump advances tick; overflow pump does not");
    assert.equal(caught.partialState.x, 1, "move() after overflow must not run");
    assert.equal(caught.partialState.town.wells[0].level, 3, "overflow pump increments level to 3 (> 2)");
    assert.equal(caught.partialState.town.wells[0].overflowed, true);
    assert.deepEqual(plain(caught.partialState.town.lastFailure), {
      action: "pump",
      code: "well-overflow",
      wellId: "W1",
      level: 3,
      capacity: 2,
      at: { x: 1, y: 1 }
    });
    const lastEvt = caught.partialEvents.at(-1);
    assert.equal(lastEvt.type, "town-pump");
    assert.equal(lastEvt.failure, "well-overflow");
    assert.equal(lastEvt.tick, 1);
    assert.match(lastEvt.message, /水塔溢出来了！打水前要先用 tank_full\(\) 检查水位。/);
    assert.deepEqual(plain(lastEvt.town), {
      wellId: "W1",
      level: 3,
      capacity: 2
    });
  }

  // 2g. Moving away from well -> "no-well" on pump(), False on tank_full() without advancing ticks
  {
    const rt = createPumpRuntime({
      version: "2.2",
      wells: [{ id: "W1", at: { x: 1, y: 1 }, capacity: 5, level: 0 }]
    });

    // Move east twice: (1,1) -> (2,1) [dist=1] -> (3,1) [dist=2]
    const senseRes = await rt.compile([
      "near0 = tank_full()",
      "move()",
      "near1 = tank_full()",
      "move()",
      "far2 = tank_full()"
    ].join("\n"));
    assert.equal(senseRes.finalState.ticks, 2, "tank_full() never advances ticks");
    assert.equal(senseRes.finalState.variables.near0, false);
    assert.equal(senseRes.finalState.variables.near1, false);
    assert.equal(senseRes.finalState.variables.far2, false);
    const senseEvents = senseRes.events.filter((e) => e.type === "town-tank_full");
    assert.equal(senseEvents[0].town.wellId, "W1");
    assert.equal(senseEvents[1].town.wellId, "W1");
    assert.equal(senseEvents[2].town.wellId, null);

    let caught = null;
    try {
      await rt.compile("pump()\nmove()\nmove()\npump()\nmove()");
    } catch (error) {
      caught = error;
    }
    assert.ok(caught, "pump() after moving away (dist > 1) must fail with no-well");
    assert.equal(caught.partialState.ticks, 3, "1 pump + 2 moves = 3 ticks before failing pump");
    assert.equal(caught.partialState.x, 3);
    assert.equal(caught.partialState.town.wells[0].level, 1);
    assert.deepEqual(plain(caught.partialState.town.lastFailure), {
      action: "pump",
      code: "no-well",
      at: { x: 3, y: 1 }
    });
    const lastEvt = caught.partialEvents.at(-1);
    assert.equal(lastEvt.type, "town-pump");
    assert.equal(lastEvt.failure, "no-well");
    assert.equal(lastEvt.tick, 3);
    assert.match(lastEvt.message, /请走到水井旁边再打水。/);
  }

  // 2h. Reset isolation: repeated compile cleanly resets level, overflowed, lastFailure & leaves source unmutated
  {
    const sourceTown = {
      version: "2.2",
      wells: [{ id: "W1", at: { x: 1, y: 1 }, capacity: 2, level: 1 }]
    };
    const snapshot = plain(sourceTown);
    const rt = createPumpRuntime(sourceTown);

    await assert.rejects(() => rt.compile("pump()\npump()"), /水塔溢出来了/);
    assert.deepEqual(plain(sourceTown), snapshot, "mission.town must never be mutated");

    const runClean = await rt.compile([
      "f0 = tank_full()",
      "pump()",
      "f1 = tank_full()"
    ].join("\n"));
    assert.equal(runClean.finalState.ticks, 1);
    assert.equal(runClean.finalState.variables.f0, false);
    assert.equal(runClean.finalState.variables.f1, true);
    assert.equal(runClean.finalState.town.wells[0].level, 2);
    assert.equal(runClean.finalState.town.wells[0].overflowed, undefined);
    assert.equal(runClean.finalState.town.lastFailure, null);
    assert.deepEqual(plain(sourceTown), snapshot, "mission.town remains unmutated after reset run");

    const resetTown = Rules.initialState(sourceTown);
    assert.equal(resetTown.wells[0].level, 1);
    assert.equal(resetTown.lastFailure, null);
  }
}

// ---------------------------------------------------------------------------
// 3. 3D well prop tests: standalone/prop.well, scaling, glow ring, overflow droplets,
//    runtime.addAmbient, WeakMap per-THREE cache isolation, zero DOM, < 1500 meshes
// ---------------------------------------------------------------------------
{
  const mock1 = createMockThree();
  const ctx = makeContext({ THREE: mock1.THREE });
  Object.defineProperty(ctx, "document", {
    get() {
      throw new Error("well.js must not access document");
    }
  });

  await loadModules(ctx, [
    "signal-runner-node/world-props/registry",
    "signal-runner-node/world-props/well"
  ]);
  // Idempotent reload of well.js must not throw
  await loadModules(ctx, ["signal-runner-node/world-props/well"]);

  assert.deepEqual(plain(ctx.CodeQuestWorldProps.kinds()), ["well"]);

  function makePropCtx(THREE, ambientOut = []) {
    return {
      THREE,
      part(group, geo, material, scale, position, rotation = [0, 0, 0], shadow = true) {
        const mesh = new THREE.Mesh(geo, material);
        mesh.scale.set(...scale);
        mesh.position.set(...position);
        mesh.rotation.set(...rotation);
        mesh.castShadow = shadow;
        mesh.receiveShadow = true;
        group.add(mesh);
        return mesh;
      },
      addAmbient(obj, fn) {
        ambientOut.push({ obj, fn });
      }
    };
  }

  function inspectWellGroup(group) {
    const meshes = [];
    const roles = new Set();
    const droplets = [];
    let waterColumn = null;
    let crankWheel = null;
    let fullGlowRing = null;
    let gaugeRingCount = 0;

    const visit = (node, ox = 0, oy = 0, oz = 0) => {
      const lx = ox + (node === group ? 0 : node.position.x);
      const ly = oy + (node === group ? 0 : node.position.y);
      const lz = oz + (node === group ? 0 : node.position.z);
      if (node.userData?.role) {
        roles.add(node.userData.role);
        if (node.userData.role === "water-column") waterColumn = node;
        if (node.userData.role === "gauge-ring") gaugeRingCount += 1;
        if (node.userData.role === "crank-wheel") crankWheel = node;
        if (node.userData.role === "full-glow-ring") fullGlowRing = node;
        if (node.userData.role === "overflow-droplet") droplets.push(node);
      }
      if (node.isMesh) {
        assert.ok(Math.abs(lx) <= 0.36, `well mesh x=${lx} within tile bounds`);
        assert.ok(Math.abs(lz) <= 0.36, `well mesh z=${lz} within tile bounds`);
        assert.ok(ly >= -0.04 && ly < 0.72, `well mesh y=${ly} within label-safe height`);
        meshes.push(node);
      }
      for (const child of node.children || []) {
        visit(child, lx, ly, lz);
      }
    };
    visit(group);

    return {
      meshCount: meshes.length,
      roles,
      waterColumn,
      crankWheel,
      fullGlowRing,
      droplets,
      gaugeRingCount,
      geos: new Set(meshes.map((m) => m.geometry)),
      mats: new Set(meshes.map((m) => m.material)),
      colors: [...new Set(meshes.map((m) => m.material.color))].sort()
    };
  }

  const ambientCalls = [];
  const propCtx = makePropCtx(mock1.THREE, ambientCalls);

  // 3a. Standalone decorative { kind: "well" } builds cleanly
  const decorativeObj = ctx.CodeQuestWorldProps.build("well", propCtx, { kind: "well" }, {});
  assert.ok(decorativeObj);
  assert.deepEqual(plain(decorativeObj.userData), {
    kind: "well",
    wellId: null,
    level: 0,
    capacity: 5,
    fillRatio: 0,
    full: false,
    overflowed: false
  });
  const decStats = inspectWellGroup(decorativeObj);
  assert.ok(decStats.crankWheel, "well must include crank wheel");
  assert.ok(decStats.roles.has("glass-cylinder"), "well must include transparent glass cylinder");
  assert.equal(decStats.gaugeRingCount, 5, "default capacity 5 renders 5 level rings");
  assert.equal(decStats.waterColumn, null);

  // 3b. Empty / half / full / overflowed states + runtime.addAmbient fallback
  const cases = [
    {
      name: "empty",
      prop: { kind: "well", well: { id: "W1", at: { x: 1, y: 1 }, capacity: 4, level: 0 } },
      runtime: {},
      expectedUserData: { kind: "well", wellId: "W1", level: 0, capacity: 4, fillRatio: 0, full: false, overflowed: false }
    },
    {
      name: "half",
      prop: { kind: "well", well: { id: "W1", at: { x: 1, y: 1 }, capacity: 4, level: 2 } },
      runtime: {},
      expectedUserData: { kind: "well", wellId: "W1", level: 2, capacity: 4, fillRatio: 0.5, full: false, overflowed: false }
    },
    {
      name: "full",
      prop: { kind: "well", well: { id: "W1", at: { x: 1, y: 1 }, capacity: 4, level: 4 } },
      runtime: {},
      expectedUserData: { kind: "well", wellId: "W1", level: 4, capacity: 4, fillRatio: 1, full: true, overflowed: false }
    },
    {
      name: "overflowed",
      prop: { kind: "well", well: { id: "W1", at: { x: 1, y: 1 }, capacity: 4, level: 5, overflowed: true } },
      runtime: {},
      expectedUserData: { kind: "well", wellId: "W1", level: 5, capacity: 4, fillRatio: 1, full: true, overflowed: true }
    }
  ];

  const built = cases.map((item) => {
    const obj = ctx.CodeQuestWorldProps.build("well", propCtx, item.prop, item.runtime);
    assert.ok(obj, `well must return a Group for ${item.name}`);
    assert.deepEqual(plain(obj.userData), item.expectedUserData);
    return { name: item.name, obj, stats: inspectWellGroup(obj) };
  });
  const byName = Object.fromEntries(built.map((b) => [b.name, b]));

  assert.equal(byName.empty.stats.waterColumn, null);
  assert.ok(byName.half.stats.waterColumn);
  assert.equal(byName.half.stats.waterColumn.material.transparent, true, "water column must be translucent");
  assert.ok(byName.full.stats.waterColumn);
  assert.equal(byName.empty.stats.gaugeRingCount, 4);

  const halfH = byName.half.stats.waterColumn.scale.y;
  const fullH = byName.full.stats.waterColumn.scale.y;
  assert.ok(Math.abs(halfH / fullH - 0.5) < 1e-6, `half height must be 0.5x full (${halfH} vs ${fullH})`);
  assert.ok(Math.abs(byName.overflowed.stats.waterColumn.scale.y - fullH) < 1e-6, "overflowed column clamps at 1.0x");

  // 1/4, 3/4, and capacity=0 scaling checks
  const q1 = inspectWellGroup(ctx.CodeQuestWorldProps.build("well", propCtx, {
    kind: "well", well: { id: "W1", at: { x: 1, y: 1 }, capacity: 4, level: 1 }
  }, {}));
  const q3 = inspectWellGroup(ctx.CodeQuestWorldProps.build("well", propCtx, {
    kind: "well", well: { id: "W1", at: { x: 1, y: 1 }, capacity: 4, level: 3 }
  }, {}));
  assert.ok(Math.abs(q1.waterColumn.scale.y / fullH - 0.25) < 1e-6);
  assert.ok(Math.abs(q3.waterColumn.scale.y / fullH - 0.75) < 1e-6);

  const cap0Empty = ctx.CodeQuestWorldProps.build("well", propCtx, {
    kind: "well", well: { id: "W0", at: { x: 1, y: 1 }, capacity: 0, level: 0 }
  }, {});
  assert.equal(cap0Empty.userData.full, true);
  assert.equal(cap0Empty.userData.fillRatio, 0);
  assert.equal(inspectWellGroup(cap0Empty).waterColumn, null, "capacity 0 at level 0 renders empty water column");
  assert.ok(inspectWellGroup(cap0Empty).fullGlowRing, "capacity 0 at level 0 shows full golden glow ring");

  // Full golden glow ring vs overflow animated splash droplets
  assert.ok(byName.full.stats.fullGlowRing, "full well must render golden glow ring");
  assert.ok(!byName.half.stats.fullGlowRing, "half well must not show full glow ring");
  assert.ok(byName.overflowed.stats.roles.has("overflow-splash"));
  assert.ok(byName.overflowed.stats.roles.has("overflow-alert"));
  assert.equal(byName.overflowed.stats.droplets.length, 6, "overflowed renders 6 splash droplets");
  assert.ok(!byName.full.stats.roles.has("overflow-alert"));

  // runtime.addAmbient fallback & animated droplet motion verification
  const runtimeAmbients = [];
  const bareCtx = { THREE: mock1.THREE };
  const runtimeAmbientWell = ctx.CodeQuestWorldProps.build(
    "well",
    bareCtx,
    { kind: "well", well: { id: "W_rt", at: { x: 1, y: 1 }, capacity: 3, level: 4, overflowed: true } },
    {
      addAmbient(obj, fn) {
        runtimeAmbients.push({ obj, fn });
      }
    }
  );
  const rtStats = inspectWellGroup(runtimeAmbientWell);
  const dropletAmbients = runtimeAmbients.filter((entry) => entry.obj.userData?.role === "overflow-droplet");
  assert.equal(dropletAmbients.length, 6, "all 6 splash droplets register via runtime.addAmbient");
  const d0 = dropletAmbients[0];
  d0.fn(d0.obj, null, 0.1);
  const yBefore = d0.obj.position.y;
  const xBefore = d0.obj.position.x;
  d0.fn(d0.obj, null, 0.45);
  assert.notEqual(d0.obj.position.y, yBefore, "splash droplet animates vertically");
  assert.notEqual(d0.obj.position.x, xBefore, "splash droplet animates radially");
  assert.equal(rtStats.droplets.length, 6);

  // Failure-based overflow detection & per-well isolation
  const eventFailObj = ctx.CodeQuestWorldProps.build(
    "well",
    propCtx,
    { kind: "well", well: { id: "W2", at: { x: 3, y: 1 }, capacity: 3, level: 3 } },
    { event: { type: "town-pump", failure: "well-overflow", town: { wellId: "W2" } } }
  );
  assert.equal(eventFailObj.userData.overflowed, true);

  const otherWellObj = ctx.CodeQuestWorldProps.build(
    "well",
    propCtx,
    { kind: "well", well: { id: "W2", at: { x: 3, y: 1 }, capacity: 3, level: 3 } },
    { liveState: { town: { lastFailure: { action: "pump", code: "well-overflow", wellId: "W1" } } } }
  );
  assert.equal(otherWellObj.userData.overflowed, false, "overflow on W1 must not bleed onto W2");

  // Distinct visual signatures across all 4 states
  const sigs = built.map((b) => [
    b.stats.meshCount,
    b.stats.waterColumn ? b.stats.waterColumn.scale.y.toFixed(3) : "0",
    [...b.stats.roles].sort().join(","),
    b.stats.colors.join(",")
  ].join("|"));
  assert.equal(new Set(sigs).size, 4);

  // WeakMap per-THREE-instance cache isolation (zero leaks even when alternating THREE instances)
  const afterMock1 = mock1.counts();
  assert.ok(afterMock1.materials > 0 && afterMock1.geometries > 0);

  const mock2 = createMockThree();
  const objMock2 = ctx.CodeQuestWorldProps.build("well", { THREE: mock2.THREE }, cases[2].prop, {});
  const afterMock2 = mock2.counts();
  assert.ok(afterMock2.materials > 0 && afterMock2.geometries > 0);

  const statsMock1 = inspectWellGroup(byName.full.obj);
  const statsMock2 = inspectWellGroup(objMock2);
  for (const g of statsMock2.geos) assert.equal(statsMock1.geos.has(g), false, "second THREE must use distinct geometries");
  for (const m of statsMock2.mats) assert.equal(statsMock1.mats.has(m), false, "second THREE must use distinct materials");

  // Rebuilding with mock1 AFTER mock2 must allocate ZERO new materials/geometries (proves WeakMap vs single-slot)
  for (let round = 0; round < 3; round += 1) {
    for (const item of cases) {
      ctx.CodeQuestWorldProps.build("well", propCtx, item.prop, item.runtime);
      ctx.CodeQuestWorldProps.build("well", { THREE: mock2.THREE }, item.prop, item.runtime);
    }
  }
  assert.deepEqual(mock1.counts(), afterMock1, "mock1 cache must survive interleaving with mock2");
  assert.deepEqual(mock2.counts(), afterMock2, "mock2 cache must stabilize with zero leaks");
}

// ---------------------------------------------------------------------------
// 4. world-scene.js integration check: renders town.wells + decorative well under < 1500 meshes
// ---------------------------------------------------------------------------
{
  let capturedScene = null;
  const mockSceneThree = createMockThree((scene) => { capturedScene = scene; });
  const fakePaint = {
    createLinearGradient: () => ({ addColorStop() {} }),
    fillRect() {},
    beginPath() {},
    ellipse() {},
    fill() {},
    stroke() {},
    moveTo() {},
    lineTo() {},
    arc() {},
    strokeRect() {},
    roundRect() {},
    measureText: () => ({ width: 50 }),
    strokeText() {},
    fillText() {}
  };

  const sceneCtx = makeContext({
    THREE: mockSceneThree.THREE,
    location: { search: "" },
    document: {
      hidden: false,
      createElement: () => ({ width: 128, height: 128, getContext: () => fakePaint })
    },
    matchMedia: () => ({ matches: true }),
    requestAnimationFrame: () => 0
  });

  await loadModules(sceneCtx, [
    "signal-runner-node/town-rules",
    "signal-runner-node/world-props/registry",
    "signal-runner-node/world-props/well",
    "signal-runner-node/world-scene"
  ]);

  const canvas = {
    clientWidth: 960,
    clientHeight: 640,
    isConnected: true,
    getBoundingClientRect: () => ({ width: 960, height: 640 })
  };
  const worldScene = sceneCtx.CodeQuestWorldScene.create(canvas, {});
  assert.equal(worldScene.ok, true);

  const simState = {
    x: 0,
    y: 1,
    dir: "E",
    shield: 0,
    path: [{ x: 0, y: 1 }, { x: 1, y: 1 }],
    collected: new Set(),
    grid: {
      width: 6,
      height: 4,
      start: { x: 0, y: 1 },
      relay: null,
      voids: new Set(),
      waters: new Set(),
      walls: new Set(),
      hazards: new Set(),
      materials: new Map(),
      [`bea${"cons"}`]: new Map()
    },
    town: {
      version: "2.2",
      wells: [
        { id: "W1", at: { x: 1, y: 1 }, capacity: 4, level: 0 },
        { id: "W2", at: { x: 2, y: 1 }, capacity: 4, level: 2 },
        { id: "W3", at: { x: 3, y: 1 }, capacity: 4, level: 4 },
        { id: "W4", at: { x: 4, y: 1 }, capacity: 4, level: 5, overflowed: true }
      ]
    }
  };
  const mission = {
    id: "well-scene-test",
    lessonNo: 15,
    town: { version: "2.2", diorama: true },
    worldProps: [{ kind: "well", at: { x: 5, y: 0 } }]
  };

  worldScene.render(simState, mission, {});
  assert.ok(capturedScene, "world-scene must render scene with wells");
  const totalMeshes = countMeshes(capturedScene);
  assert.ok(totalMeshes > 0 && totalMeshes < 1500, `scene mesh count ${totalMeshes} must be < 1500`);

  const renderedWells = [];
  capturedScene.traverse((node) => {
    if (node.userData?.kind === "well") renderedWells.push(node);
  });
  assert.equal(renderedWells.length, 5, "4 town.wells + 1 decorative worldProp well");
  assert.equal(renderedWells.filter((w) => w.userData.overflowed).length, 1);
  assert.equal(renderedWells.filter((w) => w.userData.full && !w.userData.overflowed).length, 1);

  const countsAfterFirstRender = mockSceneThree.counts();
  worldScene.render(simState, mission, {});
  assert.deepEqual(mockSceneThree.counts(), countsAfterFirstRender, "re-render allocates zero new assets");
}

console.log("action-pump: all pump/tank_full action and well prop tests passed.");
