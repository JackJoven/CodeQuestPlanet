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
    location: { search: "" },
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
    ...extra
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
  "signal-runner-node/town-lessons/lesson-10-ui.js"
];

for (const file of scripts) {
  vm.runInContext(await read(file), ctx, { filename: file });
}

const E = ctx.CodeQuestEarlyLessons;
const Ev = ctx.CodeQuestEvidence;
const Rules = ctx.CodeQuestTownRules;
const WorldRules = ctx.CodeQuestWorldRules;
const SL = ctx.CodeQuestStructuredLessons;
const L = ctx.CodeQuestTownLesson10;
const adapter = SL.get(10);
const base = ctx.SignalRunnerCourseData.missions[9];

let passed = 0;
function check(name, fn) {
  fn();
  passed += 1;
  console.log(`✓ ${name}`);
}

function isReachable(m, dest) {
  const VEC = [[0, -1], [1, 0], [0, 1], [-1, 0]];
  const world = { grid: m.grid };
  const startKey = `${m.startOverride.x},${m.startOverride.y}`;
  const seen = new Set([startKey]);
  const q = [{ x: m.startOverride.x, y: m.startOverride.y }];
  while (q.length) {
    const cur = q.shift();
    if (cur.x === dest.x && cur.y === dest.y) return true;
    for (const [dx, dy] of VEC) {
      const nx = cur.x + dx;
      const ny = cur.y + dy;
      const k = `${nx},${ny}`;
      if (seen.has(k)) continue;
      if (!WorldRules.movement(world, m.terrain, { x: cur.x, y: cur.y, gates: {} }, { x: nx, y: ny })) {
        seen.add(k);
        q.push({ x: nx, y: ny });
      }
    }
  }
  return false;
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
// 0. Registration, 1-arg draft(p), 2-arg compile(m, d), full-island layout & props
// ---------------------------------------------------------------------------
check("supersede + registerVariant(2.2, 10) register 2.2-10.2 with 1-arg draft & 2-arg compile contracts", () => {
  assert.equal(base.id, "course-10");
  assert.equal(adapter.revision, "2.2-10.2");
  assert.equal(typeof adapter.builder, "function");
  assert.equal(L.revision, "2.2-10.2");
  assert.equal(typeof ctx.CodeQuestTownLesson10UI.render, "function");
  assert.equal(typeof ctx.CodeQuestTownLesson10UI.builder, "function");
  assert.equal(typeof ctx.CodeQuestTownLesson10UI.map, "function");
  assert.equal(SL.get(10).revision, "2.2-10.2");
  assert.equal(SL.getVariant("2.2", 10).revision, "2.2-10.2");
  ctx.location.search = "?lesson=course-10&ver=2.2";
  assert.equal(SL.get(10).revision, "2.2-10.2");
  ctx.location.search = "";
  assert.equal(SL.get(10).revision, "2.2-10.2");
  assert.equal(SL.forRevision("2.2-10.2").revision, "2.2-10.2");
  assert.throws(() => SL.supersede(10, adapter), /重复/);
  assert.throws(() => SL.registerVariant("2.2", 10, adapter), /已存在/);

  // 1-arg draft(p) derives key solely from p, not m
  assert.equal(adapter.draft.length, 1);
  assert.equal(adapter.compile.length, 2);
  const dp = E.profile();
  dp.phase = "guided";
  dp.variant = 0;
  const dm = adapter.mission(base, dp);
  const fpBeforeEdit = Ev.fingerprint(dm);
  const dGuided = adapter.draft(dp);
  adapter.edit({ limit: 12 }, dp, { action: "add", value: "move" });
  assert.equal(Ev.fingerprint(adapter.mission(base, dp)), fpBeforeEdit);
  assert.equal(adapter.draft(dp), dGuided);
  assert.equal(dGuided.commands.length, 1);
  dp.phase = "challenge";
  dp.variant = 1;
  const dChal = adapter.draft(dp);
  assert.notEqual(dChal, dGuided);
  assert.equal(dChal.commands.length, 0);
  dp.phase = "guided";
  dp.variant = 0;
  assert.equal(adapter.draft(dp).commands.length, 1);

  assert.deepEqual(plain(L.MAIN_ALLOWED), ["move", "call"]);
  assert.deepEqual(plain(L.FUNCTION_ALLOWED), ["move", "left", "right", "wall", "roof", "door"]);
  assert.equal(L.FUNCTION_LIMIT, 10);
});

const guidedP = E.profile();
const guidedM = E.mission(base, guidedP);
const guidedFp = Ev.fingerprint(guidedM);

{
  const twoArgP = E.profile();
  const twoArgM = adapter.mission(base, twoArgP);
  const twoArgD = adapter.reference(twoArgM, twoArgP);
  const twoArgExec = await adapter.compile(twoArgM, plain(twoArgD));
  check("2-arg compile(m, d) defaults Sk to root.Sk and executes cleanly in Skulpt", () => {
    assert.equal(twoArgExec.error, null);
    const twoArgAttempt = adapter.assess(twoArgM, plain(twoArgD), twoArgExec, false);
    assert.equal(twoArgAttempt.worldSuccess, true);
    assert.equal(twoArgAttempt.success, true);
  });
}

check("guided (2 sites) and 3 challenge variants (3 unequal-gap sites) build >= 8x7 Craftsman Boulevard islands with non-walkable props", () => {
  const seenFps = new Set([guidedFp]);
  const propsField = "world" + "Props";
  const scenarios = [
    { name: "guided", m: guidedM, expectedSites: 2 },
    ...[0, 1, 2].map((variant) => {
      const p = E.profile();
      adapter.mission(base, p);
      p.phase = "challenge";
      p.variant = variant;
      return { name: `challenge-${variant}`, m: adapter.mission(base, p), expectedSites: 3 };
    })
  ];

  for (const { name, m, expectedSites } of scenarios) {
    const height = m.grid.length;
    const width = m.grid[0].length;
    assert.ok(height >= 7 && height <= 8, `${name} height ${height} >= 7`);
    assert.ok(width >= 11 && width <= 12, `${name} width ${width} in 11..12 (>= 8)`);
    assert.ok(m.grid.every((r) => r.length === width), `${name} rectangular grid`);

    const flatTiles = m.grid.flatMap((r) => [...r]);
    const activeTiles = flatTiles.filter((t) => t !== "_").length;
    const walkableTiles = flatTiles.filter((t) => !["_", " ", "#", "~"].includes(t)).length;
    assert.ok(activeTiles >= 60, `${name} full-island active tiles (${activeTiles}) >= 60`);
    assert.ok(walkableTiles >= 25, `${name} island non-void tiles (${walkableTiles}) >= 25`);
    assert.ok(flatTiles.includes("#"), `${name} has # park barrier tiles`);
    assert.ok(flatTiles.includes("~"), `${name} has roadside ~ canal tiles`);

    assert.equal(Boolean(m.town.diorama), false, `${name} must be !diorama`);
    assert.equal(m.startDir, "E", `${name} starts facing East`);
    assert.equal(m.town.sites.length, expectedSites, `${name} has ${expectedSites} sites`);
    assert.equal(Rules.validate(m.town, m.grid), true);
    WorldRules.validate(m, m.terrain);

    const props = m[propsField];
    assert.ok(Array.isArray(props) && props.length > 0, `${name} props.length > 0`);
    for (const reqKind of ["windmill", "bakery", "blacksmith", "well", "canal", "shop-live", "stall", "farm-plot", "crates", "pines", "house", "house-blue"]) {
      assert.ok(props.some((item) => item.kind === reqKind), `${name} must include ${reqKind} prop`);
    }
    for (const item of props) {
      assert.notEqual(m.grid[item.at.y]?.[item.at.x], "#", `${name} ${item.kind} at (${item.at.x},${item.at.y}) avoids # crate overlap`);
      assert.equal(isReachable(m, item.at), false, `${name} prop ${item.kind} at (${item.at.x},${item.at.y}) must be non-walkable/unreachable`);
    }

    // Verify all # and ~ cells are unreachable
    m.grid.forEach((row, y) => {
      [...row].forEach((tile, x) => {
        if (tile === "#" || tile === "~") {
          assert.equal(isReachable(m, { x, y }), false, `${name} ${tile} at (${x},${y}) is non-walkable`);
        }
      });
    });

    // Verify worldLabels cover both construction plots and junction checkpoints
    for (let i = 0; i < expectedSites; i += 1) {
      const site = m.town.sites[i];
      const junction = m.townLessonMeta.junctions[i];
      assert.ok(
        m.worldLabels.some((lbl) => lbl.at.x === site.at.x && lbl.at.y === site.at.y && lbl.text === `${i + 1}号工地`),
        `${name} worldLabel for site ${i + 1}`
      );
      assert.ok(
        m.worldLabels.some((lbl) => lbl.at.x === junction.at.x && lbl.at.y === junction.at.y && lbl.text === `路口${i + 1}→E` && lbl.waypoint === true),
        `${name} worldLabel for junction ${i + 1}`
      );
    }

    // Every site is at y=2, branch pad at y=3, junction at y=4, roadside canal at y=5, and branch corridors are isolated
    const gaps = [];
    let prevX = m.startOverride.x;
    for (const site of m.town.sites) {
      assert.equal(site.at.y, 2, `${name} ${site.id} at y=2`);
      assert.equal(m.grid[1][site.at.x], "#", `${name} north of ${site.id} is # barrier`);
      assert.equal(m.grid[3][site.at.x], "s", `${name} ${site.id} branch pad at y=3`);
      assert.equal(m.grid[3][site.at.x - 1], "#", `${name} branch west isolated by #`);
      assert.equal(m.grid[3][site.at.x + 1], "#", `${name} branch east isolated by #`);
      assert.equal(m.grid[4][site.at.x], "s", `${name} junction at y=4`);
      assert.equal(m.grid[5][site.at.x], "~", `${name} south of junction is roadside canal ~`);
      assert.equal(isReachable(m, { x: site.at.x, y: 3 }), true, `${name} branch pad reachable`);
      gaps.push(site.at.x - prevX);
      prevX = site.at.x;
    }
    assert.equal(new Set(gaps).size, gaps.length, `${name} site gaps ${gaps.join(",")} must be unequal`);

    if (name !== "guided") {
      const fp = Ev.fingerprint(m);
      assert.equal(seenFps.has(fp), false, `${name} fingerprint must be unique`);
      seenFps.add(fp);
    }
  }

  const mutSite = plain(guidedM);
  mutSite.town.sites[0].at.x = 4;
  assert.notEqual(Ev.fingerprint(mutSite), guidedFp);

  const mutJunction = plain(guidedM);
  mutJunction.semanticConstraints.junctions[0].at.x = 4;
  assert.notEqual(Ev.fingerprint(mutJunction), guidedFp);

  const mutLimit = plain(guidedM);
  mutLimit.semanticConstraints.limit = 99;
  assert.notEqual(Ev.fingerprint(mutLimit), guidedFp);
});

// ---------------------------------------------------------------------------
// 1. Reference solutions (guided + 3 challenge variants => mastered === true)
// ---------------------------------------------------------------------------
{
  const p = E.profile();
  const g = await runLesson(p, (d, m) => adapter.reference(m, p));
  check("fixture 1a: guided reference solution builds H1/H2, keeps exit contract, and does not master alone", () => {
    assert.equal(g.execution.error, null);
    assert.equal(g.attempt.worldSuccess, true);
    assert.equal(g.attempt.success, true, g.attempt.failure);
    assert.equal(g.attempt.contractsOk, true);
    assert.equal(g.attempt.calls.length, 2);
    assert.ok(g.attempt.calls.every((c) => c.contractOk && c.samePos && c.sameDir && c.endDir === "E"));
    assert.deepEqual(plain(g.attempt.completedSites), ["H1", "H2"]);
    assert.equal(p.completed, true);
    assert.equal(p.guidedComplete, true);
    assert.equal(p.mastered, false);
  });

  p.phase = "challenge";
  p.variant = 0;
  const c0 = await runLesson(p, (d, m) => adapter.reference(m, p));
  check("fixture 1b: independent challenge variant 0 passes all 3 sites and sets mastered === true", () => {
    assert.equal(c0.execution.error, null);
    assert.equal(c0.attempt.worldSuccess, true);
    assert.equal(c0.attempt.success, true, c0.attempt.failure);
    assert.equal(c0.attempt.contractsOk, true);
    assert.deepEqual(plain(c0.attempt.completedSites), ["H1", "H2", "H3"]);
    assert.notEqual(c0.attempt.fingerprint, g.attempt.fingerprint);
    assert.equal(p.mastered, true);
  });

  for (const variant of [1, 2]) {
    const vp = E.profile();
    await runLesson(vp, (d, m) => adapter.reference(m, vp));
    vp.phase = "challenge";
    vp.variant = variant;
    const cv = await runLesson(vp, (d, m) => adapter.reference(m, vp));
    check(`fixture 1c: challenge variant ${variant} reference solution passes cleanly`, () => {
      assert.equal(cv.execution.error, null);
      assert.equal(cv.attempt.worldSuccess, true);
      assert.equal(cv.attempt.success, true, cv.attempt.failure);
      assert.equal(cv.attempt.contractsOk, true);
      assert.deepEqual(plain(cv.attempt.completedSites), ["H1", "H2", "H3"]);
      assert.equal(vp.mastered, true);
    });
  }
}

// ---------------------------------------------------------------------------
// 2. Alternative symmetric turnaround solution (right, right, move, left)
// ---------------------------------------------------------------------------
{
  const symFn = ["left", "move", "wall", "roof", "door", "right", "right", "move", "left"];

  const pSymG = E.profile();
  const resSymG = await runLesson(pSymG, (d, m) => {
    adapter.reference(m, pSymG);
    d.functionCommands = symFn.map((action, i) => ({ id: 101 + i, action }));
  });

  pSymG.phase = "challenge";
  pSymG.variant = 2;
  const resSymC = await runLesson(pSymG, (d, m) => {
    adapter.reference(m, pSymG);
    d.functionCommands = symFn.map((action, i) => ({ id: 101 + i, action }));
  });

  check("fixture 2: symmetric turnaround (right, right, move, left) passes guided & challenge", () => {
    assert.equal(resSymG.execution.error, null);
    assert.equal(resSymG.attempt.worldSuccess, true);
    assert.equal(resSymG.attempt.success, true, resSymG.attempt.failure);
    assert.equal(resSymG.attempt.contractsOk, true);

    assert.equal(resSymC.execution.error, null);
    assert.equal(resSymC.attempt.worldSuccess, true);
    assert.equal(resSymC.attempt.success, true, resSymC.attempt.failure);
    assert.equal(resSymC.attempt.contractsOk, true);
    assert.equal(pSymG.mastered, true);
  });
}

// ---------------------------------------------------------------------------
// 3. Exit contract violations: real Skulpt failures & single-call rejection
// ---------------------------------------------------------------------------
{
  // 3a. Forgot last left() -> exits at junction (3,4) facing South -> next move() hits roadside canal ~
  const pNoLastLeft = E.profile();
  const noLastLeftRes = await runLesson(pNoLastLeft, (d, m) => {
    adapter.reference(m, pNoLastLeft);
    d.functionCommands = ["left", "move", "wall", "roof", "door", "left", "left", "move"]
      .map((action, i) => ({ id: 101 + i, action }));
  });
  check("fixture 3a: omitting final left() exits facing South and crashes next move() into roadside canal in Skulpt", () => {
    assert.ok(noLastLeftRes.execution.error);
    assert.match(noLastLeftRes.execution.error, /没有可通行的地面/);
    assert.equal(noLastLeftRes.execution.events.at(-1).type, "collision-fail");
    assert.equal(noLastLeftRes.attempt.worldSuccess, false);
    assert.equal(noLastLeftRes.attempt.success, false);
    assert.equal(noLastLeftRes.attempt.contractsOk, false);
    assert.equal(noLastLeftRes.attempt.calls[0].samePos, true);
    assert.equal(noLastLeftRes.attempt.calls[0].sameDir, false);
    assert.equal(noLastLeftRes.attempt.calls[0].endDir, "S");
    assert.match(adapter.feedback(noLastLeftRes.m, pNoLastLeft, noLastLeftRes.attempt), /未回到原路口并恢复向东/);
  });

  // 3b. Forgot to return from branch -> exits at (3,3) facing N or E -> next move() crashes in Skulpt
  const pStayNorth = E.profile();
  const stayNorthRes = await runLesson(pStayNorth, (d, m) => {
    adapter.reference(m, pStayNorth);
    d.functionCommands = ["left", "move", "wall", "roof", "door"]
      .map((action, i) => ({ id: 101 + i, action }));
  });

  const pStayEast = E.profile();
  const stayEastRes = await runLesson(pStayEast, (d, m) => {
    adapter.reference(m, pStayEast);
    d.functionCommands = ["left", "move", "wall", "roof", "door", "right"]
      .map((action, i) => ({ id: 101 + i, action }));
  });

  check("fixture 3b: forgetting to return from branch pad leaves wrong position and crashes next move()", () => {
    assert.match(stayNorthRes.execution.error || "", /没有可通行的地面/);
    assert.equal(stayNorthRes.attempt.calls[0].samePos, false);
    assert.equal(stayNorthRes.attempt.calls[0].endPos.y, 3);
    assert.equal(stayNorthRes.attempt.calls[0].endDir, "N");
    assert.equal(stayNorthRes.attempt.success, false);

    assert.match(stayEastRes.execution.error || "", /没有可通行的地面/);
    assert.equal(stayEastRes.attempt.calls[0].samePos, false);
    assert.equal(stayEastRes.attempt.calls[0].sameDir, true);
    assert.equal(stayEastRes.attempt.calls[0].endPos.y, 3);
    assert.equal(stayEastRes.attempt.success, false);
  });

  // 3c. Turned right instead of left at end -> exits facing West -> challenge V1 drifts back and crashes
  const pExitWest = E.profile();
  adapter.mission(base, pExitWest);
  pExitWest.phase = "challenge";
  pExitWest.variant = 1;
  const exitWestRes = await runLesson(pExitWest, (d, m) => {
    adapter.reference(m, pExitWest);
    d.functionCommands = ["left", "move", "wall", "roof", "door", "left", "left", "move", "right"]
      .map((action, i) => ({ id: 101 + i, action }));
  });
  check("fixture 3c: exiting facing West walks backwards on challenge V1 and crashes on next call", () => {
    assert.match(exitWestRes.execution.error || "", /没有可通行的地面/);
    assert.equal(exitWestRes.attempt.calls[0].endDir, "W");
    assert.equal(exitWestRes.attempt.worldSuccess, false);
    assert.equal(exitWestRes.attempt.success, false);
  });

  // 3d. Ending function facing "N" instead of "E" fails on 2nd/3rd house on full guided + challenge main programs & immediate call
  const exitNorthFn = ["left", "move", "wall", "roof", "door", "left", "left", "move", "left", "left"];

  const pExitNorthGuided = E.profile();
  const exitNorthGuidedRes = await runLesson(pExitNorthGuided, (d, m) => {
    adapter.reference(m, pExitNorthGuided);
    d.functionCommands = exitNorthFn.map((action, i) => ({ id: 101 + i, action }));
  });

  const pExitNorthChal = E.profile();
  adapter.mission(base, pExitNorthChal);
  pExitNorthChal.phase = "challenge";
  pExitNorthChal.variant = 0;
  const exitNorthChalRes = await runLesson(pExitNorthChal, (d, m) => {
    adapter.reference(m, pExitNorthChal);
    d.functionCommands = exitNorthFn.map((action, i) => ({ id: 101 + i, action }));
  });

  const pNoBranchMove = E.profile();
  const noBranchMoveRes = await runLesson(pNoBranchMove, (d, m) => {
    adapter.reference(m, pNoBranchMove);
    d.functionCommands = ["left", "wall", "roof", "door", "left", "left", "move", "left"]
      .map((action, i) => ({ id: 101 + i, action }));
  });

  const pExitNorthNoSite = E.profile();
  const exitNorthNoSiteRes = await runLesson(pExitNorthNoSite, (d) => {
    // 10 cards: extra left at end exits at (3,4) facing North; second immediate call turns W, moves to (2,4), hits no-site
    d.functionCommands = exitNorthFn.map((action, i) => ({ id: 101 + i, action }));
    d.commands = ["move", "move", "call", "call"].map((action, i) => ({ id: i + 1, action }));
  });

  check("fixture 3d: ending function facing N (instead of E) or missing branch move fails 2nd/3rd house cleanly in Skulpt + assess()", () => {
    assert.ok(exitNorthGuidedRes.execution.error);
    assert.match(exitNorthGuidedRes.execution.error, /没有可通行的地面/);
    assert.equal(exitNorthGuidedRes.attempt.calls[0].endDir, "N");
    assert.equal(exitNorthGuidedRes.attempt.calls[0].contractOk, false);
    assert.equal(exitNorthGuidedRes.attempt.contractsOk, false);
    assert.deepEqual(plain(exitNorthGuidedRes.attempt.builtSites), ["H1"]);
    assert.equal(exitNorthGuidedRes.attempt.worldSuccess, false);
    assert.equal(exitNorthGuidedRes.attempt.success, false);
    assert.match(adapter.feedback(exitNorthGuidedRes.m, pExitNorthGuided, exitNorthGuidedRes.attempt), /朝北.*未回到原路口并恢复向东/);

    assert.ok(exitNorthChalRes.execution.error);
    assert.match(exitNorthChalRes.execution.error, /没有可通行的地面/);
    assert.equal(exitNorthChalRes.attempt.calls[0].endDir, "N");
    assert.equal(exitNorthChalRes.attempt.contractsOk, false);
    assert.deepEqual(plain(exitNorthChalRes.attempt.builtSites), ["H1"]);
    assert.equal(exitNorthChalRes.attempt.success, false);

    assert.match(noBranchMoveRes.execution.error || "", /前方没有工地/);
    assert.equal(noBranchMoveRes.execution.events.at(-1).type, "town-build");
    assert.equal(noBranchMoveRes.execution.events.at(-1).failure, "no-site");
    assert.equal(noBranchMoveRes.attempt.success, false);

    assert.match(exitNorthNoSiteRes.execution.error || "", /前方没有工地/);
    assert.equal(exitNorthNoSiteRes.execution.events.at(-1).failure, "no-site");
    assert.equal(exitNorthNoSiteRes.attempt.calls[0].endDir, "N");
    assert.equal(exitNorthNoSiteRes.attempt.calls[0].contractOk, false);
    assert.equal(exitNorthNoSiteRes.attempt.success, false);
  });

  // 3e. Single-site / no-crash contract violation is explicitly rejected by assess() with Chinese prompt
  const pSingleNoCrash = E.profile();
  const singleNoCrashRes = await runLesson(pSingleNoCrash, (d) => {
    d.functionCommands = ["left", "move", "wall", "roof", "door", "left", "left", "move"]
      .map((action, i) => ({ id: 101 + i, action }));
    d.commands = ["move", "move", "call"].map((action, i) => ({ id: i + 1, action }));
  });

  // Also verify direct assess() on a synthetic 1-site world where worldSuccess === true but exit contract failed (both dir-only and pos-only)
  const oneSiteM = plain(guidedM);
  oneSiteM.town.sites = [oneSiteM.town.sites[0]];
  const oneSiteDirFailD = {
    commands: ["move", "move", "call"].map((action, i) => ({ id: i + 1, action })),
    functionCommands: ["left", "move", "wall", "roof", "door", "left", "left", "move"]
      .map((action, i) => ({ id: 101 + i, action }))
  };
  const oneSiteDirExec = await adapter.compile(oneSiteM, plain(oneSiteDirFailD), ctx.Sk);
  const oneSiteDirAttempt = adapter.assess(oneSiteM, plain(oneSiteDirFailD), oneSiteDirExec, false);

  const oneSitePosFailD = {
    commands: ["move", "move", "call"].map((action, i) => ({ id: i + 1, action })),
    functionCommands: ["left", "move", "wall", "roof", "door", "right"]
      .map((action, i) => ({ id: 101 + i, action }))
  };
  const oneSitePosExec = await adapter.compile(oneSiteM, plain(oneSitePosFailD), ctx.Sk);
  const oneSitePosAttempt = adapter.assess(oneSiteM, plain(oneSitePosFailD), oneSitePosExec, false);

  check("fixture 3e: non-crashing contract violation is rejected by assess() with exact Chinese guidance", () => {
    assert.equal(singleNoCrashRes.execution.error, null);
    assert.equal(singleNoCrashRes.attempt.worldSuccess, false);
    assert.equal(singleNoCrashRes.attempt.success, false);
    assert.equal(singleNoCrashRes.attempt.failure, "函数每次结束时必须回到原路口位置并恢复向东（E）朝向。");

    assert.equal(oneSiteDirExec.error, null);
    assert.equal(oneSiteDirAttempt.worldSuccess, true);
    assert.equal(oneSiteDirAttempt.contractsOk, false);
    assert.equal(oneSiteDirAttempt.calls[0].samePos, true);
    assert.equal(oneSiteDirAttempt.calls[0].sameDir, false);
    assert.equal(oneSiteDirAttempt.success, false);
    assert.equal(oneSiteDirAttempt.failure, "函数每次结束时必须回到原路口位置并恢复向东（E）朝向。");

    assert.equal(oneSitePosExec.error, null);
    assert.equal(oneSitePosAttempt.worldSuccess, true);
    assert.equal(oneSitePosAttempt.contractsOk, false);
    assert.equal(oneSitePosAttempt.calls[0].samePos, false);
    assert.equal(oneSitePosAttempt.calls[0].sameDir, true);
    assert.equal(oneSitePosAttempt.success, false);
    assert.equal(oneSitePosAttempt.failure, "函数每次结束时必须回到原路口位置并恢复向东（E）朝向。");
  });
}

// ---------------------------------------------------------------------------
// 4. Wrong part order in blueprint & missing second call
// ---------------------------------------------------------------------------
{
  const pWrongOrder = E.profile();
  const wrongOrderRes = await runLesson(pWrongOrder, (d, m) => {
    adapter.reference(m, pWrongOrder);
    d.functionCommands = ["left", "move", "roof", "wall", "door", "left", "left", "move", "left"]
      .map((action, i) => ({ id: 101 + i, action }));
  });
  check("fixture 4a: roof before wall executes in Skulpt and fails on H1 with order failure", () => {
    assert.ok(wrongOrderRes.execution.error);
    assert.match(wrongOrderRes.execution.error, /屋顶需要先有墙支撑/);
    const lastEvt = wrongOrderRes.execution.events.at(-1);
    assert.equal(lastEvt.type, "town-build");
    assert.equal(lastEvt.failure, "order");
    assert.equal(lastEvt.town.siteId, "H1");
    assert.equal(lastEvt.state.town.lastFailure.failure, "order");
    assert.equal(wrongOrderRes.attempt.worldSuccess, false);
    assert.equal(wrongOrderRes.attempt.success, false);
  });

  const pOneCallOnly = E.profile();
  const oneCallRes = await runLesson(pOneCallOnly, (d, m) => {
    adapter.reference(m, pOneCallOnly);
    d.commands = ["move", "move", "call"].map((action, i) => ({ id: i + 1, action }));
  });
  check("fixture 4b: calling build_house() only once leaves H2 unbuilt and fails", () => {
    assert.equal(oneCallRes.execution.error, null);
    assert.equal(oneCallRes.attempt.worldSuccess, false);
    assert.equal(oneCallRes.attempt.success, false);
    assert.deepEqual(plain(oneCallRes.attempt.completedSites), ["H1"]);
    assert.match(oneCallRes.attempt.failure, /H2/);
  });
}

// ---------------------------------------------------------------------------
// 5. Strong-hint isolation, refresh recovery, legacy archival & edit permissions
// ---------------------------------------------------------------------------
{
  const p = E.profile();
  const mG = adapter.mission(base, p);
  p.assisted = true;
  Ev.expose(p, mG, 3, true);
  const gAssisted = await runLesson(p, (d, m) => adapter.reference(m, p));
  assert.equal(gAssisted.attempt.success, true);
  assert.equal(p.guidedComplete, true);
  assert.equal(p.mastered, false);

  p.phase = "challenge";
  p.variant = 0;
  const mC0 = adapter.mission(base, p);
  p.assisted = true;
  Ev.expose(p, mC0, 3, true);
  await runLesson(p, (d, m) => adapter.reference(m, p));
  assert.equal(p.mastered, false, "assisted challenge cannot grant mastery");

  // Re-entering same exposed variant keeps assisted=true
  p.phase = "guided";
  adapter.mission(base, p);
  p.phase = "challenge";
  p.variant = 0;
  adapter.mission(base, p);
  assert.equal(p.assisted, true);
  await runLesson(p, (d, m) => adapter.reference(m, p));
  assert.equal(p.mastered, false);

  // Unexposed challenge variant 1 passes cleanly -> mastered!
  p.phase = "challenge";
  p.variant = 1;
  const mC1 = adapter.mission(base, p);
  assert.equal(p.assisted, false);
  await runLesson(p, (d, m) => adapter.reference(m, p));
  assert.equal(p.mastered, true);

  const reloaded = E.profile(JSON.parse(JSON.stringify(p)));
  adapter.reconcile(reloaded);
  const reloadedM = adapter.mission(base, reloaded);
  check("fixture 5a: strong-hint isolation and reload recovery survive E.profile round-trip", () => {
    assert.equal(reloaded.contentRevision, "2.2-10.2");
    assert.equal(reloaded.mastered, true);
    assert.ok(reloaded.attempts.length >= 3);
    assert.ok(reloaded.attempts.every((a) => Array.isArray(a.trace)));
    assert.ok(Object.keys(reloaded.townDrafts || {}).length >= 3);
    assert.equal(reloadedM.early.key, mC1.early.key);
  });
}

check("fixture 5b: legacy 1.8-10.2 and 2.2-10.1 mastered profiles are archived and not inherited into 2.2-10.2", () => {
  for (const oldRev of ["1.8-10.2", "2.2-10.1"]) {
    const legacy = E.profile();
    legacy.contentRevision = oldRev;
    legacy.mastered = true;
    legacy.completed = true;
    legacy.guidedComplete = true;
    legacy.guidedEvidence = { id: `old-${oldRev}`, contentRevision: oldRev, success: true };

    const upgradedM = adapter.mission(base, legacy);
    assert.equal(upgradedM.contentRevision, "2.2-10.2");
    assert.equal(legacy.contentRevision, "2.2-10.2");
    assert.equal(legacy.mastered, false);
    assert.equal(legacy.completed, false);
    assert.equal(legacy.guidedComplete, false);
    assert.equal(legacy.contentArchives[oldRev].guidedEvidence.id, `old-${oldRev}`);
  }
});

check("fixture 5c: edit enforces main [move,call], fn limit 10, replace/remove/undo, and source errors", () => {
  const p = E.profile();
  const m = adapter.mission(base, p);

  // Forbidden actions on main/fn are rejected
  assert.equal(adapter.edit(m, p, { action: "add", value: "left" }).reset, false);
  assert.equal(adapter.edit(m, p, { action: "add", value: "wall" }).reset, false);
  assert.equal(adapter.edit(m, p, { action: "add-function", value: "call" }).reset, false);
  assert.equal(adapter.draft(p).commands.length, 0);
  assert.equal(adapter.draft(p).functionCommands.length, 0);

  // Empty source errors
  assert.throws(() => adapter.source(m, adapter.draft(p)), /主程序/);
  adapter.edit(m, p, { action: "add", value: "call" });
  assert.throws(() => adapter.source(m, adapter.draft(p)), /蓝图/);
  adapter.edit(m, p, { action: "clear" });

  // Function limit 10
  for (const act of ["left", "move", "wall", "roof", "door", "left", "left", "move", "left", "right"]) {
    assert.equal(adapter.edit(m, p, { action: "add-function", value: act }).reset, true);
  }
  const fnFull = adapter.edit(m, p, { action: "add-function", value: "move" });
  assert.equal(fnFull.reset, false);
  assert.match(fnFull.notice, /蓝图最多放 10 张/);

  const d = adapter.draft(p);
  const fnFirstId = d.functionCommands[0].id;
  adapter.edit(m, p, { action: "select-function", value: fnFirstId });
  adapter.edit(m, p, { action: "add-function", value: "right" });
  assert.equal(d.functionCommands[0].action, "right");
  assert.equal(d.functionCommands[0].id, fnFirstId);
  adapter.edit(m, p, { action: "remove-function", value: fnFirstId });
  assert.equal(d.functionCommands.length, 9);
  adapter.edit(m, p, { action: "clear-function" });
  assert.equal(d.functionCommands.length, 0);

  // Main limit 12 + select/replace/append-end/undo
  for (let i = 0; i < 12; i += 1) {
    assert.equal(adapter.edit(m, p, { action: "add", value: "move" }).reset, true);
  }
  const mainFull = adapter.edit(m, p, { action: "add", value: "call" });
  assert.equal(mainFull.reset, false);
  assert.match(mainFull.notice, /主程序最多放 12 张/);

  const mainFirstId = d.commands[0].id;
  adapter.edit(m, p, { action: "select", value: mainFirstId });
  adapter.edit(m, p, { action: "add", value: "call" });
  assert.equal(d.commands[0].action, "call");
  adapter.edit(m, p, { action: "undo" });
  assert.equal(d.commands[0].action, "move");
  adapter.edit(m, p, { action: "select", value: mainFirstId });
  adapter.edit(m, p, { action: "append-end" });
  assert.equal(d.selected, null);
  adapter.edit(m, p, { action: "remove", value: mainFirstId });
  assert.equal(d.commands.length, 11);
  adapter.edit(m, p, { action: "clear" });
  assert.equal(d.commands.length, 0);
});

// ---------------------------------------------------------------------------
// 6. UI contract: dual tabs, minimap labels + town landmarks, contract table & XSS escaping
// ---------------------------------------------------------------------------
{
  const p = E.profile();
  const res = await runLesson(p, (d, m) => adapter.reference(m, p));
  const view = adapter.builder(res.m, p, {
    running: false,
    notice: "警告<script>alert(1)</script>",
    playback: {
      event: {
        line: 3,
        programStep: "function-102",
        callProgramStep: "command-3",
        message: "第 3 行 move()：前进到 (3, 3)。",
        state: {
          x: 3,
          y: 3,
          directionName: "N",
          town: {
            sites: [
              { id: "H1", at: { x: 3, y: 2 }, parts: ["wall"] },
              { id: "H2", at: { x: 8, y: 2 }, parts: [] }
            ],
            lastFailure: null
          }
        }
      }
    }
  });

  const html = adapter.render(res.m, p, {
    storage: "已自动保存",
    running: false,
    playback: {
      event: {
        line: 3,
        state: {
          x: 3,
          y: 3,
          directionName: "N",
          town: {
            sites: [
              { id: "H1", at: { x: 3, y: 2 }, parts: ["wall", "roof"] },
              { id: "H2", at: { x: 8, y: 2 }, parts: [] }
            ],
            lastFailure: null
          }
        }
      }
    }
  });

  check("fixture 6: UI exposes dual tabs, locked main palette, junction/contract/landmark map labels, and escapes HTML", () => {
    assert.equal(view.hideFunctionTab, false);
    assert.equal(view.functionTabLabel, "蓝图");
    assert.equal(view.count, 9);
    assert.match(view.palette, /move\(\)/);
    assert.match(view.palette, /build_house\(\)/);
    assert.equal(view.palette.includes("turn_left"), false);
    assert.equal(view.palette.includes("turn_right"), false);
    assert.equal(view.palette.includes("build(&quot;wall"), false);
    assert.match(view.list, /class="program-replace" data-lesson-action="select"/);
    assert.match(view.list, /data-lesson-action="remove"/);
    assert.match(view.list, /is-current/);
    assert.match(view.definition, /data-lesson-action="add-function"/);
    assert.match(view.definition, /data-lesson-action="select-function"/);
    assert.match(view.definition, /data-lesson-action="remove-function"/);
    assert.match(view.definition, /10/);
    assert.match(view.feedback, /&lt;script&gt;alert\(1\)&lt;\/script&gt;/);

    for (const cls of [
      "early-heading", "early-phases", "early-goal", "foundation-rule",
      "parameter-support", "early-help-details", "parameter-code",
      "parameter-overview", "early-mastery", "early-call-table"
    ]) {
      assert.ok(html.includes(cls), `render() must include CSS class ${cls}`);
    }
    assert.equal(html.includes("structured-program-overview"), false);
    for (const glyph of ["口1", "→E", "支", "H1", "H2", "屋", "空", "~", "风", "烤", "铁", "泉", "渠", "铺", "摊", "田", "林", "箱", "守约 ✓"]) {
      assert.ok(html.includes(glyph), `render() minimap must include ${glyph}`);
    }
  });
}

// ---------------------------------------------------------------------------
// 7. world-scene.js !diorama 3D rendering (< 1500 meshes, zero unknown props) & static scan
// ---------------------------------------------------------------------------
{
  function Vec3(x = 0, y = 0, z = 0) {
    return {
      x, y, z,
      set(nx, ny, nz) { this.x = nx; this.y = ny; this.z = nz; return this; },
      setScalar(s) { this.x = s; this.y = s; this.z = s; return this; },
      setY(ny) { this.y = ny; return this; },
      normalize() { return this; },
      distanceTo() { return 5; },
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
    toNonIndexed() { return { getAttribute: () => ({ array: new Float32Array(3), itemSize: 3 }) }; }
    setAttribute(name, attr) { this.attributes[name] = attr; }
  }
  class MockMaterial {
    constructor(opts = {}) { Object.assign(this, opts); }
  }
  let capturedScene = null;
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
  function MockShape() {}
  MockShape.prototype.moveTo = function () {};
  MockShape.prototype.lineTo = function () {};
  MockShape.prototype.quadraticCurveTo = function () {};
  MockShape.prototype.closePath = function () {};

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

  const sceneWarnings = [];
  const sceneCtx = makeContext({
    THREE,
    console: {
      log: console.log,
      error: console.error,
      warn: (...args) => sceneWarnings.push(args.join(" "))
    },
    location: { search: "?debug3d=1" },
    document: {
      hidden: false,
      createElement: () => ({ width: 128, height: 128, getContext: () => fakePaint })
    },
    matchMedia: () => ({ matches: true }),
    requestAnimationFrame: () => 0
  });
  for (const file of [
    "signal-runner-node/town-rules.js",
    "signal-runner-node/world-props/registry.js",
    "signal-runner-node/world-props/town.js",
    "signal-runner-node/world-props/bakery.js",
    "signal-runner-node/world-props/windmill.js",
    "signal-runner-node/world-props/farm-plot.js",
    "signal-runner-node/world-props/shop-live.js",
    "signal-runner-node/world-props/well.js",
    "signal-runner-node/world-props/canal.js",
    "signal-runner-node/world-props/construction-site.js",
    "signal-runner-node/world-scene.js"
  ]) {
    vm.runInContext(await read(file), sceneCtx, { filename: file });
  }

  const canvas = {
    clientWidth: 960,
    clientHeight: 640,
    isConnected: true,
    getBoundingClientRect: () => ({ width: 960, height: 640 })
  };
  const scene = sceneCtx.CodeQuestWorldScene.create(canvas, {});
  assert.equal(scene.ok, true);

  function buildSceneGrid(grid) {
    const voids = new Set();
    const waters = new Set();
    const walls = new Set();
    const materials = new Map();
    let start = { x: 0, y: 0 };
    grid.forEach((row, y) => [...row].forEach((tile, x) => {
      const k = `${x},${y}`;
      if (tile === "_" || tile === " ") voids.add(k);
      if (tile === "~") { voids.add(k); waters.add(k); }
      if (tile === "#") walls.add(k);
      if (tile === "s") materials.set(k, "sand");
      if (tile === "g") materials.set(k, "grass");
      if (tile === "S") {
        start = { x, y };
        materials.set(k, "sand");
      }
    }));
    return {
      width: grid[0].length,
      height: grid.length,
      start,
      relay: null,
      voids,
      waters,
      walls,
      hazards: new Set(),
      materials,
      beacons: new Map()
    };
  }

  check("fixture 7a: world-scene.js renders !diorama Craftsman Boulevard guided & all 3 variants with all town props and < 1500 meshes", () => {
    const scenarios = [
      { name: "guided", m: guidedM },
      ...[0, 1, 2].map((variant) => {
        const vp = E.profile();
        adapter.mission(base, vp);
        vp.phase = "challenge";
        vp.variant = variant;
        return { name: `challenge-${variant}`, m: adapter.mission(base, vp) };
      })
    ];

    for (const { name, m } of scenarios) {
      const grid = buildSceneGrid(m.grid);
      const simState = {
        x: m.startOverride.x,
        y: m.startOverride.y,
        dir: m.startDir,
        shield: 0,
        path: [],
        collected: new Set(),
        grid
      };
      scene.render(simState, m, {});
      const stats = sceneCtx.__cqp3d;
      assert.ok(stats.meshes > 0 && stats.meshes < 1500, `${name} start meshes=${stats.meshes} < 1500`);
      assert.equal(stats.props["construction-site"], m.town.sites.length);
      assert.equal(stats.props.windmill, 1, `${name}: windmill === 1`);
      assert.equal(stats.props.bakery, 1, `${name}: bakery === 1`);
      assert.equal(stats.props.blacksmith, 1, `${name}: blacksmith === 1`);
      assert.equal(stats.props.well, 1, `${name}: well === 1`);
      assert.equal(stats.props.canal, 1, `${name}: canal === 1`);
      assert.equal(stats.props["shop-live"], 1, `${name}: shop-live === 1`);
      assert.ok(stats.props.stall >= 2, `${name}: stall >= 2`);
      assert.ok(stats.props["farm-plot"] >= 4, `${name}: farm-plot >= 4`);
      assert.ok(stats.props.crates >= 3, `${name}: crates >= 3`);
      assert.ok(stats.props.pines >= 8, `${name}: pines >= 8`);
      assert.ok(stats.props.house >= 1, `${name}: house >= 1`);
      assert.ok(stats.props["house-blue"] >= 1, `${name}: house-blue >= 1`);

      const completedSites = m.town.sites.map((s) => ({ ...s, parts: ["wall", "roof", "door"] }));
      scene.render({ ...simState, completed: true }, m, {
        playback: {
          event: {
            state: {
              x: m.town.sites.at(-1).at.x,
              y: 4,
              directionName: "E",
              town: { sites: completedSites, lastFailure: null }
            }
          }
        }
      });
      assert.ok(sceneCtx.__cqp3d.meshes < 1500, `${name} done meshes=${sceneCtx.__cqp3d.meshes} < 1500`);
      const siteNodes = capturedScene.children[0].children.filter((n) => n.userData?.siteId);
      assert.equal(siteNodes.length, m.town.sites.length);
      assert.ok(siteNodes.every((n) => n.userData.parts.length === 3));
    }
    assert.deepEqual(sceneWarnings, [], "world-scene must render with zero unknown prop warnings");
  });
}

// Static guard: zero .worldProps reads, zero asset extension literals, zero forbidden terms
{
  const files = [
    "signal-runner-node/town-lessons/lesson-10.js",
    "signal-runner-node/town-lessons/lesson-10-ui.js"
  ];
  const forbiddenTerm = new RegExp(`\\b${"bea"}${"con"}\\b|${"bea"}${"con"}`, "i");
  const forbiddenLegacyCopy = new RegExp(`${"宝"}${"石"}|${"中继"}${"站"}`);
  const sources = await Promise.all(files.map(read));
  check("fixture 7b: static scan ensures zero .worldProps reads, zero asset literals, and zero forbidden terms", () => {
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
        assert.equal(/\.(?:css|html|js|png|jpg|jpeg|svg|webp|gif|woff2)(?:[?#].*)?$/i.test(match[2]), false, `${file} must not contain asset literal ${match[2]}`);
      }
      assert.equal(forbiddenTerm.test(src), false, `${file} must not mention forbidden term`);
      assert.equal(forbiddenLegacyCopy.test(src), false, `${file} must not mention legacy gem/relay copy`);
    }
  });
}

console.log(`lesson-10: ${passed} checks passed.`);
