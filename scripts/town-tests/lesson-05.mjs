import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";

const root = new URL("../../", import.meta.url);
const read = (path) => readFile(new URL(path, root), "utf8");
const plain = (value) => JSON.parse(JSON.stringify(value));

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
    performance,
    setImmediate,
    setInterval,
    setTimeout,
    TextDecoder,
    TextEncoder,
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
    "signal-runner-node/navigation-lessons.js",
    "signal-runner-node/navigation-lessons-ui.js",
    "signal-runner-node/course-data.js",
    "signal-runner-node/v16-course-overrides.js",
    "signal-runner-node/early-lessons.js",
    "signal-runner-node/town-lessons/lesson-05.js",
    "signal-runner-node/town-lessons/lesson-05-ui.js"
  ]);
  return ctx;
}

function manhattan(a, b) {
  return Math.abs(Number(a.x) - Number(b.x)) + Math.abs(Number(a.y) - Number(b.y));
}

function baseMission5(ctx) {
  const base = ctx.SignalRunnerCourseData.missions.find((m) => m.lessonNo === 5);
  assert.ok(base, "course-data.js must contain lessonNo === 5");
  return base;
}

function addAimFireSequence(adapter, m, p, coordsList) {
  adapter.edit(m, p, { action: "clear" });
  for (const [x, y] of coordsList) {
    adapter.edit(m, p, { action: "add", value: "aim" });
    const d = adapter.draft(p);
    const aimCmd = d.commands.at(-1);
    adapter.edit(m, p, { field: `aim-x:${aimCmd.id}`, value: String(x) });
    adapter.edit(m, p, { field: `aim-y:${aimCmd.id}`, value: String(y) });
    adapter.edit(m, p, { action: "add", value: "fire" });
  }
  return adapter.draft(p);
}

async function runAttempt(adapter, m, p, assisted = false) {
  const d = adapter.draft(p);
  const execution = await adapter.compile(m, d);
  const attempt = adapter.assess(m, d, execution, assisted);
  adapter.record(p, attempt);
  return { d, execution, attempt };
}

// ---------------------------------------------------------------------------
// 1. Adapter registration, exports, geometry invariants & fingerprints
// ---------------------------------------------------------------------------
{
  const ctx = await makeLessonContext();
  const base = baseMission5(ctx);
  const Early = ctx.CodeQuestEarlyLessons;
  const Evidence = ctx.CodeQuestEvidence;
  const adapter = ctx.CodeQuestStructuredLessons.get(5);
  const L05 = ctx.CodeQuestTownLesson05;
  const L05UI = ctx.CodeQuestTownLesson05UI;

  await check("fixture 1a: supersede registration, exports, and all 12 adapter methods", () => {
    assert.ok(L05, "CodeQuestTownLesson05 exported");
    assert.ok(L05UI, "CodeQuestTownLesson05UI exported");
    assert.equal(adapter.revision, "2.2-05.1");
    assert.equal(L05.revision, "2.2-05.1");
    for (const method of [
      "mission", "draft", "source", "compile", "assess", "record",
      "reconcile", "render", "builder", "edit", "feedback", "reference"
    ]) {
      assert.equal(typeof adapter[method], "function", `adapter.${method} is a function`);
    }
    assert.equal(typeof L05UI.map, "function");
  });

  await check("fixture 1b: 8x8 !diorama target ranges, manhattan(C1, Nova)===1, stationary x!==y targets, and safe (y, x) miss squares", () => {
    const fps = new Set();
    const states = [
      ["guided", 0],
      ["challenge", 0],
      ["challenge", 1],
      ["challenge", 2]
    ];

    for (const [phase, variant] of states) {
      const p = Early.profile(null);
      adapter.mission(base, p);
      p.phase = phase;
      p.variant = variant;
      const m = adapter.mission(base, p);
      assert.notEqual(m.diorama, true, `${phase}-${variant} must not use diorama`);
      assert.equal(m.grid.length, 8);
      assert.ok(m.grid.every((row) => row.length === 8 && !/[_#]/.test(row)), "8x8 target range must be open walkable floor");
      assert.equal(m.limit, 10);

      assert.equal(m.town.cannons.length, 1);
      const c1 = m.town.cannons[0];
      assert.equal(c1.id, "C1");
      assert.equal(c1.range, 10);
      assert.equal(c1.ammo, 6);
      assert.equal(manhattan(c1.at, m.startOverride), 1, `${phase}-${variant}: Nova must stand 1 step adjacent to C1`);

      assert.equal(m.town.balloons.length, 3);
      const targetKeySet = new Set(m.town.balloons.map((b) => `${b.path[0].x},${b.path[0].y}`));
      assert.equal(targetKeySet.size, 3, "all 3 balloons must sit on distinct tiles");

      for (const b of m.town.balloons) {
        assert.equal(b.stationary, true, `${phase}-${variant} ${b.id} must be stationary`);
        assert.equal(b.spawnTick, 0);
        assert.equal(b.path.length, 1);
        const pt = b.path[0];
        assert.notEqual(pt.x, pt.y, `${phase}-${variant} ${b.id} must satisfy x !== y`);
        assert.ok(manhattan(c1.at, pt) <= c1.range, `${phase}-${variant} ${b.id} within range`);

        // Swapped coordinate (y, x) must be valid open tile inside range and not overlap targets/cannon/Nova
        const swapped = { x: pt.y, y: pt.x };
        assert.ok(swapped.x >= 0 && swapped.x < 8 && swapped.y >= 0 && swapped.y < 8, "swapped point inside 8x8");
        const tile = m.grid[swapped.y][swapped.x];
        assert.ok(tile !== "_" && tile !== "#", "swapped (y, x) must be walkable open tile");
        assert.ok(manhattan(c1.at, swapped) <= c1.range, "swapped (y, x) must be within C1 range");
        assert.equal(targetKeySet.has(`${swapped.x},${swapped.y}`), false, `${phase}-${variant} swapped (${swapped.x},${swapped.y}) must not hit any balloon`);
        assert.notEqual(`${swapped.x},${swapped.y}`, `${c1.at.x},${c1.at.y}`, "swapped point does not sit on cannon");
        assert.notEqual(`${swapped.x},${swapped.y}`, `${m.startOverride.x},${m.startOverride.y}`, "swapped point does not sit on Nova");
      }

      fps.add(Evidence.fingerprint(m));
    }

    assert.equal(fps.size, 4, "guided + 3 challenge variants produce 4 distinct fingerprints");
  });

  await check("fixture 1c: Evidence.fingerprint changes when balloon/cannon/target fields mutate", () => {
    const p = Early.profile(null);
    const m0 = adapter.mission(base, p);
    const fp0 = Evidence.fingerprint(m0);
    const mutators = [
      (m) => { m.town.balloons[0].path[0].x += 1; },
      (m) => { m.town.cannons[0].at.y += 1; },
      (m) => { m.town.cannons[0].ammo = 4; },
      (m) => { m.semanticConstraints.targets[1].y += 1; }
    ];
    for (const mutate of mutators) {
      const cloned = plain(m0);
      mutate(cloned);
      assert.notEqual(Evidence.fingerprint(cloned), fp0);
    }
  });
}

// ---------------------------------------------------------------------------
// 2. Program editing, Skulpt execution (guided + 3 variants + out-of-order + mastery)
// ---------------------------------------------------------------------------
{
  const ctx = await makeLessonContext();
  const base = baseMission5(ctx);
  const Early = ctx.CodeQuestEarlyLessons;
  const adapter = ctx.CodeQuestStructuredLessons.get(5);
  const L05 = ctx.CodeQuestTownLesson05;

  await check("fixture 2a: aim dropdown validation, preview '?' & error on incomplete aim()", async () => {
    const p = Early.profile(null);
    const m = adapter.mission(base, p);
    adapter.edit(m, p, { action: "add", value: "aim" });
    adapter.edit(m, p, { action: "add", value: "fire" });
    const d = adapter.draft(p);
    assert.equal(d.commands[0].x, null);
    assert.equal(d.commands[0].y, null);

    const preview = L05.program(m, d, true);
    assert.equal(preview.source, "aim(?, ?)\nfire()");
    assert.throws(() => adapter.source(m, d), /请先为第 1 条 aim\(\) 设置 x 和 y 坐标/);
    await assert.rejects(() => adapter.compile(m, d), /请先为第 1 条 aim\(\) 设置 x 和 y 坐标/);

    // Set x only -> still invalid until y is set
    adapter.edit(m, p, { field: `aim-x:${d.commands[0].id}`, value: "1" });
    assert.equal(L05.program(m, adapter.draft(p), true).source, "aim(1, ?)\nfire()");
    assert.throws(() => adapter.source(m, adapter.draft(p)), /请先为第 1 条 aim\(\) 设置 x 和 y 坐标/);

    // Out-of-bounds value cannot corrupt integer coord (ignored as null)
    adapter.edit(m, p, { field: `aim-y:${d.commands[0].id}`, value: "9" });
    assert.equal(adapter.draft(p).commands[0].y, null);

    // Valid select + replace + undo + remove + limit
    adapter.edit(m, p, { field: `aim-y:${d.commands[0].id}`, value: "2" });
    assert.equal(adapter.source(m, adapter.draft(p)), "aim(1, 2)\nfire()");

    adapter.edit(m, p, { action: "select", value: String(d.commands[1].id) });
    adapter.edit(m, p, { action: "add", value: "aim" });
    assert.equal(adapter.draft(p).commands[1].action, "aim");
    adapter.edit(m, p, { action: "undo" });
    assert.equal(adapter.draft(p).commands[1].action, "fire");

    adapter.edit(m, p, { action: "clear" });
    for (let i = 0; i < 10; i += 1) {
      adapter.edit(m, p, { action: "add", value: "fire" });
    }
    const overflow = adapter.edit(m, p, { action: "add", value: "fire" });
    assert.match(overflow.notice, /最多放 10 张指令卡/);
  });

  await check("fixture 2b: guided + all 3 challenge variants solve cleanly via real Skulpt and out-of-order firing", async () => {
    for (const variant of [0, 1, 2]) {
      const p = Early.profile(null);
      const gm = adapter.mission(base, p);
      const gCoords = gm.town.balloons.map((b) => [b.path[0].x, b.path[0].y]);
      addAimFireSequence(adapter, gm, p, gCoords);
      const gRes = await runAttempt(adapter, gm, p, false);
      assert.equal(gRes.execution.error, null);
      assert.equal(gRes.attempt.worldSuccess, true);
      assert.equal(gRes.attempt.success, true);
      assert.equal(gRes.attempt.town.poppedCount, 3);
      assert.equal(gRes.attempt.town.hitCount, 3);
      assert.equal(gRes.attempt.town.missCount, 0);
      assert.equal(p.guidedComplete, true);
      assert.equal(p.mastered, false);

      Early.switchChallenge(p, "challenge", false);
      p.variant = variant;
      const cm = adapter.mission(base, p);
      const rawCoords = cm.town.balloons.map((b) => [b.path[0].x, b.path[0].y]);
      // Fire in custom order B3 -> B1 -> B2 to verify order independence
      const reordered = [rawCoords[2], rawCoords[0], rawCoords[1]];
      addAimFireSequence(adapter, cm, p, reordered);
      const cRes = await runAttempt(adapter, cm, p, false);
      assert.equal(cRes.execution.error, null);
      assert.equal(cRes.attempt.worldSuccess, true);
      assert.equal(cRes.attempt.success, true, `challenge-${variant} passes`);
      assert.equal(cRes.attempt.town.poppedCount, 3);
      assert.equal(p.mastered, true, `challenge-${variant} achieves mastery`);
    }
  });
}

// ---------------------------------------------------------------------------
// 3. Negative & misconception tests in real Skulpt
// ---------------------------------------------------------------------------
{
  const ctx = await makeLessonContext();
  const base = baseMission5(ctx);
  const Early = ctx.CodeQuestEarlyLessons;
  const adapter = ctx.CodeQuestStructuredLessons.get(5);

  await check("fixture 3a: swapping (x, y) to (y, x) runs in Skulpt, emits hit:false on open tile, and blocks pass", async () => {
    const p = Early.profile(null);
    const m = adapter.mission(base, p);
    const targets = m.town.balloons.map((b) => b.path[0]);

    // Swap first target only: (x, y) -> (y, x), keep other 2 correct
    const swappedFirst = [
      [targets[0].y, targets[0].x],
      [targets[1].x, targets[1].y],
      [targets[2].x, targets[2].y]
    ];
    addAimFireSequence(adapter, m, p, swappedFirst);
    const res1 = await runAttempt(adapter, m, p, false);
    assert.equal(res1.execution.error, null, "aim(y, x) + fire() executes in Skulpt without runtime error");
    const fireEvents = res1.execution.events.filter((e) => e.type === "town-fire");
    assert.equal(fireEvents.length, 3);
    assert.equal(fireEvents[0].town.hit, false);
    assert.deepEqual(plain(fireEvents[0].town.target), { x: targets[0].y, y: targets[0].x });
    assert.equal(res1.attempt.worldSuccess, false);
    assert.equal(res1.attempt.success, false);
    assert.equal(res1.attempt.swappedMissed, true);
    assert.equal(res1.attempt.town.missCount, 1);
    assert.equal(res1.attempt.town.poppedCount, 2);
    assert.match(res1.attempt.failure, /横坐标 x|写反/);

    // Swap all 3 targets -> all 3 shots hit open floor and pop 0 balloons
    const swappedAll = targets.map((pt) => [pt.y, pt.x]);
    addAimFireSequence(adapter, m, p, swappedAll);
    const resAll = await runAttempt(adapter, m, p, false);
    assert.equal(resAll.execution.error, null);
    assert.equal(resAll.attempt.town.poppedCount, 0);
    assert.equal(resAll.attempt.town.missCount, 3);
    assert.equal(resAll.attempt.swappedMissed, true);
    assert.equal(resAll.attempt.worldSuccess, false);
    assert.equal(resAll.attempt.success, false);
  });

  await check("fixture 3b: firing without aim() fails in Skulpt with raw failure 'no-aim'", async () => {
    const p = Early.profile(null);
    const m = adapter.mission(base, p);
    adapter.edit(m, p, { action: "add", value: "fire" });
    const res = await runAttempt(adapter, m, p, false);
    assert.equal(typeof res.execution.error, "string", "fire() without aim() raises Skulpt RuntimeError string");
    assert.match(res.execution.error, /还没瞄准/);
    const errEvent = res.execution.events.find((e) => e.type === "town-fire");
    assert.equal(errEvent?.failure, "no-aim");
    assert.equal(res.attempt.errorCode, "no-aim");
    assert.equal(res.attempt.worldSuccess, false);
    assert.equal(res.attempt.success, false);
    assert.match(res.attempt.failure, /还没瞄准目标.*aim\(x, y\)/);
  });

  await check("fixture 3c: hitting only 2 of 3 balloons fails worldSuccess & conceptSuccess", async () => {
    const p = Early.profile(null);
    const m = adapter.mission(base, p);
    const targets = m.town.balloons.slice(0, 2).map((b) => [b.path[0].x, b.path[0].y]);
    addAimFireSequence(adapter, m, p, targets);
    const res = await runAttempt(adapter, m, p, false);
    assert.equal(res.execution.error, null);
    assert.equal(res.attempt.town.poppedCount, 2);
    assert.equal(res.attempt.town.remainingIds.length, 1);
    assert.equal(res.attempt.worldSuccess, false);
    assert.equal(res.attempt.success, false);
    assert.match(res.attempt.failure, /只击破了 2\/3 只泡泡怪.*还差 B3 没有击破/);
  });

  await check("fixture 3d: conceptSuccess blocks synthetic popped state lacking verified town-fire hits", () => {
    const p = Early.profile(null);
    const m = adapter.mission(base, p);
    const targets = m.town.balloons.map((b) => [b.path[0].x, b.path[0].y]);
    const d = addAimFireSequence(adapter, m, p, targets);
    const fakeState = {
      town: {
        poppedCount: 3,
        balloons: m.town.balloons.map((b) => ({ id: b.id, at: b.path[0], status: "popped" }))
      }
    };
    const fakeExecution = {
      error: null,
      source: adapter.source(m, d),
      events: [],
      finalState: fakeState
    };
    const attempt = adapter.assess(m, d, fakeExecution, false);
    assert.equal(attempt.worldSuccess, true);
    assert.equal(attempt.success, false, "popped without town-fire proof must fail conceptSuccess");
    assert.match(attempt.failure, /用 aim\(x, y\) 和 fire\(\) 真实命中并击破全部 3 只泡泡怪/);
  });
}

// ---------------------------------------------------------------------------
// 4. Strong-help isolation, refresh recovery (trace: []), 1.8-05.1 archival & cloud merge
// ---------------------------------------------------------------------------
{
  const ctx = await makeLessonContext();
  const base = baseMission5(ctx);
  const Early = ctx.CodeQuestEarlyLessons;
  const Evidence = ctx.CodeQuestEvidence;
  const adapter = ctx.CodeQuestStructuredLessons.get(5);

  await check("fixture 4a: legacy 1.8-05.1 archival, strong-help isolation, refresh trace:[] recovery & cloud merge", async () => {
    const legacySaved = {
      version: 7,
      contentRevision: "1.8-05.1",
      mastered: true,
      guidedComplete: true,
      guidedEvidence: { contentRevision: "1.8-05.1", success: true },
      attempts: [{ id: "legacy-5", contentRevision: "1.8-05.1", success: true, trace: [] }]
    };
    const p = Early.profile(legacySaved);
    const guidedM = adapter.mission(base, p);
    assert.equal(p.contentRevision, "2.2-05.1");
    assert.equal(p.mastered, false);
    assert.equal(p.guidedComplete, false);
    assert.ok(p.contentArchives["1.8-05.1"], "legacy 1.8-05.1 must be archived");

    // Reference solves guided & allows entering challenge
    adapter.reference(guidedM, p);
    assert.equal(p.assisted, true);
    assert.equal(adapter.draft(p).commands.length, 6);
    const guidedRes = await runAttempt(adapter, guidedM, p, true);
    assert.equal(guidedRes.attempt.success, true);
    assert.equal(Array.isArray(guidedRes.attempt.trace), true, "attempt includes trace array");
    assert.equal(p.guidedComplete, true);
    assert.equal(p.mastered, false);

    // Trigger strong help (reference) on challenge-0 -> passes but MUST NOT master
    Early.switchChallenge(p, "challenge", false);
    const c0 = adapter.mission(base, p);
    adapter.reference(c0, p);
    const c0Res = await runAttempt(adapter, c0, p, p.assisted);
    assert.equal(c0Res.attempt.success, true);
    assert.equal(p.mastered, false, "assisted transfer cannot grant mastered");

    // Simulate reload: profile normalization keeps attempts (thanks to trace: []) and townDrafts
    const reloaded0 = Early.profile(plain(p));
    assert.equal(reloaded0.attempts.length, 2, "refresh keeps recorded attempts via trace: []");
    assert.ok(reloaded0.townDrafts["challenge-0"]?.commands?.length === 6, "refresh preserves townDrafts");
    reloaded0.assisted = false;
    const c0Again = adapter.mission(base, reloaded0);
    assert.equal(reloaded0.assisted, true, "semanticExposures restores assisted flag for exposed variant 0");
    await runAttempt(adapter, c0Again, reloaded0, false);
    assert.equal(reloaded0.mastered, false, "exposedBefore blocks mastery on variant 0");

    // Switch to clean variant 1 (`next`) and solve independently -> mastered === true
    Early.switchChallenge(reloaded0, "challenge", true);
    assert.equal(reloaded0.variant, 1);
    const c1 = adapter.mission(base, reloaded0);
    assert.equal(reloaded0.assisted, false, "clean challenge-1 starts unassisted");
    const c1Coords = c1.town.balloons.map((b) => [b.path[0].x, b.path[0].y]);
    addAimFireSequence(adapter, c1, reloaded0, c1Coords);
    const c1Res = await runAttempt(adapter, c1, reloaded0, false);
    assert.equal(c1Res.attempt.success, true);
    assert.equal(reloaded0.mastered, true, "independent transfer on challenge-1 earns mastery");

    // Later hint exposure after independent mastery must not revoke mastery; merge keeps mastered
    await new Promise((r) => setTimeout(r, 5));
    Evidence.expose(reloaded0, c1, 3, true);
    adapter.reconcile(reloaded0);
    assert.equal(reloaded0.mastered, true);

    const reloadedMastered = Early.profile(plain(reloaded0));
    adapter.reconcile(reloadedMastered);
    assert.equal(reloadedMastered.mastered, true);
    const merged = Early.merge(plain(reloadedMastered), Early.profile(null));
    assert.equal(merged.mastered, true);
  });
}

// ---------------------------------------------------------------------------
// 5. UI rendering, axis ticks, hover tooltips, HTML escaping & #programList click guard
// ---------------------------------------------------------------------------
{
  const headChildren = [];
  const programListListeners = [];
  const fakeProgramList = {
    dataset: {},
    addEventListener(type, fn) {
      programListListeners.push({ type, fn });
    }
  };
  const fakeDoc = {
    head: {
      appendChild(node) {
        headChildren.push(node);
      }
    },
    getElementById(id) {
      if (id === "programList") return fakeProgramList;
      if (id === "town-lesson-05-style") return headChildren.find((n) => n.id === id) || null;
      return null;
    },
    createElement(tag) {
      return { tagName: tag.toUpperCase(), id: "", textContent: "" };
    }
  };

  const ctx = await makeLessonContext({ document: fakeDoc });
  const base = baseMission5(ctx);
  const Early = ctx.CodeQuestEarlyLessons;
  const adapter = ctx.CodeQuestStructuredLessons.get(5);
  const UI = ctx.CodeQuestTownLesson05UI;

  await check("fixture 5a: UI builder, render, axes (x 0..7 / y 0..7), balloon tooltips & playback reticle/shot", async () => {
    const p = Early.profile(null);
    const m = adapter.mission(base, p);
    const b0 = m.town.balloons[0].path[0];
    addAimFireSequence(adapter, m, p, [[b0.x, b0.y]]);

    const view = UI.builder(m, p, { running: false, playback: null, state: null, notice: "<注意>" });
    assert.equal(view.hideFunctionTab, true);
    assert.match(view.palette, /data-value="aim"/);
    assert.match(view.palette, /data-value="fire"/);
    assert.match(view.list, /town-aim-controls/);
    assert.match(view.list, /data-lesson-field="aim-x:1"/);
    assert.match(view.list, /data-lesson-field="aim-y:1"/);
    assert.match(view.list, /class="program-replace" data-lesson-action="select"/);
    assert.match(view.list, /class="program-remove" data-lesson-action="remove"/);
    assert.match(view.feedback, /&lt;注意&gt;/);
    assert.match(view.feedback, /已击破 0\/3/);

    assert.ok(headChildren.some((n) => n.id === "town-lesson-05-style"), "style element injected once");

    const res = await runAttempt(adapter, m, p, false);
    const fireEvt = res.execution.events.find((e) => e.type === "town-fire");
    assert.ok(fireEvt && fireEvt.hit === true);

    const htmlLive = UI.render(m, p, { running: false, playback: { event: fireEvt }, state: null });
    assert.match(htmlLive, /x→/);
    assert.match(htmlLive, /y↓/);
    assert.match(htmlLive, /<title>B1\(\d,\d\)(?:\s+已击破)?<\/title>/);
    assert.match(htmlLive, /<title>B2\(\d,\d\)<\/title>/);
    assert.match(htmlLive, /<title>B3\(\d,\d\)<\/title>/);
    assert.match(htmlLive, /town-aim-reticle/);
    assert.match(htmlLive, /town-shot-trace/);
    assert.match(htmlLive, /✓B1/);
  });

  await check("fixture 5b: #programList click guard stops propagation inside .town-aim-controls except button[data-lesson-action]", () => {
    const clickListener = programListListeners.find((l) => l.type === "click");
    assert.ok(clickListener, "click listener installed on #programList");

    let stoppedSelect = false;
    clickListener.fn({
      target: {
        closest(sel) {
          if (sel === ".town-aim-controls") return {};
          return null;
        }
      },
      stopPropagation() {
        stoppedSelect = true;
      }
    });
    assert.equal(stoppedSelect, true, "clicking <select> inside .town-aim-controls stops propagation");

    let stoppedActionBtn = false;
    clickListener.fn({
      target: {
        closest(sel) {
          if (sel === ".town-aim-controls") return {};
          if (sel === "button[data-lesson-action]") return {};
          return null;
        }
      },
      stopPropagation() {
        stoppedActionBtn = true;
      }
    });
    assert.equal(stoppedActionBtn, false, "clicking button[data-lesson-action] still propagates");
  });
}

// ---------------------------------------------------------------------------
// 6. world-scene.js 3D rendering (< 1500 meshes) + Static safety scan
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
    setAttribute(n, a) { this.attributes[n] = a; }
  }
  class MockMaterial { constructor(opts = {}) { this.opts = opts; this.color = opts.color; } }
  class MockShape { moveTo() {} lineTo() {} quadraticCurveTo() {} closePath() {} }
  const THREE = {
    WebGLRenderer: class { constructor() { this.shadowMap = {}; } setPixelRatio() {} setClearColor() {} setSize() {} render() {} },
    PCFSoftShadowMap: 1, SRGBColorSpace: 1, ACESFilmicToneMapping: 1, LinearFilter: 1, DoubleSide: 2, RepeatWrapping: 1,
    MathUtils: { degToRad: (d) => (d * Math.PI) / 180 },
    Scene: class extends MockNode {}, Group: class extends MockNode {},
    Mesh: class extends MockNode { constructor(g, m) { super(); this.isMesh = true; this.geometry = g; this.material = m; } },
    Sprite: class extends MockNode { constructor(m) { super(); this.isSprite = true; this.material = m; } },
    Fog: class {},
    PerspectiveCamera: class extends MockNode {
      constructor() { super(); this.matrixWorld = {}; this.aspect = 1.5; }
      updateMatrixWorld() {} updateProjectionMatrix() {} lookAt() {}
    },
    HemisphereLight: class extends MockNode {},
    DirectionalLight: class extends MockNode { constructor() { super(); this.shadow = { mapSize: { set() {} }, camera: {} }; } },
    Vector3: class { constructor(x, y, z) { return Vec3(x, y, z); } },
    CanvasTexture: class { constructor() { this.repeat = { set() {} }; } },
    MeshPhysicalMaterial: MockMaterial, MeshStandardMaterial: MockMaterial, MeshBasicMaterial: MockMaterial, SpriteMaterial: MockMaterial,
    Shape: MockShape, ExtrudeGeometry: MockGeo, CylinderGeometry: MockGeo, CircleGeometry: MockGeo, SphereGeometry: MockGeo,
    IcosahedronGeometry: MockGeo, DodecahedronGeometry: MockGeo, ConeGeometry: MockGeo, OctahedronGeometry: MockGeo,
    TorusGeometry: MockGeo, RingGeometry: MockGeo, BoxGeometry: MockGeo, PlaneGeometry: MockGeo, BufferGeometry: MockGeo,
    BufferAttribute: class {}, Float32BufferAttribute: class {}
  };
  const fakePaint = {
    createLinearGradient: () => ({ addColorStop() {} }),
    fillRect() {}, beginPath() {}, ellipse() {}, fill() {}, stroke() {}, moveTo() {}, lineTo() {},
    arc() {}, strokeRect() {}, roundRect() {}, measureText: () => ({ width: 50 }), strokeText() {}, fillText() {}
  };
  const sceneCtx = makeContext({
    THREE,
    location: { search: "?lesson=course-05&debug3d=1" },
    document: { hidden: false, createElement: () => ({ width: 128, height: 128, getContext: () => fakePaint }) },
    matchMedia: () => ({ matches: true }),
    requestAnimationFrame: () => 0
  });
  await loadScripts(sceneCtx, [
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
    "signal-runner-node/navigation-lessons.js",
    "signal-runner-node/navigation-lessons-ui.js",
    "signal-runner-node/course-data.js",
    "signal-runner-node/v16-course-overrides.js",
    "signal-runner-node/early-lessons.js",
    "signal-runner-node/world-props/registry.js",
    "signal-runner-node/world-props/town.js",
    "signal-runner-node/world-props/cannon-live.js",
    "signal-runner-node/world-props/balloon.js",
    "signal-runner-node/world-scene.js",
    "signal-runner-node/town-lessons/lesson-05.js",
    "signal-runner-node/town-lessons/lesson-05-ui.js"
  ]);

  const canvas = { clientWidth: 960, clientHeight: 640, isConnected: true, getBoundingClientRect: () => ({ width: 960, height: 640 }) };
  const worldScene = sceneCtx.CodeQuestWorldScene.create(canvas, {});
  assert.equal(worldScene.ok, true);
  const adapter = sceneCtx.CodeQuestStructuredLessons.get(5);
  const base = baseMission5(sceneCtx);

  function buildSimGrid(m) {
    const materials = new Map();
    m.grid.forEach((row, y) => [...row].forEach((ch, x) => {
      if (ch === "g") materials.set(`${x},${y}`, "grass");
      if (ch === "s") materials.set(`${x},${y}`, "sand");
    }));
    return {
      width: m.grid[0].length,
      height: m.grid.length,
      start: m.startOverride,
      relay: null,
      voids: new Set(),
      waters: new Set(),
      walls: new Set(),
      hazards: new Set(),
      materials,
      beacons: new Map()
    };
  }

  await check("fixture 6a: world-scene renders cannon-live + 3 balloons across guided & 3 variants (<1500 meshes)", async () => {
    for (const [phase, variant] of [["guided", 0], ["challenge", 0], ["challenge", 1], ["challenge", 2]]) {
      const p = sceneCtx.CodeQuestEarlyLessons.profile(null);
      adapter.mission(base, p);
      p.phase = phase;
      p.variant = variant;
      const m = adapter.mission(base, p);
      const grid = buildSimGrid(m);
      worldScene.render({
        x: m.startOverride.x,
        y: m.startOverride.y,
        dir: m.startDir,
        shield: 0,
        path: [],
        collected: new Set(),
        grid
      }, m, {});
      assert.ok(sceneCtx.__cqp3d.meshes > 0 && sceneCtx.__cqp3d.meshes < 1500, `${phase}-${variant} start meshes ${sceneCtx.__cqp3d.meshes} < 1500`);
      assert.equal(sceneCtx.__cqp3d.props["cannon-live"], 1, `${phase}-${variant} renders 1 cannon-live`);
      assert.equal(sceneCtx.__cqp3d.props.balloon, 3, `${phase}-${variant} renders 3 stationary balloons`);
    }

    // Mid-playback fire event on guided mission
    const pLive = sceneCtx.CodeQuestEarlyLessons.profile(null);
    const mLive = adapter.mission(base, pLive);
    addAimFireSequence(adapter, mLive, pLive, mLive.town.balloons.map((b) => [b.path[0].x, b.path[0].y]));
    const { execution } = await runAttempt(adapter, mLive, pLive, false);
    const firstFire = execution.events.find((e) => e.type === "town-fire");
    const lastEvent = execution.events.at(-1);
    const grid = buildSimGrid(mLive);

    worldScene.render({
      x: mLive.startOverride.x,
      y: mLive.startOverride.y,
      dir: mLive.startDir,
      shield: 0,
      path: [],
      collected: new Set(),
      town: firstFire.state.town,
      grid
    }, mLive, { playback: { event: firstFire } });
    assert.ok(sceneCtx.__cqp3d.meshes > 0 && sceneCtx.__cqp3d.meshes < 1500, "mid town-fire meshes < 1500");
    assert.equal(sceneCtx.__cqp3d.props["cannon-live"], 1);
    assert.equal(sceneCtx.__cqp3d.props.balloon, 3, "mid fire shows 2 active + 1 bursting balloon");

    worldScene.render({
      x: mLive.startOverride.x,
      y: mLive.startOverride.y,
      dir: mLive.startDir,
      shield: 0,
      path: [],
      collected: new Set(),
      town: lastEvent.state.town,
      grid
    }, mLive, {});
    assert.ok(sceneCtx.__cqp3d.meshes > 0 && sceneCtx.__cqp3d.meshes < 1500, "post-pop meshes < 1500");
    assert.equal(sceneCtx.__cqp3d.props.balloon || 0, 0, "after playback settles all 3 popped balloons disappear cleanly");
  });

  await check("fixture 6b: static scan ensures zero .worldProps reads, zero asset literals, and zero forbidden terms", async () => {
    const files = [
      "signal-runner-node/town-lessons/lesson-05.js",
      "signal-runner-node/town-lessons/lesson-05-ui.js"
    ];
    const forbiddenTerm = new RegExp(`\\b${"bea"}${"con"}\\b`, "i");
    const forbiddenGems = new RegExp(`${"宝"}${"石"}|${"中继"}${"站"}`);
    const sources = await Promise.all(files.map(read));
    for (let i = 0; i < files.length; i += 1) {
      const file = files[i];
      const src = sources[i];
      const stripped = src.replace(
        /"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|`(?:\\.|[^`\\])*`|\/\*[\s\S]*?\*\/|\/\/[^\n]*/g,
        (token) => (token.startsWith("/") ? " " : token)
      );
      assert.equal(/(?:\?\.|\.)\s*worldProps\b(?!\s*=(?!=))/.test(stripped), false, `${file} must not read .worldProps`);
      assert.equal(/\[\s*["'`]worldProps["'`]\s*\](?!\s*=(?!=))/.test(stripped), false, `${file} must not read ["worldProps"]`);
      assert.equal(/\{[^}]*\bworldProps\b[^}]*\}\s*=(?!=)/.test(stripped), false, `${file} must not destructure worldProps`);
      for (const match of src.matchAll(/(["'])([^"'\n]+)\1/g)) {
        assert.equal(/\.(?:css|html|js|png|jpg|jpeg|svg|webp|gif)(?:[?#].*)?$/i.test(match[2]), false, `${file} must not contain asset literal ${match[2]}`);
      }
      assert.equal(forbiddenTerm.test(src), false, `${file} must not mention forbidden term`);
      assert.equal(forbiddenGems.test(src), false, `${file} must not mention legacy gem/relay copy`);
    }
  });
}

console.log(`lesson-05: ${passed} checks passed.`);
