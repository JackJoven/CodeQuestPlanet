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

async function makeLessonContext(search = "?lesson=course-14&ver=2.3") {
  const ctx = makeContext({ location: { search } });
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
    "signal-runner-node/early-lessons.js",
    "signal-runner-node/town-lessons/lesson-14.js",
    "signal-runner-node/town-lessons/lesson-14-ui.js",
    "signal-runner-node/town-lessons-v23/lesson-14.js",
    "signal-runner-node/town-lessons-v23/lesson-14-ui.js"
  ]);
  return ctx;
}

const baseCourse14 = {
  id: "course-14",
  lessonNo: 14,
  lesson: "第 14 节",
  title: "写一条安全规则",
  concept: "and · not · 布尔组合",
  grid: ["_____", "_S_B_", "_____"],
  startDir: "E",
  energy: 10,
  required: 1,
  limit: 8,
  allowed: []
};

function setupProgram(ctx, m, p, {
  commands = [],
  ruleMode = "cond",
  leftCond,
  connector,
  rightCond
}) {
  const adapter = ctx.CodeQuestStructuredLessons.get(14);
  adapter.edit(m, p, { action: "clear" });
  if (ruleMode !== undefined) adapter.edit(m, p, { field: "ruleMode", value: ruleMode });
  if (leftCond !== undefined) adapter.edit(m, p, { field: "leftCond", value: leftCond });
  if (connector !== undefined) adapter.edit(m, p, { field: "connector", value: connector });
  if (rightCond !== undefined) adapter.edit(m, p, { field: "rightCond", value: rightCond });

  for (const spec of commands) {
    if (typeof spec === "string") {
      adapter.edit(m, p, { action: "add", value: spec });
    } else {
      adapter.edit(m, p, { action: "add", value: spec.action });
      if (spec.action === "guard_loop" && spec.count !== undefined) {
        const current = adapter.draft(p);
        const added = current.commands.at(-1);
        adapter.edit(m, p, { field: `loopCount-${added.id}`, value: String(spec.count) });
      }
    }
  }
  return adapter.draft(p);
}

async function runAttempt(ctx, m, p, assisted = false) {
  const adapter = ctx.CodeQuestStructuredLessons.get(14);
  const d = adapter.draft(p);
  const execution = await adapter.compile(m, d);
  const attempt = adapter.assess(m, d, execution, assisted);
  adapter.record(p, attempt);
  return { execution, attempt };
}

// ---------------------------------------------------------------------------
// 1. Version routing, v2.2 isolation, map geometry, diorama & static guards
// ---------------------------------------------------------------------------
{
  const defaultCtx = await makeLessonContext("");
  assert.equal(defaultCtx.CodeQuestStructuredLessons.get(14).revision, "2.2-14.1");
  assert.equal(defaultCtx.CodeQuestStructuredLessons.getVariant("2.3", 14).revision, "2.3-14.1");

  const ctx = await makeLessonContext("?lesson=course-14&ver=2.3");
  const adapter = ctx.CodeQuestStructuredLessons.get(14);
  assert.equal(adapter.revision, "2.3-14.1");
  assert.ok(ctx.CodeQuestTownV23Lesson14);
  assert.ok(ctx.CodeQuestTownV23Lesson14UI);

  for (const method of [
    "mission", "draft", "source", "compile", "assess",
    "record", "reconcile", "render", "edit", "feedback", "reference", "builder"
  ]) {
    assert.equal(typeof adapter[method], "function", `adapter.${method} must be a function`);
  }

  // Static check: no .html/.js/.css literals and no `beacon` in v23 lesson-14 files
  for (const file of [
    "signal-runner-node/town-lessons-v23/lesson-14.js",
    "signal-runner-node/town-lessons-v23/lesson-14-ui.js"
  ]) {
    const src = await read(file);
    for (const match of src.matchAll(/(["'])([^"'\n]+)\1/g)) {
      const literal = match[2];
      assert.equal(
        /\.(?:css|html|js|png|jpg|svg)(?:[?#].*)?$/i.test(literal),
        false,
        `${file} must not contain asset-like literal: ${literal}`
      );
    }
    assert.equal(/\bbeacon\b/i.test(src), false, `${file} must not mention beacon`);
  }

  const L14 = ctx.CodeQuestTownV23Lesson14;
  const fps = [];
  for (const [phase, variant] of [["guided", 0], ["challenge", 0], ["challenge", 1], ["challenge", 2]]) {
    const s = L14.scenario(phase, variant);
    assert.ok(s.grid.length >= 5, `${phase}-${variant} height >= 5`);
    assert.ok(s.grid[0].length >= 9, `${phase}-${variant} width >= 9`);
    const walkable = s.grid.join("").replace(/[^gsS]/g, "").length;
    assert.ok(walkable >= 15, `${phase}-${variant} walkable tiles (${walkable}) >= 15`);
    assert.equal(ctx.CodeQuestTownRules.validate(s.town, s.grid), true);
    ctx.CodeQuestWorldRules.validate({ grid: s.grid }, s.terrain);

    // Diorama & 4-zone coverage
    assert.equal(s.town.diorama, true);
    const zoneSet = new Set(Object.values(s.town.zones || {}));
    for (const z of ["farm", "plaza", "fort", "workshop"]) {
      assert.ok(zoneSet.has(z), `${phase}-${variant} must include zone ${z}`);
    }
    assert.ok(s.terrain.stairs.length >= 1, `${phase}-${variant} must include stairs`);
    assert.ok(Object.keys(s.terrain.heights).length >= 2, `${phase}-${variant} must include raised tiles`);
    assert.ok(s.terrain.conveyors.length >= 1, `${phase}-${variant} must include conveyors`);
    assert.ok(s.grid.join("").includes("~"), `${phase}-${variant} must include water tiles`);
    assert.ok(s.props.some((pr) => pr.kind === "blacksmith"), `${phase}-${variant} must include blacksmith`);
    assert.ok(s.props.some((pr) => pr.kind === "castle"), `${phase}-${variant} must include castle`);
    assert.ok(s.props.some((pr) => pr.kind === "target"), `${phase}-${variant} must include target`);

    // Dual cannons with valid initial aims inside range and distinct balloon spawns
    assert.equal(s.town.cannons.length, 2);
    for (const c of s.town.cannons) {
      assert.ok(c.aim, `${phase}-${variant} cannon ${c.id} needs initial aim`);
      const dist = Math.abs(c.aim.x - c.at.x) + Math.abs(c.aim.y - c.at.y);
      assert.ok(dist <= c.range, `${phase}-${variant} cannon ${c.id} initial aim within range`);
    }
    const cannonDist = Math.abs(s.town.cannons[0].at.x - s.town.cannons[1].at.x)
      + Math.abs(s.town.cannons[0].at.y - s.town.cannons[1].at.y);
    assert.ok(cannonDist >= 4, `${phase}-${variant} C1/C2 separation (${cannonDist}) >= 4`);

    const starts = s.town.balloons.map((b) => `${b.path[0].x},${b.path[0].y}`);
    assert.equal(new Set(starts).size, starts.length, `${phase}-${variant} balloon start tiles must be distinct`);

    const p = ctx.CodeQuestEarlyLessons.profile(null);
    p.contentRevision = adapter.revision;
    p.phase = phase;
    p.variant = variant;
    const m = adapter.mission(baseCourse14, p);
    assert.ok(Array.isArray(m.worldProps) && m.worldProps.length >= 5);
    fps.push(ctx.CodeQuestEvidence.fingerprint(m));
  }
  assert.equal(new Set(fps).size, 4, "guided and all 3 challenge variants must have unique fingerprints");
}

// ---------------------------------------------------------------------------
// 2. Pre-run validation, per-card edit/select/undo, UI rendering & XSS escape
// ---------------------------------------------------------------------------
{
  const ctx = await makeLessonContext();
  const Early = ctx.CodeQuestEarlyLessons;
  const adapter = ctx.CodeQuestStructuredLessons.get(14);
  const p = Early.profile(null);
  const m = adapter.mission(baseCourse14, p);
  const d = adapter.draft(p);

  assert.throws(() => adapter.source(m, d), /巡防指令卡/);

  adapter.edit(m, p, { action: "add", value: "guard_loop" });
  assert.throws(() => adapter.source(m, d), /条件 1/);

  adapter.edit(m, p, { field: "leftCond", value: "balloon_in_range()" });
  assert.throws(() => adapter.source(m, d), /连接方式/);

  adapter.edit(m, p, { field: "connector", value: "and" });
  assert.throws(() => adapter.source(m, d), /条件 2/);

  adapter.edit(m, p, { field: "rightCond", value: "has_ammo()" });
  assert.throws(() => adapter.source(m, d), /循环拍数/);

  const loop1Id = d.commands[0].id;
  adapter.edit(m, p, { field: `loopCount-${loop1Id}`, value: "5" });
  assert.match(adapter.source(m, d), /for _ in range\(5\):/);

  // Add second guard_loop and verify independent loopCount
  adapter.edit(m, p, { action: "add", value: "guard_loop" });
  const loop2Id = d.commands[1].id;
  adapter.edit(m, p, { field: `loopCount-${loop2Id}`, value: "6" });
  const compiledPreview = adapter.source(m, d);
  assert.match(compiledPreview, /range\(5\)/);
  assert.match(compiledPreview, /range\(6\)/);

  // Select + replace keeps command id, undo restores
  adapter.edit(m, p, { action: "select", value: String(loop1Id) });
  assert.equal(d.selected, loop1Id);
  adapter.edit(m, p, { action: "add", value: "move" });
  assert.equal(d.commands[0].id, loop1Id);
  assert.equal(d.commands[0].action, "move");
  assert.equal(d.selected, null);

  adapter.edit(m, p, { action: "undo" });
  assert.equal(d.commands[0].action, "guard_loop");

  const view = adapter.builder(m, p, { running: false, notice: "<script>alert(1)</script>" });
  assert.ok(!view.feedback.includes("<script>"), "notice must be HTML-escaped");
  for (const act of ["move", "left", "right", "wait", "if_fire", "guard_loop"]) {
    assert.ok(view.palette.includes(`data-value="${act}"`), `palette includes ${act}`);
  }
  assert.ok(view.list.includes(`loopCount-${loop1Id}`));
  assert.ok(view.list.includes(`loopCount-${loop2Id}`));

  const html = adapter.render(m, p, { storage: "本地<test>" });
  assert.ok(!html.includes("<test>"), "storage must be HTML-escaped");
  assert.ok(html.includes("铁匠铺补弹:"));
  assert.ok(html.includes("C1"));
  assert.ok(html.includes("C2"));
  assert.ok(html.includes("♥♥"));
  assert.ok(html.includes("1层"));
  assert.ok(!html.includes("early-evidence-disclosure"), "no evidence before run");
}

// ---------------------------------------------------------------------------
// 3. Guided Construction + Alternative Valid Solution + All Misconceptions
// ---------------------------------------------------------------------------
{
  const ctx = await makeLessonContext();
  const Early = ctx.CodeQuestEarlyLessons;
  const L14 = ctx.CodeQuestTownV23Lesson14;
  const adapter = ctx.CodeQuestStructuredLessons.get(14);
  const guidedCommands = L14.scenario("guided", 0).refCommands;

  // 3a. Reference solution on guided
  {
    const p = Early.profile(null);
    const m = adapter.mission(baseCourse14, p);
    setupProgram(ctx, m, p, {
      commands: guidedCommands,
      leftCond: "balloon_in_range()",
      connector: "and",
      rightCond: "has_ammo()"
    });
    const { execution, attempt } = await runAttempt(ctx, m, p);
    assert.equal(execution.error, null);
    assert.equal(attempt.worldSuccess, true);
    assert.equal(attempt.success, true);
    assert.equal(attempt.town.poppedCount, 4);
    assert.equal(attempt.town.gateHp, 2);
    assert.ok(attempt.town.c1Hits >= 1 && attempt.town.c2Hits >= 1, "both C1 and C2 hit");
    assert.ok(attempt.town.truthMoments.A >= 1, "Moment A occurred");
    assert.ok(attempt.town.truthMoments.B >= 1, "Moment B occurred");
    assert.ok(attempt.town.truthMoments.C >= 1, "Moment C occurred");
    assert.equal(p.guidedComplete, true);
    assert.equal(p.mastered, false);

    const rendered = adapter.render(m, p, {});
    assert.ok(rendered.includes("early-evidence-disclosure"));
    assert.ok(rendered.includes("核心证据成立"));
  }

  // 3b. Swapped operand order `has_ammo() and balloon_in_range()` (short-circuit safe!)
  {
    const p = Early.profile(null);
    const m = adapter.mission(baseCourse14, p);
    setupProgram(ctx, m, p, {
      commands: guidedCommands,
      leftCond: "has_ammo()",
      connector: "and",
      rightCond: "balloon_in_range()"
    });
    const { execution, attempt } = await runAttempt(ctx, m, p);
    assert.equal(execution.error, null);
    assert.equal(attempt.worldSuccess, true);
    assert.equal(attempt.success, true);
    assert.ok(attempt.town.c1Hits >= 1 && attempt.town.c2Hits >= 1);
  }

  // 3c. Alternative valid solution: extra wait() + turn_right detour ("多余等待 / 绕走")
  {
    const p = Early.profile(null);
    const m = adapter.mission(baseCourse14, p);
    setupProgram(ctx, m, p, {
      commands: [
        "move", "left", "move",
        "wait",
        { action: "guard_loop", count: 4 },
        "right", "right",
        "move", "move", "left", "right", "move", "move",
        { action: "guard_loop", count: 6 }
      ],
      leftCond: "balloon_in_range()",
      connector: "and",
      rightCond: "has_ammo()"
    });
    const { execution, attempt } = await runAttempt(ctx, m, p);
    assert.equal(execution.error, null);
    assert.equal(attempt.worldSuccess, true);
    assert.equal(attempt.success, true);
    assert.ok(attempt.town.c1Hits >= 1 && attempt.town.c2Hits >= 1);
  }

  // 3d. Misconception: range-only (`balloon_in_range()`) -> fails with no-ammo ("炮弹用完了。")
  {
    const p = Early.profile(null);
    const m = adapter.mission(baseCourse14, p);
    setupProgram(ctx, m, p, {
      commands: guidedCommands,
      leftCond: "balloon_in_range()",
      connector: "none"
    });
    const { execution, attempt } = await runAttempt(ctx, m, p);
    assert.match(execution.error, /炮弹用完了/);
    assert.equal(attempt.worldSuccess, false);
    assert.equal(attempt.success, false);
    assert.ok(execution.events.some((e) => e.type === "town-fire" && e.failure === "no-ammo"));
  }

  // 3e. Misconception: `or` (`balloon_in_range() or has_ammo()`) -> fails with no-ammo
  {
    const p = Early.profile(null);
    const m = adapter.mission(baseCourse14, p);
    setupProgram(ctx, m, p, {
      commands: guidedCommands,
      leftCond: "balloon_in_range()",
      connector: "or",
      rightCond: "has_ammo()"
    });
    const { execution, attempt } = await runAttempt(ctx, m, p);
    assert.match(execution.error, /炮弹用完了/);
    assert.equal(attempt.worldSuccess, false);
    assert.equal(attempt.success, false);
  }

  // 3f. Misconception: ammo-only (`has_ammo()`) -> blind-fires at preset aim, wastes ammo, gate breaks
  {
    const p = Early.profile(null);
    const m = adapter.mission(baseCourse14, p);
    setupProgram(ctx, m, p, {
      commands: guidedCommands,
      leftCond: "has_ammo()",
      connector: "none"
    });
    const { execution, attempt } = await runAttempt(ctx, m, p);
    assert.equal(execution.error, null, "ammo-only runs cleanly in Skulpt");
    assert.equal(attempt.worldSuccess, false);
    assert.equal(attempt.success, false);
    assert.ok(attempt.town.shots.some((s) => s.hit === false), "must waste shell on empty aim");
    assert.ok(attempt.town.gateHp < 2 || attempt.town.poppedCount < 4);
  }

  // 3g. Misconception: camping at C1 without walking to C2 -> Wave 2 breaches gate!
  {
    const p = Early.profile(null);
    const m = adapter.mission(baseCourse14, p);
    setupProgram(ctx, m, p, {
      commands: [
        "move", "left", "move",
        { action: "guard_loop", count: 8 },
        { action: "guard_loop", count: 8 }
      ],
      leftCond: "balloon_in_range()",
      connector: "and",
      rightCond: "has_ammo()"
    });
    const { execution, attempt } = await runAttempt(ctx, m, p);
    assert.equal(execution.error, null);
    assert.equal(attempt.worldSuccess, false);
    assert.equal(attempt.success, false);
    assert.equal(attempt.town.c2Hits, 0);
    assert.ok(attempt.town.gateHp < 2);
  }

  // 3h. Misconception: unconditional fire (`ruleMode="always"`) -> fails with no-ammo
  {
    const p = Early.profile(null);
    const m = adapter.mission(baseCourse14, p);
    setupProgram(ctx, m, p, {
      commands: guidedCommands,
      ruleMode: "always"
    });
    const { execution, attempt } = await runAttempt(ctx, m, p);
    assert.match(execution.error, /炮弹用完了/);
    assert.equal(attempt.worldSuccess, false);
    assert.equal(attempt.success, false);
  }

  // 3i. Misconception: negated condition `not balloon_in_range() and has_ammo()` -> fails
  {
    const p = Early.profile(null);
    const m = adapter.mission(baseCourse14, p);
    setupProgram(ctx, m, p, {
      commands: guidedCommands,
      leftCond: "not balloon_in_range()",
      connector: "and",
      rightCond: "has_ammo()"
    });
    const { attempt } = await runAttempt(ctx, m, p);
    assert.equal(attempt.worldSuccess, false);
    assert.equal(attempt.success, false);
  }

  // 3j. Misconception: manual `if_fire` cards without `guard_loop` -> rejected by concept gate
  {
    const p = Early.profile(null);
    const m = adapter.mission(baseCourse14, p);
    setupProgram(ctx, m, p, {
      commands: [
        "move", "left", "move",
        "if_fire", "if_fire", "if_fire", "if_fire", "if_fire",
        "left", "left", "move", "move", "move", "move",
        "if_fire", "if_fire", "if_fire", "if_fire", "if_fire"
      ],
      leftCond: "balloon_in_range()",
      connector: "and",
      rightCond: "has_ammo()"
    });
    const { execution, attempt } = await runAttempt(ctx, m, p);
    assert.equal(execution.error, null);
    assert.equal(attempt.worldSuccess, true);
    assert.equal(attempt.success, false, "must require guard_loop for-loops");
  }
}

// ---------------------------------------------------------------------------
// 4. All 3 Transfer Variants + Alternative Valid Solution + All Misconceptions
// ---------------------------------------------------------------------------
{
  const ctx = await makeLessonContext();
  const Early = ctx.CodeQuestEarlyLessons;
  const L14 = ctx.CodeQuestTownV23Lesson14;
  const adapter = ctx.CodeQuestStructuredLessons.get(14);

  for (const [variant, expectedPop, campCommands] of [
    [0, 4, ["move", { action: "guard_loop", count: 8 }, { action: "guard_loop", count: 8 }]],
    [1, 5, ["move", { action: "guard_loop", count: 8 }, { action: "guard_loop", count: 8 }]],
    [2, 4, ["move", "move", { action: "guard_loop", count: 8 }, { action: "guard_loop", count: 8 }]]
  ]) {
    const s = L14.scenario("challenge", variant);
    const p = Early.profile(null);
    p.contentRevision = adapter.revision;
    p.phase = "challenge";
    p.variant = variant;
    const m = adapter.mission(baseCourse14, p);

    // Reference order succeeds with both C1 and C2 hits
    setupProgram(ctx, m, p, {
      commands: s.refCommands,
      leftCond: "balloon_in_range()",
      connector: "and",
      rightCond: "has_ammo()"
    });
    const resRef = await runAttempt(ctx, m, p);
    assert.equal(resRef.execution.error, null, `challenge-${variant} reference error`);
    assert.equal(resRef.attempt.worldSuccess, true, `challenge-${variant} worldSuccess`);
    assert.equal(resRef.attempt.success, true, `challenge-${variant} success`);
    assert.equal(resRef.attempt.town.poppedCount, expectedPop);
    assert.equal(resRef.attempt.town.gateHp, 2);
    assert.ok(resRef.attempt.town.c1Hits >= 1 && resRef.attempt.town.c2Hits >= 1, `challenge-${variant} uses both C1 & C2`);
    assert.ok(
      resRef.attempt.town.truthMoments.A >= 1
      && resRef.attempt.town.truthMoments.B >= 1
      && resRef.attempt.town.truthMoments.C >= 1,
      `challenge-${variant} truth moments A/B/C`
    );

    // Swapped order succeeds
    setupProgram(ctx, m, p, {
      commands: s.refCommands,
      leftCond: "has_ammo()",
      connector: "and",
      rightCond: "balloon_in_range()"
    });
    const resSwap = await runAttempt(ctx, m, p);
    assert.equal(resSwap.attempt.success, true, `challenge-${variant} swapped order succeeds`);

    // Range-only fails with no-ammo
    setupProgram(ctx, m, p, {
      commands: s.refCommands,
      leftCond: "balloon_in_range()",
      connector: "none"
    });
    const resRange = await runAttempt(ctx, m, p);
    assert.match(resRange.execution.error, /炮弹用完了/);
    assert.equal(resRange.attempt.success, false);

    // `or` fails with no-ammo
    setupProgram(ctx, m, p, {
      commands: s.refCommands,
      leftCond: "balloon_in_range()",
      connector: "or",
      rightCond: "has_ammo()"
    });
    const resOr = await runAttempt(ctx, m, p);
    assert.match(resOr.execution.error, /炮弹用完了/);
    assert.equal(resOr.attempt.success, false);

    // Ammo-only wastes ammo & fails world
    setupProgram(ctx, m, p, {
      commands: s.refCommands,
      leftCond: "has_ammo()",
      connector: "none"
    });
    const resAmmo = await runAttempt(ctx, m, p);
    assert.equal(resAmmo.execution.error, null);
    assert.equal(resAmmo.attempt.worldSuccess, false);
    assert.equal(resAmmo.attempt.success, false);

    // Camping at first tower without moving to second tower fails
    setupProgram(ctx, m, p, {
      commands: campCommands,
      leftCond: "balloon_in_range()",
      connector: "and",
      rightCond: "has_ammo()"
    });
    const resCamp = await runAttempt(ctx, m, p);
    assert.equal(resCamp.attempt.worldSuccess, false, `challenge-${variant} camping must fail`);
    assert.equal(resCamp.attempt.success, false);
  }
}

// ---------------------------------------------------------------------------
// 5. Semantic Fingerprint Sensitivity
// ---------------------------------------------------------------------------
{
  const ctx = await makeLessonContext();
  const Evidence = ctx.CodeQuestEvidence;
  const adapter = ctx.CodeQuestStructuredLessons.get(14);
  const p = ctx.CodeQuestEarlyLessons.profile(null);
  const base = adapter.mission(baseCourse14, p);
  const baseFp = Evidence.fingerprint(base);

  const muts = [
    (m) => { m.town.balloons[0].spawnTick = 1; },
    (m) => { m.town.ammoDrops[0].tick = 5; },
    (m) => { m.town.cannons[0].ammo = 2; },
    (m) => { m.town.gate.hp = 3; },
    (m) => { m.startOverride = { x: 1, y: 3 }; },
    (m) => { m.terrain.stairs[0].from = { x: 2, y: 4 }; },
    (m) => { m.semanticConstraints.requiredPop = 3; }
  ];
  for (const mutate of muts) {
    const cloned = plain(base);
    mutate(cloned);
    assert.notEqual(Evidence.fingerprint(cloned), baseFp, "mutating semantic field must change fingerprint");
  }
}

// ---------------------------------------------------------------------------
// 6. Strong-Help Isolation, Refresh Recovery (trace: []), Mastery & Merge
// ---------------------------------------------------------------------------
{
  const ctx = await makeLessonContext();
  const Early = ctx.CodeQuestEarlyLessons;
  const Evidence = ctx.CodeQuestEvidence;
  const L14 = ctx.CodeQuestTownV23Lesson14;
  const adapter = ctx.CodeQuestStructuredLessons.get(14);

  // Legacy v2.2 profile must archive cleanly without inheriting mastery into 2.3-14.1
  const legacySaved = {
    version: 7,
    contentRevision: "2.2-14.1",
    mastered: true,
    guidedComplete: true,
    guidedEvidence: { contentRevision: "2.2-14.1", success: true },
    attempts: [{ id: "v22-1", contentRevision: "2.2-14.1", success: true, trace: [] }]
  };
  const p = Early.profile(legacySaved);
  const guidedM = adapter.mission(baseCourse14, p);
  assert.equal(p.contentRevision, "2.3-14.1");
  assert.equal(p.mastered, false);
  assert.equal(p.guidedComplete, false);
  assert.ok(p.contentArchives["2.2-14.1"], "legacy 2.2-14.1 evidence must be archived");

  // Guided can complete using reference()
  adapter.reference(guidedM, p);
  p.assisted = true;
  const guidedRes = await runAttempt(ctx, guidedM, p, true);
  assert.equal(guidedRes.attempt.success, true);
  assert.ok(Array.isArray(guidedRes.attempt.trace), "attempt must carry trace array for reload persistence");
  assert.equal(p.guidedComplete, true);
  assert.equal(p.mastered, false);

  // Switch to challenge variant 0, trigger hint 3 -> pass -> must NOT master
  Early.switchChallenge(p, "challenge", false);
  const c0 = adapter.mission(baseCourse14, p);
  p.hintLevel = 3;
  p.assisted = true;
  // Calling mission() as app.js does after hint button persists exposure
  adapter.mission(baseCourse14, p);
  setupProgram(ctx, c0, p, {
    commands: L14.scenario("challenge", 0).refCommands,
    leftCond: "balloon_in_range()",
    connector: "and",
    rightCond: "has_ammo()"
  });
  await runAttempt(ctx, c0, p, true);
  assert.equal(p.mastered, false, "assisted transfer must not grant mastered");

  // Simulated refresh: attempts & drafts survive normalizeAttempt (trace: []), exposure restores
  const reloaded0 = Early.profile(plain(p));
  assert.ok(reloaded0.attempts.length >= 2, "refresh preserves attempts via trace: []");
  reloaded0.assisted = false;
  const c0Again = adapter.mission(baseCourse14, reloaded0);
  assert.equal(reloaded0.assisted, true, "semantic exposure restores on reload");
  await runAttempt(ctx, c0Again, reloaded0, false);
  assert.equal(reloaded0.mastered, false, "re-running exposed variant still blocked");

  // Switch to clean variant 1 (`next`) and solve independently with alternative detour solution -> mastered!
  Early.switchChallenge(reloaded0, "challenge", true);
  const c1 = adapter.mission(baseCourse14, reloaded0);
  assert.equal(reloaded0.assisted, false, "new variant starts unassisted");
  setupProgram(ctx, c1, reloaded0, {
    commands: [
      "move",
      { action: "guard_loop", count: 5 },
      "right",
      "move", "move", "left", "right", "move", "move", "move",
      { action: "guard_loop", count: 7 }
    ],
    leftCond: "has_ammo()",
    connector: "and",
    rightCond: "balloon_in_range()"
  });
  const c1Res = await runAttempt(ctx, c1, reloaded0, false);
  assert.equal(c1Res.attempt.success, true);
  assert.equal(reloaded0.mastered, true, "independent transfer with alternative valid solution grants mastered");

  // Viewing hint 3 AFTER independent mastery does not strip mastery
  await new Promise((r) => setTimeout(r, 5));
  Evidence.expose(reloaded0, c1, 3, true);
  adapter.reconcile(reloaded0);
  assert.equal(reloaded0.mastered, true, "post-mastery hint exposure keeps mastered");

  // Cloud merge + reload preserves mastery
  const merged = Early.merge(plain(reloaded0), Early.profile(null));
  assert.equal(merged.mastered, true);
}

// ---------------------------------------------------------------------------
// 7. 3D Diorama Scene Render Sanity Check (Guided + Variant 1 with plank-bridge)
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
    setAttribute(n, a) { this.attributes[n] = a; }
  }
  class MockMaterial { constructor(opts = {}) { this.opts = opts; this.color = opts.color; } }
  class MockShape { moveTo() {} lineTo() {} quadraticCurveTo() {} closePath() {} }
  const THREE = {
    WebGLRenderer: class { constructor() { this.shadowMap = {}; } setPixelRatio() {} setClearColor() {} setSize() {} render() {} },
    PCFSoftShadowMap: 1, SRGBColorSpace: 1, ACESFilmicToneMapping: 1, LinearFilter: 1, DoubleSide: 2, RepeatWrapping: 1,
    MathUtils: { degToRad: (d) => (d * Math.PI) / 180 },
    Scene: class extends MockNode {}, Group: class extends MockNode {},
    Mesh: class extends MockNode { constructor(g, m) { super(); this.isMesh = true; this.geometry = g; this.material = m; } },
    Sprite: class extends MockNode { constructor(m) { super(); this.isSprite = true; this.material = m; } },
    Fog: class {},
    PerspectiveCamera: class extends MockNode {
      constructor() { super(); this.matrixWorld = {}; this.aspect = 1.5; }
      updateMatrixWorld() {} updateProjectionMatrix() {} lookAt() {}
    },
    HemisphereLight: class extends MockNode {},
    DirectionalLight: class extends MockNode { constructor() { super(); this.shadow = { mapSize: { set() {} }, camera: {} }; } },
    Vector3: class { constructor(x, y, z) { return Vec3(x, y, z); } },
    CanvasTexture: class { constructor() { this.repeat = { set() {} }; } },
    MeshPhysicalMaterial: MockMaterial, MeshStandardMaterial: MockMaterial, MeshBasicMaterial: MockMaterial, SpriteMaterial: MockMaterial,
    Shape: MockShape, ExtrudeGeometry: MockGeo, CylinderGeometry: MockGeo, CircleGeometry: MockGeo, SphereGeometry: MockGeo,
    IcosahedronGeometry: MockGeo, DodecahedronGeometry: MockGeo, ConeGeometry: MockGeo, OctahedronGeometry: MockGeo,
    TorusGeometry: MockGeo, BoxGeometry: MockGeo, PlaneGeometry: MockGeo, BufferGeometry: MockGeo,
    BufferAttribute: class {}, Float32BufferAttribute: class {}
  };
  const fakePaint = {
    createLinearGradient: () => ({ addColorStop() {} }),
    fillRect() {}, beginPath() {}, ellipse() {}, fill() {}, stroke() {}, moveTo() {}, lineTo() {},
    arc() {}, strokeRect() {}, roundRect() {}, measureText: () => ({ width: 50 }), strokeText() {}, fillText() {}
  };
  const sceneCtx = makeContext({
    THREE,
    location: { search: "?lesson=course-14&ver=2.3&debug3d=1" },
    document: { hidden: false, createElement: () => ({ width: 128, height: 128, getContext: () => fakePaint }) },
    matchMedia: () => ({ matches: true }),
    requestAnimationFrame: () => 0
  });
  await loadScripts(sceneCtx, [
    "signal-runner-node/world-rules.js",
    "signal-runner-node/learning-evidence.js",
    "signal-runner-node/structured-lessons.js",
    "signal-runner-node/town-rules.js",
    "signal-runner-node/progressive-lessons.js",
    "signal-runner-node/progressive-lessons-ui.js",
    "signal-runner-node/early-lessons.js",
    "signal-runner-node/world-props/registry.js",
    "signal-runner-node/world-props/town.js",
    "signal-runner-node/world-props/bakery.js",
    "signal-runner-node/world-props/plank-bridge.js",
    "signal-runner-node/world-props/cannon-live.js",
    "signal-runner-node/world-props/balloon.js",
    "signal-runner-node/world-scene.js",
    "signal-runner-node/town-lessons-v23/lesson-14.js",
    "signal-runner-node/town-lessons-v23/lesson-14-ui.js"
  ]);
  const canvas = { clientWidth: 960, clientHeight: 640, isConnected: true, getBoundingClientRect: () => ({ width: 960, height: 640 }) };
  const worldScene = sceneCtx.CodeQuestWorldScene.create(canvas, {});
  const adapter = sceneCtx.CodeQuestStructuredLessons.get(14);
  for (const [phase, variant] of [["guided", 0], ["challenge", 1]]) {
    const p = sceneCtx.CodeQuestEarlyLessons.profile(null);
    p.contentRevision = adapter.revision;
    p.phase = phase;
    p.variant = variant;
    const m = adapter.mission(baseCourse14, p);
    const waters = new Set();
    const walls = new Set();
    m.grid.forEach((row, y) => [...row].forEach((ch, x) => {
      if (ch === "~") waters.add(`${x},${y}`);
      if (ch === "#") walls.add(`${x},${y}`);
    }));
    const simState = {
      x: m.startOverride.x,
      y: m.startOverride.y,
      dir: m.startDir,
      shield: 0,
      path: [],
      collected: new Set(),
      grid: {
        width: m.grid[0].length,
        height: m.grid.length,
        start: m.startOverride,
        relay: null,
        voids: new Set([...waters]),
        waters,
        walls,
        hazards: new Set(),
        materials: new Map(),
        beacons: new Map()
      }
    };
    worldScene.render(simState, m, {});
    assert.ok(sceneCtx.__cqp3d.meshes > 0 && sceneCtx.__cqp3d.meshes < 1500, `${phase}-${variant} mesh count ${sceneCtx.__cqp3d.meshes} < 1500`);
    assert.ok(sceneCtx.__cqp3d.props.blacksmith === 1, `${phase}-${variant} renders blacksmith`);
    assert.equal(sceneCtx.__cqp3d.props["cannon-live"], 2, `${phase}-${variant} renders 2 cannons`);
    assert.equal(sceneCtx.__cqp3d.props.balloon >= 3, true, `${phase}-${variant} renders balloons & gate`);
  }
}

console.log("v23-lesson-14: all tests passed.");
