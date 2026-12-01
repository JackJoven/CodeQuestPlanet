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
  "signal-runner-node/python-runtime-core.js",
  "signal-runner-node/world-rules.js",
  "signal-runner-node/learning-evidence.js",
  "signal-runner-node/structured-lessons.js",
  "signal-runner-node/town-rules.js",
  "signal-runner-node/town-actions/registry.js",
  "signal-runner-node/town-actions/farm.js",
  "signal-runner-node/progressive-lessons.js",
  "signal-runner-node/progressive-lessons-ui.js",
  "signal-runner-node/course-data.js",
  "signal-runner-node/v16-course-overrides.js",
  "signal-runner-node/early-lessons.js",
  "signal-runner-node/town-lessons/lesson-07.js",
  "signal-runner-node/town-lessons/lesson-07-ui.js"
];

for (const file of scripts) {
  vm.runInContext(await read(file), ctx, { filename: file });
}

const E = ctx.CodeQuestEarlyLessons;
const Ev = ctx.CodeQuestEvidence;
const Rules = ctx.CodeQuestTownRules;
const WorldRules = ctx.CodeQuestWorldRules;
const adapter = ctx.CodeQuestStructuredLessons.get(7);
const L = ctx.CodeQuestTownLesson07;
const UI = ctx.CodeQuestTownLesson07UI;
const base = ctx.SignalRunnerCourseData.missions[6];

let passed = 0;
function check(name, fn) {
  fn();
  passed += 1;
  console.log(`✓ ${name}`);
}

async function runWithConfig(p, fields, commands, options = {}) {
  let m = adapter.mission(base, p, options);
  const d = adapter.draft(p);
  if (fields) {
    d.fields = { ...fields };
  }
  d.commands = commands.map((action, idx) => ({ id: idx + 1, action }));
  d.nextId = d.commands.length + 1;
  d.selected = null;
  m = adapter.mission(base, p, options);
  const execution = await adapter.compile(m, plain(d), ctx.Sk);
  const attempt = adapter.assess(m, plain(d), execution, Boolean(p.assisted));
  adapter.record(p, attempt);
  return { p, m, d, execution, attempt };
}

async function runReference(p, options = {}) {
  let m = adapter.mission(base, p, options);
  adapter.reference(m, p);
  m = adapter.mission(base, p, options);
  const d = adapter.draft(p);
  const execution = await adapter.compile(m, plain(d), ctx.Sk);
  const attempt = adapter.assess(m, plain(d), execution, Boolean(p.assisted));
  adapter.record(p, attempt);
  return { p, m, d, execution, attempt };
}

function countWalkable(grid, terrain) {
  let count = 0;
  grid.forEach((row, y) => {
    [...row].forEach((tile, x) => {
      if (["_", " ", "#", "~"].includes(tile)) return;
      if (WorldRules.height(terrain, { x, y }) === 0) count += 1;
    });
  });
  return count;
}

function allSluiceCombos(s) {
  const optsA = s.sluices.sluiceA.options.map((o) => o.value);
  const optsB = s.sluices.sluiceB.options.map((o) => o.value);
  const optsC = s.sluices.sluiceC.options.map((o) => o.value);
  const combos = [];
  for (const sluiceA of optsA) {
    for (const sluiceB of optsB) {
      for (const sluiceC of optsC) {
        combos.push({ sluiceA, sluiceB, sluiceC });
      }
    }
  }
  return combos;
}

const DIRS = ["N", "E", "S", "W"];
const DIR_VEC = { N: [0, -1], E: [1, 0], S: [0, 1], W: [-1, 0] };

// BFS pathfinder on runtimeTerrain (respecting gates & dynamic oneWays) to generate valid detour paths in tests
function findActionPath(grid, terrain, start, startDir, goals, openSwitchAt = null) {
  const startState = { x: start.x, y: start.y, dir: startDir, gateOpen: false };
  const bfsStep = (fromState, target, gateOpen) => {
    const queue = [{ x: fromState.x, y: fromState.y, dir: fromState.dir, cmds: [] }];
    const seen = new Set([`${fromState.x},${fromState.y},${fromState.dir}`]);
    const world = { grid };
    const gates = gateOpen ? { G_WATER: true } : {};
    while (queue.length > 0) {
      const cur = queue.shift();
      if (cur.x === target.x && cur.y === target.y) {
        return { x: cur.x, y: cur.y, dir: cur.dir, cmds: cur.cmds };
      }
      const dirIdx = DIRS.indexOf(cur.dir);
      const nextStates = [
        { x: cur.x, y: cur.y, dir: DIRS[(dirIdx + 3) % 4], action: "left" },
        { x: cur.x, y: cur.y, dir: DIRS[(dirIdx + 1) % 4], action: "right" }
      ];
      const [vx, vy] = DIR_VEC[cur.dir];
      const nx = cur.x + vx;
      const ny = cur.y + vy;
      if (!WorldRules.movement(world, terrain, { x: cur.x, y: cur.y, gates }, { x: nx, y: ny })) {
        nextStates.push({ x: nx, y: ny, dir: cur.dir, action: "move" });
      }
      for (const ns of nextStates) {
        const key = `${ns.x},${ns.y},${ns.dir}`;
        if (seen.has(key)) continue;
        seen.add(key);
        queue.push({ ...ns, cmds: [...cur.cmds, ns.action] });
      }
    }
    return null;
  };

  let cur = { x: startState.x, y: startState.y, dir: startState.dir };
  let gateOpen = false;
  const fullCmds = [];
  if (openSwitchAt) {
    const step = bfsStep(cur, openSwitchAt, gateOpen);
    assert.ok(step, "switch must be reachable");
    fullCmds.push(...step.cmds, "switch");
    cur = { x: step.x, y: step.y, dir: step.dir };
    gateOpen = true;
  }
  for (const goal of goals) {
    const step = bfsStep(cur, goal.at, gateOpen);
    assert.ok(step, `goal ${goal.id} must be reachable via detour`);
    fullCmds.push(...step.cmds, "plant");
    cur = { x: step.x, y: step.y, dir: step.dir };
  }
  return fullCmds;
}

// ---------------------------------------------------------------------------
// 0. Static guards, supersede registration, town config & fingerprint invariance
// ---------------------------------------------------------------------------
{
  const srcLesson = await read("signal-runner-node/town-lessons/lesson-07.js");
  const srcUi = await read("signal-runner-node/town-lessons/lesson-07-ui.js");

  check("lesson-07 source & UI satisfy static guards (zero worldProps reads, zero asset literals, zero beacon/gem)", () => {
    for (const [label, src] of [["lesson-07.js", srcLesson], ["lesson-07-ui.js", srcUi]]) {
      assert.equal(/(?:\?\.|\.)\s*worldProps\b(?!\s*=(?!=))/.test(src), false, `${label} must not read .worldProps`);
      assert.equal(/\[\s*["'`]worldProps["'`]\s*\](?!\s*=(?!=))/.test(src), false, `${label} must not bracket-read worldProps`);
      assert.equal(/\{[^}]*\bworldProps\b[^}]*\}\s*=(?!=)/.test(src), false, `${label} must not destructure worldProps`);
      assert.equal(/\bbeacon\b/i.test(src), false, `${label} must not mention beacon`);
      assert.equal(/宝石|中继站/.test(src), false, `${label} must not mention gem or relay station wording`);
      for (const match of src.matchAll(/(["'])([^"'\n]+)\1/g)) {
        assert.equal(
          /\.(?:css|html|js|png|jpg|jpeg|webp|gif|svg|ico)(?:[?#].*)?$/i.test(match[2]),
          false,
          `${label} must not contain quoted asset literal: ${match[2]}`
        );
      }
    }
  });

  check("supersede registered lesson 7 with revision 2.2-07.1, canal town config, and required palette", () => {
    assert.equal(base.id, "course-07");
    assert.equal(adapter.revision, "2.2-07.1");
    assert.equal(L.revision, "2.2-07.1");
    assert.equal(typeof UI.render, "function");
    assert.equal(typeof UI.builder, "function");
    assert.equal(typeof UI.map, "function");
    assert.equal(ctx.CodeQuestStructuredLessons.forRevision("2.2-07.1").revision, "2.2-07.1");
    assert.deepEqual(plain(L.ALLOWED), ["move", "left", "right", "switch", "plant"]);
    assert.equal(L.ACTIONS.switch.code, "activate_switch()");
    assert.equal(L.ACTIONS.plant.code, "plant()");

    const p = E.profile();
    const m = adapter.mission(base, p);
    assert.equal(m.town.version, "2.2");
    assert.equal(m.town.requireWaterGate, "G_WATER");
    assert.equal(Boolean(m.town.diorama), false);
    assert.equal(m.town.plots.length, 3);
    assert.equal(m.terrain.switches.length, 1);
    assert.equal(m.terrain.switches[0].id, "SW_WATER");
    assert.equal(m.terrain.gates.length, 1);
    assert.equal(m.terrain.gates[0].id, "G_WATER");
    assert.equal(m.terrain.gates[0].switchId, "SW_WATER");
    assert.deepEqual(plain(m.terrain.oneWays), []);
  });

  check("guided + 3 variants pass terrain/town validation, unique fingerprints, and STRICT fingerprint invariance across all d.fields", () => {
    const scenarios = [
      { name: "guided", phase: "guided", variant: 0 },
      { name: "challenge-0", phase: "challenge", variant: 0 },
      { name: "challenge-1", phase: "challenge", variant: 1 },
      { name: "challenge-2", phase: "challenge", variant: 2 }
    ];
    const fps = new Set();
    const startDirs = new Set();

    for (const sc of scenarios) {
      const p = E.profile();
      adapter.mission(base, p);
      p.phase = sc.phase;
      p.variant = sc.variant;
      const mBase = adapter.mission(base, p);
      const baseFp = Ev.fingerprint(mBase);
      assert.equal(fps.has(baseFp), false, `${sc.name} must have unique semantic fingerprint`);
      fps.add(baseFp);
      startDirs.add(mBase.startDir);

      const active = mBase.grid.flatMap((r) => [...r]).filter((t) => t !== "_").length;
      const walkable = countWalkable(mBase.grid, mBase.terrain);
      assert.ok(active >= 15, `${sc.name} active tiles >= 15`);
      assert.ok(walkable >= 15, `${sc.name} walkable tiles >= 15`);
      assert.ok(
        mBase.town.plots.length >= 3 && mBase.town.plots.length <= 4,
        `${sc.name} must have 3-4 plots (got ${mBase.town.plots.length})`
      );

      WorldRules.validate({ grid: mBase.grid }, mBase.terrain);
      assert.equal(Rules.validate(mBase.town, mBase.grid), true);

      const s = L.scenario(sc.phase, sc.variant);
      const combos = allSluiceCombos(s);
      let feasibleCount = 0;
      let pureCycleCount = 0;
      let pureDryCount = 0;

      for (const combo of combos) {
        adapter.edit(mBase, p, { field: "sluiceA", value: combo.sluiceA });
        adapter.edit(mBase, p, { field: "sluiceB", value: combo.sluiceB });
        adapter.edit(mBase, p, { field: "sluiceC", value: combo.sluiceC });
        const mUpdated = adapter.mission(base, p);
        assert.equal(
          Ev.fingerprint(mUpdated),
          baseFp,
          `${sc.name} fingerprint MUST remain invariant for fields ${JSON.stringify(combo)}`
        );

        const sim = mUpdated.townLessonMeta.canalSim;
        WorldRules.validate({ grid: mUpdated.grid }, { ...mUpdated.terrain, oneWays: sim.oneWays });
        if (!sim.hasCycle && sim.dryPlots.length === 0) feasibleCount += 1;
        if (sim.hasCycle && sim.dryPlots.length === 0) pureCycleCount += 1;
        if (!sim.hasCycle && sim.dryPlots.length > 0) pureDryCount += 1;
      }

      assert.equal(feasibleCount, 1, `${sc.name} must have exactly 1 feasible sluice combo`);
      assert.ok(pureCycleCount >= 1, `${sc.name} must have a pure-cycle sluice combo`);
      assert.ok(pureDryCount >= 1, `${sc.name} must have a pure-dry-plot sluice combo`);
    }

    assert.equal(startDirs.size, 4, "guided + 3 variants must cover all 4 start directions (N/E/S/W)");

    // Genuine mission terrain/town mutations still alter fingerprint
    const pCheck = E.profile();
    const m0 = adapter.mission(base, pCheck);
    const fp0 = Ev.fingerprint(m0);
    const mutGate = plain(m0);
    mutGate.town.requireWaterGate = "G_OTHER";
    assert.notEqual(Ev.fingerprint(mutGate), fp0);
    const mutPlot = plain(m0);
    mutPlot.town.plots[0].at.x += 1;
    assert.notEqual(Ev.fingerprint(mutPlot), fp0);
  });
}

// ---------------------------------------------------------------------------
// 1. Guided + 3 Challenge variants pass cleanly and grant mastered === true
// ---------------------------------------------------------------------------
{
  const pG = E.profile();
  const resG = await runReference(pG);
  check("guided: feasible sluices + switch + patrol planting succeeds cleanly", () => {
    assert.equal(resG.execution.error, null, resG.execution.error);
    assert.equal(resG.attempt.worldSuccess, true);
    assert.equal(resG.attempt.success, true, resG.attempt.failure);
    assert.equal(resG.attempt.canal.hasCycle, false);
    assert.deepEqual(plain(resG.attempt.canal.dryPlots), []);
    assert.equal(resG.attempt.canal.waterGateOpen, true);
    assert.equal(resG.attempt.canal.seededPlots.length, 3);
    assert.equal(pG.guidedComplete, true);
    assert.equal(pG.mastered, false);
  });

  for (const variant of [0, 1, 2]) {
    const p = E.profile();
    await runReference(p);
    p.phase = "challenge";
    p.variant = variant;
    const mC = adapter.mission(base, p);
    p.assisted = false;
    // Clear exposure from reference() on guided before testing clean transfer
    const resC = await runWithConfig(p, mC.townLessonMeta.refFields, mC.townLessonMeta.refCommands);
    check(`challenge V${variant}: passes in real Skulpt and grants mastered === true`, () => {
      assert.equal(resC.execution.error, null, resC.execution.error);
      assert.equal(resC.attempt.worldSuccess, true);
      assert.equal(resC.attempt.success, true, resC.attempt.failure);
      assert.equal(resC.attempt.canal.hasCycle, false);
      assert.deepEqual(plain(resC.attempt.canal.dryPlots), []);
      assert.equal(resC.attempt.canal.seededPlots.length, mC.town.plots.length);
      assert.equal(p.mastered, true);
    });
  }
}

// ---------------------------------------------------------------------------
// 2. Misconceptions & Real Skulpt Enforcement
// ---------------------------------------------------------------------------
{
  // 2a. Cycle sluices (E, E, W) + hand-crafted detour seeding ALL plots -> worldSuccess=true, success=false (hasCycle)
  const pCycle = E.profile();
  const mCycle = adapter.mission(base, pCycle);
  const cycleFields = { sluiceA: "E", sluiceB: "E", sluiceC: "W" };
  const sGuided = L.scenario("guided", 0);
  const cycleSim = L.simulateCanalNetwork(sGuided, cycleFields);
  const cycleCmds = findActionPath(
    mCycle.grid,
    { ...mCycle.terrain, oneWays: cycleSim.oneWays },
    mCycle.startOverride,
    mCycle.startDir,
    mCycle.town.plots,
    mCycle.townLessonMeta.switchAt
  );
  const resCycle = await runWithConfig(pCycle, cycleFields, cycleCmds);
  check("misconception: cycle sluice configuration fails concept gate (hasCycle) even when all plots are seeded", () => {
    assert.equal(resCycle.execution.error, null, resCycle.execution.error);
    assert.equal(resCycle.attempt.worldSuccess, true);
    assert.equal(resCycle.attempt.success, false);
    assert.equal(resCycle.attempt.canal.hasCycle, true);
    assert.deepEqual(plain(resCycle.attempt.canal.dryPlots), []);
    assert.match(resCycle.attempt.failure, /回路/);
    assert.equal(pCycle.guidedComplete, false);
  });

  // 2b. Dry-plot sluices (E, S, S) skipping F2 + hand-crafted detour seeding ALL plots -> worldSuccess=true, success=false (dryPlots)
  const pDry = E.profile();
  const mDry = adapter.mission(base, pDry);
  const dryFields = { sluiceA: "E", sluiceB: "S", sluiceC: "S" };
  const drySim = L.simulateCanalNetwork(sGuided, dryFields);
  const dryCmds = findActionPath(
    mDry.grid,
    { ...mDry.terrain, oneWays: drySim.oneWays },
    mDry.startOverride,
    mDry.startDir,
    mDry.town.plots,
    mDry.townLessonMeta.switchAt
  );
  const resDry = await runWithConfig(pDry, dryFields, dryCmds);
  check("misconception: dry-plot sluice configuration fails concept gate (dryPlots) even when all plots are seeded", () => {
    assert.equal(resDry.execution.error, null, resDry.execution.error);
    assert.equal(resDry.attempt.worldSuccess, true);
    assert.equal(resDry.attempt.success, false);
    assert.equal(resDry.attempt.canal.hasCycle, false);
    assert.deepEqual(plain(resDry.attempt.canal.dryPlots), ["F2"]);
    assert.match(resDry.attempt.failure, /F2/);
    assert.match(resDry.attempt.failure, /缺水|没通到水|干涸/);
    assert.equal(pDry.guidedComplete, false);
  });

  // 2c. Also verify a second dry-plot configuration skipping F1 & F2 (S, E, S)
  const pDryTwo = E.profile();
  const mDryTwo = adapter.mission(base, pDryTwo);
  const dryTwoFields = { sluiceA: "S", sluiceB: "E", sluiceC: "S" };
  const dryTwoSim = L.simulateCanalNetwork(sGuided, dryTwoFields);
  const dryTwoCmds = findActionPath(
    mDryTwo.grid,
    { ...mDryTwo.terrain, oneWays: dryTwoSim.oneWays },
    mDryTwo.startOverride,
    mDryTwo.startDir,
    mDryTwo.town.plots,
    mDryTwo.townLessonMeta.switchAt
  );
  const resDryTwo = await runWithConfig(pDryTwo, dryTwoFields, dryTwoCmds);
  check("misconception: skipping upstream sluice leaves F1 & F2 dry and fails concept gate", () => {
    assert.equal(resDryTwo.attempt.worldSuccess, true);
    assert.equal(resDryTwo.attempt.success, false);
    assert.deepEqual(plain(resDryTwo.attempt.canal.dryPlots), ["F1", "F2"]);
  });

  // 2d. Walking against oneWay arrow in Skulpt -> "这是单向通道，只能沿箭头通过。"
  const pWrongWay = E.profile();
  const wrongWayCmds = [
    "move", "switch", "move",
    "right", "move", "left",
    "move", "move", "plant",
    "left", "left", "move" // tries to go back from (5,2) -> (4,2) against (4,2)->(5,2) oneWay!
  ];
  const resWrongWay = await runWithConfig(pWrongWay, { sluiceA: "E", sluiceB: "E", sluiceC: "S" }, wrongWayCmds);
  check("misconception: moving against oneWays arrow triggers Skulpt wrong-way error", () => {
    assert.ok(resWrongWay.execution.error);
    assert.equal(resWrongWay.execution.error, "这是单向通道，只能沿箭头通过。");
    const lastEvt = resWrongWay.execution.events.at(-1);
    assert.equal(lastEvt.type, "collision-fail");
    assert.equal(lastEvt.failureKind, "terrain");
    assert.equal(resWrongWay.attempt.worldSuccess, false);
    assert.equal(resWrongWay.attempt.success, false);
  });

  // 2e. Calling plant() without activate_switch() -> Skulpt dry-plot failure & F1 becomes wasted
  const pDryPlant = E.profile();
  const noSwitchCmds = [
    "move", "move",
    "right", "move", "left",
    "move", "move", "plant"
  ];
  const resDryPlant = await runWithConfig(pDryPlant, { sluiceA: "E", sluiceB: "E", sluiceC: "S" }, noSwitchCmds);
  check("misconception: calling plant() before activate_switch() triggers Skulpt dry-plot and wastes the plot", () => {
    assert.ok(resDryPlant.execution.error);
    assert.match(resDryPlant.execution.error, /水渠还没放水/);
    const lastEvt = resDryPlant.execution.events.at(-1);
    assert.equal(lastEvt.type, "town-plant");
    assert.equal(lastEvt.failure, "dry-plot");
    assert.deepEqual(plain(resDryPlant.attempt.canal.wastedPlots), ["F1"]);
    assert.equal(resDryPlant.attempt.worldSuccess, false);
    assert.equal(resDryPlant.attempt.success, false);
  });

  // 2f. Walking into closed G_WATER gate without activate_switch()
  const pClosedGate = E.profile();
  const resClosedGate = await runWithConfig(pClosedGate, { sluiceA: "E", sluiceB: "E", sluiceC: "S" }, ["right", "move"]);
  check("misconception: walking into closed G_WATER triggers Skulpt gate-closed collision", () => {
    assert.ok(resClosedGate.execution.error);
    assert.match(resClosedGate.execution.error, /门还没有打开/);
    assert.equal(resClosedGate.execution.events.at(-1).type, "collision-fail");
    assert.equal(resClosedGate.attempt.worldSuccess, false);
  });

  // 2g. Program blocker errors: unset sluices and empty commands
  const pBlock = E.profile();
  const mBlock = adapter.mission(base, pBlock);
  const dBlock = adapter.draft(pBlock);
  check("program() throws exact Chinese blocker messages for unset sluices and empty program", () => {
    assert.throws(() => adapter.source(mBlock, plain(dBlock)), /请先在上方设定 3 个水闸的水流方向/);
    dBlock.fields = { sluiceA: "E", sluiceB: "E", sluiceC: "S" };
    assert.throws(() => adapter.source(mBlock, plain(dBlock)), /请先加入指令卡片，让 Nova 开水闸并巡检播种/);
  });

  // 2h. Challenge V0, V1, V2 cycle & dry-plot detours also fail concept gate with clear diagnostics
  for (const variant of [0, 1, 2]) {
    const sVar = L.scenario("challenge", variant);
    const combos = allSluiceCombos(sVar);
    const cycleFields = combos.find((f) => {
      const sim = L.simulateCanalNetwork(sVar, f);
      return sim.hasCycle && sim.dryPlots.length === 0;
    });
    const dryFields = combos.find((f) => {
      const sim = L.simulateCanalNetwork(sVar, f);
      return !sim.hasCycle && sim.dryPlots.length > 0;
    });

    for (const [kind, fields] of [["cycle", cycleFields], ["dry", dryFields]]) {
      const pVar = E.profile();
      adapter.mission(base, pVar);
      pVar.phase = "challenge";
      pVar.variant = variant;
      const mVar = adapter.mission(base, pVar);
      const sim = L.simulateCanalNetwork(sVar, fields);
      const cmds = findActionPath(
        mVar.grid,
        { ...mVar.terrain, oneWays: sim.oneWays },
        mVar.startOverride,
        mVar.startDir,
        mVar.town.plots,
        mVar.townLessonMeta.switchAt
      );
      const resVar = await runWithConfig(pVar, fields, cmds);
      check(`challenge V${variant} (${kind} detour): seeds all plots (worldSuccess=true) yet fails concept gate`, () => {
        assert.equal(resVar.execution.error, null, resVar.execution.error);
        assert.equal(resVar.attempt.worldSuccess, true);
        assert.equal(resVar.attempt.success, false);
        if (kind === "cycle") {
          assert.equal(resVar.attempt.canal.hasCycle, true);
          assert.match(resVar.attempt.failure, /回路/);
        } else {
          assert.ok(resVar.attempt.canal.dryPlots.length > 0);
          assert.match(resVar.attempt.failure, /缺水|没通到水|干涸/);
        }
      });
    }
  }
}

// ---------------------------------------------------------------------------
// 3. Strong-hint isolation, refresh recovery, legacy 1.8-07.3 archive & edit
// ---------------------------------------------------------------------------
{
  const p = E.profile();
  const mG = adapter.mission(base, p);
  p.assisted = true;
  Ev.expose(p, mG, 3, true);
  const gAssisted = await runReference(p);
  assert.equal(gAssisted.attempt.success, true);
  assert.equal(p.guidedComplete, true);
  assert.equal(p.mastered, false);

  // Assist on challenge V0 -> must NOT grant mastery even after re-entering V0
  p.phase = "challenge";
  p.variant = 0;
  const mC0 = adapter.mission(base, p);
  p.assisted = true;
  Ev.expose(p, mC0, 3, true);
  await runReference(p);
  assert.equal(p.mastered, false);

  p.phase = "guided";
  adapter.mission(base, p);
  p.phase = "challenge";
  p.variant = 0;
  adapter.mission(base, p);
  assert.equal(p.assisted, true, "re-entering exposed V0 restores assisted=true");
  await runReference(p);
  assert.equal(p.mastered, false);

  // Unexposed V1 solved cleanly -> mastered === true
  p.phase = "challenge";
  p.variant = 1;
  const mC1 = adapter.mission(base, p);
  assert.equal(p.assisted, false);
  await runWithConfig(p, mC1.townLessonMeta.refFields, mC1.townLessonMeta.refCommands);
  assert.equal(p.mastered, true);

  // Refresh recovery round-trip via E.profile(JSON.parse(JSON.stringify(p)))
  const reloaded = E.profile(JSON.parse(JSON.stringify(p)));
  adapter.reconcile(reloaded);
  const reloadedM = adapter.mission(base, reloaded);
  check("strong-hint isolation and refresh persistence via E.profile survive round-trip", () => {
    assert.equal(reloaded.contentRevision, "2.2-07.1");
    assert.equal(reloaded.mastered, true);
    assert.ok(reloaded.attempts.length >= 4);
    assert.ok(Object.keys(reloaded.townDrafts || {}).length >= 3);
    assert.deepEqual(plain(adapter.draft(reloaded).fields), plain(mC1.townLessonMeta.refFields));
    assert.equal(reloadedM.early.key, mC1.early.key);
    assert.equal(adapter.feedback(reloadedM, reloaded, reloaded.attempts.at(-1)).includes("本课已掌握"), true);
  });
}

check("legacy 1.8-07.3 mastered profile is archived and not inherited into 2.2-07.1", () => {
  const legacy = E.profile();
  legacy.contentRevision = "1.8-07.3";
  legacy.mastered = true;
  legacy.completed = true;
  legacy.guidedComplete = true;
  legacy.guidedEvidence = { id: "old-7", contentRevision: "1.8-07.3", success: true };
  legacy.progressiveDrafts = { "7-guided-0": { commands: [{ id: 1, action: "move" }], fields: { target: "exit" } } };

  const mUp = adapter.mission(base, legacy);
  assert.equal(mUp.contentRevision, "2.2-07.1");
  assert.equal(legacy.contentRevision, "2.2-07.1");
  assert.equal(legacy.mastered, false);
  assert.equal(legacy.completed, false);
  assert.equal(legacy.guidedComplete, false);
  assert.equal(legacy.contentArchives["1.8-07.3"].guidedEvidence.id, "old-7");
  assert.equal(legacy.contentArchives["1.8-07.3"].progressiveDrafts["7-guided-0"].commands.length, 1);
});

check("edit handles sluice fields, add, select/replace, remove, undo, clear, and limit 36", () => {
  const p = E.profile();
  const m = adapter.mission(base, p);

  assert.equal(adapter.edit(m, p, { field: "sluiceA", value: "E" }).reset, true);
  assert.equal(adapter.draft(p).fields.sluiceA, "E");
  assert.equal(adapter.edit(m, p, { field: "sluiceA", value: "INVALID" }).reset, true);
  assert.equal(adapter.draft(p).fields.sluiceA, "");

  for (let i = 0; i < L.DEFAULT_LIMIT; i += 1) {
    assert.equal(adapter.edit(m, p, { action: "add", value: "move" }).reset, true);
  }
  const over = adapter.edit(m, p, { action: "add", value: "plant" });
  assert.equal(over.reset, false);
  assert.match(over.notice, /最多放 36 张/);

  const d = adapter.draft(p);
  const firstId = d.commands[0].id;
  adapter.edit(m, p, { action: "select", value: firstId });
  assert.equal(d.selected, firstId);
  adapter.edit(m, p, { action: "add", value: "switch" });
  assert.equal(d.commands[0].action, "switch");
  assert.equal(d.commands[0].id, firstId);
  assert.equal(d.selected, null);
  adapter.edit(m, p, { action: "undo" });
  assert.equal(d.commands[0].action, "move");
  adapter.edit(m, p, { action: "remove", value: firstId });
  assert.equal(d.commands.length, L.DEFAULT_LIMIT - 1);
  adapter.edit(m, p, { action: "clear" });
  assert.equal(d.commands.length, 0);
});

check("UI render, 3 sluice selects, live preview warnings, SVG map, builder, and XSS escaping", () => {
  const p = E.profile();
  let m = adapter.mission(base, p);

  // Unselected state
  const htmlUnset = adapter.render(m, p, { storage: "已自动保存", running: false });
  assert.match(htmlUnset, /data-lesson-field="sluiceA"/);
  assert.match(htmlUnset, /data-lesson-field="sluiceB"/);
  assert.match(htmlUnset, /data-lesson-field="sluiceC"/);
  assert.match(htmlUnset, /待设定/);

  // Cycle state preview
  adapter.edit(m, p, { field: "sluiceA", value: "E" });
  adapter.edit(m, p, { field: "sluiceB", value: "E" });
  adapter.edit(m, p, { field: "sluiceC", value: "W" });
  m = adapter.mission(base, p);
  const htmlCycle = adapter.render(m, p, {});
  assert.match(htmlCycle, /形成回路警告/);

  // Dry plot state preview (must render brown dry bed + dashed flow arrow)
  adapter.edit(m, p, { field: "sluiceC", value: "S" });
  adapter.edit(m, p, { field: "sluiceB", value: "S" });
  m = adapter.mission(base, p);
  const htmlDry = adapter.render(m, p, {});
  assert.match(htmlDry, /缺水警告.*F2/);
  assert.match(htmlDry, /#6c5b49/);
  assert.match(htmlDry, /stroke-dasharray="2\.5,2"/);

  // Feasible state preview + builder + XSS check
  adapter.edit(m, p, { field: "sluiceB", value: "E" });
  m = adapter.mission(base, p);
  adapter.reference(m, p);
  const view = adapter.builder(m, p, {
    running: false,
    notice: "测试<script>alert(1)</script>"
  });
  assert.equal(view.hideFunctionTab, true);
  assert.match(view.palette, /开总水闸/);
  assert.match(view.palette, /activate_switch\(\)/);
  assert.match(view.palette, /播种/);
  assert.match(view.palette, /plant\(\)/);
  assert.match(view.feedback, /全田贯通/);
  assert.match(view.feedback, /&lt;script&gt;alert\(1\)&lt;\/script&gt;/);

  const htmlFull = adapter.render(m, p, {
    playback: {
      event: {
        line: 9,
        programStep: "command-9",
        message: "第 9 行 plant()：在 F1 播下了种子。",
        state: {
          x: 5,
          y: 2,
          directionName: "E",
          gates: { G_WATER: true },
          town: {
            requireWaterGate: "G_WATER",
            plots: [
              { id: "F1", at: { x: 5, y: 2 }, state: "seeded", ripe: false },
              { id: "F2", at: { x: 8, y: 2 }, state: "empty", ripe: false },
              { id: "F3", at: { x: 10, y: 4 }, state: "wasted", ripe: false }
            ]
          }
        }
      }
    }
  });
  assert.match(htmlFull, /全田贯通/);
  assert.match(htmlFull, /#1776bd/);
  assert.match(htmlFull, /fill="#e6fbff"/);
  assert.match(htmlFull, /苗1/);
  assert.match(htmlFull, /空2/);
  assert.match(htmlFull, /枯3/);
  for (const label of ["源", "闸A", "闸B", "闸C", "门", "钮", "Nova"]) {
    assert.ok(htmlFull.includes(label), `SVG must include ${label}`);
  }
});

// ---------------------------------------------------------------------------
// 4. 3D world-scene.js rendering (< 1500 meshes, canal flowDir & flowing respond to d.fields)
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

  const sceneCtx = makeContext({
    THREE,
    location: { search: "?debug3d=1" },
    document: {
      hidden: false,
      createElement: () => ({ width: 128, height: 128, getContext: () => fakePaint })
    },
    matchMedia: () => ({ matches: true }),
    requestAnimationFrame: () => 0
  });
  for (const f of [
    "signal-runner-node/town-rules.js",
    "signal-runner-node/world-props/registry.js",
    "signal-runner-node/world-props/town.js",
    "signal-runner-node/world-props/canal.js",
    "signal-runner-node/world-props/crop-plot.js",
    "signal-runner-node/world-props/windmill.js",
    "signal-runner-node/world-scene.js"
  ]) {
    vm.runInContext(await read(f), sceneCtx, { filename: f });
  }

  const canvas = {
    clientWidth: 960,
    clientHeight: 640,
    isConnected: true,
    getBoundingClientRect: () => ({ width: 960, height: 640 })
  };
  const scene = sceneCtx.CodeQuestWorldScene.create(canvas, {});

  const makeSimState = (m) => {
    const voids = new Set();
    m.grid.forEach((row, y) => [...row].forEach((tile, x) => {
      if (tile === "_") voids.add(`${x},${y}`);
    }));
    return {
      x: m.startOverride.x,
      y: m.startOverride.y,
      dir: m.startDir,
      shield: 0,
      gates: { G_WATER: false },
      path: [{ ...m.startOverride }],
      collected: new Set(),
      grid: {
        width: m.grid[0].length,
        height: m.grid.length,
        start: { ...m.startOverride },
        relay: null,
        voids,
        waters: new Set(),
        walls: new Set(),
        hazards: new Set(),
        materials: new Map(),
        beacons: new Map()
      }
    };
  };

  // Render with wrong sluice (E, S, S) -> F2 branch canal P2 is dry (canalFlowing=false), sluice B flowDir="S"
  const p3d = E.profile();
  let m3d = adapter.mission(base, p3d);
  adapter.edit(m3d, p3d, { field: "sluiceA", value: "E" });
  adapter.edit(m3d, p3d, { field: "sluiceB", value: "S" });
  adapter.edit(m3d, p3d, { field: "sluiceC", value: "S" });
  m3d = adapter.mission(base, p3d);
  scene.render(makeSimState(m3d), m3d, {});
  const dryMeshCount = sceneCtx.__cqp3d.meshes;
  const canalsDryChoice = capturedScene.children[0].children.filter((n) => n.userData?.kind === "canal");
  const sluiceBNodeDry = canalsDryChoice.find((n) => Math.abs(n.position.x - 0.78) < 0.01 && Math.abs(n.position.z - (-0.78)) < 0.01)
    || canalsDryChoice.filter((n) => n.userData.flowDir === "S");
  assert.ok(sluiceBNodeDry);

  // Identify canals by their prop order in m3d.townLessonMeta.canalSim.canals
  const canalIdxP2 = m3d.townLessonMeta.canalSim.canals.findIndex((c) => c.id === "P2");
  const canalIdxB = m3d.townLessonMeta.canalSim.canals.findIndex((c) => c.id === "B");
  const p2Before = canalsDryChoice[canalIdxP2];
  const bBefore = canalsDryChoice[canalIdxB];

  // Switch sluiceB to "E" -> P2 becomes flowing=true and B flowDir becomes "E"
  adapter.edit(m3d, p3d, { field: "sluiceB", value: "E" });
  m3d = adapter.mission(base, p3d);
  scene.render(makeSimState(m3d), m3d, {
    playback: {
      event: {
        state: {
          x: 10,
          y: 4,
          directionName: "S",
          gates: { G_WATER: true },
          town: {
            requireWaterGate: "G_WATER",
            plots: m3d.town.plots.map((pl) => ({ ...pl, state: "seeded" }))
          }
        }
      }
    }
  });
  const flowMeshCount = sceneCtx.__cqp3d.meshes;
  const canalsFlowChoice = capturedScene.children[0].children.filter((n) => n.userData?.kind === "canal");
  const p2After = canalsFlowChoice[canalIdxP2];
  const bAfter = canalsFlowChoice[canalIdxB];
  const plotsAfter = capturedScene.children[0].children.filter((n) => n.userData?.plotId);
  const windmillAfter = capturedScene.children[0].children.find((n) => n.userData?.kind === "windmill");

  check("3D world-scene renders !diorama canal network (< 1500 meshes), canal flowDir/flowing track d.fields, and crop-plot/windmill respond", () => {
    assert.ok(dryMeshCount > 0 && dryMeshCount < 1500, `dryMeshCount=${dryMeshCount}`);
    assert.ok(flowMeshCount > 0 && flowMeshCount < 1500, `flowMeshCount=${flowMeshCount}`);
    assert.equal(bBefore.userData.flowDir, "S");
    assert.equal(p2Before.userData.canalFlowing, false);
    assert.equal(bAfter.userData.flowDir, "E");
    assert.equal(p2After.userData.canalFlowing, true);
    assert.equal(plotsAfter.length, 3);
    assert.equal(plotsAfter.every((n) => n.userData.plotState === "seeded"), true);
    assert.equal(windmillAfter?.userData?.fastSpin, true);
  });
}

console.log(`lesson-07: ${passed} checks passed.`);
