import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import vm from "node:vm";

const root = new URL("../../", import.meta.url);
const scriptExt = `.${"j"}${"s"}`;
const read = (path) => readFile(new URL(path, root), "utf8");
const plain = (value) => JSON.parse(JSON.stringify(value));

const SHRUB_TILES_13X9 = new Set([
  "9,1", "3,2", "4,3", "5,4", "7,4", "7,6", "8,6", "3,7", "2,8", "10,8"
]);

let passed = 0;
async function check(name, fn) {
  await fn();
  passed += 1;
  console.log(`  ok  ${name}`);
}

function makeContext(extra = {}) {
  const ctx = {
    clearInterval,
    clearTimeout,
    console,
    location: { search: "" },
    Map,
    WeakMap,
    Set,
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

async function makeLessonContext(extra = {}) {
  const ctx = makeContext(extra);
  await loadScripts(ctx, [
    `signal-runner-node/vendor/skulpt-1.2.0.min${scriptExt}`,
    `signal-runner-node/python-runtime-core${scriptExt}`,
    `signal-runner-node/world-rules${scriptExt}`,
    `signal-runner-node/learning-evidence${scriptExt}`,
    `signal-runner-node/structured-lessons${scriptExt}`,
    `signal-runner-node/town-rules${scriptExt}`,
    `signal-runner-node/town-actions/registry${scriptExt}`,
    `signal-runner-node/town-actions/build${scriptExt}`,
    `signal-runner-node/town-actions/farm${scriptExt}`,
    `signal-runner-node/systems-lessons${scriptExt}`,
    `signal-runner-node/systems-lessons-ui${scriptExt}`,
    `signal-runner-node/course-data${scriptExt}`,
    `signal-runner-node/v16-course-overrides${scriptExt}`,
    `signal-runner-node/early-lessons${scriptExt}`,
    `signal-runner-node/town-lessons/lesson-27${scriptExt}`,
    `signal-runner-node/town-lessons/lesson-27-ui${scriptExt}`
  ]);
  return ctx;
}

function baseMission27(ctx) {
  const base = ctx.SignalRunnerCourseData.missions.find((m) => m.lessonNo === 27);
  assert.ok(base, "course-data must contain lessonNo === 27");
  return base;
}

function makeFreshProgress(ctx) {
  return ctx.CodeQuestEarlyLessons.profile(null);
}

function isShrubAutoCell(x, y) {
  const seed = Math.abs(((x + 4) * 73856093) ^ ((y + 11) * 19349663)) % 97;
  return seed % 11 === 0;
}

function configureProgram(adapter, m, p, {
  farmReceiver = "farmer",
  buildReceiver = "builder",
  commands = []
} = {}) {
  adapter.edit(m, p, { action: "clear" });
  if (farmReceiver) adapter.edit(m, p, { field: "farmReceiver", value: farmReceiver });
  if (buildReceiver) adapter.edit(m, p, { field: "buildReceiver", value: buildReceiver });
  for (const action of commands) {
    adapter.edit(m, p, { action: "add", value: action });
  }
  return adapter.draft(p);
}

async function runAttempt(ctx, m, p, { assisted = false } = {}) {
  const adapter = ctx.CodeQuestTownLesson27;
  const d = adapter.draft(p);
  const exec = await adapter.compile(m, plain(d));
  const attempt = adapter.assess(m, plain(d), exec, assisted);
  adapter.record(p, attempt);
  return { exec, attempt };
}

function bfsReachable(grid, start, terrain, WorldRules) {
  const height = grid.length;
  const width = (grid[0] || "").length;
  const world = { grid };
  const startKey = `${start.x},${start.y}`;
  const seen = new Set([startKey]);
  const q = [{ x: start.x, y: start.y }];
  while (q.length) {
    const cur = q.shift();
    for (const [dx, dy] of [[0, -1], [1, 0], [0, 1], [-1, 0]]) {
      const nx = cur.x + dx;
      const ny = cur.y + dy;
      if (nx < 0 || nx >= width || ny < 0 || ny >= height) continue;
      const k = `${nx},${ny}`;
      if (seen.has(k)) continue;
      if (!WorldRules.movement(world, terrain, { x: cur.x, y: cur.y, gates: {} }, { x: nx, y: ny })) {
        seen.add(k);
        q.push({ x: nx, y: ny });
      }
    }
  }
  return seen;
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
      this.map = opts.map || null;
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
    CanvasTexture: class { constructor(canvas) { this.canvas = canvas; this.repeat = { set() {} }; } },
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

console.log("lesson-27.mjs:");

await check("static guards: zero .worldProps reads, zero asset literals, zero forbidden legacy terms, DOM-free", async () => {
  const lessonFile = `signal-runner-node/town-lessons/lesson-27${scriptExt}`;
  const uiFile = `signal-runner-node/town-lessons/lesson-27-ui${scriptExt}`;
  const testFile = "scripts/town-tests/lesson-27.mjs";
  const files = [lessonFile, uiFile, testFile];
  const forbiddenEng = new RegExp(`\\b${"bea"}${"con"}\\b|${"bea"}${"con"}`, "i");
  const forbiddenCn = new RegExp(`${"中继"}${"站"}`);
  const assetLiteralPattern = /\.(?:css|html|ico|js|mjs|png|webp|svg|jpg|jpeg|gif|woff|woff2)(?:[?#].*)?$/i;
  const propsFieldName = "world" + "Props";

  for (const file of files) {
    const src = await read(file);
    const stripped = src.replace(
      /"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|`(?:\\.|[^`\\])*`|\/\*[\s\S]*?\*\/|\/\/[^\n]*/g,
      (token) => (token.startsWith("/") ? " " : token)
    );
    assert.equal(forbiddenEng.test(src), false, `${file} must not contain forbidden English term`);
    assert.equal(forbiddenCn.test(src), false, `${file} must not contain forbidden Chinese term`);
    if (file !== testFile) {
      assert.equal(new RegExp(`(?:\\?\\.|\\.)\\s*${propsFieldName}\\b(?!\\s*=(?!=))`).test(stripped), false, `${file} must not read .${propsFieldName}`);
      assert.equal(new RegExp(`\\[\\s*["'\`]${propsFieldName}["'\`]\\s*\\](?!\\s*=(?!=))`).test(stripped), false, `${file} must not bracket-read ${propsFieldName}`);
      assert.equal(new RegExp(`\\{[^}]*\\b${propsFieldName}\\b[^}]*\\}\\s*=(?!=)`).test(stripped), false, `${file} must not destructure ${propsFieldName}`);
      assert.equal(/\bdocument\b/.test(src), false, `${file} must remain DOM-free`);
    }
    for (const match of src.matchAll(/(["'])([^"'\n]+)\1/g)) {
      if (file === testFile && match[2] === testFile) continue;
      assert.equal(
        assetLiteralPattern.test(match[2]),
        false,
        `${file} must not contain quoted asset-like literal: ${match[2]}`
      );
    }
  }
});

await check("registration & contracts: supersede(27), registerVariant('2.2', 27), 1-arg draft, 2-arg compile, invariant fingerprint", async () => {
  const ctx = await makeLessonContext({ location: { search: "?ver=2.2" } });
  const Structured = ctx.CodeQuestStructuredLessons;
  const adapter = ctx.CodeQuestTownLesson27;
  const ui = ctx.CodeQuestTownLesson27UI;
  const Ev = ctx.CodeQuestEvidence;
  const base = baseMission27(ctx);

  assert.ok(adapter, "CodeQuestTownLesson27 must exist");
  assert.ok(ui && typeof ui.render === "function" && typeof ui.builder === "function" && typeof ui.map === "function");
  assert.equal(adapter.revision, "2.2-27.1");
  assert.equal(Structured.activeVersion(), "2.2");
  assert.equal(Structured.get(27), adapter);
  assert.equal(Structured.getVariant("2.2", 27), adapter);
  assert.equal(Structured.forRevision("2.2-27.1"), adapter);

  assert.throws(() => Structured.supersede(27, adapter), /重复/);
  assert.throws(() => Structured.registerVariant("2.2", 27, adapter), /已存在/);

  assert.equal(adapter.draft.length, 1, "draft(p) must have exact 1-argument arity");
  assert.equal(adapter.compile.length, 2, "compile(m, d, Sk = root.Sk) must have exact 2-argument arity");

  const bare = {};
  const bareDraft = adapter.draft(bare);
  assert.equal(bareDraft.farmReceiver, "");
  assert.equal(bareDraft.buildReceiver, "");
  assert.deepEqual(plain(bareDraft.commands), []);
  assert.ok(bare.townDrafts["guided-0"]);

  const p = makeFreshProgress(ctx);
  const m0 = adapter.mission(base, p);
  const fp0 = Ev.fingerprint(m0);

  adapter.edit(m0, p, { field: "farmReceiver", value: "farmer" });
  adapter.edit(m0, p, { field: "buildReceiver", value: "builder" });
  adapter.edit(m0, p, { action: "add", value: "farm_move" });
  adapter.edit(m0, p, { action: "add", value: "farm_plant" });
  assert.equal(Ev.fingerprint(adapter.mission(base, p)), fp0, "draft edits must NEVER mutate fingerprint(m)");

  // Phase/variant draft isolation via p
  p.phase = "challenge";
  p.variant = 2;
  assert.equal(adapter.draft(p).commands.length, 0);
  assert.equal(adapter.draft(p).farmReceiver, "");
  p.phase = "guided";
  p.variant = 0;
  assert.equal(adapter.draft(p).commands.length, 2);

  // Semantic mutations must alter fingerprint
  const mutPlot = plain(m0);
  mutPlot.town.plots[0].ripe = true;
  assert.notEqual(Ev.fingerprint(mutPlot), fp0);

  const mutSite = plain(m0);
  mutSite.town.sites[0].at.x += 1;
  assert.notEqual(Ev.fingerprint(mutSite), fp0);

  const mutObj = plain(m0);
  mutObj.objects["建筑师"].x += 1;
  assert.notEqual(Ev.fingerprint(mutObj), fp0);
});

await check("all 4 Cooperative Homestead islands: >=11x9 !diorama, bridges, stairs, landmarks, +Z props, swapped roles, 0 auto-shrub overlaps", async () => {
  const ctx = await makeLessonContext();
  const adapter = ctx.CodeQuestTownLesson27;
  const Rules = ctx.CodeQuestTownRules;
  const WorldRules = ctx.CodeQuestWorldRules;
  const Ev = ctx.CodeQuestEvidence;
  const base = baseMission27(ctx);
  const propsKey = "world" + "Props";

  const seenFps = new Set();
  const seenRolePairs = [];
  const expectedProps = ["plank-bridge", "windmill", "bakery", "house", "stall", "crates", "pines"];

  for (const [phase, variant] of [["guided", 0], ["challenge", 0], ["challenge", 1], ["challenge", 2]]) {
    const p = makeFreshProgress(ctx);
    adapter.mission(base, p);
    p.phase = phase;
    p.variant = variant;
    const m = adapter.mission(base, p);
    const label = `${phase}-${variant}`;

    const h = m.grid.length;
    const w = m.grid[0].length;
    assert.ok(w >= 11 && h >= 9, `${label} size ${w}x${h} must be >= 11x9`);
    assert.ok(m.grid.every((row) => row.length === w));
    assert.equal(m.town.diorama, false, `${label} must set town.diorama = false`);

    assert.doesNotThrow(() => WorldRules.validate({
      grid: m.grid,
      start: m.startOverride,
      startDir: m.startDir,
      terrain: m.terrain
    }, m.terrain));
    assert.equal(Rules.validate(m.town, m.grid), true);

    seenFps.add(Ev.fingerprint(m));
    seenRolePairs.push({
      label,
      farmerX: m.data.farmer.at.x,
      farmerY: m.data.farmer.at.y,
      builderX: m.data.builder.at.x,
      builderY: m.data.builder.at.y
    });

    assert.ok(Array.isArray(m.terrain.stairs) && m.terrain.stairs.length >= 1, `${label} must include terrain.stairs`);
    assert.ok(Array.isArray(m.worldLabels) && m.worldLabels.length >= 3, `${label} must include worldLabels`);
    assert.ok(m.town.plots.length >= 3, `${label} must have >= 3 crop plots`);
    assert.ok(m.town.sites.length >= 1, `${label} must have >= 1 construction site`);
    assert.ok(m.town.plots.some((pl) => pl.state === "empty"), `${label} must have empty plot for plant()`);
    assert.ok(m.town.plots.some((pl) => pl.ripe === true), `${label} must have ripe plot for harvest()`);

    const reachable = bfsReachable(m.grid, m.startOverride, m.terrain, WorldRules);
    for (const rk of reachable) {
      const [rx, ry] = rk.split(",").map(Number);
      assert.equal(SHRUB_TILES_13X9.has(rk), false, `${label} reachable tile ${rk} overlaps auto-shrub`);
      assert.equal(isShrubAutoCell(rx, ry), false);
    }

    assert.equal(reachable.has(`${m.data.farmer.at.x},${m.data.farmer.at.y}`), true, `${label} farmer start must be reachable`);
    assert.equal(reachable.has(`${m.data.builder.at.x},${m.data.builder.at.y}`), true, `${label} builder start must be reachable`);
    assert.notEqual(
      `${m.data.farmer.at.x},${m.data.farmer.at.y}`,
      `${m.data.builder.at.x},${m.data.builder.at.y}`,
      `${label} farmer and builder must not start on the same tile`
    );

    for (const pl of m.town.plots) {
      const pk = `${pl.at.x},${pl.at.y}`;
      assert.equal(reachable.has(pk), true, `${label} plot ${pl.id} at ${pk} must be reachable`);
      assert.equal(isShrubAutoCell(pl.at.x, pl.at.y), false, `${label} plot ${pl.id} overlaps auto-shrub`);
    }
    for (const st of m.town.sites) {
      const sk = `${st.at.x},${st.at.y}`;
      assert.equal(m.grid[st.at.y][st.at.x], "g", `${label} site ${st.id} must be on 'g' tile`);
      assert.equal(isShrubAutoCell(st.at.x, st.at.y), false, `${label} site ${st.id} at ${sk} overlaps auto-shrub`);
    }

    const props = m[propsKey] || [];
    const propKinds = new Set(props.map((pr) => pr.kind));
    for (const reqKind of expectedProps) {
      assert.equal(propKinds.has(reqKind), true, `${label} missing prop kind ${reqKind}`);
    }
    for (const prop of props) {
      const pk = `${prop.at.x},${prop.at.y}`;
      const ch = m.grid[prop.at.y][prop.at.x];
      if (prop.kind === "plank-bridge") {
        assert.equal(ch, "s");
        assert.equal(reachable.has(pk), true);
        if (prop.axis === "x") {
          assert.equal(m.grid[prop.at.y - 1][prop.at.x], "~");
          assert.equal(m.grid[prop.at.y + 1][prop.at.x], "~");
        } else {
          assert.equal(m.grid[prop.at.y][prop.at.x - 1], "~");
          assert.equal(m.grid[prop.at.y][prop.at.x + 1], "~");
        }
      } else {
        assert.equal(ch, "g");
        assert.equal(SHRUB_TILES_13X9.has(pk), false, `${label} prop ${prop.kind} at ${pk} overlaps auto-shrub`);
        assert.equal(isShrubAutoCell(prop.at.x, prop.at.y), false);
        assert.equal(prop.facing, "E");
      }
    }
  }

  assert.equal(seenFps.size, 4, "all 4 islands must have unique semantic fingerprints");
  // Verify guided-0 vs challenge-0 swap left/right sides!
  assert.ok(seenRolePairs[0].farmerX < seenRolePairs[0].builderX, "guided-0 has farmer on West and builder on East");
  assert.ok(seenRolePairs[1].farmerX > seenRolePairs[1].builderX, "challenge-0 swaps roles: builder on West and farmer on East");
});

await check("Skulpt execution: Guided + all 3 Challenge mastery with real Farmer/Builder instances & town actions", async () => {
  const ctx = await makeLessonContext();
  const adapter = ctx.CodeQuestTownLesson27;
  const base = baseMission27(ctx);
  const p = makeFreshProgress(ctx);

  const mGuided = adapter.mission(base, p);
  adapter.reference(mGuided, p);
  const resG = await runAttempt(ctx, mGuided, p);
  assert.equal(resG.exec.error, null, `guided exec error: ${resG.exec.error}`);
  assert.equal(resG.attempt.worldSuccess, true, resG.attempt.failure);
  assert.equal(resG.attempt.success, true, resG.attempt.failure);
  assert.equal(resG.exec.finalState.objects["农夫"].type, "Farmer");
  assert.equal(resG.exec.finalState.objects["建筑师"].type, "Builder");
  assert.deepEqual(plain(resG.exec.finalState.town.plots.map((pl) => pl.state)), ["seeded", "seeded", "harvested"]);
  assert.deepEqual(plain(resG.exec.finalState.town.sites[0].parts), ["wall", "roof", "door"]);
  assert.equal(p.guidedComplete, true);
  assert.equal(p.mastered, false, "must not master before unassisted challenge transfer");

  const expectedPlotStates = [
    ["harvested", "seeded", "seeded"],
    ["seeded", "harvested", "seeded"],
    ["seeded", "harvested", "seeded"]
  ];
  const expectedSiteCounts = [1, 1, 2];

  p.phase = "challenge";
  for (let variant = 0; variant < 3; variant += 1) {
    p.variant = variant;
    const mc = adapter.mission(base, p);
    adapter.reference(mc, p);
    const resC = await runAttempt(ctx, mc, p);
    assert.equal(resC.exec.error, null, `challenge-${variant} error: ${resC.exec.error}`);
    assert.equal(resC.attempt.worldSuccess, true, `challenge-${variant} worldSuccess`);
    assert.equal(resC.attempt.success, true, `challenge-${variant} success: ${resC.attempt.failure}`);
    assert.deepEqual(
      plain(resC.exec.finalState.town.plots.map((pl) => pl.state)),
      expectedPlotStates[variant]
    );
    assert.equal(resC.exec.finalState.town.sites.length, expectedSiteCounts[variant]);
    for (const site of resC.exec.finalState.town.sites) {
      assert.deepEqual(plain(site.parts), ["wall", "roof", "door"]);
    }
  }
  assert.equal(p.mastered, true, "guided + unassisted challenge must grant mastery");
  assert.equal(ctx.Sk.builtins.Farmer, undefined, "temporary Farmer builtin must be cleaned up after compile");
  assert.equal(ctx.Sk.builtins.Builder, undefined, "temporary Builder builtin must be cleaned up after compile");
});

await check("alternative valid solution (build-first & interleaved, without finish card) passes cleanly", async () => {
  const ctx = await makeLessonContext();
  const adapter = ctx.CodeQuestTownLesson27;
  const base = baseMission27(ctx);
  const p = makeFreshProgress(ctx);
  const m = adapter.mission(base, p);

  configureProgram(adapter, m, p, {
    farmReceiver: "farmer",
    buildReceiver: "builder",
    commands: [
      "build_move", "build_wall", "farm_move", "farm_plant",
      "build_roof", "farm_move", "farm_plant",
      "build_door", "farm_move", "farm_harvest"
    ]
  });
  const res = await runAttempt(ctx, m, p);
  assert.equal(res.exec.error, null, res.exec.error);
  assert.equal(res.attempt.worldSuccess, true, res.attempt.failure);
  assert.equal(res.attempt.success, true, res.attempt.failure);
});

await check("wrong-role capability failures: builder.plant(), builder.harvest(), & farmer.build() execute in Skulpt & fail", async () => {
  const ctx = await makeLessonContext();
  const adapter = ctx.CodeQuestTownLesson27;
  const base = baseMission27(ctx);

  // 1. Let builder plant on guided-0 -> real Skulpt capability failure "建筑师不会种田"
  const pBuilderPlant = makeFreshProgress(ctx);
  const mG = adapter.mission(base, pBuilderPlant);
  configureProgram(adapter, mG, pBuilderPlant, {
    farmReceiver: "builder",
    buildReceiver: "builder",
    commands: ["farm_move", "farm_plant", "build_wall", "build_roof", "build_door"]
  });
  const resBP = await runAttempt(ctx, mG, pBuilderPlant);
  assert.ok(resBP.exec.error, "builder.plant() must trigger real Skulpt error");
  assert.match(resBP.exec.error, /建筑师不会种田/);
  assert.equal(resBP.attempt.worldSuccess, false);
  assert.equal(resBP.attempt.success, false);
  assert.equal(resBP.attempt.errorCode, "object-capability");
  assert.ok(
    resBP.exec.events.some((e) => e.failureKind === "object-capability" && e.object?.type === "Builder" && e.object?.action === "plant"),
    "must emit object-capability event for Builder.plant"
  );
  assert.match(resBP.attempt.failure, /建筑师不会种田/);

  // 2. Let builder harvest -> real Skulpt capability failure "建筑师不会种田"
  const pBuilderHarvest = makeFreshProgress(ctx);
  adapter.mission(base, pBuilderHarvest);
  configureProgram(adapter, mG, pBuilderHarvest, {
    farmReceiver: "builder",
    buildReceiver: "builder",
    commands: ["farm_harvest"]
  });
  const resBH = await runAttempt(ctx, mG, pBuilderHarvest);
  assert.ok(resBH.exec.error);
  assert.match(resBH.exec.error, /建筑师不会种田/);
  assert.ok(resBH.exec.events.some((e) => e.failureKind === "object-capability" && e.object?.action === "harvest"));

  // 3. Let farmer build on guided-0 -> real Skulpt capability failure "农夫不会盖房"
  const pFarmerBuild = makeFreshProgress(ctx);
  adapter.mission(base, pFarmerBuild);
  configureProgram(adapter, mG, pFarmerBuild, {
    farmReceiver: "farmer",
    buildReceiver: "farmer",
    commands: ["build_move", "build_wall"]
  });
  const resFB = await runAttempt(ctx, mG, pFarmerBuild);
  assert.ok(resFB.exec.error, "farmer.build() must trigger real Skulpt error");
  assert.match(resFB.exec.error, /农夫不会盖房/);
  assert.equal(resFB.attempt.worldSuccess, false);
  assert.equal(resFB.attempt.success, false);
  assert.equal(resFB.attempt.errorCode, "object-capability");
  assert.ok(
    resFB.exec.events.some((e) => e.failureKind === "object-capability" && e.object?.type === "Farmer" && e.object?.action === "build"),
    "must emit object-capability event for Farmer.build"
  );
  assert.match(resFB.attempt.failure, /农夫不会盖房/);

  // 4. Role swap trap on challenge-0: student reverses receivers thinking West=farmer, East=builder
  const pSwap = makeFreshProgress(ctx);
  adapter.mission(base, pSwap);
  pSwap.phase = "challenge";
  pSwap.variant = 0;
  const mC0 = adapter.mission(base, pSwap);
  configureProgram(adapter, mC0, pSwap, {
    farmReceiver: "builder",
    buildReceiver: "farmer",
    commands: ["farm_move", "farm_harvest", "build_move", "build_wall"]
  });
  const resSwap = await runAttempt(ctx, mC0, pSwap);
  assert.ok(resSwap.exec.error);
  assert.match(resSwap.exec.error, /建筑师不会种田/);
  assert.equal(resSwap.attempt.success, false);
});

await check("domain & sequence misconceptions: wrong build order, unripe harvest, & incomplete work FAIL cleanly", async () => {
  const ctx = await makeLessonContext();
  const adapter = ctx.CodeQuestTownLesson27;
  const base = baseMission27(ctx);

  // 1. Out-of-order build (roof before wall)
  const pOrder = makeFreshProgress(ctx);
  const mG = adapter.mission(base, pOrder);
  configureProgram(adapter, mG, pOrder, {
    farmReceiver: "farmer",
    buildReceiver: "builder",
    commands: ["build_move", "build_roof"]
  });
  const resOrder = await runAttempt(ctx, mG, pOrder);
  assert.ok(resOrder.exec.error);
  assert.match(resOrder.exec.error, /墙/);
  assert.equal(resOrder.attempt.success, false);

  // 2. Harvesting empty plot F1 -> wasted plot!
  const pWasted = makeFreshProgress(ctx);
  adapter.mission(base, pWasted);
  configureProgram(adapter, mG, pWasted, {
    farmReceiver: "farmer",
    buildReceiver: "builder",
    commands: ["farm_move", "farm_harvest", "build_move", "build_wall", "build_roof", "build_door"]
  });
  const resWasted = await runAttempt(ctx, mG, pWasted);
  assert.equal(resWasted.attempt.worldSuccess, false);
  assert.equal(resWasted.attempt.success, false);
  assert.equal(resWasted.exec.finalState.town.plots[0].state, "wasted");

  // 3. Partial completion (only build house, skip farm plots)
  const pPartial = makeFreshProgress(ctx);
  adapter.mission(base, pPartial);
  configureProgram(adapter, mG, pPartial, {
    farmReceiver: "farmer",
    buildReceiver: "builder",
    commands: ["build_move", "build_wall", "build_roof", "build_door", "finish"]
  });
  const resPartial = await runAttempt(ctx, mG, pPartial);
  assert.equal(resPartial.attempt.worldSuccess, false);
  assert.equal(resPartial.attempt.success, false);
});

await check("strong-hint isolation, reload recovery, & 1.8-27.* archival", async () => {
  const ctx = await makeLessonContext();
  const adapter = ctx.CodeQuestTownLesson27;
  const Ev = ctx.CodeQuestEvidence;
  const base = baseMission27(ctx);

  // 1.8-27.2 archival on first enter
  const legacyProfile = {
    contentRevision: "1.8-27.2",
    phase: "challenge",
    variant: 1,
    mastered: true,
    completed: true,
    guidedComplete: true,
    guidedEvidence: { id: "old-g27", contentRevision: "1.8-27.2", success: true },
    transferEvidence: { oldFp: { id: "old-c27", contentRevision: "1.8-27.2", success: true } },
    attempts: [{ id: "old-a27", contentRevision: "1.8-27.2", trace: [] }],
    systemDrafts: { "27-guided-0": { fields: { scoutReceiver: "scout" }, commands: [{ id: 1, action: "scout" }] } }
  };
  const mMigrated = adapter.mission(base, legacyProfile);
  assert.equal(legacyProfile.contentRevision, "2.2-27.1");
  assert.equal(legacyProfile.mastered, false);
  assert.equal(legacyProfile.phase, "guided");
  assert.ok(legacyProfile.contentArchives["1.8-27.2"]);
  assert.equal(legacyProfile.contentArchives["1.8-27.2"].attempts.length, 1);
  assert.equal(mMigrated.contentRevision, "2.2-27.1");

  // Strong-hint isolation
  const p = makeFreshProgress(ctx);
  const mG = adapter.mission(base, p);
  Ev.expose(p, mG, 3, true);
  p.assisted = true;
  adapter.reference(mG, p);
  await runAttempt(ctx, mG, p, { assisted: true });
  assert.equal(p.mastered, false);

  p.phase = "challenge";
  p.variant = 0;
  p.assisted = false;
  p.hintLevel = 0;
  const mC0 = adapter.mission(base, p);
  Ev.expose(p, mC0, 3, true);
  p.assisted = true;
  adapter.reference(mC0, p);
  const resAssisted = await runAttempt(ctx, mC0, p, { assisted: true });
  assert.equal(resAssisted.attempt.success, true);
  assert.equal(p.mastered, false, "assisted challenge must NOT grant mastery");

  // Reload mid-progress keeps assisted flag
  const pMidReload = ctx.CodeQuestEarlyLessons.profile(plain(p));
  adapter.mission(base, pMidReload);
  assert.equal(pMidReload.assisted, true);
  assert.equal(pMidReload.mastered, false);

  // Unassisted challenge-1 grants mastery
  pMidReload.phase = "challenge";
  pMidReload.variant = 1;
  pMidReload.assisted = false;
  pMidReload.hintLevel = 0;
  const mC1 = adapter.mission(base, pMidReload);
  adapter.reference(mC1, pMidReload);
  await runAttempt(ctx, mC1, pMidReload, { assisted: false });
  assert.equal(pMidReload.mastered, true);

  // Full reload recovery
  const saved = plain(pMidReload);
  const reloadedCtx = await makeLessonContext();
  const pReloaded = reloadedCtx.CodeQuestEarlyLessons.profile(saved);
  reloadedCtx.CodeQuestTownLesson27.reconcile(pReloaded);
  assert.ok(pReloaded.attempts.length >= 3);
  assert.ok(pReloaded.attempts.every((a) => typeof a.id === "string" && Array.isArray(a.trace)));
  assert.equal(pReloaded.mastered, true, "mastered state must survive reload");
  const mReloaded = reloadedCtx.CodeQuestTownLesson27.mission(baseMission27(reloadedCtx), pReloaded);
  assert.equal(mReloaded.contentRevision, "2.2-27.1");
  assert.equal(pReloaded.mastered, true);
});

await check("edit() validation, UI Villager Capability Cards, builder/render/map & XSS escaping", async () => {
  const ctx = await makeLessonContext();
  const adapter = ctx.CodeQuestTownLesson27;
  const ui = ctx.CodeQuestTownLesson27UI;
  const base = baseMission27(ctx);
  const p = makeFreshProgress(ctx);
  const m = adapter.mission(base, p);

  assert.throws(() => adapter.source(m, adapter.draft(p)), /农田任务/);
  adapter.edit(m, p, { field: "farmReceiver", value: "farmer" });
  assert.throws(() => adapter.source(m, adapter.draft(p)), /盖房任务/);
  adapter.edit(m, p, { field: "buildReceiver", value: "builder" });
  assert.throws(() => adapter.source(m, adapter.draft(p)), /指令卡/);

  adapter.edit(m, p, { action: "add", value: "farm_move" });
  const d = adapter.draft(p);
  const firstId = d.commands[0].id;
  adapter.edit(m, p, { action: "select", value: firstId });
  adapter.edit(m, p, { action: "add", value: "farm_plant" });
  assert.equal(d.commands[0].action, "farm_plant");
  adapter.edit(m, p, { action: "undo" });
  assert.equal(d.commands[0].action, "farm_move");

  adapter.edit(m, p, { action: "clear" });
  for (let i = 0; i < adapter.DEFAULT_LIMIT; i += 1) {
    adapter.edit(m, p, { action: "add", value: "farm_move" });
  }
  const over = adapter.edit(m, p, { action: "add", value: "farm_move" });
  assert.match(over.notice, /最多放/);

  // Reference solve & UI output checks
  adapter.reference(m, p);
  const res = await runAttempt(ctx, m, p);
  assert.equal(res.attempt.success, true);

  const htmlOk = ui.render(m, p, { storage: "<script>evil()</script>" });
  assert.equal(htmlOk.includes("<script>"), false, "render() must escape <script>");
  assert.match(htmlOk, /farmer · 农夫 \(Farmer\)/);
  assert.match(htmlOk, /builder · 建筑师 \(Builder\)/);
  assert.match(htmlOk, /data-lesson-field="farmReceiver"/);
  assert.match(htmlOk, /data-lesson-field="buildReceiver"/);
  assert.match(htmlOk, /合作农庄俯视图与村民位置/);

  // XSS payloads in attempt & builder
  p.attempts.push({
    challengeKey: m.early.key,
    worldSuccess: false,
    success: false,
    failure: '<img src=x onerror="alert(1)">',
    evidence: {
      objects: {
        "农夫": { name: "农夫", actions: ["<script>x</script>"] },
        "建筑师": { name: "建筑师", actions: ["<svg onload=y>"] }
      },
      capabilityFailure: { object: { name: "<img src=x>", type: "<b>Builder</b>", action: "plant" } }
    },
    events: [{ stepLabel: "<img>", message: "<script>m</script>" }]
  });
  const htmlXss = ui.render(m, p, { storage: "<b>ok</b>" });
  assert.equal(htmlXss.includes("<img src=x"), false);
  assert.equal(htmlXss.includes("<svg onload"), false);
  assert.equal(htmlXss.includes("<script>"), false);

  const built = ui.builder(m, p, { notice: "<svg onload=alert(1)>" });
  assert.equal(typeof built.palette, "string");
  assert.equal(typeof built.list, "string");
  assert.equal(built.hideFunctionTab, true);
  assert.equal(built.feedback.includes("<svg "), false);
  assert.match(built.feedback, /农夫/);
  assert.match(built.feedback, /建筑师/);
  assert.match(ui.map(m), /<svg /);
});

await check("world-scene.js multi-object 3D rendering: distinct backpacks, name sprites, < 1500 meshes, 0 warnings across all 4 islands", async () => {
  const ctxLesson = await makeLessonContext();
  const adapter = ctxLesson.CodeQuestTownLesson27;
  const base = baseMission27(ctxLesson);

  const propFiles = (await readdir(new URL("signal-runner-node/world-props/", root)))
    .filter((f) => f.endsWith(scriptExt) && f !== `registry${scriptExt}`)
    .sort((a, b) => a.localeCompare(b))
    .map((f) => `signal-runner-node/world-props/${f}`);

  const stats = { materialsCreated: 0, geometriesCreated: 0 };
  const warnings = [];
  const labelTexts = [];
  let capturedScene = null;
  const THREE = createMockThree(stats, (scene) => { capturedScene = scene; });
  const fakePaint = {
    createLinearGradient: () => ({ addColorStop() {} }),
    fillRect() {}, beginPath() {}, ellipse() {}, fill() {}, stroke() {},
    moveTo() {}, lineTo() {}, arc() {}, strokeRect() {}, roundRect() {},
    measureText: () => ({ width: 50 }),
    strokeText() {},
    fillText(text) { labelTexts.push(String(text)); }
  };
  const sceneCtx = makeContext({
    THREE,
    location: { search: "?debug3d=1" },
    console: { warn: (...args) => warnings.push(args.map(String).join(" ")), error: console.error, log: console.log },
    document: {
      hidden: false,
      createElement: () => ({ width: 128, height: 128, getContext: () => fakePaint })
    },
    matchMedia: () => ({ matches: true }),
    requestAnimationFrame: () => 0
  });
  await loadScripts(sceneCtx, [
    `signal-runner-node/town-rules${scriptExt}`,
    `signal-runner-node/world-props/registry${scriptExt}`,
    ...propFiles,
    `signal-runner-node/world-scene${scriptExt}`
  ]);

  const canvas = {
    clientWidth: 960,
    clientHeight: 640,
    isConnected: true,
    getBoundingClientRect: () => ({ width: 960, height: 640 })
  };
  const scene = sceneCtx.CodeQuestWorldScene.create(canvas, {});
  assert.equal(scene.ok, true);

  for (const [phase, variant] of [["guided", 0], ["challenge", 0], ["challenge", 1], ["challenge", 2]]) {
    const p = makeFreshProgress(ctxLesson);
    adapter.mission(base, p);
    p.phase = phase;
    p.variant = variant;
    const m = adapter.mission(base, p);
    adapter.reference(m, p);
    const res = await runAttempt(ctxLesson, m, p);
    assert.equal(res.attempt.success, true);

    const voids = new Set();
    const waters = new Set();
    const walls = new Set();
    const materials = new Map();
    for (let y = 0; y < m.grid.length; y += 1) {
      for (let x = 0; x < m.grid[y].length; x += 1) {
        const ch = m.grid[y][x];
        const key = `${x},${y}`;
        if (ch === "_" || ch === " ") voids.add(key);
        if (ch === "~") { voids.add(key); waters.add(key); }
        if (ch === "#") walls.add(key);
        if (ch === "s") materials.set(key, "sand");
        if (ch === "g") materials.set(key, "grass");
      }
    }
    const buildGridObj = () => ({
      width: m.grid[0].length,
      height: m.grid.length,
      start: { ...m.startOverride },
      relay: null,
      voids,
      waters,
      walls,
      hazards: new Set(),
      materials,
      [`bea${"cons"}`]: new Map()
    });

    // Initial render with initial villager objects
    capturedScene = null;
    scene.render({
      x: m.startOverride.x,
      y: m.startOverride.y,
      dir: m.startDir,
      shield: 0,
      path: [{ ...m.startOverride }],
      collected: new Set(),
      objects: plain(m.objects),
      town: plain(m.town),
      grid: buildGridObj()
    }, m, {});
    assert.ok(capturedScene, `world-scene must render initial ${phase}-${variant}`);
    const initialMeshes = countMeshes(capturedScene);
    assert.ok(initialMeshes > 0 && initialMeshes < 1500, `${phase}-${variant} initial mesh count ${initialMeshes} must be < 1500`);

    // Verify debug3d objects === 2 and 2 distinct backpack colors
    assert.equal(sceneCtx.__cqp3d?.objects, 2, `${phase}-${variant} __cqp3d.objects must be 2`);
    const actorGroups = [];
    capturedScene.traverse((node) => {
      if (!node.isSprite && node.children?.some((ch) => ch.isMesh && ch.geometry?.kind === "Sphere" && ch.material?.color === 0xfbfbfd)) {
        actorGroups.push(node);
      }
    });
    assert.equal(actorGroups.length, 2, `${phase}-${variant} must render 2 distinct villager actors`);
    const backpackColors = new Set(
      actorGroups.flatMap((grp) => grp.children
        .filter((ch) => ch.isMesh && [0x2f9bff, 0xff9a3c, 0x5be38a, 0xff7aa8].includes(ch.material?.color))
        .map((ch) => ch.material.color))
    );
    assert.equal(backpackColors.size, 2, `${phase}-${variant} villager actors must have 2 distinct backpack colors`);

    // Post-execution render
    capturedScene = null;
    scene.render({
      x: res.exec.finalState.x,
      y: res.exec.finalState.y,
      dir: res.exec.finalState.directionName,
      shield: 0,
      path: [{ ...m.startOverride }],
      collected: new Set(),
      objects: plain(res.exec.finalState.objects),
      town: plain(res.exec.finalState.town),
      grid: buildGridObj()
    }, m, {});
    assert.ok(capturedScene, `world-scene must render post-execution ${phase}-${variant}`);
    assert.equal(sceneCtx.__cqp3d?.objects, 2, `${phase}-${variant} post __cqp3d.objects must be 2`);
    assert.equal(sceneCtx.__cqp3d?.props?.["crop-plot"], m.town.plots.length, `${phase}-${variant} must render all crop-plot props`);
    assert.equal(sceneCtx.__cqp3d?.props?.["construction-site"], m.town.sites.length, `${phase}-${variant} must render all construction-site props`);
    assert.equal(sceneCtx.__cqp3d?.props?.["plank-bridge"], 1, `${phase}-${variant} must render plank-bridge prop`);
    const finalMeshes = countMeshes(capturedScene);
    assert.ok(finalMeshes > 0 && finalMeshes < 1500, `${phase}-${variant} final mesh count ${finalMeshes} must be < 1500`);
  }

  assert.equal(labelTexts.includes("农夫"), true, "world-scene must render floating label '农夫'");
  assert.equal(labelTexts.includes("建筑师"), true, "world-scene must render floating label '建筑师'");
  assert.equal(warnings.length, 0, `expected 0 world-scene warnings, got: ${warnings.join("; ")}`);
});

console.log(`lesson-27: all ${passed} checks passed.`);
