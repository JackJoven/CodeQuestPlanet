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

async function loadScripts(ctx, files) {
  const sources = await Promise.all(files.map(read));
  sources.forEach((source, i) => {
    vm.runInContext(source, ctx, { filename: files[i] });
  });
}

const baseScripts = [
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
  "signal-runner-node/town-lessons/lesson-04.js",
  "signal-runner-node/town-lessons/lesson-04-ui.js"
];

const ctx = makeContext();
await loadScripts(ctx, baseScripts);

const Early = ctx.CodeQuestEarlyLessons;
const Ev = ctx.CodeQuestEvidence;
const SL = ctx.CodeQuestStructuredLessons;
const Rules = ctx.CodeQuestTownRules;
const WorldRules = ctx.CodeQuestWorldRules;
const adapter = SL.get(4);
const L = ctx.CodeQuestTownLesson04;
const UI = ctx.CodeQuestTownLesson04UI;
const base = ctx.SignalRunnerCourseData.missions[3];

let passed = 0;
function check(name, fn) {
  fn();
  passed += 1;
  console.log(`✓ ${name}`);
}

function freshProfile() {
  return Early.profile(null);
}

function challengeProfile(variant = 0) {
  const p = freshProfile();
  adapter.mission(base, p);
  p.phase = "challenge";
  p.variant = variant;
  return p;
}

function countActive(grid) {
  let count = 0;
  for (const row of grid) {
    for (const ch of row) {
      if (ch !== "_") count += 1;
    }
  }
  return count;
}

function hasWorldSceneProceduralShrub(x, y) {
  const seed = Math.abs(((x + 4) * 73856093) ^ ((y + 11) * 19349663)) % 97;
  return seed % 11 === 0;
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

async function runCurrentDraft(p, options = {}) {
  const m = adapter.mission(base, p, options);
  const d = adapter.draft(p);
  const execution = await adapter.compile(m, plain(d), ctx.Sk);
  const attempt = adapter.assess(m, plain(d), execution, Boolean(p.assisted));
  adapter.record(p, attempt);
  return { p, m: adapter.mission(base, p, options), d: adapter.draft(p), execution, attempt };
}

async function runPrepared(p, prepare, options = {}) {
  let m = adapter.mission(base, p, options);
  const d = adapter.draft(p);
  if (prepare) prepare(d, m, p);
  m = adapter.mission(base, p, options);
  const execution = await adapter.compile(m, plain(d), ctx.Sk);
  const attempt = adapter.assess(m, plain(d), execution, Boolean(p.assisted));
  adapter.record(p, attempt);
  return { p, m: adapter.mission(base, p, options), d: adapter.draft(p), execution, attempt };
}

async function fixViaEdit(p, stepNo, nextAction) {
  const m = adapter.mission(base, p);
  adapter.edit(m, p, { action: "diagnosis", value: stepNo });
  const d = adapter.draft(p);
  const targetCmd = d.commands[stepNo - 1];
  adapter.edit(m, p, { action: "select", value: targetCmd.id });
  adapter.edit(m, p, { action: "add", value: nextAction });
  return runCurrentDraft(p);
}

// ---------------------------------------------------------------------------
// 0. Static guards, contracts (1-arg draft, 2-arg compile, supersede + registerVariant), !diorama wood config
// ---------------------------------------------------------------------------
{
  const srcLesson = await read("signal-runner-node/town-lessons/lesson-04.js");
  const srcUi = await read("signal-runner-node/town-lessons/lesson-04-ui.js");

  check("static guards: zero .worldProps reads, zero asset/.woff2 literals, zero beacon/gem/relay wording", () => {
    for (const [label, src] of [["lesson-04.js", srcLesson], ["lesson-04-ui.js", srcUi]]) {
      assert.equal(/(?:\?\.|\.)\s*worldProps\b(?!\s*=(?!=))/.test(src), false, `${label} must not read .worldProps`);
      assert.equal(/\[\s*["'`]worldProps["'`]\s*\](?!\s*=(?!=))/.test(src), false, `${label} must not index worldProps`);
      assert.equal(/beacon/i.test(src), false, `${label} must not contain beacon`);
      assert.equal(/宝石|中继站/.test(src), false, `${label} must not contain gem/relay wording`);
      for (const match of src.matchAll(/(["'`])([^"'`\n]+)\1/g)) {
        assert.equal(
          /\.(?:js|html|css|png|webp|svg|woff2)(?:[?#].*)?$/i.test(match[2]),
          false,
          `${label} must not contain asset literal: ${match[2]}`
        );
      }
    }
  });

  check("contracts: supersede(4), registerVariant('2.2', 4), 1-arg draft(p), 2-arg compile(m, d), zero fingerprint mutation", async () => {
    assert.equal(base.id, "course-04");
    assert.equal(adapter.revision, "2.2-04.2");
    assert.equal(L.revision, "2.2-04.2");
    assert.equal(adapter.draft.length, 1, "draft(p) must take exactly 1 argument");
    assert.equal(adapter.compile.length, 2, "compile(m, d, Sk = root.Sk) must have 2 formal args");
    assert.equal(typeof UI.render, "function");
    assert.equal(typeof UI.builder, "function");
    assert.equal(typeof UI.map, "function");
    for (const method of [
      "mission", "draft", "source", "compile", "assess",
      "record", "reconcile", "render", "edit", "feedback", "reference", "builder"
    ]) {
      assert.equal(typeof adapter[method], "function", `missing adapter.${method}`);
    }
    assert.equal(SL.forRevision("2.2-04.2").revision, "2.2-04.2");
    assert.equal(SL.getVariant("2.2", 4), adapter, "registerVariant('2.2', 4, adapter) must register v2.2 variant");
    assert.throws(() => SL.supersede(4, adapter), /重复/);

    const verCtx = makeContext({ location: { search: "?lesson=course-04&ver=2.2" } });
    await loadScripts(verCtx, baseScripts);
    assert.equal(verCtx.CodeQuestStructuredLessons.get(4).revision, "2.2-04.2");

    // Verify 1-arg draft(p) derives key strictly from p (without revision prefix) and defaults to faulty
    const pStandalone = freshProfile();
    const dGuided = adapter.draft(pStandalone);
    assert.ok(pStandalone.townDrafts["guided-0"], "draft(p) must key by normalized phase-variant");
    assert.deepEqual(plain(dGuided.commands.map((c) => c.action)), plain(L.scenario("guided", 0).faulty));
    assert.equal(dGuided.diagnosis, null);

    // Zero fingerprint(m) mutation from draft edits
    const pMut = freshProfile();
    const mMut = adapter.mission(base, pMut);
    const fpBefore = Ev.fingerprint(mMut);
    await runCurrentDraft(pMut); // unlock diagnosis
    const mObs = adapter.mission(base, pMut);
    const fpObs = Ev.fingerprint(mObs);
    assert.equal(fpObs, fpBefore, "debug observation must not alter fingerprint(m)");
    adapter.edit(mObs, pMut, { action: "diagnosis", value: 5 });
    adapter.edit(mObs, pMut, { action: "select", value: adapter.draft(pMut).commands[4].id });
    adapter.edit(mObs, pMut, { action: "add", value: "left" });
    adapter.edit(mObs, pMut, { action: "undo" });
    adapter.edit(mObs, pMut, { action: "clear" });
    adapter.edit(mObs, pMut, { action: "faulty" });
    assert.equal(Ev.fingerprint(mObs), fpBefore, "draft edits must never mutate fingerprint(m)");
  });

  check("all 4 stages validate full-island grid, stream+bridge, terrain, town (!diorama wood), props, prefilled faulty, non-leak, and unique fingerprints", () => {
    const pG = freshProfile();
    const mG = Early.mission(base, pG);
    const seenFps = new Set([Ev.fingerprint(mG)]);
    const seenFaultSteps = new Set();
    const seenDirs = new Set();
    const seenTargets = new Set();
    const seenDetours = new Set();

    const list = [
      { name: "guided", p: pG, m: mG },
      ...[0, 1, 2].map((v) => {
        const pv = challengeProfile(v);
        return { name: `challenge-${v}`, p: pv, m: adapter.mission(base, pv) };
      })
    ];

    const propsField = "world" + "Props";
    for (const { name, p, m } of list) {
      assert.ok(m.grid.length >= 7 && m.grid.length <= 8, `${name} height in 7..8 (got ${m.grid.length})`);
      assert.equal(m.grid[0].length, 10, `${name} width === 10`);
      assert.ok(countActive(m.grid) >= 60, `${name} full-island active tiles >= 60 (got ${countActive(m.grid)})`);
      assert.ok(m.grid.some((row) => row.includes("~")), `${name} must include island-crossing stream (~)`);
      WorldRules.validate({ grid: m.grid }, m.terrain);
      assert.equal(Rules.validate(m.town, m.grid), true);
      assert.equal(m.town.version, "2.2");
      assert.equal(m.town.collectibleKind, "wood");
      assert.equal(Boolean(m.town.diorama), false);
      assert.equal(m.required, 1);
      assert.equal(m.debugObserved, false);
      assert.equal(m.grid[m.startOverride.y][m.startOverride.x], "S", `${name} start tile must be S`);
      assert.equal(m.grid[m.targetPositions[0].y][m.targetPositions[0].x], "B", `${name} target tile must be B`);

      const props = m[propsField];
      assert.ok(Array.isArray(props));
      const windmill = props.find((item) => item.kind === "windmill");
      assert.ok(windmill, `${name} must include windmill`);
      assert.equal(windmill.spinOnComplete, true);
      assert.deepEqual(plain(windmill.goalPad), plain(m.targetPositions[0]));
      assert.equal(windmill.requiredCollected, 1);
      assert.ok(props.some((item) => item.kind === "house"), `${name} must include house`);
      assert.ok(props.some((item) => item.kind === "bakery"), `${name} must include bakery`);
      assert.ok(props.some((item) => item.kind === "stall"), `${name} must include stall`);
      assert.ok(props.some((item) => item.kind === "plank-bridge"), `${name} must include plank-bridge`);
      assert.ok(props.filter((item) => item.kind === "canal").length >= 2, `${name} must include canal`);
      assert.ok(props.filter((item) => item.kind === "farm-plot").length >= 2, `${name} must include farm-plot`);
      assert.ok(props.some((item) => item.kind === "crates"), `${name} must include crates`);
      assert.ok(props.some((item) => item.kind === "pines"), `${name} must include pines`);

      for (const prop of props) {
        if (prop.kind !== "plank-bridge" && m.grid[prop.at.y]?.[prop.at.x] === "g") {
          assert.equal(
            hasWorldSceneProceduralShrub(prop.at.x, prop.at.y),
            false,
            `${name} prop ${prop.kind} at (${prop.at.x},${prop.at.y}) must not overlap procedural shrub`
          );
        }
      }

      assert.equal(isReachable(m, m.townLessonMeta.houseAt), false, `${name} house must be unreachable`);
      assert.equal(isReachable(m, m.townLessonMeta.bakeryAt), false, `${name} bakery must be unreachable`);
      assert.equal(isReachable(m, m.townLessonMeta.windmillAt), false, `${name} windmill must be unreachable`);
      for (const st of m.townLessonMeta.stallsAt) {
        assert.equal(isReachable(m, st), false, `${name} stall must be unreachable`);
      }
      for (const cn of m.townLessonMeta.canalsAt) {
        assert.equal(isReachable(m, cn), false, `${name} canal must be unreachable`);
      }
      for (const pl of m.townLessonMeta.plotsAt) {
        assert.equal(isReachable(m, pl), false, `${name} farm-plot must be unreachable`);
      }
      for (const c of m.townLessonMeta.cratesAt) {
        assert.equal(isReachable(m, c), false, `${name} crates must be unreachable`);
      }
      for (const pine of m.townLessonMeta.pinesAt) {
        assert.equal(isReachable(m, pine), false, `${name} pines must be unreachable`);
      }
      for (const br of m.townLessonMeta.bridgesAt) {
        assert.equal(isReachable(m, br), true, `${name} plank-bridge must be walkable/reachable`);
        if (br.axis === "x") {
          assert.equal(m.grid[br.y - 1]?.[br.x], "~", `${name} x-bridge north flank must be water`);
          assert.equal(m.grid[br.y + 1]?.[br.x], "~", `${name} x-bridge south flank must be water`);
        } else {
          assert.equal(m.grid[br.y]?.[br.x - 1], "~", `${name} z-bridge west flank must be water`);
          assert.equal(m.grid[br.y]?.[br.x + 1], "~", `${name} z-bridge east flank must be water`);
        }
      }

      // Check initial UI and non-strong hints do NOT leak faultStep
      const fs = m.townLessonMeta.faultStep;
      assert.equal(m.early.hints[0].includes(`第 ${fs} 步`), false, `${name} hint 1 must not leak faultStep`);
      assert.equal(m.early.hints[1].includes(`第 ${fs} 步`), false, `${name} hint 2 must not leak faultStep`);
      const initialHtml = adapter.render(m, p, { storage: "自动保存", running: false });
      assert.equal(initialHtml.includes(`已标注第 ${fs} 步`), false, `${name} initial UI must not leak faultStep`);
      assert.equal(/data-lesson-action="diagnosis"[^>]*aria-pressed="true"/.test(initialHtml), false, `${name} initial UI must have no pre-pressed diagnosis`);

      const d = adapter.draft(p);
      assert.deepEqual(plain(d.commands.map((c) => c.action)), plain(m.townLessonMeta.faulty), `${name} pre-fills faulty starter`);
      assert.equal(d.diagnosis, null);
      assert.notEqual(
        m.townLessonMeta.faulty[fs - 1],
        m.townLessonMeta.correct[fs - 1]
      );
      const diffIndices = m.townLessonMeta.correct
        .map((act, idx) => (act !== m.townLessonMeta.faulty[idx] ? idx + 1 : null))
        .filter(Boolean);
      assert.deepEqual(plain(diffIndices), [fs], `${name} differs at single faultStep`);

      seenFaultSteps.add(fs);
      seenDirs.add(m.startDir);
      seenTargets.add(`${m.targetPositions[0].x},${m.targetPositions[0].y}`);
      seenDetours.add(`${m.townLessonMeta.detourLandmark.at.x},${m.townLessonMeta.detourLandmark.at.y}`);
      if (name !== "guided") {
        const fp = Ev.fingerprint(m);
        assert.equal(seenFps.has(fp), false, `${name} fingerprint must be unique`);
        seenFps.add(fp);
      }
    }

    assert.deepEqual([...seenFaultSteps].sort((a, b) => a - b), [5, 6, 7, 8]);
    assert.deepEqual([...seenDirs].sort(), ["E", "N", "S", "W"]);
    assert.equal(seenTargets.size, 4, "all 4 stages must place wooden gear in distinct coordinates");
    assert.equal(seenDetours.size, 4, "all 4 stages must have distinct scenic detour dead-ends");

    const baseFp = Ev.fingerprint(mG);
    const mutFault = plain(mG);
    mutFault.faultDescriptor.step = 9;
    assert.notEqual(Ev.fingerprint(mutFault), baseFp);
    const mutKind = plain(mG);
    mutKind.town.collectibleKind = "seed";
    assert.notEqual(Ev.fingerprint(mutKind), baseFp);
    const mutHeight = plain(mG);
    mutHeight.terrain.heights["5,3"] = 2;
    assert.notEqual(Ev.fingerprint(mutHeight), baseFp);
    const mutLimit = adapter.mission(base, freshProfile(), { limitOverride: 20 });
    assert.notEqual(Ev.fingerprint(mutLimit), baseFp);
  });
}

// ---------------------------------------------------------------------------
// 1. Initial faulty programs run several steps in Skulpt before failing & trigger debugRuns
// ---------------------------------------------------------------------------
{
  for (const [label, makeP] of [
    ["guided", () => freshProfile()],
    ["challenge-0", () => challengeProfile(0)],
    ["challenge-1", () => challengeProfile(1)],
    ["challenge-2", () => challengeProfile(2)]
  ]) {
    const p = makeP();
    const res = await runCurrentDraft(p);
    check(`faulty starter (${label}) walks past step 1 into scenic dead-end, triggers empty-collect, and sets debugRuns`, () => {
      assert.ok(res.execution.events.length >= res.m.townLessonMeta.faultStep + 4, `${label} must execute past faultStep`);
      assert.equal(res.execution.events.length, res.m.townLessonMeta.faulty.length);
      assert.match(res.execution.error || "", /没有可以拾取的木材/);
      const lastEvt = res.execution.events.at(-1);
      assert.equal(lastEvt.type, "action-fail");
      assert.equal(lastEvt.failureKind, "empty-collect");
      assert.equal(lastEvt.state.x, res.m.townLessonMeta.detourLandmark.at.x);
      assert.equal(lastEvt.state.y, res.m.townLessonMeta.detourLandmark.at.y);
      assert.equal(res.attempt.isFaulty, true);
      assert.equal(res.attempt.worldSuccess, false);
      assert.equal(res.attempt.success, false);
      assert.equal(p.debugRuns[res.m.early.key], true);
      assert.equal(res.m.debugObserved, true);
      assert.deepEqual(plain(res.attempt.trace), []);
    });
  }
}

// ---------------------------------------------------------------------------
// 2. Evidence & diagnosis gates: pre-run lock, missing diagnosis, wrong step, last-step misconception, non-minimal
// ---------------------------------------------------------------------------
{
  // 2a-pre. Pre-run lock: before running faulty, edit(diagnosis) refuses and modifying program throws actionable pre-run prompt
  const pPreLock = freshProfile();
  const mPreLock = adapter.mission(base, pPreLock);
  const diagLockRes = adapter.edit(mPreLock, pPreLock, { action: "diagnosis", value: 5 });
  assert.equal(diagLockRes.reset, false);
  assert.equal(adapter.draft(pPreLock).diagnosis, null, "pre-run lock must refuse diagnosis before faulty run");
  assert.match(diagLockRes.notice, /先点击「运行」跑一遍原始故障程序/);

  const dPreLock = adapter.draft(pPreLock);
  const faultIdPre = dPreLock.commands[mPreLock.townLessonMeta.faultStep - 1].id;
  adapter.edit(mPreLock, pPreLock, { action: "select", value: faultIdPre });
  adapter.edit(mPreLock, pPreLock, { action: "add", value: "left" });
  check("gate 2a-pre: pre-run lock blocks diagnosis edit and blocks running modified code before faulty run", () => {
    assert.throws(() => adapter.source(mPreLock, adapter.draft(pPreLock)), /还没运行原始故障程序/);
  });

  // 2a. Modifying program away from faulty AFTER running faulty but BEFORE selecting diagnosis -> program() throws
  const pNoDiag = freshProfile();
  await runCurrentDraft(pNoDiag);
  const mNoDiag = adapter.mission(base, pNoDiag);
  const dNoDiag = adapter.draft(pNoDiag);
  const faultId = dNoDiag.commands[mNoDiag.townLessonMeta.faultStep - 1].id;
  adapter.edit(mNoDiag, pNoDiag, { action: "select", value: faultId });
  adapter.edit(mNoDiag, pNoDiag, { action: "add", value: "left" });
  check("gate 2a: editing faulty without diagnosis after observation blocks program()/compile()", () => {
    assert.throws(() => adapter.source(mNoDiag, adapter.draft(pNoDiag)), /请先选出第一次偏离步骤编号，再修改那一步。/);
  });

  // 2b. Fixing directly WITH diagnosis set BEFORE running faulty -> assess() rejects with observed=false
  const pUnobserved = freshProfile();
  const unobserved = await runPrepared(pUnobserved, (d, m) => {
    d.diagnosis = m.townLessonMeta.faultStep;
    d.commands = m.townLessonMeta.correct.map((action, idx) => ({ id: idx + 1, action }));
    d.nextId = d.commands.length + 1;
  });
  check("gate 2b: fixing directly without running faulty first fails with observed=false", () => {
    assert.equal(unobserved.execution.error, null);
    assert.equal(unobserved.attempt.worldSuccess, true);
    assert.equal(unobserved.attempt.observed, false);
    assert.equal(unobserved.attempt.success, false);
    assert.equal(unobserved.attempt.failure, "请先运行原始故障程序，观察 Nova 第一次从哪一步走偏。");
    assert.equal(pUnobserved.guidedComplete, false);
    assert.equal(pUnobserved.mastered, false);
  });

  // 2c. Running a non-faulty failure (e.g. ["collect"]) does NOT satisfy debugRuns
  const pOtherFail = freshProfile();
  const otherFail = await runPrepared(pOtherFail, (d) => {
    d.diagnosis = 1;
    d.commands = [{ id: 1, action: "collect" }];
  });
  check("gate 2c: non-faulty failure does not unlock debugRuns", () => {
    assert.equal(otherFail.attempt.isFaulty, false);
    assert.equal(otherFail.attempt.worldSuccess, false);
    assert.equal(Boolean(pOtherFail.debugRuns?.[otherFail.m.early.key]), false);
    assert.equal(otherFail.m.debugObserved, false);
  });

  // 2d. Wrong diagnosis step (e.g. picking last step instead of faultStep) after running faulty
  const pWrongDiag = freshProfile();
  await runCurrentDraft(pWrongDiag); // observe faulty
  const wrongDiag = await fixViaEdit(pWrongDiag, 5, "left");
  const mWD = adapter.mission(base, pWrongDiag);
  adapter.edit(mWD, pWrongDiag, { action: "diagnosis", value: mWD.townLessonMeta.correct.length });
  const wrongDiagAttempt = await runCurrentDraft(pWrongDiag);
  check("gate 2d: picking wrong diagnosis step (e.g. final step) is rejected even when route succeeds", () => {
    assert.equal(wrongDiag.attempt.success, true);
    assert.equal(wrongDiagAttempt.attempt.worldSuccess, true);
    assert.equal(wrongDiagAttempt.attempt.diagnosisCorrect, false);
    assert.equal(wrongDiagAttempt.attempt.success, false);
    assert.match(wrongDiagAttempt.attempt.failure, /不是 Nova 第一次走偏的位置/);
  });

  // 2e. Misconception: "只改最后一步" (leaving faultStep broken, modifying end) fails
  const pLastOnly = freshProfile();
  await runCurrentDraft(pLastOnly);
  const lastOnly = await runPrepared(pLastOnly, (d, m) => {
    d.diagnosis = m.townLessonMeta.correct.length;
    d.commands[d.commands.length - 1].action = "move";
  });
  check("gate 2e: misconception 'only editing last step' collides/fails in Skulpt", () => {
    assert.equal(lastOnly.attempt.worldSuccess, false);
    assert.equal(lastOnly.attempt.success, false);
  });

  // 2f. Non-minimal edit (e.g. replacing 1 left with 3x right)
  const pNonMin = freshProfile();
  await runCurrentDraft(pNonMin);
  const nonMin = await runPrepared(pNonMin, (d, m) => {
    d.diagnosis = m.townLessonMeta.faultStep;
    const expanded = m.townLessonMeta.correct.slice();
    expanded.splice(m.townLessonMeta.faultStep - 1, 1, "right", "right", "right");
    d.commands = expanded.map((action, idx) => ({ id: idx + 1, action }));
    d.nextId = d.commands.length + 1;
  });
  check("gate 2f: replacing 1 turn with 3 turns fails minimal-repair gate despite worldSuccess", () => {
    assert.equal(nonMin.execution.error, null);
    assert.equal(nonMin.attempt.worldSuccess, true);
    assert.equal(nonMin.attempt.diagnosisCorrect, true);
    assert.equal(nonMin.attempt.fixed, false);
    assert.equal(nonMin.attempt.success, false);
    assert.match(nonMin.attempt.failure, /最小局部修复/);
  });
}

// ---------------------------------------------------------------------------
// 3. Guided + all 3 Challenge variants pass end-to-end & grant mastered === true
// ---------------------------------------------------------------------------
{
  const p = freshProfile();
  const gFault = await runCurrentDraft(p);
  assert.equal(gFault.attempt.isFaulty, true);
  assert.equal(gFault.m.debugObserved, true);

  const gFix = await fixViaEdit(p, 5, "left");
  check("guided: running faulty -> selecting step 5 -> minimal edit to left passes with wood wording", () => {
    assert.equal(gFix.execution.error, null);
    assert.equal(gFix.attempt.worldSuccess, true);
    assert.equal(gFix.attempt.success, true, gFix.attempt.failure);
    assert.equal(gFix.attempt.diagnosis, 5);
    assert.equal(gFix.attempt.fixed, true);
    const collectEvt = gFix.execution.events.find((e) => e.type === "collect");
    assert.match(collectEvt.message, /已拾取 1 \/ 1 块木材/);
    assert.equal(p.guidedComplete, true);
    assert.equal(p.mastered, false);
  });

  for (const [v, stepNo, fixAction] of [
    [0, 6, "left"],
    [1, 7, "left"],
    [2, 8, "left"]
  ]) {
    const pv = challengeProfile(v);
    const fv = await runCurrentDraft(pv);
    assert.equal(fv.attempt.isFaulty, true);
    const fixedV = await fixViaEdit(pv, stepNo, fixAction);
    check(`challenge V${v} (faultStep=${stepNo}): observe faulty -> diagnose -> minimal fix passes`, () => {
      assert.equal(fixedV.execution.error, null);
      assert.equal(fixedV.attempt.worldSuccess, true);
      assert.equal(fixedV.attempt.success, true, fixedV.attempt.failure);
      assert.equal(fixedV.attempt.diagnosis, stepNo);
    });
  }

  p.phase = "challenge";
  p.variant = 0;
  await runCurrentDraft(p);
  const c0Fix = await fixViaEdit(p, 6, "left");
  check("guided + unassisted challenge V0 grants mastered === true", () => {
    assert.equal(c0Fix.attempt.success, true);
    assert.notEqual(c0Fix.attempt.fingerprint, gFix.attempt.fingerprint);
    assert.equal(p.mastered, true);
  });
}

// ---------------------------------------------------------------------------
// 4. Strong-hint isolation, refresh recovery (trace: []), legacy 1.8-04.2 archive
// ---------------------------------------------------------------------------
{
  const p = freshProfile();
  await runCurrentDraft(p); // observe faulty in guided
  const mG = adapter.mission(base, p);
  adapter.reference(mG, p); // assisted on guided
  assert.equal(adapter.draft(p).diagnosis, 5);
  assert.deepEqual(plain(adapter.draft(p).commands.map((c) => c.action)), plain(mG.townLessonMeta.correct));
  const gAssisted = await runCurrentDraft(p);
  assert.equal(gAssisted.attempt.success, true);
  assert.equal(p.guidedComplete, true);
  assert.equal(p.mastered, false);

  // Switch to challenge V0, run faulty, then use reference() -> assisted blocks mastery
  p.phase = "challenge";
  p.variant = 0;
  const fv0 = await runCurrentDraft(p);
  assert.equal(fv0.m.debugObserved, true);
  adapter.reference(fv0.m, p);
  assert.equal(adapter.draft(p).diagnosis, 6);
  const c0Assisted = await runCurrentDraft(p);
  assert.equal(c0Assisted.attempt.assisted, true);
  assert.equal(c0Assisted.attempt.success, true);
  assert.equal(p.mastered, false);

  // Reload round-trip via Early.profile(JSON.parse(JSON.stringify(p))) -> trace: [] preserves attempts & debugRuns
  const reloaded = Early.profile(JSON.parse(JSON.stringify(p)));
  assert.equal(reloaded.attempts.length, 4, "trace: [] ensures all attempts survive reload");
  const mReloadedV0 = adapter.mission(base, reloaded);
  assert.equal(reloaded.assisted, true);
  assert.equal(mReloadedV0.debugObserved, true);
  assert.equal(reloaded.mastered, false);

  // Retrying same exposed V0 cannot grant mastery
  const retryV0 = await runCurrentDraft(reloaded);
  assert.equal(retryV0.attempt.success, true);
  assert.equal(reloaded.mastered, false);

  // Switch to unexposed V1, run faulty, diagnose step 7, minimally fix -> mastered === true
  Early.switchChallenge(reloaded, "challenge", true);
  assert.equal(reloaded.variant, 1);
  const mV1 = adapter.mission(base, reloaded);
  assert.equal(reloaded.assisted, false);
  assert.equal(mV1.debugObserved, false);
  await runCurrentDraft(reloaded);
  const cleanV1 = await fixViaEdit(reloaded, 7, "left");
  assert.equal(cleanV1.attempt.success, true);
  assert.equal(reloaded.mastered, true);

  // Final reload check via reconcile() & mission()
  const reloadedMastered = Early.profile(JSON.parse(JSON.stringify(reloaded)));
  adapter.reconcile(reloadedMastered);
  assert.equal(reloadedMastered.mastered, true);
  adapter.mission(base, reloadedMastered);
  assert.equal(reloadedMastered.mastered, true);
  assert.ok(Object.keys(reloadedMastered.townDrafts || {}).length >= 3);

  check("strong-hint isolation and reload recovery (trace: [], debugRuns, townDrafts) pass", () => {
    assert.equal(mReloadedV0.early.independent, true);
    assert.equal(mV1.early.independent, true);
  });

  // Legacy 1.8-04.2 & 2.2-04.1 archive tests
  for (const oldRev of ["1.8-04.2", "2.2-04.1"]) {
    const legacy = Early.profile({
      version: 7,
      contentRevision: oldRev,
      phase: "challenge",
      variant: 1,
      completed: true,
      mastered: true,
      guidedComplete: true,
      guidedEvidence: { id: `old-g-${oldRev}`, contentRevision: oldRev, success: true },
      transferEvidence: { oldfp: { id: `old-t-${oldRev}`, contentRevision: oldRev, success: true } },
      attempts: [{ id: `old-a-${oldRev}`, contentRevision: oldRev, trace: [] }],
      debugRuns: { [`${oldRev}-guided-0`]: true }
    });
    const upgradedM = adapter.mission(base, legacy);
    check(`legacy ${oldRev} profile archives into 2.2-04.2 without inheriting mastery or debugRuns`, () => {
      assert.equal(upgradedM.contentRevision, "2.2-04.2");
      assert.equal(legacy.contentRevision, "2.2-04.2");
      assert.equal(legacy.phase, "guided");
      assert.equal(legacy.mastered, false);
      assert.equal(legacy.completed, false);
      assert.equal(legacy.guidedComplete, false);
      assert.equal(upgradedM.debugObserved, false);
      assert.ok(legacy.contentArchives[oldRev]);
      assert.equal(legacy.contentArchives[oldRev].attempts.length, 1);
    });
  }
}

// ---------------------------------------------------------------------------
// 5. Edit actions (including faulty restore) & UI rendering checks
// ---------------------------------------------------------------------------
{
  const p = freshProfile();
  let m = adapter.mission(base, p);
  const initialUi = adapter.render(m, p, { storage: "自动保存", running: false });
  assert.match(initialUi, /data-lesson-action="diagnosis" data-value="5"[^>]*disabled/);
  assert.match(initialUi, /data-lesson-action="faulty"/);
  assert.match(initialUi, />风</);
  assert.match(initialUi, />齿</);
  assert.match(initialUi, />坊</);
  assert.match(initialUi, />桥</);
  assert.match(initialUi, />焙</);
  assert.match(initialUi, />摊</);
  assert.match(initialUi, />渠</);
  assert.match(initialUi, />田</);
  assert.match(initialUi, />巷</);
  assert.match(initialUi, />~</);
  assert.match(initialUi, /风车待修/);
  assert.equal(/\b(?:undefined|NaN)\b/.test(initialUi), false, "initial UI must not contain undefined/NaN");

  // Run faulty -> diagnosis buttons become enabled
  const afterFault = await runCurrentDraft(p);
  m = afterFault.m;
  const observedUi = adapter.render(m, p, { storage: "自动保存", running: false });
  assert.equal(/data-lesson-action="diagnosis" data-value="5"[^>]*disabled/.test(observedUi), false);

  // Edit operations: select/replace/undo/remove/clear/faulty restore/limit
  const diagSet = adapter.edit(m, p, { action: "diagnosis", value: 5 });
  assert.match(diagSet.notice, /已标记第 5 步/);
  const d = adapter.draft(p);
  assert.equal(d.diagnosis, 5);
  const firstId = d.commands[0].id;
  adapter.edit(m, p, { action: "select", value: firstId });
  adapter.edit(m, p, { action: "add", value: "left" });
  assert.equal(d.commands[0].action, "left");
  adapter.edit(m, p, { action: "undo" });
  assert.equal(d.commands[0].action, "move");
  adapter.edit(m, p, { action: "clear" });
  assert.equal(d.commands.length, 0);
  const restoreRes = adapter.edit(m, p, { action: "faulty" });
  assert.equal(restoreRes.reset, true);
  assert.deepEqual(plain(d.commands.map((c) => c.action)), plain(m.townLessonMeta.faulty));
  assert.equal(d.diagnosis, null);
  assert.equal(p.debugRuns[m.early.key], true, "restoring faulty must keep debugRuns evidence");

  // Limit enforcement
  for (let i = d.commands.length; i < m.limit; i += 1) {
    assert.equal(adapter.edit(m, p, { action: "add", value: "move" }).reset, true);
  }
  const over = adapter.edit(m, p, { action: "add", value: "left" });
  assert.equal(over.reset, false);
  assert.match(over.notice, /最多放/);

  // Reset back to faulty and fix cleanly -> check live UI state (windmill fastSpin + XSS escaping)
  adapter.edit(m, p, { action: "faulty" });
  const fixedRes = await fixViaEdit(p, 5, "left");
  const lastEvt = fixedRes.execution.events.at(-1);
  const builderView = adapter.builder(fixedRes.m, p, {
    running: false,
    notice: "<script>alert(1)</script>",
    playback: { event: lastEvt }
  });
  const htmlDone = adapter.render(fixedRes.m, p, {
    storage: "已自动保存",
    running: false,
    playback: { event: lastEvt },
    state: {
      x: fixedRes.m.targetPositions[0].x,
      y: fixedRes.m.targetPositions[0].y,
      dir: "E",
      collected: new Set([`${fixedRes.m.targetPositions[0].x},${fixedRes.m.targetPositions[0].y}`]),
      completed: true,
      path: [{ x: 1, y: 3 }, { x: 5, y: 3 }, { x: 7, y: 1 }]
    }
  });

  check("edit, faulty restore, builder(), render(), XSS escaping, and SVG trajectory/windmill state pass", () => {
    assert.equal(builderView.hideFunctionTab, true);
    assert.match(builderView.palette, /拾取木材/);
    assert.match(builderView.palette, /collect\(\)/);
    assert.match(builderView.list, /is-current/);
    assert.match(builderView.list, /is-diagnosed/);
    assert.match(builderView.list, /\[偏离标记\]/);
    assert.match(builderView.feedback, /&lt;script&gt;alert\(1\)&lt;\/script&gt;/);
    assert.match(builderView.feedback, /风车加速转动/);
    assert.match(htmlDone, /class="debug-trail"/);
    assert.match(htmlDone, />风\*</);
    assert.match(htmlDone, />花</);
    assert.match(htmlDone, />已</);
    assert.match(htmlDone, /风车加速转动/);
    assert.equal(/\b(?:undefined|NaN)\b/.test(htmlDone), false);
    assert.match(adapter.feedback(fixedRes.m, p, null), /故障起点/);
    assert.match(adapter.feedback(fixedRes.m, p, afterFault.attempt), /已记录故障运行轨迹/);
    assert.match(adapter.feedback(fixedRes.m, p, fixedRes.attempt), /风车加速转起来/);
    assert.ok(L.source(fixedRes.m, adapter.draft(p), true).includes("turn_left()"));
    for (const cls of [
      "early-heading", "early-phases", "early-goal", "foundation-rule",
      "navigation-choice", "early-rule-meter", "debug-step-grid", "parameter-support",
      "early-help-details", "parameter-code", "parameter-overview",
      "early-evidence-disclosure", "early-mastery"
    ]) {
      assert.ok(htmlDone.includes(cls), `render() must include ${cls}`);
    }
  });
}

// ---------------------------------------------------------------------------
// 6. 3D world-scene.js non-diorama rendering (< 1500 meshes, wood, windmill fastSpin)
// ---------------------------------------------------------------------------
{
  let capturedScene = null;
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
    traverse(fn) { fn(this); this.children.forEach((c) => c.traverse?.(fn)); }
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
  class MockMaterial { constructor(opts = {}) { this.opts = opts; this.color = opts.color; } }
  class MockShape { moveTo() {} lineTo() {} quadraticCurveTo() {} closePath() {} }
  const THREE = {
    WebGLRenderer: class {
      constructor() { this.shadowMap = {}; }
      setPixelRatio() {}
      setClearColor() {}
      setSize() {}
      render(scene) { capturedScene = scene; }
    },
    PCFSoftShadowMap: 1, SRGBColorSpace: 1, ACESFilmicToneMapping: 1,
    LinearFilter: 1, DoubleSide: 2, RepeatWrapping: 1,
    MathUtils: { degToRad: (d) => (d * Math.PI) / 180 },
    Scene: class extends MockNode {},
    Group: class extends MockNode {},
    Mesh: class extends MockNode { constructor(g, m) { super(); this.isMesh = true; this.geometry = g; this.material = m; } },
    Sprite: class extends MockNode { constructor(m) { super(); this.isSprite = true; this.material = m; } },
    Fog: class {},
    PerspectiveCamera: class extends MockNode {
      constructor() { super(); this.matrixWorld = {}; this.aspect = 1.5; }
      updateMatrixWorld() {}
      updateProjectionMatrix() {}
      lookAt() {}
    },
    HemisphereLight: class extends MockNode {},
    DirectionalLight: class extends MockNode { constructor() { super(); this.shadow = { mapSize: { set() {} }, camera: {} }; } },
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
    fillRect() {}, beginPath() {}, ellipse() {}, fill() {}, stroke() {},
    moveTo() {}, lineTo() {}, arc() {}, strokeRect() {}, roundRect() {},
    measureText: () => ({ width: 50 }), strokeText() {}, fillText() {}
  };

  const sceneCtx = makeContext({
    THREE,
    location: { search: "?debug3d=1" },
    document: { hidden: false, createElement: () => ({ width: 128, height: 128, getContext: () => fakePaint }) },
    matchMedia: () => ({ matches: true }),
    requestAnimationFrame: () => 0
  });
  await loadScripts(sceneCtx, [
    "signal-runner-node/town-rules.js",
    "signal-runner-node/world-props/registry.js",
    "signal-runner-node/world-props/town.js",
    "signal-runner-node/world-props/bakery.js",
    "signal-runner-node/world-props/plank-bridge.js",
    "signal-runner-node/world-props/canal.js",
    "signal-runner-node/world-props/farm-plot.js",
    "signal-runner-node/world-props/collectible.js",
    "signal-runner-node/world-props/windmill.js",
    "signal-runner-node/world-scene.js"
  ]);
  const canvas = {
    clientWidth: 960, clientHeight: 640, isConnected: true,
    getBoundingClientRect: () => ({ width: 960, height: 640 })
  };
  const scene = sceneCtx.CodeQuestWorldScene.create(canvas, {});
  assert.equal(scene.ok, true);

  function parseTestGrid(rows) {
    const voids = new Set();
    const waters = new Set();
    const walls = new Set();
    const beacons = new Map();
    const materials = new Map();
    let start = { x: 0, y: 0 };
    rows.forEach((row, y) => [...row].forEach((ch, x) => {
      const k = `${x},${y}`;
      if (ch === "_" || ch === " ") voids.add(k);
      if (ch === "~") {
        voids.add(k);
        waters.add(k);
      }
      if (ch === "#") walls.add(k);
      if (ch === "s") materials.set(k, "sand");
      if (ch === "g") materials.set(k, "grass");
      if (ch === "S") start = { x, y };
      if (ch === "B") beacons.set(k, { x, y });
    }));
    return { width: rows[0].length, height: rows.length, start, relay: null, voids, waters, walls, hazards: new Set(), materials, beacons };
  }

  check("3D world-scene renders all 4 non-diorama full-island scenarios (< 1500 meshes), bridge/canal/bakery/stall, wood collectible, farm-plot bloom & windmill fastSpin", () => {
    for (const [name, p] of [
      ["guided", freshProfile()],
      ["challenge-0", challengeProfile(0)],
      ["challenge-1", challengeProfile(1)],
      ["challenge-2", challengeProfile(2)]
    ]) {
      const m = adapter.mission(base, p);
      const target = m.targetPositions[0];
      const simInitial = {
        x: m.startOverride.x, y: m.startOverride.y, dir: m.startDir, shield: 0, path: [],
        collected: new Set(), completed: false, grid: parseTestGrid(m.grid)
      };
      scene.render(simInitial, m, {});
      const info = plain(sceneCtx.__cqp3d);
      assert.ok(info.meshes > 0 && info.meshes < 1500, `${name} initial meshes=${info.meshes}`);
      assert.equal(info.props.windmill, 1, `${name} renders 1 windmill`);
      assert.equal(info.props.house, 1, `${name} renders 1 house`);
      assert.equal(info.props.bakery, 1, `${name} renders 1 bakery`);
      assert.ok(info.props.stall >= 1, `${name} renders stall`);
      assert.ok(info.props["plank-bridge"] >= 1, `${name} renders plank-bridge`);
      assert.ok(info.props.canal >= 2, `${name} renders canal`);
      assert.ok(info.props["farm-plot"] >= 2, `${name} renders farm-plot`);
      assert.ok(info.props.crates >= 1, `${name} renders crates`);
      assert.ok(info.props.pines >= 1, `${name} renders pines`);

      const rootInit = capturedScene.children[0];
      const woodInit = rootInit.children.find((n) => n.userData?.kind === "collectible");
      const wmInit = rootInit.children.find((n) => n.userData?.kind === "windmill");
      const plotsInit = rootInit.children.filter((n) => n.userData?.kind === "farm-plot");
      assert.equal(woodInit?.userData?.collectibleKind, "wood");
      assert.equal(woodInit?.userData?.collected, false);
      assert.equal(wmInit?.userData?.fastSpin, false, `${name} windmill starts slow`);
      assert.ok(plotsInit.length >= 2 && plotsInit.every((n) => n.userData?.bloomed === false), `${name} farm-plots start unbloomed`);

      // At target WITHOUT collecting -> windmill stays slow and plots stay unbloomed
      scene.render({ ...simInitial, x: target.x, y: target.y }, m, {});
      const rootNoCollect = capturedScene.children[0];
      const wmNoCollect = rootNoCollect.children.find((n) => n.userData?.kind === "windmill");
      const plotsNoCollect = rootNoCollect.children.filter((n) => n.userData?.kind === "farm-plot");
      assert.equal(wmNoCollect?.userData?.fastSpin, false, `${name} windmill stays slow without gear`);
      assert.ok(plotsNoCollect.every((n) => n.userData?.bloomed === false), `${name} farm-plots stay unbloomed without gear`);

      // Collected at target -> windmill accelerates (fastSpin === true), farm-plots bloom, meshes still < 1500
      scene.render({
        ...simInitial,
        x: target.x,
        y: target.y,
        collected: new Set([`${target.x},${target.y}`]),
        completed: true
      }, m, {});
      const infoDone = plain(sceneCtx.__cqp3d);
      assert.ok(infoDone.meshes > 0 && infoDone.meshes < 1500, `${name} completed meshes=${infoDone.meshes}`);
      const rootDone = capturedScene.children[0];
      const woodDone = rootDone.children.find((n) => n.userData?.kind === "collectible");
      const wmDone = rootDone.children.find((n) => n.userData?.kind === "windmill");
      const plotsDone = rootDone.children.filter((n) => n.userData?.kind === "farm-plot");
      assert.equal(woodDone?.userData?.collected, true);
      assert.equal(wmDone?.userData?.fastSpin, true, `${name} windmill fastSpin activates on completion`);
      assert.ok(plotsDone.every((n) => n.userData?.bloomed === true), `${name} farm-plots bloom on completion`);
    }
  });
}

console.log(`lesson-04: ${passed} checks passed.`);
