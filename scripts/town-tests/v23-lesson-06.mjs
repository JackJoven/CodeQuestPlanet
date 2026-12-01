import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";

const ROOT = "/Users/jack/Documents/Codex/CodeQuestPlanet";
const NODE_DIR = path.join(ROOT, "signal-runner-node");

function readNodeFile(relPath) {
  return fs.readFileSync(path.join(NODE_DIR, relPath), "utf8");
}

function loadScripts(ctx, relPaths) {
  for (const rel of relPaths) {
    const code = readNodeFile(rel);
    vm.runInContext(code, ctx, { filename: rel });
  }
}

function makeDomStub() {
  const appended = [];
  const makeEl = (tag) => ({
    tagName: String(tag || "div").toUpperCase(),
    id: "",
    className: "",
    textContent: "",
    innerHTML: "",
    style: {},
    children: [],
    dataset: {},
    classList: {
      add() {},
      remove() {},
      toggle() {},
      contains() { return false; }
    },
    setAttribute() {},
    getAttribute() { return null; },
    appendChild(child) {
      this.children.push(child);
      appended.push(child);
      return child;
    },
    removeChild() {},
    addEventListener() {},
    removeEventListener() {},
    getBoundingClientRect() { return { width: 640, height: 420 }; },
    getContext() {
      return {
        fillStyle: "",
        strokeStyle: "",
        font: "",
        textAlign: "",
        textBaseline: "",
        lineWidth: 1,
        clearRect() {},
        fillRect() {},
        strokeRect() {},
        beginPath() {},
        arc() {},
        ellipse() {},
        roundRect() {},
        fill() {},
        stroke() {},
        moveTo() {},
        lineTo() {},
        quadraticCurveTo() {},
        bezierCurveTo() {},
        closePath() {},
        clip() {},
        fillText() {},
        strokeText() {},
        drawImage() {},
        save() {},
        restore() {},
        translate() {},
        scale() {},
        createLinearGradient() { return { addColorStop() {} }; },
        createRadialGradient() { return { addColorStop() {} }; },
        measureText(t) { return { width: String(t || "").length * 8 }; }
      };
    }
  });
  const head = makeEl("head");
  return {
    head,
    body: makeEl("body"),
    appended,
    createElement: (tag) => makeEl(tag),
    getElementById: (id) => appended.find((el) => el.id === id) || null,
    querySelector: () => null,
    querySelectorAll: () => []
  };
}

function createLogicContext(search = "?lesson=course-06&ver=2.3") {
  const dom = makeDomStub();
  const ctx = vm.createContext({
    console,
    Math,
    JSON,
    Object,
    Array,
    Number,
    String,
    Boolean,
    Set,
    Map,
    Promise,
    Date,
    RegExp,
    Error,
    setTimeout,
    clearTimeout,
    document: dom,
    location: { search },
    navigator: { userAgent: "node" }
  });
  ctx.globalThis = ctx;
  ctx.window = ctx;
  ctx.self = ctx;

  loadScripts(ctx, [
    "vendor/skulpt-1.2.0.min.js",
    "world-rules.js",
    "learning-evidence.js",
    "structured-lessons.js",
    "town-rules.js",
    "town-actions/registry.js",
    "foundation-lessons.js",
    "foundation-lessons-ui.js",
    "navigation-lessons.js",
    "navigation-lessons-ui.js",
    "progressive-lessons.js",
    "progressive-lessons-ui.js",
    "course-data.js",
    "early-lessons.js",
    "python-runtime-core.js",
    "town-lessons/lesson-06.js",
    "town-lessons/lesson-06-ui.js",
    "town-lessons-v23/lesson-06.js",
    "town-lessons-v23/lesson-06-ui.js"
  ]);
  return ctx;
}

function createThreeStub() {
  class Vector3 {
    constructor(x = 0, y = 0, z = 0) { this.x = x; this.y = y; this.z = z; }
    set(x, y, z) { this.x = x; this.y = y; this.z = z; return this; }
    setScalar(s) { this.x = s; this.y = s; this.z = s; return this; }
    addScaledVector(v, s) { this.x += v.x * s; this.y += v.y * s; this.z += v.z * s; return this; }
    copy(v) { this.x = v.x; this.y = v.y; this.z = v.z; return this; }
    clone() { return new Vector3(this.x, this.y, this.z); }
    add(v) { this.x += v.x; this.y += v.y; this.z += v.z; return this; }
    sub(v) { this.x -= v.x; this.y -= v.y; this.z -= v.z; return this; }
    subVectors(a, b) { this.x = a.x - b.x; this.y = a.y - b.y; this.z = a.z - b.z; return this; }
    multiplyScalar(s) { this.x *= s; this.y *= s; this.z *= s; return this; }
    length() { return Math.hypot(this.x, this.y, this.z); }
    normalize() { const l = this.length() || 1; return this.multiplyScalar(1 / l); }
    lerp(v, a) {
      this.x += (v.x - this.x) * a;
      this.y += (v.y - this.y) * a;
      this.z += (v.z - this.z) * a;
      return this;
    }
    distanceTo(v) { return Math.hypot(this.x - v.x, this.y - v.y, this.z - v.z); }
  }
  class Euler {
    constructor(x = 0, y = 0, z = 0) { this.x = x; this.y = y; this.z = z; }
    set(x, y, z) { this.x = x; this.y = y; this.z = z; return this; }
    setScalar(s) { this.x = s; this.y = s; this.z = s; return this; }
    addScaledVector(v, s) { this.x += v.x * s; this.y += v.y * s; this.z += v.z * s; return this; }
  }
  class Color {
    constructor(c = 0xffffff) { this.r = 1; this.g = 1; this.b = 1; this.value = c; }
    set(c) { this.value = c; return this; }
    setHex(c) { this.value = c; return this; }
    setStyle(c) { this.value = c; return this; }
    clone() { return new Color(this.value); }
    lerp() { return this; }
    getHex() { return typeof this.value === "number" ? this.value : 0xffffff; }
  }
  class Object3D {
    constructor() {
      this.position = new Vector3();
      this.rotation = new Euler();
      this.scale = new Vector3(1, 1, 1);
      this.userData = {};
      this.children = [];
      this.parent = null;
      this.visible = true;
      this.castShadow = false;
      this.receiveShadow = false;
      this.name = "";
    }
    add(...items) {
      for (const item of items) {
        if (!item) continue;
        item.parent = this;
        this.children.push(item);
      }
      return this;
    }
    remove(...items) {
      for (const item of items) {
        const idx = this.children.indexOf(item);
        if (idx >= 0) this.children.splice(idx, 1);
      }
      return this;
    }
    clear() {
      this.children.length = 0;
      return this;
    }
    traverse(fn) {
      fn(this);
      for (const c of this.children) {
        if (c && typeof c.traverse === "function") c.traverse(fn);
      }
    }
    lookAt() {}
    updateMatrixWorld() {}
  }
  const __createdScenes = [];
  let __lastRenderedScene = null;

  class Group extends Object3D {}
  class Scene extends Object3D {
    constructor() {
      super();
      this.background = null;
      this.fog = null;
      __createdScenes.push(this);
    }
  }
  class Geometry {
    constructor() {
      this.attributes = {
        position: { array: new Float32Array(9), itemSize: 3 },
        normal: { array: new Float32Array(9), itemSize: 3 },
        uv: { array: new Float32Array(6), itemSize: 2 }
      };
    }
    setAttribute(k, v) { this.attributes[k] = v; return this; }
    getAttribute(k) { return this.attributes[k] || { array: new Float32Array(0), itemSize: 3 }; }
    toNonIndexed() { return this; }
    rotateX() { return this; }
    rotateY() { return this; }
    rotateZ() { return this; }
    translate() { return this; }
    scale() { return this; }
    center() { return this; }
    clone() { return new Geometry(); }
    computeBoundingBox() {}
    computeBoundingSphere() {}
    setIndex() { return this; }
    deleteAttribute() { return this; }
    setFromPoints() { return this; }
    dispose() {}
    computeVertexNormals() {}
  }
  class Shape {
    moveTo() { return this; }
    lineTo() { return this; }
    quadraticCurveTo() { return this; }
    bezierCurveTo() { return this; }
    absarc() { return this; }
    closePath() { return this; }
  }
  class Material {
    constructor(opts = {}) {
      Object.assign(this, opts);
      this.color = opts.color instanceof Color ? opts.color : new Color(opts.color ?? 0xffffff);
      this.emissive = new Color(opts.emissive ?? 0x000000);
    }
    dispose() {}
    clone() { return new Material(this); }
  }
  class Mesh extends Object3D {
    constructor(geometry = new Geometry(), material = new Material()) {
      super();
      this.isMesh = true;
      this.geometry = geometry;
      this.material = material;
    }
  }
  class Points extends Object3D {
    constructor(geometry = new Geometry(), material = new Material()) {
      super();
      this.isPoints = true;
      this.geometry = geometry;
      this.material = material;
    }
  }
  class Line extends Object3D {
    constructor(geometry = new Geometry(), material = new Material()) {
      super();
      this.isLine = true;
      this.geometry = geometry;
      this.material = material;
    }
  }
  class LineSegments extends Line {}
  class Sprite extends Object3D {
    constructor(material = new Material()) {
      super();
      this.isSprite = true;
      this.material = material;
    }
  }
  class Light extends Object3D {
    constructor(color = 0xffffff, intensity = 1) {
      super();
      this.color = new Color(color);
      this.intensity = intensity;
      this.shadow = {
        mapSize: { width: 1024, height: 1024, set(w, h) { this.width = w; this.height = h; } },
        camera: { near: 0.5, far: 100, left: -20, right: 20, top: 20, bottom: -20, updateProjectionMatrix() {} }
      };
    }
  }
  class PerspectiveCamera extends Object3D {
    constructor() {
      super();
      this.aspect = 1.5;
      this.fov = 45;
      this.near = 0.1;
      this.far = 500;
    }
    updateProjectionMatrix() {}
  }
  class OrthographicCamera extends Object3D {
    constructor() { super(); }
    updateProjectionMatrix() {}
  }
  class WebGLRenderer {
    constructor() {
      this.domElement = makeDomStub().createElement("canvas");
      this.shadowMap = { enabled: false, type: 0 };
      this.toneMapping = 0;
      this.toneMappingExposure = 1;
      this.outputColorSpace = "srgb";
    }
    setSize() {}
    setPixelRatio() {}
    setClearColor() {}
    render(scene) { __lastRenderedScene = scene; }
    dispose() {}
  }
  class Float32BufferAttribute {
    constructor(arr, itemSize) { this.array = arr; this.itemSize = itemSize; }
  }
  class CanvasTexture {
    constructor(canvas) {
      this.image = canvas;
      this.needsUpdate = false;
      this.repeat = { set() {} };
    }
    dispose() {}
  }
  class Fog { constructor(c, n, f) { this.color = new Color(c); this.near = n; this.far = f; } }
  class FogExp2 { constructor(c, d) { this.color = new Color(c); this.density = d; } }
  class Box3 {
    constructor() { this.min = new Vector3(); this.max = new Vector3(); }
    setFromObject() { return this; }
    getCenter(t) { return (t || new Vector3()).set(0, 0, 0); }
    getSize(t) { return (t || new Vector3()).set(1, 1, 1); }
  }

  return {
    Vector3,
    Euler,
    Color,
    Object3D,
    Group,
    Scene,
    Mesh,
    Points,
    Line,
    LineSegments,
    Sprite,
    Box3,
    Shape,
    BoxGeometry: Geometry,
    CylinderGeometry: Geometry,
    ConeGeometry: Geometry,
    SphereGeometry: Geometry,
    PlaneGeometry: Geometry,
    RingGeometry: Geometry,
    TorusGeometry: Geometry,
    DodecahedronGeometry: Geometry,
    OctahedronGeometry: Geometry,
    IcosahedronGeometry: Geometry,
    CircleGeometry: Geometry,
    ExtrudeGeometry: Geometry,
    BufferGeometry: Geometry,
    BufferAttribute: Float32BufferAttribute,
    Float32BufferAttribute,
    MeshStandardMaterial: Material,
    MeshPhysicalMaterial: Material,
    MeshLambertMaterial: Material,
    MeshBasicMaterial: Material,
    MeshPhongMaterial: Material,
    PointsMaterial: Material,
    LineBasicMaterial: Material,
    SpriteMaterial: Material,
    AmbientLight: Light,
    DirectionalLight: Light,
    HemisphereLight: Light,
    PointLight: Light,
    PerspectiveCamera,
    OrthographicCamera,
    WebGLRenderer,
    CanvasTexture,
    Fog,
    FogExp2,
    MathUtils: {
      clamp: (v, min, max) => Math.max(min, Math.min(max, v)),
      degToRad: (d) => (d * Math.PI) / 180
    },
    Clock: class { getDelta() { return 0.016; } getElapsedTime() { return 0.1; } },
    DoubleSide: 2,
    BackSide: 1,
    FrontSide: 0,
    PCFSoftShadowMap: 2,
    ACESFilmicToneMapping: 4,
    LinearFilter: 1006,
    RepeatWrapping: 1000,
    SRGBColorSpace: "srgb",
    __createdScenes,
    __getLastRenderedScene: () => __lastRenderedScene
  };
}

const startOf = (m) => m.startOverride || m.start;
const relayOf = (m) => m.townLessonMeta?.goalPad || m.relay;
const breadOf = (m) => m.targetPositions || m.collectibles?.positions || [];

function create3DContext() {
  const dom = makeDomStub();
  const THREE = createThreeStub();
  const ctx = vm.createContext({
    console,
    Math,
    JSON,
    Object,
    Array,
    Number,
    String,
    Boolean,
    Set,
    Map,
    Date,
    RegExp,
    THREE,
    document: dom,
    window: null,
    location: { search: "?lesson=course-06&ver=2.3&debug3d=1" },
    devicePixelRatio: 1,
    requestAnimationFrame: () => 0,
    cancelAnimationFrame: () => {},
    setTimeout,
    clearTimeout,
    performance: { now: () => 0 }
  });
  ctx.globalThis = ctx;
  ctx.window = ctx;
  ctx.self = ctx;

  loadScripts(ctx, [
    "town-rules.js",
    "world-props/registry.js",
    "world-props/town.js",
    "world-props/collectible.js",
    "world-props/farm-plot.js",
    "world-props/windmill.js",
    "world-props/plank-bridge.js",
    "world-props/bakery.js",
    "world-props/shop-live.js",
    "world-scene.js"
  ]);
  return ctx;
}

async function runPython(ctx, m, actions) {
  const L = ctx.CodeQuestTownV23Lesson06;
  return L.compile(m, { commands: actions.map((action, i) => ({ id: i + 1, action })) }, ctx.Sk);
}

function hasStairEdge(stairs, ax, ay, bx, by) {
  return (stairs || []).some((s) =>
    (s?.from && s?.to && (
      (s.from.x === ax && s.from.y === ay && s.to.x === bx && s.to.y === by) ||
      (s.to.x === ax && s.to.y === ay && s.from.x === bx && s.from.y === by)
    ))
  );
}

function bfsReachable(m, gatesOpen = {}) {
  const rows = m.grid.length;
  const cols = m.grid[0].length;
  const heights = m.terrain?.heights || {};
  const stairs = m.terrain?.stairs || [];
  const gatesByCell = new Map((m.terrain?.gates || []).map((g) => [`${g.x ?? g.at.x},${g.y ?? g.at.y}`, g]));

  const isPassable = (x, y) => {
    if (y < 0 || y >= rows || x < 0 || x >= cols) return false;
    const ch = m.grid[y][x];
    if (ch === "_" || ch === "~" || ch === "#") return false;
    const g = gatesByCell.get(`${x},${y}`);
    if (g && !gatesOpen[g.id]) return false;
    return true;
  };

  const st = startOf(m);
  const startKey = `${st.x},${st.y}`;
  const seen = new Set([startKey]);
  const q = [{ x: st.x, y: st.y }];
  while (q.length) {
    const cur = q.shift();
    const curKey = `${cur.x},${cur.y}`;
    const curH = Number(heights[curKey] || 0);
    for (const [dx, dy] of [[0, -1], [1, 0], [0, 1], [-1, 0]]) {
      const nx = cur.x + dx;
      const ny = cur.y + dy;
      const nKey = `${nx},${ny}`;
      if (seen.has(nKey) || !isPassable(nx, ny)) continue;
      const nextH = Number(heights[nKey] || 0);
      if (Math.abs(nextH - curH) > 1) continue;
      if (nextH !== curH && !hasStairEdge(stairs, cur.x, cur.y, nx, ny)) continue;
      seen.add(nKey);
      q.push({ x: nx, y: ny });
    }
  }
  return seen;
}

function findUnstairCliffEdge(m) {
  const rows = m.grid.length;
  const cols = m.grid[0].length;
  const heights = m.terrain?.heights || {};
  const stairs = m.terrain?.stairs || [];
  const gatesByCell = new Set((m.terrain?.gates || []).map((g) => `${g.at.x},${g.at.y}`));

  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const chA = m.grid[y][x];
      if (chA === "_" || chA === "~" || chA === "#") continue;
      const kA = `${x},${y}`;
      const hA = Number(heights[kA] || 0);
      if (hA > 0) continue;
      for (const [dx, dy] of [[0, -1], [1, 0], [0, 1], [-1, 0]]) {
        const nx = x + dx;
        const ny = y + dy;
        if (ny < 0 || ny >= rows || nx < 0 || nx >= cols) continue;
        const chB = m.grid[ny][nx];
        if (chB === "_" || chB === "~" || chB === "#") continue;
        const kB = `${nx},${ny}`;
        if (gatesByCell.has(kB)) continue;
        const hB = Number(heights[kB] || 0);
        if (Math.abs(hB - hA) === 1 && !hasStairEdge(stairs, x, y, nx, ny)) {
          return { from: { x, y }, to: { x: nx, y: ny }, dx, dy };
        }
      }
    }
  }
  return null;
}

function findShortestPath(m, startPose, target, gatesOpen = {}) {
  const rows = m.grid.length;
  const cols = m.grid[0].length;
  const heights = m.terrain?.heights || {};
  const stairs = m.terrain?.stairs || [];
  const gatesByCell = new Map((m.terrain?.gates || []).map((g) => [`${g.at.x},${g.at.y}`, g]));
  const DIRS = ["N", "E", "S", "W"];
  const DELTA = { N: [0, -1], E: [1, 0], S: [0, 1], W: [-1, 0] };

  const keyOf = (s) => `${s.x},${s.y},${s.dir}`;
  const seen = new Set([keyOf(startPose)]);
  const q = [{ state: { ...startPose }, actions: [] }];

  while (q.length) {
    const cur = q.shift();
    if (cur.state.x === target.x && cur.state.y === target.y) {
      return { actions: cur.actions, endPose: cur.state };
    }
    const idx = DIRS.indexOf(cur.state.dir);
    for (const [turnAction, nextDir] of [["left", DIRS[(idx + 3) % 4]], ["right", DIRS[(idx + 1) % 4]]]) {
      const ns = { x: cur.state.x, y: cur.state.y, dir: nextDir };
      const k = keyOf(ns);
      if (!seen.has(k)) {
        seen.add(k);
        q.push({ state: ns, actions: [...cur.actions, turnAction] });
      }
    }
    const [dx, dy] = DELTA[cur.state.dir];
    const nx = cur.state.x + dx;
    const ny = cur.state.y + dy;
    if (ny >= 0 && ny < rows && nx >= 0 && nx < cols) {
      const ch = m.grid[ny][nx];
      const gate = gatesByCell.get(`${nx},${ny}`);
      if (ch !== "_" && ch !== "~" && ch !== "#" && (!gate || gatesOpen[gate.id])) {
        const curH = Number(heights[`${cur.state.x},${cur.state.y}`] || 0);
        const nextH = Number(heights[`${nx},${ny}`] || 0);
        const stairOk = curH === nextH || (Math.abs(curH - nextH) === 1 && hasStairEdge(stairs, cur.state.x, cur.state.y, nx, ny));
        if (stairOk) {
          const ns = { x: nx, y: ny, dir: cur.state.dir };
          const k = keyOf(ns);
          if (!seen.has(k)) {
            seen.add(k);
            q.push({ state: ns, actions: [...cur.actions, "move"] });
          }
        }
      }
    }
  }
  return null;
}

function collectMeshes(root) {
  let meshes = 0;
  const props = [];
  root.traverse((node) => {
    if (node.isMesh) meshes++;
    if (node.userData && node.userData.kind) props.push(node);
  });
  return { meshes, props };
}

function checkStaticCompliance() {
  const files = [
    path.join(NODE_DIR, "town-lessons-v23/lesson-06.js"),
    path.join(NODE_DIR, "town-lessons-v23/lesson-06-ui.js")
  ];
  const extRegex = /["'`](?:[^"'`\\]|\\.)*\.(?:js|html|css|png|webp|svg|jpg|jpeg|gif)["'`]/i;
  const forbiddenPropRead = /(\.\s*worldProps\b|\?\.\s*worldProps\b|\[\s*["'`]worldProps["'`]\s*\]|\{[^}]*\bworldProps\b[^}]*\}\s*=)/;
  for (const filePath of files) {
    const text = fs.readFileSync(filePath, "utf8");
    const name = path.basename(filePath);
    assert.equal(extRegex.test(text), false, `${name} must not contain quoted .js/.html/.css/image literals`);
    assert.equal(forbiddenPropRead.test(text), false, `${name} must not read .worldProps`);
    assert.equal(/\bbeacon\b/i.test(text), false, `${name} must not mention beacon`);
    assert.equal(/(宝石|中继站)/.test(text), false, `${name} must not mention 宝石/中继站`);
  }
}

async function main() {
  console.log("1. Static compliance scan...");
  checkStaticCompliance();

  console.log("2. Registration & default Lesson 6 isolation...");
  const defaultCtx = createLogicContext("?lesson=course-06");
  const SLDefault = defaultCtx.CodeQuestStructuredLessons;
  assert.equal(SLDefault.get(6)?.revision, "2.2-06.1", "Default Lesson 6 route must stay on 2.2-06.1 without ?ver=2.3");
  const base06 = defaultCtx.SignalRunnerCourseData.missions[5];
  assert.ok(base06, "course-data.js must contain lesson 6 base mission");
  const defaultProfile = defaultCtx.CodeQuestEarlyLessons.profile();
  const defaultMission = SLDefault.get(6).mission(base06, defaultProfile);
  assert.equal(defaultMission.contentRevision, "2.2-06.1", "Default Lesson 6 mission untouched");

  const v23AdapterDefault = SLDefault.getVariant("2.3", 6);
  assert.equal(v23AdapterDefault.revision, "2.3-06.1");

  const ctx = createLogicContext("?lesson=course-06&ver=2.3");
  const SL = ctx.CodeQuestStructuredLessons;
  const L = ctx.CodeQuestTownV23Lesson06;
  const UI = ctx.CodeQuestTownV23Lesson06UI;
  const WR = ctx.CodeQuestWorldRules;
  const TR = ctx.CodeQuestTownRules;

  assert.equal(SL.get(6)?.revision, "2.3-06.1", "?ver=2.3 must resolve v2.3 Lesson 6 adapter");
  assert.deepEqual([...L.ALLOWED_COMMANDS], ["move", "left", "right", "collect", "switch", "upload"]);

  console.log("3. Validating all 4 scenarios (guided + 3 challenge variants)...");
  const slots = [
    { phase: "guided", variant: 0 },
    { phase: "challenge", variant: 0 },
    { phase: "challenge", variant: 1 },
    { phase: "challenge", variant: 2 }
  ];
  const fingerprints = new Set();
  const startDirs = new Set();
  const wingSignatures = new Set();
  const missions = [];

  for (const slot of slots) {
    const pSlot = { contentRevision: L.revision, phase: slot.phase, variant: slot.variant };
    const m = L.mission(base06, pSlot);
    missions.push({ slot, m });
    assert.equal(m.grid.length, 8, "Height must be 8");
    for (const row of m.grid) assert.equal(row.length, 9, "Width must be 9");
    assert.ok(m.grid.some((r) => r.includes("~")), "Stream '~' required");
    const walkable = m.grid.join("").split("").filter((c) => !["_", "~", "#"].includes(c)).length;
    assert.ok(walkable >= 15, `Need >= 15 walkable tiles, got ${walkable}`);
    assert.equal(m.town.diorama, true);
    assert.equal(m.town.collectibleKind, "bread");
    assert.equal(m.required, 2);
    const breads = breadOf(m);
    const goalPad = relayOf(m);
    assert.equal(breads.length, 2);

    const zonesSeen = new Set(Object.values(m.town.zones || {}));
    for (const z of ["farm", "plaza", "fort", "workshop"]) {
      assert.ok(zonesSeen.has(z), `Missing zone ${z} on ${slot.phase}-${slot.variant}`);
    }

    assert.ok(Object.keys(m.terrain.heights || {}).length >= 3, "Elevated terrace required");
    assert.ok((m.terrain.stairs || []).length >= 1, "At least 1 stair required");
    assert.ok(findUnstairCliffEdge(m), "Need at least one non-stair cliff edge for error check");
    assert.equal(m.terrain.switches.length, 1);
    assert.equal(m.terrain.switches[0].id, "SW1");
    assert.equal(m.terrain.gates.length, 1);
    assert.equal(m.terrain.gates[0].id, "G1");
    assert.equal(m.terrain.gates[0].switchId, "SW1");

    const propKinds = new Set(m.worldProps.map((prop) => prop.kind));
    for (const k of ["plank-bridge", "windmill", "farm-plot", "bakery", "shop-live", "stall"]) {
      assert.ok(propKinds.has(k), `Missing worldProp ${k} on ${slot.phase}-${slot.variant}`);
    }
    const shopProp = m.worldProps.find((prop) => prop.kind === "shop-live");
    assert.equal(Object.hasOwn(shopProp, "stocked"), false, "shop-live must not hardcode stocked");
    const windmillProp = m.worldProps.find((prop) => prop.kind === "windmill");
    assert.equal(windmillProp.requiredCollected, 2);
    assert.deepEqual(windmillProp.goalPad, goalPad);

    assert.doesNotThrow(() => WR.validate(m, m.terrain), `WorldRules failed on ${slot.phase}-${slot.variant}`);
    assert.doesNotThrow(() => TR.validate(m.town, m.grid), `TownRules failed on ${slot.phase}-${slot.variant}`);

    assert.equal(fingerprints.has(m.early.fingerprint), false, `Duplicate fingerprint on ${slot.phase}-${slot.variant}`);
    fingerprints.add(m.early.fingerprint);
    startDirs.add(m.startDir);
    wingSignatures.add(JSON.stringify({
      bridge: m.townLessonMeta.bridges[0].at,
      stair: m.terrain.stairs[0],
      sw: m.terrain.switches[0].at,
      gate: m.terrain.gates[0].at
    }));

    const reachClosed = bfsReachable(m, { G1: false });
    assert.equal(reachClosed.has(`${goalPad.x},${goalPad.y}`), false, "R must be blocked when G1 is closed");
    const reachOpen = bfsReachable(m, { G1: true });
    assert.equal(reachOpen.has(`${goalPad.x},${goalPad.y}`), true, "R must be reachable when G1 is open");
    for (const b of breads) {
      assert.equal(reachClosed.has(`${b.x},${b.y}`), true, "Bread must be reachable before opening G1");
    }
  }
  assert.equal(fingerprints.size, 4, "4 distinct semantic fingerprints expected");
  assert.equal(startDirs.size, 4, "4 distinct startDirs (N/E/W/S) expected");
  assert.equal(wingSignatures.size, 4, "All 4 scenarios must have distinct wing placements");

  console.log("4. Fingerprint semantic sensitivity vs visual invariance...");
  const mGuided = missions[0].m;
  const baseFp = mGuided.early.fingerprint;
  const visualTweaked = JSON.parse(JSON.stringify(mGuided));
  visualTweaked.town.zones["4,3"] = "fort";
  const fpVisual = ctx.CodeQuestEvidence.fingerprint(visualTweaked);
  assert.equal(fpVisual, baseFp, "Visual-only zones change must not change semantic fingerprint");
  const semanticMutated = JSON.parse(JSON.stringify(mGuided));
  semanticMutated.terrain.gates = [{ id: "G1", at: { x: 4, y: 5 }, switchId: "SW1" }];
  const fpMutatedGate = ctx.CodeQuestEvidence.fingerprint(semanticMutated);
  assert.notEqual(fpMutatedGate, baseFp, "Gate movement must alter semantic fingerprint");
  assert.ok(baseFp);

  console.log("5. Real Skulpt execution across all 4 maps x BOTH collection orders...");
  for (const { slot, m } of missions) {
    for (const [orderKey, expectedOrder] of [
      ["bridgeFirst", "bridge-first"],
      ["stairsFirst", "stairs-first"]
    ]) {
      const pRun = { contentRevision: L.revision, phase: slot.phase, variant: slot.variant };
      L.mission(base06, pRun);
      const cmds = L.authorCommands(slot.phase, slot.variant, orderKey).map((c) => c.action);
      const exec = await runPython(ctx, m, cmds);
      const attempt = L.assess(m, { commands: cmds.map((action, i) => ({ id: i + 1, action })) }, exec, false);
      assert.equal(attempt.failure, "", `${slot.phase}-${slot.variant} ${orderKey} failed: ${attempt.failure}`);
      assert.equal(attempt.worldSuccess, true);
      assert.equal(attempt.success, true);
      assert.equal(attempt.segmentEvidence.collectedCount, 2);
      assert.equal(attempt.segmentEvidence.collectedAll, true);
      assert.equal(attempt.segmentEvidence.collectionOrder, expectedOrder);
      assert.equal(attempt.segmentEvidence.gateOpen, true);
      assert.equal(attempt.segmentEvidence.uploaded, true);
      assert.equal(attempt.segmentEvidence.atGoal, true);
      assert.equal(attempt.segmentEvidence.shopStocked, true);
      assert.equal(attempt.segmentEvidence.windmillFast, true);
      assert.equal(attempt.segmentEvidence.orderValid, true);
    }
  }

  console.log("6. Real Skulpt error/capability gate checks...");
  // 6a. Hitting closed G1 gate without activating SW1
  {
    const pathToGate = findShortestPath(mGuided, { ...startOf(mGuided), dir: mGuided.startDir }, mGuided.terrain.gates[0].at, { G1: true });
    assert.ok(pathToGate);
    const exec = await runPython(ctx, mGuided, pathToGate.actions);
    const att = L.assess(mGuided, { commands: pathToGate.actions.map((a, i) => ({ id: i + 1, action: a })) }, exec, false);
    assert.equal(att.success, false);
    assert.match(att.failure, /门还没有打开/);
    assert.match(L.feedback(mGuided, {}, att), /SW1|G1/);
  }
  // 6b. Upload on R with 0 bread
  {
    const toSw = findShortestPath(mGuided, { ...startOf(mGuided), dir: mGuided.startDir }, mGuided.terrain.switches[0].at, { G1: false });
    const toR = findShortestPath(mGuided, toSw.endPose, relayOf(mGuided), { G1: true });
    const acts = [...toSw.actions, "switch", ...toR.actions, "upload"];
    const exec = await runPython(ctx, mGuided, acts);
    const att = L.assess(mGuided, { commands: acts.map((a, i) => ({ id: i + 1, action: a })) }, exec, false);
    assert.equal(att.success, false);
    assert.equal(att.errorCode, "missing-beacons");
    assert.match(L.feedback(mGuided, {}, att), /备货不足 2 份/);
  }
  // 6c. Upload on R with only 1 bread
  {
    const b0 = breadOf(mGuided)[0];
    const p1 = findShortestPath(mGuided, { ...startOf(mGuided), dir: mGuided.startDir }, b0, { G1: false });
    const pSw = findShortestPath(mGuided, p1.endPose, mGuided.terrain.switches[0].at, { G1: false });
    const pR = findShortestPath(mGuided, pSw.endPose, relayOf(mGuided), { G1: true });
    const acts = [...p1.actions, "collect", ...pSw.actions, "switch", ...pR.actions, "upload"];
    const exec = await runPython(ctx, mGuided, acts);
    const att = L.assess(mGuided, { commands: acts.map((a, i) => ({ id: i + 1, action: a })) }, exec, false);
    assert.equal(att.success, false);
    assert.equal(att.errorCode, "missing-beacons");
  }
  // 6d. Upload away from R even with 2 bread & gate open
  {
    const baseActs = L.authorCommands("guided", 0, "bridgeFirst").map((c) => c.action);
    const idxSwitch = baseActs.indexOf("switch");
    const acts = [...baseActs.slice(0, idxSwitch + 1), "upload"];
    const exec = await runPython(ctx, mGuided, acts);
    const att = L.assess(mGuided, { commands: acts.map((a, i) => ({ id: i + 1, action: a })) }, exec, false);
    assert.equal(att.success, false);
    assert.equal(att.errorCode, "upload-away-from-relay");
    assert.match(L.feedback(mGuided, {}, att), /主摊 R/);
  }
  // 6e. Crossing height=1 cliff without stairs
  {
    const cliff = findUnstairCliffEdge(mGuided);
    assert.ok(cliff);
    const toEdge = findShortestPath(mGuided, { ...startOf(mGuided), dir: mGuided.startDir }, cliff.from, { G1: false });
    const DIRS = ["N", "E", "S", "W"];
    const wantedDir = cliff.dy === -1 ? "N" : (cliff.dx === 1 ? "E" : (cliff.dy === 1 ? "S" : "W"));
    const turnActs = [];
    let dIdx = DIRS.indexOf(toEdge.endPose.dir);
    while (DIRS[dIdx] !== wantedDir) {
      turnActs.push("right");
      dIdx = (dIdx + 1) % 4;
    }
    const acts = [...toEdge.actions, ...turnActs, "move"];
    const exec = await runPython(ctx, mGuided, acts);
    const att = L.assess(mGuided, { commands: acts.map((a, i) => ({ id: i + 1, action: a })) }, exec, false);
    assert.equal(att.success, false);
    assert.match(att.failure, /台阶/);
    assert.match(L.feedback(mGuided, {}, att), /石阶/);
  }
  // 6f. Empty collect, duplicate collect, switch away, no upload on R, walk off after upload
  {
    const emptyExec = await runPython(ctx, mGuided, ["collect"]);
    const emptyAtt = L.assess(mGuided, { commands: [{ id: 1, action: "collect" }] }, emptyExec, false);
    assert.equal(emptyAtt.success, false);
    assert.equal(emptyAtt.errorCode, "empty-collect");

    const swAwayExec = await runPython(ctx, mGuided, ["switch"]);
    const swAwayAtt = L.assess(mGuided, { commands: [{ id: 1, action: "switch" }] }, swAwayExec, false);
    assert.equal(swAwayAtt.success, false);
    assert.equal(swAwayAtt.errorCode, "switch-away");

    const b0 = breadOf(mGuided)[0];
    const p1 = findShortestPath(mGuided, { ...startOf(mGuided), dir: mGuided.startDir }, b0, { G1: false });
    const dupActs = [...p1.actions, "collect", "collect"];
    const dupExec = await runPython(ctx, mGuided, dupActs);
    const dupAtt = L.assess(mGuided, { commands: dupActs.map((a, i) => ({ id: i + 1, action: a })) }, dupExec, false);
    assert.equal(dupAtt.success, false);
    assert.equal(dupAtt.errorCode, "duplicate-collect");

    const fullActs = L.authorCommands("guided", 0, "bridgeFirst").map((c) => c.action);
    const noUploadActs = fullActs.slice(0, -1);
    const noUploadExec = await runPython(ctx, mGuided, noUploadActs);
    const noUploadAtt = L.assess(mGuided, { commands: noUploadActs.map((a, i) => ({ id: i + 1, action: a })) }, noUploadExec, false);
    assert.equal(noUploadAtt.success, false);
    assert.equal(noUploadAtt.worldSuccess, false);

    const walkOffActs = [...fullActs, "left", "left", "move"];
    const walkOffExec = await runPython(ctx, mGuided, walkOffActs);
    const walkOffAtt = L.assess(mGuided, { commands: walkOffActs.map((a, i) => ({ id: i + 1, action: a })) }, walkOffExec, false);
    assert.equal(walkOffAtt.success, false);
    assert.equal(walkOffAtt.worldSuccess, false);
    assert.equal(walkOffAtt.segmentEvidence.uploaded, true);
    assert.equal(walkOffAtt.segmentEvidence.atGoal, false);

    // Step off bridge into water creek "~"
    const waterActs = ["left", "move", "right", "move"];
    const waterExec = await runPython(ctx, mGuided, waterActs);
    const waterAtt = L.assess(mGuided, { commands: waterActs.map((a, i) => ({ id: i + 1, action: a })) }, waterExec, false);
    assert.equal(waterAtt.success, false);
    assert.match(waterAtt.failure, /没有可通行的地面/);
  }

  console.log("7. Mastery, strong-hint isolation & JSON reload persistence...");
  {
    const p = { phase: "guided", variant: 0 };
    const mG = L.mission(base06, p);
    // Solve guided cleanly
    const gActs = L.authorCommands("guided", 0, "bridgeFirst").map((c) => c.action);
    const gExec = await runPython(ctx, mG, gActs);
    const gAtt = L.assess(mG, { commands: gActs.map((a, i) => ({ id: i + 1, action: a })) }, gExec, false);
    L.record(p, gAtt);
    assert.equal(p.guidedComplete, true);
    assert.equal(p.mastered, false, "Guided alone cannot mark mastered");

    // Challenge V0 with strong hint (reference()) -> blocked from mastery on same fingerprint
    p.phase = "challenge";
    p.variant = 0;
    const mV0 = L.mission(base06, p);
    L.reference(mV0, p, "stairsFirst");
    assert.equal(p.assisted, true);
    const v0Acts = L.authorCommands("challenge", 0, "stairsFirst").map((c) => c.action);
    const v0Exec = await runPython(ctx, mV0, v0Acts);
    const v0AttAssisted = L.assess(mV0, L.draft(p), v0Exec, true);
    L.record(p, v0AttAssisted);
    assert.equal(v0AttAssisted.worldSuccess, true);
    assert.equal(v0AttAssisted.assisted, true);
    assert.equal(p.mastered, false, "Assisted challenge must not unlock mastery");

    // Retry SAME V0 fingerprint without calling reference again -> still blocked
    p.assisted = false;
    const v0RetryAtt = L.assess(mV0, { commands: v0Acts.map((a, i) => ({ id: i + 1, action: a })) }, v0Exec, false);
    L.record(p, v0RetryAtt);
    assert.equal(p.mastered, false, "Retrying same exposed fingerprint must stay blocked");

    // Move to unexposed Challenge V1 and solve independently -> mastered === true
    p.variant = 1;
    const mV1 = L.mission(base06, p);
    const v1Acts = L.authorCommands("challenge", 1, "stairsFirst").map((c) => c.action);
    const v1Exec = await runPython(ctx, mV1, v1Acts);
    const v1Att = L.assess(mV1, { commands: v1Acts.map((a, i) => ({ id: i + 1, action: a })) }, v1Exec, false);
    L.record(p, v1Att);
    assert.equal(v1Att.assisted, false);
    assert.equal(v1Att.success, true);
    assert.equal(p.mastered, true, "Independent V1 must unlock mastery");

    // JSON reload persistence + reconcile
    const reloaded = JSON.parse(JSON.stringify(p));
    reloaded.mastered = false;
    L.reconcile(reloaded);
    assert.equal(reloaded.mastered, true, "Mastery must survive JSON reload + reconcile");
  }

  console.log("8. Edit / builder / render / map / 3-stage bar / XSS...");
  {
    const p = { phase: "guided", variant: 0 };
    const m = L.mission(base06, p);
    assert.equal(L.edit(m, p, { action: "add", value: "move" }).reset, true);
    assert.equal(L.edit(m, p, { action: "add", value: "collect" }).reset, true);
    const d = L.draft(p);
    assert.equal(d.commands.length, 2);
    L.edit(m, p, { action: "select", value: d.commands[0].id });
    L.edit(m, p, { action: "add", value: "left" });
    assert.equal(L.draft(p).commands[0].action, "left");
    L.edit(m, p, { action: "undo" });
    assert.equal(L.draft(p).commands[0].action, "move");
    L.edit(m, p, { action: "remove", value: d.commands[1].id });
    assert.equal(L.draft(p).commands.length, 1);
    L.edit(m, p, { action: "clear" });
    assert.equal(L.draft(p).commands.length, 0);

    // Limit clamping notice
    const limited = L.mission(base06, p, { limitOverride: 2 });
    L.edit(limited, p, { action: "add", value: "move" });
    L.edit(limited, p, { action: "add", value: "move" });
    const over = L.edit(limited, p, { action: "add", value: "move", limitOverride: 2 });
    assert.match(over.notice, /最多放 2 张/);

    // Empty builder state + populated / selected / playback builder state regression assertions
    const draftCur = L.draft(p);
    assert.equal(draftCur.commands.length, 2);
    const step1Id = draftCur.commands[0].id;
    L.edit(m, p, { action: "select", value: step1Id });
    const builtSel = UI.builder(m, p, {
      notice: "准备替换第 1 条",
      playback: { event: { programStep: `command-${step1Id}`, message: "正在运行第 1 步" } }
    });
    assert.equal(typeof builtSel.palette, "string");
    assert.ok(builtSel.palette.includes('data-lesson-action="add"') && builtSel.palette.includes("<button"));
    assert.equal((builtSel.palette.match(/data-lesson-action="add"/g) || []).length, 6);
    assert.equal(builtSel.palette.includes("[object"), false);

    assert.equal(typeof builtSel.list, "string");
    assert.ok(builtSel.list.includes("program-chip"));
    assert.ok(builtSel.list.includes('data-lesson-action="select"'));
    assert.ok(builtSel.list.includes('data-lesson-action="remove"'));
    assert.ok(builtSel.list.includes("is-replacing"));
    assert.ok(builtSel.list.includes("is-current"));
    assert.equal(builtSel.list.includes("[object"), false);

    assert.equal(typeof builtSel.count, "number");
    assert.equal(builtSel.count, 2);
    assert.equal(typeof builtSel.replacing, "boolean");
    assert.equal(builtSel.replacing, true);
    assert.equal(typeof builtSel.undo, "boolean");
    assert.equal(builtSel.undo, true);
    assert.equal(builtSel.hideFunctionTab, true);
    assert.equal(typeof builtSel.definition, "string");
    assert.equal(builtSel.definition, "");
    assert.equal(typeof builtSel.feedback, "string");
    assert.ok(builtSel.feedback.includes('<span class="parameter-state">'));
    assert.ok(builtSel.feedback.includes("正在运行第 1 步"));
    assert.ok(builtSel.feedback.includes("准备替换第 1 条"));
    assert.equal(builtSel.feedback.includes("[object"), false);

    L.edit(m, p, { action: "clear" });
    const builtEmpty = UI.builder(m, p, {});
    assert.equal(typeof builtEmpty.palette, "string");
    assert.equal(typeof builtEmpty.list, "string");
    assert.equal(builtEmpty.list, "");
    assert.equal(builtEmpty.count, 0);
    assert.equal(builtEmpty.replacing, false);
    assert.equal(typeof builtEmpty.definition, "string");
    assert.equal(typeof builtEmpty.feedback, "string");
    assert.equal(builtEmpty.palette.includes("[object"), false);

    for (const { slot, m: mSlot } of missions) {
      const pView = { contentRevision: L.revision, phase: slot.phase, variant: slot.variant };
      const htmlInit = UI.render(mSlot, pView, {});
      for (const label of ["<svg", "起", "桥", "阶", "高台", "面包", "钮", "门", "商铺", "town06-stage-progress"]) {
        assert.ok(htmlInit.includes(label), `Initial UI render (${slot.phase}-${slot.variant}) missing '${label}'`);
      }
      assert.match(htmlInit, /(↑|→|↓|←)/);
      assert.match(htmlInit, /0\/2 面包/);
    }

    const doneGoal = relayOf(m);
    const doneBread = breadOf(m);
    const htmlDone = UI.render(m, p, {
      playback: {
        event: {
          state: {
            x: doneGoal.x,
            y: doneGoal.y,
            dir: "S",
            collectedKeys: doneBread.map((pos) => `${pos.x},${pos.y}`),
            gates: { G1: true },
            uploaded: true
          }
        }
      }
    });
    assert.match(htmlDone, /2\/2 面包/);
    assert.match(htmlDone, /G1 已开闸通行/);
    assert.match(htmlDone, /商铺摆满果篮 · 灯笼已点亮/);
    assert.equal((htmlDone.match(/class="town06-stage-chip is-done"/g) || []).length, 3);

    assert.ok(htmlDone.includes('data-early-action="hint"'));
    assert.ok(htmlDone.includes('class="parameter-code"'));

    const xssMission = JSON.parse(JSON.stringify(m));
    xssMission.title = `<img src=x onerror="alert(1)">`;
    xssMission.townLessonMeta.title = `<script>alert(1)</script>`;
    const xssHtml = UI.render(xssMission, p, {
      latest: { failure: `<svg onload=alert(1)>`, success: false }
    });
    assert.equal(xssHtml.includes("<img"), false);
    assert.equal(xssHtml.includes("<script"), false);
    assert.equal(xssHtml.includes("<svg onload"), false);
    assert.ok(xssHtml.includes("&lt;script&gt;alert(1)&lt;/script&gt;"));

    const xssBuilt = UI.builder(xssMission, p, {
      notice: `<img src=x onerror=alert(2)>`,
      playback: { event: { message: `<script>alert(3)</script>` } }
    });
    assert.equal(xssBuilt.feedback.includes("<img"), false);
    assert.equal(xssBuilt.feedback.includes("<script"), false);
    assert.ok(xssBuilt.feedback.includes("&lt;img src=x onerror=alert(2)&gt;"));
    assert.ok(xssBuilt.feedback.includes("&lt;script&gt;alert(3)&lt;/script&gt;"));
  }

  console.log("9. 3D world-scene.js four-color diorama + shop-live state transitions...");
  {
    const ctx3d = create3DContext();
    const SceneAPI = ctx3d.CodeQuestWorldScene;
    assert.ok(SceneAPI && typeof SceneAPI.create === "function", "world-scene.js must expose CodeQuestWorldScene.create");
    const canvas = ctx3d.document.createElement("canvas");
    const origWarn = console.warn;
    const origError = console.error;
    const warnings = [];
    const errors = [];
    console.warn = (...args) => warnings.push(args.join(" "));
    console.error = (...args) => errors.push(args.join(" "));
    try {
      const buildSimGrid = (m) => {
        const rows = m.grid.length;
        const cols = m.grid[0].length;
        const voids = new Set();
        const walls = new Set();
        const waters = new Set();
        const hazards = new Set();
        const beacons = new Map();
        const materials = new Map();
        for (let y = 0; y < rows; y += 1) {
          for (let x = 0; x < cols; x += 1) {
            const ch = m.grid[y][x];
            const k = `${x},${y}`;
            if (ch === "_") voids.add(k);
            else if (ch === "~") waters.add(k);
            else if (ch === "#") walls.add(k);
            else if (ch === "H") hazards.add(k);
            else if (ch === "B") beacons.set(k, { x, y });
            if (ch === "s" || ch === "B" || ch === "S" || ch === "R") materials.set(k, "sand");
            else if (ch === "g") materials.set(k, "grass");
          }
        }
        return {
          width: cols,
          height: rows,
          voids,
          walls,
          waters,
          hazards,
          beacons,
          materials,
          start: startOf(m),
          relay: relayOf(m)
        };
      };
      const host = SceneAPI.create(canvas, {});
      assert.ok(host && typeof host.render === "function", "3D scene host must initialize");
      for (const { slot, m } of missions) {
        const st = startOf(m);
        const rp = relayOf(m);
        const breads = breadOf(m);
        const simGrid = buildSimGrid(m);
        const dirIdx = ["N", "E", "S", "W"].indexOf(m.startDir);
        const initState = {
          grid: simGrid,
          x: st.x,
          y: st.y,
          dir: dirIdx >= 0 ? dirIdx : 0,
          collected: new Set(),
          path: [],
          gates: { G1: false },
          uploaded: false
        };
        host.render(initState, m, {});
        assert.equal(errors.length, 0, `3D init/render logged console.error: ${errors.join(" | ")}`);
        const rootBefore = ctx3d.THREE.__getLastRenderedScene() || ctx3d.THREE.__createdScenes.at(-1);
        assert.ok(rootBefore, "WebGLRenderer must render Three.js scene");
        const before = collectMeshes(rootBefore);
        assert.ok(before.meshes > 10 && before.meshes < 1500, `Expected <1500 meshes on ${slot.phase}-${slot.variant}, got ${before.meshes}`);
        const shopBefore = before.props.find((n) => n.userData.kind === "shop-live");
        const windmillBefore = before.props.find((n) => n.userData.kind === "windmill");
        const collectiblesBefore = before.props.filter((n) => n.userData.kind === "collectible");
        assert.ok(shopBefore, "shop-live 3D prop must exist");
        assert.equal(shopBefore.userData.stocked, false, "shop-live initially unstocked");
        assert.ok(windmillBefore, "windmill 3D prop must exist");
        assert.equal(windmillBefore.userData.fastSpin, false, "windmill initially not fastSpin");
        assert.equal(collectiblesBefore.length, 2);
        assert.ok(collectiblesBefore.every((n) => n.userData.collectibleKind === "bread"));

        const collectedKeys = breads.map((pos) => `${pos.x},${pos.y}`);
        const doneState = {
          grid: simGrid,
          x: rp.x,
          y: rp.y,
          dir: 2,
          collected: new Set(collectedKeys),
          path: [{ x: st.x, y: st.y }, { x: rp.x, y: rp.y }],
          gates: { G1: true },
          uploaded: true
        };
        const playback = {
          event: {
            type: "upload",
            cell: rp,
            state: {
              x: rp.x,
              y: rp.y,
              dir: "S",
              collectedKeys,
              gates: { G1: true },
              uploaded: true
            }
          }
        };
        host.render(doneState, m, { playback });
        assert.equal(errors.length, 0, `3D update logged console.error: ${errors.join(" | ")}`);
        const rootAfter = ctx3d.THREE.__getLastRenderedScene() || ctx3d.THREE.__createdScenes.at(-1);
        const after = collectMeshes(rootAfter);
        assert.ok(after.meshes < 1500, `Expected <1500 meshes after update, got ${after.meshes}`);
        const shopAfter = after.props.find((n) => n.userData.kind === "shop-live");
        const windmillAfter = after.props.find((n) => n.userData.kind === "windmill");
        const plotsAfter = after.props.filter((n) => n.userData.kind === "farm-plot");
        assert.equal(shopAfter.userData.stocked, true, "shop-live must transition to stocked: true");
        assert.equal(windmillAfter.userData.fastSpin, true, "windmill must spin fast at goal with 2 bread");
        assert.ok(plotsAfter.length >= 2 && plotsAfter.every((n) => n.userData.bloomed === true), "farm-plots must bloom");
      }
      assert.equal(warnings.length, 0, `Unexpected 3D warnings: ${warnings.join(" | ")}`);
    } finally {
      console.warn = origWarn;
      console.error = origError;
    }
  }

  console.log("ALL v2.3 Lesson 06 checks PASSED!");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
