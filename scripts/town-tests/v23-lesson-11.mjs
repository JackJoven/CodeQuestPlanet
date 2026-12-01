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
    location: { search: "" },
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
  "signal-runner-node/town-lessons/lesson-11-ui.js",
  "signal-runner-node/town-lessons-v23/lesson-11.js",
  "signal-runner-node/town-lessons-v23/lesson-11-ui.js",
  "signal-runner-node/world-props/registry.js",
  "signal-runner-node/world-props/town.js",
  "signal-runner-node/world-props/canal.js",
  "signal-runner-node/world-props/windmill.js",
  "signal-runner-node/world-props/plank-bridge.js",
  "signal-runner-node/world-props/crop-plot.js"
]);

const SL = ctx.CodeQuestStructuredLessons;
const L = ctx.CodeQuestTownV23Lesson11;
const UI = ctx.CodeQuestTownV23Lesson11UI;
const Early = ctx.CodeQuestEarlyLessons;
const Ev = ctx.CodeQuestEvidence;
const TownRules = ctx.CodeQuestTownRules;
const WorldRules = ctx.CodeQuestWorldRules;

// Activate v2.3 route for adapter lookups
ctx.location.search = "?lesson=course-11&ver=2.3";
const adapter = SL.get(11);

const baseMission = {
  id: "course-11",
  lessonNo: 11,
  title: "开闸风车梯田播种",
  concept: "for 循环",
  limit: 10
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

function addCards(m, p, cards) {
  for (const card of cards) {
    if (Array.isArray(card)) {
      addRepeat(m, p, card[0], card[1]);
    } else {
      adapter.edit(m, p, { action: "add", value: card });
    }
  }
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
// 1. Multi-version isolation, contract & diorama validation
// ---------------------------------------------------------------------------
{
  ctx.location.search = "";
  assert.equal(SL.get(11).revision, "2.2-11.1", "default route without ?ver= must keep v2.2");

  ctx.location.search = "?ver=2.2&lesson=course-11";
  assert.equal(SL.get(11).revision, "2.2-11.1", "?ver=2.2 must load v2.2");

  ctx.location.search = "?ver=2.3&lesson=course-11";
  assert.equal(SL.get(11).revision, "2.3-11.1", "?ver=2.3 must load v2.3");
  assert.equal(SL.getVariant("2.3", 11).revision, "2.3-11.1");
  assert.equal(adapter.revision, "2.3-11.1");

  assert.throws(() => SL.registerVariant("2.3", 11, adapter), /已存在|重复/);

  for (const method of [
    "mission", "draft", "source", "compile", "assess",
    "record", "reconcile", "render", "edit", "feedback", "reference", "builder"
  ]) {
    assert.equal(typeof adapter[method], "function", `missing adapter.${method}`);
  }

  const p = freshProfile();
  const mGuided = adapter.mission(baseMission, p);
  assert.equal(mGuided.grid[0].length, 9);
  assert.equal(mGuided.grid.length, 8);
  assert.ok(countWalkable(mGuided.grid) >= 15);
  assert.equal(mGuided.limit, 10);
  assert.equal(mGuided.town.diorama, true);
  assert.equal(mGuided.town.requireWaterGate, "G_WATER");
  assert.equal(mGuided.town.plots.length, 8);
  assert.equal(TownRules.validate(mGuided.town, mGuided.grid), true);
  WorldRules.validate({ grid: mGuided.grid }, mGuided.terrain);

  const guidedZones = new Set(Object.values(mGuided.town.zones));
  for (const zone of ["farm", "plaza", "fort", "workshop"]) {
    assert.ok(guidedZones.has(zone), `guided missing zone ${zone}`);
  }
  assert.ok(mGuided.worldProps.some((prop) => prop.kind === "windmill"));
  assert.ok(mGuided.worldProps.some((prop) => prop.kind === "canal" && prop.gateId === "G_WATER"));

  for (const v of [0, 1, 2]) {
    const pc = challengeProfile(v);
    const mc = adapter.mission(baseMission, pc);
    assert.ok(mc.grid.length >= 5 && mc.grid[0].length >= 9, `variant ${v} grid too small`);
    assert.ok(countWalkable(mc.grid) >= 15, `variant ${v} walkable < 15`);
    assert.equal(mc.town.diorama, true);
    assert.equal(mc.town.requireWaterGate, "G_WATER");
    assert.equal(TownRules.validate(mc.town, mc.grid), true);
    WorldRules.validate({ grid: mc.grid }, mc.terrain);
    const zset = new Set(Object.values(mc.town.zones));
    for (const zone of ["farm", "plaza", "fort", "workshop"]) {
      assert.ok(zset.has(zone), `variant ${v} missing zone ${zone}`);
    }
    assert.ok(mc.worldProps.some((prop) => prop.kind === "windmill"));
    assert.ok(mc.worldProps.some((prop) => prop.kind === "canal"));
    if (v === 1) {
      assert.ok(mc.worldProps.some((prop) => prop.kind === "plank-bridge"));
    }
  }

  // Static check: no .html/.js/.css literals in v23 lesson-11 files
  for (const file of [
    "signal-runner-node/town-lessons-v23/lesson-11.js",
    "signal-runner-node/town-lessons-v23/lesson-11-ui.js"
  ]) {
    const src = await read(file);
    for (const match of src.matchAll(/(["'])([^"'\n]+)\1/g)) {
      assert.equal(
        /\.(?:css|html|js)(?:[?#].*)?$/i.test(match[2]),
        false,
        `${file} must not contain quoted asset literal: ${match[2]}`
      );
    }
  }
}

// ---------------------------------------------------------------------------
// 2. Reference solutions (guided + V0 + V1 + V2) & mastery
// ---------------------------------------------------------------------------
{
  const p = freshProfile();
  const mGuided = adapter.mission(baseMission, p);
  addCards(mGuided, p, [
    "move",
    "switch",
    [4, ["move", "plant"]],
    "move",
    "right",
    "move",
    "move",
    "right",
    [4, ["move", "plant"]]
  ]);
  assert.equal(adapter.draft(p).commands.length, 9);
  assert.match(adapter.source(mGuided, adapter.draft(p)), /activate_switch\(\)/);

  const { execution: gExec, attempt: gAttempt } = await runDraft(mGuided, p, false);
  assert.equal(gExec.error, null);
  assert.equal(gExec.finalState.gates.G_WATER, true);
  assert.equal(gAttempt.worldSuccess, true);
  assert.equal(gAttempt.success, true);
  assert.equal(gAttempt.loopEvidence.totalLoopPlants, 8);
  assert.equal(gAttempt.loopEvidence.waterGateOpen, true);
  assert.equal(p.guidedComplete, true);
  assert.equal(p.mastered, false, "guided alone must not master");

  // Challenge V0: L-shaped 5+5 = 10 plots
  Early.switchChallenge(p, "challenge", false);
  const mV0 = adapter.mission(baseMission, p);
  assert.equal(mV0.town.plots.length, 10);
  addCards(mV0, p, [
    "move",
    "switch",
    [5, ["move", "plant"]],
    "move",
    "right",
    "move",
    [5, ["move", "plant"]]
  ]);
  const { execution: v0Exec, attempt: v0Attempt } = await runDraft(mV0, p, false);
  assert.equal(v0Exec.error, null);
  assert.equal(v0Attempt.worldSuccess, true);
  assert.equal(v0Attempt.success, true);
  assert.equal(v0Attempt.loopEvidence.totalLoopPlants, 10);
  assert.equal(p.mastered, true, "guided + independent V0 must master");

  // Challenge V1: cross plank-bridge 3+3 = 6 plots
  Early.switchChallenge(p, "challenge", true);
  assert.equal(p.variant, 1);
  const mV1 = adapter.mission(baseMission, p);
  assert.equal(mV1.town.plots.length, 6);
  addCards(mV1, p, [
    "move",
    "switch",
    [3, ["move", "plant"]],
    "move",
    "move",
    "right",
    [3, ["move", "plant"]]
  ]);
  const { execution: v1Exec, attempt: v1Attempt } = await runDraft(mV1, p, false);
  assert.equal(v1Exec.error, null);
  assert.equal(v1Attempt.worldSuccess, true);
  assert.equal(v1Attempt.success, true);
  assert.equal(v1Attempt.loopEvidence.totalLoopPlants, 6);

  // Challenge V2: dual stairs / two hills 3+3 = 6 plots
  Early.switchChallenge(p, "challenge", true);
  assert.equal(p.variant, 2);
  const mV2 = adapter.mission(baseMission, p);
  assert.equal(mV2.town.plots.length, 6);
  addCards(mV2, p, [
    "move",
    "switch",
    [3, ["move", "plant"]],
    "move",
    "right",
    "move",
    "move",
    "right",
    [3, ["move", "plant"]]
  ]);
  const { execution: v2Exec, attempt: v2Attempt } = await runDraft(mV2, p, false);
  assert.equal(v2Exec.error, null);
  assert.equal(v2Attempt.worldSuccess, true);
  assert.equal(v2Attempt.success, true);
  assert.equal(v2Attempt.loopEvidence.totalLoopPlants, 6);
}

// ---------------------------------------------------------------------------
// 3. Alternative valid solutions (fencepost plant+move & nav loop)
// ---------------------------------------------------------------------------
{
  // Guided: step onto F1 first, repeat(3){ plant; move }, plant F4, repeat(2){ move }, repeat(4){ move; plant } (10 cards <= 10)
  const p = freshProfile();
  const m = adapter.mission(baseMission, p);
  addCards(m, p, [
    "move",
    "switch",
    "move",
    [3, ["plant", "move"]],
    "plant",
    "move",
    "right",
    [2, ["move"]],
    "right",
    [4, ["move", "plant"]]
  ]);
  assert.equal(adapter.draft(p).commands.length, 10);
  const { execution, attempt } = await runDraft(m, p, false);
  assert.equal(execution.error, null);
  assert.equal(attempt.worldSuccess, true);
  assert.equal(attempt.success, true);
  assert.equal(attempt.loopEvidence.totalLoopPlants, 7);

  // V1 alternative: repeat(2){ move } across bridge + landing
  const pV1 = challengeProfile(1);
  const mV1 = adapter.mission(baseMission, pV1);
  addCards(mV1, pV1, [
    "move",
    "switch",
    [3, ["move", "plant"]],
    [2, ["move"]],
    "right",
    [3, ["move", "plant"]]
  ]);
  const { attempt: aV1 } = await runDraft(mV1, pV1, false);
  assert.equal(aV1.worldSuccess, true);
  assert.equal(aV1.success, true);

  // V2 alternative: repeat(2){ move } across valley + stairs
  const pV2 = challengeProfile(2);
  const mV2 = adapter.mission(baseMission, pV2);
  addCards(mV2, pV2, [
    "move",
    "switch",
    [3, ["move", "plant"]],
    "move",
    "right",
    [2, ["move"]],
    "right",
    [3, ["move", "plant"]]
  ]);
  const { attempt: aV2 } = await runDraft(mV2, pV2, false);
  assert.equal(aV2.worldSuccess, true);
  assert.equal(aV2.success, true);
}

// ---------------------------------------------------------------------------
// 4. Misconception 1: Forgot activate_switch() -> real dry-plot -> wasted!
// ---------------------------------------------------------------------------
{
  const p = freshProfile();
  const m = adapter.mission(baseMission, p);
  addCards(m, p, [
    "move",
    [4, ["move", "plant"]]
  ]);
  const { execution, attempt } = await runDraft(m, p, false);
  assert.match(execution.error || "", /水渠还没放水/);
  assert.equal(attempt.worldSuccess, false);
  assert.equal(attempt.success, false);
  assert.equal(attempt.errorCode, "dry-plot");
  assert.equal(execution.finalState.gates.G_WATER, false);
  assert.equal(execution.finalState.town.plots[0].state, "wasted");
  assert.deepEqual(plain(attempt.loopEvidence.wastedIds), ["F1"]);
  const lastEvent = execution.events.at(-1);
  assert.equal(lastEvent.type, "town-plant");
  assert.equal(lastEvent.failure, "dry-plot");
  assert.match(adapter.feedback(m, p, attempt), /开水闸|activate_switch/);

  // Same misconception on V1 (cross-bridge): skipping switch reaches F1 across stair and triggers dry-plot
  const pV1Dry = challengeProfile(1);
  const mV1Dry = adapter.mission(baseMission, pV1Dry);
  addCards(mV1Dry, pV1Dry, ["move", [3, ["move", "plant"]]]);
  const { execution: v1DryExec, attempt: v1DryAttempt } = await runDraft(mV1Dry, pV1Dry, false);
  assert.equal(v1DryAttempt.errorCode, "dry-plot");
  assert.equal(v1DryExec.finalState.town.plots[0].state, "wasted");
}

// ---------------------------------------------------------------------------
// 5. Misconception 2: Loop count off-by-one (short / over) & empty/wrong body
// ---------------------------------------------------------------------------
{
  // Short: repeat(3) on lower leg leaves F8 empty
  const pShort = freshProfile();
  const mShort = adapter.mission(baseMission, pShort);
  addCards(mShort, pShort, [
    "move", "switch", [4, ["move", "plant"]],
    "move", "right", "move", "move", "right", [3, ["move", "plant"]]
  ]);
  const { execution: sExec, attempt: sAttempt } = await runDraft(mShort, pShort, false);
  assert.equal(sExec.error, null);
  assert.equal(sAttempt.worldSuccess, false);
  assert.equal(sAttempt.success, false);
  assert.deepEqual(plain(sAttempt.loopEvidence.unseededIds), ["F8"]);

  // Over on upper leg: repeat(5) hits (7,1) non-plot -> no-plot
  const pOverUpper = freshProfile();
  const mOverUpper = adapter.mission(baseMission, pOverUpper);
  addCards(mOverUpper, pOverUpper, [
    "move", "switch", [5, ["move", "plant"]]
  ]);
  const { execution: ouExec, attempt: ouAttempt } = await runDraft(mOverUpper, pOverUpper, false);
  assert.match(ouExec.error || "", /这里不是田/);
  assert.equal(ouAttempt.errorCode, "no-plot");
  assert.equal(ouAttempt.worldSuccess, false);

  // Over on lower leg: repeat(5) hits (2,3) non-plot -> no-plot
  const pOverLower = freshProfile();
  const mOverLower = adapter.mission(baseMission, pOverLower);
  addCards(mOverLower, pOverLower, [
    "move", "switch", [4, ["move", "plant"]],
    "move", "right", "move", "move", "right", [5, ["move", "plant"]]
  ]);
  const { execution: olExec, attempt: olAttempt } = await runDraft(mOverLower, pOverLower, false);
  assert.match(olExec.error || "", /这里不是田/);
  assert.equal(olAttempt.errorCode, "no-plot");
  assert.equal(olAttempt.worldSuccess, false);

  // Body only move(): water opened, 0 planted
  const pMoveOnly = freshProfile();
  const mMoveOnly = adapter.mission(baseMission, pMoveOnly);
  addCards(mMoveOnly, pMoveOnly, ["move", "switch", [4, ["move"]]]);
  const { execution: moExec, attempt: moAttempt } = await runDraft(mMoveOnly, pMoveOnly, false);
  assert.equal(moExec.error, null);
  assert.equal(moAttempt.worldSuccess, false);
  assert.equal(moAttempt.loopEvidence.seededCount, 0);

  // Wrong switch position: calling activate_switch() away from switch fails cleanly
  const pSwitchAway = freshProfile();
  const mSwitchAway = adapter.mission(baseMission, pSwitchAway);
  addCards(mSwitchAway, pSwitchAway, ["switch"]);
  const { execution: swExec, attempt: swAttempt } = await runDraft(mSwitchAway, pSwitchAway, false);
  assert.match(swExec.error || "", /当前位置没有开关/);
  assert.equal(swAttempt.worldSuccess, false);
  assert.match(adapter.feedback(mSwitchAway, pSwitchAway, swAttempt), /水闸开关/);

  // Wrong stair height step: on V1, stepping North from (2,2)[H=1] onto (2,1)[g,H=0] without stairs fails cleanly
  const pHeightFail = challengeProfile(1);
  const mHeightFail = adapter.mission(baseMission, pHeightFail);
  addCards(mHeightFail, pHeightFail, ["move", "switch", "left", "move"]);
  const { execution: hfExec, attempt: hfAttempt } = await runDraft(mHeightFail, pHeightFail, false);
  assert.match(hfExec.error || "", /高差之间没有相连台阶/);
  assert.equal(hfAttempt.worldSuccess, false);
  assert.match(adapter.feedback(mHeightFail, pHeightFail, hfAttempt), /台阶/);
}

// ---------------------------------------------------------------------------
// 6. Misconception 3: Manual unrolling blocked at limit 10; rejected at relaxed limit
// ---------------------------------------------------------------------------
{
  const pStrict = freshProfile();
  const mStrict = adapter.mission(baseMission, pStrict);
  for (let i = 0; i < 10; i += 1) {
    assert.equal(adapter.edit(mStrict, pStrict, { action: "add", value: "move" }).notice, "");
  }
  assert.equal(adapter.draft(pStrict).commands.length, 10);
  const eleventh = adapter.edit(mStrict, pStrict, { action: "add", value: "plant" });
  assert.match(eleventh.notice, /最多放 10 张指令卡/);
  assert.equal(adapter.draft(pStrict).commands.length, 10);

  // Relaxed limit: full manual unrolling (23 cards) -> worldSuccess=true, success=false
  const pRelaxed = freshProfile();
  const mRelaxed = adapter.mission({ ...baseMission, limitOverride: 40 }, pRelaxed);
  addCards(mRelaxed, pRelaxed, [
    "move", "switch",
    "move", "plant", "move", "plant", "move", "plant", "move", "plant",
    "move", "right", "move", "move", "right",
    "move", "plant", "move", "plant", "move", "plant", "move", "plant"
  ]);
  const { execution, attempt } = await runDraft(mRelaxed, pRelaxed, false);
  assert.equal(execution.error, null);
  assert.equal(attempt.worldSuccess, true);
  assert.equal(attempt.success, false, "manual unrolling without loop must fail concept gate");
  assert.equal(attempt.loopEvidence.rangeEvents, 0);
  assert.match(adapter.feedback(mRelaxed, pRelaxed, attempt), /重复卡片|for/);

  // repeat(1) + manual unrolling -> rejected
  const pOneIter = freshProfile();
  const mOneIter = adapter.mission({ ...baseMission, limitOverride: 40 }, pOneIter);
  addCards(mOneIter, pOneIter, [
    "move", "switch",
    [1, ["move", "plant"]],
    "move", "plant", "move", "plant", "move", "plant",
    "move", "right", "move", "move", "right",
    "move", "plant", "move", "plant", "move", "plant", "move", "plant"
  ]);
  const { attempt: oneAttempt } = await runDraft(mOneIter, pOneIter, false);
  assert.equal(oneAttempt.worldSuccess, true);
  assert.equal(oneAttempt.success, false);

  // Decoy loop repeat(2){left,left} + manual unrolling -> rejected
  const pDecoy = freshProfile();
  const mDecoy = adapter.mission({ ...baseMission, limitOverride: 40 }, pDecoy);
  addCards(mDecoy, pDecoy, [
    "move", "switch",
    [2, ["left", "left"]],
    "move", "plant", "move", "plant", "move", "plant", "move", "plant",
    "move", "right", "move", "move", "right",
    "move", "plant", "move", "plant", "move", "plant", "move", "plant"
  ]);
  const { attempt: decoyAttempt } = await runDraft(mDecoy, pDecoy, false);
  assert.equal(decoyAttempt.worldSuccess, true);
  assert.equal(decoyAttempt.success, false);

  // Source boundary validation
  const pEmpty = freshProfile();
  const mEmpty = adapter.mission(baseMission, pEmpty);
  assert.throws(() => adapter.source(mEmpty, adapter.draft(pEmpty)), /加入程序/);
  adapter.edit(mEmpty, pEmpty, { action: "add", value: "repeat" });
  assert.throws(() => adapter.source(mEmpty, adapter.draft(pEmpty)), /选择次数/);
  const loopId = adapter.draft(pEmpty).commands[0].id;
  adapter.edit(mEmpty, pEmpty, { field: `loopCount-${loopId}`, value: "4" });
  assert.throws(() => adapter.source(mEmpty, adapter.draft(pEmpty)), /循环体动作/);
  assert.match(L.source(mEmpty, adapter.draft(pEmpty), true), /for _ in range\(4\):/);
}

// ---------------------------------------------------------------------------
// 7. Fingerprints, strong-hint isolation, reload recovery, edit & 3D props
// ---------------------------------------------------------------------------
{
  const p = freshProfile();
  const mGuided = adapter.mission(baseMission, p);
  const fps = new Set([Ev.fingerprint(mGuided)]);
  for (const v of [0, 1, 2]) {
    p.phase = "challenge";
    p.variant = v;
    fps.add(Ev.fingerprint(adapter.mission(baseMission, p)));
  }
  assert.equal(fps.size, 4, "guided and 3 variants must have distinct fingerprints");

  const mutatedGate = plain(mGuided);
  mutatedGate.town.requireWaterGate = "G_OTHER";
  assert.notEqual(Ev.fingerprint(mutatedGate), Ev.fingerprint(mGuided));

  const mutatedPlot = plain(mGuided);
  mutatedPlot.town.plots[0].at.x += 1;
  assert.notEqual(Ev.fingerprint(mutatedPlot), Ev.fingerprint(mGuided));

  // Strong-hint isolation + refresh persistence
  const pHint = freshProfile();
  const mG = adapter.mission(baseMission, pHint);
  adapter.reference(mG, pHint);
  assert.equal(pHint.assisted, true);
  // Solve guided (guided can use help, only transfer must be independent)
  const { attempt: gHinted } = await runDraft(mG, pHint, pHint.assisted);
  assert.equal(gHinted.success, true);

  Early.switchChallenge(pHint, "challenge", false);
  const mV0 = adapter.mission(baseMission, pHint);
  adapter.reference(mV0, pHint);
  assert.equal(pHint.assisted, true);
  const { attempt: v0Hinted } = await runDraft(mV0, pHint, pHint.assisted);
  assert.equal(v0Hinted.success, true);
  assert.equal(pHint.mastered, false, "assisted transfer must NOT master");

  // Reload recovery (trace: [] ensures attempts survive normalizeAttempt)
  const reloaded = Early.profile(JSON.parse(JSON.stringify(pHint)));
  assert.equal(reloaded.attempts.length, 2);
  const mV0Reloaded = adapter.mission(baseMission, reloaded);
  assert.equal(reloaded.assisted, true);
  assert.equal(reloaded.mastered, false);

  // Manual retry on already-exposed V0 cannot grant mastery
  const { attempt: v0Retry } = await runDraft(mV0Reloaded, reloaded, false);
  assert.equal(v0Retry.success, true);
  assert.equal(reloaded.mastered, false);

  // Independent solve on unexposed V1 -> mastered = true
  Early.switchChallenge(reloaded, "challenge", true);
  const mV1 = adapter.mission(baseMission, reloaded);
  assert.equal(reloaded.assisted, false);
  addCards(mV1, reloaded, [
    "move", "switch", [3, ["move", "plant"]],
    "move", "move", "right", [3, ["move", "plant"]]
  ]);
  await runDraft(mV1, reloaded, false);
  assert.equal(reloaded.mastered, true);

  const reloadedMastered = Early.profile(JSON.parse(JSON.stringify(reloaded)));
  adapter.reconcile(reloadedMastered);
  assert.equal(reloadedMastered.mastered, true);
  adapter.mission(baseMission, reloadedMastered);
  assert.equal(reloadedMastered.mastered, true);

  // Edit operations check
  const pEdit = freshProfile();
  const mEdit = adapter.mission(baseMission, pEdit);
  adapter.edit(mEdit, pEdit, { action: "add", value: "activate_switch" });
  assert.equal(adapter.draft(pEdit).commands[0].action, "switch");
  adapter.edit(mEdit, pEdit, { action: "add", value: "move" });
  const secondId = adapter.draft(pEdit).commands[1].id;
  adapter.edit(mEdit, pEdit, { action: "select", value: String(secondId) });
  adapter.edit(mEdit, pEdit, { action: "add", value: "repeat" });
  assert.equal(adapter.draft(pEdit).commands[1].id, secondId);
  assert.equal(adapter.draft(pEdit).commands[1].action, "repeat");
  adapter.edit(mEdit, pEdit, { action: "add-loop-cmd", value: `${secondId}:move` });
  adapter.edit(mEdit, pEdit, { action: "add-loop-cmd", value: `${secondId}:plant` });
  const bodyId = adapter.draft(pEdit).commands[1].body[1].id;
  adapter.edit(mEdit, pEdit, { action: "remove-loop-cmd", value: `${secondId}:${bodyId}` });
  assert.deepEqual(plain(adapter.draft(pEdit).commands[1].body.map((b) => b.action)), ["move"]);
  adapter.edit(mEdit, pEdit, { action: "undo" });
  assert.deepEqual(plain(adapter.draft(pEdit).commands[1].body.map((b) => b.action)), ["move", "plant"]);
  adapter.edit(mEdit, pEdit, { action: "clear" });
  assert.equal(adapter.draft(pEdit).commands.length, 0);

  // UI rendering checks: builder + render + live minimap states (dry/open/wasted/seeded/windmill)
  const mUi = adapter.mission(baseMission, freshProfile());
  const pUi = freshProfile();
  adapter.mission(baseMission, pUi);
  const viewInit = UI.builder(mUi, pUi, { running: false, playback: null, state: null, notice: "<水闸提醒>" });
  assert.equal(viewInit.hideFunctionTab, true);
  assert.match(viewInit.palette, /data-value="switch"/);
  assert.match(viewInit.palette, /data-value="repeat"/);
  assert.match(viewInit.feedback, /水闸：未开·干涸/);
  assert.match(viewInit.feedback, /已播种 0\/8 块田/);
  assert.match(viewInit.feedback, /&lt;水闸提醒&gt;/);

  const htmlInit = UI.render(mUi, pUi, { running: false, playback: null, state: null });
  assert.match(htmlInit, />闸</);
  assert.match(htmlInit, />干</);
  assert.match(htmlInit, />空</);
  assert.match(htmlInit, />风</);
  assert.match(htmlInit, /aria-label="台阶"/);

  // Replay dry-plot failure -> minimap shows 枯
  const pDryUi = freshProfile();
  const mDryUi = adapter.mission(baseMission, pDryUi);
  addCards(mDryUi, pDryUi, ["move", [4, ["move", "plant"]]]);
  await runDraft(mDryUi, pDryUi, false);
  const dryEvent = pDryUi.attempts[0].events.at(-1);
  const htmlDry = UI.render(mDryUi, pDryUi, { running: false, playback: { event: dryEvent }, state: null });
  assert.match(htmlDry, />枯</);

  // Replay completed event -> minimap shows 水, 苗, 风*, and builder shows 已开·通水 + 8/8
  const finalEvent = pHint.attempts[0].events.at(-1);
  const htmlSeeded = UI.render(mUi, pUi, { running: false, playback: { event: finalEvent }, state: null });
  assert.match(htmlSeeded, />水</);
  assert.match(htmlSeeded, />苗</);
  assert.match(htmlSeeded, />风\*</);
  const viewSeeded = UI.builder(mUi, pUi, { running: false, playback: { event: finalEvent }, state: null });
  assert.match(viewSeeded.feedback, /水闸：已开·通水/);
  assert.match(viewSeeded.feedback, /已播种 8\/8 块田/);

  // Mastered profile renders 已掌握 & 2/2
  const mMastered = adapter.mission(baseMission, reloadedMastered);
  const htmlMastered = UI.render(mMastered, reloadedMastered, { running: false, playback: null, state: null });
  assert.match(htmlMastered, /已掌握/);
  assert.match(htmlMastered, /学习进度 · 2\/2/);

  // 3D prop integration check (canal flowing & windmill fastSpin from real runtime state)
  class MockNode {
    constructor() {
      this.children = [];
      this.position = { x: 0, y: 0, z: 0, set(x, y, z) { this.x = x; this.y = y; this.z = z; } };
      this.rotation = { x: 0, y: 0, z: 0, set(x, y, z) { this.x = x; this.y = y; this.z = z; } };
      this.scale = { x: 1, y: 1, z: 1, set(x, y, z) { this.x = x; this.y = y; this.z = z; } };
      this.userData = {};
    }
    add(c) { this.children.push(c); }
  }
  class MockGeo { constructor() {} }
  class MockMat { constructor() {} }
  const mockTHREE = {
    Group: MockNode,
    Mesh: class extends MockNode { constructor(g, m) { super(); this.geometry = g; this.material = m; } },
    MeshStandardMaterial: MockMat,
    MeshPhysicalMaterial: MockMat,
    MeshBasicMaterial: MockMat,
    BoxGeometry: MockGeo,
    CylinderGeometry: MockGeo,
    ConeGeometry: MockGeo,
    SphereGeometry: MockGeo,
    DodecahedronGeometry: MockGeo
  };
  const mockPropCtx = {
    THREE: mockTHREE,
    part(g, geo, m, s, p, r = [0, 0, 0]) {
      const mesh = new mockTHREE.Mesh(geo, m);
      mesh.scale.set(...s);
      mesh.position.set(...p);
      mesh.rotation.set(...r);
      g.add(mesh);
      return mesh;
    },
    addAmbient() {}
  };
  const dryCanal = ctx.CodeQuestWorldProps.build("canal", mockPropCtx, { gateId: "G_WATER", axis: "x" }, { liveState: { gates: { G_WATER: false } } });
  const openCanal = ctx.CodeQuestWorldProps.build("canal", mockPropCtx, { gateId: "G_WATER", axis: "x" }, { liveState: finalEvent.state });
  assert.equal(dryCanal.userData.canalFlowing, false);
  assert.equal(openCanal.userData.canalFlowing, true);

  const slowMill = ctx.CodeQuestWorldProps.build("windmill", mockPropCtx, {}, { mission: mUi, liveState: { town: mUi.town } });
  const fastMill = ctx.CodeQuestWorldProps.build("windmill", mockPropCtx, {}, { mission: mUi, liveState: finalEvent.state });
  assert.equal(slowMill.userData.fastSpin, false);
  assert.equal(fastMill.userData.fastSpin, true);
}

// ---------------------------------------------------------------------------
// 8. Full world-scene.js 3D diorama render & mesh budget check (< 1500)
// ---------------------------------------------------------------------------
{
  function Vec3(x = 0, y = 0, z = 0) {
    return {
      x, y, z,
      set(nx, ny, nz) { this.x = nx; this.y = ny; this.z = nz; return this; },
      setScalar(s) { this.x = s; this.y = s; this.z = s; return this; },
      setY(ny) { this.y = ny; return this; },
      normalize() { return this; },
      distanceTo(other) { return Math.hypot(this.x - (other?.x || 0), this.y - (other?.y || 0), this.z - (other?.z || 0)); },
      setFromMatrixColumn() { return this; }
    };
  }
  class SceneNode {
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
  class SceneGeo {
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
  class SceneMat { constructor(opts = {}) { this.opts = opts; this.color = opts.color; } }
  class SceneShape { moveTo() {} lineTo() {} quadraticCurveTo() {} closePath() {} }
  const sceneTHREE = {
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
    Scene: class extends SceneNode {},
    Group: class extends SceneNode {},
    Mesh: class extends SceneNode { constructor(g, m) { super(); this.isMesh = true; this.geometry = g; this.material = m; } },
    Sprite: class extends SceneNode { constructor(m) { super(); this.isSprite = true; this.material = m; } },
    Fog: class {},
    PerspectiveCamera: class extends SceneNode {
      constructor() { super(); this.matrixWorld = {}; this.aspect = 1.5; }
      updateMatrixWorld() {}
      updateProjectionMatrix() {}
      lookAt() {}
    },
    HemisphereLight: class extends SceneNode {},
    DirectionalLight: class extends SceneNode { constructor() { super(); this.shadow = { mapSize: { set() {} }, camera: {} }; } },
    Vector3: class { constructor(x, y, z) { return Vec3(x, y, z); } },
    CanvasTexture: class { constructor() { this.repeat = { set() {} }; } },
    MeshPhysicalMaterial: SceneMat,
    MeshStandardMaterial: SceneMat,
    MeshBasicMaterial: SceneMat,
    SpriteMaterial: SceneMat,
    Shape: SceneShape,
    ExtrudeGeometry: SceneGeo,
    CylinderGeometry: SceneGeo,
    CircleGeometry: SceneGeo,
    SphereGeometry: SceneGeo,
    IcosahedronGeometry: SceneGeo,
    DodecahedronGeometry: SceneGeo,
    ConeGeometry: SceneGeo,
    OctahedronGeometry: SceneGeo,
    TorusGeometry: SceneGeo,
    BoxGeometry: SceneGeo,
    PlaneGeometry: SceneGeo,
    BufferGeometry: SceneGeo,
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
    THREE: sceneTHREE,
    location: { search: "?ver=2.3&debug3d=1" },
    document: {
      hidden: false,
      createElement: () => ({ width: 128, height: 128, getContext: () => fakePaint })
    },
    matchMedia: () => ({ matches: true }),
    requestAnimationFrame: () => 0
  });
  await loadScripts(sceneCtx, [
    "signal-runner-node/structured-lessons.js",
    "signal-runner-node/learning-evidence.js",
    "signal-runner-node/town-rules.js",
    "signal-runner-node/progressive-lessons.js",
    "signal-runner-node/progressive-lessons-ui.js",
    "signal-runner-node/early-lessons.js",
    "signal-runner-node/town-lessons-v23/lesson-11.js",
    "signal-runner-node/town-lessons-v23/lesson-11-ui.js",
    "signal-runner-node/world-props/registry.js",
    "signal-runner-node/world-props/town.js",
    "signal-runner-node/world-props/canal.js",
    "signal-runner-node/world-props/windmill.js",
    "signal-runner-node/world-props/plank-bridge.js",
    "signal-runner-node/world-props/crop-plot.js",
    "signal-runner-node/world-scene.js"
  ]);

  const parseGridForScene = (rows) => {
    const data = {
      width: rows[0].length,
      height: rows.length,
      start: { x: 0, y: 0 },
      walls: new Set(),
      hazards: new Set(),
      beacons: new Map(),
      voids: new Set(),
      waters: new Set(),
      materials: new Map(),
      relay: null
    };
    rows.forEach((row, y) => [...row].forEach((tile, x) => {
      const k = `${x},${y}`;
      if (tile === "_" || tile === " ") data.voids.add(k);
      if (tile === "~") { data.voids.add(k); data.waters.add(k); }
      if (tile === "s") data.materials.set(k, "sand");
      if (tile === "g") data.materials.set(k, "grass");
      if (tile === "S") data.start = { x, y };
      if (tile === "#") data.walls.add(k);
    }));
    return data;
  };

  const canvas = { clientWidth: 960, clientHeight: 640, isConnected: true, getBoundingClientRect: () => ({ width: 960, height: 640 }) };
  const worldScene = sceneCtx.CodeQuestWorldScene.create(canvas, {});
  assert.equal(worldScene.ok, true);

  const sceneAdapter = sceneCtx.CodeQuestStructuredLessons.get(11);
  for (const [phase, variant] of [["guided", 0], ["challenge", 0], ["challenge", 1], ["challenge", 2]]) {
    const sp = sceneCtx.CodeQuestEarlyLessons.profile(null);
    sceneAdapter.mission(baseMission, sp);
    sp.phase = phase;
    sp.variant = variant;
    const sm = sceneAdapter.mission(baseMission, sp);
    const parsed = parseGridForScene(sm.grid);
    const simState = {
      x: sm.startOverride.x,
      y: sm.startOverride.y,
      dir: sm.startDir,
      shield: 0,
      path: [],
      collected: new Set(),
      gates: { G_WATER: false },
      grid: parsed
    };
    worldScene.render(simState, sm, {});
    const info = sceneCtx.__cqp3d;
    assert.ok(info.meshes > 0 && info.meshes < 1500, `${phase}-${variant} mesh count ${info.meshes} must be < 1500`);
    assert.equal(info.props.windmill, 1, `${phase}-${variant} must render 1 windmill`);
    assert.ok(info.props.canal >= 4, `${phase}-${variant} must render canal segments`);
    assert.equal(info.props["crop-plot"], sm.town.plots.length, `${phase}-${variant} must render all crop plots`);
    if (phase === "challenge" && variant === 1) {
      assert.equal(info.props["plank-bridge"], 1, "variant 1 must render 1 plank-bridge");
    }
  }
}

console.log("v23-lesson-11: all v2.3 lesson 11 tests passed.");
