import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, "../..");
const runtimeDir = path.join(repoRoot, "signal-runner-node");
const scriptExt = "." + "j" + "s";
const bannedExtensions = [
  scriptExt,
  "." + "ht" + "ml",
  "." + "c" + "ss",
  "." + "pn" + "g",
  "." + "web" + "p",
  "." + "sv" + "g",
  "." + "wof" + "f2",
];
const bannedTerms = [
  ["beac", "on"].join(""),
  "\u4e2d\u7ee7\u7ad9",
];

function readRuntimeFile(relPath) {
  return fs.readFileSync(path.join(runtimeDir, relPath), "utf8");
}

function createMockThree() {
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
    copy(other) {
      if (other) {
        this.x = other.x || 0;
        this.y = other.y || 0;
        this.z = other.z || 0;
      }
      return this;
    }
    clone() {
      return new Vector3(this.x, this.y, this.z);
    }
    setScalar(s) {
      this.x = s;
      this.y = s;
      this.z = s;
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
    multiplyScalar(s) {
      this.x *= s;
      this.y *= s;
      this.z *= s;
      return this;
    }
    lerpVectors(a, b, t) {
      this.x = a.x + (b.x - a.x) * t;
      this.y = a.y + (b.y - a.y) * t;
      this.z = a.z + (b.z - a.z) * t;
      return this;
    }
    length() {
      return Math.hypot(this.x, this.y, this.z);
    }
    distanceTo(v) {
      return Math.hypot(this.x - (v?.x || 0), this.y - (v?.y || 0), this.z - (v?.z || 0));
    }
    setFromMatrixColumn(m, index) {
      const e = m?.elements || [];
      const offset = (index || 0) * 4;
      this.x = e[offset] || 0;
      this.y = e[offset + 1] || 0;
      this.z = e[offset + 2] || 0;
      return this;
    }
    normalize() {
      const l = this.length() || 1;
      this.x /= l;
      this.y /= l;
      this.z /= l;
      return this;
    }
  }
  class Color {
    constructor(v = 0xffffff) {
      this.value = v;
    }
    set() {
      return this;
    }
    setHex(v) {
      this.value = v;
      return this;
    }
    clone() {
      return new Color(this.value);
    }
    multiplyScalar() {
      return this;
    }
    lerp() {
      return this;
    }
  }
  class Object3D {
    constructor() {
      this.children = [];
      this.position = new Vector3();
      this.rotation = {
        x: 0,
        y: 0,
        z: 0,
        set(x, y, z) {
          this.x = x;
          this.y = y;
          this.z = z;
        },
      };
      this.scale = new Vector3(1, 1, 1);
      this.matrixWorld = { elements: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1] };
      this.userData = {};
      this.visible = true;
      this.castShadow = false;
      this.receiveShadow = false;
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
      if (item) item.parent = null;
      return this;
    }
    clear() {
      for (const child of this.children) {
        if (child) child.parent = null;
      }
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
  class Group extends Object3D {
    constructor() {
      super();
      this.isGroup = true;
    }
  }
  class Scene extends Object3D {
    constructor() {
      super();
      this.isScene = true;
      this.background = null;
      this.fog = null;
    }
  }
  class Geometry {
    constructor(kind, ...args) {
      this.kind = kind;
      this.args = args;
      const posArr = new Float32Array(24);
      const normArr = new Float32Array(24);
      const uvArr = new Float32Array(16);
      this.attributes = {
        position: {
          array: posArr,
          itemSize: 3,
          count: 8,
          needsUpdate: false,
          getX: (i) => posArr[i * 3] || 0,
          getY: (i) => posArr[i * 3 + 1] || 0,
          getZ: (i) => posArr[i * 3 + 2] || 0,
          setY: (i, v) => {
            posArr[i * 3 + 1] = v;
          },
          setXYZ: (i, x, y, z) => {
            posArr[i * 3] = x;
            posArr[i * 3 + 1] = y;
            posArr[i * 3 + 2] = z;
          },
        },
        normal: { array: normArr, itemSize: 3, count: 8, needsUpdate: false },
        uv: { array: uvArr, itemSize: 2, count: 8, needsUpdate: false },
      };
    }
    toNonIndexed() {
      return this;
    }
    getAttribute(name) {
      return this.attributes[name];
    }
    rotateX() {
      return this;
    }
    rotateY() {
      return this;
    }
    rotateZ() {
      return this;
    }
    translate() {
      return this;
    }
    scale() {
      return this;
    }
    dispose() {}
    computeVertexNormals() {}
    computeBoundingSphere() {}
    setAttribute(name, attr) {
      this.attributes[name] = attr;
      return this;
    }
  }
  class Material {
    constructor(opts = {}) {
      Object.assign(this, opts);
      this.color = opts.color instanceof Color ? opts.color : new Color(opts.color || 0xffffff);
      this.emissive = new Color(opts.emissive || 0);
      this.opacity = opts.opacity ?? 1;
      this.transparent = Boolean(opts.transparent);
      this.map = opts.map || null;
    }
    clone() {
      return new Material(this);
    }
    dispose() {}
  }
  class Mesh extends Object3D {
    constructor(geometry, material) {
      super();
      this.isMesh = true;
      this.geometry = geometry || new Geometry("empty");
      this.material = material || new Material();
    }
  }
  class InstancedMesh extends Mesh {
    constructor(geometry, material, count = 0) {
      super(geometry, material);
      this.isInstancedMesh = true;
      this.count = count;
      this.instanceMatrix = { needsUpdate: false };
      this.instanceColor = { needsUpdate: false };
      this.matrices = [];
    }
    setMatrixAt(i, m) {
      this.matrices[i] = m;
    }
    setColorAt() {}
  }
  class Line extends Object3D {
    constructor(geometry, material) {
      super();
      this.isLine = true;
      this.geometry = geometry;
      this.material = material;
    }
  }
  class Points extends Object3D {
    constructor(geometry, material) {
      super();
      this.isPoints = true;
      this.geometry = geometry;
      this.material = material;
    }
  }
  class Light extends Object3D {
    constructor() {
      super();
      this.shadow = {
        mapSize: { width: 0, height: 0, set() {} },
        camera: { near: 0, far: 0, left: 0, right: 0, top: 0, bottom: 0, updateProjectionMatrix() {} },
        bias: 0,
      };
      this.target = new Object3D();
    }
  }
  class Camera extends Object3D {
    constructor() {
      super();
      this.aspect = 1.6;
      this.fov = 45;
      this.near = 0.1;
      this.far = 200;
      this.zoom = 1;
    }
    updateProjectionMatrix() {}
    updateMatrixWorld() {}
  }
  class Matrix4 {
    constructor() {
      this.elements = new Array(16).fill(0);
    }
    compose() {
      return this;
    }
    makeTranslation() {
      return this;
    }
  }
  class Quaternion {
    setFromEuler() {
      return this;
    }
  }
  class Texture {
    constructor(image) {
      this.image = image || null;
      this.needsUpdate = false;
      this.repeat = { set() {} };
    }
    dispose() {}
  }
  class Renderer {
    constructor() {
      this.domElement = {
        width: 960,
        height: 600,
        style: {},
        addEventListener() {},
        removeEventListener() {},
        getBoundingClientRect() {
          return { left: 0, top: 0, width: 960, height: 600 };
        },
        setPointerCapture() {},
        releasePointerCapture() {},
      };
      this.shadowMap = { enabled: false, type: 0 };
      this.outputColorSpace = "";
      this.toneMapping = 0;
      this.toneMappingExposure = 1;
    }
    setPixelRatio() {}
    setClearColor() {}
    setSize() {}
    render() {}
    dispose() {}
  }
  return {
    Vector2: class {
      constructor(x = 0, y = 0) {
        this.x = x;
        this.y = y;
      }
      set(x, y) {
        this.x = x;
        this.y = y;
        return this;
      }
    },
    Vector3,
    Color,
    Euler: class {
      constructor(x = 0, y = 0, z = 0) {
        this.x = x;
        this.y = y;
        this.z = z;
      }
    },
    Matrix4,
    Quaternion,
    Object3D,
    Group,
    Scene,
    Mesh,
    InstancedMesh,
    Line,
    LineSegments: Line,
    Points,
    AmbientLight: Light,
    HemisphereLight: Light,
    DirectionalLight: Light,
    PointLight: Light,
    SpotLight: Light,
    PerspectiveCamera: Camera,
    OrthographicCamera: Camera,
    BoxGeometry: class extends Geometry {
      constructor(...a) {
        super("Box", ...a);
      }
    },
    PlaneGeometry: class extends Geometry {
      constructor(...a) {
        super("Plane", ...a);
      }
    },
    CylinderGeometry: class extends Geometry {
      constructor(...a) {
        super("Cylinder", ...a);
      }
    },
    SphereGeometry: class extends Geometry {
      constructor(...a) {
        super("Sphere", ...a);
      }
    },
    ConeGeometry: class extends Geometry {
      constructor(...a) {
        super("Cone", ...a);
      }
    },
    TorusGeometry: class extends Geometry {
      constructor(...a) {
        super("Torus", ...a);
      }
    },
    RingGeometry: class extends Geometry {
      constructor(...a) {
        super("Ring", ...a);
      }
    },
    CircleGeometry: class extends Geometry {
      constructor(...a) {
        super("Circle", ...a);
      }
    },
    DodecahedronGeometry: class extends Geometry {
      constructor(...a) {
        super("Dodecahedron", ...a);
      }
    },
    IcosahedronGeometry: class extends Geometry {
      constructor(...a) {
        super("Icosahedron", ...a);
      }
    },
    OctahedronGeometry: class extends Geometry {
      constructor(...a) {
        super("Octahedron", ...a);
      }
    },
    ExtrudeGeometry: class extends Geometry {
      constructor(...a) {
        super("Extrude", ...a);
      }
    },
    Shape: class {
      moveTo() {}
      lineTo() {}
      quadraticCurveTo() {}
      bezierCurveTo() {}
      closePath() {}
    },
    BufferGeometry: class extends Geometry {
      constructor() {
        super("Buffer");
      }
      setFromPoints(pts) {
        this.points = pts;
        return this;
      }
    },
    Float32BufferAttribute: class {
      constructor(arr, itemSize) {
        this.array = arr;
        this.itemSize = itemSize;
        this.count = arr.length / itemSize;
      }
    },
    BufferAttribute: class {
      constructor(arr, itemSize) {
        this.array = arr;
        this.itemSize = itemSize;
        this.count = arr.length / itemSize;
      }
    },
    MeshStandardMaterial: Material,
    MeshPhysicalMaterial: Material,
    MeshBasicMaterial: Material,
    MeshLambertMaterial: Material,
    MeshPhongMaterial: Material,
    LineBasicMaterial: Material,
    PointsMaterial: Material,
    SpriteMaterial: Material,
    Sprite: class extends Object3D {
      constructor(material) {
        super();
        this.isSprite = true;
        this.material = material || new Material();
      }
    },
    CanvasTexture: Texture,
    DataTexture: Texture,
    Texture,
    Fog: class {
      constructor(color, near, far) {
        this.color = color;
        this.near = near;
        this.far = far;
      }
    },
    FogExp2: class {
      constructor(color, density) {
        this.color = color;
        this.density = density;
      }
    },
    WebGLRenderer: Renderer,
    PCFSoftShadowMap: 2,
    ACESFilmicToneMapping: 4,
    SRGBColorSpace: "srgb",
    RepeatWrapping: 1000,
    LinearFilter: 1006,
    DoubleSide: 2,
    AdditiveBlending: 2,
    MathUtils: {
      degToRad: (d) => (d * Math.PI) / 180,
      clamp: (v, lo, hi) => Math.min(hi, Math.max(lo, v)),
      lerp: (a, b, t) => a + (b - a) * t,
    },
  };
}

function createFakeElement(tag) {
  return {
    tagName: String(tag || "DIV").toUpperCase(),
    width: 256,
    height: 128,
    style: {},
    className: "",
    children: [],
    dataset: {},
    clientWidth: 960,
    clientHeight: 600,
    appendChild(child) {
      this.children.push(child);
      return child;
    },
    removeChild(child) {
      this.children = this.children.filter((c) => c !== child);
      return child;
    },
    setAttribute() {},
    getAttribute() {
      return null;
    },
    addEventListener() {},
    removeEventListener() {},
    getBoundingClientRect() {
      return { left: 0, top: 0, width: 960, height: 600 };
    },
    getContext() {
      return {
        fillStyle: "",
        strokeStyle: "",
        font: "",
        textAlign: "",
        textBaseline: "",
        lineWidth: 1,
        lineJoin: "round",
        globalAlpha: 1,
        beginPath() {},
        moveTo() {},
        lineTo() {},
        quadraticCurveTo() {},
        ellipse() {},
        closePath() {},
        fill() {},
        stroke() {},
        fillRect() {},
        strokeRect() {},
        clearRect() {},
        arc() {},
        roundRect() {},
        fillText() {},
        strokeText() {},
        measureText(txt) {
          return { width: String(txt || "").length * 10 };
        },
        createLinearGradient() {
          return { addColorStop() {} };
        },
        createRadialGradient() {
          return { addColorStop() {} };
        },
        save() {},
        restore() {},
        translate() {},
        rotate() {},
        scale() {},
      };
    },
  };
}

function makeLessonContext() {
  const ctx = {
    console,
    Math,
    JSON,
    Date,
    Array,
    Object,
    String,
    Number,
    Boolean,
    RegExp,
    Error,
    Set,
    Map,
    URLSearchParams,
    Promise,
    Uint8Array,
    Float32Array,
    Int32Array,
    isFinite,
    isNaN,
    parseInt,
    parseFloat,
    encodeURIComponent,
    decodeURIComponent,
    setTimeout,
    clearTimeout,
    requestAnimationFrame: () => 0,
    cancelAnimationFrame: () => {},
    performance: { now: () => 0 },
    devicePixelRatio: 1,
    location: { search: "" },
    matchMedia: () => ({ matches: false, addEventListener() {} }),
    navigator: { userAgent: "node-test" },
    document: {
      createElement: (tag) => createFakeElement(tag),
      getElementById: () => null,
      querySelector: () => null,
      querySelectorAll: () => [],
      addEventListener() {},
      removeEventListener() {},
    },
    localStorage: {
      _map: Object.create(null),
      getItem(k) {
        return Object.prototype.hasOwnProperty.call(this._map, k) ? this._map[k] : null;
      },
      setItem(k, v) {
        this._map[k] = String(v);
      },
      removeItem(k) {
        delete this._map[k];
      },
    },
  };
  ctx.window = ctx;
  ctx.self = ctx;
  ctx.globalThis = ctx;
  vm.createContext(ctx);

  const coreFiles = [
    `vendor/skulpt-1.2.0.min${scriptExt}`,
    `python-runtime-core${scriptExt}`,
    `world-rules${scriptExt}`,
    `learning-evidence${scriptExt}`,
    `structured-lessons${scriptExt}`,
    `town-rules${scriptExt}`,
    `town-actions/registry${scriptExt}`,
    `progressive-lessons${scriptExt}`,
    `navigation-lessons${scriptExt}`,
    `advanced-lessons${scriptExt}`,
    `data-lessons${scriptExt}`,
    `systems-lessons${scriptExt}`,
    `systems-lessons-ui${scriptExt}`,
    `course-data${scriptExt}`,
    `v16-course-overrides${scriptExt}`,
    `early-lessons${scriptExt}`,
    `town-lessons/lesson-26${scriptExt}`,
    `town-lessons/lesson-26-ui${scriptExt}`,
  ];
  for (const rel of coreFiles) {
    vm.runInContext(readRuntimeFile(rel), ctx, { filename: rel });
  }
  return ctx;
}

function isShrubAutoCell(x, y) {
  const hash = Math.abs(((x + 4) * 73856093) ^ ((y + 11) * 19349663)) % 97;
  return hash % 11 === 0;
}

function isReachable(grid, start, goal) {
  const h = grid.length;
  const w = grid[0].length;
  const seen = new Set([`${start.x},${start.y}`]);
  const queue = [{ x: start.x, y: start.y }];
  const blocked = new Set(["#", "~", "_"]);
  while (queue.length) {
    const cur = queue.shift();
    if (cur.x === goal.x && cur.y === goal.y) return true;
    for (const [dx, dy] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ]) {
      const nx = cur.x + dx;
      const ny = cur.y + dy;
      if (nx < 0 || nx >= w || ny < 0 || ny >= h) continue;
      if (blocked.has(grid[ny][nx])) continue;
      const key = `${nx},${ny}`;
      if (seen.has(key)) continue;
      seen.add(key);
      queue.push({ x: nx, y: ny });
    }
  }
  return false;
}

function countMeshes(rootObj) {
  let meshes = 0;
  let instances = 0;
  let nodes = 0;
  rootObj.traverse((node) => {
    nodes += 1;
    if (node.isInstancedMesh) {
      meshes += 1;
      instances += Number(node.count) || 0;
    } else if (node.isMesh) {
      meshes += 1;
    }
  });
  return { meshes, instances, totalMeshes: meshes, nodes };
}

function baseMission26(ctx) {
  const raw = ctx.SignalRunnerCourseData.missions.find((m) => m && m.lessonNo === 26);
  assert.ok(raw, "CourseData missing lesson 26");
  return JSON.parse(JSON.stringify(raw));
}

async function runProgram(ctx, L, m, d, assisted = false) {
  const execution = await L.compile(m, d, ctx.Sk);
  const attempt = L.assess(m, d, execution, assisted);
  return { execution, attempt };
}

function setFullSolution(L, m, p) {
  const s = L.resolveScenarioForMission(m);
  const d = L.draft(p);
  d.gaps = s.gaps.map((g) => ({ x: g.x, y: g.y }));
  d.traversal = "all";
  d.offset = "0";
  d.bridgeCount = s.gaps.length;
  let nextId = Math.max(1, Number(d.nextId) || 1);
  d.commands = [
    { id: nextId++, action: "build_world" },
    { id: nextId++, action: "place_bridges" },
    { id: nextId++, action: "cross_river" },
    { id: nextId++, action: "finish" },
  ];
  d.nextId = nextId;
  return d;
}

console.log("[1/9] Running static guards...");
const lesson26Src = readRuntimeFile(`town-lessons/lesson-26${scriptExt}`);
const lesson26UiSrc = readRuntimeFile(`town-lessons/lesson-26-ui${scriptExt}`);
for (const [label, src] of [
  ["lesson-26", lesson26Src],
  ["lesson-26-ui", lesson26UiSrc],
]) {
  assert.equal(/\.\s*worldProps\b/.test(src), false, `${label} must not read .worldProps`);
  for (const ext of bannedExtensions) {
    assert.equal(
      src.includes(ext),
      false,
      `${label} must not contain extension literal ${ext}`
    );
  }
  for (const term of bannedTerms) {
    assert.equal(
      src.toLowerCase().includes(term.toLowerCase()),
      false,
      `${label} must not contain legacy term ${term}`
    );
  }
}
assert.equal(/\bdocument\b/.test(lesson26UiSrc), false, "lesson-26-ui must remain DOM-free");

console.log("[2/9] Verifying registration, exports, arity, and 1.8 archival...");
const ctx = makeLessonContext();
const L = ctx.CodeQuestTownLesson26;
const UI = ctx.CodeQuestTownLesson26UI;
const Early = ctx.CodeQuestEarlyLessons;
const Ev = ctx.CodeQuestEvidence;
const Structured = ctx.CodeQuestStructuredLessons;
assert.ok(L, "CodeQuestTownLesson26 exported");
assert.ok(
  UI && typeof UI.render === "function" && typeof UI.builder === "function" && typeof UI.map === "function",
  "CodeQuestTownLesson26UI exports render/builder/map"
);
assert.equal(L.revision, "2.2-26.1");
assert.equal(L.draft.length, 1, "draft(p) arity must be 1");
assert.equal(L.compile.length, 2, "compile(m, d, Sk=root.Sk) arity must be 2");
assert.equal(Structured.get(26), L, "supersede(26) replaced legacy lesson 26");
assert.equal(Structured.getVariant("2.2", 26), L, "registerVariant('2.2', 26) registered");

const base = baseMission26(ctx);
const legacyProfile = Early.profile({
  version: 7,
  contentRevision: "1.8-26.2",
  phase: "guided",
  variant: 0,
  guidedComplete: true,
  completed: true,
  mastered: true,
  guidedEvidence: { id: "old-26", trace: [], contentRevision: "1.8-26.2", success: true },
  systemDrafts: { "guided-0": { kind: "legacy-bridge" } },
});
const mMigrated = L.mission(base, legacyProfile);
assert.equal(mMigrated.contentRevision, "2.2-26.1");
assert.ok(legacyProfile.contentArchives["1.8-26.2"], "1.8-26.* progress archived on 2.2-26.1 migration");
assert.equal(legacyProfile.contentRevision, "2.2-26.1");
assert.equal(legacyProfile.mastered, false, "2.2-26.1 resets mastery cleanly after archival");

console.log("[3/9] Verifying Guided + 3 Challenge islands, River Crossing topology, +Z facing, and zero auto-shrub collisions...");
const variantCases = [
  { mode: "guided", variant: 0, expectedGaps: 3, axis: "x" },
  { mode: "challenge", variant: 0, expectedGaps: 4, axis: "z" },
  { mode: "challenge", variant: 1, expectedGaps: 5, axis: "z" },
  { mode: "challenge", variant: 2, expectedGaps: 3, axis: "z" },
];
const fullLayouts = [];
for (const vc of variantCases) {
  const p = Early.profile({
    version: 7,
    contentRevision: L.revision,
    phase: vc.mode,
    variant: vc.variant,
  });
  const m = L.mission(base, p);
  const sc = L.resolveScenarioForMission(m);
  assert.equal(Boolean(m.town && m.town.diorama), false, `${vc.mode}-${vc.variant} must be full island (!diorama)`);
  assert.ok(m.grid.length >= 9 && m.grid[0].length >= 12, `${vc.mode}-${vc.variant} must be >= 12x9`);
  assert.equal(sc.gaps.length, vc.expectedGaps, `${vc.mode}-${vc.variant} gap count`);
  assert.equal(sc.bridgeAxis, vc.axis, `${vc.mode}-${vc.variant} bridgeAxis`);

  ctx.CodeQuestWorldRules.validate({ grid: m.grid }, m.terrain);
  ctx.CodeQuestTownRules.validate(m.town, m.grid);

  // Base unbridged blueprint leaves gaps as '~' water and disconnects S from R
  for (const g of sc.gaps) {
    assert.equal(m.grid[g.y][g.x], "~", `Base blueprint gap (${g.x},${g.y}) must be '~' water`);
  }
  assert.equal(isReachable(m.grid, sc.start, sc.millAt), false, `Base unbridged grid must block crossing to mill on ${vc.mode}-${vc.variant}`);
  assert.equal(isReachable(sc.expectedGrid, sc.start, sc.millAt), true, `Bridged grid must connect S to R on ${vc.mode}-${vc.variant}`);

  // Scenery & plank-bridge checks
  const props = m.worldProps || [];
  const kinds = new Set(props.map((item) => item.kind));
  for (const requiredKind of ["windmill", "bakery", "house", "house-blue", "stall", "crates", "pines", "canal"]) {
    assert.ok(kinds.has(requiredKind), `${vc.mode}-${vc.variant} missing scenic kind ${requiredKind}`);
  }
  assert.equal(props.filter((item) => item.kind === "plank-bridge").length, 0, `${vc.mode}-${vc.variant} starts with 0 plank-bridge props`);
  for (const prop of props) {
    if (prop.kind !== "canal") {
      assert.equal(prop.facing, "E", `${vc.mode}-${vc.variant} scenery ${prop.kind} must face +Z (E)`);
    }
  }
  const labels = m.worldLabels || [];
  assert.ok(labels.length >= 2, `${vc.mode}-${vc.variant} must expose worldLabels`);

  const occupied = new Set();
  for (const item of props) {
    if (item.at && Number.isInteger(item.at.x) && Number.isInteger(item.at.y)) {
      occupied.add(`${item.at.x},${item.at.y}`);
    }
  }
  for (let y = 0; y < m.grid.length; y += 1) {
    for (let x = 0; x < m.grid[y].length; x += 1) {
      if (m.grid[y][x] !== "g") continue;
      if (isShrubAutoCell(x, y)) {
        assert.equal(
          occupied.has(`${x},${y}`),
          false,
          `${vc.mode}-${vc.variant} auto-shrub overlaps scenic prop on 'g' tile (${x},${y})`
        );
      }
    }
  }

  // Fingerprint sensitivity on m.data / m.town / m.grid
  const fp0 = Ev.fingerprint(m);
  const mMutData = JSON.parse(JSON.stringify(m));
  mMutData.data.gaps.pop();
  assert.notEqual(Ev.fingerprint(mMutData), fp0, "Mutating m.data must change fingerprint");
  const mMutTown = JSON.parse(JSON.stringify(m));
  mMutTown.town.collectibleKind = "bread";
  assert.notEqual(Ev.fingerprint(mMutTown), fp0, "Mutating m.town must change fingerprint");
  const mMutGrid = JSON.parse(JSON.stringify(m));
  mMutGrid.grid[0] = `#${mMutGrid.grid[0].slice(1)}`;
  assert.notEqual(Ev.fingerprint(mMutGrid), fp0, "Mutating m.grid must change fingerprint");

  fullLayouts.push({ vc, p, m, sc });
}

console.log("[4/9] Verifying draft edits never mutate fingerprint(m)...");
{
  const p = Early.profile({ version: 7, contentRevision: L.revision, phase: "guided", variant: 0 });
  const fpStart = Ev.fingerprint(L.mission(base, p));
  const edits = [
    { action: "gap-add", value: "5,5" },
    { action: "gap-add", value: "6,5" },
    { action: "gap-left", value: "1" },
    { action: "gap-right", value: "0" },
    { action: "gap-remove", value: "0" },
    { field: "traversal", value: "index" },
    { field: "offset", value: "1" },
    { field: "offset", value: "0" },
    { field: "traversal", value: "fixed" },
    { field: "bridgeCount", value: "2" },
    { field: "traversal", value: "all" },
    { action: "add", value: "build_world" },
    { action: "add", value: "place_bridges" },
    { action: "gap-clear" },
    { action: "clear" },
  ];
  for (const input of edits) {
    L.edit(L.mission(base, p), p, input);
    assert.equal(Ev.fingerprint(L.mission(base, p)), fpStart, `fingerprint mutated after edit ${JSON.stringify(input)}`);
  }
}

console.log("[5/9] Verifying Guided + 3 Challenge solves, full mastery gate, and alternative valid programs in Skulpt...");
{
  // Shared profile solves Guided + Challenge 0..2 cleanly in Skulpt
  const pFull = Early.profile({ version: 7, contentRevision: L.revision, phase: "guided", variant: 0 });
  for (const vc of variantCases) {
    pFull.phase = vc.mode;
    pFull.variant = vc.variant;
    const m = L.mission(base, pFull);
    const sc = L.resolveScenarioForMission(m);
    const d = setFullSolution(L, m, pFull);
    const { execution, attempt } = await runProgram(ctx, L, m, d, false);
    assert.equal(execution.error, null, `Skulpt error on ${vc.mode}-${vc.variant}: ${execution.error}`);
    assert.equal(attempt.success, true, `Expected attempt.success on ${vc.mode}-${vc.variant}: ${attempt.failure}`);
    assert.equal(attempt.probeResult && attempt.probeResult.ok, true, `Hidden N+1 probe must pass on ${vc.mode}-${vc.variant}`);
    assert.equal(attempt.builtCoords.length, sc.gaps.length);

    L.record(pFull, attempt);
    const mAfter = L.mission(base, pFull);
    const planks = (mAfter.worldProps || []).filter((prop) => prop.kind === "plank-bridge");
    assert.equal(planks.length, sc.gaps.length, `${vc.mode}-${vc.variant} emits ${sc.gaps.length} plank-bridge props after run`);
    for (const plank of planks) {
      assert.equal(plank.axis, sc.bridgeAxis, `plank-bridge axis matches ${sc.bridgeAxis}`);
    }
  }
  assert.equal(pFull.mastered, true, "Completing Guided + unassisted Challenges must grant full mastery");

  // Alternative valid Guided programs: index traversal & reversed gaps list
  const pAlt = Early.profile({ version: 7, contentRevision: L.revision, phase: "guided", variant: 0 });
  const mAlt = L.mission(base, pAlt);
  const scAlt = L.resolveScenarioForMission(mAlt);
  for (const alt of [
    { traversal: "index", gaps: scAlt.gaps.slice() },
    { traversal: "all", gaps: scAlt.gaps.slice().reverse() },
  ]) {
    const d = setFullSolution(L, mAlt, pAlt);
    d.traversal = alt.traversal;
    d.gaps = alt.gaps;
    const { execution, attempt } = await runProgram(ctx, L, mAlt, d, false);
    assert.equal(execution.error, null, `Alternative Guided solution error (${alt.traversal})`);
    assert.equal(attempt.success, true, `Alternative Guided solution should pass (${alt.traversal}): ${attempt.failure}`);
  }
}

console.log("[6/9] Verifying ZERO-GHOST-PLANK rebuild when gaps shrink (Full -> Shortened -> Middle-omitted -> Empty)...");
{
  const p = Early.profile({ version: 7, contentRevision: L.revision, phase: "guided", variant: 0 });
  const m0 = L.mission(base, p);
  const sc = L.resolveScenarioForMission(m0);

  // Run 1: Full 3 gaps -> 3 planks rendered
  const dFull = setFullSolution(L, m0, p);
  const resFull = await runProgram(ctx, L, m0, dFull, false);
  assert.equal(resFull.attempt.success, true);
  L.record(p, resFull.attempt);
  const mAfterFull = L.mission(base, p);
  assert.equal(mAfterFull.worldProps.filter((x) => x.kind === "plank-bridge").length, 3);

  // Run 2: Shorten gaps to 2 (omit last gap at x=7, y=5)
  L.edit(mAfterFull, p, { action: "gap-remove", value: 2 });
  const mDuringEdit = L.mission(base, p);
  assert.equal(mDuringEdit.worldProps.filter((x) => x.kind === "plank-bridge").length, 0, "edit() clears stale bridge preview immediately");
  const dShort = L.draft(p);
  assert.equal(dShort.gaps.length, 2);

  const resShort = await runProgram(ctx, L, mDuringEdit, dShort, false);
  assert.equal(resShort.attempt.success, false, "Shortened gaps must fail crossing in Skulpt");
  assert.equal(resShort.attempt.errorCode, "collision-fail", "Nova must hit collision-fail at omitted water gap");
  assert.equal(resShort.attempt.collisionAt?.x, sc.gaps[2].x);
  assert.equal(resShort.attempt.collisionAt?.y, sc.gaps[2].y);
  const collEv2 = resShort.execution.events.find((ev) => ev.type === "collision-fail");
  assert.equal(collEv2.failureKind, "terrain");
  assert.equal(resShort.attempt.finalGrid[sc.gaps[2].y][sc.gaps[2].x], "~", "Omitted water tile rebuilt cleanly as '~'");
  L.record(p, resShort.attempt);

  const mAfterShort = L.mission(base, p);
  const planksShort = mAfterShort.worldProps.filter((x) => x.kind === "plank-bridge");
  assert.equal(planksShort.length, 2, "Shortened run must leave ONLY 2 plank-bridge props (no ghost plank at x=7)");
  assert.equal(
    planksShort.some((x) => x.at.x === sc.gaps[2].x && x.at.y === sc.gaps[2].y),
    false,
    "Omitted gap must have zero plank-bridge props"
  );

  // Run 3: Omit middle gap (gaps = [gap0, gap2]) -> ghost plank at gap1 disappears & fails at gap1!
  p.townDrafts["guided-0"].gaps = [
    { x: sc.gaps[0].x, y: sc.gaps[0].y },
    { x: sc.gaps[2].x, y: sc.gaps[2].y },
  ];
  const mMid = L.mission(base, p);
  const resMid = await runProgram(ctx, L, mMid, L.draft(p), false);
  assert.equal(resMid.attempt.errorCode, "collision-fail");
  assert.equal(resMid.attempt.collisionAt?.x, sc.gaps[1].x);
  assert.equal(resMid.attempt.collisionAt?.y, sc.gaps[1].y);
  assert.equal(resMid.attempt.finalGrid[sc.gaps[1].y][sc.gaps[1].x], "~");
  L.record(p, resMid.attempt);

  const mAfterMid = L.mission(base, p);
  const planksMid = mAfterMid.worldProps.filter((x) => x.kind === "plank-bridge");
  assert.equal(planksMid.length, 2);
  assert.equal(
    planksMid.some((x) => x.at.x === sc.gaps[1].x && x.at.y === sc.gaps[1].y),
    false,
    "Middle gap has zero ghost plank"
  );

  // Run 4: Empty gaps = [] -> 0 planks built, fails on first gap (x=5, y=5)
  L.edit(mAfterMid, p, { action: "gap-clear" });
  const dEmpty = L.draft(p);
  assert.equal(dEmpty.gaps.length, 0);
  const mEmpty = L.mission(base, p);
  const resEmpty = await runProgram(ctx, L, mEmpty, dEmpty, false);
  assert.equal(resEmpty.attempt.errorCode, "collision-fail");
  assert.equal(resEmpty.attempt.collisionAt?.x, sc.gaps[0].x);
  assert.equal(resEmpty.attempt.collisionAt?.y, sc.gaps[0].y);
  L.record(p, resEmpty.attempt);
  assert.equal(L.mission(base, p).worldProps.filter((x) => x.kind === "plank-bridge").length, 0);
}

console.log("[7/9] Verifying off-by-one & hardcoded length misconceptions in Skulpt...");
{
  const p = Early.profile({ version: 7, contentRevision: L.revision, phase: "guided", variant: 0 });
  const m = L.mission(base, p);
  const sc = L.resolveScenarioForMission(m);

  // Off-by-one offset = "1" on Guided -> leaves first gap unbridged -> collision-fail at gap[0]
  const dOff = setFullSolution(L, m, p);
  dOff.offset = "1";
  const resOff = await runProgram(ctx, L, m, dOff, false);
  assert.equal(resOff.attempt.errorCode, "collision-fail", "offset=+1 must crash on unbridged gap 0");
  assert.equal(resOff.attempt.collisionAt?.x, sc.gaps[0].x);
  assert.equal(resOff.attempt.collisionAt?.y, sc.gaps[0].y);
  assert.equal(resOff.attempt.success, false);

  // Hardcoded fixed bridgeCount = 3 on Guided passes visible 3 tiles, FAILS hidden N+1 (4-gap) probe!
  const dFixed3 = setFullSolution(L, m, p);
  dFixed3.traversal = "fixed";
  dFixed3.bridgeCount = 3;
  const resFixed3 = await runProgram(ctx, L, m, dFixed3, false);
  assert.equal(resFixed3.attempt.worldSuccess, true, "Fixed 3 reaches visible mill on 3-gap island");
  assert.equal(resFixed3.attempt.success, false, "Fixed 3 MUST fail hidden N+1 probe");
  assert.equal(resFixed3.attempt.probeResult.ok, false);
  assert.equal(resFixed3.attempt.probeResult.collisionFail, true);

  // Hardcoded fixed bridgeCount = 2 hits collision-fail directly on visible island
  const dFixed2 = setFullSolution(L, m, p);
  dFixed2.traversal = "fixed";
  dFixed2.bridgeCount = 2;
  const resFixed2 = await runProgram(ctx, L, m, dFixed2, false);
  assert.equal(resFixed2.attempt.errorCode, "collision-fail");
  assert.equal(resFixed2.attempt.collisionAt?.x, sc.gaps[2].x);
  assert.equal(resFixed2.attempt.collisionAt?.y, sc.gaps[2].y);

  // Hardcoded fixed bridgeCount = 4 overflows 3-element gaps list -> IndexError
  const dFixed4 = setFullSolution(L, m, p);
  dFixed4.traversal = "fixed";
  dFixed4.bridgeCount = 4;
  const resFixed4 = await runProgram(ctx, L, m, dFixed4, false);
  assert.equal(resFixed4.attempt.success, false);
  assert.ok(resFixed4.execution.error, "range(4) on 3-gap list must raise Skulpt runtime error");

  // Challenge 0 (4 gaps) with hardcoded bridgeCount = 3 fails with collision-fail
  const pC0 = Early.profile({ version: 7, contentRevision: L.revision, phase: "challenge", variant: 0 });
  const mC0 = L.mission(base, pC0);
  const dC0Fixed = setFullSolution(L, mC0, pC0);
  dC0Fixed.traversal = "fixed";
  dC0Fixed.bridgeCount = 3;
  const resC0Fixed = await runProgram(ctx, L, mC0, dC0Fixed, false);
  assert.equal(resC0Fixed.attempt.errorCode, "collision-fail");
  assert.equal(resC0Fixed.attempt.success, false);

  // Missing build_world before place_bridges raises runtime error in Skulpt
  const dNoBuild = setFullSolution(L, m, p);
  dNoBuild.actions = undefined;
  dNoBuild.commands = dNoBuild.commands.filter((c) => c.action !== "build_world");
  const resNoBuild = await runProgram(ctx, L, m, dNoBuild, false);
  assert.equal(resNoBuild.attempt.errorCode, "runtime-error");
  assert.ok(resNoBuild.execution.error);
  assert.equal(resNoBuild.attempt.success, false);

  // Missing finish fails cleanly
  const dNoFinish = setFullSolution(L, m, p);
  dNoFinish.commands = dNoFinish.commands.filter((c) => c.action !== "finish");
  const resNoFinish = await runProgram(ctx, L, m, dNoFinish, false);
  assert.equal(resNoFinish.execution.error, null);
  assert.equal(resNoFinish.attempt.success, false);
}

console.log("[8/9] Verifying strong-hint isolation, reload recovery, UI HTML/XSS, and map...");
{
  // Pass Guided unassisted, then expose strong hint on Challenge 0
  const pHint = Early.profile({ version: 7, contentRevision: L.revision, phase: "guided", variant: 0 });
  const mG = L.mission(base, pHint);
  const dG = setFullSolution(L, mG, pHint);
  const resG = await runProgram(ctx, L, mG, dG, false);
  L.record(pHint, resG.attempt);
  assert.equal(pHint.mastered, false, "Guided alone cannot grant mastery");

  // Expose hint level 3 on Challenge 0
  pHint.phase = "challenge";
  pHint.variant = 0;
  const mC0 = L.mission(base, pHint);
  Ev.expose(pHint, mC0, 3, true);
  const dC0 = setFullSolution(L, mC0, pHint);
  const resC0Assisted = await runProgram(ctx, L, mC0, dC0, true);
  L.record(pHint, resC0Assisted.attempt);
  assert.equal(pHint.mastered, false, "Assisted Challenge 0 must NOT grant mastery");

  // Retry SAME Challenge 0 unassisted -> still isolated!
  const resC0Retry = await runProgram(ctx, L, mC0, dC0, false);
  L.record(pHint, resC0Retry.attempt);
  assert.equal(pHint.mastered, false, "Contaminated Challenge 0 fingerprint stays isolated after strong hint");

  // Switch to fresh Challenge 1 unassisted -> grants mastery & survives reload!
  pHint.variant = 1;
  const mC1 = L.mission(base, pHint);
  const dC1 = setFullSolution(L, mC1, pHint);
  const resC1 = await runProgram(ctx, L, mC1, dC1, false);
  L.record(pHint, resC1.attempt);
  assert.equal(pHint.mastered, true, "Fresh Challenge 1 unassisted grants mastery");

  const reloaded = Early.profile(JSON.parse(JSON.stringify(pHint)));
  L.reconcile(reloaded);
  assert.equal(reloaded.mastered, true, "Mastery survives profile JSON roundtrip + reconcile");
  assert.equal(L.mission(base, reloaded).worldProps.filter((x) => x.kind === "plank-bridge").length, 5);

  // XSS & builder/render/feedback/reference contracts
  const pXss = Early.profile({
    version: 7,
    contentRevision: L.revision,
    phase: "guided",
    variant: 0,
  });
  const mXss = L.mission(base, pXss);
  mXss.townVariantTitle = '<img src=x onerror=alert(1)>';
  mXss.early.title = '<script>alert(2)</script>';
  const html = L.render(mXss, pXss, { storage: "<script>bad()</script>" });
  assert.equal(typeof html, "string");
  assert.equal(html.includes("<script>"), false, "HTML must escape <script>");
  assert.equal(html.includes("<img src=x"), false, "HTML must escape raw img XSS");
  assert.ok(html.includes("<svg"), "UI includes SVG bridge map");
  const builtUi = L.builder(mXss, pXss, { notice: "<img src=x>" });
  assert.equal(typeof builtUi, "object");
  assert.ok(builtUi.palette.includes('data-lesson-action="add"'));
  assert.equal(builtUi.feedback.includes("<img src=x>"), false, "builder feedback must escape XSS");
  const refDraft = L.reference(mXss, pXss);
  assert.equal(L.source(mXss, refDraft).includes("place_bridge"), true);
}

console.log("[9/9] Verifying 3D world-scene rendering (< 1500 meshes, plank-bridge props, 0 warnings, and rebuild cleanup)...");
{
  const sceneCtx = makeLessonContext();
  sceneCtx.THREE = createMockThree();
  sceneCtx.location.search = "?debug3d=1";
  const worldPropFiles = fs
    .readdirSync(path.join(runtimeDir, "world-props"))
    .filter((name) => name.endsWith(scriptExt) && name !== `index${scriptExt}` && name !== `registry${scriptExt}`)
    .sort();
  vm.runInContext(readRuntimeFile(`world-props/registry${scriptExt}`), sceneCtx, {
    filename: `world-props/registry${scriptExt}`,
  });
  for (const file of worldPropFiles) {
    vm.runInContext(readRuntimeFile(`world-props/${file}`), sceneCtx, {
      filename: `world-props/${file}`,
    });
  }
  vm.runInContext(readRuntimeFile(`world-scene${scriptExt}`), sceneCtx, {
    filename: `world-scene${scriptExt}`,
  });

  function parseGrid(source) {
    const data = {
      width: source[0].length,
      height: source.length,
      start: { x: 0, y: 0 },
      walls: new Set(),
      hazards: new Set(),
      beacons: new Map(),
      voids: new Set(),
      waters: new Set(),
      materials: new Map(),
      relay: null,
    };
    source.forEach((row, y) => {
      [...row].forEach((tile, x) => {
        const key = `${x},${y}`;
        if (tile === "_" || tile === " ") data.voids.add(key);
        if (tile === "~") {
          data.voids.add(key);
          data.waters.add(key);
        }
        if (tile === "s") data.materials.set(key, "sand");
        if (tile === "g") data.materials.set(key, "grass");
        if (tile === "S") data.start = { x, y };
        if (tile === "#") data.walls.add(key);
        if (tile === "H") data.hazards.add(key);
        if (tile === "B") data.beacons.set(key, { x, y });
        if (tile === "R") data.relay = { x, y };
      });
    });
    return data;
  }
  const tileKey = (x, y) => `${x},${y}`;
  const hasTile = (grid, x, y) =>
    x >= 0 && y >= 0 && x < grid.width && y < grid.height && !grid.voids.has(tileKey(x, y));
  const walkableTiles = (grid) => {
    const tiles = [];
    for (let y = 0; y < grid.height; y += 1) {
      for (let x = 0; x < grid.width; x += 1) {
        if (hasTile(grid, x, y)) tiles.push({ x, y });
      }
    }
    return tiles;
  };
  const hash2 = (x, y) => Math.abs((x * 73856093) ^ (y * 19349663)) % 97;
  const isOccupied = (grid, x, y) => {
    const key = tileKey(x, y);
    return (
      !hasTile(grid, x, y) ||
      grid.walls.has(key) ||
      grid.hazards.has(key) ||
      grid.beacons.has(key) ||
      (grid.relay && grid.relay.x === x && grid.relay.y === y) ||
      (grid.start.x === x && grid.start.y === y)
    );
  };
  const sceneBounds = (tiles) => ({
    minX: Math.min(...tiles.map((t) => t.x)),
    maxX: Math.max(...tiles.map((t) => t.x)),
    minY: Math.min(...tiles.map((t) => t.y)),
    maxY: Math.max(...tiles.map((t) => t.y)),
  });
  const materialFor = (grid, x, y) => {
    const key = tileKey(x, y);
    if (grid.materials.has(key)) return grid.materials.get(key);
    if (grid.hazards.has(key) || grid.beacons.has(key) || (grid.relay && grid.relay.x === x && grid.relay.y === y)) {
      return "sand";
    }
    return "grass";
  };

  const warnings = [];
  const errors = [];
  const origWarn = sceneCtx.console.warn;
  const origError = sceneCtx.console.error;
  sceneCtx.console.warn = (...args) => warnings.push(args.join(" "));
  sceneCtx.console.error = (...args) => errors.push(args.join(" "));

  function renderAndCheck(m, gridRowsOverride, actorOverride, expectedPlanks, label) {
    const warningsBefore = warnings.length;
    const errorsBefore = errors.length;
    let capturedScene = null;
    const OrigScene = sceneCtx.THREE.Scene;
    sceneCtx.THREE.Scene = class extends OrigScene {
      constructor() {
        super();
        capturedScene = this;
      }
    };
    const canvas = createFakeElement("canvas");
    const startupErrors = [];
    const terrainLevel = (x, y) => {
      const heights = m.terrain?.heights || {};
      const x0 = Math.floor(x), y0 = Math.floor(y), dx = x - x0, dy = y - y0;
      const at = (a, b) => Number(heights[`${a},${b}`] || 0);
      return (
        at(x0, y0) * (1 - dx) * (1 - dy) +
        at(x0 + 1, y0) * dx * (1 - dy) +
        at(x0, y0 + 1) * (1 - dx) * dy +
        at(x0 + 1, y0 + 1) * dx * dy
      );
    };
    const scene3d = sceneCtx.CodeQuestWorldScene.create(canvas, {
      getMission: () => m,
      hasTile,
      walkableTiles,
      tileKey,
      hash2,
      isOccupied,
      materialFor,
      sceneBounds,
      terrainLevel,
      showStartupError: (msg) => startupErrors.push(msg),
    });
    assert.equal(scene3d.ok, true, `3D init failed for ${label}`);
    const gridRows = gridRowsOverride || m.grid;
    const parsedGrid = parseGrid(gridRows);
    const simState = {
      x: actorOverride ? actorOverride.x : m.startOverride.x,
      y: actorOverride ? actorOverride.y : m.startOverride.y,
      dir: actorOverride ? actorOverride.dir : m.startDir,
      grid: parsedGrid,
      collected: new Set(),
      path: [],
      shield: 0,
      gates: {},
      switches: {},
      objects: {},
    };
    scene3d.render(simState, m, { terrainLevel });
    sceneCtx.THREE.Scene = OrigScene;

    assert.equal(startupErrors.length, 0, `${label}: startup errors: ${startupErrors.join(" | ")}`);
    assert.equal(errors.length, errorsBefore, `${label}: unexpected console.error: ${errors.slice(errorsBefore).join(" | ")}`);
    assert.equal(warnings.length, warningsBefore, `${label}: unexpected console.warn: ${warnings.slice(warningsBefore).join(" | ")}`);

    const counts = countMeshes(capturedScene);
    const dbg = sceneCtx.__cqp3d;
    assert.ok(dbg && dbg.props, `debug3d report missing for ${label}`);
    const actualPlanks = Number(dbg.props["plank-bridge"] || 0);
    assert.equal(actualPlanks, expectedPlanks, `${label}: expected ${expectedPlanks} plank-bridge renders, got ${actualPlanks}`);
    assert.ok(counts.totalMeshes < 1500, `${label}: expected < 1500 meshes, got ${counts.totalMeshes}`);
    assert.ok(dbg.meshes < 1500, `${label}: expected debug3d meshes < 1500, got ${dbg.meshes}`);
    return counts;
  }

  const Ls = sceneCtx.CodeQuestTownLesson26;
  const EarlyS = sceneCtx.CodeQuestEarlyLessons;
  const baseS = baseMission26(sceneCtx);

  // Unbridged initial Guided (0 planks)
  const pGuided = EarlyS.profile({ version: 7, contentRevision: Ls.revision, phase: "guided", variant: 0 });
  const mInit = Ls.mission(baseS, pGuided);
  const cInit = renderAndCheck(mInit, null, null, 0, "guided-unbridged");
  console.log(`   - guided-unbridged: ${cInit.totalMeshes} meshes, 0 plank-bridge props`);

  // Full -> Shortened rebuild in 3D scene
  const dG = setFullSolution(Ls, mInit, pGuided);
  const resG = await runProgram(sceneCtx, Ls, mInit, dG, false);
  Ls.record(pGuided, resG.attempt);
  const mBridged = Ls.mission(baseS, pGuided);
  const cFull = renderAndCheck(
    mBridged,
    resG.attempt.finalGrid,
    { x: resG.execution.finalState.x, y: resG.execution.finalState.y, dir: resG.execution.finalState.directionName },
    3,
    "guided-full-bridged"
  );
  console.log(`   - guided-full-bridged: ${cFull.totalMeshes} meshes, 3 plank-bridge props`);

  Ls.edit(mBridged, pGuided, { action: "gap-remove", value: 2 });
  const dShort = Ls.draft(pGuided);
  const mShortIn = Ls.mission(baseS, pGuided);
  const resShort = await runProgram(sceneCtx, Ls, mShortIn, dShort, false);
  Ls.record(pGuided, resShort.attempt);
  const mShortOut = Ls.mission(baseS, pGuided);
  const cShort = renderAndCheck(
    mShortOut,
    resShort.attempt.finalGrid,
    { x: resShort.execution.finalState.x, y: resShort.execution.finalState.y, dir: resShort.execution.finalState.directionName },
    2,
    "guided-shortened-2-planks"
  );
  console.log(`   - guided-shortened-2-planks: ${cShort.totalMeshes} meshes, 2 plank-bridge props (ghost plank removed)`);

  // All 3 Challenge variants full bridged in 3D scene
  for (const vc of variantCases.slice(1)) {
    const pV = EarlyS.profile({ version: 7, contentRevision: Ls.revision, phase: vc.mode, variant: vc.variant });
    const mV = Ls.mission(baseS, pV);
    const dV = setFullSolution(Ls, mV, pV);
    const resV = await runProgram(sceneCtx, Ls, mV, dV, false);
    Ls.record(pV, resV.attempt);
    const mVAfter = Ls.mission(baseS, pV);
    const cV = renderAndCheck(
      mVAfter,
      resV.attempt.finalGrid,
      { x: resV.execution.finalState.x, y: resV.execution.finalState.y, dir: resV.execution.finalState.directionName },
      vc.expectedGaps,
      `${vc.mode}-${vc.variant}-bridged`
    );
    console.log(`   - ${vc.mode}-${vc.variant}-bridged: ${cV.totalMeshes} meshes, ${vc.expectedGaps} plank-bridge props`);
  }

  sceneCtx.console.warn = origWarn;
  sceneCtx.console.error = origError;
}

console.log("ALL LESSON 26 CHECKS PASSED.");
