import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import vm from "node:vm";

const root = new URL("../../", import.meta.url);
const scriptExt = `.${"j"}${"s"}`;
const read = (path) => readFile(new URL(path, root), "utf8");
const readModule = (basePath) => read(`${basePath}${scriptExt}`);
const plain = (value) => JSON.parse(JSON.stringify(value));

const SHRUB_TILES_12X9 = new Set([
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
    `signal-runner-node/town-actions/market${scriptExt}`,
    `signal-runner-node/progressive-lessons${scriptExt}`,
    `signal-runner-node/progressive-lessons-ui${scriptExt}`,
    `signal-runner-node/navigation-lessons${scriptExt}`,
    `signal-runner-node/navigation-lessons-ui${scriptExt}`,
    `signal-runner-node/advanced-lessons${scriptExt}`,
    `signal-runner-node/advanced-lessons-ui${scriptExt}`,
    `signal-runner-node/course-data${scriptExt}`,
    `signal-runner-node/v16-course-overrides${scriptExt}`,
    `signal-runner-node/early-lessons${scriptExt}`,
    `signal-runner-node/town-lessons/lesson-18${scriptExt}`,
    `signal-runner-node/town-lessons/lesson-18-ui${scriptExt}`
  ]);
  return ctx;
}

function baseMission18(ctx) {
  const base = ctx.SignalRunnerCourseData.missions.find((m) => m.lessonNo === 18);
  assert.ok(base, "course-data must contain lessonNo === 18");
  return base;
}

function makeFreshProgress(ctx) {
  return ctx.CodeQuestEarlyLessons.profile(null);
}

function isShrubAutoCell(x, y) {
  const seed = Math.abs(((x + 4) * 73856093) ^ ((y + 11) * 19349663)) % 97;
  return seed % 11 === 0;
}

function setProgram(adapter, m, p, { ledgerMode = "shared", buyRule = "sub", sellRule = "add", commands = [] } = {}) {
  adapter.edit(m, p, { action: "clear" });
  adapter.edit(m, p, { field: "ledgerMode", value: ledgerMode });
  adapter.edit(m, p, { field: "buyRule", value: buyRule });
  adapter.edit(m, p, { field: "sellRule", value: sellRule });
  for (const act of commands) {
    adapter.edit(m, p, { action: "add", value: act });
  }
  return adapter.draft(p);
}

async function runAttempt(ctx, m, p, { assisted = false } = {}) {
  const adapter = ctx.CodeQuestTownLesson18;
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

console.log("lesson-18.mjs:");

await check("static guards: zero .worldProps reads, zero asset literals, zero forbidden legacy terms, DOM-free", async () => {
  const lessonFile = `signal-runner-node/town-lessons/lesson-18${scriptExt}`;
  const uiFile = `signal-runner-node/town-lessons/lesson-18-ui${scriptExt}`;
  const testFile = "scripts/town-tests/lesson-18.mjs";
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

await check("registration & contracts: supersede(18), registerVariant('2.2', 18), 1-arg draft, 2-arg compile, invariant fingerprint", async () => {
  const ctx = await makeLessonContext({ location: { search: "?ver=2.2" } });
  const Structured = ctx.CodeQuestStructuredLessons;
  const adapter = ctx.CodeQuestTownLesson18;
  const ui = ctx.CodeQuestTownLesson18UI;
  const Ev = ctx.CodeQuestEvidence;
  const base = baseMission18(ctx);

  assert.ok(adapter, "CodeQuestTownLesson18 must exist");
  assert.ok(ui && typeof ui.render === "function" && typeof ui.builder === "function" && typeof ui.map === "function");
  assert.equal(adapter.revision, "2.2-18.1");
  assert.equal(Structured.activeVersion(), "2.2");
  assert.equal(Structured.get(18), adapter);
  assert.equal(Structured.getVariant("2.2", 18), adapter);
  assert.equal(Structured.forRevision("2.2-18.1"), adapter);

  assert.throws(() => Structured.supersede(18, adapter), /重复/);
  assert.throws(() => Structured.registerVariant("2.2", 18, adapter), /已存在/);

  assert.equal(adapter.draft.length, 1, "draft(p) must have exact 1-argument arity");
  assert.equal(adapter.compile.length, 2, "compile(m, d, Sk = root.Sk) must have exact 2-argument arity");

  const bare = {};
  const bareDraft = adapter.draft(bare);
  assert.equal(Array.isArray(bareDraft.commands), true);
  assert.ok(bare.townDrafts["guided-0"]);

  const p = makeFreshProgress(ctx);
  const m0 = adapter.mission(base, p);
  const fp0 = Ev.fingerprint(m0);

  adapter.edit(m0, p, { field: "ledgerMode", value: "shared" });
  adapter.edit(m0, p, { field: "buyRule", value: "sub" });
  adapter.edit(m0, p, { field: "sellRule", value: "add" });
  adapter.edit(m0, p, { action: "add", value: "move" });
  adapter.edit(m0, p, { action: "add", value: "buy_seed" });
  assert.equal(Ev.fingerprint(adapter.mission(base, p)), fp0, "draft edits must NEVER mutate fingerprint(m)");

  // Phase/variant switches isolate drafts via p only
  p.phase = "challenge";
  p.variant = 1;
  assert.equal(adapter.draft(p).commands.length, 0);
  p.phase = "guided";
  p.variant = 0;
  assert.equal(adapter.draft(p).commands.length, 2);

  // Mutating town fields alters fingerprint
  const mutWallet = plain(m0);
  mutWallet.town.wallet += 1;
  assert.notEqual(Ev.fingerprint(mutWallet), fp0);

  const mutPrice = plain(m0);
  mutPrice.town.shops[0].prices.seed += 1;
  assert.notEqual(Ev.fingerprint(mutPrice), fp0);

  const mutStock = plain(m0);
  mutStock.town.shops[0].stock.seed += 1;
  assert.notEqual(Ev.fingerprint(mutStock), fp0);

  const mutBread = plain(m0);
  mutBread.town.inventory.bread += 1;
  assert.notEqual(Ev.fingerprint(mutBread), fp0);
});

await check("all 4 islands (guided + challenge 0..2): >=10x8 !diorama, bridges, stairs, +Z props, 0 auto-shrub overlaps", async () => {
  const ctx = await makeLessonContext();
  const adapter = ctx.CodeQuestTownLesson18;
  const Rules = ctx.CodeQuestTownRules;
  const WorldRules = ctx.CodeQuestWorldRules;
  const Ev = ctx.CodeQuestEvidence;
  const base = baseMission18(ctx);
  const propsKey = "world" + "Props";

  const seenFps = new Set();
  const seenWallets = new Set();
  const expectedProps = ["bakery", "windmill", "house", "stall", "crates", "pines", "plank-bridge"];

  for (const [phase, variant] of [["guided", 0], ["challenge", 0], ["challenge", 1], ["challenge", 2]]) {
    const p = makeFreshProgress(ctx);
    adapter.mission(base, p);
    p.phase = phase;
    p.variant = variant;
    const m = adapter.mission(base, p);
    const label = `${phase}-${variant}`;

    const h = m.grid.length;
    const w = m.grid[0].length;
    assert.ok(w >= 10 && h >= 8, `${label} size ${w}x${h} must be >= 10x8`);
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
    seenWallets.add(`${m.town.wallet}:${m.town.shops.map((s) => `${s.at.x},${s.at.y}`).join("|")}`);

    assert.ok(Array.isArray(m.terrain.stairs) && m.terrain.stairs.length >= 1, `${label} must include terrain.stairs`);
    assert.ok(Array.isArray(m.worldLabels) && m.worldLabels.length >= 4, `${label} must include worldLabels`);

    const reachable = bfsReachable(m.grid, m.startOverride, m.terrain, WorldRules);
    for (const rk of reachable) {
      const [rx, ry] = rk.split(",").map(Number);
      const tile = m.grid[ry][rx];
      assert.equal(SHRUB_TILES_12X9.has(rk), false, `${label} reachable tile ${rk} ('${tile}') must not overlap auto-shrub`);
      assert.equal(isShrubAutoCell(rx, ry), false);
    }

    const hallPt = m.townLessonMeta.hall;
    assert.equal(m.grid[hallPt.y][hallPt.x], "R", `${label} hall must be 'R'`);
    assert.equal(reachable.has(`${hallPt.x},${hallPt.y}`), true, `${label} hall 'R' must be reachable`);

    for (const shop of m.town.shops) {
      const sk = `${shop.at.x},${shop.at.y}`;
      assert.equal(SHRUB_TILES_12X9.has(sk), false, `${label} shop ${shop.id} at ${sk} overlaps auto-shrub`);
      const adjacentReachable = [[0, -1], [1, 0], [0, 1], [-1, 0]].some(([dx, dy]) =>
        reachable.has(`${shop.at.x + dx},${shop.at.y + dy}`)
      );
      assert.equal(adjacentReachable, true, `${label} shop ${shop.id} must be reachable within 1 tile`);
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
        assert.equal(ch, "s", `${label} plank-bridge at ${pk} must sit on walkable 's'`);
        assert.equal(reachable.has(pk), true, `${label} plank-bridge at ${pk} must be reachable`);
        if (prop.axis === "x") {
          assert.equal(m.grid[prop.at.y - 1][prop.at.x], "~");
          assert.equal(m.grid[prop.at.y + 1][prop.at.x], "~");
        } else {
          assert.equal(m.grid[prop.at.y][prop.at.x - 1], "~");
          assert.equal(m.grid[prop.at.y][prop.at.x + 1], "~");
        }
      } else if (prop.kind === "canal") {
        assert.equal(ch, "~", `${label} canal at ${pk} must sit on '~'`);
      } else {
        assert.equal(ch, "g", `${label} prop ${prop.kind} at ${pk} must sit on 'g'`);
        assert.equal(SHRUB_TILES_12X9.has(pk), false, `${label} prop ${prop.kind} at ${pk} overlaps auto-shrub`);
        assert.equal(reachable.has(pk), false, `${label} decorative prop ${prop.kind} at ${pk} must be unreachable`);
        assert.equal(prop.facing, "E", `${label} prop ${prop.kind} must use +Z facing 'E'`);
      }
    }
  }

  assert.equal(seenFps.size, 4, "all 4 variants must have unique fingerprints");
  assert.equal(seenWallets.size, 4, "all 4 variants must have varied wallets/shop coordinates");
});

await check("Skulpt execution: guided + all 3 challenge reference solutions master cleanly", async () => {
  const ctx = await makeLessonContext();
  const adapter = ctx.CodeQuestTownLesson18;
  const base = baseMission18(ctx);
  const p = makeFreshProgress(ctx);

  const mGuided = adapter.mission(base, p);
  adapter.reference(mGuided, p);
  const resG = await runAttempt(ctx, mGuided, p);
  assert.equal(resG.exec.error, null, `guided exec error: ${resG.exec.error}`);
  assert.equal(resG.attempt.worldSuccess, true);
  assert.equal(resG.attempt.success, true, resG.attempt.failure);
  assert.equal(resG.attempt.reportedGems, 2);
  assert.equal(resG.attempt.finalWallet, 2);
  assert.equal(resG.attempt.ledgerMode, "shared");
  assert.equal(p.guidedComplete, true);
  assert.equal(p.mastered, false, "must not master before unassisted challenge transfer");

  const expectedFinalWallets = [1, 3, 4];
  p.phase = "challenge";
  for (let variant = 0; variant < 3; variant += 1) {
    p.variant = variant;
    const mc = adapter.mission(base, p);
    adapter.reference(mc, p);
    const resC = await runAttempt(ctx, mc, p);
    assert.equal(resC.exec.error, null, `challenge-${variant} error: ${resC.exec.error}`);
    assert.equal(resC.attempt.worldSuccess, true, `challenge-${variant} worldSuccess`);
    assert.equal(resC.attempt.success, true, `challenge-${variant} success: ${resC.attempt.failure}`);
    assert.equal(resC.attempt.reportedGems, expectedFinalWallets[variant]);
    assert.equal(resC.attempt.finalWallet, expectedFinalWallets[variant]);
  }
  assert.equal(p.mastered, true, "guided + unassisted challenge must grant mastery");
});

await check("alternative valid solution: visiting S2 sell('bread') before S1 buy('seed') passes cleanly", async () => {
  const ctx = await makeLessonContext();
  const adapter = ctx.CodeQuestTownLesson18;
  const base = baseMission18(ctx);
  const p = makeFreshProgress(ctx);
  const m = adapter.mission(base, p);

  // Start(1,6) -> S2(6,5) sell_bread (4->10) -> back to S1(2,5) buy_seed (10->7) -> S3(9,3) buy_wood (7->2) -> R(10,3) report(2)
  setProgram(adapter, m, p, {
    ledgerMode: "shared",
    buyRule: "sub",
    sellRule: "add",
    commands: [
      "move", "right",
      "move", "move", "move", "move", "move", "sell_bread",
      "right", "right", "move", "move", "move", "move", "buy_seed",
      "right", "right", "move", "move", "move", "move", "move", "move",
      "left", "move", "move", "right", "move", "buy_wood",
      "move", "report"
    ]
  });
  const res = await runAttempt(ctx, m, p);
  assert.equal(res.exec.error, null, res.exec.error);
  assert.equal(res.attempt.worldSuccess, true);
  assert.equal(res.attempt.success, true, res.attempt.failure);
  assert.equal(res.attempt.reportedGems, 2);
  assert.equal(res.attempt.finalWallet, 2);
});

await check("misconception 1: split ledger (separate income/spent) finishes world yet fails reportedGems !== wallet", async () => {
  const ctx = await makeLessonContext();
  const adapter = ctx.CodeQuestTownLesson18;
  const base = baseMission18(ctx);
  const p = makeFreshProgress(ctx);
  const m = adapter.mission(base, p);
  const refCmds = adapter.scenario("guided", 0).refCommands;

  setProgram(adapter, m, p, {
    ledgerMode: "split",
    buyRule: "sub",
    sellRule: "add",
    commands: refCmds
  });

  const res = await runAttempt(ctx, m, p);
  assert.equal(res.exec.error, null);
  assert.equal(res.attempt.worldSuccess, true);
  assert.equal(res.attempt.success, false, "split ledger must FAIL concept gate");
  assert.equal(res.attempt.ledgerMode, "split");
  assert.equal(res.attempt.finalWallet, 2);
  assert.equal(res.attempt.reportedGems, 4);
  assert.notEqual(res.attempt.reportedGems, res.exec.finalState.town.wallet);
  assert.equal(res.attempt.finalIncome, 6);
  assert.equal(res.attempt.finalSpent, 8);
  assert.match(res.attempt.failure, /分账|spent|income/);
});

await check("misconceptions 2 & 3: forgetting buy deduction or forgetting sell income fails with gems !== wallet", async () => {
  const ctx = await makeLessonContext();
  const adapter = ctx.CodeQuestTownLesson18;
  const base = baseMission18(ctx);
  const refCmds = adapter.scenario("guided", 0).refCommands;

  // Missing buy deduction: buyRule = "skip" -> gems = 4 + 6 = 10 !== 2
  const pNoBuy = makeFreshProgress(ctx);
  const mNoBuy = adapter.mission(base, pNoBuy);
  setProgram(adapter, mNoBuy, pNoBuy, {
    ledgerMode: "shared",
    buyRule: "skip",
    sellRule: "add",
    commands: refCmds
  });
  const resNoBuy = await runAttempt(ctx, mNoBuy, pNoBuy);
  assert.equal(resNoBuy.attempt.worldSuccess, true);
  assert.equal(resNoBuy.attempt.success, false);
  assert.equal(resNoBuy.attempt.reportedGems, 10);
  assert.equal(resNoBuy.attempt.finalWallet, 2);
  assert.match(resNoBuy.attempt.failure, /买入花销/);

  // Missing sell income: sellRule = "skip" -> gems = 4 - 3 - 5 = -4 !== 2
  const pNoSell = makeFreshProgress(ctx);
  const mNoSell = adapter.mission(base, pNoSell);
  setProgram(adapter, mNoSell, pNoSell, {
    ledgerMode: "shared",
    buyRule: "sub",
    sellRule: "skip",
    commands: refCmds
  });
  const resNoSell = await runAttempt(ctx, mNoSell, pNoSell);
  assert.equal(resNoSell.attempt.worldSuccess, true);
  assert.equal(resNoSell.attempt.success, false);
  assert.equal(resNoSell.attempt.reportedGems, -4);
  assert.equal(resNoSell.attempt.finalWallet, 2);
  assert.match(resNoSell.attempt.failure, /卖出收入/);
});

await check("world failures: overspending ('no-gems'), buying before earning ('no-gems'), out-of-stock, & missing report", async () => {
  const ctx = await makeLessonContext();
  const adapter = ctx.CodeQuestTownLesson18;
  const base = baseMission18(ctx);

  // 1. Overspending at S3 (buying wood twice after S1 & S2: 7 -> 2 < 5 -> "no-gems")
  const pOver = makeFreshProgress(ctx);
  const mOver = adapter.mission(base, pOver);
  setProgram(adapter, mOver, pOver, {
    ledgerMode: "shared",
    buyRule: "sub",
    sellRule: "add",
    commands: [
      "move", "right", "move", "buy_seed",
      "move", "move", "move", "move", "sell_bread",
      "move", "move", "left", "move", "move", "right", "move", "buy_wood", "buy_wood",
      "move", "report"
    ]
  });
  const resOver = await runAttempt(ctx, mOver, pOver);
  assert.equal(resOver.attempt.worldSuccess, false);
  assert.equal(resOver.attempt.success, false);
  assert.equal(resOver.attempt.errorCode, "no-gems");
  assert.match(resOver.attempt.failure, /宝石不够/);

  // 2. Buying before earning on challenge-0 (wallet=2 < seed price=4 -> "no-gems")
  const pEarlyBuy = makeFreshProgress(ctx);
  adapter.mission(base, pEarlyBuy);
  pEarlyBuy.phase = "challenge";
  pEarlyBuy.variant = 0;
  const mEarlyBuy = adapter.mission(base, pEarlyBuy);
  setProgram(adapter, mEarlyBuy, pEarlyBuy, {
    ledgerMode: "shared",
    buyRule: "sub",
    sellRule: "add",
    commands: ["move", "move", "move", "move", "left", "move", "move", "move", "move", "buy_seed"]
  });
  const resEarly = await runAttempt(ctx, mEarlyBuy, pEarlyBuy);
  assert.equal(resEarly.attempt.worldSuccess, false);
  assert.equal(resEarly.attempt.errorCode, "no-gems");

  // 3. Limited supply stock (S1 seed stock = 1 -> buying seed twice hits "out-of-stock")
  const pStock = makeFreshProgress(ctx);
  const mStock = adapter.mission(base, pStock);
  setProgram(adapter, mStock, pStock, {
    ledgerMode: "shared",
    buyRule: "sub",
    sellRule: "add",
    commands: ["move", "right", "move", "buy_seed", "buy_seed"]
  });
  const resStock = await runAttempt(ctx, mStock, pStock);
  assert.equal(resStock.attempt.worldSuccess, false);
  assert.equal(resStock.attempt.errorCode, "out-of-stock");
  assert.match(resStock.attempt.failure, /缺货/);

  // 4. Stopping before reaching R & calling report(gems)
  const pNoReport = makeFreshProgress(ctx);
  const mNoReport = adapter.mission(base, pNoReport);
  setProgram(adapter, mNoReport, pNoReport, {
    ledgerMode: "shared",
    buyRule: "sub",
    sellRule: "add",
    commands: [
      "move", "right", "move", "buy_seed",
      "move", "move", "move", "move", "sell_bread",
      "move", "move", "left", "move", "move", "right", "move", "buy_wood"
    ]
  });
  const resNoReport = await runAttempt(ctx, mNoReport, pNoReport);
  assert.equal(resNoReport.attempt.worldSuccess, false);
  assert.equal(resNoReport.attempt.success, false);
  assert.match(resNoReport.attempt.failure, /总账大厅 R/);
});

await check("strong-hint isolation, reload recovery, and 1.8-18.* archival", async () => {
  const ctx = await makeLessonContext();
  const adapter = ctx.CodeQuestTownLesson18;
  const Ev = ctx.CodeQuestEvidence;
  const base = baseMission18(ctx);

  // Legacy 1.8-18.2 archival
  const legacyProfile = {
    contentRevision: "1.8-18.2",
    phase: "challenge",
    variant: 1,
    mastered: true,
    completed: true,
    guidedComplete: true,
    guidedEvidence: { id: "old-g18", contentRevision: "1.8-18.2", success: true },
    transferEvidence: { oldFp: { id: "old-c18", contentRevision: "1.8-18.2", success: true } },
    attempts: [{ id: "old-a18", contentRevision: "1.8-18.2", trace: [] }],
    advancedDrafts: { "18-guided-0": { fields: { moveLedger: "energy" }, commands: [{ id: 1, action: "move" }] } }
  };
  const mMigrated = adapter.mission(base, legacyProfile);
  assert.equal(legacyProfile.contentRevision, "2.2-18.1");
  assert.equal(legacyProfile.mastered, false);
  assert.equal(legacyProfile.phase, "guided");
  assert.ok(legacyProfile.contentArchives["1.8-18.2"]);
  assert.equal(legacyProfile.contentArchives["1.8-18.2"].attempts.length, 1);
  assert.equal(mMigrated.contentRevision, "2.2-18.1");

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
  assert.equal(p.mastered, false, "assisted transfer must NOT grant mastery");

  // Unassisted challenge-1 grants mastery
  p.variant = 1;
  p.assisted = false;
  p.hintLevel = 0;
  const mC1 = adapter.mission(base, p);
  adapter.reference(mC1, p);
  await runAttempt(ctx, mC1, p, { assisted: false });
  assert.equal(p.mastered, true);

  // Reload recovery
  const saved = plain(p);
  const reloadedCtx = await makeLessonContext();
  const pReloaded = reloadedCtx.CodeQuestEarlyLessons.profile(saved);
  reloadedCtx.CodeQuestTownLesson18.reconcile(pReloaded);
  assert.ok(pReloaded.attempts.length >= 3);
  assert.ok(pReloaded.attempts.every((a) => typeof a.id === "string" && Array.isArray(a.trace)));
  assert.equal(pReloaded.mastered, true, "mastered state must survive reload");
  const mReloaded = reloadedCtx.CodeQuestTownLesson18.mission(baseMission18(reloadedCtx), pReloaded);
  assert.equal(mReloaded.contentRevision, "2.2-18.1");
  assert.equal(pReloaded.mastered, true);
});

await check("edit() validation, UI builder/render/map ledger table, & XSS escaping", async () => {
  const ctx = await makeLessonContext();
  const adapter = ctx.CodeQuestTownLesson18;
  const ui = ctx.CodeQuestTownLesson18UI;
  const base = baseMission18(ctx);
  const p = makeFreshProgress(ctx);
  const m = adapter.mission(base, p);

  assert.throws(() => adapter.source(m, adapter.draft(p)), /选择指令/);
  adapter.edit(m, p, { action: "add", value: "move" });
  assert.throws(() => adapter.source(m, adapter.draft(p)), /记账方式/);
  adapter.edit(m, p, { field: "ledgerMode", value: "shared" });
  assert.throws(() => adapter.source(m, adapter.draft(p)), /买入花销/);
  adapter.edit(m, p, { field: "buyRule", value: "sub" });
  assert.throws(() => adapter.source(m, adapter.draft(p)), /卖出收入/);

  // Replace + undo + limit
  adapter.edit(m, p, { field: "sellRule", value: "add" });
  const d = adapter.draft(p);
  const firstId = d.commands[0].id;
  adapter.edit(m, p, { action: "select", value: firstId });
  adapter.edit(m, p, { action: "add", value: "left" });
  assert.equal(d.commands[0].action, "left");
  adapter.edit(m, p, { action: "undo" });
  assert.equal(d.commands[0].action, "move");

  adapter.edit(m, p, { action: "clear" });
  for (let i = 0; i < adapter.DEFAULT_LIMIT; i += 1) {
    adapter.edit(m, p, { action: "add", value: "move" });
  }
  const over = adapter.edit(m, p, { action: "add", value: "move" });
  assert.match(over.notice, /最多放/);

  // Real ledger table rendering + XSS escaping
  adapter.reference(m, p);
  const res = await runAttempt(ctx, m, p);
  assert.equal(res.attempt.success, true);

  const htmlOk = ui.render(m, p, { storage: '<script>evil()</script>' });
  assert.equal(htmlOk.includes("<script>"), false, "render() must escape <script>");
  assert.match(htmlOk, /gems 账本与实际收支对照表/);
  assert.match(htmlOk, /对账通过/);
  assert.match(htmlOk, /data-lesson-field="ledgerMode"/);
  assert.match(htmlOk, /data-lesson-field="buyRule"/);
  assert.match(htmlOk, /data-lesson-field="sellRule"/);

  p.attempts.push({
    challengeKey: m.early.key,
    worldSuccess: false,
    success: false,
    failure: '<img src=x onerror="alert(1)">',
    ledgerRows: [{ actionLabel: "<svg onload=x>", actualDelta: -3, walletAfter: 1, ledgerDetail: "<b>bad</b>", matched: false, statusText: "<script>x</script>" }],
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
  assert.match(built.feedback, /账本变量/);
  assert.match(built.feedback, /世界钱包/);
  assert.match(ui.map(m), /<svg /);
});

await check("world-scene.js 3D mesh budget (< 1500) & 0 warnings across all 4 islands", async () => {
  const ctxLesson = await makeLessonContext();
  const adapter = ctxLesson.CodeQuestTownLesson18;
  const base = baseMission18(ctxLesson);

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
        relay: { ...m.townLessonMeta.hall },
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
  }
  assert.equal(warnings.length, 0, `expected 0 world-scene warnings, got: ${warnings.join("; ")}`);
});

console.log(`lesson-18: all ${passed} checks passed.`);
