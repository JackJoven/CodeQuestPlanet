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
  "town-actions/mail.js",
  "learning-evidence.js",
  "early-lessons.js",
  "structured-lessons.js",
  "data-lessons.js",
  "data-lessons-ui.js",
  "v16-course-overrides.js",
  "course-data.js",
  "python-runtime-core.js",
  "world-props/registry.js",
  "world-props/town.js",
  "world-props/mailbox.js",
  "world-props/collectible.js",
  "world-props/plank-bridge.js",
  "world-props/windmill.js",
  "world-props/bakery.js",
  "world-props/canal.js",
  "world-scene.js",
  "town-lessons/lesson-21-ui.js",
  "town-lessons/lesson-21.js"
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
    render(scene) {
      lastRenderedScene = scene;
    }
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

function render3DAndInspect(ctx, mission, simState = null, event = null) {
  const warnings = [];
  const threeMock = createThreeMock();
  const { THREE } = threeMock;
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
    const bMap = new Map();
    for (let y = 0; y < mission.grid.length; y += 1) {
      for (let x = 0; x < mission.grid[y].length; x += 1) {
        const ch = mission.grid[y][x];
        const k = `${x},${y}`;
        if (ch === "_" || ch === " ") voids.add(k);
        else if (ch === "#") walls.add(k);
        else if (ch === "~") waters.add(k);
        else if (ch === "H") hazards.add(k);
        else if (ch === "B") bMap.set(k, { x, y });
        materials.set(k, ch === "g" ? "grass" : ch === "~" ? "water" : ch === "#" ? "rock" : "sand");
      }
    }
    for (const t of mission.targetPositions || []) {
      bMap.set(`${t.x},${t.y}`, { x: t.x, y: t.y });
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
      [`bea${"cons"}`]: bMap,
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
      collected: new Set(event?.state?.collectedKeys || []),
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
    const scene = threeMock.getLastScene();
    const roles = {
      raisedFlags: 0,
      loweredFlags: 0,
      envelopes: 0,
      sparkles: 0,
      deliveredMailboxes: 0,
      letterCollectibles: 0
    };
    if (scene && typeof scene.traverse === "function") {
      scene.traverse((node) => {
        const ud = node?.userData || {};
        if (ud.kind === "mailbox" && ud.delivered) roles.deliveredMailboxes += 1;
        if (ud.role === "mailbox-flag") {
          if (ud.raised) roles.raisedFlags += 1;
          else roles.loweredFlags += 1;
        }
        if (ud.role === "mailbox-envelope") roles.envelopes += 1;
        if (ud.role === "mailbox-sparkle") roles.sparkles += 1;
        if (ud.collectibleKind === "letter" && !ud.role) roles.letterCollectibles += 1;
      });
    }
    return { stats, warnings, scene, roles };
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

function buildStepsViaEdit(ctx, adapter, m, p, { mainSpecs = [] }) {
  adapter.edit(m, p, { action: "clear" });
  for (const spec of mainSpecs) {
    if (typeof spec === "string") {
      const res = adapter.edit(m, p, { action: "add", value: spec });
      assert.equal(res.notice, "");
      continue;
    }
    const res = adapter.edit(m, p, { action: "add", value: spec.action });
    assert.equal(res.notice, "");
    const d0 = adapter.draft(p);
    const created = d0.commands[d0.commands.length - 1];
    if (spec.action === "deliver" && spec.arg !== undefined) {
      const rArg = adapter.edit(m, p, { field: `deliverArg-${created.id}`, value: spec.arg });
      assert.equal(rArg.notice, "");
    }
    if (spec.action === "for_orders") {
      if (spec.traversal !== undefined) {
        const rTrav = adapter.edit(m, p, { field: `traversal-${created.id}`, value: spec.traversal });
        assert.equal(rTrav.notice, "");
      }
      for (const bodySpec of spec.body || []) {
        const bodyAction = typeof bodySpec === "string" ? bodySpec : bodySpec.action;
        const rAddBody = adapter.edit(m, p, { action: "add-loop-cmd", value: `${created.id}:${bodyAction}` });
        assert.equal(rAddBody.notice, "");
        if (typeof bodySpec === "object" && bodySpec.action === "deliver" && bodySpec.arg !== undefined) {
          const dNow = adapter.draft(p);
          const loopNow = dNow.commands.find((c) => c.id === created.id);
          const createdBody = loopNow.body[loopNow.body.length - 1];
          const rBodyArg = adapter.edit(m, p, {
            field: `deliverArg-${created.id}-${createdBody.id}`,
            value: bodySpec.arg
          });
          assert.equal(rBodyArg.notice, "");
        }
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
    contentRevision: "2.2-21.1",
    phase: "guided",
    variant: 0,
    ...overrides
  });
}

function getBaseMission(ctx) {
  const found = ctx.SignalRunnerCourseData?.missions?.find((item) => item.lessonNo === 21);
  assert.ok(found, "course-data.js must contain lessonNo 21");
  return found;
}

function assertStaticHygiene() {
  const lessonPath = path.join(runtimeRoot, "town-lessons/lesson-21.js");
  const uiPath = path.join(runtimeRoot, "town-lessons/lesson-21-ui.js");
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
  const adapter = ctx.CodeQuestTownLesson21;
  const ui = ctx.CodeQuestTownLesson21UI;
  const Ev = ctx.CodeQuestEvidence;
  const Early = ctx.CodeQuestEarlyLessons;
  const base = getBaseMission(ctx);

  // 1. Registration & mandatory contracts
  assert.ok(adapter, "CodeQuestTownLesson21 must be exported");
  assert.ok(ui, "CodeQuestTownLesson21UI must be exported");
  assert.equal(adapter.revision, "2.2-21.1");
  assert.equal(ctx.CodeQuestStructuredLessons.get(21), adapter);
  assert.equal(ctx.CodeQuestStructuredLessons.getVariant("2.2", 21), adapter);
  assert.equal(ctx.CodeQuestStructuredLessons.forRevision("2.2-21.1"), adapter);
  assert.notEqual(ctx.CodeQuestStructuredLessons.forRevision("1.8-21.3"), adapter);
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
    assert.equal(typeof builderView, "object", "builder() must return structured builder view object");
    assert.equal(typeof builderView.palette, "string");
    assert.equal(typeof builderView.list, "string");
    assert.equal(typeof builderView.feedback, "string");
    assert.ok(builderView.palette.includes("data-lesson-action"), "builder palette must contain interactive action buttons");

    adapter.edit(m, p, { action: "add", value: "move" });
    adapter.edit(m, p, { action: "add", value: "for_orders" });
    const loopId = adapter.draft(p).commands[1].id;
    adapter.edit(m, p, { field: `traversal-${loopId}`, value: "each" });
    adapter.edit(m, p, { action: "add-loop-cmd", value: `${loopId}:go_to_mailbox` });
    adapter.edit(m, p, { action: "add-loop-cmd", value: `${loopId}:deliver` });
    assert.equal(Ev.fingerprint(m), initialFp, "draft edits must never mutate Ev.fingerprint(m)");

    const mReordered = JSON.parse(JSON.stringify(m));
    mReordered.lessonInputs.orders = [...m.lessonInputs.orders].reverse();
    mReordered.town.mailboxes[0].address = "换名坊";
    assert.notEqual(Ev.fingerprint(mReordered), initialFp, "changing town.mailboxes must change fingerprint");

    const mLessLetter = JSON.parse(JSON.stringify(m));
    mLessLetter.town.inventory.letter -= 1;
    assert.notEqual(Ev.fingerprint(mLessLetter), initialFp, "changing town.inventory.letter must change fingerprint");
  }

  // 3. Full-island layout, WorldRules & TownRules, prop aesthetics, zero auto-shrub collision & 3D check
  const variantTargets = [
    { phase: "guided", variant: 0, orders: ["面包店", "风车坊", "农庄"], bridgeAxis: "x" },
    { phase: "challenge", variant: 0, orders: ["风车坊", "农庄", "面包店"], bridgeAxis: "x" },
    { phase: "challenge", variant: 1, orders: ["农庄", "花果铺", "面包店", "风车坊"], bridgeAxis: "z" },
    { phase: "challenge", variant: 2, orders: ["蓝顶宅", "面包店", "农庄", "风车坊"], bridgeAxis: "x" }
  ];
  const fingerprints = new Set();

  for (const vt of variantTargets) {
    const p = createFreshProgress(ctx, { phase: vt.phase, variant: vt.variant });
    const m = adapter.mission(base, p);
    assert.equal(m.town.diorama, false, `${vt.phase}-${vt.variant} must be full island (!diorama)`);
    assert.equal(m.town.collectibleKind, "letter");
    assert.ok(m.grid[0].length >= 10 && m.grid.length >= 9, "island grid must be at least 10x9");
    assert.deepEqual([...m.lessonInputs.orders], vt.orders);
    assert.equal(m.town.mailboxes.length, vt.orders.length);
    assert.equal(m.town.inventory.letter, vt.orders.length);
    fingerprints.add(Ev.fingerprint(m));

    ctx.CodeQuestWorldRules.validate({ grid: m.grid }, m.terrain);
    ctx.CodeQuestTownRules.validate(m.town, m.grid);

    const bridges = m.worldProps.filter((pr) => pr.kind === "plank-bridge");
    assert.ok(bridges.length >= 1, "must render plank-bridge prop");
    for (const br of bridges) {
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

    for (const mb of m.town.mailboxes) {
      assert.equal(isShrubAutoCell(mb.at.x, mb.at.y), false, `mailbox ${mb.id} at (${mb.at.x},${mb.at.y}) must not collide with auto-shrub`);
      assert.equal(mb.delivered, false, "initial mailbox must start with delivered=false");
    }

    for (const pr of m.worldProps) {
      const { x, y } = pr.at;
      const tile = m.grid[y][x];
      if (pr.kind !== "plank-bridge" && pr.kind !== "canal") {
        assert.equal(tile, "g", `${pr.kind} at (${x},${y}) should sit on grass tile`);
        assert.equal(isShrubAutoCell(x, y), false, `${pr.kind} at (${x},${y}) must not collide with auto-shrub`);
        assert.equal(pr.facing, "E", `${pr.kind} must use +Z facing ("E")`);
      }
    }

    const sceneInitial = render3DAndInspect(ctx, m);
    assert.equal(sceneInitial.warnings.length, 0, "3D initial render warnings must be 0");
    assert.ok(sceneInitial.stats.meshes < 1500, `mesh count ${sceneInitial.stats.meshes} must be < 1500`);
    assert.equal(sceneInitial.stats.props.mailbox, m.town.mailboxes.length, "3D scene must mount all mailboxes");
    assert.equal(sceneInitial.roles.letterCollectibles, 1, "3D scene must mount 1 letter collectible");
    assert.ok((sceneInitial.stats.props["plank-bridge"] || 0) >= 1, "3D scene must mount plank-bridge");
    assert.ok((sceneInitial.stats.props.canal || 0) >= 1, "3D scene must mount canal");
    assert.ok((sceneInitial.stats.props.bakery || 0) >= 1, "3D scene must mount bakery");
    assert.ok((sceneInitial.stats.props.windmill || 0) >= 1, "3D scene must mount windmill");
    assert.equal(sceneInitial.roles.raisedFlags, 0, "initial 3D mailboxes must have flags lowered");
    assert.equal(sceneInitial.roles.envelopes, 0, "initial 3D mailboxes must not show envelopes");
  }
  assert.equal(fingerprints.size, 4, "all 4 variants must have distinct fingerprints");

  // 4. Guided + Challenge 0..2 Mastery, Live UI Order Card Trace, 3D Post-Deliver Flags & Alternative Solution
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
      assert.equal(attempt.fixtureResults.find((f) => f.key === "rotated").ok, true);
      assert.equal(attempt.fixtureResults.find((f) => f.key === "empty").ok, true);
      assert.deepEqual([...attempt.listEvidence.orders], vt.orders);
      assert.deepEqual([...attempt.listEvidence.deliveredAddresses], vt.orders);
      assert.equal(attempt.listEvidence.atReturnPad, true);

      // Verify live trace highlights current index on orders list cards during playback
      const midDeliverIdx = exec.events.findIndex((e) => e.type === "town-deliver" && !e.failure);
      assert.ok(midDeliverIdx > 0, "must emit town-deliver playback events");
      const midEv = exec.events[midDeliverIdx];
      const liveHtml = ui.render(m, p, {
        playback: {
          playing: true,
          index: midDeliverIdx,
          total: exec.events.length,
          execution: exec,
          event: midEv
        }
      });
      assert.ok(liveHtml.includes("is-current"), "live playback render must highlight current order card (is-current)");
      assert.ok(liveHtml.includes("is-done"), "live playback render must mark delivered order card (is-done)");
      assert.ok(liveHtml.includes("<svg"), "UI must render SVG minimap");
      assert.ok(liveHtml.includes("按序送达"), "UI delivery table must render post-run status");

      // Verify post-delivery 3D scene flips mailbox red flag up + envelope + gold sparkle star
      const lastDeliverEv = [...exec.events].reverse().find((e) => e.type === "town-deliver" && !e.failure);
      assert.ok(lastDeliverEv, "must have final town-deliver event");
      const sceneDelivered = render3DAndInspect(ctx, m, null, lastDeliverEv);
      assert.equal(sceneDelivered.warnings.length, 0, "post-deliver 3D render warnings must be 0");
      assert.ok(sceneDelivered.stats.meshes < 1500);
      assert.equal(sceneDelivered.roles.deliveredMailboxes, vt.orders.length, "all mailboxes must flip delivered=true in 3D");
      assert.equal(sceneDelivered.roles.raisedFlags, vt.orders.length, "all 3D mailbox red flags must raise");
      assert.equal(sceneDelivered.roles.envelopes, vt.orders.length, "all 3D mailboxes must show peeking envelope");
      assert.equal(sceneDelivered.roles.sparkles, vt.orders.length, "all 3D mailboxes must show gold sparkle star");
    }
    assert.equal(p.guidedComplete, true);
    assert.equal(p.mastered, true, "solving guided + unassisted challenge must unlock mastery");

    // Alternative valid solution: index-based loop `for i in range(len(orders)):`
    const pAlt = createFreshProgress(ctx, { phase: "challenge", variant: 1 });
    const mAlt = adapter.mission(base, pAlt);
    buildStepsViaEdit(ctx, adapter, mAlt, pAlt, {
      mainSpecs: [
        "move",
        "collect",
        {
          action: "for_orders",
          traversal: "index-zero",
          body: [
            "go_to_mailbox",
            { action: "deliver", arg: "addr" }
          ]
        },
        "return_office"
      ]
    });
    const altRes = await runBuildAndAssess(ctx, adapter, mAlt, pAlt, false);
    assert.equal(altRes.exec.error, null, `index-zero loop must succeed: ${altRes.exec.error}`);
    assert.equal(altRes.attempt.success, true, "for i in range(len(orders)) must achieve full mastery pass");
    assert.ok(altRes.exec.source.includes("for i in range(len(orders)):"));
  }

  // 5. Real Skulpt concept failures (skip-first, skip-last, index-one, hardcoded arg, hardcoded list, missing loop/collect/go_to_mailbox/return, incomplete draft)
  {
    // (a) skip-first: `for addr in orders[1:]:`
    {
      const p = createFreshProgress(ctx, { phase: "guided", variant: 0 });
      const m = adapter.mission(base, p);
      buildStepsViaEdit(ctx, adapter, m, p, {
        mainSpecs: [
          "move",
          "collect",
          {
            action: "for_orders",
            traversal: "skip-first",
            body: ["go_to_mailbox", { action: "deliver", arg: "addr" }]
          },
          "return_office"
        ]
      });
      const { attempt } = await runBuildAndAssess(ctx, adapter, m, p);
      assert.equal(attempt.success, false);
      assert.equal(attempt.errorCode, "skip-first");
      assert.equal(attempt.town.mailboxes[0].delivered, false, "first mailbox must remain undelivered");
    }

    // (b) skip-last: `for addr in orders[:-1]:`
    {
      const p = createFreshProgress(ctx, { phase: "guided", variant: 0 });
      const m = adapter.mission(base, p);
      buildStepsViaEdit(ctx, adapter, m, p, {
        mainSpecs: [
          "move",
          "collect",
          {
            action: "for_orders",
            traversal: "skip-last",
            body: ["go_to_mailbox", { action: "deliver", arg: "addr" }]
          },
          "return_office"
        ]
      });
      const { attempt } = await runBuildAndAssess(ctx, adapter, m, p);
      assert.equal(attempt.success, false);
      assert.equal(attempt.errorCode, "skip-last");
      assert.equal(attempt.town.mailboxes.at(-1).delivered, false, "last mailbox must remain undelivered");
    }

    // (c) index-one: `for i in range(1, len(orders)):`
    {
      const p = createFreshProgress(ctx, { phase: "challenge", variant: 1 });
      const m = adapter.mission(base, p);
      buildStepsViaEdit(ctx, adapter, m, p, {
        mainSpecs: [
          "move",
          "collect",
          {
            action: "for_orders",
            traversal: "index-one",
            body: ["go_to_mailbox", { action: "deliver", arg: "addr" }]
          },
          "return_office"
        ]
      });
      const { attempt } = await runBuildAndAssess(ctx, adapter, m, p);
      assert.equal(attempt.success, false);
      assert.equal(attempt.errorCode, "index-one");
    }

    // (d) Hardcoded address argument `deliver("面包店")` -> matched: false on 风车坊 & 农庄
    {
      const p = createFreshProgress(ctx, { phase: "guided", variant: 0 });
      const m = adapter.mission(base, p);
      buildStepsViaEdit(ctx, adapter, m, p, {
        mainSpecs: [
          "move",
          "collect",
          {
            action: "for_orders",
            traversal: "each",
            body: ["go_to_mailbox", { action: "deliver", arg: "面包店" }]
          },
          "return_office"
        ]
      });
      const { attempt } = await runBuildAndAssess(ctx, adapter, m, p);
      assert.equal(attempt.success, false);
      assert.equal(attempt.errorCode, "wrong-address-arg");
      assert.equal(attempt.town.deliveries[0].matched, true);
      assert.equal(attempt.town.deliveries[1].matched, false);
      assert.equal(attempt.town.deliveries[2].matched, false);
    }

    // (e) Hardcoded fixed literal list `for addr in ["面包店", "风车坊", "农庄"]:`
    {
      const p = createFreshProgress(ctx, { phase: "guided", variant: 0 });
      const m = adapter.mission(base, p);
      buildStepsViaEdit(ctx, adapter, m, p, {
        mainSpecs: [
          "move",
          "collect",
          {
            action: "for_orders",
            traversal: "fixed",
            body: ["go_to_mailbox", { action: "deliver", arg: "addr" }]
          },
          "return_office"
        ]
      });
      const { attempt } = await runBuildAndAssess(ctx, adapter, m, p);
      assert.equal(attempt.success, false);
      assert.equal(attempt.errorCode, "hardcoded-order");
      assert.equal(attempt.fixtureResults.find((f) => f.key === "rotated").ok, false);
      assert.equal(attempt.fixtureResults.find((f) => f.key === "empty").ok, false);
    }

    // (f) Returning early without for loop
    {
      const p = createFreshProgress(ctx, { phase: "guided", variant: 0 });
      const m = adapter.mission(base, p);
      buildStepsViaEdit(ctx, adapter, m, p, {
        mainSpecs: ["move", "collect", "return_office"]
      });
      const { attempt } = await runBuildAndAssess(ctx, adapter, m, p);
      assert.equal(attempt.success, false);
      assert.equal(attempt.errorCode, "missed-mailbox");
    }

    // (g) Missing collect()
    {
      const p = createFreshProgress(ctx, { phase: "guided", variant: 0 });
      const m = adapter.mission(base, p);
      buildStepsViaEdit(ctx, adapter, m, p, {
        mainSpecs: [
          {
            action: "for_orders",
            traversal: "each",
            body: ["go_to_mailbox", { action: "deliver", arg: "addr" }]
          },
          "return_office"
        ]
      });
      const { attempt } = await runBuildAndAssess(ctx, adapter, m, p);
      assert.equal(attempt.success, false);
      assert.equal(attempt.errorCode, "missing-collect");
    }

    // (h) Missing go_to_mailbox inside loop -> deliver away from mailbox fails with no-mailbox
    {
      const p = createFreshProgress(ctx, { phase: "guided", variant: 0 });
      const m = adapter.mission(base, p);
      buildStepsViaEdit(ctx, adapter, m, p, {
        mainSpecs: [
          "move",
          "collect",
          {
            action: "for_orders",
            traversal: "each",
            body: [{ action: "deliver", arg: "addr" }]
          },
          "return_office"
        ]
      });
      const { exec, attempt } = await runBuildAndAssess(ctx, adapter, m, p);
      assert.ok(Boolean(exec.error), "calling deliver away from any mailbox must fail");
      assert.equal(attempt.success, false);
    }

    // (i) Missing return_office at end -> delivers all letters in order, yet fails not-returned
    {
      const p = createFreshProgress(ctx, { phase: "guided", variant: 0 });
      const m = adapter.mission(base, p);
      buildStepsViaEdit(ctx, adapter, m, p, {
        mainSpecs: [
          "move",
          "collect",
          {
            action: "for_orders",
            traversal: "each",
            body: ["go_to_mailbox", { action: "deliver", arg: "addr" }]
          }
        ]
      });
      const { attempt } = await runBuildAndAssess(ctx, adapter, m, p);
      assert.equal(attempt.success, false);
      assert.equal(attempt.errorCode, "not-returned");
    }

    // (j) Incomplete fields throw cleanly on run, preview=true remains safe
    {
      const p = createFreshProgress(ctx, { phase: "guided", variant: 0 });
      const m = adapter.mission(base, p);
      const dEmpty = adapter.draft(p);
      assert.ok(adapter.source(m, dEmpty, true).includes("orders ="));
      assert.throws(() => adapter.source(m, dEmpty, false), /指令卡/);

      buildStepsViaEdit(ctx, adapter, m, p, {
        mainSpecs: ["move", "collect", { action: "for_orders", body: [{ action: "deliver" }] }]
      });
      const dIncomplete = adapter.draft(p);
      const previewSrc = adapter.source(m, dIncomplete, true);
      assert.ok(previewSrc.includes("for addr in ?:"));
      assert.ok(previewSrc.includes("deliver(?)"));
      assert.throws(() => adapter.source(m, dIncomplete, false), /遍历方式/);

      buildStepsViaEdit(ctx, adapter, m, p, {
        mainSpecs: ["move", "collect", { action: "for_orders", traversal: "each", body: [{ action: "deliver" }] }]
      });
      assert.throws(() => adapter.source(m, adapter.draft(p), false), /deliver\(\)/);
    }
  }

  // 6. Strong-hint isolation, reload recovery, 1.8-21.* & 1.7-21-* archival, edit() replace/undo & UI XSS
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

    // Reload + retry on same exposed challenge-0 -> still blocked
    let reloaded = Early.profile(JSON.parse(JSON.stringify(p)));
    const mC0Again = adapter.mission(base, reloaded);
    adapter.edit(mC0Again, reloaded, { action: "clear" });
    adapter.reference(mC0Again, reloaded);
    await runBuildAndAssess(ctx, adapter, mC0Again, reloaded, reloaded.assisted);
    assert.equal(reloaded.mastered, false, "exposed variant stays assisted after reload");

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

  // Legacy 1.8-21.* & 1.7-21-* archival (including dataDrafts)
  for (const oldRev of ["1.8-21.3", "1.7-21-evidence"]) {
    const legacy = Early.profile({
      version: Early.version,
      contentRevision: oldRev,
      mastered: true,
      completed: true,
      dataDrafts: { "guided-0": { mode: "legacy" } },
      attempts: [{ id: "legacy-1", contentRevision: oldRev, trace: [] }]
    });
    const mNew = adapter.mission(base, legacy);
    assert.equal(mNew.contentRevision, "2.2-21.1");
    assert.equal(legacy.contentRevision, "2.2-21.1");
    assert.equal(legacy.mastered, false);
    assert.equal(legacy.attempts.length, 0);
    assert.ok(legacy.contentArchives[oldRev], `must archive ${oldRev}`);
    assert.deepEqual(JSON.parse(JSON.stringify(legacy.contentArchives[oldRev].dataDrafts)), { "guided-0": { mode: "legacy" } });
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
      early: { ...m.early, goal: '<img src=x onerror="xss">' },
      lessonInputs: { orders: ['<script>x</script>', "风车坊"] },
      townLessonMeta: { ...m.townLessonMeta, orders: ['<script>x</script>', "风车坊"] }
    };
    const dirtyHtml = ui.render(dirtyM, p);
    const dirtyBuilder = ui.builder(dirtyM, p, { notice: '<b>bad</b>' });
    const dirtyMap = ui.map(dirtyM, null, { label: '<svg/onload=1>' });
    assert.equal(dirtyHtml.includes("<script>"), false);
    assert.equal(dirtyHtml.includes("<img src=x"), false);
    assert.equal(dirtyBuilder.feedback.includes("<b>bad</b>"), false);
    assert.equal(dirtyMap.includes("<svg/onload=1>"), false);
  }

  console.log("lesson-21: all tests passed.");
}

await runAllTests();
