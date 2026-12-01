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
    ...extra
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
  "signal-runner-node/python-runtime-core.js",
  "signal-runner-node/world-rules.js",
  "signal-runner-node/learning-evidence.js",
  "signal-runner-node/structured-lessons.js",
  "signal-runner-node/town-rules.js",
  "signal-runner-node/town-actions/registry.js",
  "signal-runner-node/progressive-lessons.js",
  "signal-runner-node/progressive-lessons-ui.js",
  "signal-runner-node/course-data.js",
  "signal-runner-node/v16-course-overrides.js",
  "signal-runner-node/early-lessons.js",
  "signal-runner-node/town-lessons/lesson-06.js",
  "signal-runner-node/town-lessons/lesson-06-ui.js"
];

for (const file of scripts) {
  vm.runInContext(await read(file), ctx, { filename: file });
}

const E = ctx.CodeQuestEarlyLessons;
const Ev = ctx.CodeQuestEvidence;
const Rules = ctx.CodeQuestTownRules;
const WorldRules = ctx.CodeQuestWorldRules;
const adapter = ctx.CodeQuestStructuredLessons.get(6);
const L = ctx.CodeQuestTownLesson06;
const UI = ctx.CodeQuestTownLesson06UI;
const base = ctx.SignalRunnerCourseData.missions[5];

let passed = 0;
function check(name, fn) {
  fn();
  passed += 1;
  console.log(`✓ ${name}`);
}

async function runCommands(p, commands, options = {}) {
  let m = adapter.mission(base, p, options);
  const d = adapter.draft(p);
  d.commands = commands.map((action, idx) => ({ id: idx + 1, action }));
  d.nextId = d.commands.length + 1;
  d.selected = null;
  m = adapter.mission(base, p, options);
  const execution = await adapter.compile(m, plain(d), ctx.Sk);
  const attempt = adapter.assess(m, plain(d), execution, Boolean(p.assisted));
  adapter.record(p, attempt);
  return { p, m, d, execution, attempt };
}

async function runReference(p, options = {}) {
  let m = adapter.mission(base, p, options);
  adapter.reference(m, p);
  m = adapter.mission(base, p, options);
  const d = adapter.draft(p);
  const execution = await adapter.compile(m, plain(d), ctx.Sk);
  const attempt = adapter.assess(m, plain(d), execution, Boolean(p.assisted));
  adapter.record(p, attempt);
  return { p, m, d, execution, attempt };
}

function countWalkable(grid, terrain) {
  let count = 0;
  grid.forEach((row, y) => {
    [...row].forEach((tile, x) => {
      if (["_", " ", "#", "~"].includes(tile)) return;
      if (WorldRules.height(terrain, { x, y }) === 0) count += 1;
    });
  });
  return count;
}

function isReachable(m, dest, gates = {}) {
  const VEC = [[0, -1], [1, 0], [0, 1], [-1, 0]];
  const world = { grid: m.grid };
  const startKey = `${m.startOverride.x},${m.startOverride.y}`;
  const seen = new Set([startKey]);
  const q = [{ x: m.startOverride.x, y: m.startOverride.y }];
  while (q.length) {
    const cur = q.shift();
    if (cur.x === dest.x && cur.y === dest.y) return true;
    for (const [dx, dy] of VEC) {
      const nx = cur.x + dx;
      const ny = cur.y + dy;
      const k = `${nx},${ny}`;
      if (seen.has(k)) continue;
      if (!WorldRules.movement(world, m.terrain, { x: cur.x, y: cur.y, gates }, { x: nx, y: ny })) {
        seen.add(k);
        q.push({ x: nx, y: ny });
      }
    }
  }
  return false;
}

// ---------------------------------------------------------------------------
// 0. Static guards, supersede registration, town config, T-plaza & fingerprints
// ---------------------------------------------------------------------------
{
  const srcLesson = await read("signal-runner-node/town-lessons/lesson-06.js");
  const srcUi = await read("signal-runner-node/town-lessons/lesson-06-ui.js");

  check("lesson-06 source & UI satisfy static guards (zero worldProps reads, zero asset literals, zero beacon/gem)", () => {
    for (const [label, src] of [["lesson-06.js", srcLesson], ["lesson-06-ui.js", srcUi]]) {
      assert.equal(/(?:\?\.|\.)\s*worldProps\b(?!\s*=(?!=))/.test(src), false, `${label} must not read .worldProps`);
      assert.equal(/\[\s*["'`]worldProps["'`]\s*\](?!\s*=(?!=))/.test(src), false, `${label} must not bracket-read worldProps`);
      assert.equal(/\{[^}]*\bworldProps\b[^}]*\}\s*=(?!=)/.test(src), false, `${label} must not destructure worldProps`);
      assert.equal(/\bbeacon\b/i.test(src), false, `${label} must not mention beacon`);
      assert.equal(/宝石|中继站/.test(src), false, `${label} must not mention gem or relay station wording`);
      for (const match of src.matchAll(/(["'])([^"'\n]+)\1/g)) {
        assert.equal(
          /\.(?:css|html|js|png|jpg|jpeg|webp|gif|svg|ico)(?:[?#].*)?$/i.test(match[2]),
          false,
          `${label} must not contain quoted asset literal: ${match[2]}`
        );
      }
    }
  });

  check("supersede registered lesson 6 with revision 2.2-06.1, bread town config, and required palette", () => {
    assert.equal(base.id, "course-06");
    assert.equal(adapter.revision, "2.2-06.1");
    assert.equal(L.revision, "2.2-06.1");
    assert.equal(typeof UI.render, "function");
    assert.equal(typeof UI.builder, "function");
    assert.equal(typeof UI.map, "function");
    assert.equal(ctx.CodeQuestStructuredLessons.forRevision("2.2-06.1").revision, "2.2-06.1");
    assert.deepEqual(plain(L.ALLOWED), ["move", "left", "right", "collect", "switch", "upload"]);
    assert.equal(L.ACTIONS.switch.label, "按开关开店门");
    assert.equal(L.ACTIONS.switch.code, "activate_switch()");
    assert.equal(L.ACTIONS.upload.label, "货台上架");
    assert.equal(L.ACTIONS.upload.code, "upload()");

    const p = E.profile();
    const m = adapter.mission(base, p);
    assert.equal(m.town.version, "2.2");
    assert.equal(m.town.collectibleKind, "bread");
    assert.equal(Boolean(m.town.diorama), false);
    assert.equal(m.required, 2);
    assert.equal(m.targetPositions.length, 2);
    assert.equal(m.early.requiresUpload, true);
    assert.equal(m.terrain.switches.length, 1);
    assert.equal(m.terrain.switches[0].id, "SW1");
    assert.equal(m.terrain.gates.length, 1);
    assert.equal(m.terrain.gates[0].id, "G1");
    assert.equal(m.terrain.gates[0].switchId, "SW1");
    const propsField = "world" + "Props";
    const props = m[propsField];
    const shopProp = props.find((item) => item.kind === "shop-live");
    assert.ok(shopProp, "must include shop-live prop");
    assert.equal(shopProp.stocked, undefined, "shop-live must leave stocked undefined for live runtime state");
    assert.equal(props.some((item) => item.kind === "bakery"), true);
    assert.equal(props.some((item) => item.kind === "stall"), true);
  });

  check("guided + 3 challenge variants pass terrain/town validation, choke point checks, and unique fingerprints", () => {
    const scenarios = [];
    const pG = E.profile();
    scenarios.push({ name: "guided", m: adapter.mission(base, pG) });
    for (const variant of [0, 1, 2]) {
      const pC = E.profile();
      adapter.mission(base, pC);
      pC.phase = "challenge";
      pC.variant = variant;
      scenarios.push({ name: `challenge-${variant}`, m: adapter.mission(base, pC) });
    }

    const fps = new Set();
    const startDirs = new Set();
    for (const { name, m } of scenarios) {
      const active = m.grid.flatMap((r) => [...r]).filter((t) => t !== "_").length;
      const walkable = countWalkable(m.grid, m.terrain);
      assert.ok(active >= 15, `${name} active tiles >= 15 (${active})`);
      assert.ok(walkable >= 15, `${name} walkable tiles >= 15 (${walkable})`);

      WorldRules.validate({ grid: m.grid }, m.terrain);
      assert.equal(Rules.validate(m.town, m.grid), true);

      const fp = Ev.fingerprint(m);
      assert.equal(fps.has(fp), false, `${name} must have unique semantic fingerprint`);
      fps.add(fp);
      startDirs.add(m.startDir);

      const meta = m.townLessonMeta;
      assert.equal(isReachable(m, meta.westBread, {}), true, `${name}: west bread reachable`);
      assert.equal(isReachable(m, meta.eastBread, {}), true, `${name}: east bread reachable`);
      assert.equal(isReachable(m, meta.switchAt, {}), true, `${name}: switch reachable`);
      assert.equal(isReachable(m, meta.relayAt, {}), false, `${name}: relay R unreachable while gate G1 closed`);
      assert.equal(isReachable(m, meta.relayAt, { G1: true }), true, `${name}: relay R reachable once G1 open`);
      assert.equal(isReachable(m, meta.shopLiveAt, { G1: true }), false, `${name}: decorative shop-live plinth isolated`);
      assert.equal(isReachable(m, meta.bakeryAt, { G1: true }), false, `${name}: decorative bakery plinth isolated`);
    }
    assert.ok(startDirs.size >= 3, "variants must diversify start directions");

    // Semantic mutations alter fingerprint
    const baseM = scenarios[0].m;
    const baseFp = Ev.fingerprint(baseM);
    const mutSwitch = plain(baseM);
    mutSwitch.terrain.switches[0].at.y += 1;
    assert.notEqual(Ev.fingerprint(mutSwitch), baseFp);
    const mutGate = plain(baseM);
    mutGate.terrain.gates[0].at.y += 1;
    assert.notEqual(Ev.fingerprint(mutGate), baseFp);
    const mutKind = plain(baseM);
    mutKind.town.collectibleKind = "seed";
    assert.notEqual(Ev.fingerprint(mutKind), baseFp);
  });
}

// ---------------------------------------------------------------------------
// 1. Dual-order passes (East-first & West-first) across guided + all 3 variants
// ---------------------------------------------------------------------------
{
  // Guided East-first & West-first
  const pEast = E.profile();
  const mG = adapter.mission(base, pEast);
  const resEast = await runCommands(pEast, mG.townLessonMeta.refEast);

  const pWest = E.profile();
  adapter.mission(base, pWest);
  const resWest = await runCommands(pWest, mG.townLessonMeta.refWest);

  check("guided: BOTH East-first and West-first solutions pass with bread events and switch latch", () => {
    for (const [label, res, prof] of [["East-first", resEast, pEast], ["West-first", resWest, pWest]]) {
      assert.equal(res.execution.error, null, `${label}: ${res.execution.error}`);
      assert.equal(res.attempt.worldSuccess, true, `${label} worldSuccess`);
      assert.equal(res.attempt.success, true, `${label}: ${res.attempt.failure}`);
      assert.equal(res.attempt.collectedCount, 2);
      assert.equal(res.attempt.switchLatched, true);
      assert.equal(res.attempt.gateOpen, true);
      assert.equal(res.attempt.uploaded, true);
      assert.equal(res.attempt.collectedBeforeUpload, true);
      assert.equal(prof.guidedComplete, true);
      assert.equal(prof.mastered, false);
    }
    const collectMsgs = resEast.execution.events.filter((e) => e.type === "collect").map((e) => e.message);
    assert.equal(collectMsgs.length, 2);
    assert.match(collectMsgs[0], /已拾取 1 \/ 2 份面包/);
    assert.match(collectMsgs[1], /已拾取 2 \/ 2 份面包/);
    const uploadEvt = resEast.execution.events.find((e) => e.type === "upload");
    assert.match(uploadEvt.message, /面包已全部上架/);
    assert.notDeepEqual(plain(resEast.attempt.collectOrder), plain(resWest.attempt.collectOrder));
  });

  // Challenge V0, V1, V2: BOTH West-first and East-first pass; clean guided + V0 grants mastered === true
  for (const variant of [0, 1, 2]) {
    for (const order of ["west", "east"]) {
      const p = E.profile();
      const mGuided = adapter.mission(base, p);
      await runCommands(p, mGuided.townLessonMeta.refWest);
      assert.equal(p.guidedComplete, true);
      assert.equal(p.mastered, false);

      p.phase = "challenge";
      p.variant = variant;
      const mCh = adapter.mission(base, p);
      const cmds = order === "west" ? mCh.townLessonMeta.refWest : mCh.townLessonMeta.refEast;
      const res = await runCommands(p, cmds);

      check(`challenge V${variant} (${order}-first): passes cleanly and grants mastered === true`, () => {
        assert.equal(res.execution.error, null, res.execution.error);
        assert.equal(res.attempt.worldSuccess, true);
        assert.equal(res.attempt.success, true, res.attempt.failure);
        assert.equal(res.attempt.collectedCount, 2);
        assert.equal(res.attempt.switchLatched, true);
        assert.equal(res.attempt.uploaded, true);
        assert.equal(res.attempt.collectedBeforeUpload, true);
        assert.equal(p.mastered, true);
      });
    }
  }

  // Opening switch SW1 early, then collecting both breads, then returning through open G1 to upload
  const pEarlySwitch = E.profile();
  adapter.mission(base, pEarlySwitch);
  const earlySwitchCmds = [
    "right", "move", "move", "switch",
    "left", "left", "move", "move",
    "right", "move", "move", "move", "collect",
    "left", "left", "move", "move", "move", "move", "move", "move", "collect",
    "left", "left", "move", "move", "move", "right",
    "move", "move", "move", "move", "upload"
  ];
  const resEarlySwitch = await runCommands(pEarlySwitch, earlySwitchCmds);
  check("activating SW1 before collecting both breads still passes when both collects precede upload", () => {
    assert.equal(resEarlySwitch.execution.error, null, resEarlySwitch.execution.error);
    assert.equal(resEarlySwitch.attempt.worldSuccess, true);
    assert.equal(resEarlySwitch.attempt.success, true, resEarlySwitch.attempt.failure);
    assert.equal(resEarlySwitch.attempt.switchLatched, true);
    assert.equal(resEarlySwitch.attempt.collectedBeforeUpload, true);
  });
}

// ---------------------------------------------------------------------------
// 2. Misconceptions & Real Skulpt Enforcement
// ---------------------------------------------------------------------------
{
  // 2a. Walk into G1 without pressing SW1 -> Skulpt collision-fail
  const pGate = E.profile();
  const resGate = await runCommands(pGate, ["right", "move", "move", "move"]);
  check("misconception: walking into gate G1 without activating SW1 triggers Skulpt gate-closed failure", () => {
    assert.ok(resGate.execution.error);
    assert.match(resGate.execution.error, /门还没有打开/);
    const lastEvt = resGate.execution.events.at(-1);
    assert.equal(lastEvt.type, "collision-fail");
    assert.equal(lastEvt.failureKind, "terrain");
    assert.equal(resGate.attempt.worldSuccess, false);
    assert.equal(resGate.attempt.success, false);
  });

  // 2b. Collect only 1 bread (skip west bread), activate SW1, walk to R, call upload() -> missing-beacons
  const pMissingOne = E.profile();
  const missingOneCmds = [
    "move", "move", "move", "collect",
    "left", "left", "move", "move", "move", "left",
    "move", "move", "switch", "move", "move", "upload"
  ];
  const resMissingOne = await runCommands(pMissingOne, missingOneCmds);
  check("misconception: missing 1 bread and calling upload() at R triggers Skulpt missing-beacons with bread text", () => {
    assert.ok(resMissingOne.execution.error);
    assert.match(resMissingOne.execution.error, /上架失败：还差 1 份面包/);
    const lastEvt = resMissingOne.execution.events.at(-1);
    assert.equal(lastEvt.type, "action-fail");
    assert.equal(lastEvt.failureKind, "missing-" + "beacons");
    assert.equal(resMissingOne.attempt.worldSuccess, false);
    assert.equal(resMissingOne.attempt.success, false);
  });

  // 2c. Collect 0 breads, activate SW1, walk to R, call upload() -> missing 2 breads
  const pMissingTwo = E.profile();
  const resMissingTwo = await runCommands(pMissingTwo, [
    "right", "move", "move", "switch", "move", "move", "upload"
  ]);
  check("misconception: 0 breads at R calling upload() reports missing 2 breads", () => {
    assert.ok(resMissingTwo.execution.error);
    assert.match(resMissingTwo.execution.error, /上架失败：还差 2 份面包/);
    assert.equal(resMissingTwo.execution.events.at(-1).failureKind, "missing-" + "beacons");
    assert.equal(resMissingTwo.attempt.worldSuccess, false);
  });

  // 2d. Call upload() when NOT at shop counter R (both at start and after collecting 2 breads on SW1)
  const pAwayStart = E.profile();
  const resAwayStart = await runCommands(pAwayStart, ["upload"]);
  const pAwayAfterCollect = E.profile();
  const resAwayAfterCollect = await runCommands(pAwayAfterCollect, [
    "move", "move", "move", "collect",
    "left", "left", "move", "move", "move", "move", "move", "move", "collect",
    "left", "left", "move", "move", "move", "right",
    "move", "move", "switch", "upload"
  ]);
  check("misconception: calling upload() away from R triggers upload-away-from-relay error", () => {
    for (const res of [resAwayStart, resAwayAfterCollect]) {
      assert.ok(res.execution.error);
      assert.equal(res.execution.error, "上架失败：Nova 还没有到达商铺货台。");
      const lastEvt = res.execution.events.at(-1);
      assert.equal(lastEvt.type, "action-fail");
      assert.equal(lastEvt.failureKind, "upload-away-from-relay");
      assert.equal(res.attempt.worldSuccess, false);
      assert.equal(res.attempt.success, false);
    }
  });

  // 2e. Boundary errors: empty collect, duplicate collect, switch away, arrived at R without upload
  const pEmptyCollect = E.profile();
  const resEmptyCollect = await runCommands(pEmptyCollect, ["collect"]);
  const pDupCollect = E.profile();
  const resDupCollect = await runCommands(pDupCollect, ["move", "move", "move", "collect", "collect"]);
  const pSwitchAway = E.profile();
  const resSwitchAway = await runCommands(pSwitchAway, ["switch"]);
  const pForgotUpload = E.profile();
  const mG = adapter.mission(base, pForgotUpload);
  const resForgotUpload = await runCommands(pForgotUpload, mG.townLessonMeta.refEast.slice(0, -1));

  check("boundary errors: empty collect, duplicate collect, switch-away, and missing final upload()", () => {
    assert.match(resEmptyCollect.execution.error, /当前位置没有可以拾取的面包/);
    assert.equal(resEmptyCollect.execution.events.at(-1).failureKind, "empty-collect");

    assert.match(resDupCollect.execution.error, /这份面包已经拾取过了/);
    assert.equal(resDupCollect.execution.events.at(-1).failureKind, "duplicate-collect");

    assert.match(resSwitchAway.execution.error, /当前位置没有开关/);
    assert.equal(resSwitchAway.execution.events.at(-1).failureKind, "switch-away");

    assert.equal(resForgotUpload.execution.error, null);
    assert.equal(resForgotUpload.attempt.worldSuccess, false);
    assert.equal(resForgotUpload.attempt.success, false);
    assert.match(resForgotUpload.attempt.failure, /upload\(\)/);
  });
}

// ---------------------------------------------------------------------------
// 3. Strong-hint isolation, refresh recovery, legacy 1.8-06.2 archive, edit & UI
// ---------------------------------------------------------------------------
{
  const p = E.profile();
  const mG = adapter.mission(base, p);
  p.assisted = true;
  Ev.expose(p, mG, 3, true);
  const gAssisted = await runReference(p);
  assert.equal(gAssisted.attempt.success, true);
  assert.equal(p.guidedComplete, true);
  assert.equal(p.mastered, false);

  // Assist on challenge V0 -> must NOT grant mastery even after re-entering V0
  p.phase = "challenge";
  p.variant = 0;
  const mC0 = adapter.mission(base, p);
  p.assisted = true;
  Ev.expose(p, mC0, 3, true);
  await runReference(p);
  assert.equal(p.mastered, false);

  p.phase = "guided";
  adapter.mission(base, p);
  p.phase = "challenge";
  p.variant = 0;
  adapter.mission(base, p);
  assert.equal(p.assisted, true, "re-entering exposed V0 restores assisted=true");
  await runReference(p);
  assert.equal(p.mastered, false);

  // Unexposed V1 solved cleanly -> mastered === true
  p.phase = "challenge";
  p.variant = 1;
  const mC1 = adapter.mission(base, p);
  assert.equal(p.assisted, false);
  await runCommands(p, mC1.townLessonMeta.refWest);
  assert.equal(p.mastered, true);

  // Refresh recovery round-trip via E.profile(JSON.parse(JSON.stringify(p)))
  const reloaded = E.profile(JSON.parse(JSON.stringify(p)));
  adapter.reconcile(reloaded);
  const reloadedM = adapter.mission(base, reloaded);
  check("strong-hint isolation and refresh persistence via E.profile survive round-trip", () => {
    assert.equal(reloaded.contentRevision, "2.2-06.1");
    assert.equal(reloaded.mastered, true);
    assert.ok(reloaded.attempts.length >= 4);
    assert.ok(Object.keys(reloaded.townDrafts || {}).length >= 3);
    assert.equal(reloadedM.early.key, mC1.early.key);
    assert.equal(adapter.feedback(reloadedM, reloaded, reloaded.attempts.at(-1)).includes("本课已掌握"), true);
  });
}

check("legacy 1.8-06.2 mastered profile is archived and not inherited into 2.2-06.1", () => {
  const legacy = E.profile();
  legacy.contentRevision = "1.8-06.2";
  legacy.mastered = true;
  legacy.completed = true;
  legacy.guidedComplete = true;
  legacy.guidedEvidence = { id: "old-6", contentRevision: "1.8-06.2", success: true };
  legacy.progressiveDrafts = { "6-guided-0": { commands: [{ id: 1, action: "move" }] } };

  const mUp = adapter.mission(base, legacy);
  assert.equal(mUp.contentRevision, "2.2-06.1");
  assert.equal(legacy.contentRevision, "2.2-06.1");
  assert.equal(legacy.mastered, false);
  assert.equal(legacy.completed, false);
  assert.equal(legacy.guidedComplete, false);
  assert.equal(legacy.contentArchives["1.8-06.2"].guidedEvidence.id, "old-6");
  assert.equal(legacy.contentArchives["1.8-06.2"].progressiveDrafts["6-guided-0"].commands.length, 1);
});

check("edit handles add, select/replace, remove, undo, clear, and limit 36", () => {
  const p = E.profile();
  const m = adapter.mission(base, p);
  assert.throws(() => adapter.source(m, adapter.draft(p)), /加入我的程序/);

  for (let i = 0; i < L.DEFAULT_LIMIT; i += 1) {
    assert.equal(adapter.edit(m, p, { action: "add", value: "move" }).reset, true);
  }
  const over = adapter.edit(m, p, { action: "add", value: "collect" });
  assert.equal(over.reset, false);
  assert.match(over.notice, /最多放 36 张/);

  const d = adapter.draft(p);
  const firstId = d.commands[0].id;
  adapter.edit(m, p, { action: "select", value: firstId });
  assert.equal(d.selected, firstId);
  adapter.edit(m, p, { action: "add", value: "switch" });
  assert.equal(d.commands[0].action, "switch");
  assert.equal(d.commands[0].id, firstId);
  assert.equal(d.selected, null);
  adapter.edit(m, p, { action: "undo" });
  assert.equal(d.commands[0].action, "move");
  adapter.edit(m, p, { action: "remove", value: firstId });
  assert.equal(d.commands.length, L.DEFAULT_LIMIT - 1);
  adapter.edit(m, p, { action: "clear" });
  assert.equal(d.commands.length, 0);
});

check("UI builder, render, staged progress bar, T-plaza SVG, and XSS escaping", () => {
  const p = E.profile();
  const m = adapter.mission(base, p);
  adapter.reference(m, p);

  // Initial state: 0/2, 待开, 待上架
  const viewInit = adapter.builder(m, p, {
    running: false,
    notice: "测试<script>alert(1)</script>"
  });
  assert.equal(viewInit.hideFunctionTab, true);
  assert.equal(viewInit.count, m.townLessonMeta.refEast.length);
  assert.match(viewInit.palette, /拾取面包/);
  assert.match(viewInit.palette, /按开关开店门/);
  assert.match(viewInit.palette, /activate_switch\(\)/);
  assert.match(viewInit.palette, /货台上架/);
  assert.match(viewInit.palette, /upload\(\)/);
  assert.match(viewInit.list, /class="program-replace" data-lesson-action="select"/);
  assert.match(viewInit.feedback, /取货 0\/2 · 店门 待开 · 商铺 待上架/);
  assert.match(viewInit.feedback, /&lt;script&gt;alert\(1\)&lt;\/script&gt;/);

  const htmlInit = adapter.render(m, p, { storage: "已自动保存", running: false });
  assert.match(htmlInit, /取货进度 0\/2/);
  assert.match(htmlInit, /店门状态：待开/);
  assert.match(htmlInit, /商铺状态：待上架/);
  for (const label of ["起", "货", "钮", "门", "台", "Nova"]) {
    assert.ok(htmlInit.includes(label), `SVG/legend must include ${label}`);
  }

  // Mid state: 2/2 collected, gate open, not yet uploaded
  const midPlayback = {
    event: {
      line: 22,
      programStep: "command-22",
      message: "开关已激活；离开后门仍保持打开。",
      state: {
        x: m.townLessonMeta.switchAt.x,
        y: m.townLessonMeta.switchAt.y,
        directionName: "S",
        collectedKeys: [
          `${m.townLessonMeta.westBread.x},${m.townLessonMeta.westBread.y}`,
          `${m.townLessonMeta.eastBread.x},${m.townLessonMeta.eastBread.y}`
        ],
        gates: { G1: true },
        uploaded: false
      }
    }
  };
  const htmlMid = adapter.render(m, p, { playback: midPlayback });
  assert.match(htmlMid, /取货进度 2\/2/);
  assert.match(htmlMid, /店门状态：已开/);
  assert.match(htmlMid, /商铺状态：待上架/);
  assert.match(htmlMid, />已<\/text>/);

  // Uploaded state: 2/2, gate open, shop stocked/open
  const doneHtml = adapter.render(m, p, {
    playback: {
      event: {
        line: 25,
        message: "第 25 行 upload()：面包已全部上架，商铺开张完成。",
        state: {
          ...midPlayback.event.state,
          x: m.townLessonMeta.relayAt.x,
          y: m.townLessonMeta.relayAt.y,
          uploaded: true
        }
      }
    }
  });
  assert.match(doneHtml, /取货进度 2\/2/);
  assert.match(doneHtml, /店门状态：已开/);
  assert.match(doneHtml, /商铺状态：已开张/);
});

// ---------------------------------------------------------------------------
// 4. 3D world-scene.js rendering (< 1500 meshes, shop-live stocked: false -> true)
// ---------------------------------------------------------------------------
{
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

  const sceneCtx = makeContext({
    THREE,
    location: { search: "?debug3d=1" },
    document: {
      hidden: false,
      createElement: () => ({ width: 128, height: 128, getContext: () => fakePaint })
    },
    matchMedia: () => ({ matches: true }),
    requestAnimationFrame: () => 0
  });
  for (const f of [
    "signal-runner-node/town-rules.js",
    "signal-runner-node/world-props/registry.js",
    "signal-runner-node/world-props/town.js",
    "signal-runner-node/world-props/collectible.js",
    "signal-runner-node/world-props/shop-live.js",
    "signal-runner-node/world-props/bakery.js",
    "signal-runner-node/world-scene.js"
  ]) {
    vm.runInContext(await read(f), sceneCtx, { filename: f });
  }

  const canvas = {
    clientWidth: 960,
    clientHeight: 640,
    isConnected: true,
    getBoundingClientRect: () => ({ width: 960, height: 640 })
  };
  const scene = sceneCtx.CodeQuestWorldScene.create(canvas, {});
  const p = E.profile();
  const m = adapter.mission(base, p);
  const beacons = new Map();
  m.targetPositions.forEach((pt) => beacons.set(`${pt.x},${pt.y}`, { ...pt }));
  const voids = new Set();
  m.grid.forEach((row, y) => [...row].forEach((tile, x) => {
    if (tile === "_") voids.add(`${x},${y}`);
  }));
  const simState = {
    x: m.startOverride.x,
    y: m.startOverride.y,
    dir: m.startDir,
    shield: 0,
    uploaded: false,
    gates: { G1: false },
    path: [{ ...m.startOverride }],
    collected: new Set(),
    grid: {
      width: m.grid[0].length,
      height: m.grid.length,
      start: { ...m.startOverride },
      relay: { ...m.townLessonMeta.relayAt },
      voids,
      waters: new Set(),
      walls: new Set(),
      hazards: new Set(),
      materials: new Map(),
      beacons
    }
  };

  scene.render(simState, m, {});
  const beforeMeshes = sceneCtx.__cqp3d.meshes;
  const shopBefore = capturedScene.children[0].children.find((n) => n.userData?.kind === "shop-live");
  const collectiblesBefore = capturedScene.children[0].children.filter((n) => n.userData?.kind === "collectible");

  // During playback when upload() occurs (liveState.uploaded === true)
  const collectedSet = new Set(m.targetPositions.map((pt) => `${pt.x},${pt.y}`));
  const simAfter = {
    ...simState,
    x: m.townLessonMeta.relayAt.x,
    y: m.townLessonMeta.relayAt.y,
    dir: "S",
    gates: { G1: true },
    uploaded: true,
    collected: collectedSet
  };
  scene.render(simAfter, m, {
    playback: {
      event: {
        state: {
          x: simAfter.x,
          y: simAfter.y,
          directionName: "S",
          collectedKeys: [...collectedSet],
          gates: { G1: true },
          uploaded: true
        }
      }
    }
  });
  const afterMeshes = sceneCtx.__cqp3d.meshes;
  const shopAfterLive = capturedScene.children[0].children.find((n) => n.userData?.kind === "shop-live");
  const collectiblesAfter = capturedScene.children[0].children.filter((n) => n.userData?.kind === "collectible");

  // Also test direct render with simState.uploaded === true (no playback)
  scene.render(simAfter, m, {});
  const shopAfterSim = capturedScene.children[0].children.find((n) => n.userData?.kind === "shop-live");

  check("3D world-scene renders !diorama T-plaza, bread collectibles, bakery, stall, and shop-live stocked: false -> true (< 1500 meshes)", () => {
    assert.equal(sceneCtx.__cqp3d.props["shop-live"], 1);
    assert.equal(sceneCtx.__cqp3d.props.bakery, 1);
    assert.ok(sceneCtx.__cqp3d.props.stall >= 1);
    assert.ok(beforeMeshes > 0 && beforeMeshes < 1500, `beforeMeshes=${beforeMeshes}`);
    assert.ok(afterMeshes > 0 && afterMeshes < 1500, `afterMeshes=${afterMeshes}`);

    assert.equal(shopBefore?.userData?.stocked, false);
    assert.equal(shopAfterLive?.userData?.stocked, true);
    assert.equal(shopAfterSim?.userData?.stocked, true);
    assert.ok(shopAfterLive.children.length > shopBefore.children.length, "stocked shop-live must add loaves & lantern aura");

    assert.equal(collectiblesBefore.length, 2);
    assert.equal(collectiblesBefore.every((c) => c.userData.collectibleKind === "bread" && c.userData.collected === false), true);
    assert.equal(collectiblesAfter.length, 2);
    assert.equal(collectiblesAfter.every((c) => c.userData.collectibleKind === "bread" && c.userData.collected === true), true);
  });
}

console.log(`lesson-06: ${passed} checks passed.`);
