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

async function makeLessonContext() {
  const ctx = makeContext();
  await loadScripts(ctx, [
    "signal-runner-node/vendor/skulpt-1.2.0.min.js",
    "signal-runner-node/python-runtime-core.js",
    "signal-runner-node/world-rules.js",
    "signal-runner-node/learning-evidence.js",
    "signal-runner-node/structured-lessons.js",
    "signal-runner-node/town-rules.js",
    "signal-runner-node/town-actions/registry.js",
    "signal-runner-node/town-actions/cannon.js",
    "signal-runner-node/progressive-lessons.js",
    "signal-runner-node/progressive-lessons-ui.js",
    "signal-runner-node/early-lessons.js",
    "signal-runner-node/town-lessons/lesson-14.js",
    "signal-runner-node/town-lessons/lesson-14-ui.js"
  ]);
  return ctx;
}

const baseCourse14 = {
  id: "course-14",
  lessonNo: 14,
  lesson: "第 14 节",
  title: "写一条安全规则",
  concept: "and · not · 布尔组合",
  grid: ["_____", "_S_B_", "_____"],
  startDir: "E",
  energy: 10,
  required: 1,
  limit: 8,
  allowed: []
};

function setupProgram(ctx, m, p, { loopCount, ruleMode = "cond", leftCond, connector, rightCond, commands = ["guard_loop"] }) {
  const adapter = ctx.CodeQuestStructuredLessons.get(14);
  adapter.edit(m, p, { action: "clear" });
  if (loopCount !== undefined) adapter.edit(m, p, { field: "loopCount", value: loopCount === "" ? "" : String(loopCount) });
  if (ruleMode !== undefined) adapter.edit(m, p, { field: "ruleMode", value: ruleMode });
  if (leftCond !== undefined) adapter.edit(m, p, { field: "leftCond", value: leftCond });
  if (connector !== undefined) adapter.edit(m, p, { field: "connector", value: connector });
  if (rightCond !== undefined) adapter.edit(m, p, { field: "rightCond", value: rightCond });
  for (const action of commands) {
    adapter.edit(m, p, { action: "add", value: action });
  }
  return adapter.draft(p);
}

async function runAttempt(ctx, m, p, assisted = false) {
  const adapter = ctx.CodeQuestStructuredLessons.get(14);
  const d = adapter.draft(p);
  const execution = await adapter.compile(m, d);
  const attempt = adapter.assess(m, d, execution, assisted);
  adapter.record(p, attempt);
  return { execution, attempt };
}

// ---------------------------------------------------------------------------
// 1. Adapter registration, revision, map geometry & validation
// ---------------------------------------------------------------------------
{
  const ctx = await makeLessonContext();
  const adapter = ctx.CodeQuestStructuredLessons.get(14);
  assert.equal(adapter.revision, "2.2-14.1");
  for (const method of [
    "mission", "draft", "source", "compile", "assess",
    "record", "reconcile", "render", "edit", "feedback", "reference", "builder"
  ]) {
    assert.equal(typeof adapter[method], "function", `adapter.${method} must be a function`);
  }

  const Lesson14 = ctx.CodeQuestTownLesson14;
  for (const [phase, variant] of [["guided", 0], ["challenge", 0], ["challenge", 1], ["challenge", 2]]) {
    const s = Lesson14.scenario(phase, variant);
    assert.ok(s.grid.length >= 5, `${phase}-${variant} height >= 5`);
    assert.ok(s.grid[0].length >= 9, `${phase}-${variant} width >= 9`);
    const walkable = s.grid.join("").replace(/[^gsS]/g, "").length;
    assert.ok(walkable >= 15, `${phase}-${variant} walkable tiles (${walkable}) >= 15`);
    assert.equal(ctx.CodeQuestTownRules.validate(s.town, s.grid), true);
    ctx.CodeQuestWorldRules.validate({ grid: s.grid }, s.terrain);
    // Distinct start tiles for all balloons (avoid stacked T labels)
    const starts = s.town.balloons.map((b) => `${b.path[0].x},${b.path[0].y}`);
    assert.equal(new Set(starts).size, starts.length, `${phase}-${variant} balloon start tiles must be distinct`);
  }
}

// ---------------------------------------------------------------------------
// 2. Pre-run blockers, UI rendering, XSS escaping, edit/undo/replace
// ---------------------------------------------------------------------------
{
  const ctx = await makeLessonContext();
  const Early = ctx.CodeQuestEarlyLessons;
  const adapter = ctx.CodeQuestStructuredLessons.get(14);
  const p = Early.profile(null);
  const m = adapter.mission(baseCourse14, p);
  const d = adapter.draft(p);

  assert.throws(() => adapter.source(m, d), /加入守城指令卡/);

  adapter.edit(m, p, { action: "add", value: "guard_loop" });
  assert.throws(() => adapter.source(m, d), /重复拍数/);

  adapter.edit(m, p, { field: "loopCount", value: "8" });
  assert.throws(() => adapter.source(m, d), /条件 1/);

  adapter.edit(m, p, { field: "leftCond", value: "balloon_in_range()" });
  assert.throws(() => adapter.source(m, d), /连接方式/);

  adapter.edit(m, p, { field: "connector", value: "and" });
  assert.throws(() => adapter.source(m, d), /条件 2/);

  // Test select + replace keeps command id, undo restores previous draft
  const firstId = d.commands[0].id;
  adapter.edit(m, p, { action: "select", value: String(firstId) });
  assert.equal(d.selected, firstId);
  adapter.edit(m, p, { action: "add", value: "if_fire" });
  assert.equal(d.commands[0].id, firstId);
  assert.equal(d.commands[0].action, "if_fire");
  assert.equal(d.selected, null);

  adapter.edit(m, p, { action: "undo" });
  assert.equal(d.commands[0].action, "guard_loop");

  const view = adapter.builder(m, p, { running: false, notice: "<script>alert(1)</script>" });
  assert.ok(!view.feedback.includes("<script>"), "notice must be HTML-escaped");
  assert.ok(view.palette.includes("guard_loop"));
  assert.ok(view.palette.includes("if_fire"));
  assert.ok(view.palette.includes("fire"));
  assert.ok(view.palette.includes("wait"));

  const html = adapter.render(m, p, { storage: "本地<test>" });
  assert.ok(html.includes("泡泡怪要来了！只有『泡泡在射程内』并且『还有炮弹』时才开炮，否则先等一等。"));
  assert.ok(!html.includes("<test>"), "storage must be HTML-escaped");
  assert.ok(html.includes("B1(T0)"));
  assert.ok(html.includes("T3"));
  assert.ok(html.includes("大门血量：2"));
  assert.ok(html.includes("early-evidence-disclosure") === false, "no run evidence yet before attempt");
}

// ---------------------------------------------------------------------------
// 3. All 8+ Engineering Fixtures on Guided Mission (Real Skulpt)
// ---------------------------------------------------------------------------
{
  const ctx = await makeLessonContext();
  const Early = ctx.CodeQuestEarlyLessons;
  const adapter = ctx.CodeQuestStructuredLessons.get(14);

  // Fixture 1: Reference solution `balloon_in_range() and has_ammo()`
  {
    const p = Early.profile(null);
    const m = adapter.mission(baseCourse14, p);
    setupProgram(ctx, m, p, {
      loopCount: 8,
      leftCond: "balloon_in_range()",
      connector: "and",
      rightCond: "has_ammo()"
    });
    const { execution, attempt } = await runAttempt(ctx, m, p);
    assert.equal(execution.error, null);
    assert.equal(attempt.worldSuccess, true);
    assert.equal(attempt.success, true);
    assert.equal(attempt.town.poppedCount, 4);
    assert.equal(attempt.town.gateHp, 2);
    assert.ok(attempt.town.truthMoments.A >= 1, "Moment A occurred");
    assert.ok(attempt.town.truthMoments.B >= 1, "Moment B occurred");
    assert.ok(attempt.town.truthMoments.C >= 1, "Moment C occurred");
    assert.ok(attempt.town.rangeReads >= 1 && attempt.town.ammoReads >= 1);
    assert.equal(p.guidedComplete, true);
    assert.equal(p.mastered, false, "mastered requires independent transfer");

    const rendered = adapter.render(m, p, {});
    assert.ok(rendered.includes("early-evidence-disclosure"));
    assert.ok(rendered.includes("核心证据成立"));
  }

  // Fixture 2: Alternate valid solution `has_ammo() and balloon_in_range()` (short-circuit safe!)
  {
    const p = Early.profile(null);
    const m = adapter.mission(baseCourse14, p);
    setupProgram(ctx, m, p, {
      loopCount: 8,
      leftCond: "has_ammo()",
      connector: "and",
      rightCond: "balloon_in_range()"
    });
    const { execution, attempt } = await runAttempt(ctx, m, p);
    assert.equal(execution.error, null);
    assert.equal(attempt.worldSuccess, true);
    assert.equal(attempt.success, true);
    assert.equal(attempt.town.poppedCount, 4);
    assert.equal(attempt.town.gateHp, 2);
    assert.ok(attempt.town.truthMoments.A >= 1 && attempt.town.truthMoments.B >= 1 && attempt.town.truthMoments.C >= 1);
  }

  // Fixture 3: Only balloon_in_range() -> runs and fails with "炮弹用完了。" at Moment B
  {
    const p = Early.profile(null);
    const m = adapter.mission(baseCourse14, p);
    setupProgram(ctx, m, p, {
      loopCount: 8,
      leftCond: "balloon_in_range()",
      connector: "none"
    });
    const { execution, attempt } = await runAttempt(ctx, m, p);
    assert.match(execution.error, /炮弹用完了/);
    assert.equal(attempt.worldSuccess, false);
    assert.equal(attempt.success, false);
    assert.ok(execution.events.some((e) => e.type === "town-fire" && e.failure === "no-ammo"));
  }

  // Fixture 4: Only has_ammo() -> runs, wastes shell in Moment C, balloon hits gate, fails world
  {
    const p = Early.profile(null);
    const m = adapter.mission(baseCourse14, p);
    setupProgram(ctx, m, p, {
      loopCount: 8,
      leftCond: "has_ammo()",
      connector: "none"
    });
    const { execution, attempt } = await runAttempt(ctx, m, p);
    assert.equal(execution.error, null, "has_ammo() only must run cleanly without pre-aim error");
    assert.equal(attempt.worldSuccess, false);
    assert.equal(attempt.success, false);
    assert.ok(attempt.town.shots.some((s) => s.hit === false), "must waste shell by firing empty shot");
    assert.ok(attempt.town.gateHp < 2 || attempt.town.poppedCount < 4);
  }

  // Fixture 5: Using `or` -> runs and fails at Moment B ("炮弹用完了。")
  {
    const p = Early.profile(null);
    const m = adapter.mission(baseCourse14, p);
    setupProgram(ctx, m, p, {
      loopCount: 8,
      leftCond: "balloon_in_range()",
      connector: "or",
      rightCond: "has_ammo()"
    });
    const { execution, attempt } = await runAttempt(ctx, m, p);
    assert.match(execution.error, /炮弹用完了/);
    assert.equal(attempt.worldSuccess, false);
    assert.equal(attempt.success, false);
  }

  // Fixture 6: Unconditional fire() every tick -> runs and fails on tick 2 ("炮弹用完了。")
  {
    const p = Early.profile(null);
    const m = adapter.mission(baseCourse14, p);
    setupProgram(ctx, m, p, {
      loopCount: 8,
      ruleMode: "always"
    });
    const { execution, attempt } = await runAttempt(ctx, m, p);
    assert.match(execution.error, /炮弹用完了/);
    assert.equal(attempt.worldSuccess, false);
    assert.equal(attempt.success, false);
  }

  // Fixture 7: Insufficient loop count (e.g. 6) -> fails before all balloons popped
  {
    const p = Early.profile(null);
    const m = adapter.mission(baseCourse14, p);
    setupProgram(ctx, m, p, {
      loopCount: 6,
      leftCond: "balloon_in_range()",
      connector: "and",
      rightCond: "has_ammo()"
    });
    const { execution, attempt } = await runAttempt(ctx, m, p);
    assert.equal(execution.error, null);
    assert.equal(attempt.worldSuccess, false);
    assert.equal(attempt.success, false);
    assert.ok(attempt.town.poppedCount < 4);
  }

  // Extra Misconception A: Negated condition `not balloon_in_range() and has_ammo()` -> fails
  {
    const p = Early.profile(null);
    const m = adapter.mission(baseCourse14, p);
    setupProgram(ctx, m, p, {
      loopCount: 8,
      leftCond: "not balloon_in_range()",
      connector: "and",
      rightCond: "has_ammo()"
    });
    const { attempt } = await runAttempt(ctx, m, p);
    assert.equal(attempt.worldSuccess, false);
    assert.equal(attempt.success, false);
  }

  // Extra Misconception B: 8 manual `if_fire` cards without `for` loop -> world passes, concept gate rejects!
  {
    const p = Early.profile(null);
    const m = adapter.mission(baseCourse14, p);
    setupProgram(ctx, m, p, {
      leftCond: "balloon_in_range()",
      connector: "and",
      rightCond: "has_ammo()",
      commands: Array(8).fill("if_fire")
    });
    const { attempt } = await runAttempt(ctx, m, p);
    assert.equal(attempt.worldSuccess, true);
    assert.equal(attempt.success, false, "must require for-loop");
  }

  // Extra Boundary: Higher loopCount (10) still passes safely without firing empty
  {
    const p = Early.profile(null);
    const m = adapter.mission(baseCourse14, p);
    setupProgram(ctx, m, p, {
      loopCount: 10,
      leftCond: "balloon_in_range()",
      connector: "and",
      rightCond: "has_ammo()"
    });
    const { execution, attempt } = await runAttempt(ctx, m, p);
    assert.equal(execution.error, null);
    assert.equal(attempt.worldSuccess, true);
    assert.equal(attempt.success, true);
  }
}

// ---------------------------------------------------------------------------
// 4. Fixture 8: Independent Transfer Variants (0, 1, 2) incl. Dual-Cannon Maps
// ---------------------------------------------------------------------------
{
  const ctx = await makeLessonContext();
  const Early = ctx.CodeQuestEarlyLessons;
  const Evidence = ctx.CodeQuestEvidence;
  const adapter = ctx.CodeQuestStructuredLessons.get(14);

  const p = Early.profile(null);
  const guidedM = adapter.mission(baseCourse14, p);
  const guidedFp = Evidence.fingerprint(guidedM);

  const challengeFps = [];
  for (const [variant, expectedLoop, expectedCannon, expectedPop] of [
    [0, 7, "C1", 4],
    [1, 9, "C2", 5],
    [2, 9, "C1", 4]
  ]) {
    p.phase = "challenge";
    p.variant = variant;
    const m = adapter.mission(baseCourse14, p);
    const fp = Evidence.fingerprint(m);
    challengeFps.push(fp);
    assert.notEqual(fp, guidedFp, `challenge-${variant} fingerprint must differ from guided`);

    // Reference order succeeds and fires from the nearest active cannon
    setupProgram(ctx, m, p, {
      loopCount: expectedLoop,
      leftCond: "balloon_in_range()",
      connector: "and",
      rightCond: "has_ammo()"
    });
    const resA = await runAttempt(ctx, m, p);
    assert.equal(resA.execution.error, null, `variant ${variant} should succeed`);
    assert.equal(resA.attempt.worldSuccess, true);
    assert.equal(resA.attempt.success, true);
    assert.equal(resA.attempt.town.poppedCount, expectedPop);
    assert.equal(resA.attempt.town.gateHp, 2);
    assert.ok(resA.attempt.town.truthMoments.A >= 1 && resA.attempt.town.truthMoments.B >= 1 && resA.attempt.town.truthMoments.C >= 1);
    assert.ok(resA.attempt.town.shots.every((s) => s.cannonId === expectedCannon), `variant ${variant} uses ${expectedCannon}`);

    // Swapped order succeeds
    setupProgram(ctx, m, p, {
      loopCount: expectedLoop,
      leftCond: "has_ammo()",
      connector: "and",
      rightCond: "balloon_in_range()"
    });
    const resB = await runAttempt(ctx, m, p);
    assert.equal(resB.attempt.success, true, `variant ${variant} swapped order must succeed`);

    // Range-only fails with no-ammo
    setupProgram(ctx, m, p, {
      loopCount: expectedLoop,
      leftCond: "balloon_in_range()",
      connector: "none"
    });
    const resRangeOnly = await runAttempt(ctx, m, p);
    assert.match(resRangeOnly.execution.error, /炮弹用完了/);
    assert.equal(resRangeOnly.attempt.success, false);

    // Ammo-only fails world
    setupProgram(ctx, m, p, {
      loopCount: expectedLoop,
      leftCond: "has_ammo()",
      connector: "none"
    });
    const resAmmoOnly = await runAttempt(ctx, m, p);
    assert.equal(resAmmoOnly.attempt.worldSuccess, false);
    assert.equal(resAmmoOnly.attempt.success, false);

    // Low loopCount fails world
    setupProgram(ctx, m, p, {
      loopCount: expectedLoop - 1,
      leftCond: "balloon_in_range()",
      connector: "and",
      rightCond: "has_ammo()"
    });
    const resLowLoop = await runAttempt(ctx, m, p);
    assert.equal(resLowLoop.attempt.worldSuccess, false);
    assert.equal(resLowLoop.attempt.success, false);
  }
  assert.equal(new Set(challengeFps).size, 3, "all 3 challenge variants must have distinct fingerprints");
}

// ---------------------------------------------------------------------------
// 5. Semantic Fingerprint Sensitivity to Town/Constraint Changes
// ---------------------------------------------------------------------------
{
  const ctx = await makeLessonContext();
  const Evidence = ctx.CodeQuestEvidence;
  const adapter = ctx.CodeQuestStructuredLessons.get(14);
  const p = ctx.CodeQuestEarlyLessons.profile(null);
  const base = adapter.mission(baseCourse14, p);
  const baseFp = Evidence.fingerprint(base);

  const muts = [
    (m) => { m.town.balloons[0].spawnTick = 1; },
    (m) => { m.town.ammoDrops[0].tick = 2; },
    (m) => { m.town.cannons[0].ammo = 2; },
    (m) => { m.town.gate.hp = 3; },
    (m) => { m.startOverride = { x: 1, y: 2 }; },
    (m) => { m.semanticConstraints.requiredPop = 3; }
  ];
  for (const mutate of muts) {
    const cloned = plain(base);
    mutate(cloned);
    assert.notEqual(Evidence.fingerprint(cloned), baseFp, "mutating town/constraint field must change fingerprint");
  }
}

// ---------------------------------------------------------------------------
// 6. Hint / Strong-Help Isolation, Refresh Recovery, Archiving & Cloud Merge
// ---------------------------------------------------------------------------
{
  const ctx = await makeLessonContext();
  const Early = ctx.CodeQuestEarlyLessons;
  const Evidence = ctx.CodeQuestEvidence;
  const adapter = ctx.CodeQuestStructuredLessons.get(14);

  // Start from legacy v1.8 profile -> must archive old evidence & reset mastery
  const legacySaved = {
    version: 7,
    contentRevision: "1.8-14.3",
    mastered: true,
    guidedComplete: true,
    guidedEvidence: { contentRevision: "1.8-14.3", success: true },
    attempts: [{ id: "old-1", contentRevision: "1.8-14.3", success: true }]
  };
  const p = Early.profile(legacySaved);
  const guidedM = adapter.mission(baseCourse14, p);
  assert.equal(p.contentRevision, "2.2-14.1");
  assert.equal(p.mastered, false);
  assert.equal(p.guidedComplete, false);
  assert.ok(p.contentArchives["1.8-14.3"], "legacy 1.8-14.3 evidence must be archived");

  // Complete guided with reference (strong help is allowed for guided)
  adapter.reference(guidedM, p);
  p.assisted = true;
  Evidence.expose(p, guidedM, 3, true);
  const guidedRes = await runAttempt(ctx, guidedM, p, true);
  assert.equal(guidedRes.attempt.success, true);
  assert.equal(p.guidedComplete, true);
  assert.equal(p.mastered, false);

  // Switch to challenge variant 0, trigger strong help (hint 3 / reference), then pass -> MUST NOT master
  Early.switchChallenge(p, "challenge", false);
  const c0 = adapter.mission(baseCourse14, p);
  p.hintLevel = 3;
  p.assisted = true;
  Evidence.expose(p, c0, 3, true);
  setupProgram(ctx, c0, p, {
    loopCount: 7,
    leftCond: "balloon_in_range()",
    connector: "and",
    rightCond: "has_ammo()"
  });
  await runAttempt(ctx, c0, p, true);
  assert.equal(p.mastered, false, "assisted transfer must not grant mastered");

  // Even after simulated refresh & clearing transient p.assisted, returning to same variant 0 remains exposed
  const reloaded0 = Early.profile(plain(p));
  reloaded0.assisted = false;
  const c0Again = adapter.mission(baseCourse14, reloaded0);
  assert.equal(reloaded0.assisted, true, "semantic exposure must restore on reload");
  await runAttempt(ctx, c0Again, reloaded0, false);
  assert.equal(reloaded0.mastered, false, "re-running exposed variant without mark still blocked by firstAssistedAt");

  // Switch to clean variant 1 (`next`) and solve independently -> achieves mastered!
  Early.switchChallenge(reloaded0, "challenge", true);
  const c1 = adapter.mission(baseCourse14, reloaded0);
  assert.equal(reloaded0.assisted, false, "new variant starts unassisted");
  setupProgram(ctx, c1, reloaded0, {
    loopCount: 9,
    leftCond: "has_ammo()",
    connector: "and",
    rightCond: "balloon_in_range()"
  });
  const c1Res = await runAttempt(ctx, c1, reloaded0, false);
  assert.equal(c1Res.attempt.success, true);
  assert.equal(reloaded0.mastered, true, "independent transfer on new variant grants mastered");

  // Viewing hint 3 AFTER independent mastery on variant 1 must NOT strip earlier mastery
  await new Promise((r) => setTimeout(r, 5));
  Evidence.expose(reloaded0, c1, 3, true);
  adapter.reconcile(reloaded0);
  assert.equal(reloaded0.mastered, true, "later exposure must not revoke earlier independent proof");

  // Cloud merge + reload keeps mastered
  const merged = Early.merge(plain(reloaded0), Early.profile(null));
  assert.equal(merged.mastered, true);
}

console.log("lesson-14: all tests passed.");
