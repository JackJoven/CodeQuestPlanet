import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";

const root = new URL("../../", import.meta.url);
const read = (path) => readFile(new URL(path, root), "utf8");
const plain = (value) => JSON.parse(JSON.stringify(value));

function makeContext(search = "?lesson=course-04&ver=2.3") {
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
  "signal-runner-node/navigation-lessons.js",
  "signal-runner-node/navigation-lessons-ui.js",
  "signal-runner-node/course-data.js",
  "signal-runner-node/v16-course-overrides.js",
  "signal-runner-node/early-lessons.js",
  "signal-runner-node/town-lessons-v23/lesson-04.js",
  "signal-runner-node/town-lessons-v23/lesson-04-ui.js"
];

const preloadedScripts = await Promise.all(scripts.map(async (file) => ({ file, src: await read(file) })));
for (const { file, src } of preloadedScripts) {
  vm.runInContext(src, ctx, { filename: file });
}

const E = ctx.CodeQuestEarlyLessons;
const Ev = ctx.CodeQuestEvidence;
const SL = ctx.CodeQuestStructuredLessons;
const WorldRules = ctx.CodeQuestWorldRules;
const TownRules = ctx.CodeQuestTownRules;
const L4 = ctx.CodeQuestTownV23Lesson04;
const L4UI = ctx.CodeQuestTownV23Lesson04UI;
const base = ctx.SignalRunnerCourseData.missions[3];

assert.equal(base.id, "course-04", "course-data mission index 3 must be course-04");

let passed = 0;
function check(name, fn) {
  fn();
  passed += 1;
  console.log(`✓ ${name}`);
}

const v23Adapter = SL.getVariant("2.3", 4);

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

function makeProgress(phase = "guided", variant = 0) {
  const p = E.profile();
  p.contentRevision = "2.3-04.1";
  p.phase = phase;
  p.variant = variant;
  return p;
}

function flipTurn(action) {
  return action === "left" ? "right" : action === "right" ? "left" : action;
}

// ---------------------------------------------------------------------------
// 1. Version routing & default Lesson 4 isolation
// ---------------------------------------------------------------------------
check("variant 2.3 lesson 04 registers revision 2.3-04.1", () => {
  assert.ok(L4 && L4.revision === "2.3-04.1");
  assert.ok(L4UI && typeof L4UI.render === "function");
  assert.equal(v23Adapter?.revision, "2.3-04.1");
  assert.equal(SL.get(4), v23Adapter);

  const m23 = E.mission(base, makeProgress("guided", 0));
  assert.equal(m23.contentRevision, "2.3-04.1");
  assert.equal(m23.lessonNo, 4);
});

{
  const defaultCtx = makeContext("?lesson=course-04");
  for (const { file, src } of preloadedScripts) {
    vm.runInContext(src, defaultCtx, { filename: file });
  }
  check("default route (?lesson=course-04 without ver=2.3) isolates v2.3 and keeps 1.8-04.2", () => {
    assert.equal(defaultCtx.CodeQuestStructuredLessons.get(4)?.revision, "1.8-04.2");
    assert.equal(defaultCtx.CodeQuestStructuredLessons.getVariant("2.3", 4).revision, "2.3-04.1");
    const pDefault = defaultCtx.CodeQuestEarlyLessons.profile();
    const mDefault = defaultCtx.CodeQuestEarlyLessons.mission(
      defaultCtx.SignalRunnerCourseData.missions[3],
      pDefault
    );
    assert.equal(mDefault.contentRevision, "1.8-04.2");
  });
}

// ---------------------------------------------------------------------------
// 2. All 4 diorama scenarios: 4-zone, plank-bridge, stairs, windmill, farm-plot, canal, rules, fingerprints
// ---------------------------------------------------------------------------
const scenarioSpecs = [
  { name: "guided", phase: "guided", variant: 0 },
  { name: "variant-0", phase: "challenge", variant: 0 },
  { name: "variant-1", phase: "challenge", variant: 1 },
  { name: "variant-2", phase: "challenge", variant: 2 }
];
const allScenarios = scenarioSpecs.map((spec) => ({
  ...spec,
  m: v23Adapter.mission(base, makeProgress(spec.phase, spec.variant))
}));

check("all 4 scenarios pass WorldRules & TownRules, have 4 diorama zones, wood collectible, bridges, stairs, windmill, farm-plot, canal & unique fingerprints", () => {
  const fps = new Set();
  for (const { name, m } of allScenarios) {
    assert.equal(m.grid.length, 8, `${name} height=8`);
    for (const row of m.grid) assert.equal(row.length, 8, `${name} width=8`);
    assert.ok(m.grid.some((r) => r.includes("~")), `${name} contains river ~`);
    assert.equal(m.town?.diorama, true, `${name} diorama flag`);
    assert.equal(m.town?.collectibleKind, "wood", `${name} collectibleKind=wood`);
    assert.equal(m.required, 1, `${name} required=1`);
    assert.deepEqual(plain(L4.ALLOWED_COMMANDS), ["move", "left", "right", "collect"]);

    WorldRules.validate({ grid: m.grid, start: m.startOverride, startDir: m.startDir, terrain: m.terrain }, m.terrain);
    assert.equal(TownRules.validate(m.town, m.grid), true, `${name} TownRules valid`);

    const zoneTypes = new Set(Object.values(m.town?.zones || {}));
    for (const reqZone of ["workshop", "plaza", "fort", "farm"]) {
      assert.equal(zoneTypes.has(reqZone), true, `${name} has zone ${reqZone}`);
    }

    assert.ok(Object.keys(m.terrain?.heights || {}).length >= 1, `${name} has elevated terrain`);
    assert.ok((m.terrain?.stairs || []).length >= 1, `${name} has terrain stairs`);

    const propKinds = new Set((m.worldProps || []).map((pr) => pr?.kind));
    for (const kind of ["plank-bridge", "windmill", "farm-plot", "canal", "house-blue"]) {
      assert.equal(propKinds.has(kind), true, `${name} has prop ${kind}`);
    }
    const windmill = m.worldProps.find((pr) => pr.kind === "windmill");
    assert.equal(windmill.spinOnComplete, true, `${name} windmill spinOnComplete`);
    assert.deepEqual(plain(windmill.goalPad), plain(m.targetPositions[0]), `${name} windmill goalPad matches target`);
    const farmPlot = m.worldProps.find((pr) => pr.kind === "farm-plot");
    assert.equal(farmPlot.unlockAt, 1, `${name} farm-plot unlockAt=1`);

    const meta = m.townLessonMeta;
    assert.ok(meta.faultStep >= 1 && meta.faultStep <= meta.faulty.length, `${name} faultStep in range`);
    assert.equal(meta.faulty.length, meta.correct.length, `${name} faulty length equals correct length`);
    let diffCount = 0;
    let diffIdx = -1;
    meta.faulty.forEach((cmd, i) => {
      if (cmd !== meta.correct[i]) {
        diffCount += 1;
        diffIdx = i;
      }
    });
    assert.equal(diffCount, 1, `${name} faulty differs from correct at exactly 1 step`);
    assert.equal(diffIdx, meta.faultStep - 1, `${name} diff index matches faultStep - 1`);

    const fp = Ev.fingerprint(m);
    assert.equal(fps.has(fp), false, `${name} unique fingerprint`);
    fps.add(fp);

    const mutatedDir = plain(m);
    mutatedDir.startDir = m.startDir === "E" ? "S" : "E";
    const mutatedTarget = plain(m);
    mutatedTarget.targetPositions[0].x = (mutatedTarget.targetPositions[0].x + 1) % 8;
    const mutatedStair = plain(m);
    mutatedStair.terrain.stairs = [];
    const mutatedCollectible = plain(m);
    mutatedCollectible.town.collectibleKind = "bread";
    assert.notEqual(Ev.fingerprint(mutatedDir), fp, `${name} fingerprint tracks startDir`);
    assert.notEqual(Ev.fingerprint(mutatedTarget), fp, `${name} fingerprint tracks targetPositions`);
    assert.notEqual(Ev.fingerprint(mutatedStair), fp, `${name} fingerprint tracks stairs`);
    assert.notEqual(Ev.fingerprint(mutatedCollectible), fp, `${name} fingerprint tracks collectibleKind`);
  }
});

// ---------------------------------------------------------------------------
// 3. Guided + 3 Challenge variants: run faulty starter -> record debugRuns -> mark diagnosis -> 1-step fix -> mastered
// ---------------------------------------------------------------------------
for (const variant of [0, 1, 2]) {
  const p = makeProgress("guided", 0);

  // Step 3a: Guided faulty run
  const guidedFaulty = await runLesson(p, null);
  check(`guided (before challenge-${variant}): prefilled faulty fails empty-collect and records debugRuns`, () => {
    assert.equal(guidedFaulty.execution.events.at(-1)?.failureKind, "empty-collect");
    assert.ok(guidedFaulty.execution.error);
    assert.equal(guidedFaulty.attempt.worldSuccess, false);
    assert.equal(guidedFaulty.attempt.isFaulty, true);
    assert.equal(guidedFaulty.attempt.fixed, false);
    assert.equal(guidedFaulty.attempt.success, false);
    assert.match(guidedFaulty.execution.error, /木材/);
    assert.equal(/宝石|中继站|beacon/i.test(guidedFaulty.execution.error), false);

    const mAfter = v23Adapter.mission(base, p);
    assert.equal(Boolean(p.debugRuns?.[mAfter.early.key]), true);
    assert.equal(mAfter.debugObserved, true);
  });

  // Step 3b: Guided diagnosis + minimal 1-step fix
  const mGuided = v23Adapter.mission(base, p);
  const guidedFixed = await runLesson(p, (d) => {
    const diagRes = v23Adapter.edit(mGuided, p, { action: "diagnosis", value: mGuided.townLessonMeta.faultStep });
    assert.equal(diagRes.reset, false);
    const idx = mGuided.townLessonMeta.faultStep - 1;
    d.commands[idx].action = flipTurn(d.commands[idx].action);
  });
  check(`guided (before challenge-${variant}): diagnosing & 1-step fix passes guidedComplete`, () => {
    assert.equal(guidedFixed.execution.error, null);
    assert.equal(guidedFixed.attempt.worldSuccess, true);
    assert.equal(guidedFixed.attempt.observed, true);
    assert.equal(guidedFixed.attempt.diagnosisCorrect, true);
    assert.equal(guidedFixed.attempt.fixed, true);
    assert.equal(guidedFixed.attempt.success, true);
    assert.equal(guidedFixed.attempt.windmillFast, true);
    assert.equal(guidedFixed.attempt.bloomedPlots, 1);
    assert.equal(p.guidedComplete, true);
    assert.equal(p.mastered, false);
  });

  // Step 3c: Switch to Challenge variant -> run faulty starter -> diagnose & 1-step fix -> mastered
  p.phase = "challenge";
  p.variant = variant;
  const chFaulty = await runLesson(p, null);
  check(`challenge-${variant}: prefilled faulty fails empty-collect and records variant debugRuns`, () => {
    assert.equal(chFaulty.execution.events.at(-1)?.failureKind, "empty-collect");
    assert.equal(chFaulty.attempt.isFaulty, true);
    assert.equal(chFaulty.attempt.worldSuccess, false);
    const mAfter = v23Adapter.mission(base, p);
    assert.equal(Boolean(p.debugRuns?.[mAfter.early.key]), true);
    assert.equal(mAfter.debugObserved, true);
  });

  const mCh = v23Adapter.mission(base, p);
  const chFixed = await runLesson(p, (d) => {
    v23Adapter.edit(mCh, p, { action: "diagnosis", value: mCh.townLessonMeta.faultStep });
    const idx = mCh.townLessonMeta.faultStep - 1;
    d.commands[idx].action = flipTurn(d.commands[idx].action);
  });
  check(`challenge-${variant}: diagnosing faultStep and minimal 1-step repair passes & sets mastered=true`, () => {
    assert.equal(chFixed.execution.error, null, `${chFixed.execution.error}`);
    assert.equal(chFixed.attempt.worldSuccess, true);
    assert.equal(chFixed.attempt.observed, true);
    assert.equal(chFixed.attempt.diagnosisCorrect, true);
    assert.equal(chFixed.attempt.fixed, true);
    assert.equal(chFixed.attempt.success, true);
    assert.equal(chFixed.attempt.assisted, false);
    assert.equal(p.mastered, true);
  });
}

// ---------------------------------------------------------------------------
// 4. Misconceptions & Skulpt runtime guards
// ---------------------------------------------------------------------------
{
  const p = makeProgress("guided", 0);
  const res = await runLesson(p, (d, m) => {
    v23Adapter.edit(m, p, { action: "diagnosis", value: m.townLessonMeta.faultStep });
    const idx = m.townLessonMeta.faultStep - 1;
    d.commands[idx].action = flipTurn(d.commands[idx].action);
  });
  check("misconception: fixing directly without running faulty starter first fails gate (observed=false)", () => {
    assert.equal(res.execution.error, null);
    assert.equal(res.attempt.worldSuccess, true);
    assert.equal(res.attempt.fixed, true);
    assert.equal(res.attempt.diagnosisCorrect, true);
    assert.equal(res.attempt.observed, false);
    assert.equal(res.attempt.success, false);
    assert.equal(p.guidedComplete, false);
    assert.match(res.attempt.failure, /先运行预设的故障程序/);
  });
}

{
  const p = makeProgress("challenge", 1);
  await runLesson(p, null); // observe faulty
  const res = await runLesson(p, (d, m) => {
    const fs = m.townLessonMeta.faultStep;
    const wrongStep = fs > 1 ? fs - 1 : 2;
    v23Adapter.edit(m, p, { action: "diagnosis", value: wrongStep });
    d.commands[fs - 1].action = flipTurn(d.commands[fs - 1].action);
  });
  check("misconception: wrong faultStep diagnosis fails even when code is fixed (diagnosisCorrect=false)", () => {
    assert.equal(res.attempt.worldSuccess, true);
    assert.equal(res.attempt.observed, true);
    assert.equal(res.attempt.fixed, true);
    assert.equal(res.attempt.diagnosisCorrect, false);
    assert.equal(res.attempt.success, false);
    assert.match(res.attempt.failure, /不是首次偏离步骤/);
  });
}

{
  const p = makeProgress("guided", 0);
  await runLesson(p, null); // observe faulty
  const res = await runLesson(p, (d, m) => {
    const fs = m.townLessonMeta.faultStep;
    v23Adapter.edit(m, p, { action: "diagnosis", value: fs });
    d.commands[fs - 1].action = flipTurn(d.commands[fs - 1].action);
    // Insert redundant left+right turn pair before collect (still lands cleanly at target, non-minimal edit)
    d.commands.splice(m.townLessonMeta.correct.length - 1, 0, { id: 901, action: "left" }, { id: 902, action: "right" });
  });
  check("misconception: non-minimal extra turns after observing & diagnosing fails minimal repair gate (fixed=false)", () => {
    assert.equal(res.attempt.worldSuccess, true);
    assert.equal(res.attempt.observed, true);
    assert.equal(res.attempt.diagnosisCorrect, true);
    assert.equal(res.attempt.fixed, false);
    assert.equal(res.attempt.success, false);
    assert.match(res.attempt.failure, /最小局部修复/);
  });
}

{
  // Un-staired height cliff check on guided: at (5,2) [h=1] facing N, turn left (W) and step into (4,2) [h=0, no stair]
  const p = makeProgress("guided", 0);
  const res = await runLesson(p, (d) => {
    d.commands = [
      "move", "right", "move", "left", "move", "move", "move",
      "left", "move", "left", "move"
    ].map((action, i) => ({ id: i + 1, action }));
  });
  check("terrain rule: stepping off height=1 platform without stairs triggers collision-fail with 台阶 hint", () => {
    assert.ok(res.execution.error);
    assert.equal(res.execution.events.at(-1)?.type, "collision-fail");
    assert.match(res.execution.error, /台阶/);
    assert.equal(res.attempt.worldSuccess, false);
  });
}

{
  // Leaving goal pad after collecting wood fails worldSuccess
  const p = makeProgress("challenge", 0);
  const res = await runLesson(p, (d, m) => {
    d.commands = [...m.townLessonMeta.correct, "left", "move"].map((action, idx) => ({ id: idx + 1, action }));
  });
  check("leaving goal pad after collecting windmill part fails completion", () => {
    assert.equal(res.execution.error, null);
    assert.equal(res.attempt.worldSuccess, false);
    assert.equal(res.attempt.success, false);
    assert.match(res.attempt.failure, /离开了风车高台/);
  });
}

{
  // Direct Python runtime rejection when calling forbidden/unknown functions
  const p = makeProgress("guided", 0);
  const m = v23Adapter.mission(base, p);
  const runtime = ctx.CodeQuestPythonRuntime.create({
    Sk: ctx.Sk,
    initialEnergy: m.energy,
    apiCallLimit: 120,
    allowedFunctions: new Set(["move", "turn_left", "turn_right", "collect"]),
    town: m.town,
    world: {
      grid: m.grid,
      start: m.startOverride,
      startDir: m.startDir,
      required: m.required,
      targetPositions: m.targetPositions,
      terrain: m.terrain
    }
  });
  let forbiddenErr = null;
  try {
    await runtime.compile("open_gate()\ncollect()");
  } catch (err) {
    forbiddenErr = ctx.CodeQuestPythonRuntime.friendlyErrorMessage(err);
  }
  check("Python runtime blocks forbidden functions cleanly", () => {
    assert.ok(forbiddenErr);
  });
}

// ---------------------------------------------------------------------------
// 5. UI, editing actions (diagnosis, faulty, undo, limits) & XSS escaping
// ---------------------------------------------------------------------------
check("UI renders 4-zone SVG, diagnosis step bar, faulty reload button, and escapes XSS", () => {
  const p = makeProgress("guided", 0);
  const m = v23Adapter.mission(base, p);
  const d = v23Adapter.draft(p);

  const diagResult = v23Adapter.edit(m, p, { action: "diagnosis", value: 8 });
  assert.equal(diagResult.reset, false);
  assert.equal(d.diagnosis, 8);

  const addOver = v23Adapter.edit(m, p, { action: "add", value: "move", limitOverride: d.commands.length });
  assert.match(addOver.notice, /最多放/);

  const addOne = v23Adapter.edit(m, p, { action: "add", value: "move" });
  assert.equal(addOne.reset, true);
  assert.equal(d.commands.length, m.townLessonMeta.faulty.length + 1);

  const reloadFaulty = v23Adapter.edit(m, p, { action: "faulty" });
  assert.equal(reloadFaulty.reset, true);
  assert.equal(d.commands.length, m.townLessonMeta.faulty.length);
  assert.equal(d.diagnosis, null);

  const undoFaulty = v23Adapter.edit(m, p, { action: "undo" });
  assert.equal(undoFaulty.reset, true);
  assert.equal(d.commands.length, m.townLessonMeta.faulty.length + 1);
  assert.equal(d.diagnosis, 8);

  v23Adapter.edit(m, p, { action: "faulty" });
  v23Adapter.edit(m, p, { action: "diagnosis", value: 8 });
  const sim = {
    x: m.startOverride.x,
    y: m.startOverride.y,
    dir: m.startDir,
    collected: new Set()
  };
  const unsafeM = {
    ...m,
    early: { ...m.early, title: "<script>alert(1)</script>" }
  };
  const unsafeP = {
    ...p,
    attempts: [{
      challengeKey: m.early.key,
      success: false,
      worldSuccess: false,
      failure: "<img onerror=alert(2)>",
      observed: true,
      diagnosis: 8,
      fixed: false,
      windmillFast: false,
      events: []
    }]
  };
  const html = L4UI.render(unsafeM, unsafeP, { state: sim, storage: "<b onmouseover=alert(3)>bad</b>" });
  assert.match(html, /<svg/);
  assert.match(html, /data-lesson-action="diagnosis"/);
  assert.match(html, /data-lesson-action="faulty"/);
  // 4-zone fill colors in SVG
  assert.match(html, /#244f9e/);
  assert.match(html, /#8d6d3b/);
  assert.match(html, /#316b46/);
  assert.match(html, /#1b7892/);
  // diorama markers
  assert.match(html, /桥/);
  assert.match(html, /阶/);
  assert.match(html, /风/);
  assert.match(html, /木/);
  assert.match(html, /田/);
  assert.match(html, /渠/);
  assert.match(html, /→/);
  // XSS checks
  assert.equal(html.includes("<script>alert(1)</script>"), false);
  assert.match(html, /&lt;script&gt;alert\(1\)&lt;\/script&gt;/);
  assert.equal(html.includes("<img onerror=alert(2)>"), false);
  assert.match(html, /&lt;img onerror=alert\(2\)&gt;/);
  assert.equal(html.includes("<b onmouseover=alert(3)>"), false);
  assert.equal(/\b(?:undefined|NaN)\b/.test(html), false, "UI HTML must not contain undefined or NaN");

  const built = L4UI.builder(m, p, { state: sim, notice: "<b>notice</b>" });
  assert.match(built.palette, /collect\(\)/);
  assert.match(built.list, /\[偏离标记\]/);
  assert.match(built.feedback, /&lt;b&gt;notice&lt;\/b&gt;/);
  assert.equal(/\b(?:undefined|NaN)\b/.test(built.palette + built.list + built.feedback), false);
});

// ---------------------------------------------------------------------------
// 6. Strong-hint isolation, revision archival & JSON persistence
// ---------------------------------------------------------------------------
{
  // Complete guided cleanly first so stateGate requires only an unexposed transfer for mastery
  const p = makeProgress("guided", 0);
  await runLesson(p, null);
  const mg = v23Adapter.mission(base, p);
  await runLesson(p, (d) => {
    v23Adapter.edit(mg, p, { action: "diagnosis", value: mg.townLessonMeta.faultStep });
    const idx = mg.townLessonMeta.faultStep - 1;
    d.commands[idx].action = flipTurn(d.commands[idx].action);
  });
  assert.equal(p.guidedComplete, true);
  assert.equal(p.mastered, false);

  p.phase = "challenge";
  p.variant = 0;
  await runLesson(p, null); // observe faulty on variant 0
  const m0 = v23Adapter.mission(base, p);
  const fp0 = Ev.fingerprint(m0);
  v23Adapter.reference(m0, p);
  assert.equal(p.assisted, true);
  assert.equal(Boolean(p.semanticExposures?.[fp0]?.assisted), true);
  assert.equal(v23Adapter.draft(p).diagnosis, m0.townLessonMeta.faultStep);

  const assistedRun = await runLesson(p, null);
  check("strong-hint isolation: reference sets diagnosis+correct, yields assisted=true and blocks mastery on exposed variant", () => {
    assert.equal(assistedRun.attempt.worldSuccess, true);
    assert.equal(assistedRun.attempt.success, true);
    assert.equal(assistedRun.attempt.assisted, true);
    assert.equal(p.mastered, false);

    // Switch to variant 1 (not exposed) -> cleared assisted, still unmastered
    p.phase = "challenge";
    p.variant = 1;
    v23Adapter.mission(base, p);
    assert.equal(p.assisted, false);

    // Return to variant 0 -> still exposed
    p.variant = 0;
    v23Adapter.mission(base, p);
    assert.equal(p.assisted, true);
    assert.equal(Boolean(p.semanticExposures?.[fp0]?.assisted), true);
  });

  // Switch to clean variant 2, observe faulty + solve independently -> mastery granted
  p.phase = "challenge";
  p.variant = 2;
  await runLesson(p, null);
  const cleanRun = await runLesson(p, (d, m) => {
    const fs = m.townLessonMeta.faultStep;
    v23Adapter.edit(m, p, { action: "diagnosis", value: fs });
    d.commands[fs - 1].action = flipTurn(d.commands[fs - 1].action);
  });
  check("completing unexposed variant 2 grants mastery after strong hint on variant 0", () => {
    assert.equal(cleanRun.attempt.success, true);
    assert.equal(cleanRun.attempt.assisted, false);
    assert.equal(p.mastered, true);
  });
}

check("revision archival resets mismatched 2.2 / 1.7 revisions while keeping 2.3-04.1", () => {
  const pOld22 = E.profile();
  pOld22.contentRevision = "2.2-04.1";
  pOld22.mastered = true;
  pOld22.debugRuns = { old: true };
  v23Adapter.mission(base, pOld22);
  assert.equal(pOld22.contentRevision, "2.3-04.1");
  assert.equal(pOld22.mastered, false);
  assert.ok(pOld22.contentArchives?.["2.2-04.1"]);
  assert.deepEqual(plain(pOld22.debugRuns), {});

  const pOld17 = E.profile();
  pOld17.contentRevision = "1.7-4-evidence2";
  pOld17.mastered = true;
  v23Adapter.mission(base, pOld17);
  assert.equal(pOld17.contentRevision, "2.3-04.1");
  assert.equal(pOld17.mastered, false);
  assert.ok(pOld17.contentArchives?.["1.7-4-evidence2"]);
});

{
  const p = makeProgress("challenge", 2);
  await runLesson(p, null);
  const mBefore = v23Adapter.mission(base, p);
  v23Adapter.edit(mBefore, p, { action: "diagnosis", value: mBefore.townLessonMeta.faultStep });
  const restored = E.profile(plain(p));
  v23Adapter.reconcile(restored);
  const mRestored = v23Adapter.mission(base, restored);
  const dRestored = v23Adapter.draft(restored);
  check("JSON reload persistence preserves debugRuns, debugObserved, diagnosis, and empty attempt traces", () => {
    assert.equal(restored.contentRevision, "2.3-04.1");
    assert.equal(mRestored.debugObserved, true);
    assert.equal(dRestored.diagnosis, mBefore.townLessonMeta.faultStep);
    assert.equal(dRestored.commands.length, mBefore.townLessonMeta.faulty.length);
    assert.ok(restored.attempts.every((a) => Array.isArray(a.trace) && a.trace.length === 0));
  });
}

// ---------------------------------------------------------------------------
// 7. Static safety scan on lesson-04.js and lesson-04-ui.js
// ---------------------------------------------------------------------------
{
  const lessonJs = await read("signal-runner-node/town-lessons-v23/lesson-04.js");
  const lessonUiJs = await read("signal-runner-node/town-lessons-v23/lesson-04-ui.js");
  check("lesson-04.js and lesson-04-ui.js obey static guards (no .worldProps reads, no asset literals, no beacon/宝石/中继站)", () => {
    for (const [label, src] of [["lesson-04.js", lessonJs], ["lesson-04-ui.js", lessonUiJs]]) {
      assert.equal(/\.\s*worldProps\b/.test(src), false, `${label} must not read .worldProps`);
      assert.equal(/\bbeacon\b/i.test(src), false, `${label} must not contain beacon`);
      assert.equal(/宝石|中继站/.test(src), false, `${label} must not contain 宝石 or 中继站`);
      for (const match of src.matchAll(/(["'])([^"'\n]+)\1/g)) {
        const literal = match[2];
        assert.equal(
          /\.(?:css|html|js|png|jpe?g|svg|webp|gif)(?:[?#].*)?$/i.test(literal),
          false,
          `${label} must not contain asset-like literal: ${literal}`
        );
      }
    }
  });
}

// ---------------------------------------------------------------------------
// 8. Full 3D world-scene.js diorama render check (< 1500 meshes, 4 zone colors, windmill fastSpin, farm-plot bloom, canal, plank-bridge, wood collectible)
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
  let lastSceneRoot = null;
  let rafCallback = null;
  const THREE = {
    WebGLRenderer: class {
      constructor() { this.shadowMap = {}; }
      setPixelRatio() {}
      setClearColor() {}
      setSize() {}
      render(sceneNode) { lastSceneRoot = sceneNode; }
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
  sceneCtx.requestAnimationFrame = (fn) => {
    rafCallback = fn;
    return 1;
  };

  for (const file of [
    "signal-runner-node/town-rules.js",
    "signal-runner-node/world-props/registry.js",
    "signal-runner-node/world-props/town.js",
    "signal-runner-node/world-props/collectible.js",
    "signal-runner-node/world-props/windmill.js",
    "signal-runner-node/world-props/farm-plot.js",
    "signal-runner-node/world-props/plank-bridge.js",
    "signal-runner-node/world-props/canal.js",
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
        if (tile === "B") data.beacons.set(key, { x, y });
        if (tile === "#") data.walls.add(key);
      });
    });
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

  check("world-scene.js renders all 4 scenarios in diorama mode (< 1500 meshes, 4 zone colors, wood, windmill fastSpin, farm-plot bloom, canal, plank-bridge)", () => {
    const expectedZoneColors = [0x3b78e0, 0xf2a83f, 0x33acc7, 0x5cc040]; // workshopSide, plateOrange(plaza), fortSide, plateGreen(farm)
    for (const { name, m } of allScenarios) {
      const target = m.targetPositions[0];
      const simState = {
        x: m.startOverride.x,
        y: m.startOverride.y,
        dir: m.startDir,
        shield: 0,
        path: [],
        collected: new Set(),
        completed: false,
        grid: parseGrid(m.grid)
      };

      scene.render(simState, m, {});
      if (typeof rafCallback === "function") rafCallback(16);
      assert.ok(sceneCtx.__cqp3d.meshes > 0 && sceneCtx.__cqp3d.meshes < 1500, `${name} initial meshes=${sceneCtx.__cqp3d.meshes} < 1500`);

      for (const kind of ["plank-bridge", "windmill", "farm-plot", "canal", "house-blue"]) {
        assert.ok((sceneCtx.__cqp3d.props[kind] || 0) >= 1, `${name} renders ${kind}`);
      }

      const renderedColors = new Set();
      const woodBefore = [];
      const windmillBefore = [];
      const farmBefore = [];
      const canalNodes = [];
      lastSceneRoot.traverse((n) => {
        if (n.isMesh && n.material?.color !== undefined) renderedColors.add(n.material.color);
        if (n.userData?.kind === "collectible") woodBefore.push(n.userData);
        if (n.userData?.kind === "windmill") windmillBefore.push(n.userData);
        if (n.userData?.kind === "farm-plot") farmBefore.push(n.userData);
        if (n.userData?.kind === "canal") canalNodes.push(n.userData);
      });
      for (const c of expectedZoneColors) {
        assert.equal(renderedColors.has(c), true, `${name} renders zone cap color 0x${c.toString(16)}`);
      }
      assert.equal(woodBefore.length, 1, `${name} renders 1 wood collectible`);
      assert.equal(woodBefore[0].collectibleKind, "wood");
      assert.equal(woodBefore[0].collected, false);
      assert.equal(windmillBefore.length, 1);
      assert.equal(windmillBefore[0].fastSpin, false, `${name} windmill starts slow before fix`);
      assert.ok(farmBefore.length >= 1);
      assert.equal(farmBefore[0].bloomed, false, `${name} farm-plot starts unbloomed`);
      assert.ok(canalNodes.some((c) => c.canalFlowing === true), `${name} has flowing canal`);

      const collectedSim = {
        ...simState,
        x: target.x,
        y: target.y,
        completed: true,
        collected: new Set([`${target.x},${target.y}`])
      };
      scene.render(collectedSim, m, {
        pythonState: {
          x: target.x,
          y: target.y,
          directionName: m.startDir,
          collected: true,
          collectedKeys: [`${target.x},${target.y}`]
        }
      });
      if (typeof rafCallback === "function") rafCallback(32);

      assert.ok(sceneCtx.__cqp3d.meshes > 0 && sceneCtx.__cqp3d.meshes < 1500, `${name} completed meshes=${sceneCtx.__cqp3d.meshes} < 1500`);
      const woodAfter = [];
      const windmillAfter = [];
      const farmAfter = [];
      lastSceneRoot.traverse((n) => {
        if (n.userData?.kind === "collectible") woodAfter.push(n.userData);
        if (n.userData?.kind === "windmill") windmillAfter.push(n.userData);
        if (n.userData?.kind === "farm-plot") farmAfter.push(n.userData);
      });
      assert.equal(woodAfter.length, 1);
      assert.equal(woodAfter[0].collectibleKind, "wood");
      assert.equal(woodAfter[0].collected, true);
      assert.equal(windmillAfter[0].fastSpin, true, `${name} windmill triggers fastSpin after completion`);
      assert.equal(farmAfter[0].bloomed, true, `${name} farm-plot blooms when 1 collectible collected`);
    }
    assert.equal(warnings.length, 0, `unexpected prop warnings: ${warnings.join("; ")}`);
  });
}

console.log(`v23-lesson-04: ${passed} checks passed.`);
