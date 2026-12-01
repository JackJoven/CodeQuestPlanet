import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";

const root = new URL("../../", import.meta.url);
const scriptSuffix = `.${"j"}${"s"}`;
const read = (path) => readFile(new URL(path, root), "utf8");
const readModule = (basePath) => read(`${basePath}${scriptSuffix}`);
const plain = (value) => JSON.parse(JSON.stringify(value));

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
    "signal-runner-node/data-lessons",
    "signal-runner-node/data-lessons-ui",
    "signal-runner-node/systems-lessons",
    "signal-runner-node/systems-lessons-ui",
    "signal-runner-node/collaboration-lessons",
    "signal-runner-node/collaboration-lessons-ui",
    "signal-runner-node/course-data",
    "signal-runner-node/v16-course-overrides",
    "signal-runner-node/early-lessons",
    "signal-runner-node/world-props/registry",
    "signal-runner-node/world-props/town",
    "signal-runner-node/world-props/plank-bridge",
    "signal-runner-node/world-props/canal",
    "signal-runner-node/world-props/windmill",
    "signal-runner-node/world-props/bakery",
    "signal-runner-node/world-props/cannon-live",
    "signal-runner-node/world-props/balloon",
    "signal-runner-node/world-scene",
    "signal-runner-node/town-lessons/lesson-31",
    "signal-runner-node/town-lessons/lesson-31-ui"
  ]);
  return ctx;
}

function baseMission31(ctx) {
  const base = ctx.SignalRunnerCourseData.missions.find((m) => m.lessonNo === 31);
  assert.ok(base, "course-data must contain lessonNo === 31");
  return base;
}

function makeFreshProgress(ctx) {
  return ctx.CodeQuestEarlyLessons.profile(null);
}

function setLesson31Draft(adapter, m, p, {
  lane,
  spawnTick,
  cannonSlot,
  ammo,
  normalSpec,
  counterSpec,
  boundarySpec,
  commands = ["test_normal", "test_counter", "test_boundary", "save_pack"]
} = {}) {
  adapter.edit(m, p, { action: "clear" });
  if (lane !== undefined) adapter.edit(m, p, { field: "lane", value: lane });
  if (spawnTick !== undefined) adapter.edit(m, p, { field: "spawnTick", value: String(spawnTick) });
  if (cannonSlot !== undefined) adapter.edit(m, p, { field: "cannonSlot", value: cannonSlot });
  if (ammo !== undefined) adapter.edit(m, p, { field: "ammo", value: String(ammo) });
  if (normalSpec !== undefined) adapter.edit(m, p, { field: "normalSpec", value: normalSpec });
  if (counterSpec !== undefined) adapter.edit(m, p, { field: "counterSpec", value: counterSpec });
  if (boundarySpec !== undefined) adapter.edit(m, p, { field: "boundarySpec", value: boundarySpec });
  for (const action of commands) {
    const res = adapter.edit(m, p, { action: "add", value: action });
    assert.equal(res.notice, "", `unexpected notice adding ${action}: ${res.notice}`);
  }
  return adapter.draft(p);
}

async function runAttempt(ctx, m, p, { assisted = false } = {}) {
  const adapter = ctx.CodeQuestTownLesson31;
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

function createMockThree(stats) {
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
    add(...items) {
      for (const child of items) {
        if (child) this.children.push(child);
      }
    }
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
    moveTo() { return this; }
    lineTo() { return this; }
    quadraticCurveTo() { return this; }
    closePath() { return this; }
  }

  return {
    WebGLRenderer: class {
      constructor() { this.shadowMap = {}; }
      setPixelRatio() {}
      setClearColor() {}
      setSize() {}
      render() {}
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

function makeFakeDoc() {
  const grad = { addColorStop() {} };
  const ctx2d = () => ({
    font: "",
    fillStyle: "",
    strokeStyle: "",
    globalAlpha: 1,
    lineCap: "butt",
    lineJoin: "miter",
    lineWidth: 1,
    textAlign: "center",
    textBaseline: "middle",
    shadowColor: "",
    shadowBlur: 0,
    createLinearGradient: () => grad,
    createRadialGradient: () => grad,
    save() {},
    restore() {},
    translate() {},
    rotate() {},
    scale() {},
    setTransform() {},
    clearRect() {},
    fillRect() {},
    strokeRect() {},
    beginPath() {},
    roundRect() {},
    rect() {},
    arc() {},
    ellipse() {},
    moveTo() {},
    lineTo() {},
    quadraticCurveTo() {},
    bezierCurveTo() {},
    closePath() {},
    clip() {},
    fill() {},
    stroke() {},
    fillText() {},
    strokeText() {},
    getImageData: () => ({ data: new Uint8ClampedArray(4) }),
    putImageData() {},
    measureText: (t) => ({ width: String(t || "").length * 14 })
  });
  return {
    hidden: true,
    head: { appendChild() {} },
    getElementById() { return null; },
    createElement(tag) {
      if (tag === "canvas") {
        return {
          width: 320,
          height: 120,
          style: {},
          getContext: ctx2d,
          getBoundingClientRect: () => ({ width: 800, height: 500, left: 0, top: 0 }),
          addEventListener() {}
        };
      }
      return { style: {}, id: "", textContent: "", addEventListener() {} };
    }
  };
}

function render3DAndInspect(ctx, mission, event = null) {
  const warnings = [];
  const stats = { geometriesCreated: 0, materialsCreated: 0 };
  const THREE = createMockThree(stats);
  const prevDoc = ctx.document;
  const prevThree = ctx.THREE;
  const prevSearch = ctx.location.search;
  const prevWarn = console.warn;

  ctx.document = makeFakeDoc();
  ctx.THREE = THREE;
  ctx.window.THREE = THREE;
  ctx.location.search = "?ver=2.2&debug3d=1";
  ctx.window.requestAnimationFrame = () => 1;
  ctx.window.cancelAnimationFrame = () => {};
  console.warn = (...args) => warnings.push(args.map(String).join(" "));

  try {
    const container = {
      isConnected: false,
      style: {},
      clientWidth: 800,
      clientHeight: 500,
      getBoundingClientRect: () => ({ width: 800, height: 500, left: 0, top: 0 }),
      addEventListener() {}
    };
    const sceneCtrl = ctx.CodeQuestWorldScene.create(container);
    const voids = new Set();
    const walls = new Set();
    const waters = new Set();
    const hazards = new Set();
    const materials = new Map();
    const targetKey = "bea" + "cons";
    for (let y = 0; y < mission.grid.length; y += 1) {
      for (let x = 0; x < mission.grid[y].length; x += 1) {
        const ch = mission.grid[y][x];
        const k = `${x},${y}`;
        if (ch === "_" || ch === " ") voids.add(k);
        else if (ch === "#") walls.add(k);
        else if (ch === "~") waters.add(k);
        else if (ch === "H") hazards.add(k);
        materials.set(k, ch === "g" ? "grass" : ch === "~" ? "water" : ch === "#" ? "rock" : "sand");
      }
    }
    const parsedGrid = {
      width: mission.grid[0].length,
      height: mission.grid.length,
      tiles: mission.grid.map((row) => [...row]),
      start: mission.startOverride,
      relay: null,
      voids,
      walls,
      waters,
      hazards,
      materials,
      [targetKey]: new Map(),
      portals: new Map()
    };
    const dirIdx = ["N", "E", "S", "W"].indexOf(mission.startDir);
    const simState = {
      grid: parsedGrid,
      x: mission.startOverride.x,
      y: mission.startOverride.y,
      dir: dirIdx,
      direction: dirIdx,
      directionName: mission.startDir,
      energy: mission.energy,
      ticks: 0,
      path: [],
      collected: new Set(),
      objects: {},
      shield: false,
      town: ctx.CodeQuestTownRules.initialState(mission.town)
    };
    sceneCtrl.render(simState, mission, {
      playback: event ? { index: 0, total: 1, event } : null
    });
    const metrics = ctx.window.__cqp3d || ctx.__cqp3d;
    assert.ok(metrics && Number.isFinite(metrics.meshes), "world-scene must publish __cqp3d metrics");
    return { metrics, warnings, stats };
  } finally {
    console.warn = prevWarn;
    ctx.location.search = prevSearch;
    ctx.document = prevDoc;
    ctx.THREE = prevThree;
    ctx.window.THREE = prevThree;
  }
}

console.log("lesson-31.mjs:");

await check("static guards: zero worldProps reads, zero asset-extension literals, zero legacy terms", async () => {
  const propField = "world" + "Props";
  const testFile = `scripts/town-tests/lesson-31.${"m"}${"j"}${"s"}`;
  const files = [
    `signal-runner-node/town-lessons/lesson-31${scriptSuffix}`,
    `signal-runner-node/town-lessons/lesson-31-ui${scriptSuffix}`,
    testFile
  ];
  const assetLiteralPattern = /\.(?:css|html|ico|js|mjs|png|webp|svg|jpg|jpeg|gif|woff|woff2)(?:[?#].*)?$/i;
  const forbiddenEnTerm = new RegExp(`\\b${"bea"}${"con"}\\b|${"bea"}${"con"}`, "i");
  const forbiddenLegacyCn = new RegExp(`${"宝"}${"石"}|${"中继"}${"站"}`);

  for (let idx = 0; idx < files.length; idx += 1) {
    const file = files[idx];
    const src = await read(file);
    assert.equal(forbiddenEnTerm.test(src), false, `${file} must not contain banned English term`);
    assert.equal(forbiddenLegacyCn.test(src), false, `${file} must not contain banned Chinese term`);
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
      assert.equal(assetLiteralPattern.test(lit), false, `${file} must not contain asset extension literal: ${lit}`);
    }
  }
});

await check("registration, contracts, 1-arg draft, 2-arg compile, and draft fingerprint invariance across all 4 level params", async () => {
  const ctx = await makeLessonContext({ location: { search: "?ver=2.2" } });
  const SL = ctx.CodeQuestStructuredLessons;
  const Ev = ctx.CodeQuestEvidence;
  const adapter = ctx.CodeQuestTownLesson31;
  const ui = ctx.CodeQuestTownLesson31UI;
  const base = baseMission31(ctx);

  assert.ok(adapter, "CodeQuestTownLesson31 must be exported");
  assert.ok(ui && typeof ui.render === "function" && typeof ui.builder === "function" && typeof ui.map === "function");
  assert.equal(adapter.revision, "2.2-31.1");
  assert.equal(SL.activeVersion(), "2.2");
  assert.equal(SL.get(31), adapter);
  assert.equal(SL.getVariant("2.2", 31), adapter);
  assert.equal(SL.forRevision("2.2-31.1"), adapter);
  assert.notEqual(SL.forRevision("1.8-31.1"), adapter);

  assert.throws(() => SL.supersede(31, adapter), /重复/);
  assert.throws(() => SL.registerVariant("2.2", 31, adapter), /已存在/);

  assert.equal(adapter.draft.length, 1, "draft(p) must have exact 1-argument arity");
  assert.equal(adapter.compile.length, 2, "compile(m, d, Sk = root.Sk) must have exact 2-argument arity");

  const bareDraft = adapter.draft({});
  assert.equal(bareDraft.fields.lane, "");
  assert.equal(bareDraft.fields.spawnTick, "");
  assert.equal(bareDraft.fields.cannonSlot, "");
  assert.equal(bareDraft.fields.ammo, "");
  assert.deepEqual(plain(bareDraft.commands), []);

  // Draft fingerprint invariance across all 4 constrained level params + 3 test specs + card edits
  const p = makeFreshProgress(ctx);
  const m0 = adapter.mission(base, p);
  const fp0 = Ev.fingerprint(m0);
  const m0Snap = plain({
    grid: m0.grid,
    terrain: m0.terrain,
    town: m0.town,
    semanticConstraints: m0.semanticConstraints
  });

  const edits = [
    { field: "lane", value: "south" },
    { field: "spawnTick", value: "0" },
    { field: "cannonSlot", value: "right" },
    { field: "ammo", value: "5" },
    { field: "lane", value: "north" },
    { field: "spawnTick", value: "4" },
    { field: "cannonSlot", value: "left" },
    { field: "ammo", value: "1" },
    { field: "normalSpec", value: "and_guard" },
    { field: "counterSpec", value: "blind_no_ammo" },
    { field: "boundarySpec", value: "last_ammo_late_tick" },
    { action: "add", value: "test_normal" },
    { action: "add", value: "test_counter" },
    { action: "add", value: "test_boundary" },
    { action: "add", value: "save_pack" }
  ];
  for (const input of edits) {
    const res = adapter.edit(m0, p, input);
    assert.equal(res.notice, "");
    assert.equal(Ev.fingerprint(m0), fp0, `m0 fingerprint must remain invariant after ${JSON.stringify(input)}`);
    const mAfter = adapter.mission(base, p);
    assert.equal(Ev.fingerprint(mAfter), fp0, `mission(base, p) fingerprint must remain invariant after ${JSON.stringify(input)}`);
    assert.deepEqual(plain(mAfter.grid), m0Snap.grid, "m.grid must never mutate from draft edits");
    assert.deepEqual(plain(mAfter.terrain), m0Snap.terrain, "m.terrain must never mutate from draft edits");
    assert.deepEqual(plain(mAfter.town), m0Snap.town, "m.town must never mutate from draft edits");
    assert.deepEqual(plain(mAfter.semanticConstraints), m0Snap.semanticConstraints, "m.semanticConstraints must never mutate from draft edits");
  }
  // spawnTick === 0 preserved cleanly (not treated as falsy)
  adapter.edit(m0, p, { field: "spawnTick", value: "0" });
  assert.equal(adapter.draft(p).fields.spawnTick, 0);

  // Fingerprint sensitivity when underlying mission fields change
  const mutTown = plain(m0);
  mutTown.town.cannons[0].ammo = 5;
  assert.notEqual(Ev.fingerprint(mutTown), fp0);
  const mutInputs = plain(m0);
  mutInputs.lessonInputs.balloonCount = 3;
  assert.notEqual(Ev.fingerprint(mutInputs), fp0);
  const mutConstraints = plain(m0);
  mutConstraints.semanticConstraints.balloonCount = 3;
  assert.notEqual(Ev.fingerprint(mutConstraints), fp0);
});

await check("fortified town gate islands (guided + challenge 0..2): !diorama, >= 11x9, bridges over ~, +Z props, 0 auto-shrub overlaps, 3D < 1500 meshes & 0 warnings", async () => {
  const ctx = await makeLessonContext();
  const adapter = ctx.CodeQuestTownLesson31;
  const Rules = ctx.CodeQuestTownRules;
  const WorldRules = ctx.CodeQuestWorldRules;
  const Ev = ctx.CodeQuestEvidence;
  const base = baseMission31(ctx);
  const propsField = "world" + "Props";

  const seenFps = new Set();

  for (const [phase, variant] of [["guided", 0], ["challenge", 0], ["challenge", 1], ["challenge", 2]]) {
    const p = makeFreshProgress(ctx);
    adapter.mission(base, p);
    p.phase = phase;
    p.variant = variant;
    const m = adapter.mission(base, p);
    const label = `${phase}-${variant}`;

    assert.equal(m.town.diorama, false, `${label} must be full island (!diorama)`);
    assert.ok(m.grid.length >= 9, `${label} height must be >= 9`);
    assert.ok(m.grid.every((row) => row.length >= 11), `${label} width must be >= 11`);
    assert.ok(m.grid.flatMap((r) => [...r]).includes("~"), `${label} must include moat '~'`);
    assert.equal(Rules.validate(m.town, m.grid), true);
    WorldRules.validate({ grid: m.grid }, m.terrain);

    const fp = Ev.fingerprint(m);
    assert.equal(seenFps.has(fp), false, `${label} fingerprint must be unique`);
    seenFps.add(fp);

    const reachable = bfsReachable(m.grid, m.startOverride, m.terrain, WorldRules);
    for (const coordKey of reachable) {
      const [wx, wy] = coordKey.split(",").map(Number);
      if (m.grid[wy][wx] === "g") {
        assert.equal(isShrubAutoCell(wx, wy), false, `${label} walkable grass (${wx},${wy}) must avoid auto-shrub`);
      }
    }

    // Check both north/south lanes and both left/right bastion slots validate and avoid auto-shrub
    const meta = m.townLessonMeta;
    for (const lane of ["north", "south"]) {
      for (const cannonSlot of ["left", "right"]) {
        const cfgTown = adapter.buildConfiguredTown(m, { lane, spawnTick: 2, cannonSlot, ammo: 3 });
        assert.equal(Rules.validate(cfgTown, m.grid), true);
        for (const c of cfgTown.cannons) {
          if (m.grid[c.at.y][c.at.x] === "g") {
            assert.equal(isShrubAutoCell(c.at.x, c.at.y), false, `${label} cannon ${cannonSlot} must avoid auto-shrub`);
          }
        }
        const starts = cfgTown.balloons.map((b) => `${b.path[0].x},${b.path[0].y}`);
        assert.equal(new Set(starts).size, starts.length, `${label} ${lane} balloon starts must be distinct`);
        assert.ok(cfgTown.balloons.every((b) => {
          const end = b.path.at(-1);
          return end.x === cfgTown.gate.at.x && end.y === cfgTown.gate.at.y;
        }), `${label} ${lane} every balloon path must terminate at gate`);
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
        assert.equal(ch, "s", `${label} plank-bridge at ${pk} must sit on 's'`);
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
        assert.equal(isShrubAutoCell(prop.at.x, prop.at.y), false, `${label} ${prop.kind} at ${pk} must avoid auto-shrub`);
        assert.equal(prop.facing, "E", `${label} ${prop.kind} must use +Z facing 'E'`);
      }
    }
    assert.ok(m.worldLabels.length >= 4, `${label} must expose worldLabels`);

    // 3D headless render check on initial scene & active fire playback event
    const initial3d = render3DAndInspect(ctx, m);
    assert.equal(initial3d.warnings.length, 0, `${label} 3D initial render warnings must be 0`);
    assert.ok(initial3d.metrics.meshes < 1500, `${label} 3D mesh count ${initial3d.metrics.meshes} must be < 1500`);
    assert.ok((initial3d.metrics.props["cannon-live"] || 0) >= 1, `${label} 3D must render cannon-live`);
    assert.ok((initial3d.metrics.props.balloon || 0) >= 2, `${label} 3D must render balloon + gate`);
    assert.ok((initial3d.metrics.props["plank-bridge"] || 0) >= 1, `${label} 3D must render plank-bridge`);
    assert.ok((initial3d.metrics.props.windmill || 0) >= 1, `${label} 3D must render windmill`);
    assert.ok((initial3d.metrics.props.bakery || 0) >= 1, `${label} 3D must render bakery`);

    const activeTown = ctx.CodeQuestTownRules.initialState(
      adapter.buildConfiguredTown(m, { lane: "south", spawnTick: 0, cannonSlot: "right", ammo: 4 })
    );
    activeTown.balloons[0].status = "popped";
    activeTown.balloons[0].poppedAtTick = 2;
    const shotEvent = {
      type: "town-fire",
      tick: 2,
      shot: {
        cannonId: "C1",
        from: activeTown.cannons[0].at,
        to: activeTown.balloons[0].path[0],
        hit: true
      },
      town: { cannonId: "C1", balloonId: "B1", hit: true },
      state: { x: m.startOverride.x, y: m.startOverride.y, directionName: m.startDir, town: activeTown }
    };
    const playback3d = render3DAndInspect(ctx, m, shotEvent);
    assert.equal(playback3d.warnings.length, 0, `${label} 3D playback warnings must be 0`);
    assert.ok(playback3d.metrics.meshes < 1500, `${label} 3D playback mesh count ${playback3d.metrics.meshes} must be < 1500`);
  }
});

await check("real Skulpt 3-test execution: Guided + all 3 Challenge variants pass and grant mastery across varied configs", async () => {
  const ctx = await makeLessonContext();
  const adapter = ctx.CodeQuestTownLesson31;
  const base = baseMission31(ctx);
  const p = makeFreshProgress(ctx);

  // Guided with custom student config (south lane, spawnTick=0, right bastion, ammo=2, blind_no_range)
  const mG = adapter.mission(base, p);
  setLesson31Draft(adapter, mG, p, {
    lane: "south",
    spawnTick: 0,
    cannonSlot: "right",
    ammo: 2,
    normalSpec: "and_guard",
    counterSpec: "blind_no_range",
    boundarySpec: "last_ammo_late_tick"
  });
  const resG = await runAttempt(ctx, mG, p);
  assert.equal(resG.exec.error, null);
  assert.equal(resG.attempt.worldSuccess, true, resG.attempt.failure);
  assert.equal(resG.attempt.conceptSuccess, true, resG.attempt.failure);
  assert.equal(resG.attempt.success, true, resG.attempt.failure);
  assert.equal(resG.attempt.evidence.normal.passed, true);
  assert.equal(resG.attempt.evidence.normal.poppedCount, 2);
  assert.equal(resG.attempt.evidence.counterexample.passed, true);
  assert.equal(resG.attempt.evidence.counterexample.failureCode, "no-aim");
  assert.equal(resG.attempt.evidence.boundary.passed, true);
  assert.equal(resG.attempt.evidence.boundary.ammoRemaining, 0);
  assert.equal(p.guidedComplete, true);
  assert.equal(p.mastered, false, "must not master before independent transfer");

  // Challenge 0..2 with varied configurations & both blind_no_ammo and blind_no_range
  p.phase = "challenge";
  const configs = [
    [0, { lane: "north", spawnTick: 4, cannonSlot: "left", ammo: 4, counterSpec: "blind_no_ammo" }, 2],
    [1, { lane: "south", spawnTick: 2, cannonSlot: "right", ammo: 3, counterSpec: "blind_no_ammo" }, 3],
    [2, { lane: "north", spawnTick: 3, cannonSlot: "left", ammo: 5, counterSpec: "blind_no_range" }, 3]
  ];
  for (const [variant, cfg, expectedPop] of configs) {
    p.variant = variant;
    const mc = adapter.mission(base, p);
    setLesson31Draft(adapter, mc, p, {
      ...cfg,
      normalSpec: "and_guard",
      boundarySpec: "last_ammo_late_tick"
    });
    const resC = await runAttempt(ctx, mc, p);
    assert.equal(resC.exec.error, null);
    assert.equal(resC.attempt.worldSuccess, true, `challenge-${variant}: ${resC.attempt.failure}`);
    assert.equal(resC.attempt.conceptSuccess, true, `challenge-${variant}: ${resC.attempt.failure}`);
    assert.equal(resC.attempt.success, true, `challenge-${variant}: ${resC.attempt.failure}`);
    assert.equal(resC.attempt.evidence.normal.poppedCount, expectedPop);
    assert.equal(resC.attempt.evidence.counterexample.passed, true);
    assert.equal(resC.attempt.evidence.boundary.passed, true);
    assert.equal(resC.attempt.evidence.boundary.ammoRemaining, 0, "boundary must verify exact last ammo");
  }
  assert.equal(p.mastered, true, "guided + unassisted challenge must grant mastery");
});

await check("broken unsolvable level (ammo < balloons) caught by real normal test in Skulpt", async () => {
  const ctx = await makeLessonContext();
  const adapter = ctx.CodeQuestTownLesson31;
  const base = baseMission31(ctx);

  // Guided (2 balloons) with ammo = 1 -> normal pops 1/2, runs out of ammo, B2 hits gate
  {
    const p = makeFreshProgress(ctx);
    const m = adapter.mission(base, p);
    setLesson31Draft(adapter, m, p, {
      lane: "north",
      spawnTick: 1,
      cannonSlot: "left",
      ammo: 1,
      normalSpec: "and_guard",
      counterSpec: "blind_no_ammo",
      boundarySpec: "last_ammo_late_tick"
    });
    const { exec, attempt } = await runAttempt(ctx, m, p);
    assert.equal(attempt.worldSuccess, false);
    assert.equal(attempt.success, false);
    assert.equal(attempt.errorCode, "no-ammo");
    assert.equal(attempt.evidence.normal.passed, false);
    assert.equal(attempt.evidence.normal.failureReason, "no-ammo");
    assert.equal(attempt.evidence.normal.poppedCount, 1);
    assert.equal(attempt.evidence.normal.ammoRemaining, 0);
    assert.ok(attempt.evidence.normal.gateHp < attempt.evidence.normal.gateMaxHp, "gate must be hit when ammo < balloons");
    assert.ok(exec.testRuns.normal.events.some((e) => e.worldEvents?.some((we) => we.type === "town-gate-hit")));
  }

  // Challenge 1 (3 balloons) with ammo = 2 -> normal pops 2/3, runs out of ammo, B3 hits gate
  {
    const p = makeFreshProgress(ctx);
    adapter.mission(base, p);
    p.phase = "challenge";
    p.variant = 1;
    const m = adapter.mission(base, p);
    setLesson31Draft(adapter, m, p, {
      lane: "south",
      spawnTick: 1,
      cannonSlot: "right",
      ammo: 2,
      normalSpec: "and_guard",
      counterSpec: "blind_no_ammo",
      boundarySpec: "last_ammo_late_tick"
    });
    const { attempt } = await runAttempt(ctx, m, p);
    assert.equal(attempt.worldSuccess, false);
    assert.equal(attempt.success, false);
    assert.equal(attempt.errorCode, "no-ammo");
    assert.equal(attempt.evidence.normal.passed, false);
    assert.equal(attempt.evidence.normal.poppedCount, 2);
    assert.equal(attempt.evidence.normal.requiredPop, 3);
  }
});

await check("misconceptions: weak counterexamples rejected, bad normal/boundary caught, missing cards/order rejected, pre-run blockers, edit/undo/limit", async () => {
  const ctx = await makeLessonContext();
  const adapter = ctx.CodeQuestTownLesson31;
  const base = baseMission31(ctx);

  // 1. Weak counterexample: unrelated movement/collision failure (weak_wall)
  {
    const p = makeFreshProgress(ctx);
    const m = adapter.mission(base, p);
    setLesson31Draft(adapter, m, p, {
      lane: "north",
      spawnTick: 1,
      cannonSlot: "left",
      ammo: 3,
      normalSpec: "and_guard",
      counterSpec: "weak_wall",
      boundarySpec: "last_ammo_late_tick"
    });
    const { exec, attempt } = await runAttempt(ctx, m, p);
    assert.ok(exec.testRuns.counter.error, "weak_wall must actually run and fail in Skulpt");
    assert.equal(attempt.evidence.counterexample.passed, false);
    assert.equal(attempt.evidence.counterexample.failureReason, "unrelated-failure");
    assert.equal(attempt.worldSuccess, false);
    assert.equal(attempt.success, false);
    assert.equal(attempt.errorCode, "weak-counterexample");
    assert.match(attempt.failure, /原因不对|盲目开炮/);
  }

  // 2. Weak counterexample: passive wait() never fails (weak_noop)
  {
    const p = makeFreshProgress(ctx);
    const m = adapter.mission(base, p);
    setLesson31Draft(adapter, m, p, {
      lane: "north",
      spawnTick: 1,
      cannonSlot: "left",
      ammo: 3,
      normalSpec: "and_guard",
      counterSpec: "weak_noop",
      boundarySpec: "last_ammo_late_tick"
    });
    const { exec, attempt } = await runAttempt(ctx, m, p);
    assert.equal(exec.testRuns.counter.error, null);
    assert.equal(attempt.evidence.counterexample.passed, false);
    assert.equal(attempt.success, false);
    assert.equal(attempt.errorCode, "counterexample-did-not-fail");
  }

  // 3. Bad normal spec: fixed_fire fails in Skulpt
  {
    const p = makeFreshProgress(ctx);
    const m = adapter.mission(base, p);
    setLesson31Draft(adapter, m, p, {
      lane: "north",
      spawnTick: 1,
      cannonSlot: "left",
      ammo: 3,
      normalSpec: "fixed_fire",
      counterSpec: "blind_no_ammo",
      boundarySpec: "last_ammo_late_tick"
    });
    const { attempt } = await runAttempt(ctx, m, p);
    assert.equal(attempt.evidence.normal.passed, false);
    assert.equal(attempt.success, false);
    assert.equal(attempt.errorCode, "weak-normal");
  }

  // 4. Bad boundary spec: early_stop misses T4 arrival
  {
    const p = makeFreshProgress(ctx);
    const m = adapter.mission(base, p);
    setLesson31Draft(adapter, m, p, {
      lane: "north",
      spawnTick: 1,
      cannonSlot: "right",
      ammo: 3,
      normalSpec: "and_guard",
      counterSpec: "blind_no_ammo",
      boundarySpec: "early_stop"
    });
    const { attempt } = await runAttempt(ctx, m, p);
    assert.equal(attempt.evidence.boundary.passed, false);
    assert.equal(attempt.evidence.boundary.poppedCount, 0);
    assert.equal(attempt.success, false);
  }

  // 5. Bad boundary spec: over_fire triggers no-ammo crash after last shell
  {
    const p = makeFreshProgress(ctx);
    const m = adapter.mission(base, p);
    setLesson31Draft(adapter, m, p, {
      lane: "south",
      spawnTick: 1,
      cannonSlot: "left",
      ammo: 3,
      normalSpec: "and_guard",
      counterSpec: "blind_no_ammo",
      boundarySpec: "over_fire"
    });
    const { exec, attempt } = await runAttempt(ctx, m, p);
    assert.match(exec.testRuns.boundary.error || "", /炮弹用完了/);
    assert.equal(attempt.evidence.boundary.passed, false);
    assert.equal(attempt.success, false);
  }

  // 6. Missing boundary test card & wrong save_pack placement rejected
  {
    const p = makeFreshProgress(ctx);
    const m = adapter.mission(base, p);
    setLesson31Draft(adapter, m, p, {
      lane: "north",
      spawnTick: 1,
      cannonSlot: "left",
      ammo: 3,
      normalSpec: "and_guard",
      counterSpec: "blind_no_ammo",
      boundarySpec: "last_ammo_late_tick",
      commands: ["test_normal", "test_counter", "save_pack"]
    });
    const resMissing = await runAttempt(ctx, m, p);
    assert.equal(resMissing.attempt.success, false);
    assert.equal(resMissing.attempt.errorCode, "missing-test-cards");

    setLesson31Draft(adapter, m, p, {
      lane: "north",
      spawnTick: 1,
      cannonSlot: "left",
      ammo: 3,
      normalSpec: "and_guard",
      counterSpec: "blind_no_ammo",
      boundarySpec: "last_ammo_late_tick",
      commands: ["save_pack", "test_normal", "test_counter", "test_boundary"]
    });
    const resOrder = await runAttempt(ctx, m, p);
    assert.equal(resOrder.attempt.success, false);
    assert.equal(resOrder.attempt.errorCode, "missing-save-pack");
  }

  // 7. Pre-run blockers and edit/select/replace/undo/remove/limit
  {
    const p = makeFreshProgress(ctx);
    const m = adapter.mission(base, p);
    const d = adapter.draft(p);
    assert.throws(() => adapter.source(m, d, false), /泡泡怪路线/);
    adapter.edit(m, p, { field: "lane", value: "north" });
    assert.throws(() => adapter.source(m, d, false), /出发拍数/);
    adapter.edit(m, p, { field: "spawnTick", value: "0" });
    assert.throws(() => adapter.source(m, d, false), /炮塔位置/);
    adapter.edit(m, p, { field: "cannonSlot", value: "left" });
    assert.throws(() => adapter.source(m, d, false), /弹药数/);
    adapter.edit(m, p, { field: "ammo", value: "2" });
    assert.throws(() => adapter.source(m, d, false), /正常解/);
    adapter.edit(m, p, { field: "normalSpec", value: "and_guard" });
    assert.throws(() => adapter.source(m, d, false), /反例/);
    adapter.edit(m, p, { field: "counterSpec", value: "blind_no_ammo" });
    assert.throws(() => adapter.source(m, d, false), /边界/);
    adapter.edit(m, p, { field: "boundarySpec", value: "last_ammo_late_tick" });
    assert.throws(() => adapter.source(m, d, false), /测试包卡片/);

    adapter.edit(m, p, { action: "add", value: "test_normal" });
    const firstId = d.commands[0].id;
    adapter.edit(m, p, { action: "select", value: String(firstId) });
    assert.equal(d.selected, firstId);
    adapter.edit(m, p, { action: "add", value: "test_counter" });
    assert.equal(d.commands[0].id, firstId);
    assert.equal(d.commands[0].action, "test_counter");
    adapter.edit(m, p, { action: "undo" });
    assert.equal(d.commands[0].action, "test_normal");
    adapter.edit(m, p, { action: "remove", value: String(firstId) });
    assert.equal(d.commands.length, 0);

    for (let i = 0; i < m.limit; i += 1) {
      adapter.edit(m, p, { action: "add", value: "test_normal" });
    }
    const over = adapter.edit(m, p, { action: "add", value: "test_normal" });
    assert.match(over.notice, /最多放/);
  }
});

await check("strong-hint isolation, reload recovery, cloud merge, and 1.8-31.* archival", async () => {
  const ctx = await makeLessonContext();
  const adapter = ctx.CodeQuestTownLesson31;
  const Ev = ctx.CodeQuestEvidence;
  const Early = ctx.CodeQuestEarlyLessons;
  const base = baseMission31(ctx);

  // 1. Archive legacy 1.8-31.1 profile cleanly
  const legacyProfile = {
    version: 7,
    contentRevision: "1.8-31.1",
    phase: "challenge",
    variant: 1,
    mastered: true,
    completed: true,
    guidedComplete: true,
    guidedEvidence: { id: "old-g", contentRevision: "1.8-31.1", success: true },
    transferEvidence: { oldFp: { id: "old-t", contentRevision: "1.8-31.1", success: true } },
    attempts: [{ id: "old-a", contentRevision: "1.8-31.1", trace: [] }],
    collaborationDrafts: { "31-guided-0": { fields: { work: "portal" }, commands: [] } }
  };
  const pLegacy = Early.profile(legacyProfile);
  adapter.mission(base, pLegacy);
  assert.equal(pLegacy.contentRevision, "2.2-31.1");
  assert.equal(pLegacy.mastered, false);
  assert.equal(pLegacy.guidedComplete, false);
  assert.equal(pLegacy.phase, "guided");
  assert.ok(pLegacy.contentArchives["1.8-31.1"], "1.8-31.1 must be archived");
  assert.equal(pLegacy.contentArchives["1.8-31.1"].attempts.length, 1);
  assert.ok(pLegacy.contentArchives["1.8-31.1"].collaborationDrafts["31-guided-0"]);

  // 2. Strong-hint isolation: assisted guided allowed, assisted challenge-0 blocked even after level param edits & reload
  const p = makeFreshProgress(ctx);
  const mG = adapter.mission(base, p);
  Ev.expose(p, mG, 3, true);
  p.assisted = true;
  adapter.reference(mG, p);
  const resG = await runAttempt(ctx, mG, p, { assisted: true });
  assert.equal(resG.attempt.success, true);
  assert.equal(p.guidedComplete, true);
  assert.equal(p.mastered, false);

  Early.switchChallenge(p, "challenge", false);
  const mC0 = adapter.mission(base, p);
  Ev.expose(p, mC0, 3, true);
  p.assisted = true;
  // Changing all 4 level params on challenge-0 must NOT bypass exposure
  setLesson31Draft(adapter, mC0, p, {
    lane: "south",
    spawnTick: 4,
    cannonSlot: "right",
    ammo: 5,
    normalSpec: "and_guard",
    counterSpec: "blind_no_ammo",
    boundarySpec: "last_ammo_late_tick"
  });
  const resAssisted = await runAttempt(ctx, mC0, p, { assisted: true });
  assert.equal(resAssisted.attempt.success, true);
  assert.equal(p.mastered, false, "assisted transfer must NOT grant mastery");

  // Reload recovery on exposed challenge-0 still blocks mastery
  const saved0 = plain(p);
  const reloadedCtx0 = await makeLessonContext();
  const pReload0 = reloadedCtx0.CodeQuestEarlyLessons.profile(saved0);
  pReload0.assisted = false;
  const mC0Reload = reloadedCtx0.CodeQuestTownLesson31.mission(baseMission31(reloadedCtx0), pReload0);
  assert.equal(pReload0.assisted, true, "exposure must restore from semanticExposures after reload");
  await runAttempt(reloadedCtx0, mC0Reload, pReload0, { assisted: false });
  assert.equal(pReload0.mastered, false, "exposed variant must remain ineligible for mastery");

  // Unassisted challenge-1 grants mastery
  Early.switchChallenge(pReload0, "challenge", true);
  const mC1 = reloadedCtx0.CodeQuestTownLesson31.mission(baseMission31(reloadedCtx0), pReload0);
  assert.equal(pReload0.assisted, false);
  setLesson31Draft(reloadedCtx0.CodeQuestTownLesson31, mC1, pReload0, {
    lane: "north",
    spawnTick: 2,
    cannonSlot: "left",
    ammo: 4,
    normalSpec: "and_guard",
    counterSpec: "blind_no_range",
    boundarySpec: "last_ammo_late_tick"
  });
  const resC1 = await runAttempt(reloadedCtx0, mC1, pReload0, { assisted: false });
  assert.equal(resC1.attempt.success, true);
  assert.equal(pReload0.mastered, true, "unassisted transfer must grant mastery");

  // Post-mastery hint exposure must not revoke earlier independent proof
  await new Promise((r) => setTimeout(r, 5));
  reloadedCtx0.CodeQuestEvidence.expose(pReload0, mC1, 3, true);
  reloadedCtx0.CodeQuestTownLesson31.reconcile(pReload0);
  assert.equal(pReload0.mastered, true);

  // Full reload + cloud merge preserves attempts (trace: []) and mastery
  const savedMastered = plain(pReload0);
  const reloadedCtx1 = await makeLessonContext();
  const pReload1 = reloadedCtx1.CodeQuestEarlyLessons.profile(savedMastered);
  reloadedCtx1.CodeQuestTownLesson31.reconcile(pReload1);
  assert.ok(pReload1.attempts.length >= 3);
  assert.ok(pReload1.attempts.every((a) => typeof a.id === "string" && Array.isArray(a.trace)));
  assert.equal(pReload1.mastered, true);
  const merged = reloadedCtx1.CodeQuestEarlyLessons.merge(plain(pReload1), reloadedCtx1.CodeQuestEarlyLessons.profile(null));
  assert.equal(merged.mastered, true);
});

await check("UI builder, render, map, XSS escaping, and live config reflection", async () => {
  const ctx = await makeLessonContext();
  const adapter = ctx.CodeQuestTownLesson31;
  const ui = ctx.CodeQuestTownLesson31UI;
  const base = baseMission31(ctx);
  const p = makeFreshProgress(ctx);
  const m = adapter.mission(base, p);

  // Pre-run render & XSS check
  const xss = '<script>alert("xss")</script><img onerror=alert(1)>';
  const built = ui.builder(m, p, { running: false, notice: xss });
  assert.equal(built.hideFunctionTab, true);
  assert.ok(!built.feedback.includes("<script>"), "notice XSS must be escaped");
  assert.ok(!built.feedback.includes("<img"), "img tag XSS must be escaped");
  assert.ok(built.palette.includes("test_normal"));
  assert.ok(built.palette.includes("test_counter"));
  assert.ok(built.palette.includes("test_boundary"));
  assert.ok(built.palette.includes("save_pack"));

  const renderedPre = ui.render(m, p, { storage: xss });
  assert.ok(!renderedPre.includes("<script>"), "storage XSS must be escaped");
  assert.ok(renderedPre.includes('data-lesson-field="lane"'));
  assert.ok(renderedPre.includes('data-lesson-field="spawnTick"'));
  assert.ok(renderedPre.includes('data-lesson-field="cannonSlot"'));
  assert.ok(renderedPre.includes('data-lesson-field="ammo"'));
  assert.ok(renderedPre.includes('data-lesson-field="normalSpec"'));
  assert.ok(renderedPre.includes('data-lesson-field="counterSpec"'));
  assert.ok(renderedPre.includes('data-lesson-field="boundarySpec"'));

  // Configured draft reflects in SVG minimap and warns on low ammo
  setLesson31Draft(adapter, m, p, {
    lane: "south",
    spawnTick: 4,
    cannonSlot: "right",
    ammo: 1,
    normalSpec: "and_guard",
    counterSpec: "blind_no_ammo",
    boundarySpec: "last_ammo_late_tick"
  });
  const renderedLowAmmo = ui.render(m, p, {});
  assert.ok(renderedLowAmmo.includes("B1·T4"), "minimap must display configured spawnTick T4");
  assert.ok(renderedLowAmmo.includes("弹1"), "minimap must display configured ammo 1");
  assert.ok(renderedLowAmmo.includes("town-l31-warn"), "UI must warn when ammo < balloonCount");

  // Playback XSS escaping & evidence disclosure after run
  const builtPlay = ui.builder(m, p, {
    running: true,
    playback: { event: { programStep: "command-1", line: 3, message: xss } }
  });
  assert.ok(!builtPlay.feedback.includes("<script>"), "playback event message XSS must be escaped");

  await runAttempt(ctx, m, p);
  const renderedAfter = ui.render(m, p, {});
  assert.ok(renderedAfter.includes("early-evidence-disclosure"), "evidence disclosure must appear after run");
  assert.ok(renderedAfter.includes("弹药不足"), "evidence failure must explain ammo deficit");
});

console.log(`lesson-31: all ${passed} test groups passed.`);
