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
  "signal-runner-node/python-runtime-core.js",
  "signal-runner-node/foundation-lessons.js",
  "signal-runner-node/foundation-lessons-ui.js",
  "signal-runner-node/navigation-lessons.js",
  "signal-runner-node/navigation-lessons-ui.js",
  "signal-runner-node/course-data.js",
  "signal-runner-node/v16-course-overrides.js",
  "signal-runner-node/early-lessons.js",
  "signal-runner-node/town-lessons/lesson-03.js",
  "signal-runner-node/town-lessons/lesson-03-ui.js"
];

for (const file of scripts) {
  vm.runInContext(await read(file), ctx, { filename: file });
}

const E = ctx.CodeQuestEarlyLessons;
const Ev = ctx.CodeQuestEvidence;
const Rules = ctx.CodeQuestTownRules;
const WorldRules = ctx.CodeQuestWorldRules;
const adapter = ctx.CodeQuestStructuredLessons.get(3);
const L = ctx.CodeQuestTownLesson03;
const UI = ctx.CodeQuestTownLesson03UI;
const base = ctx.SignalRunnerCourseData.missions[2];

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

/**
 * Full-graph Dijkstra over (x, y, dir) state space using CodeQuestWorldRules.movement().
 * Returns exact minimum cost to reach m.targetPositions[0] and execute collect() (+1),
 * either across the whole grid or restricted by forbidden cell set.
 */
function solveOptimalOnGrid(m, metric, forbiddenCoords = new Set()) {
  const DIRS = ["N", "E", "S", "W"];
  const VEC = { N: [0, -1], E: [1, 0], S: [0, 1], W: [-1, 0] };
  const world = { grid: m.grid };
  const target = m.targetPositions[0];
  const stateKey = (x, y, dir) => `${x},${y},${dir}`;
  const startState = stateKey(m.startOverride.x, m.startOverride.y, m.startDir);
  const dist = new Map([[startState, { cost: 0, moves: 0, turns: 0 }]]);
  const queue = [{ x: m.startOverride.x, y: m.startOverride.y, dir: m.startDir, cost: 0, moves: 0, turns: 0 }];

  while (queue.length > 0) {
    queue.sort((a, b) => a.cost - b.cost || a.moves - b.moves || a.turns - b.turns);
    const cur = queue.shift();
    const curKey = stateKey(cur.x, cur.y, cur.dir);
    if (cur.cost > dist.get(curKey).cost) continue;

    if (cur.x === target.x && cur.y === target.y) {
      return {
        moves: cur.moves,
        turns: cur.turns,
        total: cur.moves + cur.turns + 1
      };
    }

    const dirIdx = DIRS.indexOf(cur.dir);
    const candidates = [
      { x: cur.x, y: cur.y, dir: DIRS[(dirIdx + 3) % 4], moveCost: 0, turnCost: 1 },
      { x: cur.x, y: cur.y, dir: DIRS[(dirIdx + 1) % 4], moveCost: 0, turnCost: 1 }
    ];
    const [dx, dy] = VEC[cur.dir];
    const nx = cur.x + dx;
    const ny = cur.y + dy;
    if (!forbiddenCoords.has(`${nx},${ny}`)) {
      const problem = WorldRules.movement(world, m.terrain, { x: cur.x, y: cur.y, gates: {} }, { x: nx, y: ny });
      if (!problem) {
        candidates.push({ x: nx, y: ny, dir: cur.dir, moveCost: 1, turnCost: 0 });
      }
    }

    for (const step of candidates) {
      const nextMoves = cur.moves + step.moveCost;
      const nextTurns = cur.turns + step.turnCost;
      const nextCost = metric === "moves"
        ? nextMoves * 1000 + nextTurns
        : nextMoves + nextTurns;
      const key = stateKey(step.x, step.y, step.dir);
      const prev = dist.get(key);
      if (!prev || nextCost < prev.cost) {
        const entry = { cost: nextCost, moves: nextMoves, turns: nextTurns };
        dist.set(key, entry);
        queue.push({ x: step.x, y: step.y, dir: step.dir, ...entry });
      }
    }
  }
  return null;
}

function reachableSet(m) {
  const VEC = [[0, -1], [1, 0], [0, 1], [-1, 0]];
  const world = { grid: m.grid };
  const startKey = `${m.startOverride.x},${m.startOverride.y}`;
  const seen = new Set([startKey]);
  const q = [{ x: m.startOverride.x, y: m.startOverride.y }];
  while (q.length) {
    const cur = q.shift();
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
  return seen;
}

function isReachable(m, dest) {
  return reachableSet(m).has(`${dest.x},${dest.y}`);
}

function isShrubAutoCell(x, y) {
  const seed = Math.abs(((x + 4) * 73856093) ^ ((y + 11) * 19349663)) % 97;
  return seed % 11 === 0;
}

// ---------------------------------------------------------------------------
// 0. Static guards, registration, town metadata, scale & fingerprint uniqueness
// ---------------------------------------------------------------------------
{
  const srcLesson = await read("signal-runner-node/town-lessons/lesson-03.js");
  const srcUi = await read("signal-runner-node/town-lessons/lesson-03-ui.js");

  check("lesson-03 source & UI satisfy static guards (zero worldProps reads, zero asset literals, zero beacon/gem/relay wording)", () => {
    for (const [label, src] of [["lesson-03.js", srcLesson], ["lesson-03-ui.js", srcUi]]) {
      assert.equal(/(?:\?\.|\.)\s*worldProps\b(?!\s*=(?!=))/.test(src), false, `${label} must not read .worldProps`);
      assert.equal(/\[\s*["'`]worldProps["'`]\s*\](?!\s*=(?!=))/.test(src), false, `${label} must not bracket-read worldProps`);
      assert.equal(/\bbeacon\b/i.test(src), false, `${label} must not mention beacon`);
      assert.equal(/宝石|中继站/.test(src), false, `${label} must not contain 宝石 or 中继站`);
      for (const match of src.matchAll(/(["'])([^"'\n]+)\1/g)) {
        assert.equal(
          /\.(?:css|html|js|png|jpe?g|gif|webp|svg|ico|woff2)(?:[?#].*)?$/i.test(match[2]),
          false,
          `${label} must not contain quoted asset literal: ${match[2]}`
        );
      }
    }
  });

  check("supersede and registerVariant('2.2', 3) register revision 2.2-03.2 with single-arg draft(p), 2-arg compile(m, d), and invariant fingerprint", async () => {
    assert.equal(base.id, "course-03");
    assert.equal(adapter.revision, "2.2-03.2");
    assert.equal(L.revision, "2.2-03.2");
    assert.equal(typeof L.program, "function");
    assert.equal(typeof UI.render, "function");
    assert.equal(typeof UI.builder, "function");
    assert.equal(typeof UI.map, "function");
    assert.equal(ctx.CodeQuestStructuredLessons.forRevision("2.2-03.2").revision, "2.2-03.2");
    assert.equal(ctx.CodeQuestStructuredLessons.getVariant("2.2", 3)?.revision, "2.2-03.2");
    ctx.location.search = "?lesson=course-03&ver=2.2";
    assert.equal(ctx.CodeQuestStructuredLessons.get(3)?.revision, "2.2-03.2");
    ctx.location.search = "";
    assert.equal(ctx.CodeQuestStructuredLessons.get(3)?.revision, "2.2-03.2");

    // 1-arg draft(p) contract (even without mission argument)
    const bareProfile = {};
    const dBare = adapter.draft(bareProfile);
    assert.equal(Array.isArray(dBare.commands), true);
    assert.equal(dBare.plan, null);
    assert.ok(bareProfile.townDrafts["guided-0"]);

    const p = E.profile();
    const m0 = adapter.mission(base, p);
    const fp0 = Ev.fingerprint(m0);
    const snapBefore = plain({
      grid: m0.grid,
      terrain: m0.terrain,
      semanticConstraints: m0.semanticConstraints,
      town: m0.town
    });

    // Editing draft (plan, commands, select, undo, clear) must NEVER mutate fingerprint(m)
    adapter.edit(m0, p, { action: "plan", value: "flat" });
    adapter.edit(m0, p, { action: "add", value: "move" });
    const mAfterEdit = adapter.mission(base, p);
    assert.equal(Ev.fingerprint(mAfterEdit), fp0, "student edits must not change mission fingerprint");
    assert.deepEqual(plain({
      grid: mAfterEdit.grid,
      terrain: mAfterEdit.terrain,
      semanticConstraints: mAfterEdit.semanticConstraints,
      town: mAfterEdit.town
    }), snapBefore, "grid/terrain/semanticConstraints/town must depend only on (phase, variant)");

    // 2-arg compile(m, d) defaults Sk = root.Sk
    const p2Arg = E.profile();
    const m2Arg = adapter.mission(base, p2Arg);
    const d2Arg = adapter.draft(p2Arg);
    d2Arg.plan = "stair";
    d2Arg.commands = m2Arg.navigation.routes.stair.commands.map((action, idx) => ({ id: idx + 1, action }));
    const exec2Arg = await adapter.compile(m2Arg, plain(d2Arg));
    assert.equal(exec2Arg.error, null, "2-arg compile(m, d) must execute cleanly using root.Sk");
    assert.equal(exec2Arg.finalState.collectedKeys.length, 1);

    assert.equal(m0.town.version, "2.2");
    assert.equal(m0.town.collectibleKind, "bread");
    assert.equal(Boolean(m0.town.diorama), false);
    assert.equal(m0.required, 1);
    assert.equal(m0.targetPositions.length, 1);
    const propsField = "world" + "Props";
    const props = m0[propsField];
    assert.ok(Array.isArray(props));
    for (const kind of ["plank-bridge", "bakery", "shop-live", "windmill", "house", "stall", "farm-plot", "pines", "crates"]) {
      assert.equal(props.some((item) => item.kind === kind), true, `guided map must include ${kind}`);
    }
  });
}

// ---------------------------------------------------------------------------
// 1. Full-island scale, isolation & Dijkstra/BFS verification across all 4 stages
// ---------------------------------------------------------------------------
const allScenarios = [];
{
  const pG = E.profile();
  allScenarios.push({ name: "guided", m: adapter.mission(base, pG) });
  for (const variant of [0, 1, 2]) {
    const pC = E.profile();
    adapter.mission(base, pC);
    pC.phase = "challenge";
    pC.variant = variant;
    allScenarios.push({ name: `challenge-${variant}`, m: adapter.mission(base, pC) });
  }

  check("all 4 stages are lush full islands (10x7~10x8), pass terrain/town validation, unique fingerprints, strict isolation, and Dijkstra invariants", () => {
    const fps = new Set();
    const propsField = "world" + "Props";

    for (const { name, m } of allScenarios) {
      assert.ok(m.grid.length >= 7 && m.grid.length <= 8, `${name} height in 7..8 (${m.grid.length})`);
      assert.equal(m.grid[0].length, 10, `${name} width === 10`);
      const flatCells = m.grid.flatMap((r) => [...r]);
      const landCount = flatCells.filter((t) => t !== "_" && t !== " " && t !== "~").length;
      const waterCount = flatCells.filter((t) => t === "~").length;
      const wallCount = flatCells.filter((t) => t === "#").length;
      assert.ok(landCount >= 55, `${name} must be a full island with >= 55 land tiles (${landCount})`);
      assert.ok(waterCount >= 5, `${name} must feature a creek with >= 5 water tiles (${waterCount})`);
      assert.ok(wallCount >= 2, `${name} must include >= 2 obstacle tiles (${wallCount})`);

      WorldRules.validate({ grid: m.grid }, m.terrain);
      assert.equal(Rules.validate(m.town, m.grid), true);

      const fp = Ev.fingerprint(m);
      assert.equal(fps.has(fp), false, `${name} must have unique semantic fingerprint`);
      fps.add(fp);

      // Disjoint corridors + exact reachability (zero stray pockets!) + bridges on sand flanked by creek
      const stairSet = new Set(m.navigation.stairExclusive);
      const flatSet = new Set(m.navigation.flatExclusive);
      for (const k of stairSet) {
        assert.equal(flatSet.has(k), false, `${name}: corridor cell ${k} cannot belong to both routes`);
      }

      const reachable = reachableSet(m);
      const allowedWalkable = new Set([
        `${m.startOverride.x},${m.startOverride.y}`,
        `${m.targetPositions[0].x},${m.targetPositions[0].y}`,
        ...(m.navigation.sharedCoords || []),
        ...stairSet,
        ...flatSet
      ]);
      assert.deepEqual(
        [...reachable].sort(),
        [...allowedWalkable].sort(),
        `${name}: reachable tiles must match the exact two isolated corridors with zero leaks`
      );

      // Every decorative non-bridge prop must be unreachable and NOT placed on '#' or '~'
      const props = m[propsField] || [];
      for (const prop of props) {
        const ch = m.grid[prop.at.y]?.[prop.at.x];
        if (prop.kind === "plank-bridge") {
          assert.equal(ch, "s", `${name}: plank-bridge at (${prop.at.x},${prop.at.y}) must sit on sand tile 's'`);
          assert.equal(reachable.has(`${prop.at.x},${prop.at.y}`), true, `${name}: plank-bridge must be walkable`);
          if (prop.axis === "x") {
            assert.equal(m.grid[prop.at.y - 1]?.[prop.at.x], "~", `${name}: x-bridge needs creek north`);
            assert.equal(m.grid[prop.at.y + 1]?.[prop.at.x], "~", `${name}: x-bridge needs creek south`);
          } else {
            assert.equal(m.grid[prop.at.y]?.[prop.at.x - 1], "~", `${name}: z-bridge needs creek west`);
            assert.equal(m.grid[prop.at.y]?.[prop.at.x + 1], "~", `${name}: z-bridge needs creek east`);
          }
        } else {
          assert.notEqual(ch, "#", `${name}: decorative prop ${prop.kind} must not overlap '#' crate tile`);
          assert.notEqual(ch, "~", `${name}: decorative prop ${prop.kind} must not sit on water`);
          assert.equal(
            isReachable(m, prop.at),
            false,
            `${name}: decorative prop ${prop.kind} at (${prop.at.x},${prop.at.y}) must be isolated`
          );
          if (prop.kind !== "pines") {
            assert.equal(
              ch === "g" && isShrubAutoCell(prop.at.x, prop.at.y),
              false,
              `${name}: prop ${prop.kind} at (${prop.at.x},${prop.at.y}) must not overlap auto-shrub tile`
            );
          }
        }
      }

      // Walkable corridor 'g' tiles must never trigger auto-shrub tree placement
      for (const coordKey of allowedWalkable) {
        const [wx, wy] = coordKey.split(",").map(Number);
        if (m.grid[wy]?.[wx] === "g") {
          assert.equal(
            isShrubAutoCell(wx, wy),
            false,
            `${name}: walkable grass tile (${wx},${wy}) must not spawn auto-shrub tree`
          );
        }
      }

      // Full-graph Dijkstra: no hidden shortcut cheaper than theoretical optimal routes
      const stairTheoretical = m.navigation.routes.stair;
      const flatTheoretical = m.navigation.routes.flat;

      const globalMinMoves = solveOptimalOnGrid(m, "moves");
      assert.equal(
        globalMinMoves.moves,
        Math.min(stairTheoretical.moves, flatTheoretical.moves),
        `${name}: global min moves (${globalMinMoves.moves}) must equal theoretical min`
      );

      const globalMinTotal = solveOptimalOnGrid(m, "total");
      assert.equal(
        globalMinTotal.total,
        Math.min(stairTheoretical.total, flatTheoretical.total),
        `${name}: global min total (${globalMinTotal.total}) must equal theoretical min`
      );

      // Branch-restricted Dijkstra: each branch matches exact theoretical (moves, turns, total)
      const stairRestrictedMoves = solveOptimalOnGrid(m, "moves", flatSet);
      assert.equal(stairRestrictedMoves.moves, stairTheoretical.moves, `${name}: stair min moves (moves metric)`);
      const stairRestricted = solveOptimalOnGrid(m, "total", flatSet);
      assert.equal(stairRestricted.moves, stairTheoretical.moves, `${name}: stair min moves`);
      assert.equal(stairRestricted.turns, stairTheoretical.turns, `${name}: stair min turns`);
      assert.equal(stairRestricted.total, stairTheoretical.total, `${name}: stair min total`);

      const flatRestrictedMoves = solveOptimalOnGrid(m, "moves", stairSet);
      assert.equal(flatRestrictedMoves.moves, flatTheoretical.moves, `${name}: flat min moves (moves metric)`);
      const flatRestricted = solveOptimalOnGrid(m, "total", stairSet);
      assert.equal(flatRestricted.moves, flatTheoretical.moves, `${name}: flat min moves`);
      assert.equal(flatRestricted.turns, flatTheoretical.turns, `${name}: flat min turns`);
      assert.equal(flatRestricted.total, flatTheoretical.total, `${name}: flat min total`);
    }

    // Mutating terrain/objective/collectibleKind changes fingerprint
    const baseM = allScenarios[0].m;
    const baseFp = Ev.fingerprint(baseM);
    const mHeight = plain(baseM);
    mHeight.terrain.heights["5,3"] = 2;
    assert.notEqual(Ev.fingerprint(mHeight), baseFp);
    const mKind = plain(baseM);
    mKind.town.collectibleKind = "seed";
    assert.notEqual(Ev.fingerprint(mKind), baseFp);
    const mObj = plain(baseM);
    mObj.semanticConstraints.objective = "tie";
    assert.notEqual(Ev.fingerprint(mObj), baseFp);
  });
}

// ---------------------------------------------------------------------------
// 2. Guided + Challenge V0/V1/V2 optimal solutions & equivalent turn variants
// ---------------------------------------------------------------------------
{
  const p = E.profile();
  const gRes = await runLesson(p, (d, m) => {
    d.plan = "stair";
    d.commands = m.navigation.routes.stair.commands.map((action, idx) => ({ id: idx + 1, action }));
  });
  check("guided (moves): stair optimal (10 moves + 5 turns + 1 collect = 16) passes with bread collect", () => {
    assert.equal(gRes.execution.error, null);
    assert.equal(gRes.attempt.worldSuccess, true);
    assert.equal(gRes.attempt.success, true, gRes.attempt.failure);
    assert.equal(gRes.attempt.plan, "stair");
    assert.equal(gRes.attempt.actualRoute, "stair");
    assert.deepEqual(plain(gRes.attempt.costs), { moves: 10, turns: 5, collects: 1, total: 16 });
    const collectEvt = gRes.execution.events.find((e) => e.type === "collect");
    assert.match(collectEvt.message, /份面包/);
    assert.equal(p.guidedComplete, true);
    assert.equal(p.mastered, false);
  });

  // Alternative valid solution in guided: replace first "right" with 3x "left" (total 18 <= 20, moves=10)
  const pEquiv = E.profile();
  const equivRes = await runLesson(pEquiv, (d, m) => {
    const cmds = m.navigation.routes.stair.commands.slice();
    const rightIdx = cmds.indexOf("right");
    cmds.splice(rightIdx, 1, "left", "left", "left");
    d.plan = "stair";
    d.commands = cmds.map((action, idx) => ({ id: idx + 1, action }));
  });
  check("guided (moves): equivalent 3x left turn replacement (moves=10, total=18 <= 20) passes", () => {
    assert.equal(equivRes.execution.error, null);
    assert.equal(equivRes.attempt.worldSuccess, true);
    assert.equal(equivRes.attempt.success, true, equivRes.attempt.failure);
    assert.equal(equivRes.attempt.actualRoute, "stair");
    assert.equal(equivRes.attempt.costs.moves, 10);
    assert.equal(equivRes.attempt.costs.turns, 7);
    assert.equal(equivRes.attempt.hasIdleSpin, false);
  });

  // Challenge V0 (total): flat optimal (12+2+1=15) -> mastered === true
  p.phase = "challenge";
  p.variant = 0;
  const v0Res = await runLesson(p, (d, m) => {
    d.plan = "flat";
    d.commands = m.navigation.routes.flat.commands.map((action, idx) => ({ id: idx + 1, action }));
  });
  check("challenge V0 (total): flat optimal (15 total) passes and grants mastered === true", () => {
    assert.equal(v0Res.execution.error, null);
    assert.equal(v0Res.attempt.worldSuccess, true);
    assert.equal(v0Res.attempt.success, true, v0Res.attempt.failure);
    assert.equal(v0Res.attempt.plan, "flat");
    assert.equal(v0Res.attempt.actualRoute, "flat");
    assert.deepEqual(plain(v0Res.attempt.costs), { moves: 12, turns: 2, collects: 1, total: 15 });
    assert.equal(p.mastered, true);
  });

  // Challenge V1 (tie 16 = 16): BOTH stair and flat pass when matching d.plan
  for (const chosen of ["stair", "flat"]) {
    const pTie = E.profile();
    adapter.mission(base, pTie);
    pTie.phase = "challenge";
    pTie.variant = 1;
    const tieRes = await runLesson(pTie, (d, m) => {
      d.plan = chosen;
      d.commands = m.navigation.routes[chosen].commands.map((action, idx) => ({ id: idx + 1, action }));
    });
    check(`challenge V1 (tie 16=16): choosing and walking ${chosen} passes`, () => {
      assert.equal(tieRes.execution.error, null);
      assert.equal(tieRes.attempt.worldSuccess, true);
      assert.equal(tieRes.attempt.success, true, tieRes.attempt.failure);
      assert.equal(tieRes.attempt.plan, chosen);
      assert.equal(tieRes.attempt.actualRoute, chosen);
      assert.equal(tieRes.attempt.costs.total, 16);
    });
  }

  // Challenge V2 (moves): westbound stair optimal (8+5+1=14) passes
  const pV2 = E.profile();
  adapter.mission(base, pV2);
  pV2.phase = "challenge";
  pV2.variant = 2;
  const v2Res = await runLesson(pV2, (d, m) => {
    d.plan = "stair";
    d.commands = m.navigation.routes.stair.commands.map((action, idx) => ({ id: idx + 1, action }));
  });
  check("challenge V2 (moves): westbound stair optimal (8 moves, 5 turns, 14 total) passes", () => {
    assert.equal(v2Res.execution.error, null);
    assert.equal(v2Res.attempt.worldSuccess, true);
    assert.equal(v2Res.attempt.success, true, v2Res.attempt.failure);
    assert.equal(v2Res.attempt.plan, "stair");
    assert.equal(v2Res.attempt.actualRoute, "stair");
    assert.deepEqual(plain(v2Res.attempt.costs), { moves: 8, turns: 5, collects: 1, total: 14 });
  });
}

// ---------------------------------------------------------------------------
// 3. Misconceptions: wrong objective choice, plan/run mismatch, idle spin, cliff & water collision
// ---------------------------------------------------------------------------
{
  // 3a. guided (moves) mispicking flat -> worldSuccess=true, success=false
  const pWrongMoves = E.profile();
  const wrongMoves = await runLesson(pWrongMoves, (d, m) => {
    d.plan = "flat";
    d.commands = m.navigation.routes.flat.commands.map((action, idx) => ({ id: idx + 1, action }));
  });
  check("misconception: picking flat under moves objective gives worldSuccess=true, success=false", () => {
    assert.equal(wrongMoves.attempt.worldSuccess, true);
    assert.equal(wrongMoves.attempt.success, false);
    assert.equal(wrongMoves.attempt.actualRoute, "flat");
    assert.match(wrongMoves.attempt.failure, /前进次数最少/);
  });

  // 3b. V0 (total) mispicking stair -> worldSuccess=true, success=false
  const pWrongTotal = E.profile();
  adapter.mission(base, pWrongTotal);
  pWrongTotal.phase = "challenge";
  pWrongTotal.variant = 0;
  const wrongTotal = await runLesson(pWrongTotal, (d, m) => {
    d.plan = "stair";
    d.commands = m.navigation.routes.stair.commands.map((action, idx) => ({ id: idx + 1, action }));
  });
  check("misconception: picking stair under total objective gives worldSuccess=true, success=false", () => {
    assert.equal(wrongTotal.attempt.worldSuccess, true);
    assert.equal(wrongTotal.attempt.success, false);
    assert.equal(wrongTotal.attempt.actualRoute, "stair");
    assert.match(wrongTotal.attempt.failure, /全部指令最少/);
  });

  // 3c. V2 (moves) mispicking flat -> worldSuccess=true, success=false
  const pWrongV2 = E.profile();
  adapter.mission(base, pWrongV2);
  pWrongV2.phase = "challenge";
  pWrongV2.variant = 2;
  const wrongV2 = await runLesson(pWrongV2, (d, m) => {
    d.plan = "flat";
    d.commands = m.navigation.routes.flat.commands.map((action, idx) => ({ id: idx + 1, action }));
  });
  check("misconception: picking flat in V2 moves objective gives worldSuccess=true, success=false", () => {
    assert.equal(wrongV2.attempt.worldSuccess, true);
    assert.equal(wrongV2.attempt.success, false);
    assert.match(wrongV2.attempt.failure, /前进次数最少/);
  });

  // 3d. Plan A / walk B mismatch in guided and tie
  const pMismatchG = E.profile();
  const mismatchG = await runLesson(pMismatchG, (d, m) => {
    d.plan = "flat";
    d.commands = m.navigation.routes.stair.commands.map((action, idx) => ({ id: idx + 1, action }));
  });
  const pMismatchTie = E.profile();
  adapter.mission(base, pMismatchTie);
  pMismatchTie.phase = "challenge";
  pMismatchTie.variant = 1;
  const mismatchTie = await runLesson(pMismatchTie, (d, m) => {
    d.plan = "stair";
    d.commands = m.navigation.routes.flat.commands.map((action, idx) => ({ id: idx + 1, action }));
  });
  check("misconception: choosing plan A while walking route B fails in both guided and tie", () => {
    assert.equal(mismatchG.attempt.worldSuccess, true);
    assert.equal(mismatchG.attempt.success, false);
    assert.equal(mismatchG.attempt.actualRoute, "stair");
    assert.match(mismatchG.attempt.failure, /不一致/);

    assert.equal(mismatchTie.attempt.worldSuccess, true);
    assert.equal(mismatchTie.attempt.success, false);
    assert.equal(mismatchTie.attempt.actualRoute, "flat");
    assert.match(mismatchTie.attempt.failure, /不一致/);
  });

  // 3e. Wasted instructions: idle spin (left+right) in guided & extra turns in total/tie & post-collect turn
  const pIdleSpin = E.profile();
  const idleSpin = await runLesson(pIdleSpin, (d, m) => {
    d.plan = "stair";
    d.commands = ["left", "right", ...m.navigation.routes.stair.commands].map((action, idx) => ({ id: idx + 1, action }));
  });
  const pPostTurn = E.profile();
  const postTurn = await runLesson(pPostTurn, (d, m) => {
    d.plan = "stair";
    d.commands = [...m.navigation.routes.stair.commands, "left"].map((action, idx) => ({ id: idx + 1, action }));
  });
  const pOverTotal = E.profile();
  adapter.mission(base, pOverTotal);
  pOverTotal.phase = "challenge";
  pOverTotal.variant = 0;
  const overTotal = await runLesson(pOverTotal, (d, m) => {
    const cmds = m.navigation.routes.flat.commands.slice();
    const leftIdx = cmds.indexOf("left");
    cmds.splice(leftIdx, 1, "right", "right", "right");
    d.plan = "flat";
    d.commands = cmds.map((action, idx) => ({ id: idx + 1, action }));
  });
  check("misconception: idle spin, post-collect waste, and extra turns under total objective are rejected", () => {
    assert.equal(idleSpin.attempt.worldSuccess, true);
    assert.equal(idleSpin.attempt.success, false);
    assert.equal(idleSpin.attempt.hasIdleSpin, true);

    assert.equal(postTurn.attempt.worldSuccess, true);
    assert.equal(postTurn.attempt.success, false);
    assert.equal(postTurn.attempt.hasPostCollectAction, true);

    assert.equal(overTotal.attempt.worldSuccess, true);
    assert.equal(overTotal.attempt.success, false);
    assert.equal(overTotal.attempt.costs.total, 17);
  });

  // 3f. Mid-route collision with stairless height cliff (collision-fail)
  const pCliff = E.profile();
  const cliffRes = await runLesson(pCliff, (d) => {
    d.plan = "flat";
    // Walk to (8,2)[h=0] then turn W and try to climb onto (7,2)[h=1] without a stair
    d.commands = [
      "move", "move", "move", "move", "move", "move", "move", "left",
      "move", "move", "move", "left", "move", "collect"
    ].map((action, idx) => ({ id: idx + 1, action }));
  });
  check("boundary: stepping onto raised tile without stair stops with collision-fail", () => {
    assert.ok(cliffRes.execution.error);
    assert.match(cliffRes.execution.error, /高差之间没有相连台阶/);
    const lastEvt = cliffRes.execution.events.at(-1);
    assert.equal(lastEvt.type, "collision-fail");
    assert.equal(lastEvt.failureKind, "terrain");
    assert.equal(cliffRes.attempt.worldSuccess, false);
    assert.equal(cliffRes.attempt.success, false);
  });

  // 3g. Stepping off bridge into creek water stops safely (blocked)
  const pCreek = E.profile();
  const creekRes = await runLesson(pCreek, (d) => {
    d.plan = "flat";
    // Walk east to Bridge 1 (5,5), turn left (N) and step into creek (5,4)
    d.commands = ["move", "move", "move", "move", "left", "move"].map((action, idx) => ({ id: idx + 1, action }));
  });
  check("boundary: stepping off wooden bridge into creek water stops cleanly without crossing", () => {
    assert.ok(creekRes.execution.error);
    assert.equal(creekRes.attempt.worldSuccess, false);
    assert.equal(creekRes.attempt.success, false);
  });

  // 3h. Missing plan & empty collect & empty program
  const pNoPlan = E.profile();
  const mNoPlan = adapter.mission(base, pNoPlan);
  adapter.edit(mNoPlan, pNoPlan, { action: "add", value: "move" });
  const emptyCollectRes = await runLesson(E.profile(), (d) => {
    d.plan = "stair";
    d.commands = [{ id: 1, action: "collect" }];
  });
  check("boundary: missing plan throws actionable prompt, empty collect uses bread wording", () => {
    assert.throws(() => adapter.source(mNoPlan, adapter.draft(pNoPlan)), /计划走的路线/);
    assert.throws(() => adapter.source(mNoPlan, { commands: [], plan: "stair" }), /先从左侧点击/);
    assert.ok(emptyCollectRes.execution.error);
    assert.match(emptyCollectRes.execution.error, /拾取的面包/);
    assert.equal(emptyCollectRes.execution.events.at(-1).type, "action-fail");
    assert.equal(emptyCollectRes.execution.events.at(-1).failureKind, "empty-collect");
  });
}

// ---------------------------------------------------------------------------
// 4. Strong-hint isolation, refresh recovery, legacy 1.8-03.1 & 2.2-03.1 archive, edit & UI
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

  // Assist on challenge V0 -> must NOT grant mastery even after re-entering V0
  p.phase = "challenge";
  p.variant = 0;
  const mC0 = adapter.mission(base, p);
  p.assisted = true;
  Ev.expose(p, mC0, 3, true);
  await runLesson(p, (d, m) => adapter.reference(m, p));
  assert.equal(p.mastered, false);

  p.phase = "guided";
  adapter.mission(base, p);
  p.phase = "challenge";
  p.variant = 0;
  adapter.mission(base, p);
  assert.equal(p.assisted, true, "re-entering exposed V0 restores assisted=true");
  await runLesson(p, (d, m) => adapter.reference(m, p));
  assert.equal(p.mastered, false);

  // Unexposed V1 solved cleanly (without adapter.reference) -> mastered === true
  p.phase = "challenge";
  p.variant = 1;
  const mC1 = adapter.mission(base, p);
  assert.equal(p.assisted, false);
  await runLesson(p, (d, m) => {
    d.plan = "stair";
    d.commands = m.navigation.routes.stair.commands.map((action, idx) => ({ id: idx + 1, action }));
  });
  assert.equal(p.mastered, true);

  // Verify adapter.reference() directly marks strong-hint exposure on fresh V2
  const pRef = E.profile();
  adapter.mission(base, pRef);
  await runLesson(pRef, (d, m) => adapter.reference(m, pRef));
  pRef.phase = "challenge";
  pRef.variant = 2;
  const mRefC2 = adapter.mission(base, pRef);
  adapter.reference(mRefC2, pRef);
  assert.equal(pRef.assisted, true, "adapter.reference() must expose strong hint");
  await runLesson(pRef, null);
  assert.equal(pRef.mastered, false, "solving via adapter.reference() must not grant mastery");

  // Reload recovery via E.profile(JSON.parse(JSON.stringify(p)))
  const reloaded = E.profile(JSON.parse(JSON.stringify(p)));
  adapter.reconcile(reloaded);
  const reloadedM = adapter.mission(base, reloaded);
  check("strong-hint isolation (including adapter.reference) and refresh persistence via E.profile survive round-trip", () => {
    assert.equal(reloaded.contentRevision, "2.2-03.2");
    assert.equal(reloaded.mastered, true);
    assert.ok(reloaded.attempts.length >= 3);
    assert.ok(Object.keys(reloaded.townDrafts || {}).length >= 3);
    assert.equal(reloadedM.early.key, mC1.early.key);
  });
}

check("legacy 1.8-03.1 and prior 2.2-03.1 mastered profiles are archived and not inherited into 2.2-03.2", () => {
  for (const oldRev of ["1.8-03.1", "2.2-03.1"]) {
    const legacy = E.profile();
    legacy.contentRevision = oldRev;
    legacy.mastered = true;
    legacy.completed = true;
    legacy.guidedComplete = true;
    legacy.guidedEvidence = { id: `old-${oldRev}`, contentRevision: oldRev, success: true };

    const mUp = adapter.mission(base, legacy);
    assert.equal(mUp.contentRevision, "2.2-03.2");
    assert.equal(legacy.contentRevision, "2.2-03.2");
    assert.equal(legacy.mastered, false);
    assert.equal(legacy.completed, false);
    assert.equal(legacy.guidedComplete, false);
    assert.equal(legacy.contentArchives[oldRev].guidedEvidence.id, `old-${oldRev}`);
  }
});

check("edit handles plan selection, select/replace/remove/undo/clear, and limit 20", () => {
  const p = E.profile();
  const m = adapter.mission(base, p);
  const planRes = adapter.edit(m, p, { action: "plan", value: "stair" });
  assert.equal(planRes.reset, true);
  assert.equal(adapter.draft(p).plan, "stair");
  adapter.edit(m, p, { action: "plan", value: "flat" });
  assert.equal(adapter.draft(p).plan, "flat");
  adapter.edit(m, p, { action: "undo" });
  assert.equal(adapter.draft(p).plan, "stair");

  for (let i = 0; i < L.LIMIT; i += 1) {
    assert.equal(adapter.edit(m, p, { action: "add", value: "move" }).reset, true);
  }
  const over = adapter.edit(m, p, { action: "add", value: "collect" });
  assert.equal(over.reset, false);
  assert.match(over.notice, /最多放 20 张/);

  const d = adapter.draft(p);
  const firstId = d.commands[0].id;
  adapter.edit(m, p, { action: "select", value: firstId });
  assert.equal(d.selected, firstId);
  adapter.edit(m, p, { action: "add", value: "left" });
  assert.equal(d.commands[0].action, "left");
  assert.equal(d.commands[0].id, firstId);
  assert.equal(d.selected, null);
  adapter.edit(m, p, { action: "undo" });
  assert.equal(d.commands[0].action, "move");
  adapter.edit(m, p, { action: "remove", value: firstId });
  assert.equal(d.commands.length, L.LIMIT - 1);
  adapter.edit(m, p, { action: "clear" });
  assert.equal(d.commands.length, 0);
});

check("UI builder, render, and minimap preserve route selection, bridge/landmark icons, bread labels, and XSS escaping", () => {
  const p = E.profile();
  const m = adapter.mission(base, p);
  adapter.reference(m, p);
  const view = adapter.builder(m, p, {
    running: false,
    notice: "测试<script>alert(1)</script>",
    playback: {
      event: {
        line: 16,
        programStep: "command-16",
        message: "第 16 行 collect()：已拾取 1 / 1 份面包。",
        state: {
          x: 7,
          y: 1,
          directionName: "N",
          collectedKeys: ["7,1"]
        }
      }
    }
  });

  assert.equal(view.hideFunctionTab, true);
  assert.equal(view.count, 16);
  assert.match(view.palette, /拾取面包/);
  assert.match(view.palette, /collect\(\)/);
  assert.match(view.list, /class="program-replace" data-lesson-action="select"/);
  assert.match(view.list, /is-current/);
  assert.match(view.feedback, /已编 10 前进 \/ 5 转向 \/ 共 16 条/);
  assert.match(view.feedback, /&lt;script&gt;alert\(1\)&lt;\/script&gt;/);

  // Fresh profile UI must not leak optimal choice before student picks a route
  const freshP = E.profile();
  const freshM = adapter.mission(base, freshP);
  const freshHtml = adapter.render(freshM, freshP);
  assert.equal(/应选|推荐|最优/.test(freshHtml), false, "initial UI must not leak answer");

  const html = adapter.render(m, p, {
    storage: "已自动保存",
    running: false,
    playback: {
      event: {
        line: 16,
        state: {
          x: 7,
          y: 1,
          directionName: "N",
          collectedKeys: ["7,1"]
        }
      }
    }
  });
  for (const cls of [
    "early-heading", "early-phases", "early-goal", "foundation-rule",
    "navigation-choice", "navigation-route-grid", "parameter-support",
    "early-help-details", "parameter-code", "parameter-overview", "early-mastery"
  ]) {
    assert.ok(html.includes(cls), `render() must include CSS class ${cls}`);
  }
  assert.match(html, /data-lesson-action="plan" data-value="stair"/);
  assert.match(html, /data-lesson-action="plan" data-value="flat"/);
  for (const glyph of ["起", "阶", "桥", "取", "烤", "店", "风", "屋", "摊", "田", "↑"]) {
    assert.ok(html.includes(glyph), `minimap must render glyph ${glyph}`);
  }
});

// ---------------------------------------------------------------------------
// 5. 3D scene rendering check across ALL 4 stages (!town.diorama, bridges, bakery, windmill, shop-live, < 1500 meshes)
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
    "signal-runner-node/world-props/collectible.js",
    "signal-runner-node/world-props/plank-bridge.js",
    "signal-runner-node/world-props/bakery.js",
    "signal-runner-node/world-props/windmill.js",
    "signal-runner-node/world-props/farm-plot.js",
    "signal-runner-node/world-props/shop-live.js",
    "signal-runner-node/world-scene.js"
  ]) {
    vm.runInContext(await read(f), sceneCtx, { filename: f });
  }

  function buildSimState(m, collected = false) {
    const beacons = new Map();
    const voids = new Set();
    const waters = new Set();
    const walls = new Set();
    const materials = new Map();
    let relay = null;
    m.grid.forEach((row, y) => [...row].forEach((tile, x) => {
      const k = `${x},${y}`;
      if (tile === "_" || tile === " ") voids.add(k);
      if (tile === "~") { voids.add(k); waters.add(k); }
      if (tile === "#") walls.add(k);
      if (tile === "s") materials.set(k, "sand");
      if (tile === "g") materials.set(k, "grass");
      if (tile === "B") beacons.set(k, { x, y });
      if (tile === "R") relay = { x, y };
    }));
    m.targetPositions.forEach((pt) => beacons.set(`${pt.x},${pt.y}`, { ...pt }));
    const pos = collected ? m.targetPositions[0] : m.startOverride;
    return {
      x: pos.x,
      y: pos.y,
      dir: m.startDir,
      shield: 0,
      path: [{ ...m.startOverride }],
      collected: collected ? new Set([`${m.targetPositions[0].x},${m.targetPositions[0].y}`]) : new Set(),
      grid: {
        width: m.grid[0].length,
        height: m.grid.length,
        start: { ...m.startOverride },
        relay,
        voids,
        waters,
        walls,
        hazards: new Set(),
        materials,
        beacons
      }
    };
  }

  const canvas = {
    clientWidth: 960,
    clientHeight: 640,
    isConnected: true,
    getBoundingClientRect: () => ({ width: 960, height: 640 })
  };
  const scene = sceneCtx.CodeQuestWorldScene.create(canvas, {});

  check("3D world-scene renders all 4 full-island stages (!diorama) with bridges, bakery, windmill, shop-live, bread collectible, and < 1500 meshes", () => {
    for (const { name, m } of allScenarios) {
      scene.render(buildSimState(m, false), m, {});
      const rootNode = capturedScene.children[0];
      const stats = sceneCtx.__cqp3d;
      assert.ok(stats.props["plank-bridge"] >= 2, `${name}: plank-bridge >= 2`);
      assert.equal(stats.props.bakery, 1, `${name}: bakery === 1`);
      assert.equal(stats.props["shop-live"], 1, `${name}: shop-live === 1`);
      assert.equal(stats.props.windmill, 1, `${name}: windmill === 1`);
      assert.ok(stats.props.house >= 1, `${name}: house >= 1`);
      assert.ok(stats.props.stall >= 2, `${name}: stall >= 2`);
      assert.ok(stats.props["farm-plot"] >= 2, `${name}: farm-plot >= 2`);
      assert.ok(stats.meshes > 0 && stats.meshes < 1500, `${name}: meshes=${stats.meshes} must be < 1500`);

      const breadBefore = rootNode.children.find((n) => n.userData?.kind === "collectible");
      assert.equal(breadBefore?.userData?.collectibleKind, "bread");
      assert.equal(breadBefore?.userData?.collected, false);
      const wmBefore = rootNode.children.find((n) => n.userData?.kind === "windmill");
      assert.equal(wmBefore?.userData?.fastSpin, false, `${name}: windmill starts slow`);
      const plotsBefore = rootNode.children.filter((n) => n.userData?.kind === "farm-plot");
      assert.ok(plotsBefore.length >= 2 && plotsBefore.every((n) => n.userData?.bloomed === false), `${name}: farm-plots start unbloomed`);

      scene.render(buildSimState(m, true), m, {});
      const statsAfter = sceneCtx.__cqp3d;
      assert.ok(statsAfter.meshes > 0 && statsAfter.meshes < 1500, `${name} (collected): meshes=${statsAfter.meshes} must be < 1500`);
      const rootAfter = capturedScene.children[0];
      const breadAfter = rootAfter.children.find((n) => n.userData?.kind === "collectible");
      assert.equal(breadAfter?.userData?.collectibleKind, "bread");
      assert.equal(breadAfter?.userData?.collected, true);
      const wmAfter = rootAfter.children.find((n) => n.userData?.kind === "windmill");
      assert.equal(wmAfter?.userData?.fastSpin, true, `${name}: windmill speeds up after collecting bread`);
      const plotsAfter = rootAfter.children.filter((n) => n.userData?.kind === "farm-plot");
      assert.ok(plotsAfter.length >= 2 && plotsAfter.every((n) => n.userData?.bloomed === true), `${name}: farm-plots bloom after collecting bread`);
    }
  });
}

console.log(`lesson-03: ${passed} checks passed.`);
