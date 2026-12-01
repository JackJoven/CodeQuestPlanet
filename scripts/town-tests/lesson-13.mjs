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
  for (const file of files) {
    const source = await read(file);
    vm.runInContext(source, ctx, { filename: file });
  }
}

const LESSON_SCRIPTS = [
  "signal-runner-node/vendor/skulpt-1.2.0.min.js",
  "signal-runner-node/world-rules.js",
  "signal-runner-node/learning-evidence.js",
  "signal-runner-node/structured-lessons.js",
  "signal-runner-node/town-rules.js",
  "signal-runner-node/town-actions/registry.js",
  "signal-runner-node/town-actions/farm.js",
  "signal-runner-node/python-runtime-core.js",
  "signal-runner-node/progressive-lessons.js",
  "signal-runner-node/progressive-lessons-ui.js",
  "signal-runner-node/course-data.js",
  "signal-runner-node/v16-course-overrides.js",
  "signal-runner-node/early-lessons.js",
  "signal-runner-node/town-lessons/lesson-13.js",
  "signal-runner-node/town-lessons/lesson-13-ui.js"
];

async function createHarness() {
  const ctx = makeContext({
    document: {
      head: null,
      getElementById: () => null,
      createElement: () => ({ id: "", textContent: "" })
    }
  });
  await loadScripts(ctx, LESSON_SCRIPTS);
  const L = ctx.CodeQuestTownLesson13;
  const UI = ctx.CodeQuestTownLesson13UI;
  const S = ctx.CodeQuestStructuredLessons;
  const E = ctx.CodeQuestEvidence;
  const Early = ctx.CodeQuestEarlyLessons;
  const baseMission = ctx.SignalRunnerCourseData.missions.find((m) => m.id === "course-13");
  assert.ok(baseMission, "course-13 must exist in SignalRunnerCourseData");
  const progress = (override = {}) => ({
    version: 7,
    lessonNo: 13,
    contentRevision: L.revision,
    phase: "guided",
    variant: 0,
    hintLevel: 0,
    assisted: false,
    completed: false,
    mastered: false,
    guidedComplete: false,
    guidedEvidence: null,
    repairEvidence: null,
    transferEvidence: {},
    explanationEvidence: null,
    attempts: [],
    ...override
  });
  return { ctx, L, UI, S, E, Early, baseMission, progress };
}

function makeSimGrid(gridLines, start) {
  const height = gridLines.length;
  const width = gridLines[0].length;
  const voids = new Set();
  const waters = new Set();
  const walls = new Set();
  const hazards = new Set();
  const materials = new Map();
  for (let y = 0; y < height; y += 1) {
    const row = gridLines[y];
    for (let x = 0; x < width; x += 1) {
      const ch = row[x];
      const key = `${x},${y}`;
      if (ch === "_" || ch === " ") voids.add(key);
      else if (ch === "~") waters.add(key);
      else if (ch === "#") walls.add(key);
      else if (ch === "^") hazards.add(key);
      else materials.set(key, ch);
    }
  }
  return {
    width,
    height,
    start: { ...start },
    relay: null,
    voids,
    waters,
    walls,
    hazards,
    materials,
    beacons: new Map()
  };
}

function reachableTiles(grid, start) {
  const seen = new Set();
  const blocked = new Set(["_", " ", "#", "~"]);
  const queue = [{ x: start.x, y: start.y }];
  seen.add(`${start.x},${start.y}`);
  const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  while (queue.length) {
    const cur = queue.shift();
    for (const [dx, dy] of dirs) {
      const nx = cur.x + dx;
      const ny = cur.y + dy;
      if (ny < 0 || ny >= grid.length || nx < 0 || nx >= grid[ny].length) continue;
      if (blocked.has(grid[ny][nx])) continue;
      const key = `${nx},${ny}`;
      if (seen.has(key)) continue;
      seen.add(key);
      queue.push({ x: nx, y: ny });
    }
  }
  return seen;
}

function addMove(L, m, p) {
  return L.edit(m, p, { action: "add", value: "move" });
}
function addLeft(L, m, p) {
  return L.edit(m, p, { action: "add", value: "left" });
}
function addRight(L, m, p) {
  return L.edit(m, p, { action: "add", value: "right" });
}
function addIfHarvest(L, m, p, cond = "is_ripe()") {
  const before = L.draft(p).commands.map((c) => c.id);
  L.edit(m, p, { action: "add", value: "if_harvest" });
  const created = L.draft(p).commands.find((c) => !before.includes(c.id));
  if (created && cond) {
    L.edit(m, p, { field: `ifCond-${created.id}`, value: cond });
  }
  return created?.id;
}
function buildRepeat(L, m, p, count, bodySpecs) {
  const before = L.draft(p).commands.map((c) => c.id);
  L.edit(m, p, { action: "add", value: "repeat" });
  const cmdId = L.draft(p).commands.find((c) => !before.includes(c.id))?.id;
  assert.ok(cmdId, "repeat command should be added");
  if (count !== null && count !== undefined) {
    L.edit(m, p, { field: `loopCount-${cmdId}`, value: String(count) });
  }
  for (const spec of bodySpecs) {
    const action = typeof spec === "string" ? spec : spec.action;
    const prevBodyIds = new Set(
      (L.draft(p).commands.find((c) => c.id === cmdId)?.body || []).map((b) => b.id)
    );
    L.edit(m, p, { action: "add-loop-cmd", value: `${cmdId}:${action}` });
    if (action === "if_harvest" && typeof spec === "object" && spec.cond) {
      const currentCmd = L.draft(p).commands.find((c) => c.id === cmdId);
      const added = currentCmd?.body?.find((b) => !prevBodyIds.has(b.id));
      assert.ok(added, "if_harvest body item should exist");
      L.edit(m, p, { field: `loopCond-${cmdId}:${added.id}`, value: spec.cond });
    }
  }
  return cmdId;
}

async function executeDraft(L, m, p, assisted = false) {
  const d = L.draft(p);
  const execution = await L.compile(m, d);
  const attempt = L.assess(m, d, execution, assisted);
  L.record(p, attempt);
  return { execution, attempt };
}

// ---------------------------------------------------------------------------
// 1. Registration, exports, contract signatures, and duplicate guards
// ---------------------------------------------------------------------------
{
  const { ctx, L, UI, S, E, baseMission, progress } = await createHarness();
  assert.ok(L, "CodeQuestTownLesson13 must be exported");
  assert.ok(UI, "CodeQuestTownLesson13UI must be exported");
  assert.equal(L.revision, "2.2-13.1");
  assert.equal(L.DEFAULT_LIMIT, 6);
  assert.equal(typeof UI.render, "function");
  assert.equal(typeof UI.builder, "function");
  assert.equal(typeof UI.map, "function");

  assert.equal(S.get(13).revision, "2.2-13.1");
  assert.equal(S.get(baseMission).revision, "2.2-13.1");
  assert.equal(S.forRevision("2.2-13.1").revision, "2.2-13.1");
  assert.equal(S.getVariant("2.2", baseMission).revision, "2.2-13.1");
  assert.equal(S.get(12).revision.startsWith("2.2-") || S.get(12).revision.startsWith("1."), true);

  assert.equal(L.draft.length, 1, "draft(p) must accept 1 parameter only");
  assert.equal(L.compile.length, 2, "compile(m, d, Sk = root.Sk) must have Function.length === 2");

  const adapter = S.get(13);
  assert.throws(() => S.supersede(13, { ...adapter, revision: "2.2-13.dup" }), /重复/);
  assert.throws(() => S.registerVariant("2.2", 13, { ...adapter, revision: "2.2-13.dup" }), /重复/);

  // 1-arg draft(p) depends strictly on p.phase + p.variant, invariant to m; edit() never mutates fingerprint(m)
  const p = progress({ contentRevision: L.revision });
  const mGuided = L.mission(baseMission, p);
  const fpBefore = E.fingerprint(mGuided);
  const dFromP = L.draft(p);
  assert.equal(Object.keys(p.townDrafts).includes("guided-0"), true);
  assert.strictEqual(L.draft(p), dFromP);

  buildRepeat(L, mGuided, p, 8, ["move", { action: "if_harvest", cond: "is_ripe()" }]);
  assert.equal(E.fingerprint(mGuided), fpBefore, "edit() must not mutate fingerprint(m)");

  // compile(m, d) works with 2 arguments only
  const exec2Arg = await adapter.compile(mGuided, L.draft(p));
  assert.equal(exec2Arg.error, null);
  assert.equal(exec2Arg.finalState.town.inventory.wheat, 4);
  assert.equal(typeof ctx.CodeQuestTownActions.get("is_ripe").run, "function");
  assert.equal(typeof ctx.CodeQuestTownActions.get("harvest").run, "function");
}

// ---------------------------------------------------------------------------
// 2. Scenario validation, lush !diorama islands, prop/shrub separation, fingerprints
// ---------------------------------------------------------------------------
{
  const { L, E, baseMission, progress } = await createHarness();
  const AUTO_SHRUB_COORDS_13X8 = new Set([
    "9,1", "3,2", "4,3", "5,4", "7,4", "7,6", "8,6", "3,7"
  ]);
  const REGISTERED_PROPS = new Set([
    "plank-bridge", "windmill", "bakery", "house", "house-blue", "stall", "canal", "crates", "pines"
  ]);
  const ALL_FACINGS = new Set([undefined, "N", "E", "S", "W"]);

  const variants = [
    { phase: "guided", variant: 0, expectPlots: 8, expectRipe: 4, expectMask: [true, false, true, false, true, false, true, false] },
    { phase: "challenge", variant: 0, expectPlots: 7, expectRipe: 2, expectMask: [false, true, false, false, false, true, false] },
    { phase: "challenge", variant: 1, expectPlots: 8, expectRipe: 4, expectMask: [true, false, false, true, false, true, false, true] },
    { phase: "challenge", variant: 2, expectPlots: 6, expectRipe: 1, expectMask: [false, false, false, false, false, true] }
  ];

  const fingerprints = new Set();
  const worldRulesCtx = makeContext();
  await loadScripts(worldRulesCtx, [
    "signal-runner-node/world-rules.js",
    "signal-runner-node/town-rules.js"
  ]);
  const WorldRules = worldRulesCtx.CodeQuestWorldRules;
  const TownRules = worldRulesCtx.CodeQuestTownRules;

  for (const spec of variants) {
    const p = progress({ contentRevision: L.revision, phase: spec.phase, variant: spec.variant });
    const m = L.mission(baseMission, p);
    assert.equal(m.town.diorama, false, `${spec.phase}-${spec.variant} must use full island (!diorama)`);
    assert.ok(m.grid.length >= 7 && m.grid[0].length >= 9, `${spec.phase}-${spec.variant} grid >= 9x7`);
    assert.doesNotThrow(() => WorldRules.validate(m, m.terrain));
    assert.equal(TownRules.validate(m.town, m.grid), true);

    assert.equal(m.town.plots.length, spec.expectPlots);
    assert.equal(m.town.plots.filter((pl) => pl.ripe === true).length, spec.expectRipe);
    assert.deepEqual(plain(m.town.plots.map((pl) => pl.ripe)), spec.expectMask);
    assert.ok(m.town.plots.every((pl) => pl.state === "planted"));

    const reach = reachableTiles(m.grid, m.startOverride);
    const plotKeys = new Set();
    for (const pl of m.town.plots) {
      const k = `${pl.at.x},${pl.at.y}`;
      assert.ok(reach.has(k), `plot ${pl.id} at ${k} must be reachable`);
      assert.ok(!plotKeys.has(k), `duplicate plot coordinate ${k}`);
      plotKeys.add(k);
    }

    for (let y = 0; y < m.grid.length; y += 1) {
      for (let x = 0; x < m.grid[y].length; x += 1) {
        const ch = m.grid[y][x];
        if (ch === "#" || ch === "~") {
          assert.equal(reach.has(`${x},${y}`), false, `barrier ${ch} at (${x},${y}) must not be walkable`);
        }
      }
    }

    const propKeys = new Set();
    const kinds = new Set();
    for (const prop of m.worldProps) {
      assert.ok(REGISTERED_PROPS.has(prop.kind), `unregistered prop ${prop.kind}`);
      kinds.add(prop.kind);
      assert.ok(ALL_FACINGS.has(prop.facing), `invalid facing ${prop.facing}`);
      const k = `${prop.at.x},${prop.at.y}`;
      const tile = m.grid[prop.at.y]?.[prop.at.x];
      assert.notEqual(tile, "_", `prop on void at ${k}`);
      assert.notEqual(tile, "#", `prop ${prop.kind} overlaps rock-crate # at ${k}`);
      assert.equal(plotKeys.has(k), false, `prop overlaps plot at ${k}`);
      assert.equal(reach.has(k), false, `prop ${prop.kind} blocks walkable tile at ${k}`);
      assert.equal(propKeys.has(k), false, `two props share coord ${k}`);
      propKeys.add(k);

      if (prop.kind === "plank-bridge") {
        assert.equal(tile, "~", `plank-bridge must sit over water ~ at ${k}`);
        assert.ok(prop.axis === "x" || prop.axis === "z");
        assert.equal("facing" in prop, false, "plank-bridge uses axis, not facing");
      } else {
        assert.equal(tile, "g", `non-bridge prop ${prop.kind} must sit on grass g at ${k}`);
        assert.equal(
          AUTO_SHRUB_COORDS_13X8.has(k),
          false,
          `${spec.phase}-${spec.variant} prop ${prop.kind} at ${k} overlaps world-scene auto-shrub`
        );
      }
      if (prop.kind === "canal") {
        assert.equal("facing" in prop, false, "canal uses flowDir, not facing");
        assert.ok(["N", "E", "S", "W"].includes(prop.flowDir));
      }
    }
    assert.ok(kinds.has("windmill") && kinds.has("bakery") && kinds.has("canal") && kinds.has("plank-bridge"));

    const fp = E.fingerprint(m);
    assert.equal(fingerprints.has(fp), false, `duplicate fingerprint on ${spec.phase}-${spec.variant}`);
    fingerprints.add(fp);
  }

  // Fingerprint sensitivity checks
  const p = progress({ contentRevision: L.revision });
  const m = L.mission(baseMission, p);
  const baseFp = E.fingerprint(m);

  const flipRipe = plain(m);
  flipRipe.town.plots[0].ripe = !flipRipe.town.plots[0].ripe;
  assert.notEqual(E.fingerprint(flipRipe), baseFp, "fingerprint must change when plot.ripe flips");

  const shiftPlot = plain(m);
  shiftPlot.town.plots[1].at.x += 1;
  assert.notEqual(E.fingerprint(shiftPlot), baseFp, "fingerprint must change when plot.at changes");

  const changeLimit = L.mission({ ...baseMission, limitOverride: 10 }, progress({ contentRevision: L.revision }));
  assert.notEqual(E.fingerprint(changeLimit), baseFp, "fingerprint must change when limit changes");

  const cosmetic = plain(m);
  cosmetic.town.decorativeTag = "autumn-wheat";
  assert.equal(E.fingerprint(cosmetic), baseFp, "cosmetic town field must not alter fingerprint");
}

// ---------------------------------------------------------------------------
// 3. Guided + Challenge 0..2 independent mastery + alternative solutions
// ---------------------------------------------------------------------------
{
  const { L, E, baseMission, progress } = await createHarness();
  const p = progress();
  const mGuided = L.mission(baseMission, p);

  buildRepeat(L, mGuided, p, 8, ["move", { action: "if_harvest", cond: "is_ripe()" }]);
  const gRun = await executeDraft(L, mGuided, p, false);
  assert.equal(gRun.attempt.worldSuccess, true);
  assert.equal(gRun.attempt.success, true);
  assert.equal(gRun.attempt.harvestEvidence.wheat, 4);
  assert.deepEqual(plain(gRun.attempt.harvestEvidence.harvestedIds), ["F1", "F3", "F5", "F7"]);
  assert.deepEqual(plain(gRun.attempt.harvestEvidence.wastedIds), []);
  assert.equal(gRun.attempt.harvestEvidence.checkedPlotCount, 8);
  assert.equal(p.guidedComplete, true);
  assert.equal(p.mastered, false, "must require transfer evidence before mastery");

  // Solve Challenge 0 (2 moves + repeat(7))
  p.phase = "challenge";
  p.variant = 0;
  const mC0 = L.mission(baseMission, p);
  addMove(L, mC0, p);
  addMove(L, mC0, p);
  buildRepeat(L, mC0, p, 7, ["move", { action: "if_harvest", cond: "is_ripe()" }]);
  const c0Run = await executeDraft(L, mC0, p, false);
  assert.equal(c0Run.attempt.worldSuccess, true);
  assert.equal(c0Run.attempt.success, true);
  assert.equal(c0Run.attempt.harvestEvidence.wheat, 2);
  assert.deepEqual(plain(c0Run.attempt.harvestEvidence.harvestedIds), ["F2", "F6"]);
  assert.equal(c0Run.attempt.harvestEvidence.checkedPlotCount, 7);
  assert.equal(p.mastered, true, "guided + challenge-0 independent success achieves mastery");
  assert.equal(E.stateGate(p, L.revision).mastered, true);

  // Challenge 1 (L-turn: 2 repeat loops + turn_right)
  p.variant = 1;
  const mC1 = L.mission(baseMission, p);
  buildRepeat(L, mC1, p, 4, ["move", { action: "if_harvest", cond: "is_ripe()" }]);
  addRight(L, mC1, p);
  buildRepeat(L, mC1, p, 4, ["move", { action: "if_harvest", cond: "is_ripe()" }]);
  const c1Run = await executeDraft(L, mC1, p, false);
  assert.equal(c1Run.attempt.worldSuccess, true);
  assert.equal(c1Run.attempt.success, true);
  assert.equal(c1Run.attempt.harvestEvidence.wheat, 4);
  assert.deepEqual(plain(c1Run.attempt.harvestEvidence.harvestedIds), ["F1", "F4", "F6", "F8"]);
  assert.equal(c1Run.attempt.harvestEvidence.checkedPlotCount, 8);

  // Challenge 2 (1 move + repeat(6), only last plot ripe)
  p.variant = 2;
  const mC2 = L.mission(baseMission, p);
  addMove(L, mC2, p);
  buildRepeat(L, mC2, p, 6, ["move", { action: "if_harvest", cond: "is_ripe()" }]);
  const c2Run = await executeDraft(L, mC2, p, false);
  assert.equal(c2Run.attempt.worldSuccess, true);
  assert.equal(c2Run.attempt.success, true);
  assert.equal(c2Run.attempt.harvestEvidence.wheat, 1);
  assert.deepEqual(plain(c2Run.attempt.harvestEvidence.harvestedIds), ["F6"]);
  assert.equal(c2Run.attempt.harvestEvidence.checkedPlotCount, 6);

  // Alternative fencepost solution on Guided: move + if_harvest + repeat(7){move, if_harvest}
  const pFence = progress();
  const mFence = L.mission(baseMission, pFence);
  addMove(L, mFence, pFence);
  addIfHarvest(L, mFence, pFence, "is_ripe()");
  buildRepeat(L, mFence, pFence, 7, ["move", { action: "if_harvest", cond: "is_ripe()" }]);
  const fenceRun = await executeDraft(L, mFence, pFence, false);
  assert.equal(fenceRun.attempt.worldSuccess, true);
  assert.equal(fenceRun.attempt.success, true);
  assert.equal(fenceRun.attempt.harvestEvidence.wheat, 4);
  assert.equal(fenceRun.attempt.harvestEvidence.checkedPlotCount, 8);

  // Alternative double-step loop on Guided: repeat(4){move, if_harvest, move, if_harvest}
  const pPair = progress();
  const mPair = L.mission(baseMission, pPair);
  buildRepeat(L, mPair, pPair, 4, [
    "move",
    { action: "if_harvest", cond: "is_ripe()" },
    "move",
    { action: "if_harvest", cond: "is_ripe()" }
  ]);
  const pairRun = await executeDraft(L, mPair, pPair, false);
  assert.equal(pairRun.attempt.worldSuccess, true);
  assert.equal(pairRun.attempt.success, true);
  assert.equal(pairRun.attempt.harvestEvidence.wheat, 4);
}

// ---------------------------------------------------------------------------
// 4. Failure modes, wasted sprouts, skipping, wrong cond, off-by-one, unrolling, 0-ripe
// ---------------------------------------------------------------------------
{
  const { L, baseMission, progress } = await createHarness();

  // 4a. Unconditional harvest() in loop -> wastes unripe sprouts F2, F4, F6, F8
  {
    const p = progress();
    const m = L.mission(baseMission, p);
    buildRepeat(L, m, p, 8, ["move", "harvest"]);
    const { execution, attempt } = await executeDraft(L, m, p);
    assert.equal(execution.error, null, "unripe harvest emits failure event without crashing Skulpt");
    assert.equal(attempt.worldSuccess, false);
    assert.equal(attempt.success, false);
    assert.equal(attempt.errorCode, "unripe");
    assert.deepEqual(plain(attempt.harvestEvidence.wastedIds), ["F2", "F4", "F6", "F8"]);
    assert.equal(attempt.harvestEvidence.noWasted, false);
    assert.match(L.feedback(m, p, attempt), /枯草/);
  }

  // 4b. Skipping harvest() altogether -> allRipeHarvested === false
  {
    const p = progress();
    const m = L.mission(baseMission, p);
    buildRepeat(L, m, p, 8, ["move"]);
    const { attempt } = await executeDraft(L, m, p);
    assert.equal(attempt.worldSuccess, false);
    assert.equal(attempt.success, false);
    assert.equal(attempt.harvestEvidence.allRipeHarvested, false);
    assert.deepEqual(plain(attempt.harvestEvidence.missedRipeIds), ["F1", "F3", "F5", "F7"]);
  }

  // 4c. Wrong inverted condition: if not is_ripe(): harvest()
  {
    const p = progress();
    const m = L.mission(baseMission, p);
    buildRepeat(L, m, p, 8, ["move", { action: "if_harvest", cond: "not is_ripe()" }]);
    const { attempt } = await executeDraft(L, m, p);
    assert.equal(attempt.worldSuccess, false);
    assert.equal(attempt.success, false);
    assert.equal(attempt.errorCode, "unripe");
    assert.deepEqual(plain(attempt.harvestEvidence.wastedIds), ["F2", "F4", "F6", "F8"]);
    assert.deepEqual(plain(attempt.harvestEvidence.missedRipeIds), ["F1", "F3", "F5", "F7"]);
    assert.match(L.feedback(m, p, attempt), /not is_ripe/);
  }

  // 4d. Off-by-one short count on Guided (repeat 7 skips checking F8) and Challenge 2 (repeat 5 misses ripe F6)
  {
    const p = progress();
    const m = L.mission(baseMission, p);
    buildRepeat(L, m, p, 7, ["move", { action: "if_harvest", cond: "is_ripe()" }]);
    const { attempt } = await executeDraft(L, m, p);
    assert.equal(attempt.harvestEvidence.checkedPlotCount, 7);
    assert.equal(attempt.success, false, "repeat(7) must fail because F8 was never checked");

    const p2 = progress({ phase: "challenge", variant: 2 });
    const m2 = L.mission(baseMission, p2);
    addMove(L, m2, p2);
    buildRepeat(L, m2, p2, 5, ["move", { action: "if_harvest", cond: "is_ripe()" }]);
    const r2 = await executeDraft(L, m2, p2);
    assert.equal(r2.attempt.worldSuccess, false);
    assert.deepEqual(plain(r2.attempt.harvestEvidence.missedRipeIds), ["F6"]);
  }

  // 4e. Off-by-one over-count (repeat 9 walks past plots; unconditional repeat(8) on Challenge 0 hits no-plot)
  {
    const p = progress();
    const m = L.mission(baseMission, p);
    buildRepeat(L, m, p, 9, ["move", { action: "if_harvest", cond: "is_ripe()" }]);
    const { attempt } = await executeDraft(L, m, p);
    assert.equal(attempt.success, false, "over-count loop checking off-plot road must fail conceptSuccess");

    const pC0 = progress({ phase: "challenge", variant: 0 });
    const mC0 = L.mission(baseMission, pC0);
    buildRepeat(L, mC0, pC0, 7, ["move", "harvest"]);
    const { execution, attempt: c0Attempt } = await executeDraft(L, mC0, pC0);
    assert.match(execution.error || "", /这里不是田/);
    assert.equal(c0Attempt.worldSuccess, false);
    assert.equal(c0Attempt.errorCode, "no-plot");
    assert.match(L.feedback(mC0, pC0, c0Attempt), /非田地/);
  }

  // 4f. Manual unrolling blocked at DEFAULT_LIMIT=6; anti-gaming checks under limitOverride=32
  {
    const p = progress();
    const m = L.mission(baseMission, p);
    for (let i = 0; i < 3; i += 1) {
      addMove(L, m, p);
      addIfHarvest(L, m, p, "is_ripe()");
    }
    const overRes = addMove(L, m, p);
    assert.match(overRes.notice, /最多放 6 张指令卡/);
    assert.equal(L.draft(p).commands.length, 6);

    const pUnroll = progress();
    const mUnroll = L.mission(baseMission, pUnroll, { limitOverride: 32 });
    for (let i = 0; i < 8; i += 1) {
      addMove(L, mUnroll, pUnroll);
      addIfHarvest(L, mUnroll, pUnroll, "is_ripe()");
    }
    const unrollRun = await executeDraft(L, mUnroll, pUnroll);
    assert.equal(unrollRun.attempt.worldSuccess, true);
    assert.equal(unrollRun.attempt.success, false, "manual unrolling must fail conceptSuccess");

    // Decoy loop + unrolling must fail conceptSuccess
    const pDecoy = progress();
    const mDecoy = L.mission(baseMission, pDecoy, { limitOverride: 32 });
    buildRepeat(L, mDecoy, pDecoy, 4, ["left"]);
    for (let i = 0; i < 8; i += 1) {
      addMove(L, mDecoy, pDecoy);
      addIfHarvest(L, mDecoy, pDecoy, "is_ripe()");
    }
    const decoyRun = await executeDraft(L, mDecoy, pDecoy);
    assert.equal(decoyRun.attempt.worldSuccess, true);
    assert.equal(decoyRun.attempt.success, false, "decoy loop + unroll must fail conceptSuccess");

    // repeat(1) + unroll must fail conceptSuccess
    const pR1 = progress();
    const mR1 = L.mission(baseMission, pR1, { limitOverride: 32 });
    buildRepeat(L, mR1, pR1, 1, ["move", { action: "if_harvest", cond: "is_ripe()" }]);
    for (let i = 0; i < 7; i += 1) {
      addMove(L, mR1, pR1);
      addIfHarvest(L, mR1, pR1, "is_ripe()");
    }
    const r1Run = await executeDraft(L, mR1, pR1);
    assert.equal(r1Run.attempt.worldSuccess, true);
    assert.equal(r1Run.attempt.success, false, "repeat(1) + unroll must fail conceptSuccess");
  }

  // 4g. Boundary case: all-unripe (0 ripe plots across 6 plots)
  {
    const baseAllUnripe = L.mission(baseMission, progress({ phase: "challenge", variant: 2 }));
    const makeAllUnripeMission = () => {
      const cloned = plain(baseAllUnripe);
      cloned.town.plots.forEach((pl) => { pl.ripe = false; });
      cloned.semanticConstraints.ripeCount = 0;
      return cloned;
    };

    const pPass = progress({ phase: "challenge", variant: 2 });
    const mPass = makeAllUnripeMission();
    addMove(L, mPass, pPass);
    buildRepeat(L, mPass, pPass, 6, ["move", { action: "if_harvest", cond: "is_ripe()" }]);
    const ok = await executeDraft(L, mPass, pPass);
    assert.equal(ok.attempt.worldSuccess, true);
    assert.equal(ok.attempt.success, true, "0-ripe field passes with loop + is_ripe() guard");
    assert.equal(ok.attempt.harvestEvidence.wheat, 0);
    assert.equal(ok.attempt.harvestEvidence.checkedPlotCount, 6);
    assert.deepEqual(plain(ok.attempt.harvestEvidence.wastedIds), []);

    const pSkip = progress({ phase: "challenge", variant: 2 });
    const mSkip = makeAllUnripeMission();
    addMove(L, mSkip, pSkip);
    buildRepeat(L, mSkip, pSkip, 6, ["move"]);
    const skipRes = await executeDraft(L, mSkip, pSkip);
    assert.equal(skipRes.attempt.worldSuccess, true);
    assert.equal(skipRes.attempt.success, false, "0-ripe field must NOT pass if is_ripe() checks are omitted");

    const pWaste = progress({ phase: "challenge", variant: 2 });
    const mWaste = makeAllUnripeMission();
    addMove(L, mWaste, pWaste);
    buildRepeat(L, mWaste, pWaste, 6, ["move", "harvest"]);
    const wasteRes = await executeDraft(L, mWaste, pWaste);
    assert.equal(wasteRes.attempt.worldSuccess, false);
    assert.equal(wasteRes.attempt.errorCode, "unripe");
    assert.equal(wasteRes.attempt.harvestEvidence.wastedIds.length, 6);
  }

  // 4h. Pre-run validation blockers + safe preview
  {
    const p = progress();
    const m = L.mission(baseMission, p);
    assert.throws(() => L.source(m, L.draft(p)), /点击指令卡/);
    assert.equal(L.program(m, L.draft(p), true).source, "");

    L.edit(m, p, { action: "add", value: "repeat" });
    assert.throws(() => L.source(m, L.draft(p)), /选择次数/);
    assert.match(L.program(m, L.draft(p), true).source, /\?/);

    const repeatId = L.draft(p).commands[0].id;
    L.edit(m, p, { field: `loopCount-${repeatId}`, value: "8" });
    assert.throws(() => L.source(m, L.draft(p)), /加入循环体动作/);

    L.edit(m, p, { action: "add-loop-cmd", value: `${repeatId}:if_harvest` });
    assert.throws(() => L.source(m, L.draft(p)), /判断条件/);
    assert.match(L.program(m, L.draft(p), true).source, /if \?:/);

    L.edit(m, p, { action: "clear" });
    L.edit(m, p, { action: "add", value: "if_harvest" });
    assert.throws(() => L.source(m, L.draft(p)), /判断条件/);
  }
}

// ---------------------------------------------------------------------------
// 5. Strong-hint isolation, reload round-trip, and legacy archival
// ---------------------------------------------------------------------------
{
  const { L, E, Early, baseMission, progress } = await createHarness();
  const p = progress();
  const mG = L.mission(baseMission, p);
  buildRepeat(L, mG, p, 8, ["move", { action: "if_harvest", cond: "is_ripe()" }]);
  await executeDraft(L, mG, p, false);
  assert.equal(p.guidedComplete, true);

  // Switch to challenge-0 and expose hint 3 via reference()
  p.phase = "challenge";
  p.variant = 0;
  let mC0 = L.mission(baseMission, p);
  L.reference(mC0, p);
  const hintedRun = await executeDraft(L, mC0, p, p.assisted);
  assert.equal(hintedRun.attempt.assisted, true);
  assert.equal(p.mastered, false, "hinted challenge-0 solve must not master");

  // Reload and retry SAME variant independently -> still blocked by semanticExposures
  let saved = plain(p);
  saved = Early.profile(saved);
  mC0 = L.mission(baseMission, saved);
  L.edit(mC0, saved, { action: "clear" });
  addMove(L, mC0, saved);
  addMove(L, mC0, saved);
  buildRepeat(L, mC0, saved, 7, ["move", { action: "if_harvest", cond: "is_ripe()" }]);
  const retrySame = await executeDraft(L, mC0, saved, saved.assisted);
  assert.equal(retrySame.attempt.success, true);
  assert.equal(saved.mastered, false, "retrying hinted variant after reload remains non-mastered");

  // Switch to unexposed challenge-1 and solve independently -> mastered!
  saved.variant = 1;
  const mC1 = L.mission(baseMission, saved);
  assert.equal(saved.assisted, false, "switching to fresh challenge-1 resets exposure");
  buildRepeat(L, mC1, saved, 4, ["move", { action: "if_harvest", cond: "is_ripe()" }]);
  addRight(L, mC1, saved);
  buildRepeat(L, mC1, saved, 4, ["move", { action: "if_harvest", cond: "is_ripe()" }]);
  const c1Run = await executeDraft(L, mC1, saved, saved.assisted);
  assert.equal(c1Run.attempt.success, true);
  assert.equal(saved.mastered, true, "unexposed challenge-1 grants mastery");

  // Reload round-trip preserves mastery & attempts (with trace array for Early.profile)
  const reloaded = Early.profile(plain(saved));
  L.mission(baseMission, reloaded);
  assert.equal(reloaded.mastered, true);
  assert.ok(reloaded.attempts.length >= 3);
  assert.ok(reloaded.attempts.every((a) => Array.isArray(a.trace)));
  assert.equal(E.stateGate(reloaded, L.revision).mastered, true);

  // Archival from 1.8-13.2 and 1.7-13-evidence2
  for (const oldRev of ["1.8-13.2", "1.7-13-evidence2"]) {
    const legacyP = progress({
      contentRevision: oldRev,
      phase: "challenge",
      variant: 2,
      completed: true,
      mastered: true,
      guidedComplete: true,
      guidedEvidence: { contentRevision: oldRev, success: true },
      transferEvidence: { oldFp: { contentRevision: oldRev, success: true } },
      attempts: [{ id: "old-1", contentRevision: oldRev, success: true, trace: [] }],
      townDrafts: { "guided-0": { commands: [{ id: 1, action: "move" }] } }
    });
    L.mission(baseMission, legacyP);
    assert.equal(legacyP.contentRevision, L.revision);
    assert.equal(legacyP.phase, "guided");
    assert.equal(legacyP.variant, 0);
    assert.equal(legacyP.completed, false);
    assert.equal(legacyP.mastered, false);
    assert.equal(legacyP.attempts.length, 0);
    assert.ok(legacyP.contentArchives?.[oldRev], `${oldRev} must be archived`);
    assert.equal(legacyP.contentArchives[oldRev].attempts.length, 1);
  }
}

// ---------------------------------------------------------------------------
// 6. UI Non-Leak rule, post-run trace table, editing helpers, and XSS safety
// ---------------------------------------------------------------------------
{
  const { L, UI, baseMission, progress } = await createHarness();
  const p = progress();
  const m = L.mission(baseMission, p);

  // Initial UI render + builder + map must NOT leak ripeCount or ripe plot cells
  const htmlBefore = UI.render(m, p, {});
  const buildBefore = UI.builder(m, p, {});
  const mapBefore = UI.map(m, null, null);

  assert.equal(/early-evidence-disclosure|early-call-table/.test(htmlBefore), false, "no trace table before running");
  assert.equal(/熟 \(True\)|青 \(False\)/.test(htmlBefore), false, "no ripe booleans before running");
  assert.equal(/熟麦[^。]*4|共\s*4\s*块|4\s*块熟/.test(htmlBefore + buildBefore.feedback), false, "must not reveal ripeCount");
  assert.match(buildBefore.feedback, /农田共 8 块/);
  assert.equal(buildBefore.hideFunctionTab, true);

  const cellSize = 26;
  const plotSvgSnippets = m.town.plots.map((pl) => {
    const x = pl.at.x * cellSize;
    const y = pl.at.y * cellSize;
    const re = new RegExp(`<g><rect x="${x + 1}" y="${y + 1}"[^>]*><text x="${x + 13}" y="${y + 17}"[^>]*>([^<]+)</text></g>`);
    const match = mapBefore.match(re);
    assert.ok(match, `map SVG must render plot ${pl.id} at (${pl.at.x},${pl.at.y})`);
    assert.equal(match[1], "麦");
    // Normalize coordinates away to assert visual identity between ripe=true and ripe=false plots
    return match[0].replaceAll(`x="${x + 1}"`, 'x="X"').replaceAll(`x="${x + 13}"`, 'x="TX"');
  });
  assert.equal(new Set(plotSvgSnippets).size, 1, "ALL unharvested plots (ripe & unripe) must look 100% identical on 2D map");

  for (const hint of m.early.hints) {
    assert.equal(/F[1-8]|第\s*[1-8]\s*块|奇数|偶数|1、3/.test(hint), false, `hint must not leak which plots are ripe: ${hint}`);
  }

  // Clicking if_harvest starts with empty condition (not pre-filled with is_ripe())
  L.edit(m, p, { action: "add", value: "if_harvest" });
  assert.equal(L.draft(p).commands[0].cond, "", "if_harvest must not prefill condition");
  const builtIf = UI.builder(m, p, {});
  assert.match(builtIf.list, /<option value="" selected>请选择条件<\/option>/);

  // Edit mechanics: replace preserving ID, undo, clear, remove, loopCount, loopCond
  const ifId = L.draft(p).commands[0].id;
  L.edit(m, p, { action: "select", value: String(ifId) });
  assert.equal(L.draft(p).selected, ifId);
  L.edit(m, p, { action: "add", value: "repeat" });
  assert.equal(L.draft(p).commands[0].id, ifId, "replace preserves slot ID");
  assert.equal(L.draft(p).commands[0].action, "repeat");
  L.edit(m, p, { action: "undo" });
  assert.equal(L.draft(p).commands[0].action, "if_harvest");

  L.edit(m, p, { action: "clear" });
  assert.equal(L.draft(p).commands.length, 0);

  // Also test remove-loop-cmd and remove on repeat card
  const tmpLoopId = buildRepeat(L, m, p, 4, ["move", "left"]);
  const tmpBodyId = L.draft(p).commands[0].body[1].id;
  L.edit(m, p, { action: "remove-loop-cmd", value: `${tmpLoopId}:${tmpBodyId}` });
  assert.equal(L.draft(p).commands[0].body.length, 1);
  L.edit(m, p, { action: "remove", value: String(tmpLoopId) });
  assert.equal(L.draft(p).commands.length, 0);

  // Run partial inspection (repeat 3) and confirm trace table ONLY reveals visited plots F1..F3
  buildRepeat(L, m, p, 3, ["move", { action: "if_harvest", cond: "is_ripe()" }]);
  await executeDraft(L, m, p, false);
  const htmlAfterPartial = UI.render(m, p, {});
  assert.match(htmlAfterPartial, /early-call-table/);
  assert.match(htmlAfterPartial, /<span>F1<\/span>\s*<strong>熟 \(True\)<\/strong>\s*<strong>harvest\(\)<\/strong>\s*<b class="is-ok">已收割 \(\+1麦\)<\/b>/);
  assert.match(htmlAfterPartial, /<span>F2<\/span>\s*<strong>青 \(False\)<\/strong>\s*<strong>跳过<\/strong>\s*<b class="is-ok">保留青苗<\/b>/);
  assert.match(htmlAfterPartial, /<span>F3<\/span>\s*<strong>熟 \(True\)<\/strong>/);
  for (const unvisited of ["F4", "F5", "F6", "F7", "F8"]) {
    assert.equal(htmlAfterPartial.includes(`<span>${unvisited}</span>`), false, `unvisited ${unvisited} must stay absent from trace table`);
  }

  // Unconditional harvest failure renders 枯草 + 未检查 in trace table
  L.edit(m, p, { action: "clear" });
  buildRepeat(L, m, p, 2, ["move", "harvest"]);
  await executeDraft(L, m, p, false);
  const htmlAfterWaste = UI.render(m, p, {});
  assert.match(htmlAfterWaste, /<span>F2<\/span>\s*<strong>未检查<\/strong>\s*<strong>harvest\(\)<\/strong>\s*<b class="is-bad">误割成枯草<\/b>/);

  // XSS escaping in notice & storage
  const xssBuild = UI.builder(m, p, { notice: "<img src=x onerror=alert(1)>" });
  assert.equal(xssBuild.feedback.includes("<img"), false);
  assert.match(xssBuild.feedback, /&lt;img src=x onerror=alert\(1\)&gt;/);
  const xssRender = UI.render(m, p, { storage: "<script>evil()</script>" });
  assert.equal(xssRender.includes("<script>evil"), false);
  assert.match(xssRender, /&lt;script&gt;evil\(\)&lt;\/script&gt;/);
}

// ---------------------------------------------------------------------------
// 7. world-scene.js 3D rendering test (!diorama) across all 4 scenarios (< 1500 meshes, 0 warnings)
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
    add(...kids) {
      for (const child of kids) {
        if (child) this.children.push(child);
      }
    }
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
    scale() { return this; }
    computeVertexNormals() { return this; }
    computeBoundingSphere() { return this; }
    toNonIndexed() {
      return {
        getAttribute: () => ({ array: new Float32Array(3), itemSize: 3 })
      };
    }
    setAttribute(name, attr) { this.attributes[name] = attr; }
  }
  class MockShape {
    moveTo() {}
    lineTo() {}
    quadraticCurveTo() {}
    bezierCurveTo() {}
    closePath() {}
  }

  let capturedScene = null;
  const THREE = {
    WebGLRenderer: class {
      constructor() { this.shadowMap = {}; }
      setPixelRatio() {}
      setClearColor() {}
      setSize() {}
      render(sc) { capturedScene = sc; }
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
    Mesh: class extends MockNode { constructor(geo, mat) { super(); this.isMesh = true; this.geometry = geo; this.material = mat; } },
    Sprite: class extends MockNode { constructor() { super(); this.isSprite = true; } },
    Fog: class {},
    PerspectiveCamera: class extends MockNode {
      constructor() { super(); this.matrixWorld = {}; this.aspect = 1; }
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
    MeshPhysicalMaterial: class {},
    MeshStandardMaterial: class {},
    MeshBasicMaterial: class {},
    SpriteMaterial: class {},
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

  const warnings = [];
  const origWarn = console.warn;
  console.warn = (...args) => warnings.push(args.map(String).join(" "));

  try {
    const { L, baseMission, progress } = await createHarness();
    const ctx3d = makeContext({
      THREE,
      document: {
        hidden: false,
        createElement: () => ({ width: 128, height: 128, getContext: () => fakePaint })
      },
      matchMedia: () => ({ matches: true }),
      requestAnimationFrame: () => 0
    });
    await loadScripts(ctx3d, [
      "signal-runner-node/town-rules.js",
      "signal-runner-node/world-props/registry.js",
      "signal-runner-node/world-props/town.js",
      "signal-runner-node/world-props/crop-plot.js",
      "signal-runner-node/world-props/windmill.js",
      "signal-runner-node/world-props/bakery.js",
      "signal-runner-node/world-props/canal.js",
      "signal-runner-node/world-props/plank-bridge.js",
      "signal-runner-node/world-scene.js"
    ]);

    const canvas = {
      clientWidth: 960,
      clientHeight: 640,
      isConnected: true,
      getBoundingClientRect: () => ({ width: 960, height: 640 })
    };
    const scene = ctx3d.CodeQuestWorldScene.create(canvas, {});
    assert.equal(scene.ok, true);

    // Spy on CodeQuestWorldProps.build to verify real 3D prop nodes built by world-scene.js
    const builtKinds = new Map();
    const cropNodes = [];
    const origBuild = ctx3d.CodeQuestWorldProps.build;
    ctx3d.CodeQuestWorldProps.build = (kind, propCtx, prop, runtime) => {
      const node = origBuild(kind, propCtx, prop, runtime);
      if (node) {
        builtKinds.set(kind, (builtKinds.get(kind) || 0) + 1);
        if (kind === "crop-plot") cropNodes.push({ prop, node });
      }
      return node;
    };

    const statesToCheck = [
      { phase: "guided", variant: 0 },
      { phase: "challenge", variant: 0 },
      { phase: "challenge", variant: 1 },
      { phase: "challenge", variant: 2 }
    ];

    for (const st of statesToCheck) {
      const m = L.mission(baseMission, progress({ contentRevision: L.revision, phase: st.phase, variant: st.variant }));
      for (const doneMode of ["initial", "harvested", "mixed-wasted"]) {
        const townState = plain(m.town);
        if (doneMode === "harvested") {
          townState.plots.forEach((pl) => {
            if (pl.ripe) {
              pl.state = "harvested";
              pl.ripe = false;
            }
          });
        } else if (doneMode === "mixed-wasted") {
          townState.plots.forEach((pl, idx) => {
            if (idx % 2 === 0) pl.state = "harvested";
            else pl.state = "wasted";
            pl.ripe = false;
          });
        }
        const simState = {
          x: m.startOverride.x,
          y: m.startOverride.y,
          dir: m.startDir,
          shield: 0,
          path: [],
          collected: new Set(),
          town: townState,
          grid: makeSimGrid(m.grid, m.startOverride)
        };
        capturedScene = null;
        scene.render(simState, m, {});
        assert.ok(capturedScene, `scene.render must render ${st.phase}-${st.variant} (${doneMode})`);
        let meshCount = 0;
        capturedScene.traverse((node) => {
          if (node.isMesh) meshCount += 1;
        });
        assert.ok(meshCount > 40, `expected > 40 meshes on ${st.phase}-${st.variant}, got ${meshCount}`);
        assert.ok(meshCount < 1500, `expected < 1500 meshes on ${st.phase}-${st.variant}, got ${meshCount}`);
      }
    }
    for (const expectedKind of [
      "crop-plot", "windmill", "bakery", "house", "house-blue", "stall", "canal", "plank-bridge", "crates", "pines"
    ]) {
      assert.ok((builtKinds.get(expectedKind) || 0) >= 1, `expected prop ${expectedKind} to be built`);
    }
    const ripeCrop = cropNodes.find((entry) => entry.prop.plot?.state === "planted" && entry.prop.plot?.ripe === true);
    const unripeCrop = cropNodes.find((entry) => entry.prop.plot?.state === "planted" && entry.prop.plot?.ripe === false);
    const harvestedCrop = cropNodes.find((entry) => entry.prop.plot?.state === "harvested");
    const wastedCrop = cropNodes.find((entry) => entry.prop.plot?.state === "wasted");
    assert.ok(ripeCrop && unripeCrop && harvestedCrop && wastedCrop, "must render ripe, unripe, harvested, and wasted 3D crop plots");
    let ripeMeshes = 0;
    let unripeMeshes = 0;
    ripeCrop.node.traverse((n) => { if (n.isMesh) ripeMeshes += 1; });
    unripeCrop.node.traverse((n) => { if (n.isMesh) unripeMeshes += 1; });
    assert.notEqual(ripeMeshes, unripeMeshes, "3D crop-plot geometry distinguishes ripe wheat vs unripe sprout");
    assert.equal(warnings.length, 0, `expected 0 console warnings during 3D render, got: ${warnings.join(" | ")}`);
  } finally {
    console.warn = origWarn;
  }
}

// ---------------------------------------------------------------------------
// 8. Static content guards across lesson-13.js and lesson-13-ui.js
// ---------------------------------------------------------------------------
{
  const files = [
    "signal-runner-node/town-lessons/lesson-13.js",
    "signal-runner-node/town-lessons/lesson-13-ui.js"
  ];
  for (const file of files) {
    const src = await read(file);
    assert.equal(/\.worldProps\b/.test(src), false, `${file} must never read .worldProps`);
    assert.equal(/["'`][^"'`]*\.(js|html|css|png|webp|svg|woff2)(?:[?#][^"'`]*)?["'`]/i.test(src), false, `${file} must not hardcode asset filenames`);
    assert.equal(/\bbeacon\b|宝石|中继站/i.test(src), false, `${file} must not use forbidden beacon/gem terms`);
  }
}

console.log("lesson-13: all tests passed.");
