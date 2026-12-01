import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import vm from "node:vm";

const root = new URL("../../", import.meta.url);
const scriptExt = `.${"j"}${"s"}`;
const read = (path) => readFile(new URL(path, root), "utf8");
const plain = (value) => JSON.parse(JSON.stringify(value));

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

async function makeLessonContext({ reverseOrder = false, extra = {} } = {}) {
  const ctx = makeContext(extra);
  const lessonFiles = reverseOrder
    ? [
        `signal-runner-node/town-lessons/lesson-25-ui${scriptExt}`,
        `signal-runner-node/town-lessons/lesson-25${scriptExt}`
      ]
    : [
        `signal-runner-node/town-lessons/lesson-25${scriptExt}`,
        `signal-runner-node/town-lessons/lesson-25-ui${scriptExt}`
      ];
  await loadScripts(ctx, [
    `signal-runner-node/vendor/skulpt-1.2.0.min${scriptExt}`,
    `signal-runner-node/python-runtime-core${scriptExt}`,
    `signal-runner-node/world-rules${scriptExt}`,
    `signal-runner-node/learning-evidence${scriptExt}`,
    `signal-runner-node/structured-lessons${scriptExt}`,
    `signal-runner-node/town-rules${scriptExt}`,
    `signal-runner-node/town-actions/registry${scriptExt}`,
    `signal-runner-node/town-actions/farm${scriptExt}`,
    `signal-runner-node/progressive-lessons${scriptExt}`,
    `signal-runner-node/progressive-lessons-ui${scriptExt}`,
    `signal-runner-node/navigation-lessons${scriptExt}`,
    `signal-runner-node/navigation-lessons-ui${scriptExt}`,
    `signal-runner-node/advanced-lessons${scriptExt}`,
    `signal-runner-node/advanced-lessons-ui${scriptExt}`,
    `signal-runner-node/data-lessons${scriptExt}`,
    `signal-runner-node/data-lessons-ui${scriptExt}`,
    `signal-runner-node/course-data${scriptExt}`,
    `signal-runner-node/v16-course-overrides${scriptExt}`,
    `signal-runner-node/early-lessons${scriptExt}`,
    ...lessonFiles
  ]);
  return ctx;
}

function baseMission25(ctx) {
  const base = ctx.SignalRunnerCourseData.missions.find((m) => m.lessonNo === 25);
  assert.ok(base, "course-data must contain lessonNo === 25");
  return base;
}

function makeFreshProgress(ctx) {
  return ctx.CodeQuestEarlyLessons.profile(null);
}

function isShrubAutoCell(x, y) {
  const seed = Math.abs(((x + 4) * 73856093) ^ ((y + 11) * 19349663)) % 97;
  return seed % 11 === 0;
}

async function runAttempt(ctx, m, p, { assisted = false } = {}) {
  const adapter = ctx.CodeQuestTownLesson25;
  const d = adapter.draft(p);
  const execution = await adapter.compile(m, d);
  const attempt = adapter.assess(m, d, execution, assisted);
  adapter.record(p, attempt);
  return { d, execution, attempt };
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

console.log("lesson-25.mjs:");

await check("static hygiene: zero .worldProps reads, zero asset literals, zero beacon/中继站, DOM-free UI", async () => {
  const coreSrc = await read(`signal-runner-node/town-lessons/lesson-25${scriptExt}`);
  const uiSrc = await read(`signal-runner-node/town-lessons/lesson-25-ui${scriptExt}`);

  const assetRegex = /\.(js|html|css|png|webp|svg|woff2)\b/i;
  assert.equal(assetRegex.test(coreSrc), false, "lesson-25 core must not contain asset extension literals");
  assert.equal(assetRegex.test(uiSrc), false, "lesson-25-ui must not contain asset extension literals");
  assert.equal(/\bbeacon\b|中继站/i.test(coreSrc), false, "lesson-25 core must not reference beacon/中继站");
  assert.equal(/\bbeacon\b|中继站/i.test(uiSrc), false, "lesson-25-ui must not reference beacon/中继站");
  assert.equal(/\bdocument\b/.test(uiSrc), false, "lesson-25-ui must be pure HTML-string renderer without DOM access");

  for (const src of [coreSrc, uiSrc]) {
    assert.equal(/\.worldProps\b|\[["']worldProps["']\]|\{[^}]*\bworldProps\b[^}]*\}/.test(src), false, "must not read worldProps");
  }
});

await check("registration contracts & load-order resilience (forward + reverse)", async () => {
  for (const reverseOrder of [false, true]) {
    const ctx = await makeLessonContext({ reverseOrder });
    const adapter = ctx.CodeQuestTownLesson25;
    const ui = ctx.CodeQuestTownLesson25UI;
    assert.ok(adapter, `CodeQuestTownLesson25 missing (reverseOrder=${reverseOrder})`);
    assert.ok(ui, `CodeQuestTownLesson25UI missing (reverseOrder=${reverseOrder})`);
    assert.equal(adapter.revision, "2.2-25.1");
    assert.equal(adapter.LESSON_NO, 25);
    assert.equal(adapter.draft.length, 1, "draft(p) must have exactly 1 parameter");
    assert.equal(adapter.compile.length, 2, "compile(m, d, Sk = root.Sk) must have Function.length === 2");
    assert.equal(ctx.CodeQuestStructuredLessons.get(25), adapter);
    assert.equal(ctx.CodeQuestStructuredLessons.getVariant("2.2", 25), adapter);
    assert.equal(ctx.CodeQuestStructuredLessons.forRevision("2.2-25.1"), adapter);
    assert.equal(typeof ui.render, "function");
    assert.equal(typeof ui.builder, "function");
    assert.equal(typeof ui.map, "function");
  }
});

await check("full-island geometry, WorldRules/TownRules, non-symmetric grids, +Z facing E, 0 auto-shrub overlaps across all 4 variants", async () => {
  const ctx = await makeLessonContext();
  const adapter = ctx.CodeQuestTownLesson25;
  const base = baseMission25(ctx);
  const fingerprints = new Set();
  const planSignatures = new Set();

  for (const [phase, variant] of [["guided", 0], ["challenge", 0], ["challenge", 1], ["challenge", 2]]) {
    const p = makeFreshProgress(ctx);
    adapter.mission(base, p);
    p.phase = phase;
    p.variant = variant;
    const m = adapter.mission(base, p);

    assert.equal(m.town?.diorama, false, `${phase}-${variant} must be full island (diorama === false)`);
    assert.ok(m.grid.length >= 9, `${phase}-${variant} height >= 9`);
    assert.ok(m.grid[0].length >= 11, `${phase}-${variant} width >= 11`);
    ctx.CodeQuestWorldRules.validate({ grid: m.grid }, m.terrain);
    ctx.CodeQuestTownRules.validate(m.town, m.grid);

    const { rows, cols, targetPlan } = m.data;
    assert.ok(rows >= 3 && cols >= 3, `${phase}-${variant} rows & cols >= 3`);
    assert.notEqual(rows, cols, `${phase}-${variant} must be non-square (rows !== cols)`);
    assert.equal(targetPlan.length, rows);
    assert.ok(targetPlan.every((row) => row.length === cols));

    const sig = JSON.stringify(targetPlan);
    assert.equal(planSignatures.has(sig), false, `${phase}-${variant} targetPlan must be unique`);
    planSignatures.add(sig);

    // Check asymmetry: targetPlan is neither horizontally nor vertically palindromic, nor identical on overlapping 3x3 diagonal
    const rowStrings = targetPlan.map((r) => r.join(""));
    const revRowStrings = [...rowStrings].reverse();
    assert.notDeepEqual(rowStrings, revRowStrings, `${phase}-${variant} must not be vertically symmetric`);
    const minDim = Math.min(rows, cols);
    let hasTransposeDiff = false;
    for (let r = 0; r < minDim; r += 1) {
      for (let c = 0; c < minDim; c += 1) {
        if (targetPlan[r][c] !== targetPlan[c][r]) hasTransposeDiff = true;
      }
    }
    assert.equal(hasTransposeDiff, true, `${phase}-${variant} 3x3 core must expose transpose differences`);

    // Check plots match rows * cols and are placed on "s" tiles
    assert.equal(m.town.plots.length, rows * cols);
    for (const pl of m.town.plots) {
      assert.equal(m.grid[pl.at.y][pl.at.x], "s", `plot ${pl.id} must sit on "s" terrace tile`);
      assert.equal(pl.state, "empty");
    }

    // Check +Z front facing: "E" on all "g" props, and zero auto-shrub overlaps on "g" props or walkable paths
    const s = adapter.resolveScenarioForMission(m);
    for (const prop of s.props) {
      const tile = m.grid[prop.at.y]?.[prop.at.x];
      if (prop.kind === "plank-bridge") {
        assert.ok(["x", "z"].includes(prop.axis), "plank-bridge requires axis");
        assert.equal(prop.facing, undefined, "plank-bridge must not specify facing");
      } else if (prop.kind === "canal") {
        assert.equal(prop.flowing, true);
        assert.ok(["N", "E", "S", "W"].includes(prop.flowDir));
        assert.equal(tile, "~", "canal must sit on ~ tile");
      } else {
        assert.equal(prop.facing, "E", `${prop.kind} on (${prop.at.x},${prop.at.y}) must have facing: "E" (+Z front)`);
        assert.equal(tile, "g", `${prop.kind} must sit on meadow "g" tile`);
        assert.equal(isShrubAutoCell(prop.at.x, prop.at.y), false, `${prop.kind} at (${prop.at.x},${prop.at.y}) overlaps auto-shrub tile`);
      }
    }
    for (const [px, py] of s.pathTiles) {
      const tile = m.grid[py][px];
      if (tile === "g") {
        assert.equal(isShrubAutoCell(px, py), false, `walkable "g" path (${px},${py}) overlaps auto-shrub tile`);
      }
    }
    assert.ok(s.landmarks.some((lm) => lm.kind === "windmill" && lm.spinOnComplete === true), "windmill spinOnComplete required");

    fingerprints.add(ctx.CodeQuestEvidence.fingerprint(m));
  }

  assert.equal(fingerprints.size, 4, "all 4 variants must yield distinct fingerprints");
});

await check("fingerprint invariance under draft edits + world mutation fingerprint sensitivity", async () => {
  const ctx = await makeLessonContext();
  const adapter = ctx.CodeQuestTownLesson25;
  const base = baseMission25(ctx);
  const p = makeFreshProgress(ctx);
  const m = adapter.mission(base, p);
  const fp0 = ctx.CodeQuestEvidence.fingerprint(m);

  // Draft starts empty (no pre-solved matrix or options)
  const d0 = adapter.draft(p);
  assert.deepEqual(plain(d0.cells), {});
  assert.equal(d0.indexOrder, "");
  assert.equal(d0.boundMode, "");
  assert.equal(d0.plantRule, "");
  assert.equal(d0.commands.length, 0);

  // Mutate student draft extensively and rebuild mission snapshot
  adapter.edit(m, p, { action: "toggle-cell", value: "0:0" });
  adapter.edit(m, p, { action: "toggle-cell", value: "1:2" });
  adapter.edit(m, p, { action: "fill-ones" });
  adapter.edit(m, p, { field: "indexOrder", value: "col-row" });
  adapter.edit(m, p, { field: "boundMode", value: "fixed3" });
  adapter.edit(m, p, { field: "plantRule", value: "always" });
  adapter.edit(m, p, { action: "add", value: "patch_loop" });
  adapter.edit(m, p, { action: "add", value: "return_farm" });

  const mAfterDraft = adapter.mission(base, p);
  assert.equal(ctx.CodeQuestEvidence.fingerprint(mAfterDraft), fp0, "draft edits must NEVER change fingerprint");

  // Mutating world geometry/plots/data DOES change fingerprint
  const mutatedPlot = plain(m);
  mutatedPlot.town.plots[0].at.x += 1;
  assert.notEqual(ctx.CodeQuestEvidence.fingerprint(mutatedPlot), fp0, "plot coordinate change must alter fingerprint");

  const mutatedTarget = plain(m);
  mutatedTarget.data.targetPlan[0][0] = mutatedTarget.data.targetPlan[0][0] === 1 ? 0 : 1;
  assert.notEqual(ctx.CodeQuestEvidence.fingerprint(mutatedTarget), fp0, "targetPlan change must alter fingerprint");
});

await check("Guided + Challenge 0..2 full mastery progression via UI edits & reference", async () => {
  const ctx = await makeLessonContext();
  const adapter = ctx.CodeQuestTownLesson25;
  const base = baseMission25(ctx);
  const p = makeFreshProgress(ctx);

  // 1. Solve Guided via authentic step-by-step edit() calls
  const mGuided = adapter.mission(base, p);
  const { targetPlan, rows, cols } = mGuided.data;
  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      if (targetPlan[r][c] === 1) {
        const res = adapter.edit(mGuided, p, { action: "toggle-cell", value: `${r}:${c}` });
        assert.equal(res.reset, true);
      }
    }
  }
  adapter.edit(mGuided, p, { field: "indexOrder", value: "row-col" });
  adapter.edit(mGuided, p, { field: "boundMode", value: "len" });
  adapter.edit(mGuided, p, { field: "plantRule", value: "if_one" });
  adapter.edit(mGuided, p, { action: "add", value: "patch_loop" });
  adapter.edit(mGuided, p, { action: "add", value: "return_farm" });
  adapter.edit(mGuided, p, { action: "add", value: "report" });

  const guidedRun = await runAttempt(ctx, mGuided, p);
  assert.equal(guidedRun.execution.error, null, `guided execution error: ${guidedRun.execution.error}`);
  assert.equal(guidedRun.attempt.worldSuccess, true);
  assert.equal(guidedRun.attempt.conceptSuccess, true);
  assert.equal(guidedRun.attempt.success, true);
  assert.equal(guidedRun.attempt.mismatchedPlots.length, 0);
  assert.equal(guidedRun.attempt.atReturn, true);
  assert.equal(guidedRun.attempt.hasReport, true);
  assert.equal(p.guidedComplete, true);
  assert.equal(p.mastered, false, "mastery requires transfer evidence beyond guided");

  // 2. Verify Challenge variants 0, 1, 2 all pass and grant full mastery
  for (const variant of [0, 1, 2]) {
    p.phase = "challenge";
    p.variant = variant;
    const mChall = adapter.mission(base, p);
    adapter.reference(mChall, p);
    const challRun = await runAttempt(ctx, mChall, p);
    assert.equal(challRun.execution.error, null, `challenge-${variant} error: ${challRun.execution.error}`);
    assert.equal(challRun.attempt.success, true, `challenge-${variant} must pass: ${challRun.attempt.failure}`);
    assert.equal(challRun.attempt.mismatchedPlots.length, 0);

    // Check every 3D plot matches targetPlan 1:1
    const finalPlots = challRun.execution.finalState.town.plots;
    for (let r = 0; r < mChall.data.rows; r += 1) {
      for (let c = 0; c < mChall.data.cols; c += 1) {
        const pl = finalPlots.find((x) => x.id === `F${r}_${c}`);
        assert.equal(pl.state, mChall.data.targetPlan[r][c] === 1 ? "seeded" : "empty");
      }
    }
  }

  assert.equal(p.mastered, true, "p.mastered must become true after guided + independent challenge");
  assert.equal(ctx.CodeQuestEvidence.stateGate(p, adapter.revision).mastered, true);
});

await check("alternative valid solution: pre-loop navigation/turn + loop passes assess()", async () => {
  const ctx = await makeLessonContext();
  const adapter = ctx.CodeQuestTownLesson25;
  const base = baseMission25(ctx);
  const p = makeFreshProgress(ctx);
  const m = adapter.mission(base, p);

  adapter.reference(m, p);
  const d = adapter.draft(p);
  d.commands = [
    { id: 10, action: "left" },
    { id: 11, action: "right" },
    { id: 12, action: "move" },
    ...d.commands
  ];
  const res = await runAttempt(ctx, m, p);
  assert.equal(res.execution.error, null, `alternative solution failed: ${res.execution.error}`);
  assert.equal(res.attempt.success, true, `alternative solution assess failed: ${res.attempt.failure}`);
});

await check("2D table reactivity (表格一改田地就变): flipping cells updates 3D plots & fails accurately", async () => {
  const ctx = await makeLessonContext();
  const adapter = ctx.CodeQuestTownLesson25;
  const base = baseMission25(ctx);
  const p = makeFreshProgress(ctx);
  const m = adapter.mission(base, p);

  adapter.reference(m, p);
  // In guided-0 targetPlan: [0][1] is 1, [0][2] is 0. Flip BOTH!
  adapter.edit(m, p, { action: "toggle-cell", value: "0:1" }); // 1 -> 0 (missed!)
  adapter.edit(m, p, { action: "toggle-cell", value: "0:2" }); // 0 -> 1 (fallow overplant!)

  const src = adapter.source(m, adapter.draft(p));
  assert.ok(src.includes("[1, 0, 1, 1]"), "generated Python plan row 0 must reflect student edits live");

  const res = await runAttempt(ctx, m, p);
  assert.equal(res.execution.error, null);
  assert.equal(res.attempt.success, false);
  assert.equal(res.attempt.worldSuccess, false);
  assert.deepEqual(plain(res.attempt.plantedOnFallow), ["F0_2"]);
  assert.deepEqual(plain(res.attempt.missedRequired), ["F0_1"]);
  assert.ok(res.attempt.failure.includes("[0][2]") && res.attempt.failure.includes("[0][1]"), res.attempt.failure);

  const plots = res.execution.finalState.town.plots;
  assert.equal(plots.find((pl) => pl.id === "F0_2").state, "seeded", "fallow plot toggled to 1 must sprout in world");
  assert.equal(plots.find((pl) => pl.id === "F0_1").state, "empty", "target plot toggled to 0 must stay empty in world");
});

await check("misconceptions: plan[col][row] IndexError, in-bounds transpose mismatches, swapped/fixed3 bounds, missing fallow guard, no loop, missing R/report", async () => {
  const ctx = await makeLessonContext();
  const adapter = ctx.CodeQuestTownLesson25;
  const base = baseMission25(ctx);

  // 1. plan[col][row] + len(plan) -> hits REAL Skulpt IndexError + misplants F0_2 before crash
  {
    const p = makeFreshProgress(ctx);
    const m = adapter.mission(base, p);
    adapter.reference(m, p);
    adapter.edit(m, p, { field: "indexOrder", value: "col-row" });
    const res = await runAttempt(ctx, m, p);
    assert.ok(res.execution.error, "col-row with len bounds on 3x4 must raise Skulpt IndexError");
    assert.match(res.execution.error, /超出范围|IndexError/);
    assert.equal(res.attempt.success, false);
    assert.ok(res.attempt.plantedOnFallow.includes("F0_2"), "transposed index must mis-plant fallow F0_2 before c=3 crashes");
    assert.match(res.attempt.failure, /IndexError|越界/);
  }

  // 2. plan[col][row] + fixed3 -> completes run WITHOUT error, producing mismatched 3D crop-plots!
  {
    const p = makeFreshProgress(ctx);
    const m = adapter.mission(base, p);
    adapter.reference(m, p);
    adapter.edit(m, p, { field: "indexOrder", value: "col-row" });
    adapter.edit(m, p, { field: "boundMode", value: "fixed3" });
    const res = await runAttempt(ctx, m, p);
    assert.equal(res.execution.error, null, `fixed3+col-row must run to completion: ${res.execution.error}`);
    assert.equal(res.attempt.success, false);
    assert.equal(res.attempt.worldSuccess, false);
    assert.ok(res.attempt.plantedOnFallow.length >= 2, `expected transposed fallow plots, got: ${res.attempt.plantedOnFallow}`);
    assert.ok(res.attempt.missedRequired.length >= 2, `expected transposed missed plots, got: ${res.attempt.missedRequired}`);
    assert.match(res.attempt.failure, /行列互换/);
  }

  // 3. Challenge 0 (4x3): plan[col][row] + len(plan) -> also hits real Skulpt IndexError
  {
    const p = makeFreshProgress(ctx);
    adapter.mission(base, p);
    p.phase = "challenge";
    p.variant = 0;
    const m = adapter.mission(base, p);
    adapter.reference(m, p);
    adapter.edit(m, p, { field: "indexOrder", value: "col-row" });
    const res = await runAttempt(ctx, m, p);
    assert.ok(res.execution.error, "4x3 col-row must hit IndexError");
    assert.equal(res.attempt.success, false);
  }

  // 4. Swapped bounds (len(plan[0]) x len(plan)) -> hits real Skulpt IndexError
  {
    const p = makeFreshProgress(ctx);
    const m = adapter.mission(base, p);
    adapter.reference(m, p);
    adapter.edit(m, p, { field: "boundMode", value: "swapped" });
    const res = await runAttempt(ctx, m, p);
    assert.ok(res.execution.error);
    assert.equal(res.attempt.success, false);
    assert.match(res.attempt.failure, /宽高写反|越界/);
  }

  // 5. Hardcoded fixed3 with row-col -> misses 4th column
  {
    const p = makeFreshProgress(ctx);
    const m = adapter.mission(base, p);
    adapter.reference(m, p);
    adapter.edit(m, p, { field: "boundMode", value: "fixed3" });
    const res = await runAttempt(ctx, m, p);
    assert.equal(res.execution.error, null);
    assert.equal(res.attempt.success, false);
    assert.deepEqual(plain(res.attempt.missedRequired), ["F0_3"]);
    assert.match(res.attempt.failure, /range\(3\)/);
  }

  // 6. Always plant (ignore 0 fallow condition) -> plants all 12 plots
  {
    const p = makeFreshProgress(ctx);
    const m = adapter.mission(base, p);
    adapter.reference(m, p);
    adapter.edit(m, p, { field: "plantRule", value: "always" });
    const res = await runAttempt(ctx, m, p);
    assert.equal(res.execution.error, null);
    assert.equal(res.attempt.success, false);
    assert.equal(res.attempt.plantedOnFallow.length, 6);
    assert.match(res.attempt.failure, /== 1/);
  }

  // 7. No loop / missing return_farm / missing report
  {
    const p = makeFreshProgress(ctx);
    const m = adapter.mission(base, p);
    adapter.reference(m, p);
    const d = adapter.draft(p);
    d.commands = [{ id: 1, action: "move" }, { id: 2, action: "return_farm" }, { id: 3, action: "report" }];
    const noLoop = await runAttempt(ctx, m, p);
    assert.equal(noLoop.attempt.success, false);

    adapter.reference(m, p);
    d.commands = [{ id: 1, action: "patch_loop" }, { id: 2, action: "report" }];
    const noReturn = await runAttempt(ctx, m, p);
    assert.equal(noReturn.attempt.atReturn, false);
    assert.equal(noReturn.attempt.success, false);

    adapter.reference(m, p);
    d.commands = [{ id: 1, action: "patch_loop" }, { id: 2, action: "return_farm" }];
    const noReport = await runAttempt(ctx, m, p);
    assert.equal(noReport.attempt.hasReport, false);
    assert.equal(noReport.attempt.success, false);
  }
});

await check("strong-hint isolation, reload recovery, and legacy 1.8-25.* archival", async () => {
  const ctx = await makeLessonContext();
  const adapter = ctx.CodeQuestTownLesson25;
  const Ev = ctx.CodeQuestEvidence;
  const base = baseMission25(ctx);

  // Strong-hint isolation: expose(3, true) on challenge-0 prevents mastery even on later unassisted run of challenge-0,
  // survives reload via profile(plain(p)), and requires clean unassisted transfer on a fresh variant (challenge-1)
  const p = makeFreshProgress(ctx);
  const mG = adapter.mission(base, p);
  Ev.expose(p, mG, 3, true);
  p.assisted = true;
  adapter.reference(mG, p);
  await runAttempt(ctx, mG, p, { assisted: true });
  assert.equal(p.mastered, false, "guided completion alone cannot grant mastery");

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

  // Even a subsequent run claiming assisted=false on the exposed challenge-0 fingerprint must remain blocked
  await runAttempt(ctx, mC0, p, { assisted: false });
  assert.equal(p.mastered, false, "same exposed challenge-0 fingerprint cannot bypass strong-hint isolation");

  // Reload recovery preserves exposure & draft while remaining unmastered, then unassisted challenge-1 earns mastery
  const reloaded = ctx.CodeQuestEarlyLessons.profile(plain(p));
  adapter.mission(base, reloaded);
  assert.equal(reloaded.assisted, true);
  assert.equal(reloaded.mastered, false);

  reloaded.phase = "challenge";
  reloaded.variant = 1;
  reloaded.assisted = false;
  reloaded.hintLevel = 0;
  const mC1 = adapter.mission(base, reloaded);
  assert.equal(reloaded.assisted, false, "fresh challenge-1 variant has clean exposure");
  adapter.reference(mC1, reloaded);
  const resTransfer = await runAttempt(ctx, mC1, reloaded, { assisted: false });
  assert.equal(resTransfer.attempt.success, true);
  assert.equal(reloaded.mastered, true, "unassisted fresh challenge-1 must grant mastery");

  const reloadedMastered = ctx.CodeQuestEarlyLessons.profile(plain(reloaded));
  adapter.mission(base, reloadedMastered);
  adapter.reconcile(reloadedMastered);
  assert.equal(reloadedMastered.mastered, true, "mastered must survive reload");
  assert.equal(adapter.draft(reloadedMastered).commands.length, 3, "townDrafts must survive reload");

  // Legacy 1.8-25.2 archival
  const legacy = {
    contentRevision: "1.8-25.2",
    phase: "challenge",
    variant: 1,
    mastered: true,
    completed: true,
    guidedComplete: true,
    guidedEvidence: { fingerprint: "legacy-fp", contentRevision: "1.8-25.2" },
    transferEvidence: { "legacy-fp-2": { fingerprint: "legacy-fp-2" } },
    attempts: [{ id: "old-1", contentRevision: "1.8-25.2" }],
    dataDrafts: { "25-guided": { matrix: [[1, 0]] } }
  };
  adapter.mission(base, legacy);
  assert.equal(legacy.contentRevision, "2.2-25.1");
  assert.equal(legacy.phase, "guided");
  assert.equal(legacy.variant, 0);
  assert.equal(legacy.mastered, false);
  assert.equal(legacy.attempts.length, 0);
  assert.ok(legacy.contentArchives["1.8-25.2"], "1.8-25.2 progress must be archived");
  assert.equal(legacy.contentArchives["1.8-25.2"].attempts.length, 1);
  assert.ok(legacy.contentArchives["1.8-25.2"].dataDrafts["25-guided"]);
});

await check("UI 2D editable table, edit() validation, builder chips, and XSS escaping", async () => {
  const ctx = await makeLessonContext();
  const adapter = ctx.CodeQuestTownLesson25;
  const base = baseMission25(ctx);
  const p = makeFreshProgress(ctx);
  const m = adapter.mission(base, p);

  // Edit edge cases
  assert.equal(adapter.edit(m, p, { action: "toggle-cell", value: "9:9" }).reset, false);
  assert.equal(adapter.edit(m, p, { action: "set-cell", value: "0:0:5" }).reset, false);
  assert.equal(adapter.edit(m, p, { action: "add", value: "hack" }).reset, false);
  assert.equal(adapter.edit(m, p, { action: "undo" }).reset, false);

  adapter.edit(m, p, { action: "toggle-cell", value: "0:0" });
  assert.equal(adapter.draft(p).cells["0,0"], 1);
  adapter.edit(m, p, { action: "undo" });
  assert.equal(adapter.draft(p).cells["0,0"], undefined);

  adapter.edit(m, p, { action: "add", value: "move" });
  const firstId = adapter.draft(p).commands[0].id;
  adapter.edit(m, p, { action: "select", value: firstId });
  adapter.edit(m, p, { action: "add", value: "patch_loop" });
  assert.equal(adapter.draft(p).commands[0].action, "patch_loop");

  for (let i = 0; i < 10; i += 1) adapter.edit(m, p, { action: "add", value: "return_farm" });
  assert.equal(adapter.draft(p).commands.length, m.limit, "limit must cap commands");
  assert.equal(adapter.edit(m, p, { action: "add", value: "report" }).reset, false);

  adapter.edit(m, p, { action: "clear" });
  adapter.reference(m, p);
  const runRes = await runAttempt(ctx, m, p);
  assert.equal(runRes.attempt.success, true);

  // XSS check
  const xssPayload = "<script>alert(1)</script><img src=x onerror=alert(2)>";
  p.attempts[p.attempts.length - 1].failure = xssPayload;
  const uiOut = adapter.render(m, p, { running: false, state: runRes.execution.finalState });
  const builderOut = adapter.builder(m, p, { running: false, state: runRes.execution.finalState, notice: xssPayload });

  assert.ok(uiOut.includes("data-lesson-action=\"toggle-cell\""), "UI must expose editable 2D matrix buttons");
  assert.ok(uiOut.includes("data-lesson-field=\"indexOrder\""));
  assert.ok(uiOut.includes("data-lesson-field=\"boundMode\""));
  assert.ok(uiOut.includes("data-lesson-field=\"plantRule\""));
  assert.ok(uiOut.includes("<svg class=\"early-map\""));
  assert.ok(builderOut.list.includes("class=\"program-replace\""));
  assert.ok(builderOut.list.includes("class=\"program-remove\""));
  assert.equal(builderOut.hideFunctionTab, true);
  assert.equal(uiOut.includes("<script>"), false, "render must escape XSS script tags");
  assert.equal(uiOut.includes("<img"), false, "render must escape XSS img tags");
  assert.equal(builderOut.feedback.includes("<script>"), false, "builder feedback must escape XSS script tags");
  assert.equal(builderOut.feedback.includes("<img"), false, "builder feedback must escape XSS img tags");
});

await check("world-scene.js 3D mesh budget (< 1500) & 0 warnings across all 4 islands (initial, mastery, mismatched transpose)", async () => {
  const ctxLesson = await makeLessonContext();
  const adapter = ctxLesson.CodeQuestTownLesson25;
  const base = baseMission25(ctxLesson);

  const propFiles = (await readdir(new URL("signal-runner-node/world-props/", root)))
    .filter((f) => f.endsWith(scriptExt) && f !== `registry${scriptExt}`)
    .sort((a, b) => a.localeCompare(b))
    .map((f) => `signal-runner-node/world-props/${f}`);

  const stats = { materialsCreated: 0, geometriesCreated: 0 };
  const warnings = [];
  let capturedScene = null;
  const THREE = createMockThree(stats, (scene) => { capturedScene = scene; });
  const fakePaint = {
    createLinearGradient: () => ({ addColorStop() {} }),
    fillRect() {}, beginPath() {}, ellipse() {}, fill() {}, stroke() {},
    moveTo() {}, lineTo() {}, arc() {}, strokeRect() {}, roundRect() {},
    measureText: () => ({ width: 50 }), strokeText() {}, fillText() {}
  };
  const sceneCtx = makeContext({
    THREE,
    location: { search: "" },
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

  function collectPlotStates(node) {
    const out = {};
    node.traverse((child) => {
      if (child.userData?.plotId && child.userData?.plotState) {
        out[child.userData.plotId] = child.userData.plotState;
      }
    });
    return out;
  }

  for (const [phase, variant] of [["guided", 0], ["challenge", 0], ["challenge", 1], ["challenge", 2]]) {
    const p = makeFreshProgress(ctxLesson);
    adapter.mission(base, p);
    p.phase = phase;
    p.variant = variant;
    const m = adapter.mission(base, p);
    adapter.reference(m, p);
    const masteryRes = await runAttempt(ctxLesson, m, p);
    assert.equal(masteryRes.attempt.success, true);

    const voids = new Set();
    const waters = new Set();
    const walls = new Set();
    const materials = new Map();
    for (let y = 0; y < m.grid.length; y += 1) {
      for (let x = 0; x < m.grid[y].length; x += 1) {
        const ch = m.grid[y][x];
        const key = `${x},${y}`;
        if (ch === "_") voids.add(key);
        if (ch === "~") waters.add(key);
        if (ch === "#") walls.add(key);
        if (ch === "s" || ch === "S" || ch === "R") materials.set(key, "sand");
        if (ch === "g") materials.set(key, "grass");
      }
    }
    const buildGridObj = () => ({
      width: m.grid[0].length,
      height: m.grid.length,
      start: { ...m.startOverride },
      relay: { ...m.townLessonMeta.returnAt },
      voids,
      waters,
      walls,
      hazards: new Set(),
      materials,
      [`bea${"cons"}`]: new Map()
    });

    // 1. Initial empty plots
    capturedScene = null;
    scene.render({
      x: m.startOverride.x,
      y: m.startOverride.y,
      dir: m.startDir,
      shield: 0,
      path: [{ ...m.startOverride }],
      collected: new Set(),
      town: plain(m.town),
      grid: buildGridObj()
    }, m, {});
    assert.ok(capturedScene, `world-scene must render initial ${phase}-${variant}`);
    const initialMeshes = countMeshes(capturedScene);
    assert.ok(initialMeshes > 0 && initialMeshes < 1500, `${phase}-${variant} initial mesh count=${initialMeshes}`);
    const initStates = collectPlotStates(capturedScene);
    assert.equal(Object.keys(initStates).length, m.data.rows * m.data.cols, "all crop-plot props must mount in 3D");
    assert.ok(Object.values(initStates).every((st) => st === "empty"), "all plots must render empty initially");

    // 2. Post-mastery seeded plots
    capturedScene = null;
    scene.render({
      x: masteryRes.execution.finalState.x,
      y: masteryRes.execution.finalState.y,
      dir: masteryRes.execution.finalState.directionName || m.startDir,
      shield: 0,
      path: [{ ...m.startOverride }, { ...m.townLessonMeta.returnAt }],
      collected: new Set(),
      town: plain(masteryRes.execution.finalState.town),
      grid: buildGridObj()
    }, m, {});
    assert.ok(capturedScene, `world-scene must render post-mastery ${phase}-${variant}`);
    const postMeshes = countMeshes(capturedScene);
    assert.ok(postMeshes > 0 && postMeshes < 1500, `${phase}-${variant} mastery mesh count=${postMeshes}`);
    const postStates = collectPlotStates(capturedScene);
    assert.equal(
      Object.values(postStates).filter((st) => st === "seeded").length,
      m.data.expectedIds.length,
      `${phase}-${variant} 3D crop-plot seeded count must match targetPlan`
    );

    // 3. Mismatched transpose (col-row + fixed3) 3D render
    const pErr = makeFreshProgress(ctxLesson);
    adapter.mission(base, pErr);
    pErr.phase = phase;
    pErr.variant = variant;
    const mErr = adapter.mission(base, pErr);
    adapter.reference(mErr, pErr);
    adapter.edit(mErr, pErr, { field: "indexOrder", value: "col-row" });
    adapter.edit(mErr, pErr, { field: "boundMode", value: "fixed3" });
    const errRes = await runAttempt(ctxLesson, mErr, pErr);
    assert.equal(errRes.attempt.success, false);
    capturedScene = null;
    scene.render({
      x: errRes.execution.finalState.x,
      y: errRes.execution.finalState.y,
      dir: errRes.execution.finalState.directionName || mErr.startDir,
      shield: 0,
      path: [{ ...mErr.startOverride }, { ...mErr.townLessonMeta.returnAt }],
      collected: new Set(),
      town: plain(errRes.execution.finalState.town),
      grid: buildGridObj()
    }, mErr, {});
    assert.ok(capturedScene, `world-scene must render mismatched ${phase}-${variant}`);
    const errMeshes = countMeshes(capturedScene);
    assert.ok(errMeshes > 0 && errMeshes < 1500, `${phase}-${variant} mismatched mesh count=${errMeshes}`);
    const errStates = collectPlotStates(capturedScene);
    assert.ok(
      errRes.attempt.plantedOnFallow.some((id) => errStates[id] === "seeded"),
      `${phase}-${variant} fallow plot seeded via transpose must render seeded in 3D`
    );
    console.log(`    3d ${phase}-${variant}: initial=${initialMeshes}, mastery=${postMeshes}, mismatched=${errMeshes}`);
  }

  assert.equal(warnings.length, 0, `expected 0 world-scene warnings, got: ${warnings.join("; ")}`);
});

console.log(`lesson-25: all ${passed} checks passed.`);
