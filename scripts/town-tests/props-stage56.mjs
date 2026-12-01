import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";

const root = new URL("../../", import.meta.url);
const read = (path) => readFile(new URL(path, root), "utf8");
const plain = (value) => JSON.parse(JSON.stringify(value));

const PROP_FILES = [
  "signal-runner-node/world-props/warehouse-crate.js",
  "signal-runner-node/world-props/bookshelf.js",
  "signal-runner-node/world-props/hedge-maze.js",
  "signal-runner-node/world-props/fire-station.js",
  "signal-runner-node/world-props/ice-cream-truck.js"
];

const PROP_KINDS = [
  "warehouse-crate",
  "bookshelf",
  "hedge-maze",
  "fire-station",
  "ice-cream-truck"
];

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

function collectColors(node) {
  const colors = new Set();
  node.traverse((child) => {
    if (child.isMesh && child.material?.color !== undefined) {
      colors.add(child.material.color);
    }
  });
  return colors;
}

function checkBounds(rootGroup, label) {
  const visit = (node, ox = 0, oy = 0, oz = 0) => {
    const lx = ox + (node === rootGroup ? 0 : node.position.x);
    const ly = oy + (node === rootGroup ? 0 : node.position.y);
    const lz = oz + (node === rootGroup ? 0 : node.position.z);
    if (node.isMesh) {
      assert.ok(Math.abs(lx) <= 0.36, `${label}: x=${lx} exceeds tile bounds`);
      assert.ok(Math.abs(lz) <= 0.36, `${label}: z=${lz} exceeds tile bounds`);
      assert.ok(ly >= -0.06 && ly < 0.72, `${label}: y=${ly} out of vertical bounds`);
    }
    for (const child of node.children || []) {
      visit(child, lx, ly, lz);
    }
  };
  visit(rootGroup);
}

// ---------------------------------------------------------------------------
// 1. Static source guard: no asset-extension literals, no forbidden term, no DOM, WeakMap cache
// ---------------------------------------------------------------------------
{
  const forbiddenTerm = new RegExp(`\\b${"bea"}${"con"}\\b`, "i");
  const assetLiteralPattern = /\.(?:css|html|ico|js|png|webp|svg|jpg|jpeg|gif|woff|woff2)(?:[?#].*)?$/i;
  for (const file of PROP_FILES) {
    const src = await read(file);
    for (const match of src.matchAll(/(["'])([^"'\n]+)\1/g)) {
      assert.equal(
        assetLiteralPattern.test(match[2]),
        false,
        `${file} must not contain quoted asset-like literal: ${match[2]}`
      );
    }
    assert.equal(forbiddenTerm.test(src), false, `${file} must not contain forbidden term`);
    assert.equal(/\bdocument\b/.test(src), false, `${file} must remain DOM-free`);
    assert.equal(/\bcreateElement\b|\binnerHTML\b/.test(src), false, `${file} must not invoke DOM APIs`);
    assert.match(src, /\bnew\s+WeakMap\s*\(/, `${file} must cache assets in a WeakMap keyed by THREE`);
  }
}

// ---------------------------------------------------------------------------
// 2. Unit tests: all 5 props, states, userData, bounds, ambient, cache zero-leak
// ---------------------------------------------------------------------------
{
  const stats = { materialsCreated: 0, geometriesCreated: 0 };
  const ambientCallbacks = [];
  let capturedScene = null;
  const THREE = createMockThree(stats, (scene) => { capturedScene = scene; });

  const fakePaint = {
    createLinearGradient: () => ({ addColorStop() {} }),
    fillRect() {},
    beginPath() {},
    ellipse() {},
    fill() {},
    stroke() {},
    moveTo() {},
    lineTo() {},
    arc() {},
    strokeRect() {},
    roundRect() {},
    measureText: () => ({ width: 50 }),
    strokeText() {},
    fillText() {}
  };

  const ctx = makeContext({
    THREE,
    location: { search: "" },
    document: {
      hidden: false,
      createElement: () => ({ width: 128, height: 128, getContext: () => fakePaint })
    },
    matchMedia: () => ({ matches: true }),
    requestAnimationFrame: () => 0
  });

  await loadScripts(ctx, [
    "signal-runner-node/world-props/registry.js",
    ...PROP_FILES,
    "signal-runner-node/world-scene.js"
  ]);

  const Props = ctx.CodeQuestWorldProps;
  for (const kind of PROP_KINDS) {
    assert.ok(Props.kinds().includes(kind), `${kind} must be registered`);
  }

  const propCtx = {
    THREE,
    geometry: {
      box: new THREE.BoxGeometry(),
      cylinder: new THREE.CylinderGeometry(),
      roof: new THREE.ExtrudeGeometry()
    },
    materials: {
      stone: new THREE.MeshStandardMaterial({ color: 0xe8d5b0 })
    },
    part(group, geo, material, scale, position, rotation = [0, 0, 0], shadow = true) {
      const m = new THREE.Mesh(geo, material);
      m.scale.set(...scale);
      m.position.set(...position);
      m.rotation.set(...rotation);
      m.castShadow = shadow;
      m.receiveShadow = true;
      group.add(m);
      return m;
    },
    addAmbient(object, update) {
      const base = { x: object.position.x, y: object.position.y, z: object.position.z, ry: object.rotation.y };
      ambientCallbacks.push({ object, update: (t) => update(object, base, t) });
    }
  };

  // Warm up cache for all 5 props
  Props.build("warehouse-crate", propCtx, {}, {});
  Props.build("bookshelf", propCtx, {}, {});
  Props.build("hedge-maze", propCtx, {}, {});
  Props.build("fire-station", propCtx, {}, {});
  Props.build("ice-cream-truck", propCtx, {}, {});

  const matsAfterWarm = stats.materialsCreated;
  const geosAfterWarm = stats.geometriesCreated;

  // 2a. warehouse-crate states + prop.value indicator
  ambientCallbacks.length = 0;
  const crateBase = Props.build("warehouse-crate", propCtx, {}, {});
  assert.deepEqual(plain(crateBase.userData), {
    kind: "warehouse-crate",
    active: false,
    spoiled: false,
    matched: false
  });
  const baseBody = crateBase.children.find((c) => c.userData?.role === "warehouse-crate-body");
  assert.equal(baseBody.position.y, 0);
  checkBounds(crateBase, "warehouse-crate-base");

  const crateVal0 = Props.build("warehouse-crate", propCtx, { value: 0 }, {});
  assert.equal(crateVal0.userData.value, 0);
  const val0Body = crateVal0.children.find((c) => c.userData?.role === "warehouse-crate-body");
  const val0Node = val0Body.children.find((c) => c.userData?.role === "warehouse-crate-value");
  assert.equal(val0Node.userData.barCount, 0);
  checkBounds(crateVal0, "warehouse-crate-val0");

  const crateVal3 = Props.build("warehouse-crate", propCtx, { value: 3 }, {});
  assert.equal(crateVal3.userData.value, 3);
  const val3Body = crateVal3.children.find((c) => c.userData?.role === "warehouse-crate-body");
  const val3Node = val3Body.children.find((c) => c.userData?.role === "warehouse-crate-value");
  assert.equal(val3Node.userData.barCount, 3);
  assert.ok(countMeshes(crateVal3) > countMeshes(crateVal0), "value=3 crate adds discrete bars");
  checkBounds(crateVal3, "warehouse-crate-val3");

  const crateVal18 = Props.build("warehouse-crate", propCtx, { value: 18 }, {});
  assert.equal(crateVal18.userData.value, 18);
  const val18Body = crateVal18.children.find((c) => c.userData?.role === "warehouse-crate-body");
  const val18Node = val18Body.children.find((c) => c.userData?.role === "warehouse-crate-value");
  assert.equal(val18Node.userData.barCount, 5);
  assert.equal(val18Node.userData.tierPips, 2);
  assert.ok(countMeshes(crateVal18) > countMeshes(crateVal3), "larger value adds bounded overflow pips");
  checkBounds(crateVal18, "warehouse-crate-val18");

  const crateTuple = Props.build("warehouse-crate", propCtx, { value: [4, "A"] }, {});
  assert.equal(crateTuple.userData.value, 4);
  checkBounds(crateTuple, "warehouse-crate-tuple");

  const crateActive = Props.build("warehouse-crate", propCtx, { active: true }, {});
  assert.deepEqual(plain(crateActive.userData), {
    kind: "warehouse-crate",
    active: true,
    spoiled: false,
    matched: false
  });
  const activeBody = crateActive.children.find((c) => c.userData?.role === "warehouse-crate-body");
  assert.ok(Math.abs(activeBody.position.y - 0.16) < 1e-6, "active crate lifts by +0.16");
  assert.ok(collectColors(crateActive).has(0xffc93c), "active crate shows golden highlight frame");
  assert.ok(countMeshes(crateActive) >= countMeshes(crateBase) + 5, "active crate adds ground pad + 4 frame rails");
  checkBounds(crateActive, "warehouse-crate-active");

  const crateSpoiled = Props.build("warehouse-crate", propCtx, { spoiled: true }, {});
  assert.deepEqual(plain(crateSpoiled.userData), {
    kind: "warehouse-crate",
    active: false,
    spoiled: true,
    matched: false
  });
  assert.ok(collectColors(crateSpoiled).has(0x4c1d63), "spoiled crate renders dark purple apple");
  assert.ok(collectColors(crateSpoiled).has(0x2c0e3d), "spoiled crate renders dark purple spots");
  assert.ok(countMeshes(crateSpoiled) > countMeshes(crateBase), "spoiled crate adds bruise spot markers");
  checkBounds(crateSpoiled, "warehouse-crate-spoiled");

  ambientCallbacks.length = 0;
  const crateMatched = Props.build("warehouse-crate", propCtx, { active: true, matched: true }, {});
  assert.deepEqual(plain(crateMatched.userData), {
    kind: "warehouse-crate",
    active: true,
    spoiled: false,
    matched: true
  });
  assert.ok(collectColors(crateMatched).has(0xffe45e), "matched crate adds golden starlight top");
  assert.equal(ambientCallbacks.length, 1, "matched crate animates starlight top");
  const starObj = ambientCallbacks[0].object;
  const starRy0 = starObj.rotation.y;
  const starY0 = starObj.position.y;
  ambientCallbacks[0].update(0.8);
  assert.notEqual(starObj.rotation.y, starRy0, "matched star rotates in ambient update");
  assert.notEqual(starObj.position.y, starY0, "matched star bobs in ambient update");
  checkBounds(crateMatched, "warehouse-crate-matched");

  // Also verify runtime.addAmbient fallback works when ctx.addAmbient is omitted
  const runtimeAmbientCalls = [];
  const ctxNoAmbient = { THREE };
  const runtimeWithAmbient = {
    addAmbient(obj, fn) {
      runtimeAmbientCalls.push({ obj, fn });
    }
  };
  Props.build("warehouse-crate", ctxNoAmbient, { matched: true }, runtimeWithAmbient);
  assert.equal(runtimeAmbientCalls.length, 1, "warehouse-crate falls back to runtime.addAmbient");

  // 2b. bookshelf states
  ambientCallbacks.length = 0;
  const shelfBase = Props.build("bookshelf", propCtx, {}, {});
  assert.deepEqual(plain(shelfBase.userData), { kind: "bookshelf", excluded: false, mid: false });
  const shelfBaseBody = shelfBase.children.find((c) => c.userData?.role === "bookshelf-body");
  assert.equal(shelfBaseBody.position.y, 0);
  assert.equal(shelfBaseBody.scale.y, 1);
  assert.ok(collectColors(shelfBase).size >= 6, "bookshelf has colorful book spines");
  checkBounds(shelfBase, "bookshelf-base");

  const shelfExcluded = Props.build("bookshelf", propCtx, { excluded: true }, {});
  assert.deepEqual(plain(shelfExcluded.userData), { kind: "bookshelf", excluded: true, mid: false });
  const shelfExclBody = shelfExcluded.children.find((c) => c.userData?.role === "bookshelf-body");
  assert.equal(shelfExclBody.position.y, -0.04, "excluded bookshelf sinks to y=-0.04");
  assert.ok(shelfExclBody.scale.x < 1 && shelfExclBody.scale.y < 1, "excluded bookshelf shrinks");
  assert.equal(collectColors(shelfExcluded).has(0xe6495c), false, "excluded bookshelf dims bright spines");
  checkBounds(shelfExcluded, "bookshelf-excluded");

  ambientCallbacks.length = 0;
  const shelfMid = Props.build("bookshelf", propCtx, { mid: true }, {});
  assert.deepEqual(plain(shelfMid.userData), { kind: "bookshelf", excluded: false, mid: true });
  const shelfMidBody = shelfMid.children.find((c) => c.userData?.role === "bookshelf-body");
  assert.ok(shelfMidBody.position.y > 0, "mid bookshelf floats upward");
  assert.ok(collectColors(shelfMid).has(0xffe066), "mid bookshelf illuminates gold trim");
  assert.ok(countMeshes(shelfMid) > countMeshes(shelfBase), "mid bookshelf adds gold border & crest");
  assert.equal(ambientCallbacks.length, 1, "mid bookshelf registers hover ambient");
  const midY0 = shelfMidBody.position.y;
  ambientCallbacks[0].update(0.6);
  assert.notEqual(shelfMidBody.position.y, midY0, "mid bookshelf hovers smoothly");
  checkBounds(shelfMid, "bookshelf-mid");

  // 2c. hedge-maze
  const hedgeA = Props.build("hedge-maze", propCtx, { at: { x: 1, y: 2 } }, {});
  const hedgeB = Props.build("hedge-maze", propCtx, { at: { x: 2, y: 2 } }, {});
  assert.deepEqual(plain(hedgeA.userData), { kind: "hedge-maze" });
  assert.deepEqual(plain(hedgeB.userData), { kind: "hedge-maze" });
  const hedgeColorsA = collectColors(hedgeA);
  const hedgeColorsB = collectColors(hedgeB);
  assert.ok(hedgeColorsA.has(0x2d8f44) && hedgeColorsA.has(0x3eb352), "hedge-maze has layered emerald greens");
  assert.ok(hedgeColorsA.has(0xffe047) && hedgeColorsA.has(0xff7aa8), "hedge-maze includes small yellow and pink blossoms");
  assert.ok(hedgeColorsB.has(0xffe047) && hedgeColorsB.has(0xff7aa8), "adjacent hedge-maze also includes yellow and pink blossoms");
  checkBounds(hedgeA, "hedge-maze-a");
  checkBounds(hedgeB, "hedge-maze-b");

  // 2d. fire-station normal vs smoking variant
  ambientCallbacks.length = 0;
  const station = Props.build("fire-station", propCtx, { smoking: false }, {});
  assert.deepEqual(plain(station.userData), { kind: "fire-station", smoking: false });
  const stationColors = collectColors(station);
  assert.ok(stationColors.has(0xe23d3d) && stationColors.has(0xfbf7ee), "fire-station is red and white");
  assert.ok(stationColors.has(0xffcf40), "fire-station has golden bell");
  assert.equal(ambientCallbacks.length, 1, "fire-station registers pulsing emergency light ambient");
  const sirenObj = ambientCallbacks[0].object;
  ambientCallbacks[0].update(0);
  const sirenS0 = sirenObj.scale.x;
  ambientCallbacks[0].update(0.35);
  assert.notEqual(sirenObj.scale.x, sirenS0, "fire-station emergency light pulses smoothly");
  checkBounds(station, "fire-station-normal");

  ambientCallbacks.length = 0;
  const smokingHouse = Props.build("fire-station", propCtx, { smoking: true }, {});
  assert.deepEqual(plain(smokingHouse.userData), { kind: "fire-station", smoking: true });
  const smokingColors = collectColors(smokingHouse);
  assert.ok(smokingColors.has(0x3e3232), "smoking variant shows soot-darkened cottage roof");
  assert.ok(smokingColors.has(0xff7b1a) && smokingColors.has(0xffe047), "smoking variant shows glowing ember window and flames");
  assert.ok(smokingColors.has(0x6d7480), "smoking variant includes dark smoke puffs");
  assert.ok(ambientCallbacks.length >= 6, "smoking variant animates 3 flames and 3 rising smoke puffs");
  const flameObj = ambientCallbacks[0].object;
  const flameSy0 = flameObj.scale.y;
  ambientCallbacks[0].update(0.25);
  assert.notEqual(flameObj.scale.y, flameSy0, "smoking flames flicker over time");
  const smokeObj = ambientCallbacks[ambientCallbacks.length - 1].object;
  const smokeY0 = smokeObj.position.y;
  ambientCallbacks[ambientCallbacks.length - 1].update(0.45);
  assert.notEqual(smokeObj.position.y, smokeY0, "smoking plume rises over time");
  checkBounds(smokingHouse, "fire-station-smoking");

  // 2e. ice-cream-truck
  ambientCallbacks.length = 0;
  const truck = Props.build("ice-cream-truck", propCtx, { at: { x: 3, y: 1 } }, {});
  assert.deepEqual(plain(truck.userData), { kind: "ice-cream-truck" });
  const truckColors = collectColors(truck);
  assert.ok(
    truckColors.has(0x6ec6ff) && truckColors.has(0xff8ab8) && truckColors.has(0xfff8ec),
    "ice-cream-truck has cream, pink, and sky-blue stripes"
  );
  assert.ok(
    truckColors.has(0xe3a857) && truckColors.has(0xff7eb3) && truckColors.has(0x8ef0d0) && truckColors.has(0xeb2f49),
    "ice-cream-truck has roof waffle cone, twin scoops, and cherry"
  );
  assert.equal(ambientCallbacks.length, 1, "ice-cream-truck registers gentle bounce ambient");
  const truckBody = ambientCallbacks[0].object;
  ambientCallbacks[0].update(0.1);
  const ty1 = truckBody.position.y;
  const trz1 = truckBody.rotation.z;
  ambientCallbacks[0].update(0.55);
  assert.notEqual(truckBody.position.y, ty1, "ice-cream-truck bounces gently");
  assert.notEqual(truckBody.rotation.z, trz1, "ice-cream-truck tilts gently");
  checkBounds(truck, "ice-cream-truck");

  // Repeated builds across all states must allocate zero new materials or geometries
  for (let i = 0; i < 4; i += 1) {
    Props.build("warehouse-crate", propCtx, { active: i % 2 === 0, spoiled: i === 1, matched: i === 2, value: i * 5 + 1 }, {});
    Props.build("bookshelf", propCtx, { excluded: i % 2 === 0, mid: i === 3 }, {});
    Props.build("hedge-maze", propCtx, { at: { x: i, y: 1 } }, {});
    Props.build("fire-station", propCtx, { smoking: i % 2 === 1 }, {});
    Props.build("ice-cream-truck", propCtx, { at: { x: i, y: 2 } }, {});
  }
  assert.equal(stats.materialsCreated, matsAfterWarm, "repeated builds must allocate zero new materials");
  assert.equal(stats.geometriesCreated, geosAfterWarm, "repeated builds must allocate zero new geometries");

  // -------------------------------------------------------------------------
  // 3. Combined crowded world-scene.js rendering check (< 1500 Meshes)
  // -------------------------------------------------------------------------
  const canvas = {
    clientWidth: 960,
    clientHeight: 640,
    isConnected: true,
    getBoundingClientRect: () => ({ width: 960, height: 640 })
  };
  const scene = ctx.CodeQuestWorldScene.create(canvas, {});
  assert.equal(scene.ok, true);

  const grid = {
    width: 8,
    height: 6,
    start: { x: 0, y: 2 },
    relay: null,
    voids: new Set(),
    waters: new Set(),
    walls: new Set([
      "2,0", "3,0", "4,0", "5,0",
      "2,1", "5,1",
      "2,3", "5,3",
      "2,4", "3,4", "4,4", "5,4"
    ]),
    hazards: new Set(),
    materials: new Map(),
    [`bea${"cons"}`]: new Map()
  };
  const simState = {
    x: 0,
    y: 2,
    dir: "E",
    shield: 0,
    path: [{ x: 0, y: 2 }, { x: 1, y: 2 }, { x: 2, y: 2 }],
    collected: new Set(),
    grid
  };
  const combinedMission = {
    id: "stage56-showcase",
    lessonNo: 48,
    town: { version: "2.3", diorama: true },
    worldProps: [
      { kind: "warehouse-crate", at: { x: 0, y: 0 }, value: 3 },
      { kind: "warehouse-crate", at: { x: 1, y: 0 }, active: true, value: 12 },
      { kind: "warehouse-crate", at: { x: 0, y: 1 }, spoiled: true, value: 2 },
      { kind: "warehouse-crate", at: { x: 1, y: 1 }, matched: true, value: 5 },
      { kind: "bookshelf", at: { x: 6, y: 0 } },
      { kind: "bookshelf", at: { x: 7, y: 0 }, excluded: true },
      { kind: "bookshelf", at: { x: 6, y: 1 }, mid: true },
      { kind: "bookshelf", at: { x: 7, y: 1 }, excluded: true },
      { kind: "hedge-maze", at: { x: 2, y: 0 } },
      { kind: "hedge-maze", at: { x: 3, y: 0 } },
      { kind: "hedge-maze", at: { x: 4, y: 0 } },
      { kind: "hedge-maze", at: { x: 5, y: 0 } },
      { kind: "hedge-maze", at: { x: 2, y: 1 } },
      { kind: "hedge-maze", at: { x: 5, y: 1 } },
      { kind: "hedge-maze", at: { x: 2, y: 3 } },
      { kind: "hedge-maze", at: { x: 5, y: 3 } },
      { kind: "hedge-maze", at: { x: 2, y: 4 } },
      { kind: "hedge-maze", at: { x: 3, y: 4 } },
      { kind: "hedge-maze", at: { x: 4, y: 4 } },
      { kind: "hedge-maze", at: { x: 5, y: 4 } },
      { kind: "fire-station", at: { x: 0, y: 5 }, smoking: false },
      { kind: "fire-station", at: { x: 7, y: 5 }, smoking: true },
      { kind: "ice-cream-truck", at: { x: 4, y: 2 } },
      { kind: "ice-cream-truck", at: { x: 3, y: 2 } }
    ]
  };

  scene.render(simState, combinedMission, {});
  assert.ok(capturedScene, "world-scene must render combined stage 5-6 scene");
  const totalMeshes = countMeshes(capturedScene);
  assert.ok(totalMeshes > 0 && totalMeshes < 1500, `combined stage 5-6 mesh count ${totalMeshes} must be < 1500`);

  const renderedKinds = new Set();
  capturedScene.traverse((node) => {
    if (node.userData?.kind) renderedKinds.add(node.userData.kind);
  });
  for (const kind of PROP_KINDS) {
    assert.ok(renderedKinds.has(kind), `world-scene must include rendered ${kind}`);
  }

  const matsBeforeRerender = stats.materialsCreated;
  const geosBeforeRerender = stats.geometriesCreated;
  scene.render(simState, combinedMission, {});
  assert.equal(stats.materialsCreated, matsBeforeRerender, "world-scene re-render allocates zero new materials");
  assert.equal(stats.geometriesCreated, geosBeforeRerender, "world-scene re-render allocates zero new geometries");

  // -------------------------------------------------------------------------
  // 4. DOM-free Node execution & interleaved WeakMap per-THREE cache isolation
  // -------------------------------------------------------------------------
  const statsB = { materialsCreated: 0, geometriesCreated: 0 };
  const minimalThree = createMockThree(statsB);
  delete minimalThree.CanvasTexture;
  delete minimalThree.MeshPhysicalMaterial;
  delete minimalThree.TorusGeometry;
  delete minimalThree.OctahedronGeometry;
  delete minimalThree.ConeGeometry;
  delete minimalThree.Shape;
  delete minimalThree.ExtrudeGeometry;

  const noDomCtx = makeContext({ THREE: minimalThree });
  assert.equal(typeof noDomCtx.document, "undefined");

  await loadScripts(noDomCtx, [
    "signal-runner-node/world-props/registry.js",
    ...PROP_FILES
  ]);

  const noDomProps = noDomCtx.CodeQuestWorldProps;
  assert.deepEqual(plain(noDomProps.build("warehouse-crate", { THREE: minimalThree }, { active: true, matched: true, value: 2 }, {}).userData), {
    kind: "warehouse-crate",
    active: true,
    spoiled: false,
    matched: true,
    value: 2
  });
  assert.deepEqual(plain(noDomProps.build("bookshelf", { THREE: minimalThree }, { excluded: true }, {}).userData), {
    kind: "bookshelf",
    excluded: true,
    mid: false
  });
  assert.deepEqual(plain(noDomProps.build("hedge-maze", { THREE: minimalThree }, {}, {}).userData), {
    kind: "hedge-maze"
  });
  assert.deepEqual(plain(noDomProps.build("fire-station", { THREE: minimalThree }, { smoking: true }, {}).userData), {
    kind: "fire-station",
    smoking: true
  });
  assert.deepEqual(plain(noDomProps.build("ice-cream-truck", { THREE: minimalThree }, {}, {}).userData), {
    kind: "ice-cream-truck"
  });

  const matsB = statsB.materialsCreated;
  const geosB = statsB.geometriesCreated;
  assert.ok(matsB > 0 && geosB > 0, "fresh THREE instance initializes its own cached assets");

  noDomProps.build("warehouse-crate", { THREE: minimalThree }, { spoiled: true }, {});
  noDomProps.build("bookshelf", { THREE: minimalThree }, { mid: true }, {});
  noDomProps.build("hedge-maze", { THREE: minimalThree }, {}, {});
  noDomProps.build("fire-station", { THREE: minimalThree }, { smoking: false }, {});
  noDomProps.build("ice-cream-truck", { THREE: minimalThree }, {}, {});
  assert.equal(statsB.materialsCreated, matsB, "DOM-free repeat builds allocate zero new materials");
  assert.equal(statsB.geometriesCreated, geosB, "DOM-free repeat builds allocate zero new geometries");

  // Interleaved check on same registry: THREE_A -> THREE_B -> THREE_A allocates 0 on return to THREE_A
  const statsC = { materialsCreated: 0, geometriesCreated: 0 };
  const thirdThree = createMockThree(statsC);
  const matsABeforeSwitch = stats.materialsCreated;
  const geosABeforeSwitch = stats.geometriesCreated;

  Props.build("warehouse-crate", { THREE: thirdThree }, { value: 4, matched: true }, {});
  Props.build("bookshelf", { THREE: thirdThree }, { mid: true }, {});
  Props.build("hedge-maze", { THREE: thirdThree }, {}, {});
  Props.build("fire-station", { THREE: thirdThree }, { smoking: false }, {});
  Props.build("ice-cream-truck", { THREE: thirdThree }, {}, {});
  assert.ok(statsC.materialsCreated > 0 && statsC.geometriesCreated > 0, "third THREE instance builds its own cache");

  Props.build("warehouse-crate", propCtx, { value: 4, matched: true }, {});
  Props.build("bookshelf", propCtx, { mid: true }, {});
  Props.build("hedge-maze", propCtx, {}, {});
  Props.build("fire-station", propCtx, { smoking: false }, {});
  Props.build("ice-cream-truck", propCtx, {}, {});
  assert.equal(stats.materialsCreated, matsABeforeSwitch, "WeakMap preserves THREE_A materials across THREE_C builds");
  assert.equal(stats.geometriesCreated, geosABeforeSwitch, "WeakMap preserves THREE_A geometries across THREE_C builds");

  console.log(`stage 5-6 props: all 5 kinds verified, combined world-scene meshes=${totalMeshes} (< 1500).`);
}
