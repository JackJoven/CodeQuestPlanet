import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";

const root = new URL("../../", import.meta.url);
const read = (path) => readFile(new URL(path, root), "utf8");
const plain = (value) => JSON.parse(JSON.stringify(value));

function makeContext(search = "?lesson=course-05&ver=2.3") {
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
  "signal-runner-node/town-actions/cannon.js",
  "signal-runner-node/python-runtime-core.js",
  "signal-runner-node/navigation-lessons.js",
  "signal-runner-node/navigation-lessons-ui.js",
  "signal-runner-node/course-data.js",
  "signal-runner-node/v16-course-overrides.js",
  "signal-runner-node/early-lessons.js",
  "signal-runner-node/town-lessons/lesson-05.js",
  "signal-runner-node/town-lessons/lesson-05-ui.js",
  "signal-runner-node/town-lessons-v23/lesson-05.js",
  "signal-runner-node/town-lessons-v23/lesson-05-ui.js"
];

for (const file of scripts) {
  vm.runInContext(await read(file), ctx, { filename: file });
}

const E = ctx.CodeQuestEarlyLessons;
const Ev = ctx.CodeQuestEvidence;
const SL = ctx.CodeQuestStructuredLessons;
const WorldRules = ctx.CodeQuestWorldRules;
const TownRules = ctx.CodeQuestTownRules;
const base = ctx.SignalRunnerCourseData.missions[4];
const v23Adapter = SL.getVariant("2.3", 5);

let passed = 0;
function check(name, fn) {
  fn();
  passed += 1;
  console.log(`✓ ${name}`);
}

async function runLesson(p, prepare, options = {}, adapter = v23Adapter) {
  let m = adapter.mission(base, p, options);
  const d = adapter.draft(p, m);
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
check("registerVariant registers 2.3-05.1 without altering default lesson 5 route", () => {
  assert.equal(base.id, "course-05");
  assert.ok(ctx.CodeQuestTownV23Lesson05);
  assert.ok(ctx.CodeQuestTownV23Lesson05UI);
  assert.equal(v23Adapter.revision, "2.3-05.1");
  assert.equal(SL.get(5).revision, "2.3-05.1");
  assert.equal(SL.forRevision("2.3-05.1").revision, "2.3-05.1");

  ctx.location.search = "?lesson=course-05";
  const defaultAdapter = SL.get(5);
  assert.equal(defaultAdapter.revision, "2.2-05.1");
  assert.equal(SL.forRevision("2.2-05.1").revision, "2.2-05.1");

  ctx.location.search = "?lesson=course-05&ver=2.3";
  assert.equal(SL.get(5).revision, "2.3-05.1");
});

// ---------------------------------------------------------------------------
// 1. Diorama 9x8 contracts, 4 zones, blacksmith/supply, bridge, stairs, cannon,
//    stationary balloons & (y, x) swap legality, fingerprints
// ---------------------------------------------------------------------------
const guidedP = E.profile();
const guidedM = v23Adapter.mission(base, guidedP);
const guidedFp = Ev.fingerprint(guidedM);

check("guided + 3 challenges satisfy 9x8 diorama, 4 zones, blacksmith/S1, bridge/stairs, cannon/balloons, (y,x) swap legality & unique fingerprints", () => {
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
    assert.equal(m.early.v18, true, `${name} enables m.early.v18 for structured UI`);
    assert.equal(m.grid.length, 8, `${name} height === 8`);
    assert.ok(m.grid.every((row) => row.length === 9), `${name} width === 9`);
    assert.equal(m.town.diorama, true, `${name} town.diorama === true`);
    assert.equal(m.limit, 22, `${name} limit === 22`);
    assert.deepEqual(plain(m.allowed), ["move", "left", "right", "supply", "aim", "fire"]);

    const flat = m.grid.flatMap((r) => [...r]);
    assert.ok(flat.includes("~"), `${name} contains bay water ~`);
    const walkableCount = flat.filter((t) => ["g", "s", "S"].includes(t)).length;
    assert.ok(walkableCount >= 15, `${name} walkable=${walkableCount} >= 15`);

    const zones = new Set(Object.values(m.town.zones || {}));
    for (const z of ["workshop", "fort", "plaza", "farm"]) {
      assert.equal(zones.has(z), true, `${name} includes zone ${z}`);
    }
    assert.equal(Object.keys(m.town.zones || {}).length, 72, `${name} covers all 9x8 cells with 4 zones`);

    assert.ok((m.terrain.supplies || []).some((s) => s.id === "S1" && s.amount === 6), `${name} has S1 amount 6`);
    assert.ok(Object.keys(m.terrain.heights || {}).length >= 2, `${name} has fort height=1 cells`);
    assert.ok((m.terrain.stairs || []).length >= 1, `${name} has stairs`);

    const propKinds = new Set(m.worldProps.map((prop) => prop.kind));
    for (const k of ["blacksmith", "plank-bridge", "bakery", "stall", "windmill", "farm-plot"]) {
      assert.equal(propKinds.has(k), true, `${name} worldProps contains ${k}`);
    }

    assert.equal(m.town.cannons.length, 1, `${name} has 1 cannon`);
    const c1 = m.town.cannons[0];
    assert.equal(c1.id, "C1");
    assert.equal(c1.range, 10);
    assert.equal(c1.ammo, 6);
    assert.equal(m.terrain.heights[`${c1.at.x},${c1.at.y}`], 1, `${name} C1 stands on fort height=1`);

    assert.equal(m.town.balloons.length, 3, `${name} has 3 stationary balloons`);
    const balloonKeys = new Set(m.town.balloons.map((b) => `${b.path[0].x},${b.path[0].y}`));
    assert.equal(balloonKeys.size, 3);
    for (const b of m.town.balloons) {
      assert.equal(b.stationary, true, `${name} ${b.id} stationary`);
      assert.equal(b.spawnTick, 0, `${name} ${b.id} spawnTick 0`);
      assert.equal(b.path.length, 1, `${name} ${b.id} single path point`);
      const { x, y } = b.path[0];
      assert.notEqual(x, y, `${name} ${b.id} (${x},${y}) satisfies x !== y`);
      assert.ok(y >= 0 && y < 9 && x >= 0 && x < 8, `${name} ${b.id} swapped (${y},${x}) in 9x8 bounds`);
      const swappedTile = m.grid[x][y];
      assert.ok(["g", "s", "S"].includes(swappedTile), `${name} ${b.id} swapped (${y},${x}) is legal floor (${swappedTile})`);
      assert.equal(balloonKeys.has(`${y},${x}`), false, `${name} ${b.id} swapped (${y},${x}) has no balloon`);
      const distSwap = Math.abs(y - c1.at.x) + Math.abs(x - c1.at.y);
      assert.ok(distSwap <= c1.range, `${name} ${b.id} swapped (${y},${x}) within C1.range (${distSwap} <= ${c1.range})`);
      const distReal = Math.abs(x - c1.at.x) + Math.abs(y - c1.at.y);
      assert.ok(distReal <= c1.range, `${name} ${b.id} (${x},${y}) within C1.range (${distReal} <= ${c1.range})`);
    }

    WorldRules.validate({ grid: m.grid, start: m.startOverride, startDir: m.startDir, terrain: m.terrain }, m.terrain);
    assert.equal(TownRules.validate(m.town, m.grid), true);

    if (name !== "guided") {
      const fp = Ev.fingerprint(m);
      assert.equal(seenFps.has(fp), false, `${name} unique fingerprint`);
      seenFps.add(fp);
    }
  }

  // Fingerprint sensitivity vs visual-only invariance
  const mutBalloon = plain(guidedM);
  mutBalloon.town.balloons[0].path[0].x += 1;
  assert.notEqual(Ev.fingerprint(mutBalloon), guidedFp);

  const mutCannon = plain(guidedM);
  mutCannon.town.cannons[0].range = 8;
  assert.notEqual(Ev.fingerprint(mutCannon), guidedFp);

  const mutVisual = plain(guidedM);
  mutVisual.town.zones["0,0"] = "fort";
  assert.equal(Ev.fingerprint(mutVisual), guidedFp);
});

// ---------------------------------------------------------------------------
// 2. Reference runs: guided + 3 challenge variants => mastered === true
// ---------------------------------------------------------------------------
{
  const p = E.profile();
  const g = await runLesson(p, (d, m) => v23Adapter.reference(m, p));
  check("guided reference collects S1, crosses bridge/stairs, pops 3 balloons & advances guidedComplete", () => {
    assert.equal(g.execution.error, null);
    assert.equal(g.attempt.worldSuccess, true);
    assert.equal(g.attempt.conceptSuccess, true);
    assert.equal(g.attempt.success, true, g.attempt.failure);
    assert.equal(g.attempt.supplyCollected, true);
    assert.equal(g.attempt.poppedCount, 3);
    assert.equal(g.attempt.missCount, 0);
    assert.equal(p.completed, true);
    assert.equal(p.guidedComplete, true);
    assert.equal(p.mastered, false);
  });

  p.phase = "challenge";
  p.variant = 0;
  const c0 = await runLesson(p, (d, m) => v23Adapter.reference(m, p));
  check("challenge variant 0 passes independently after guided and sets mastered === true", () => {
    assert.equal(c0.execution.error, null);
    assert.equal(c0.attempt.worldSuccess, true);
    assert.equal(c0.attempt.success, true, c0.attempt.failure);
    assert.equal(c0.attempt.poppedCount, 3);
    assert.notEqual(c0.attempt.fingerprint, g.attempt.fingerprint);
    assert.equal(p.mastered, true);
  });

  for (const variant of [1, 2]) {
    const vp = E.profile();
    v23Adapter.mission(base, vp);
    vp.phase = "challenge";
    vp.variant = variant;
    const cv = await runLesson(vp, (d, m) => v23Adapter.reference(m, vp));
    check(`challenge variant ${variant} reference passes cleanly in Skulpt`, () => {
      assert.equal(cv.execution.error, null);
      assert.equal(cv.attempt.worldSuccess, true);
      assert.equal(cv.attempt.conceptSuccess, true);
      assert.equal(cv.attempt.success, true, cv.attempt.failure);
      assert.equal(cv.attempt.poppedCount, 3);
    });
  }

  check("draft(p) without mission m matches draft(p, m) after reference() on guided and challenge 0/1/2", () => {
    for (const [phase, variant] of [["guided", 0], ["challenge", 0], ["challenge", 1], ["challenge", 2]]) {
      const dp = E.profile();
      dp.phase = phase;
      dp.variant = variant;
      const dm = v23Adapter.mission(base, dp);
      v23Adapter.reference(dm, dp);
      const withoutM = v23Adapter.draft(dp);
      const withM = v23Adapter.draft(dp, dm);
      assert.equal(withoutM.commands.length, dm.solution.length, `${phase}-${variant} draft(p) commands length`);
      assert.deepEqual(plain(withoutM.commands), plain(withM.commands), `${phase}-${variant} draft(p) equals draft(p, m)`);
      assert.ok(v23Adapter.source(dm, withoutM).includes("activate_supply()"));
    }
  });

  const twoArgP = E.profile();
  const twoArgM = v23Adapter.mission(base, twoArgP);
  v23Adapter.reference(twoArgM, twoArgP);
  const twoArgExec = await v23Adapter.compile(twoArgM, plain(v23Adapter.draft(twoArgP)));
  const twoArgAttempt = v23Adapter.assess(twoArgM, plain(v23Adapter.draft(twoArgP)), twoArgExec, false);
  check("two-arg compile(m, d) defaults Sk = root.Sk without missing runner error", () => {
    assert.ok(ctx.Sk);
    assert.equal(twoArgExec.error, null);
    assert.equal(twoArgAttempt.worldSuccess, true);
    assert.equal(twoArgAttempt.conceptSuccess, true);
    assert.equal(twoArgAttempt.poppedCount, 3);
  });
}

// ---------------------------------------------------------------------------
// 3. Alternative valid path & firing order
// ---------------------------------------------------------------------------
{
  const pAlt = E.profile();
  const altRes = await runLesson(pAlt, (d) => {
    // Same guided map, step onto (7,0) on fort instead of (6,1) and fire in reverse B3 -> B2 -> B1
    d.commands = [
      { id: 1, action: "move" },
      { id: 2, action: "supply" },
      { id: 3, action: "move" },
      { id: 4, action: "move" },
      { id: 5, action: "move" },
      { id: 6, action: "move" },
      { id: 7, action: "left" },
      { id: 8, action: "move" },
      { id: 9, action: "right" },
      { id: 10, action: "move" },
      { id: 11, action: "aim", x: 6, y: 4 },
      { id: 12, action: "fire" },
      { id: 13, action: "aim", x: 3, y: 6 },
      { id: 14, action: "fire" },
      { id: 15, action: "aim", x: 2, y: 5 },
      { id: 16, action: "fire" }
    ];
  });
  check("alternative adjacent fort tile (7,0) & reverse target order pass", () => {
    assert.equal(altRes.execution.error, null);
    assert.equal(altRes.attempt.worldSuccess, true);
    assert.equal(altRes.attempt.success, true, altRes.attempt.failure);
    assert.equal(altRes.attempt.poppedCount, 3);
  });
}

// ---------------------------------------------------------------------------
// 4. Misconceptions (real Skulpt execution)
// ---------------------------------------------------------------------------
{
  // 4a. Swapped coordinates (y, x) genuinely fires & misses (hit: false) in Skulpt
  const pSwap = E.profile();
  const swapRes = await runLesson(pSwap, (d) => {
    d.commands = [
      { id: 1, action: "move" },
      { id: 2, action: "supply" },
      { id: 3, action: "move" },
      { id: 4, action: "move" },
      { id: 5, action: "move" },
      { id: 6, action: "move" },
      { id: 7, action: "aim", x: 5, y: 2 }, // swapped B1 (2,5) -> (5,2)
      { id: 8, action: "fire" },
      { id: 9, action: "aim", x: 6, y: 3 }, // swapped B2 (3,6) -> (6,3)
      { id: 10, action: "fire" },
      { id: 11, action: "aim", x: 4, y: 6 }, // swapped B3 (6,4) -> (4,6)
      { id: 12, action: "fire" }
    ];
  });
  check("misconception 4a: swapped (y, x) aims at legal empty floor in Skulpt and misses (hit: false)", () => {
    assert.equal(swapRes.execution.error, null);
    const fireEvents = swapRes.execution.events.filter((e) => e.type === "town-fire");
    assert.equal(fireEvents.length, 3);
    assert.ok(fireEvents.every((e) => e.hit === false && !e.failure));
    assert.equal(swapRes.attempt.worldSuccess, false);
    assert.equal(swapRes.attempt.conceptSuccess, false);
    assert.equal(swapRes.attempt.success, false);
    assert.equal(swapRes.attempt.poppedCount, 0);
    assert.equal(swapRes.attempt.missCount, 3);
    assert.match(swapRes.attempt.failure, /写反/);
  });

  // 4b. Calling fire() before reaching C1 adjacent tile fails in Skulpt with no-adjacent-cannon
  const pNotAdj = E.profile();
  const notAdjRes = await runLesson(pNotAdj, (d) => {
    d.commands = [
      { id: 1, action: "move" },
      { id: 2, action: "supply" },
      { id: 3, action: "aim", x: 2, y: 5 },
      { id: 4, action: "fire" }
    ];
  });
  check("misconception 4b: fire() while away from C1 fails in Skulpt with no-adjacent-cannon", () => {
    assert.ok(notAdjRes.execution.error);
    const fireEvt = notAdjRes.execution.events.find((e) => e.type === "town-fire");
    assert.equal(fireEvt.failure, "no-adjacent-cannon");
    assert.equal(notAdjRes.execution.finalState.town.lastFailure.failure, "no-adjacent-cannon");
    assert.equal(notAdjRes.attempt.worldSuccess, false);
    assert.equal(notAdjRes.attempt.success, false);
    assert.equal(notAdjRes.attempt.errorCode, "no-adjacent-cannon");
  });

  // 4b-ii. Direct fire() from start S (without aim) also hits no-adjacent-cannon first
  const pDirectFire = E.profile();
  const directFireRes = await runLesson(pDirectFire, (d) => {
    d.commands = [{ id: 1, action: "fire" }];
  });
  check("misconception 4b-ii: direct fire() at start S fails with no-adjacent-cannon", () => {
    assert.ok(directFireRes.execution.error);
    assert.equal(directFireRes.attempt.errorCode, "no-adjacent-cannon");
  });

  // 4c. Skipping blacksmith activate_supply() -> worldSuccess true, conceptSuccess false with exact copy
  const pNoSupply = E.profile();
  const noSupplyRes = await runLesson(pNoSupply, (d) => {
    d.commands = [
      { id: 1, action: "move" },
      { id: 2, action: "move" },
      { id: 3, action: "move" },
      { id: 4, action: "move" },
      { id: 5, action: "move" },
      { id: 6, action: "aim", x: 2, y: 5 },
      { id: 7, action: "fire" },
      { id: 8, action: "aim", x: 3, y: 6 },
      { id: 9, action: "fire" },
      { id: 10, action: "aim", x: 6, y: 4 },
      { id: 11, action: "fire" }
    ];
  });
  check("misconception 4c: skipping blacksmith activate_supply() sets worldSuccess=true, conceptSuccess=false with exact message", () => {
    assert.equal(noSupplyRes.execution.error, null);
    assert.equal(noSupplyRes.attempt.worldSuccess, true);
    assert.equal(noSupplyRes.attempt.conceptSuccess, false);
    assert.equal(noSupplyRes.attempt.success, false);
    assert.equal(noSupplyRes.attempt.supplyCollected, false);
    assert.equal(
      noSupplyRes.attempt.failure,
      "别忘了先到冒烟铁匠铺补给台运行 activate_supply() 领取炮弹！"
    );
  });

  // 4d. Popping only 2 of 3 balloons
  const pPartial = E.profile();
  const partialRes = await runLesson(pPartial, (d) => {
    d.commands = [
      { id: 1, action: "move" },
      { id: 2, action: "supply" },
      { id: 3, action: "move" },
      { id: 4, action: "move" },
      { id: 5, action: "move" },
      { id: 6, action: "move" },
      { id: 7, action: "aim", x: 2, y: 5 },
      { id: 8, action: "fire" },
      { id: 9, action: "aim", x: 3, y: 6 },
      { id: 10, action: "fire" }
    ];
  });
  check("misconception 4d: popping only 2 of 3 balloons fails cleanly", () => {
    assert.equal(partialRes.execution.error, null);
    assert.equal(partialRes.attempt.worldSuccess, false);
    assert.equal(partialRes.attempt.success, false);
    assert.equal(partialRes.attempt.poppedCount, 2);
    assert.match(partialRes.attempt.failure, /2\/3/);
  });

  // 4e. Calling fire() beside C1 without aim(x,y) -> no-aim
  const pNoAim = E.profile();
  const noAimRes = await runLesson(pNoAim, (d) => {
    d.commands = [
      { id: 1, action: "move" },
      { id: 2, action: "supply" },
      { id: 3, action: "move" },
      { id: 4, action: "move" },
      { id: 5, action: "move" },
      { id: 6, action: "move" },
      { id: 7, action: "fire" }
    ];
  });
  check("misconception 4e: fire() at C1 without aim(x, y) fails in Skulpt with no-aim", () => {
    assert.ok(noAimRes.execution.error);
    assert.equal(noAimRes.attempt.errorCode, "no-aim");
    assert.match(noAimRes.attempt.failure, /aim\(x, y\)/);
  });
}

// ---------------------------------------------------------------------------
// 5. Card editing (aim-x / aim-y / select / undo / limit 22 / incomplete source)
// ---------------------------------------------------------------------------
check("edit() handles aim-x / aim-y fields, select-replace, undo, limit=22, and source() validates empty coords", () => {
  const p = E.profile();
  const m = v23Adapter.mission(base, p);
  assert.throws(() => v23Adapter.source(m, v23Adapter.draft(p, m)), /主程序/);

  assert.equal(v23Adapter.edit(m, p, { action: "add", value: "aim" }).reset, true);
  let d = v23Adapter.draft(p, m);
  assert.equal(d.commands.length, 1);
  assert.equal(d.commands[0].x, "");
  assert.equal(d.commands[0].y, "");
  assert.throws(() => v23Adapter.source(m, d), /还没选好 x、y 整数坐标/);
  assert.match(v23Adapter.describeProgram(m, d, true).source, /aim\(\?, \?\)/);

  assert.equal(v23Adapter.edit(m, p, { field: `aim-x:${d.commands[0].id}`, value: "9" }).reset, false);
  assert.equal(v23Adapter.edit(m, p, { field: `aim-y:${d.commands[0].id}`, value: "8" }).reset, false);
  assert.equal(v23Adapter.edit(m, p, { field: `aim-x:${d.commands[0].id}`, value: "2" }).reset, true);
  assert.equal(v23Adapter.edit(m, p, { field: `aim-y:${d.commands[0].id}`, value: "5" }).reset, true);
  assert.equal(v23Adapter.source(m, v23Adapter.draft(p, m)), "aim(2, 5)");

  // Select + replace
  const aimId = d.commands[0].id;
  assert.equal(v23Adapter.edit(m, p, { action: "select", value: aimId }).reset, false);
  assert.equal(v23Adapter.edit(m, p, { action: "add", value: "supply" }).reset, true);
  assert.equal(v23Adapter.draft(p, m).commands[0].action, "supply");

  // Undo restores aim(2, 5)
  assert.equal(v23Adapter.edit(m, p, { action: "undo" }).reset, true);
  assert.equal(v23Adapter.source(m, v23Adapter.draft(p, m)), "aim(2, 5)");

  // Fill up to limit = 22
  while (v23Adapter.draft(p, m).commands.length < 22) {
    assert.equal(v23Adapter.edit(m, p, { action: "add", value: "move" }).reset, true);
  }
  const over = v23Adapter.edit(m, p, { action: "add", value: "fire" });
  assert.equal(over.reset, false);
  assert.match(over.notice, /22/);
});

// ---------------------------------------------------------------------------
// 6. Strong-hint isolation & reload persistence
// ---------------------------------------------------------------------------
{
  const p = E.profile();
  const mG = v23Adapter.mission(base, p);
  p.assisted = true;
  Ev.expose(p, mG, 3, true);
  await runLesson(p, (d, m) => v23Adapter.reference(m, p));
  assert.equal(p.guidedComplete, true);
  assert.equal(p.mastered, false);

  p.phase = "challenge";
  p.variant = 0;
  const mC0 = v23Adapter.mission(base, p);
  p.assisted = true;
  Ev.expose(p, mC0, 3, true);
  await runLesson(p, (d, m) => v23Adapter.reference(m, p));
  assert.equal(p.mastered, false, "assisted challenge must not grant mastery");

  // Switch away and back preserves assisted state
  p.phase = "guided";
  v23Adapter.mission(base, p);
  p.phase = "challenge";
  p.variant = 0;
  v23Adapter.mission(base, p);
  assert.equal(p.assisted, true, "re-entering exposed variant 0 preserves assisted=true");
  await runLesson(p, (d, m) => v23Adapter.reference(m, p));
  assert.equal(p.mastered, false);

  // Switch to unexposed variant 2 -> independent pass -> mastered === true
  p.phase = "challenge";
  p.variant = 2;
  const mC2 = v23Adapter.mission(base, p);
  assert.equal(p.assisted, false);
  await runLesson(p, (d, m) => v23Adapter.reference(m, p));
  assert.equal(p.mastered, true);

  const reloaded = E.profile(JSON.parse(JSON.stringify(p)));
  v23Adapter.reconcile(reloaded);
  const reloadedM = v23Adapter.mission(base, reloaded);
  check("strong-help isolation & JSON reload persistence restore mastery, attempts & aim drafts", () => {
    assert.equal(reloaded.contentRevision, "2.3-05.1");
    assert.equal(reloaded.mastered, true);
    assert.ok(reloaded.attempts.length >= 3);
    assert.ok(reloaded.attempts.every((a) => Array.isArray(a.trace) && a.trace.length === 0));
    assert.ok(Object.keys(reloaded.townDrafts || {}).length >= 3);
    assert.equal(reloadedM.early.key, mC2.early.key);
    const savedAim = v23Adapter.draft(reloaded, reloadedM).commands.find((c) => c.action === "aim");
    assert.equal(typeof savedAim.x, "number");
    assert.equal(typeof savedAim.y, "number");
  });
}

// v2.2 regression check in same context (no ?ver=)
{
  ctx.location.search = "";
  const v22Adapter = SL.get(5);
  const p22 = E.profile();
  const r22 = await runLesson(p22, (d, m) => v22Adapter.reference(m, p22), {}, v22Adapter);
  check("v2.2 default lesson 05 runs unaffected when ?ver= is absent", () => {
    assert.equal(v22Adapter.revision, "2.2-05.1");
    assert.equal(r22.attempt.worldSuccess, true);
    assert.equal(r22.attempt.success, true);
  });
  ctx.location.search = "?lesson=course-05&ver=2.3";
}

// ---------------------------------------------------------------------------
// 7. UI builder, map axes/markers, XSS escape, & #programList guard
// ---------------------------------------------------------------------------
check("UI builder/render/map emit aim selects, 0..8 / 0..7 axis ticks, harbor markers, XSS escape & #programList stopPropagation guard", () => {
  const listeners = {};
  const listEl = {
    dataset: {},
    addEventListener(type, fn) { listeners[type] = fn; }
  };
  const appendedStyles = [];
  ctx.document = {
    head: { appendChild(el) { appendedStyles.push(el); } },
    getElementById(id) {
      if (id === "town-v23-lesson-05-style") return appendedStyles[0] || null;
      if (id === "programList") return listEl;
      return null;
    },
    createElement(tag) {
      return { tagName: tag.toUpperCase(), id: "", textContent: "" };
    }
  };

  const p = E.profile();
  const m = v23Adapter.mission(base, p);
  v23Adapter.reference(m, p);
  const view = v23Adapter.builder(m, p, {
    running: false,
    notice: "提示<script>alert(1)</script>",
    playback: {
      event: {
        line: 8,
        programStep: "command-7",
        message: "第 8 行 aim(2, 5)：炮台 C1 锁定目标。",
        state: {
          x: 6,
          y: 1,
          directionName: "E",
          suppliesUsed: ["S1"],
          town: {
            cannons: [{ id: "C1", at: { x: 7, y: 1 }, range: 10, ammo: 5, aim: { x: 2, y: 5 } }],
            balloons: [
              { id: "B1", stationary: true, path: [{ x: 2, y: 5 }], status: "popped" },
              { id: "B2", stationary: true, path: [{ x: 3, y: 6 }], status: "active" },
              { id: "B3", stationary: true, path: [{ x: 6, y: 4 }], status: "active" }
            ],
            lastFailure: null
          }
        }
      }
    }
  });

  assert.equal(view.hideFunctionTab, true);
  assert.equal(view.count, 12);
  assert.match(view.palette, /去铁匠台领炮弹 activate_supply\(\)/);
  assert.match(view.list, /town-aim-controls/);
  assert.match(view.list, /data-lesson-field="aim-x:/);
  assert.match(view.list, /data-lesson-field="aim-y:/);
  assert.match(view.feedback, /铁匠领弹 ✓/);
  assert.match(view.feedback, /&lt;script&gt;alert\(1\)&lt;\/script&gt;/);

  // Verify #programList stopPropagation guard on .town-aim-controls
  assert.equal(listEl.dataset.v23Lesson05Guard, "1");
  let stopped = false;
  listeners.click({
    target: { closest: (sel) => (sel === ".town-aim-controls" ? {} : null) },
    stopPropagation() { stopped = true; }
  });
  assert.equal(stopped, true, ".town-aim-controls click must stopPropagation");

  let propagated = true;
  listeners.click({
    target: { closest: (sel) => (sel === ".town-aim-controls" || sel === "[data-lesson-action]" ? {} : null) },
    stopPropagation() { propagated = false; }
  });
  assert.equal(propagated, true, "explicit [data-lesson-action] click must propagate");

  const html = v23Adapter.render(m, p, {
    storage: "已自动保存",
    running: false,
    state: {
      x: 6,
      y: 1,
      dir: "E",
      suppliesUsed: ["S1"],
      town: m.town
    }
  });
  for (const cls of [
    "early-heading", "early-phases", "early-goal", "foundation-rule",
    "parameter-support", "early-help-details", "parameter-code",
    "parameter-overview", "early-mastery"
  ]) {
    assert.ok(html.includes(cls), `render() contains ${cls}`);
  }
  assert.equal(html.includes("structured-program-overview"), false);
  for (const marker of ["铁", "弹", "桥", "阶", "C1", "B1", "B2", "B3"]) {
    assert.ok(html.includes(marker), `map contains marker ${marker}`);
  }
  for (let tick = 0; tick <= 8; tick += 1) {
    assert.ok(html.includes(`>${tick}</text>`), `map shows axis tick ${tick}`);
  }
});

// ---------------------------------------------------------------------------
// 8. Static scan (forbidden .worldProps reads, asset extensions, beacon copy)
// ---------------------------------------------------------------------------
{
  const files = [
    "signal-runner-node/town-lessons-v23/lesson-05.js",
    "signal-runner-node/town-lessons-v23/lesson-05-ui.js"
  ];
  const sources = await Promise.all(files.map(read));
  check("lesson-05 and lesson-05-ui satisfy static scan rules (no .worldProps read, no asset literals, no beacon)", () => {
    sources.forEach((src, i) => {
      assert.equal(/\.\s*worldProps\b/.test(src), false, `${files[i]} must not read .worldProps`);
      assert.equal(/\bbeacon\b/i.test(src), false, `${files[i]} must not mention beacon`);
      assert.equal(/宝石|中继站/.test(src), false, `${files[i]} must not contain gem/relay copy`);
      for (const match of src.matchAll(/(["'])([^"'\n]+)\1/g)) {
        const literal = match[2];
        assert.equal(
          /\.(?:css|html|js|png|jpg|jpeg|svg|webp|gif)(?:[?#].*)?$/i.test(literal),
          false,
          `${files[i]} must not contain quoted asset literal: ${literal}`
        );
      }
    });
  });
}

// ---------------------------------------------------------------------------
// 9. Full 3D world-scene.js diorama render check (< 1500 meshes, 0 warnings)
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
      this.position = Vec3();
      this.rotation = { x: 0, y: 0, z: 0, set(x, y, z) { this.x = x; this.y = y; this.z = z; } };
      this.scale = Vec3(1, 1, 1);
      this.children = [];
      this.visible = true;
      this.userData = {};
    }
    add(...items) {
      for (const item of items) if (item) this.children.push(item);
      return this;
    }
    remove(item) {
      const idx = this.children.indexOf(item);
      if (idx >= 0) this.children.splice(idx, 1);
    }
    clear() {
      this.children = [];
      return this;
    }
    traverse(fn) {
      fn(this);
      for (const c of this.children) if (c && typeof c.traverse === "function") c.traverse(fn);
    }
    lookAt() {}
    updateMatrixWorld() {}
  }
  class MockGeo {
    constructor() { this.attributes = {}; }
    dispose() {}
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
    fillText() {},
    save() {},
    restore() {},
    translate() {},
    rotate() {},
    scale() {},
    setLineDash() {},
    clearRect() {}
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
    "signal-runner-node/world-props/bakery.js",
    "signal-runner-node/world-props/plank-bridge.js",
    "signal-runner-node/world-props/farm-plot.js",
    "signal-runner-node/world-props/cannon-live.js",
    "signal-runner-node/world-props/balloon.js",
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

  check("world-scene.js renders guided + 3 challenge dioramas (< 1500 meshes, blacksmith/bridge/cannon-live/balloon present, 0 warnings)", () => {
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
      assert.ok(sceneCtx.__cqp3d.meshes > 0 && sceneCtx.__cqp3d.meshes < 1500, `${name} initial meshes=${sceneCtx.__cqp3d.meshes}`);
      assert.equal(sceneCtx.__cqp3d.props["blacksmith"], 1, `${name} blacksmith rendered`);
      assert.ok((sceneCtx.__cqp3d.props["plank-bridge"] || 0) >= 1, `${name} plank-bridge rendered`);
      assert.equal(sceneCtx.__cqp3d.props["cannon-live"], 1, `${name} cannon-live rendered`);
      assert.equal(sceneCtx.__cqp3d.props["balloon"], 3, `${name} 3 balloons rendered`);

      const poppedBalloons = m.town.balloons.map((b, i) => ({
        ...b,
        status: "popped",
        poppedAtTick: 8 + i * 2
      }));
      scene.render(simState, m, {
        pythonState: {
          x: m.startOverride.x,
          y: m.startOverride.y,
          directionName: m.startDir,
          suppliesUsed: ["S1"],
          town: {
            ...m.town,
            cannons: [{ ...m.town.cannons[0], ammo: 3, aim: { x: m.town.balloons[2].path[0].x, y: m.town.balloons[2].path[0].y } }],
            balloons: poppedBalloons,
            lastFailure: null
          }
        }
      });
      assert.ok(sceneCtx.__cqp3d.meshes > 0 && sceneCtx.__cqp3d.meshes < 1500, `${name} completed meshes=${sceneCtx.__cqp3d.meshes}`);
    }
    assert.equal(warnings.length, 0, `unexpected prop warnings: ${warnings.join("; ")}`);
  });
}

console.log(`v23-lesson-05: ${passed} checks passed.`);
