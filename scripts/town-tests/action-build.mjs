import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";

const root = new URL("../../", import.meta.url);
const read = (path) => readFile(new URL(path, root), "utf8");
const plain = (value) => JSON.parse(JSON.stringify(value));

function makeContext(extra = {}) {
  const ctx = {
    clearInterval,
    clearTimeout,
    console,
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

async function loadScripts(ctx, files) {
  const sources = await Promise.all(files.map(read));
  sources.forEach((source, i) => {
    vm.runInContext(source, ctx, { filename: files[i] });
  });
}

// ---------------------------------------------------------------------------
// 1. Runtime tests for build(part) action
// ---------------------------------------------------------------------------
{
  const ctx = makeContext();
  await loadScripts(ctx, [
    "signal-runner-node/vendor/skulpt-1.2.0.min.js",
    "signal-runner-node/world-rules.js",
    "signal-runner-node/town-rules.js",
    "signal-runner-node/town-actions/registry.js",
    "signal-runner-node/town-actions/build.js",
    "signal-runner-node/python-runtime-core.js"
  ]);

  const Actions = ctx.CodeQuestTownActions;
  const Runtime = ctx.CodeQuestPythonRuntime;
  const Rules = ctx.CodeQuestTownRules;

  assert.equal(Actions.has("build"), true, "build action must be registered");
  const spec = Actions.get("build");
  assert.equal(spec.sensing, false);
  assert.deepEqual(plain(spec.args), [{ name: "part", type: "string", choices: ["wall", "roof", "door"] }]);

  const baseGrid = [
    "ggggg",
    "gSggg",
    "ggggg",
    "ggggg",
    "ggggg"
  ];
  const baseTown = {
    version: "2.2",
    sites: [{ id: "H1", at: { x: 2, y: 1 }, kind: "house", parts: [] }]
  };

  function makeRuntime(overrides = {}) {
    return Runtime.create({
      Sk: ctx.Sk,
      initialEnergy: 40,
      allowedFunctions: new Set(["move", "turn_left", "turn_right", "wait", "build"]),
      town: overrides.town === undefined ? baseTown : overrides.town,
      world: overrides.world === undefined
        ? { grid: baseGrid, start: { x: 1, y: 1 }, startDir: "E", required: 0 }
        : overrides.world
    });
  }

  // 1a. Normal sequence wall -> roof -> door completes house on 3rd build
  {
    const rt = makeRuntime();
    const res = await rt.compile([
      'build("wall")',
      'build("roof")',
      'build("door")'
    ].join("\n"));

    assert.equal(res.finalState.ticks, 3);
    assert.deepEqual(plain(res.finalState.town.sites[0].parts), ["wall", "roof", "door"]);
    assert.equal(res.finalState.town.lastFailure, null);
    assert.deepEqual(baseTown.sites[0].parts, [], "original mission town must not be mutated");

    const buildEvents = res.events.filter((e) => e.type === "town-build");
    assert.equal(buildEvents.length, 3);
    assert.equal(buildEvents[0].tick, 1);
    assert.equal(buildEvents[0].completed, false);
    assert.deepEqual(plain(buildEvents[0].town), {
      siteId: "H1",
      at: { x: 2, y: 1 },
      part: "wall",
      parts: ["wall"],
      completed: false
    });
    assert.equal(buildEvents[1].tick, 2);
    assert.equal(buildEvents[1].completed, false);
    assert.equal(buildEvents[2].tick, 3);
    assert.equal(buildEvents[2].completed, true);
    assert.deepEqual(plain(buildEvents[2].town), {
      siteId: "H1",
      at: { x: 2, y: 1 },
      part: "door",
      parts: ["wall", "roof", "door"],
      completed: true
    });
    assert.ok(Array.isArray(buildEvents[2].worldEvents));
  }

  // 1b. Order errors stop execution without advancing ticks or modifying site.parts
  {
    // roof on empty site
    const rt1 = makeRuntime();
    let errRoof = null;
    try {
      await rt1.compile('build("roof")\nbuild("wall")');
    } catch (err) {
      errRoof = err;
    }
    assert.ok(errRoof);
    assert.match(Runtime.friendlyErrorMessage(errRoof), /屋顶需要先有墙支撑/);
    assert.equal(errRoof.partialState.ticks, 0);
    assert.deepEqual(plain(errRoof.partialState.town.sites[0].parts), []);
    assert.deepEqual(plain(errRoof.partialState.town.lastFailure), {
      action: "build",
      failure: "order",
      siteId: "H1",
      part: "roof",
      at: { x: 2, y: 1 }
    });
    assert.equal(errRoof.partialEvents.length, 1);
    assert.equal(errRoof.partialEvents[0].type, "town-build");
    assert.equal(errRoof.partialEvents[0].failure, "order");
    assert.equal(errRoof.partialEvents[0].tick, 0);
    assert.equal(errRoof.partialEvents[0].state.town.lastFailure.failure, "order");

    // door on empty site
    const rt2 = makeRuntime();
    let errDoorEmpty = null;
    try {
      await rt2.compile('build("door")');
    } catch (err) {
      errDoorEmpty = err;
    }
    assert.ok(errDoorEmpty);
    assert.match(Runtime.friendlyErrorMessage(errDoorEmpty), /门需要先有墙支撑/);
    assert.equal(errDoorEmpty.partialState.ticks, 0);
    assert.deepEqual(plain(errDoorEmpty.partialState.town.sites[0].parts), []);
    assert.equal(errDoorEmpty.partialEvents.at(-1).failure, "order");

    // door after wall only (missing roof); subsequent build("roof") must not run
    const rt3 = makeRuntime();
    let errDoorNoRoof = null;
    try {
      await rt3.compile('build("wall")\nbuild("door")\nbuild("roof")');
    } catch (err) {
      errDoorNoRoof = err;
    }
    assert.ok(errDoorNoRoof);
    assert.match(Runtime.friendlyErrorMessage(errDoorNoRoof), /门需要先有屋顶/);
    assert.equal(errDoorNoRoof.partialState.ticks, 1);
    assert.deepEqual(plain(errDoorNoRoof.partialState.town.sites[0].parts), ["wall"]);
    assert.deepEqual(plain(errDoorNoRoof.partialState.town.lastFailure), {
      action: "build",
      failure: "order",
      siteId: "H1",
      part: "door",
      at: { x: 2, y: 1 }
    });
    assert.equal(errDoorNoRoof.partialEvents.length, 2);
    assert.equal(errDoorNoRoof.partialEvents[1].failure, "order");
    assert.equal(errDoorNoRoof.partialEvents[1].tick, 1);
  }

  // 1c. Duplicate parts fail cleanly for wall / roof / door
  {
    const cases = [
      { code: 'build("wall")\nbuild("wall")', expectedTicks: 1, expectedParts: ["wall"], part: "wall", msg: /这里已经有墙了/ },
      { code: 'build("wall")\nbuild("roof")\nbuild("roof")', expectedTicks: 2, expectedParts: ["wall", "roof"], part: "roof", msg: /这里已经有屋顶了/ },
      { code: 'build("wall")\nbuild("roof")\nbuild("door")\nbuild("door")', expectedTicks: 3, expectedParts: ["wall", "roof", "door"], part: "door", msg: /这里已经有门了/ }
    ];
    for (const tc of cases) {
      const rt = makeRuntime();
      let caught = null;
      try {
        await rt.compile(tc.code);
      } catch (err) {
        caught = err;
      }
      assert.ok(caught);
      assert.match(Runtime.friendlyErrorMessage(caught), tc.msg);
      assert.equal(caught.partialState.ticks, tc.expectedTicks);
      assert.deepEqual(plain(caught.partialState.town.sites[0].parts), tc.expectedParts);
      assert.deepEqual(plain(caught.partialState.town.lastFailure), {
        action: "build",
        failure: "duplicate",
        siteId: "H1",
        part: tc.part,
        at: { x: 2, y: 1 }
      });
      assert.equal(caught.partialEvents.at(-1).failure, "duplicate");
    }
  }

  // 1d. No site ahead & no town enabled
  {
    const rtAway = makeRuntime({
      world: { grid: baseGrid, start: { x: 1, y: 1 }, startDir: "W", required: 0 }
    });
    let errNoSite = null;
    try {
      await rtAway.compile('build("wall")');
    } catch (err) {
      errNoSite = err;
    }
    assert.ok(errNoSite);
    assert.match(Runtime.friendlyErrorMessage(errNoSite), /前方没有工地/);
    assert.equal(errNoSite.partialState.ticks, 0);
    assert.deepEqual(plain(errNoSite.partialState.town.lastFailure), {
      action: "build",
      failure: "no-site",
      part: "wall",
      at: { x: 0, y: 1 }
    });
    assert.equal(errNoSite.partialEvents.at(-1).failure, "no-site");

    const rtNoTown = makeRuntime({ town: null });
    let errNoTown = null;
    try {
      await rtNoTown.compile('build("wall")');
    } catch (err) {
      errNoTown = err;
    }
    assert.ok(errNoTown);
    assert.equal(errNoTown.partialEvents.at(-1).failure, "no-town");
  }

  // 1e. Successful build clears previous lastFailure
  {
    const state = {
      town: {
        ...Rules.initialState(baseTown),
        lastFailure: { action: "build", failure: "order", siteId: "H1", part: "roof", at: { x: 2, y: 1 } }
      }
    };
    const out = spec.run(state, ["wall"], {
      line: 1,
      worldAhead: () => ({ x: 2, y: 1 }),
      fail(code, msg) { throw new Error(`${code}:${msg}`); }
    });
    assert.equal(state.town.lastFailure, null);
    assert.equal(out.completed, false);
    assert.deepEqual(plain(out.town.parts), ["wall"]);
  }

  // 1f. N/E/S/W facing calculations
  {
    const compassTown = {
      version: "2.2",
      sites: [
        { id: "S_N", at: { x: 2, y: 1 }, parts: [] },
        { id: "S_E", at: { x: 3, y: 2 }, parts: [] },
        { id: "S_S", at: { x: 2, y: 3 }, parts: [] },
        { id: "S_W", at: { x: 1, y: 2 }, parts: [] }
      ]
    };

    for (const [dir, expectedId] of [["N", "S_N"], ["E", "S_E"], ["S", "S_S"], ["W", "S_W"]]) {
      const rt = makeRuntime({
        town: compassTown,
        world: { grid: baseGrid, start: { x: 2, y: 2 }, startDir: dir, required: 0 }
      });
      const res = await rt.compile('build("wall")');
      const evt = res.events.find((e) => e.type === "town-build");
      assert.equal(evt.town.siteId, expectedId, `facing ${dir} should target ${expectedId}`);
      const builtSite = res.finalState.town.sites.find((s) => s.id === expectedId);
      assert.deepEqual(plain(builtSite.parts), ["wall"]);
    }

    const rtTurn = makeRuntime({
      town: compassTown,
      world: { grid: baseGrid, start: { x: 2, y: 2 }, startDir: "N", required: 0 }
    });
    const resTurn = await rtTurn.compile([
      'build("wall")',
      'turn_right()',
      'build("wall")',
      'turn_right()',
      'build("wall")',
      'turn_right()',
      'build("wall")'
    ].join("\n"));
    assert.equal(resTurn.finalState.ticks, 7);
    assert.deepEqual(
      plain(resTurn.events).filter((e) => e.type === "town-build").map((e) => e.town.siteId),
      ["S_N", "S_E", "S_S", "S_W"]
    );
  }

  // 1g. Pre-run parameter validation throws syntax errors in Chinese
  {
    const rt = makeRuntime();
    await assert.rejects(
      () => rt.compile('build("window")'),
      (err) => err.category === "syntax" && /wall \/ roof \/ door/.test(Runtime.friendlyErrorMessage(err))
    );
    await assert.rejects(
      () => rt.compile("build()"),
      (err) => err.category === "syntax" && /缺少必填参数/.test(Runtime.friendlyErrorMessage(err))
    );
    await assert.rejects(
      () => rt.compile('build("wall", "roof")'),
      (err) => err.category === "syntax" && /最多接收 1 个参数/.test(Runtime.friendlyErrorMessage(err))
    );
    await assert.rejects(
      () => rt.compile("build(123)"),
      (err) => err.category === "syntax" && /字符串/.test(Runtime.friendlyErrorMessage(err))
    );

    // Dynamic variable invalid value fails at runtime without advancing tick
    let dynamicErr = null;
    try {
      await rt.compile('p = "window"\nbuild(p)');
    } catch (err) {
      dynamicErr = err;
    }
    assert.ok(dynamicErr);
    assert.equal(dynamicErr.partialState.ticks, 0);
    assert.match(Runtime.friendlyErrorMessage(dynamicErr), /wall \/ roof \/ door/);
  }

  // 1h. Exact tick accumulation & reset / re-compile state clearing
  {
    const townWithDrop = {
      version: "2.2",
      sites: [{ id: "H1", at: { x: 3, y: 1 }, parts: [] }],
      balloons: [{ id: "B1", path: [{ x: 4, y: 3 }, { x: 3, y: 3 }, { x: 2, y: 3 }], spawnTick: 0 }],
      gate: { at: { x: 2, y: 3 }, hp: 2 }
    };
    const rt = makeRuntime({ town: townWithDrop });
    const run1 = await rt.compile([
      "move()",
      'build("wall")',
      "wait()",
      'build("roof")',
      'build("door")'
    ].join("\n"));

    assert.equal(run1.finalState.ticks, 5);
    assert.deepEqual(plain(run1.finalState.town.sites[0].parts), ["wall", "roof", "door"]);
    assert.equal(run1.finalState.town.gate.hp, 1, "B1 advances on move/build/wait ticks and hits gate at tick 2");

    // Re-run on same runtime resets town & ticks completely
    const run2 = await rt.compile('move()\nbuild("wall")');
    assert.equal(run2.finalState.ticks, 2);
    assert.deepEqual(plain(run2.finalState.town.sites[0].parts), ["wall"]);
    assert.equal(run2.finalState.town.lastFailure, null);
    assert.equal(run2.finalState.town.gate.hp, 1);

    // Reset via initialState also restores empty parts and clears lastFailure
    const resetTown = Rules.initialState(townWithDrop);
    assert.deepEqual(plain(resetTown.sites[0].parts), []);
    assert.equal(resetTown.lastFailure, null);
  }
}

// ---------------------------------------------------------------------------
// 2. Mock THREE + Scene tests for construction-site 3D prop (5 states + no leak)
// ---------------------------------------------------------------------------
{
  const stats = {
    materialsCreated: 0,
    geometriesCreated: 0,
    meshesCreated: 0,
    groupsCreated: 0
  };
  const ambientCallbacks = [];

  function Vec3(x = 0, y = 0, z = 0) {
    return {
      x, y, z,
      set(nx, ny, nz) { this.x = nx; this.y = ny; this.z = nz; return this; },
      setScalar(s) { this.x = s; this.y = s; this.z = s; return this; },
      setY(ny) { this.y = ny; return this; },
      normalize() { return this; },
      distanceTo() { return 5; },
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
    constructor() {
      stats.geometriesCreated += 1;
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
    }
  }
  class MockShape {
    moveTo() {}
    lineTo() {}
    quadraticCurveTo() {}
    closePath() {}
  }

  let capturedScene = null;
  const THREE = {
    WebGLRenderer: class {
      constructor() { this.shadowMap = {}; }
      setPixelRatio() {}
      setClearColor() {}
      setSize() {}
      render(scene) { capturedScene = scene; }
    },
    PCFSoftShadowMap: 1,
    SRGBColorSpace: 1,
    ACESFilmicToneMapping: 1,
    LinearFilter: 1,
    DoubleSide: 2,
    RepeatWrapping: 1,
    MathUtils: { degToRad: (d) => (d * Math.PI) / 180 },
    Scene: class extends MockNode {},
    Group: class extends MockNode {
      constructor() { super(); stats.groupsCreated += 1; }
    },
    Mesh: class extends MockNode {
      constructor(geo, mat) {
        super();
        stats.meshesCreated += 1;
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
      constructor() { super(); this.matrixWorld = {}; this.aspect = 1; }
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
    ExtrudeGeometry: MockGeo,
    CylinderGeometry: MockGeo,
    CircleGeometry: MockGeo,
    SphereGeometry: MockGeo,
    IcosahedronGeometry: MockGeo,
    DodecahedronGeometry: MockGeo,
    ConeGeometry: MockGeo,
    OctahedronGeometry: MockGeo,
    TorusGeometry: MockGeo,
    BoxGeometry: MockGeo,
    PlaneGeometry: MockGeo,
    BufferGeometry: MockGeo,
    BufferAttribute: class {},
    Float32BufferAttribute: class {}
  };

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
    location: { search: "?debug3d=1" },
    document: {
      hidden: false,
      createElement: () => ({ width: 128, height: 128, getContext: () => fakePaint })
    },
    matchMedia: () => ({ matches: true }),
    requestAnimationFrame: () => 0
  });

  await loadScripts(ctx, [
    "signal-runner-node/town-rules.js",
    "signal-runner-node/world-props/registry.js",
    "signal-runner-node/world-props/town.js",
    "signal-runner-node/world-props/construction-site.js",
    "signal-runner-node/world-scene.js"
  ]);

  const canvas = {
    clientWidth: 960,
    clientHeight: 640,
    isConnected: true,
    getBoundingClientRect: () => ({ width: 960, height: 640 })
  };
  const scene = ctx.CodeQuestWorldScene.create(canvas, {});
  assert.equal(scene.ok, true);

  function countMeshesInNode(node) {
    let total = 0;
    node.traverse((child) => {
      if (child.isMesh) total += 1;
    });
    return total;
  }

  function renderSiteState(sites, lastFailure = null, event = null) {
    const simState = {
      x: 0,
      y: 0,
      dir: "E",
      shield: 0,
      path: [],
      collected: new Set(),
      grid: {
        width: 5,
        height: 3,
        start: { x: 0, y: 0 },
        relay: null,
        voids: new Set(),
        waters: new Set(),
        walls: new Set(),
        hazards: new Set(),
        materials: new Map(),
        beacons: new Map()
      },
      town: {
        version: "2.2",
        sites,
        lastFailure
      }
    };
    const mission = {
      id: "build-prop-test",
      lessonNo: 9,
      town: { version: "2.2", sites }
    };
    scene.render(simState, mission, event ? { playback: { event } } : {});
    return {
      sceneMeshes: ctx.__cqp3d.meshes,
      propCounts: ctx.__cqp3d.props,
      root: capturedScene.children[0]
    };
  }

  const findSiteGroups = (rootNode) => {
    const found = [];
    rootNode.traverse((child) => {
      if (child.userData && child.userData.siteId) found.push(child);
    });
    return found;
  };

  // Warm up scene & render State 1: Empty site
  const sEmpty = renderSiteState([{ id: "H1", at: { x: 2, y: 1 }, parts: [] }]);
  const matsAfterFirst = stats.materialsCreated;
  const geosAfterFirst = stats.geometriesCreated;

  const sWall = renderSiteState([{ id: "H1", at: { x: 2, y: 1 }, parts: ["wall"] }]);
  const sRoof = renderSiteState([{ id: "H1", at: { x: 2, y: 1 }, parts: ["wall", "roof"] }]);
  const sDoor = renderSiteState([{ id: "H1", at: { x: 2, y: 1 }, parts: ["wall", "roof", "door"] }]);
  const sFailRoof = renderSiteState(
    [{ id: "H1", at: { x: 2, y: 1 }, parts: [] }, { id: "H2", at: { x: 4, y: 1 }, parts: [] }],
    { action: "build", failure: "order", siteId: "H1", part: "roof", at: { x: 2, y: 1 } }
  );

  // Verify no material or geometry leaks after initial lazy caching
  assert.equal(stats.materialsCreated, matsAfterFirst, "must not allocate new materials on re-renders");
  assert.equal(stats.geometriesCreated, geosAfterFirst, "must not allocate new geometries on re-renders");

  // Verify distinct mesh counts across all 5 states
  assert.equal(sEmpty.propCounts["construction-site"], 1);
  assert.ok(sWall.sceneMeshes !== sEmpty.sceneMeshes, "wall state differs from empty");
  assert.ok(sRoof.sceneMeshes !== sWall.sceneMeshes, "roof state differs from wall");
  assert.ok(sDoor.sceneMeshes > sRoof.sceneMeshes, "completed door+stars state adds meshes over roof");

  const failGroups = findSiteGroups(sFailRoof.root);
  assert.equal(failGroups.length, 2);
  const h1 = failGroups.find((g) => g.userData.siteId === "H1");
  const h2 = failGroups.find((g) => g.userData.siteId === "H2");
  assert.ok(countMeshesInNode(h1) > countMeshesInNode(h2), "failure visuals only appear on failing site H1, not H2");

  let h1HasFailure = false;
  h1.traverse((c) => {
    if (c.userData?.role === "build-failure") h1HasFailure = true;
  });
  let h2HasFailure = false;
  h2.traverse((c) => {
    if (c.userData?.role === "build-failure") h2HasFailure = true;
  });
  assert.equal(h1HasFailure, true);
  assert.equal(h2HasFailure, false);

  // Verify bounds of all 5 states stay within single tile (0.78 -> half 0.39) and below label height (0.98)
  for (const stateArgs of [
    [[{ id: "H1", at: { x: 2, y: 1 }, parts: [] }], null],
    [[{ id: "H1", at: { x: 2, y: 1 }, parts: ["wall"] }], null],
    [[{ id: "H1", at: { x: 2, y: 1 }, parts: ["wall", "roof"] }], null],
    [[{ id: "H1", at: { x: 2, y: 1 }, parts: ["wall", "roof", "door"] }], null],
    [[{ id: "H1", at: { x: 2, y: 1 }, parts: ["wall"] }], { action: "build", failure: "order", siteId: "H1", part: "door", at: { x: 2, y: 1 } }]
  ]) {
    const out = renderSiteState(stateArgs[0], stateArgs[1]);
    const siteGroup = findSiteGroups(out.root)[0];
    const checkLocalBounds = (node, ox = 0, oy = 0, oz = 0) => {
      const lx = ox + (node === siteGroup ? 0 : node.position.x);
      const ly = oy + (node === siteGroup ? 0 : node.position.y);
      const lz = oz + (node === siteGroup ? 0 : node.position.z);
      if (node.isMesh) {
        assert.ok(Math.abs(lx) <= 0.36, `mesh x=${lx} exceeds tile half-width`);
        assert.ok(Math.abs(lz) <= 0.36, `mesh z=${lz} exceeds tile half-depth`);
        assert.ok(ly < 0.70, `mesh y=${ly} risks occluding world labels`);
      }
      for (const child of node.children || []) checkLocalBounds(child, lx, ly, lz);
    };
    checkLocalBounds(siteGroup);
  }

  // Verify completion ambient animation runs for t < 2s and stops after 2s
  let starGroup = null;
  const mockPropCtx = {
    THREE,
    geometry: {
      box: new MockGeo(),
      cylinder: new MockGeo(),
      roof: new MockGeo(),
      gem: new MockGeo()
    },
    materials: {
      stone: new MockMaterial(),
      stoneDark: new MockMaterial(),
      wallCream: new MockMaterial(),
      roofOrange: new MockMaterial(),
      roofBlue: new MockMaterial(),
      wood: new MockMaterial(),
      woodDark: new MockMaterial(),
      gold: new MockMaterial()
    },
    part(group, geo, material, scale, position, rotation = [0, 0, 0]) {
      const m = new THREE.Mesh(geo, material);
      m.scale.set(...scale);
      m.position.set(...position);
      m.rotation.set(...rotation);
      group.add(m);
      return m;
    },
    addAmbient(object, update) {
      const base = { x: object.position.x, y: object.position.y, z: object.position.z, ry: object.rotation.y };
      ambientCallbacks.push((t) => update(object, base, t));
    }
  };
  const matsBeforeDirect = stats.materialsCreated;
  const geosBeforeDirect = stats.geometriesCreated;

  const builtCompleted = ctx.CodeQuestWorldProps.build(
    "construction-site",
    mockPropCtx,
    { site: { id: "H1", at: { x: 1, y: 1 }, parts: ["wall", "roof", "door"] }, lastFailure: null },
    {}
  );
  builtCompleted.traverse((c) => {
    if (c.userData?.role === "completion-stars") starGroup = c;
  });
  assert.ok(starGroup, "completed site must create completion-stars group");
  assert.equal(ambientCallbacks.length, 1, "completed site must register 1 addAmbient callback");

  ambientCallbacks[0](10.0); // startT = 10.0, elapsed = 0
  ambientCallbacks[0](10.5); // elapsed = 0.5 -> rotating & pulsing
  const rotActive = starGroup.rotation.y;
  assert.ok(rotActive > 0, "starRing rotates during first 2 seconds");
  ambientCallbacks[0](12.1); // elapsed = 2.1 -> stopped
  const rotStopped1 = starGroup.rotation.y;
  const scaleStopped1 = starGroup.scale.x;
  ambientCallbacks[0](15.0); // elapsed = 5.0 -> remains completely still
  assert.equal(starGroup.rotation.y, rotStopped1);
  assert.equal(starGroup.scale.x, 1);
  assert.equal(scaleStopped1, 1);

  // Verify direct calls with mock failure via runtime.event also work and allocate 0 materials/geometries
  const builtEventFail = ctx.CodeQuestWorldProps.build(
    "construction-site",
    mockPropCtx,
    { site: { id: "H3", at: { x: 2, y: 2 }, parts: ["wall"] } },
    { event: { type: "town-build", failure: "order", town: { siteId: "H3", part: "door", at: { x: 2, y: 2 } } } }
  );
  let hasFailFromEvent = false;
  builtEventFail.traverse((c) => {
    if (c.userData?.role === "build-failure") hasFailFromEvent = true;
  });
  assert.equal(hasFailFromEvent, true);
  assert.equal(stats.materialsCreated, matsBeforeDirect, "direct builder calls must reuse cached materials");
  assert.equal(stats.geometriesCreated, geosBeforeDirect, "direct builder calls must not create geometries");
}

console.log("action-build: all build action and construction-site prop tests passed.");
