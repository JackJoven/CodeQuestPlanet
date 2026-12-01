import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";

const root = new URL("../../", import.meta.url);
const read = (path) => readFile(new URL(path, root), "utf8");
const plain = (value) => JSON.parse(JSON.stringify(value));

function makeContext(search = "?lesson=course-07&ver=2.3") {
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

const LESSON_SCRIPTS = [
  "signal-runner-node/vendor/skulpt-1.2.0.min.js",
  "signal-runner-node/world-rules.js",
  "signal-runner-node/learning-evidence.js",
  "signal-runner-node/structured-lessons.js",
  "signal-runner-node/town-rules.js",
  "signal-runner-node/town-actions/registry.js",
  "signal-runner-node/town-actions/farm.js",
  "signal-runner-node/python-runtime-core.js",
  "signal-runner-node/foundation-lessons.js",
  "signal-runner-node/foundation-lessons-ui.js",
  "signal-runner-node/navigation-lessons.js",
  "signal-runner-node/navigation-lessons-ui.js",
  "signal-runner-node/progressive-lessons.js",
  "signal-runner-node/progressive-lessons-ui.js",
  "signal-runner-node/course-data.js",
  "signal-runner-node/v16-course-overrides.js",
  "signal-runner-node/early-lessons.js",
  "signal-runner-node/town-lessons/lesson-07.js",
  "signal-runner-node/town-lessons-v23/lesson-07.js",
  "signal-runner-node/town-lessons-v23/lesson-07-ui.js"
];

async function bootEnv(search = "?lesson=course-07&ver=2.3") {
  const ctx = makeContext(search);
  for (const file of LESSON_SCRIPTS) {
    vm.runInContext(await read(file), ctx, { filename: file });
  }
  return ctx;
}

const ctx = await bootEnv("?lesson=course-07&ver=2.3");
const E = ctx.CodeQuestEarlyLessons;
const Ev = ctx.CodeQuestEvidence;
const SL = ctx.CodeQuestStructuredLessons;
const WorldRules = ctx.CodeQuestWorldRules;
const TownRules = ctx.CodeQuestTownRules;
const base = ctx.SignalRunnerCourseData.missions.find((item) => item.id === "course-07");
const v23Adapter = SL.getVariant("2.3", 7);
const v23UI = ctx.CodeQuestTownV23Lesson07UI;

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

function applyProgram(m, p, fields, commands, adapter = v23Adapter) {
  if (fields) {
    for (const [field, value] of Object.entries(fields)) {
      adapter.edit(m, p, { field, value });
    }
  }
  adapter.edit(m, p, { action: "clear" });
  for (const item of commands || []) {
    const action = typeof item === "string" ? item : item?.action;
    adapter.edit(m, p, { action: "add", value: action });
  }
  return adapter.draft(p, m);
}

async function runLesson(p, prepare, options = {}, adapter = v23Adapter) {
  let m = adapter.mission(base, p, options);
  let d = adapter.draft(p, m);
  if (prepare) {
    const res = prepare(d, m, p);
    if (res) d = res;
  }
  m = adapter.mission(base, p, options);
  d = adapter.draft(p, m);
  const execution = await adapter.compile(m, plain(d), ctx.Sk);
  const attempt = adapter.assess(m, plain(d), execution, Boolean(p.assisted));
  adapter.record(p, attempt);
  return { p, m, d, execution, attempt };
}

function makeAllFieldsValid(m) {
  return plain(m.townLessonMeta.refFields);
}

// ---------------------------------------------------------------------------
// 1. Static compliance scan
// ---------------------------------------------------------------------------
await checkAsync("static compliance scan: zero .worldProps reads, zero forbidden literals/extensions", async () => {
  const logicSrc = await read("signal-runner-node/town-lessons-v23/lesson-07.js");
  const uiSrc = await read("signal-runner-node/town-lessons-v23/lesson-07-ui.js");

  for (const [label, src] of [["lesson-07.js", logicSrc], ["lesson-07-ui.js", uiSrc]]) {
    assert.equal(/\.worldProps\b/.test(src), false, `${label} must not read .worldProps`);
    assert.equal(/\bbeacon\b/i.test(src), false, `${label} must not contain 'beacon'`);
    assert.equal(/宝石|中继站/.test(src), false, `${label} must not mention 宝石/中继站`);
    assert.equal(
      /\.(?:js|mjs|cjs|html|htm|css|png|jpe?g|webp|svg|gif|bmp|ico)\b/i.test(src),
      false,
      `${label} must not contain file extension literals`
    );
  }
});

// ---------------------------------------------------------------------------
// 2. Multi-version route isolation & adapter/UI contract
// ---------------------------------------------------------------------------
check("registerVariant registers 2.3-07.1 cleanly without breaking default or 2.2 lesson 7", () => {
  assert.ok(base, "course-07 exists in SignalRunnerCourseData");
  assert.equal(base.id, "course-07");
  assert.ok(ctx.CodeQuestTownV23Lesson07, "exports CodeQuestTownV23Lesson07");
  assert.ok(v23UI, "exports CodeQuestTownV23Lesson07UI");
  assert.equal(v23Adapter.revision, "2.3-07.1");
  assert.equal(SL.get(7).revision, "2.3-07.1");
  assert.equal(SL.forRevision("2.3-07.1").revision, "2.3-07.1");

  for (const method of [
    "scenario", "evaluateCanalNetwork", "authorCommands", "program", "describeProgram",
    "mission", "draft", "source", "compile", "assess", "record", "reconcile",
    "edit", "feedback", "reference"
  ]) {
    assert.equal(typeof ctx.CodeQuestTownV23Lesson07[method], "function", `missing method ${method}`);
  }
  for (const uiMethod of ["render", "builder", "map"]) {
    assert.equal(typeof v23UI[uiMethod], "function", `missing UI method ${uiMethod}`);
  }

  ctx.location.search = "?lesson=course-07";
  assert.equal(SL.get(7).revision, "2.2-07.1");
  ctx.location.search = "?lesson=course-07&ver=2.2";
  assert.equal(SL.get(7).revision, "2.2-07.1");
  ctx.location.search = "?lesson=course-07&ver=2.3";
  assert.equal(SL.get(7).revision, "2.3-07.1");

  assert.throws(() => SL.registerVariant("2.3", 7, { ...v23Adapter, revision: "2.3-07.dup" }));
});

// ---------------------------------------------------------------------------
// 3. Structural & Rules validation across all 4 diorama maps
// ---------------------------------------------------------------------------
const scenariosList = [
  { phase: "guided", variant: 0, expectedPlots: 3 },
  { phase: "challenge", variant: 0, expectedPlots: 4 },
  { phase: "challenge", variant: 1, expectedPlots: 3 },
  { phase: "challenge", variant: 2, expectedPlots: 4 }
];

const builtScenarios = scenariosList.map(({ phase, variant, expectedPlots }) => {
  const p = E.profile();
  v23Adapter.mission(base, p);
  p.phase = phase;
  p.variant = variant;
  const m = v23Adapter.mission(base, p);
  return { phase, variant, expectedPlots, p, m };
});

check("all 4 diorama maps (9x8, 4 zones, bridges, stairs, valid WorldRules & TownRules, unique fingerprints)", () => {
  const dirs = new Set();
  const fingerprints = new Set();

  for (const { phase, variant, expectedPlots, m } of builtScenarios) {
    const tag = `${phase}-${variant}`;
    assert.equal(m.grid.length, 8, `${tag} height 8`);
    assert.ok(m.grid.every((row) => row.length === 9), `${tag} width 9`);

    let walkable = 0;
    for (const row of m.grid) {
      for (const ch of row) {
        if (!["_", " ", "~", "#"].includes(ch)) walkable += 1;
      }
    }
    assert.ok(walkable >= 15, `${tag} walkable >= 15 (got ${walkable})`);
    assert.equal(m.town.diorama, true, `${tag} diorama true`);
    assert.equal(m.town.requireWaterGate, "G_WATER", `${tag} requireWaterGate G_WATER`);

    const zones = Object.values(m.town.zones || {});
    for (const z of ["workshop", "plaza", "farm", "fort"]) {
      assert.ok(zones.includes(z), `${tag} has zone ${z}`);
    }

    assert.equal(m.town.plots.length, expectedPlots, `${tag} plot count`);
    assert.ok(m.terrain.switches.some((s) => s.id === "SW_WATER"), `${tag} SW_WATER`);
    assert.ok(m.terrain.gates.some((g) => g.id === "G_WATER"), `${tag} G_WATER`);

    const kinds = new Set((m.worldProps || []).map((prop) => prop.kind));
    assert.ok(kinds.has("canal"), `${tag} has canal props`);
    assert.ok(kinds.has("windmill"), `${tag} has windmill prop`);
    assert.ok(kinds.has("plank-bridge"), `${tag} has plank-bridge prop`);
    assert.ok(kinds.has("house-blue"), `${tag} has house-blue prop`);
    assert.ok(kinds.has("castle"), `${tag} has fort/castle prop`);

    const canals = m.worldProps.filter((prop) => prop.kind === "canal");
    assert.ok(canals.length >= 6, `${tag} has canal segments`);
    assert.ok(
      canals.every((c) => ["N", "E", "S", "W"].includes(c.flowDir) || ["x", "z"].includes(c.axis)),
      `${tag} unconfigured canals carry flowDir or axis`
    );

    const pCfg = E.profile();
    v23Adapter.mission(base, pCfg);
    pCfg.phase = phase;
    pCfg.variant = variant;
    let mCfg = v23Adapter.mission(base, pCfg);
    applyProgram(mCfg, pCfg, makeAllFieldsValid(mCfg), []);
    mCfg = v23Adapter.mission(base, pCfg);
    const canalsCfg = mCfg.worldProps.filter((prop) => prop.kind === "canal");
    assert.ok(canalsCfg.every((c) => ["N", "E", "S", "W"].includes(c.flowDir)), `${tag} configured canals all carry flowDir`);

    assert.ok((m.terrain.stairs || []).length >= 1, `${tag} has terrain.stairs`);
    for (const hKey of Object.keys(m.terrain.heights || {})) {
      const [hx, hy] = hKey.split(",").map(Number);
      const tile = m.grid[hy]?.[hx];
      assert.ok(!["_", " ", "~", "#"].includes(tile), `${tag} height key ${hKey} on walkable tile`);
    }

    WorldRules.validate({ grid: m.grid, start: m.startOverride, startDir: m.startDir, terrain: m.terrain }, m.terrain);
    assert.equal(TownRules.validate(m.town, m.grid), true, `${tag} TownRules valid`);

    // Runtime terrain with reference oneWays must also pass WorldRules
    const simValid = ctx.CodeQuestTownV23Lesson07.evaluateCanalNetwork(m, m.townLessonMeta.refFields);
    const runtimeTerrain = { ...m.terrain, oneWays: simValid.oneWays };
    WorldRules.validate({ grid: m.grid, start: m.startOverride, startDir: m.startDir, terrain: runtimeTerrain }, runtimeTerrain);

    dirs.add(m.startDir);
    fingerprints.add(Ev.fingerprint(m));
  }

  assert.equal(dirs.size, 4, "all 4 scenarios start facing distinct directions");
  assert.equal(fingerprints.size, 4, "all 4 scenarios produce unique fingerprints");
  const bridgeV1 = builtScenarios[2].m.worldProps.find((p) => p.kind === "plank-bridge");
  assert.equal(bridgeV1.axis, "z", "challenge V1 bridge axis is z");
});

// ---------------------------------------------------------------------------
// 4. Fingerprint Invariance Iron Law across d.fields and program edits
// ---------------------------------------------------------------------------
check("fingerprint, grid, base terrain, semanticConstraints, and town stay strictly invariant across d.fields", () => {
  for (const { phase, variant } of scenariosList) {
    const baseP = E.profile();
    v23Adapter.mission(base, baseP);
    baseP.phase = phase;
    baseP.variant = variant;

    const mEmpty = v23Adapter.mission(base, plain(baseP));
    const fpEmpty = Ev.fingerprint(mEmpty);
    const snapEmpty = {
      grid: JSON.stringify(mEmpty.grid),
      terrain: JSON.stringify(mEmpty.terrain),
      semanticConstraints: JSON.stringify(mEmpty.semanticConstraints),
      town: JSON.stringify(mEmpty.town)
    };

    const meta = mEmpty.townLessonMeta;
    const altCombo = {
      sluiceA: meta.canalNetwork.sluices.sluiceA.options[1].value,
      sluiceB: meta.canalNetwork.sluices.sluiceB.options[1].value,
      sluiceC: meta.canalNetwork.sluices.sluiceC.options[1].value
    };

    for (const combo of [meta.refFields, altCombo]) {
      const pTest = plain(baseP);
      applyProgram(mEmpty, pTest, combo, ["move", "switch", "left"]);
      const mChanged = v23Adapter.mission(base, pTest);

      assert.equal(Ev.fingerprint(mChanged), fpEmpty, `${phase}-${variant} fingerprint unchanged`);
      assert.equal(JSON.stringify(mChanged.grid), snapEmpty.grid);
      assert.equal(JSON.stringify(mChanged.terrain), snapEmpty.terrain);
      assert.equal(JSON.stringify(mChanged.semanticConstraints), snapEmpty.semanticConstraints);
      assert.equal(JSON.stringify(mChanged.town), snapEmpty.town);
      assert.notEqual(
        JSON.stringify(mChanged.townLessonMeta.canalSim.oneWays),
        JSON.stringify(mEmpty.townLessonMeta.canalSim.oneWays),
        `${phase}-${variant} dynamic oneWays updated in canalSim`
      );
    }

    // Mutating actual map semantics MUST change fingerprint
    const mutatedPlot = plain(mEmpty);
    mutatedPlot.town.plots[0].at.x += 1;
    assert.notEqual(Ev.fingerprint(mutatedPlot), fpEmpty, "plot mutation alters fingerprint");

    const mutatedGate = plain(mEmpty);
    mutatedGate.town.requireWaterGate = "G_OTHER";
    assert.notEqual(Ev.fingerprint(mutatedGate), fpEmpty, "requireWaterGate mutation alters fingerprint");
  }
});

// ---------------------------------------------------------------------------
// 5. Directed-graph BFS truth table across all 4 scenarios
// ---------------------------------------------------------------------------
check("deterministic directed-graph BFS computes irrigatedPlots, dryPlots, hasCycle, and canal flowing flags", () => {
  const L7 = ctx.CodeQuestTownV23Lesson07;

  // Guided truth table
  const mG = builtScenarios[0].m;
  const gEmpty = L7.evaluateCanalNetwork(mG, {});
  assert.equal(gEmpty.configured, false);
  assert.deepEqual(plain(gEmpty.dryPlots), ["F2", "F3"]);
  assert.equal(gEmpty.oneWays.length, 0);

  for (const validFields of [
    { sluiceA: "S", sluiceB: "W", sluiceC: "S" },
    { sluiceA: "N", sluiceB: "E", sluiceC: "S" },
    { sluiceA: "S", sluiceB: "E", sluiceC: "S" }
  ]) {
    const sim = L7.evaluateCanalNetwork(mG, validFields);
    assert.equal(sim.configured, true);
    assert.equal(sim.allIrrigated, true, `guided ${JSON.stringify(validFields)} allIrrigated`);
    assert.equal(sim.hasCycle, false, `guided ${JSON.stringify(validFields)} !hasCycle`);
    assert.deepEqual(plain(sim.dryPlots), []);
  }

  const gCycle = L7.evaluateCanalNetwork(mG, { sluiceA: "S", sluiceB: "W", sluiceC: "N" });
  assert.equal(gCycle.allIrrigated, true);
  assert.equal(gCycle.hasCycle, true);
  assert.deepEqual(plain(gCycle.dryPlots), []);

  const gDryF2 = L7.evaluateCanalNetwork(mG, { sluiceA: "N", sluiceB: "W", sluiceC: "S" });
  assert.equal(gDryF2.allIrrigated, false);
  assert.equal(gDryF2.hasCycle, false);
  assert.deepEqual(plain(gDryF2.dryPlots), ["F2"]);
  assert.equal(gDryF2.canals.find((c) => c.segmentId === "sluiceA").reached, false);
  assert.equal(gDryF2.canals.find((c) => c.segmentId === "sluiceB").reached, false);
  assert.equal(gDryF2.canals.find((c) => c.segmentId === "sluiceC").reached, true);

  const gDryF3 = L7.evaluateCanalNetwork(mG, { sluiceA: "S", sluiceB: "E", sluiceC: "N" });
  assert.equal(gDryF3.allIrrigated, false);
  assert.equal(gDryF3.hasCycle, false);
  assert.deepEqual(plain(gDryF3.dryPlots), ["F3"]);

  // Challenge V0, V1, V2 truth table
  const cases = [
    {
      m: builtScenarios[1].m,
      valid: { sluiceA: "S", sluiceB: "E", sluiceC: "S" },
      cycle: { sluiceA: "S", sluiceB: "E", sluiceC: "N" },
      dry: { sluiceA: "N", sluiceB: "E", sluiceC: "S" }
    },
    {
      m: builtScenarios[2].m,
      valid: { sluiceA: "N", sluiceB: "E", sluiceC: "E" },
      cycle: { sluiceA: "N", sluiceB: "E", sluiceC: "W" },
      dry: { sluiceA: "S", sluiceB: "E", sluiceC: "W" }
    },
    {
      m: builtScenarios[3].m,
      valid: { sluiceA: "W", sluiceB: "S", sluiceC: "W" },
      cycle: { sluiceA: "W", sluiceB: "S", sluiceC: "E" },
      dry: { sluiceA: "E", sluiceB: "S", sluiceC: "W" }
    }
  ];

  for (const { m, valid, cycle, dry } of cases) {
    const sOk = L7.evaluateCanalNetwork(m, valid);
    assert.equal(sOk.allIrrigated, true);
    assert.equal(sOk.hasCycle, false);

    const sCyc = L7.evaluateCanalNetwork(m, cycle);
    assert.equal(sCyc.allIrrigated, true);
    assert.equal(sCyc.hasCycle, true);

    const sDry = L7.evaluateCanalNetwork(m, dry);
    assert.equal(sDry.allIrrigated, false);
    assert.ok(sDry.dryPlots.length > 0);
  }
});

// ---------------------------------------------------------------------------
// 6. Real Skulpt execution: reference passes, alternative paths, mastery, & failure semantics
// ---------------------------------------------------------------------------
await checkAsync("guided + all 3 challenge reference solutions run cleanly in Skulpt and achieve mastery", async () => {
  const p = E.profile();
  v23Adapter.mission(base, p);

  const rGuided = await runLesson(p, (d, m, prof) => {
    applyProgram(m, prof, makeAllFieldsValid(m), ctx.CodeQuestTownV23Lesson07.authorCommands("guided", 0));
  });
  assert.equal(rGuided.attempt.worldSuccess, true, "guided worldSuccess");
  assert.equal(rGuided.attempt.success, true, "guided success");
  assert.equal(rGuided.attempt.canalEvidence.windmillFast, true, "guided windmillFast");
  assert.equal(p.guidedComplete, true);
  assert.equal(p.mastered, false, "guided alone does not unlock mastery");

  // Run each challenge variant independently; V0 unlocks mastery
  for (const variant of [0, 1, 2]) {
    const prof = variant === 0 ? p : (() => {
      const x = E.profile();
      v23Adapter.mission(base, x);
      x.guidedComplete = true;
      x.guidedEvidence = plain(p.guidedEvidence);
      return x;
    })();
    prof.phase = "challenge";
    prof.variant = variant;

    const cmds = ctx.CodeQuestTownV23Lesson07.authorCommands("challenge", variant);
    const res = await runLesson(prof, (d, m, targetP) => {
      applyProgram(m, targetP, makeAllFieldsValid(m), cmds);
    });
    assert.equal(res.attempt.worldSuccess, true, `V${variant} worldSuccess`);
    assert.equal(res.attempt.success, true, `V${variant} success`);
    assert.equal(res.attempt.canalEvidence.windmillFast, true, `V${variant} windmillFast`);
    assert.equal(res.execution.finalState.gates.G_WATER, true, `V${variant} G_WATER open`);
    assert.ok(res.execution.finalState.town.plots.every((pl) => pl.state === "seeded"), `V${variant} all plots seeded`);
    assert.equal(prof.mastered, true, `V${variant} achieves mastery`);
  }
});

await checkAsync("guided alternative valid sluice configs & routes pass cleanly in Skulpt", async () => {
  // Alt 1: { sluiceA: "N", sluiceB: "E", sluiceC: "S" } -> J0 -> J3(F3) -> J2(F2) -> J1(F1)
  const alt1Cmds = [
    "move", "switch", "right", "move",
    "left", "move", "move",
    "right", "move", "move", "move", "plant",
    "left", "move", "move", "plant",
    "left", "move", "move", "move", "plant"
  ];
  const p1 = E.profile();
  v23Adapter.mission(base, p1);
  const res1 = await runLesson(p1, (d, m, prof) => {
    applyProgram(m, prof, { sluiceA: "N", sluiceB: "E", sluiceC: "S" }, alt1Cmds);
  });
  assert.equal(res1.attempt.worldSuccess, true, "alt1 worldSuccess");
  assert.equal(res1.attempt.success, true, "alt1 success");

  // Alt 2: { sluiceA: "S", sluiceB: "E", sluiceC: "S" } -> J0 -> J1(F1) -> J0 -> J3(F3) -> J2(F2)
  const alt2Cmds = [
    "move", "switch", "right", "move",
    "left", "move", "move", "move", "move", "plant",
    "left", "left", "move", "move",
    "left", "move", "move", "move", "plant",
    "left", "move", "move", "plant"
  ];
  const p2 = E.profile();
  v23Adapter.mission(base, p2);
  const res2 = await runLesson(p2, (d, m, prof) => {
    applyProgram(m, prof, { sluiceA: "S", sluiceB: "E", sluiceC: "S" }, alt2Cmds);
  });
  assert.equal(res2.attempt.worldSuccess, true, "alt2 worldSuccess");
  assert.equal(res2.attempt.success, true, "alt2 success");
});

await checkAsync("failure cases: unconfigured, cycle, dry-plot, reverse oneWays on all 3 sluices, dry-plot no switch, off-plot, cliff, limit", async () => {
  const L7 = ctx.CodeQuestTownV23Lesson07;
  const baseGuided = builtScenarios[0].m;

  // Unconfigured sluice throws on source()
  const pEmpty = E.profile();
  const mEmpty = v23Adapter.mission(base, pEmpty);
  assert.throws(() => v23Adapter.source(mEmpty, v23Adapter.draft(pEmpty, mEmpty)), /分水闸/);

  // Cycle config plants all plots cleanly (worldSuccess = true) yet success = false & feedback cites 回路
  const pCyc = E.profile();
  v23Adapter.mission(base, pCyc);
  const rCyc = await runLesson(pCyc, (d, m, prof) => {
    applyProgram(m, prof, { sluiceA: "S", sluiceB: "W", sluiceC: "N" }, ctx.CodeQuestTownV23Lesson07.authorCommands("guided", 0));
  });
  assert.equal(rCyc.attempt.worldSuccess, true, "cycle plants all plots");
  assert.equal(rCyc.attempt.success, false, "cycle fails concept gate");
  assert.equal(rCyc.attempt.canalEvidence.hasCycle, true);
  assert.equal(rCyc.attempt.canalEvidence.windmillFast, false, "windmillFast stays false on cycle");
  const fbCyc = v23Adapter.feedback(rCyc.m, pCyc, rCyc.attempt);
  assert.match(fbCyc, /回路/);

  // Dry-plot config ({ N, W, S }): real Skulpt run hits reverse sluiceA arrow, AND all-seeded execution still fails concept gate
  const pDry = E.profile();
  v23Adapter.mission(base, pDry);
  const dryFields = { sluiceA: "N", sluiceB: "W", sluiceC: "S" };
  const rDryWalk = await runLesson(pDry, (d, m, prof) => {
    applyProgram(m, prof, dryFields, ctx.CodeQuestTownV23Lesson07.authorCommands("guided", 0));
  });
  assert.equal(rDryWalk.attempt.worldSuccess, false);
  assert.match(String(rDryWalk.attempt.failure || ""), /这是单向通道，只能沿箭头通过/);

  // Synthetic all-seeded execution on dry-plot config proves concept gate + feedback independently catch dryPlots
  const mDry = v23Adapter.mission(base, pDry);
  const dDry = v23Adapter.draft(pDry, mDry);
  const fakeSeededExec = {
    source: "# synthetic",
    error: null,
    finalState: {
      gates: { G_WATER: true },
      town: {
        requireWaterGate: "G_WATER",
        plots: mDry.town.plots.map((pl) => ({ ...pl, state: "seeded" }))
      }
    },
    events: [
      { type: "switch" },
      ...mDry.town.plots.map(() => ({ type: "town-plant" }))
    ]
  };
  const dryAssess = v23Adapter.assess(mDry, dDry, fakeSeededExec, false);
  assert.equal(dryAssess.worldSuccess, true);
  assert.equal(dryAssess.success, false);
  assert.deepEqual(plain(dryAssess.canalEvidence.dryPlots), ["F2"]);
  const fbDry = v23Adapter.feedback(mDry, pDry, dryAssess);
  assert.match(fbDry, /干涸漏田/);

  // Reverse oneWays collision verified individually for sluiceA, sluiceB, sluiceC
  const reverseCases = [
    {
      label: "sluiceA reverse",
      fields: { sluiceA: "N", sluiceB: "W", sluiceC: "S" },
      cmds: ["move", "switch", "right", "move", "left", "move", "move", "move", "move", "right", "move"] // J1(6,2)->(6,3) against N arrow
    },
    {
      label: "sluiceB reverse",
      fields: { sluiceA: "S", sluiceB: "W", sluiceC: "S" },
      cmds: ["move", "switch", "right", "move", "left", "move", "move", "right", "move", "move", "move", "left", "move"] // J3(4,5)->(5,5) against W arrow
    },
    {
      label: "sluiceC reverse",
      fields: { sluiceA: "S", sluiceB: "W", sluiceC: "N" },
      cmds: ["move", "switch", "right", "move", "left", "move", "move", "right", "move"] // J0(4,2)->(4,3) against N arrow
    }
  ];
  for (const rc of reverseCases) {
    const pr = E.profile();
    v23Adapter.mission(base, pr);
    const res = await runLesson(pr, (d, m, prof) => {
      applyProgram(m, prof, rc.fields, rc.cmds);
    });
    assert.equal(res.attempt.worldSuccess, false, `${rc.label} halts`);
    assert.match(String(res.attempt.failure || ""), /这是单向通道，只能沿箭头通过/, `${rc.label} message`);
  }

  // Skipping activate_switch() triggers dry-plot + wasted plot state
  const pNoSwitch = E.profile();
  v23Adapter.mission(base, pNoSwitch);
  const noSwitchCmds = ["move", "right", "move", "left", "move", "move", "move", "move", "plant"];
  const rNoSwitch = await runLesson(pNoSwitch, (d, m, prof) => {
    applyProgram(m, prof, makeAllFieldsValid(m), noSwitchCmds);
  });
  assert.equal(rNoSwitch.attempt.worldSuccess, false);
  assert.equal(rNoSwitch.attempt.success, false);
  assert.equal(rNoSwitch.attempt.errorCode, "dry-plot");
  assert.equal(rNoSwitch.execution.finalState.town.plots.find((pl) => pl.id === "F1").state, "wasted", "plot becomes wasted");
  const fbNoSw = v23Adapter.feedback(rNoSwitch.m, pNoSwitch, rNoSwitch.attempt);
  assert.match(fbNoSw, /水闸还没打开放水|SW_WATER/);

  // Calling plant() off-plot emits no-plot
  const pOffPlot = E.profile();
  v23Adapter.mission(base, pOffPlot);
  const rOffPlot = await runLesson(pOffPlot, (d, m, prof) => {
    applyProgram(m, prof, makeAllFieldsValid(m), ["move", "switch", "plant"]);
  });
  assert.equal(rOffPlot.attempt.worldSuccess, false);
  assert.equal(rOffPlot.attempt.errorCode, "no-plot");

  // Stepping onto closed gate fails; stepping off H=1 cliff (1,2)->(2,2) after opening gate hits no-stairs error
  const pGateLock = E.profile();
  v23Adapter.mission(base, pGateLock);
  const rGateLock = await runLesson(pGateLock, (d, m, prof) => {
    applyProgram(m, prof, makeAllFieldsValid(m), ["right", "move"]);
  });
  assert.equal(rGateLock.attempt.worldSuccess, false);
  assert.match(String(rGateLock.attempt.failure || ""), /门还没有打开/);

  const pCliff = E.profile();
  v23Adapter.mission(base, pCliff);
  const rCliff = await runLesson(pCliff, (d, m, prof) => {
    applyProgram(m, prof, makeAllFieldsValid(m), ["move", "switch", "left", "left", "move", "left", "move", "left", "move"]);
  });
  assert.equal(rCliff.attempt.worldSuccess, false);
  assert.match(String(rCliff.attempt.failure || ""), /高差之间没有相连台阶/);

  // Program exceeding action limit is rejected by edit() and source()
  const pLimit = E.profile();
  const mLimit = v23Adapter.mission(base, pLimit);
  for (const [f, v] of Object.entries(makeAllFieldsValid(mLimit))) v23Adapter.edit(mLimit, pLimit, { field: f, value: v });
  for (let i = 0; i < mLimit.limit; i += 1) {
    assert.equal(v23Adapter.edit(mLimit, pLimit, { action: "add", value: "left" }).reset, true);
  }
  const rejected = v23Adapter.edit(mLimit, pLimit, { action: "add", value: "left" });
  assert.equal(rejected.reset, false);
  assert.match(rejected.notice, /最多放/);
  const overCommands = vm.runInContext(
    JSON.stringify(Array.from({ length: mLimit.limit + 2 }, (_, idx) => ({ id: idx + 1, action: "left" }))),
    ctx
  );
  assert.throws(() => v23Adapter.source(mLimit, { fields: makeAllFieldsValid(mLimit), commands: overCommands }), /最多放/);
  assert.equal(typeof L7.evaluateCanalNetwork(baseGuided, makeAllFieldsValid(mLimit)).oneWays.length, "number");
});

// ---------------------------------------------------------------------------
// 7. Strong-hint isolation & JSON reload persistence
// ---------------------------------------------------------------------------
await checkAsync("reference() strong-hint isolation blocks V0 mastery even across field edits; unexposed V1 unlocks mastery & survives JSON reload", async () => {
  const p = E.profile();
  v23Adapter.mission(base, p);

  await runLesson(p, (d, m, prof) => {
    applyProgram(m, prof, makeAllFieldsValid(m), ctx.CodeQuestTownV23Lesson07.authorCommands("guided", 0));
  });
  assert.equal(p.guidedComplete, true);

  // Switch to challenge V0 and trigger reference()
  p.phase = "challenge";
  p.variant = 0;
  let mV0 = v23Adapter.mission(base, p);
  const refAns = v23Adapter.reference(mV0, p);
  assert.ok(refAns && Array.isArray(refAns.commands) && refAns.commands.length > 0);
  assert.equal(p.assisted, true);
  assert.equal(p.semanticExposures[Ev.fingerprint(mV0)].assisted, true);

  // Mutate fields back & forth and pass V0 manually -> must remain assisted and NOT grant mastery!
  v23Adapter.edit(mV0, p, { field: "sluiceA", value: "N" });
  const rV0 = await runLesson(p, (d, m, prof) => {
    applyProgram(m, prof, makeAllFieldsValid(m), ctx.CodeQuestTownV23Lesson07.authorCommands("challenge", 0));
  });
  assert.equal(rV0.attempt.success, true, "V0 completes technically");
  assert.equal(rV0.attempt.assisted, true, "V0 remains tainted by reference()");
  assert.equal(p.mastered, false, "V0 reference taint blocks mastery");

  // Switch to unexposed V1 and pass cleanly -> grants mastery!
  p.phase = "challenge";
  p.variant = 1;
  const rV1 = await runLesson(p, (d, m, prof) => {
    applyProgram(m, prof, makeAllFieldsValid(m), ctx.CodeQuestTownV23Lesson07.authorCommands("challenge", 1));
  });
  assert.equal(rV1.attempt.assisted, false);
  assert.equal(rV1.attempt.success, true);
  assert.equal(p.mastered, true);

  // JSON reload roundtrip + reconcile
  const reloaded = E.profile(plain(p));
  assert.equal(reloaded.mastered, false, "raw E.profile resets mastered before reconcile");
  SL.forRevision(reloaded.contentRevision).reconcile(reloaded);
  assert.equal(reloaded.mastered, true, "reconcile restores mastered === true after JSON reload");

  // Switching back to tainted V0 and reloading keeps mastery earned on V1
  reloaded.variant = 0;
  v23Adapter.mission(base, reloaded);
  assert.equal(reloaded.assisted, true, "V0 stays flagged assisted after reload");
  assert.equal(reloaded.mastered, true, "earned mastery remains valid");

  // Missing proof fails reconcile cleanly
  const tampered = plain(p);
  delete tampered.transferEvidence;
  const pTampered = E.profile(tampered);
  v23Adapter.reconcile(pTampered);
  assert.equal(pTampered.mastered, false, "missing transferEvidence cannot claim mastery");
});

// ---------------------------------------------------------------------------
// 8. UI, builder, edit validation & XSS escaping checks
// ---------------------------------------------------------------------------
check("lesson-07-ui renders 3 sluice selects, diagnostic card, 4-zone SVG map, builder buttons, and escapes XSS", () => {
  const p = E.profile();
  let m = v23Adapter.mission(base, p);

  // Pre-run: zero disclosure, 3 sluice selects, diagnostic card, SVG markers
  const preHtml = v23UI.render(m, p, {});
  assert.match(preHtml, /data-lesson-field="sluiceA"/);
  assert.match(preHtml, /data-lesson-field="sluiceB"/);
  assert.match(preHtml, /data-lesson-field="sluiceC"/);
  assert.match(preHtml, /水网流向诊断卡/);
  assert.equal(/early-evidence-disclosure/.test(preHtml), false, "pre-run hides evidence disclosure");

  // Invalid sluice value rejected gracefully
  v23Adapter.edit(m, p, { field: "sluiceA", value: "<script>alert(1)</script>" });
  m = v23Adapter.mission(base, p);
  assert.equal(m.townLessonMeta.canalSim.fields.sluiceA, "", "invalid sluice value is rejected");

  // Set valid fields & check builder + SVG map
  applyProgram(m, p, makeAllFieldsValid(m), ["move", "switch"]);
  m = v23Adapter.mission(base, p);
  const builderObj = v23UI.builder(m, p);
  assert.equal(builderObj.count, 2);
  assert.equal(builderObj.hideFunctionTab, true);
  for (const cmd of ["move", "left", "right", "switch", "plant"]) {
    assert.ok(builderObj.palette.includes(`data-value="${cmd}"`), `builder palette includes ${cmd}`);
  }
  assert.equal(builderObj.palette.includes("pick(") || builderObj.palette.includes("collect"), false, "builder excludes disallowed commands");
  assert.match(builderObj.list, /move\(\)/);
  assert.match(builderObj.list, /activate_switch\(\)/);

  const svgHtml = v23UI.map(m, null, {});
  for (const marker of ["源", "闸", "门", "阶", "桥", "渠", "田", "风车", "Nova"]) {
    assert.ok(svgHtml.includes(marker), `SVG map includes marker '${marker}'`);
  }
  assert.match(svgHtml, /<svg\b/);
  assert.match(svgHtml, /深蓝水闸台/);
  assert.match(svgHtml, /暖沙枢纽/);
  assert.match(svgHtml, /绿地农庄/);
  assert.match(svgHtml, /青蓝哨角/);

  // XSS payloads in attempt/profile/notice fields must be escaped
  const xssPayload = '"><img src=x onerror=alert(1)><script>evil()</script>';
  p.attempts = [{
    id: "xss-1",
    challengeKey: m.early.key,
    fingerprint: Ev.fingerprint(m),
    lessonNo: 7,
    contentRevision: v23Adapter.revision,
    phase: p.phase,
    variant: p.variant,
    success: false,
    worldSuccess: false,
    assisted: false,
    failure: xssPayload,
    errorCode: "",
    programModel: { commands: [{ id: 1, action: "move" }], fields: makeAllFieldsValid(m) },
    canalEvidence: {
      waterGateId: "G_WATER",
      waterGateOpen: false,
      switchCount: 0,
      configured: true,
      hasCycle: false,
      irrigatedPlots: ["F1"],
      dryPlots: [xssPayload],
      fields: makeAllFieldsValid(m),
      oneWayCount: 9,
      plotCount: 3,
      seededCount: 0,
      wastedIds: [],
      unseededIds: ["F1", "F2", "F3"],
      windmillFast: false
    },
    events: [{ type: "move", x: 1, y: 1, directionName: "E", message: xssPayload }]
  }];
  const postHtml = v23UI.render(m, p, {});
  const xssBuilder = v23UI.builder(m, p, { notice: xssPayload });
  assert.match(postHtml, /early-evidence-disclosure/, "post-run shows evidence disclosure");
  assert.equal(postHtml.includes("<script>evil()</script>"), false, "render escapes <script>");
  assert.equal(postHtml.includes("<img src=x onerror=alert(1)>"), false, "render escapes <img>");
  assert.equal(xssBuilder.feedback.includes("<script>evil()</script>"), false, "builder notice escapes <script>");
  assert.equal(svgHtml.includes("<script>"), false);
});

// ---------------------------------------------------------------------------
// 9. Headless 3D world-scene.js diorama check (< 1500 meshes, 0 warnings, canal & windmill states)
// ---------------------------------------------------------------------------
{
  const warnings = [];
  const errors = [];
  let activeSceneRoot = null;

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
    Scene: class extends MockNode {
      constructor() { super(); activeSceneRoot = this; }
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
    fillText() {},
    save() {},
    restore() {},
    translate() {},
    rotate() {},
    scale() {},
    setLineDash() {},
    clearRect() {}
  };

  const sceneCtx = makeContext("?lesson=course-07&ver=2.3&debug3d=1");
  sceneCtx.console = {
    ...console,
    warn: (...args) => warnings.push(args.join(" ")),
    error: (...args) => errors.push(args.join(" "))
  };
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
    "signal-runner-node/world-props/canal.js",
    "signal-runner-node/world-props/crop-plot.js",
    "signal-runner-node/world-props/farm-plot.js",
    "signal-runner-node/world-props/windmill.js",
    "signal-runner-node/world-props/plank-bridge.js",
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

  function collectProps(rootNode) {
    const canals = [];
    const windmills = [];
    const bridges = [];
    const cropPlots = [];
    rootNode.traverse((node) => {
      const ud = node?.userData || {};
      if (ud.kind === "canal") canals.push(ud);
      if (ud.kind === "windmill") windmills.push(ud);
      if (ud.kind === "plank-bridge") bridges.push(ud);
      if (ud.plotState) cropPlots.push(ud);
    });
    return { canals, windmills, bridges, cropPlots };
  }

  const canvas = {
    clientWidth: 960,
    clientHeight: 640,
    isConnected: true,
    getBoundingClientRect: () => ({ width: 960, height: 640 })
  };
  const scene = sceneCtx.CodeQuestWorldScene.create(canvas, {});
  assert.equal(scene.ok, true);

  check("world-scene.js renders all 4 dioramas (< 1500 meshes, dynamic canal flow, windmill fastSpin, 0 warnings)", () => {
    for (const { phase, variant } of scenariosList) {
      const p = E.profile();
      let m = v23Adapter.mission(base, p);
      p.phase = phase;
      p.variant = variant;
      m = v23Adapter.mission(base, p);
      applyProgram(m, p, makeAllFieldsValid(m), []);
      m = v23Adapter.mission(base, p);

      const simState = {
        x: m.startOverride.x,
        y: m.startOverride.y,
        dir: m.startDir,
        shield: 0,
        path: [],
        collected: new Set(),
        grid: parseGrid(m.grid)
      };

      // Initial render: gate closed -> canals dry, windmill slow
      scene.render(simState, m, {});
      assert.ok(sceneCtx.__cqp3d.meshes > 0 && sceneCtx.__cqp3d.meshes < 1500, `${phase}-${variant} init meshes=${sceneCtx.__cqp3d.meshes}`);
      const initNodes = collectProps(activeSceneRoot);
      assert.ok(initNodes.canals.length >= 6, `${phase}-${variant} init canals present`);
      assert.ok(initNodes.canals.every((c) => c.canalFlowing === false), `${phase}-${variant} init canals dry before gate open`);
      assert.equal(initNodes.windmills.length, 1);
      assert.equal(initNodes.windmills[0].fastSpin, false, `${phase}-${variant} windmill initially slow`);
      assert.ok(initNodes.bridges.length >= 1, `${phase}-${variant} plank-bridge rendered`);

      // Completed render: G_WATER open + all plots seeded -> canals flowing, windmill fastSpin
      const seededPlots = m.town.plots.map((pl) => ({ ...pl, state: "seeded" }));
      scene.render(simState, m, {
        pythonState: {
          x: m.startOverride.x,
          y: m.startOverride.y,
          directionName: m.startDir,
          gates: { G_WATER: true },
          town: {
            ...m.town,
            gates: { G_WATER: true },
            switches: m.terrain.switches.map((sw) => ({ ...sw, on: true })),
            plots: seededPlots
          }
        }
      });
      assert.ok(sceneCtx.__cqp3d.meshes > 0 && sceneCtx.__cqp3d.meshes < 1500, `${phase}-${variant} done meshes=${sceneCtx.__cqp3d.meshes}`);
      const doneNodes = collectProps(activeSceneRoot);
      assert.ok(doneNodes.canals.every((c) => c.canalFlowing === true), `${phase}-${variant} valid canals flowing after gate open`);
      assert.equal(doneNodes.windmills[0].fastSpin, true, `${phase}-${variant} windmill fastSpin after all seeded`);
      assert.equal(doneNodes.cropPlots.length, m.town.plots.length);
      assert.ok(doneNodes.cropPlots.every((pl) => pl.plotState === "seeded"), `${phase}-${variant} crop-plots show seeded`);
    }

    // Dry-branch visual check even when G_WATER is open (guided { N, W, S })
    const pDryVis = E.profile();
    let mDryVis = v23Adapter.mission(base, pDryVis);
    applyProgram(mDryVis, pDryVis, { sluiceA: "N", sluiceB: "W", sluiceC: "S" }, []);
    mDryVis = v23Adapter.mission(base, pDryVis);
    scene.render(
      {
        x: mDryVis.startOverride.x,
        y: mDryVis.startOverride.y,
        dir: mDryVis.startDir,
        shield: 0,
        path: [],
        collected: new Set(),
        grid: parseGrid(mDryVis.grid)
      },
      mDryVis,
      {
        pythonState: {
          x: mDryVis.startOverride.x,
          y: mDryVis.startOverride.y,
          directionName: mDryVis.startDir,
          gates: { G_WATER: true },
          town: {
            ...mDryVis.town,
            gates: { G_WATER: true },
            switches: mDryVis.terrain.switches.map((sw) => ({ ...sw, on: true }))
          }
        }
      }
    );
    const dryVisNodes = collectProps(activeSceneRoot);
    assert.ok(dryVisNodes.canals.some((c) => c.canalFlowing === true), "reached branches flow when G_WATER open");
    assert.ok(dryVisNodes.canals.some((c) => c.canalFlowing === false), "cut-off dry branches remain dry even when G_WATER open");

    assert.equal(warnings.length, 0, `unexpected prop/scene warnings: ${warnings.join("; ")}`);
    assert.equal(errors.length, 0, `unexpected prop/scene errors: ${errors.join("; ")}`);
  });
}

console.log(`v23-lesson-07: ${passed} checks passed.`);
