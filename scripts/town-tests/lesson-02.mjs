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

const ctx = makeContext();
await loadScripts(ctx, [
  "signal-runner-node/vendor/skulpt-1.2.0.min.js",
  "signal-runner-node/world-rules.js",
  "signal-runner-node/learning-evidence.js",
  "signal-runner-node/structured-lessons.js",
  "signal-runner-node/town-rules.js",
  "signal-runner-node/town-actions/registry.js",
  "signal-runner-node/python-runtime-core.js",
  "signal-runner-node/foundation-lessons.js",
  "signal-runner-node/foundation-lessons-ui.js",
  "signal-runner-node/course-data.js",
  "signal-runner-node/v16-course-overrides.js",
  "signal-runner-node/early-lessons.js",
  "signal-runner-node/town-lessons/lesson-02.js",
  "signal-runner-node/town-lessons/lesson-02-ui.js"
]);

const Early = ctx.CodeQuestEarlyLessons;
const Ev = ctx.CodeQuestEvidence;
const Rules = ctx.CodeQuestTownRules;
const Runtime = ctx.CodeQuestPythonRuntime;
const adapter = ctx.CodeQuestStructuredLessons.get(2);
const L = ctx.CodeQuestTownLesson02;
const UI = ctx.CodeQuestTownLesson02UI;
const base = ctx.SignalRunnerCourseData.missions[1];

let passed = 0;
function check(name, fn) {
  fn();
  passed += 1;
  console.log(`✓ ${name}`);
}

function freshProfile() {
  return Early.profile(null);
}

function challengeProfile(variant = 0) {
  const p = freshProfile();
  adapter.mission(base, p);
  p.phase = "challenge";
  p.variant = variant;
  return p;
}

function countWalkable(grid) {
  let count = 0;
  for (const row of grid) {
    for (const ch of row) {
      if (!["_", " ", "#", "~"].includes(ch)) count += 1;
    }
  }
  return count;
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

// ---------------------------------------------------------------------------
// 0. Adapter contract, 9x7 geometry, !diorama, and fingerprint uniqueness
// ---------------------------------------------------------------------------
check("supersede registered lesson 2 with revision 2.2-02.1 and exports", () => {
  assert.equal(base.id, "course-02");
  assert.equal(adapter.revision, "2.2-02.1");
  assert.equal(L.revision, "2.2-02.1");
  assert.equal(typeof UI.render, "function");
  assert.equal(typeof UI.builder, "function");
  assert.equal(typeof UI.map, "function");
  for (const method of [
    "mission", "draft", "source", "compile", "assess",
    "record", "reconcile", "render", "edit", "feedback", "reference", "builder"
  ]) {
    assert.equal(typeof adapter[method], "function", `missing adapter.${method}`);
  }
  assert.equal(ctx.CodeQuestStructuredLessons.forRevision("2.2-02.1").revision, "2.2-02.1");
  assert.throws(() => ctx.CodeQuestStructuredLessons.supersede(2, adapter), /重复/);
});

const guidedP = freshProfile();
const guidedM = Early.mission(base, guidedP);
const guidedFp = Ev.fingerprint(guidedM);

check("guided and 3 challenge variants use 9x7 !diorama seed maps and distinct fingerprints", () => {
  assert.equal(guidedM.grid.length, 7);
  assert.equal(guidedM.grid[0].length, 9);
  assert.deepEqual(plain(guidedM.startOverride), { x: 1, y: 2 });
  assert.equal(guidedM.startDir, "E");
  assert.equal(guidedM.limit, 12);
  assert.equal(guidedM.early.independent, false);
  assert.equal(guidedM.town.version, "2.2");
  assert.equal(guidedM.town.collectibleKind, "seed");
  assert.equal(Boolean(guidedM.town.diorama), false);
  assert.equal(Rules.validate(guidedM.town, guidedM.grid), true);
  assert.ok(countWalkable(guidedM.grid) >= 15);

  const seenFps = new Set([guidedFp]);
  const dirs = new Set();
  for (const v of [0, 1, 2]) {
    const pv = challengeProfile(v);
    const mv = adapter.mission(base, pv);
    assert.equal(mv.grid.length, 7);
    assert.equal(mv.grid[0].length, 9);
    assert.ok(countWalkable(mv.grid) >= 15);
    assert.equal(mv.early.independent, true);
    assert.equal(mv.limit, 12);
    assert.equal(mv.town.version, "2.2");
    assert.equal(mv.town.collectibleKind, "seed");
    assert.equal(Boolean(mv.town.diorama), false);
    assert.equal(Rules.validate(mv.town, mv.grid), true);
    dirs.add(mv.startDir);
    const fp = Ev.fingerprint(mv);
    assert.equal(seenFps.has(fp), false, `variant ${v} fingerprint must be unique`);
    seenFps.add(fp);
  }
  assert.deepEqual([...dirs].sort(), ["N", "S", "W"]);

  const mutKind = plain(guidedM);
  mutKind.town.collectibleKind = "wood";
  assert.notEqual(Ev.fingerprint(mutKind), guidedFp);
  const mutLimit = adapter.mission(base, freshProfile(), { limitOverride: 20 });
  assert.notEqual(Ev.fingerprint(mutLimit), guidedFp);
});

// ---------------------------------------------------------------------------
// 1. Reference solutions (guided + 3 challenge variants) & mastery gate
// ---------------------------------------------------------------------------
{
  const p = freshProfile();
  const sGuided = L.scenario("guided", 0);
  const g = await runCommands(p, sGuided.refCommands);
  check("fixture 1a: guided reference solution passes with seed wording and turn evidence", () => {
    assert.equal(g.execution.error, null);
    assert.equal(g.attempt.worldSuccess, true);
    assert.equal(g.attempt.success, true, g.attempt.failure);
    assert.equal(g.attempt.leftTurns, 1);
    assert.equal(g.attempt.rightTurns, 1);
    assert.equal(g.attempt.turnStayed, true);
    assert.equal(g.attempt.redundantSpin, false);
    assert.deepEqual(plain(g.attempt.trace), []);
    const turnEvents = g.execution.events.filter((e) => e.type === "turn");
    assert.equal(turnEvents.length, 2);
    for (const te of turnEvents) {
      assert.equal(te.transition.from.x, te.transition.to.x);
      assert.equal(te.transition.from.y, te.transition.to.y);
      assert.notEqual(te.transition.from.direction, te.transition.to.direction);
    }
    const collectEvt = g.execution.events.find((e) => e.type === "collect");
    assert.match(collectEvt.message, /已拾取 1 \/ 1 袋种子/);
    assert.equal(p.completed, true);
    assert.equal(p.guidedComplete, true);
    assert.equal(p.mastered, false);
  });

  for (const v of [0, 1, 2]) {
    const pv = challengeProfile(v);
    const sVar = L.scenario("challenge", v);
    const cv = await runCommands(pv, sVar.refCommands);
    check(`fixture 1b: challenge variant ${v} (${sVar.startDir}) reference solution passes`, () => {
      assert.equal(cv.execution.error, null);
      assert.equal(cv.attempt.worldSuccess, true);
      assert.equal(cv.attempt.success, true, cv.attempt.failure);
      assert.ok(cv.attempt.leftTurns >= 1);
      assert.ok(cv.attempt.rightTurns >= 1);
      assert.equal(cv.attempt.turnStayed, true);
      assert.equal(cv.attempt.redundantSpin, false);
    });
  }

  p.phase = "challenge";
  p.variant = 0;
  const c0 = await runCommands(p, L.scenario("challenge", 0).refCommands);
  check("fixture 1c: unassisted challenge after guided grants mastered === true", () => {
    assert.equal(c0.attempt.success, true);
    assert.notEqual(c0.attempt.fingerprint, g.attempt.fingerprint);
    assert.equal(p.mastered, true);
  });
}

// ---------------------------------------------------------------------------
// 2. Alternative valid solutions (turn-then-align-early, turn-before-collect)
// ---------------------------------------------------------------------------
{
  const pTurnEarly = freshProfile();
  const altEarly = await runCommands(pTurnEarly, [
    "right", "move", "move", "left", "move", "move", "collect", "move", "move", "move"
  ]);
  check("fixture 2a: alternative solution turning right at start then left back to east passes", () => {
    assert.equal(altEarly.execution.error, null);
    assert.equal(altEarly.attempt.worldSuccess, true);
    assert.equal(altEarly.attempt.success, true, altEarly.attempt.failure);
    assert.equal(altEarly.attempt.leftTurns, 1);
    assert.equal(altEarly.attempt.rightTurns, 1);
    assert.equal(altEarly.attempt.redundantSpin, false);
  });

  const pMidEarly = freshProfile();
  const altMid = await runCommands(pMidEarly, [
    "move", "right", "move", "move", "left", "move", "collect", "move", "move", "move"
  ]);
  check("fixture 2b: alternative solution cutting south across village meadow passes", () => {
    assert.equal(altMid.execution.error, null);
    assert.equal(altMid.attempt.worldSuccess, true);
    assert.equal(altMid.attempt.success, true, altMid.attempt.failure);
  });

  const pTurnBeforeCollect = freshProfile();
  const altBeforeCollect = await runCommands(pTurnBeforeCollect, [
    "move", "move", "right", "move", "move", "left", "collect", "move", "move", "move"
  ]);
  check("fixture 2c: alternative solution turning left before collect() passes", () => {
    assert.equal(altBeforeCollect.execution.error, null);
    assert.equal(altBeforeCollect.attempt.worldSuccess, true);
    assert.equal(altBeforeCollect.attempt.success, true, altBeforeCollect.attempt.failure);
  });
}

// ---------------------------------------------------------------------------
// 3. Misconception fixtures (real Skulpt execution)
// ---------------------------------------------------------------------------
{
  // 3a. Confusing screen direction with Nova's direction -> turns wrong way into pines / off-route
  const pWrongTurnGuided = freshProfile();
  const wrongTurnGuided = await runCommands(pWrongTurnGuided, [
    "move", "move", "left", "move"
  ]);
  check("fixture 3a: turning wrong way at guided junction hits pine wall (collision-fail)", () => {
    assert.match(wrongTurnGuided.execution.error || "", /没有可通行的地面|撞上/);
    assert.equal(wrongTurnGuided.execution.events.at(-1).type, "collision-fail");
    assert.equal(wrongTurnGuided.attempt.worldSuccess, false);
    assert.equal(wrongTurnGuided.attempt.success, false);
  });

  // At seed (3,4) facing S, thinking "screen right" means turn_right() sends Nova West away from farmer
  const pScreenRightAtSeed = freshProfile();
  const screenRightAtSeed = await runCommands(pScreenRightAtSeed, [
    "move", "move", "right", "move", "move", "collect", "right", "move", "move"
  ]);
  check("fixture 3b: pressing turn_right() for screen-right at seed sends Nova West off-target", () => {
    assert.equal(screenRightAtSeed.execution.error, null);
    assert.equal(screenRightAtSeed.attempt.collectedCount, 1);
    assert.equal(screenRightAtSeed.attempt.atGoalPad, false);
    assert.equal(screenRightAtSeed.attempt.worldSuccess, false);
    assert.equal(screenRightAtSeed.attempt.success, false);
  });

  // Challenge V1 (rotated camera, startDir W): turning right at (5,2) hits pine (5,1)
  const pWrongV1 = challengeProfile(1);
  const wrongV1 = await runCommands(pWrongV1, [
    "move", "move", "right", "move"
  ]);
  check("fixture 3c: turning opposite direction in rotated challenge V1 hits pine wall", () => {
    assert.match(wrongV1.execution.error || "", /没有可通行的地面|撞上/);
    assert.equal(wrongV1.execution.events.at(-1).type, "collision-fail");
    assert.equal(wrongV1.attempt.worldSuccess, false);
    assert.equal(wrongV1.attempt.success, false);
  });

  // Challenge V0 (startDir N): turning right instead of left at seed goes south instead of north
  const pWrongV0 = challengeProfile(0);
  const wrongV0 = await runCommands(pWrongV0, [
    "move", "move", "right", "move", "move", "move", "collect", "right", "move", "move"
  ]);
  check("fixture 3d: turning wrong way after seed in challenge V0 misses goalPad", () => {
    assert.equal(wrongV0.execution.error, null);
    assert.equal(wrongV0.attempt.atGoalPad, false);
    assert.equal(wrongV0.attempt.worldSuccess, false);
    assert.equal(wrongV0.attempt.success, false);
  });

  // Challenge V2 (startDir S): turning left at seed goes north into pine wall (5,2)
  const pWrongV2 = challengeProfile(2);
  const wrongV2 = await runCommands(pWrongV2, [
    "move", "move", "left", "move", "move", "move", "collect", "left", "move"
  ]);
  check("fixture 3d-2: turning opposite direction in challenge V2 hits pine wall", () => {
    assert.match(wrongV2.execution.error || "", /没有可通行的地面|撞上/);
    assert.equal(wrongV2.execution.events.at(-1).type, "collision-fail");
    assert.equal(wrongV2.attempt.worldSuccess, false);
    assert.equal(wrongV2.attempt.success, false);
  });

  // 3e. Forgetting to turn at junction hits pine straight ahead
  const pNoTurn = freshProfile();
  const noTurn = await runCommands(pNoTurn, ["move", "move", "move"]);
  check("fixture 3e: forgetting to turn at junction collides with pine forest", () => {
    assert.match(noTurn.execution.error || "", /没有可通行的地面|撞上/);
    assert.equal(noTurn.execution.events.at(-1).type, "collision-fail");
    assert.equal(noTurn.attempt.worldSuccess, false);
    assert.equal(noTurn.attempt.success, false);
  });

  // 3f. Skipping collect() and walking directly to farmer R
  const pNoCollect = freshProfile();
  const noCollect = await runCommands(pNoCollect, [
    "move", "move", "right", "move", "move", "left", "move", "move", "move"
  ]);
  check("fixture 3f: arriving at farmer R without collecting seed fails worldSuccess", () => {
    assert.equal(noCollect.execution.error, null);
    assert.equal(noCollect.attempt.atGoalPad, true);
    assert.equal(noCollect.attempt.collectedCount, 0);
    assert.equal(noCollect.attempt.worldSuccess, false);
    assert.equal(noCollect.attempt.success, false);
    assert.match(noCollect.attempt.failure, /还没有拾取种子/);
  });

  // 3g. Turning only without moving
  const pSpinOnly = freshProfile();
  const spinOnly = await runCommands(pSpinOnly, ["left", "right"]);
  check("fixture 3g: turning without moving fails both worldSuccess and conceptSuccess", () => {
    assert.equal(spinOnly.execution.error, null);
    assert.equal(spinOnly.attempt.worldSuccess, false);
    assert.equal(spinOnly.attempt.success, false);
    assert.equal(spinOnly.attempt.turnStayed, true);
    assert.equal(spinOnly.attempt.redundantSpin, true);
  });

  // 3h. Redundant spin on same cell (left+right cancel at start, or 4 full spins, or 3 right turns) even if reaching goal
  const pCancelSpin = freshProfile();
  const cancelSpin = await runCommands(pCancelSpin, [
    "left", "right", "move", "move", "right", "move", "move", "collect", "left", "move", "move", "move"
  ]);
  check("fixture 3h: cancelling left+right spin on same cell gives worldSuccess=true, success=false", () => {
    assert.equal(cancelSpin.execution.error, null);
    assert.equal(cancelSpin.attempt.worldSuccess, true);
    assert.equal(cancelSpin.attempt.redundantSpin, true);
    assert.equal(cancelSpin.attempt.success, false);
    assert.match(cancelSpin.attempt.failure, /多余/);
  });

  const pFourSpin = freshProfile();
  const fourSpin = await runCommands(pFourSpin, [
    "right", "right", "right", "right",
    ...L.scenario("guided", 0).refCommands
  ], { limitOverride: 20 });
  check("fixture 3i: 4 consecutive full-circle spins on same cell fail concept gate", () => {
    assert.equal(fourSpin.attempt.worldSuccess, true);
    assert.equal(fourSpin.attempt.redundantSpin, true);
    assert.equal(fourSpin.attempt.success, false);
  });

  const pThreeRights = freshProfile();
  const threeRights = await runCommands(pThreeRights, [
    "move", "move", "right", "move", "move", "collect", "right", "right", "right", "move", "move", "move"
  ]);
  check("fixture 3j: replacing turn_left() with 3x turn_right() fails both leftTurns>=1 and non-redundant spin", () => {
    assert.equal(threeRights.attempt.worldSuccess, true);
    assert.equal(threeRights.attempt.leftTurns, 0);
    assert.equal(threeRights.attempt.redundantSpin, true);
    assert.equal(threeRights.attempt.success, false);
  });
}

// ---------------------------------------------------------------------------
// 4. Boundary conditions & limit / source validation
// ---------------------------------------------------------------------------
{
  const pEmptyCollect = freshProfile();
  const emptyCollect = await runCommands(pEmptyCollect, ["collect"]);
  check("fixture 4a: collect() on empty tile produces empty-collect with seed message", () => {
    assert.match(emptyCollect.execution.error || "", /当前位置没有可以拾取的种子/);
    assert.equal(emptyCollect.execution.events.at(-1).failureKind, "empty-collect");
    assert.equal(emptyCollect.attempt.worldSuccess, false);
  });

  const pDupCollect = freshProfile();
  const dupCollect = await runCommands(pDupCollect, [
    "move", "move", "right", "move", "move", "collect", "collect"
  ]);
  check("fixture 4b: duplicate collect() produces duplicate-collect with seed message", () => {
    assert.match(dupCollect.execution.error || "", /这袋种子已经拾取过了/);
    assert.equal(dupCollect.execution.events.at(-1).failureKind, "duplicate-collect");
    assert.equal(dupCollect.attempt.worldSuccess, false);
  });

  const pOvershoot = freshProfile();
  const overshoot = await runCommands(pOvershoot, [
    "move", "move", "right", "move", "move", "collect", "left", "move", "move", "move", "move"
  ]);
  check("fixture 4c: overshooting past farmer R leaves Nova off goalPad (worldSuccess=false)", () => {
    assert.equal(overshoot.execution.error, null);
    assert.equal(overshoot.attempt.collectedCount, 1);
    assert.equal(overshoot.attempt.atGoalPad, false);
    assert.equal(overshoot.attempt.worldSuccess, false);
    assert.match(overshoot.attempt.failure, /没有停在农夫/);
  });

  const pLimit = freshProfile();
  const mLimit = adapter.mission(base, pLimit);
  for (let i = 0; i < 12; i += 1) {
    assert.equal(adapter.edit(mLimit, pLimit, { action: "add", value: "move" }).reset, true);
  }
  const over = adapter.edit(mLimit, pLimit, { action: "add", value: "left" });
  check("fixture 4d: default limit=12 blocks 13th card and empty source throws Chinese hint", () => {
    assert.equal(over.reset, false);
    assert.match(over.notice, /最多放 12 条指令/);
    const pEmpty = freshProfile();
    const mEmpty = adapter.mission(base, pEmpty);
    assert.throws(() => adapter.source(mEmpty, adapter.draft(pEmpty)), /加入程序/);
    assert.equal(L.source(mEmpty, adapter.draft(pEmpty), true), "");
  });
}

// ---------------------------------------------------------------------------
// 5. Strong-hint isolation, refresh recovery (trace: []), 1.8-02.1 archive
// ---------------------------------------------------------------------------
{
  const p = freshProfile();
  const mG = adapter.mission(base, p);
  p.assisted = true;
  Ev.expose(p, mG, 3, true);
  const gAssisted = await runReference(p);
  assert.equal(gAssisted.attempt.worldSuccess, true);
  assert.equal(gAssisted.attempt.success, true);
  assert.equal(p.guidedComplete, true);
  assert.equal(p.mastered, false);

  // Switch to challenge V0 and expose strong hint via reference()
  p.phase = "challenge";
  p.variant = 0;
  const c0Assisted = await runReference(p);
  assert.equal(c0Assisted.attempt.assisted, true);
  assert.equal(p.mastered, false, "assisted challenge must not grant mastery");

  // Reload round-trip via Early.profile(JSON.parse(JSON.stringify(p))) -> trace: [] preserves attempts!
  const reloaded = Early.profile(JSON.parse(JSON.stringify(p)));
  assert.equal(reloaded.attempts.length, 2, "trace: [] ensures attempts survive normalizeAttempt on reload");
  const mReloadedV0 = adapter.mission(base, reloaded);
  assert.equal(reloaded.assisted, true, "semantic exposure survives reload");
  assert.equal(reloaded.mastered, false);

  // Even running cleanly on the same exposed V0 cannot grant mastery
  const retryV0 = await runCommands(reloaded, L.scenario("challenge", 0).refCommands);
  assert.equal(retryV0.attempt.success, true);
  assert.equal(reloaded.mastered, false, "exposedBefore blocks mastery on same fingerprint");

  // Switch to unexposed V1 and solve independently -> mastered === true
  Early.switchChallenge(reloaded, "challenge", true);
  assert.equal(reloaded.variant, 1);
  const mV1 = adapter.mission(base, reloaded);
  assert.equal(reloaded.assisted, false);
  const cleanV1 = await runCommands(reloaded, L.scenario("challenge", 1).refCommands);
  assert.equal(cleanV1.attempt.success, true);
  assert.equal(reloaded.mastered, true, "unassisted new variant grants mastery");

  // Final reload check via reconcile() & mission()
  const reloadedMastered = Early.profile(JSON.parse(JSON.stringify(reloaded)));
  adapter.reconcile(reloadedMastered);
  assert.equal(reloadedMastered.mastered, true);
  adapter.mission(base, reloadedMastered);
  assert.equal(reloadedMastered.mastered, true);
  assert.equal(reloadedMastered.attempts.length, 4);
  assert.ok(Object.keys(reloadedMastered.townDrafts || {}).length >= 3);

  check("fixture 5a: strong-hint isolation and reload recovery (trace: []) pass", () => {
    assert.equal(mReloadedV0.early.independent, true);
    assert.equal(mV1.early.independent, true);
  });

  // Legacy 1.8-02.1 archive test
  const legacy = Early.profile({
    version: 7,
    contentRevision: "1.8-02.1",
    phase: "challenge",
    variant: 1,
    completed: true,
    mastered: true,
    guidedComplete: true,
    guidedEvidence: { id: "old-g2", contentRevision: "1.8-02.1", success: true },
    transferEvidence: { oldfp: { id: "old-t2", contentRevision: "1.8-02.1", success: true } },
    attempts: [{ id: "old-a2", contentRevision: "1.8-02.1", trace: [] }]
  });
  const upgradedM = adapter.mission(base, legacy);
  check("fixture 5b: legacy 1.8-02.1 profile archives and does not inherit mastery", () => {
    assert.equal(upgradedM.contentRevision, "2.2-02.1");
    assert.equal(legacy.contentRevision, "2.2-02.1");
    assert.equal(legacy.phase, "guided");
    assert.equal(legacy.mastered, false);
    assert.equal(legacy.completed, false);
    assert.equal(legacy.guidedComplete, false);
    assert.ok(legacy.contentArchives["1.8-02.1"]);
    assert.equal(legacy.contentArchives["1.8-02.1"].attempts.length, 1);
  });
}

// ---------------------------------------------------------------------------
// 6. Edit operations & UI rendering checks
// ---------------------------------------------------------------------------
{
  const p = freshProfile();
  const m = adapter.mission(base, p);
  adapter.edit(m, p, { action: "add", value: "move" });
  adapter.edit(m, p, { action: "add", value: "left" });
  const d = adapter.draft(p);
  const firstId = d.commands[0].id;
  adapter.edit(m, p, { action: "select", value: firstId });
  assert.equal(d.selected, firstId);
  adapter.edit(m, p, { action: "add", value: "right" });
  assert.equal(d.commands[0].action, "right");
  assert.equal(d.commands[0].id, firstId);
  assert.equal(d.selected, null);
  adapter.edit(m, p, { action: "undo" });
  assert.equal(d.commands[0].action, "move");
  adapter.edit(m, p, { action: "remove", value: firstId });
  assert.equal(d.commands.length, 1);
  adapter.edit(m, p, { action: "clear" });
  assert.equal(d.commands.length, 0);

  // UI checks
  const pUi = freshProfile();
  const uiRes = await runCommands(pUi, L.scenario("guided", 0).refCommands);
  const initialHtml = adapter.render(uiRes.m, pUi, {
    storage: "已自动保存",
    running: false,
    playback: null
  });
  const lastEvt = uiRes.execution.events.at(-1);
  const view = adapter.builder(uiRes.m, pUi, {
    running: false,
    notice: "<script>alert(1)</script>",
    playback: { event: lastEvt }
  });
  const html = adapter.render(uiRes.m, pUi, {
    storage: "已自动保存",
    running: false,
    playback: { event: lastEvt }
  });

  check("fixture 6: edit, builder(), render(), XSS escaping, and live SVG state pass", () => {
    assert.match(initialHtml, />种</);
    assert.match(initialHtml, />田</);
    assert.equal(view.hideFunctionTab, true);
    assert.equal(view.count, 10);
    assert.match(view.palette, /move\(\)/);
    assert.match(view.palette, /turn_left\(\)/);
    assert.match(view.palette, /turn_right\(\)/);
    assert.match(view.palette, /collect\(\)/);
    assert.match(view.list, /class="program-replace" data-lesson-action="select"/);
    assert.match(view.list, /is-current/);
    assert.match(view.feedback, /&lt;script&gt;alert\(1\)&lt;\/script&gt;/);
    assert.match(view.feedback, /已到农夫/);
    for (const cls of [
      "early-heading", "early-phases", "early-goal", "foundation-rule",
      "parameter-support", "early-help-details", "parameter-code",
      "parameter-overview", "early-evidence-disclosure", "early-mastery"
    ]) {
      assert.ok(html.includes(cls), `render() must include ${cls}`);
    }
    assert.equal(html.includes("structured-program-overview"), false);
    assert.match(html, />林</);
    assert.match(html, />屋</);
    assert.match(html, />苗</);
    assert.match(html, />农</);
  });
}

// ---------------------------------------------------------------------------
// 7. 3D scene rendering (pines, house, farm-plot bloom, seed collectible, camera rotation)
//    + Static checks (no .worldProps reads, no asset literals, no beacon)
// ---------------------------------------------------------------------------
{
  let lastCameraPos = null;
  let capturedScene = null;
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
    traverse(fn) { fn(this); this.children.forEach((c) => c.traverse?.(fn)); }
  }
  class MockGeo {
    constructor() { this.attributes = {}; }
    translate() { return this; }
    rotateX() { return this; }
    rotateY() { return this; }
    rotateZ() { return this; }
    computeVertexNormals() { return this; }
    computeBoundingSphere() { return this; }
    toNonIndexed() { return { getAttribute: () => ({ array: new Float32Array(3), itemSize: 3 }) }; }
    setAttribute(name, attr) { this.attributes[name] = attr; }
  }
  class MockMaterial { constructor(opts = {}) { this.opts = opts; this.color = opts.color; } }
  class MockShape { moveTo() {} lineTo() {} quadraticCurveTo() {} closePath() {} }
  const THREE = {
    WebGLRenderer: class {
      constructor() { this.shadowMap = {}; }
      setPixelRatio() {}
      setClearColor() {}
      setSize() {}
      render(scene, cam) {
        capturedScene = scene;
        lastCameraPos = { x: cam.position.x, y: cam.position.y, z: cam.position.z };
      }
    },
    PCFSoftShadowMap: 1, SRGBColorSpace: 1, ACESFilmicToneMapping: 1,
    LinearFilter: 1, DoubleSide: 2, RepeatWrapping: 1,
    MathUtils: { degToRad: (d) => (d * Math.PI) / 180 },
    Scene: class extends MockNode {},
    Group: class extends MockNode {},
    Mesh: class extends MockNode { constructor(g, m) { super(); this.isMesh = true; this.geometry = g; this.material = m; } },
    Sprite: class extends MockNode { constructor(m) { super(); this.isSprite = true; this.material = m; } },
    Fog: class {},
    PerspectiveCamera: class extends MockNode {
      constructor() { super(); this.matrixWorld = {}; this.aspect = 1.5; }
      updateMatrixWorld() {}
      updateProjectionMatrix() {}
      lookAt() {}
    },
    HemisphereLight: class extends MockNode {},
    DirectionalLight: class extends MockNode { constructor() { super(); this.shadow = { mapSize: { set() {} }, camera: {} }; } },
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
    fillRect() {}, beginPath() {}, ellipse() {}, fill() {}, stroke() {},
    moveTo() {}, lineTo() {}, arc() {}, strokeRect() {}, roundRect() {},
    measureText: () => ({ width: 50 }), strokeText() {}, fillText() {}
  };

  const sceneCtx = makeContext({
    THREE,
    location: { search: "?debug3d=1" },
    document: { hidden: false, createElement: () => ({ width: 128, height: 128, getContext: () => fakePaint }) },
    matchMedia: () => ({ matches: true }),
    requestAnimationFrame: () => 0
  });
  await loadScripts(sceneCtx, [
    "signal-runner-node/town-rules.js",
    "signal-runner-node/world-props/registry.js",
    "signal-runner-node/world-props/town.js",
    "signal-runner-node/world-props/collectible.js",
    "signal-runner-node/world-props/farm-plot.js",
    "signal-runner-node/world-scene.js"
  ]);
  const canvas = {
    clientWidth: 960, clientHeight: 640, isConnected: true,
    getBoundingClientRect: () => ({ width: 960, height: 640 })
  };
  const scene = sceneCtx.CodeQuestWorldScene.create(canvas, {});
  assert.equal(scene.ok, true);

  function parseTestGrid(rows) {
    const voids = new Set();
    const walls = new Set();
    const beacons = new Map();
    const materials = new Map();
    let start = { x: 0, y: 0 };
    let relay = null;
    rows.forEach((row, y) => [...row].forEach((ch, x) => {
      const k = `${x},${y}`;
      if (ch === "_") voids.add(k);
      if (ch === "#") walls.add(k);
      if (ch === "s") materials.set(k, "sand");
      if (ch === "g") materials.set(k, "grass");
      if (ch === "S") start = { x, y };
      if (ch === "B") beacons.set(k, { x, y });
      if (ch === "R") relay = { x, y };
    }));
    return { width: rows[0].length, height: rows.length, start, relay, voids, waters: new Set(), walls, hazards: new Set(), materials, beacons };
  }

  // Render guided initial vs arrived+collected
  const pG = freshProfile();
  const mG = adapter.mission(base, pG);
  const simInitial = {
    x: mG.startOverride.x, y: mG.startOverride.y, dir: mG.startDir, shield: 0, path: [],
    collected: new Set(), completed: false, grid: parseTestGrid(mG.grid)
  };
  scene.render(simInitial, mG, {});
  const guidedCam = { ...lastCameraPos };
  const guidedDebug = plain(sceneCtx.__cqp3d);
  const rootInitial = capturedScene.children[0];
  const seedInitial = rootInitial.children.find((n) => n.userData?.kind === "collectible");
  const plotInitial = rootInitial.children.find((n) => n.userData?.kind === "farm-plot");

  // Render guided when arrived at R without collecting seed -> farm-plot must NOT bloom
  const simArrivedNoSeed = {
    ...simInitial,
    x: mG.foundation.goalPad.x,
    y: mG.foundation.goalPad.y
  };
  scene.render(simArrivedNoSeed, mG, {});
  const plotNoSeed = capturedScene.children[0].children.find((n) => n.userData?.kind === "farm-plot");

  // Render guided when seed collected AND arrived at R -> farm-plot blooms!
  const simArrivedWithSeed = {
    ...simInitial,
    x: mG.foundation.goalPad.x,
    y: mG.foundation.goalPad.y,
    collected: new Set([`${mG.foundation.seed.x},${mG.foundation.seed.y}`])
  };
  scene.render(simArrivedWithSeed, mG, {});
  const rootArrived = capturedScene.children[0];
  const seedCollected = rootArrived.children.find((n) => n.userData?.kind === "collectible");
  const plotArrived = rootArrived.children.find((n) => n.userData?.kind === "farm-plot");

  // Render challenge V0 -> camera auto-rotates (viewYaw = Math.PI * 0.6)
  const pC = challengeProfile(0);
  const mC = adapter.mission(base, pC);
  const simChallenge = {
    x: mC.startOverride.x, y: mC.startOverride.y, dir: mC.startDir, shield: 0, path: [],
    collected: new Set(), completed: false, grid: parseTestGrid(mC.grid)
  };
  scene.render(simChallenge, mC, {});
  const challengeCam = { ...lastCameraPos };
  const camDelta = Math.hypot(challengeCam.x - guidedCam.x, challengeCam.z - guidedCam.z);

  check("fixture 7a: 3D renders pines/house/seed/farm-plot(!diorama), blooms only after seed+arrival, rotates challenge camera", () => {
    assert.ok(guidedDebug.meshes > 0 && guidedDebug.meshes < 1500);
    assert.equal(guidedDebug.props.pines, 7);
    assert.equal(guidedDebug.props.house, 1);
    assert.equal(guidedDebug.props["farm-plot"], 1);
    assert.equal(seedInitial?.userData?.collectibleKind, "seed");
    assert.equal(seedInitial?.userData?.collected, false);
    assert.equal(plotInitial?.userData?.bloomed, false);
    assert.equal(plotNoSeed?.userData?.bloomed, false);
    assert.equal(seedCollected?.userData?.collected, true);
    assert.equal(plotArrived?.userData?.bloomed, true);
    assert.ok(camDelta > 3.0, `challenge camera rotated automatically (delta=${camDelta.toFixed(2)})`);
  });

  // Static guard checks on lesson-02.js and lesson-02-ui.js
  for (const file of [
    "signal-runner-node/town-lessons/lesson-02.js",
    "signal-runner-node/town-lessons/lesson-02-ui.js"
  ]) {
    const src = await read(file);
    assert.equal(/\bbeacon\b/i.test(src), false, `${file} must not mention beacon`);
    for (const match of src.matchAll(/(["'])([^"'\n]+)\1/g)) {
      assert.equal(
        /\.(?:css|html|js)(?:[?#].*)?$/i.test(match[2]),
        false,
        `${file} must not contain asset literal ${match[2]}`
      );
    }
    assert.equal(/(?:\?\.|\.)\s*worldProps\b(?!\s*=(?!=))/.test(src), false, `${file} must not read .worldProps`);
  }
  check("fixture 7b: static guards (zero .worldProps reads, zero asset literals, zero beacon) pass", () => {
    assert.ok(Runtime);
  });
}

console.log(`lesson-02: ${passed} checks passed.`);
