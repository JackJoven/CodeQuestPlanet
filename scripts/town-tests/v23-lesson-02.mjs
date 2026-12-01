import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";

const root = new URL("../../", import.meta.url);
const read = (path) => readFile(new URL(path, root), "utf8");
const plain = (value) => JSON.parse(JSON.stringify(value));

function makeContext(search = "?lesson=course-02&ver=2.3") {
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
  "signal-runner-node/early-lessons.js",
  "signal-runner-node/town-lessons/lesson-02.js",
  "signal-runner-node/town-lessons/lesson-02-ui.js",
  "signal-runner-node/town-lessons-v23/lesson-02.js",
  "signal-runner-node/town-lessons-v23/lesson-02-ui.js"
];

for (const file of scripts) {
  vm.runInContext(await read(file), ctx, { filename: file });
}

const E = ctx.CodeQuestEarlyLessons;
const Ev = ctx.CodeQuestEvidence;
const SL = ctx.CodeQuestStructuredLessons;
const WorldRules = ctx.CodeQuestWorldRules;
const TownRules = ctx.CodeQuestTownRules;
const L02 = ctx.CodeQuestTownV23Lesson02;
const L02UI = ctx.CodeQuestTownV23Lesson02UI;
const base = ctx.SignalRunnerCourseData.missions[1];
const v23Adapter = SL.getVariant("2.3", 2);

let passed = 0;
function check(name, fn) {
  fn();
  passed += 1;
  console.log(`✓ ${name}`);
}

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

function setCommands(d, actions) {
  d.commands = actions.map((action, index) => ({ id: index + 1, action }));
  d.nextId = d.commands.length + 1;
  d.selected = null;
  d.undo = null;
}

// ---------------------------------------------------------------------------
// 0. Variant registration & default Lesson 2 (v2.2 / v1.8) isolation
// ---------------------------------------------------------------------------
check("registerVariant registers 2.3-02.1 without touching default Lesson 2", () => {
  assert.equal(base.id, "course-02");
  assert.equal(base.lessonNo, 2);
  assert.ok(L02);
  assert.ok(L02UI);
  assert.equal(L02.revision, "2.3-02.1");
  assert.equal(v23Adapter.revision, "2.3-02.1");

  assert.equal(SL.get(2).revision, "2.3-02.1");
  assert.equal(SL.forRevision("2.3-02.1").revision, "2.3-02.1");

  ctx.location.search = "?lesson=course-02";
  const defaultAdapter = SL.get(2);
  assert.ok(defaultAdapter);
  assert.match(defaultAdapter.revision, /^(?:1\.8|2\.2)-02\./);
  assert.equal(SL.forRevision(defaultAdapter.revision).revision, defaultAdapter.revision);

  ctx.location.search = "?lesson=course-02&ver=2.3";
  assert.equal(SL.get(2).revision, "2.3-02.1");
});

// ---------------------------------------------------------------------------
// 1. Diorama spatial contracts, 4 zones, heights/stairs, bridges, props, fingerprints
// ---------------------------------------------------------------------------
const guidedP = E.profile();
const guidedM = v23Adapter.mission(base, guidedP);
const guidedFp = Ev.fingerprint(guidedM);

check("guided and 3 challenge variants satisfy 8x8 diorama, 4 zones, bridge, stairs, farm-plot/windmill & fingerprint contracts", () => {
  const scenarios = [
    { name: "guided", m: guidedM, expectedIndependent: false },
    ...[0, 1, 2].map((variant) => {
      const p = E.profile();
      v23Adapter.mission(base, p);
      p.phase = "challenge";
      p.variant = variant;
      return { name: `challenge-${variant}`, m: v23Adapter.mission(base, p), expectedIndependent: true };
    })
  ];

  const fps = new Set();
  const startDirs = new Set();

  for (const { name, m, expectedIndependent } of scenarios) {
    assert.equal(m.early.independent, expectedIndependent, `${name} independent flag`);
    assert.equal(m.grid.length, 8, `${name} height is 8`);
    assert.ok(m.grid.every((row) => row.length === 8), `${name} width is 8`);
    const flatTiles = m.grid.flatMap((row) => [...row]);
    assert.ok(flatTiles.includes("~"), `${name} has water river ~`);
    assert.equal(flatTiles.filter((t) => t === "B").length, 2, `${name} has 2 seed spots`);
    assert.equal(flatTiles.filter((t) => t === "R").length, 1, `${name} has 1 goal pad R`);
    assert.equal(m.required, 2, `${name} requires 2 seeds`);
    assert.equal(m.targetPositions.length, 2, `${name} has 2 targetPositions`);
    for (const pt of m.targetPositions) {
      assert.equal(m.grid[pt.y][pt.x], "B", `${name} target (${pt.x},${pt.y}) must be B in grid`);
    }
    assert.ok(flatTiles.filter((t) => !["_", " ", "~", "#"].includes(t)).length >= 15, `${name} >= 15 walkable tiles`);

    assert.equal(m.town.diorama, true, `${name} diorama enabled`);
    assert.equal(m.town.collectibleKind, "seed", `${name} collectibleKind=seed`);

    const zones = new Set(Object.values(m.town.zones || {}));
    for (const z of ["workshop", "plaza", "fort", "farm"]) {
      assert.equal(zones.has(z), true, `${name} includes zone ${z}`);
    }

    assert.ok(Object.keys(m.terrain.heights || {}).length >= 1, `${name} has heights`);
    const stairs = m.terrain.stairs || [];
    assert.ok(stairs.length >= 1, `${name} has stairs`);
    if (expectedIndependent) {
      assert.ok(stairs.length >= 2, `${name} challenge includes both descending and ascending stairs`);
    }

    const goalPad = m.townLessonMeta.goalPad;
    assert.ok(goalPad && m.grid[goalPad.y][goalPad.x] === "R", `${name} goalPad matches R`);
    assert.ok(m.worldProps.some((prop) => prop.kind === "plank-bridge"), `${name} has plank-bridge`);
    assert.ok(
      m.worldProps.some((prop) => prop.kind === "farm-plot" && prop.unlockAt === 1),
      `${name} has farm-plot unlockAt:1`
    );
    assert.ok(
      m.worldProps.some((prop) => (
        prop.kind === "farm-plot"
        && prop.unlockAt === 2
        && prop.requireArrival === true
        && prop.goalPad?.x === goalPad.x
        && prop.goalPad?.y === goalPad.y
      )),
      `${name} has farm-plot unlockAt:2 requireArrival`
    );
    assert.ok(
      m.worldProps.some((prop) => (
        prop.kind === "windmill"
        && prop.requiredCollected === 2
        && prop.goalPad?.x === goalPad.x
        && prop.goalPad?.y === goalPad.y
      )),
      `${name} has windmill linked to goalPad`
    );

    WorldRules.validate({ grid: m.grid, start: m.startOverride, startDir: m.startDir, terrain: m.terrain }, m.terrain);
    assert.equal(TownRules.validate(m.town, m.grid), true);

    const fp = Ev.fingerprint(m);
    assert.equal(fps.has(fp), false, `${name} fingerprint must be unique`);
    fps.add(fp);
    startDirs.add(m.startDir);
  }

  // All 4 directions E, N, W, S covered across guided + 3 challenge variants
  assert.deepEqual([...startDirs].sort(), ["E", "N", "S", "W"]);

  // Fingerprint sensitivity checks
  const mutDir = plain(guidedM);
  mutDir.startDir = "N";
  assert.notEqual(Ev.fingerprint(mutDir), guidedFp);

  const mutTarget = plain(guidedM);
  mutTarget.targetPositions[0].x += 1;
  assert.notEqual(Ev.fingerprint(mutTarget), guidedFp);

  const mutStair = plain(guidedM);
  mutStair.terrain.stairs = [];
  assert.notEqual(Ev.fingerprint(mutStair), guidedFp);

  const mutGoal = plain(guidedM);
  mutGoal.semanticConstraints.goalPad.x = 5;
  assert.notEqual(Ev.fingerprint(mutGoal), guidedFp);

  const mutVisualOnly = plain(guidedM);
  mutVisualOnly.town.zones["1,5"] = "plaza";
  assert.equal(Ev.fingerprint(mutVisualOnly), guidedFp);
});

// ---------------------------------------------------------------------------
// 2. Reference solutions across all 4 phases/variants -> mastered === true
// ---------------------------------------------------------------------------
{
  const p = E.profile();
  const g = await runLesson(p, (d) => setCommands(d, L02.authorCommands("guided", 0).map((c) => c.action)));
  check("fixture 1a: guided reference solution picks 2 seeds, crosses bridge/stairs, uses both turns in place", () => {
    assert.equal(g.execution.error, null);
    assert.equal(g.attempt.worldSuccess, true);
    assert.equal(g.attempt.success, true, g.attempt.failure);
    assert.equal(g.attempt.initialDirection, "E");
    assert.equal(g.attempt.turnStayed, true);
    assert.ok(g.attempt.turnEvidence.leftTurnCount >= 1);
    assert.ok(g.attempt.turnEvidence.rightTurnCount >= 1);
    assert.equal(g.attempt.turnEvidence.hasRedundantSpin, false);
    assert.equal(g.attempt.turnEvidence.windmillFast, true);
    assert.equal(g.attempt.turnEvidence.bloomedPlots, 2);
    assert.ok(g.execution.events.some((e) => e.type === "collect" && /已拾取 1 \/ 2 袋种子/.test(e.message)));
    assert.ok(g.execution.events.some((e) => e.type === "collect" && /已拾取 2 \/ 2 袋种子/.test(e.message)));
    assert.equal(p.completed, true);
    assert.equal(p.guidedComplete, true);
    assert.equal(p.mastered, false);
  });

  // Verify every turn event keeps (x, y) identical before and after
  check("fixture 1b: every turn event preserves position (x, y) with zero displacement", () => {
    const events = g.execution.events;
    let turnCount = 0;
    events.forEach((ev, idx) => {
      if (ev.type !== "turn") return;
      turnCount += 1;
      const before = idx > 0 ? events[idx - 1].state : g.m.startOverride;
      assert.equal(ev.state.x, before.x);
      assert.equal(ev.state.y, before.y);
      assert.equal(ev.transition.from.x, ev.transition.to.x);
      assert.equal(ev.transition.from.y, ev.transition.to.y);
    });
    assert.ok(turnCount >= 2);
  });

  p.phase = "challenge";
  p.variant = 0;
  const c0 = await runLesson(p, (d) => setCommands(d, L02.authorCommands("challenge", 0).map((c) => c.action)));
  check("fixture 1c: independent challenge variant 0 (startDir=N) passes and grants mastery", () => {
    assert.equal(c0.m.startDir, "N");
    assert.equal(c0.m.early.independent, true);
    assert.equal(c0.execution.error, null);
    assert.equal(c0.attempt.worldSuccess, true);
    assert.equal(c0.attempt.success, true, c0.attempt.failure);
    assert.ok(c0.attempt.turnEvidence.leftTurnCount >= 1);
    assert.ok(c0.attempt.turnEvidence.rightTurnCount >= 1);
    assert.equal(c0.attempt.turnStayed, true);
    assert.notEqual(c0.attempt.fingerprint, g.attempt.fingerprint);
    assert.equal(p.mastered, true);
  });

  for (const [variant, expectedDir] of [[1, "W"], [2, "S"]]) {
    const vp = E.profile();
    v23Adapter.mission(base, vp);
    vp.phase = "challenge";
    vp.variant = variant;
    const cv = await runLesson(vp, (d) => setCommands(d, L02.authorCommands("challenge", variant).map((c) => c.action)));
    check(`fixture 1d: challenge variant ${variant} (startDir=${expectedDir}) passes with left & right turns`, () => {
      assert.equal(cv.m.startDir, expectedDir);
      assert.equal(cv.m.early.independent, true);
      assert.equal(cv.execution.error, null);
      assert.equal(cv.attempt.worldSuccess, true);
      assert.equal(cv.attempt.success, true, cv.attempt.failure);
      assert.ok(cv.attempt.turnEvidence.leftTurnCount >= 1);
      assert.ok(cv.attempt.turnEvidence.rightTurnCount >= 1);
      assert.equal(cv.attempt.turnStayed, true);
      assert.equal(cv.attempt.turnEvidence.hasRedundantSpin, false);
    });
  }
}

// ---------------------------------------------------------------------------
// 3. Misconceptions & Concept Gate Edge Cases (executed in real Skulpt)
// ---------------------------------------------------------------------------
{
  // 3a. Confusing camera left/right with Nova's left/right -> wrong branch failure
  const pWrongGuided = E.profile();
  const wrongGuidedCmds = L02.authorCommands("guided", 0).map((c) => c.action);
  wrongGuidedCmds[1] = "right"; // At (2,5) facing E, turning right goes South onto decoy (2,6)->(2,7) #
  const wrongGuided = await runLesson(pWrongGuided, (d) => setCommands(d, wrongGuidedCmds));
  check("fixture 2a: guided wrong turn (right instead of left) enters decoy branch and fails", () => {
    assert.ok(wrongGuided.execution.error);
    assert.equal(wrongGuided.attempt.worldSuccess, false);
    assert.equal(wrongGuided.attempt.success, false);
    assert.equal(wrongGuided.execution.events.at(-1).type, "collision-fail");
    assert.equal(wrongGuided.attempt.errorCode, "terrain");
    assert.match(v23Adapter.feedback(wrongGuided.m, pWrongGuided, wrongGuided.attempt), /朝向为准/);
  });

  // 3b. Challenge variant 0 (108 deg rotated camera, startDir=N): turning left instead of right enters west decoy
  const pWrongC0 = E.profile();
  v23Adapter.mission(base, pWrongC0);
  pWrongC0.phase = "challenge";
  pWrongC0.variant = 0;
  const wrongC0Cmds = L02.authorCommands("challenge", 0).map((c) => c.action);
  wrongC0Cmds[2] = "left"; // At (1,4) facing N, turning left goes West onto decoy (0,4) where collect fails
  const wrongC0 = await runLesson(pWrongC0, (d) => setCommands(d, wrongC0Cmds));
  check("fixture 2b: challenge 0 (108 deg camera) camera-left confusion goes down wrong branch and fails", () => {
    assert.ok(wrongC0.execution.error);
    assert.equal(wrongC0.attempt.worldSuccess, false);
    assert.equal(wrongC0.attempt.success, false);
    assert.equal(wrongC0.execution.events.at(-1).type, "action-fail");
    assert.equal(wrongC0.attempt.errorCode, "empty-collect");
  });

  // 3c. Challenge variant 1 (startDir=W): turning right instead of left at (4,5) enters north decoy toward river
  const pWrongC1 = E.profile();
  v23Adapter.mission(base, pWrongC1);
  pWrongC1.phase = "challenge";
  pWrongC1.variant = 1;
  const wrongC1 = await runLesson(pWrongC1, (d) => setCommands(d, ["move", "move", "right", "move", "move"]));
  check("fixture 2c: challenge 1 wrong turn enters decoy toward river and fails", () => {
    assert.ok(wrongC1.execution.error);
    assert.equal(wrongC1.attempt.worldSuccess, false);
    assert.equal(wrongC1.execution.events.at(-1).type, "collision-fail");
    assert.equal(wrongC1.attempt.errorCode, "terrain");
  });

  // 3c2. Challenge variant 2 (startDir=S): turning right instead of left at (1,2) enters west decoy
  const pWrongC2 = E.profile();
  v23Adapter.mission(base, pWrongC2);
  pWrongC2.phase = "challenge";
  pWrongC2.variant = 2;
  const wrongC2Cmds = L02.authorCommands("challenge", 2).map((c) => c.action);
  wrongC2Cmds[1] = "right"; // At (1,2) facing S, right goes West onto decoy (0,2) where collect fails
  const wrongC2 = await runLesson(pWrongC2, (d) => setCommands(d, wrongC2Cmds));
  check("fixture 2c2: challenge 2 (startDir=S) wrong turn enters west decoy and fails", () => {
    assert.ok(wrongC2.execution.error);
    assert.equal(wrongC2.attempt.worldSuccess, false);
    assert.equal(wrongC2.attempt.errorCode, "empty-collect");
  });

  // 3d. Missing seed collection -> reaches R without collecting all seeds
  const pMissedSeed = E.profile();
  const missedCmds = L02.authorCommands("guided", 0)
    .map((c) => c.action)
    .filter((a) => a !== "collect");
  const missedRes = await runLesson(pMissedSeed, (d) => setCommands(d, missedCmds));
  check("fixture 2d: arriving at goal R without collecting seeds fails worldSuccess cleanly", () => {
    assert.equal(missedRes.execution.error, null);
    assert.equal(missedRes.attempt.turnEvidence.atGoal, true);
    assert.equal(missedRes.attempt.turnEvidence.collectedCount, 0);
    assert.equal(missedRes.attempt.turnEvidence.windmillFast, false);
    assert.equal(missedRes.attempt.worldSuccess, false);
    assert.equal(missedRes.attempt.success, false);
    assert.match(missedRes.attempt.failure, /种子/);
  });

  // 3e. Missing 1 seed (collects #1, skips #2) -> only 1 farm-plot blooms, worldSuccess=false
  const pOneSeed = E.profile();
  const oneSeedCmds = L02.authorCommands("guided", 0).map((c) => c.action);
  const secondCollectIdx = oneSeedCmds.lastIndexOf("collect");
  oneSeedCmds.splice(secondCollectIdx, 1);
  const oneSeedRes = await runLesson(pOneSeed, (d) => setCommands(d, oneSeedCmds));
  check("fixture 2e: collecting only 1 of 2 seeds fails worldSuccess and keeps second plot locked", () => {
    assert.equal(oneSeedRes.execution.error, null);
    assert.equal(oneSeedRes.attempt.turnEvidence.collectedCount, 1);
    assert.equal(oneSeedRes.attempt.turnEvidence.bloomedPlots, 1);
    assert.equal(oneSeedRes.attempt.turnEvidence.windmillFast, false);
    assert.equal(oneSeedRes.attempt.worldSuccess, false);
    assert.equal(oneSeedRes.attempt.success, false);
  });

  // 3f. Empty collect & duplicate collect produce seed-specific messages
  const pEmptyCollect = E.profile();
  const emptyRes = await runLesson(pEmptyCollect, (d) => setCommands(d, ["move", "collect"]));
  const pDupCollect = E.profile();
  const dupRes = await runLesson(pDupCollect, (d) => setCommands(d, ["move", "left", "move", "move", "collect", "collect"]));
  check("fixture 2f: empty-collect and duplicate-collect execute in Skulpt with seed wording", () => {
    assert.equal(emptyRes.attempt.errorCode, "empty-collect");
    assert.match(emptyRes.execution.error, /种子/);
    assert.equal(dupRes.attempt.errorCode, "duplicate-collect");
    assert.match(dupRes.execution.error, /这袋种子已经拾取过了/);
  });

  // 3g. Turn only without moving (cannot reach targets) & climbing cliff without stair
  const pTurnOnly = E.profile();
  const turnOnlyRes = await runLesson(pTurnOnly, (d) => setCommands(d, ["left", "right"]));
  const pCliff = E.profile();
  const cliffRes = await runLesson(pCliff, (d) => setCommands(d, ["move", "left", "move", "move", "collect", "right", "move", "move", "collect", "move"]));
  check("fixture 2g: turning without moving fails goal and crossing height cliff without stair hits collision-fail", () => {
    assert.equal(turnOnlyRes.attempt.worldSuccess, false);
    assert.equal(turnOnlyRes.attempt.turnEvidence.atGoal, false);
    assert.equal(cliffRes.execution.events.at(-1).type, "collision-fail");
    assert.equal(cliffRes.attempt.errorCode, "terrain");
    assert.match(cliffRes.execution.error, /台阶/);
  });

  // 3h. Redundant full-circle spin (4x left), 270-deg 3x spin, or cancellation spin rejected; clean 180 U-turn detour allowed
  const pFullSpin = E.profile();
  const fullSpinCmds = [...L02.authorCommands("guided", 0).map((c) => c.action), "left", "left", "left", "left"];
  const fullSpinRes = await runLesson(pFullSpin, (d) => setCommands(d, fullSpinCmds), { limitOverride: 30 });
  const pCancelSpin = E.profile();
  const cancelSpinCmds = ["left", "right", ...L02.authorCommands("guided", 0).map((c) => c.action)];
  const cancelSpinRes = await runLesson(pCancelSpin, (d) => setCommands(d, cancelSpinCmds), { limitOverride: 30 });
  const pTripleSpin = E.profile();
  const tripleSpinCmds = L02.authorCommands("guided", 0).map((c) => c.action);
  tripleSpinCmds.splice(5, 1, "left", "left", "left"); // Replace right at (2,3) with 3x left
  const tripleSpinRes = await runLesson(pTripleSpin, (d) => setCommands(d, tripleSpinCmds), { limitOverride: 30 });
  const pDetourUturn = E.profile();
  const detourCmds = [
    "move", "right", "move", "left", "left", "move", "move", "move", "collect",
    "right", "move", "move", "collect",
    "right", "move", "move", "left", "move", "move", "left", "move"
  ];
  const detourRes = await runLesson(pDetourUturn, (d) => setCommands(d, detourCmds), { limitOverride: 30 });
  check("fixture 2h: redundant full-circle/270-deg/cancellation spins rejected, while valid 180 U-turn detour passes", () => {
    assert.equal(fullSpinRes.execution.error, null);
    assert.equal(fullSpinRes.attempt.worldSuccess, true);
    assert.equal(fullSpinRes.attempt.success, false);
    assert.equal(fullSpinRes.attempt.turnEvidence.hasRedundantSpin, true);
    assert.match(fullSpinRes.attempt.failure, /空转|整圈/);

    assert.equal(cancelSpinRes.execution.error, null);
    assert.equal(cancelSpinRes.attempt.worldSuccess, true);
    assert.equal(cancelSpinRes.attempt.success, false);
    assert.equal(cancelSpinRes.attempt.turnEvidence.hasRedundantSpin, true);

    assert.equal(tripleSpinRes.execution.error, null);
    assert.equal(tripleSpinRes.attempt.worldSuccess, true);
    assert.equal(tripleSpinRes.attempt.success, false);
    assert.equal(tripleSpinRes.attempt.turnEvidence.hasRedundantSpin, true);

    assert.equal(detourRes.execution.error, null);
    assert.equal(detourRes.attempt.worldSuccess, true);
    assert.equal(detourRes.attempt.success, true, detourRes.attempt.failure);
    assert.equal(detourRes.attempt.turnEvidence.hasRedundantSpin, false);
  });
}

// ---------------------------------------------------------------------------
// 4. Strong-hint isolation, reload persistence, v2.2/v1.8 regression
// ---------------------------------------------------------------------------
{
  const p = E.profile();
  const mG = v23Adapter.mission(base, p);
  v23Adapter.reference(mG, p);
  assert.equal(p.assisted, true, "reference() immediately marks assisted=true");
  const gAssisted = await runLesson(p, null);
  assert.equal(gAssisted.attempt.success, true);
  assert.equal(p.guidedComplete, true);
  assert.equal(p.mastered, false);

  p.phase = "challenge";
  p.variant = 0;
  const mC0 = v23Adapter.mission(base, p);
  v23Adapter.reference(mC0, p);
  await runLesson(p, null);
  assert.equal(p.mastered, false, "assisted challenge 0 must not grant mastery");

  // Switch away and back to exposed variant 0 -> still assisted, manual retry still blocked from mastery
  p.phase = "guided";
  v23Adapter.mission(base, p);
  p.phase = "challenge";
  p.variant = 0;
  v23Adapter.mission(base, p);
  assert.equal(p.assisted, true, "returning to exposed fingerprint keeps assisted=true");
  await runLesson(p, (d) => setCommands(d, L02.authorCommands("challenge", 0).map((c) => c.action)));
  assert.equal(p.mastered, false, "retrying same exposed challenge cannot grant mastery");

  // Switch to unexposed variant 1 -> solve independently -> mastered!
  p.phase = "challenge";
  p.variant = 1;
  const mC1 = v23Adapter.mission(base, p);
  assert.equal(p.assisted, false);
  await runLesson(p, (d) => setCommands(d, L02.authorCommands("challenge", 1).map((c) => c.action)));
  assert.equal(p.mastered, true);

  const reloaded = E.profile(JSON.parse(JSON.stringify(p)));
  v23Adapter.reconcile(reloaded);
  const reloadedM = v23Adapter.mission(base, reloaded);
  const archivedP = E.profile({ version: E.version, contentRevision: "2.2-02.1", mastered: true, attempts: [] });
  v23Adapter.mission(base, archivedP);
  check("fixture 3: strong-hint isolation, revision archival, and reload persistence preserve drafts, attempts, and mastery", () => {
    assert.equal(reloaded.contentRevision, "2.3-02.1");
    assert.equal(reloaded.mastered, true);
    assert.ok(reloaded.attempts.length >= 3);
    assert.ok(reloaded.attempts.every((a) => Array.isArray(a.trace) && a.trace.length === 0));
    assert.ok(Object.keys(reloaded.townDrafts || {}).length >= 3);
    assert.equal(reloadedM.early.key, mC1.early.key);
    assert.equal(archivedP.contentRevision, "2.3-02.1");
    assert.equal(archivedP.mastered, false);
    assert.ok(archivedP.contentArchives["2.2-02.1"]);
  });
}

// Default Lesson 2 regression check in same context (no ?ver=)
{
  ctx.location.search = "";
  const defaultAdapter = SL.get(2);
  const pDefault = E.profile();
  const resDefault = await runLesson(pDefault, (d, m) => defaultAdapter.reference(m, pDefault), {}, defaultAdapter);
  check("fixture 4: default lesson 02 (v2.2 / v1.8) still runs unaffected without ?ver=", () => {
    assert.match(defaultAdapter.revision, /^(?:1\.8|2\.2)-02\./);
    assert.equal(resDefault.attempt.worldSuccess, true);
    assert.equal(resDefault.attempt.success, true);
  });
  ctx.location.search = "?lesson=course-02&ver=2.3";
}

// ---------------------------------------------------------------------------
// 5. Edit, source validation, UI builder/render/minimap & static guards
// ---------------------------------------------------------------------------
check("fixture 5: edit operations, limit guard, UI builder/render, minimap & XSS escaping", () => {
  const p = E.profile();
  const m = v23Adapter.mission(base, p);
  assert.throws(() => v23Adapter.source(m, v23Adapter.draft(p)), /指令/);

  assert.equal(v23Adapter.edit(m, p, { action: "add", value: "move" }).reset, true);
  assert.equal(v23Adapter.edit(m, p, { action: "add", value: "left" }).reset, true);
  const firstId = v23Adapter.draft(p).commands[0].id;
  assert.equal(v23Adapter.edit(m, p, { action: "select", value: firstId }).reset, false);
  assert.equal(v23Adapter.edit(m, p, { action: "add", value: "right" }).reset, true);
  assert.equal(v23Adapter.draft(p).commands[0].id, firstId, "in-place replace preserves command id");
  assert.equal(v23Adapter.draft(p).commands[0].action, "right");

  assert.equal(v23Adapter.edit(m, p, { action: "undo" }).reset, true);
  assert.equal(v23Adapter.draft(p).commands[0].action, "move");
  assert.equal(v23Adapter.edit(m, p, { action: "clear" }).reset, true);
  assert.equal(v23Adapter.draft(p).commands.length, 0);

  for (let i = 0; i < m.limit; i += 1) {
    assert.equal(v23Adapter.edit(m, p, { action: "add", value: "move" }).reset, true);
  }
  const overflow = v23Adapter.edit(m, p, { action: "add", value: "move" });
  assert.equal(overflow.reset, false);
  assert.match(overflow.notice, /最多放/);
  const fullId = v23Adapter.draft(p).commands[0].id;
  v23Adapter.edit(m, p, { action: "select", value: fullId });
  assert.equal(v23Adapter.edit(m, p, { action: "add", value: "left" }).reset, true, "replacing while full is allowed");
  assert.equal(v23Adapter.draft(p).commands[0].action, "left");

  v23Adapter.edit(m, p, { action: "clear" });
  setCommands(v23Adapter.draft(p), L02.authorCommands("guided", 0).map((c) => c.action));

  const view = v23Adapter.builder(m, p, {
    running: false,
    notice: "提示<script>alert(1)</script>",
    playback: {
      event: {
        line: 5,
        programStep: "command-5",
        message: "第 5 行 collect()：已拾取 1 / 2 袋种子。",
        state: { x: 2, y: 3, directionName: "N", collectedKeys: ["2,3"] }
      }
    }
  });
  assert.equal(view.hideFunctionTab, true);
  assert.equal(view.count, 17);
  assert.match(view.palette, /data-value="move"/);
  assert.match(view.palette, /data-value="left"/);
  assert.match(view.palette, /data-value="right"/);
  assert.match(view.palette, /data-value="collect"/);
  assert.match(view.palette, /拾取种子/);
  assert.match(view.list, /class="program-replace" data-lesson-action="select"/);
  assert.match(view.feedback, /种子 1\/2/);
  assert.match(view.feedback, /花田开花 1\/2/);
  assert.match(view.feedback, /&lt;script&gt;alert\(1\)&lt;\/script&gt;/);

  const html = v23Adapter.render(m, p, {
    storage: "已自动保存",
    running: false,
    playback: {
      event: {
        line: 17,
        state: { x: 6, y: 4, directionName: "N", collectedKeys: ["2,3", "4,3"] }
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
  for (const marker of ["桥", "阶", "风*", "花", "终", "↑"]) {
    assert.ok(html.includes(marker), `minimap includes ${marker}`);
  }

  // Challenge render explicitly notes 108° camera rotation
  const pChal = E.profile();
  v23Adapter.mission(base, pChal);
  pChal.phase = "challenge";
  pChal.variant = 0;
  const mChal = v23Adapter.mission(base, pChal);
  const htmlChal = v23Adapter.render(mChal, pChal, {});
  assert.match(htmlChal, /108°/);
});

{
  const sources = await Promise.all([
    read("signal-runner-node/town-lessons-v23/lesson-02.js"),
    read("signal-runner-node/town-lessons-v23/lesson-02-ui.js")
  ]);
  check("fixture 6: lesson-02 and lesson-02-ui contain no .html/.js/.css literals, no beacon, and no .worldProps reads", () => {
    for (const src of sources) {
      for (const match of src.matchAll(/(["'])([^"'\n]+)\1/g)) {
        const literal = match[2];
        assert.equal(
          /\.(?:css|html|js)(?:[?#].*)?$/i.test(literal),
          false,
          `forbidden asset literal: ${literal}`
        );
      }
      assert.equal(/\bbeacon\b/i.test(src), false, "must not mention beacon");
      assert.equal(/(?:\?\.|\.)\s*worldProps\b(?!\s*=(?!=))/.test(src), false, "must not read .worldProps");
    }
  });
}

// ---------------------------------------------------------------------------
// 6. Full 3D world-scene.js diorama render check (< 1500 meshes, 108 deg camera, farm-plot & windmill)
// ---------------------------------------------------------------------------
{
  const warnings = [];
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
      lookAt() {
        lastCameraPos = { x: this.position.x, y: this.position.y, z: this.position.z };
      }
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
    "signal-runner-node/world-props/farm-plot.js",
    "signal-runner-node/world-props/windmill.js",
    "signal-runner-node/world-props/plank-bridge.js",
    "signal-runner-node/world-scene.js"
  ]) {
    vm.runInContext(await read(file), sceneCtx, { filename: file });
  }

  function parseGrid(source, targetPositions = []) {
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
    for (const target of targetPositions) {
      data.beacons.set(`${target.x},${target.y}`, { x: target.x, y: target.y });
    }
    return data;
  }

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

  check("fixture 7: world-scene.js renders 4 diorama variants (< 1500 meshes), triggers 108 deg camera, blooms plots & speeds windmill", () => {
    let guidedCam = null;
    for (const { name, m } of scenarios) {
      const grid = parseGrid(m.grid, m.targetPositions);
      const goalPad = m.townLessonMeta.goalPad;
      const seedKeys = m.targetPositions.map((pt) => `${pt.x},${pt.y}`);

      const simInit = {
        x: m.startOverride.x,
        y: m.startOverride.y,
        dir: m.startDir,
        shield: 0,
        path: [],
        collected: new Set(),
        grid
      };
      scene.render(simInit, m, {});
      assert.ok(sceneCtx.__cqp3d.meshes > 0 && sceneCtx.__cqp3d.meshes < 1500, `${name} initial meshes=${sceneCtx.__cqp3d.meshes}`);
      assert.ok((sceneCtx.__cqp3d.props["plank-bridge"] || 0) >= 1, `${name} renders plank-bridge`);
      assert.equal(sceneCtx.__cqp3d.props["farm-plot"], 2, `${name} renders 2 farm-plots`);
      assert.equal(sceneCtx.__cqp3d.props.windmill, 1, `${name} renders 1 windmill`);

      const rootInit = capturedScene.children[0];
      const seedNodes = rootInit.children.filter((n) => n.userData?.kind === "collectible");
      assert.equal(seedNodes.length, 2, `${name} renders 2 seed collectibles`);
      assert.ok(seedNodes.every((n) => n.userData.collectibleKind === "seed" && n.userData.collected === false));

      const plotsInit = rootInit.children.filter((n) => n.userData?.kind === "farm-plot");
      const wmInit = rootInit.children.find((n) => n.userData?.kind === "windmill");
      assert.equal(plotsInit.every((n) => n.userData.bloomed === false), true, `${name} plots start unbloomed`);
      assert.equal(wmInit?.userData?.fastSpin, false, `${name} windmill starts slow`);

      if (name === "guided") {
        guidedCam = { ...lastCameraPos };
      } else if (name === "challenge-0") {
        const angle = Math.atan2(lastCameraPos.z, lastCameraPos.x) - Math.atan2(guidedCam.z, guidedCam.x);
        const norm = ((angle + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
        assert.ok(Math.abs(Math.abs(norm) - Math.PI * 0.6) < 0.05, `challenge-0 camera rotates 108 deg (delta=${norm})`);
      }

      // Mid-run with 1 seed collected -> plot 1 blooms, plot 2 stays unbloomed
      scene.render({ ...simInit, collected: new Set([seedKeys[0]]) }, m, {
        playback: {
          event: {
            state: { x: m.targetPositions[0].x, y: m.targetPositions[0].y, directionName: m.startDir, collectedKeys: [seedKeys[0]] }
          }
        }
      });
      const plotsMid = capturedScene.children[0].children.filter((n) => n.userData?.kind === "farm-plot");
      assert.equal(plotsMid.filter((n) => n.userData.bloomed).length, 1, `${name} 1 seed blooms first plot only`);

      // Mid-run with 2 seeds collected BEFORE reaching goalPad -> plot 2 & windmill still wait for arrival
      scene.render({ ...simInit, x: m.targetPositions[1].x, y: m.targetPositions[1].y, collected: new Set(seedKeys) }, m, {
        playback: {
          event: {
            state: { x: m.targetPositions[1].x, y: m.targetPositions[1].y, directionName: m.startDir, collectedKeys: seedKeys }
          }
        }
      });
      const rootPreGoal = capturedScene.children[0];
      const plotsPreGoal = rootPreGoal.children.filter((n) => n.userData?.kind === "farm-plot");
      const wmPreGoal = rootPreGoal.children.find((n) => n.userData?.kind === "windmill");
      assert.equal(plotsPreGoal.filter((n) => n.userData.bloomed).length, 1, `${name} 2 seeds off-goal keeps plot 2 unbloomed`);
      assert.equal(wmPreGoal?.userData?.fastSpin, false, `${name} 2 seeds off-goal keeps windmill slow`);

      // Completed at goalPad with 2 seeds -> both plots bloom & windmill spins fast
      scene.render({ ...simInit, x: goalPad.x, y: goalPad.y, collected: new Set(seedKeys) }, m, {
        playback: {
          event: {
            state: { x: goalPad.x, y: goalPad.y, directionName: "N", collectedKeys: seedKeys }
          }
        }
      });
      assert.ok(sceneCtx.__cqp3d.meshes > 0 && sceneCtx.__cqp3d.meshes < 1500, `${name} done meshes=${sceneCtx.__cqp3d.meshes}`);
      const rootDone = capturedScene.children[0];
      const plotsDone = rootDone.children.filter((n) => n.userData?.kind === "farm-plot");
      const wmDone = rootDone.children.find((n) => n.userData?.kind === "windmill");
      assert.equal(plotsDone.every((n) => n.userData.bloomed === true), true, `${name} both plots bloom at goal`);
      assert.equal(wmDone?.userData?.fastSpin, true, `${name} windmill speeds up at goal`);
    }
    assert.equal(warnings.length, 0, `unexpected prop warnings: ${warnings.join("; ")}`);
  });
}

console.log(`v23-lesson-02: ${passed} checks passed.`);
