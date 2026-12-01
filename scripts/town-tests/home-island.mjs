import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import vm from "node:vm";

const root = new URL("../../", import.meta.url);
const read = (path) => readFile(new URL(path, root), "utf8");

function makeContext(extra = {}) {
  const ctx = {
    clearInterval,
    clearTimeout,
    console,
    Map,
    WeakMap,
    performance,
    Set,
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

function createMockThree(stats) {
  function Vec3(x = 0, y = 0, z = 0) {
    return {
      x, y, z,
      set(nx, ny, nz) { this.x = nx; this.y = ny; this.z = nz; return this; },
      setScalar(s) { this.x = s; this.y = s; this.z = s; return this; },
      setY(ny) { this.y = ny; return this; },
      normalize() { return this; }
    };
  }
  class MockNode {
    constructor() {
      this.children = [];
      this.position = Vec3();
      this.rotation = Vec3();
      this.scale = Vec3(1, 1, 1);
      this.userData = {};
      this.visible = true;
    }
    add(child) {
      if (child) {
        child.parent = this;
        this.children.push(child);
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
      this.disposed = false;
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
    dispose() {
      if (!this.disposed) {
        this.disposed = true;
        stats.geometriesDisposed += 1;
      }
    }
  }
  class MockMaterial {
    constructor(opts = {}) {
      stats.materialsCreated += 1;
      this.opts = opts;
      this.color = opts.color;
      this.disposed = false;
    }
    dispose() {
      if (!this.disposed) {
        this.disposed = true;
        stats.materialsDisposed += 1;
      }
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
      constructor() {
        stats.renderersCreated += 1;
        this.shadowMap = {};
        this.disposed = false;
        this.contextLost = false;
      }
      setPixelRatio() {}
      setClearColor() {}
      setSize() {}
      render() { stats.renders += 1; }
      dispose() {
        if (!this.disposed) {
          this.disposed = true;
          stats.renderersDisposed += 1;
        }
      }
      forceContextLoss() {
        this.contextLost = true;
      }
    },
    PCFSoftShadowMap: 1,
    SRGBColorSpace: 1,
    RepeatWrapping: 1,
    DoubleSide: 2,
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
        this.material = mat;
      }
    },
    SpriteMaterial: class extends MockMaterial {},
    MeshStandardMaterial: class extends MockMaterial {},
    MeshPhysicalMaterial: class extends MockMaterial {},
    MeshBasicMaterial: class extends MockMaterial {},
    BoxGeometry: class extends MockGeo { constructor() { super("Box"); } },
    CylinderGeometry: class extends MockGeo { constructor() { super("Cylinder"); } },
    CircleGeometry: class extends MockGeo { constructor() { super("Circle"); } },
    SphereGeometry: class extends MockGeo { constructor() { super("Sphere"); } },
    ConeGeometry: class extends MockGeo { constructor() { super("Cone"); } },
    OctahedronGeometry: class extends MockGeo { constructor() { super("Octahedron"); } },
    DodecahedronGeometry: class extends MockGeo { constructor() { super("Dodecahedron"); } },
    IcosahedronGeometry: class extends MockGeo { constructor() { super("Icosahedron"); } },
    TorusGeometry: class extends MockGeo { constructor() { super("Torus"); } },
    ExtrudeGeometry: class extends MockGeo { constructor() { super("Extrude"); } },
    Shape: MockShape,
    PerspectiveCamera: class {
      constructor() {
        this.position = Vec3();
        this.aspect = 1;
      }
      lookAt() {}
      updateProjectionMatrix() {}
    },
    HemisphereLight: class extends MockNode {},
    DirectionalLight: class extends MockNode {},
    Vector2: class { constructor(x = 0, y = 0) { this.x = x; this.y = y; } },
    Raycaster: class {
      setFromCamera() {}
      intersectObjects() { return []; }
    }
  };
}

function makeMockDom() {
  class MockElement {
    constructor(id = "") {
      this.id = id;
      this.dataset = {};
      this.textContent = "";
      this.clientWidth = 760;
      this.clientHeight = 440;
      this.width = 760;
      this.height = 440;
      this._html = "";
      this.listeners = new Map();
      this._classes = new Set();
      this.classList = {
        add: (c) => this._classes.add(c),
        remove: (c) => this._classes.delete(c),
        contains: (c) => this._classes.has(c)
      };
    }
    set innerHTML(val) {
      this._html = String(val);
    }
    get innerHTML() {
      return this._html;
    }
    addEventListener(type, fn) {
      if (!this.listeners.has(type)) this.listeners.set(type, new Set());
      this.listeners.get(type).add(fn);
    }
    removeEventListener(type, fn) {
      this.listeners.get(type)?.delete(fn);
    }
    dispatch(type, event) {
      for (const fn of this.listeners.get(type) || []) fn(event);
    }
    getBoundingClientRect() {
      return { left: 0, top: 0, width: 760, height: 440 };
    }
  }

  const section = new MockElement("homeIslandSection");
  const readout = new MockElement("homeIslandReadout");
  const readoutText = new MockElement("homeIslandReadoutText");
  const readoutSub = new MockElement("homeIslandReadoutSub");
  const canvas = new MockElement("homeIslandCanvas");
  const container = new MockElement("homeIslandMount");

  const lookup = (selector) => {
    if (selector === "#homeIslandSection") return section;
    if (selector === "#homeIslandReadout") return readout;
    if (selector === "#homeIslandReadoutText") return readoutText;
    if (selector === "#homeIslandReadoutSub") return readoutSub;
    if (selector === "#homeIslandCanvas") return canvas;
    return null;
  };
  container.querySelector = lookup;
  section.querySelector = lookup;

  return { container, section, readout, readoutText, readoutSub, canvas };
}

function makeMasteredProfile(ctx, no) {
  const adapter = ctx.CodeQuestStructuredLessons.get(no);
  assert.ok(adapter, `lesson ${no} should have an active adapter`);
  const rev = adapter.revision;
  return {
    version: 7,
    contentRevision: rev,
    completed: true,
    guidedComplete: true,
    mastered: false, // Intentionally false as returned by earlyProfile(saved) on reload!
    semanticExposures: {},
    guidedEvidence: {
      id: `g-${no}`,
      contentRevision: rev,
      fingerprint: `fp-g-${no}`,
      ruleVersion: "rv-1",
      success: true,
      assisted: false,
      at: "2026-11-26T10:00:00.000Z"
    },
    transferEvidence: {
      [`fp-t-${no}`]: {
        id: `t-${no}`,
        contentRevision: rev,
        fingerprint: `fp-t-${no}`,
        ruleVersion: "rv-1",
        phase: "challenge",
        independent: true,
        success: true,
        assisted: false,
        at: "2026-11-26T10:05:00.000Z"
      }
    }
  };
}

// 1. Load full course runtime & all world-props in a VM context
const propFiles = (await readdir(new URL("../../signal-runner-node/world-props/", import.meta.url)))
  .filter((name) => name.endsWith(".js") && name !== "registry.js")
  .sort()
  .map((name) => `signal-runner-node/world-props/${name}`);

const townActionFiles = (await readdir(new URL("../../signal-runner-node/town-actions/", import.meta.url)))
  .filter((name) => name.endsWith(".js") && name !== "registry.js")
  .sort()
  .map((name) => `signal-runner-node/town-actions/${name}`);

const townLessonFiles = (await readdir(new URL("../../signal-runner-node/town-lessons/", import.meta.url)))
  .filter((name) => name.endsWith(".js") && !name.endsWith("-ui.js"))
  .sort()
  .map((name) => `signal-runner-node/town-lessons/${name}`);

const ctx = makeContext({ location: { search: "" } });
await loadScripts(ctx, [
  "signal-runner-node/world-props/registry.js",
  ...propFiles,
  "signal-runner-node/world-rules.js",
  "signal-runner-node/learning-evidence.js",
  "signal-runner-node/structured-lessons.js",
  "signal-runner-node/town-rules.js",
  "signal-runner-node/town-actions/registry.js",
  ...townActionFiles,
  "signal-runner-node/foundation-lessons.js",
  "signal-runner-node/navigation-lessons.js",
  "signal-runner-node/progressive-lessons.js",
  "signal-runner-node/advanced-lessons.js",
  "signal-runner-node/data-lessons.js",
  "signal-runner-node/systems-lessons.js",
  "signal-runner-node/collaboration-lessons.js",
  "signal-runner-node/algorithm-lessons.js",
  "signal-runner-node/state-lesson.js",
  "signal-runner-node/parameter-lesson.js",
  ...townLessonFiles,
  "signal-runner-node/early-lessons.js",
  "signal-runner-node/home-island.js"
]);

const HomeIsland = ctx.CodeQuestHomeIsland;
const Props = ctx.CodeQuestWorldProps;
assert.ok(HomeIsland, "CodeQuestHomeIsland must be exported");

// 2. Verify full 48-lesson + 6-landmark catalog & real registered props
assert.equal(HomeIsland.DISTRICTS.length, 6);
assert.equal(HomeIsland.CATALOG.length, 48);
assert.equal(HomeIsland.LANDMARKS.length, 6);

const registeredKinds = new Set(Props.kinds());
for (const entry of HomeIsland.CATALOG) {
  assert.ok(registeredKinds.has(entry.kind), `Lesson ${entry.no} kind "${entry.kind}" must be registered`);
  assert.notEqual(entry.kind, "field", "legacy field replaced by crop-plot");
  assert.notEqual(entry.kind, "cannon", "legacy cannon replaced by cannon-live");
}
for (const lm of HomeIsland.LANDMARKS) {
  assert.ok(registeredKinds.has(lm.kind), `Landmark ${lm.id} kind "${lm.kind}" must be registered`);
}
assert.equal(HomeIsland.CATALOG.find((c) => c.no === 9).kind, "house");
assert.equal(HomeIsland.CATALOG.find((c) => c.no === 11).kind, "crop-plot");
assert.equal(HomeIsland.CATALOG.find((c) => c.no === 14).kind, "cannon-live");
assert.deepEqual(
  Array.from(HomeIsland.LANDMARKS, (l) => [l.unlockBy, l.kind]),
  [
    [8, "windmill"],
    [16, "bakery"],
    [24, "shop-live"],
    [32, "ferry"],
    [40, "bookshelf"],
    [48, "castle"]
  ]
);

// 3. Empty profile -> all 48 plots & 6 landmarks locked
for (const emptyInput of [null, undefined, {}, new Map(), []]) {
  const emptyLayout = HomeIsland.layout(emptyInput);
  assert.equal(emptyLayout.summary.builtCount, 0);
  assert.equal(emptyLayout.summary.scaffoldingCount, 0);
  assert.equal(emptyLayout.summary.lockedCount, 48);
  assert.equal(emptyLayout.summary.landmarkCount, 0);
  assert.ok(emptyLayout.plots.every((p) => p.status === "locked" && !p.built && p.locked));
  assert.ok(emptyLayout.landmarks.every((l) => l.status === "locked" && !l.built && l.locked));
}

// 4. Partial mastery (using real recalculated evidence + early.profile reload) + scaffolding
{
  const profiles = new Map();
  // Pilot lessons 9, 11, 14 mastered (even when saved through early.profile which zeroes p.mastered!)
  for (const no of [9, 11, 14]) {
    const id = `course-${String(no).padStart(2, "0")}`;
    profiles.set(id, ctx.CodeQuestEarlyLessons.profile(makeMasteredProfile(ctx, no)));
  }
  // Lesson 10 completed / guided only (no independent transfer) -> scaffolding
  profiles.set("course-10", {
    contentRevision: ctx.CodeQuestStructuredLessons.get(10).revision,
    completed: true,
    guidedComplete: true,
    mastered: false
  });
  // Lesson 12 assisted transfer only -> scaffolding
  const rev12 = ctx.CodeQuestStructuredLessons.get(12).revision;
  profiles.set("course-12", {
    contentRevision: rev12,
    completed: true,
    guidedComplete: true,
    mastered: false,
    guidedEvidence: { contentRevision: rev12, success: true, fingerprint: "g12", ruleVersion: "r12" },
    transferEvidence: {
      t12: { contentRevision: rev12, success: true, assisted: true, independent: true, phase: "challenge", fingerprint: "t12", ruleVersion: "r12" }
    }
  });

  const model = HomeIsland.layout(profiles);
  assert.equal(model.summary.builtCount, 3);
  assert.equal(model.summary.scaffoldingCount, 2);
  assert.equal(model.summary.landmarkCount, 0);

  const p9 = model.plots.find((p) => p.no === 9);
  const p10 = model.plots.find((p) => p.no === 10);
  const p11 = model.plots.find((p) => p.no === 11);
  const p12 = model.plots.find((p) => p.no === 12);
  const p14 = model.plots.find((p) => p.no === 14);

  assert.equal(p9.status, "built");
  assert.equal(p9.kind, "house");
  assert.match(p9.readout, /^第 9 课 · .+ · 已掌握$/);

  assert.equal(p11.status, "built");
  assert.equal(p11.kind, "crop-plot");

  assert.equal(p14.status, "built");
  assert.equal(p14.kind, "cannon-live");

  assert.equal(p10.status, "scaffolding");
  assert.equal(p10.hint, "还差独立完成一次");
  assert.match(p10.readout, /^第 10 课 · .+ · 还差独立完成一次$/);

  assert.equal(p12.status, "scaffolding");
  assert.equal(p12.hint, "还差独立完成一次");
}

// 5. Stage capstone mastery unlocks Stage Landmark (and non-capstone lessons 1..7 alone do NOT unlock Landmark 1)
{
  const nonCapstoneProfiles = {};
  for (let no = 1; no <= 7; no += 1) {
    nonCapstoneProfiles[`course-${String(no).padStart(2, "0")}`] = makeMasteredProfile(ctx, no);
  }
  const withoutCapstone = HomeIsland.layout(nonCapstoneProfiles);
  assert.equal(withoutCapstone.summary.builtCount, 7);
  assert.equal(withoutCapstone.districts[0].landmark.status, "locked");
  assert.equal(withoutCapstone.summary.landmarkCount, 0);

  // Now master all 6 capstones: 8, 16, 24, 32, 40, 48
  const capstoneProfiles = {};
  for (const cap of [8, 16, 24, 32, 40, 48]) {
    capstoneProfiles[`course-${String(cap).padStart(2, "0")}`] = makeMasteredProfile(ctx, cap);
  }
  const withCapstones = HomeIsland.layout(capstoneProfiles);
  assert.equal(withCapstones.summary.landmarkCount, 6);
  for (let i = 0; i < 6; i += 1) {
    assert.equal(withCapstones.districts[i].landmark.status, "built");
    assert.equal(withCapstones.districts[i].landmark.built, true);
    assert.match(withCapstones.districts[i].landmark.readout, /已掌握/);
  }
}

// 6. Stale legacy revision mastery MUST NOT unlock
{
  const staleProfiles = {
    "course-01": { contentRevision: "1.8-01.1", mastered: true, completed: true, guidedComplete: true },
    "course-08": { contentRevision: "1.8-08.1", mastered: true, completed: true, guidedComplete: true },
    "course-09": ctx.CodeQuestEarlyLessons.profile({ version: 6, mastered: true, completed: true, guidedComplete: true }),
    "course-14": { mastered: true }, // Missing current contentRevision when adapter requires revision
    "course-33": { contentRevision: "1.9-33.1", mastered: true, completed: true }
  };
  const staleLayout = HomeIsland.layout(staleProfiles);
  assert.equal(staleLayout.summary.builtCount, 0);
  assert.equal(staleLayout.summary.landmarkCount, 0);
  for (const no of [1, 8, 9, 14, 33]) {
    assert.notEqual(staleLayout.plots[no - 1].status, "built", `stale lesson ${no} must not count as built`);
  }
}

// 7. Fallback 6x8 HTML rendering, narrow viewport skip WebGL, hover/focus readout, and XSS escaping
{
  const dom = makeMockDom();
  const stats = { renderersCreated: 0, renderersDisposed: 0, geometriesCreated: 0, geometriesDisposed: 0, materialsCreated: 0, materialsDisposed: 0, renders: 0 };
  const mockThree = createMockThree(stats);
  const profiles = { "course-09": makeMasteredProfile(ctx, 9), "course-10": { contentRevision: ctx.CodeQuestStructuredLessons.get(10).revision, completed: true } };

  const mounted = HomeIsland.mount(dom.container, profiles, {
    THREE: mockThree,
    viewportWidth: 390
  });
  assert.equal(mounted.mode, "fallback");
  assert.equal(stats.renderersCreated, 0, "narrow viewport (<= 640px) skips creating WebGLRenderer");
  assert.equal(dom.section.classList.contains("is-fallback"), true);
  assert.equal((dom.container.innerHTML.match(/data-plot-no="/g) || []).length, 48);
  assert.equal((dom.container.innerHTML.match(/data-landmark-id="/g) || []).length, 6);
  assert.equal((dom.container.innerHTML.match(/class="home-island-district"/g) || []).length, 6);

  // Verify no score/ranking/gacha/streak wording
  assert.doesNotMatch(dom.container.innerHTML, /总分|排名|抽奖|连胜|beacon/i);

  // Hover/focus updates readout
  dom.section.dispatch("focusin", {
    target: {
      closest: () => ({
        dataset: {
          plotNo: "9",
          status: "built",
          readout: "第 9 课 · 盖 3 座一样的小屋 · 已掌握",
          outcome: "按蓝图落成的橙顶小屋"
        }
      })
    }
  });
  assert.equal(dom.readout.dataset.status, "built");
  assert.equal(dom.readoutText.textContent, "第 9 课 · 盖 3 座一样的小屋 · 已掌握");

  // XSS escaping test on layout override
  const xssLayout = HomeIsland.layout(null);
  xssLayout.plots[0].mission = "<script>alert(1)</script>";
  xssLayout.plots[0].readout = '第 1 课 · <img src=x onerror="alert(1)"> · 未掌握';
  xssLayout.districts[0].plots[0] = xssLayout.plots[0];
  const xssHtml = HomeIsland.renderGridHtml(xssLayout);
  assert.doesNotMatch(xssHtml, /<script>alert\(1\)<\/script>/);
  assert.match(xssHtml, /&lt;img src=x onerror=&quot;alert\(1\)&quot;&gt;/);

  HomeIsland.unmount();
}

// 8. Desktop 3D plinth + every prop kind builds non-null + reducedMotion + clean mount/unmount disposal
{
  const stats = { renderersCreated: 0, renderersDisposed: 0, geometriesCreated: 0, geometriesDisposed: 0, materialsCreated: 0, materialsDisposed: 0, renders: 0 };
  const mockThree = createMockThree(stats);
  const allMastered = {};
  for (let no = 1; no <= 48; no += 1) {
    allMastered[`course-${String(no).padStart(2, "0")}`] = makeMasteredProfile(ctx, no);
  }
  const fullLayout = HomeIsland.layout(allMastered);
  assert.equal(fullLayout.summary.builtCount, 48);
  assert.equal(fullLayout.summary.landmarkCount, 6);

  // Verify ALL 48 plots + 6 landmarks build cleanly inside 3D island without throwing or falling back due to null
  // Verify ALL 48 plots + 6 landmarks build non-null directly in 3D via CodeQuestWorldProps.build
  const directAssets = {
    BoxGeometry: mockThree.BoxGeometry,
    SphereGeometry: mockThree.SphereGeometry,
    CylinderGeometry: mockThree.CylinderGeometry
  };
  const directPropCtx = {
    THREE: mockThree,
    materials: {
      wallCream: new mockThree.MeshStandardMaterial(),
      roofOrange: new mockThree.MeshStandardMaterial(),
      roofBlue: new mockThree.MeshStandardMaterial(),
      stone: new mockThree.MeshStandardMaterial(),
      stoneDark: new mockThree.MeshStandardMaterial(),
      wood: new mockThree.MeshStandardMaterial(),
      woodDark: new mockThree.MeshStandardMaterial(),
      cannon: new mockThree.MeshStandardMaterial(),
      cannonDark: new mockThree.MeshStandardMaterial(),
      awning: new mockThree.MeshStandardMaterial(),
      targetFace: new mockThree.MeshStandardMaterial(),
      crate: new mockThree.MeshStandardMaterial(),
      field: new mockThree.MeshStandardMaterial(),
      fieldDark: new mockThree.MeshStandardMaterial(),
      produceGreen: new mockThree.MeshStandardMaterial(),
      produceOrange: new mockThree.MeshStandardMaterial(),
      gold: new mockThree.MeshStandardMaterial(),
      pine: new mockThree.MeshStandardMaterial(),
      pineDark: new mockThree.MeshStandardMaterial(),
      trunk: new mockThree.MeshStandardMaterial(),
      padBase: new mockThree.MeshStandardMaterial()
    },
    geometry: {
      box: new directAssets.BoxGeometry(),
      roof: new directAssets.BoxGeometry(),
      cylinder: new directAssets.CylinderGeometry(),
      disc: new mockThree.CircleGeometry(),
      ball: new directAssets.SphereGeometry(),
      treeTrunk: new directAssets.CylinderGeometry(),
      pineCone: new mockThree.ConeGeometry(),
      gem: new mockThree.OctahedronGeometry()
    },
    part: (g, geo, mat, s = [1, 1, 1], p = [0, 0, 0], r = [0, 0, 0]) => {
      const m = new mockThree.Mesh(geo, mat);
      m.scale.set(...s);
      m.position.set(...p);
      m.rotation.set(...r);
      g.add(m);
      return m;
    },
    addAmbient: () => {},
    spacing: 0.78,
    terrainLift: () => 0,
    headingFor: () => 0
  };
  const directRuntime = { simState: { completed: true, collected: new Set(), town: { plots: [{ state: "seeded" }] } }, mission: { required: 3 } };
  for (const entry of HomeIsland.CATALOG) {
    const built = Props.build(entry.kind, directPropCtx, { ...entry.propOptions, at: { x: 0, y: 0 }, facing: "S" }, directRuntime);
    assert.ok(built, `Direct 3D build for lesson ${entry.no} (${entry.kind}) must return non-null`);
  }
  for (const lm of HomeIsland.LANDMARKS) {
    const built = Props.build(lm.kind, directPropCtx, { ...lm.propOptions, at: { x: 0, y: 0 }, facing: "S" }, directRuntime);
    assert.ok(built, `Direct 3D build for landmark ${lm.id} (${lm.kind}) must return non-null`);
  }

  let rafIdCounter = 1;
  const cancelledRafs = [];
  ctx.requestAnimationFrame = () => rafIdCounter++;
  ctx.cancelAnimationFrame = (id) => cancelledRafs.push(id);
  ctx.addEventListener = () => {};
  ctx.removeEventListener = () => {};

  const dom = makeMockDom();
  const mount1 = HomeIsland.mount(dom.container, allMastered, {
    THREE: mockThree,
    viewportWidth: 1200,
    reducedMotion: true
  });
  assert.equal(mount1.mode, "webgl");
  assert.equal(mount1.reducedMotion, true);
  assert.equal(mount1.island.userData.plotNodes.size, 48);
  assert.equal(mount1.island.userData.landmarkNodes.size, 6);
  assert.equal(mount1.island.rotation.y, 0, "reduced motion pauses idle turntable rotation");
  assert.equal(stats.renderersCreated, 1);

  // Re-mounting (simulating repeated navigation) disposes previous renderer cleanly
  const mount2 = HomeIsland.mount(dom.container, { "course-09": makeMasteredProfile(ctx, 9), "course-10": { contentRevision: ctx.CodeQuestStructuredLessons.get(10).revision, completed: true } }, {
    THREE: mockThree,
    viewportWidth: 1200,
    reducedMotion: false
  });
  assert.equal(mount2.mode, "webgl");
  assert.equal(stats.renderersCreated, 2);
  assert.equal(stats.renderersDisposed, 1);
  assert.ok(mount2.island.userData.ambientUpdaters.length >= 0);
  assert.equal(mount2.island.userData.plotNodes.get(9).userData.status, "built");
  assert.equal(mount2.island.userData.plotNodes.get(10).userData.status, "scaffolding");
  assert.equal(mount2.island.userData.plotNodes.get(1).userData.status, "locked");

  HomeIsland.unmount();
  assert.equal(stats.renderersDisposed, 2, "unmount disposes every WebGLRenderer");
  assert.ok(stats.geometriesDisposed > 0, "unmount disposes geometries");
  assert.ok(stats.materialsDisposed > 0, "unmount disposes materials");
  assert.ok(cancelledRafs.length >= 1, "unmount cancels active requestAnimationFrame");
}

// 9. Static red-line scan (no asset extensions in JS string literals, no beacon, no DOM in world-props/home-island.js, index.html & app.js hooks)
{
  const homeIslandSrc = await read("signal-runner-node/home-island.js");
  const propSrc = await read("signal-runner-node/world-props/home-island.js");
  const indexHtml = await read("signal-runner-node/index.html");
  const appSrc = await read("signal-runner-node/app.js");

  const assetLiteralPattern = /(["'])[^"'\n]*\.(?:js|html|css|png|webp|svg|woff2?)\1/i;
  assert.doesNotMatch(homeIslandSrc, assetLiteralPattern, "home-island.js must not contain local asset extension string literals");
  assert.doesNotMatch(propSrc, assetLiteralPattern, "world-props/home-island.js must not contain local asset extension string literals");
  assert.doesNotMatch(homeIslandSrc, /\bbeacon\b/i, "home-island.js must not mention beacon");
  assert.doesNotMatch(propSrc, /\bbeacon\b/i, "world-props/home-island.js must not mention beacon");
  assert.doesNotMatch(propSrc, /\b(?:document|querySelector|createElement|innerHTML|matchMedia|HTMLElement)\b/, "world-props/home-island.js must have zero DOM access");

  const homeScriptIdx = indexHtml.indexOf('<script src="./home-island.js"></script>');
  const appScriptIdx = indexHtml.indexOf('<script src="./app.js"></script>');
  assert.ok(homeScriptIdx > 0 && appScriptIdx > homeScriptIdx, "index.html loads home-island.js before app.js");
  assert.match(appSrc, /CodeQuestHomeIsland\.mount\(/, "app.js mounts CodeQuestHomeIsland in renderCourseBrowser");
  assert.match(appSrc, /CodeQuestHomeIsland\?\.unmount\?\.\(\)/, "app.js disposes CodeQuestHomeIsland when leaving stages");
}

console.log("Home Island tests passed: 48-lesson catalog, 6 landmarks, read-only evidence gate, 3D plinth & disposal, fallback 6x8 grid, and static guard verified.");
