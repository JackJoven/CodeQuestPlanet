import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";

const root = new URL("../../", import.meta.url);
const read = (path) => readFile(new URL(path, root), "utf8");
const plain = (value) => JSON.parse(JSON.stringify(value));

function makeContext(search = "?lesson=course-03&ver=2.3") {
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
  "signal-runner-node/python-runtime-core.js",
  "signal-runner-node/navigation-lessons.js",
  "signal-runner-node/navigation-lessons-ui.js",
  "signal-runner-node/course-data.js",
  "signal-runner-node/v16-course-overrides.js",
  "signal-runner-node/early-lessons.js",
  "signal-runner-node/town-lessons-v23/lesson-03.js",
  "signal-runner-node/town-lessons-v23/lesson-03-ui.js"
];

for (const file of scripts) {
  vm.runInContext(await read(file), ctx, { filename: file });
}

const E = ctx.CodeQuestEarlyLessons;
const Ev = ctx.CodeQuestEvidence;
const SL = ctx.CodeQuestStructuredLessons;
const WorldRules = ctx.CodeQuestWorldRules;
const TownRules = ctx.CodeQuestTownRules;
const base = ctx.SignalRunnerCourseData.missions[2];

let passed = 0;
function check(name, fn) {
  fn();
  passed += 1;
  console.log(`✓ ${name}`);
}

const v23Adapter = SL.getVariant("2.3", 3);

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
// Graph search helpers (BFS + Dijkstra over (x, y, dir) state space)
// ---------------------------------------------------------------------------
const DIRS = ["N", "E", "S", "W"];
const VEC = { N: [0, -1], E: [1, 0], S: [0, 1], W: [-1, 0] };

function solveGraphDijkstra(m, { blockedCells = new Set(), mode = "total" } = {}) {
  const world = { grid: m.grid, start: m.startOverride, startDir: m.startDir, terrain: m.terrain };
  const startState = {
    x: m.startOverride.x,
    y: m.startOverride.y,
    dir: m.startDir,
    moves: 0,
    turns: 0,
    total: 0
  };
  const keyOf = (s) => `${s.x},${s.y},${s.dir}`;
  const better = (a, b) => {
    if (!b) return true;
    if (mode === "moves") {
      if (a.moves !== b.moves) return a.moves < b.moves;
      return a.total < b.total;
    }
    if (a.total !== b.total) return a.total < b.total;
    return a.moves < b.moves;
  };

  const best = new Map([[keyOf(startState), startState]]);
  const queue = [startState];

  while (queue.length > 0) {
    queue.sort((a, b) => (better(a, b) ? -1 : better(b, a) ? 1 : 0));
    const cur = queue.shift();
    const curBest = best.get(keyOf(cur));
    if (curBest !== cur) continue;

    if (cur.x === m.targetPositions[0].x && cur.y === m.targetPositions[0].y) {
      return {
        moves: cur.moves,
        turns: cur.turns,
        total: cur.total + 1 // +1 for collect()
      };
    }

    const dirIdx = DIRS.indexOf(cur.dir);
    for (const nextDir of [DIRS[(dirIdx + 3) % 4], DIRS[(dirIdx + 1) % 4]]) {
      const cand = {
        x: cur.x,
        y: cur.y,
        dir: nextDir,
        moves: cur.moves,
        turns: cur.turns + 1,
        total: cur.total + 1
      };
      const k = keyOf(cand);
      if (better(cand, best.get(k))) {
        best.set(k, cand);
        queue.push(cand);
      }
    }

    const [dx, dy] = VEC[cur.dir];
    const nx = cur.x + dx;
    const ny = cur.y + dy;
    const cellKey = `${nx},${ny}`;
    if (!blockedCells.has(cellKey) && !WorldRules.movement(world, m.terrain, cur, { x: nx, y: ny })) {
      const cand = {
        x: nx,
        y: ny,
        dir: cur.dir,
        moves: cur.moves + 1,
        turns: cur.turns,
        total: cur.total + 1
      };
      const k = keyOf(cand);
      if (better(cand, best.get(k))) {
        best.set(k, cand);
        queue.push(cand);
      }
    }
  }
  return null;
}

function areCorridorsIsolatedByBfs(m) {
  const world = { grid: m.grid, start: m.startOverride, startDir: m.startDir, terrain: m.terrain };
  const startKey = `${m.startOverride.x},${m.startOverride.y}`;
  const targetKey = `${m.targetPositions[0].x},${m.targetPositions[0].y}`;
  const stairSet = new Set(m.townLessonMeta.corridors.stair);
  const flatSet = new Set(m.townLessonMeta.corridors.flat);

  // BFS starting from every stair cell without crossing start or target
  const visited = new Set(stairSet);
  const queue = [...stairSet].map((k) => {
    const [x, y] = k.split(",").map(Number);
    return { x, y };
  });

  while (queue.length > 0) {
    const cur = queue.shift();
    for (const dir of DIRS) {
      const [dx, dy] = VEC[dir];
      const nx = cur.x + dx;
      const ny = cur.y + dy;
      const nk = `${nx},${ny}`;
      if (nk === startKey || nk === targetKey || visited.has(nk)) continue;
      if (!WorldRules.movement(world, m.terrain, cur, { x: nx, y: ny })) {
        if (flatSet.has(nk)) return false;
        visited.add(nk);
        queue.push({ x: nx, y: ny });
      }
    }
  }
  return true;
}

// ---------------------------------------------------------------------------
// 0. Variant registration & v2.2/v1.8 isolation
// ---------------------------------------------------------------------------
check("registerVariant registers 2.3-03.1 without touching default 1.8-03.1", () => {
  assert.equal(base.id, "course-03");
  assert.ok(ctx.CodeQuestTownV23Lesson03);
  assert.ok(ctx.CodeQuestTownV23Lesson03UI);
  assert.equal(ctx.CodeQuestTownV23Lesson03.revision, "2.3-03.1");
  assert.equal(v23Adapter.revision, "2.3-03.1");

  assert.equal(SL.get(3).revision, "2.3-03.1");
  assert.equal(SL.forRevision("2.3-03.1").revision, "2.3-03.1");
  assert.equal(SL.forRevision("1.8-03.1").revision, "1.8-03.1");

  ctx.location.search = "?lesson=course-03";
  assert.equal(SL.get(3).revision, "1.8-03.1");

  ctx.location.search = "?lesson=course-03&ver=2.3";
  assert.equal(SL.get(3).revision, "2.3-03.1");
});

// ---------------------------------------------------------------------------
// 1. Diorama 10x8 spatial contracts, 4 zones, bread collectible, bridges, stairs, fingerprints
// ---------------------------------------------------------------------------
const guidedP = E.profile();
const guidedM = v23Adapter.mission(base, guidedP);
const guidedFp = Ev.fingerprint(guidedM);

const allScenarios = [
  { name: "guided", m: guidedM },
  ...[0, 1, 2].map((variant) => {
    const p = E.profile();
    v23Adapter.mission(base, p);
    p.phase = "challenge";
    p.variant = variant;
    return { name: `challenge-${variant}`, m: v23Adapter.mission(base, p) };
  })
];

check("all 4 scenarios meet 10x8 diorama, bread collectible, 4-zone, bridge, stair, prop & fingerprint specs", () => {
  const seenFps = new Set();

  for (const { name, m } of allScenarios) {
    assert.equal(m.grid.length, 8, `${name} height === 8`);
    assert.ok(m.grid.every((row) => row.length === 10), `${name} width === 10`);

    const flatTiles = m.grid.flatMap((r) => [...r]);
    assert.ok(flatTiles.includes("~"), `${name} includes ~ water`);
    const walkableCount = flatTiles.filter((t) => !["_", " ", "~", "#"].includes(t)).length;
    assert.ok(walkableCount >= 15, `${name} walkable count ${walkableCount} >= 15`);

    assert.equal(m.town.diorama, true, `${name} enables town.diorama`);
    assert.equal(m.town.collectibleKind, "bread", `${name} sets collectibleKind bread`);
    assert.equal(m.required, 1);

    const zones = m.town.zones || {};
    const zoneKinds = new Set(Object.values(zones));
    for (const z of ["workshop", "plaza", "fort", "farm"]) {
      assert.equal(zoneKinds.has(z), true, `${name} includes zone ${z}`);
    }
    for (const key of m.townLessonMeta.corridors.stair) {
      assert.ok(["fort", "farm"].includes(zones[key]), `${name} stair cell ${key} is fort/farm`);
    }
    for (const key of m.townLessonMeta.corridors.flat) {
      assert.ok(["workshop", "plaza"].includes(zones[key]), `${name} flat cell ${key} is workshop/plaza`);
    }

    assert.ok(Object.keys(m.terrain.heights || {}).length >= 1, `${name} has heights`);
    assert.ok((m.terrain.stairs || []).length >= 2, `${name} has stairs`);
    assert.ok((m.townLessonMeta.bridges || []).length >= 2, `${name} has 2 plank bridges`);

    const propKinds = new Set(m.worldProps.map((prop) => prop.kind));
    for (const req of ["bakery", "house", "castle", "pines", "blacksmith", "stall", "crates", "plank-bridge"]) {
      assert.equal(propKinds.has(req), true, `${name} includes prop ${req}`);
    }

    if (name === "challenge-2") {
      assert.ok(Object.values(m.terrain.heights).includes(2), "V2 reaches Height 2");
    }

    WorldRules.validate({ grid: m.grid, start: m.startOverride, startDir: m.startDir, terrain: m.terrain }, m.terrain);
    assert.equal(TownRules.validate(m.town, m.grid), true);

    const fp = Ev.fingerprint(m);
    assert.equal(seenFps.has(fp), false, `${name} fingerprint must be unique`);
    seenFps.add(fp);
  }

  // Semantic mutations change fingerprint; visual-only zone change does not
  const mutObjective = plain(guidedM);
  mutObjective.semanticConstraints.objective = "total";
  assert.notEqual(Ev.fingerprint(mutObjective), guidedFp);

  const mutCollectible = plain(guidedM);
  mutCollectible.town.collectibleKind = "wood";
  assert.notEqual(Ev.fingerprint(mutCollectible), guidedFp);

  const mutTarget = plain(guidedM);
  mutTarget.targetPositions[0].x = 6;
  assert.notEqual(Ev.fingerprint(mutTarget), guidedFp);

  const mutStair = plain(guidedM);
  mutStair.terrain.stairs = [];
  assert.notEqual(Ev.fingerprint(mutStair), guidedFp);

  const mutVisual = plain(guidedM);
  mutVisual.town.zones["1,5"] = "fort";
  assert.equal(Ev.fingerprint(mutVisual), guidedFp);
});

// ---------------------------------------------------------------------------
// 2. Full-map BFS / Dijkstra proof: no cheaper 3rd shortcut exists anywhere
// ---------------------------------------------------------------------------
check("BFS & Dijkstra prove complete corridor isolation and global optimality on all 4 scenarios", () => {
  for (const { name, m } of allScenarios) {
    assert.equal(areCorridorsIsolatedByBfs(m), true, `${name}: stair and flat must be isolated by ~/# until target`);

    const stairSet = new Set(m.townLessonMeta.corridors.stair);
    const flatSet = new Set(m.townLessonMeta.corridors.flat);
    for (const k of stairSet) {
      assert.equal(flatSet.has(k), false, `${name}: corridors overlap at ${k}`);
    }

    const globalMinMoves = solveGraphDijkstra(m, { mode: "moves" });
    const globalMinTotal = solveGraphDijkstra(m, { mode: "total" });
    const stairOnlyMoves = solveGraphDijkstra(m, { blockedCells: flatSet, mode: "moves" });
    const stairOnlyTotal = solveGraphDijkstra(m, { blockedCells: flatSet, mode: "total" });
    const flatOnlyMoves = solveGraphDijkstra(m, { blockedCells: stairSet, mode: "moves" });
    const flatOnlyTotal = solveGraphDijkstra(m, { blockedCells: stairSet, mode: "total" });

    const routes = m.townLessonMeta.routes;
    assert.ok(globalMinMoves && globalMinTotal, `${name}: target is reachable`);

    assert.equal(stairOnlyMoves.moves, routes.stair.moves, `${name}: stair moves match Dijkstra`);
    assert.equal(stairOnlyTotal.total, routes.stair.total, `${name}: stair total match Dijkstra`);
    assert.equal(flatOnlyMoves.moves, routes.flat.moves, `${name}: flat moves match Dijkstra`);
    assert.equal(flatOnlyTotal.total, routes.flat.total, `${name}: flat total match Dijkstra`);

    // Prove NO hidden third shortcut beats theoretical optimum across the full map
    assert.equal(
      globalMinMoves.moves,
      Math.min(routes.stair.moves, routes.flat.moves),
      `${name}: no global shortcut with fewer moves than declared optimum`
    );
    assert.equal(
      globalMinTotal.total,
      Math.min(routes.stair.total, routes.flat.total),
      `${name}: no global shortcut with fewer total commands than declared optimum`
    );

    const obj = m.semanticConstraints.objective;
    if (obj === "moves") {
      assert.ok(routes.stair.moves < routes.flat.moves, `${name}: stair must strictly beat flat on moves`);
      assert.ok(routes.flat.total < routes.stair.total, `${name}: flat has fewer total so objective matters`);
    } else if (obj === "total") {
      assert.ok(routes.flat.total < routes.stair.total, `${name}: flat must strictly beat stair on total`);
      assert.ok(routes.stair.moves < routes.flat.moves, `${name}: stair has fewer moves so objective matters`);
    } else if (obj === "tie") {
      assert.equal(routes.stair.total, 16, `${name}: stair total === 16`);
      assert.equal(routes.flat.total, 16, `${name}: flat total === 16`);
      assert.ok(routes.stair.moves < routes.flat.moves, `${name}: stair has fewer moves`);
    }
  }
});

// ---------------------------------------------------------------------------
// 3. Reference & alternative valid solutions across all 4 phases/variants
// ---------------------------------------------------------------------------
{
  const p = E.profile();
  const g = await runLesson(p, (d, m) => v23Adapter.reference(m, p));
  check("fixture 1a: guided reference (stair, 10 moves) succeeds with bread copy and sets guidedComplete", () => {
    assert.equal(g.execution.error, null);
    assert.equal(g.attempt.worldSuccess, true);
    assert.equal(g.attempt.success, true, g.attempt.failure);
    assert.equal(g.attempt.plan, "stair");
    assert.equal(g.attempt.actualRoute, "stair");
    assert.deepEqual(plain(g.attempt.costs), { moves: 10, turns: 5, collects: 1, total: 16 });
    assert.match(g.execution.events.at(-1).message, /面包/);
    assert.equal(p.guidedComplete, true);
    assert.equal(p.mastered, false);
  });

  // Alternative valid 10-move path inside stair corridor via (6,1) -> proves corridor + threshold, not string match
  const pAlt = E.profile();
  const altCmds = [
    "left", "move", "move", "right", "move", "move",
    "left", "move", "right", "move", "move", "move",
    "left", "move", "right", "move", "collect"
  ];
  const altRes = await runLesson(pAlt, (d) => {
    d.plan = "stair";
    d.commands = altCmds.map((action, i) => ({ id: i + 1, action }));
  });
  check("fixture 1b: alternative 10-move path via (6,1) passes via corridor + optimal cost check", () => {
    assert.equal(altRes.execution.error, null);
    assert.equal(altRes.attempt.worldSuccess, true);
    assert.equal(altRes.attempt.success, true, altRes.attempt.failure);
    assert.equal(altRes.attempt.actualRoute, "stair");
    assert.deepEqual(plain(altRes.attempt.costs), { moves: 10, turns: 6, collects: 1, total: 17 });
    assert.ok(altRes.attempt.visitedPath.some((pt) => pt.x === 6 && pt.y === 1));
  });

  // Challenge V0 (total -> flat wins 16 < 18) -> mastered === true
  p.phase = "challenge";
  p.variant = 0;
  const c0 = await runLesson(p, (d, m) => v23Adapter.reference(m, p));
  check("fixture 1c: V0 (total) flat route (16 < 18) passes and grants mastered === true", () => {
    assert.equal(c0.execution.error, null);
    assert.equal(c0.attempt.worldSuccess, true);
    assert.equal(c0.attempt.success, true, c0.attempt.failure);
    assert.equal(c0.attempt.objective, "total");
    assert.equal(c0.attempt.plan, "flat");
    assert.equal(c0.attempt.actualRoute, "flat");
    assert.deepEqual(plain(c0.attempt.costs), { moves: 13, turns: 2, collects: 1, total: 16 });
    assert.equal(p.mastered, true);
  });

  // Challenge V1 (tie 16=16): both stair and flat pass when plan === actualRoute
  for (const choice of ["stair", "flat"]) {
    const pv1 = E.profile();
    v23Adapter.mission(base, pv1);
    pv1.phase = "challenge";
    pv1.variant = 1;
    const v1Res = await runLesson(pv1, (d, m) => {
      const r = m.townLessonMeta.routes[choice];
      d.plan = choice;
      d.commands = r.commands.map((action, i) => ({ id: i + 1, action }));
    });
    check(`fixture 1d: V1 (tie 16=16) passes when selecting and running ${choice}`, () => {
      assert.equal(v1Res.execution.error, null);
      assert.equal(v1Res.attempt.objective, "tie");
      assert.equal(v1Res.attempt.worldSuccess, true);
      assert.equal(v1Res.attempt.success, true, v1Res.attempt.failure);
      assert.equal(v1Res.attempt.actualRoute, choice);
      assert.equal(v1Res.attempt.costs.total, 16);
    });
  }

  // Challenge V2 (moves -> double-stair Height 2, stair wins 9 < 11)
  const pv2 = E.profile();
  v23Adapter.mission(base, pv2);
  pv2.phase = "challenge";
  pv2.variant = 2;
  const v2Res = await runLesson(pv2, (d, m) => v23Adapter.reference(m, pv2));
  check("fixture 1e: V2 (moves, double-stair Height 2) stair route (9 moves) passes", () => {
    assert.equal(v2Res.execution.error, null);
    assert.equal(v2Res.attempt.objective, "moves");
    assert.equal(v2Res.attempt.worldSuccess, true);
    assert.equal(v2Res.attempt.success, true, v2Res.attempt.failure);
    assert.equal(v2Res.attempt.actualRoute, "stair");
    assert.deepEqual(plain(v2Res.attempt.costs), { moves: 9, turns: 6, collects: 1, total: 16 });
  });
}

// ---------------------------------------------------------------------------
// 4. Misconceptions (unselected plan, A!=B, non-optimal cost, cliff collision, missing/empty collect, water fall)
// ---------------------------------------------------------------------------
{
  // 4a: Unselected plan
  const pNoPlan = E.profile();
  const mNoPlan = v23Adapter.mission(base, pNoPlan);
  v23Adapter.edit(mNoPlan, pNoPlan, { action: "add", value: "move" });
  check("fixture 2a: source() rejects running without selecting a route plan", () => {
    assert.throws(() => v23Adapter.source(mNoPlan, v23Adapter.draft(pNoPlan)), /选择你计划走的路线/);
  });

  // 4b: Plan A, run B
  const pMismatch = E.profile();
  const mismatchRes = await runLesson(pMismatch, (d, m) => {
    d.plan = "flat";
    d.commands = m.townLessonMeta.routes.stair.commands.map((action, i) => ({ id: i + 1, action }));
  });
  check("fixture 2b: selecting flat while walking stair fails with plan mismatch", () => {
    assert.equal(mismatchRes.attempt.worldSuccess, true);
    assert.equal(mismatchRes.attempt.success, false);
    assert.equal(mismatchRes.attempt.plan, "flat");
    assert.equal(mismatchRes.attempt.actualRoute, "stair");
    assert.match(mismatchRes.attempt.failure, /计划不一致/);
  });

  // 4c: Suboptimal route for guided objective (selecting flat & running flat under moves objective)
  const pWrongObjGuided = E.profile();
  const wrongObjGuided = await runLesson(pWrongObjGuided, (d, m) => {
    d.plan = "flat";
    d.commands = m.townLessonMeta.routes.flat.commands.map((action, i) => ({ id: i + 1, action }));
  });
  check("fixture 2c: flat route fails guided moves-min objective", () => {
    assert.equal(wrongObjGuided.attempt.worldSuccess, true);
    assert.equal(wrongObjGuided.attempt.success, false);
    assert.match(wrongObjGuided.attempt.failure, /前进次数最少/);
  });

  // 4d: Suboptimal route for V0 objective (selecting stair & running stair under total objective)
  const pWrongObjV0 = E.profile();
  v23Adapter.mission(base, pWrongObjV0);
  pWrongObjV0.phase = "challenge";
  pWrongObjV0.variant = 0;
  const wrongObjV0 = await runLesson(pWrongObjV0, (d, m) => {
    d.plan = "stair";
    d.commands = m.townLessonMeta.routes.stair.commands.map((action, i) => ({ id: i + 1, action }));
  });
  check("fixture 2d: stair route fails V0 total-min objective", () => {
    assert.equal(wrongObjV0.attempt.worldSuccess, true);
    assert.equal(wrongObjV0.attempt.success, false);
    assert.match(wrongObjV0.attempt.failure, /全部指令最少/);
  });

  // 4e: Wasteful turns on V1 (tie 16=16, running 18 > 16)
  const pWasteV1 = E.profile();
  v23Adapter.mission(base, pWasteV1);
  pWasteV1.phase = "challenge";
  pWasteV1.variant = 1;
  const wasteV1 = await runLesson(pWasteV1, (d, m) => {
    d.plan = "flat";
    d.commands = ["left", "right", ...m.townLessonMeta.routes.flat.commands].map((action, i) => ({ id: i + 1, action }));
  });
  check("fixture 2e: V1 rejects redundant turns exceeding optimal total 16", () => {
    assert.equal(wasteV1.attempt.worldSuccess, true);
    assert.equal(wasteV1.attempt.success, false);
    assert.equal(wasteV1.attempt.costs.total, 18);
    assert.match(wasteV1.attempt.failure, /多余指令/);
  });

  // 4f: Suboptimal route for V2 objective (selecting flat & running flat under moves objective)
  const pWrongObjV2 = E.profile();
  v23Adapter.mission(base, pWrongObjV2);
  pWrongObjV2.phase = "challenge";
  pWrongObjV2.variant = 2;
  const wrongObjV2 = await runLesson(pWrongObjV2, (d, m) => {
    d.plan = "flat";
    d.commands = m.townLessonMeta.routes.flat.commands.map((action, i) => ({ id: i + 1, action }));
  });
  check("fixture 2f: flat route fails V2 moves-min objective", () => {
    assert.equal(wrongObjV2.attempt.worldSuccess, true);
    assert.equal(wrongObjV2.attempt.success, false);
    assert.match(wrongObjV2.attempt.failure, /前进次数最少/);
  });

  // 4g: Assaulting cliff without stairs -> collision-fail in Skulpt
  const pCliff = E.profile();
  const cliffRes = await runLesson(pCliff, (d) => {
    d.plan = "stair";
    d.commands = ["left", "move", "move", "right", "move", "left", "move"].map((action, i) => ({ id: i + 1, action }));
  });
  check("fixture 2g: climbing height cliff without stairs triggers collision-fail in Skulpt", () => {
    assert.ok(cliffRes.execution.error);
    assert.match(cliffRes.execution.error, /没有相连台阶/);
    assert.equal(cliffRes.execution.events.at(-1).type, "collision-fail");
    assert.equal(cliffRes.attempt.worldSuccess, false);
    assert.equal(cliffRes.attempt.success, false);
  });

  // 4h: Reaching target without collect()
  const pNoCollect = E.profile();
  const noCollectRes = await runLesson(pNoCollect, (d, m) => {
    d.plan = "stair";
    d.commands = m.townLessonMeta.routes.stair.commands.slice(0, -1).map((action, i) => ({ id: i + 1, action }));
  });
  check("fixture 2h: reaching bakery tile without collect() fails with bread prompt", () => {
    assert.equal(noCollectRes.execution.error, null);
    assert.equal(noCollectRes.attempt.worldSuccess, false);
    assert.equal(noCollectRes.attempt.success, false);
    assert.match(noCollectRes.attempt.failure, /拾取面包/);
  });

  // 4i: collect() on empty tile -> bread copy (never gem/beacon)
  const pEmptyCollect = E.profile();
  const emptyCollectRes = await runLesson(pEmptyCollect, (d) => {
    d.plan = "flat";
    d.commands = ["move", "collect"].map((action, i) => ({ id: i + 1, action }));
  });
  check("fixture 2i: collect() on empty tile fails with bread copy", () => {
    assert.ok(emptyCollectRes.execution.error);
    assert.match(emptyCollectRes.execution.error, /没有可以拾取的面包/);
    assert.equal(emptyCollectRes.execution.events.at(-1).failureKind, "empty-collect");
    assert.equal(emptyCollectRes.attempt.worldSuccess, false);
  });

  // 4j: Stepping into river ~ -> collision-fail (terrain)
  const pWater = E.profile();
  const waterRes = await runLesson(pWater, (d) => {
    d.plan = "flat";
    d.commands = ["move", "move", "move", "right", "move"].map((action, i) => ({ id: i + 1, action }));
  });
  check("fixture 2j: stepping off bridge into river ~ triggers terrain collision-fail in Skulpt", () => {
    assert.ok(waterRes.execution.error);
    const lastEvt = waterRes.execution.events.at(-1);
    assert.equal(lastEvt.type, "collision-fail");
    assert.equal(lastEvt.failureKind, "terrain");
    assert.equal(lastEvt.attemptedX, 4);
    assert.equal(lastEvt.attemptedY, 6);
    assert.equal(waterRes.attempt.worldSuccess, false);
  });

  // 4k: Mixed corridor (enter stair, turn back to S, then take flat)
  const pMixed = E.profile();
  const mixedCmds = [
    "left", "move", "left", "left", "move", "left",
    ...guidedM.townLessonMeta.routes.flat.commands
  ];
  const mixedRes = await runLesson(pMixed, (d) => {
    d.plan = "flat";
    d.commands = mixedCmds.map((action, i) => ({ id: i + 1, action }));
  }, { limitOverride: 40 });
  check("fixture 2k: entering both stair and flat corridors is flagged as mixed and rejected", () => {
    assert.equal(mixedRes.attempt.worldSuccess, true);
    assert.equal(mixedRes.attempt.success, false);
    assert.equal(mixedRes.attempt.actualRoute, "mixed");
    assert.match(mixedRes.attempt.failure, /穿进了另一条路线/);
  });

  // 4l: Leaving target after collect()
  const pLeaveTarget = E.profile();
  const leaveRes = await runLesson(pLeaveTarget, (d, m) => {
    d.plan = "stair";
    d.commands = [...m.townLessonMeta.routes.stair.commands, "right", "move"].map((action, i) => ({ id: i + 1, action }));
  });
  check("fixture 2l: stepping off bread tile after collect() fails worldSuccess", () => {
    assert.equal(leaveRes.execution.error, null);
    assert.equal(leaveRes.attempt.worldSuccess, false);
    assert.equal(leaveRes.attempt.success, false);
    assert.match(leaveRes.attempt.failure, /留在面包房前的终点格/);
  });

  // 4m: Cliff assault from flat side (8,2) -> (7,2) without stair
  const pFlatCliff = E.profile();
  const flatCliffRes = await runLesson(pFlatCliff, (d) => {
    d.plan = "flat";
    d.commands = [
      "move", "move", "move", "move", "move", "move", "move",
      "left", "move", "move", "move", "left", "move"
    ].map((action, i) => ({ id: i + 1, action }));
  });
  check("fixture 2m: crossing (8,2)->(7,2) cliff without stair triggers collision-fail in Skulpt", () => {
    assert.ok(flatCliffRes.execution.error);
    assert.match(flatCliffRes.execution.error, /没有相连台阶/);
    assert.equal(flatCliffRes.execution.events.at(-1).type, "collision-fail");
    assert.equal(flatCliffRes.attempt.worldSuccess, false);
  });
}

// ---------------------------------------------------------------------------
// 5. Strong-hint isolation, reload persistence, edit, UI/XSS & static scans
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
  assert.equal(p.mastered, false, "assisted V0 cannot grant mastery");

  // Leave and return to exposed V0 -> still assisted
  p.phase = "guided";
  v23Adapter.mission(base, p);
  p.phase = "challenge";
  p.variant = 0;
  v23Adapter.mission(base, p);
  assert.equal(p.assisted, true);
  await runLesson(p, (d, m) => v23Adapter.reference(m, p));
  assert.equal(p.mastered, false);

  // Switch to unexposed V2 -> solve independently -> mastered!
  p.phase = "challenge";
  p.variant = 2;
  const mC2 = v23Adapter.mission(base, p);
  assert.equal(p.assisted, false);
  await runLesson(p, (d, m) => v23Adapter.reference(m, p));
  assert.equal(p.mastered, true);

  const reloaded = E.profile(JSON.parse(JSON.stringify(p)));
  v23Adapter.reconcile(reloaded);
  const reloadedM = v23Adapter.mission(base, reloaded);
  check("fixture 3: strong-hint isolation and reload persistence keep drafts, trace=[], and mastery", () => {
    assert.equal(reloaded.contentRevision, "2.3-03.1");
    assert.equal(reloaded.mastered, true);
    assert.ok(reloaded.attempts.length >= 3);
    assert.ok(reloaded.attempts.every((a) => Array.isArray(a.trace) && a.trace.length === 0));
    assert.ok(Object.keys(reloaded.townDrafts || {}).length >= 3);
    assert.equal(reloadedM.early.key, mC2.early.key);
  });
}

// v1.8 / v2.2 baseline Lesson 3 regression check in same context
{
  ctx.location.search = "";
  const defaultAdapter = SL.get(3);
  const pDefault = E.profile();
  const rDefault = await runLesson(pDefault, (d, m) => defaultAdapter.reference(m, pDefault), {}, defaultAdapter);
  check("fixture 4: default v1.8/v2.2 Lesson 3 still passes unaffected without ?ver=2.3", () => {
    assert.equal(defaultAdapter.revision, "1.8-03.1");
    assert.equal(rDefault.attempt.worldSuccess, true);
    assert.equal(rDefault.attempt.success, true);
  });
  ctx.location.search = "?lesson=course-03&ver=2.3";
}

// UI builder & render & XSS & edit checks
check("UI builder, render, minimap, plan switch, and XSS escaping work cleanly", () => {
  const p = E.profile();
  const m = v23Adapter.mission(base, p);

  assert.equal(v23Adapter.edit(m, p, { action: "plan", value: "stair" }).reset, true);
  assert.equal(v23Adapter.edit(m, p, { action: "add", value: "move" }).reset, true);
  assert.equal(v23Adapter.edit(m, p, { action: "add", value: "collect" }).reset, true);
  assert.equal(v23Adapter.edit(m, p, { action: "undo" }).reset, true);
  assert.equal(v23Adapter.draft(p).commands.length, 1);

  v23Adapter.reference(m, p);
  const view = v23Adapter.builder(m, p, {
    running: false,
    notice: "提示<script>alert(1)</script>",
    playback: {
      event: {
        line: 2,
        programStep: "command-2",
        message: "第 2 行 move()：前进到 (1, 4)。",
        state: { x: 1, y: 4, directionName: "N" }
      }
    }
  });
  assert.equal(view.hideFunctionTab, true);
  assert.equal(view.count, 16);
  assert.match(view.palette, /拾取面包/);
  assert.match(view.palette, /collect\(\)/);
  assert.match(view.feedback, /石阶近道/);
  assert.match(view.feedback, /&lt;script&gt;alert\(1\)&lt;\/script&gt;/);

  const html = v23Adapter.render(m, p, {
    storage: "已自动保存",
    running: false,
    playback: { event: { line: 2, state: { x: 1, y: 4, directionName: "N" } } }
  });
  for (const cls of [
    "early-heading", "early-phases", "early-goal", "foundation-rule",
    "navigation-choice", "navigation-route-grid", "parameter-support",
    "early-help-details", "parameter-code", "parameter-overview", "early-mastery"
  ]) {
    assert.ok(html.includes(cls), `render() includes ${cls}`);
  }
  assert.match(html, /data-lesson-action="plan" data-value="stair"/);
  assert.match(html, /data-lesson-action="plan" data-value="flat"/);
  assert.match(html, /桥/);
  assert.match(html, /阶/);
  assert.match(html, /包/);
  assert.match(html, /↑/);
});

// Static scan for forbidden asset literals (.html / .js / .css) and "beacon"
{
  const lessonSources = await Promise.all([
    read("signal-runner-node/town-lessons-v23/lesson-03.js"),
    read("signal-runner-node/town-lessons-v23/lesson-03-ui.js")
  ]);
  check("lesson-03 and lesson-03-ui contain no quoted .html/.js/.css literals and no beacon text", () => {
    for (const src of lessonSources) {
      assert.equal(/\bbeacon\b/i.test(src), false, "must not contain beacon terminology");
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
// 6. Full 3D world-scene.js diorama render check (< 1500 meshes, bread collectible, bakery, 2 plank-bridges)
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
  let lastSceneRoot = null;
  const THREE = {
    WebGLRenderer: class {
      constructor() { this.shadowMap = {}; }
      setPixelRatio() {}
      setClearColor() {}
      setSize() {}
      render(sceneNode) { lastSceneRoot = sceneNode; }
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
    "signal-runner-node/world-props/collectible.js",
    "signal-runner-node/world-props/windmill.js",
    "signal-runner-node/world-props/bakery.js",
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
        if (tile === "B") data.beacons.set(key, { x, y });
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

  check("world-scene.js renders all 4 scenarios in diorama mode with < 1500 meshes, bread collectible & bakery", () => {
    for (const { name, m } of allScenarios) {
      const target = m.targetPositions[0];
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
      assert.ok(sceneCtx.__cqp3d.meshes > 0 && sceneCtx.__cqp3d.meshes < 1500, `${name} initial meshes=${sceneCtx.__cqp3d.meshes} < 1500`);
      for (const kind of ["bakery", "house", "castle", "pines", "blacksmith", "stall", "crates"]) {
        assert.ok((sceneCtx.__cqp3d.props[kind] || 0) >= 1, `${name} renders ${kind}`);
      }
      assert.equal(sceneCtx.__cqp3d.props["plank-bridge"], 2, `${name} renders 2 plank-bridges`);
      const breadBefore = [];
      assert.ok(lastSceneRoot, `${name} captured scene root`);
      lastSceneRoot.traverse((n) => {
        if (n.userData?.kind === "collectible") breadBefore.push(n.userData);
      });
      assert.equal(breadBefore.length, 1, `${name} renders 1 bread collectible`);
      assert.equal(breadBefore[0].collectibleKind, "bread");
      assert.equal(breadBefore[0].collected, false);

      const collectedSim = {
        ...simState,
        x: target.x,
        y: target.y,
        collected: new Set([`${target.x},${target.y}`])
      };
      scene.render(collectedSim, m, {
        pythonState: {
          x: target.x,
          y: target.y,
          directionName: m.startDir,
          collected: true,
          collectedKeys: [`${target.x},${target.y}`]
        }
      });
      assert.ok(sceneCtx.__cqp3d.meshes > 0 && sceneCtx.__cqp3d.meshes < 1500, `${name} collected meshes=${sceneCtx.__cqp3d.meshes} < 1500`);
      const breadAfter = [];
      lastSceneRoot.traverse((n) => {
        if (n.userData?.kind === "collectible") breadAfter.push(n.userData);
      });
      assert.equal(breadAfter.length, 1);
      assert.equal(breadAfter[0].collectibleKind, "bread");
      assert.equal(breadAfter[0].collected, true);
    }
    assert.equal(warnings.length, 0, `unexpected prop warnings: ${warnings.join("; ")}`);
  });
}

console.log(`v23-lesson-03: ${passed} checks passed.`);
