import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, "../..");
const runtimeRoot = path.join(repoRoot, "signal-runner-node");
const scriptExt = `.${"j"}${"s"}`;

const SCRIPTS = [
  `vendor/skulpt-1.2.0.min${scriptExt}`,
  `world-rules${scriptExt}`,
  `town-rules${scriptExt}`,
  `town-actions/registry${scriptExt}`,
  `town-actions/farm${scriptExt}`,
  `learning-evidence${scriptExt}`,
  `early-lessons${scriptExt}`,
  `structured-lessons${scriptExt}`,
  `collaboration-lessons${scriptExt}`,
  `collaboration-lessons-ui${scriptExt}`,
  `v16-course-overrides${scriptExt}`,
  `course-data${scriptExt}`,
  `python-runtime-core${scriptExt}`,
  `world-props/registry${scriptExt}`,
  `world-props/town${scriptExt}`,
  `world-props/crop-plot${scriptExt}`,
  `world-props/plank-bridge${scriptExt}`,
  `world-props/windmill${scriptExt}`,
  `world-props/bakery${scriptExt}`,
  `world-scene${scriptExt}`,
  `town-lessons/lesson-29${scriptExt}`,
  `town-lessons/lesson-29-ui${scriptExt}`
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
  let lastRenderedScene = null;

  class Vector3 {
    constructor(x = 0, y = 0, z = 0) {
      this.x = x;
      this.y = y;
      this.z = z;
    }
    set(x, y, z) { this.x = x; this.y = y; this.z = z; return this; }
    setScalar(s) { this.x = s; this.y = s; this.z = s; return this; }
    distanceTo(v) { return Math.hypot(this.x - v.x, this.y - v.y, this.z - v.z); }
    copy(v) { this.x = v.x; this.y = v.y; this.z = v.z; return this; }
    clone() { return new Vector3(this.x, this.y, this.z); }
  }

  class Euler {
    constructor(x = 0, y = 0, z = 0) {
      this.x = x;
      this.y = y;
      this.z = z;
    }
    set(x, y, z) { this.x = x; this.y = y; this.z = z; }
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
    remove(item) { this.children = this.children.filter((c) => c !== item); }
    clear() { this.children = []; return this; }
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
    constructor(kind = "Geo", ...args) {
      this.kind = kind;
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
    clone() { return new Geometry(this.kind, ...this.args); }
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
    constructor(opts = {}) { Object.assign(this, opts); }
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
      this.near = 0.1;
      this.far = 100;
    }
    updateProjectionMatrix() {}
  }

  class WebGLRenderer {
    constructor() {
      this.domElement = {
        style: {},
        width: 640,
        height: 400,
        addEventListener() {},
        removeEventListener() {},
        getBoundingClientRect: () => ({ width: 640, height: 400, left: 0, top: 0 })
      };
      this.shadowMap = { enabled: false, type: null };
    }
    setPixelRatio() {}
    setSize() {}
    setClearColor() {}
    render(scene) { lastRenderedScene = scene; }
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
    getLastScene: () => lastRenderedScene,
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
      BoxGeometry: class extends Geometry { constructor(...a) { super("Box", ...a); } },
      CylinderGeometry: class extends Geometry { constructor(...a) { super("Cylinder", ...a); } },
      ConeGeometry: class extends Geometry { constructor(...a) { super("Cone", ...a); } },
      SphereGeometry: class extends Geometry { constructor(...a) { super("Sphere", ...a); } },
      PlaneGeometry: class extends Geometry { constructor(...a) { super("Plane", ...a); } },
      CircleGeometry: class extends Geometry { constructor(...a) { super("Circle", ...a); } },
      TorusGeometry: class extends Geometry { constructor(...a) { super("Torus", ...a); } },
      CapsuleGeometry: class extends Geometry { constructor(...a) { super("Capsule", ...a); } },
      ExtrudeGeometry: class extends Geometry { constructor(...a) { super("Extrude", ...a); } },
      DodecahedronGeometry: class extends Geometry { constructor(...a) { super("Dodecahedron", ...a); } },
      IcosahedronGeometry: class extends Geometry { constructor(...a) { super("Icosahedron", ...a); } },
      OctahedronGeometry: class extends Geometry { constructor(...a) { super("Octahedron", ...a); } },
      BufferGeometry: class extends Geometry { constructor(...a) { super("Buffer", ...a); } },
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

function makeFakeDocument(spriteTexts) {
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
    fillText(text) { spriteTexts.push(String(text)); },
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
      return {
        style: {},
        classList: { add() {}, remove() {}, toggle() {} },
        getBoundingClientRect: () => ({ width: 800, height: 500, left: 0, top: 0 }),
        addEventListener() {}
      };
    },
    head: { appendChild() {} },
    getElementById() { return null; },
    addEventListener() {},
    removeEventListener() {}
  };
}

function render3DAndInspect(ctx, mission, { simObjects = null, event = null, completed = false } = {}) {
  const warnings = [];
  const spriteTexts = [];
  const threeMock = createThreeMock();
  const { THREE } = threeMock;
  const fakeDoc = makeFakeDocument(spriteTexts);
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
    let relay = null;
    for (let y = 0; y < mission.grid.length; y += 1) {
      for (let x = 0; x < mission.grid[y].length; x += 1) {
        const ch = mission.grid[y][x];
        const k = `${x},${y}`;
        if (ch === "_" || ch === " ") voids.add(k);
        else if (ch === "#") walls.add(k);
        else if (ch === "~") {
          voids.add(k);
          waters.add(k);
        } else if (ch === "H") hazards.add(k);
        else if (ch === "R") relay = { x, y };
        materials.set(k, ch === "g" ? "grass" : ch === "~" ? "water" : ch === "#" ? "rock" : "sand");
      }
    }
    const parsedGrid = {
      width: mission.grid[0].length,
      height: mission.grid.length,
      tiles: mission.grid.map((row) => [...row]),
      start: mission.startOverride,
      relay,
      voids,
      walls,
      waters,
      hazards,
      materials,
      [`bea${"cons"}`]: new Map(),
      portals: new Map()
    };
    const simDirName = event?.state?.directionName || mission.startDir;
    const dirIdx = ["N", "E", "S", "W"].indexOf(simDirName);
    const resolvedSim = {
      grid: parsedGrid,
      x: event?.state?.x ?? mission.startOverride.x,
      y: event?.state?.y ?? mission.startOverride.y,
      dir: dirIdx,
      direction: dirIdx,
      directionName: simDirName,
      energy: event?.state?.energy ?? mission.energy,
      ticks: event?.state?.ticks ?? 0,
      path: [],
      collected: new Set(),
      objects: event?.state?.objects || simObjects || {},
      gates: event?.state?.gates || {},
      completed: Boolean(completed),
      shield: false,
      town: event?.state?.town || ctx.CodeQuestTownRules.initialState(mission.town)
    };
    ctrl.render(resolvedSim, mission, {
      playback: event ? { index: 0, total: 1, event } : null
    });
    const stats = ctx.window.__cqp3d || ctx.__cqp3d;
    assert.ok(stats && Number.isFinite(stats.meshes), "world-scene must publish __cqp3d metrics");
    const scene = threeMock.getLastScene();
    const actorGroups = [];
    let windmillFastSpin = false;
    let bakeryCount = 0;
    let plotVisualState = null;
    if (scene && typeof scene.traverse === "function") {
      scene.traverse((node) => {
        if (!node.isSprite && node.children?.some((ch) => ch.isMesh && ch.geometry?.kind === "Sphere" && ch.material?.color === 0xfbfbfd)) {
          actorGroups.push(node);
        }
        const ud = node?.userData || {};
        if (ud.kind === "windmill" && ud.fastSpin) windmillFastSpin = true;
        if (ud.kind === "bakery") bakeryCount += 1;
        if (ud.plotState) plotVisualState = ud.plotState;
      });
    }
    const backpackColors = new Set(
      actorGroups.flatMap((grp) => grp.children
        .filter((ch) => ch.isMesh && [0x2f9bff, 0xff9a3c, 0x5be38a, 0xff7aa8].includes(ch.material?.color))
        .map((ch) => ch.material.color))
    );
    return {
      stats,
      warnings,
      scene,
      spriteTexts,
      actorCount: actorGroups.length,
      backpackColors,
      windmillFastSpin,
      bakeryCount,
      plotVisualState
    };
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

function buildStepsViaEdit(adapter, m, p, { transferDirection, commands = [] }) {
  adapter.edit(m, p, { action: "clear" });
  if (transferDirection !== undefined) {
    const r = adapter.edit(m, p, { field: "transferDirection", value: transferDirection });
    assert.equal(r.notice, "");
  }
  for (const act of commands) {
    const r = adapter.edit(m, p, { action: "add", value: act });
    assert.equal(r.notice, "");
  }
  return adapter.draft(p);
}

async function runBuildAndAssess(adapter, m, p, assisted = false) {
  const d = adapter.draft(p);
  const exec = await adapter.compile(m, d);
  const attempt = adapter.assess(m, d, exec, assisted);
  adapter.record(p, attempt);
  return { exec, attempt, d };
}

function createFreshProgress(ctx, overrides = {}) {
  const p = ctx.CodeQuestEarlyLessons.profile({});
  return Object.assign(p, {
    contentRevision: "2.2-29.1",
    phase: "guided",
    variant: 0,
    ...overrides
  });
}

function getBaseMission(ctx) {
  const found = ctx.SignalRunnerCourseData?.missions?.find((item) => item.lessonNo === 29);
  assert.ok(found, "course-data must contain lessonNo 29");
  return found;
}

function assertStaticHygiene() {
  const lessonPath = path.join(runtimeRoot, `town-lessons/lesson-29${scriptExt}`);
  const uiPath = path.join(runtimeRoot, `town-lessons/lesson-29-ui${scriptExt}`);
  const assetExtRe = /(["'`])[^"'`]*\.(?:css|html|ico|js|mjs|png|webp|svg|jpg|jpeg|gif|woff|woff2)(?:[?#][^"'`]*)?\1/i;
  const propsField = "world" + "Props";
  const worldPropsReadRe = new RegExp(`(\\.\\s*${propsField}|\\?\\.\\s*${propsField}|\\[\\s*["'\`]${propsField}["'\`]\\s*\\]|\\{\\s*${propsField}(?:\\s*:[^}]*)?\\}\\s*=)`);
  const bannedWordsRe = new RegExp(`(${"bea"}${"con"}|${"宝"}${"石"}|${"中继"}${"站"})`, "i");

  for (const targetPath of [lessonPath, uiPath]) {
    const raw = fs.readFileSync(targetPath, "utf8");
    assert.equal(worldPropsReadRe.test(raw), false, `${path.basename(targetPath)} must never read ${propsField}`);
    assert.equal(assetExtRe.test(raw), false, `${path.basename(targetPath)} must not contain quoted asset extension literals`);
    assert.equal(bannedWordsRe.test(raw), false, `${path.basename(targetPath)} must not contain banned legacy terms`);
    assert.equal(/\bdocument\b/.test(raw), false, `${path.basename(targetPath)} must remain DOM-free`);
  }
}

async function runAllTests() {
  assertStaticHygiene();

  const ctx = createSandbox();
  const adapter = ctx.CodeQuestTownLesson29;
  const ui = ctx.CodeQuestTownLesson29UI;
  const Ev = ctx.CodeQuestEvidence;
  const Early = ctx.CodeQuestEarlyLessons;
  const base = getBaseMission(ctx);

  // 1. Registration & mandatory contracts
  assert.ok(adapter, "CodeQuestTownLesson29 must be exported");
  assert.ok(ui, "CodeQuestTownLesson29UI must be exported");
  assert.equal(adapter.revision, "2.2-29.1");
  assert.equal(ctx.CodeQuestStructuredLessons.get(29), adapter);
  assert.equal(ctx.CodeQuestStructuredLessons.getVariant("2.2", 29), adapter);
  assert.equal(ctx.CodeQuestStructuredLessons.forRevision("2.2-29.1"), adapter);
  assert.notEqual(ctx.CodeQuestStructuredLessons.forRevision("1.8-29.1"), adapter);
  assert.equal(adapter.draft.length, 1, "draft(p) must have exact arity 1");
  assert.equal(adapter.compile.length, 2, "compile(m, d, Sk = root.Sk) must have exact length 2");

  // 2. Draft purity, invariant fingerprint across edits, HTML builder, and fingerprint sensitivity
  {
    const p = createFreshProgress(ctx);
    const m = adapter.mission(base, p);
    const initialFp = Ev.fingerprint(m);
    const d1 = adapter.draft({ phase: "guided", variant: 0 });
    assert.equal(Array.isArray(d1.commands), true);

    const builderView = adapter.builder(m, p);
    assert.equal(typeof builderView, "object");
    assert.equal(typeof builderView.palette, "string");
    assert.equal(typeof builderView.list, "string");
    assert.equal(typeof builderView.feedback, "string");
    assert.equal(builderView.hideFunctionTab, true);
    assert.ok(builderView.palette.includes("data-lesson-action"));

    adapter.edit(m, p, { field: "transferDirection", value: "forward" });
    adapter.edit(m, p, { action: "add", value: "farmer_move" });
    adapter.edit(m, p, { action: "add", value: "transfer" });
    assert.equal(Ev.fingerprint(m), initialFp, "draft edits must never mutate Ev.fingerprint(m)");

    const mMutHandoff = JSON.parse(JSON.stringify(m));
    mMutHandoff.lessonInputs.handoffAt.x += 1;
    assert.notEqual(Ev.fingerprint(mMutHandoff), initialFp, "mutating handoffAt must change fingerprint");

    const mMutPlot = JSON.parse(JSON.stringify(m));
    mMutPlot.town.plots[0].ripe = false;
    assert.notEqual(Ev.fingerprint(mMutPlot), initialFp, "mutating town.plots must change fingerprint");
  }

  // 3. Full-island Bakery Relay Plaza layout, WorldRules & TownRules, zero auto-shrub collision & initial 3D check
  const variantTargets = [
    { phase: "guided", variant: 0, bridgeAxis: "x", stairsMin: 1 },
    { phase: "challenge", variant: 0, bridgeAxis: "x", stairsMin: 1 },
    { phase: "challenge", variant: 1, bridgeAxis: "z", stairsMin: 1 },
    { phase: "challenge", variant: 2, bridgeAxis: "x", stairsMin: 2 }
  ];
  const fingerprints = new Set();

  for (const vt of variantTargets) {
    const p = createFreshProgress(ctx, { phase: vt.phase, variant: vt.variant });
    const m = adapter.mission(base, p);
    const meta = m.townLessonMeta;
    const sData = adapter.scenario(vt.phase, vt.variant);

    assert.equal(m.town.diorama, false, `${vt.phase}-${vt.variant} must be full island (!diorama)`);
    assert.ok(m.grid[0].length >= 12 && m.grid.length >= 9, "island grid must be at least 12x9");
    assert.ok((meta.stairs || []).length >= vt.stairsMin);
    assert.equal(m.terrain.switches.length, 1);
    assert.equal(m.terrain.gates.length, 1);
    assert.deepEqual(m.terrain.switches[0].at, meta.handoffAt);
    assert.deepEqual(m.terrain.gates[0].at, meta.gateAt);
    assert.equal(m.grid[meta.bakeryStop.y][meta.bakeryStop.x], "R");
    assert.equal(m.town.plots.length, 1);
    assert.equal(m.town.plots[0].ripe, true);
    fingerprints.add(Ev.fingerprint(m));

    ctx.CodeQuestWorldRules.validate({ grid: m.grid }, m.terrain);
    ctx.CodeQuestTownRules.validate(m.town, m.grid);

    for (const br of meta.bridges || []) {
      assert.equal(br.axis, vt.bridgeAxis);
      const { x, y } = br.at;
      assert.equal(m.grid[y][x], "s");
      if (vt.bridgeAxis === "x") {
        assert.equal(m.grid[y - 1][x], "~");
        assert.equal(m.grid[y + 1][x], "~");
      } else {
        assert.equal(m.grid[y][x - 1], "~");
        assert.equal(m.grid[y][x + 1], "~");
      }
    }

    for (const pl of m.town.plots) {
      assert.equal(m.grid[pl.at.y][pl.at.x], "g");
      assert.equal(isShrubAutoCell(pl.at.x, pl.at.y), false, `plot ${pl.id} must not overlap auto-shrub`);
    }

    const requiredKinds = new Set(["plank-bridge", "windmill", "bakery", "house", "stall", "crates", "pines"]);
    for (const pr of sData.props) {
      requiredKinds.delete(pr.kind);
      if (pr.kind !== "plank-bridge") {
        assert.equal(m.grid[pr.at.y][pr.at.x], "g", `${pr.kind} at (${pr.at.x},${pr.at.y}) must sit on grass`);
        assert.equal(isShrubAutoCell(pr.at.x, pr.at.y), false, `${pr.kind} at (${pr.at.x},${pr.at.y}) must not overlap auto-shrub`);
        assert.equal(pr.facing, "E", `${pr.kind} must use +Z facing ("E")`);
      }
    }
    assert.equal(requiredKinds.size, 0, `missing required prop kinds: ${[...requiredKinds].join(",")}`);
    assert.ok((m.worldLabels || []).length >= 3);

    const sceneInitial = render3DAndInspect(ctx, m, { simObjects: m.objects, completed: false });
    assert.equal(sceneInitial.warnings.length, 0, "3D initial render warnings must be 0");
    assert.ok(sceneInitial.stats.meshes < 1500, `initial meshes ${sceneInitial.stats.meshes} must be < 1500`);
    assert.equal(sceneInitial.stats.objects, 2);
    assert.equal(sceneInitial.actorCount, 2);
    assert.equal(sceneInitial.backpackColors.size, 2);
    assert.equal(sceneInitial.plotVisualState, "ripe");
    assert.equal(sceneInitial.bakeryCount, 1);
    assert.ok((sceneInitial.stats.props["plank-bridge"] || 0) >= 1);
    assert.ok((sceneInitial.stats.props.windmill || 0) >= 1);
    assert.ok(sceneInitial.spriteTexts.includes("farmer"), "3D scene must label farmer");
    assert.ok(sceneInitial.spriteTexts.includes("baker"), "3D scene must label baker");
  }
  assert.equal(fingerprints.size, 4, "all 4 variants must have distinct fingerprints");

  // 4. Guided + Challenge 0..2 Mastery, Conservation Invariants, 3D Multi-Object Co-Located & Completed Render, and Alternative Solutions
  {
    const p = createFreshProgress(ctx);
    for (const vt of variantTargets) {
      p.phase = vt.phase;
      p.variant = vt.variant;
      const m = adapter.mission(base, p);
      const meta = m.townLessonMeta;
      adapter.reference(m, p);
      const { exec, attempt } = await runBuildAndAssess(adapter, m, p, false);

      assert.equal(exec.error, null, `${vt.phase}-${vt.variant} reference must succeed: ${exec.error}`);
      assert.equal(attempt.worldSuccess, true);
      assert.equal(attempt.conceptSuccess, true);
      assert.equal(attempt.success, true);

      // Item conservation invariants across execution events
      const harvestEv = exec.events.find((e) => e.type === "town-harvest" && !e.failure);
      const transferEv = exec.events.find((e) => e.type === "transfer");
      const bakeEv = exec.events.find((e) => e.type === "town-bake" && !e.failure);
      assert.ok(harvestEv && transferEv && bakeEv, "harvest, transfer, and bake events must all occur");

      assert.equal(harvestEv.state.objects.farmer.carrying, 1);
      assert.equal(harvestEv.state.objects.baker.carrying, 0);
      assert.equal(harvestEv.state.town.inventory.wheat, 1);

      assert.deepEqual(
        [transferEv.state.objects.farmer.x, transferEv.state.objects.farmer.y],
        [meta.handoffAt.x, meta.handoffAt.y]
      );
      assert.deepEqual(
        [transferEv.state.objects.baker.x, transferEv.state.objects.baker.y],
        [meta.handoffAt.x, meta.handoffAt.y]
      );
      assert.equal(transferEv.state.objects.farmer.carrying, 0, "farmer.carrying must decrement by 1");
      assert.equal(transferEv.state.objects.baker.carrying, 1, "baker.carrying must increment by 1");
      assert.equal(
        transferEv.state.objects.farmer.carrying + transferEv.state.objects.baker.carrying,
        1,
        "item conservation: total carried wheat must remain 1"
      );

      assert.equal(bakeEv.state.town.baked, true);
      assert.equal(bakeEv.state.town.inventory.wheat, 0);
      assert.equal(bakeEv.state.town.inventory.bread, 1);
      assert.equal(bakeEv.state.objects.baker.carrying, 0);
      assert.equal(attempt.objects.farmer.x, meta.handoffAt.x);
      assert.equal(attempt.objects.farmer.y, meta.handoffAt.y);
      assert.equal(attempt.objects.baker.x, meta.bakeryStop.x);
      assert.equal(attempt.objects.baker.y, meta.bakeryStop.y);
      assert.equal(attempt.evidence.gateOpen, true);
      assert.equal(attempt.evidence.conservation.conservedAfterTransfer, true);

      // Co-located 3D playback render at transfer event + completed post-run 3D render
      const sceneHandoff = render3DAndInspect(ctx, m, { event: transferEv, completed: false });
      assert.equal(sceneHandoff.warnings.length, 0);
      assert.ok(sceneHandoff.stats.meshes < 1500);
      assert.equal(sceneHandoff.actorCount, 2, "both co-located villagers must render side-by-side at handoffAt");
      assert.equal(sceneHandoff.backpackColors.size, 2);

      const lastEv = exec.events.at(-1);
      const sceneDone = render3DAndInspect(ctx, m, { event: lastEv, completed: true });
      assert.equal(sceneDone.warnings.length, 0);
      assert.ok(sceneDone.stats.meshes < 1500);
      assert.equal(sceneDone.plotVisualState, "harvested");
      assert.equal(sceneDone.bakeryCount, 1);
      assert.equal(sceneDone.windmillFastSpin, true, "windmill must spin fast when completed");
      assert.ok(sceneDone.spriteTexts.includes("farmer"));
      assert.ok(sceneDone.spriteTexts.includes("baker"));
    }
    assert.equal(p.guidedComplete, true);
    assert.equal(p.mastered, true, "solving guided + unassisted challenge must unlock mastery");

    // Alternative valid solution: baker arrives on handoffAt FIRST, then farmer harvests & meets baker, then handoff & bake
    const pAlt = createFreshProgress(ctx, { phase: "guided", variant: 0 });
    const mAlt = adapter.mission(base, pAlt);
    buildStepsViaEdit(adapter, mAlt, pAlt, {
      transferDirection: "forward",
      commands: [
        "baker_move", "baker_right",
        "farmer_move", "farmer_harvest",
        "farmer_move", "farmer_move", "farmer_move", "farmer_move",
        "transfer",
        "baker_move", "baker_move", "baker_move", "baker_move", "baker_bake",
        "finish"
      ]
    });
    const altRes = await runBuildAndAssess(adapter, mAlt, pAlt, false);
    assert.equal(altRes.exec.error, null, `alternative baker-first meeting must succeed: ${altRes.exec.error}`);
    assert.equal(altRes.attempt.success, true);
    assert.equal(altRes.attempt.evidence.conservation.conservedAfterTransfer, true);
  }

  // 5. Real Skulpt Anti-Misconception Checks (every misconception must fail cleanly!)
  {
    // (a) Calling transfer_to when farmer and baker are NOT co-located (baker never moved to handoffAt, dist === 1)
    {
      const p = createFreshProgress(ctx, { phase: "guided", variant: 0 });
      const m = adapter.mission(base, p);
      buildStepsViaEdit(adapter, m, p, {
        transferDirection: "forward",
        commands: [
          "farmer_move", "farmer_harvest",
          "farmer_move", "farmer_move", "farmer_move", "farmer_move",
          "transfer",
          "baker_move", "baker_right", "baker_move", "baker_move", "baker_move", "baker_move", "baker_bake",
          "finish"
        ]
      });
      const { exec, attempt } = await runBuildAndAssess(adapter, m, p);
      assert.ok(Boolean(exec.error), "non-colocated transfer_to (baker absent) must fail in Skulpt");
      assert.match(exec.error, /同在会合格/);
      assert.equal(attempt.success, false);
      assert.equal(attempt.errorCode, "non-colocated-transfer");
      assert.equal(attempt.objects.farmer.carrying, 1);
      assert.equal(attempt.objects.baker.carrying, 0);
      assert.equal(attempt.town.baked, false);
    }

    // (b) Calling transfer_to when farmer stops 1 step short of handoffAt while baker is on handoffAt (dist === 1)
    {
      const p = createFreshProgress(ctx, { phase: "guided", variant: 0 });
      const m = adapter.mission(base, p);
      buildStepsViaEdit(adapter, m, p, {
        transferDirection: "forward",
        commands: [
          "farmer_move", "farmer_harvest",
          "farmer_move", "farmer_move", "farmer_move",
          "baker_move", "baker_right",
          "transfer"
        ]
      });
      const { exec, attempt } = await runBuildAndAssess(adapter, m, p);
      assert.ok(Boolean(exec.error), "non-colocated transfer_to (farmer 1 tile west) must fail in Skulpt");
      assert.match(exec.error, /同在会合格/);
      assert.equal(attempt.success, false);
      assert.equal(attempt.errorCode, "non-colocated-transfer");
    }

    // (c) Skipping harvest() before handoff
    {
      const p = createFreshProgress(ctx, { phase: "guided", variant: 0 });
      const m = adapter.mission(base, p);
      buildStepsViaEdit(adapter, m, p, {
        transferDirection: "forward",
        commands: [
          "farmer_move", "farmer_move", "farmer_move", "farmer_move", "farmer_move",
          "baker_move", "baker_right",
          "transfer",
          "baker_move", "baker_move", "baker_move", "baker_move", "baker_bake",
          "finish"
        ]
      });
      const { exec, attempt } = await runBuildAndAssess(adapter, m, p);
      assert.ok(Boolean(exec.error), "skipping harvest() must fail in Skulpt");
      assert.match(exec.error, /没有足够货物/);
      assert.equal(attempt.success, false);
      assert.equal(attempt.errorCode, "missing-harvest");
      assert.equal(attempt.town.inventory.wheat, 0);
      assert.equal(attempt.town.baked, false);
    }

    // (d) Reversing direction (baker.transfer_to(farmer))
    {
      const p = createFreshProgress(ctx, { phase: "guided", variant: 0 });
      const m = adapter.mission(base, p);
      const s = adapter.scenario("guided", 0);
      buildStepsViaEdit(adapter, m, p, {
        transferDirection: "reverse",
        commands: s.referenceCommands
      });
      const { exec, attempt } = await runBuildAndAssess(adapter, m, p);
      assert.ok(Boolean(exec.error), "reversing transfer direction must fail in Skulpt");
      assert.match(exec.error, /没有足够货物/);
      assert.equal(attempt.success, false);
      assert.equal(attempt.errorCode, "reverse-direction");
      assert.equal(attempt.objects.farmer.carrying, 1);
      assert.equal(attempt.objects.baker.carrying, 0);
    }

    // (e1) Moving baker across gate BEFORE farmer arrives at handoffAt
    {
      const p = createFreshProgress(ctx, { phase: "guided", variant: 0 });
      const m = adapter.mission(base, p);
      buildStepsViaEdit(adapter, m, p, {
        transferDirection: "forward",
        commands: ["baker_move", "baker_right", "baker_move"]
      });
      const { exec, attempt } = await runBuildAndAssess(adapter, m, p);
      assert.ok(Boolean(exec.error), "moving baker through gate before farmer arrives must fail in Skulpt");
      assert.match(exec.error, /大门还没有开启/);
      assert.equal(attempt.success, false);
      assert.equal(attempt.errorCode, "moved-before-handoff");
    }

    // (e2) Moving baker across gate AFTER farmer arrives on plate, BEFORE handoff completes
    {
      const p = createFreshProgress(ctx, { phase: "guided", variant: 0 });
      const m = adapter.mission(base, p);
      buildStepsViaEdit(adapter, m, p, {
        transferDirection: "forward",
        commands: [
          "farmer_move", "farmer_harvest",
          "farmer_move", "farmer_move", "farmer_move", "farmer_move",
          "baker_move", "baker_right", "baker_move",
          "transfer"
        ]
      });
      const { exec, attempt } = await runBuildAndAssess(adapter, m, p);
      assert.ok(Boolean(exec.error), "moving baker past gate before transfer_to must fail cleanly in Skulpt");
      assert.match(exec.error, /交接完成前/);
      assert.equal(attempt.success, false);
      assert.equal(attempt.errorCode, "moved-before-handoff");
    }

    // (e3) Farmer leaves pressure plate before baker crosses gate
    {
      const p = createFreshProgress(ctx, { phase: "guided", variant: 0 });
      const m = adapter.mission(base, p);
      buildStepsViaEdit(adapter, m, p, {
        transferDirection: "forward",
        commands: [
          "farmer_move", "farmer_harvest",
          "farmer_move", "farmer_move", "farmer_move", "farmer_move",
          "baker_move", "baker_right",
          "transfer",
          "farmer_left", "farmer_move",
          "baker_move"
        ]
      });
      const { exec, attempt } = await runBuildAndAssess(adapter, m, p);
      assert.ok(Boolean(exec.error), "farmer leaving pressure plate before baker crosses gate must fail in Skulpt");
      assert.match(exec.error, /大门还没有开启/);
      assert.equal(attempt.success, false);
      assert.equal(attempt.errorCode, "moved-before-handoff");
    }

    // (f) Calling baker.bake() before reaching East Bakery R fails cleanly in Skulpt
    {
      const p = createFreshProgress(ctx, { phase: "guided", variant: 0 });
      const m = adapter.mission(base, p);
      buildStepsViaEdit(adapter, m, p, {
        transferDirection: "forward",
        commands: [
          "farmer_move", "farmer_harvest",
          "farmer_move", "farmer_move", "farmer_move", "farmer_move",
          "baker_move", "baker_right",
          "transfer",
          "baker_move", "baker_move", "baker_bake"
        ]
      });
      const { exec, attempt } = await runBuildAndAssess(adapter, m, p);
      assert.ok(Boolean(exec.error), "calling baker.bake() before reaching R must fail cleanly in Skulpt");
      assert.match(exec.error, /面包坊工位 R/);
      assert.equal(attempt.success, false);
      assert.equal(attempt.town.baked, false);
    }

    // (g) Missing finish_mission()
    {
      const p = createFreshProgress(ctx, { phase: "guided", variant: 0 });
      const m = adapter.mission(base, p);
      const s = adapter.scenario("guided", 0);
      buildStepsViaEdit(adapter, m, p, {
        transferDirection: "forward",
        commands: s.referenceCommands.filter((act) => act !== "finish")
      });
      const { exec, attempt } = await runBuildAndAssess(adapter, m, p);
      assert.equal(exec.error, null);
      assert.equal(attempt.success, false);
      assert.equal(attempt.errorCode, "missing-finish");
    }

    // (g) Incomplete form checks (preview=true safe, preview=false throws)
    {
      const p = createFreshProgress(ctx, { phase: "guided", variant: 0 });
      const m = adapter.mission(base, p);
      const dEmpty = adapter.draft(p);
      assert.ok(adapter.source(m, dEmpty, true).includes("# 请从左侧添加"));
      assert.throws(() => adapter.source(m, dEmpty, false), /交接方向/);

      buildStepsViaEdit(adapter, m, p, { transferDirection: "forward", commands: [] });
      assert.throws(() => adapter.source(m, adapter.draft(p), false), /指令卡/);
    }
  }

  // 6. Strong-hint isolation, reload recovery, 1.8-29.* archival, edit() replace/undo & UI XSS
  {
    const p = createFreshProgress(ctx, { phase: "guided", variant: 0 });
    const mG = adapter.mission(base, p);
    adapter.reference(mG, p);
    await runBuildAndAssess(adapter, mG, p, false);
    assert.equal(p.guidedComplete, true);

    p.phase = "challenge";
    p.variant = 0;
    const mC0 = adapter.mission(base, p);
    adapter.reference(mC0, p);
    Ev.expose(p, mC0, 3, true);
    await runBuildAndAssess(adapter, mC0, p, p.assisted);
    assert.equal(p.mastered, false, "assisted solution on challenge-0 must not grant mastery");

    const reloaded = Early.profile(JSON.parse(JSON.stringify(p)));
    const mC0Again = adapter.mission(base, reloaded);
    adapter.edit(mC0Again, reloaded, { action: "clear" });
    adapter.reference(mC0Again, reloaded);
    await runBuildAndAssess(adapter, mC0Again, reloaded, reloaded.assisted);
    assert.equal(reloaded.mastered, false, "exposed variant stays assisted after reload");

    reloaded.phase = "challenge";
    reloaded.variant = 2;
    const mC2 = adapter.mission(base, reloaded);
    assert.equal(reloaded.assisted, false);
    adapter.reference(mC2, reloaded);
    await runBuildAndAssess(adapter, mC2, reloaded, reloaded.assisted);
    assert.equal(reloaded.mastered, true, "unassisted challenge-2 after reload grants mastery");

    const persisted = Early.profile(JSON.parse(JSON.stringify(reloaded)));
    adapter.reconcile(persisted);
    assert.equal(persisted.mastered, true);
    assert.ok(persisted.attempts.length >= 1);
    assert.equal(Array.isArray(persisted.attempts.at(-1).trace), true);
  }

  // Legacy 1.8-29.* archival
  for (const oldRev of ["1.8-29.1", "1.8-29.2"]) {
    const legacy = Early.profile({
      version: Early.version,
      contentRevision: oldRev,
      mastered: true,
      completed: true,
      collaborationDrafts: { "29-guided-0": { fields: { meeting: "same", direction: "forward", guard: "stay" } } },
      attempts: [{ id: "legacy-29", contentRevision: oldRev, trace: [] }]
    });
    const mNew = adapter.mission(base, legacy);
    assert.equal(mNew.contentRevision, "2.2-29.1");
    assert.equal(legacy.contentRevision, "2.2-29.1");
    assert.equal(legacy.mastered, false);
    assert.equal(legacy.attempts.length, 0);
    assert.ok(legacy.contentArchives[oldRev], `must archive ${oldRev}`);
    assert.deepEqual(JSON.parse(JSON.stringify(legacy.contentArchives[oldRev].collaborationDrafts)), {
      "29-guided-0": { fields: { meeting: "same", direction: "forward", guard: "stay" } }
    });
  }

  // edit() replace/undo/limits + UI XSS escaping
  {
    const p = createFreshProgress(ctx, { phase: "guided", variant: 0 });
    const m = adapter.mission(base, p);
    adapter.edit(m, p, { action: "add", value: "farmer_move" });
    const firstId = adapter.draft(p).commands[0].id;
    adapter.edit(m, p, { action: "select", value: String(firstId) });
    adapter.edit(m, p, { action: "add", value: "farmer_harvest" });
    assert.equal(adapter.draft(p).commands[0].action, "farmer_harvest");
    adapter.edit(m, p, { action: "undo" });
    assert.equal(adapter.draft(p).commands[0].action, "farmer_move");

    adapter.edit(m, p, { action: "clear" });
    for (let i = 0; i < adapter.DEFAULT_LIMIT; i += 1) {
      adapter.edit(m, p, { action: "add", value: "farmer_move" });
    }
    const over = adapter.edit(m, p, { action: "add", value: "farmer_move" });
    assert.match(over.notice, /最多放/);

    const dirtyP = createFreshProgress(ctx, { phase: "guided", variant: 0 });
    const dirtyBaseM = adapter.mission(base, dirtyP);
    dirtyP.attempts.push({
      challengeKey: dirtyBaseM.early.key,
      contentRevision: "2.2-29.1",
      worldSuccess: false,
      success: false,
      failure: '<img src=x onerror="alert(1)">',
      evidence: {
        objects: {
          farmer: { x: 1, y: 5 },
          baker: { x: 6, y: 6 }
        },
        transfers: [{ from: "<script>f</script>", to: "<b>b</b>", amount: 1 }]
      },
      events: [{ stepLabel: "<img>", message: "<script>m</script>" }]
    });
    const dirtyM = {
      ...dirtyBaseM,
      townVariantTitle: '<script>alert("xss")</script>',
      early: {
        ...dirtyBaseM.early,
        title: '<svg onload="xss">',
        goal: '<img src=x onerror="xss">',
        rule: '<b>rule</b>'
      }
    };
    const dirtyHtml = ui.render(dirtyM, dirtyP, { storage: "<script>s</script>" });
    const dirtyBuilder = ui.builder(dirtyM, dirtyP, { notice: '<b>bad</b>' });
    const dirtyMap = ui.map(dirtyM, null, null);
    assert.equal(dirtyHtml.includes("<script>"), false);
    assert.equal(dirtyHtml.includes("<img src=x"), false);
    assert.equal(dirtyHtml.includes("<svg onload"), false);
    assert.equal(dirtyBuilder.feedback.includes("<b>bad</b>"), false);
    assert.equal(dirtyMap.includes("<script>"), false);
    assert.ok(dirtyHtml.includes('data-instance-card="farmer"'));
    assert.ok(dirtyHtml.includes('data-instance-card="baker"'));
    assert.ok(dirtyMap.includes("<svg "));
  }

  console.log("lesson-29: all tests passed.");
}

await runAllTests();
