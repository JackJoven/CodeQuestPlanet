import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";

const root = new URL("../../", import.meta.url);
const read = (path) => readFile(new URL(path, root), "utf8");
const plain = (value) => JSON.parse(JSON.stringify(value));

function makeContext(search = "?lesson=course-09&ver=2.3") {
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
  "signal-runner-node/town-actions/registry.js",
  "signal-runner-node/town-actions/build.js",
  "signal-runner-node/python-runtime-core.js",
  "signal-runner-node/progressive-lessons.js",
  "signal-runner-node/progressive-lessons-ui.js",
  "signal-runner-node/course-data.js",
  "signal-runner-node/v16-course-overrides.js",
  "signal-runner-node/early-lessons.js",
  "signal-runner-node/town-lessons/lesson-09.js",
  "signal-runner-node/town-lessons/lesson-09-ui.js",
  "signal-runner-node/town-lessons-v23/lesson-09.js",
  "signal-runner-node/town-lessons-v23/lesson-09-ui.js"
];

for (const file of scripts) {
  vm.runInContext(await read(file), ctx, { filename: file });
}

const E = ctx.CodeQuestEarlyLessons;
const Ev = ctx.CodeQuestEvidence;
const SL = ctx.CodeQuestStructuredLessons;
const WorldRules = ctx.CodeQuestWorldRules;
const TownRules = ctx.CodeQuestTownRules;
const base = ctx.SignalRunnerCourseData.missions[8];

let passed = 0;
function check(name, fn) {
  fn();
  passed += 1;
  console.log(`✓ ${name}`);
}

const v23Adapter = SL.getVariant("2.3", 9);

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
// 0. Variant registration & v2.2 isolation
// ---------------------------------------------------------------------------
check("registerVariant registers 2.3-09.1 without touching default 2.2-09.1", () => {
  assert.equal(base.id, "course-09");
  assert.ok(ctx.CodeQuestTownV23Lesson09);
  assert.ok(ctx.CodeQuestTownV23Lesson09UI);
  assert.equal(ctx.CodeQuestTownLesson09.revision, "2.2-09.1");
  assert.equal(ctx.CodeQuestTownV23Lesson09.revision, "2.3-09.1");
  assert.equal(v23Adapter.revision, "2.3-09.1");

  // With ?ver=2.3 active
  assert.equal(SL.get(9).revision, "2.3-09.1");
  assert.equal(SL.forRevision("2.3-09.1").revision, "2.3-09.1");
  assert.equal(SL.forRevision("2.2-09.1").revision, "2.2-09.1");

  // Without ?ver= falls back to v2.2
  ctx.location.search = "?lesson=course-09";
  assert.equal(SL.get(9).revision, "2.2-09.1");

  // Restore ?ver=2.3
  ctx.location.search = "?lesson=course-09&ver=2.3";
  assert.equal(SL.get(9).revision, "2.3-09.1");
});

// ---------------------------------------------------------------------------
// 1. Diorama spatial contracts, 4 zones, heights/stairs, bridges, supplies, fingerprints
// ---------------------------------------------------------------------------
const guidedP = E.profile();
const guidedM = v23Adapter.mission(base, guidedP);
const guidedFp = Ev.fingerprint(guidedM);

check("guided and 3 challenge variants meet diorama, 4-zone, water/bridge, height/stair, supply & fingerprint specs", () => {
  const seenFps = new Set([guidedFp]);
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
    assert.ok(flatTiles.includes("~"), `${name} must contain ~ river water tiles`);
    const walkableCount = flatTiles.filter((t) => !["_", " ", "~", "#"].includes(t)).length;
    assert.ok(walkableCount >= 15, `${name} walkable count ${walkableCount} >= 15`);

    assert.equal(m.town.diorama, true, `${name} enables town.diorama`);
    assert.equal(m.town.requireSupplyId, "SUP_WOOD", `${name} requires SUP_WOOD`);

    const zoneKinds = new Set(Object.values(m.town.zones || {}));
    for (const z of ["workshop", "plaza", "farm", "fort"]) {
      assert.equal(zoneKinds.has(z), true, `${name} includes zone ${z}`);
    }

    assert.ok(Object.keys(m.terrain.heights || {}).length >= 1, `${name} has terrain heights`);
    assert.ok((m.terrain.stairs || []).length >= 1, `${name} has stairs`);
    assert.ok((m.terrain.supplies || []).some((s) => s.id === "SUP_WOOD"), `${name} has SUP_WOOD supply`);
    assert.ok((m.townLessonMeta.bridges || []).length >= 1, `${name} has plank bridge metadata`);
    assert.ok(
      m.worldProps.some((prop) => prop.kind === "plank-bridge"),
      `${name} emits plank-bridge in mission.worldProps`
    );

    const themes = m.town.sites.map((s) => s.theme);
    assert.ok(themes.every((t) => ["bakery", "stall", "cottage"].includes(t)), `${name} site themes valid`);
    if (name === "guided") {
      assert.equal(new Set(themes).size, 3, "guided covers bakery, stall, and cottage");
    }

    WorldRules.validate({ grid: m.grid, start: m.startOverride, startDir: m.startDir, terrain: m.terrain }, m.terrain);
    assert.equal(TownRules.validate(m.town, m.grid), true);

    if (name !== "guided") {
      const fp = Ev.fingerprint(m);
      assert.equal(seenFps.has(fp), false, `${name} fingerprint must be unique`);
      seenFps.add(fp);
    }
  }

  // Mutating semantic fields alters fingerprint
  const mutSupply = plain(guidedM);
  mutSupply.town.requireSupplyId = "SUP_STONE";
  assert.notEqual(Ev.fingerprint(mutSupply), guidedFp);

  const mutSite = plain(guidedM);
  mutSite.town.sites[0].at.x = 5;
  assert.notEqual(Ev.fingerprint(mutSite), guidedFp);

  const mutTheme = plain(guidedM);
  mutTheme.town.sites[0].theme = "cottage";
  assert.notEqual(Ev.fingerprint(mutTheme), guidedFp);

  const mutLimit = plain(guidedM);
  mutLimit.semanticConstraints.limit = 99;
  assert.notEqual(Ev.fingerprint(mutLimit), guidedFp);

  const mutStair = plain(guidedM);
  mutStair.terrain.stairs = [];
  assert.notEqual(Ev.fingerprint(mutStair), guidedFp);

  // Visual diorama/zones metadata alone does not change fingerprint
  const mutVisual = plain(guidedM);
  mutVisual.town.zones["1,5"] = "fort";
  assert.equal(Ev.fingerprint(mutVisual), guidedFp);
});

// ---------------------------------------------------------------------------
// 2. Reference solutions (guided + 3 challenge variants => mastered === true)
// ---------------------------------------------------------------------------
{
  const p = E.profile();
  const g = await runLesson(p, (d, m) => v23Adapter.reference(m, p));
  check("fixture 1a: guided reference solution collects wood, crosses bridge/stair, builds 3 sites via build_house()", () => {
    assert.equal(g.execution.error, null);
    assert.equal(g.attempt.worldSuccess, true);
    assert.equal(g.attempt.success, true, g.attempt.failure);
    assert.equal(g.attempt.supplyCollected, true);
    assert.deepEqual(plain(g.attempt.completedSites), ["H1", "H2", "H3"]);
    assert.equal(p.completed, true);
    assert.equal(p.guidedComplete, true);
    assert.equal(p.mastered, false);
  });

  p.phase = "challenge";
  p.variant = 0;
  const c0 = await runLesson(p, (d, m) => v23Adapter.reference(m, p));
  check("fixture 1b: independent challenge variant 0 (双桥河港街区) passes and sets mastered === true", () => {
    assert.equal(c0.execution.error, null);
    assert.equal(c0.attempt.worldSuccess, true);
    assert.equal(c0.attempt.success, true, c0.attempt.failure);
    assert.deepEqual(plain(c0.attempt.completedSites), ["H1", "H2", "H3"]);
    assert.notEqual(c0.attempt.fingerprint, g.attempt.fingerprint);
    assert.equal(p.mastered, true);
  });

  for (const [variant, expectedSites] of [
    [1, ["H1", "H2", "H3", "H4"]],
    [2, ["H1", "H2", "H3"]]
  ]) {
    const vp = E.profile();
    v23Adapter.mission(base, vp);
    vp.phase = "challenge";
    vp.variant = variant;
    const cv = await runLesson(vp, (d, m) => v23Adapter.reference(m, vp));
    check(`fixture 1c: challenge variant ${variant} reference solution passes (${expectedSites.length} sites)`, () => {
      assert.equal(cv.execution.error, null);
      assert.equal(cv.attempt.worldSuccess, true);
      assert.equal(cv.attempt.success, true, cv.attempt.failure);
      assert.deepEqual(plain(cv.attempt.completedSites), expectedSites);
    });
  }
}

// ---------------------------------------------------------------------------
// 3. Alternative valid solutions (different order H3 -> H2 -> H1 & turn inside fn)
// ---------------------------------------------------------------------------
{
  // 3a: Climb to H3 first, then build H2, then H1
  const pAltOrder = E.profile();
  const altMain = [
    "move", "move", "supply", "right",
    "move", "move", "move", "move", "move",
    "call",
    "left", "left", "move", "left",
    "call",
    "right", "move", "right",
    "call"
  ];
  const altOrderRes = await runLesson(pAltOrder, (d) => {
    d.functionCommands = ["wall", "roof", "door"].map((action, i) => ({ id: 101 + i, action }));
    d.commands = altMain.map((action, i) => ({ id: i + 1, action }));
  }, { limitOverride: 24 });
  check("fixture 2a: alternative route building H3 -> H2 -> H1 passes", () => {
    assert.equal(altOrderRes.execution.error, null);
    assert.equal(altOrderRes.attempt.worldSuccess, true);
    assert.equal(altOrderRes.attempt.success, true, altOrderRes.attempt.failure);
    assert.deepEqual(plain(altOrderRes.attempt.completedSites), ["H3", "H2", "H1"]);
  });

  // 3b: Blueprint ends with turn_right() + main adapts within default limit (18)
  const pAltFn = E.profile();
  const altFnMain = [
    "move", "move", "supply", "right",
    "move", "move", "move",
    "left", "call",
    "move", "right", "call",
    "left", "left", "move", "call"
  ];
  const altFnRes = await runLesson(pAltFn, (d) => {
    d.functionCommands = ["wall", "roof", "door", "right"].map((action, i) => ({ id: 101 + i, action }));
    d.commands = altFnMain.map((action, i) => ({ id: i + 1, action }));
  });
  check("fixture 2b: alternative blueprint ending with turn_right() passes within default limit 18", () => {
    assert.equal(altFnRes.execution.error, null);
    assert.equal(altFnRes.attempt.worldSuccess, true);
    assert.equal(altFnRes.attempt.success, true, altFnRes.attempt.failure);
    assert.deepEqual(plain(altFnRes.attempt.completedSites), ["H1", "H2", "H3"]);
  });
}

// ---------------------------------------------------------------------------
// 4. Misconceptions (all executed in real Skulpt)
// ---------------------------------------------------------------------------
{
  // 4a: Missing activate_supply() -> no-wood
  const pNoWood = E.profile();
  const noWoodRes = await runLesson(pNoWood, (d) => {
    d.functionCommands = ["wall", "roof", "door"].map((action, i) => ({ id: 101 + i, action }));
    d.commands = [
      "move", "move", "right", "move", "move", "move", "left", "call"
    ].map((action, i) => ({ id: i + 1, action }));
  });
  check("fixture 3a: building without activate_supply() runs in Skulpt and fails with no-wood", () => {
    assert.ok(noWoodRes.execution.error);
    assert.match(noWoodRes.execution.error, /activate_supply\(\)/);
    const lastEvt = noWoodRes.execution.events.at(-1);
    assert.equal(lastEvt.type, "town-build");
    assert.equal(lastEvt.failure, "no-wood");
    assert.equal(lastEvt.town.siteId, "H1");
    assert.equal(lastEvt.state.town.lastFailure.failure, "no-wood");
    assert.equal(noWoodRes.attempt.worldSuccess, false);
    assert.equal(noWoodRes.attempt.success, false);
    assert.equal(noWoodRes.attempt.errorCode, "no-wood");
    assert.match(v23Adapter.feedback(noWoodRes.m, pNoWood, noWoodRes.attempt), /领木材/);
  });

  // 4b: Wrong blueprint order (roof before wall) -> order
  const pOrder = E.profile();
  const orderRes = await runLesson(pOrder, (d, m) => {
    v23Adapter.reference(m, pOrder);
    d.functionCommands = ["roof", "wall", "door"].map((action, i) => ({ id: 101 + i, action }));
  });
  check("fixture 3b: roof before wall in blueprint executes in Skulpt and fails with order", () => {
    assert.ok(orderRes.execution.error);
    assert.match(orderRes.execution.error, /屋顶需要先有墙支撑/);
    const lastEvt = orderRes.execution.events.at(-1);
    assert.equal(lastEvt.type, "town-build");
    assert.equal(lastEvt.failure, "order");
    assert.equal(lastEvt.town.siteId, "H1");
    assert.equal(lastEvt.town.part, "roof");
    assert.equal(lastEvt.state.town.lastFailure.failure, "order");
    assert.equal(orderRes.attempt.worldSuccess, false);
    assert.equal(orderRes.attempt.success, false);
    assert.equal(orderRes.attempt.errorCode, "order");
  });

  // 4c: Manual no-function (blocked by tight limit 18; under relaxed limit worldSuccess=true, success=false)
  const manualNoFn = [
    "move", "move", "supply", "right",
    "move", "move", "move",
    "left", "wall", "roof", "door",
    "right", "move", "right", "wall", "roof", "door",
    "left", "move", "wall", "roof", "door"
  ];
  const pStrict = E.profile();
  const mStrict = v23Adapter.mission(base, pStrict);
  for (let i = 0; i < mStrict.limit; i += 1) {
    const r = v23Adapter.edit(mStrict, pStrict, { action: "add", value: "move" });
    assert.equal(r.reset, true);
  }
  const over = v23Adapter.edit(mStrict, pStrict, { action: "add", value: "wall" });
  check("fixture 3c: tight limit 18 blocks manual 22-card no-function program", () => {
    assert.equal(mStrict.limit, 18);
    assert.ok(manualNoFn.length > mStrict.limit);
    assert.equal(over.reset, false);
    assert.match(over.notice, /最多放 18 张/);
  });

  const pManual = E.profile();
  const manualRes = await runLesson(pManual, (d) => {
    d.functionCommands = [];
    d.commands = manualNoFn.map((action, i) => ({ id: i + 1, action }));
  }, { limitOverride: 64 });
  check("fixture 3d: manual no-function under relaxed limit gives worldSuccess=true, success=false", () => {
    assert.equal(manualRes.execution.error, null);
    assert.equal(manualRes.attempt.worldSuccess, true);
    assert.equal(manualRes.attempt.success, false);
    assert.equal(manualRes.attempt.calls.length, 0);
    assert.match(manualRes.attempt.failure, /build_house\(\)/);
  });

  // 4d: Partial blueprint usage (only 2 of 3 sites use build_house, 3rd built manually) -> rejected!
  const pPartial = E.profile();
  const partialMain = [
    "move", "move", "supply", "right",
    "move", "move", "move",
    "left", "call",
    "right", "move", "right", "call",
    "left", "move", "wall", "roof", "door"
  ];
  const partialRes = await runLesson(pPartial, (d) => {
    d.functionCommands = ["wall", "roof", "door"].map((action, i) => ({ id: 101 + i, action }));
    d.commands = partialMain.map((action, i) => ({ id: i + 1, action }));
  }, { limitOverride: 64 });
  check("fixture 3e: not building all sites with build_house() gives worldSuccess=true, success=false", () => {
    assert.equal(partialRes.execution.error, null);
    assert.equal(partialRes.attempt.worldSuccess, true);
    assert.equal(partialRes.attempt.success, false);
    assert.deepEqual(plain(partialRes.attempt.completedSites), ["H1", "H2"]);
    assert.match(partialRes.attempt.failure, /H3/);
  });

  // 4e: Moving inside build_house() instead of facing site at call start -> rejected!
  const pCheatMove = E.profile();
  const cheatRes = await runLesson(pCheatMove, (d) => {
    d.functionCommands = ["left", "wall", "roof", "door"].map((action, i) => ({ id: 101 + i, action }));
    d.commands = [
      "move", "move", "supply", "right",
      "move", "move", "move", "call",
      "right", "move", "left", "left", "call",
      "right", "move", "right", "call"
    ].map((action, i) => ({ id: i + 1, action }));
  }, { limitOverride: 64 });
  check("fixture 3f: build_house() that turns inside function instead of facing site at call start is rejected", () => {
    assert.equal(cheatRes.attempt.success, false);
  });

  // 4f: Calling build_house() when not facing a site (after collecting wood) -> no-site
  const pNoSite = E.profile();
  const noSiteRes = await runLesson(pNoSite, (d) => {
    d.functionCommands = ["wall", "roof", "door"].map((action, i) => ({ id: 101 + i, action }));
    d.commands = ["move", "move", "supply", "call"].map((action, i) => ({ id: i + 1, action }));
  });
  check("fixture 3g: calling build_house() when not facing a site fails with no-site", () => {
    assert.ok(noSiteRes.execution.error);
    assert.match(noSiteRes.execution.error, /前方没有工地/);
    const lastEvt = noSiteRes.execution.events.at(-1);
    assert.equal(lastEvt.type, "town-build");
    assert.equal(lastEvt.failure, "no-site");
    assert.equal(noSiteRes.attempt.worldSuccess, false);
    assert.equal(noSiteRes.attempt.success, false);
  });

  // 4g: Calling activate_supply() away from supply pad + walking into river + climbing height without stair
  const pSupplyAway = E.profile();
  const supplyAwayRes = await runLesson(pSupplyAway, (d) => {
    d.commands = [{ id: 1, action: "supply" }];
  });
  const pRiverFall = E.profile();
  const riverFallRes = await runLesson(pRiverFall, (d) => {
    d.commands = ["move", "move", "right", "move", "left", "move"].map((action, i) => ({ id: i + 1, action }));
  });
  const pNoStair = E.profile();
  const noStairRes = await runLesson(pNoStair, (d) => {
    // At (5,2) Height=0 trying to move East directly onto (6,2) Height=1 without using stair at (5,3)->(6,3)
    d.commands = [
      "move", "move", "right", "move", "move", "move", "move", "left", "move", "right", "move"
    ].map((action, i) => ({ id: i + 1, action }));
  });
  check("fixture 3h: terrain guards enforce supply location, river water, and stair edges", () => {
    assert.match(supplyAwayRes.execution.error, /没有补给站/);
    assert.equal(riverFallRes.execution.events.at(-1).type, "collision-fail");
    assert.match(riverFallRes.execution.error, /没有可通行的地面/);
    assert.match(noStairRes.execution.error, /台阶/);
    assert.equal(noStairRes.execution.events.at(-1).type, "collision-fail");
  });
}

// ---------------------------------------------------------------------------
// 5. Strong-hint isolation, reload persistence, v2.2 regression, edit & UI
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
  assert.equal(p.mastered, false, "retrying same exposed challenge cannot grant mastery");

  // Switch to unexposed variant 2 -> solve independently -> mastered!
  p.phase = "challenge";
  p.variant = 2;
  const mC2 = v23Adapter.mission(base, p);
  assert.equal(p.assisted, false);
  await runLesson(p, (d, m) => v23Adapter.reference(m, p));
  assert.equal(p.mastered, true);

  const reloaded = E.profile(JSON.parse(JSON.stringify(p)));
  v23Adapter.reconcile(reloaded);
  const reloadedM = v23Adapter.mission(base, reloaded);
  check("fixture 4: strong-hint isolation and reload persistence preserve program, drafts, and mastery", () => {
    assert.equal(reloaded.contentRevision, "2.3-09.1");
    assert.equal(reloaded.mastered, true);
    assert.ok(reloaded.attempts.length >= 3);
    assert.ok(reloaded.attempts.every((a) => Array.isArray(a.trace) && a.trace.length === 0));
    assert.ok(Object.keys(reloaded.townDrafts || {}).length >= 3);
    assert.equal(reloadedM.early.key, mC2.early.key);
  });
}

// v2.2 regression check in same context (no ?ver=)
{
  ctx.location.search = "";
  const v22Adapter = SL.get(9);
  const p22 = E.profile();
  const r22 = await runLesson(p22, (d, m) => v22Adapter.reference(m, p22), {}, v22Adapter);
  check("fixture 5: v2.2 lesson 09 still runs unaffected when ?ver= is absent", () => {
    assert.equal(v22Adapter.revision, "2.2-09.1");
    assert.equal(r22.attempt.worldSuccess, true);
    assert.equal(r22.attempt.success, true);
  });
  ctx.location.search = "?lesson=course-09&ver=2.3";
}

// Edit & source validation checks
check("edit operations and source validation work for supply + blueprint", () => {
  const p = E.profile();
  const m = v23Adapter.mission(base, p);
  assert.throws(() => v23Adapter.source(m, v23Adapter.draft(p)), /主程序/);
  v23Adapter.edit(m, p, { action: "add", value: "call" });
  assert.throws(() => v23Adapter.source(m, v23Adapter.draft(p)), /蓝图/);

  v23Adapter.edit(m, p, { action: "clear" });
  v23Adapter.edit(m, p, { action: "add", value: "supply" });
  const d = v23Adapter.draft(p);
  assert.equal(d.commands[0].action, "supply");

  for (const act of ["wall", "roof", "door", "move", "left", "right"]) {
    assert.equal(v23Adapter.edit(m, p, { action: "add-function", value: act }).reset, true);
  }
  const fnBlocked = v23Adapter.edit(m, p, { action: "add-function", value: "wall" });
  assert.equal(fnBlocked.reset, false);
  assert.match(fnBlocked.notice, /蓝图最多放 6 张/);
});

// UI builder & render checks
check("UI builder and render obey adapter contract, show wood/bridge/stair/theme minimap, and escape XSS", () => {
  const p = E.profile();
  const m = v23Adapter.mission(base, p);
  v23Adapter.reference(m, p);
  const view = v23Adapter.builder(m, p, {
    running: false,
    notice: "警告<script>alert(1)</script>",
    playback: {
      event: {
        line: 2,
        programStep: "function-101",
        callProgramStep: "command-9",
        message: '第 2 行 build("wall")：工地 H1 盖好了墙。',
        state: {
          x: 4,
          y: 3,
          directionName: "N",
          suppliesUsed: ["SUP_WOOD"],
          town: {
            sites: [
              { id: "H1", at: { x: 4, y: 2 }, theme: "bakery", parts: ["wall"] },
              { id: "H2", at: { x: 5, y: 4 }, theme: "stall", parts: ["wall", "roof"] },
              { id: "H3", at: { x: 7, y: 3 }, theme: "cottage", parts: ["wall", "roof", "door"] }
            ],
            lastFailure: null
          }
        }
      }
    }
  });

  assert.equal(view.hideFunctionTab, false);
  assert.equal(view.functionTabLabel, "蓝图");
  assert.equal(view.count, 16);
  assert.match(view.palette, /data-value="supply"/);
  assert.match(view.palette, /activate_supply\(\)/);
  assert.match(view.palette, /build_house\(\)/);
  assert.match(view.list, /class="program-replace" data-lesson-action="select"/);
  assert.match(view.definition, /data-lesson-action="add-function"/);
  assert.match(view.feedback, /木材✓/);
  assert.match(view.feedback, /&lt;script&gt;alert\(1\)&lt;\/script&gt;/);

  const html = v23Adapter.render(m, p, {
    storage: "已自动保存",
    running: false,
    playback: {
      event: {
        line: 2,
        state: {
          x: 4,
          y: 3,
          directionName: "N",
          suppliesUsed: [],
          town: {
            sites: [
              { id: "H1", at: { x: 4, y: 2 }, theme: "bakery", parts: [] },
              { id: "H2", at: { x: 5, y: 4 }, theme: "stall", parts: ["wall"] },
              { id: "H3", at: { x: 7, y: 3 }, theme: "cottage", parts: ["wall", "roof"] }
            ],
            lastFailure: { action: "build", failure: "no-wood", siteId: "H1", part: "wall", at: { x: 4, y: 2 } }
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
  assert.match(html, /木/);
  assert.match(html, /桥/);
  assert.match(html, /阶/);
  assert.match(html, /错/);
  assert.match(html, /墙/);
  assert.match(html, /屋/);
  assert.match(html, /↑/);
});

// Static scan for forbidden asset literals (.html / .js / .css) in lesson-09 files
{
  const lessonSources = await Promise.all([
    read("signal-runner-node/town-lessons-v23/lesson-09.js"),
    read("signal-runner-node/town-lessons-v23/lesson-09-ui.js")
  ]);
  check("lesson-09 and lesson-09-ui contain no quoted .html/.js/.css literals", () => {
    for (const src of lessonSources) {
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
// 6. Full 3D world-scene.js diorama render check for guided & 3 challenge variants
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
    "signal-runner-node/world-props/windmill.js",
    "signal-runner-node/world-props/canal.js",
    "signal-runner-node/world-props/bakery.js",
    "signal-runner-node/world-props/plank-bridge.js",
    "signal-runner-node/world-props/construction-site.js",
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

  check("world-scene.js renders guided & all 3 challenge variants in diorama mode with < 1500 meshes and zero unknown props", () => {
    for (const { name, m } of scenarios) {
      const simState = {
        x: m.startOverride.x,
        y: m.startOverride.y,
        dir: m.startDir,
        shield: 0,
        path: [],
        collected: new Set(),
        grid: parseGrid(m.grid)
      };
      // Render initial state
      scene.render(simState, m, {});
      assert.ok(sceneCtx.__cqp3d.meshes > 0 && sceneCtx.__cqp3d.meshes < 1500, `${name} initial meshes=${sceneCtx.__cqp3d.meshes} < 1500`);

      // Render completed state (SUP_WOOD collected + all themed buildings built)
      const doneSites = m.town.sites.map((s) => ({ ...s, parts: ["wall", "roof", "door"] }));
      scene.render(simState, m, {
        pythonState: {
          x: m.startOverride.x,
          y: m.startOverride.y,
          directionName: m.startDir,
          suppliesUsed: ["SUP_WOOD"],
          town: { ...m.town, sites: doneSites, lastFailure: null }
        }
      });
      assert.ok(sceneCtx.__cqp3d.meshes > 0 && sceneCtx.__cqp3d.meshes < 1500, `${name} completed meshes=${sceneCtx.__cqp3d.meshes} < 1500`);
      assert.ok((sceneCtx.__cqp3d.props["plank-bridge"] || 0) >= 1, `${name} rendered plank-bridge`);
      assert.equal(sceneCtx.__cqp3d.props["construction-site"], m.town.sites.length, `${name} rendered all sites`);
    }
    assert.equal(warnings.length, 0, `unexpected prop warnings: ${warnings.join("; ")}`);
  });
}

console.log(`v23-lesson-09: ${passed} checks passed.`);
