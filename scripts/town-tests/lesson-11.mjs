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
  "signal-runner-node/python-runtime-core.js",
  "signal-runner-node/world-rules.js",
  "signal-runner-node/learning-evidence.js",
  "signal-runner-node/structured-lessons.js",
  "signal-runner-node/town-rules.js",
  "signal-runner-node/town-actions/registry.js",
  "signal-runner-node/town-actions/farm.js",
  "signal-runner-node/progressive-lessons.js",
  "signal-runner-node/progressive-lessons-ui.js",
  "signal-runner-node/early-lessons.js",
  "signal-runner-node/town-lessons/lesson-11.js",
  "signal-runner-node/town-lessons/lesson-11-ui.js"
]);

const adapter = ctx.CodeQuestStructuredLessons.get(11);
const L = ctx.CodeQuestTownLesson11;
const UI = ctx.CodeQuestTownLesson11UI;
const Early = ctx.CodeQuestEarlyLessons;
const Ev = ctx.CodeQuestEvidence;
const TownRules = ctx.CodeQuestTownRules;

const baseMission = {
  id: "course-11",
  lessonNo: 11,
  title: "一排 8 块田逐块播种",
  concept: "for 循环",
  limit: 7
};

function freshProfile() {
  return Early.profile(null);
}

function challengeProfile(variant = 0) {
  const p = freshProfile();
  adapter.mission(baseMission, p);
  p.phase = "challenge";
  p.variant = variant;
  return p;
}

function addRepeat(m, p, count, bodyActions) {
  adapter.edit(m, p, { action: "add", value: "repeat" });
  const d = adapter.draft(p);
  const loopCmd = d.commands.at(-1);
  if (count !== null && count !== undefined) {
    adapter.edit(m, p, { field: `loopCount-${loopCmd.id}`, value: String(count) });
  }
  for (const act of bodyActions) {
    adapter.edit(m, p, { action: "add-loop-cmd", value: `${loopCmd.id}:${act}` });
  }
  return loopCmd.id;
}

async function runDraft(m, p, assisted = false) {
  const d = adapter.draft(p);
  const execution = await adapter.compile(m, d, ctx.Sk);
  const attempt = adapter.assess(m, d, execution, assisted);
  adapter.record(p, attempt);
  return { execution, attempt };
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

// ---------------------------------------------------------------------------
// 0. Adapter registration, map scale, town validation & revision archival
// ---------------------------------------------------------------------------
{
  assert.equal(adapter.revision, "2.2-11.1");
  for (const method of [
    "mission", "draft", "source", "compile", "assess",
    "record", "reconcile", "render", "edit", "feedback", "reference", "builder"
  ]) {
    assert.equal(typeof adapter[method], "function", `missing adapter.${method}`);
  }

  // Duplicate supersede must remain guarded
  assert.throws(() => ctx.CodeQuestStructuredLessons.supersede(11, adapter), /重复/);

  // Guided & 3 challenge variants meet >= 9x5, >= 15 walkable tiles, valid town
  const p = freshProfile();
  const mGuided = adapter.mission(baseMission, p);
  assert.ok(mGuided.grid.length >= 5 && mGuided.grid[0].length >= 9);
  assert.ok(countWalkable(mGuided.grid) >= 15);
  assert.equal(mGuided.town.plots.length, 8);
  assert.equal(mGuided.limit, 6);
  assert.equal(TownRules.validate(mGuided.town, mGuided.grid), true);
  assert.equal(mGuided.early.goal, "一排田等着播种。用『重复』卡片让 Nova 每走一步就播一次种。");

  for (const v of [0, 1, 2]) {
    const pc = challengeProfile(v);
    const mChallenge = adapter.mission(baseMission, pc);
    assert.ok(mChallenge.grid.length >= 5 && mChallenge.grid[0].length >= 9, `variant ${v} grid too small`);
    assert.ok(countWalkable(mChallenge.grid) >= 15, `variant ${v} walkable < 15`);
    assert.equal(TownRules.validate(mChallenge.town, mChallenge.grid), true);
  }

  // Old 1.8-11.2 profile archives cleanly and resets mastered/completed
  const legacySaved = Early.profile({
    version: 7,
    contentRevision: "1.8-11.2",
    phase: "challenge",
    variant: 1,
    completed: true,
    mastered: true,
    guidedComplete: true,
    guidedEvidence: { id: "old-g", contentRevision: "1.8-11.2", success: true },
    transferEvidence: { oldfp: { id: "old-t", contentRevision: "1.8-11.2", success: true } },
    attempts: [{ id: "old-a", contentRevision: "1.8-11.2", trace: [] }]
  });
  const migrated = adapter.mission(baseMission, legacySaved);
  assert.equal(migrated.contentRevision, "2.2-11.1");
  assert.equal(legacySaved.phase, "guided");
  assert.equal(legacySaved.mastered, false);
  assert.equal(legacySaved.completed, false);
  assert.equal(legacySaved.guidedComplete, false);
  assert.ok(legacySaved.contentArchives["1.8-11.2"]);
  assert.equal(legacySaved.contentArchives["1.8-11.2"].attempts.length, 1);
}

// ---------------------------------------------------------------------------
// 1. Reference solutions: guided & all 3 challenge variants pass & master
// ---------------------------------------------------------------------------
{
  const p = freshProfile();
  const mGuided = adapter.mission(baseMission, p);
  addRepeat(mGuided, p, 8, ["move", "plant"]);
  assert.equal(adapter.source(mGuided, adapter.draft(p)), "for _ in range(8):\n    move()\n    plant()");

  const { execution: gExec, attempt: gAttempt } = await runDraft(mGuided, p, false);
  assert.equal(gExec.error, null);
  assert.equal(gAttempt.worldSuccess, true);
  assert.equal(gAttempt.success, true);
  assert.equal(gAttempt.loopEvidence.totalLoopPlants, 8);
  assert.equal(p.guidedComplete, true);
  assert.equal(p.mastered, false, "guided alone must not grant mastery");

  // Challenge variant 0: 2 lead-in moves + repeat(5): move, plant
  Early.switchChallenge(p, "challenge", false);
  const mV0 = adapter.mission(baseMission, p);
  assert.equal(mV0.town.plots.length, 5);
  adapter.edit(mV0, p, { action: "add", value: "move" });
  adapter.edit(mV0, p, { action: "add", value: "move" });
  addRepeat(mV0, p, 5, ["move", "plant"]);
  const { attempt: v0Attempt } = await runDraft(mV0, p, false);
  assert.equal(v0Attempt.worldSuccess, true);
  assert.equal(v0Attempt.success, true);
  assert.equal(p.mastered, true, "guided + independent V0 must master");

  // Challenge variant 1: 90-degree corner (repeat(4) -> right -> repeat(4))
  Early.switchChallenge(p, "challenge", true);
  assert.equal(p.variant, 1);
  const mV1 = adapter.mission(baseMission, p);
  assert.equal(mV1.town.plots.length, 8);
  addRepeat(mV1, p, 4, ["move", "plant"]);
  adapter.edit(mV1, p, { action: "add", value: "right" });
  addRepeat(mV1, p, 4, ["move", "plant"]);
  const { execution: v1Exec, attempt: v1Attempt } = await runDraft(mV1, p, false);
  assert.equal(v1Exec.error, null);
  assert.equal(v1Attempt.worldSuccess, true);
  assert.equal(v1Attempt.success, true);
  assert.equal(v1Attempt.loopEvidence.plantingLoops.length, 2);
  assert.equal(v1Attempt.loopEvidence.totalLoopPlants, 8);

  // Challenge variant 2: 2 lead-in moves + repeat(10): move, plant
  Early.switchChallenge(p, "challenge", true);
  assert.equal(p.variant, 2);
  const mV2 = adapter.mission(baseMission, p);
  assert.equal(mV2.town.plots.length, 10);
  adapter.edit(mV2, p, { action: "add", value: "move" });
  adapter.edit(mV2, p, { action: "add", value: "move" });
  addRepeat(mV2, p, 10, ["move", "plant"]);
  const { execution: v2Exec, attempt: v2Attempt } = await runDraft(mV2, p, false);
  assert.equal(v2Exec.error, null);
  assert.equal(v2Attempt.worldSuccess, true);
  assert.equal(v2Attempt.success, true);
  assert.equal(v2Attempt.loopEvidence.totalLoopPlants, 10);
}

// ---------------------------------------------------------------------------
// 2. Alternative valid solutions (fencepost plant-then-move & variants)
// ---------------------------------------------------------------------------
{
  // 2a. Guided fencepost: move() -> repeat(7){ plant(); move(); } -> plant() (3 cards <= 6)
  const p = freshProfile();
  const m = adapter.mission(baseMission, p);
  adapter.edit(m, p, { action: "add", value: "move" });
  addRepeat(m, p, 7, ["plant", "move"]);
  adapter.edit(m, p, { action: "add", value: "plant" });
  const { execution, attempt } = await runDraft(m, p, false);
  assert.equal(execution.error, null);
  assert.equal(attempt.worldSuccess, true);
  assert.equal(attempt.success, true);
  assert.equal(attempt.loopEvidence.totalLoopPlants, 7);

  // 2b. Guided 2-plots-per-iteration: repeat(4){ move(); plant(); move(); plant(); }
  const p2 = freshProfile();
  const m2 = adapter.mission(baseMission, p2);
  addRepeat(m2, p2, 4, ["move", "plant", "move", "plant"]);
  const { attempt: a2 } = await runDraft(m2, p2, false);
  assert.equal(a2.worldSuccess, true);
  assert.equal(a2.success, true);
  assert.equal(a2.loopEvidence.totalLoopPlants, 8);

  // 2c. Challenge V0 using 2 loops: repeat(2){ move(); } + repeat(5){ move(); plant(); }
  const p3 = challengeProfile(0);
  const m3 = adapter.mission(baseMission, p3);
  addRepeat(m3, p3, 2, ["move"]);
  addRepeat(m3, p3, 5, ["move", "plant"]);
  const { attempt: a3 } = await runDraft(m3, p3, false);
  assert.equal(a3.worldSuccess, true);
  assert.equal(a3.success, true);
  assert.equal(a3.loopEvidence.plantingLoops.length, 1);

  // 2d. Challenge V1 corner alternative: repeat(4){move;plant} + right + move + plant + repeat(3){move;plant}
  const p4 = challengeProfile(1);
  const m4 = adapter.mission(baseMission, p4);
  addRepeat(m4, p4, 4, ["move", "plant"]);
  adapter.edit(m4, p4, { action: "add", value: "right" });
  adapter.edit(m4, p4, { action: "add", value: "move" });
  adapter.edit(m4, p4, { action: "add", value: "plant" });
  addRepeat(m4, p4, 3, ["move", "plant"]);
  const { attempt: a4 } = await runDraft(m4, p4, false);
  assert.equal(a4.worldSuccess, true);
  assert.equal(a4.success, true);
  assert.equal(a4.loopEvidence.totalLoopPlants, 7);
}

// ---------------------------------------------------------------------------
// 3. Misconception: loop count one too few (7 instead of 8; 4 instead of 5)
// ---------------------------------------------------------------------------
{
  const p = freshProfile();
  const m = adapter.mission(baseMission, p);
  addRepeat(m, p, 7, ["move", "plant"]);
  const { execution, attempt } = await runDraft(m, p, false);
  assert.equal(execution.error, null, "off-by-one short must run cleanly to the end");
  assert.equal(attempt.worldSuccess, false);
  assert.equal(attempt.success, false);
  assert.deepEqual(plain(attempt.loopEvidence.unseededIds), ["F8"]);
  assert.equal(execution.finalState.town.plots[7].state, "empty");
  assert.match(attempt.failure, /F8/);

  // Corner variant second leg short (3 instead of 4)
  const pCorner = challengeProfile(1);
  const mCorner = adapter.mission(baseMission, pCorner);
  addRepeat(mCorner, pCorner, 4, ["move", "plant"]);
  adapter.edit(mCorner, pCorner, { action: "add", value: "right" });
  addRepeat(mCorner, pCorner, 3, ["move", "plant"]);
  const { execution: cExec, attempt: cAttempt } = await runDraft(mCorner, pCorner, false);
  assert.equal(cExec.error, null);
  assert.equal(cAttempt.worldSuccess, false);
  assert.deepEqual(plain(cAttempt.loopEvidence.unseededIds), ["F8"]);
}

// ---------------------------------------------------------------------------
// 4. Misconception: loop count one too many (9 on guided; 6 on V0; 5 on V1 leg1)
// ---------------------------------------------------------------------------
{
  const p = freshProfile();
  const m = adapter.mission(baseMission, p);
  addRepeat(m, p, 9, ["move", "plant"]);
  const { execution, attempt } = await runDraft(m, p, false);
  assert.match(execution.error || "", /这里不是田/);
  assert.equal(attempt.worldSuccess, false);
  assert.equal(attempt.success, false);
  assert.equal(attempt.errorCode, "no-plot");
  const failEvent = execution.events.at(-1);
  assert.equal(failEvent.type, "town-plant");
  assert.equal(failEvent.failure, "no-plot");
  assert.match(adapter.feedback(m, p, attempt), /非田地/);

  // V0 without lead-in moves: plant() hits non-plot immediately on first step
  const pNoLead = challengeProfile(0);
  const mNoLead = adapter.mission(baseMission, pNoLead);
  addRepeat(mNoLead, pNoLead, 5, ["move", "plant"]);
  const { execution: nlExec, attempt: nlAttempt } = await runDraft(mNoLead, pNoLead, false);
  assert.match(nlExec.error || "", /这里不是田/);
  assert.equal(nlAttempt.worldSuccess, false);
  assert.equal(nlAttempt.errorCode, "no-plot");

  // V0 with 2 lead-in moves + 6 iterations (one too many) -> fails on 6th plant
  const pV0Over = challengeProfile(0);
  const mV0Over = adapter.mission(baseMission, pV0Over);
  adapter.edit(mV0Over, pV0Over, { action: "add", value: "move" });
  adapter.edit(mV0Over, pV0Over, { action: "add", value: "move" });
  addRepeat(mV0Over, pV0Over, 6, ["move", "plant"]);
  const { execution: v0oExec, attempt: v0oAttempt } = await runDraft(mV0Over, pV0Over, false);
  assert.match(v0oExec.error || "", /这里不是田/);
  assert.equal(v0oAttempt.worldSuccess, false);
  assert.equal(v0oAttempt.errorCode, "no-plot");
}

// ---------------------------------------------------------------------------
// 5. Misconception: loop body only move() (no plant), and wrong order plant;move
// ---------------------------------------------------------------------------
{
  const p = freshProfile();
  const m = adapter.mission(baseMission, p);
  addRepeat(m, p, 8, ["move"]);
  const { execution, attempt } = await runDraft(m, p, false);
  assert.equal(execution.error, null);
  assert.equal(attempt.worldSuccess, false);
  assert.equal(attempt.success, false);
  assert.equal(attempt.loopEvidence.seededCount, 0);
  assert.equal(attempt.loopEvidence.unseededIds.length, 8);

  // Wrong body order from off-plot start: plant(); move()
  const pOrder = freshProfile();
  const mOrder = adapter.mission(baseMission, pOrder);
  addRepeat(mOrder, pOrder, 8, ["plant", "move"]);
  const { execution: oExec, attempt: oAttempt } = await runDraft(mOrder, pOrder, false);
  assert.match(oExec.error || "", /这里不是田/);
  assert.equal(oAttempt.worldSuccess, false);
  assert.equal(oAttempt.errorCode, "no-plot");
}

// ---------------------------------------------------------------------------
// 6. Misconception: manual unrolling blocked at default limit 6;
//    under relaxed limit, worldSuccess=true & success=false; repeat(1) blocked
// ---------------------------------------------------------------------------
{
  // 6a. Normal limit (6) prevents adding 7th card
  const pStrict = freshProfile();
  const mStrict = adapter.mission(baseMission, pStrict);
  for (let i = 0; i < 3; i += 1) {
    assert.equal(adapter.edit(mStrict, pStrict, { action: "add", value: "move" }).notice, "");
    assert.equal(adapter.edit(mStrict, pStrict, { action: "add", value: "plant" }).notice, "");
  }
  assert.equal(adapter.draft(pStrict).commands.length, 6);
  const seventh = adapter.edit(mStrict, pStrict, { action: "add", value: "move" });
  assert.match(seventh.notice, /最多放 6 张指令卡/);
  assert.equal(adapter.draft(pStrict).commands.length, 6);

  // 6b. Relaxed limit: 16 manual cards (8 x move+plant) -> worldSuccess=true, success=false
  const pRelaxed = freshProfile();
  const mRelaxed = adapter.mission({ ...baseMission, limitOverride: 32 }, pRelaxed);
  for (let i = 0; i < 8; i += 1) {
    adapter.edit(mRelaxed, pRelaxed, { action: "add", value: "move" });
    adapter.edit(mRelaxed, pRelaxed, { action: "add", value: "plant" });
  }
  assert.equal(adapter.draft(pRelaxed).commands.length, 16);
  const { execution, attempt } = await runDraft(mRelaxed, pRelaxed, false);
  assert.equal(execution.error, null);
  assert.equal(attempt.worldSuccess, true);
  assert.equal(attempt.success, false, "manual unrolling without loop must not pass concept gate");
  assert.equal(attempt.loopEvidence.rangeEvents, 0);
  assert.match(adapter.feedback(mRelaxed, pRelaxed, attempt), /重复卡片|for/);

  // 6c. Relaxed limit with decoy repeat(2){ left(); left(); } + 16 manual cards -> still conceptSuccess=false
  const pDecoy = freshProfile();
  const mDecoy = adapter.mission({ ...baseMission, limitOverride: 32 }, pDecoy);
  addRepeat(mDecoy, pDecoy, 2, ["left", "left"]);
  for (let i = 0; i < 8; i += 1) {
    adapter.edit(mDecoy, pDecoy, { action: "add", value: "move" });
    adapter.edit(mDecoy, pDecoy, { action: "add", value: "plant" });
  }
  const { attempt: decoyAttempt } = await runDraft(mDecoy, pDecoy, false);
  assert.equal(decoyAttempt.worldSuccess, true);
  assert.equal(decoyAttempt.success, false, "decoy loop without loop-planted plots must fail concept gate");

  // 6d. Boundary source checks: empty program / missing count / empty body throw Chinese error
  const pEmpty = freshProfile();
  const mEmpty = adapter.mission(baseMission, pEmpty);
  assert.throws(() => adapter.source(mEmpty, adapter.draft(pEmpty)), /加入程序/);
  adapter.edit(mEmpty, pEmpty, { action: "add", value: "repeat" });
  assert.throws(() => adapter.source(mEmpty, adapter.draft(pEmpty)), /选择次数/);
  const loopId = adapter.draft(pEmpty).commands[0].id;
  adapter.edit(mEmpty, pEmpty, { field: `loopCount-${loopId}`, value: "8" });
  assert.throws(() => adapter.source(mEmpty, adapter.draft(pEmpty)), /循环体动作/);
  // Preview mode must never throw
  assert.match(L.source(mEmpty, adapter.draft(pEmpty), true), /for _ in range\(8\):/);
}

// ---------------------------------------------------------------------------
// 7. Transfer, fingerprints, strong-hint isolation, refresh & UI rendering
// ---------------------------------------------------------------------------
{
  // 7a. Fingerprints differ across guided and all 3 variants, and on town plot/limit edits
  const p = freshProfile();
  const mGuided = adapter.mission(baseMission, p);
  const fps = new Set([Ev.fingerprint(mGuided)]);
  for (const v of [0, 1, 2]) {
    p.phase = "challenge";
    p.variant = v;
    fps.add(Ev.fingerprint(adapter.mission(baseMission, p)));
  }
  assert.equal(fps.size, 4, "guided and all 3 challenge variants must have distinct fingerprints");

  const mutatedPlot = plain(mGuided);
  mutatedPlot.town.plots[0].at.x += 1;
  assert.notEqual(Ev.fingerprint(mutatedPlot), Ev.fingerprint(mGuided));
  const mutatedLimit = adapter.mission({ ...baseMission, limitOverride: 32 }, freshProfile());
  assert.notEqual(Ev.fingerprint(mutatedLimit), Ev.fingerprint(mGuided));

  // 7b. Guided complete -> Strong hint (reference) on V0 -> V0 cannot master even after refresh!
  const pHint = freshProfile();
  const mG = adapter.mission(baseMission, pHint);
  addRepeat(mG, pHint, 8, ["move", "plant"]);
  await runDraft(mG, pHint, false);
  assert.equal(pHint.guidedComplete, true);

  Early.switchChallenge(pHint, "challenge", false);
  const mV0 = adapter.mission(baseMission, pHint);
  adapter.reference(mV0, pHint);
  assert.equal(pHint.assisted, true);
  const { attempt: hintedAttempt } = await runDraft(mV0, pHint, pHint.assisted);
  assert.equal(hintedAttempt.worldSuccess, true);
  assert.equal(hintedAttempt.success, true);
  assert.equal(hintedAttempt.assisted, true);
  assert.equal(pHint.mastered, false, "assisted transfer must NOT grant mastery");

  // Simulate page reload on V0: exposure and attempts must survive
  const reloadedSaved = Early.profile(JSON.parse(JSON.stringify(pHint)));
  assert.equal(reloadedSaved.attempts.length, 2, "trace: [] ensures attempts survive normalizeAttempt on refresh");
  const mV0Reloaded = adapter.mission(baseMission, reloadedSaved);
  assert.equal(reloadedSaved.assisted, true, "semanticExposure must survive refresh");
  assert.equal(reloadedSaved.mastered, false);

  // Even running manually on the already-exposed V0 fingerprint cannot wash away exposure
  const { attempt: retryExposed } = await runDraft(mV0Reloaded, reloadedSaved, false);
  assert.equal(retryExposed.success, true);
  assert.equal(reloadedSaved.mastered, false, "exposedBefore blocks mastery on same fingerprint");

  // Switch to V1 (unexposed equivalent task) and solve independently -> mastered = true!
  Early.switchChallenge(reloadedSaved, "challenge", true);
  const mV1 = adapter.mission(baseMission, reloadedSaved);
  assert.equal(reloadedSaved.assisted, false);
  addRepeat(mV1, reloadedSaved, 4, ["move", "plant"]);
  adapter.edit(mV1, reloadedSaved, { action: "add", value: "right" });
  addRepeat(mV1, reloadedSaved, 4, ["move", "plant"]);
  await runDraft(mV1, reloadedSaved, false);
  assert.equal(reloadedSaved.mastered, true);

  // Reload again and verify mastery survives via reconcile() & mission()
  const reloadedMastered = Early.profile(JSON.parse(JSON.stringify(reloadedSaved)));
  adapter.reconcile(reloadedMastered);
  assert.equal(reloadedMastered.mastered, true);
  adapter.mission(baseMission, reloadedMastered);
  assert.equal(reloadedMastered.mastered, true);

  // 7c. Edit operations: select/replace, remove-loop-cmd, undo, clear, remove
  const pEdit = freshProfile();
  const mEdit = adapter.mission(baseMission, pEdit);
  adapter.edit(mEdit, pEdit, { action: "add", value: "move" });
  adapter.edit(mEdit, pEdit, { action: "add", value: "plant" });
  const firstId = adapter.draft(pEdit).commands[0].id;
  adapter.edit(mEdit, pEdit, { action: "select", value: String(firstId) });
  assert.equal(adapter.draft(pEdit).selected, firstId);
  adapter.edit(mEdit, pEdit, { action: "add", value: "repeat" });
  assert.equal(adapter.draft(pEdit).commands[0].action, "repeat");
  assert.equal(adapter.draft(pEdit).commands[0].id, firstId, "replace must keep stable command ID");
  assert.equal(adapter.draft(pEdit).selected, null);
  adapter.edit(mEdit, pEdit, { action: "add-loop-cmd", value: `${firstId}:move` });
  adapter.edit(mEdit, pEdit, { action: "add-loop-cmd", value: `${firstId}:left` });
  const loopBodyId = adapter.draft(pEdit).commands[0].body[1].id;
  adapter.edit(mEdit, pEdit, { action: "remove-loop-cmd", value: `${firstId}:${loopBodyId}` });
  assert.deepEqual(plain(adapter.draft(pEdit).commands[0].body.map((b) => b.action)), ["move"]);
  adapter.edit(mEdit, pEdit, { action: "undo" });
  assert.deepEqual(plain(adapter.draft(pEdit).commands[0].body.map((b) => b.action)), ["move", "left"]);
  adapter.edit(mEdit, pEdit, { action: "remove" , value: String(firstId) });
  assert.equal(adapter.draft(pEdit).commands.length, 1);
  adapter.edit(mEdit, pEdit, { action: "clear" });
  assert.equal(adapter.draft(pEdit).commands.length, 0);

  // 7d. repeat(1) cannot bypass loop requirement even on relaxed limit
  const pOneIter = freshProfile();
  const mOneIter = adapter.mission({ ...baseMission, limitOverride: 32 }, pOneIter);
  addRepeat(mOneIter, pOneIter, 1, ["move", "plant"]);
  for (let i = 0; i < 7; i += 1) {
    adapter.edit(mOneIter, pOneIter, { action: "add", value: "move" });
    adapter.edit(mOneIter, pOneIter, { action: "add", value: "plant" });
  }
  const { attempt: oneIterAttempt } = await runDraft(mOneIter, pOneIter, false);
  assert.equal(oneIterAttempt.worldSuccess, true);
  assert.equal(oneIterAttempt.success, false, "repeat(1) + manual unrolling must fail concept gate");

  // 7e. UI rendering checks: builder + render + live top-down SVG state marks
  Early.switchChallenge(pHint, "guided", false);
  const mGuidedUi = adapter.mission(baseMission, pHint);
  const view = UI.builder(mGuidedUi, pHint, { running: false, playback: null, state: null, notice: "<安全提示>" });
  assert.equal(view.hideFunctionTab, true);
  assert.match(view.palette, /data-value="repeat"/);
  assert.match(view.palette, /data-value="plant"/);
  assert.match(view.list, /data-lesson-field="loopCount-1"/);
  assert.match(view.list, /data-lesson-action="add-loop-cmd"/);
  assert.match(view.list, /data-lesson-action="remove-loop-cmd"/);
  assert.match(view.list, /class="program-replace" data-lesson-action="select"/);
  assert.match(view.list, /class="program-remove" data-lesson-action="remove"/);
  assert.match(view.feedback, /&lt;安全提示&gt;/);
  assert.match(view.feedback, /已播种 0\/8 块田/);

  const html = UI.render(mGuidedUi, pHint, { running: false, playback: null, state: null });
  assert.match(html, /一排田等着播种。用『重复』卡片让 Nova 每走一步就播一次种。/);
  assert.match(html, /空=未播种/);
  assert.match(html, />空</);

  // Live playback event updates SVG map from 空 -> 苗
  const lastEvent = pHint.attempts[0].events.at(-1);
  const htmlAfter = UI.render(mGuidedUi, pHint, { running: false, playback: { event: lastEvent }, state: null });
  assert.match(htmlAfter, />苗</);
  const viewAfter = UI.builder(mGuidedUi, pHint, { running: false, playback: { event: lastEvent }, state: null });
  assert.match(viewAfter.feedback, /已播种 8\/8 块田/);

  // Verify mastered badge renders on mastered profile
  const mMastered = adapter.mission(baseMission, reloadedMastered);
  const masteredHtml = UI.render(mMastered, reloadedMastered, { running: false, playback: null, state: null });
  assert.match(masteredHtml, /已掌握/);
  assert.match(masteredHtml, /学习进度 · 2\/2/);
}

console.log("lesson-11: all town lesson 11 tests passed.");
