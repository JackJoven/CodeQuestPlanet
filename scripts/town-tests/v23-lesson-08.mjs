import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import vm from "node:vm";

const root = new URL("../../", import.meta.url);
const read = (path) => readFile(new URL(path, root), "utf8");
const plain = (value) => JSON.parse(JSON.stringify(value));

function makeContext(search = "?lesson=course-08&ver=2.3") {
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

const baseScripts = [
  "signal-runner-node/vendor/skulpt-1.2.0.min.js",
  "signal-runner-node/world-rules.js",
  "signal-runner-node/learning-evidence.js",
  "signal-runner-node/structured-lessons.js",
  "signal-runner-node/town-rules.js",
  "signal-runner-node/town-actions/registry.js",
  "signal-runner-node/town-actions/cannon.js",
  "signal-runner-node/python-runtime-core.js",
  "signal-runner-node/progressive-lessons.js",
  "signal-runner-node/progressive-lessons-ui.js",
  "signal-runner-node/course-data.js",
  "signal-runner-node/v16-course-overrides.js",
  "signal-runner-node/early-lessons.js",
  "signal-runner-node/town-lessons/lesson-08.js",
  "signal-runner-node/town-lessons/lesson-08-ui.js",
  "signal-runner-node/town-lessons-v23/lesson-08.js",
  "signal-runner-node/town-lessons-v23/lesson-08-ui.js"
];

const ctx = makeContext("?lesson=course-08&ver=2.3");
for (const file of baseScripts) {
  vm.runInContext(await read(file), ctx, { filename: file });
}

const E = ctx.CodeQuestEarlyLessons;
const Ev = ctx.CodeQuestEvidence;
const SL = ctx.CodeQuestStructuredLessons;
const WorldRules = ctx.CodeQuestWorldRules;
const TownRules = ctx.CodeQuestTownRules;
const v23Adapter = SL.getVariant("2.3", 8);
const base = ctx.SignalRunnerCourseData.missions[7];

let passed = 0;
function check(name, fn) {
  fn();
  passed += 1;
  console.log(`✓ ${name}`);
}

async function checkAsync(name, fn) {
  await fn();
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

function setCommands(p, m, cmds) {
  const d = v23Adapter.draft(p, m);
  d.commands = cmds.map((item, idx) => (
    typeof item === "string"
      ? { id: idx + 1, action: item }
      : { id: idx + 1, action: item.action, x: item.x, y: item.y }
  ));
  d.nextId = d.commands.length + 1;
  d.selected = null;
  p.townDrafts[m.early.key] = d;
}

// ---------------------------------------------------------------------------
// 0. Variant registration & v2.2 default route isolation
// ---------------------------------------------------------------------------
check("registerVariant registers 2.3-08.1 without altering default 2.2-08.1 route", () => {
  assert.equal(base.id, "course-08");
  assert.ok(ctx.CodeQuestTownLesson08);
  assert.ok(ctx.CodeQuestTownV23Lesson08);
  assert.ok(ctx.CodeQuestTownV23Lesson08UI);
  assert.equal(ctx.CodeQuestTownLesson08.revision, "2.2-08.1");
  assert.equal(ctx.CodeQuestTownV23Lesson08.revision, "2.3-08.1");
  assert.equal(v23Adapter.revision, "2.3-08.1");

  assert.equal(SL.get(8).revision, "2.3-08.1");
  assert.equal(SL.forRevision("2.3-08.1").revision, "2.3-08.1");
  assert.equal(SL.forRevision("2.2-08.1").revision, "2.2-08.1");

  // Without ?ver= falls back to default Lesson 8 ("2.2-08.1"), not v2.3
  ctx.location.search = "?lesson=course-08";
  assert.equal(SL.get(8).revision, "2.2-08.1");

  // Restore ?ver=2.3
  ctx.location.search = "?lesson=course-08&ver=2.3";
  assert.equal(SL.get(8).revision, "2.3-08.1");
});

await checkAsync("default 2.2-08.1 Lesson 8 without ?ver=2.3 still runs and solves cleanly", async () => {
  const defCtx = makeContext("?lesson=course-08");
  for (const file of baseScripts) {
    vm.runInContext(await read(file), defCtx, { filename: file });
  }
  const defSL = defCtx.CodeQuestStructuredLessons;
  const defAdapter = defSL.get(8);
  assert.equal(defAdapter.revision, "2.2-08.1");
  const defBase = defCtx.SignalRunnerCourseData.missions[7];
  const p = defCtx.CodeQuestEarlyLessons.profile();
  let m = defAdapter.mission(defBase, p);
  const failed = await defAdapter.compile(m, plain(defAdapter.draft(p)), defCtx.Sk);
  const failedAttempt = defAdapter.assess(m, plain(defAdapter.draft(p)), failed, false);
  defAdapter.record(p, failedAttempt);
  defAdapter.reference(m, p);
  m = defAdapter.mission(defBase, p);
  const fixed = await defAdapter.compile(m, plain(defAdapter.draft(p)), defCtx.Sk);
  const fixedAttempt = defAdapter.assess(m, plain(defAdapter.draft(p)), fixed, false);
  assert.equal(fixedAttempt.success, true, fixedAttempt.failure);
});

// ---------------------------------------------------------------------------
// 1. 4 diorama scenarios: 9x8, 4 zones, bridge, stairs, cliff, cannon, balloon, shop-live, fingerprints
// ---------------------------------------------------------------------------
const guidedP = E.profile();
const guidedM = v23Adapter.mission(base, guidedP);
const guidedFp = Ev.fingerprint(guidedM);

check("guided + 3 challenge scenarios satisfy 9x8, 4-zone, bridge, stair, cannon, stationary balloon & fingerprint rules", () => {
  const scenarios = [
    { name: "guided", mode: "guided", variant: 0, m: guidedM },
    ...[0, 1, 2].map((variant) => {
      const p = E.profile();
      v23Adapter.mission(base, p);
      p.phase = "challenge";
      p.variant = variant;
      return { name: `challenge-${variant}`, mode: "challenge", variant, m: v23Adapter.mission(base, p) };
    })
  ];

  const startDirs = new Set();
  const seenFps = new Set();

  for (const { name, m } of scenarios) {
    assert.equal(m.grid.length, 8, `${name} grid height 8`);
    assert.equal(m.grid[0].length, 9, `${name} grid width 9`);
    assert.ok(m.grid.every((row) => row.length === 9), `${name} rectangular 9x8`);

    const flatTiles = m.grid.flatMap((r) => [...r]);
    assert.ok(flatTiles.includes("~"), `${name} includes ~ river water`);
    const walkableCount = flatTiles.filter((t) => !["_", " ", "~", "#"].includes(t)).length;
    assert.ok(walkableCount >= 15, `${name} walkable count ${walkableCount} >= 15`);

    startDirs.add(m.startDir);
    assert.equal(m.town.diorama, true, `${name} diorama=true`);
    assert.equal(m.town.collectibleKind, "bread", `${name} collectibleKind=bread`);
    assert.equal(m.required, 2, `${name} required=2`);
    assert.equal(m.targetPositions.length, 2, `${name} 2 bread spots`);

    // 4 zones covering all 72 cells
    assert.equal(Object.keys(m.town.zones || {}).length, 72, `${name} zones cover all 72 cells`);
    const zoneSet = new Set(Object.values(m.town.zones || {}));
    for (const z of ["farm", "workshop", "fort", "plaza"]) {
      assert.equal(zoneSet.has(z), true, `${name} includes zone ${z}`);
    }

    // Heights, stairs, and un-staired cliff edge
    const heights = m.terrain.heights || {};
    assert.ok(Object.keys(heights).length >= 2, `${name} has raised height cells`);
    assert.ok((m.terrain.stairs || []).length >= 2, `${name} has stair connectors`);

    // Cannon C1 on h=1, stationary B1 with x !== y and legal swapped (y, x)
    assert.equal(m.town.cannons.length, 1, `${name} has cannon C1`);
    const c1 = m.town.cannons[0];
    assert.equal(c1.id, "C1");
    assert.equal(heights[`${c1.at.x},${c1.at.y}`], 1, `${name} C1 stands on h=1 fort`);
    assert.equal(m.town.balloons.length, 1, `${name} has balloon B1`);
    const b1 = m.town.balloons[0];
    assert.equal(b1.id, "B1");
    assert.equal(b1.stationary, true, `${name} B1 is stationary`);
    assert.equal(b1.path.length, 1, `${name} B1 path length 1`);
    const bp = b1.path[0];
    assert.notEqual(bp.x, bp.y, `${name} B1 x !== y (${bp.x}, ${bp.y})`);
    assert.ok(bp.y >= 0 && bp.y < 9 && bp.x >= 0 && bp.x < 8, `${name} swapped (${bp.y}, ${bp.x}) in bounds`);
    const swapTile = m.grid[bp.x][bp.y];
    assert.ok(["g", "s", "S"].includes(swapTile), `${name} swapped (${bp.y},${bp.x}) is legal floor, got '${swapTile}'`);
    assert.ok(Math.abs(bp.y - c1.at.x) + Math.abs(bp.x - c1.at.y) <= c1.range, `${name} swapped target within C1 range`);

    // Switch SW1 + Gate G1 sealing goalPad R
    assert.ok((m.terrain.switches || []).some((s) => s.id === "SW1"), `${name} has switch SW1`);
    assert.ok((m.terrain.gates || []).some((g) => g.id === "G1" && g.switchId === "SW1"), `${name} has gate G1`);

    // WorldProps: plank-bridge, bakery, farm-plot, windmill, watch-tower, blacksmith, castle, shop-live (stocked false/unset)
    const kinds = new Set(m.worldProps.map((prop) => prop.kind));
    for (const k of ["plank-bridge", "windmill", "farm-plot", "bakery", "blacksmith", "watch-tower", "castle", "shop-live"]) {
      assert.equal(kinds.has(k), true, `${name} worldProps includes ${k}`);
    }
    const shopProp = m.worldProps.find((prop) => prop.kind === "shop-live");
    assert.equal(Boolean(shopProp.stocked), false, `${name} shop-live starts unstocked`);
    const windmillProp = m.worldProps.find((prop) => prop.kind === "windmill");
    assert.equal(windmillProp.spinOnComplete, true, `${name} windmill spinOnComplete=true`);

    WorldRules.validate({ grid: m.grid, start: m.startOverride, startDir: m.startDir, terrain: m.terrain }, m.terrain);
    assert.equal(TownRules.validate(m.town, m.grid), true, `${name} TownRules valid`);

    const fp = Ev.fingerprint(m);
    assert.equal(seenFps.has(fp), false, `${name} fingerprint must be unique`);
    seenFps.add(fp);
  }

  assert.equal(startDirs.size, 4, "all 4 scenarios have distinct startDir (E/N/W/S)");

  // Visual-only mutation preserves fingerprint; semantic mutations alter fingerprint
  const mutVisual = plain(guidedM);
  mutVisual.worldProps.push({ kind: "pine", at: { x: 0, y: 0 } });
  mutVisual.town.zones["0,0"] = "plaza";
  assert.equal(Ev.fingerprint(mutVisual), guidedFp, "visual-only change keeps fingerprint stable");

  const mutTarget = plain(guidedM);
  mutTarget.targetPositions[0].x += 1;
  assert.notEqual(Ev.fingerprint(mutTarget), guidedFp, "changing targetPositions changes fingerprint");

  const mutBalloon = plain(guidedM);
  mutBalloon.town.balloons[0].path[0].x += 1;
  assert.notEqual(Ev.fingerprint(mutBalloon), guidedFp, "changing B1 position changes fingerprint");
});

// ---------------------------------------------------------------------------
// 2. Guided workflow: faulty starter prefilled -> run first -> repair succeeds
// ---------------------------------------------------------------------------
await checkAsync("guided skips running faulty starter first -> worldSuccess passes but conceptSuccess blocked", async () => {
  const skipP = E.profile();
  const skipRes = await runLesson(skipP, (d, m) => {
    setCommands(skipP, m, ctx.CodeQuestTownV23Lesson08.authorCommands("guided", 0));
  });
  assert.equal(skipRes.attempt.worldSuccess, true);
  assert.equal(skipRes.attempt.observed, false);
  assert.equal(skipRes.attempt.conceptSuccess, false);
  assert.equal(skipRes.attempt.success, false);
  assert.match(skipRes.attempt.failure, /先点击.*运行|故障方案/);
});

const masteryProfile = E.profile();

await checkAsync("guided faulty starter fails with missing-goods + missed aim, sets debugRuns & debugObserved", async () => {
  const initM = v23Adapter.mission(base, masteryProfile);
  const initD = v23Adapter.draft(masteryProfile, initM);
  assert.ok(initD.commands.length > 0, "guided draft starts pre-filled with faulty starter");

  const failed = await runLesson(masteryProfile, () => {});
  assert.equal(failed.attempt.success, false);
  assert.equal(failed.attempt.isFaulty, true);
  assert.equal(failed.attempt.goodsCollected, false);
  assert.equal(failed.attempt.balloonPopped, false);
  assert.ok(failed.attempt.missCount >= 1, "swapped aim(y,x) caused a miss");
  assert.equal(failed.attempt.errorCode, "missing-goods");
  assert.equal(masteryProfile.debugRuns[failed.m.early.key], true);

  const afterM = v23Adapter.mission(base, masteryProfile);
  assert.equal(afterM.debugObserved, true);
});

await checkAsync("repairing guided with default & alt solutions passes all 3 subtasks cleanly", async () => {
  const altRes = await runLesson(masteryProfile, (d, m) => {
    setCommands(masteryProfile, m, ctx.CodeQuestTownV23Lesson08.authorCommands("guided", 0, "alt"));
  });
  assert.equal(altRes.attempt.success, true, altRes.attempt.failure);
  assert.equal(altRes.attempt.goodsCollected, true);
  assert.equal(altRes.attempt.balloonPopped, true);
  assert.equal(altRes.attempt.shopStocked, true);
  assert.equal(altRes.attempt.windmillFast, true);

  const defRes = await runLesson(masteryProfile, (d, m) => {
    setCommands(masteryProfile, m, ctx.CodeQuestTownV23Lesson08.authorCommands("guided", 0, "default"));
  });
  assert.equal(defRes.attempt.success, true, defRes.attempt.failure);
  assert.equal(defRes.attempt.collectedCount, 2);
  assert.equal(defRes.attempt.poppedCount, 1);
  assert.equal(defRes.attempt.gateOpen, true);
  assert.equal(defRes.attempt.uploaded, true);
  assert.equal(defRes.attempt.atGoal, true);
  assert.equal(masteryProfile.guidedComplete, true);
  assert.equal(masteryProfile.mastered, false, "mastered stays false until independent challenge passes");
});

// ---------------------------------------------------------------------------
// 3. Challenge variants 0, 1, 2: empty draft start, default + alt pass, mastery
// ---------------------------------------------------------------------------
for (const variant of [0, 1, 2]) {
  await checkAsync(`challenge variant ${variant} starts empty and passes both default and alt solutions`, async () => {
    const p = variant === 0 ? masteryProfile : E.profile();
    if (variant !== 0) {
      // Seed debugRuns + guided pass on isolated profile to test variant 1/2 full mastery
      await runLesson(p, () => {});
      await runLesson(p, (d, m) => {
        setCommands(p, m, ctx.CodeQuestTownV23Lesson08.authorCommands("guided", 0));
      });
    }
    p.phase = "challenge";
    p.variant = variant;

    const emptyM = v23Adapter.mission(base, p);
    const emptyD = v23Adapter.draft(p, emptyM);
    assert.equal(emptyD.commands.length, 0, `variant ${variant} starts empty`);

    // Empty compile fails gracefully
    const emptyRes = await runLesson(p, () => {});
    assert.equal(emptyRes.attempt.success, false);
    assert.equal(emptyRes.attempt.errorCode, "incomplete-program");

    // Alt order solves cleanly
    const altRes = await runLesson(p, (d, m) => {
      setCommands(p, m, ctx.CodeQuestTownV23Lesson08.authorCommands("challenge", variant, "alt"));
    });
    assert.equal(altRes.attempt.success, true, altRes.attempt.failure);
    assert.equal(altRes.attempt.goodsCollected, true);
    assert.equal(altRes.attempt.balloonPopped, true);
    assert.equal(altRes.attempt.shopStocked, true);
    assert.equal(altRes.attempt.windmillFast, true);
    assert.equal(p.mastered, true, `variant ${variant} completes mastery`);

    // Default order solves cleanly too
    const defRes = await runLesson(p, (d, m) => {
      setCommands(p, m, ctx.CodeQuestTownV23Lesson08.authorCommands("challenge", variant, "default"));
    });
    assert.equal(defRes.attempt.success, true, defRes.attempt.failure);
    assert.notEqual(defRes.attempt.fingerprint, guidedFp);
  });
}

// ---------------------------------------------------------------------------
// 4. Independent subtask gates & negative misconception checks in real Skulpt
// ---------------------------------------------------------------------------
async function makeObservedGuidedProfile() {
  const p = E.profile();
  await runLesson(p, () => {});
  return p;
}

await checkAsync("missing 1 of 2 breads fails upload() with missing-goods", async () => {
  const p = await makeObservedGuidedProfile();
  const baseCmds = ctx.CodeQuestTownV23Lesson08.authorCommands("guided", 0);
  // Drop the first collect() (bakery bread at (6,3))
  const actionOf = (c) => (typeof c === "string" ? c : c.action);
  const firstCollectIdx = baseCmds.findIndex((c) => actionOf(c) === "collect");
  assert.ok(firstCollectIdx >= 0);
  const partialCmds = baseCmds.filter((_, idx) => idx !== firstCollectIdx);
  const res = await runLesson(p, (d, m) => setCommands(p, m, partialCmds));
  assert.equal(res.attempt.success, false);
  assert.equal(res.attempt.goodsCollected, false);
  assert.equal(res.attempt.balloonPopped, true);
  assert.equal(res.attempt.errorCode, "missing-goods");
  assert.match(res.attempt.failure, /2 份/);
});

await checkAsync("collecting 2 breads & stocking shop WITHOUT popping B1 still fails", async () => {
  const p = await makeObservedGuidedProfile();
  const baseCmds = ctx.CodeQuestTownV23Lesson08.authorCommands("guided", 0);
  const actionOf = (c) => (typeof c === "string" ? c : c.action);
  // Omit aim() + fire()
  const noFireCmds = baseCmds.filter((c) => !["aim", "fire"].includes(actionOf(c)));
  const res = await runLesson(p, (d, m) => setCommands(p, m, noFireCmds));
  assert.equal(res.attempt.success, false);
  assert.equal(res.attempt.goodsCollected, true);
  assert.equal(res.attempt.shopStocked, true);
  assert.equal(res.attempt.balloonPopped, false);
  assert.match(res.attempt.failure, /泡泡怪|B1/);
});

await checkAsync("swapped aim(y, x) hits empty legal floor and fails with swapped-coords error", async () => {
  const p = await makeObservedGuidedProfile();
  const baseCmds = ctx.CodeQuestTownV23Lesson08.authorCommands("guided", 0);
  const swappedCmds = baseCmds.map((c) => (typeof c === "object" && c.action === "aim" ? { action: "aim", x: c.y, y: c.x } : c));
  const res = await runLesson(p, (d, m) => setCommands(p, m, swappedCmds));
  assert.equal(res.attempt.success, false);
  assert.equal(res.attempt.balloonPopped, false);
  assert.ok(res.attempt.missCount >= 1);
  assert.match(res.attempt.failure, /写反/);
});

await checkAsync("calling fire() away from cannon C1 fails with no-adjacent-cannon", async () => {
  const p = await makeObservedGuidedProfile();
  const res = await runLesson(p, (d, m) => setCommands(p, m, [{ action: "aim", x: 5, y: 4 }, "fire"]));
  assert.equal(res.attempt.success, false);
  assert.equal(res.attempt.errorCode, "no-adjacent-cannon");
  assert.match(res.attempt.failure, /紧邻格|C1/);
});

await checkAsync("calling fire() next to C1 without aim() fails with no-aim", async () => {
  const p = E.profile();
  v23Adapter.mission(base, p);
  p.phase = "challenge";
  p.variant = 0;
  const baseCmds = ctx.CodeQuestTownV23Lesson08.authorCommands("challenge", 0);
  const actionOf = (c) => (typeof c === "string" ? c : c.action);
  const noAimCmds = baseCmds.filter((c) => actionOf(c) !== "aim");
  const res = await runLesson(p, (d, m) => setCommands(p, m, noAimCmds));
  assert.equal(res.attempt.success, false);
  assert.equal(res.attempt.errorCode, "no-aim");
});

await checkAsync("crossing closed gate G1 without activate_switch() rejects in Skulpt", async () => {
  const p = await makeObservedGuidedProfile();
  const baseCmds = ctx.CodeQuestTownV23Lesson08.authorCommands("guided", 0);
  const actionOf = (c) => (typeof c === "string" ? c : c.action);
  const noSwitchCmds = baseCmds.filter((c) => actionOf(c) !== "switch");
  const res = await runLesson(p, (d, m) => setCommands(p, m, noSwitchCmds));
  assert.equal(res.attempt.success, false);
  assert.match(res.attempt.failure, /门/);
});

await checkAsync("calling upload() off goalPad R rejects", async () => {
  const p = await makeObservedGuidedProfile();
  const res = await runLesson(p, (d, m) => setCommands(p, m, ["move", "upload"]));
  assert.equal(res.attempt.success, false);
  assert.equal(res.attempt.errorCode, "upload-away-from-relay");
});

await checkAsync("walking off goalPad R after upload() fails atGoal/shopStocked check", async () => {
  const p = await makeObservedGuidedProfile();
  const baseCmds = ctx.CodeQuestTownV23Lesson08.authorCommands("guided", 0);
  const walkOffCmds = [...baseCmds, "left", "left", "move"];
  const res = await runLesson(p, (d, m) => setCommands(p, m, walkOffCmds));
  assert.equal(res.attempt.success, false);
  assert.equal(res.attempt.uploaded, true);
  assert.equal(res.attempt.atGoal, false);
  assert.equal(res.attempt.shopStocked, false);
  assert.match(res.attempt.failure, /留在|R|货台/);
});

await checkAsync("stepping across un-staired h=1 cliff edge rejects with stairs error", async () => {
  const p = await makeObservedGuidedProfile();
  // Guided: start (4,3) facing E. (5,3) is h=0, (6,3) is h=1 WITHOUT stair on (5,3)->(6,3)!
  const res = await runLesson(p, (d, m) => setCommands(p, m, ["move", "move"]));
  assert.equal(res.attempt.success, false);
  assert.match(res.attempt.failure, /台阶/);
});

// ---------------------------------------------------------------------------
// 5. Strong-hint isolation, revision archival & JSON roundtrip persistence
// ---------------------------------------------------------------------------
await checkAsync("strong-hint reference() exposes current key, blocks mastery on retry, and clears only on unexposed variant", async () => {
  const p = E.profile();
  await runLesson(p, () => {});
  await runLesson(p, (d, m) => setCommands(p, m, ctx.CodeQuestTownV23Lesson08.authorCommands("guided", 0)));
  assert.equal(p.guidedComplete, true);

  // Use strong hint on challenge variant 0
  p.phase = "challenge";
  p.variant = 0;
  let m0 = v23Adapter.mission(base, p);
  v23Adapter.reference(m0, p);
  assert.equal(p.assisted, true);
  assert.equal(p.semanticExposures[m0.fingerprint]?.assisted, true);

  const hintRes = await runLesson(p, () => {});
  assert.equal(hintRes.attempt.success, true);
  assert.equal(p.mastered, false, "reference-assisted pass cannot grant mastery");

  // Retrying the same exposed variant 0 manually (even if p.assisted is cleared) still blocks mastery via semanticExposures
  p.assisted = false;
  const retryV0 = await runLesson(p, (d, m) => setCommands(p, m, ctx.CodeQuestTownV23Lesson08.authorCommands("challenge", 0)));
  assert.equal(retryV0.attempt.success, true);
  assert.equal(retryV0.attempt.exposedBefore, true);
  assert.equal(p.mastered, false, "exposed variant 0 retry still blocked from mastery");

  // Switching to unexposed variant 1 automatically resets assisted via Ev.enter() and grants mastery
  p.variant = 1;
  const cleanV1 = await runLesson(p, (d, m) => setCommands(p, m, ctx.CodeQuestTownV23Lesson08.authorCommands("challenge", 1)));
  assert.equal(cleanV1.attempt.success, true);
  assert.equal(cleanV1.attempt.assisted, false);
  assert.equal(p.mastered, true, "unexposed variant 1 grants mastery");
});

check("legacy revision data archives cleanly under p.contentArchives", () => {
  const legacy = {
    contentRevision: "1.8-08.2",
    mastered: true,
    completed: true,
    guidedComplete: true,
    phase: "challenge",
    variant: 1,
    attempts: [{ id: 1, success: true, contentRevision: "1.8-08.2" }],
    townDrafts: { old: { commands: ["move"] } },
    debugRuns: { oldKey: true }
  };
  const m = v23Adapter.mission(base, legacy);
  assert.equal(legacy.contentRevision, "2.3-08.1");
  assert.equal(legacy.mastered, false);
  assert.equal(legacy.phase, "guided");
  assert.ok(legacy.contentArchives["1.8-08.2"]);
  assert.equal(legacy.contentArchives["1.8-08.2"].mastered === undefined, true);
  assert.equal(legacy.contentArchives["1.8-08.2"].townDrafts.old.commands[0], "move");
  assert.equal(m.revision, "2.3-08.1");
});

await checkAsync("JSON roundtrip reload preserves debugRuns, townDrafts, guidedComplete, mastered without trace bloat", async () => {
  const saved = plain(masteryProfile);
  const restored = JSON.parse(JSON.stringify(saved));
  v23Adapter.reconcile(restored);
  assert.equal(restored.mastered, true);
  assert.equal(restored.guidedComplete, true);
  assert.ok(Object.keys(restored.debugRuns || {}).length >= 1);
  assert.ok(Object.keys(restored.townDrafts || {}).length >= 1);
  for (const att of restored.attempts || []) {
    assert.equal(att.trace === undefined || att.trace.length === 0, true, "persisted attempt stores compact evidence without heavy trace");
  }
  restored.phase = "challenge";
  restored.variant = 0;
  const replay = await runLesson(restored, () => {});
  assert.equal(replay.attempt.success, true, replay.attempt.failure);
});

// ---------------------------------------------------------------------------
// 6. Editor edit(), UI builder(), render(), and #programList stopPropagation guard
// ---------------------------------------------------------------------------
check("edit() handles aim add, aim-x/aim-y updates, select, undo, clear, faulty and limit caps", () => {
  const p = E.profile();
  v23Adapter.mission(base, p);
  p.phase = "challenge";
  p.variant = 0;
  const m = v23Adapter.mission(base, p);

  v23Adapter.edit(m, p, { action: "add", value: "aim" });
  v23Adapter.edit(m, p, { action: "add", value: "fire" });
  let d = v23Adapter.draft(p, m);
  assert.equal(d.commands.length, 2);
  assert.equal(d.commands[0].action, "aim");
  const aimId = d.commands[0].id;

  v23Adapter.edit(m, p, { field: `aim-x:${aimId}`, value: "5" });
  v23Adapter.edit(m, p, { field: `aim-y:${aimId}`, value: "3" });
  d = v23Adapter.draft(p, m);
  assert.equal(d.commands[0].x, 5);
  assert.equal(d.commands[0].y, 3);

  // Select + replace + undo + clear
  v23Adapter.edit(m, p, { action: "select", value: String(d.commands[1].id) });
  v23Adapter.edit(m, p, { action: "add", value: "move" });
  assert.equal(v23Adapter.draft(p, m).commands[1].action, "move");
  v23Adapter.edit(m, p, { action: "undo" });
  assert.equal(v23Adapter.draft(p, m).commands[1].action, "fire");
  v23Adapter.edit(m, p, { action: "clear" });
  assert.equal(v23Adapter.draft(p, m).commands.length, 0);

  // Limit cap blocks adding beyond limit
  for (let i = 0; i < 6; i += 1) {
    v23Adapter.edit(m, p, { action: "add", value: "move", limitOverride: 4 });
  }
  assert.equal(v23Adapter.draft(p, m).commands.length, 4);

  // Guided faulty reload works
  p.phase = "guided";
  const gm = v23Adapter.mission(base, p);
  v23Adapter.edit(gm, p, { action: "clear" });
  assert.equal(v23Adapter.draft(p, gm).commands.length, 0);
  v23Adapter.edit(gm, p, { action: "faulty" });
  assert.ok(v23Adapter.draft(p, gm).commands.length > 0);
});

check("UI builder() & render() expose aim controls, 3 task chips, debug bar, SVG axes, XSS safety, and #programList guard", () => {
  const listeners = new Map();
  const headEl = { children: [], appendChild(el) { this.children.push(el); } };
  const styleElements = {};
  const fakeProgramList = {
    dataset: {},
    addEventListener(type, fn) { listeners.set(type, fn); }
  };
  ctx.document = {
    head: headEl,
    body: { appendChild() {} },
    getElementById(id) {
      if (id === "programList") return fakeProgramList;
      return styleElements[id] || null;
    },
    createElement(tag) {
      const el = {
        tagName: tag.toUpperCase(),
        id: "",
        textContent: "",
        dataset: {}
      };
      return new Proxy(el, {
        set(target, prop, val) {
          target[prop] = val;
          if (prop === "id" && val) styleElements[val] = target;
          return true;
        }
      });
    }
  };

  const p = E.profile();
  v23Adapter.mission(base, p);
  p.phase = "challenge";
  p.variant = 1;
  const xssM = v23Adapter.mission(base, p);
  xssM.early.title = `<script>alert("xss")</script>`;
  v23Adapter.edit(xssM, p, { action: "add", value: "aim" });

  const view = v23Adapter.builder(xssM, p, {});
  assert.equal(view.hideFunctionTab, true);
  assert.equal(typeof view.count, "number");
  assert.equal(view.count, 1);
  assert.ok(view.palette.includes("aim(x, y)"));
  assert.ok(view.list.includes("town-aim-controls"));
  assert.ok(view.list.includes('data-lesson-field="aim-x:'));
  assert.ok(view.list.includes('data-lesson-field="aim-y:'));
  assert.equal(fakeProgramList.dataset.v23Lesson08Guard, "1");

  // Click guard stops propagation inside .town-aim-controls (non-action elements), preserves chip action outside
  const clickGuard = listeners.get("click");
  assert.equal(typeof clickGuard, "function");
  let stoppedInside = false;
  clickGuard({
    target: {
      closest(sel) {
        if (sel === "[data-lesson-action]") return null;
        if (sel === ".town-aim-controls") return {};
        return null;
      }
    },
    stopPropagation() { stoppedInside = true; }
  });
  assert.equal(stoppedInside, true, "click inside .town-aim-controls stops propagation");

  let stoppedAction = false;
  clickGuard({
    target: {
      closest(sel) {
        if (sel === "[data-lesson-action]") return {};
        return null;
      }
    },
    stopPropagation() { stoppedAction = true; }
  });
  assert.equal(stoppedAction, false, "click on [data-lesson-action] bubbles normally");

  // Render guided initial vs completed
  p.phase = "guided";
  const gm = v23Adapter.mission(base, p);
  gm.early.title = `<img src=x onerror=alert(1)>`;
  const guidedHtml = v23Adapter.render(gm, p, {});
  assert.ok(guidedHtml.includes("town08-task-grid"));
  assert.ok(guidedHtml.includes("town08-debug-bar"));
  assert.ok(guidedHtml.includes("data-lesson-action=\"faulty\""));
  assert.ok(guidedHtml.includes("&lt;img src=x onerror=alert(1)&gt;"));
  assert.equal(guidedHtml.includes("<img "), false);
  assert.equal(guidedHtml.includes("<script>"), false);
  assert.equal(guidedHtml.includes("undefined"), false);
  assert.equal(guidedHtml.includes("NaN"), false);

  for (let x = 0; x <= 8; x += 1) {
    assert.ok(guidedHtml.includes(`>${x}</text>`), `SVG contains col tick ${x}`);
  }
  for (const mk of ["起", "桥", "阶", "包", "烘", "风", "铁", "塔", "堡", "C1", "B1", "钮", "门", "台", "铺"]) {
    assert.ok(guidedHtml.includes(mk), `SVG or legend contains marker ${mk}`);
  }

  // Done render shows 3/3 .is-done chips
  const doneHtml = v23Adapter.render(guidedM, masteryProfile, {
    playback: {
      x: guidedM.townLessonMeta.goalPad.x,
      y: guidedM.townLessonMeta.goalPad.y,
      directionName: "E",
      collectedKeys: guidedM.targetPositions.map((pt) => `${pt.x},${pt.y}`),
      gates: { G1: true },
      uploaded: true,
      town: {
        ...guidedM.town,
        balloons: [{ id: "B1", status: "popped", stationary: true, path: guidedM.town.balloons[0].path }]
      }
    }
  });
  const doneMatches = doneHtml.match(/town08-task-chip is-done/g) || [];
  assert.equal(doneMatches.length, 3, "completed render highlights all 3 task chips");
});

// ---------------------------------------------------------------------------
// 7. Static compliance scan on lesson-08.js and lesson-08-ui.js
// ---------------------------------------------------------------------------
await checkAsync("static scan forbids .worldProps reads, file-extension literals & beacon/gem/relay copy", async () => {
  for (const path of [
    "signal-runner-node/town-lessons-v23/lesson-08.js",
    "signal-runner-node/town-lessons-v23/lesson-08-ui.js"
  ]) {
    const src = await read(path);
    assert.equal(/\.\s*worldProps\b|\?\.\s*worldProps\b|\[\s*["']worldProps["']\s*\]/.test(src), false, `${path} must not read .worldProps`);
    assert.equal(/\{\s*[^}]*\bworldProps\b[^}]*\}\s*=/.test(src), false, `${path} must not destructure worldProps`);
    assert.equal(/["'][^"'\n]+\.(js|html|css|png|jpg|jpeg|svg|webp)["']/i.test(src), false, `${path} contains forbidden extension literal`);
    assert.equal(/beacon|宝石|中继站/i.test(src), false, `${path} contains forbidden beacon/gem/relay wording`);
  }
});

// ---------------------------------------------------------------------------
// 8. Full 3D world-scene.js diorama render check (< 1500 meshes, shop-live & windmill transitions)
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
  let createdScene = null;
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
    Scene: class extends MockNode {
      constructor() { super(); createdScene = this; }
    },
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

  const propEntries = (await readdir(new URL("signal-runner-node/world-props", root)))
    .filter((f) => f.endsWith(".js") && f !== "registry.js" && f !== "town.js")
    .sort();
  const sceneFiles = [
    "signal-runner-node/town-rules.js",
    "signal-runner-node/world-props/registry.js",
    "signal-runner-node/world-props/town.js",
    ...propEntries.map((f) => `signal-runner-node/world-props/${f}`),
    "signal-runner-node/world-scene.js"
  ];
  for (const file of sceneFiles) {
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
        if (tile === "B") data.beacons.set(key, { x, y });
        if (tile === "R") data.relay = { x, y };
      });
    });
    return data;
  }

  function collectUserData(node, out = []) {
    if (!node) return out;
    if (node.userData && node.userData.kind) out.push(node.userData);
    (node.children || []).forEach((ch) => collectUserData(ch, out));
    return out;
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

  check("world-scene.js renders 4 scenarios (< 1500 meshes, 0 warnings) & transitions shop-live/windmill/farm-plot", () => {
    for (const { name, m } of scenarios) {
      const initialSim = {
        x: m.startOverride.x,
        y: m.startOverride.y,
        dir: m.startDir,
        shield: 0,
        path: [],
        collected: new Set(),
        grid: parseGrid(m.grid)
      };
      scene.render(initialSim, m, {});
      assert.ok(sceneCtx.__cqp3d.meshes > 0 && sceneCtx.__cqp3d.meshes < 1500, `${name} initial meshes=${sceneCtx.__cqp3d.meshes} < 1500`);
      const initialData = collectUserData(createdScene);
      const initShop = initialData.find((u) => u.kind === "shop-live");
      const initWindmill = initialData.find((u) => u.kind === "windmill");
      assert.ok(initShop, `${name} rendered shop-live`);
      assert.equal(initShop.stocked, false, `${name} shop-live starts unstocked`);
      assert.ok(initWindmill, `${name} rendered windmill`);
      assert.equal(initWindmill.fastSpin, false, `${name} windmill starts slow`);
      assert.ok((sceneCtx.__cqp3d.props["plank-bridge"] || 0) >= 1, `${name} rendered plank-bridge`);
      assert.ok((sceneCtx.__cqp3d.props.bakery || 0) >= 1, `${name} rendered bakery`);
      assert.ok((sceneCtx.__cqp3d.props["cannon-live"] || 0) >= 1, `${name} rendered cannon-live`);
      assert.ok((sceneCtx.__cqp3d.props.balloon || 0) >= 1, `${name} rendered balloon`);
      assert.ok(initialData.filter((u) => u.kind === "farm-plot").length >= 2, `${name} rendered farm-plot >= 2`);

      // Completed runtime state
      const goalPad = m.townLessonMeta.goalPad;
      const doneSim = {
        x: goalPad.x,
        y: goalPad.y,
        dir: "E",
        shield: 0,
        path: [],
        collected: new Set(m.targetPositions.map((pt) => `${pt.x},${pt.y}`)),
        gates: { G1: true },
        uploaded: true,
        grid: parseGrid(m.grid)
      };
      scene.render(doneSim, m, {
        event: { type: "town-fire", hit: true, town: { balloonId: "B1" } },
        pythonState: {
          x: goalPad.x,
          y: goalPad.y,
          directionName: "E",
          collectedKeys: m.targetPositions.map((pt) => `${pt.x},${pt.y}`),
          gates: { G1: true },
          uploaded: true,
          town: {
            ...m.town,
            balloons: [{ id: "B1", status: "popped", stationary: true, path: m.town.balloons[0].path }]
          }
        }
      });
      assert.ok(sceneCtx.__cqp3d.meshes > 0 && sceneCtx.__cqp3d.meshes < 1500, `${name} done meshes=${sceneCtx.__cqp3d.meshes} < 1500`);
      const doneData = collectUserData(createdScene);
      const doneShop = doneData.find((u) => u.kind === "shop-live");
      const doneWindmill = doneData.find((u) => u.kind === "windmill");
      const donePlots = doneData.filter((u) => u.kind === "farm-plot");
      assert.ok(doneShop && doneShop.stocked === true, `${name} shop-live transitions to stocked: true`);
      assert.ok(doneWindmill && doneWindmill.fastSpin === true, `${name} windmill transitions to fastSpin: true`);
      assert.ok(donePlots.some((fp) => fp.bloomed === true), `${name} farm-plot blooms on harvest/arrival`);
    }
    assert.equal(warnings.length, 0, `unexpected scene warnings: ${warnings.join("; ")}`);
  });
}

console.log(`v23-lesson-08: ${passed} checks passed.`);
