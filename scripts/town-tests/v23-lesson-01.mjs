import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";

const root = new URL("../../", import.meta.url);
const read = (path) => readFile(new URL(path, root), "utf8");
const plain = (value) => JSON.parse(JSON.stringify(value));

function makeContext(search = "?lesson=course-01&ver=2.3") {
  const ctx = {
    clearInterval,
    clearTimeout,
    console,
    location: { search },
    Map,
    performance,
    Set,
    setImmediate,
    setInterval,
    setTimeout,
    TextDecoder,
    TextEncoder,
    URL,
    URLSearchParams
  };
  ctx.global = ctx;
  ctx.globalThis = ctx;
  ctx.window = ctx;
  vm.createContext(ctx);
  return ctx;
}

const ctx = makeContext();
const scripts = [
  "signal-runner-node/vendor/skulpt-1.2.0.min.js",
  "signal-runner-node/world-rules.js",
  "signal-runner-node/learning-evidence.js",
  "signal-runner-node/structured-lessons.js",
  "signal-runner-node/town-rules.js",
  "signal-runner-node/python-runtime-core.js",
  "signal-runner-node/foundation-lessons.js",
  "signal-runner-node/foundation-lessons-ui.js",
  "signal-runner-node/course-data.js",
  "signal-runner-node/v16-course-overrides.js",
  "signal-runner-node/early-lessons.js",
  "signal-runner-node/town-lessons/lesson-01.js",
  "signal-runner-node/town-lessons/lesson-01-ui.js",
  "signal-runner-node/town-lessons-v23/lesson-01.js",
  "signal-runner-node/town-lessons-v23/lesson-01-ui.js"
];

for (const file of scripts) {
  vm.runInContext(await read(file), ctx, { filename: file });
}

const E = ctx.CodeQuestEarlyLessons;
const Ev = ctx.CodeQuestEvidence;
const SL = ctx.CodeQuestStructuredLessons;
const WorldRules = ctx.CodeQuestWorldRules;
const TownRules = ctx.CodeQuestTownRules;
const base = ctx.SignalRunnerCourseData.missions[0];

let passed = 0;
function check(name, fn) {
  fn();
  passed += 1;
  console.log(`✓ ${name}`);
}

const v23Adapter = SL.getVariant("2.3", 1);

async function runLesson(p, prepare, options = {}, adapter = v23Adapter) {
  let m = adapter.mission(base, p, options);
  const d = adapter.draft(p);
  if (prepare) prepare(d, m, p);
  m = adapter.mission(base, p, options);
  const execution = await adapter.compile(m, plain(d), ctx.Sk);
  const attempt = adapter.assess(m, plain(d), execution, Boolean(p.assisted));
  adapter.record(p, attempt);
  return { p, m, d, execution, attempt };
}

// ---------------------------------------------------------------------------
// 0. Variant registration & default v2.2/v1.8 isolation
// ---------------------------------------------------------------------------
check("registerVariant registers 2.3-01.1 without affecting default lesson 1 route", () => {
  assert.equal(base.id, "course-01");
  assert.ok(ctx.CodeQuestTownV23Lesson01);
  assert.ok(ctx.CodeQuestTownV23Lesson01UI);
  assert.equal(ctx.CodeQuestTownV23Lesson01.revision, "2.3-01.1");
  assert.equal(v23Adapter.revision, "2.3-01.1");

  const defaultRev = ctx.CodeQuestTownLesson01?.revision || "1.8-01.1";
  assert.equal(SL.get(1).revision, "2.3-01.1");
  assert.equal(SL.forRevision("2.3-01.1").revision, "2.3-01.1");
  assert.equal(SL.forRevision(defaultRev).revision, defaultRev);

  ctx.location.search = "?lesson=course-01";
  assert.equal(SL.get(1).revision, defaultRev);

  ctx.location.search = "?lesson=course-01&ver=2.3";
  assert.equal(SL.get(1).revision, "2.3-01.1");
});

// ---------------------------------------------------------------------------
// 1. Diorama spatial contracts, 4 zones, bridges, stairs, delivery-house & fingerprints
// ---------------------------------------------------------------------------
const guidedP = E.profile();
const guidedM = v23Adapter.mission(base, guidedP);
const guidedFp = Ev.fingerprint(guidedM);

check("guided and 3 challenge variants meet diorama, 4-zone, water/bridge, height/stair, wood & delivery-house specs", () => {
  const seenFps = new Set([guidedFp]);
  const seenDirs = new Set();
  const scenarios = [
    { name: "guided", m: guidedM },
    ...[0, 1, 2].map((variant) => {
      const p = E.profile();
      v23Adapter.mission(base, p);
      p.phase = "challenge";
      p.variant = variant;
      return { name: `challenge-${variant}`, m: v23Adapter.mission(base, p) };
    })
  ];

  for (const { name, m } of scenarios) {
    const height = m.grid.length;
    const width = m.grid[0].length;
    assert.ok(height >= 7 && height <= 8, `${name} height ${height} in 7..8`);
    assert.ok(width >= 7 && width <= 9, `${name} width ${width} in 7..9`);
    assert.ok(m.grid.every((row) => row.length === width), `${name} rectangular grid`);

    const flatTiles = m.grid.flatMap((r) => [...r]);
    assert.ok(flatTiles.includes("~"), `${name} must contain ~ water tiles`);
    assert.equal(flatTiles.filter((t) => t === "S").length, 1, `${name} has 1 start S`);
    assert.equal(flatTiles.filter((t) => t === "B").length, 3, `${name} has 3 wood spots`);
    assert.equal(flatTiles.filter((t) => t === "R").length, 1, `${name} has 1 goalPad R`);
    const walkableCount = flatTiles.filter((t) => !["_", " ", "~", "#"].includes(t)).length;
    assert.ok(walkableCount >= 15, `${name} walkable count ${walkableCount} >= 15`);

    assert.equal(m.town.diorama, true, `${name} enables town.diorama`);
    assert.equal(m.town.collectibleKind, "wood", `${name} sets collectibleKind wood`);
    assert.equal(m.required, 3, `${name} requires 3 wood`);
    assert.equal(m.functionEnabled, false, `${name} keeps functions disabled`);

    const zoneKinds = new Set(Object.values(m.town.zones || {}));
    for (const z of ["farm", "plaza", "fort", "workshop"]) {
      assert.equal(zoneKinds.has(z), true, `${name} includes zone ${z}`);
    }

    assert.ok(Object.keys(m.terrain.heights || {}).length >= 1, `${name} has terrain heights`);
    assert.ok((m.terrain.stairs || []).length >= 1, `${name} has terrain stairs`);
    assert.ok((m.townLessonMeta.bridges || []).length >= 1, `${name} has plank-bridge metadata`);
    assert.ok(m.worldProps.some((p) => p.kind === "plank-bridge"), `${name} emits plank-bridge prop`);

    const houseProp = m.worldProps.find((p) => p.kind === "delivery-house");
    assert.ok(houseProp, `${name} emits delivery-house prop`);
    assert.equal(houseProp.progressive, true, `${name} delivery-house uses progressive mode`);
    assert.equal(houseProp.roofColor, "blue", `${name} delivery-house uses blue roof`);
    assert.equal(houseProp.requiredWood, 3, `${name} delivery-house requires 3 wood`);
    assert.deepEqual(plain(houseProp.goalPad), plain(m.townLessonMeta.goalPad));

    WorldRules.validate({ grid: m.grid, start: m.startOverride, startDir: m.startDir, terrain: m.terrain }, m.terrain);
    assert.equal(TownRules.validate(m.town, m.grid), true);

    seenDirs.add(m.startDir);

    if (name !== "guided") {
      const fp = Ev.fingerprint(m);
      assert.equal(seenFps.has(fp), false, `${name} fingerprint must be unique`);
      seenFps.add(fp);
    }
  }

  assert.equal(seenDirs.size, 4, "guided and 3 variants cover all 4 compass directions");

  const mutGoal = plain(guidedM);
  mutGoal.semanticConstraints.goalPad.x = 7;
  assert.notEqual(Ev.fingerprint(mutGoal), guidedFp);

  const mutHeights = plain(guidedM);
  mutHeights.terrain.heights["5,3"] = 2;
  assert.notEqual(Ev.fingerprint(mutHeights), guidedFp);

  const mutKind = plain(guidedM);
  mutKind.town.collectibleKind = "seed";
  assert.notEqual(Ev.fingerprint(mutKind), guidedFp);

  const mutLimit = plain(guidedM);
  mutLimit.semanticConstraints.limit = 99;
  assert.notEqual(Ev.fingerprint(mutLimit), guidedFp);

  const mutZones = plain(guidedM);
  mutZones.town.zones["1,3"] = "fort";
  assert.equal(Ev.fingerprint(mutZones), guidedFp, "visual-only zones do not alter semantic fingerprint");
});

// ---------------------------------------------------------------------------
// 2. Reference solutions (guided + 3 straight-line variants => mastered === true)
// ---------------------------------------------------------------------------
{
  const p = E.profile();
  const g = await runLesson(p, (d, m) => v23Adapter.reference(m, p));
  check("fixture 1a: guided reference collects 3 wood across bridge/stairs and stops at goalPad", () => {
    assert.equal(g.execution.error, null);
    assert.equal(g.attempt.worldSuccess, true);
    assert.equal(g.attempt.success, true, g.attempt.failure);
    assert.equal(g.attempt.collectedCount, 3);
    assert.equal(g.attempt.atGoal, true);
    assert.equal(p.completed, true);
    assert.equal(p.guidedComplete, true);
    assert.equal(p.mastered, false);

    const collectMsgs = g.execution.events.filter((e) => e.type === "collect").map((e) => e.message);
    assert.equal(collectMsgs.length, 3);
    assert.ok(collectMsgs.every((msg) => /木材/.test(msg) && !/宝石/.test(msg)));
  });

  p.phase = "challenge";
  p.variant = 0;
  const c0 = await runLesson(p, (d, m) => v23Adapter.reference(m, p));
  check("fixture 1b: challenge variant 0 (西行双桥码头下台阶) passes and grants mastery", () => {
    assert.equal(c0.execution.error, null);
    assert.equal(c0.attempt.worldSuccess, true);
    assert.equal(c0.attempt.success, true, c0.attempt.failure);
    assert.equal(c0.attempt.collectedCount, 3);
    assert.equal(c0.attempt.atGoal, true);
    assert.notEqual(c0.attempt.fingerprint, g.attempt.fingerprint);
    assert.equal(p.mastered, true);
  });

  for (const variant of [1, 2]) {
    const vp = E.profile();
    v23Adapter.mission(base, vp);
    vp.phase = "challenge";
    vp.variant = variant;
    const cv = await runLesson(vp, (d, m) => v23Adapter.reference(m, vp));
    check(`fixture 1c: challenge variant ${variant} reference solution passes cleanly`, () => {
      assert.equal(cv.execution.error, null);
      assert.equal(cv.attempt.worldSuccess, true);
      assert.equal(cv.attempt.success, true, cv.attempt.failure);
      assert.equal(cv.attempt.collectedCount, 3);
      assert.equal(cv.attempt.atGoal, true);
    });
  }
}

// ---------------------------------------------------------------------------
// 3. Misconceptions & error paths (all executed in real Skulpt)
// ---------------------------------------------------------------------------
{
  // 3a. 少走一步（3 块木材收齐但停在终点前一格）
  const pShort = E.profile();
  const shortRes = await runLesson(pShort, (d) => {
    d.commands = ["move", "collect", "move", "move", "collect", "move", "collect"].map((action, i) => ({ id: i + 1, action }));
  });
  check("fixture 2a: stopping 1 step short of goalPad fails cleanly", () => {
    assert.equal(shortRes.execution.error, null);
    assert.equal(shortRes.attempt.collectedCount, 3);
    assert.equal(shortRes.attempt.atGoal, false);
    assert.equal(shortRes.attempt.worldSuccess, false);
    assert.equal(shortRes.attempt.success, false);
    assert.match(shortRes.attempt.failure, /终点/);
  });

  // 3b. 多走一步离开终点（收齐 3 块木材并踩过 R 垫停在下一格）
  const pOvershoot = E.profile();
  const overRes = await runLesson(pOvershoot, (d) => {
    d.commands = ["move", "collect", "move", "move", "collect", "move", "collect", "move", "move"].map((action, i) => ({ id: i + 1, action }));
  });
  check("fixture 2b: walking 1 extra step past goalPad leaves R and fails", () => {
    assert.equal(overRes.execution.error, null);
    assert.equal(overRes.attempt.collectedCount, 3);
    assert.equal(overRes.attempt.visitedGoal, true);
    assert.equal(overRes.attempt.atGoal, false);
    assert.equal(overRes.attempt.worldSuccess, false);
    assert.equal(overRes.attempt.success, false);
    assert.match(overRes.attempt.failure, /走过|多放/);
  });

  // 3c. 多走太多走出高台边缘
  const pFall = E.profile();
  const fallRes = await runLesson(pFall, (d) => {
    d.commands = ["move", "collect", "move", "move", "collect", "move", "collect", "move", "move", "move"].map((action, i) => ({ id: i + 1, action }));
  });
  check("fixture 2c: walking past island edge fails with collision-fail/terrain", () => {
    assert.ok(fallRes.execution.error);
    assert.match(fallRes.execution.error, /没有可通行的地面/);
    const lastEvt = fallRes.execution.events.at(-1);
    assert.equal(lastEvt.type, "collision-fail");
    assert.equal(lastEvt.failureKind, "terrain");
    assert.equal(fallRes.attempt.worldSuccess, false);
    assert.equal(fallRes.attempt.success, false);
  });

  // 3d. 漏采 1 块木材（到达终点但只收集 2 块）
  const pMissWood = E.profile();
  const missRes = await runLesson(pMissWood, (d) => {
    d.commands = ["move", "move", "move", "collect", "move", "collect", "move"].map((action, i) => ({ id: i + 1, action }));
  });
  check("fixture 2d: missing 1 wood block when arriving at goalPad fails", () => {
    assert.equal(missRes.execution.error, null);
    assert.equal(missRes.attempt.collectedCount, 2);
    assert.equal(missRes.attempt.atGoal, true);
    assert.equal(missRes.attempt.worldSuccess, false);
    assert.equal(missRes.attempt.success, false);
    assert.match(missRes.attempt.failure, /还差 1 块木材/);
  });

  // 3e. 空地 collect() -> empty-collect
  const pEmptyCollect = E.profile();
  const emptyRes = await runLesson(pEmptyCollect, (d) => {
    d.commands = [{ id: 1, action: "collect" }];
  });
  check("fixture 2e: collect() on empty tile runs in Skulpt and fails with empty-collect", () => {
    assert.ok(emptyRes.execution.error);
    assert.match(emptyRes.execution.error, /没有可以拾取的木材/);
    const lastEvt = emptyRes.execution.events.at(-1);
    assert.equal(lastEvt.type, "action-fail");
    assert.equal(lastEvt.failureKind, "empty-collect");
    assert.equal(emptyRes.attempt.errorCode, "empty-collect");
    assert.equal(emptyRes.attempt.worldSuccess, false);
    assert.equal(emptyRes.attempt.success, false);
    assert.match(v23Adapter.feedback(emptyRes.m, pEmptyCollect, emptyRes.attempt), /脚下没有木材/);
  });

  // 3f. 重复拾取 -> duplicate-collect
  const pDupCollect = E.profile();
  const dupRes = await runLesson(pDupCollect, (d) => {
    d.commands = [
      { id: 1, action: "move" },
      { id: 2, action: "collect" },
      { id: 3, action: "collect" }
    ];
  });
  check("fixture 2f: duplicate collect() on same wood fails with duplicate-collect", () => {
    assert.ok(dupRes.execution.error);
    assert.match(dupRes.execution.error, /已经拾取过了/);
    const lastEvt = dupRes.execution.events.at(-1);
    assert.equal(lastEvt.type, "action-fail");
    assert.equal(lastEvt.failureKind, "duplicate-collect");
    assert.equal(dupRes.attempt.errorCode, "duplicate-collect");
    assert.equal(dupRes.attempt.worldSuccess, false);
    assert.equal(dupRes.attempt.success, false);
    assert.match(v23Adapter.feedback(dupRes.m, pDupCollect, dupRes.attempt), /只能拾取一次/);
  });
}

// ---------------------------------------------------------------------------
// 4. Strong-hint isolation, reload persistence & v2.2/v1.8 regression
// ---------------------------------------------------------------------------
{
  const p = E.profile();
  const mG = v23Adapter.mission(base, p);
  p.assisted = true;
  Ev.expose(p, mG, 3, true);
  const gAssisted = await runLesson(p, (d, m) => v23Adapter.reference(m, p));
  assert.equal(gAssisted.attempt.success, true);
  assert.equal(p.guidedComplete, true);
  assert.equal(p.mastered, false);

  p.phase = "challenge";
  p.variant = 0;
  const mC0 = v23Adapter.mission(base, p);
  p.assisted = true;
  Ev.expose(p, mC0, 3, true);
  await runLesson(p, (d, m) => v23Adapter.reference(m, p));
  assert.equal(p.mastered, false, "assisted challenge must not grant mastery");

  // Switch away and back to exposed variant 0
  p.phase = "guided";
  v23Adapter.mission(base, p);
  p.phase = "challenge";
  p.variant = 0;
  v23Adapter.mission(base, p);
  assert.equal(p.assisted, true, "re-entering exposed fingerprint restores assisted=true");
  await runLesson(p, (d, m) => v23Adapter.reference(m, p));
  assert.equal(p.mastered, false, "retrying exposed challenge cannot grant mastery");

  // Switch to unexposed variant 1 -> solve independently -> mastered!
  p.phase = "challenge";
  p.variant = 1;
  const mC1 = v23Adapter.mission(base, p);
  assert.equal(p.assisted, false);
  await runLesson(p, (d, m) => v23Adapter.reference(m, p));
  assert.equal(p.mastered, true);

  const reloaded = E.profile(JSON.parse(JSON.stringify(p)));
  v23Adapter.reconcile(reloaded);
  const reloadedM = v23Adapter.mission(base, reloaded);
  check("fixture 3: strong-hint isolation and reload persistence preserve program, drafts, trace=[], and mastery", () => {
    assert.equal(reloaded.contentRevision, "2.3-01.1");
    assert.equal(reloaded.mastered, true);
    assert.ok(reloaded.attempts.length >= 3);
    assert.ok(reloaded.attempts.every((a) => Array.isArray(a.trace) && a.trace.length === 0));
    assert.ok(Object.keys(reloaded.townDrafts || {}).length >= 3);
    assert.equal(reloadedM.early.key, mC1.early.key);
  });
}

// Default lesson 1 (v2.2 / v1.8) regression check when ?ver= is absent
{
  ctx.location.search = "";
  const defaultAdapter = SL.get(1);
  const expectedDefaultRev = ctx.CodeQuestTownLesson01?.revision || "1.8-01.1";
  const pDefault = E.profile();
  const rDefault = await runLesson(pDefault, (d, m) => defaultAdapter.reference(m, pDefault), {}, defaultAdapter);
  check("fixture 4: default lesson 01 still runs unaffected when ?ver= is absent", () => {
    assert.equal(defaultAdapter.revision, expectedDefaultRev);
    assert.equal(rDefault.attempt.worldSuccess, true);
    assert.equal(rDefault.attempt.success, true);
  });
  ctx.location.search = "?lesson=course-01&ver=2.3";
}

// ---------------------------------------------------------------------------
// 5. Card restriction, edit, source, UI & static security checks
// ---------------------------------------------------------------------------
check("only move() and collect() cards are allowed; edit/source/UI obey contract and contain no beacon or XSS", () => {
  assert.deepEqual(plain(ctx.CodeQuestTownV23Lesson01.ALLOWED), ["move", "collect"]);
  const p = E.profile();
  const m = v23Adapter.mission(base, p);
  assert.throws(() => v23Adapter.source(m, v23Adapter.draft(p)), /加入程序/);

  assert.equal(v23Adapter.edit(m, p, { action: "add", value: "left" }).reset, false);
  assert.equal(v23Adapter.edit(m, p, { action: "add", value: "move" }).reset, true);
  assert.equal(v23Adapter.edit(m, p, { action: "add", value: "collect" }).reset, true);
  assert.equal(v23Adapter.draft(p).commands.length, 2);

  // Select + replace + undo + remove + clear
  const id1 = v23Adapter.draft(p).commands[0].id;
  assert.equal(v23Adapter.edit(m, p, { action: "select", value: id1 }).reset, false);
  assert.equal(v23Adapter.edit(m, p, { action: "add", value: "collect" }).reset, true);
  assert.equal(v23Adapter.draft(p).commands[0].action, "collect");
  assert.equal(v23Adapter.edit(m, p, { action: "undo" }).reset, true);
  assert.equal(v23Adapter.draft(p).commands[0].action, "move");
  assert.equal(v23Adapter.edit(m, p, { action: "clear" }).reset, true);
  assert.equal(v23Adapter.draft(p).commands.length, 0);

  for (let i = 0; i < m.limit; i += 1) {
    assert.equal(v23Adapter.edit(m, p, { action: "add", value: "move" }).reset, true);
  }
  const blocked = v23Adapter.edit(m, p, { action: "add", value: "move" });
  assert.equal(blocked.reset, false);
  assert.match(blocked.notice, /最多放 12 张/);

  v23Adapter.reference(m, p);
  const viewMid = v23Adapter.builder(m, p, {
    running: false,
    notice: "测试<script>alert(1)</script>",
    playback: {
      event: {
        line: 5,
        programStep: "command-5",
        message: "第 5 行 collect()：已拾取 2 / 3 块木材。",
        state: {
          x: 4,
          y: 3,
          directionName: "E",
          collectedKeys: ["2,3", "4,3"]
        }
      }
    }
  });
  assert.equal(viewMid.hideFunctionTab, true);
  assert.equal(viewMid.definition, "");
  assert.equal(viewMid.count, 8);
  assert.match(viewMid.palette, /data-value="move"/);
  assert.match(viewMid.palette, /data-value="collect"/);
  assert.equal(viewMid.palette.includes("turn_left"), false);
  assert.match(viewMid.feedback, /木材 2\/3/);
  assert.match(viewMid.feedback, /盖上蓝顶/);
  assert.match(viewMid.feedback, /&lt;script&gt;alert\(1\)&lt;\/script&gt;/);

  const html = v23Adapter.render(m, p, {
    storage: "已自动保存",
    running: false,
    playback: {
      event: {
        line: 8,
        state: {
          x: 6,
          y: 3,
          directionName: "E",
          collectedKeys: ["2,3", "4,3", "5,3"]
        }
      }
    }
  });
  for (const cls of [
    "early-heading", "early-phases", "early-goal", "foundation-rule",
    "parameter-support", "early-help-details", "parameter-code",
    "parameter-overview", "early-mastery"
  ]) {
    assert.ok(html.includes(cls), `render() includes ${cls}`);
  }
  assert.equal(html.includes("structured-program-overview"), false);
  assert.match(html, /桥/);
  assert.match(html, /阶/);
  assert.match(html, /终/);
  assert.match(html, /小屋/);
  assert.match(html, /完/);
  assert.equal(/beacon/i.test(html), false, "render HTML must never mention beacon");
});

{
  const lessonSources = await Promise.all([
    read("signal-runner-node/town-lessons-v23/lesson-01.js"),
    read("signal-runner-node/town-lessons-v23/lesson-01-ui.js")
  ]);
  check("lesson-01 and lesson-01-ui contain no .html/.js/.css literals and no beacon text", () => {
    for (const src of lessonSources) {
      assert.equal(/beacon/i.test(src), false, "lesson-01 files must not contain beacon");
      for (const match of src.matchAll(/(["'])([^"'\n]+)\1/g)) {
        const literal = match[2];
        assert.equal(
          /\.(?:css|html|js)(?:[?#].*)?$/i.test(literal),
          false,
          `must not contain quoted asset-like literal: ${literal}`
        );
      }
    }
  });
}

// ---------------------------------------------------------------------------
// 6. Full 3D world-scene.js diorama + progressive delivery-house render check (< 1500 meshes)
// ---------------------------------------------------------------------------
{
  const warnings = [];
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
    constructor() { this.attributes = {}; }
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
    constructor(opts = {}) { this.opts = opts; this.color = opts.color; }
  }
  class MockShape {
    moveTo() {}
    lineTo() {}
    quadraticCurveTo() {}
    closePath() {}
  }
  const THREE = {
    WebGLRenderer: class {
      constructor() { this.shadowMap = {}; }
      setPixelRatio() {}
      setClearColor() {}
      setSize() {}
      render() {}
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
      constructor(geo, mat) { super(); this.isMesh = true; this.geometry = geo; this.material = mat; }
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

  const sceneCtx = makeContext("?debug3d=1");
  sceneCtx.console = { ...console, warn: (...args) => warnings.push(args.join(" ")) };
  sceneCtx.THREE = THREE;
  sceneCtx.document = {
    hidden: false,
    createElement: () => ({ width: 128, height: 128, getContext: () => fakePaint })
  };
  sceneCtx.matchMedia = () => ({ matches: true });
  sceneCtx.requestAnimationFrame = () => 0;

  for (const file of [
    "signal-runner-node/town-rules.js",
    "signal-runner-node/world-props/registry.js",
    "signal-runner-node/world-props/town.js",
    "signal-runner-node/world-props/collectible.js",
    "signal-runner-node/world-props/delivery-house.js",
    "signal-runner-node/world-props/plank-bridge.js",
    "signal-runner-node/world-scene.js"
  ]) {
    vm.runInContext(await read(file), sceneCtx, { filename: file });
  }

  function parseGrid(source) {
    const data = {
      width: source[0].length,
      height: source.length,
      start: { x: 0, y: 0 },
      walls: new Set(),
      hazards: new Set(),
      beacons: new Map(),
      voids: new Set(),
      waters: new Set(),
      materials: new Map(),
      relay: null
    };
    source.forEach((row, y) => {
      [...row].forEach((tile, x) => {
        const key = `${x},${y}`;
        if (tile === "_" || tile === " ") data.voids.add(key);
        if (tile === "~") { data.voids.add(key); data.waters.add(key); }
        if (tile === "s") data.materials.set(key, "sand");
        if (tile === "g") data.materials.set(key, "grass");
        if (tile === "S") data.start = { x, y };
        if (tile === "#") data.walls.add(key);
        if (tile === "B") data.beacons.set(key, { x, y });
        if (tile === "R") data.relay = { x, y };
      });
    });
    return data;
  }

  let capturedScene = null;
  const OrigScene = THREE.Scene;
  sceneCtx.THREE.Scene = class extends OrigScene {
    constructor() { super(); capturedScene = this; }
  };

  const canvas = {
    clientWidth: 960,
    clientHeight: 640,
    isConnected: true,
    getBoundingClientRect: () => ({ width: 960, height: 640 })
  };
  const scene = sceneCtx.CodeQuestWorldScene.create(canvas, {});
  assert.equal(scene.ok, true);

  const scenarios = [
    { name: "guided", m: guidedM },
    ...[0, 1, 2].map((variant) => {
      const p = E.profile();
      v23Adapter.mission(base, p);
      p.phase = "challenge";
      p.variant = variant;
      return { name: `challenge-${variant}`, m: v23Adapter.mission(base, p) };
    })
  ];

  check("world-scene.js renders progressive delivery-house (stakes->wall->roof->complete) & < 1500 meshes across all 4 maps", () => {
    for (const { name, m } of scenarios) {
      const woodKeys = m.townLessonMeta.woodSpots.map((pt) => `${pt.x},${pt.y}`);
      const goalPad = m.townLessonMeta.goalPad;
      const baseSim = {
        x: m.startOverride.x,
        y: m.startOverride.y,
        dir: m.startDir,
        shield: 0,
        path: [],
        collected: new Set(),
        completed: false,
        grid: parseGrid(m.grid)
      };

      const stages = [
        { label: "stakes", collected: [], pos: m.startOverride, completed: false, expected: "stakes" },
        { label: "wall", collected: woodKeys.slice(0, 1), pos: m.townLessonMeta.woodSpots[0], completed: false, expected: "wall" },
        { label: "roof-2", collected: woodKeys.slice(0, 2), pos: m.townLessonMeta.woodSpots[1], completed: false, expected: "roof" },
        { label: "roof-3-away", collected: woodKeys.slice(0, 3), pos: m.townLessonMeta.woodSpots[2], completed: false, expected: "roof" },
        { label: "complete", collected: woodKeys.slice(0, 3), pos: goalPad, completed: true, expected: "complete" },
        { label: "overshoot-away", collected: woodKeys.slice(0, 3), pos: m.startOverride, completed: false, expected: "roof" }
      ];

      for (const st of stages) {
        const simState = {
          ...baseSim,
          x: st.pos.x,
          y: st.pos.y,
          collected: new Set(st.collected),
          completed: st.completed
        };
        scene.render(simState, m, {
          playback: {
            event: {
              state: {
                x: st.pos.x,
                y: st.pos.y,
                directionName: m.startDir,
                collectedKeys: st.collected
              }
            }
          }
        });
        assert.ok(sceneCtx.__cqp3d.meshes > 0 && sceneCtx.__cqp3d.meshes < 1500, `${name}/${st.label} meshes=${sceneCtx.__cqp3d.meshes} < 1500`);
        assert.equal(sceneCtx.__cqp3d.props["delivery-house"], 1, `${name}/${st.label} rendered 1 delivery-house`);
        assert.ok((sceneCtx.__cqp3d.props["plank-bridge"] || 0) >= 1, `${name}/${st.label} rendered plank-bridge`);

        const rootGroup = capturedScene.children[0];
        const houseNode = rootGroup.children.find((n) => n.userData?.kind === "delivery-house");
        assert.equal(houseNode?.userData?.stage, st.expected, `${name}/${st.label} house stage=${st.expected}`);
        assert.equal(houseNode?.userData?.roofColor, "blue", `${name}/${st.label} roofColor=blue`);
        const woodNodes = rootGroup.children.filter((n) => n.userData?.kind === "collectible");
        assert.equal(woodNodes.length, 3, `${name}/${st.label} rendered 3 wood collectibles`);
        assert.ok(woodNodes.every((n) => n.userData.collectibleKind === "wood"));
      }
    }
    assert.equal(warnings.length, 0, `unexpected prop warnings: ${warnings.join("; ")}`);
  });
}

console.log(`v23-lesson-01: ${passed} checks passed.`);
