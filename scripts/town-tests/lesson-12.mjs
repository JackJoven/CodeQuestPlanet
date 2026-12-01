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
  "signal-runner-node/town-actions/farm.js",
  "signal-runner-node/python-runtime-core.js",
  "signal-runner-node/progressive-lessons.js",
  "signal-runner-node/progressive-lessons-ui.js",
  "signal-runner-node/course-data.js",
  "signal-runner-node/v16-course-overrides.js",
  "signal-runner-node/early-lessons.js",
  "signal-runner-node/town-lessons/lesson-12.js",
  "signal-runner-node/town-lessons/lesson-12-ui.js"
];

for (const file of scripts) {
  vm.runInContext(await read(file), ctx, { filename: file });
}

const E = ctx.CodeQuestEarlyLessons;
const Ev = ctx.CodeQuestEvidence;
const Rules = ctx.CodeQuestTownRules;
const WorldRules = ctx.CodeQuestWorldRules;
const SL = ctx.CodeQuestStructuredLessons;
const adapter = SL.get(12);
const L = ctx.CodeQuestTownLesson12;
const UI = ctx.CodeQuestTownLesson12UI;
const base = ctx.SignalRunnerCourseData.missions[11];

let passed = 0;
function check(name, fn) {
  fn();
  passed += 1;
  console.log(`✓ ${name}`);
}

function addRepeat(m, p, count, bodyActions, options = {}) {
  adapter.edit(m, p, { action: "add", value: "repeat", ...options });
  const d = adapter.draft(p);
  const loopCmd = d.commands.at(-1);
  if (count !== null && count !== undefined) {
    adapter.edit(m, p, { field: `loopCount-${loopCmd.id}`, value: String(count), ...options });
  }
  for (const act of bodyActions) {
    adapter.edit(m, p, { action: "add-loop-cmd", value: `${loopCmd.id}:${act}`, ...options });
  }
  return loopCmd.id;
}

async function runDraft(m, p, assisted = false) {
  const d = adapter.draft(p);
  const execution = await adapter.compile(m, plain(d));
  const attempt = adapter.assess(m, plain(d), execution, assisted);
  adapter.record(p, attempt);
  return { execution, attempt };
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

function isShrubAutoCell(x, y) {
  const seed = Math.abs(((x + 4) * 73856093) ^ ((y + 11) * 19349663)) % 97;
  return seed % 11 === 0;
}

// ---------------------------------------------------------------------------
// 0. Static guards, adapter contracts, 1-arg draft(p), 2-arg compile(m, d), archival
// ---------------------------------------------------------------------------
{
  const srcLesson = await read("signal-runner-node/town-lessons/lesson-12.js");
  const srcUi = await read("signal-runner-node/town-lessons/lesson-12-ui.js");

  check("static guards: zero worldProps reads, zero asset literals, zero beacon/gem/relay wording", () => {
    for (const [label, src] of [["lesson-12.js", srcLesson], ["lesson-12-ui.js", srcUi]]) {
      assert.equal(/(?:\?\.|\.)\s*worldProps\b(?!\s*=(?!=))/.test(src), false, `${label} must not read .worldProps`);
      assert.equal(/\[\s*["'`]worldProps["'`]\s*\](?!\s*=(?!=))/.test(src), false, `${label} must not bracket-read worldProps`);
      assert.equal(/beacon/i.test(src), false, `${label} must not contain beacon`);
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

  const p2 = E.profile();
  const m2 = adapter.mission(base, p2);
  const d2 = adapter.reference(m2, p2);
  const exec2 = await adapter.compile(m2, plain(d2));

  check("adapter registration, supersede, registerVariant('2.2', 12), 1-arg draft(p), 2-arg compile(m, d)", () => {
    assert.equal(base.id, "course-12");
    assert.equal(adapter.revision, "2.2-12.1");
    assert.equal(L.revision, "2.2-12.1");
    assert.equal(typeof UI.render, "function");
    assert.equal(typeof UI.builder, "function");
    assert.equal(typeof UI.map, "function");
    assert.equal(adapter.draft.length, 1);
    assert.equal(adapter.compile.length, 2);

    assert.equal(SL.get(12).revision, "2.2-12.1");
    assert.equal(SL.getVariant("2.2", 12)?.revision, "2.2-12.1");
    ctx.location.search = "?lesson=course-12&ver=2.2";
    assert.equal(SL.get(12)?.revision, "2.2-12.1");
    ctx.location.search = "";
    assert.equal(SL.forRevision("2.2-12.1")?.revision, "2.2-12.1");
    assert.throws(() => SL.supersede(12, adapter), /重复/);
    assert.throws(() => SL.registerVariant("2.2", 12, adapter), /已存在/);

    // 1-arg draft(p) derives key strictly from p even on bare profile
    const bare = {};
    const dBare = adapter.draft(bare);
    assert.equal(Array.isArray(dBare.commands), true);
    assert.ok(bare.townDrafts["guided-0"]);
    bare.phase = "challenge";
    bare.variant = 2;
    const dChal = adapter.draft(bare);
    assert.notEqual(dChal, dBare);
    assert.ok(bare.townDrafts["challenge-2"]);

    // Editing draft must NEVER mutate mission fingerprint(m)
    const p = E.profile();
    const m0 = adapter.mission(base, p);
    const fp0 = Ev.fingerprint(m0);
    const snapBefore = plain({
      grid: m0.grid,
      terrain: m0.terrain,
      semanticConstraints: m0.semanticConstraints,
      town: m0.town
    });
    adapter.edit(m0, p, { action: "add", value: "move" });
    addRepeat(m0, p, 3, ["move", "plant"]);
    const mAfter = adapter.mission(base, p);
    assert.equal(Ev.fingerprint(mAfter), fp0);
    assert.deepEqual(plain({
      grid: mAfter.grid,
      terrain: mAfter.terrain,
      semanticConstraints: mAfter.semanticConstraints,
      town: mAfter.town
    }), snapBefore);

    // 2-arg compile(m, d) defaults Sk = root.Sk
    assert.equal(exec2.error, null);
    assert.equal(exec2.finalState.uploaded, true);
    assert.equal(exec2.finalState.town.plots.every((pl) => pl.state === "seeded"), true);
  });

  check("1.8-12.* legacy profile archives cleanly and resets mastery/completion", () => {
    const legacySaved = E.profile({
      version: 7,
      contentRevision: "1.8-12.2",
      phase: "challenge",
      variant: 1,
      completed: true,
      mastered: true,
      guidedComplete: true,
      guidedEvidence: { id: "old-g-12", contentRevision: "1.8-12.2", success: true },
      transferEvidence: { oldfp: { id: "old-t-12", contentRevision: "1.8-12.2", success: true } },
      attempts: [{ id: "old-a-12", contentRevision: "1.8-12.2", trace: [] }]
    });
    const migrated = adapter.mission(base, legacySaved);
    assert.equal(migrated.contentRevision, "2.2-12.1");
    assert.equal(legacySaved.phase, "guided");
    assert.equal(legacySaved.variant, 0);
    assert.equal(legacySaved.mastered, false);
    assert.equal(legacySaved.completed, false);
    assert.equal(legacySaved.guidedComplete, false);
    assert.ok(legacySaved.contentArchives["1.8-12.2"]);
    assert.equal(legacySaved.contentArchives["1.8-12.2"].attempts.length, 1);
  });
}

// ---------------------------------------------------------------------------
// 1. Lush full-island layout (>= 9x7, !diorama), isolation, auto-shrub & fingerprint checks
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

  check("all 4 scenarios are >= 9x7 lush full islands (!diorama) with strict corridor isolation and valid registered props", () => {
    const allowedPropKinds = new Set([
      "windmill", "bakery", "house", "house-blue", "stall", "pines", "crates", "canal", "plank-bridge"
    ]);
    const fps = new Set();
    const propsField = "world" + "Props";

    for (const { name, m } of allScenarios) {
      assert.ok(m.grid[0].length >= 9, `${name} width ${m.grid[0].length} >= 9`);
      assert.ok(m.grid.length >= 7, `${name} height ${m.grid.length} >= 7`);
      assert.ok(m.grid.every((row) => row.length === m.grid[0].length), `${name} rectangular grid`);
      assert.equal(Boolean(m.town.diorama), false, `${name} must NOT set town.diorama`);
      assert.equal(m.town.collectibleKind, "seed");
      assert.equal(m.required, 1);
      assert.equal(m.early.requiresUpload, true);

      WorldRules.validate({ grid: m.grid }, m.terrain);
      assert.equal(Rules.validate(m.town, m.grid), true);

      const fp = Ev.fingerprint(m);
      assert.equal(fps.has(fp), false, `${name} must have unique fingerprint`);
      fps.add(fp);

      const reachable = reachableSet(m);
      const expectedWalkable = new Set([
        `${m.startOverride.x},${m.startOverride.y}`,
        `${m.townLessonMeta.seedAt.x},${m.townLessonMeta.seedAt.y}`,
        `${m.townLessonMeta.relayAt.x},${m.townLessonMeta.relayAt.y}`,
        ...m.town.plots.map((pl) => `${pl.at.x},${pl.at.y}`),
        ...(m.townLessonMeta.bridges || []).map((b) => `${b.at.x},${b.at.y}`)
      ]);
      assert.deepEqual(
        [...reachable].sort(),
        [...expectedWalkable].sort(),
        `${name} reachable tiles must match exact farm lane`
      );

      for (const coordKey of reachable) {
        const [wx, wy] = coordKey.split(",").map(Number);
        if (m.grid[wy]?.[wx] === "g") {
          assert.equal(isShrubAutoCell(wx, wy), false, `${name} walkable grass (${wx},${wy}) triggers auto-shrub`);
        }
      }

      const props = m[propsField] || [];
      assert.ok(props.length >= 8, `${name} should be richly decorated`);
      for (const prop of props) {
        assert.equal(allowedPropKinds.has(prop.kind), true, `${name} unregistered prop kind ${prop.kind}`);
        const ch = m.grid[prop.at.y]?.[prop.at.x];
        if (prop.kind === "plank-bridge") {
          assert.equal(ch, "s", `${name} bridge must sit on 's'`);
          assert.equal(reachable.has(`${prop.at.x},${prop.at.y}`), true);
          if (prop.axis === "x") {
            assert.equal(m.grid[prop.at.y - 1]?.[prop.at.x], "~");
            assert.equal(m.grid[prop.at.y + 1]?.[prop.at.x], "~");
          } else {
            assert.equal(m.grid[prop.at.y]?.[prop.at.x - 1], "~");
            assert.equal(m.grid[prop.at.y]?.[prop.at.x + 1], "~");
          }
        } else {
          assert.notEqual(ch, "#", `${name} prop ${prop.kind} must not overlap '#'`);
          assert.notEqual(ch, "~", `${name} prop ${prop.kind} must not overlap '~'`);
          assert.notEqual(ch, "_", `${name} prop ${prop.kind} must not sit on void '_'`);
          assert.equal(reachable.has(`${prop.at.x},${prop.at.y}`), false, `${name} prop ${prop.kind} at (${prop.at.x},${prop.at.y}) must be unreachable`);
          if (prop.kind !== "pines") {
            assert.equal(ch === "g" && isShrubAutoCell(prop.at.x, prop.at.y), false, `${name} prop ${prop.kind} overlaps auto-shrub`);
          }
        }
      }
    }

    // Mutating town.plots, collectibleKind, terrain.heights, or limit must change fingerprint
    const gM = allScenarios[0].m;
    const baseFp = Ev.fingerprint(gM);
    const mPlot = plain(gM);
    mPlot.town.plots[0].at.x += 1;
    assert.notEqual(Ev.fingerprint(mPlot), baseFp);
    const mKind = plain(gM);
    mKind.town.collectibleKind = "bread";
    assert.notEqual(Ev.fingerprint(mKind), baseFp);
    const mTerrain = plain(gM);
    mTerrain.terrain.heights["5,1"] = 1;
    assert.notEqual(Ev.fingerprint(mTerrain), baseFp);
    const mLimit = adapter.mission({ ...base, limitOverride: 32 }, E.profile());
    assert.notEqual(Ev.fingerprint(mLimit), baseFp);
  });
}

// ---------------------------------------------------------------------------
// 2. Guided + 3 Challenge mastery + alternative valid solutions
// ---------------------------------------------------------------------------
{
  const p = E.profile();
  const mGuided = adapter.mission(base, p);
  assert.equal(mGuided.town.plots.length, 3);
  adapter.edit(mGuided, p, { action: "add", value: "move" });
  adapter.edit(mGuided, p, { action: "add", value: "collect" });
  addRepeat(mGuided, p, 3, ["move", "plant"]);
  adapter.edit(mGuided, p, { action: "add", value: "move" });
  adapter.edit(mGuided, p, { action: "add", value: "upload" });

  assert.equal(
    adapter.source(mGuided, adapter.draft(p)),
    "move()\ncollect()\nfor _ in range(3):\n    move()\n    plant()\nmove()\nupload()"
  );
  const { execution: gExec, attempt: gAttempt } = await runDraft(mGuided, p, false);
  check("guided reference solution passes and records uploadOutsideOnce without granting mastery alone", () => {
    assert.equal(gExec.error, null);
    assert.equal(gAttempt.worldSuccess, true);
    assert.equal(gAttempt.success, true, gAttempt.failure);
    assert.equal(gAttempt.loopEvidence.totalLoopPlants, 3);
    assert.equal(gAttempt.loopEvidence.uploadCount, 1);
    assert.equal(gAttempt.loopEvidence.uploadInLoop, false);
    assert.equal(gAttempt.loopEvidence.uploadOutsideOnce, true);
    assert.equal(p.guidedComplete, true);
    assert.equal(p.mastered, false);
  });

  // Challenge V0 (4 plots + plank-bridge) -> grants mastery!
  EarlySwitch(p, "challenge", false);
  const mV0 = adapter.mission(base, p);
  assert.equal(mV0.town.plots.length, 4);
  adapter.edit(mV0, p, { action: "add", value: "move" });
  adapter.edit(mV0, p, { action: "add", value: "collect" });
  addRepeat(mV0, p, 4, ["move", "plant"]);
  adapter.edit(mV0, p, { action: "add", value: "move" });
  adapter.edit(mV0, p, { action: "add", value: "move" });
  adapter.edit(mV0, p, { action: "add", value: "upload" });
  const { execution: v0Exec, attempt: v0Attempt } = await runDraft(mV0, p, false);
  check("challenge V0 (4 plots + stream bridge) passes and grants mastered === true", () => {
    assert.equal(v0Exec.error, null);
    assert.equal(v0Attempt.worldSuccess, true);
    assert.equal(v0Attempt.success, true, v0Attempt.failure);
    assert.equal(v0Attempt.loopEvidence.totalLoopPlants, 4);
    assert.equal(v0Attempt.loopEvidence.uploadOutsideOnce, true);
    assert.equal(p.mastered, true);
  });

  // Challenge V1 (L-shape 2+2 plots)
  EarlySwitch(p, "challenge", true);
  assert.equal(p.variant, 1);
  const mV1 = adapter.mission(base, p);
  assert.equal(mV1.town.plots.length, 4);
  adapter.edit(mV1, p, { action: "add", value: "move" });
  adapter.edit(mV1, p, { action: "add", value: "collect" });
  addRepeat(mV1, p, 2, ["move", "plant"]);
  adapter.edit(mV1, p, { action: "add", value: "right" });
  addRepeat(mV1, p, 2, ["move", "plant"]);
  adapter.edit(mV1, p, { action: "add", value: "move" });
  adapter.edit(mV1, p, { action: "add", value: "move" });
  adapter.edit(mV1, p, { action: "add", value: "upload" });
  const { execution: v1Exec, attempt: v1Attempt } = await runDraft(mV1, p, false);
  check("challenge V1 (L-shaped 2+2 plots + bridge) passes with 2 planting loops and 1 post-loop upload", () => {
    assert.equal(v1Exec.error, null);
    assert.equal(v1Attempt.worldSuccess, true);
    assert.equal(v1Attempt.success, true, v1Attempt.failure);
    assert.equal(v1Attempt.loopEvidence.plantingLoops.length, 2);
    assert.equal(v1Attempt.loopEvidence.totalLoopPlants, 4);
    assert.equal(v1Attempt.loopEvidence.uploadOutsideOnce, true);
  });

  // Challenge V2 (5 plots west + north bridge)
  EarlySwitch(p, "challenge", true);
  assert.equal(p.variant, 2);
  const mV2 = adapter.mission(base, p);
  assert.equal(mV2.town.plots.length, 5);
  adapter.edit(mV2, p, { action: "add", value: "move" });
  adapter.edit(mV2, p, { action: "add", value: "collect" });
  addRepeat(mV2, p, 5, ["move", "plant"]);
  adapter.edit(mV2, p, { action: "add", value: "right" });
  adapter.edit(mV2, p, { action: "add", value: "move" });
  adapter.edit(mV2, p, { action: "add", value: "move" });
  adapter.edit(mV2, p, { action: "add", value: "upload" });
  const { execution: v2Exec, attempt: v2Attempt } = await runDraft(mV2, p, false);
  check("challenge V2 (5 plots west + turn north across bridge) passes", () => {
    assert.equal(v2Exec.error, null);
    assert.equal(v2Attempt.worldSuccess, true);
    assert.equal(v2Attempt.success, true, v2Attempt.failure);
    assert.equal(v2Attempt.loopEvidence.totalLoopPlants, 5);
    assert.equal(v2Attempt.loopEvidence.uploadOutsideOnce, true);
  });

  // Alternative valid solution: fencepost plant-then-move on Guided (8 cards <= limit 8)
  const pFence = E.profile();
  const mFence = adapter.mission(base, pFence);
  adapter.edit(mFence, pFence, { action: "add", value: "move" });
  adapter.edit(mFence, pFence, { action: "add", value: "collect" });
  adapter.edit(mFence, pFence, { action: "add", value: "move" });
  addRepeat(mFence, pFence, 2, ["plant", "move"]);
  adapter.edit(mFence, pFence, { action: "add", value: "plant" });
  adapter.edit(mFence, pFence, { action: "add", value: "move" });
  adapter.edit(mFence, pFence, { action: "add", value: "upload" });
  const { execution: fExec, attempt: fAttempt } = await runDraft(mFence, pFence, false);
  check("alternative valid fencepost solution (move; repeat(2){plant; move}; plant; move; upload) passes", () => {
    assert.equal(fExec.error, null);
    assert.equal(fAttempt.worldSuccess, true);
    assert.equal(fAttempt.success, true, fAttempt.failure);
    assert.equal(fAttempt.loopEvidence.totalLoopPlants, 2);
    assert.equal(fAttempt.loopEvidence.uploadOutsideOnce, true);
  });
}

function EarlySwitch(p, phase, next = false) {
  return E.switchChallenge(p, phase, next);
}

// ---------------------------------------------------------------------------
// 3. Misconceptions: upload inside loop, multiple uploads, off-by-one, missing plant/seed, manual unrolling
// ---------------------------------------------------------------------------
{
  // 3a. upload() put INSIDE planting loop (Guided) -> executes in Skulpt, fails on iteration 1 at F1!
  const pUploadInLoop = E.profile();
  const mUploadInLoop = adapter.mission(base, pUploadInLoop);
  adapter.edit(mUploadInLoop, pUploadInLoop, { action: "add", value: "move" });
  adapter.edit(mUploadInLoop, pUploadInLoop, { action: "add", value: "collect" });
  addRepeat(mUploadInLoop, pUploadInLoop, 3, ["move", "plant", "upload"]);
  adapter.edit(mUploadInLoop, pUploadInLoop, { action: "add", value: "move" });
  const { execution: uilExec, attempt: uilAttempt } = await runDraft(mUploadInLoop, pUploadInLoop, false);
  check("misconception: upload() inside planting loop executes in Skulpt and fails on iteration 1 with visible loop-boundary error", () => {
    assert.ok(uilExec.error);
    const failEvt = uilExec.events.at(-1);
    assert.equal(failEvt.type, "action-fail");
    assert.equal(failEvt.failureKind, "upload-away-from-relay");
    assert.equal(failEvt.inLoop, true);
    assert.equal(uilAttempt.worldSuccess, false);
    assert.equal(uilAttempt.success, false);
    assert.equal(uilAttempt.errorCode, "upload-in-loop");
    assert.equal(uilAttempt.loopEvidence.uploadInLoop, true);
    assert.match(adapter.feedback(mUploadInLoop, pUploadInLoop, uilAttempt), /放进了『重复』循环/);
  });

  // 3b. upload() put inside a second loop AT R (repeat(2){ upload() } and repeat(1){ upload() })
  for (const loopCount of [2, 1]) {
    const pLoopAtR = E.profile();
    const mLoopAtR = adapter.mission(base, pLoopAtR);
    adapter.edit(mLoopAtR, pLoopAtR, { action: "add", value: "move" });
    adapter.edit(mLoopAtR, pLoopAtR, { action: "add", value: "collect" });
    addRepeat(mLoopAtR, pLoopAtR, 3, ["move", "plant"]);
    adapter.edit(mLoopAtR, pLoopAtR, { action: "add", value: "move" });
    addRepeat(mLoopAtR, pLoopAtR, loopCount, ["upload"]);
    const { execution: lrExec, attempt: lrAttempt } = await runDraft(mLoopAtR, pLoopAtR, false);
    check(`misconception: upload() inside repeat(${loopCount}) at R is rejected by concept gate`, () => {
      assert.equal(lrExec.error, null);
      assert.equal(lrAttempt.worldSuccess, true);
      assert.equal(lrAttempt.success, false);
      assert.equal(lrAttempt.errorCode, "upload-in-loop");
      assert.equal(lrAttempt.loopEvidence.uploadInLoop, true);
    });
  }

  // 3c. upload() called twice outside loop
  const pMultiUp = E.profile();
  const mMultiUp = adapter.mission(base, pMultiUp);
  adapter.edit(mMultiUp, pMultiUp, { action: "add", value: "move" });
  adapter.edit(mMultiUp, pMultiUp, { action: "add", value: "collect" });
  addRepeat(mMultiUp, pMultiUp, 3, ["move", "plant"]);
  adapter.edit(mMultiUp, pMultiUp, { action: "add", value: "move" });
  adapter.edit(mMultiUp, pMultiUp, { action: "add", value: "upload" });
  adapter.edit(mMultiUp, pMultiUp, { action: "add", value: "upload" });
  const { execution: muExec, attempt: muAttempt } = await runDraft(mMultiUp, pMultiUp, false);
  check("misconception: duplicate upload() outside loop fails concept gate (must upload ONCE)", () => {
    assert.equal(muExec.error, null);
    assert.equal(muAttempt.worldSuccess, true);
    assert.equal(muAttempt.success, false);
    assert.equal(muAttempt.errorCode, "multiple-upload");
    assert.equal(muAttempt.loopEvidence.uploadCount, 2);
  });

  // 3d. Loop count off-by-one short (2 instead of 3 on Guided) -> fails reaching R / leaves F3 empty
  const pShort = E.profile();
  const mShort = adapter.mission(base, pShort);
  adapter.edit(mShort, pShort, { action: "add", value: "move" });
  adapter.edit(mShort, pShort, { action: "add", value: "collect" });
  addRepeat(mShort, pShort, 2, ["move", "plant"]);
  adapter.edit(mShort, pShort, { action: "add", value: "move" });
  const { execution: shExec, attempt: shAttempt } = await runDraft(mShort, pShort, false);
  check("misconception: loop count off-by-one short leaves F3 empty and uploadedDone false", () => {
    assert.equal(shExec.error, null);
    assert.equal(shAttempt.worldSuccess, false);
    assert.equal(shAttempt.success, false);
    assert.deepEqual(plain(shAttempt.loopEvidence.unseededIds), ["F3"]);
    assert.equal(shAttempt.loopEvidence.uploadedDone, false);
  });

  // 3e. Loop count off-by-one long (4 instead of 3 on Guided; 5 instead of 4 on V0 bridge) -> no-plot
  const pOver = E.profile();
  const mOver = adapter.mission(base, pOver);
  adapter.edit(mOver, pOver, { action: "add", value: "move" });
  adapter.edit(mOver, pOver, { action: "add", value: "collect" });
  addRepeat(mOver, pOver, 4, ["move", "plant"]);
  const { execution: ovExec, attempt: ovAttempt } = await runDraft(mOver, pOver, false);
  check("misconception: loop count off-by-one long hits no-plot on R", () => {
    assert.match(ovExec.error || "", /这里不是田/);
    assert.equal(ovAttempt.worldSuccess, false);
    assert.equal(ovAttempt.errorCode, "no-plot");
    assert.match(adapter.feedback(mOver, pOver, ovAttempt), /非田地/);
  });

  // 3f. Missing plant() inside loop (repeat(3){ move })
  const pNoPlant = E.profile();
  const mNoPlant = adapter.mission(base, pNoPlant);
  adapter.edit(mNoPlant, pNoPlant, { action: "add", value: "move" });
  adapter.edit(mNoPlant, pNoPlant, { action: "add", value: "collect" });
  addRepeat(mNoPlant, pNoPlant, 3, ["move"]);
  adapter.edit(mNoPlant, pNoPlant, { action: "add", value: "move" });
  adapter.edit(mNoPlant, pNoPlant, { action: "add", value: "upload" });
  const { execution: npExec, attempt: npAttempt } = await runDraft(mNoPlant, pNoPlant, false);
  check("misconception: missing plant() in loop leaves 0 plots seeded", () => {
    assert.equal(npExec.error, null);
    assert.equal(npAttempt.worldSuccess, false);
    assert.equal(npAttempt.success, false);
    assert.equal(npAttempt.loopEvidence.seededCount, 0);
    assert.equal(npAttempt.loopEvidence.unseededIds.length, 3);
  });

  // 3g. Missing collect() before loop -> upload() fails cleanly at R with missing-seed
  const pNoSeed = E.profile();
  const mNoSeed = adapter.mission(base, pNoSeed);
  adapter.edit(mNoSeed, pNoSeed, { action: "add", value: "move" });
  addRepeat(mNoSeed, pNoSeed, 3, ["move", "plant"]);
  adapter.edit(mNoSeed, pNoSeed, { action: "add", value: "move" });
  adapter.edit(mNoSeed, pNoSeed, { action: "add", value: "upload" });
  const { execution: nsExec, attempt: nsAttempt } = await runDraft(mNoSeed, pNoSeed, false);
  check("boundary: forgetting collect() fails upload() cleanly at R with missing-seed", () => {
    assert.match(nsExec.error || "", /还差 1 袋种子/);
    assert.equal(nsAttempt.worldSuccess, false);
    assert.equal(nsAttempt.errorCode, "missing-seed");
    assert.match(adapter.feedback(mNoSeed, pNoSeed, nsAttempt), /种子袋/);
  });

  // 3h. Manual unrolling blocked at default limit 8; under limitOverride: 32 -> worldSuccess=true, success=false
  const pLimit = E.profile();
  const mLimit = adapter.mission(base, pLimit);
  for (let i = 0; i < 8; i += 1) {
    assert.equal(adapter.edit(mLimit, pLimit, { action: "add", value: "move" }).notice, "");
  }
  const overLimit = adapter.edit(mLimit, pLimit, { action: "add", value: "upload" });
  assert.match(overLimit.notice, /最多放 8 张指令卡/);

  const pUnroll = E.profile();
  const mUnroll = adapter.mission(base, pUnroll, { limitOverride: 32 });
  const unrollOpts = { limitOverride: 32 };
  adapter.edit(mUnroll, pUnroll, { action: "add", value: "move", ...unrollOpts });
  adapter.edit(mUnroll, pUnroll, { action: "add", value: "collect", ...unrollOpts });
  for (let i = 0; i < 3; i += 1) {
    adapter.edit(mUnroll, pUnroll, { action: "add", value: "move", ...unrollOpts });
    adapter.edit(mUnroll, pUnroll, { action: "add", value: "plant", ...unrollOpts });
  }
  adapter.edit(mUnroll, pUnroll, { action: "add", value: "move", ...unrollOpts });
  adapter.edit(mUnroll, pUnroll, { action: "add", value: "upload", ...unrollOpts });
  const { execution: urExec, attempt: urAttempt } = await runDraft(mUnroll, pUnroll, false);
  check("misconception: manual unrolling without loop fails concept gate even when worldSuccess=true", () => {
    assert.equal(urExec.error, null);
    assert.equal(urAttempt.worldSuccess, true);
    assert.equal(urAttempt.success, false);
    assert.equal(urAttempt.loopEvidence.rangeEvents, 0);
  });

  // 3i. Pre-run empty / missing count / empty body throws Chinese errors, preview mode does not throw
  const pEmpty = E.profile();
  const mEmpty = adapter.mission(base, pEmpty);
  assert.throws(() => adapter.source(mEmpty, adapter.draft(pEmpty)), /加入我的程序/);
  adapter.edit(mEmpty, pEmpty, { action: "add", value: "repeat" });
  assert.throws(() => adapter.source(mEmpty, adapter.draft(pEmpty)), /选择次数/);
  const loopId = adapter.draft(pEmpty).commands[0].id;
  adapter.edit(mEmpty, pEmpty, { field: `loopCount-${loopId}`, value: "3" });
  assert.throws(() => adapter.source(mEmpty, adapter.draft(pEmpty)), /循环体动作/);
  assert.match(L.source(mEmpty, adapter.draft(pEmpty), true), /for _ in range\(3\):/);

  // 3j. Decoy repeat(1) and decoy spin loop + manual unrolling under limitOverride: 32 -> worldSuccess=true, success=false
  const pDecoy = E.profile();
  const mDecoy = adapter.mission(base, pDecoy, unrollOpts);
  adapter.edit(mDecoy, pDecoy, { action: "add", value: "move", ...unrollOpts });
  adapter.edit(mDecoy, pDecoy, { action: "add", value: "collect", ...unrollOpts });
  addRepeat(mDecoy, pDecoy, 2, ["left", "left"], unrollOpts);
  for (let i = 0; i < 3; i += 1) {
    adapter.edit(mDecoy, pDecoy, { action: "add", value: "move", ...unrollOpts });
    adapter.edit(mDecoy, pDecoy, { action: "add", value: "plant", ...unrollOpts });
  }
  adapter.edit(mDecoy, pDecoy, { action: "add", value: "move", ...unrollOpts });
  adapter.edit(mDecoy, pDecoy, { action: "add", value: "upload", ...unrollOpts });
  const { execution: dcExec, attempt: dcAttempt } = await runDraft(mDecoy, pDecoy, false);
  check("misconception: decoy spin loop + manual unrolling fails concept gate", () => {
    assert.equal(dcExec.error, null);
    assert.equal(dcAttempt.worldSuccess, true);
    assert.equal(dcAttempt.success, false);
  });

  // 3k. upload() inside loop on Challenge V0 also executes in Skulpt and fails on iteration 1
  const pV0Uil = E.profile();
  adapter.mission(base, pV0Uil);
  EarlySwitch(pV0Uil, "challenge", false);
  const mV0Uil = adapter.mission(base, pV0Uil);
  adapter.edit(mV0Uil, pV0Uil, { action: "add", value: "move" });
  adapter.edit(mV0Uil, pV0Uil, { action: "add", value: "collect" });
  addRepeat(mV0Uil, pV0Uil, 4, ["move", "plant", "upload"]);
  const { execution: v0UilExec, attempt: v0UilAttempt } = await runDraft(mV0Uil, pV0Uil, false);
  check("misconception: upload() inside loop on Challenge V0 fails on iteration 1 with upload-in-loop", () => {
    assert.ok(v0UilExec.error);
    assert.equal(v0UilAttempt.worldSuccess, false);
    assert.equal(v0UilAttempt.success, false);
    assert.equal(v0UilAttempt.errorCode, "upload-in-loop");
    assert.equal(v0UilAttempt.loopEvidence.uploadInLoop, true);
  });
}

// ---------------------------------------------------------------------------
// 4. Strong-hint isolation, reload recovery, edit ops & UI builder/render/map
// ---------------------------------------------------------------------------
{
  const pHint = E.profile();
  const mG = adapter.mission(base, pHint);
  adapter.edit(mG, pHint, { action: "add", value: "move" });
  adapter.edit(mG, pHint, { action: "add", value: "collect" });
  addRepeat(mG, pHint, 3, ["move", "plant"]);
  adapter.edit(mG, pHint, { action: "add", value: "move" });
  adapter.edit(mG, pHint, { action: "add", value: "upload" });
  await runDraft(mG, pHint, false);
  assert.equal(pHint.guidedComplete, true);

  EarlySwitch(pHint, "challenge", false);
  const mV0 = adapter.mission(base, pHint);
  adapter.reference(mV0, pHint);
  assert.equal(pHint.assisted, true);
  const { attempt: hintedAttempt } = await runDraft(mV0, pHint, pHint.assisted);
  assert.equal(hintedAttempt.worldSuccess, true);
  assert.equal(hintedAttempt.success, true);
  assert.equal(hintedAttempt.assisted, true);
  assert.equal(pHint.mastered, false, "assisted challenge must NOT grant mastery");

  // Reload recovery via E.profile(JSON.parse(JSON.stringify(...)))
  const reloaded = E.profile(JSON.parse(JSON.stringify(pHint)));
  assert.equal(reloaded.attempts.length, 2);
  const mV0Reloaded = adapter.mission(base, reloaded);
  assert.equal(reloaded.assisted, true);
  assert.equal(reloaded.mastered, false);

  // Re-running on same exposed fingerprint must NOT grant mastery
  const { attempt: retryAttempt } = await runDraft(mV0Reloaded, reloaded, false);
  assert.equal(retryAttempt.success, true);
  assert.equal(reloaded.mastered, false);

  // Switching to unexposed V1 and solving independently grants mastery
  EarlySwitch(reloaded, "challenge", true);
  const mV1 = adapter.mission(base, reloaded);
  assert.equal(reloaded.assisted, false);
  adapter.edit(mV1, reloaded, { action: "add", value: "move" });
  adapter.edit(mV1, reloaded, { action: "add", value: "collect" });
  addRepeat(mV1, reloaded, 2, ["move", "plant"]);
  adapter.edit(mV1, reloaded, { action: "add", value: "right" });
  addRepeat(mV1, reloaded, 2, ["move", "plant"]);
  adapter.edit(mV1, reloaded, { action: "add", value: "move" });
  adapter.edit(mV1, reloaded, { action: "add", value: "move" });
  adapter.edit(mV1, reloaded, { action: "add", value: "upload" });
  await runDraft(mV1, reloaded, false);
  assert.equal(reloaded.mastered, true);

  const reloadedMastered = E.profile(JSON.parse(JSON.stringify(reloaded)));
  adapter.reconcile(reloadedMastered);
  assert.equal(reloadedMastered.mastered, true);
  adapter.mission(base, reloadedMastered);
  assert.equal(reloadedMastered.mastered, true);

  // Edit operations check: select/replace keeps ID, remove-loop-cmd, undo, remove, clear
  const pEdit = E.profile();
  const mEdit = adapter.mission(base, pEdit);
  adapter.edit(mEdit, pEdit, { action: "add", value: "move" });
  adapter.edit(mEdit, pEdit, { action: "add", value: "upload" });
  const firstId = adapter.draft(pEdit).commands[0].id;
  adapter.edit(mEdit, pEdit, { action: "select", value: String(firstId) });
  assert.equal(adapter.draft(pEdit).selected, firstId);
  adapter.edit(mEdit, pEdit, { action: "add", value: "repeat" });
  assert.equal(adapter.draft(pEdit).commands[0].action, "repeat");
  assert.equal(adapter.draft(pEdit).commands[0].id, firstId);
  adapter.edit(mEdit, pEdit, { action: "add-loop-cmd", value: `${firstId}:move` });
  adapter.edit(mEdit, pEdit, { action: "add-loop-cmd", value: `${firstId}:upload` });
  const bodyId = adapter.draft(pEdit).commands[0].body[1].id;
  adapter.edit(mEdit, pEdit, { action: "remove-loop-cmd", value: `${firstId}:${bodyId}` });
  assert.deepEqual(plain(adapter.draft(pEdit).commands[0].body.map((b) => b.action)), ["move"]);
  adapter.edit(mEdit, pEdit, { action: "undo" });
  assert.deepEqual(plain(adapter.draft(pEdit).commands[0].body.map((b) => b.action)), ["move", "upload"]);
  adapter.edit(mEdit, pEdit, { action: "remove", value: String(firstId) });
  assert.equal(adapter.draft(pEdit).commands.length, 1);
  adapter.edit(mEdit, pEdit, { action: "clear" });
  assert.equal(adapter.draft(pEdit).commands.length, 0);

  // UI builder, render, map & XSS checks
  EarlySwitch(pHint, "guided", false);
  const mUi = adapter.mission(base, pHint);
  const view = UI.builder(mUi, pHint, { running: false, playback: null, state: null, notice: "<script>bad</script>" });
  assert.equal(typeof view.palette, "string");
  assert.equal(typeof view.list, "string");
  assert.equal(typeof view.definition, "string");
  assert.equal(typeof view.feedback, "string");
  assert.equal(typeof view.count, "number");
  assert.equal(typeof view.replacing, "boolean");
  assert.equal(view.hideFunctionTab, true);
  assert.equal(typeof view.undo, "boolean");
  assert.match(view.palette, /data-value="upload"/);
  assert.match(view.palette, /data-value="repeat"/);
  assert.match(view.list, /data-lesson-action="add-loop-cmd" data-value="3:upload"/);
  assert.match(view.feedback, /&lt;script&gt;bad&lt;\/script&gt;/);
  assert.match(view.feedback, /种子袋：未取/);
  assert.match(view.feedback, /已播种 0\/3 块田/);
  assert.match(view.feedback, /装车：待装车/);

  // Fresh profile does not leak hints before user clicks hint
  const freshP = E.profile();
  const freshM = adapter.mission(base, freshP);
  const freshHtml = UI.render(freshM, freshP, { running: false, playback: null, state: null });
  assert.equal(freshHtml.includes("局部参考"), false);
  assert.match(freshHtml, />种</);
  assert.match(freshHtml, />空</);
  assert.match(freshHtml, />车</);

  const lastEvt = pHint.attempts[0].events.at(-1);
  const afterHtml = UI.render(mUi, pHint, { running: false, playback: { event: lastEvt }, state: null });
  assert.match(afterHtml, />已</);
  assert.match(afterHtml, />苗</);
  assert.match(afterHtml, />满</);

  const masteredM = adapter.mission(base, reloadedMastered);
  const masteredHtml = UI.render(masteredM, reloadedMastered, { running: false, playback: null, state: null });
  assert.match(masteredHtml, /已掌握/);
  assert.match(masteredHtml, /学习进度 · 2\/2/);

  check("strong-hint isolation, reload persistence, edit ops, and UI/XSS/playback checks pass", () => {
    assert.ok(true);
  });
}

// ---------------------------------------------------------------------------
// 5. 3D world-scene.js rendering check across ALL 4 stages (< 1500 meshes, 0 warnings)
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
  const warnings = [];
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
    console: { ...console, warn: (...args) => warnings.push(args.join(" ")) },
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
    "signal-runner-node/world-props/crop-plot.js",
    "signal-runner-node/world-props/plank-bridge.js",
    "signal-runner-node/world-props/bakery.js",
    "signal-runner-node/world-props/windmill.js",
    "signal-runner-node/world-props/canal.js",
    "signal-runner-node/world-scene.js"
  ]) {
    vm.runInContext(await read(f), sceneCtx, { filename: f });
  }

  function buildSimState(m, seeded = false) {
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
    const townState = plain(m.town);
    if (seeded) {
      townState.plots.forEach((plot) => { plot.state = "seeded"; });
    }
    const pos = seeded ? m.townLessonMeta.relayAt : m.startOverride;
    return {
      x: pos.x,
      y: pos.y,
      dir: m.startDir,
      shield: 0,
      completed: seeded,
      path: [{ ...m.startOverride }],
      collected: seeded ? new Set([`${m.townLessonMeta.seedAt.x},${m.townLessonMeta.seedAt.y}`]) : new Set(),
      town: townState,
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

  check("3D world-scene renders all 4 Golden Terrace stages (!diorama) with < 1500 meshes and 0 warnings", () => {
    for (const { name, m } of allScenarios) {
      scene.render(buildSimState(m, false), m, {});
      const statsBefore = sceneCtx.__cqp3d;
      assert.equal(statsBefore.props.windmill, 1, `${name}: windmill === 1`);
      assert.equal(statsBefore.props.bakery, 1, `${name}: bakery === 1`);
      assert.equal(statsBefore.props["crop-plot"], m.town.plots.length);
      assert.ok(statsBefore.meshes > 0 && statsBefore.meshes < 1500, `${name} before: meshes=${statsBefore.meshes}`);

      const rootBefore = capturedScene.children[0];
      const seedBefore = rootBefore.children.find((n) => n.userData?.kind === "collectible");
      assert.equal(seedBefore?.userData?.collectibleKind, "seed");
      assert.equal(seedBefore?.userData?.collected, false);
      const wmBefore = rootBefore.children.find((n) => n.userData?.kind === "windmill");
      assert.equal(wmBefore?.userData?.fastSpin, false);
      const plotsBefore = rootBefore.children.filter((n) => n.userData?.plotState !== undefined);
      assert.equal(plotsBefore.length, m.town.plots.length);
      assert.equal(plotsBefore.every((n) => n.userData.plotState === "empty"), true);

      scene.render(buildSimState(m, true), m, {});
      const statsAfter = sceneCtx.__cqp3d;
      assert.ok(statsAfter.meshes > 0 && statsAfter.meshes < 1500, `${name} after: meshes=${statsAfter.meshes}`);
      const rootAfter = capturedScene.children[0];
      const seedAfter = rootAfter.children.find((n) => n.userData?.kind === "collectible");
      assert.equal(seedAfter?.userData?.collected, true);
      const wmAfter = rootAfter.children.find((n) => n.userData?.kind === "windmill");
      assert.equal(wmAfter?.userData?.fastSpin, true);
      const plotsAfter = rootAfter.children.filter((n) => n.userData?.plotState !== undefined);
      assert.equal(plotsAfter.every((n) => n.userData.plotState === "seeded"), true);
    }
    assert.deepEqual(warnings, [], `expected 0 world-scene warnings, got: ${warnings.join("; ")}`);
  });
}

console.log(`lesson-12: ${passed} checks passed.`);
