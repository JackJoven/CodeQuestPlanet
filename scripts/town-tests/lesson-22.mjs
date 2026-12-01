import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, "../..");
const runtimeRoot = path.join(repoRoot, "signal-runner-node");
const plain = (value) => JSON.parse(JSON.stringify(value));

const SCRIPTS = [
  "vendor/skulpt-1.2.0.min.js",
  "world-rules.js",
  "town-rules.js",
  "town-actions/registry.js",
  "town-actions/mail.js",
  "learning-evidence.js",
  "early-lessons.js",
  "structured-lessons.js",
  "v16-course-overrides.js",
  "course-data.js",
  "python-runtime-core.js",
  "data-lessons.js",
  "data-lessons-ui.js",
  "world-props/registry.js",
  "world-props/town.js",
  "world-props/collectible.js",
  "world-props/mailbox.js",
  "world-props/construction-site.js",
  "world-props/plank-bridge.js",
  "world-props/canal.js",
  "world-props/bakery.js",
  "world-props/windmill.js",
  "world-scene.js",
  "town-lessons/lesson-22-ui.js",
  "town-lessons/lesson-22.js"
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

  let capturedScene = null;
  class WebGLRenderer {
    constructor() {
      this.domElement = { style: {}, width: 640, height: 400, addEventListener() {}, removeEventListener() {}, getBoundingClientRect: () => ({ width: 640, height: 400, left: 0, top: 0 }) };
      this.shadowMap = { enabled: false, type: null };
    }
    setPixelRatio() {}
    setSize() {}
    setClearColor() {}
    render(scene) { capturedScene = scene; }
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
    getLastScene: () => capturedScene,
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

function render3DAndInspect(ctx, mission, runtimeState = null, event = null) {
  const warnings = [];
  const { THREE, getLastScene } = createThreeMock();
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
    const voids = new Set();
    const walls = new Set();
    const waters = new Set();
    const hazards = new Set();
    const materials = new Map();
    const targetMap = new Map();
    for (let y = 0; y < mission.grid.length; y += 1) {
      for (let x = 0; x < mission.grid[y].length; x += 1) {
        const ch = mission.grid[y][x];
        const k = `${x},${y}`;
        if (ch === "_" || ch === " ") voids.add(k);
        else if (ch === "#") walls.add(k);
        else if (ch === "~") waters.add(k);
        else if (ch === "H") hazards.add(k);
        else if (ch === "B") targetMap.set(k, { x, y });
        materials.set(k, ch === "g" ? "grass" : ch === "~" ? "water" : ch === "#" ? "rock" : "sand");
      }
    }
    for (const pt of mission.targetPositions || []) {
      targetMap.set(`${pt.x},${pt.y}`, { x: pt.x, y: pt.y });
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
      [`bea${"cons"}`]: targetMap,
      portals: new Map()
    };
    const dirIdx = ["N", "E", "S", "W"].indexOf(mission.startDir);
    const collectedSet = new Set(event?.state?.collectedKeys || runtimeState?.collectedKeys || []);
    const resolvedSim = {
      grid: parsedGrid,
      x: runtimeState?.x ?? mission.startOverride.x,
      y: runtimeState?.y ?? mission.startOverride.y,
      dir: runtimeState?.direction ?? dirIdx,
      direction: runtimeState?.direction ?? dirIdx,
      directionName: runtimeState?.directionName ?? mission.startDir,
      energy: runtimeState?.energy ?? mission.energy,
      ticks: runtimeState?.ticks ?? 0,
      path: [],
      collected: collectedSet,
      objects: [],
      shield: false,
      town: runtimeState?.town || ctx.CodeQuestTownRules.initialState(mission.town)
    };

    const ctrl = ctx.CodeQuestWorldScene.create(container);
    ctrl.render(resolvedSim, mission, {
      playback: event ? { index: 0, total: 1, event } : null
    });
    const stats = ctx.window.__cqp3d || ctx.__cqp3d;
    assert.ok(stats && Number.isFinite(stats.meshes), "world-scene must publish __cqp3d metrics");

    const scene = getLastScene();
    const builtCollectibles = [];
    const builtMailboxes = [];
    const builtSites = [];
    if (scene) {
      scene.traverse((node) => {
        if (node.userData?.kind === "collectible") builtCollectibles.push(node);
        if (node.userData?.kind === "mailbox") builtMailboxes.push(node);
        if (node.userData?.siteId) builtSites.push(node);
      });
    }

    return { stats, warnings, builtMailboxes, builtSites, builtCollectibles };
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

function buildStepsViaEdit(ctx, adapter, m, p, { commands = [], boundMode = "len" }) {
  adapter.edit(m, p, { action: "clear" });
  adapter.edit(m, p, { field: "boundMode", value: boundMode });
  for (const spec of commands) {
    if (typeof spec === "string") {
      const res = adapter.edit(m, p, { action: "add", value: spec });
      assert.equal(res.notice, "");
      continue;
    }
    const res = adapter.edit(m, p, { action: "add", value: spec.action });
    assert.equal(res.notice, "");
    const d = adapter.draft(p);
    const created = d.commands[d.commands.length - 1];
    if (spec.action === "deliver_loop") {
      for (const act of spec.body || []) {
        const bRes = adapter.edit(m, p, { action: "loop-body-add", value: `${created.id}:${act}` });
        assert.equal(bRes.notice, "");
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
    contentRevision: "2.2-22.1",
    phase: "guided",
    variant: 0,
    ...overrides
  });
}

function getBaseMission(ctx) {
  const found = ctx.SignalRunnerCourseData?.missions?.find((item) => item.lessonNo === 22);
  assert.ok(found, "course-data.js must contain lessonNo 22");
  return found;
}

function assertStaticHygiene() {
  const lessonPath = path.join(runtimeRoot, "town-lessons/lesson-22.js");
  const uiPath = path.join(runtimeRoot, "town-lessons/lesson-22-ui.js");
  const assetExtRe = /(["'`])[^"'`]*\.(?:css|html|ico|js|mjs|png|webp|svg|jpg|jpeg|gif|woff|woff2)(?:[?#][^"'`]*)?\1/i;
  const worldPropsReadRe = /(\.\s*worldProps|\?\.\s*worldProps|\[\s*["'`]worldProps["'`]\s*\]|\{\s*worldProps(?:\s*:[^}]*)?\}\s*=)/;
  const bannedWordsRe = new RegExp(`(${"bea"}${"con"}|宝石|中继站)`, "i");

  for (const targetPath of [lessonPath, uiPath]) {
    const raw = fs.readFileSync(targetPath, "utf8");
    assert.equal(worldPropsReadRe.test(raw), false, `${path.basename(targetPath)} must never read worldProps`);
    assert.equal(assetExtRe.test(raw), false, `${path.basename(targetPath)} must not contain quoted asset extension literals`);
    assert.equal(bannedWordsRe.test(raw), false, `${path.basename(targetPath)} must not contain forbidden words`);
  }
}

async function runAllTests() {
  assertStaticHygiene();

  const ctx = createSandbox();
  const adapter = ctx.CodeQuestTownLesson22;
  const ui = ctx.CodeQuestTownLesson22UI;
  const Ev = ctx.CodeQuestEvidence;
  const Early = ctx.CodeQuestEarlyLessons;
  const base = getBaseMission(ctx);

  // 1. Registration & mandatory contracts
  assert.ok(adapter, "CodeQuestTownLesson22 must be exported");
  assert.ok(ui, "CodeQuestTownLesson22UI must be exported");
  assert.equal(adapter.revision, "2.2-22.1");
  assert.equal(ctx.CodeQuestStructuredLessons.get(22), adapter);
  assert.equal(ctx.CodeQuestStructuredLessons.getVariant("2.2", 22), adapter);
  assert.equal(ctx.CodeQuestStructuredLessons.forRevision("2.2-22.1"), adapter);
  assert.notEqual(ctx.CodeQuestStructuredLessons.forRevision("1.8-22.3"), adapter);
  assert.equal(adapter.draft.length, 1, "draft(p) must have exact arity 1");
  assert.equal(adapter.compile.length, 2, "compile(m, d, Sk = root.Sk) must have exact length 2");

  // 2. Draft purity, invariant fingerprint across edits, and town sensitivity
  {
    const p = createFreshProgress(ctx);
    const m = adapter.mission(base, p);
    const initialFp = Ev.fingerprint(m);
    const d1 = adapter.draft({ phase: "guided", variant: 0 });
    assert.equal(Array.isArray(d1.commands), true);

    adapter.edit(m, p, { action: "add", value: "move" });
    adapter.edit(m, p, { action: "add", value: "collect" });
    adapter.edit(m, p, { action: "add", value: "append" });
    adapter.edit(m, p, { action: "add", value: "deliver_loop" });
    adapter.edit(m, p, { field: "boundMode", value: "old-len" });
    adapter.edit(m, p, { field: "appendMode", value: "after-loop" });
    assert.equal(Ev.fingerprint(m), initialFp, "draft edits must never mutate Ev.fingerprint(m)");

    const mMutKind = JSON.parse(JSON.stringify(m));
    mMutKind.town.collectibleKind = "bread";
    assert.notEqual(Ev.fingerprint(mMutKind), initialFp, "changing collectibleKind must change fingerprint");

    const mMutMail = JSON.parse(JSON.stringify(m));
    mMutMail.town.mailboxes[0].address = "花店";
    assert.notEqual(Ev.fingerprint(mMutMail), initialFp, "changing mailboxes must change fingerprint");

    const mMutSite = JSON.parse(JSON.stringify(m));
    mMutSite.town.sites[0].parts.push("door");
    assert.notEqual(Ev.fingerprint(mMutSite), initialFp, "changing sites must change fingerprint");

    const bView = adapter.builder(m, p);
    assert.equal(typeof bView.palette, "string");
    assert.equal(typeof bView.list, "string");
    assert.equal(typeof bView.definition, "string");
    assert.equal(typeof bView.feedback, "string");
  }

  // 3. Full-island layout, WorldRules & TownRules, prop aesthetics, auto-shrub check & 3D inspection
  const variantTargets = [
    { phase: "guided", variant: 0, baseCount: 3, totalCount: 4, axis: "x", newHome: "新木屋" },
    { phase: "challenge", variant: 0, baseCount: 2, totalCount: 3, axis: "x", newHome: "河畔小屋" },
    { phase: "challenge", variant: 1, baseCount: 4, totalCount: 5, axis: "x", newHome: "向阳新居" },
    { phase: "challenge", variant: 2, baseCount: 3, totalCount: 4, axis: "z", newHome: "桥北新屋" }
  ];
  const fingerprints = new Set();

  for (const vt of variantTargets) {
    const p = createFreshProgress(ctx, { phase: vt.phase, variant: vt.variant });
    const m = adapter.mission(base, p);
    assert.equal(m.town.diorama, false, `${vt.phase}-${vt.variant} must be full island (!diorama)`);
    assert.ok(m.grid[0].length >= 10 && m.grid.length >= 9, `${vt.phase}-${vt.variant} grid must be >= 10x9`);
    assert.equal(m.town.collectibleKind, "letter");
    assert.equal(m.town.mailboxes.length, vt.totalCount);
    assert.equal(m.townLessonMeta.baseOrders.length, vt.baseCount);
    assert.equal(m.townLessonMeta.newHome, vt.newHome);
    assert.equal(m.town.sites.length, 1);
    assert.deepEqual([...m.town.sites[0].parts], ["wall", "roof"], "initial new-neighbor site must show incomplete scaffolding");
    fingerprints.add(Ev.fingerprint(m));

    ctx.CodeQuestWorldRules.validate(m, m.terrain);
    ctx.CodeQuestTownRules.validate(m.town, m.grid);

    const bridge = m.worldProps.find((pr) => pr.kind === "plank-bridge");
    assert.ok(bridge, "must render plank-bridge prop");
    assert.equal(bridge.axis, vt.axis);
    assert.equal(m.grid[bridge.at.y][bridge.at.x], "s");
    if (vt.axis === "x") {
      assert.equal(m.grid[bridge.at.y - 1][bridge.at.x], "~");
      assert.equal(m.grid[bridge.at.y + 1][bridge.at.x], "~");
    } else {
      assert.equal(m.grid[bridge.at.y][bridge.at.x - 1], "~");
      assert.equal(m.grid[bridge.at.y][bridge.at.x + 1], "~");
    }

    for (const pr of m.worldProps) {
      if (pr.kind === "plank-bridge" || pr.kind === "canal") continue;
      const { x, y } = pr.at;
      assert.equal(m.grid[y][x], "g", `${pr.kind} at (${x},${y}) must sit on grass`);
      assert.equal(isShrubAutoCell(x, y), false, `${pr.kind} at (${x},${y}) must not overlap auto-shrub`);
      assert.equal(pr.facing, "E", `${pr.kind} must use +Z facing ("E")`);
    }
    for (const mb of m.town.mailboxes) {
      assert.equal(m.grid[mb.at.y][mb.at.x], "g");
      assert.equal(isShrubAutoCell(mb.at.x, mb.at.y), false, `mailbox ${mb.id} must not overlap auto-shrub`);
      assert.equal(mb.facing, "E");
    }
    for (const site of m.town.sites) {
      assert.equal(m.grid[site.at.y][site.at.x], "g");
      assert.equal(isShrubAutoCell(site.at.x, site.at.y), false, `site ${site.id} must not overlap auto-shrub`);
      assert.equal(site.facing, "E");
    }

    const sceneInitial = render3DAndInspect(ctx, m);
    assert.equal(sceneInitial.warnings.length, 0, "3D initial render warnings must be 0");
    assert.ok(sceneInitial.stats.meshes < 1500, `mesh count ${sceneInitial.stats.meshes} must be < 1500`);
    assert.equal(sceneInitial.builtCollectibles.length, 1, "3D scene must mount 1 letter collectible");
    assert.equal(sceneInitial.stats.props.mailbox, vt.totalCount);
    assert.equal(sceneInitial.stats.props["construction-site"], 1);
    assert.equal(sceneInitial.builtCollectibles[0].userData.collectibleKind, "letter");
    assert.equal(sceneInitial.builtCollectibles[0].userData.collected, false);
    assert.ok(sceneInitial.builtMailboxes.every((mb) => mb.userData.delivered === false));
    assert.deepEqual(plain(sceneInitial.builtSites[0].userData.parts), ["wall", "roof"]);
    const hasStarsBefore = sceneInitial.builtSites[0].children.some((c) => c.userData?.role === "completion-stars");
    assert.equal(hasStarsBefore, false, "incomplete scaffolding must not show completion stars");
    assert.ok(ui.map(m).includes("架"), "2D map before completion must show scaffolding indicator 架");
  }
  assert.equal(fingerprints.size, 4, "all 4 variants must have distinct fingerprints");

  // 4. Guided + Challenge 0..2 Reference Mastery + 3D completion check + Alternative Solutions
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
      assert.equal(attempt.town.appendBeforeLoop, true);
      assert.equal(attempt.town.loopIterations, vt.totalCount);
      assert.equal(attempt.town.newMailboxDelivered, true);
      assert.equal(attempt.town.newSiteComplete, true);
      assert.deepEqual(plain(attempt.town.deliveredAddresses), plain(m.townLessonMeta.allOrders));

      // Mid-run before delivering to new home: site is still incomplete scaffolding
      const firstMoveEv = exec.events.find((e) => e.type === "move");
      assert.deepEqual(plain(firstMoveEv.state.town.sites[0].parts), ["wall", "roof"]);

      // Final 3D render: mailboxes all delivered, letter collected, construction-site completed
      const sceneDone = render3DAndInspect(ctx, m, exec.finalState);
      assert.equal(sceneDone.warnings.length, 0);
      assert.ok(sceneDone.stats.meshes < 1500);
      assert.equal(sceneDone.builtCollectibles[0].userData.collected, true);
      assert.ok(sceneDone.builtMailboxes.every((mb) => mb.userData.delivered === true));
      assert.deepEqual(plain(sceneDone.builtSites[0].userData.parts), ["wall", "roof", "door"]);
      assert.ok(
        sceneDone.builtSites[0].children.some((c) => c.userData?.role === "completion-stars"),
        "completed cottage must show completion stars"
      );
      assert.equal(sceneDone.builtSites[0].userData.theme, "cottage");
      assert.ok(ui.map(m, exec.finalState).includes("新✓"), "2D map after completion must show completed indicator 新✓");
    }
    assert.equal(p.guidedComplete, true);
    assert.equal(p.mastered, true, "solving guided + unassisted challenge must unlock mastery");

    // Alternative valid solution #1: append before move + collect
    const pAlt1 = createFreshProgress(ctx, { phase: "challenge", variant: 0 });
    const mAlt1 = adapter.mission(base, pAlt1);
    buildStepsViaEdit(ctx, adapter, mAlt1, pAlt1, {
      commands: [
        "append",
        "move",
        "collect",
        { action: "deliver_loop", body: ["move", "move", "deliver"] }
      ],
      boundMode: "len"
    });
    const resAlt1 = await runBuildAndAssess(ctx, adapter, mAlt1, pAlt1, false);
    assert.equal(resAlt1.attempt.success, true, "append before collect must also pass");

    // Alternative valid solution #2: pre-advance 1 tile + loop [move, deliver, move]
    const pAlt2 = createFreshProgress(ctx, { phase: "guided", variant: 0 });
    const mAlt2 = adapter.mission(base, pAlt2);
    buildStepsViaEdit(ctx, adapter, mAlt2, pAlt2, {
      commands: [
        "move",
        "collect",
        "move",
        "append",
        { action: "deliver_loop", body: ["move", "deliver", "move"] }
      ],
      boundMode: "len"
    });
    const resAlt2 = await runBuildAndAssess(ctx, adapter, mAlt2, pAlt2, false);
    assert.equal(resAlt2.attempt.success, true, "alternative loop movement order must also pass");
  }

  // 5. Failure & Misconception Verification Matrix (Real Skulpt Execution)
  {
    // (a) Skipping append (appendMode = "none") -> misses new neighbor mailbox, site stays scaffolding
    {
      const p = createFreshProgress(ctx, { phase: "guided", variant: 0 });
      const m = adapter.mission(base, p);
      buildStepsViaEdit(ctx, adapter, m, p, {
        commands: [
          "move",
          "collect",
          { action: "deliver_loop", body: ["move", "move", "deliver"] }
        ],
        boundMode: "len"
      });
      const { exec, attempt } = await runBuildAndAssess(ctx, adapter, m, p);
      assert.equal(exec.error, null);
      assert.equal(attempt.worldSuccess, false);
      assert.equal(attempt.conceptSuccess, false);
      assert.equal(attempt.success, false);
      assert.equal(attempt.town.appendMode, "none");
      assert.equal(attempt.town.newMailboxDelivered, false);
      assert.equal(attempt.town.newSiteComplete, false);
      assert.deepEqual(plain(attempt.town.siteParts), ["wall", "roof"]);
      assert.equal(attempt.town.deliveredAddresses.length, 3);
      assert.match(attempt.failure, /append/);
    }

    // (b) append AFTER loop (appendMode = "after-loop") -> loop already ran with old len(orders), misses new neighbor
    {
      const p = createFreshProgress(ctx, { phase: "guided", variant: 0 });
      const m = adapter.mission(base, p);
      buildStepsViaEdit(ctx, adapter, m, p, {
        commands: [
          "move",
          "collect",
          { action: "deliver_loop", body: ["move", "move", "deliver"] },
          "append"
        ],
        boundMode: "len"
      });
      const { exec, attempt } = await runBuildAndAssess(ctx, adapter, m, p);
      assert.equal(exec.error, null);
      assert.equal(attempt.town.appendMode, "after-loop");
      assert.deepEqual(plain(attempt.town.finalOrders), plain(m.townLessonMeta.allOrders), "orders ends up length 4");
      assert.equal(attempt.town.loopIterations, 3, "loop ran with stale length 3 before append");
      assert.equal(attempt.town.newMailboxDelivered, false);
      assert.equal(attempt.town.newSiteComplete, false);
      assert.equal(attempt.worldSuccess, false);
      assert.equal(attempt.success, false);
      assert.match(attempt.failure, /循环后面/);
    }

    // (c) append BEFORE loop YET hardcoded old length (range(old_len)) -> misses index len(orders) - 1
    {
      const p = createFreshProgress(ctx, { phase: "challenge", variant: 1 });
      const m = adapter.mission(base, p);
      buildStepsViaEdit(ctx, adapter, m, p, {
        commands: [
          "move",
          "collect",
          "append",
          { action: "deliver_loop", body: ["move", "move", "deliver"] }
        ],
        boundMode: "old-len"
      });
      const { exec, attempt } = await runBuildAndAssess(ctx, adapter, m, p);
      assert.equal(exec.error, null);
      assert.deepEqual(plain(attempt.town.finalOrders), plain(m.townLessonMeta.allOrders), "orders has length 5");
      assert.equal(attempt.town.loopIterations, 4, "hardcoded range(4) misses index 4");
      assert.equal(attempt.town.newMailboxDelivered, false);
      assert.equal(attempt.town.newSiteComplete, false);
      assert.equal(attempt.worldSuccess, false);
      assert.equal(attempt.success, false);
      assert.match(attempt.failure, /旧长度/);
    }

    // (d) Out-of-range loop bound (range(len(orders) + 1)) -> real Skulpt IndexError
    {
      const p = createFreshProgress(ctx, { phase: "challenge", variant: 2 });
      const m = adapter.mission(base, p);
      buildStepsViaEdit(ctx, adapter, m, p, {
        commands: [
          "move",
          "collect",
          "append",
          { action: "deliver_loop", body: ["move", "move", "deliver"] }
        ],
        boundMode: "out-of-range"
      });
      const { exec, attempt } = await runBuildAndAssess(ctx, adapter, m, p);
      assert.ok(exec.error && exec.error.includes("超出范围"), `expected IndexError message, got: ${exec.error}`);
      assert.equal(attempt.worldSuccess, false);
      assert.equal(attempt.success, false);
      assert.equal(attempt.town.newSiteComplete, false);
    }

    // (e) Skipping index 0 (range(1, len(orders))) -> address mismatch & misses new neighbor
    {
      const p = createFreshProgress(ctx, { phase: "guided", variant: 0 });
      const m = adapter.mission(base, p);
      buildStepsViaEdit(ctx, adapter, m, p, {
        commands: [
          "move",
          "collect",
          "append",
          { action: "deliver_loop", body: ["move", "move", "deliver"] }
        ],
        boundMode: "skip-first"
      });
      const { exec, attempt } = await runBuildAndAssess(ctx, adapter, m, p);
      assert.equal(exec.error, null);
      assert.equal(attempt.town.deliveries[0].matched, false);
      assert.equal(attempt.town.newMailboxDelivered, false);
      assert.equal(attempt.worldSuccess, false);
      assert.equal(attempt.success, false);
    }

    // (f) Missing collect() fails cleanly
    {
      const p = createFreshProgress(ctx, { phase: "guided", variant: 0 });
      const m = adapter.mission(base, p);
      buildStepsViaEdit(ctx, adapter, m, p, {
        commands: [
          "move",
          "append",
          { action: "deliver_loop", body: ["move", "move", "deliver"] }
        ],
        boundMode: "len"
      });
      const { attempt } = await runBuildAndAssess(ctx, adapter, m, p);
      assert.equal(attempt.worldSuccess, false);
      assert.equal(attempt.success, false);
      assert.match(attempt.failure, /collect/);
    }

    // (g) Preview safety vs run blocker on unset bound / empty body
    {
      const p = createFreshProgress(ctx, { phase: "guided", variant: 0 });
      const m = adapter.mission(base, p);
      const dEmpty = adapter.draft(p);
      assert.ok(adapter.source(m, dEmpty, true).includes("orders ="));
      assert.throws(() => adapter.source(m, dEmpty, false), /选择指令/);

      buildStepsViaEdit(ctx, adapter, m, p, {
        commands: ["move", "collect", "append", { action: "deliver_loop", body: [] }],
        boundMode: ""
      });
      const dPartial = adapter.draft(p);
      assert.ok(adapter.source(m, dPartial, true).includes("range(?)"));
      assert.throws(() => adapter.source(m, dPartial, false), /索引范围/);
    }
  }

  // 6. Strong-hint isolation, reload recovery, 1.8-22.* & 1.7-22-* archival, edit() & XSS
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
    assert.equal(p.mastered, false, "assisted challenge-0 must not unlock mastery");

    // Reload & retry same exposed challenge-0 -> still blocked
    const reloaded = Early.profile(JSON.parse(JSON.stringify(p)));
    const mC0Again = adapter.mission(base, reloaded);
    adapter.reference(mC0Again, reloaded);
    await runBuildAndAssess(ctx, adapter, mC0Again, reloaded, reloaded.assisted);
    assert.equal(reloaded.mastered, false, "exposed variant stays blocked across reload");

    // Switch to unexposed challenge-2 & solve cleanly -> unlocks mastery
    reloaded.phase = "challenge";
    reloaded.variant = 2;
    const mC2 = adapter.mission(base, reloaded);
    assert.equal(reloaded.assisted, false);
    adapter.reference(mC2, reloaded);
    await runBuildAndAssess(ctx, adapter, mC2, reloaded, reloaded.assisted);
    assert.equal(reloaded.mastered, true, "unassisted challenge-2 unlocks mastery");

    const persisted = Early.profile(JSON.parse(JSON.stringify(reloaded)));
    adapter.reconcile(persisted);
    assert.equal(persisted.mastered, true);
    assert.ok(persisted.attempts.length >= 1);
    assert.equal(Array.isArray(persisted.attempts.at(-1).trace), true);
  }

  // Legacy 1.8-22.3 & 1.7-22-evidence archival
  for (const oldRev of ["1.8-22.3", "1.7-22-evidence"]) {
    const legacy = Early.profile({
      version: Early.version,
      contentRevision: oldRev,
      mastered: true,
      completed: true,
      attempts: [{ id: "legacy-22", contentRevision: oldRev, trace: [] }]
    });
    const mNew = adapter.mission(base, legacy);
    assert.equal(mNew.contentRevision, "2.2-22.1");
    assert.equal(legacy.contentRevision, "2.2-22.1");
    assert.equal(legacy.mastered, false);
    assert.equal(legacy.attempts.length, 0);
    assert.ok(legacy.contentArchives[oldRev], `must archive ${oldRev}`);
  }

  // edit() replace, undo, appendMode placement toggling, loop body edits, and UI XSS escaping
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

    adapter.edit(m, p, { action: "clear" });
    adapter.edit(m, p, { action: "add", value: "deliver_loop" });
    assert.equal(adapter.draft(p).appendMode, "none");
    adapter.edit(m, p, { field: "appendMode", value: "before-loop" });
    assert.deepEqual(plain(adapter.draft(p).commands.map((c) => c.action)), ["append", "deliver_loop"]);
    adapter.edit(m, p, { field: "appendMode", value: "after-loop" });
    assert.deepEqual(plain(adapter.draft(p).commands.map((c) => c.action)), ["deliver_loop", "append"]);
    adapter.edit(m, p, { field: "appendMode", value: "none" });
    assert.deepEqual(plain(adapter.draft(p).commands.map((c) => c.action)), ["deliver_loop"]);

    const loopId = adapter.draft(p).commands[0].id;
    adapter.edit(m, p, { action: "loop-body-add", value: `${loopId}:move` });
    adapter.edit(m, p, { action: "loop-body-add", value: `${loopId}:deliver` });
    assert.deepEqual(plain(adapter.draft(p).commands[0].body), ["move", "deliver"]);
    adapter.edit(m, p, { action: "loop-body-pop", value: String(loopId) });
    assert.deepEqual(plain(adapter.draft(p).commands[0].body), ["move"]);
    adapter.edit(m, p, { action: "loop-body-clear", value: String(loopId) });
    assert.deepEqual(plain(adapter.draft(p).commands[0].body), []);

    const dirtyM = {
      ...m,
      townVariantTitle: '<script>alert("xss")</script>',
      townLessonMeta: {
        ...m.townLessonMeta,
        newHome: '<img src=x onerror="xss">'
      },
      early: { ...m.early, goal: '<svg/onload=1>' }
    };
    const dirtyHtml = ui.render(dirtyM, p);
    const dirtyBuilder = ui.builder(dirtyM, p, { notice: '<b>bad</b>' });
    const dirtyMap = ui.map(dirtyM, null, null);
    assert.equal(dirtyHtml.includes("<script>"), false);
    assert.equal(dirtyHtml.includes("<img src=x"), false);
    assert.equal(dirtyHtml.includes("<svg/onload=1>"), false);
    assert.equal(dirtyBuilder.feedback.includes("<b>bad</b>"), false);
    assert.equal(dirtyMap.includes("<svg/onload=1>"), false);
  }

  console.log("lesson-22: all tests passed.");
}

await runAllTests();
