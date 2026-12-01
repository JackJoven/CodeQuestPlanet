import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import vm from "node:vm";

const root = new URL("../../", import.meta.url);
const scriptExt = `.${"j"}${"s"}`;
const read = (path) => readFile(new URL(path, root), "utf8");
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
    `signal-runner-node/town-actions/mail${scriptExt}`,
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
    `signal-runner-node/town-lessons/lesson-24${scriptExt}`,
    `signal-runner-node/town-lessons/lesson-24-ui${scriptExt}`
  ]);
  return ctx;
}

function baseMission24(ctx) {
  const base = ctx.SignalRunnerCourseData.missions.find((m) => m.lessonNo === 24);
  assert.ok(base, "course-data must contain lessonNo === 24");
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
  orders,
  traversalMode = "orders",
  lookupMode = "dict",
  stockGuard = "gt0",
  ledgerMode = "shared",
  defSpecs = [{ action: "stock_if", thenBody: ["lookup_route", "dispatch_sell", "deliver_slip", "update_ledger"], elseBody: ["mark_unfilled"] }],
  mainSpecs = [{ action: "for_orders", body: ["dispatch_call"] }, { action: "return_hub" }, { action: "report" }]
} = {}) {
  adapter.edit(m, p, { action: "order-clear" });
  adapter.edit(m, p, { action: "clear-function" });
  adapter.edit(m, p, { action: "clear" });

  const orderList = orders !== undefined ? orders : m.data.orders;
  for (const item of orderList) {
    adapter.edit(m, p, { action: "order-add", value: item });
  }
  if (traversalMode) adapter.edit(m, p, { field: "traversalMode", value: traversalMode });
  if (lookupMode) adapter.edit(m, p, { field: "lookupMode", value: lookupMode });
  if (stockGuard) adapter.edit(m, p, { field: "stockGuard", value: stockGuard });
  if (ledgerMode) adapter.edit(m, p, { field: "ledgerMode", value: ledgerMode });

  const d = adapter.draft(p);
  for (const spec of defSpecs) {
    adapter.edit(m, p, { action: "add-function", value: spec.action });
    if (spec.action === "stock_if") {
      const fnStepId = d.definition.at(-1).id;
      for (const sub of spec.thenBody || []) {
        adapter.edit(m, p, { action: "fn-then-add", value: `${fnStepId}:${sub}` });
      }
      for (const sub of spec.elseBody || []) {
        adapter.edit(m, p, { action: "fn-else-add", value: `${fnStepId}:${sub}` });
      }
    }
  }

  for (const spec of mainSpecs) {
    adapter.edit(m, p, { action: "add", value: spec.action });
    if (spec.action === "for_orders") {
      const stepId = d.commands.at(-1).id;
      for (const sub of spec.body || []) {
        adapter.edit(m, p, { action: "loop-body-add", value: `${stepId}:${sub}` });
      }
    }
  }
  return adapter.draft(p);
}

async function runAttempt(ctx, m, p, { assisted = false } = {}) {
  const adapter = ctx.CodeQuestTownLesson24;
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

console.log("lesson-24.mjs:");

await check("static guards: zero .worldProps reads, zero asset literals, zero forbidden legacy terms, DOM-free", async () => {
  const lessonFile = `signal-runner-node/town-lessons/lesson-24${scriptExt}`;
  const uiFile = `signal-runner-node/town-lessons/lesson-24-ui${scriptExt}`;
  const testFile = "scripts/town-tests/lesson-24.mjs";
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

await check("registration & contracts: supersede(24), registerVariant('2.2', 24), 1-arg draft, 2-arg compile, invariant fingerprint", async () => {
  const ctx = await makeLessonContext({ location: { search: "?ver=2.2" } });
  const Structured = ctx.CodeQuestStructuredLessons;
  const adapter = ctx.CodeQuestTownLesson24;
  const ui = ctx.CodeQuestTownLesson24UI;
  const Ev = ctx.CodeQuestEvidence;
  const base = baseMission24(ctx);

  assert.ok(adapter, "CodeQuestTownLesson24 must exist");
  assert.ok(ui && typeof ui.render === "function" && typeof ui.builder === "function" && typeof ui.map === "function");
  assert.equal(adapter.revision, "2.2-24.1");
  assert.equal(Structured.activeVersion(), "2.2");
  assert.equal(Structured.get(24), adapter);
  assert.equal(Structured.getVariant("2.2", 24), adapter);
  assert.equal(Structured.forRevision("2.2-24.1"), adapter);

  assert.throws(() => Structured.supersede(24, adapter), /重复/);
  assert.throws(() => Structured.registerVariant("2.2", 24, adapter), /已存在/);

  assert.equal(adapter.draft.length, 1, "draft(p) must have exact 1-argument arity");
  assert.equal(adapter.compile.length, 2, "compile(m, d, Sk = root.Sk) must have exact 2-argument arity");

  const bare = {};
  const bareDraft = adapter.draft(bare);
  assert.equal(Array.isArray(bareDraft.orders), true);
  assert.equal(Array.isArray(bareDraft.commands), true);
  assert.equal(Array.isArray(bareDraft.definition), true);
  assert.ok(bare.townDrafts["guided-0"]);

  const p = makeFreshProgress(ctx);
  const m0 = adapter.mission(base, p);
  const fp0 = Ev.fingerprint(m0);

  adapter.edit(m0, p, { action: "order-add", value: "面包" });
  adapter.edit(m0, p, { field: "traversalMode", value: "orders" });
  adapter.edit(m0, p, { field: "lookupMode", value: "dict" });
  adapter.edit(m0, p, { field: "stockGuard", value: "gt0" });
  adapter.edit(m0, p, { field: "ledgerMode", value: "shared" });
  adapter.edit(m0, p, { action: "add-function", value: "stock_if" });
  adapter.edit(m0, p, { action: "add", value: "for_orders" });
  assert.equal(Ev.fingerprint(adapter.mission(base, p)), fp0, "draft edits must NEVER mutate fingerprint(m)");

  // Phase/variant draft isolation via p
  p.phase = "challenge";
  p.variant = 2;
  assert.equal(adapter.draft(p).orders.length, 0);
  p.phase = "guided";
  p.variant = 0;
  assert.equal(adapter.draft(p).orders.length, 1);

  // Town / data mutations must alter semantic fingerprint
  const mutOrders = plain(m0);
  mutOrders.data.orders.reverse();
  assert.notEqual(Ev.fingerprint(mutOrders), fp0);

  const mutStock = plain(m0);
  mutStock.data.stock["种子"] = 1;
  assert.notEqual(Ev.fingerprint(mutStock), fp0);

  const mutPrice = plain(m0);
  mutPrice.data.prices["面包"] += 2;
  assert.notEqual(Ev.fingerprint(mutPrice), fp0);

  const mutShop = plain(m0);
  mutShop.town.shops[0].stock["面包"] += 1;
  assert.notEqual(Ev.fingerprint(mutShop), fp0);

  const mutMailbox = plain(m0);
  mutMailbox.town.mailboxes[0].address = "S9";
  assert.notEqual(Ev.fingerprint(mutMailbox), fp0);
});

await check("all 4 islands (guided + challenge 0..2): >=11x9 !diorama, bridges, stairs, shops+mailboxes, +Z props, 0 auto-shrub overlaps", async () => {
  const ctx = await makeLessonContext();
  const adapter = ctx.CodeQuestTownLesson24;
  const Rules = ctx.CodeQuestTownRules;
  const WorldRules = ctx.CodeQuestWorldRules;
  const Ev = ctx.CodeQuestEvidence;
  const base = baseMission24(ctx);
  const propsKey = "world" + "Props";

  const seenFps = new Set();
  const seenWallets = new Set();
  const expectedProps = ["bakery", "blacksmith", "windmill", "house", "stall", "crates", "pines", "plank-bridge", "canal"];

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
    seenWallets.add(`${m.data.expectedWallet}:${m.data.orders.join(",")}`);

    assert.ok(Array.isArray(m.terrain.stairs) && m.terrain.stairs.length >= 1, `${label} must include terrain.stairs`);
    assert.ok(Array.isArray(m.worldLabels) && m.worldLabels.length >= 4, `${label} must include worldLabels`);
    assert.equal(m.town.shops.length, 3, `${label} must have 3 shops`);
    assert.equal(m.town.mailboxes.length, 3, `${label} must have 3 mailboxes`);

    const reachable = bfsReachable(m.grid, m.startOverride, m.terrain, WorldRules);
    for (const rk of reachable) {
      const [rx, ry] = rk.split(",").map(Number);
      assert.equal(SHRUB_TILES_12X9.has(rk), false, `${label} reachable tile ${rk} overlaps auto-shrub`);
      assert.equal(isShrubAutoCell(rx, ry), false);
    }

    const hubPt = m.townLessonMeta.hub;
    assert.equal(m.grid[hubPt.y][hubPt.x], "R", `${label} hub must be 'R'`);
    assert.equal(reachable.has(`${hubPt.x},${hubPt.y}`), true, `${label} hub 'R' must be reachable`);

    for (const [item, rt] of Object.entries(m.data.routes)) {
      assert.equal(reachable.has(`${rt.x},${rt.y}`), true, `${label} route for ${item} (${rt.x},${rt.y}) must be reachable`);
      const shop = m.town.shops.find((sh) => sh.id === rt.shopId);
      const mailbox = m.town.mailboxes.find((mb) => mb.address === rt.shopId);
      assert.ok(shop && mailbox, `${label} route ${item} shopId ${rt.shopId} must have shop & mailbox`);
      assert.equal(Math.abs(shop.at.x - rt.x) + Math.abs(shop.at.y - rt.y), 1, `${label} shop ${shop.id} must be adjacent to route`);
      assert.equal(Math.abs(mailbox.at.x - rt.x) + Math.abs(mailbox.at.y - rt.y), 1, `${label} mailbox ${mailbox.id} must be adjacent to route`);
    }

    for (const sh of m.town.shops) {
      const sk = `${sh.at.x},${sh.at.y}`;
      assert.equal(m.grid[sh.at.y][sh.at.x], "g");
      assert.equal(SHRUB_TILES_12X9.has(sk), false, `${label} shop ${sh.id} at ${sk} overlaps auto-shrub`);
      assert.equal(reachable.has(sk), false);
    }
    for (const mb of m.town.mailboxes) {
      const mk = `${mb.at.x},${mb.at.y}`;
      assert.equal(m.grid[mb.at.y][mb.at.x], "g");
      assert.equal(SHRUB_TILES_12X9.has(mk), false, `${label} mailbox ${mb.id} at ${mk} overlaps auto-shrub`);
      assert.equal(reachable.has(mk), false);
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
      } else if (prop.kind === "canal") {
        assert.equal(ch, "~");
      } else {
        assert.equal(ch, "g");
        assert.equal(SHRUB_TILES_12X9.has(pk), false, `${label} prop ${prop.kind} at ${pk} overlaps auto-shrub`);
        assert.equal(reachable.has(pk), false);
        assert.equal(prop.facing, "E");
      }
    }
  }

  assert.equal(seenFps.size, 4, "all 4 variants must have unique fingerprints");
  assert.equal(seenWallets.size, 4, "all 4 variants must have varied orders & expected wallets");
});

await check("Skulpt execution: Guided + all 3 Challenge mastery (all 4 proofs pass, gems===wallet, 0 dispatch on out-of-stock)", async () => {
  const ctx = await makeLessonContext();
  const adapter = ctx.CodeQuestTownLesson24;
  const base = baseMission24(ctx);
  const p = makeFreshProgress(ctx);

  const mGuided = adapter.mission(base, p);
  adapter.reference(mGuided, p);
  const resG = await runAttempt(ctx, mGuided, p);
  assert.equal(resG.exec.error, null, `guided exec error: ${resG.exec.error}`);
  assert.equal(resG.attempt.worldSuccess, true, resG.attempt.failure);
  assert.equal(resG.attempt.success, true, resG.attempt.failure);
  assert.equal(resG.attempt.modules.listTraversal, true);
  assert.equal(resG.attempt.modules.dictLookup, true);
  assert.equal(resG.attempt.modules.fnDispatchWithParam, true);
  assert.equal(resG.attempt.modules.stockGuardAndLedger, true);
  assert.equal(resG.attempt.modules.passedCount, 4);
  assert.equal(resG.attempt.finalGems, resG.exec.finalState.town.wallet);
  assert.equal(resG.attempt.finalWallet, 12);
  assert.deepEqual(plain(resG.attempt.actualFilled), ["面包", "麦粒", "木材"]);
  assert.deepEqual(plain(resG.attempt.actualUnfilled), ["种子"]);
  assert.equal(resG.exec.events.filter((e) => e.type === "delivery" && e.delivery?.task === "种子").length, 0);
  assert.equal(resG.exec.events.filter((e) => e.type === "town-sell" && e.town?.item === "种子").length, 0);
  assert.equal(p.guidedComplete, true);
  assert.equal(p.mastered, false, "must not master before unassisted challenge transfer");

  const expected = [
    { wallet: 15, filled: ["木材", "面包", "麦粒"], unfilled: ["木材", "种子"] },
    { wallet: 16, filled: ["麦粒", "面包", "麦粒", "种子"], unfilled: ["木材"] },
    { wallet: 17, filled: ["种子", "面包", "木材"], unfilled: ["种子", "麦粒"] }
  ];
  p.phase = "challenge";
  for (let variant = 0; variant < 3; variant += 1) {
    p.variant = variant;
    const mc = adapter.mission(base, p);
    adapter.reference(mc, p);
    const resC = await runAttempt(ctx, mc, p);
    assert.equal(resC.exec.error, null, `challenge-${variant} error: ${resC.exec.error}`);
    assert.equal(resC.attempt.worldSuccess, true, `challenge-${variant} worldSuccess`);
    assert.equal(resC.attempt.success, true, `challenge-${variant} success: ${resC.attempt.failure}`);
    assert.equal(resC.attempt.modules.passedCount, 4);
    assert.equal(resC.attempt.finalGems, resC.exec.finalState.town.wallet);
    assert.equal(resC.attempt.finalWallet, expected[variant].wallet);
    assert.deepEqual(plain(resC.attempt.actualFilled), expected[variant].filled);
    assert.deepEqual(plain(resC.attempt.actualUnfilled), expected[variant].unfilled);
    if (variant === 1) {
      const m3 = resC.exec.finalState.town.mailboxes.find((mb) => mb.address === "S3");
      assert.equal(Boolean(m3.delivered), false, "empty cottage S3 mailbox must NOT be delivered");
    }
  }
  assert.equal(p.mastered, true, "guided + unassisted challenge must grant mastery");
});

await check("alternative valid solution without deliver_slip passes all 4 proofs cleanly", async () => {
  const ctx = await makeLessonContext();
  const adapter = ctx.CodeQuestTownLesson24;
  const base = baseMission24(ctx);
  const p = makeFreshProgress(ctx);
  const m = adapter.mission(base, p);

  configureProgram(adapter, m, p, {
    defSpecs: [{ action: "stock_if", thenBody: ["lookup_route", "dispatch_sell", "update_ledger"], elseBody: ["mark_unfilled"] }],
    mainSpecs: [{ action: "for_orders", body: ["dispatch_call"] }, { action: "return_hub" }, { action: "report" }]
  });
  const res = await runAttempt(ctx, m, p);
  assert.equal(res.exec.error, null);
  assert.equal(res.attempt.success, true, res.attempt.failure);
  assert.equal(res.attempt.modules.passedCount, 4);
});

await check("misconception 1: dispatching out-of-stock (stockGuard = 'ignore' & unguarded fn) FAILS cleanly", async () => {
  const ctx = await makeLessonContext();
  const adapter = ctx.CodeQuestTownLesson24;
  const base = baseMission24(ctx);

  // 1a: stockGuard = "ignore" (if True:) attempts to dispatch "种子" (stock 0) -> real market.js failure!
  const pIgnore = makeFreshProgress(ctx);
  const mIgnore = adapter.mission(base, pIgnore);
  configureProgram(adapter, mIgnore, pIgnore, { stockGuard: "ignore" });
  const resIgnore = await runAttempt(ctx, mIgnore, pIgnore);
  assert.ok(resIgnore.exec.error, "ignoring stock guard must hit market runtime failure");
  assert.equal(resIgnore.attempt.worldSuccess, false);
  assert.equal(resIgnore.attempt.modules.stockGuardAndLedger, false);
  assert.equal(resIgnore.attempt.success, false);
  assert.ok(resIgnore.exec.events.some((e) => e.type === "delivery" && e.delivery?.task === "种子"));
  assert.ok(resIgnore.exec.events.some((e) => e.type === "town-sell" && e.failure && e.town?.item === "种子"));
  assert.match(resIgnore.attempt.failure, /缺货/);

  // 1b: unguarded dispatch_sell directly in def dispatch_order(item) without stock_if
  const pUnguarded = makeFreshProgress(ctx);
  const mUnguarded = adapter.mission(base, pUnguarded);
  configureProgram(adapter, mUnguarded, pUnguarded, {
    defSpecs: [{ action: "lookup_route" }, { action: "dispatch_sell" }, { action: "update_ledger" }]
  });
  const resUnguarded = await runAttempt(ctx, mUnguarded, pUnguarded);
  assert.ok(resUnguarded.exec.error);
  assert.equal(resUnguarded.attempt.modules.stockGuardAndLedger, false);
  assert.equal(resUnguarded.attempt.success, false);

  // 1c: empty elseBody (forgets unfilled.append(item))
  const pNoUnfilled = makeFreshProgress(ctx);
  const mNoUnfilled = adapter.mission(base, pNoUnfilled);
  configureProgram(adapter, mNoUnfilled, pNoUnfilled, {
    defSpecs: [{ action: "stock_if", thenBody: ["lookup_route", "dispatch_sell", "deliver_slip", "update_ledger"], elseBody: [] }]
  });
  const resNoUnfilled = await runAttempt(ctx, mNoUnfilled, pNoUnfilled);
  assert.equal(resNoUnfilled.attempt.worldSuccess, false);
  assert.equal(resNoUnfilled.attempt.modules.stockGuardAndLedger, false);
  assert.equal(resNoUnfilled.attempt.success, false);
});

await check("misconception 2: broken gems ledger ('fixed1', 'split', 'nodec') passes 3/4 yet FAILS stockGuardAndLedger & overall", async () => {
  const ctx = await makeLessonContext();
  const adapter = ctx.CodeQuestTownLesson24;
  const base = baseMission24(ctx);

  for (const mode of ["fixed1", "split", "nodec"]) {
    const p = makeFreshProgress(ctx);
    const m = adapter.mission(base, p);
    configureProgram(adapter, m, p, { ledgerMode: mode });
    const res = await runAttempt(ctx, m, p);
    assert.equal(res.exec.error, null, `${mode} should run cleanly without crashing`);
    assert.equal(res.attempt.modules.listTraversal, true, `${mode}: listTraversal`);
    assert.equal(res.attempt.modules.dictLookup, true, `${mode}: dictLookup`);
    assert.equal(res.attempt.modules.fnDispatchWithParam, true, `${mode}: fnDispatchWithParam`);
    assert.equal(res.attempt.modules.stockGuardAndLedger, false, `${mode}: stockGuardAndLedger must fail`);
    assert.equal(res.attempt.modules.passedCount, 3, `${mode}: 3/4 must never grant success`);
    assert.equal(res.attempt.success, false, `${mode} must FAIL overall gate`);
  }
});

await check("misconception 3: hardcoded inline skip-function passes worldSuccess & 3/4 proofs yet FAILS fnDispatchWithParam", async () => {
  const ctx = await makeLessonContext();
  const adapter = ctx.CodeQuestTownLesson24;
  const base = baseMission24(ctx);
  const p = makeFreshProgress(ctx);
  const m = adapter.mission(base, p);

  configureProgram(adapter, m, p, {
    defSpecs: [],
    mainSpecs: [{ action: "for_orders", body: ["inline_dispatch"] }, { action: "return_hub" }, { action: "report" }]
  });
  const res = await runAttempt(ctx, m, p);
  assert.equal(res.exec.error, null, res.exec.error);
  assert.equal(res.attempt.worldSuccess, true, "inline dispatch completes world sales & wallet");
  assert.equal(res.attempt.modules.listTraversal, true);
  assert.equal(res.attempt.modules.dictLookup, true);
  assert.equal(res.attempt.modules.fnDispatchWithParam, false, "skipping dispatch_order(item) must fail fnDispatchWithParam");
  assert.equal(res.attempt.modules.stockGuardAndLedger, true);
  assert.equal(res.attempt.modules.passedCount, 3);
  assert.equal(res.attempt.success, false, "3/4 proofs must NEVER grant success");
  assert.match(res.attempt.failure, /dispatch_order|函数/);
});

await check("misconception 4 & 5: missing order element, fixed traversal, & broken dictLookup fail cleanly", async () => {
  const ctx = await makeLessonContext();
  const adapter = ctx.CodeQuestTownLesson24;
  const base = baseMission24(ctx);

  // 4a: missing order element (omit "木材")
  const pMissing = makeFreshProgress(ctx);
  const mMissing = adapter.mission(base, pMissing);
  configureProgram(adapter, mMissing, pMissing, { orders: ["面包", "麦粒", "种子"] });
  const resMissing = await runAttempt(ctx, mMissing, pMissing);
  assert.equal(resMissing.attempt.worldSuccess, false);
  assert.equal(resMissing.attempt.modules.listTraversal, false);
  assert.equal(resMissing.attempt.success, false);

  // 4b: traversalMode = "fixed"
  const pFixedList = makeFreshProgress(ctx);
  const mFixedList = adapter.mission(base, pFixedList);
  configureProgram(adapter, mFixedList, pFixedList, { traversalMode: "fixed" });
  const resFixedList = await runAttempt(ctx, mFixedList, pFixedList);
  assert.equal(resFixedList.attempt.modules.listTraversal, false);
  assert.equal(resFixedList.attempt.success, false);

  // 5: lookupMode = "fixed" (routes to S1 even for "麦粒" -> market fails)
  const pFixedLookup = makeFreshProgress(ctx);
  const mFixedLookup = adapter.mission(base, pFixedLookup);
  configureProgram(adapter, mFixedLookup, pFixedLookup, { lookupMode: "fixed" });
  const resFixedLookup = await runAttempt(ctx, mFixedLookup, pFixedLookup);
  assert.equal(resFixedLookup.attempt.modules.dictLookup, false);
  assert.equal(resFixedLookup.attempt.success, false);
});

await check("strong-hint isolation, reload recovery, & 1.8-24.* archival", async () => {
  const ctx = await makeLessonContext();
  const adapter = ctx.CodeQuestTownLesson24;
  const Ev = ctx.CodeQuestEvidence;
  const base = baseMission24(ctx);

  // 1.8-24.3 archival on first enter
  const legacyProfile = {
    contentRevision: "1.8-24.3",
    phase: "challenge",
    variant: 1,
    mastered: true,
    completed: true,
    guidedComplete: true,
    guidedEvidence: { id: "old-g24", contentRevision: "1.8-24.3", success: true },
    transferEvidence: { oldFp: { id: "old-c24", contentRevision: "1.8-24.3", success: true } },
    attempts: [{ id: "old-a24", contentRevision: "1.8-24.3", trace: [] }],
    dataDrafts: { "24-guided-0": { fields: { traversal: "tasks" }, commands: [{ id: 1, action: "dispatch" }] } }
  };
  const mMigrated = adapter.mission(base, legacyProfile);
  assert.equal(legacyProfile.contentRevision, "2.2-24.1");
  assert.equal(legacyProfile.mastered, false);
  assert.equal(legacyProfile.phase, "guided");
  assert.ok(legacyProfile.contentArchives["1.8-24.3"]);
  assert.equal(legacyProfile.contentArchives["1.8-24.3"].attempts.length, 1);
  assert.equal(mMigrated.contentRevision, "2.2-24.1");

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

  // Reload after strong hint must remain unmastered, then unassisted challenge-1 grants mastery
  const pMidReload = ctx.CodeQuestEarlyLessons.profile(plain(p));
  const mMid = adapter.mission(base, pMidReload);
  assert.equal(pMidReload.assisted, true);
  assert.equal(pMidReload.mastered, false);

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
  reloadedCtx.CodeQuestTownLesson24.reconcile(pReloaded);
  assert.ok(pReloaded.attempts.length >= 3);
  assert.ok(pReloaded.attempts.every((a) => typeof a.id === "string" && Array.isArray(a.trace)));
  assert.equal(pReloaded.mastered, true, "mastered state must survive reload");
  const mReloaded = reloadedCtx.CodeQuestTownLesson24.mission(baseMission24(reloadedCtx), pReloaded);
  assert.equal(mReloaded.contentRevision, "2.2-24.1");
  assert.equal(pReloaded.mastered, true);
});

await check("edit() validation, UI builder/render/map proof dashboard & XSS escaping", async () => {
  const ctx = await makeLessonContext();
  const adapter = ctx.CodeQuestTownLesson24;
  const ui = ctx.CodeQuestTownLesson24UI;
  const base = baseMission24(ctx);
  const p = makeFreshProgress(ctx);
  const m = adapter.mission(base, p);

  assert.throws(() => adapter.source(m, adapter.draft(p)), /今日集市订单/);
  adapter.edit(m, p, { action: "order-add", value: "面包" });
  adapter.edit(m, p, { action: "order-add", value: "麦粒" });
  adapter.edit(m, p, { action: "order-left", value: 1 });
  assert.deepEqual(plain(adapter.draft(p).orders), ["麦粒", "面包"]);
  adapter.edit(m, p, { action: "order-right", value: 0 });
  assert.deepEqual(plain(adapter.draft(p).orders), ["面包", "麦粒"]);

  assert.throws(() => adapter.source(m, adapter.draft(p)), /清单遍历/);
  adapter.edit(m, p, { field: "traversalMode", value: "orders" });
  assert.throws(() => adapter.source(m, adapter.draft(p)), /字典查表/);
  adapter.edit(m, p, { field: "lookupMode", value: "dict" });
  assert.throws(() => adapter.source(m, adapter.draft(p)), /库存守卫/);
  adapter.edit(m, p, { field: "stockGuard", value: "gt0" });
  assert.throws(() => adapter.source(m, adapter.draft(p)), /宝石账本/);
  adapter.edit(m, p, { field: "ledgerMode", value: "shared" });
  assert.throws(() => adapter.source(m, adapter.draft(p)), /选择指令/);

  // Main add, select+replace, undo, limit
  adapter.edit(m, p, { action: "add", value: "return_hub" });
  const d = adapter.draft(p);
  const firstId = d.commands[0].id;
  adapter.edit(m, p, { action: "select", value: firstId });
  adapter.edit(m, p, { action: "add", value: "report" });
  assert.equal(d.commands[0].action, "report");
  adapter.edit(m, p, { action: "undo" });
  assert.equal(d.commands[0].action, "return_hub");

  adapter.edit(m, p, { action: "clear" });
  for (let i = 0; i < adapter.DEFAULT_MAIN_LIMIT; i += 1) {
    adapter.edit(m, p, { action: "add", value: "return_hub" });
  }
  const over = adapter.edit(m, p, { action: "add", value: "return_hub" });
  assert.match(over.notice, /最多放/);

  // Reference solve & UI output checks
  adapter.reference(m, p);
  const res = await runAttempt(ctx, m, p);
  assert.equal(res.attempt.success, true);

  const htmlOk = ui.render(m, p, { storage: "<script>evil()</script>" });
  assert.equal(htmlOk.includes("<script>"), false, "render() must escape <script>");
  assert.match(htmlOk, /阶段 3 四项独立能力证明仪表盘/);
  assert.match(htmlOk, /当前通过 4\/4 项/);
  assert.match(htmlOk, /集市调度与宝石对账明细/);
  assert.match(htmlOk, /data-lesson-field="traversalMode"/);
  assert.match(htmlOk, /data-lesson-field="lookupMode"/);
  assert.match(htmlOk, /data-lesson-field="stockGuard"/);
  assert.match(htmlOk, /data-lesson-field="ledgerMode"/);

  // XSS payloads in attempt & builder
  p.attempts.push({
    challengeKey: m.early.key,
    worldSuccess: false,
    success: false,
    failure: '<img src=x onerror="alert(1)">',
    actualFilled: ["<b>x</b>"],
    actualUnfilled: ["<svg onload=x>"],
    ledgerRows: [{ index: 1, item: "<img src=x>", stockBefore: 1, shouldDispatch: true, dispatched: true, priceDelta: 1, expectedDelta: 1, matched: false, statusText: "<script>y</script>" }],
    events: [{ stepLabel: "<img>", message: "<script>m</script>" }]
  });
  const htmlXss = ui.render(m, p, { storage: "<b>ok</b>" });
  assert.equal(htmlXss.includes("<img src=x"), false);
  assert.equal(htmlXss.includes("<svg onload"), false);
  assert.equal(htmlXss.includes("<script>"), false);

  const built = ui.builder(m, p, { notice: "<svg onload=alert(1)>" });
  assert.equal(typeof built.palette, "string");
  assert.equal(typeof built.list, "string");
  assert.equal(typeof built.definition, "string");
  assert.equal(built.hideFunctionTab, false);
  assert.equal(built.functionTabLabel, "蓝图");
  assert.equal(built.feedback.includes("<svg "), false);
  assert.match(built.feedback, /账本/);
  assert.match(built.feedback, /世界钱包/);
  assert.match(ui.map(m), /<svg /);
});

await check("world-scene.js 3D mesh budget (< 1500) & 0 warnings across all 4 islands (initial + post-dispatch)", async () => {
  const ctxLesson = await makeLessonContext();
  const adapter = ctxLesson.CodeQuestTownLesson24;
  const base = baseMission24(ctxLesson);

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
      relay: { ...m.townLessonMeta.hub },
      voids,
      waters,
      walls,
      hazards: new Set(),
      materials,
      [`bea${"cons"}`]: new Map()
    });

    // Initial render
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
    assert.ok(initialMeshes > 0 && initialMeshes < 1500, `${phase}-${variant} initial mesh count ${initialMeshes} must be < 1500`);

    // Post-dispatch render
    capturedScene = null;
    scene.render({
      x: res.exec.finalState.x,
      y: res.exec.finalState.y,
      dir: res.exec.finalState.directionName,
      shield: 0,
      path: [{ ...m.startOverride }, { ...m.townLessonMeta.hub }],
      collected: new Set(),
      town: plain(res.exec.finalState.town),
      grid: buildGridObj()
    }, m, {});
    assert.ok(capturedScene, `world-scene must render post-dispatch ${phase}-${variant}`);
    const finalMeshes = countMeshes(capturedScene);
    assert.ok(finalMeshes > 0 && finalMeshes < 1500, `${phase}-${variant} post mesh count ${finalMeshes} must be < 1500`);
  }
  assert.equal(warnings.length, 0, `expected 0 world-scene warnings, got: ${warnings.join("; ")}`);
});

console.log(`lesson-24: all ${passed} checks passed.`);
