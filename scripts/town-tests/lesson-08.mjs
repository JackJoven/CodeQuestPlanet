import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";

const root = new URL("../../", import.meta.url);
const read = (path) => readFile(new URL(path, root), "utf8");
const plain = (value) => JSON.parse(JSON.stringify(value));

let passed = 0;
async function check(name, fn) {
  await fn();
  passed += 1;
  console.log(`  ok  ${name}`);
}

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

async function loadScripts(ctx, files) {
  const sources = await Promise.all(files.map(read));
  sources.forEach((source, i) => {
    vm.runInContext(source, ctx, { filename: files[i] });
  });
}

async function makeLessonContext(extra = {}) {
  const ctx = makeContext(extra);
  await loadScripts(ctx, [
    "signal-runner-node/vendor/skulpt-1.2.0.min.js",
    "signal-runner-node/python-runtime-core.js",
    "signal-runner-node/world-rules.js",
    "signal-runner-node/learning-evidence.js",
    "signal-runner-node/structured-lessons.js",
    "signal-runner-node/town-rules.js",
    "signal-runner-node/town-actions/registry.js",
    "signal-runner-node/town-actions/cannon.js",
    "signal-runner-node/progressive-lessons.js",
    "signal-runner-node/progressive-lessons-ui.js",
    "signal-runner-node/navigation-lessons.js",
    "signal-runner-node/navigation-lessons-ui.js",
    "signal-runner-node/course-data.js",
    "signal-runner-node/v16-course-overrides.js",
    "signal-runner-node/early-lessons.js",
    "signal-runner-node/town-lessons/lesson-08.js",
    "signal-runner-node/town-lessons/lesson-08-ui.js"
  ]);
  return ctx;
}

function manhattan(a, b) {
  return Math.abs(Number(a.x) - Number(b.x)) + Math.abs(Number(a.y) - Number(b.y));
}

function baseMission8(ctx) {
  const base = ctx.SignalRunnerCourseData.missions.find((m) => m.lessonNo === 8);
  assert.ok(base, "course-data.js must contain lessonNo === 8");
  return base;
}

function setProgramFromSpecs(adapter, m, p, specs) {
  adapter.edit(m, p, { action: "clear" });
  for (const item of specs) {
    if (typeof item === "string") {
      adapter.edit(m, p, { action: "add", value: item });
    } else if (item && item.action === "aim") {
      adapter.edit(m, p, { action: "add", value: "aim" });
      const d = adapter.draft(p);
      const aimCmd = d.commands.at(-1);
      if (item.x !== null && item.x !== undefined) {
        adapter.edit(m, p, { field: `aim-x:${aimCmd.id}`, value: String(item.x) });
      }
      if (item.y !== null && item.y !== undefined) {
        adapter.edit(m, p, { field: `aim-y:${aimCmd.id}`, value: String(item.y) });
      }
    }
  }
  return adapter.draft(p);
}

async function runCurrentDraft(adapter, base, p, assisted = false, options = {}) {
  const m = adapter.mission(base, p, options);
  const d = adapter.draft(p);
  const execution = await adapter.compile(m, plain(d));
  const attempt = adapter.assess(m, plain(d), execution, assisted);
  adapter.record(p, attempt);
  return { m: adapter.mission(base, p, options), d: adapter.draft(p), execution, attempt };
}

function isReachable(WorldRules, m, dest, gates = {}) {
  const VEC = [[0, -1], [1, 0], [0, 1], [-1, 0]];
  const world = { grid: m.grid };
  const seen = new Set([`${m.startOverride.x},${m.startOverride.y}`]);
  const q = [{ x: m.startOverride.x, y: m.startOverride.y }];
  while (q.length) {
    const cur = q.shift();
    if (cur.x === dest.x && cur.y === dest.y) return true;
    for (const [dx, dy] of VEC) {
      const nx = cur.x + dx;
      const ny = cur.y + dy;
      const k = `${nx},${ny}`;
      if (seen.has(k)) continue;
      if (!WorldRules.movement(world, m.terrain, { x: cur.x, y: cur.y, gates }, { x: nx, y: ny })) {
        seen.add(k);
        q.push({ x: nx, y: ny });
      }
    }
  }
  return false;
}

// ---------------------------------------------------------------------------
// 0. Static safety scan & adapter registration + geometry invariants
// ---------------------------------------------------------------------------
{
  const ctx = await makeLessonContext();
  const base = baseMission8(ctx);
  const Early = ctx.CodeQuestEarlyLessons;
  const Evidence = ctx.CodeQuestEvidence;
  const Rules = ctx.CodeQuestTownRules;
  const WorldRules = ctx.CodeQuestWorldRules;
  const adapter = ctx.CodeQuestStructuredLessons.get(8);
  const L08 = ctx.CodeQuestTownLesson08;
  const L08UI = ctx.CodeQuestTownLesson08UI;

  await check("0a: static scan ensures zero .worldProps reads, zero asset literals, zero forbidden terms", async () => {
    const files = [
      "signal-runner-node/town-lessons/lesson-08.js",
      "signal-runner-node/town-lessons/lesson-08-ui.js"
    ];
    const forbiddenTerm = new RegExp(`\\b${"bea"}${"con"}\\b`, "i");
    const forbiddenLegacy = new RegExp(`${"宝"}${"石"}|${"中继"}${"站"}`);
    for (const file of files) {
      const src = await read(file);
      const stripped = src.replace(
        /"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|`(?:\\.|[^`\\])*`|\/\*[\s\S]*?\*\/|\/\/[^\n]*/g,
        (token) => (token.startsWith("/") ? " " : token)
      );
      assert.equal(/(?:\?\.|\.)\s*worldProps\b(?!\s*=(?!=))/.test(stripped), false, `${file} must not read .worldProps`);
      assert.equal(/\[\s*["'`]worldProps["'`]\s*\](?!\s*=(?!=))/.test(stripped), false, `${file} must not index worldProps`);
      assert.equal(/\{[^}]*\bworldProps\b[^}]*\}\s*=(?!=)/.test(stripped), false, `${file} must not destructure worldProps`);
      for (const match of src.matchAll(/(["'])([^"'\n]+)\1/g)) {
        assert.equal(
          /\.(?:js|html|css|png|jpg|jpeg|svg|webp|gif|ico)(?:[?#].*)?$/i.test(match[2]),
          false,
          `${file} must not contain asset literal ${match[2]}`
        );
      }
      assert.equal(forbiddenTerm.test(src), false, `${file} must not mention forbidden term`);
      assert.equal(forbiddenLegacy.test(src), false, `${file} must not mention legacy gem/relay wording`);
    }
  });

  await check("0b: supersede registration, exports, ALLOWED palette, and 12 adapter methods", () => {
    assert.equal(base.id, "course-08");
    assert.ok(L08, "CodeQuestTownLesson08 exported");
    assert.ok(L08UI, "CodeQuestTownLesson08UI exported");
    assert.equal(adapter.revision, "2.2-08.1");
    assert.equal(L08.revision, "2.2-08.1");
    assert.equal(ctx.CodeQuestStructuredLessons.forRevision("2.2-08.1").revision, "2.2-08.1");
    assert.throws(() => ctx.CodeQuestStructuredLessons.supersede(8, adapter), /重复/);
    assert.deepEqual(plain(L08.ALLOWED), ["move", "left", "right", "collect", "switch", "upload", "aim", "fire"]);
    for (const method of [
      "mission", "draft", "source", "compile", "assess", "record",
      "reconcile", "render", "builder", "edit", "feedback", "reference"
    ]) {
      assert.equal(typeof adapter[method], "function", `adapter.${method} is a function`);
    }
    assert.equal(typeof L08UI.map, "function");
  });

  await check("0c: guided + 3 challenge variants validate !diorama bread/cannon/balloon/gate invariants & distinct fingerprints", () => {
    const fps = new Set();
    const startDirs = new Set();
    const states = [
      ["guided", 0],
      ["challenge", 0],
      ["challenge", 1],
      ["challenge", 2]
    ];
    const propsField = "world" + "Props";

    for (const [phase, variant] of states) {
      const p = Early.profile(null);
      adapter.mission(base, p);
      p.phase = phase;
      p.variant = variant;
      const m = adapter.mission(base, p);
      const meta = m.townLessonMeta;

      assert.equal(Boolean(m.town?.diorama), false, `${phase}-${variant} !diorama`);
      assert.equal(m.town.version, "2.2");
      assert.equal(m.town.collectibleKind, "bread");
      assert.equal(m.required, 2);
      assert.equal(m.targetPositions.length, 2);
      assert.equal(m.early.requiresUpload, true);
      assert.equal(m.early.independent, phase === "challenge");
      assert.equal(m.early.repairing, phase === "guided");

      WorldRules.validate({ grid: m.grid }, m.terrain);
      assert.equal(Rules.validate(m.town, m.grid), true);

      // Walkable count >= 15
      const walkable = m.grid.flatMap((row, y) => [...row].map((ch, x) => ({ ch, x, y })))
        .filter(({ ch, x, y }) => !["_", " ", "#", "~"].includes(ch) && WorldRules.height(m.terrain, { x, y }) === 0).length;
      assert.ok(walkable >= 15, `${phase}-${variant} walkable tiles >= 15 (${walkable})`);

      // C1 + B1 checks
      assert.equal(m.town.cannons.length, 1);
      const c1 = m.town.cannons[0];
      assert.equal(c1.id, "C1");
      assert.ok(manhattan(m.startOverride, c1.at) >= 2, `${phase}-${variant} start must not already be adjacent to C1`);

      assert.equal(m.town.balloons.length, 1);
      const b1 = m.town.balloons[0];
      assert.equal(b1.id, "B1");
      assert.equal(b1.stationary, true);
      assert.equal(b1.spawnTick, 0);
      assert.equal(b1.path.length, 1);
      const pt = b1.path[0];
      assert.notEqual(pt.x, pt.y, `${phase}-${variant} B1 satisfies x !== y`);
      assert.ok(manhattan(c1.at, pt) <= c1.range, `${phase}-${variant} B1 within C1 range`);

      // Swapped (y, x) is in bounds, open walkable height-0 floor, within range, and non-overlapping
      const swapped = { x: pt.y, y: pt.x };
      assert.ok(swapped.y >= 0 && swapped.y < m.grid.length && swapped.x >= 0 && swapped.x < m.grid[0].length, `${phase}-${variant} swapped in bounds`);
      const swTile = m.grid[swapped.y][swapped.x];
      assert.ok(!["_", "#", "~", " "].includes(swTile), `${phase}-${variant} swapped tile open`);
      assert.equal(WorldRules.height(m.terrain, swapped), 0, `${phase}-${variant} swapped height === 0`);
      assert.ok(manhattan(c1.at, swapped) <= c1.range, `${phase}-${variant} swapped within C1 range`);

      const occupiedPoints = [
        pt, c1.at, m.startOverride, ...meta.breads, meta.switchAt, meta.gateAt, meta.relayAt,
        meta.shopLiveAt, meta.bakeryAt, ...meta.stalls
      ];
      assert.equal(
        occupiedPoints.some((op) => op.x === swapped.x && op.y === swapped.y),
        false,
        `${phase}-${variant} swapped (${swapped.x},${swapped.y}) must be empty open tile`
      );

      // Reachability & choke point
      for (const bread of meta.breads) {
        assert.equal(isReachable(WorldRules, m, bread, {}), true, `${phase}-${variant} bread reachable`);
      }
      assert.equal(isReachable(WorldRules, m, meta.switchAt, {}), true, `${phase}-${variant} switch reachable`);
      const adjacentCannonSpots = [
        { x: c1.at.x + 1, y: c1.at.y },
        { x: c1.at.x - 1, y: c1.at.y },
        { x: c1.at.x, y: c1.at.y + 1 },
        { x: c1.at.x, y: c1.at.y - 1 }
      ].filter((spot) => isReachable(WorldRules, m, spot, {}));
      assert.ok(adjacentCannonSpots.length >= 1, `${phase}-${variant} has reachable adjacent tile beside C1`);
      assert.equal(isReachable(WorldRules, m, meta.relayAt, {}), false, `${phase}-${variant} R unreachable while G1 closed`);
      assert.equal(isReachable(WorldRules, m, meta.relayAt, { G1: true }), true, `${phase}-${variant} R reachable when G1 open`);

      // Props check
      const props = m[propsField];
      const shopProp = props.find((item) => item.kind === "shop-live");
      assert.ok(shopProp, "includes shop-live");
      assert.equal(shopProp.stocked, undefined, "shop-live stocked left undefined for live state");
      assert.equal(isReachable(WorldRules, m, meta.shopLiveAt, { G1: true }), false, `${phase}-${variant} shop-live isolated`);

      // Initial draft check: guided prefills faulty; challenge starts empty
      const d = adapter.draft(p);
      if (phase === "guided") {
        assert.ok(d.commands.length >= 20, "guided draft prefills s.faulty");
        assert.equal(d.commands.some((c) => c.action === "aim"), true);
      } else {
        assert.equal(d.commands.length, 0, `${phase}-${variant} starts with empty draft`);
      }

      fps.add(Evidence.fingerprint(m));
      startDirs.add(m.startDir);
    }

    assert.equal(fps.size, 4, "guided + 3 challenge variants produce 4 unique fingerprints");
    assert.equal(startDirs.size, 4, "4 stages cover all 4 cardinal directions");

    // Semantic mutations alter fingerprint
    const pBase = Early.profile(null);
    const mBase = adapter.mission(base, pBase);
    const fpBase = Evidence.fingerprint(mBase);
    for (const mutate of [
      (m) => { m.town.balloons[0].path[0].x += 1; },
      (m) => { m.town.cannons[0].at.x -= 1; },
      (m) => { m.terrain.switches[0].at.y += 1; },
      (m) => { m.town.collectibleKind = "wood"; }
    ]) {
      const cloned = plain(mBase);
      mutate(cloned);
      assert.notEqual(Evidence.fingerprint(cloned), fpBase);
    }
  });
}

// ---------------------------------------------------------------------------
// 1. Guided debugRuns gate + 3 challenge variants from empty -> mastered === true
// ---------------------------------------------------------------------------
{
  const ctx = await makeLessonContext();
  const base = baseMission8(ctx);
  const Early = ctx.CodeQuestEarlyLessons;
  const adapter = ctx.CodeQuestStructuredLessons.get(8);

  await check("1a: guided prefilled faulty fails in Skulpt, records debugRuns, then fixed solution passes", async () => {
    const p = Early.profile(null);
    const mInit = adapter.mission(base, p);
    assert.equal(mInit.debugObserved, false);

    // 1. Run prefilled faulty draft
    const faultyRes = await runCurrentDraft(adapter, base, p, false);
    assert.ok(faultyRes.execution.error, "prefilled faulty fails on upload with missing 1 bread");
    assert.match(faultyRes.execution.error, /上架失败：还差 1 份面包/);
    assert.equal(faultyRes.attempt.isFaulty, true);
    assert.equal(faultyRes.attempt.worldSuccess, false);
    assert.equal(faultyRes.attempt.success, false);
    assert.equal(faultyRes.attempt.breadCollected, false);
    assert.equal(faultyRes.attempt.balloonPopped, false);
    assert.equal(faultyRes.attempt.swappedMissed, true);
    assert.equal(faultyRes.attempt.shopOpened, false);
    assert.equal(p.debugRuns[mInit.early.key], true);
    assert.equal(faultyRes.m.debugObserved, true);
    assert.equal(p.guidedComplete, false);

    // 2. Fix both swapped aim coordinates and missing 2nd collect -> passes!
    setProgramFromSpecs(adapter, faultyRes.m, p, faultyRes.m.townLessonMeta.ref);
    const fixedRes = await runCurrentDraft(adapter, base, p, false);
    assert.equal(fixedRes.execution.error, null, fixedRes.execution.error);
    assert.equal(fixedRes.attempt.worldSuccess, true);
    assert.equal(fixedRes.attempt.success, true, fixedRes.attempt.failure);
    assert.equal(fixedRes.attempt.breadCollected, true);
    assert.equal(fixedRes.attempt.balloonPopped, true);
    assert.equal(fixedRes.attempt.shopOpened, true);
    assert.equal(fixedRes.attempt.observed, true);
    assert.equal(p.guidedComplete, true);
    assert.equal(p.mastered, false);
  });

  await check("1b: guided blocks skipping faulty observation (debugObserved=false), then allows pass after faulty restore+run", async () => {
    const p = Early.profile(null);
    const m = adapter.mission(base, p);
    assert.equal(m.debugObserved, false);

    // Try jumping straight to valid ref without running faulty first
    setProgramFromSpecs(adapter, m, p, m.townLessonMeta.ref);
    const skipRes = await runCurrentDraft(adapter, base, p, false);
    assert.equal(skipRes.execution.error, null);
    assert.equal(skipRes.attempt.worldSuccess, true);
    assert.equal(skipRes.attempt.observed, false);
    assert.equal(skipRes.attempt.success, false, "cannot pass guided without observing faulty starter first");
    assert.match(skipRes.attempt.failure, /先运行一遍原始故障开业方案/);
    assert.equal(p.guidedComplete, false);
    assert.equal(Boolean(p.debugRuns?.[m.early.key]), false);

    // Restore faulty via edit({ action: "faulty" }), run it, then re-apply fix -> passes!
    const restoreRes = adapter.edit(m, p, { action: "faulty" });
    assert.equal(restoreRes.reset, true);
    await runCurrentDraft(adapter, base, p, false);
    assert.equal(p.debugRuns[m.early.key], true);

    setProgramFromSpecs(adapter, m, p, m.townLessonMeta.ref);
    const passRes = await runCurrentDraft(adapter, base, p, false);
    assert.equal(passRes.attempt.success, true);
    assert.equal(p.guidedComplete, true);
  });

  await check("1c: all 3 challenge variants build from empty draft and grant mastered === true", async () => {
    for (const variant of [0, 1, 2]) {
      const p = Early.profile(null);
      adapter.mission(base, p);
      await runCurrentDraft(adapter, base, p, false); // observe faulty
      setProgramFromSpecs(adapter, adapter.mission(base, p), p, adapter.mission(base, p).townLessonMeta.ref);
      const gRes = await runCurrentDraft(adapter, base, p, false);
      assert.equal(gRes.attempt.success, true);
      assert.equal(p.guidedComplete, true);
      assert.equal(p.mastered, false);

      Early.switchChallenge(p, "challenge", false);
      p.variant = variant;
      const cm = adapter.mission(base, p);
      assert.equal(adapter.draft(p).commands.length, 0, `challenge-${variant} starts empty`);
      setProgramFromSpecs(adapter, cm, p, cm.townLessonMeta.ref);
      const cRes = await runCurrentDraft(adapter, base, p, false);
      assert.equal(cRes.execution.error, null, `challenge-${variant}: ${cRes.execution.error}`);
      assert.equal(cRes.attempt.worldSuccess, true);
      assert.equal(cRes.attempt.success, true, `challenge-${variant}: ${cRes.attempt.failure}`);
      assert.equal(cRes.attempt.breadCollected, true);
      assert.equal(cRes.attempt.balloonPopped, true);
      assert.equal(cRes.attempt.shopOpened, true);
      assert.equal(p.mastered, true, `challenge-${variant} grants mastered === true`);
    }
  });
}

// ---------------------------------------------------------------------------
// 2. 3 Independent Subtask Counterexamples & Skulpt Enforcement
// ---------------------------------------------------------------------------
{
  const ctx = await makeLessonContext();
  const base = baseMission8(ctx);
  const Early = ctx.CodeQuestEarlyLessons;
  const adapter = ctx.CodeQuestStructuredLessons.get(8);

  async function preparedGuidedProfile() {
    const p = Early.profile(null);
    adapter.mission(base, p);
    await runCurrentDraft(adapter, base, p, false); // record debugRuns
    return p;
  }

  await check("2a: counterexample 1 — missing 1 bread and calling upload() at R fails in Skulpt (missing 1 bread)", async () => {
    const p = await preparedGuidedProfile();
    const m = adapter.mission(base, p);
    // Remove 2nd collect (at index 14 of ref), keep valid aim(5, 1) so B1 pops cleanly
    const cmds = m.townLessonMeta.ref.filter((_, idx) => idx !== 14);
    setProgramFromSpecs(adapter, m, p, cmds);
    const res = await runCurrentDraft(adapter, base, p, false);
    assert.ok(res.execution.error);
    assert.match(res.execution.error, /上架失败：还差 1 份面包/);
    assert.equal(res.execution.events.at(-1).failureKind, "missing-" + "beacons");
    assert.equal(res.attempt.breadCollected, false);
    assert.equal(res.attempt.balloonPopped, true);
    assert.equal(res.attempt.shopOpened, false);
    assert.equal(res.attempt.worldSuccess, false);
    assert.equal(res.attempt.success, false);
  });

  await check("2b: counterexample 2 — swapped aim(y, x) misses B1 on open tile and fails with balloonPopped: false", async () => {
    const p = await preparedGuidedProfile();
    const m = adapter.mission(base, p);
    const bPt = m.townLessonMeta.balloonAt;
    const swappedCmds = m.townLessonMeta.ref.map((c) => (
      typeof c === "object" && c.action === "aim" ? { action: "aim", x: bPt.y, y: bPt.x } : c
    ));
    setProgramFromSpecs(adapter, m, p, swappedCmds);
    const res = await runCurrentDraft(adapter, base, p, false);
    assert.equal(res.execution.error, null, "swapped aim executes cleanly in Skulpt and misses on open ground");
    assert.equal(res.attempt.breadCollected, true);
    assert.equal(res.attempt.shopOpened, true);
    assert.equal(res.attempt.balloonPopped, false, "must reject when B1 is not popped");
    assert.equal(res.attempt.swappedMissed, true);
    assert.equal(res.attempt.worldSuccess, false);
    assert.equal(res.attempt.success, false);
    assert.match(res.attempt.failure, /横坐标 x|写反/);
  });

  await check("2c: counterexample 3 — gate collision without SW1, switch away from SW1, and fire() away from C1 (no-adjacent-cannon)", async () => {
    // 3a: walk straight into closed gate G1 without pressing SW1
    const pGate = await preparedGuidedProfile();
    const mGate = adapter.mission(base, pGate);
    setProgramFromSpecs(adapter, mGate, pGate, ["right", "move", "move", "move"]);
    const resGate = await runCurrentDraft(adapter, base, pGate, false);
    assert.match(resGate.execution.error, /门还没有打开/);
    assert.equal(resGate.execution.events.at(-1).type, "collision-fail");
    assert.equal(resGate.attempt.shopOpened, false);
    assert.equal(resGate.attempt.success, false);

    // 3b: activate_switch() away from SW1 -> switch-away
    const pSwAway = await preparedGuidedProfile();
    const mSwAway = adapter.mission(base, pSwAway);
    setProgramFromSpecs(adapter, mSwAway, pSwAway, ["switch"]);
    const resSwAway = await runCurrentDraft(adapter, base, pSwAway, false);
    assert.match(resSwAway.execution.error, /当前位置没有开关/);
    assert.equal(resSwAway.execution.events.at(-1).failureKind, "switch-away");

    // 3c: fire() away from C1 (at start (4,2), distance 2 to C1(5,3)) -> no-adjacent-cannon
    const pFarFire = await preparedGuidedProfile();
    const mFarFire = adapter.mission(base, pFarFire);
    const bPt = mFarFire.townLessonMeta.balloonAt;
    setProgramFromSpecs(adapter, mFarFire, pFarFire, [{ action: "aim", x: bPt.x, y: bPt.y }, "fire"]);
    const resFarFire = await runCurrentDraft(adapter, base, pFarFire, false);
    assert.match(resFarFire.execution.error, /紧邻炮位/);
    const fireErrEvt = resFarFire.execution.events.find((e) => e.type === "town-fire");
    assert.equal(fireErrEvt?.failure, "no-adjacent-cannon");
    assert.equal(resFarFire.attempt.errorCode, "no-adjacent-cannon");
    assert.equal(resFarFire.attempt.balloonPopped, false);
    assert.equal(resFarFire.attempt.success, false);

    // 3d: fire() without aim() while standing adjacent to C1 -> no-aim
    const pNoAim = await preparedGuidedProfile();
    const mNoAim = adapter.mission(base, pNoAim);
    setProgramFromSpecs(adapter, mNoAim, pNoAim, ["move", "fire"]);
    const resNoAim = await runCurrentDraft(adapter, base, pNoAim, false);
    assert.equal(resNoAim.attempt.errorCode, "no-aim");
    assert.match(resNoAim.attempt.failure, /还没瞄准目标/);

    // 3e: skipping B1 completely (collect 2 breads, press SW1, upload at R without firing) -> intercepted by balloonPopped: false
    const pNoPop = await preparedGuidedProfile();
    const mNoPop = adapter.mission(base, pNoPop);
    const noPopCmds = mNoPop.townLessonMeta.ref.filter((c) => c !== "fire" && !(typeof c === "object" && c.action === "aim"));
    setProgramFromSpecs(adapter, mNoPop, pNoPop, noPopCmds);
    const resNoPop = await runCurrentDraft(adapter, base, pNoPop, false);
    assert.equal(resNoPop.execution.error, null);
    assert.equal(resNoPop.attempt.breadCollected, true);
    assert.equal(resNoPop.attempt.shopOpened, true);
    assert.equal(resNoPop.attempt.balloonPopped, false);
    assert.equal(resNoPop.attempt.success, false);
    assert.match(resNoPop.attempt.failure, /还没有走到炮塔 C1 旁/);

    // 3f: calling upload() away from R fails; arriving at R without upload() fails with shopOpened: false
    const pAwayUpload = await preparedGuidedProfile();
    const mAwayUpload = adapter.mission(base, pAwayUpload);
    setProgramFromSpecs(adapter, mAwayUpload, pAwayUpload, ["upload"]);
    const resAwayUpload = await runCurrentDraft(adapter, base, pAwayUpload, false);
    assert.equal(resAwayUpload.execution.error, "上架失败：Nova 还没有到达商铺货台。");
    assert.equal(resAwayUpload.execution.events.at(-1).failureKind, "upload-away-from-relay");

    const pForgotUpload = await preparedGuidedProfile();
    const mForgotUpload = adapter.mission(base, pForgotUpload);
    setProgramFromSpecs(adapter, mForgotUpload, pForgotUpload, mForgotUpload.townLessonMeta.ref.slice(0, -1));
    const resForgotUpload = await runCurrentDraft(adapter, base, pForgotUpload, false);
    assert.equal(resForgotUpload.execution.error, null);
    assert.equal(resForgotUpload.attempt.breadCollected, true);
    assert.equal(resForgotUpload.attempt.balloonPopped, true);
    assert.equal(resForgotUpload.attempt.shopOpened, false);
    assert.equal(resForgotUpload.attempt.success, false);
    assert.match(resForgotUpload.attempt.failure, /upload\(\)/);

    // 3g: pre-aiming at start, then walking adjacent to C1 to fire() + collecting breads + opening shop succeeds
    const pEarlyAim = await preparedGuidedProfile();
    const mEarlyAim = adapter.mission(base, pEarlyAim);
    const earlyAimCmds = [
      { action: "aim", x: mEarlyAim.townLessonMeta.balloonAt.x, y: mEarlyAim.townLessonMeta.balloonAt.y },
      "move", "move", "move", "collect",
      "left", "left", "move", "move", "fire",
      "move", "move", "move", "move", "collect",
      "right", "right", "move", "move", "move", "right",
      "move", "move", "switch", "move", "move", "upload"
    ];
    setProgramFromSpecs(adapter, mEarlyAim, pEarlyAim, earlyAimCmds);
    const resEarlyAim = await runCurrentDraft(adapter, base, pEarlyAim, false);
    assert.equal(resEarlyAim.execution.error, null, resEarlyAim.execution.error);
    assert.equal(resEarlyAim.attempt.success, true, resEarlyAim.attempt.failure);
    assert.equal(resEarlyAim.attempt.balloonPopped, true);
    assert.equal(resEarlyAim.attempt.breadCollected, true);
    assert.equal(resEarlyAim.attempt.shopOpened, true);
  });

  await check("2d: synthetic finalState without real town-fire / switch events fails conceptSuccess", async () => {
    const p = await preparedGuidedProfile();
    const m = adapter.mission(base, p);
    const d = setProgramFromSpecs(adapter, m, p, m.townLessonMeta.ref);
    const fakeExecution = {
      error: null,
      source: adapter.source(m, d),
      events: [],
      finalState: {
        collectedKeys: m.townLessonMeta.breads.map((pt) => `${pt.x},${pt.y}`),
        uploaded: true,
        gates: { G1: true },
        town: {
          poppedCount: 1,
          balloons: [{ id: "B1", status: "popped", at: m.townLessonMeta.balloonAt }]
        }
      }
    };
    const attempt = adapter.assess(m, plain(d), fakeExecution, false);
    assert.equal(attempt.worldSuccess, true);
    assert.equal(attempt.success, false, "synthetic finalState lacking runtime proof must fail conceptSuccess");
  });
}

// ---------------------------------------------------------------------------
// 3. Strong-hint isolation, refresh recovery, legacy 1.8-08.2 archive & edits
// ---------------------------------------------------------------------------
{
  const ctx = await makeLessonContext();
  const base = baseMission8(ctx);
  const Early = ctx.CodeQuestEarlyLessons;
  const Evidence = ctx.CodeQuestEvidence;
  const adapter = ctx.CodeQuestStructuredLessons.get(8);
  const L08 = ctx.CodeQuestTownLesson08;

  await check("3a: strong-hint isolation, refresh recovery (trace: [] + debugRuns + townDrafts), and cloud merge", async () => {
    const p = Early.profile(null);
    const mG = adapter.mission(base, p);
    await runCurrentDraft(adapter, base, p, false); // run faulty first
    adapter.reference(mG, p);
    assert.equal(p.assisted, true);
    const gRes = await runCurrentDraft(adapter, base, p, true);
    assert.equal(gRes.attempt.success, true);
    assert.equal(Array.isArray(gRes.attempt.trace), true);
    assert.equal(p.guidedComplete, true);
    assert.equal(p.mastered, false);

    // Challenge-0 uses reference -> passes but MUST NOT master
    Early.switchChallenge(p, "challenge", false);
    const c0 = adapter.mission(base, p);
    adapter.reference(c0, p);
    const c0Res = await runCurrentDraft(adapter, base, p, p.assisted);
    assert.equal(c0Res.attempt.success, true);
    assert.equal(p.mastered, false);

    // Simulate page reload and re-entering exposed challenge-0 -> still blocked
    const reloaded0 = Early.profile(plain(p));
    assert.equal(reloaded0.attempts.length, 3, "refresh preserves attempts via trace: []");
    assert.equal(reloaded0.debugRuns[mG.early.key], true, "refresh preserves debugRuns");
    assert.ok(reloaded0.townDrafts["challenge-0"]?.commands?.length > 10, "refresh preserves townDrafts");
    reloaded0.assisted = false;
    const c0Again = adapter.mission(base, reloaded0);
    assert.equal(reloaded0.assisted, true, "semanticExposures restores assisted flag on variant 0");
    await runCurrentDraft(adapter, base, reloaded0, false);
    assert.equal(reloaded0.mastered, false);

    // Switch to clean variant 1 -> build from scratch -> mastered === true
    Early.switchChallenge(reloaded0, "challenge", true);
    assert.equal(reloaded0.variant, 1);
    const c1 = adapter.mission(base, reloaded0);
    assert.equal(reloaded0.assisted, false);
    setProgramFromSpecs(adapter, c1, reloaded0, c1.townLessonMeta.ref);
    const c1Res = await runCurrentDraft(adapter, base, reloaded0, false);
    assert.equal(c1Res.attempt.success, true);
    assert.equal(reloaded0.mastered, true);

    await new Promise((r) => setTimeout(r, 5));
    Evidence.expose(reloaded0, c1, 3, true);
    adapter.reconcile(reloaded0);
    assert.equal(reloaded0.mastered, true);

    const merged = Early.merge(plain(reloaded0), Early.profile(null));
    assert.equal(merged.mastered, true);
  });

  await check("3b: legacy 1.8-08.2 mastered profile archives and does not inherit mastery or debugRuns", () => {
    const legacy = Early.profile(null);
    legacy.contentRevision = "1.8-08.2";
    legacy.mastered = true;
    legacy.completed = true;
    legacy.guidedComplete = true;
    legacy.guidedEvidence = { id: "old-8", contentRevision: "1.8-08.2", success: true };
    legacy.debugRuns = { "1.8-08.2-guided-0": true };
    legacy.progressiveDrafts = { "8-guided-0": { commands: [{ id: 1, action: "move" }] } };

    const upgraded = adapter.mission(base, legacy);
    assert.equal(upgraded.contentRevision, "2.2-08.1");
    assert.equal(legacy.contentRevision, "2.2-08.1");
    assert.equal(legacy.mastered, false);
    assert.equal(legacy.completed, false);
    assert.equal(legacy.guidedComplete, false);
    assert.equal(upgraded.debugObserved, false);
    assert.deepEqual(plain(legacy.debugRuns), {});
    assert.equal(legacy.contentArchives["1.8-08.2"].guidedEvidence.id, "old-8");
    assert.equal(legacy.contentArchives["1.8-08.2"].debugRuns["1.8-08.2-guided-0"], true);
  });

  await check("3c: edit operations (aim-x/y, select, replace, undo, remove, clear, faulty guided-only, limit 40)", async () => {
    const p = Early.profile(null);
    const m = adapter.mission(base, p);

    adapter.edit(m, p, { action: "clear" });
    assert.throws(() => adapter.source(m, adapter.draft(p)), /加入指令卡片/);

    adapter.edit(m, p, { action: "add", value: "aim" });
    const d0 = adapter.draft(p);
    assert.equal(L08.program(m, d0, true).source, "aim(?, ?)");
    assert.throws(() => adapter.source(m, d0), /请先为第 1 条 aim\(\) 设置 x 和 y 坐标/);
    await assert.rejects(() => adapter.compile(m, d0), /请先为第 1 条 aim\(\) 设置 x 和 y 坐标/);

    adapter.edit(m, p, { field: `aim-x:${d0.commands[0].id}`, value: "5" });
    adapter.edit(m, p, { field: `aim-y:${d0.commands[0].id}`, value: "99" }); // out of bounds -> ignored
    assert.equal(adapter.draft(p).commands[0].y, null);
    adapter.edit(m, p, { field: `aim-y:${d0.commands[0].id}`, value: "1" });
    assert.equal(adapter.source(m, adapter.draft(p)), "aim(5, 1)");

    // Select/replace + undo + remove + limit 40
    adapter.edit(m, p, { action: "add", value: "fire" });
    const secondId = adapter.draft(p).commands[1].id;
    adapter.edit(m, p, { action: "select", value: secondId });
    adapter.edit(m, p, { action: "add", value: "switch" });
    assert.equal(adapter.draft(p).commands[1].action, "switch");
    adapter.edit(m, p, { action: "undo" });
    assert.equal(adapter.draft(p).commands[1].action, "fire");
    adapter.edit(m, p, { action: "remove", value: secondId });
    assert.equal(adapter.draft(p).commands.length, 1);

    // Restore faulty works in guided
    const faultyGuided = adapter.edit(m, p, { action: "faulty" });
    assert.equal(faultyGuided.reset, true);
    assert.equal(adapter.draft(p).commands.length, m.townLessonMeta.faulty.length);

    // Limit 40
    adapter.edit(m, p, { action: "clear" });
    for (let i = 0; i < L08.DEFAULT_LIMIT; i += 1) {
      assert.equal(adapter.edit(m, p, { action: "add", value: "move" }).reset, true);
    }
    const overflow = adapter.edit(m, p, { action: "add", value: "move" });
    assert.equal(overflow.reset, false);
    assert.match(overflow.notice, /最多放 40 张/);

    // faulty action rejected in challenge phase
    p.phase = "challenge";
    p.variant = 0;
    const mc = adapter.mission(base, p);
    const faultyCh = adapter.edit(mc, p, { action: "faulty" });
    assert.equal(faultyCh.reset, false);
    assert.equal(adapter.draft(p).commands.length, 0);
  });
}

// ---------------------------------------------------------------------------
// 4. UI rendering, SVG markers, aim dropdown guard, XSS escaping
// ---------------------------------------------------------------------------
{
  const headChildren = [];
  const programListListeners = [];
  const fakeProgramList = {
    dataset: {},
    addEventListener(type, fn) {
      programListListeners.push({ type, fn });
    }
  };
  const fakeDoc = {
    head: {
      appendChild(node) {
        headChildren.push(node);
      }
    },
    getElementById(id) {
      if (id === "programList") return fakeProgramList;
      if (id === "town-lesson-08-style") return headChildren.find((n) => n.id === id) || null;
      return null;
    },
    createElement(tag) {
      return { tagName: tag.toUpperCase(), id: "", textContent: "" };
    }
  };

  const ctx = await makeLessonContext({ document: fakeDoc });
  const base = baseMission8(ctx);
  const Early = ctx.CodeQuestEarlyLessons;
  const adapter = ctx.CodeQuestStructuredLessons.get(8);
  const UI = ctx.CodeQuestTownLesson08UI;

  await check("4a: UI builder/render/map marks x→ y↓ 起 货 C1 B1 钮 门 店(R) Nova, guided debug & challenge 3 badges", async () => {
    const p = Early.profile(null);
    const mG = adapter.mission(base, p);

    const viewG = UI.builder(mG, p, { running: false, notice: "<script>alert(1)</script>" });
    assert.equal(viewG.hideFunctionTab, true);
    for (const action of ["move", "left", "right", "collect", "switch", "upload", "aim", "fire"]) {
      assert.ok(viewG.palette.includes(`data-value="${action}"`), `palette includes ${action}`);
    }
    assert.match(viewG.list, /town-aim-controls/);
    assert.match(viewG.list, /data-lesson-field="aim-x:/);
    assert.match(viewG.list, /data-lesson-field="aim-y:/);
    assert.match(viewG.feedback, /&lt;script&gt;alert\(1\)&lt;\/script&gt;/);
    assert.ok(headChildren.some((n) => n.id === "town-lesson-08-style"));

    const htmlG = UI.render(mG, p, { storage: "已自动保存", running: false });
    assert.match(htmlG, /先运行原始故障开业方案，再核对 3 项子任务逐一修复/);
    assert.match(htmlG, /data-lesson-action="faulty"/);
    for (const marker of ["x→", "y↓", "起", "货", "C1", "B1", "钮", "门", "店(R)", "Nova"]) {
      assert.ok(htmlG.includes(marker), `guided SVG/legend includes ${marker}`);
    }

    // Run guided faulty + fix, then switch to challenge and render live playback
    await runCurrentDraft(adapter, base, p, false);
    setProgramFromSpecs(adapter, adapter.mission(base, p), p, mG.townLessonMeta.ref);
    await runCurrentDraft(adapter, base, p, false);

    Early.switchChallenge(p, "challenge", false);
    const mC = adapter.mission(base, p);
    const htmlCInit = UI.render(mC, p, { running: false });
    assert.match(htmlCInit, /物资 0\/2/);
    assert.match(htmlCInit, /清泡泡 0\/1/);
    assert.match(htmlCInit, /开闸上架 待/);
    assert.equal(htmlCInit.includes('data-lesson-action="faulty"'), false, "challenge hides faulty button");

    setProgramFromSpecs(adapter, mC, p, mC.townLessonMeta.ref);
    const resC = await runCurrentDraft(adapter, base, p, false);
    const fireEvt = resC.execution.events.find((e) => e.type === "town-fire");
    const lastEvt = resC.execution.events.at(-1);
    assert.ok(fireEvt?.hit === true);
    const htmlFire = UI.render(mC, p, { playback: { event: fireEvt } });
    assert.match(htmlFire, /town-aim-reticle/);
    assert.match(htmlFire, /town-shot-trace/);
    assert.match(htmlFire, /✓B1/);
    assert.match(htmlFire, /清泡泡 1\/1/);

    const htmlDone = UI.render(mC, p, { playback: { event: lastEvt } });
    assert.match(htmlDone, /物资 2\/2/);
    assert.match(htmlDone, /清泡泡 1\/1/);
    assert.match(htmlDone, /开闸上架 成/);
  });

  await check("4b: #programList click guard stops propagation inside .town-aim-controls except button[data-lesson-action]", () => {
    const listener = programListListeners.find((l) => l.type === "click");
    assert.ok(listener);

    let stoppedSelect = false;
    listener.fn({
      target: {
        closest(sel) {
          return sel === ".town-aim-controls" ? {} : null;
        }
      },
      stopPropagation() {
        stoppedSelect = true;
      }
    });
    assert.equal(stoppedSelect, true);

    let stoppedBtn = false;
    listener.fn({
      target: {
        closest(sel) {
          if (sel === ".town-aim-controls") return {};
          if (sel === "button[data-lesson-action]") return {};
          return null;
        }
      },
      stopPropagation() {
        stoppedBtn = true;
      }
    });
    assert.equal(stoppedBtn, false);
  });
}

// ---------------------------------------------------------------------------
// 5. 3D world-scene.js rendering (< 1500 meshes, shop-live stocked: false -> true)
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
      constructor(g, m) { super(); this.isMesh = true; this.geometry = g; this.material = m; }
    },
    Sprite: class extends MockNode {
      constructor(m) { super(); this.isSprite = true; this.material = m; }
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
    RingGeometry: MockGeo,
    BoxGeometry: MockGeo,
    PlaneGeometry: MockGeo,
    BufferGeometry: MockGeo,
    BufferAttribute: class {},
    Float32BufferAttribute: class {}
  };
  const fakePaint = {
    createLinearGradient: () => ({ addColorStop() {} }),
    fillRect() {}, beginPath() {}, ellipse() {}, fill() {}, stroke() {}, moveTo() {}, lineTo() {},
    arc() {}, strokeRect() {}, roundRect() {}, measureText: () => ({ width: 50 }), strokeText() {}, fillText() {}
  };

  const sceneCtx = makeContext({
    THREE,
    location: { search: "?lesson=course-08&debug3d=1" },
    document: {
      hidden: false,
      createElement: () => ({ width: 128, height: 128, getContext: () => fakePaint })
    },
    matchMedia: () => ({ matches: true }),
    requestAnimationFrame: () => 0
  });

  await loadScripts(sceneCtx, [
    "signal-runner-node/vendor/skulpt-1.2.0.min.js",
    "signal-runner-node/python-runtime-core.js",
    "signal-runner-node/world-rules.js",
    "signal-runner-node/learning-evidence.js",
    "signal-runner-node/structured-lessons.js",
    "signal-runner-node/town-rules.js",
    "signal-runner-node/town-actions/registry.js",
    "signal-runner-node/town-actions/cannon.js",
    "signal-runner-node/progressive-lessons.js",
    "signal-runner-node/progressive-lessons-ui.js",
    "signal-runner-node/course-data.js",
    "signal-runner-node/v16-course-overrides.js",
    "signal-runner-node/early-lessons.js",
    "signal-runner-node/world-props/registry.js",
    "signal-runner-node/world-props/town.js",
    "signal-runner-node/world-props/collectible.js",
    "signal-runner-node/world-props/cannon-live.js",
    "signal-runner-node/world-props/balloon.js",
    "signal-runner-node/world-props/shop-live.js",
    "signal-runner-node/world-props/bakery.js",
    "signal-runner-node/world-scene.js",
    "signal-runner-node/town-lessons/lesson-08.js",
    "signal-runner-node/town-lessons/lesson-08-ui.js"
  ]);

  const canvas = {
    clientWidth: 960,
    clientHeight: 640,
    isConnected: true,
    getBoundingClientRect: () => ({ width: 960, height: 640 })
  };
  const worldScene = sceneCtx.CodeQuestWorldScene.create(canvas, {});
  assert.equal(worldScene.ok, true);
  const adapter = sceneCtx.CodeQuestStructuredLessons.get(8);
  const base = baseMission8(sceneCtx);

  function buildSimGrid(m) {
    const materials = new Map();
    const voids = new Set();
    m.grid.forEach((row, y) => [...row].forEach((ch, x) => {
      if (ch === "_") voids.add(`${x},${y}`);
      if (ch === "g") materials.set(`${x},${y}`, "grass");
      if (ch === "s" || ch === "S" || ch === "R") materials.set(`${x},${y}`, "sand");
    }));
    const itemSpots = new Map();
    m.targetPositions.forEach((pt) => itemSpots.set(`${pt.x},${pt.y}`, { ...pt }));
    return {
      width: m.grid[0].length,
      height: m.grid.length,
      start: { ...m.startOverride },
      relay: { ...m.townLessonMeta.relayAt },
      voids,
      waters: new Set(),
      walls: new Set(),
      hazards: new Set(),
      materials,
      beacons: itemSpots
    };
  }

  await check("5: world-scene.js renders < 1500 meshes across 4 stages & transitions shop-live stocked false -> true", async () => {
    for (const [phase, variant] of [["guided", 0], ["challenge", 0], ["challenge", 1], ["challenge", 2]]) {
      const p = sceneCtx.CodeQuestEarlyLessons.profile(null);
      adapter.mission(base, p);
      p.phase = phase;
      p.variant = variant;
      const m = adapter.mission(base, p);
      const grid = buildSimGrid(m);
      worldScene.render({
        x: m.startOverride.x,
        y: m.startOverride.y,
        dir: m.startDir,
        shield: 0,
        uploaded: false,
        gates: { G1: false },
        path: [{ ...m.startOverride }],
        collected: new Set(),
        grid
      }, m, {});

      assert.ok(sceneCtx.__cqp3d.meshes > 0 && sceneCtx.__cqp3d.meshes < 1500, `${phase}-${variant} meshes ${sceneCtx.__cqp3d.meshes} < 1500`);
      assert.equal(sceneCtx.__cqp3d.props["cannon-live"], 1, `${phase}-${variant} renders 1 cannon-live`);
      assert.equal(sceneCtx.__cqp3d.props.balloon, 1, `${phase}-${variant} renders 1 balloon`);
      assert.equal(sceneCtx.__cqp3d.props["shop-live"], 1, `${phase}-${variant} renders 1 shop-live`);
      assert.equal(sceneCtx.__cqp3d.props.bakery, 1, `${phase}-${variant} renders 1 bakery`);
      assert.ok(sceneCtx.__cqp3d.props.stall >= 1, `${phase}-${variant} renders decorative stalls`);

      const collectibles = capturedScene.children[0].children.filter((n) => n.userData?.kind === "collectible");
      assert.equal(collectibles.length, 2, `${phase}-${variant} renders 2 bread collectibles`);
      assert.equal(collectibles.every((c) => c.userData.collectibleKind === "bread" && c.userData.collected === false), true);

      const shopNode = capturedScene.children[0].children.find((n) => n.userData?.kind === "shop-live");
      assert.equal(shopNode?.userData?.stocked, false, `${phase}-${variant} initial shop-live stocked === false`);
    }

    // Run full guided solution in Skulpt and check mid-fire & post-upload 3D scene state
    const pLive = sceneCtx.CodeQuestEarlyLessons.profile(null);
    const mLive = adapter.mission(base, pLive);
    await runCurrentDraft(adapter, base, pLive, false);
    setProgramFromSpecs(adapter, mLive, pLive, mLive.townLessonMeta.ref);
    const { execution } = await runCurrentDraft(adapter, base, pLive, false);
    const fireEvt = execution.events.find((e) => e.type === "town-fire");
    const lastEvt = execution.events.at(-1);
    const grid = buildSimGrid(mLive);

    worldScene.render({
      x: fireEvt.state.x,
      y: fireEvt.state.y,
      dir: fireEvt.state.directionName,
      shield: 0,
      uploaded: false,
      gates: { G1: false },
      path: [{ ...mLive.startOverride }],
      collected: new Set(fireEvt.state.collectedKeys),
      town: fireEvt.state.town,
      grid
    }, mLive, { playback: { event: fireEvt } });
    assert.ok(sceneCtx.__cqp3d.meshes < 1500, "mid town-fire meshes < 1500");
    assert.equal(sceneCtx.__cqp3d.props.balloon, 1, "mid fire shows bursting balloon");

    const simDone = {
      x: lastEvt.state.x,
      y: lastEvt.state.y,
      dir: lastEvt.state.directionName,
      shield: 0,
      uploaded: true,
      gates: { G1: true },
      path: [{ ...mLive.startOverride }],
      collected: new Set(lastEvt.state.collectedKeys),
      town: lastEvt.state.town,
      grid
    };
    worldScene.render(simDone, mLive, { playback: { event: lastEvt } });
    assert.ok(sceneCtx.__cqp3d.meshes < 1500, "post-upload meshes < 1500");
    assert.equal(sceneCtx.__cqp3d.props.balloon || 0, 0, "popped balloon disappears after completion");
    const shopAfter = capturedScene.children[0].children.find((n) => n.userData?.kind === "shop-live");
    assert.equal(shopAfter?.userData?.stocked, true, "post-upload shop-live stocked === true via liveState");
    const collectiblesAfter = capturedScene.children[0].children.filter((n) => n.userData?.kind === "collectible");
    assert.equal(collectiblesAfter.length, 2);
    assert.equal(collectiblesAfter.every((c) => c.userData.collectibleKind === "bread" && c.userData.collected === true), true);

    worldScene.render(simDone, mLive, {});
    const shopAfterSim = capturedScene.children[0].children.find((n) => n.userData?.kind === "shop-live");
    assert.equal(shopAfterSim?.userData?.stocked, true, "post-upload shop-live stocked === true via simState");
  });
}

console.log(`lesson-08: ${passed} checks passed.`);
