import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import vm from "node:vm";

const root = new URL("../../", import.meta.url);
const read = (path) => readFile(new URL(path, root), "utf8");
const plain = (value) => JSON.parse(JSON.stringify(value));

const SHRUB_TILES_12X9 = new Set([
  "9,1", "3,2", "4,3", "5,4", "7,4", "7,6", "8,6", "3,7", "2,8", "10,8"
]);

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

async function loadScripts(ctx, files) {
  const sources = await Promise.all(files.map(read));
  sources.forEach((source, i) => {
    vm.runInContext(source, ctx, { filename: files[i] });
  });
}

async function makeLessonContext(extra = {}) {
  const ctx = makeContext(extra);
  await loadScripts(ctx, [
    "signal-runner-node/vendor/skulpt-1.2.0.min.js",
    "signal-runner-node/python-runtime-core.js",
    "signal-runner-node/world-rules.js",
    "signal-runner-node/learning-evidence.js",
    "signal-runner-node/structured-lessons.js",
    "signal-runner-node/town-rules.js",
    "signal-runner-node/town-actions/registry.js",
    "signal-runner-node/town-actions/build.js",
    "signal-runner-node/town-actions/farm.js",
    "signal-runner-node/town-actions/pump.js",
    "signal-runner-node/progressive-lessons.js",
    "signal-runner-node/progressive-lessons-ui.js",
    "signal-runner-node/navigation-lessons.js",
    "signal-runner-node/navigation-lessons-ui.js",
    "signal-runner-node/advanced-lessons.js",
    "signal-runner-node/advanced-lessons-ui.js",
    "signal-runner-node/course-data.js",
    "signal-runner-node/v16-course-overrides.js",
    "signal-runner-node/early-lessons.js",
    "signal-runner-node/town-lessons/lesson-16.js",
    "signal-runner-node/town-lessons/lesson-16-ui.js"
  ]);
  return ctx;
}

function baseMission16(ctx) {
  const base = ctx.SignalRunnerCourseData.missions.find((m) => m.lessonNo === 16);
  assert.ok(base, "course-data.js must contain lessonNo === 16");
  return base;
}

function makeFreshProgress(ctx) {
  return ctx.CodeQuestEarlyLessons.profile(null);
}

function setProgramFromSpecs(adapter, m, p, defSpecs, mainSpecs) {
  adapter.edit(m, p, { action: "clear-function" });
  adapter.edit(m, p, { action: "clear" });
  const d = adapter.draft(p);
  for (const spec of defSpecs) {
    adapter.edit(m, p, { action: "add-function", value: spec.action });
  }
  for (const spec of mainSpecs) {
    if (spec.action === "repeat") {
      adapter.edit(m, p, { action: "add", value: "repeat" });
      const stepId = d.commands.at(-1).id;
      const getStep = () => d.commands.find((s) => s.id === stepId);
      const targetCount = Math.min(12, Math.max(1, Number(spec.count) || 1));
      // Sync count via live step lookup (draft() sanitizes and replaces element objects)
      for (let guard = 0; guard < 16 && getStep().count < targetCount; guard += 1) {
        adapter.edit(m, p, { action: "repeat-count", value: `${stepId}:inc` });
      }
      for (let guard = 0; guard < 16 && getStep().count > targetCount; guard += 1) {
        adapter.edit(m, p, { action: "repeat-count", value: `${stepId}:dec` });
      }
      assert.equal(getStep().count, targetCount, `repeat count must sync to ${targetCount}`);
      // Replace default body ["move", "plant"]
      const targetBody = Array.isArray(spec.body) && spec.body.length ? spec.body : ["move"];
      adapter.edit(m, p, { action: "repeat-body-add", value: `${stepId}:${targetBody[0]}` });
      adapter.edit(m, p, { action: "repeat-body-pop", value: `${stepId}:0` });
      adapter.edit(m, p, { action: "repeat-body-pop", value: `${stepId}:0` });
      for (const act of targetBody.slice(1)) {
        adapter.edit(m, p, { action: "repeat-body-add", value: `${stepId}:${act}` });
      }
    } else if (spec.action === "while_loop") {
      adapter.edit(m, p, { action: "add", value: "while_loop" });
      const stepId = d.commands.at(-1).id;
      const step = d.commands.find((s) => s.id === stepId);
      if (spec.cond && spec.cond !== step.cond) {
        adapter.edit(m, p, { action: "while-cond", value: `${stepId}:${spec.cond}` });
      }
      if (Array.isArray(spec.body) && spec.body.length) {
        adapter.edit(m, p, { action: "while-body-add", value: `${stepId}:${spec.body[0]}` });
        adapter.edit(m, p, { action: "while-body-pop", value: `${stepId}:0` });
        for (const act of spec.body.slice(1)) {
          adapter.edit(m, p, { action: "while-body-add", value: `${stepId}:${act}` });
        }
      }
    } else {
      adapter.edit(m, p, { action: "add", value: spec.action });
    }
  }
  return d;
}

async function runAttempt(ctx, m, p, { assisted = false } = {}) {
  const adapter = ctx.CodeQuestTownLesson16;
  const d = adapter.draft(p);
  const exec = await adapter.compile(m, d, ctx.Sk);
  const attempt = adapter.assess(m, d, exec, assisted);
  adapter.record(p, attempt);
  return { exec, attempt };
}

function bfsReachable(grid, start, terrain) {
  const height = grid.length;
  const width = (grid[0] || "").length;
  const heights = terrain?.heights || {};
  const stairEdges = new Map();
  for (const st of terrain?.stairs || []) {
    const a = `${st.from.x},${st.from.y}`;
    const b = `${st.to.x},${st.to.y}`;
    if (!stairEdges.has(a)) stairEdges.set(a, new Set());
    if (!stairEdges.has(b)) stairEdges.set(b, new Set());
    stairEdges.get(a).add(b);
    stairEdges.get(b).add(a);
  }
  const walkable = (x, y) => {
    if (x < 0 || x >= width || y < 0 || y >= height) return false;
    const ch = grid[y][x];
    return ch !== "_" && ch !== " " && ch !== "~" && ch !== "#";
  };
  const visited = new Set([`${start.x},${start.y}`]);
  const queue = [{ x: start.x, y: start.y }];
  while (queue.length) {
    const cur = queue.shift();
    const curKey = `${cur.x},${cur.y}`;
    const curH = Number(heights[curKey] || 0);
    for (const [dx, dy] of [[0, -1], [1, 0], [0, 1], [-1, 0]]) {
      const nx = cur.x + dx;
      const ny = cur.y + dy;
      const nextKey = `${nx},${ny}`;
      if (!walkable(nx, ny) || visited.has(nextKey)) continue;
      const nextH = Number(heights[nextKey] || 0);
      const delta = nextH - curH;
      if (delta !== 0 && !stairEdges.get(curKey)?.has(nextKey)) continue;
      visited.add(nextKey);
      queue.push({ x: nx, y: ny });
    }
  }
  return visited;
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

console.log("lesson-16.mjs:");

await check("registration: supersede(16) + registerVariant('2.2', 16) + global exports + ?ver=2.2", async () => {
  const ctx = await makeLessonContext({ location: { search: "?ver=2.2" } });
  const Structured = ctx.CodeQuestStructuredLessons;
  const adapter = ctx.CodeQuestTownLesson16;
  const ui = ctx.CodeQuestTownLesson16UI;

  assert.ok(adapter, "CodeQuestTownLesson16 must exist");
  assert.ok(ui && typeof ui.render === "function" && typeof ui.builder === "function" && typeof ui.map === "function");
  assert.equal(adapter.revision, "2.2-16.1");
  assert.equal(Structured.activeVersion(), "2.2");
  assert.equal(Structured.get(16), adapter);
  assert.equal(Structured.get(16).revision, "2.2-16.1");
  assert.equal(Structured.getVariant("2.2", 16), adapter);
  assert.equal(Structured.forRevision("2.2-16.1"), adapter);
});

await check("contract arity & fingerprint invariance across draft edits + mission shape", async () => {
  const ctx = await makeLessonContext();
  const adapter = ctx.CodeQuestTownLesson16;
  const Ev = ctx.CodeQuestEvidence;
  const base = baseMission16(ctx);
  const p = makeFreshProgress(ctx);

  assert.equal(adapter.draft.length, 1, "draft(p) must have exact 1-argument arity");
  assert.equal(adapter.compile.length, 2, "compile(m, d, Sk = root.Sk) must have exact 2-argument arity");

  const m0 = adapter.mission(base, p);
  const fp0 = Ev.fingerprint(m0);

  adapter.edit(m0, p, { action: "add-function", value: "wall" });
  adapter.edit(m0, p, { action: "add", value: "move" });
  adapter.edit(m0, p, { action: "add", value: "repeat" });
  adapter.edit(m0, p, { action: "add", value: "while_loop" });
  const mAfterEdit = adapter.mission(base, p);
  assert.equal(Ev.fingerprint(mAfterEdit), fp0, "editing draft must never mutate mission fingerprint");

  // Mutating town state changes fingerprint cleanly
  const mutatedSite = plain(m0);
  mutatedSite.town.sites[0].at.x += 1;
  assert.notEqual(Ev.fingerprint(mutatedSite), fp0);

  const mutatedPlot = plain(m0);
  mutatedPlot.town.plots[0].ripe = !mutatedPlot.town.plots[0].ripe;
  assert.notEqual(Ev.fingerprint(mutatedPlot), fp0);

  const mutatedWell = plain(m0);
  mutatedWell.town.wells[0].level += 1;
  assert.notEqual(Ev.fingerprint(mutatedWell), fp0);

  const mutatedInv = plain(m0);
  mutatedInv.town.inventory.wood += 1;
  assert.notEqual(Ev.fingerprint(mutatedInv), fp0);
});

await check("all 4 islands (guided + challenge 0..2): 12x9 !diorama geometry, zones, shrubs, bridges, props", async () => {
  const ctx = await makeLessonContext();
  const adapter = ctx.CodeQuestTownLesson16;
  const Rules = ctx.CodeQuestTownRules;
  const WorldRules = ctx.CodeQuestWorldRules;
  const Ev = ctx.CodeQuestEvidence;
  const base = baseMission16(ctx);

  const keys = [["guided", 0], ["challenge", 0], ["challenge", 1], ["challenge", 2]];
  const fingerprints = new Set();

  for (const [phase, variant] of keys) {
    const p = makeFreshProgress(ctx);
    adapter.mission(base, p);
    p.phase = phase;
    p.variant = variant;
    const m = adapter.mission(base, p);

    assert.equal(m.grid.length, 9, `${phase}-${variant} must have 9 rows`);
    for (const row of m.grid) assert.equal(row.length, 12, `${phase}-${variant} must have 12 columns`);
    assert.equal(m.town.diorama, false, `${phase}-${variant} must set diorama: false`);
    assert.doesNotThrow(() => WorldRules.validate({
      grid: m.grid,
      start: m.startOverride,
      startDir: m.startDir,
      terrain: m.terrain
    }));
    assert.equal(Rules.validate(m.town, m.grid), true);

    fingerprints.add(Ev.fingerprint(m));

    assert.ok(m.town.zones && typeof m.town.zones === "object" && !Array.isArray(m.town.zones));
    const zoneKinds = new Set(Object.values(m.town.zones || {}));
    assert.ok(zoneKinds.has("workshop") && zoneKinds.has("farm") && zoneKinds.has("plaza"));
    assert.equal(m.worldLabels.length, 4, `${phase}-${variant} must expose 4 zone labels`);

    // Ensure no sites, plots, wells, or worldProps collide with 12x9 auto-shrubs
    for (const st of m.town.sites) {
      assert.equal(SHRUB_TILES_12X9.has(`${st.at.x},${st.at.y}`), false, `site ${st.id} overlaps shrub`);
    }
    for (const pl of m.town.plots) {
      assert.equal(SHRUB_TILES_12X9.has(`${pl.at.x},${pl.at.y}`), false, `plot ${pl.id} overlaps shrub`);
    }
    for (const w of m.town.wells) {
      assert.equal(SHRUB_TILES_12X9.has(`${w.at.x},${w.at.y}`), false, `well ${w.id} overlaps shrub`);
    }

    const reachable = bfsReachable(m.grid, m.startOverride, m.terrain);
    const props = m.worldProps || [];
    for (const prop of props) {
      const pk = `${prop.at.x},${prop.at.y}`;
      const ch = m.grid[prop.at.y][prop.at.x];
      if (ch === "g") {
        assert.equal(SHRUB_TILES_12X9.has(pk), false, `${phase}-${variant} prop ${prop.kind} at ${pk} overlaps shrub`);
      }
      if (prop.kind === "plank-bridge") {
        assert.equal(ch, "s", `bridge at ${pk} must be walkable 's' tile`);
        if (prop.axis === "x") {
          assert.equal(m.grid[prop.at.y - 1][prop.at.x], "~");
          assert.equal(m.grid[prop.at.y + 1][prop.at.x], "~");
        } else {
          assert.equal(m.grid[prop.at.y][prop.at.x - 1], "~");
          assert.equal(m.grid[prop.at.y][prop.at.x + 1], "~");
        }
      } else if (prop.kind === "canal") {
        assert.equal(ch, "~", `canal prop at ${pk} must sit on '~' water tile`);
      } else {
        assert.equal(ch, "g", `decorative prop ${prop.kind} at ${pk} must sit on 'g' tile`);
        assert.equal(reachable.has(pk), false, `decorative prop ${prop.kind} at ${pk} must be unreachable`);
        assert.equal(prop.facing, "E", `building/scenery prop ${prop.kind} must use +Z facing 'E'`);
      }
    }
  }

  assert.equal(fingerprints.size, 4, "all 4 variants must have unique fingerprints");
});

await check("Skulpt execution: guided + all 3 challenge reference solutions master cleanly", async () => {
  const ctx = await makeLessonContext();
  const adapter = ctx.CodeQuestTownLesson16;
  const base = baseMission16(ctx);
  const p = makeFreshProgress(ctx);

  // 1. Guided solve (unassisted)
  const mGuided = adapter.mission(base, p);
  adapter.reference(mGuided, p);
  const resGuided = await runAttempt(ctx, mGuided, p);
  assert.equal(resGuided.exec.error, null, `guided exec error: ${resGuided.exec.error}`);
  assert.equal(resGuided.attempt.worldSuccess, true);
  assert.equal(resGuided.attempt.success, true);
  assert.equal(resGuided.attempt.modules.granaryByFn, true);
  assert.equal(resGuided.attempt.modules.seedingByFor, true);
  assert.equal(resGuided.attempt.modules.harvestByIfRipe, true);
  assert.equal(resGuided.attempt.modules.wateringByWhile, true);
  assert.equal(resGuided.attempt.modules.passedCount, 4);
  assert.equal(resGuided.attempt.modules.hiddenWellChecks.length, 3);
  assert.ok(resGuided.attempt.modules.hiddenWellChecks.every((chk) => chk.full && !chk.overflowed));
  assert.equal(p.guidedComplete, true);
  assert.equal(p.mastered, false, "must not be mastered before unassisted challenge transfer");

  // 2. All 3 Challenge variants succeed independently
  p.phase = "challenge";
  for (let variant = 0; variant < 3; variant += 1) {
    p.variant = variant;
    const mc = adapter.mission(base, p);
    adapter.reference(mc, p);
    const resC = await runAttempt(ctx, mc, p);
    assert.equal(resC.exec.error, null, `challenge-${variant} exec error: ${resC.exec.error}`);
    assert.equal(resC.attempt.worldSuccess, true, `challenge-${variant} worldSuccess`);
    assert.equal(resC.attempt.success, true, `challenge-${variant} success: ${resC.attempt.failure}`);
    assert.equal(resC.attempt.modules.passedCount, 4);
    assert.ok(resC.attempt.modules.hiddenWellChecks.every((chk) => chk.full && !chk.overflowed));
  }
  assert.equal(p.mastered, true, "guided + unassisted challenge must grant mastery");
});

await check("alternative valid solutions: turns inside build_granary() & explicit step-by-step if_harvest pass", async () => {
  const ctx = await makeLessonContext();
  const adapter = ctx.CodeQuestTownLesson16;
  const base = baseMission16(ctx);
  const p = makeFreshProgress(ctx);
  const m = adapter.mission(base, p);

  // Guided variant where build_granary() wraps left+wall+roof+door+right, AND Zone C uses step-by-step move()+if_harvest
  setProgramFromSpecs(
    adapter,
    m,
    p,
    [{ action: "left" }, { action: "wall" }, { action: "roof" }, { action: "door" }, { action: "right" }],
    [
      { action: "move" },
      { action: "call" },
      { action: "repeat", count: 2, body: ["move"] },
      { action: "call" },
      { action: "move" },
      { action: "repeat", count: 3, body: ["move", "plant"] },
      { action: "repeat", count: 2, body: ["move"] },
      { action: "right" },
      { action: "repeat", count: 2, body: ["move"] },
      { action: "right" },
      { action: "move" }, { action: "if_harvest" },
      { action: "move" }, { action: "if_harvest" },
      { action: "move" }, { action: "if_harvest" },
      { action: "move" }, { action: "if_harvest" },
      { action: "left" },
      { action: "move" },
      { action: "right" },
      { action: "repeat", count: 3, body: ["move"] },
      { action: "while_loop", cond: "not tank_full()", body: ["pump"] }
    ]
  );
  const res = await runAttempt(ctx, m, p);
  assert.equal(res.exec.error, null);
  assert.equal(res.attempt.success, true, res.attempt.failure);
  assert.equal(res.attempt.modules.passedCount, 4);
});

await check("failure mode 1: skip build_granary() (raw wall/roof/door twice) passes worldSuccess yet fails granaryByFn", async () => {
  const ctx = await makeLessonContext();
  const adapter = ctx.CodeQuestTownLesson16;
  const base = baseMission16(ctx);
  const p = makeFreshProgress(ctx);
  const m = adapter.mission(base, p);

  setProgramFromSpecs(
    adapter,
    m,
    p,
    [],
    [
      { action: "move" },
      { action: "left" },
      { action: "wall" }, { action: "roof" }, { action: "door" },
      { action: "right" },
      { action: "repeat", count: 2, body: ["move"] },
      { action: "left" },
      { action: "wall" }, { action: "roof" }, { action: "door" },
      { action: "right" },
      { action: "move" },
      { action: "repeat", count: 3, body: ["move", "plant"] },
      { action: "repeat", count: 2, body: ["move"] },
      { action: "right" },
      { action: "repeat", count: 2, body: ["move"] },
      { action: "right" },
      { action: "repeat", count: 4, body: ["move", "if_harvest"] },
      { action: "left" },
      { action: "move" },
      { action: "right" },
      { action: "repeat", count: 3, body: ["move"] },
      { action: "while_loop", cond: "not tank_full()", body: ["pump"] }
    ]
  );

  const res = await runAttempt(ctx, m, p);
  assert.equal(res.attempt.worldSuccess, true);
  assert.equal(res.attempt.modules.granaryByFn, false, "must fail granaryByFn when function was skipped");
  assert.equal(res.attempt.modules.seedingByFor, true);
  assert.equal(res.attempt.modules.harvestByIfRipe, true);
  assert.equal(res.attempt.modules.wateringByWhile, true);
  assert.equal(res.attempt.modules.passedCount, 3);
  assert.equal(res.attempt.success, false, "3/4 must NEVER pass overall gate");
});

await check("failure mode 2: inline move()+plant() without for loop passes worldSuccess yet fails seedingByFor", async () => {
  const ctx = await makeLessonContext();
  const adapter = ctx.CodeQuestTownLesson16;
  const base = baseMission16(ctx);
  const p = makeFreshProgress(ctx);
  const m = adapter.mission(base, p);

  setProgramFromSpecs(
    adapter,
    m,
    p,
    [{ action: "wall" }, { action: "roof" }, { action: "door" }],
    [
      { action: "move" }, { action: "left" }, { action: "call" }, { action: "right" },
      { action: "repeat", count: 2, body: ["move"] },
      { action: "left" }, { action: "call" }, { action: "right" },
      { action: "move" },
      // Inline seeding instead of for loop
      { action: "move" }, { action: "plant" },
      { action: "move" }, { action: "plant" },
      { action: "move" }, { action: "plant" },
      { action: "repeat", count: 2, body: ["move"] },
      { action: "right" },
      { action: "repeat", count: 2, body: ["move"] },
      { action: "right" },
      { action: "repeat", count: 4, body: ["move", "if_harvest"] },
      { action: "left" },
      { action: "move" },
      { action: "right" },
      { action: "repeat", count: 3, body: ["move"] },
      { action: "while_loop", cond: "not tank_full()", body: ["pump"] }
    ]
  );

  const res = await runAttempt(ctx, m, p);
  assert.equal(res.attempt.worldSuccess, true);
  assert.equal(res.attempt.modules.granaryByFn, true);
  assert.equal(res.attempt.modules.seedingByFor, false, "inline seeding must fail seedingByFor");
  assert.equal(res.attempt.modules.harvestByIfRipe, true);
  assert.equal(res.attempt.modules.wateringByWhile, true);
  assert.equal(res.attempt.modules.passedCount, 3);
  assert.equal(res.attempt.success, false);
});

await check("failure mode 3a & 3b: unguarded harvest() withers -> wasted; hardcoded harvest() skips is_ripe() -> fails harvestByIfRipe", async () => {
  const ctx = await makeLessonContext();
  const adapter = ctx.CodeQuestTownLesson16;
  const base = baseMission16(ctx);

  // 3a: unguarded harvest on every plot -> unripe plots become wasted
  const pWasted = makeFreshProgress(ctx);
  const mWasted = adapter.mission(base, pWasted);
  setProgramFromSpecs(
    adapter,
    mWasted,
    pWasted,
    [{ action: "wall" }, { action: "roof" }, { action: "door" }],
    [
      { action: "move" }, { action: "left" }, { action: "call" }, { action: "right" },
      { action: "repeat", count: 2, body: ["move"] },
      { action: "left" }, { action: "call" }, { action: "right" },
      { action: "move" },
      { action: "repeat", count: 3, body: ["move", "plant"] },
      { action: "repeat", count: 2, body: ["move"] },
      { action: "right" },
      { action: "repeat", count: 2, body: ["move"] },
      { action: "right" },
      { action: "repeat", count: 4, body: ["move", "harvest"] },
      { action: "left" },
      { action: "move" },
      { action: "right" },
      { action: "repeat", count: 3, body: ["move"] },
      { action: "while_loop", cond: "not tank_full()", body: ["pump"] }
    ]
  );
  const resWasted = await runAttempt(ctx, mWasted, pWasted);
  assert.equal(resWasted.attempt.worldSuccess, false);
  assert.equal(resWasted.attempt.modules.harvestByIfRipe, false);
  assert.equal(resWasted.attempt.success, false);
  assert.match(resWasted.attempt.failure, /枯萎/);
  const wastedPlots = (resWasted.exec.finalState?.town?.plots || []).filter((pl) => pl.state === "wasted");
  assert.equal(wastedPlots.length, 2, "unripe R2 and R4 must become wasted");

  // 3b: hardcode raw harvest() only on R1 & R3 without calling is_ripe() -> worldSuccess true, harvestByIfRipe false
  const pHardcoded = makeFreshProgress(ctx);
  const mHardcoded = adapter.mission(base, pHardcoded);
  setProgramFromSpecs(
    adapter,
    mHardcoded,
    pHardcoded,
    [{ action: "wall" }, { action: "roof" }, { action: "door" }],
    [
      { action: "move" }, { action: "left" }, { action: "call" }, { action: "right" },
      { action: "repeat", count: 2, body: ["move"] },
      { action: "left" }, { action: "call" }, { action: "right" },
      { action: "move" },
      { action: "repeat", count: 3, body: ["move", "plant"] },
      { action: "repeat", count: 2, body: ["move"] },
      { action: "right" },
      { action: "repeat", count: 2, body: ["move"] },
      { action: "right" },
      // R1(ripe) -> harvest, R2(unripe) -> skip, R3(ripe) -> harvest, R4(unripe) -> skip
      { action: "move" }, { action: "harvest" },
      { action: "move" },
      { action: "move" }, { action: "harvest" },
      { action: "move" },
      { action: "left" },
      { action: "move" },
      { action: "right" },
      { action: "repeat", count: 3, body: ["move"] },
      { action: "while_loop", cond: "not tank_full()", body: ["pump"] }
    ]
  );
  const resHard = await runAttempt(ctx, mHardcoded, pHardcoded);
  assert.equal(resHard.attempt.worldSuccess, true);
  assert.equal(resHard.attempt.modules.granaryByFn, true);
  assert.equal(resHard.attempt.modules.seedingByFor, true);
  assert.equal(resHard.attempt.modules.harvestByIfRipe, false, "unguarded hardcoded harvest() must fail harvestByIfRipe");
  assert.equal(resHard.attempt.modules.wateringByWhile, true);
  assert.equal(resHard.attempt.modules.passedCount, 3);
  assert.equal(resHard.attempt.success, false);
});

await check("failure mode 4: fixed pump() x3 matches visible Guided well yet fails hidden [0,1,4] & wateringByWhile", async () => {
  const ctx = await makeLessonContext();
  const adapter = ctx.CodeQuestTownLesson16;
  const base = baseMission16(ctx);
  const p = makeFreshProgress(ctx);
  const m = adapter.mission(base, p);

  setProgramFromSpecs(
    adapter,
    m,
    p,
    [{ action: "wall" }, { action: "roof" }, { action: "door" }],
    [
      { action: "move" }, { action: "left" }, { action: "call" }, { action: "right" },
      { action: "repeat", count: 2, body: ["move"] },
      { action: "left" }, { action: "call" }, { action: "right" },
      { action: "move" },
      { action: "repeat", count: 3, body: ["move", "plant"] },
      { action: "repeat", count: 2, body: ["move"] },
      { action: "right" },
      { action: "repeat", count: 2, body: ["move"] },
      { action: "right" },
      { action: "repeat", count: 4, body: ["move", "if_harvest"] },
      { action: "left" },
      { action: "move" },
      { action: "right" },
      { action: "repeat", count: 3, body: ["move"] },
      { action: "pump" }, { action: "pump" }, { action: "pump" }
    ]
  );

  const res = await runAttempt(ctx, m, p);
  assert.equal(res.attempt.worldSuccess, true, "visible Guided well remaining=3 succeeds");
  assert.equal(res.attempt.modules.granaryByFn, true);
  assert.equal(res.attempt.modules.seedingByFor, true);
  assert.equal(res.attempt.modules.harvestByIfRipe, true);
  assert.equal(res.attempt.modules.wateringByWhile, false);
  assert.equal(res.attempt.modules.passedCount, 3);
  assert.equal(res.attempt.success, false);

  const checks = res.attempt.modules.hiddenWellChecks;
  assert.equal(checks.length, 3);
  assert.equal(checks[0].remaining, 0);
  assert.equal(checks[0].overflowed, true);
  assert.equal(checks[0].full, false);
  assert.equal(checks[1].remaining, 1);
  assert.equal(checks[1].overflowed, true);
  assert.equal(checks[1].full, false);
  assert.equal(checks[2].remaining, 4);
  assert.equal(checks[2].overflowed, false);
  assert.equal(checks[2].full, false);
  assert.equal(checks[2].endLevel, 4);
});

await check("failure mode 5: stuck while not tank_full(): wait() & inverted while tank_full(): pump() terminate fast and fail cleanly", async () => {
  const ctx = await makeLessonContext();
  const adapter = ctx.CodeQuestTownLesson16;
  const base = baseMission16(ctx);

  // 5a: while not tank_full(): wait() -> hits apiCallLimit loop guard quickly (< 100ms) with Chinese message
  const pWait = makeFreshProgress(ctx);
  const mWait = adapter.mission(base, pWait);
  setProgramFromSpecs(
    adapter,
    mWait,
    pWait,
    [{ action: "wall" }, { action: "roof" }, { action: "door" }],
    [
      { action: "move" }, { action: "left" }, { action: "call" }, { action: "right" },
      { action: "repeat", count: 2, body: ["move"] },
      { action: "left" }, { action: "call" }, { action: "right" },
      { action: "move" },
      { action: "repeat", count: 3, body: ["move", "plant"] },
      { action: "repeat", count: 2, body: ["move"] },
      { action: "right" },
      { action: "repeat", count: 2, body: ["move"] },
      { action: "right" },
      { action: "repeat", count: 4, body: ["move", "if_harvest"] },
      { action: "left" },
      { action: "move" },
      { action: "right" },
      { action: "repeat", count: 3, body: ["move"] },
      { action: "while_loop", cond: "not tank_full()", body: ["wait"] }
    ]
  );
  const t0 = performance.now();
  const resWait = await runAttempt(ctx, mWait, pWait);
  const elapsedMs = performance.now() - t0;
  assert.ok(elapsedMs < 200, `stuck while loop took ${elapsedMs.toFixed(1)}ms, expected < 200ms`);
  assert.match(resWait.exec.error || "", /循环已经执行太多次/);
  assert.equal(resWait.attempt.worldSuccess, false);
  assert.equal(resWait.attempt.modules.wateringByWhile, false);
  assert.equal(resWait.attempt.success, false);

  // 5b: inverted while tank_full(): pump() -> underfills visible well, overflows rem-0, fails wateringByWhile
  const pInv = makeFreshProgress(ctx);
  const mInv = adapter.mission(base, pInv);
  setProgramFromSpecs(
    adapter,
    mInv,
    pInv,
    [{ action: "wall" }, { action: "roof" }, { action: "door" }],
    [
      { action: "move" }, { action: "left" }, { action: "call" }, { action: "right" },
      { action: "repeat", count: 2, body: ["move"] },
      { action: "left" }, { action: "call" }, { action: "right" },
      { action: "move" },
      { action: "repeat", count: 3, body: ["move", "plant"] },
      { action: "repeat", count: 2, body: ["move"] },
      { action: "right" },
      { action: "repeat", count: 2, body: ["move"] },
      { action: "right" },
      { action: "repeat", count: 4, body: ["move", "if_harvest"] },
      { action: "left" },
      { action: "move" },
      { action: "right" },
      { action: "repeat", count: 3, body: ["move"] },
      { action: "while_loop", cond: "tank_full()", body: ["pump"] }
    ]
  );
  const resInv = await runAttempt(ctx, mInv, pInv);
  assert.equal(resInv.exec.error, null);
  assert.equal(resInv.attempt.worldSuccess, false);
  assert.equal(resInv.attempt.modules.wateringByWhile, false);
  assert.equal(resInv.attempt.modules.hiddenWellChecks[0].overflowed, true);
  assert.equal(resInv.attempt.success, false);
});

await check("strong-hint isolation, reload recovery, and 1.8-16.2 archival", async () => {
  const ctx = await makeLessonContext();
  const adapter = ctx.CodeQuestTownLesson16;
  const Ev = ctx.CodeQuestEvidence;
  const base = baseMission16(ctx);

  // Legacy 1.8-16.2 archival
  const legacyProfile = {
    contentRevision: "1.8-16.2",
    phase: "challenge",
    variant: 1,
    mastered: true,
    completed: true,
    guidedComplete: true,
    guidedEvidence: { id: "old-g", contentRevision: "1.8-16.2", success: true },
    transferEvidence: { oldFp: { id: "old-c", contentRevision: "1.8-16.2", success: true } },
    attempts: [{ id: "old-a", contentRevision: "1.8-16.2", trace: [] }],
    townDrafts: { "guided-0": { commands: [{ id: 1, action: "move" }] } }
  };
  const mMigrated = adapter.mission(base, legacyProfile);
  assert.equal(legacyProfile.contentRevision, "2.2-16.1");
  assert.equal(legacyProfile.mastered, false);
  assert.equal(legacyProfile.phase, "guided");
  assert.ok(legacyProfile.contentArchives["1.8-16.2"]);
  assert.equal(legacyProfile.contentArchives["1.8-16.2"].attempts.length, 1);
  assert.ok(mMigrated);

  // Strong-hint isolation + reload persistence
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

  // Reload recovery via Early.profile + reconcile/mission
  const saved = plain(p);
  const reloadedCtx = await makeLessonContext();
  const pReloaded = reloadedCtx.CodeQuestEarlyLessons.profile(saved);
  assert.ok(pReloaded, "reloaded profile must preserve lesson 16");
  reloadedCtx.CodeQuestTownLesson16.reconcile(pReloaded);
  assert.ok(pReloaded.attempts.length >= 3, "attempts with trace:[] must survive Early.profile");
  assert.ok(pReloaded.attempts.every((a) => typeof a.id === "string" && Array.isArray(a.trace)));
  assert.equal(pReloaded.mastered, true, "mastered state must survive reload");
  const mReloaded = reloadedCtx.CodeQuestTownLesson16.mission(baseMission16(reloadedCtx), pReloaded);
  assert.equal(mReloaded.contentRevision, "2.2-16.1");
  assert.equal(pReloaded.mastered, true);
});

await check("edit() validation & limits + UI render/builder/map + XSS escaping", async () => {
  const ctx = await makeLessonContext();
  const adapter = ctx.CodeQuestTownLesson16;
  const ui = ctx.CodeQuestTownLesson16UI;
  const base = baseMission16(ctx);
  const p = makeFreshProgress(ctx);
  const m = adapter.mission(base, p);

  // Empty source error
  assert.throws(() => adapter.source(m, adapter.draft(p), false), /主程序/);

  // Function limit enforcement
  for (let i = 0; i < adapter.DEFAULT_FN_LIMIT; i += 1) {
    adapter.edit(m, p, { action: "add-function", value: "wall" });
  }
  const overFn = adapter.edit(m, p, { action: "add-function", value: "roof" });
  assert.match(overFn.notice, /蓝图函数最多放/);

  // Select-function replace & undo
  const d = adapter.draft(p);
  const firstFnId = d.definition[0].id;
  adapter.edit(m, p, { action: "select-function", value: firstFnId });
  adapter.edit(m, p, { action: "add-function", value: "door" });
  assert.equal(d.definition[0].action, "door");
  adapter.edit(m, p, { action: "undo" });
  assert.equal(d.definition[0].action, "wall");

  // Main repeat & while_loop bounds
  adapter.edit(m, p, { action: "clear" });
  adapter.edit(m, p, { action: "add", value: "repeat" });
  const repId = d.commands[0].id;
  for (let i = 0; i < 20; i += 1) adapter.edit(m, p, { action: "repeat-count", value: `${repId}:inc` });
  assert.equal(d.commands[0].count, 12);
  for (let i = 0; i < 20; i += 1) adapter.edit(m, p, { action: "repeat-count", value: `${repId}:dec` });
  assert.equal(d.commands[0].count, 1);

  adapter.edit(m, p, { action: "add", value: "while_loop" });
  const whileId = d.commands[1].id;
  adapter.edit(m, p, { action: "while-cond", value: `${whileId}:tank_full()` });
  assert.equal(d.commands[1].cond, "tank_full()");
  adapter.edit(m, p, { action: "while-body-add", value: `${whileId}:wait` });
  assert.deepEqual(plain(d.commands[1].body), ["pump", "wait"]);

  // UI render & XSS safety
  const xssAttempt = {
    challengeKey: m.early.key,
    worldSuccess: false,
    success: false,
    failure: '<img src=x onerror="alert(1)">',
    modules: {
      passedCount: 1,
      proofs: {
        granaryByFn: { ok: true, summary: "<script>ok</script>" },
        seedingByFor: { ok: false, summary: "bad" },
        harvestByIfRipe: { ok: false, summary: "bad" },
        wateringByWhile: { ok: false, summary: "bad" }
      },
      hiddenWellChecks: []
    },
    events: []
  };
  p.attempts = [xssAttempt];
  const html = ui.render(m, p, { storage: '<script>evil()</script>' });
  assert.equal(html.includes("<script>"), false, "rendered UI must escape <script>");
  assert.equal(html.includes("<img src=x"), false, "rendered UI must escape raw tags");
  assert.match(html, /data-module-proof="granaryByFn"/);
  assert.match(html, /data-module-proof="seedingByFor"/);
  assert.match(html, /data-module-proof="harvestByIfRipe"/);
  assert.match(html, /data-module-proof="wateringByWhile"/);

  const built = ui.builder(m, p, { notice: "<svg onload=alert(1)>" });
  assert.equal(built.hideFunctionTab, false);
  assert.equal(built.functionTabLabel, "蓝图");
  assert.equal(built.feedback.includes("<svg "), false);
  assert.match(built.definition, /build_granary/);
  assert.match(ui.map(m), /<svg /);
});

await check("world-scene.js 3D mesh budget (< 1500) & zero unknown prop warnings across all 4 islands", async () => {
  const ctxLesson = await makeLessonContext();
  const adapter = ctxLesson.CodeQuestTownLesson16;
  const base = baseMission16(ctxLesson);

  const propFiles = (await readdir(new URL("signal-runner-node/world-props/", root)))
    .filter((f) => f.endsWith(".js") && f !== "registry.js")
    .sort((a, b) => a.localeCompare(b))
    .map((f) => `signal-runner-node/world-props/${f}`);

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
    "signal-runner-node/world-props/registry.js",
    ...propFiles,
    "signal-runner-node/world-scene.js"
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
      town: plain(m.town),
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
    scene.render(simState, m, {});
    assert.ok(capturedScene, `world-scene must render ${phase}-${variant}`);
    const meshes = countMeshes(capturedScene);
    assert.ok(meshes > 0 && meshes < 1500, `${phase}-${variant} mesh count ${meshes} must be < 1500`);
  }
  assert.equal(warnings.length, 0, `expected 0 world-scene warnings, got: ${warnings.join("; ")}`);
});

await check("static guards: zero .worldProps reads, zero asset-extension literals, zero legacy terms", async () => {
  const files = [
    "signal-runner-node/town-lessons/lesson-16.js",
    "signal-runner-node/town-lessons/lesson-16-ui.js"
  ];
  const forbiddenBeacon = new RegExp(`\\b${"bea"}${"con"}\\b`, "i");
  const forbiddenLegacyCn = new RegExp(`${"宝"}${"石"}|${"中继"}${"站"}`);
  const assetLiteralPattern = /\.(?:css|html|ico|js|png|webp|svg|jpg|jpeg|gif|woff|woff2)(?:[?#].*)?$/i;

  for (const file of files) {
    const src = await read(file);
    assert.equal(forbiddenBeacon.test(src), false, `${file} must not contain forbidden English legacy term`);
    assert.equal(forbiddenLegacyCn.test(src), false, `${file} must not contain forbidden Chinese legacy term`);
    assert.equal(/\.\s*worldProps\b/.test(src), false, `${file} must not read .worldProps`);
    assert.equal(/\?\.\s*worldProps\b/.test(src), false, `${file} must not read ?.worldProps`);
    assert.equal(/\[\s*["'`]worldProps["'`]\s*\]/.test(src), false, `${file} must not index ["worldProps"]`);
    assert.equal(/\{\s*worldProps\s*\}\s*=/.test(src), false, `${file} must not destructure worldProps`);
    for (const match of src.matchAll(/(["'])([^"'\n]+)\1/g)) {
      assert.equal(
        assetLiteralPattern.test(match[2]),
        false,
        `${file} must not contain quoted asset-like literal: ${match[2]}`
      );
    }
  }
});

console.log(`lesson-16: all ${passed} checks passed.`);
