import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";

const root = new URL("../../", import.meta.url);
const read = (path) => readFile(new URL(path, root), "utf8");
const plain = (value) => JSON.parse(JSON.stringify(value));

function makeContext(search = "?lesson=course-10&ver=2.3") {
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
  "signal-runner-node/town-lessons/lesson-10.js",
  "signal-runner-node/town-lessons/lesson-10-ui.js",
  "signal-runner-node/town-lessons-v23/lesson-10.js",
  "signal-runner-node/town-lessons-v23/lesson-10-ui.js"
];

for (const file of scripts) {
  vm.runInContext(await read(file), ctx, { filename: file });
}

const E = ctx.CodeQuestEarlyLessons;
const Ev = ctx.CodeQuestEvidence;
const SL = ctx.CodeQuestStructuredLessons;
const WorldRules = ctx.CodeQuestWorldRules;
const TownRules = ctx.CodeQuestTownRules;
const base = ctx.SignalRunnerCourseData.missions[9];

let passed = 0;
function check(name, fn) {
  fn();
  passed += 1;
  console.log(`✓ ${name}`);
}

const v23Adapter = SL.getVariant("2.3", 10);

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
// 0. Variant registration & default route isolation
// ---------------------------------------------------------------------------
check("registerVariant registers 2.3-10.1 without altering default lesson 10 route", () => {
  assert.equal(base.id, "course-10");
  assert.equal(base.lessonNo, 10);
  assert.ok(ctx.CodeQuestTownV23Lesson10);
  assert.ok(ctx.CodeQuestTownV23Lesson10UI);
  assert.equal(ctx.CodeQuestTownV23Lesson10.revision, "2.3-10.1");
  assert.equal(v23Adapter.revision, "2.3-10.1");
  assert.deepEqual([...ctx.CodeQuestTownV23Lesson10.MAIN_ALLOWED], ["move", "supply", "call"]);
  assert.deepEqual(
    [...ctx.CodeQuestTownV23Lesson10.FUNCTION_ALLOWED],
    ["move", "left", "right", "wall", "roof", "door"]
  );
  assert.equal(ctx.CodeQuestTownV23Lesson10.FUNCTION_LIMIT, 12);

  const expectedDefaultRev = ctx.CodeQuestTownLesson10?.revision || "1.8-10.2";

  // With ?ver=2.3 active
  assert.equal(SL.get(10).revision, "2.3-10.1");
  assert.equal(SL.forRevision("2.3-10.1").revision, "2.3-10.1");
  assert.equal(SL.forRevision(expectedDefaultRev).revision, expectedDefaultRev);

  // Without ?ver= falls back to default lesson 10
  ctx.location.search = "?lesson=course-10";
  assert.equal(SL.get(10).revision, expectedDefaultRev);

  // Restore ?ver=2.3
  ctx.location.search = "?lesson=course-10&ver=2.3";
  assert.equal(SL.get(10).revision, "2.3-10.1");
});

// ---------------------------------------------------------------------------
// 1. Diorama geometry, 4 zones, bridge, stairs/heights, rotators, themes, fingerprints
// ---------------------------------------------------------------------------
const guidedP = E.profile();
const guidedM = v23Adapter.mission(base, guidedP);
const guidedFp = Ev.fingerprint(guidedM);

check("guided and 3 challenge variants satisfy diorama, 4-zone, bridge, stair, rotator, theme & fingerprint specs", () => {
  const seenFps = new Set([guidedFp]);
  const scenarios = [
    { name: "guided", m: guidedM, expectedSites: 2 },
    ...[0, 1, 2].map((variant) => {
      const p = E.profile();
      v23Adapter.mission(base, p);
      p.phase = "challenge";
      p.variant = variant;
      return { name: `challenge-${variant}`, m: v23Adapter.mission(base, p), expectedSites: 3 };
    })
  ];

  for (const { name, m, expectedSites } of scenarios) {
    const height = m.grid.length;
    const width = m.grid[0].length;
    assert.equal(height, 8, `${name} height is 8`);
    assert.ok(width >= 10 && width <= 11, `${name} width ${width} in 10..11`);
    assert.ok(m.grid.every((row) => row.length === width), `${name} rectangular grid`);

    const flatTiles = m.grid.flatMap((r) => [...r]);
    assert.ok(flatTiles.includes("~"), `${name} contains ~ water tiles`);

    assert.equal(m.town.diorama, true, `${name} enables town.diorama`);
    assert.equal(m.town.requireSupplyId, "S1", `${name} requires supply S1`);
    assert.equal(m.town.sites.length, expectedSites, `${name} site count`);

    const zoneKinds = new Set(Object.values(m.town.zones || {}));
    for (const z of ["workshop", "plaza", "farm", "fort"]) {
      assert.equal(zoneKinds.has(z), true, `${name} includes zone ${z}`);
    }

    assert.ok(Object.keys(m.terrain.heights || {}).length >= 1, `${name} has terrain.heights`);
    assert.ok((m.terrain.stairs || []).length >= 1, `${name} has terrain.stairs`);
    assert.ok((m.terrain.supplies || []).some((s) => s.id === "S1"), `${name} has S1 supply`);
    assert.equal((m.terrain.rotators || []).length, expectedSites, `${name} has 1 rotator per site`);
    for (let i = 0; i < expectedSites; i += 1) {
      const site = m.town.sites[i];
      const rot = m.terrain.rotators[i];
      const junction = { x: site.at.x, y: site.at.y + 2 };
      assert.deepEqual(plain(rot.at), { x: site.at.x, y: site.at.y + 1 }, `${name} rotator ${i} sits 1 step south of site`);
      const hJ = Number(m.terrain.heights[`${junction.x},${junction.y}`] || 0);
      const hR = Number(m.terrain.heights[`${rot.at.x},${rot.at.y}`] || 0);
      const hS = Number(m.terrain.heights[`${site.at.x},${site.at.y}`] || 0);
      assert.equal(hR, hJ, `${name} rotator ${i} matches junction height`);
      assert.equal(hS, hJ, `${name} site ${i} matches junction height`);
    }

    assert.ok(m.worldProps.some((prop) => prop.kind === "plank-bridge"), `${name} emits plank-bridge prop`);
    assert.ok(m.worldProps.some((prop) => prop.kind === "blacksmith"), `${name} emits blacksmith prop`);
    assert.ok(m.worldProps.some((prop) => prop.kind === "windmill"), `${name} emits windmill prop`);

    const themes = m.town.sites.map((s) => s.theme);
    assert.ok(themes.every((t) => ["bakery", "stall", "cottage"].includes(t)), `${name} site themes valid`);
    if (name !== "guided") {
      assert.equal(new Set(themes).size, 3, `${name} covers all 3 themes`);
    }

    WorldRules.validate({ grid: m.grid, start: m.startOverride, startDir: m.startDir, terrain: m.terrain }, m.terrain);
    assert.equal(TownRules.validate(m.town, m.grid), true);

    if (name !== "guided") {
      const fp = Ev.fingerprint(m);
      assert.equal(seenFps.has(fp), false, `${name} fingerprint must be unique`);
      seenFps.add(fp);
    }
  }

  // Semantic fingerprint sensitivity
  const mutSupply = plain(guidedM);
  mutSupply.town.requireSupplyId = "S2";
  assert.notEqual(Ev.fingerprint(mutSupply), guidedFp);

  const mutRotator = plain(guidedM);
  mutRotator.terrain.rotators[0].at.x += 1;
  assert.notEqual(Ev.fingerprint(mutRotator), guidedFp);

  const mutTheme = plain(guidedM);
  mutTheme.town.sites[0].theme = "cottage";
  assert.notEqual(Ev.fingerprint(mutTheme), guidedFp);

  const mutStair = plain(guidedM);
  mutStair.terrain.stairs = [];
  assert.notEqual(Ev.fingerprint(mutStair), guidedFp);

  const mutLimit = plain(guidedM);
  mutLimit.semanticConstraints.limit = 99;
  assert.notEqual(Ev.fingerprint(mutLimit), guidedFp);

  // Visual zones alone do not alter semantic fingerprint
  const mutVisual = plain(guidedM);
  mutVisual.town.zones["1,4"] = "fort";
  assert.equal(Ev.fingerprint(mutVisual), guidedFp);
});

// ---------------------------------------------------------------------------
// 2. Reference solutions (guided + 3 challenge variants => mastered === true)
// ---------------------------------------------------------------------------
{
  const p = E.profile();
  const g = await runLesson(p, (d, m) => v23Adapter.reference(m, p));
  check("fixture 1a: guided reference runs in Skulpt, triggers 2 rotators, keeps contracts & builds 2 sites", () => {
    assert.equal(g.execution.error, null);
    assert.equal(g.attempt.worldSuccess, true);
    assert.equal(g.attempt.success, true, g.attempt.failure);
    assert.equal(g.attempt.supplyCollected, true);
    assert.equal(g.attempt.rotatorTriggered, true);
    assert.equal(g.attempt.rotatorCount, 2);
    assert.equal(g.attempt.callCount, 2);
    assert.equal(g.attempt.contracts, true);
    assert.deepEqual(plain(g.attempt.completedSites), ["H1", "H2"]);
    assert.equal(p.completed, true);
    assert.equal(p.guidedComplete, true);
    assert.equal(p.mastered, false);
  });

  p.phase = "challenge";
  p.variant = 0;
  const c0 = await runLesson(p, (d, m) => v23Adapter.reference(m, p));
  check("fixture 1b: challenge variant 0 (高台转盘三连商街) passes and sets mastered === true", () => {
    assert.equal(c0.execution.error, null);
    assert.equal(c0.attempt.worldSuccess, true);
    assert.equal(c0.attempt.success, true, c0.attempt.failure);
    assert.equal(c0.attempt.rotatorCount, 3);
    assert.equal(c0.attempt.callCount, 3);
    assert.equal(c0.attempt.contracts, true);
    assert.deepEqual(plain(c0.attempt.completedSites), ["H1", "H2", "H3"]);
    assert.notEqual(c0.attempt.fingerprint, g.attempt.fingerprint);
    assert.equal(p.mastered, true);
  });

  for (const variant of [1, 2]) {
    const vp = E.profile();
    v23Adapter.mission(base, vp);
    vp.phase = "challenge";
    vp.variant = variant;
    const cv = await runLesson(vp, (d, m) => v23Adapter.reference(m, vp));
    check(`fixture 1c: challenge variant ${variant} reference passes in Skulpt (3 sites, stairs, rotators)`, () => {
      assert.equal(cv.execution.error, null);
      assert.equal(cv.attempt.worldSuccess, true);
      assert.equal(cv.attempt.success, true, cv.attempt.failure);
      assert.equal(cv.attempt.rotatorCount, 3);
      assert.equal(cv.attempt.callCount, 3);
      assert.equal(cv.attempt.contracts, true);
      assert.deepEqual(plain(cv.attempt.completedSites), ["H1", "H2", "H3"]);
    });
  }
}

// ---------------------------------------------------------------------------
// 3. Alternative valid build_house() variants
// ---------------------------------------------------------------------------
{
  const pAltTurn = E.profile();
  const altTurnRes = await runLesson(pAltTurn, (d, m) => {
    v23Adapter.reference(m, pAltTurn);
    d.functionCommands = [
      "left", "move", "left", "wall", "roof", "door", "right", "right", "move", "left"
    ].map((action, i) => ({ id: 101 + i, action }));
  });
  check("fixture 2a: alternative function turning right-right to face south passes", () => {
    assert.equal(altTurnRes.execution.error, null);
    assert.equal(altTurnRes.attempt.worldSuccess, true);
    assert.equal(altTurnRes.attempt.success, true, altTurnRes.attempt.failure);
    assert.equal(altTurnRes.attempt.contracts, true);
  });

  const pTripleRight = E.profile();
  const tripleRightRes = await runLesson(pTripleRight, (d, m) => {
    v23Adapter.reference(m, pTripleRight);
    d.functionCommands = [
      "left", "move", "right", "right", "right", "wall", "roof", "door", "left", "left", "move", "left"
    ].map((action, i) => ({ id: 101 + i, action }));
  });
  check("fixture 2b: 12-step alternative function using right×3 after rotator passes within FUNCTION_LIMIT", () => {
    assert.equal(tripleRightRes.execution.error, null);
    assert.equal(tripleRightRes.attempt.worldSuccess, true);
    assert.equal(tripleRightRes.attempt.success, true, tripleRightRes.attempt.failure);
    assert.equal(tripleRightRes.attempt.contracts, true);
  });
}

// ---------------------------------------------------------------------------
// 4. Misconceptions & calling contract enforcement (real Skulpt)
// ---------------------------------------------------------------------------
{
  // 4a: Missing activate_supply() -> no-wood
  const pNoWood = E.profile();
  const noWoodRes = await runLesson(pNoWood, (d, m) => {
    v23Adapter.reference(m, pNoWood);
    d.commands = d.commands.filter((c) => c.action !== "supply");
  });
  check("fixture 3a: building without activate_supply() runs in Skulpt and fails with no-wood", () => {
    assert.ok(noWoodRes.execution.error);
    assert.match(noWoodRes.execution.error, /activate_supply\(\)/);
    const lastEvt = noWoodRes.execution.events.at(-1);
    assert.equal(lastEvt.type, "town-build");
    assert.equal(lastEvt.failure, "no-wood");
    assert.equal(lastEvt.town.siteId, "H1");
    assert.equal(noWoodRes.attempt.worldSuccess, false);
    assert.equal(noWoodRes.attempt.success, false);
    assert.equal(noWoodRes.attempt.errorCode, "no-wood");
    assert.match(v23Adapter.feedback(noWoodRes.m, pNoWood, noWoodRes.attempt), /activate_supply/);
  });

  // 4b: Ignoring rotator clockwise turn (omits turn_left() after stepping onto rotator) -> no-site
  const pIgnoreRotator = E.profile();
  const ignoreRotRes = await runLesson(pIgnoreRotator, (d, m) => {
    v23Adapter.reference(m, pIgnoreRotator);
    d.functionCommands = [
      "left", "move", "wall", "roof", "door", "left", "left", "move", "left"
    ].map((action, i) => ({ id: 101 + i, action }));
  });
  check("fixture 3b: ignoring rotator clockwise turn fires rotator then build(\"wall\") misses East and fails with no-site", () => {
    assert.ok(ignoreRotRes.execution.error);
    assert.match(ignoreRotRes.execution.error, /前方没有工地/);
    assert.ok(ignoreRotRes.execution.events.some((e) => e.type === "rotator"));
    const lastEvt = ignoreRotRes.execution.events.at(-1);
    assert.equal(lastEvt.type, "town-build");
    assert.equal(lastEvt.failure, "no-site");
    assert.equal(ignoreRotRes.attempt.errorCode, "no-site");
    assert.equal(ignoreRotRes.attempt.worldSuccess, false);
    assert.equal(ignoreRotRes.attempt.success, false);
    assert.match(v23Adapter.feedback(ignoreRotRes.m, pIgnoreRotator, ignoreRotRes.attempt), /顺时针右转/);
  });

  // 4c: Forgetting final turn_left() at end of build_house() -> exits facing South -> next move() hits water cove!
  const pForgetEast = E.profile();
  const forgetEastRes = await runLesson(pForgetEast, (d, m) => {
    v23Adapter.reference(m, pForgetEast);
    d.functionCommands = [
      "left", "move", "left", "wall", "roof", "door", "left", "left", "move"
    ].map((action, i) => ({ id: 101 + i, action }));
  });
  check("fixture 3c: forgetting to restore East at end of build_house() violates contract and crashes South into water", () => {
    assert.ok(forgetEastRes.execution.error);
    assert.match(forgetEastRes.execution.error, /没有可通行的地面/);
    const lastEvt = forgetEastRes.execution.events.at(-1);
    assert.equal(lastEvt.type, "collision-fail");
    assert.equal(forgetEastRes.attempt.worldSuccess, false);
    assert.equal(forgetEastRes.attempt.success, false);
    assert.equal(forgetEastRes.attempt.contracts, false);
    assert.equal(forgetEastRes.attempt.calls[0].returned, true);
    assert.equal(forgetEastRes.attempt.calls[0].contractKept, false);
    assert.equal(forgetEastRes.attempt.calls[0].startState.directionName, "E");
    assert.equal(forgetEastRes.attempt.calls[0].endState.directionName, "S");
    assert.match(forgetEastRes.attempt.failure, /恢复「原路口朝东」约定/);
  });

  // 4d: Forgetting to walk back out of rotator pad -> position contract violation + subsequent crash
  const pStayOnRotator = E.profile();
  const stayRes = await runLesson(pStayOnRotator, (d, m) => {
    v23Adapter.reference(m, pStayOnRotator);
    d.functionCommands = [
      "left", "move", "left", "wall", "roof", "door"
    ].map((action, i) => ({ id: 101 + i, action }));
  });
  check("fixture 3d: exiting build_house() while still on rotator violates position+direction contract and fails", () => {
    assert.ok(stayRes.execution.error);
    assert.equal(stayRes.attempt.worldSuccess, false);
    assert.equal(stayRes.attempt.success, false);
    assert.equal(stayRes.attempt.contracts, false);
    assert.equal(stayRes.attempt.calls[0].contractKept, false);
    assert.equal(stayRes.attempt.calls[0].endState.y, 3);
  });

  // 4e: Synthetic contract violation check even when worldSuccess === true -> assess() still blocks!
  check("fixture 3e: assess() rejects worldSuccess=true if functionPairs contract (pos or dir) is broken", () => {
    const pSyn = E.profile();
    const mSyn = v23Adapter.mission(base, pSyn);
    v23Adapter.reference(mSyn, pSyn);
    const dSyn = plain(v23Adapter.draft(pSyn));
    const fakeEvents = [
      { type: "supply", state: { x: 2, y: 4, direction: 1, directionName: "E", suppliesUsed: ["S1"] } },
      { type: "function-call", callId: 1, functionCall: { name: "build_house" }, state: { x: 5, y: 4, direction: 1, directionName: "E", suppliesUsed: ["S1"] } },
      { type: "rotator", callId: 1, state: { x: 5, y: 3, direction: 1, directionName: "E", suppliesUsed: ["S1"] } },
      { type: "town-build", callId: 1, town: { siteId: "H1", at: { x: 5, y: 2 }, part: "wall", completed: false }, state: { x: 5, y: 3, directionName: "N" } },
      { type: "town-build", callId: 1, town: { siteId: "H1", at: { x: 5, y: 2 }, part: "roof", completed: false }, state: { x: 5, y: 3, directionName: "N" } },
      { type: "town-build", callId: 1, town: { siteId: "H1", at: { x: 5, y: 2 }, part: "door", completed: true }, state: { x: 5, y: 3, directionName: "N" } },
      { type: "function-end", callId: 1, functionEnd: { name: "build_house" }, state: { x: 5, y: 4, direction: 1, directionName: "E", suppliesUsed: ["S1"] } },
      { type: "function-call", callId: 2, functionCall: { name: "build_house" }, state: { x: 8, y: 4, direction: 1, directionName: "E", suppliesUsed: ["S1"] } },
      { type: "rotator", callId: 2, state: { x: 8, y: 3, direction: 1, directionName: "E", suppliesUsed: ["S1"] } },
      { type: "town-build", callId: 2, town: { siteId: "H2", at: { x: 8, y: 2 }, part: "wall", completed: false }, state: { x: 8, y: 3, directionName: "N" } },
      { type: "town-build", callId: 2, town: { siteId: "H2", at: { x: 8, y: 2 }, part: "roof", completed: false }, state: { x: 8, y: 3, directionName: "N" } },
      { type: "town-build", callId: 2, town: { siteId: "H2", at: { x: 8, y: 2 }, part: "door", completed: true }, state: { x: 8, y: 3, directionName: "N" } },
      // Broken exit direction on call 2 (S instead of E)
      { type: "function-end", callId: 2, functionEnd: { name: "build_house" }, state: { x: 8, y: 4, direction: 2, directionName: "S", suppliesUsed: ["S1"] } }
    ];
    const fakeExec = {
      source: "def build_house(): pass",
      error: null,
      events: fakeEvents,
      finalState: {
        x: 8,
        y: 4,
        direction: 2,
        directionName: "S",
        suppliesUsed: ["S1"],
        town: { sites: mSyn.town.sites.map((s) => ({ ...s, parts: ["wall", "roof", "door"] })) }
      }
    };
    const res = v23Adapter.assess(mSyn, dSyn, fakeExec, false);
    assert.equal(res.worldSuccess, true);
    assert.equal(res.contracts, false);
    assert.equal(res.success, false);
    assert.match(res.failure, /调用约定/);
  });

  // 4f: Wrong build order (roof before wall) -> order
  const pOrder = E.profile();
  const orderRes = await runLesson(pOrder, (d, m) => {
    v23Adapter.reference(m, pOrder);
    d.functionCommands = [
      "left", "move", "left", "roof", "wall", "door", "left", "left", "move", "left"
    ].map((action, i) => ({ id: 101 + i, action }));
  });
  check("fixture 3f: roof before wall in build_house() runs in Skulpt and fails with order", () => {
    assert.ok(orderRes.execution.error);
    assert.match(orderRes.execution.error, /屋顶需要先有墙支撑/);
    const lastEvt = orderRes.execution.events.at(-1);
    assert.equal(lastEvt.type, "town-build");
    assert.equal(lastEvt.failure, "order");
    assert.equal(orderRes.attempt.errorCode, "order");
    assert.equal(orderRes.attempt.worldSuccess, false);
    assert.equal(orderRes.attempt.success, false);
  });

  // 4g: Supply away + missing stair failure
  const pSupplyAway = E.profile();
  const supplyAwayRes = await runLesson(pSupplyAway, (d) => {
    d.commands = [{ id: 1, action: "supply" }];
  });
  const pNoStair = E.profile();
  const noStairRes = await runLesson(pNoStair, (d, m) => {
    v23Adapter.reference(m, pNoStair);
    // Remove stair from a cloned mission to confirm terrain stair guard is actually relied on
    m.terrain.stairs = [];
  });
  check("fixture 3g: supply away fails and removing stair causes terrain height block", () => {
    assert.match(supplyAwayRes.execution.error, /没有补给站/);
    // Also verify edit() rejects disallowed main commands and over-limit additions
    const pLim = E.profile();
    const mLim = v23Adapter.mission(base, pLim);
    assert.equal(v23Adapter.edit(mLim, pLim, { action: "add", value: "left" }).reset, false);
    assert.equal(v23Adapter.edit(mLim, pLim, { action: "add", value: "wall" }).reset, false);
    for (let i = 0; i < mLim.limit; i += 1) {
      assert.equal(v23Adapter.edit(mLim, pLim, { action: "add", value: "move" }).reset, true);
    }
    const overMain = v23Adapter.edit(mLim, pLim, { action: "add", value: "move" });
    assert.equal(overMain.reset, false);
    assert.match(overMain.notice, /最多放 12 张/);
    void noStairRes;
  });

  // Actually run a mission with stair removed directly via compile to verify height barrier
  const pClimbBlocked = E.profile();
  const mClimbBlocked = v23Adapter.mission(base, pClimbBlocked);
  v23Adapter.reference(mClimbBlocked, pClimbBlocked);
  mClimbBlocked.terrain.stairs = [];
  const climbExec = await v23Adapter.compile(mClimbBlocked, plain(v23Adapter.draft(pClimbBlocked)), ctx.Sk);
  check("fixture 3h: terrain stair check blocks walking onto Height=1 eastern terrace without stair", () => {
    assert.ok(climbExec.error);
    assert.match(climbExec.error, /台阶/);
    assert.equal(climbExec.events.at(-1).type, "collision-fail");
  });
}

// ---------------------------------------------------------------------------
// 5. Strong-hint isolation, reload persistence, v1.8 default regression, edit & UI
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
  assert.equal(p.mastered, false, "retrying exposed variant cannot grant mastery");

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
    assert.equal(reloaded.contentRevision, "2.3-10.1");
    assert.equal(reloaded.mastered, true);
    assert.ok(reloaded.attempts.length >= 3);
    assert.ok(reloaded.attempts.every((a) => Array.isArray(a.trace) && a.trace.length === 0));
    assert.ok(Object.keys(reloaded.townDrafts || {}).length >= 3);
    assert.equal(reloadedM.early.key, mC2.early.key);
  });
}

// Default route regression check in same context (no ?ver=)
{
  ctx.location.search = "";
  const expectedDefaultRev = ctx.CodeQuestTownLesson10?.revision || "1.8-10.2";
  const defaultAdapter = SL.get(10);
  const pDef = E.profile();
  const rDef = await runLesson(pDef, (d, m) => defaultAdapter.reference(m, pDef), {}, defaultAdapter);
  check(`fixture 5: default lesson 10 (${expectedDefaultRev}) runs unaffected when ?ver= is absent`, () => {
    assert.equal(defaultAdapter.revision, expectedDefaultRev);
    assert.equal(rDef.attempt.worldSuccess, true);
    assert.equal(rDef.attempt.success, true);
  });
  ctx.location.search = "?lesson=course-10&ver=2.3";
}

// Edit & source validation checks
check("edit operations and source validation enforce function limit 12 and call guard", () => {
  const p = E.profile();
  const m = v23Adapter.mission(base, p);
  assert.throws(() => v23Adapter.source(m, v23Adapter.draft(p)), /主程序/);
  v23Adapter.edit(m, p, { action: "add", value: "call" });
  assert.throws(() => v23Adapter.source(m, v23Adapter.draft(p)), /函数/);

  for (let i = 0; i < 12; i += 1) {
    assert.equal(v23Adapter.edit(m, p, { action: "add-function", value: "left" }).reset, true);
  }
  const fnBlocked = v23Adapter.edit(m, p, { action: "add-function", value: "left" });
  assert.equal(fnBlocked.reset, false);
  assert.match(fnBlocked.notice, /函数最多放 12 张/);
});

// UI builder & render checks
check("UI builder and render show 材/桥/阶/↻转盘/themed sites, contract hints, and escape XSS", () => {
  const p = E.profile();
  const m = v23Adapter.mission(base, p);
  v23Adapter.reference(m, p);
  const view = v23Adapter.builder(m, p, {
    running: false,
    notice: "警告<script>alert(1)</script>",
    playback: {
      event: {
        line: 3,
        programStep: "function-102",
        callProgramStep: "command-6",
        message: "转向盘触发：Nova 原地顺时针转向。",
        state: {
          x: 5,
          y: 3,
          directionName: "E",
          suppliesUsed: ["S1"],
          triggeredDevices: ["rotator:5,3"],
          town: {
            sites: [
              { id: "H1", at: { x: 5, y: 2 }, theme: "bakery", parts: ["wall"] },
              { id: "H2", at: { x: 8, y: 2 }, theme: "stall", parts: ["wall", "roof", "door"] }
            ],
            lastFailure: null
          }
        }
      }
    }
  });

  assert.equal(view.hideFunctionTab, false);
  assert.equal(view.functionTabLabel, "函数");
  assert.equal(view.count, 10);
  assert.match(view.palette, /data-value="supply"/);
  assert.match(view.palette, /activate_supply\(\)/);
  assert.match(view.palette, /build_house\(\)/);
  assert.equal(view.palette.includes('data-value="left"'), false);
  assert.match(view.list, /class="program-replace" data-lesson-action="select"/);
  assert.match(view.definition, /data-lesson-action="add-function"/);
  assert.match(view.definition, /路口契约提示/);
  assert.match(view.feedback, /木材✓/);
  assert.match(view.feedback, /↻转盘 1 次/);
  assert.match(view.feedback, /&lt;script&gt;alert\(1\)&lt;\/script&gt;/);

  const html = v23Adapter.render(m, p, {
    storage: "已自动保存",
    running: false,
    playback: {
      event: {
        line: 3,
        state: {
          x: 5,
          y: 3,
          directionName: "E",
          suppliesUsed: [],
          town: {
            sites: [
              { id: "H1", at: { x: 5, y: 2 }, theme: "bakery", parts: [] },
              { id: "H2", at: { x: 8, y: 2 }, theme: "stall", parts: ["wall"] }
            ],
            lastFailure: { action: "build", failure: "no-wood", siteId: "H1", part: "wall", at: { x: 5, y: 2 } }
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
  for (const token of [
    "材", "桥", "阶", "↻转盘", "🍞面包房", "🎪集市摊", "🏠蓝顶屋", "路口契约提示",
    "#244f9e", "#8d6d3b", "#316b46", "#1b7892"
  ]) {
    assert.ok(html.includes(token), `render() SVG/legend must contain ${token}`);
  }
});

// Static scan for forbidden asset literals (.html/.js/.css/image) and forbidden beacon/gem wording
{
  const lessonSources = await Promise.all([
    read("signal-runner-node/town-lessons-v23/lesson-10.js"),
    read("signal-runner-node/town-lessons-v23/lesson-10-ui.js")
  ]);
  check("lesson-10 and lesson-10-ui contain no quoted asset literals or beacon/gem/relay wording", () => {
    for (const src of lessonSources) {
      for (const match of src.matchAll(/(["'])([^"'\n]+)\1/g)) {
        const literal = match[2];
        assert.equal(
          /\.(?:css|html|js|png|webp|svg|jpg|jpeg|gif)(?:[?#].*)?$/i.test(literal),
          false,
          `must not contain quoted asset-like literal: ${literal}`
        );
      }
      assert.equal(/\bbeacon\b/i.test(src), false, "must not mention beacon");
      assert.equal(/宝石|中继站/.test(src), false, "must not contain gem/relay wording");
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

  check("world-scene.js renders guided & all 3 challenge variants in diorama mode with < 1500 meshes and themed sites/rotators/bridge", () => {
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
      scene.render(simState, m, {});
      const initialMeshes = sceneCtx.__cqp3d.meshes;
      assert.ok(initialMeshes > 0 && initialMeshes < 1500, `${name} initial meshes=${initialMeshes} < 1500`);

      const doneSites = m.town.sites.map((s) => ({ ...s, parts: ["wall", "roof", "door"] }));
      scene.render(simState, m, {
        pythonState: {
          x: m.startOverride.x,
          y: m.startOverride.y,
          directionName: m.startDir,
          suppliesUsed: ["S1"],
          town: { ...m.town, sites: doneSites, lastFailure: null }
        }
      });
      const completedMeshes = sceneCtx.__cqp3d.meshes;
      assert.ok(completedMeshes > initialMeshes && completedMeshes < 1500, `${name} completed meshes=${completedMeshes} > ${initialMeshes} and < 1500`);
      assert.ok((sceneCtx.__cqp3d.props["plank-bridge"] || 0) >= 1, `${name} rendered plank-bridge`);
      assert.ok((sceneCtx.__cqp3d.props["blacksmith"] || 0) >= 1, `${name} rendered blacksmith`);
      assert.ok((sceneCtx.__cqp3d.props["windmill"] || 0) >= 1, `${name} rendered windmill`);
      assert.equal(sceneCtx.__cqp3d.props["construction-site"], m.town.sites.length, `${name} rendered all themed construction sites`);
    }
    assert.equal(warnings.length, 0, `unexpected prop warnings: ${warnings.join("; ")}`);
  });
}

console.log(`v23-lesson-10: ${passed} checks passed.`);
