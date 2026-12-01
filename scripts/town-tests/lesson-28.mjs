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
  "systems-lessons.js",
  "systems-lessons-ui.js",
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
  "town-lessons/lesson-28.js",
  "town-lessons/lesson-28-ui.js"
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

function render3DAndInspect(ctx, mission, simObjects = null, event = null) {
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
      relay: null,
      voids,
      walls,
      waters,
      hazards,
      materials,
      [`bea${"cons"}`]: bMap,
      portals: new Map()
    };
    const dirIdx = ["N", "E", "S", "W"].indexOf(mission.startDir);
    const resolvedSim = {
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
      objects: simObjects || {},
      shield: false,
      town: ctx.CodeQuestTownRules.initialState(mission.town)
    };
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
      letterCollectibles: 0,
      sprites: 0
    };
    if (scene && typeof scene.traverse === "function") {
      scene.traverse((node) => {
        if (node?.isSprite) roles.sprites += 1;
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
    return { stats, warnings, scene, roles, spriteTexts };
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

function buildStepsViaEdit(ctx, adapter, m, p, { ownership, chargeTarget, commands = [] }) {
  adapter.edit(m, p, { action: "clear" });
  if (ownership !== undefined) {
    const r = adapter.edit(m, p, { field: "ownership", value: ownership });
    assert.equal(r.notice, "");
  }
  if (chargeTarget !== undefined) {
    const r = adapter.edit(m, p, { field: "chargeTarget", value: chargeTarget });
    assert.equal(r.notice, "");
  }
  for (const spec of commands) {
    const act = typeof spec === "string" ? spec : spec.action;
    const r = adapter.edit(m, p, { action: "add", value: act });
    assert.equal(r.notice, "");
    if (typeof spec === "object" && spec.arg !== undefined) {
      const created = adapter.draft(p).commands.at(-1);
      const rArg = adapter.edit(m, p, { field: `deliverArg-${created.id}`, value: spec.arg });
      assert.equal(rArg.notice, "");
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
    contentRevision: "2.2-28.1",
    phase: "guided",
    variant: 0,
    ...overrides
  });
}

function getBaseMission(ctx) {
  const found = ctx.SignalRunnerCourseData?.missions?.find((item) => item.lessonNo === 28);
  assert.ok(found, "course-data.js must contain lessonNo 28");
  return found;
}

function assertStaticHygiene() {
  const lessonPath = path.join(runtimeRoot, "town-lessons/lesson-28.js");
  const uiPath = path.join(runtimeRoot, "town-lessons/lesson-28-ui.js");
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
  const adapter = ctx.CodeQuestTownLesson28;
  const ui = ctx.CodeQuestTownLesson28UI;
  const Ev = ctx.CodeQuestEvidence;
  const Early = ctx.CodeQuestEarlyLessons;
  const base = getBaseMission(ctx);

  // 1. Registration & mandatory contracts
  assert.ok(adapter, "CodeQuestTownLesson28 must be exported");
  assert.ok(ui, "CodeQuestTownLesson28UI must be exported");
  assert.equal(adapter.revision, "2.2-28.1");
  assert.equal(ctx.CodeQuestStructuredLessons.get(28), adapter);
  assert.equal(ctx.CodeQuestStructuredLessons.getVariant("2.2", 28), adapter);
  assert.equal(ctx.CodeQuestStructuredLessons.forRevision("2.2-28.1"), adapter);
  assert.notEqual(ctx.CodeQuestStructuredLessons.forRevision("1.8-28.2"), adapter);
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
    assert.ok(builderView.palette.includes("data-lesson-action"));

    adapter.edit(m, p, { field: "ownership", value: "separate" });
    adapter.edit(m, p, { field: "chargeTarget", value: "cart_b" });
    adapter.edit(m, p, { action: "add", value: "move_a" });
    adapter.edit(m, p, { action: "add", value: "deliver_a" });
    assert.equal(Ev.fingerprint(m), initialFp, "draft edits must never mutate Ev.fingerprint(m)");

    const mMutEnergy = JSON.parse(JSON.stringify(m));
    mMutEnergy.lessonInputs.depotB.energy = 3;
    assert.notEqual(Ev.fingerprint(mMutEnergy), initialFp, "mutating depotB energy must change fingerprint");

    const mMutBox = JSON.parse(JSON.stringify(m));
    mMutBox.town.mailboxes[0].address = "新西港";
    assert.notEqual(Ev.fingerprint(mMutBox), initialFp, "mutating town.mailboxes must change fingerprint");
  }

  // 3. Full-island Twin-Depot layout, WorldRules & TownRules, prop placement, zero auto-shrub collision & 3D check
  const variantTargets = [
    { phase: "guided", variant: 0, bridgeAxis: "x", dirA: "E", dirB: "W" },
    { phase: "challenge", variant: 0, bridgeAxis: "x", dirA: "S", dirB: "N" },
    { phase: "challenge", variant: 1, bridgeAxis: "z", dirA: "W", dirB: "E" },
    { phase: "challenge", variant: 2, bridgeAxis: "x", dirA: "N", dirB: "E" }
  ];
  const fingerprints = new Set();

  for (const vt of variantTargets) {
    const p = createFreshProgress(ctx, { phase: vt.phase, variant: vt.variant });
    const m = adapter.mission(base, p);
    const meta = m.townLessonMeta;
    assert.equal(m.town.diorama, false, `${vt.phase}-${vt.variant} must be full island (!diorama)`);
    assert.equal(m.town.collectibleKind, "letter");
    assert.ok(m.grid[0].length >= 12 && m.grid.length >= 9, "island grid must be at least 12x9");
    assert.equal(meta.depotA.dir, vt.dirA);
    assert.equal(meta.depotB.dir, vt.dirB);
    assert.notEqual(meta.depotA.energy, meta.depotB.energy, "cart_a and cart_b must start with distinct energy");
    assert.notEqual(meta.depotA.cargo, meta.depotB.cargo, "cart_a and cart_b must start with distinct cargo");
    assert.notEqual(meta.depotA.dir, meta.depotB.dir, "cart_a and cart_b must start with distinct direction");
    assert.equal(m.town.mailboxes.length, 2);
    fingerprints.add(Ev.fingerprint(m));

    ctx.CodeQuestWorldRules.validate({ grid: m.grid }, m.terrain);
    ctx.CodeQuestTownRules.validate(m.town, m.grid);

    const bridges = meta.bridges || [];
    assert.ok(bridges.length >= 1);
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
      assert.equal(isShrubAutoCell(mb.at.x, mb.at.y), false, `mailbox ${mb.id} must not collide with auto-shrub`);
      assert.equal(m.grid[mb.at.y][mb.at.x], "g", `mailbox ${mb.id} must sit on grass tile`);
    }

    const sData = adapter.scenario(vt.phase, vt.variant);
    for (const pr of sData.props) {
      if (pr.kind !== "plank-bridge" && pr.kind !== "canal") {
        assert.equal(m.grid[pr.at.y][pr.at.x], "g", `${pr.kind} at (${pr.at.x},${pr.at.y}) must sit on grass`);
        assert.equal(isShrubAutoCell(pr.at.x, pr.at.y), false, `${pr.kind} at (${pr.at.x},${pr.at.y}) must not collide with auto-shrub`);
        assert.equal(pr.facing, "E", `${pr.kind} must use +Z facing ("E")`);
      }
    }

    // 3D initial scene with both independent carts mounted
    const initialObjects = {
      cart_a: { name: "cart_a", x: meta.depotA.start.x, y: meta.depotA.start.y, directionName: meta.depotA.dir },
      cart_b: { name: "cart_b", x: meta.depotB.start.x, y: meta.depotB.start.y, directionName: meta.depotB.dir }
    };
    const sceneInitial = render3DAndInspect(ctx, m, initialObjects);
    assert.equal(sceneInitial.warnings.length, 0, "3D initial render warnings must be 0");
    assert.ok(sceneInitial.stats.meshes < 1500, `mesh count ${sceneInitial.stats.meshes} must be < 1500`);
    assert.equal(sceneInitial.stats.props.mailbox, 2);
    assert.equal(sceneInitial.roles.letterCollectibles, 2);
    assert.ok((sceneInitial.stats.props["plank-bridge"] || 0) >= 1);
    assert.ok((sceneInitial.stats.props.canal || 0) >= 1);
    assert.ok((sceneInitial.stats.props.bakery || 0) >= 1);
    assert.ok((sceneInitial.stats.props.windmill || 0) >= 1);
    assert.ok(sceneInitial.spriteTexts.includes("cart_a"), "3D scene must label cart_a");
    assert.ok(sceneInitial.spriteTexts.includes("cart_b"), "3D scene must label cart_b");
    assert.equal(sceneInitial.roles.raisedFlags, 0);
  }
  assert.equal(fingerprints.size, 4, "all 4 variants must have distinct fingerprints");

  // 4. Guided + Challenge 0..2 Mastery, Live UI Instance Inspector, 3D Multi-Object Playback & Alternative Solutions
  {
    const p = createFreshProgress(ctx);
    for (const vt of variantTargets) {
      p.phase = vt.phase;
      p.variant = vt.variant;
      const m = adapter.mission(base, p);
      const meta = m.townLessonMeta;
      adapter.reference(m, p);
      const { exec, attempt } = await runBuildAndAssess(ctx, adapter, m, p, false);

      assert.equal(exec.error, null, `${vt.phase}-${vt.variant} reference must succeed: ${exec.error}`);
      assert.equal(attempt.worldSuccess, true);
      assert.equal(attempt.conceptSuccess, true);
      assert.equal(attempt.success, true);

      const { cart_a: objA, cart_b: objB } = attempt.objects;
      assert.ok(objA && objB, "both independent cart instances must exist");
      assert.deepEqual([objA.x, objA.y], [meta.depotA.dropAt.x, meta.depotA.dropAt.y]);
      assert.deepEqual([objB.x, objB.y], [meta.depotB.dropAt.x, meta.depotB.dropAt.y]);
      assert.equal(objA.directionName, meta.depotA.dir);
      assert.equal(objB.directionName, meta.depotB.dir);
      assert.equal(objA.cargo, meta.depotA.cargo + 1);
      assert.equal(objB.cargo, meta.depotB.cargo + 1);
      assert.equal(objA.energy, meta.depotA.energy - meta.depotA.steps);
      assert.equal(objB.energy, meta.depotB.energy + meta.rechargeAmount - meta.depotB.steps);
      assert.equal(attempt.town.mailboxes.every((mb) => mb.delivered), true);

      // UI Inspector & SVG minimap check during mid-playback and post-run
      const midEvIdx = exec.events.findIndex((e) => e.type === "town-deliver");
      assert.ok(midEvIdx > 0);
      const liveHtml = ui.render(m, p, {
        playback: {
          playing: true,
          index: midEvIdx,
          total: exec.events.length,
          execution: exec,
          event: exec.events[midEvIdx]
        }
      });
      assert.ok(liveHtml.includes('data-instance-card="cart_a"'));
      assert.ok(liveHtml.includes('data-instance-card="cart_b"'));
      assert.ok(liveHtml.includes("<svg"));

      // 3D post-run multi-object scene
      const lastEv = exec.events.at(-1);
      const sceneDone = render3DAndInspect(ctx, m, null, lastEv);
      assert.equal(sceneDone.warnings.length, 0);
      assert.ok(sceneDone.stats.meshes < 1500);
      assert.equal(sceneDone.roles.deliveredMailboxes, 2);
      assert.equal(sceneDone.roles.raisedFlags, 2);
      assert.equal(sceneDone.roles.envelopes, 2);
      assert.equal(sceneDone.roles.sparkles, 2);
      assert.ok(sceneDone.spriteTexts.includes("cart_a"));
      assert.ok(sceneDone.spriteTexts.includes("cart_b"));
    }
    assert.equal(p.guidedComplete, true);
    assert.equal(p.mastered, true, "solving guided + unassisted challenge must unlock mastery");

    // Alternative valid solution: cart_b runs FIRST (with chargeTarget="both"), then cart_a
    const pAlt = createFreshProgress(ctx, { phase: "challenge", variant: 0 });
    const mAlt = adapter.mission(base, pAlt);
    buildStepsViaEdit(ctx, adapter, mAlt, pAlt, {
      ownership: "separate",
      chargeTarget: "both",
      commands: [
        "recharge",
        "move_b", "move_b", "collect_b", "move_b", "move_b", "deliver_b",
        "move_a", "collect_a", "move_a", "move_a", "move_a", "deliver_a",
        "finish"
      ]
    });
    const altRes = await runBuildAndAssess(ctx, adapter, mAlt, pAlt, false);
    assert.equal(altRes.exec.error, null, `alternative order + charge both must succeed: ${altRes.exec.error}`);
    assert.equal(altRes.attempt.success, true);
    assert.equal(altRes.attempt.objects.cart_a.energy, mAlt.townLessonMeta.depotA.energy + mAlt.townLessonMeta.rechargeAmount - mAlt.townLessonMeta.depotA.steps);
    assert.equal(altRes.attempt.objects.cart_b.energy, mAlt.townLessonMeta.depotB.energy + mAlt.townLessonMeta.rechargeAmount - mAlt.townLessonMeta.depotB.steps);
  }

  // 5. Real Skulpt Misconceptions & Error Cases
  {
    // (a) cart_b = cart_a aliasing with chargeTarget="cart_a" -> mutates cart_a twice, drains/crashes cart_a, leaves Depot B stationary & undelivered
    {
      const p = createFreshProgress(ctx, { phase: "guided", variant: 0 });
      const m = adapter.mission(base, p);
      const s = adapter.scenario("guided", 0);
      buildStepsViaEdit(ctx, adapter, m, p, {
        ownership: "alias",
        chargeTarget: "cart_b",
        commands: s.referenceCommands
      });
      const { exec, attempt } = await runBuildAndAssess(ctx, adapter, m, p);
      assert.ok(Boolean(exec.error), "cart_b = cart_a aliasing must crash in real Skulpt execution");
      assert.equal(attempt.success, false);
      assert.equal(attempt.errorCode, "alias-shared-state");
      assert.equal(attempt.objects.cart_b, null, "cart_b must never exist as an independent object");
      assert.ok(attempt.objects.cart_a.actions.filter((x) => x === "move").length > s.depotA.steps, "cart_a must be mutated twice (overshooting Depot A)");
      assert.equal(attempt.town.mailboxes[1].delivered, false, "East Depot mailbox M2 must remain undelivered");
      assert.equal(attempt.evidence.collectedKeys.includes(`${s.depotB.pickupAt.x},${s.depotB.pickupAt.y}`), false);
    }

    // (b) cart_b = cart_a aliasing without charging -> drains cart_a to 0 & hits low-energy after overshooting
    {
      const p = createFreshProgress(ctx, { phase: "guided", variant: 0 });
      const m = adapter.mission(base, p);
      const s = adapter.scenario("guided", 0);
      buildStepsViaEdit(ctx, adapter, m, p, {
        ownership: "alias",
        chargeTarget: "none",
        commands: s.referenceCommands
      });
      const { exec, attempt } = await runBuildAndAssess(ctx, adapter, m, p);
      assert.ok(Boolean(exec.error));
      assert.equal(attempt.success, false);
      assert.equal(attempt.errorCode, "alias-shared-state");
      assert.equal(attempt.objects.cart_a.energy, 0);
      assert.equal(attempt.objects.cart_b, null);
      assert.equal(attempt.town.mailboxes[1].delivered, false);
    }

    // (c) Recharging only cart_a (`chargeTarget: "cart_a"`) -> cart_b runs out of energy mid-route (`low-energy`)
    {
      const p = createFreshProgress(ctx, { phase: "challenge", variant: 0 });
      const m = adapter.mission(base, p);
      const s = adapter.scenario("challenge", 0);
      buildStepsViaEdit(ctx, adapter, m, p, {
        ownership: "separate",
        chargeTarget: "cart_a",
        commands: s.referenceCommands
      });
      const { exec, attempt } = await runBuildAndAssess(ctx, adapter, m, p);
      assert.ok(Boolean(exec.error), "single-cart recharge on cart_a must trigger real Skulpt low-energy error");
      assert.match(exec.error, /能量耗尽|low-energy/);
      assert.equal(attempt.success, false);
      assert.equal(attempt.errorCode, "low-energy");
      assert.equal(attempt.objects.cart_a.energy, s.depotA.energy + s.rechargeAmount - s.depotA.steps);
      assert.equal(attempt.objects.cart_b.energy, 0, "cart_b energy must hit 0 mid-route");
      assert.notDeepEqual([attempt.objects.cart_b.x, attempt.objects.cart_b.y], [s.depotB.dropAt.x, s.depotB.dropAt.y]);
      assert.equal(attempt.town.mailboxes[0].delivered, true);
      assert.equal(attempt.town.mailboxes[1].delivered, false);
    }

    // (d) No recharge at all (`chargeTarget: "none"`) -> cart_b also hits low-energy mid-route
    {
      const p = createFreshProgress(ctx, { phase: "guided", variant: 0 });
      const m = adapter.mission(base, p);
      const s = adapter.scenario("guided", 0);
      buildStepsViaEdit(ctx, adapter, m, p, {
        ownership: "separate",
        chargeTarget: "none",
        commands: s.referenceCommands
      });
      const { exec, attempt } = await runBuildAndAssess(ctx, adapter, m, p);
      assert.ok(Boolean(exec.error));
      assert.equal(attempt.success, false);
      assert.equal(attempt.errorCode, "low-energy");
    }

    // (e) Wrong delivery mailbox target (`deliverArg` mismatch)
    {
      const p = createFreshProgress(ctx, { phase: "guided", variant: 0 });
      const m = adapter.mission(base, p);
      const s = adapter.scenario("guided", 0);
      const wrongCommands = s.referenceCommands.map((act) => (
        act === "deliver_a" ? { action: "deliver_a", arg: s.depotB.address } : act
      ));
      buildStepsViaEdit(ctx, adapter, m, p, {
        ownership: "separate",
        chargeTarget: "cart_b",
        commands: wrongCommands
      });
      const { exec, attempt } = await runBuildAndAssess(ctx, adapter, m, p);
      assert.equal(exec.error, null);
      assert.equal(attempt.success, false);
      assert.equal(attempt.errorCode, "wrong-address");
    }

    // (f) Missing finish_mission()
    {
      const p = createFreshProgress(ctx, { phase: "guided", variant: 0 });
      const m = adapter.mission(base, p);
      const s = adapter.scenario("guided", 0);
      buildStepsViaEdit(ctx, adapter, m, p, {
        ownership: "separate",
        chargeTarget: "cart_b",
        commands: s.referenceCommands.filter((act) => act !== "finish")
      });
      const { attempt } = await runBuildAndAssess(ctx, adapter, m, p);
      assert.equal(attempt.success, false);
      assert.equal(attempt.errorCode, "missing-finish");
    }

    // (g) Incomplete config throws cleanly on run, preview=true stays safe
    {
      const p = createFreshProgress(ctx, { phase: "guided", variant: 0 });
      const m = adapter.mission(base, p);
      const dEmpty = adapter.draft(p);
      assert.ok(adapter.source(m, dEmpty, true).includes("cart_b = ?"));
      assert.throws(() => adapter.source(m, dEmpty, false), /指令卡/);

      buildStepsViaEdit(ctx, adapter, m, p, { commands: ["recharge"] });
      assert.ok(adapter.source(m, adapter.draft(p), true).includes("?.recharge"));
      assert.throws(() => adapter.source(m, adapter.draft(p), false), /实例创建方式/);
    }
  }

  // 6. Strong-hint isolation, reload recovery, 1.8-28.* archival, edit() replace/undo & UI XSS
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

    let reloaded = Early.profile(JSON.parse(JSON.stringify(p)));
    const mC0Again = adapter.mission(base, reloaded);
    adapter.edit(mC0Again, reloaded, { action: "clear" });
    adapter.reference(mC0Again, reloaded);
    await runBuildAndAssess(ctx, adapter, mC0Again, reloaded, reloaded.assisted);
    assert.equal(reloaded.mastered, false, "exposed variant stays assisted after reload");

    reloaded.phase = "challenge";
    reloaded.variant = 2;
    const mC2 = adapter.mission(base, reloaded);
    assert.equal(reloaded.assisted, false);
    adapter.reference(mC2, reloaded);
    await runBuildAndAssess(ctx, adapter, mC2, reloaded, reloaded.assisted);
    assert.equal(reloaded.mastered, true, "unassisted challenge-2 after reload grants mastery");

    const persisted = Early.profile(JSON.parse(JSON.stringify(reloaded)));
    adapter.reconcile(persisted);
    assert.equal(persisted.mastered, true);
    assert.ok(persisted.attempts.length >= 1);
    assert.equal(Array.isArray(persisted.attempts.at(-1).trace), true);
  }

  // Legacy 1.8-28.* archival (including systemDrafts)
  for (const oldRev of ["1.8-28.2", "1.8-28.1"]) {
    const legacy = Early.profile({
      version: Early.version,
      contentRevision: oldRev,
      mastered: true,
      completed: true,
      systemDrafts: { "28-guided-0": { fields: { ownership: "independent" } } },
      attempts: [{ id: "legacy-28", contentRevision: oldRev, trace: [] }]
    });
    const mNew = adapter.mission(base, legacy);
    assert.equal(mNew.contentRevision, "2.2-28.1");
    assert.equal(legacy.contentRevision, "2.2-28.1");
    assert.equal(legacy.mastered, false);
    assert.equal(legacy.attempts.length, 0);
    assert.ok(legacy.contentArchives[oldRev], `must archive ${oldRev}`);
    assert.deepEqual(JSON.parse(JSON.stringify(legacy.contentArchives[oldRev].systemDrafts)), {
      "28-guided-0": { fields: { ownership: "independent" } }
    });
  }

  // edit() replace/undo/limits + UI XSS escaping
  {
    const p = createFreshProgress(ctx, { phase: "guided", variant: 0 });
    const m = adapter.mission(base, p);
    adapter.edit(m, p, { action: "add", value: "move_a" });
    const firstId = adapter.draft(p).commands[0].id;
    adapter.edit(m, p, { action: "select", value: String(firstId) });
    adapter.edit(m, p, { action: "add", value: "collect_a" });
    assert.equal(adapter.draft(p).commands[0].action, "collect_a");
    adapter.edit(m, p, { action: "undo" });
    assert.equal(adapter.draft(p).commands[0].action, "move_a");

    const dirtyM = {
      ...m,
      townVariantTitle: '<script>alert("xss")</script>',
      early: { ...m.early, goal: '<img src=x onerror="xss">' },
      townLessonMeta: {
        ...m.townLessonMeta,
        depotA: { ...m.townLessonMeta.depotA, label: '<script>a</script>', address: '<svg/onload=1>' },
        depotB: { ...m.townLessonMeta.depotB, label: '<b>b</b>', address: '<img src=y>' }
      }
    };
    const dirtyHtml = ui.render(dirtyM, p);
    const dirtyBuilder = ui.builder(dirtyM, p, { notice: '<b>bad</b>' });
    const dirtyMap = ui.map(dirtyM, null, null);
    assert.equal(dirtyHtml.includes("<script>"), false);
    assert.equal(dirtyHtml.includes("<img src=x"), false);
    assert.equal(dirtyHtml.includes("<svg/onload=1>"), false);
    assert.equal(dirtyBuilder.feedback.includes("<b>bad</b>"), false);
    assert.equal(dirtyMap.includes("<script>"), false);
  }

  console.log("lesson-28: all tests passed.");
}

await runAllTests();
