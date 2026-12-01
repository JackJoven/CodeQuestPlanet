import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";

const root = new URL("../../", import.meta.url);
const read = (path) => readFile(new URL(path, root), "utf8");
const plain = (value) => JSON.parse(JSON.stringify(value));

function makeContext() {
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
  "signal-runner-node/town-actions/registry.js",
  "signal-runner-node/town-actions/build.js",
  "signal-runner-node/python-runtime-core.js",
  "signal-runner-node/progressive-lessons.js",
  "signal-runner-node/progressive-lessons-ui.js",
  "signal-runner-node/course-data.js",
  "signal-runner-node/v16-course-overrides.js",
  "signal-runner-node/early-lessons.js",
  "signal-runner-node/town-lessons/lesson-09.js",
  "signal-runner-node/town-lessons/lesson-09-ui.js"
];

for (const file of scripts) {
  vm.runInContext(await read(file), ctx, { filename: file });
}

const E = ctx.CodeQuestEarlyLessons;
const Ev = ctx.CodeQuestEvidence;
const Rules = ctx.CodeQuestTownRules;
const adapter = ctx.CodeQuestStructuredLessons.get(9);
const base = ctx.SignalRunnerCourseData.missions[8];

let passed = 0;
function check(name, fn) {
  fn();
  passed += 1;
  console.log(`✓ ${name}`);
}

async function runLesson(p, prepare, options = {}) {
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
// 0. Adapter registration, map scale, and semantic fingerprint uniqueness
// ---------------------------------------------------------------------------
check("supersede registered lesson 9 with revision 2.2-09.1 and builder", () => {
  assert.equal(base.id, "course-09");
  assert.equal(adapter.revision, "2.2-09.1");
  assert.equal(typeof adapter.builder, "function");
  assert.equal(ctx.CodeQuestStructuredLessons.forRevision("2.2-09.1").revision, "2.2-09.1");
});

const guidedP = E.profile();
const guidedM = E.mission(base, guidedP);
const guidedFp = Ev.fingerprint(guidedM);

check("guided and all challenge variants meet >= 9x5, >= 15 active tiles, valid town, unique fingerprints", () => {
  const seenFps = new Set([guidedFp]);
  const scenarios = [
    { name: "guided", m: guidedM },
    ...[0, 1, 2].map((variant) => {
      const p = E.profile();
      adapter.mission(base, p);
      p.phase = "challenge";
      p.variant = variant;
      return { name: `challenge-${variant}`, m: adapter.mission(base, p) };
    })
  ];

  for (const item of scenarios) {
    const { m, name } = item;
    assert.ok(m.grid.length >= 5, `${name} height >= 5`);
    assert.ok(m.grid[0].length >= 9, `${name} width >= 9`);
    const activeTiles = m.grid.flatMap((r) => [...r]).filter((t) => t !== "_").length;
    assert.ok(activeTiles >= 15, `${name} active tiles (${activeTiles}) >= 15`);
    assert.equal(Rules.validate(m.town, m.grid), true);
    if (name !== "guided") {
      const fp = Ev.fingerprint(m);
      assert.equal(seenFps.has(fp), false, `${name} fingerprint must be unique`);
      seenFps.add(fp);
      const ys = new Set(m.town.sites.map((s) => s.at.y));
      assert.ok(ys.has(1) && ys.has(3), `${name} must place sites on opposite sides of the street`);
    }
  }

  // Changing town or limit alters semantic fingerprint
  const mutatedTown = plain(guidedM);
  mutatedTown.town.sites[0].at.x = 3;
  assert.notEqual(Ev.fingerprint(mutatedTown), guidedFp);
  const mutatedLimit = plain(guidedM);
  mutatedLimit.semanticConstraints.limit = 99;
  assert.notEqual(Ev.fingerprint(mutatedLimit), guidedFp);
});

// ---------------------------------------------------------------------------
// 1. Fixture 1: Reference solution (guided + challenge => mastered === true)
// ---------------------------------------------------------------------------
{
  const p = E.profile();
  const g = await runLesson(p, (d, m) => adapter.reference(m, p));
  check("fixture 1a: reference solution passes guided with 3 built houses via build_house()", () => {
    assert.equal(g.execution.error, null);
    assert.equal(g.attempt.worldSuccess, true);
    assert.equal(g.attempt.success, true, g.attempt.failure);
    assert.deepEqual(plain(g.attempt.completedSites), ["H1", "H2", "H3"]);
    assert.equal(p.completed, true);
    assert.equal(p.guidedComplete, true);
    assert.equal(p.mastered, false);
  });

  p.phase = "challenge";
  p.variant = 0;
  const c0 = await runLesson(p, (d, m) => adapter.reference(m, p));
  check("fixture 1b: independent reference solution passes challenge and sets mastered === true", () => {
    assert.equal(c0.execution.error, null);
    assert.equal(c0.attempt.worldSuccess, true);
    assert.equal(c0.attempt.success, true, c0.attempt.failure);
    assert.deepEqual(plain(c0.attempt.completedSites), ["H1", "H2"]);
    assert.notEqual(c0.attempt.fingerprint, g.attempt.fingerprint);
    assert.equal(p.mastered, true);
  });

  for (const variant of [1, 2]) {
    const vp = E.profile();
    adapter.mission(base, vp);
    vp.phase = "challenge";
    vp.variant = variant;
    const cv = await runLesson(vp, (d, m) => adapter.reference(m, vp));
    check(`fixture 1c: challenge variant ${variant} reference solution passes`, () => {
      assert.equal(cv.execution.error, null);
      assert.equal(cv.attempt.worldSuccess, true);
      assert.equal(cv.attempt.success, true, cv.attempt.failure);
    });
  }
}

// ---------------------------------------------------------------------------
// 2. Fixture 2: Alternative valid solutions (reverse order & post-turn in fn)
// ---------------------------------------------------------------------------
{
  // 2a: Walk to farthest site H3 first and build H3 -> H2 -> H1 back along street
  const pRev = E.profile();
  const reverseMain = [
    "move", "move", "move", "move", "move", "move",
    "left", "call",
    "left", "move", "move", "move",
    "right", "call",
    "left", "move", "move",
    "right", "call"
  ];
  const revRes = await runLesson(pRev, (d) => {
    d.functionCommands = ["wall", "roof", "door"].map((action, i) => ({ id: 101 + i, action }));
    d.commands = reverseMain.map((action, i) => ({ id: i + 1, action }));
  }, { limitOverride: 24 });
  check("fixture 2a: alternative solution building farthest-first H3 -> H2 -> H1 passes", () => {
    assert.equal(revRes.execution.error, null);
    assert.equal(revRes.attempt.worldSuccess, true);
    assert.equal(revRes.attempt.success, true, revRes.attempt.failure);
    assert.deepEqual(plain(revRes.attempt.completedSites), ["H3", "H2", "H1"]);
  });

  // 2b: Blueprint ends with turn_right() to return to street direction, plus 3x right instead of left
  const pTurn = E.profile();
  const turnMain = [
    "move", "left", "call",
    "move", "move", "left", "call",
    "move", "move", "move", "right", "right", "right", "call"
  ];
  const turnRes = await runLesson(pTurn, (d) => {
    d.functionCommands = ["wall", "roof", "door", "right"].map((action, i) => ({ id: 101 + i, action }));
    d.commands = turnMain.map((action, i) => ({ id: i + 1, action }));
  });
  check("fixture 2b: alternative solution with post-build turn in blueprint and 3x right passes within default limit", () => {
    assert.equal(turnRes.execution.error, null);
    assert.equal(turnRes.attempt.worldSuccess, true);
    assert.equal(turnRes.attempt.success, true, turnRes.attempt.failure);
    assert.deepEqual(plain(turnRes.attempt.completedSites), ["H1", "H2", "H3"]);
  });
}

// ---------------------------------------------------------------------------
// 3. Fixture 3: No function (strict limit blocks; relaxed limit => worldSuccess true, success false)
// ---------------------------------------------------------------------------
{
  const manualNoFn = [
    "move", "left", "wall", "roof", "door", "right",
    "move", "move", "left", "wall", "roof", "door", "right",
    "move", "move", "move", "left", "wall", "roof", "door"
  ];

  // Strict limit check
  const pStrict = E.profile();
  const mStrict = adapter.mission(base, pStrict);
  for (let i = 0; i < mStrict.limit; i += 1) {
    const r = adapter.edit(mStrict, pStrict, { action: "add", value: "move" });
    assert.equal(r.reset, true);
  }
  const over = adapter.edit(mStrict, pStrict, { action: "add", value: "wall" });
  check("fixture 3a: default limit blocks manual no-function 20-card solution", () => {
    assert.equal(mStrict.limit, 15);
    assert.ok(manualNoFn.length > mStrict.limit);
    assert.equal(over.reset, false);
    assert.match(over.notice, /最多放 15 张/);
  });

  // Relaxed limit check
  const pRelaxed = E.profile();
  const relaxedRes = await runLesson(pRelaxed, (d) => {
    d.functionCommands = [];
    d.commands = manualNoFn.map((action, i) => ({ id: i + 1, action }));
  }, { limitOverride: 64 });
  check("fixture 3b: no-function under relaxed limit gives worldSuccess=true, success=false", () => {
    assert.equal(relaxedRes.execution.error, null);
    assert.equal(relaxedRes.attempt.worldSuccess, true);
    assert.equal(relaxedRes.attempt.success, false);
    assert.equal(relaxedRes.attempt.calls.length, 0);
    assert.match(relaxedRes.attempt.failure, /build_house\(\)/);
  });
}

// ---------------------------------------------------------------------------
// 4. Fixture 4: Wrong part order in blueprint (roof before wall)
// ---------------------------------------------------------------------------
{
  const pWrongOrder = E.profile();
  const wrongOrderRes = await runLesson(pWrongOrder, (d, m) => {
    adapter.reference(m, pWrongOrder);
    d.functionCommands = ["roof", "wall", "door"].map((action, i) => ({ id: 101 + i, action }));
  });
  check("fixture 4: roof before wall in blueprint executes in Skulpt and fails on first house with order failure", () => {
    assert.ok(wrongOrderRes.execution.error);
    assert.match(wrongOrderRes.execution.error, /屋顶需要先有墙支撑/);
    const lastEvt = wrongOrderRes.execution.events.at(-1);
    assert.equal(lastEvt.type, "town-build");
    assert.equal(lastEvt.failure, "order");
    assert.equal(lastEvt.town.siteId, "H1");
    assert.equal(lastEvt.town.part, "roof");
    assert.equal(lastEvt.state.town.lastFailure.failure, "order");
    assert.equal(wrongOrderRes.attempt.worldSuccess, false);
    assert.equal(wrongOrderRes.attempt.success, false);
  });
}

// ---------------------------------------------------------------------------
// 5. Fixture 5: Only 1 site uses build_house(), other 2 manual (+ cheat check)
// ---------------------------------------------------------------------------
{
  const pOneCall = E.profile();
  const oneCallMain = [
    "move", "left", "call", "right",
    "move", "move", "left", "wall", "roof", "door", "right",
    "move", "move", "move", "left", "wall", "roof", "door"
  ];
  const oneCallRes = await runLesson(pOneCall, (d) => {
    d.functionCommands = ["wall", "roof", "door"].map((action, i) => ({ id: 101 + i, action }));
    d.commands = oneCallMain.map((action, i) => ({ id: i + 1, action }));
  }, { limitOverride: 64 });
  check("fixture 5a: calling build_house() on only 1 site + building others manually yields worldSuccess=true, success=false", () => {
    assert.equal(oneCallRes.execution.error, null);
    assert.equal(oneCallRes.attempt.worldSuccess, true);
    assert.equal(oneCallRes.attempt.success, false);
    assert.deepEqual(plain(oneCallRes.attempt.completedSites), ["H1"]);
  });

  // Calling build_house() twice on the SAME site or moving during call cannot bypass site check
  const pMoveInside = E.profile();
  const moveInsideRes = await runLesson(pMoveInside, (d) => {
    // At (1,2) facing E (not facing H1), moves inside function then turns left and builds H1
    d.functionCommands = ["move", "left", "wall", "roof", "door"].map((action, i) => ({ id: 101 + i, action }));
    d.commands = ["call", "right", "move", "call", "right", "move", "move", "call"].map((action, i) => ({ id: i + 1, action }));
  }, { limitOverride: 64 });
  check("fixture 5b: build_house() that moves to another tile instead of facing site at call start is rejected", () => {
    assert.equal(moveInsideRes.attempt.worldSuccess, true);
    assert.equal(moveInsideRes.attempt.success, false);
    assert.equal(moveInsideRes.attempt.completedSites.length, 0);
  });
}

// ---------------------------------------------------------------------------
// 6. Fixture 6: Calling build_house() when not standing in front of a site
// ---------------------------------------------------------------------------
{
  const pNoSite = E.profile();
  const noSiteRes = await runLesson(pNoSite, (d) => {
    d.functionCommands = ["wall", "roof", "door"].map((action, i) => ({ id: 101 + i, action }));
    d.commands = [{ id: 1, action: "call" }];
  });
  check("fixture 6: calling build_house() when not facing a site runs and fails with 前方没有工地", () => {
    assert.ok(noSiteRes.execution.error);
    assert.match(noSiteRes.execution.error, /前方没有工地/);
    const lastEvt = noSiteRes.execution.events.at(-1);
    assert.equal(lastEvt.type, "town-build");
    assert.equal(lastEvt.failure, "no-site");
    assert.equal(lastEvt.state.town.lastFailure.failure, "no-site");
    assert.equal(noSiteRes.attempt.worldSuccess, false);
    assert.equal(noSiteRes.attempt.success, false);
  });
}

// ---------------------------------------------------------------------------
// 7. Strong-hint isolation, revision migration, persistence, edit & UI checks
// ---------------------------------------------------------------------------
{
  const p = E.profile();
  const mG = adapter.mission(base, p);
  p.assisted = true;
  Ev.expose(p, mG, 3, true);
  const gAssisted = await runLesson(p, (d, m) => adapter.reference(m, p));
  assert.equal(gAssisted.attempt.worldSuccess, true);
  assert.equal(gAssisted.attempt.success, true);
  assert.equal(p.completed, true);
  assert.equal(p.guidedComplete, true);
  assert.equal(p.mastered, false);

  // Switch to challenge variant 0 and expose hint 3 / reference before running
  p.phase = "challenge";
  p.variant = 0;
  const mC0 = adapter.mission(base, p);
  p.assisted = true;
  Ev.expose(p, mC0, 3, true);
  await runLesson(p, (d, m) => adapter.reference(m, p));
  assert.equal(p.mastered, false, "assisted challenge must not grant mastery");

  // Switch away and back to SAME challenge variant 0; E().enter must restore assisted=true and block mastery
  p.phase = "guided";
  adapter.mission(base, p);
  p.phase = "challenge";
  p.variant = 0;
  adapter.mission(base, p);
  assert.equal(p.assisted, true, "E().enter restores assisted=true for exposed fingerprint");
  await runLesson(p, (d, m) => adapter.reference(m, p));
  assert.equal(p.mastered, false, "retrying same exposed challenge cannot grant mastery");

  // Switch to challenge variant 1 (unexposed!) and solve cleanly -> mastered!
  p.phase = "challenge";
  p.variant = 1;
  const mC1 = adapter.mission(base, p);
  assert.equal(p.assisted, false, "new challenge variant starts unassisted");
  await runLesson(p, (d, m) => adapter.reference(m, p));
  assert.equal(p.mastered, true, "unassisted new variant grants mastery");

  // Reload persistence round-trip via E.profile(JSON.parse(JSON.stringify(p)))
  const reloaded = E.profile(JSON.parse(JSON.stringify(p)));
  adapter.reconcile(reloaded);
  const reloadedM = adapter.mission(base, reloaded);
  check("fixture 7a: strong-hint isolation and refresh persistence via E.profile survive round-trip", () => {
    assert.equal(reloaded.contentRevision, "2.2-09.1");
    assert.equal(reloaded.mastered, true);
    assert.ok(reloaded.attempts.length >= 3);
    assert.ok(Object.keys(reloaded.townDrafts || {}).length >= 3);
    assert.equal(reloadedM.early.key, mC1.early.key);
  });
}

// Legacy v1.8 profile upgrade archives old mastery and resets v2.2 progress
check("legacy 1.8-09.2 mastered profile is archived and not inherited into 2.2-09.1", () => {
  const legacy = E.profile();
  legacy.contentRevision = "1.8-09.2";
  legacy.mastered = true;
  legacy.completed = true;
  legacy.guidedComplete = true;
  legacy.guidedEvidence = { id: "old", contentRevision: "1.8-09.2", success: true };

  const upgradedM = adapter.mission(base, legacy);
  assert.equal(upgradedM.contentRevision, "2.2-09.1");
  assert.equal(legacy.contentRevision, "2.2-09.1");
  assert.equal(legacy.mastered, false);
  assert.equal(legacy.completed, false);
  assert.equal(legacy.guidedComplete, false);
  assert.equal(legacy.contentArchives["1.8-09.2"].guidedEvidence.id, "old");
});

// Edit operations: blueprint limit 6, select-function, remove-function, clear-function, main select/replace/undo/clear
check("edit handles blueprint limit 6, replace/remove/clear, and main select/replace/undo", () => {
  const p = E.profile();
  const m = adapter.mission(base, p);
  for (const act of ["wall", "roof", "door", "move", "left", "right"]) {
    const res = adapter.edit(m, p, { action: "add-function", value: act });
    assert.equal(res.reset, true);
  }
  const blockedFn = adapter.edit(m, p, { action: "add-function", value: "wall" });
  assert.equal(blockedFn.reset, false);
  assert.match(blockedFn.notice, /蓝图最多放 6 张/);

  const d = adapter.draft(p);
  assert.equal(d.functionCommands.length, 6);
  const firstFnId = d.functionCommands[0].id;
  adapter.edit(m, p, { action: "select-function", value: firstFnId });
  assert.equal(d.selectedFunction, firstFnId);
  adapter.edit(m, p, { action: "add-function", value: "move" });
  assert.equal(d.functionCommands[0].action, "move");
  assert.equal(d.functionCommands[0].id, firstFnId);
  assert.equal(d.selectedFunction, null);
  adapter.edit(m, p, { action: "remove-function", value: firstFnId });
  assert.equal(d.functionCommands.length, 5);
  adapter.edit(m, p, { action: "clear-function" });
  assert.equal(d.functionCommands.length, 0);

  // Main select + replace + undo
  adapter.edit(m, p, { action: "add", value: "move" });
  adapter.edit(m, p, { action: "add", value: "left" });
  const mainFirstId = d.commands[0].id;
  adapter.edit(m, p, { action: "select", value: mainFirstId });
  adapter.edit(m, p, { action: "add", value: "call" });
  assert.equal(d.commands[0].action, "call");
  assert.equal(d.commands[0].id, mainFirstId);
  adapter.edit(m, p, { action: "undo" });
  assert.equal(d.commands[0].action, "move");
  adapter.edit(m, p, { action: "clear" });
  assert.equal(d.commands.length, 0);
});

// Source validation throws clear Chinese errors before compile when missing main or missing blueprint body
check("source validation throws actionable Chinese message when main empty or blueprint empty with call", () => {
  const p = E.profile();
  const m = adapter.mission(base, p);
  assert.throws(() => adapter.source(m, adapter.draft(p)), /主程序/);
  adapter.edit(m, p, { action: "add", value: "call" });
  assert.throws(() => adapter.source(m, adapter.draft(p)), /蓝图/);
});

// UI contract checks: builder(), render(), map()
check("UI builder and render obey adapter contract, CSS reuse, chip replace buttons, and minimap labels", () => {
  const p = E.profile();
  const m = adapter.mission(base, p);
  adapter.reference(m, p);
  const view = adapter.builder(m, p, {
    running: false,
    notice: "测试提示<script>alert(1)</script>",
    playback: {
      event: {
        line: 2,
        programStep: "function-101",
        callProgramStep: "command-3",
        message: "第 2 行 build(\"wall\")：工地 H1 盖好了墙。",
        state: {
          x: 2,
          y: 2,
          directionName: "N",
          town: {
            sites: [
              { id: "H1", at: { x: 2, y: 1 }, parts: ["wall"] },
              { id: "H2", at: { x: 4, y: 1 }, parts: ["wall", "roof"] },
              { id: "H3", at: { x: 7, y: 1 }, parts: ["wall", "roof", "door"] }
            ],
            lastFailure: null
          }
        }
      }
    }
  });

  assert.equal(view.hideFunctionTab, false);
  assert.equal(view.functionTabLabel, "蓝图");
  assert.equal(view.count, 14);
  assert.match(view.palette, /data-lesson-action="add"/);
  assert.match(view.palette, /build_house\(\)/);
  assert.match(view.list, /class="program-replace" data-lesson-action="select"/);
  assert.match(view.list, /data-lesson-action="remove"/);
  assert.match(view.list, /is-current/);
  assert.match(view.definition, /data-lesson-action="add-function"/);
  assert.match(view.definition, /data-lesson-action="select-function"/);
  assert.match(view.definition, /data-lesson-action="remove-function"/);
  assert.match(view.feedback, /&lt;script&gt;alert\(1\)&lt;\/script&gt;/);

  const html = adapter.render(m, p, {
    storage: "已自动保存",
    running: false,
    playback: {
      event: {
        line: 2,
        state: {
          x: 2,
          y: 2,
          directionName: "N",
          town: {
            sites: [
              { id: "H1", at: { x: 2, y: 1 }, parts: [] },
              { id: "H2", at: { x: 4, y: 1 }, parts: ["wall"] },
              { id: "H3", at: { x: 7, y: 1 }, parts: ["wall", "roof"] }
            ],
            lastFailure: { action: "build", failure: "order", siteId: "H1", part: "roof", at: { x: 2, y: 1 } }
          }
        }
      }
    }
  });

  for (const cls of [
    "early-heading", "early-phases", "early-goal", "foundation-rule",
    "parameter-support", "early-help-details", "parameter-code",
    "parameter-overview", "early-mastery"
  ]) {
    assert.ok(html.includes(cls), `render() must include CSS class ${cls}`);
  }
  assert.equal(html.includes("structured-program-overview"), false);
  assert.match(html, /小镇要 3 座一样的小屋/);
  assert.match(html, /错/);
  assert.match(html, /墙/);
  assert.match(html, /屋/);
  assert.match(html, /↑/);
});

console.log(`lesson-09: ${passed} checks passed.`);
