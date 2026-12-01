import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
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
  const sources = await Promise.all(files.map(read));
  sources.forEach((source, i) => {
    vm.runInContext(source, ctx, { filename: files[i] });
  });
}

// ---------------------------------------------------------------------------
// 1. town-rules: validate / initialState / advanceTick / fingerprintFields
// ---------------------------------------------------------------------------
{
  const ctx = makeContext();
  await loadScripts(ctx, ["signal-runner-node/town-rules.js"]);
  const Rules = ctx.CodeQuestTownRules;
  assert.equal(typeof Rules.validate, "function");
  assert.equal(typeof Rules.initialState, "function");
  assert.equal(typeof Rules.advanceTick, "function");
  assert.equal(typeof Rules.fingerprintFields, "function");

  const sampleGrid = [
    "ggggggg",
    "gSggggg",
    "ggggggg",
    "ggggggg",
    "ggggggg"
  ];
  const validTown = {
    version: "2.2",
    collectibleKind: "wood",
    sites: [{ id: "H1", at: { x: 2, y: 1 }, kind: "house", parts: [] }],
    plots: [{ id: "F1", at: { x: 3, y: 1 }, state: "empty", ripe: false }],
    cannons: [{ id: "C1", at: { x: 1, y: 3 }, facing: "E", range: 3, ammo: 1, aim: { x: 3, y: 3 } }],
    balloons: [
      { id: "B1", path: [{ x: 4, y: 3 }, { x: 3, y: 3 }, { x: 2, y: 3 }], spawnTick: 0 },
      { id: "B2", path: [{ x: 5, y: 3 }, { x: 4, y: 3 }], spawnTick: 2 }
    ],
    ammoDrops: [{ tick: 2, cannon: "C1", amount: 2 }],
    gate: { at: { x: 2, y: 3 }, hp: 2 },
    wells: [{ id: "W1", at: { x: 0, y: 4 }, capacity: 5, level: 0 }],
    shops: [{ id: "S1", at: { x: 1, y: 4 }, prices: { bread: 2 }, stock: { bread: 3 } }],
    mailboxes: [{ id: "M1", at: { x: 4, y: 4 }, address: "面包店" }],
    ferry: { dock: { x: 6, y: 4 }, schedule: [3, 7] },
    inventory: { wood: 1, seed: 0, wheat: 0, bread: 0, letter: 0 },
    wallet: 5
  };

  assert.equal(Rules.validate(validTown, sampleGrid), true);
  assert.equal(Rules.validate(validTown), true);

  // Invalid inputs must throw clear Chinese errors
  assert.throws(() => Rules.validate(null), /对象/);
  assert.throws(() => Rules.validate([]), /对象/);
  assert.throws(() => Rules.validate({ sites: [{ id: "H1", at: { x: -1, y: 0 } }] }), /非负整数/);
  assert.throws(() => Rules.validate({ sites: [{ id: "H1", at: { x: 1.5, y: 0 } }] }), /非负整数/);
  assert.throws(() => Rules.validate({ sites: [{ id: "H1", at: { x: 7, y: 0 } }] }, sampleGrid), /超出/);
  assert.throws(() => Rules.validate({ sites: [{ id: "H1", at: { x: 0, y: 5 } }] }, sampleGrid), /超出/);
  assert.throws(() => Rules.validate({ plots: [{ id: "P1", at: { x: 0, y: 0 } }, { id: "P1", at: { x: 1, y: 0 } }] }), /重复 id/);
  assert.throws(() => Rules.validate({ balloons: [{ id: "B1", path: [] }] }), /非空数组/);
  assert.throws(() => Rules.validate({
    balloons: [{ id: "B1", path: [{ x: 1, y: 1 }, { x: 3, y: 1 }] }]
  }), /相邻/);
  assert.throws(() => Rules.validate({
    balloons: [{ id: "B1", path: [{ x: 1, y: 1 }, { x: 2, y: 2 }] }]
  }), /相邻/);
  assert.throws(() => Rules.validate({
    balloons: [{ id: "B1", path: [{ x: 1, y: 1 }], spawnTick: -1 }]
  }), /spawnTick/);
  assert.throws(() => Rules.validate({
    cannons: [{ id: "C1", at: { x: 1, y: 1 }, facing: "NE", range: 3, ammo: 1 }]
  }), /facing/);
  assert.throws(() => Rules.validate({
    cannons: [{ id: "C1", at: { x: 1, y: 1 }, facing: "E", range: -1, ammo: 1 }]
  }), /range/);
  assert.throws(() => Rules.validate({
    cannons: [{ id: "C1", at: { x: 1, y: 1 }, facing: "E", range: 2, ammo: -1 }]
  }), /ammo/);
  assert.throws(() => Rules.validate({
    cannons: [{ id: "C1", at: { x: 1, y: 1 }, aim: { x: 9, y: 1 } }]
  }, sampleGrid), /超出/);
  assert.throws(() => Rules.validate({
    cannons: [{ id: "C1", at: { x: 1, y: 1 } }],
    ammoDrops: [{ tick: 1, cannon: "MISSING", amount: 1 }]
  }), /不存在的炮塔/);
  assert.throws(() => Rules.validate({
    cannons: [{ id: "C1", at: { x: 1, y: 1 } }],
    ammoDrops: [{ tick: 1, cannon: "C1", amount: 0 }]
  }), /正整数/);
  assert.throws(() => Rules.validate({ gate: { at: { x: 1, y: 1 }, hp: 0 } }), /正整数/);
  assert.throws(() => Rules.validate({ ferry: { dock: { x: 1, y: 1 }, schedule: [3, 3] } }), /严格递增/);
  assert.throws(() => Rules.validate({ ferry: { dock: { x: 1, y: 1 }, schedule: [5, 3] } }), /严格递增/);
  assert.throws(() => Rules.validate({ ferry: { dock: { x: 1, y: 1 }, schedule: [-1, 3] } }), /非负整数/);

  // initialState deep clone & advanceTick simulation
  const state = { town: Rules.initialState(validTown) };
  state.town.sites[0].parts.push("wall");
  assert.equal(validTown.sites[0].parts.length, 0, "initialState must deep-clone");
  assert.equal(state.town.balloons[0].status, "active");
  assert.deepEqual(plain(state.town.balloons[0].at), { x: 4, y: 3 });
  assert.equal(state.town.balloons[1].status, "pending");
  assert.equal(state.town.balloons[1].at, null);
  assert.equal(state.town.ferry.docked, false);

  // Tick 1: B1 moves from (4,3) -> (3,3)
  const e1 = plain(Rules.advanceTick(state, 1));
  assert.deepEqual(plain(state.town.balloons[0].at), { x: 3, y: 3 });
  assert.equal(state.town.balloons[0].status, "active");
  assert.equal(e1.length, 0);

  // Tick 2: B1 hits gate at (2,3) -> hp drops 2 -> 1; B2 spawns at (5,3); ammoDrop +2 -> 3
  const e2 = plain(Rules.advanceTick(state, 2));
  assert.equal(state.town.balloons[0].status, "reached-gate");
  assert.equal(state.town.gate.hp, 1);
  assert.equal(state.town.balloons[1].status, "active");
  assert.deepEqual(plain(state.town.balloons[1].at), { x: 5, y: 3 });
  assert.equal(state.town.cannons[0].ammo, 3);
  assert.equal(state.town.ammoDrops[0].delivered, true);
  assert.ok(e2.some((ev) => ev.type === "town-gate-hit" && ev.balloonId === "B1" && ev.hp === 1));
  assert.ok(e2.some((ev) => ev.type === "town-balloon-spawn" && ev.balloonId === "B2"));
  assert.ok(e2.some((ev) => ev.type === "town-ammo-drop" && ev.cannonId === "C1" && ev.ammo === 3));

  // Tick 3: B2 moves (5,3)->(4,3) and finishes path without hitting gate; ferry docks
  const e3 = plain(Rules.advanceTick(state, 3));
  assert.equal(state.town.balloons[1].status, "reached-gate");
  assert.equal(state.town.gate.hp, 1, "B2 ended off-gate so gate hp stays 1");
  assert.equal(state.town.ferry.docked, true);
  assert.ok(e3.some((ev) => ev.type === "town-ferry-dock" && ev.docked === true));

  // Tick 4: ferry departs
  const e4 = plain(Rules.advanceTick(state, 4));
  assert.equal(state.town.ferry.docked, false);
  assert.ok(e4.some((ev) => ev.type === "town-ferry-depart" && ev.docked === false));
}

// ---------------------------------------------------------------------------
// 2. structured-lessons.supersede + empty shells do not supersede
// ---------------------------------------------------------------------------
{
  const ctx = makeContext();
  const baseScripts = [
    "signal-runner-node/vendor/skulpt-1.2.0.min.js",
    "signal-runner-node/python-runtime-core.js",
    "signal-runner-node/world-rules.js",
    "signal-runner-node/learning-evidence.js",
    "signal-runner-node/structured-lessons.js",
    "signal-runner-node/town-rules.js",
    "signal-runner-node/town-actions/registry.js",
    "signal-runner-node/town-actions/build.js",
    "signal-runner-node/town-actions/farm.js",
    "signal-runner-node/town-actions/cannon.js",
    "signal-runner-node/town-actions/pump.js",
    "signal-runner-node/town-actions/market.js",
    "signal-runner-node/town-actions/scout.js",
    "signal-runner-node/town-actions/mail.js",
    "signal-runner-node/town-actions/ferry.js",
    "signal-runner-node/foundation-lessons.js",
    "signal-runner-node/foundation-lessons-ui.js",
    "signal-runner-node/navigation-lessons.js",
    "signal-runner-node/navigation-lessons-ui.js",
    "signal-runner-node/progressive-lessons.js",
    "signal-runner-node/progressive-lessons-ui.js",
    "signal-runner-node/advanced-lessons.js",
    "signal-runner-node/advanced-lessons-ui.js",
    "signal-runner-node/data-lessons.js",
    "signal-runner-node/data-lessons-ui.js",
    "signal-runner-node/systems-lessons.js",
    "signal-runner-node/systems-lessons-ui.js",
    "signal-runner-node/collaboration-lessons.js",
    "signal-runner-node/collaboration-lessons-ui.js",
    "signal-runner-node/algorithm-lessons.js",
    "signal-runner-node/algorithm-lessons-ui.js",
    "signal-runner-node/state-lesson.js",
    "signal-runner-node/state-lesson-ui.js",
    "signal-runner-node/parameter-lesson.js",
    "signal-runner-node/parameter-lesson-ui.js"
  ];
  const stripComments = (src) => src.replace(
    /"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|`(?:\\.|[^`\\])*`|\/\*[\s\S]*?\*\/|\/\/[^\n]*/g,
    (token) => (token.startsWith("/") ? " " : token)
  );
  const shellScripts = [];
  const supersededBySource = new Set();
  for (let i = 1; i <= 48; i += 1) {
    const pad = String(i).padStart(2, "0");
    const lessonPath = `signal-runner-node/town-lessons/lesson-${pad}.js`;
    const lessonSource = await read(lessonPath);
    if (/\.supersede\s*\(/.test(stripComments(lessonSource))) {
      supersededBySource.add(i);
    }
    shellScripts.push(lessonPath);
    shellScripts.push(`signal-runner-node/town-lessons/lesson-${pad}-ui.js`);
  }
  await loadScripts(ctx, baseScripts);
  const revisionsBeforeShells = Array.from({ length: 48 }, (_, idx) => ctx.CodeQuestStructuredLessons.get(idx + 1).revision);
  const actionsBeforeShells = plain(ctx.CodeQuestTownActions.list());

  await loadScripts(ctx, shellScripts);

  // Shells must leave unregistered actions untouched, and only explicit supersede files upgrade revisions
  assert.deepEqual(plain(ctx.CodeQuestTownActions.list()), actionsBeforeShells);
  for (let lessonNo = 1; lessonNo <= 48; lessonNo += 1) {
    const actualRevision = ctx.CodeQuestStructuredLessons.get(lessonNo).revision;
    if (supersededBySource.has(lessonNo)) {
      assert.notEqual(
        actualRevision,
        revisionsBeforeShells[lessonNo - 1],
        `superseded lesson ${lessonNo} must update revision`
      );
      assert.match(actualRevision, /^2\.2-/, `superseded lesson ${lessonNo} revision must start with 2.2-`);
    } else {
      assert.equal(
        actualRevision,
        revisionsBeforeShells[lessonNo - 1],
        `shell must not supersede lesson ${lessonNo}`
      );
    }
  }

  // Test supersede() in an isolated context with only baseScripts so it stays independent of launched lessons
  const supersedeCtx = makeContext();
  await loadScripts(supersedeCtx, baseScripts);
  const noop = () => {};
  const validAdapter = {
    revision: "2.2-09.test",
    mission: noop,
    draft: noop,
    source: noop,
    compile: noop,
    assess: noop,
    record: noop,
    reconcile: noop,
    render: noop,
    edit: noop,
    feedback: noop,
    reference: noop
  };

  assert.throws(() => supersedeCtx.CodeQuestStructuredLessons.supersede(0, validAdapter), /无效/);
  assert.throws(() => supersedeCtx.CodeQuestStructuredLessons.supersede(49, validAdapter), /无效/);
  assert.throws(() => supersedeCtx.CodeQuestStructuredLessons.supersede(9, { ...validAdapter, revision: "" }), /缺少/);
  assert.throws(() => supersedeCtx.CodeQuestStructuredLessons.supersede(9, { ...validAdapter, edit: null }), /缺少/);

  supersedeCtx.CodeQuestStructuredLessons.supersede(9, validAdapter);
  assert.equal(supersedeCtx.CodeQuestStructuredLessons.get(9).revision, "2.2-09.test");
  assert.equal(supersedeCtx.CodeQuestStructuredLessons.forRevision("2.2-09.test").revision, "2.2-09.test");
  assert.throws(() => supersedeCtx.CodeQuestStructuredLessons.supersede(9, { ...validAdapter, revision: "2.2-09.test2" }), /重复/);
}

// ---------------------------------------------------------------------------
// 3. CodeQuestTownActions + python-runtime-core extension point + if-else
// ---------------------------------------------------------------------------
{
  const ctx = makeContext();
  await loadScripts(ctx, [
    "signal-runner-node/vendor/skulpt-1.2.0.min.js",
    "signal-runner-node/world-rules.js",
    "signal-runner-node/town-rules.js",
    "signal-runner-node/town-actions/registry.js",
    "signal-runner-node/python-runtime-core.js"
  ]);

  const Actions = ctx.CodeQuestTownActions;
  const Runtime = ctx.CodeQuestPythonRuntime;

  Actions.register("demo_build", {
    args: [{ name: "part", type: "string", choices: ["wall", "roof", "door"] }],
    sensing: false,
    run(state, [part], actx) {
      const site = state.town.sites[0];
      if (!site) actx.fail("no-site", "找不到工地。", { part });
      if (part === "door" && !site.parts.includes("wall")) {
        actx.fail("wrong-order", "必须先盖墙才能装门。", { siteId: site.id, part });
      }
      site.parts.push(part);
      return {
        message: `第 ${actx.line} 行 demo_build(${part})：完成部件 ${part}。`,
        town: { siteId: site.id, part, parts: site.parts.slice() },
        completed: site.parts.length === 3
      };
    }
  });

  Actions.register("demo_fire", {
    args: [{ name: "power", type: "int", min: 0, max: 6 }],
    sensing: false,
    run(state, [power], actx) {
      if (power === 0) throw actx.studentError("力度不能为 0 试验失败。", "zero-power", { power });
      return {
        message: `第 ${actx.line} 行 demo_fire(${power})：开炮！`,
        town: { power },
        hit: power === 2
      };
    }
  });

  Actions.register("demo_is_ready", {
    args: [],
    sensing: true,
    run(state) {
      return {
        value: state.town.sites[0].parts.length > 0,
        town: { siteId: state.town.sites[0].id }
      };
    }
  });

  assert.throws(() => Actions.register("demo_build", { run: () => {} }), /重复/);
  assert.deepEqual(plain(Actions.validateArgs("demo_build", ["wall"])), ["wall"]);
  assert.throws(() => Actions.validateArgs("demo_build", ["bad"]), /只能是/);
  assert.throws(() => Actions.validateArgs("demo_fire", [7]), /大于/);
  assert.throws(() => Actions.validateArgs("demo_fire", [1.5]), /整数/);

  const testGrid = [
    "ggggg",
    "gSggg",
    "ggggg"
  ];
  const sampleTown = {
    version: "2.2",
    sites: [{ id: "H1", at: { x: 2, y: 1 }, parts: [] }],
    balloons: [{ id: "B1", path: [{ x: 4, y: 1 }, { x: 3, y: 1 }, { x: 2, y: 1 }], spawnTick: 0 }],
    gate: { at: { x: 2, y: 1 }, hp: 2 }
  };

  // 3a. Sensing does not advance ticks; normal action advances ticks + calls advanceTick once; if-else runs
  const rt1 = Runtime.create({
    Sk: ctx.Sk,
    allowedFunctions: new Set(["move", "wait", "demo_build", "demo_fire", "demo_is_ready"]),
    languageFeatures: ["if-else"],
    town: sampleTown,
    world: { grid: testGrid, start: { x: 1, y: 1 }, startDir: "E", required: 0 }
  });
  const res1 = await rt1.compile([
    "if demo_is_ready():",
    "    demo_fire(2)",
    "elif False:",
    "    demo_build('roof')",
    "else:",
    "    demo_build('wall')",
    "wait()",
    "move()"
  ].join("\n"));

  assert.equal(res1.finalState.ticks, 3, "sensing=0, demo_build=+1, wait=+1, move=+1");
  assert.deepEqual(plain(res1.finalState.town.sites[0].parts), ["wall"]);
  assert.equal(res1.finalState.town.gate.hp, 1, "B1 reached gate after 2 ticks, total 1 hit");
  const sensingEvt = res1.events.find((e) => e.type === "town-demo_is_ready");
  assert.equal(sensingEvt.sensing, true);
  assert.equal(sensingEvt.tick, 0);
  const buildEvt = res1.events.find((e) => e.type === "town-demo_build");
  assert.equal(buildEvt.tick, 1);
  assert.equal(buildEvt.town.part, "wall");
  assert.ok(Array.isArray(buildEvt.worldEvents));
  const waitEvt = res1.events.find((e) => e.type === "wait");
  assert.equal(waitEvt.state.ticks, 2, "wait must not double-increment ticks");
  assert.ok(waitEvt.worldEvents.some((w) => w.type === "town-gate-hit"));

  // 3b. ctx.fail and throw ctx.studentError produce town-<action> failure event without advancing tick
  let caughtFail = null;
  try {
    await rt1.compile("demo_build('door')");
  } catch (err) {
    caughtFail = err;
  }
  assert.ok(caughtFail);
  assert.equal(caughtFail.partialState.ticks, 0, "ctx.fail must not advance tick");
  const failEvt = caughtFail.partialEvents.at(-1);
  assert.equal(failEvt.type, "town-demo_build");
  assert.equal(failEvt.failure, "wrong-order");
  assert.equal(failEvt.tick, 0);
  assert.match(failEvt.message, /第 1 行 demo_build\(\)：/);

  let caughtStudentErr = null;
  try {
    await rt1.compile("demo_fire(0)");
  } catch (err) {
    caughtStudentErr = err;
  }
  assert.ok(caughtStudentErr);
  assert.equal(caughtStudentErr.partialState.ticks, 0, "studentError must not advance tick");
  const studentFailEvt = caughtStudentErr.partialEvents.at(-1);
  assert.equal(studentFailEvt.type, "town-demo_fire");
  assert.equal(studentFailEvt.failure, "zero-power");
  assert.equal(studentFailEvt.town.power, 0);

  // 3c. Pre-run validation rejects invalid literal choices/min/max/arity, allows variable args
  await assert.rejects(() => rt1.compile("demo_build('foo')"), (err) => err.category === "syntax");
  await assert.rejects(() => rt1.compile("demo_fire(99)"), (err) => err.category === "syntax");
  await assert.rejects(() => rt1.compile("demo_build()"), (err) => err.category === "syntax");
  const varRun = await rt1.compile("p = 2\ndemo_fire(p)");
  assert.equal(varRun.events.find((e) => e.type === "town-demo_fire").hit, true);

  // 3d. Without if-else feature, else/elif remain forbidden
  const rtNoIfElse = Runtime.create({
    Sk: ctx.Sk,
    allowedFunctions: new Set(["move", "demo_is_ready"])
  });
  await assert.rejects(() => rtNoIfElse.compile("if demo_is_ready():\n    move()\nelse:\n    move()"), (err) => err.category === "syntax");

  // 3e. Without options.town, state does not contain town
  const noTownRes = await rtNoIfElse.compile("move()");
  assert.equal("town" in noTownRes.finalState, false);
}

// ---------------------------------------------------------------------------
// 4. learning-evidence.fingerprint includes town fields & preserves legacy
// ---------------------------------------------------------------------------
{
  const ctx = makeContext();
  await loadScripts(ctx, [
    "signal-runner-node/town-rules.js",
    "signal-runner-node/learning-evidence.js"
  ]);
  const Ev = ctx.CodeQuestEvidence;

  const legacyMission = {
    contentRevision: "1.8-19.5",
    grid: ["gSBBg"],
    startOverride: { x: 1, y: 0 },
    startDir: "E",
    targetPositions: [{ x: 2, y: 0 }, { x: 3, y: 0 }],
    required: 2,
    energy: 80,
    terrain: { version: "1.8", heights: {}, stairs: [], portals: [], switches: [], gates: [] },
    lessonInputs: [1, 2],
    semanticConstraints: { reusableFunction: true },
    faultDescriptor: null
  };
  const fpLegacy = Ev.fingerprint(legacyMission);
  assert.equal(fpLegacy.includes('"town"'), false, "legacy mission without town omits town key");

  const baseTown = {
    version: "2.2",
    collectibleKind: "wood",
    sites: [{ id: "H1", at: { x: 1, y: 0 }, parts: [] }],
    plots: [{ id: "F1", at: { x: 2, y: 0 }, state: "empty", ripe: false }],
    cannons: [{ id: "C1", at: { x: 0, y: 1 }, facing: "E", range: 3, ammo: 1, aim: null }],
    balloons: [{ id: "B1", path: [{ x: 3, y: 1 }, { x: 2, y: 1 }], spawnTick: 0 }],
    ammoDrops: [{ tick: 2, cannon: "C1", amount: 1 }],
    gate: { at: { x: 2, y: 1 }, hp: 2 },
    wells: [{ id: "W1", at: { x: 0, y: 2 }, capacity: 5, level: 0 }],
    shops: [{ id: "S1", at: { x: 1, y: 2 }, prices: { bread: 2 }, stock: { bread: 3 } }],
    mailboxes: [{ id: "M1", at: { x: 2, y: 2 }, address: "家" }],
    ferry: { dock: { x: 3, y: 2 }, schedule: [3, 6] },
    inventory: { wood: 0, seed: 0, wheat: 0, bread: 0, letter: 0 },
    wallet: 4
  };
  const townMission = { ...legacyMission, contentRevision: "2.2-09.1", town: baseTown };
  const fpTown = Ev.fingerprint(townMission);

  const mutations = [
    (t) => { t.version = "2.3"; },
    (t) => { t.collectibleKind = "seed"; },
    (t) => { t.sites[0].at.x = 2; },
    (t) => { t.plots[0].ripe = true; },
    (t) => { t.cannons[0].ammo = 2; },
    (t) => { t.balloons[0].spawnTick = 1; },
    (t) => { t.ammoDrops[0].tick = 3; },
    (t) => { t.gate.hp = 3; },
    (t) => { t.wells[0].capacity = 4; },
    (t) => { t.shops[0].prices.bread = 3; },
    (t) => { t.mailboxes[0].address = "邮局"; },
    (t) => { t.ferry.schedule = [4, 6]; },
    (t) => { t.inventory.wood = 2; },
    (t) => { t.wallet = 9; }
  ];
  mutations.forEach((mutate, idx) => {
    const copy = JSON.parse(JSON.stringify(baseTown));
    mutate(copy);
    assert.notEqual(
      Ev.fingerprint({ ...townMission, town: copy }),
      fpTown,
      `fingerprint must change when town field #${idx} mutates`
    );
  });

  // Non-deterministic cosmetic property must not alter fingerprint
  assert.equal(
    Ev.fingerprint({ ...townMission, town: { ...baseTown, decorativeTitle: "小镇委托" } }),
    fpTown
  );
}

// ---------------------------------------------------------------------------
// 5. world-scene.js renders town entities & collectibleKind via CodeQuestWorldProps
// ---------------------------------------------------------------------------
{
  const buildCalls = [];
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
    Scene: class extends MockNode {},
    Group: class extends MockNode {},
    Mesh: class extends MockNode { constructor() { super(); this.isMesh = true; } },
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
  const ctx = makeContext({
    THREE,
    document: {
      hidden: false,
      createElement: () => ({ width: 128, height: 128, getContext: () => fakePaint })
    },
    matchMedia: () => ({ matches: true }),
    requestAnimationFrame: () => 0
  });

  await loadScripts(ctx, [
    "signal-runner-node/town-rules.js",
    "signal-runner-node/world-props/registry.js",
    "signal-runner-node/world-scene.js"
  ]);

  // Register builders returning mock nodes so we observe exact placement and props
  for (const kind of [
    "construction-site", "crop-plot", "cannon-live", "balloon",
    "well", "shop-live", "mailbox", "ferry", "collectible"
  ]) {
    ctx.CodeQuestWorldProps.register(kind, (propCtx, prop) => {
      const node = new MockNode();
      node.userData.kind = kind;
      node.userData.prop = prop;
      buildCalls.push({ kind, prop, node });
      return node;
    });
  }

  const canvas = {
    clientWidth: 960,
    clientHeight: 640,
    isConnected: true,
    getBoundingClientRect: () => ({ width: 960, height: 640 })
  };
  const scene = ctx.CodeQuestWorldScene.create(canvas, {});
  assert.equal(scene.ok, true);

  const mission = {
    id: "town-test",
    lessonNo: 9,
    town: {
      version: "2.2",
      collectibleKind: "wood",
      sites: [{ id: "H1", at: { x: 1, y: 0 }, facing: "N", parts: ["wall"] }],
      plots: [{ id: "F1", at: { x: 2, y: 0 }, state: "seeded", ripe: false }],
      cannons: [{ id: "C1", at: { x: 0, y: 1 }, facing: "S", range: 3, ammo: 2 }],
      balloons: [{ id: "B1", path: [{ x: 3, y: 1 }, { x: 2, y: 1 }], spawnTick: 0 }],
      gate: { at: { x: 2, y: 1 }, hp: 2, facing: "W" },
      wells: [{ id: "W1", at: { x: 0, y: 2 }, capacity: 5, level: 1 }],
      shops: [{ id: "S1", at: { x: 1, y: 2 }, prices: { bread: 2 }, stock: { bread: 3 } }],
      mailboxes: [{ id: "M1", at: { x: 2, y: 2 }, address: "家" }],
      ferry: { dock: { x: 3, y: 2 }, schedule: [2] }
    }
  };
  const simState = {
    x: 0,
    y: 0,
    dir: "E",
    shield: 0,
    path: [],
    collected: new Set(),
    grid: {
      width: 4,
      height: 3,
      start: { x: 0, y: 0 },
      relay: null,
      voids: new Set(),
      waters: new Set(),
      walls: new Set(),
      hazards: new Set(),
      materials: new Map(),
      beacons: new Map([["1,1", { x: 1, y: 1 }]])
    }
  };

  scene.render(simState, mission, {});

  assert.equal(buildCalls.filter((c) => c.kind === "collectible").length, 1);
  assert.equal(buildCalls.find((c) => c.kind === "collectible").prop.collectibleKind, "wood");
  assert.equal(buildCalls.filter((c) => c.kind === "construction-site").length, 1);
  assert.ok(Math.abs(buildCalls.find((c) => c.kind === "construction-site").node.rotation.y - Math.PI / 2) < 1e-6);
  assert.equal(buildCalls.filter((c) => c.kind === "crop-plot").length, 1);
  assert.equal(buildCalls.filter((c) => c.kind === "cannon-live").length, 1);
  assert.ok(Math.abs(buildCalls.find((c) => c.kind === "cannon-live").node.rotation.y + Math.PI / 2) < 1e-6);
  assert.equal(buildCalls.filter((c) => c.kind === "balloon").length, 2, "one balloon + one gate");
  assert.equal(buildCalls.some((c) => c.kind === "balloon" && c.prop.isGate === true), true);
  assert.equal(buildCalls.filter((c) => c.kind === "well").length, 1);
  assert.equal(buildCalls.filter((c) => c.kind === "shop-live").length, 1);
  assert.equal(buildCalls.filter((c) => c.kind === "mailbox").length, 1);
  assert.equal(buildCalls.filter((c) => c.kind === "ferry").length, 1);

  // When collectible returns null, fallback to addGem still renders cleanly
  const fallbackCtx = makeContext({
    THREE,
    document: {
      hidden: false,
      createElement: () => ({ width: 128, height: 128, getContext: () => fakePaint })
    },
    matchMedia: () => ({ matches: true }),
    requestAnimationFrame: () => 0
  });
  await loadScripts(fallbackCtx, [
    "signal-runner-node/town-rules.js",
    "signal-runner-node/world-props/registry.js",
    "signal-runner-node/world-props/collectible.js",
    "signal-runner-node/world-scene.js"
  ]);
  const fallbackScene = fallbackCtx.CodeQuestWorldScene.create(canvas, {});
  fallbackScene.render(simState, mission, {});
}

// ---------------------------------------------------------------------------
// 6. Verify world-props/*.js count & index.html script inclusion
// ---------------------------------------------------------------------------
{
  const propFiles = (await readdir(new URL("signal-runner-node/world-props/", root)))
    .filter((f) => f.endsWith(".js") && f !== "registry.js");
  assert.ok(propFiles.length >= 34, `expected at least 34 world-props modules, found ${propFiles.length}`);

  const indexHtml = await read("signal-runner-node/index.html");
  assert.ok(indexHtml.indexOf("./town-rules.js") > indexHtml.indexOf("./structured-lessons.js"));
  assert.ok(indexHtml.indexOf("./town-actions/registry.js") > indexHtml.indexOf("./town-rules.js"));
  assert.ok(indexHtml.indexOf("./town-lessons/lesson-01.js") > indexHtml.indexOf("./parameter-lesson-ui.js"));
  assert.ok(indexHtml.indexOf("./town-lessons/lesson-48-ui.js") < indexHtml.indexOf("./app.js"));
  assert.ok(indexHtml.indexOf("./world-props/ice-cream-truck.js") < indexHtml.indexOf("./world-scene.js"));
}

console.log("framework: all town framework tests passed.");
