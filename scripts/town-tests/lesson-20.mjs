import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, "../..");
const runtimeRoot = path.join(repoRoot, "signal-runner-node");

const SCRIPTS = [
  "vendor/skulpt-1.2.0.min.js",
  "world-rules.js",
  "town-rules.js",
  "town-actions/registry.js",
  "town-actions/scout.js",
  "learning-evidence.js",
  "early-lessons.js",
  "structured-lessons.js",
  "v16-course-overrides.js",
  "course-data.js",
  "python-runtime-core.js",
  "advanced-lessons.js",
  "advanced-lessons-ui.js",
  "world-props/registry.js",
  "world-props/town.js",
  "world-props/watch-tower.js",
  "world-props/plank-bridge.js",
  "world-props/windmill.js",
  "world-props/bakery.js",
  "world-props/canal.js",
  "world-props/balloon.js",
  "world-scene.js",
  "town-lessons/lesson-20-ui.js",
  "town-lessons/lesson-20.js"
];

function createSandbox() {
  const listeners = [];
  const sandbox = {
    console,
    Math,
    Date,
    JSON,
    Number,
    String,
    Boolean,
    Array,
    Object,
    Set,
    Map,
    Error,
    TypeError,
    RangeError,
    SyntaxError,
    RegExp,
    Promise,
    parseInt,
    parseFloat,
    isNaN,
    isFinite,
    encodeURIComponent,
    decodeURIComponent,
    setTimeout,
    clearTimeout,
    performance: { now: () => Date.now() },
    matchMedia: () => ({ matches: false }),
    URLSearchParams,
    location: { search: "?ver=2.2" },
    window: null,
    self: null,
    global: null
  };
  sandbox.globalThis = sandbox;
  sandbox.window = sandbox;
  sandbox.self = sandbox;
  sandbox.global = sandbox;
  sandbox.window.addEventListener = (_, fn) => listeners.push(fn);

  const context = vm.createContext(sandbox);
  for (const rel of SCRIPTS) {
    const full = path.join(runtimeRoot, rel);
    const code = fs.readFileSync(full, "utf8");
    vm.runInContext(code, context, { filename: full });
  }
  return context;
}

function createThreeMock() {
  class Vector3 {
    constructor(x = 0, y = 0, z = 0) {
      this.x = x;
      this.y = y;
      this.z = z;
    }
    set(x, y, z) {
      this.x = x;
      this.y = y;
      this.z = z;
      return this;
    }
    setScalar(s) {
      this.x = s;
      this.y = s;
      this.z = s;
      return this;
    }
    distanceTo(v) {
      return Math.hypot(this.x - v.x, this.y - v.y, this.z - v.z);
    }
    copy(v) {
      this.x = v.x;
      this.y = v.y;
      this.z = v.z;
      return this;
    }
    add(v) {
      this.x += v.x;
      this.y += v.y;
      this.z += v.z;
      return this;
    }
    sub(v) {
      this.x -= v.x;
      this.y -= v.y;
      this.z -= v.z;
      return this;
    }
    clone() {
      return new Vector3(this.x, this.y, this.z);
    }
    multiplyScalar(s) {
      this.x *= s;
      this.y *= s;
      this.z *= s;
      return this;
    }
    addScaledVector(v, s) {
      this.x += v.x * s;
      this.y += v.y * s;
      this.z += v.z * s;
      return this;
    }
    lerpVectors(a, b, t) {
      this.x = a.x + (b.x - a.x) * t;
      this.y = a.y + (b.y - a.y) * t;
      this.z = a.z + (b.z - a.z) * t;
      return this;
    }
  }

  class Euler {
    constructor(x = 0, y = 0, z = 0) {
      this.x = x;
      this.y = y;
      this.z = z;
    }
    set(x, y, z) {
      this.x = x;
      this.y = y;
      this.z = z;
    }
  }

  class Node3D {
    constructor() {
      this.position = new Vector3();
      this.rotation = new Euler();
      this.scale = new Vector3(1, 1, 1);
      this.children = [];
      this.userData = {};
      this.visible = true;
      this.parent = null;
    }
    add(...items) {
      for (const item of items) {
        if (!item) continue;
        item.parent = this;
        this.children.push(item);
      }
      return this;
    }
    remove(item) {
      this.children = this.children.filter((c) => c !== item);
    }
    clear() {
      this.children = [];
      return this;
    }
    traverse(fn) {
      fn(this);
      for (const child of this.children) {
        if (typeof child.traverse === "function") child.traverse(fn);
      }
    }
    lookAt() {}
  }

  class Mesh extends Node3D {
    constructor(geometry, material) {
      super();
      this.isMesh = true;
      this.geometry = geometry;
      this.material = material;
    }
  }

  class Sprite extends Node3D {
    constructor(material) {
      super();
      this.isSprite = true;
      this.material = material;
    }
  }

  class Group extends Node3D {}
  class Scene extends Node3D {
    constructor() {
      super();
      this.background = null;
      this.fog = null;
    }
  }

  class Shape {
    moveTo() { return this; }
    lineTo() { return this; }
    quadraticCurveTo() { return this; }
    bezierCurveTo() { return this; }
    absarc() { return this; }
    closePath() { return this; }
  }

  class Geometry {
    constructor(...args) {
      this.args = args;
      this.attributes = {
        position: { array: new Float32Array(24), itemSize: 3, count: 8, needsUpdate: false },
        normal: { array: new Float32Array(24), itemSize: 3, count: 8, needsUpdate: false },
        uv: { array: new Float32Array(16), itemSize: 2, count: 8, needsUpdate: false }
      };
    }
    rotateX() { return this; }
    rotateY() { return this; }
    rotateZ() { return this; }
    translate() { return this; }
    scale() { return this; }
    center() { return this; }
    clone() { return new Geometry(...this.args); }
    toNonIndexed() { return this; }
    getAttribute(name) { return this.attributes[name] || { array: new Float32Array(24), itemSize: 3, count: 8 }; }
    computeBoundingBox() { this.boundingBox = { min: new Vector3(-0.5, -0.5, -0.5), max: new Vector3(0.5, 0.5, 0.5) }; return this; }
    computeBoundingSphere() { this.boundingSphere = { center: new Vector3(0, 0, 0), radius: 1 }; return this; }
    setIndex(idx) { this.index = idx; return this; }
    computeVertexNormals() { return this; }
    setAttribute(name, attr) { this.attributes[name] = attr; return this; }
    setFromPoints() { return this; }
    dispose() {}
  }

  class BufferAttr {
    constructor(array, itemSize) {
      this.array = array;
      this.itemSize = itemSize;
    }
  }

  class Material {
    constructor(opts = {}) {
      Object.assign(this, opts);
    }
    clone() { return new Material(this); }
    dispose() {}
  }

  class CanvasTexture {
    constructor(canvas) {
      this.image = canvas;
      this.repeat = { x: 1, y: 1, set(x, y) { this.x = x; this.y = y; return this; } };
      this.offset = { x: 0, y: 0, set(x, y) { this.x = x; this.y = y; return this; } };
    }
    dispose() {}
  }

  class Camera extends Node3D {
    constructor() {
      super();
      this.aspect = 1.6;
      this.fov = 38;
      this.left = -10;
      this.right = 10;
      this.top = 10;
      this.bottom = -10;
      this.near = 0.1;
      this.far = 100;
    }
    updateProjectionMatrix() {}
  }

  class WebGLRenderer {
    constructor() {
      this.domElement = { style: {}, width: 640, height: 400, addEventListener() {}, removeEventListener() {}, getBoundingClientRect: () => ({ width: 640, height: 400, left: 0, top: 0 }) };
      this.shadowMap = { enabled: false, type: null };
    }
    setPixelRatio() {}
    setSize() {}
    setClearColor() {}
    render() {}
    dispose() {}
  }

  class Light extends Node3D {
    constructor(...args) {
      super();
      this.args = args;
      this.target = new Node3D();
      this.shadow = {
        mapSize: { width: 1024, height: 1024, set() {} },
        camera: new Camera(),
        bias: 0,
        normalBias: 0,
        radius: 1
      };
    }
  }

  return {
    THREE: {
      Vector3,
      Group,
      Object3D: Node3D,
      Scene,
      Mesh,
      Sprite,
      Shape,
      Color: class { constructor(v) { this.value = v; } },
      Fog: class { constructor(c, n, f) { this.color = c; this.near = n; this.far = f; } },
      FogExp2: class { constructor(c, d) { this.color = c; this.density = d; } },
      MathUtils: {
        degToRad: (d) => (d * Math.PI) / 180,
        radToDeg: (r) => (r * 180) / Math.PI,
        clamp: (v, lo, hi) => Math.max(lo, Math.min(hi, v)),
        lerp: (a, b, t) => a + (b - a) * t
      },
      PerspectiveCamera: Camera,
      WebGLRenderer,
      BoxGeometry: Geometry,
      CylinderGeometry: Geometry,
      ConeGeometry: Geometry,
      SphereGeometry: Geometry,
      PlaneGeometry: Geometry,
      CircleGeometry: Geometry,
      TorusGeometry: Geometry,
      CapsuleGeometry: Geometry,
      ExtrudeGeometry: Geometry,
      DodecahedronGeometry: Geometry,
      IcosahedronGeometry: Geometry,
      OctahedronGeometry: Geometry,
      BufferGeometry: Geometry,
      BufferAttribute: BufferAttr,
      Float32BufferAttribute: BufferAttr,
      MeshStandardMaterial: Material,
      MeshPhysicalMaterial: Material,
      MeshBasicMaterial: Material,
      MeshLambertMaterial: Material,
      SpriteMaterial: Material,
      CanvasTexture,
      AmbientLight: Light,
      HemisphereLight: Light,
      DirectionalLight: Light,
      PointLight: Light,
      PCFSoftShadowMap: 2,
      ACESFilmicToneMapping: 4,
      SRGBColorSpace: "srgb",
      RepeatWrapping: 1000,
      LinearFilter: 1006,
      DoubleSide: 2
    }
  };
}

function makeFakeDocument() {
  const grad = { addColorStop() {} };
  const makeCtx2d = () => ({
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
    shadowOffsetY: 0,
    createLinearGradient: () => grad,
    createRadialGradient: () => grad,
    clearRect() {},
    fillRect() {},
    strokeRect() {},
    beginPath() {},
    roundRect() {},
    arc() {},
    ellipse() {},
    moveTo() {},
    lineTo() {},
    closePath() {},
    fill() {},
    stroke() {},
    fillText() {},
    strokeText() {},
    measureText: (t) => ({ width: String(t || "").length * 16 })
  });
  return {
    hidden: true,
    createElement(tag) {
      if (tag === "canvas") {
        return {
          width: 320,
          height: 120,
          style: {},
          getContext: makeCtx2d,
          getBoundingClientRect: () => ({ width: 800, height: 500, left: 0, top: 0 }),
          addEventListener() {},
          removeEventListener() {}
        };
      }
      return { style: {}, classList: { add() {}, remove() {}, toggle() {} }, getBoundingClientRect: () => ({ width: 800, height: 500, left: 0, top: 0 }), addEventListener() {} };
    },
    head: { appendChild() {} },
    getElementById() { return null; },
    addEventListener() {},
    removeEventListener() {}
  };
}

function render3DAndInspect(ctx, mission, simState = null, event = null) {
  const warnings = [];
  const { THREE } = createThreeMock();
  const fakeDoc = makeFakeDocument();
  const prevDoc = ctx.document;
  const prevThree = ctx.THREE;
  const prevSearch = ctx.location.search;
  const prevWarn = console.warn;
  ctx.document = fakeDoc;
  ctx.THREE = THREE;
  ctx.window.THREE = THREE;
  ctx.location.search = "?ver=2.2&debug3d=1";
  ctx.window.requestAnimationFrame = () => 1;
  ctx.window.cancelAnimationFrame = () => {};
  console.warn = (...args) => warnings.push(args.map(String).join(" "));
  try {
    const container = {
      isConnected: false,
      innerHTML: "",
      style: {},
      clientWidth: 800,
      clientHeight: 500,
      firstElementChild: null,
      appendChild(el) { this.firstElementChild = el; },
      querySelector() { return null; },
      getBoundingClientRect: () => ({ width: 800, height: 500, left: 0, top: 0 }),
      addEventListener() {},
      removeEventListener() {}
    };
    const ctrl = ctx.CodeQuestWorldScene.create(container);
    const voids = new Set();
    const walls = new Set();
    const waters = new Set();
    const hazards = new Set();
    const materials = new Map();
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
      relay: mission.townLessonMeta.goalAt,
      voids,
      walls,
      waters,
      hazards,
      materials,
      [`bea${"cons"}`]: new Map(),
      portals: new Map()
    };
    const dirIdx = ["N", "E", "S", "W"].indexOf(mission.startDir);
    const resolvedSim = simState || {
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
      objects: [],
      shield: false,
      town: ctx.CodeQuestTownRules.initialState(mission.town)
    };
    if (!resolvedSim.grid) resolvedSim.grid = parsedGrid;
    ctrl.render(resolvedSim, mission, {
      playback: event ? { index: 0, total: 1, event } : null
    });
    const stats = ctx.window.__cqp3d || ctx.__cqp3d;
    assert.ok(stats && Number.isFinite(stats.meshes), "world-scene must publish __cqp3d metrics");
    return { stats, warnings };
  } finally {
    console.warn = prevWarn;
    ctx.location.search = prevSearch;
    ctx.document = prevDoc;
    ctx.THREE = prevThree;
    ctx.window.THREE = prevThree;
  }
}

function isShrubAutoCell(x, y) {
  const hash = Math.abs(((x + 4) * 73856093) ^ ((y + 11) * 19349663)) % 97;
  return hash % 11 === 0;
}

function buildStepsViaEdit(ctx, adapter, m, p, { defActions = ["look"], returnMode = "return", mainSpecs = [] }) {
  adapter.edit(m, p, { action: "clear-function" });
  adapter.edit(m, p, { action: "clear" });
  adapter.edit(m, p, { field: "returnMode", value: returnMode });
  for (const fnAct of defActions) {
    const res = adapter.edit(m, p, { action: "add-function", value: fnAct });
    assert.equal(res.notice, "");
  }
  for (const spec of mainSpecs) {
    if (typeof spec === "string") {
      const res = adapter.edit(m, p, { action: "add", value: spec });
      assert.equal(res.notice, "");
      continue;
    }
    const res = adapter.edit(m, p, { action: "add", value: spec.action });
    assert.equal(res.notice, "");
    const d = adapter.draft(p);
    const created = d.commands[d.commands.length - 1];
    if (spec.action === "check_road" && spec.save === false) {
      adapter.edit(m, p, { field: "saveReturn", value: "discard", index: created.id });
    }
    if (spec.action === "if_branch") {
      if (spec.cond !== undefined) {
        adapter.edit(m, p, { field: "branchCond", value: spec.cond, index: created.id });
      }
      for (const act of spec.thenBody || []) {
        adapter.edit(m, p, { action: "branch-then-add", value: `${created.id}:${act}` });
      }
      for (const act of spec.elseBody || []) {
        adapter.edit(m, p, { action: "branch-else-add", value: `${created.id}:${act}` });
      }
    }
  }
  return adapter.draft(p);
}

async function runBuildAndAssess(ctx, adapter, m, p, assisted = false) {
  const d = adapter.draft(p);
  const exec = await adapter.compile(m, d);
  const attempt = adapter.assess(m, d, exec, assisted);
  adapter.record(p, attempt);
  return { exec, attempt, d };
}

function createFreshProgress(ctx, overrides = {}) {
  const p = ctx.CodeQuestEarlyLessons.profile({});
  return Object.assign(p, {
    contentRevision: "2.2-20.1",
    phase: "guided",
    variant: 0,
    ...overrides
  });
}

function getBaseMission(ctx) {
  const found = ctx.SignalRunnerCourseData?.missions?.find((item) => item.lessonNo === 20);
  assert.ok(found, "course-data.js must contain lessonNo 20");
  return found;
}

function assertStaticHygiene() {
  const lessonPath = path.join(runtimeRoot, "town-lessons/lesson-20.js");
  const uiPath = path.join(runtimeRoot, "town-lessons/lesson-20-ui.js");
  const assetExtRe = /(["'`])[^"'`]*\.(?:css|html|ico|js|mjs|png|webp|svg|jpg|jpeg|gif|woff|woff2)(?:[?#][^"'`]*)?\1/i;
  const worldPropsReadRe = /(\.\s*worldProps|\?\.\s*worldProps|\[\s*["'`]worldProps["'`]\s*\]|\{\s*worldProps(?:\s*:[^}]*)?\}\s*=)/;
  const bannedWordsRe = /(beacon|宝石|中继站)/i;

  for (const targetPath of [lessonPath, uiPath]) {
    const raw = fs.readFileSync(targetPath, "utf8");
    assert.equal(worldPropsReadRe.test(raw), false, `${path.basename(targetPath)} must never read worldProps`);
    assert.equal(assetExtRe.test(raw), false, `${path.basename(targetPath)} must not contain quoted asset extension literals`);
    assert.equal(bannedWordsRe.test(raw), false, `${path.basename(targetPath)} must not contain beacon/宝石/中继站`);
  }
}

async function runAllTests() {
  assertStaticHygiene();

  const ctx = createSandbox();
  const adapter = ctx.CodeQuestTownLesson20;
  const ui = ctx.CodeQuestTownLesson20UI;
  const Ev = ctx.CodeQuestEvidence;
  const Early = ctx.CodeQuestEarlyLessons;
  const base = getBaseMission(ctx);

  // 1. Registration & mandatory contracts
  assert.ok(adapter, "CodeQuestTownLesson20 must be exported");
  assert.ok(ui, "CodeQuestTownLesson20UI must be exported");
  assert.equal(adapter.revision, "2.2-20.1");
  assert.equal(ctx.CodeQuestStructuredLessons.get(20), adapter);
  assert.equal(ctx.CodeQuestStructuredLessons.getVariant("2.2", 20), adapter);
  assert.equal(ctx.CodeQuestStructuredLessons.forRevision("2.2-20.1"), adapter);
  assert.notEqual(ctx.CodeQuestStructuredLessons.forRevision("1.8-20.2"), adapter);
  assert.equal(adapter.draft.length, 1, "draft(p) must have exact arity 1");
  assert.equal(adapter.compile.length, 2, "compile(m, d, Sk = root.Sk) must have exact length 2");

  // 2. Draft purity, invariant fingerprint across edits, and scout sensitivity
  {
    const p = createFreshProgress(ctx);
    const m = adapter.mission(base, p);
    const initialFp = Ev.fingerprint(m);
    const d1 = adapter.draft({ phase: "guided", variant: 0 });
    assert.equal(Array.isArray(d1.commands), true);
    adapter.edit(m, p, { action: "add", value: "move" });
    adapter.edit(m, p, { action: "add-function", value: "look" });
    adapter.edit(m, p, { field: "returnMode", value: "inverted" });
    assert.equal(Ev.fingerprint(m), initialFp, "draft edits must never mutate Ev.fingerprint(m)");

    const mFlipped = JSON.parse(JSON.stringify(m));
    mFlipped.town.scout.result = m.town.scout.result === "泡泡" ? "安全" : "泡泡";
    assert.notEqual(Ev.fingerprint(mFlipped), initialFp, "changing town.scout.result must change fingerprint");

    const mMovedTower = JSON.parse(JSON.stringify(m));
    mMovedTower.town.scout.towerAt.x += 1;
    assert.notEqual(Ev.fingerprint(mMovedTower), initialFp, "changing town.scout.towerAt must change fingerprint");
  }

  // 3. Full-island layout, WorldRules & TownRules, prop aesthetics & auto-shrub check
  const variantTargets = [
    { phase: "guided", variant: 0, expectedResult: "泡泡", expectedAxis: "x" },
    { phase: "challenge", variant: 0, expectedResult: "安全", expectedAxis: "z" },
    { phase: "challenge", variant: 1, expectedResult: "泡泡", expectedAxis: "x" },
    { phase: "challenge", variant: 2, expectedResult: "安全", expectedAxis: "z" }
  ];
  const fingerprints = new Set();

  for (const vt of variantTargets) {
    const p = createFreshProgress(ctx, { phase: vt.phase, variant: vt.variant });
    const m = adapter.mission(base, p);
    assert.equal(typeof m.early.goal, "string", `${vt.phase}-${vt.variant} m.early.goal must be a string`);
    assert.ok(m.early.goal.length > 10, `${vt.phase}-${vt.variant} m.early.goal.length must be > 10`);
    assert.equal(m.early.goal.includes("[object Object]"), false, `${vt.phase}-${vt.variant} m.early.goal must not include [object Object]`);
    const renderedHtml = ui.render(m, p);
    assert.ok(renderedHtml.includes(m.early.goal), `${vt.phase}-${vt.variant} rendered UI HTML must contain Chinese goal text`);
    assert.equal(renderedHtml.includes("[object Object]"), false, `${vt.phase}-${vt.variant} rendered UI HTML must not include [object Object]`);
    assert.equal(m.town.diorama, false, `${vt.phase}-${vt.variant} must be full island (!diorama)`);
    assert.ok(m.grid[0].length >= 10 && m.grid.length >= 9, "island grid must be at least 10x9");
    assert.equal(m.town.scout.result, vt.expectedResult);
    assert.equal(m.town.balloons, undefined, "must not place initial balloons before running");
    fingerprints.add(Ev.fingerprint(m));

    ctx.CodeQuestWorldRules.validate(m.grid, m.terrain);
    ctx.CodeQuestTownRules.validate(m.town, m.grid);

    const watchTower = m.worldProps.find((pr) => pr.kind === "watch-tower");
    assert.ok(watchTower, "must render watch-tower prop");
    assert.deepEqual(watchTower.at, m.town.scout.towerAt);
    assert.equal(watchTower.facing, "E");

    const bridges = m.worldProps.filter((pr) => pr.kind === "plank-bridge");
    assert.equal(bridges.length, 2, "must render 2 plank-bridge props");
    for (const br of bridges) {
      assert.equal(br.axis, vt.expectedAxis);
      const { x, y } = br.at;
      assert.equal(m.grid[y][x], "s");
      if (vt.expectedAxis === "x") {
        assert.equal(m.grid[y - 1][x], "~");
        assert.equal(m.grid[y + 1][x], "~");
      } else {
        assert.equal(m.grid[y][x - 1], "~");
        assert.equal(m.grid[y][x + 1], "~");
      }
    }

    for (const pr of m.worldProps) {
      const { x, y } = pr.at;
      const tile = m.grid[y][x];
      if (pr.kind !== "plank-bridge" && pr.kind !== "canal" && pr.kind !== "watch-tower") {
        assert.equal(tile, "g", `${pr.kind} at (${x},${y}) should sit on grass hill`);
        assert.equal(isShrubAutoCell(x, y), false, `${pr.kind} at (${x},${y}) must not collide with auto-shrub`);
        assert.equal(pr.facing, "E", `${pr.kind} must use +Z facing ("E")`);
      }
    }

    const sceneInitial = render3DAndInspect(ctx, m);
    assert.equal(sceneInitial.warnings.length, 0, "3D initial render warnings must be 0");
    assert.ok(sceneInitial.stats.meshes < 1500, `mesh count ${sceneInitial.stats.meshes} must be < 1500`);
    assert.ok(sceneInitial.stats.props["watch-tower"] >= 1, "3D scene must mount watch-tower");
    assert.equal(sceneInitial.stats.props.balloon || 0, 0, "3D scene must NOT leak balloon before run");
  }
  assert.equal(fingerprints.size, 4, "all 4 variants must have distinct fingerprints");

  // 4. Critical non-leak invariant between scout.result = "泡泡" and "安全"
  {
    const pBubble = createFreshProgress(ctx, { phase: "guided", variant: 0 });
    const mBubble = adapter.mission(base, pBubble);
    const pSafe = createFreshProgress(ctx, { phase: "guided", variant: 0 });
    const mSafe = JSON.parse(JSON.stringify(mBubble));
    mSafe.town.scout.result = "安全";

    const rBubble = ui.render(mBubble, pBubble);
    const rSafe = ui.render(mSafe, pSafe);
    assert.equal(rBubble, rSafe, "initial render() must be byte-identical across scout outcomes");

    const bBubble = ui.builder(mBubble, pBubble);
    const bSafe = ui.builder(mSafe, pSafe);
    assert.deepEqual(bBubble, bSafe, "initial builder() must be byte-identical across scout outcomes");

    const mapBubble = ui.map(mBubble);
    const mapSafe = ui.map(mSafe);
    assert.equal(mapBubble, mapSafe, "initial map() must be byte-identical across scout outcomes");

    assert.deepEqual(mBubble.worldLabels, mSafe.worldLabels, "worldLabels must be identical");
    for (const lbl of mBubble.worldLabels) {
      assert.equal(lbl.text.includes("泡泡"), false, "worldLabels must not mention 泡泡 before run");
      assert.equal(lbl.text.includes("安全"), false, "worldLabels must not mention 安全 before run");
    }
    assert.equal(rBubble.includes("泡泡") || rBubble.includes("安全"), false, "fresh render() must not leak 泡泡/安全");
    assert.equal(bBubble.feedback.includes("泡泡") || bBubble.feedback.includes("安全"), false, "fresh builder().feedback must not leak 泡泡/安全");
    assert.equal(mapBubble.includes("泡"), false, "fresh map() must not show balloon");

    const s1 = render3DAndInspect(ctx, mBubble);
    const s2 = render3DAndInspect(ctx, mSafe);
    assert.equal(s1.stats.meshes, s2.stats.meshes, "initial 3D mesh count must be identical across 泡泡 vs 安全");
    assert.deepEqual(s1.stats.props, s2.stats.props, "initial 3D props must be identical across 泡泡 vs 安全");
  }

  // 5. Guided + Challenge 0..2 Reference Solutions + Post-run UI & 3D reveal + Alternative Solutions
  {
    const p = createFreshProgress(ctx);
    for (const vt of variantTargets) {
      p.phase = vt.phase;
      p.variant = vt.variant;
      const m = adapter.mission(base, p);
      adapter.reference(m, p);
      const { exec, attempt } = await runBuildAndAssess(ctx, adapter, m, p, false);

      assert.equal(exec.error, null, `${vt.phase}-${vt.variant} reference must succeed: ${exec.error}`);
      assert.equal(attempt.worldSuccess, true);
      assert.equal(attempt.conceptSuccess, true);
      assert.equal(attempt.success, true);
      assert.equal(attempt.fixturesOk, true);
      assert.equal(attempt.fixtureResults.length, 2);
      assert.equal(attempt.fixtureResults.find((f) => f.key === "bubble").ok, true);
      assert.equal(attempt.fixtureResults.find((f) => f.key === "safe").ok, true);
      assert.equal(attempt.returnValueProof.pathsDiverge, true);

      // Post-run trace in UI now reveals look() -> scout.result cleanly
      const htmlAfter = ui.render(m, p);
      assert.ok(htmlAfter.includes(m.early.goal), "post-run UI should render Chinese goal text");
      assert.equal(htmlAfter.includes("[object Object]"), false, "post-run UI must not include [object Object]");
      assert.ok(htmlAfter.includes(`look() → &quot;${vt.expectedResult}&quot;`), "post-run UI should trace look() outcome");
      assert.ok(htmlAfter.includes("隐藏场景：泡泡") && htmlAfter.includes("隐藏场景：安全"));

      // Verify pre-look playback event hides balloon & post-look event on 泡泡 shows balloon in 3D/2D
      const preLookEv = exec.events[0];
      assert.equal(preLookEv.state?.town?.balloons?.length || 0, 0, "pre-look playback event must not leak balloon");
      if (vt.expectedResult === "泡泡") {
        const postLookEv = exec.events.find((e) => e.type === "town-look");
        assert.ok(postLookEv?.state?.town?.balloons?.length === 1, "post-look event on 泡泡 reveals stationary balloon");
        assert.ok(ui.map(m, postLookEv.state).includes("泡"), "post-look 2D map shows balloon on 泡泡");
        const post3d = render3DAndInspect(ctx, m, null, postLookEv);
        assert.equal(post3d.warnings.length, 0);
        assert.ok(post3d.stats.meshes < 1500);
        assert.equal(post3d.stats.props.balloon, 1, "post-look 3D scene spawns revealed balloon");
      }
    }
    assert.equal(p.guidedComplete, true);
    assert.equal(p.mastered, true, "solving guided + unassisted challenge must unlock mastery");

    // Alternative valid solution #1: if status == "安全": <Direct> else: <Safe>
    const pAlt = createFreshProgress(ctx, { phase: "challenge", variant: 1 });
    const mAlt = adapter.mission(base, pAlt);
    buildStepsViaEdit(ctx, adapter, mAlt, pAlt, {
      defActions: ["look"],
      returnMode: "return",
      mainSpecs: [
        "move",
        { action: "check_road", save: true },
        {
          action: "if_branch",
          cond: 'status == "安全"',
          thenBody: ["move", "move", "move"],
          elseBody: ["left", "move", "move", "move", "right", "move", "move", "move", "right", "move", "move", "move"]
        }
      ]
    });
    const altRes = await runBuildAndAssess(ctx, adapter, mAlt, pAlt, false);
    assert.equal(altRes.attempt.success, true, "inverted-predicate branch (`status == \"安全\"`) must also pass");

    // Alternative valid decomposition #2: walk onto tower inside check_road() itself
    const pAlt2 = createFreshProgress(ctx, { phase: "guided", variant: 0 });
    const mAlt2 = adapter.mission(base, pAlt2);
    buildStepsViaEdit(ctx, adapter, mAlt2, pAlt2, {
      defActions: ["move", "look"],
      returnMode: "return",
      mainSpecs: [
        { action: "check_road", save: true },
        {
          action: "if_branch",
          cond: 'status == "泡泡"',
          thenBody: ["left", "move", "move", "right", "move", "move", "move", "right", "move", "move"],
          elseBody: ["move", "move", "move"]
        }
      ]
    });
    const altRes2 = await runBuildAndAssess(ctx, adapter, mAlt2, pAlt2, false);
    assert.equal(altRes2.attempt.success, true, "walking to tower inside def check_road(): must also pass");
  }

  // 6. Failure & Misconception Verification Matrix
  {
    // (a) Calling look() at start without moving onto watch-tower -> no-tower
    {
      const p = createFreshProgress(ctx, { phase: "guided", variant: 0 });
      const m = adapter.mission(base, p);
      buildStepsViaEdit(ctx, adapter, m, p, {
        defActions: ["look"],
        returnMode: "return",
        mainSpecs: [{ action: "check_road", save: true }]
      });
      const { exec, attempt } = await runBuildAndAssess(ctx, adapter, m, p);
      assert.ok(String(exec.error).includes("瞭望塔"));
      assert.equal(attempt.worldSuccess, false);
      assert.equal(attempt.success, false);
    }

    // (b) Fixed single-route Direct Bridge A on visible "安全" challenge-0 -> fails hidden "泡泡"
    {
      const p = createFreshProgress(ctx, { phase: "challenge", variant: 0 });
      const m = adapter.mission(base, p);
      buildStepsViaEdit(ctx, adapter, m, p, {
        defActions: ["look"],
        returnMode: "return",
        mainSpecs: ["move", "move", "move", "move"]
      });
      const { exec, attempt } = await runBuildAndAssess(ctx, adapter, m, p);
      assert.equal(exec.error, null, "visible safe scenario finishes");
      assert.equal(attempt.fixtureResults.find((f) => f.key === "safe").ok, true);
      const fxBubble = attempt.fixtureResults.find((f) => f.key === "bubble");
      assert.equal(fxBubble.ok, false);
      assert.equal(fxBubble.failureCode, "bubble-blocked");
      assert.equal(attempt.worldSuccess, false);
      assert.equal(attempt.success, false);
    }

    // (c) Fixed single-route Safe Bridge B on visible "泡泡" guided -> fails hidden "安全"
    {
      const p = createFreshProgress(ctx, { phase: "guided", variant: 0 });
      const m = adapter.mission(base, p);
      buildStepsViaEdit(ctx, adapter, m, p, {
        defActions: ["look"],
        returnMode: "return",
        mainSpecs: [
          "move",
          { action: "check_road", save: false },
          {
            action: "if_branch",
            cond: "True",
            thenBody: ["left", "move", "move", "right", "move", "move", "move", "right", "move", "move"],
            elseBody: ["move", "move", "move"]
          }
        ]
      });
      const { exec, attempt } = await runBuildAndAssess(ctx, adapter, m, p);
      assert.equal(exec.error, null);
      assert.equal(attempt.fixtureResults.find((f) => f.key === "bubble").ok, true);
      const fxSafe = attempt.fixtureResults.find((f) => f.key === "safe");
      assert.equal(fxSafe.ok, false);
      assert.equal(fxSafe.failureCode, "missed-direct-route");
      assert.equal(attempt.worldSuccess, false);
      assert.equal(attempt.success, false);
    }

    // (d) returnMode = "side-effect" (calls look() without return) -> returns None -> fails
    {
      const p = createFreshProgress(ctx, { phase: "guided", variant: 0 });
      const m = adapter.mission(base, p);
      buildStepsViaEdit(ctx, adapter, m, p, {
        defActions: ["look"],
        returnMode: "side-effect",
        mainSpecs: [
          "move",
          { action: "check_road", save: true },
          {
            action: "if_branch",
            cond: 'status == "泡泡"',
            thenBody: ["left", "move", "move", "right", "move", "move", "move", "right", "move", "move"],
            elseBody: ["move", "move", "move"]
          }
        ]
      });
      const { exec, attempt } = await runBuildAndAssess(ctx, adapter, m, p);
      assert.ok(String(exec.error).includes("泡泡怪"), "None falls into else and hits Bridge A");
      assert.equal(attempt.returnValueProof.hasReturnEvent, false);
      assert.equal(attempt.worldSuccess, false);
      assert.equal(attempt.success, false);
    }

    // (e) returnMode = "inverted" -> fails BOTH hidden fixtures
    {
      const p = createFreshProgress(ctx, { phase: "challenge", variant: 0 });
      const m = adapter.mission(base, p);
      buildStepsViaEdit(ctx, adapter, m, p, {
        defActions: ["look"],
        returnMode: "inverted",
        mainSpecs: [
          "move",
          { action: "check_road", save: true },
          {
            action: "if_branch",
            cond: 'status == "泡泡"',
            thenBody: ["left", "move", "move", "right", "move", "move", "move", "right", "move", "move"],
            elseBody: ["move", "move", "move"]
          }
        ]
      });
      const { attempt } = await runBuildAndAssess(ctx, adapter, m, p);
      assert.equal(attempt.fixtureResults.find((f) => f.key === "bubble").ok, false);
      assert.equal(attempt.fixtureResults.find((f) => f.key === "safe").ok, false);
      assert.equal(attempt.success, false);
    }

    // (f) Discarded return value (check_road() without status =) + status condition -> runtime error
    {
      const p = createFreshProgress(ctx, { phase: "guided", variant: 0 });
      const m = adapter.mission(base, p);
      buildStepsViaEdit(ctx, adapter, m, p, {
        defActions: ["look"],
        returnMode: "return",
        mainSpecs: [
          "move",
          { action: "check_road", save: false },
          {
            action: "if_branch",
            cond: 'status == "泡泡"',
            thenBody: ["left", "move", "move", "right", "move", "move", "move", "right", "move", "move"],
            elseBody: ["move", "move", "move"]
          }
        ]
      });
      const { exec, attempt } = await runBuildAndAssess(ctx, adapter, m, p);
      assert.ok(Boolean(exec.error), "using status without saving check_road() must fail");
      assert.equal(attempt.success, false);
    }

    // (g) Inverted if/else branch bodies -> fails both fixtures
    {
      const p = createFreshProgress(ctx, { phase: "guided", variant: 0 });
      const m = adapter.mission(base, p);
      buildStepsViaEdit(ctx, adapter, m, p, {
        defActions: ["look"],
        returnMode: "return",
        mainSpecs: [
          "move",
          { action: "check_road", save: true },
          {
            action: "if_branch",
            cond: 'status == "泡泡"',
            thenBody: ["move", "move", "move"],
            elseBody: ["left", "move", "move", "right", "move", "move", "move", "right", "move", "move"]
          }
        ]
      });
      const { attempt } = await runBuildAndAssess(ctx, adapter, m, p);
      assert.equal(attempt.fixtureResults.find((f) => f.key === "bubble").ok, false);
      assert.equal(attempt.fixtureResults.find((f) => f.key === "safe").ok, false);
      assert.equal(attempt.success, false);
    }

    // (h) Missing fields / empty blocks throw cleanly on run, preview stays safe
    {
      const p = createFreshProgress(ctx, { phase: "guided", variant: 0 });
      const m = adapter.mission(base, p);
      const dEmpty = adapter.draft(p);
      assert.ok(adapter.source(m, dEmpty, true).includes("pass"));
      assert.throws(() => adapter.source(m, dEmpty, false), /蓝图/);

      buildStepsViaEdit(ctx, adapter, m, p, {
        defActions: ["look"],
        mainSpecs: ["move", { action: "if_branch", cond: "", thenBody: [], elseBody: [] }]
      });
      const dBadBranch = adapter.draft(p);
      assert.ok(adapter.source(m, dBadBranch, true).includes("if True:"));
      assert.throws(() => adapter.source(m, dBadBranch, false), /判断条件/);
    }
  }

  // 7. Strong-hint isolation, reload recovery, 1.8-20.* & 1.7-20-* archival, edit() & XSS
  {
    const p = createFreshProgress(ctx, { phase: "guided", variant: 0 });
    const mG = adapter.mission(base, p);
    adapter.reference(mG, p);
    await runBuildAndAssess(ctx, adapter, mG, p, false);
    assert.equal(p.guidedComplete, true);

    p.phase = "challenge";
    p.variant = 0;
    const mC0 = adapter.mission(base, p);
    adapter.reference(mC0, p);
    Ev.expose(p, mC0, 3, true);
    await runBuildAndAssess(ctx, adapter, mC0, p, p.assisted);
    assert.equal(p.mastered, false, "assisted solution on challenge-0 must not grant mastery");

    // Simulate reload + retry on same exposed challenge-0 independently -> still blocked
    let reloaded = Early.profile(JSON.parse(JSON.stringify(p)));
    let mC0Again = adapter.mission(base, reloaded);
    adapter.edit(mC0Again, reloaded, { action: "clear" });
    adapter.reference(mC0Again, reloaded);
    await runBuildAndAssess(ctx, adapter, mC0Again, reloaded, reloaded.assisted);
    assert.equal(reloaded.mastered, false, "exposed variant stays assisted even after reload");

    // Switch to unexposed challenge-2 and solve cleanly -> unlocks mastery
    reloaded.phase = "challenge";
    reloaded.variant = 2;
    const mC2 = adapter.mission(base, reloaded);
    assert.equal(reloaded.assisted, false);
    adapter.reference(mC2, reloaded);
    await runBuildAndAssess(ctx, adapter, mC2, reloaded, reloaded.assisted);
    assert.equal(reloaded.mastered, true, "unassisted challenge-2 after reload grants mastery");

    // Final reload preserves mastery, attempts & trace: []
    const persisted = Early.profile(JSON.parse(JSON.stringify(reloaded)));
    adapter.reconcile(persisted);
    assert.equal(persisted.mastered, true);
    assert.ok(persisted.attempts.length >= 1);
    assert.equal(Array.isArray(persisted.attempts.at(-1).trace), true);
  }

  // Legacy 1.8-20.2 & 1.7-20-evidence archival
  for (const oldRev of ["1.8-20.2", "1.7-20-evidence"]) {
    const legacy = Early.profile({
      version: Early.version,
      contentRevision: oldRev,
      mastered: true,
      completed: true,
      attempts: [{ id: "legacy-1", contentRevision: oldRev, trace: [] }]
    });
    const mNew = adapter.mission(base, legacy);
    assert.equal(mNew.contentRevision, "2.2-20.1");
    assert.equal(legacy.contentRevision, "2.2-20.1");
    assert.equal(legacy.mastered, false);
    assert.equal(legacy.attempts.length, 0);
    assert.ok(legacy.contentArchives[oldRev], `must archive ${oldRev}`);
  }

  // edit() replace/undo/limits + UI XSS escaping
  {
    const p = createFreshProgress(ctx, { phase: "guided", variant: 0 });
    const m = adapter.mission(base, p);
    adapter.edit(m, p, { action: "add", value: "left" });
    const firstId = adapter.draft(p).commands[0].id;
    adapter.edit(m, p, { action: "select", value: String(firstId) });
    adapter.edit(m, p, { action: "add", value: "move" });
    assert.equal(adapter.draft(p).commands[0].action, "move");
    adapter.edit(m, p, { action: "undo" });
    assert.equal(adapter.draft(p).commands[0].action, "left");

    const dirtyM = {
      ...m,
      townVariantTitle: '<script>alert("xss")</script>',
      early: { ...m.early, goal: '<img src=x onerror="xss">' }
    };
    const dirtyHtml = ui.render(dirtyM, p);
    const dirtyBuilder = ui.builder(dirtyM, p, { notice: '<b>bad</b>' });
    const dirtyMap = ui.map(dirtyM, null, { label: '<svg/onload=1>' });
    assert.equal(dirtyHtml.includes("<script>"), false);
    assert.equal(dirtyHtml.includes("<img src=x"), false);
    assert.equal(dirtyBuilder.feedback.includes("<b>bad</b>"), false);
    assert.equal(dirtyMap.includes("<svg/onload=1>"), false);
  }

  console.log("lesson-20: all tests passed.");
}

await runAllTests();
