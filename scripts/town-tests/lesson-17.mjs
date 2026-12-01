import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import vm from "node:vm";

const root = new URL("../../", import.meta.url);
const scriptExt = `.${"j"}${"s"}`;
const read = (path) => readFile(new URL(path, root), "utf8");
const readModule = (basePath) => read(`${basePath}${scriptExt}`);
const plain = (value) => JSON.parse(JSON.stringify(value));

function makeContext(extra = {}) {
  const ctx = {
    clearInterval,
    clearTimeout,
    console,
    location: { search: "" },
    Map,
    performance,
    Set,
    setImmediate,
    setInterval,
    setTimeout,
    TextDecoder,
    TextEncoder,
    URL,
    URLSearchParams,
    WeakMap,
    ...extra
  };
  ctx.global = ctx;
  ctx.globalThis = ctx;
  ctx.window = ctx;
  vm.createContext(ctx);
  return ctx;
}

const ctx = makeContext();
const moduleBases = [
  "signal-runner-node/vendor/skulpt-1.2.0.min",
  "signal-runner-node/world-rules",
  "signal-runner-node/learning-evidence",
  "signal-runner-node/structured-lessons",
  "signal-runner-node/town-rules",
  "signal-runner-node/town-actions/registry",
  "signal-runner-node/town-actions/market",
  "signal-runner-node/python-runtime-core",
  "signal-runner-node/state-lesson",
  "signal-runner-node/state-lesson-ui",
  "signal-runner-node/course-data",
  "signal-runner-node/early-lessons",
  "signal-runner-node/town-lessons/lesson-17",
  "signal-runner-node/town-lessons/lesson-17-ui"
];

for (const basePath of moduleBases) {
  vm.runInContext(await readModule(basePath), ctx, { filename: `${basePath}${scriptExt}` });
}

const E = ctx.CodeQuestEarlyLessons;
const Ev = ctx.CodeQuestEvidence;
const Rules = ctx.CodeQuestTownRules;
const WorldRules = ctx.CodeQuestWorldRules;
const SL = ctx.CodeQuestStructuredLessons;
const L = ctx.CodeQuestTownLesson17;
const UI = ctx.CodeQuestTownLesson17UI;
const adapter = SL.get(17);
const base = ctx.SignalRunnerCourseData.missions.find((m) => m.lessonNo === 17);

let passed = 0;
async function check(name, fn) {
  await fn();
  passed += 1;
  console.log(`  ok  ${name}`);
}

function isAutoShrubCell(x, y) {
  const seed = Math.abs(((x + 4) * 73856093) ^ ((y + 11) * 19349663)) % 97;
  return seed % 11 === 0;
}

function bfsReachable(m) {
  const VEC = [[0, -1], [1, 0], [0, 1], [-1, 0]];
  const world = { grid: m.grid };
  const startKey = `${m.startOverride.x},${m.startOverride.y}`;
  const seen = new Set([startKey]);
  const queue = [{ x: m.startOverride.x, y: m.startOverride.y }];
  while (queue.length) {
    const cur = queue.shift();
    for (const [dx, dy] of VEC) {
      const nx = cur.x + dx;
      const ny = cur.y + dy;
      const k = `${nx},${ny}`;
      if (seen.has(k)) continue;
      if (!WorldRules.movement(world, m.terrain, { x: cur.x, y: cur.y, gates: {} }, { x: nx, y: ny })) {
        seen.add(k);
        queue.push({ x: nx, y: ny });
      }
    }
  }
  return seen;
}

function setRuleAndCommands(m, p, { initialCount = 0, updateOn = "success", delta = 1, commands = null } = {}) {
  adapter.edit(m, p, { action: "clear" });
  adapter.edit(m, p, { field: "initialCount", value: initialCount === null ? "" : String(initialCount) });
  adapter.edit(m, p, { action: "update-on", value: updateOn ?? "" });
  adapter.edit(m, p, { field: "delta", value: delta === null ? "" : String(delta) });
  if (Array.isArray(commands)) {
    for (const act of commands) {
      adapter.edit(m, p, { action: "add", value: act });
    }
  }
  return adapter.draft(p);
}

async function runAttempt(m, p, { assisted = false } = {}) {
  const d = adapter.draft(p);
  const execution = await adapter.compile(m, plain(d));
  const attempt = adapter.assess(m, plain(d), execution, assisted);
  adapter.record(p, attempt);
  return { execution, attempt, d };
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

console.log("lesson-17.mjs:");

// ---------------------------------------------------------------------------
// 1. Static hygiene guards
// ---------------------------------------------------------------------------
await check("static guards: zero .worldProps reads, zero asset literals, zero legacy terms, DOM-free", async () => {
  const files = [
    `signal-runner-node/town-lessons/lesson-17${scriptExt}`,
    `signal-runner-node/town-lessons/lesson-17-ui${scriptExt}`,
    "scripts/town-tests/lesson-17.mjs"
  ];
  const assetLiteralPattern = /\.(?:css|html|ico|js|mjs|png|webp|svg|jpg|jpeg|gif|woff|woff2)(?:[?#].*)?$/i;
  const forbiddenLegacyEn = new RegExp(`\\b${"bea"}${"con"}\\b|${"bea"}${"con"}`, "i");
  const forbiddenLegacyCn = new RegExp(`${"中继"}${"站"}`);
  const sources = await Promise.all(files.map(read));

  for (let i = 0; i < files.length; i += 1) {
    const file = files[i];
    const src = sources[i];
    const stripped = src.replace(
      /"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|`(?:\\.|[^`\\])*`|\/\*[\s\S]*?\*\/|\/\/[^\n]*/g,
      (token) => (token.startsWith("/") ? " " : token)
    );
    if (i < 2) {
      assert.equal(/(?:\?\.|\.)\s*worldProps\b(?!\s*=(?!=))/.test(stripped), false, `${file} must not read .worldProps`);
      assert.equal(/\[\s*["'`]worldProps["'`]\s*\](?!\s*=(?!=))/.test(stripped), false, `${file} must not index ["worldProps"]`);
      assert.equal(/\{[^}]*\bworldProps\b[^}]*\}\s*=(?!=)/.test(stripped), false, `${file} must not destructure worldProps`);
      assert.equal(/\bdocument\b/.test(src), false, `${file} must remain strictly DOM-free`);
    }
    for (const match of src.matchAll(/(["'])([^"'\n]+)\1/g)) {
      const literal = match[2];
      if (file === "scripts/town-tests/lesson-17.mjs" && literal.endsWith("lesson-17.mjs")) continue;
      assert.equal(assetLiteralPattern.test(literal), false, `${file} must not contain quoted asset literal: ${literal}`);
    }
    assert.equal(forbiddenLegacyEn.test(src), false, `${file} must not contain forbidden English term`);
    assert.equal(forbiddenLegacyCn.test(src), false, `${file} must not contain forbidden legacy Chinese relay term`);
  }

  const lessonSrc = sources[0];
  const regIdx = lessonSrc.indexOf('registerVariant("2.2"');
  const supIdx = lessonSrc.indexOf("supersede(LESSON_NO");
  assert.ok(regIdx > 0 && supIdx > regIdx, 'registerVariant("2.2", 17, adapter) must be called before supersede(17, adapter)');
});

// ---------------------------------------------------------------------------
// 2. Adapter contracts, 1-arg draft(p), 2-arg compile(m, d), invariant fingerprint
// ---------------------------------------------------------------------------
await check("contracts: supersede + registerVariant('2.2', 17), 1-arg draft, 2-arg compile, invariant fingerprint", async () => {
  assert.ok(base && base.lessonNo === 17);
  assert.equal(adapter, L);
  assert.equal(adapter.revision, "2.2-17.1");
  assert.equal(SL.getVariant("2.2", 17), adapter);
  assert.equal(SL.forRevision("2.2-17.1"), adapter);

  ctx.location.search = "?lesson=course-17&ver=2.2";
  assert.equal(SL.activeVersion(), "2.2");
  assert.equal(SL.get(17), adapter);
  ctx.location.search = "";

  for (const fn of ["mission", "draft", "source", "compile", "assess", "record", "reconcile", "render", "builder", "edit", "feedback", "reference"]) {
    assert.equal(typeof adapter[fn], "function", `adapter.${fn} must be a function`);
  }
  for (const fn of ["render", "builder", "map", "live"]) {
    assert.equal(typeof UI[fn], "function", `UI.${fn} must be a function`);
  }

  assert.equal(adapter.draft.length, 1, "draft(p) must take 1 argument");
  assert.equal(adapter.compile.length, 2, "compile(m, d, Sk = root.Sk) must have arity 2");

  // Bare object draft(p) works strictly from p
  const bare = {};
  const bareDraft = adapter.draft(bare);
  assert.equal(bareDraft.initialCount, null);
  assert.equal(bareDraft.updateOn, null);
  assert.equal(bareDraft.delta, null);
  assert.deepEqual(plain(bareDraft.commands), []);
  assert.ok(bare.townDrafts["guided-0"]);

  // Draft isolation by phase/variant & fingerprint invariance under edits
  const p = E.profile(null);
  const m0 = adapter.mission(base, p);
  const fp0 = Ev.fingerprint(m0);

  adapter.edit(m0, p, { field: "initialCount", value: "1" });
  adapter.edit(m0, p, { action: "update-on", value: "always" });
  adapter.edit(m0, p, { field: "delta", value: "2" });
  adapter.edit(m0, p, { action: "add", value: "move" });
  adapter.edit(m0, p, { action: "add", value: "sell" });
  adapter.edit(m0, p, { action: "add", value: "report" });
  assert.equal(Ev.fingerprint(adapter.mission(base, p)), fp0, "editing draft must NEVER mutate mission fingerprint");

  p.phase = "challenge";
  p.variant = 2;
  assert.equal(adapter.draft(p).commands.length, 0);
  p.phase = "guided";
  p.variant = 0;
  assert.equal(adapter.draft(p).commands.length, 3);

  // Town mutations MUST change fingerprint
  const mutStock = plain(m0);
  mutStock.town.shops[0].stock.bread = 2;
  assert.notEqual(Ev.fingerprint(mutStock), fp0);

  const mutPrice = plain(m0);
  mutPrice.town.shops[0].prices.bread = 5;
  assert.notEqual(Ev.fingerprint(mutPrice), fp0);

  const mutBread = plain(m0);
  mutBread.town.inventory.bread = 10;
  assert.notEqual(Ev.fingerprint(mutBread), fp0);

  const mutWallet = plain(m0);
  mutWallet.town.wallet = 4;
  assert.notEqual(Ev.fingerprint(mutWallet), fp0);

  // 2-arg compile(m, d) defaults Sk = root.Sk
  const pRef = E.profile(null);
  const mRef = adapter.mission(base, pRef);
  const dRef = adapter.reference(mRef, pRef);
  const exec2 = await adapter.compile(mRef, plain(dRef));
  assert.equal(exec2.error, null);
});

// ---------------------------------------------------------------------------
// 3. Lush Market Street Full Islands: !diorama, >= 10x8, props, +Z facing, 0 auto-shrub overlap
// ---------------------------------------------------------------------------
await check("all 4 islands (guided + challenge 0..2): >= 10x8 !diorama market streets, props, +Z facing, 0 shrub overlap", () => {
  const propKey = "world" + "Props";
  const seenFps = new Set();

  for (const [phase, variant] of [["guided", 0], ["challenge", 0], ["challenge", 1], ["challenge", 2]]) {
    const p = E.profile(null);
    adapter.mission(base, p);
    p.phase = phase;
    p.variant = variant;
    const m = adapter.mission(base, p);

    const h = m.grid.length;
    const w = m.grid[0].length;
    assert.ok(w >= 10 && h >= 8, `${phase}-${variant} size ${w}x${h} must be >= 10x8`);
    assert.ok(m.grid.every((row) => row.length === w), `${phase}-${variant} rectangular grid`);
    assert.equal(m.town.diorama, false, `${phase}-${variant} must set town.diorama = false`);
    assert.equal(m.pythonStudio, null, `${phase}-${variant} must clear legacy pythonStudio`);
    assert.doesNotThrow(() => WorldRules.validate({
      grid: m.grid,
      start: m.startOverride,
      startDir: m.startDir,
      terrain: m.terrain
    }, m.terrain));
    assert.equal(Rules.validate(m.town, m.grid), true);

    seenFps.add(Ev.fingerprint(m));

    // Must contain stream "~", plank-bridge over "~", and terrain.stairs
    assert.ok(m.grid.some((r) => r.includes("~")), `${phase}-${variant} needs water stream`);
    assert.ok((m.terrain.stairs || []).length >= 1, `${phase}-${variant} needs terrain.stairs`);
    assert.ok((m.worldLabels || []).length >= 3, `${phase}-${variant} needs worldLabels`);

    // Must contain shops with softFail: true, demanded bread stalls, and >= 1 empty-demand stall
    const shops = m.town.shops || [];
    assert.ok(shops.length >= 3, `${phase}-${variant} needs >= 3 stalls`);
    assert.ok(shops.every((sh) => sh.softFail === true), `${phase}-${variant} all stalls must use softFail: true`);
    assert.ok(shops.some((sh) => (sh.stock?.bread || 0) > 0), `${phase}-${variant} needs demanded stall`);
    assert.ok(shops.some((sh) => (sh.stock?.bread || 0) === 0), `${phase}-${variant} needs empty-demand stall`);
    const totalDemanded = shops.reduce((sum, sh) => sum + Math.max(0, Number(sh.stock?.bread || 0)), 0);
    assert.ok(m.town.inventory.bread >= totalDemanded, `${phase}-${variant} starting bread must cover demand`);

    // Check reachability & zero shrub overlap
    const reachable = bfsReachable(m);
    assert.equal(reachable.has(`${m.guildAt.x},${m.guildAt.y}`), true, `${phase}-${variant} guild R must be reachable via stairs`);

    for (const sh of shops) {
      const sk = `${sh.at.x},${sh.at.y}`;
      assert.equal(isAutoShrubCell(sh.at.x, sh.at.y), false, `${phase}-${variant} shop ${sh.id} at ${sk} overlaps auto-shrub`);
      assert.equal(reachable.has(sk), false, `${phase}-${variant} shop ${sh.id} counter should sit off-street`);
      const adjacentReachable = [[0, 1], [0, -1], [1, 0], [-1, 0]].some(([dx, dy]) => reachable.has(`${sh.at.x + dx},${sh.at.y + dy}`));
      assert.equal(adjacentReachable, true, `${phase}-${variant} shop ${sh.id} must be reachable from adjacent street`);
    }

    // Check decorative # tiles are unreachable
    m.grid.forEach((row, y) => [...row].forEach((ch, x) => {
      if (ch === "#") {
        assert.equal(reachable.has(`${x},${y}`), false, `${phase}-${variant} decorative # at (${x},${y}) must be unreachable`);
      }
    }));

    const props = m[propKey] || [];
    const propKinds = new Set(props.map((pr) => pr.kind));
    for (const requiredKind of ["plank-bridge", "bakery", "windmill", "house", "stall", "crates", "pines"]) {
      assert.equal(propKinds.has(requiredKind), true, `${phase}-${variant} missing prop kind ${requiredKind}`);
    }

    for (const pr of props) {
      const pk = `${pr.at.x},${pr.at.y}`;
      const ch = m.grid[pr.at.y][pr.at.x];
      if (ch === "g") {
        assert.equal(isAutoShrubCell(pr.at.x, pr.at.y), false, `${phase}-${variant} prop ${pr.kind} at ${pk} overlaps auto-shrub`);
      }
      if (pr.kind === "plank-bridge") {
        assert.equal(ch, "s", `${phase}-${variant} bridge at ${pk} must sit on 's'`);
        if (pr.axis === "x") {
          assert.equal(m.grid[pr.at.y - 1][pr.at.x], "~");
          assert.equal(m.grid[pr.at.y + 1][pr.at.x], "~");
        } else {
          assert.equal(m.grid[pr.at.y][pr.at.x - 1], "~");
          assert.equal(m.grid[pr.at.y][pr.at.x + 1], "~");
        }
      } else if (pr.kind === "canal") {
        assert.equal(ch, "~", `${phase}-${variant} canal at ${pk} must sit on '~'`);
      } else {
        assert.equal(ch, "g", `${phase}-${variant} decorative ${pr.kind} at ${pk} must sit on 'g'`);
        assert.equal(reachable.has(pk), false, `${phase}-${variant} decorative ${pr.kind} at ${pk} must be unreachable`);
        assert.equal(pr.facing, "E", `${phase}-${variant} ${pr.kind} at ${pk} must use +Z facing 'E'`);
      }
    }

    for (const lb of m.worldLabels || []) {
      if (m.grid[lb.at.y][lb.at.x] === "g") {
        assert.equal(isAutoShrubCell(lb.at.x, lb.at.y), false, `${phase}-${variant} label at (${lb.at.x},${lb.at.y}) overlaps auto-shrub`);
      }
    }
  }

  assert.equal(seenFps.size, 4, "all 4 variants must have unique semantic fingerprints");
});

// ---------------------------------------------------------------------------
// 4. Guided + All 3 Challenge Reference Solutions & Alternative Valid Solutions
// ---------------------------------------------------------------------------
await check("Skulpt execution: guided + all 3 challenge reference solutions master cleanly", async () => {
  const p = E.profile(null);
  const mG = adapter.mission(base, p);
  adapter.reference(mG, p);
  const resG = await runAttempt(mG, p);
  assert.equal(resG.execution.error, null);
  assert.equal(resG.attempt.worldSuccess, true);
  assert.equal(resG.attempt.success, true, `guided failure: ${resG.attempt.failure}`);
  assert.equal(resG.attempt.town.expectedSold, 2);
  assert.equal(resG.attempt.town.actualSold, 2);
  assert.equal(resG.attempt.town.finalSold, 2);
  assert.equal(resG.attempt.town.reportedSold, 2);
  assert.equal(resG.attempt.town.wallet, 4);
  assert.equal(resG.attempt.town.breadRemaining, 2);
  assert.equal(resG.attempt.town.emptyStallTested, true);
  assert.deepEqual(plain(resG.attempt.town.salesTrace.map((s) => s.ok)), [true, false, true]);
  assert.deepEqual(plain(resG.attempt.town.salesTrace.map((s) => s.soldAfter)), [1, 1, 2]);
  assert.equal(p.guidedComplete, true);
  assert.equal(p.mastered, false, "must not master before unassisted challenge");

  // All events must map back to a student card or count-rule
  const validStepIds = new Set(adapter.program(mG, resG.d).steps.map((st) => st.id));
  validStepIds.add("count-rule");
  assert.ok(resG.execution.events.every((ev) => validStepIds.has(ev.programStep)), "every event maps to card or count-rule");

  const expectedCounts = [3, 2, 4];
  p.phase = "challenge";
  for (let variant = 0; variant < 3; variant += 1) {
    p.variant = variant;
    const mc = adapter.mission(base, p);
    adapter.reference(mc, p);
    const resC = await runAttempt(mc, p);
    assert.equal(resC.execution.error, null, `challenge-${variant} error: ${resC.execution.error}`);
    assert.equal(resC.attempt.worldSuccess, true, `challenge-${variant} worldSuccess`);
    assert.equal(resC.attempt.success, true, `challenge-${variant} failure: ${resC.attempt.failure}`);
    assert.equal(resC.attempt.town.actualSold, expectedCounts[variant]);
    assert.equal(resC.attempt.town.finalSold, expectedCounts[variant]);
    assert.equal(resC.attempt.town.wallet, expectedCounts[variant] * 2);
    assert.equal(resC.attempt.town.emptyStallTested, true);
  }
  assert.equal(p.mastered, true, "guided + unassisted challenge must grant mastery");
});

await check("alternative valid solutions: turning to face stalls + repeat sell attempt at same stall pass", async () => {
  const p = E.profile(null);
  const m = adapter.mission(base, p);
  // Student turns north to face each stall, tests S1 twice (second returns False without adding), tests S2, sells S3, turns at R
  setRuleAndCommands(m, p, {
    initialCount: 0,
    updateOn: "success",
    delta: 1,
    commands: [
      "move", "left", "sell", "sell", "right",
      "move", "move", "move", "left", "sell", "right",
      "move", "move", "move", "left", "sell", "right",
      "move", "move", "report"
    ]
  });
  const { execution, attempt } = await runAttempt(m, p);
  assert.equal(execution.error, null);
  assert.equal(attempt.worldSuccess, true);
  assert.equal(attempt.success, true);
  assert.deepEqual(plain(attempt.town.salesTrace.map((s) => s.ok)), [true, false, false, true]);
  assert.equal(attempt.town.finalSold, 2);
  assert.equal(attempt.town.actualSold, 2);
});

// ---------------------------------------------------------------------------
// 5. Pre-run blockers, Misconceptions (real Skulpt execution!), and Boundary
// ---------------------------------------------------------------------------
await check("pre-run blockers reject empty program or missing rule slots", () => {
  const p = E.profile(null);
  const m = adapter.mission(base, p);
  const d = adapter.draft(p);

  assert.throws(() => adapter.source(m, d, false), /先点一条指令/);
  adapter.edit(m, p, { action: "add", value: "move" });
  assert.throws(() => adapter.source(m, d, false), /initialCount|sold 初值/);
  adapter.edit(m, p, { field: "initialCount", value: "0" });
  assert.throws(() => adapter.source(m, d, false), /卖出成功后还是每次尝试后/);
  adapter.edit(m, p, { action: "update-on", value: "success" });
  assert.throws(() => adapter.source(m, d, false), /每次增加多少/);
  adapter.edit(m, p, { field: "delta", value: "1" });
  assert.doesNotThrow(() => adapter.source(m, d, false));
});

await check("misconception: updateOn='always' counts zero-demand stall -> sold > actualSold and FAILS clearly", async () => {
  const p = E.profile(null);
  const m = adapter.mission(base, p);
  const s = L.scenario("guided", 0);
  setRuleAndCommands(m, p, {
    initialCount: 0,
    updateOn: "always",
    delta: 1,
    commands: s.refCommands
  });
  const { execution, attempt } = await runAttempt(m, p);
  assert.equal(execution.error, null, "legal misconception must execute through Skulpt without syntax/runtime halt");
  assert.equal(attempt.town.actualSold, 2);
  assert.equal(attempt.town.finalSold, 3);
  assert.equal(attempt.town.reportedSold, 3);
  assert.ok(attempt.town.finalSold > attempt.town.actualSold);
  assert.equal(attempt.worldSuccess, false);
  assert.equal(attempt.success, false);
  assert.match(attempt.failure, /每次尝试后|空货架/);
});

await check("misconception: initialCount=1, delta=2, and delta=0 execute and FAIL clearly", async () => {
  const s = L.scenario("guided", 0);
  for (const bad of [
    { name: "initialCount=1", rule: { initialCount: 1, updateOn: "success", delta: 1 }, expectedSold: 3, msgRe: /初值/ },
    { name: "delta=2", rule: { initialCount: 0, updateOn: "success", delta: 2 }, expectedSold: 4, msgRe: /每次.*加 1|应加 1/ },
    { name: "delta=0", rule: { initialCount: 0, updateOn: "success", delta: 0 }, expectedSold: 0, msgRe: /每次.*加 1|应加 1/ }
  ]) {
    const p = E.profile(null);
    const m = adapter.mission(base, p);
    setRuleAndCommands(m, p, { ...bad.rule, commands: s.refCommands });
    const { execution, attempt } = await runAttempt(m, p);
    assert.equal(execution.error, null, `${bad.name} must run cleanly`);
    assert.equal(attempt.town.actualSold, 2);
    assert.equal(attempt.town.finalSold, bad.expectedSold);
    assert.equal(attempt.worldSuccess, false, `${bad.name} must fail worldSuccess`);
    assert.equal(attempt.success, false, `${bad.name} must fail success`);
    assert.match(attempt.failure, bad.msgRe);
  }
});

await check("misconceptions: missing report, early report off R, missing demanded stall, skipping empty stall all FAIL", async () => {
  const s = L.scenario("guided", 0);

  // 1. Missing report(sold)
  {
    const p = E.profile(null);
    const m = adapter.mission(base, p);
    setRuleAndCommands(m, p, { commands: s.refCommands.slice(0, -1) });
    const { execution, attempt } = await runAttempt(m, p);
    assert.equal(execution.error, null);
    assert.equal(attempt.worldSuccess, false);
    assert.equal(attempt.success, false);
    assert.match(attempt.failure, /report\(sold\)/);
  }

  // 2. Report early before reaching R (and never report at R)
  {
    const p = E.profile(null);
    const m = adapter.mission(base, p);
    const cmds = [...s.refCommands.slice(0, -3), "report", "move", "move"];
    setRuleAndCommands(m, p, { commands: cmds });
    const { execution, attempt } = await runAttempt(m, p);
    assert.equal(execution.error, null);
    assert.equal(attempt.worldSuccess, false);
    assert.equal(attempt.success, false);
    assert.match(attempt.failure, /公会柜台/);
  }

  // 3. Missing a demanded stall (skip S3 sell)
  {
    const p = E.profile(null);
    const m = adapter.mission(base, p);
    const cmds = s.refCommands.slice();
    cmds.splice(9, 1); // omit S3 sell
    setRuleAndCommands(m, p, { commands: cmds });
    const { execution, attempt } = await runAttempt(m, p);
    assert.equal(execution.error, null);
    assert.equal(attempt.town.actualSold, 1);
    assert.equal(attempt.worldSuccess, false);
    assert.equal(attempt.success, false);
    assert.match(attempt.failure, /S3|没有卖完/);
  }

  // 4. Skipping the empty-demand stall S2 (even with updateOn='always', fails because empty stall never tested!)
  {
    const p = E.profile(null);
    const m = adapter.mission(base, p);
    const cmds = s.refCommands.slice();
    cmds.splice(5, 1); // omit S2 empty sell
    setRuleAndCommands(m, p, { updateOn: "always", commands: cmds });
    const { execution, attempt } = await runAttempt(m, p);
    assert.equal(execution.error, null);
    assert.equal(attempt.town.emptyStallTested, false);
    assert.equal(attempt.success, false);
    assert.match(attempt.failure, /空货架/);
  }
});

await check("boundary: all-empty-demand stalls map works with sold=0 and rejects updateOn='always'", async () => {
  const p = E.profile(null);
  const m = adapter.mission(base, p);
  for (const sh of m.town.shops) sh.stock.bread = 0;
  m.townLessonMeta.expectedSold = 0;
  const s = L.scenario("guided", 0);

  setRuleAndCommands(m, p, { initialCount: 0, updateOn: "success", delta: 1, commands: s.refCommands });
  const good = await runAttempt(m, p);
  assert.equal(good.execution.error, null);
  assert.equal(good.attempt.town.actualSold, 0);
  assert.equal(good.attempt.town.finalSold, 0);
  assert.equal(good.attempt.success, true);

  setRuleAndCommands(m, p, { initialCount: 0, updateOn: "always", delta: 1, commands: s.refCommands });
  const bad = await runAttempt(m, p);
  assert.equal(bad.attempt.town.actualSold, 0);
  assert.equal(bad.attempt.town.finalSold, 3);
  assert.equal(bad.attempt.success, false);
});

// ---------------------------------------------------------------------------
// 6. Strong-hint isolation, reload recovery, and 1.8-17.* archival
// ---------------------------------------------------------------------------
await check("strong-hint isolation, reload recovery, and 1.8-17.* archival", async () => {
  // 1.8-17.* archival on first visit
  const legacySaved = E.profile({
    version: 7,
    contentRevision: "1.8-17.1",
    phase: "challenge",
    variant: 1,
    mastered: true,
    guidedComplete: true,
    savedCountRule: { initialCount: 0, updateOn: "success", delta: 1 },
    stateDrafts: { "guided-0": { initialCount: 0, updateOn: "success", delta: 1, commands: [] } },
    attempts: [{ id: "old-17", contentRevision: "1.8-17.1", success: true, trace: [] }]
  });
  const migrated = adapter.mission(base, legacySaved);
  assert.equal(migrated.contentRevision, "2.2-17.1");
  assert.equal(legacySaved.mastered, false);
  assert.equal(legacySaved.phase, "guided");
  assert.ok(legacySaved.contentArchives["1.8-17.1"]);
  assert.equal(legacySaved.contentArchives["1.8-17.1"].attempts.length, 1);

  // Strong-hint isolation: assisted guided + assisted challenge-0 cannot master
  const p = E.profile(null);
  const mG = adapter.mission(base, p);
  Ev.expose(p, mG, 3, true);
  p.assisted = true;
  adapter.reference(mG, p);
  await runAttempt(mG, p, { assisted: true });
  assert.equal(p.mastered, false);

  p.phase = "challenge";
  p.variant = 0;
  p.assisted = false;
  p.hintLevel = 0;
  const mC0 = adapter.mission(base, p);
  Ev.expose(p, mC0, 3, true);
  p.assisted = true;
  adapter.reference(mC0, p);
  const assistedChallenge = await runAttempt(mC0, p, { assisted: true });
  assert.equal(assistedChallenge.attempt.success, true);
  assert.equal(p.mastered, false, "assisted transfer must NOT grant mastery");

  // Clean unassisted challenge-1 grants mastery
  p.variant = 1;
  p.assisted = false;
  p.hintLevel = 0;
  const mC1 = adapter.mission(base, p);
  adapter.reference(mC1, p);
  await runAttempt(mC1, p, { assisted: false });
  assert.equal(p.mastered, true);

  // Reload persistence via Early.profile + reconcile + mission
  const savedJson = plain(p);
  const pReloaded = E.profile(savedJson);
  adapter.reconcile(pReloaded);
  assert.ok(pReloaded.attempts.length >= 3);
  assert.ok(pReloaded.attempts.every((a) => typeof a.id === "string" && Array.isArray(a.trace)));
  assert.deepEqual(plain(pReloaded.savedCountRule), { initialCount: 0, updateOn: "success", delta: 1 });
  assert.equal(pReloaded.mastered, true);
  const mReloaded = adapter.mission(base, pReloaded);
  assert.equal(mReloaded.contentRevision, "2.2-17.1");
  assert.equal(pReloaded.mastered, true);
});

// ---------------------------------------------------------------------------
// 7. UI two-source counters, edit/undo/replace, and XSS escaping
// ---------------------------------------------------------------------------
await check("UI: two-source side-by-side counters (variables.sold vs town.sales), edit/undo/replace, XSS escaping", () => {
  const p = E.profile(null);
  const m = adapter.mission(base, p);

  // Edit replace keeps id, undo restores
  adapter.edit(m, p, { action: "add", value: "move" });
  adapter.edit(m, p, { action: "add", value: "sell" });
  const d = adapter.draft(p);
  const firstId = d.commands[0].id;
  adapter.edit(m, p, { action: "select", value: String(firstId) });
  assert.equal(adapter.builder(m, p).replacing, true);
  adapter.edit(m, p, { action: "add", value: "right" });
  assert.equal(d.commands[0].id, firstId);
  assert.equal(d.commands[0].action, "right");
  assert.equal(adapter.builder(m, p).replacing, false);
  adapter.edit(m, p, { action: "undo" });
  assert.equal(d.commands[0].action, "move");

  // Verify numeric count, boolean replacing, workbench fields, and palette actions
  const initialView = adapter.builder(m, p, { notice: "<script>alert(1)</script>" });
  assert.equal(typeof initialView.count, "number");
  assert.equal(initialView.count, 2);
  assert.equal(typeof initialView.replacing, "boolean");
  assert.equal(initialView.replacing, false);
  assert.equal(initialView.hideFunctionTab, false);
  assert.equal(initialView.functionTabLabel, "计数工具");
  assert.match(initialView.definition, /data-lesson-field="initialCount"/);
  assert.match(initialView.definition, /data-lesson-action="update-on" data-value="success"/);
  assert.match(initialView.definition, /data-lesson-action="update-on" data-value="always"/);
  assert.match(initialView.definition, /data-lesson-field="delta"/);
  for (const act of ["move", "left", "right", "sell", "report"]) {
    assert.match(initialView.palette, new RegExp(`data-value="${act}"`));
  }
  assert.equal(initialView.feedback.includes("<script>"), false, "notice must be escaped");

  // Two-source independence check: playback variables.sold = 3 while town.sales has only 1 ok:true
  const syntheticPlayback = {
    event: {
      type: "town-sell",
      line: 4,
      programStep: `command-${d.commands[1].id}`,
      message: '第 4 行 sell("bread")：测试提示',
      town: { ok: false, shopId: "S2" },
      state: {
        x: 5,
        y: 4,
        directionName: "E",
        variables: { sold: 3 },
        town: {
          wallet: 2,
          inventory: { bread: 3 },
          shops: m.town.shops,
          sales: [
            { shopId: "S1", item: "bread", price: 2, ok: true, tick: 2 },
            { shopId: "S2", item: "bread", price: 2, ok: false, reason: "no-demand", tick: 6 }
          ]
        }
      }
    }
  };
  const liveView = adapter.builder(m, p, { playback: syntheticPlayback });
  assert.match(liveView.feedback, /data-sold-source="variables\.sold"/);
  assert.match(liveView.feedback, /data-actual-source="town\.sales"/);
  assert.match(liveView.feedback, /sold = 3/);
  assert.match(liveView.feedback, /1 份（2 宝石/);

  const xssAttempt = {
    challengeKey: m.early.key,
    worldSuccess: false,
    success: false,
    failure: '<img src=x onerror="alert(2)">',
    town: {
      finalSold: 3,
      actualSold: 1,
      reportedSold: 3,
      wallet: 2,
      salesTrace: [{ shopId: "<svg onload=alert(3)>", ok: false, soldBefore: 2, soldAfter: 3, actualBefore: 1, actualAfter: 1 }]
    },
    events: []
  };
  p.attempts = [xssAttempt];
  const html = adapter.render(m, p, { storage: "<script>evil()</script>", playback: syntheticPlayback });
  assert.equal(html.includes("<script>"), false, "render must escape <script>");
  assert.equal(html.includes("<img src=x"), false, "render must escape raw img tags");
  assert.equal(html.includes("<svg onload"), false, "render must escape raw svg tags");
  assert.match(html, /sold = 3/);
  assert.match(html, /1 份/);
  assert.match(UI.map(m, null, syntheticPlayback), /<svg /);
});

// ---------------------------------------------------------------------------
// 8. world-scene.js 3D rendering across all 4 islands (< 1500 meshes, 0 warnings)
// ---------------------------------------------------------------------------
await check("world-scene.js 3D render: all 4 islands + post-sale state (< 1500 meshes, 0 warnings)", async () => {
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
    console: { warn: (...args) => warnings.push(args.join(" ")), error: console.error, log: console.log },
    document: {
      hidden: false,
      createElement: () => ({ width: 128, height: 128, getContext: () => fakePaint })
    },
    matchMedia: () => ({ matches: true }),
    requestAnimationFrame: () => 0
  });
  for (const file of [`signal-runner-node/town-rules${scriptExt}`, `signal-runner-node/world-props/registry${scriptExt}`, ...propFiles, `signal-runner-node/world-scene${scriptExt}`]) {
    vm.runInContext(await read(file), sceneCtx, { filename: file });
  }

  const canvas = {
    clientWidth: 960,
    clientHeight: 640,
    isConnected: true,
    getBoundingClientRect: () => ({ width: 960, height: 640 })
  };
  const scene = sceneCtx.CodeQuestWorldScene.create(canvas, {});
  assert.equal(scene.ok, true);

  for (const [phase, variant] of [["guided", 0], ["challenge", 0], ["challenge", 1], ["challenge", 2]]) {
    const p = E.profile(null);
    adapter.mission(base, p);
    p.phase = phase;
    p.variant = variant;
    const m = adapter.mission(base, p);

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
        if (ch === "s" || ch === "S" || ch === "R") materials.set(key, "sand");
        if (ch === "g") materials.set(key, "grass");
      }
    }
    const simState = {
      x: m.startOverride.x,
      y: m.startOverride.y,
      dir: m.startDir,
      shield: 0,
      path: [{ ...m.startOverride }],
      collected: new Set(),
      town: plain(m.town),
      grid: {
        width: m.grid[0].length,
        height: m.grid.length,
        start: { ...m.startOverride },
        relay: { ...m.guildAt },
        voids,
        waters,
        walls,
        hazards: new Set(),
        materials,
        [`bea${"cons"}`]: new Map()
      }
    };

    capturedScene = null;
    scene.render(simState, m, {});
    assert.ok(capturedScene, `world-scene must render ${phase}-${variant}`);
    const meshes = countMeshes(capturedScene);
    assert.ok(meshes > 0 && meshes < 1500, `${phase}-${variant} mesh count ${meshes} must be < 1500`);

    // Also render post-sale state where demanded shops become empty crates
    const soldTown = plain(m.town);
    soldTown.shops.forEach((sh) => { sh.stock.bread = 0; });
    scene.render(simState, m, { pythonState: { town: soldTown } });
    const postMeshes = countMeshes(capturedScene);
    assert.ok(postMeshes > 0 && postMeshes < 1500);
  }

  assert.equal(warnings.length, 0, `expected 0 world-scene warnings, got: ${warnings.join("; ")}`);
});

console.log(`lesson-17: all ${passed} checks passed.`);
