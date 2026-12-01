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

function makeNoopAdapter(revision) {
  const noop = () => {};
  return {
    revision,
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
}

// ---------------------------------------------------------------------------
// 1. structured-lessons.js: multi-version routing & backward compatibility
// ---------------------------------------------------------------------------
{
  const ctx = makeContext({ location: { search: "" } });
  await loadScripts(ctx, ["signal-runner-node/structured-lessons.js"]);
  const SL = ctx.CodeQuestStructuredLessons;

  assert.equal(typeof SL.register, "function");
  assert.equal(typeof SL.supersede, "function");
  assert.equal(typeof SL.registerVariant, "function");
  assert.equal(typeof SL.getVariant, "function");
  assert.equal(typeof SL.activeVersion, "function");
  assert.equal(typeof SL.get, "function");
  assert.equal(typeof SL.forRevision, "function");

  assert.equal(SL.activeVersion(), null);

  const v22L9 = makeNoopAdapter("2.2-09.1");
  const v18L1 = makeNoopAdapter("1.8-01.1");
  const v23L9 = makeNoopAdapter("2.3-09.1");
  SL.register(1, v18L1);
  SL.register(9, makeNoopAdapter("1.8-09.2"));
  SL.supersede(9, v22L9);
  SL.registerVariant("2.3", 9, v23L9);

  // Validation & duplicate guards
  assert.throws(() => SL.registerVariant("", 9, v23L9), /版本号/);
  assert.throws(() => SL.registerVariant("2.3", 0, v23L9), /编号无效/);
  assert.throws(() => SL.registerVariant("2.3", 49, v23L9), /编号无效/);
  assert.throws(() => SL.registerVariant("2.3", 11, { ...v23L9, mission: null }), /缺少/);
  assert.throws(() => SL.registerVariant("2.3", 9, makeNoopAdapter("2.3-09.dup")), /重复注册/);
  assert.equal(Object.isFrozen(v23L9), true);

  // Default (no ?ver=) stays 2.2
  assert.equal(SL.get(9).revision, "2.2-09.1");
  assert.equal(SL.get({ lessonNo: 9 }).revision, "2.2-09.1");
  assert.equal(SL.getVariant("2.3", 9).revision, "2.3-09.1");
  assert.equal(SL.getVariant("2.3", { lessonNo: 9 }).revision, "2.3-09.1");
  assert.equal(SL.getVariant("2.3", 1), null);

  // ?ver=2.3 routes lesson 9 to variant, keeps fallback for lesson 1
  ctx.location.search = "?lesson=course-09&ver=2.3";
  assert.equal(SL.activeVersion(), "2.3");
  assert.equal(SL.get(9).revision, "2.3-09.1");
  assert.equal(SL.get({ lessonNo: 9 }).revision, "2.3-09.1");
  assert.equal(SL.get(1).revision, "1.8-01.1");

  // Unregistered version & whitespace-only ver fall back cleanly
  ctx.location.search = "?ver=%202.3%20";
  assert.equal(SL.activeVersion(), "2.3");
  assert.equal(SL.get(9).revision, "2.3-09.1");
  ctx.location.search = "?ver=9.9";
  assert.equal(SL.get(9).revision, "2.2-09.1");
  ctx.location.search = "?ver=%20%20";
  assert.equal(SL.activeVersion(), null);
  assert.equal(SL.get(9).revision, "2.2-09.1");

  // forRevision searches both lessons and variants
  assert.equal(SL.forRevision("2.2-09.1").revision, "2.2-09.1");
  assert.equal(SL.forRevision("2.3-09.1").revision, "2.3-09.1");
  assert.equal(SL.forRevision("missing"), undefined);
}

// ---------------------------------------------------------------------------
// 2. app.js: storage isolation, cloud sync skip, version switch & static scan
// ---------------------------------------------------------------------------
{
  const appSource = await read("signal-runner-node/app.js");

  // Verify no .html/.js/.css literal references exist in JS files (verify-site-build guard)
  const jsFilesToScan = [
    "signal-runner-node/app.js",
    "signal-runner-node/structured-lessons.js",
    "signal-runner-node/python-runtime-core.js",
    "signal-runner-node/town-rules.js",
    "signal-runner-node/town-actions/build.js",
    "signal-runner-node/town-actions/farm.js",
    "signal-runner-node/world-scene.js",
    "signal-runner-node/world-props/collectible.js",
    "signal-runner-node/world-props/delivery-house.js",
    "signal-runner-node/world-props/farm-plot.js",
    "signal-runner-node/world-props/windmill.js",
    "signal-runner-node/world-props/canal.js",
    "signal-runner-node/world-props/bakery.js",
    "signal-runner-node/world-props/shop-live.js",
    "signal-runner-node/world-props/plank-bridge.js",
    "signal-runner-node/world-props/construction-site.js",
    "signal-runner-node/town-lessons-v23/lesson-01.js",
    "signal-runner-node/town-lessons-v23/lesson-01-ui.js",
    "signal-runner-node/town-lessons-v23/lesson-02.js",
    "signal-runner-node/town-lessons-v23/lesson-02-ui.js",
    "signal-runner-node/town-lessons-v23/lesson-03.js",
    "signal-runner-node/town-lessons-v23/lesson-03-ui.js",
    "signal-runner-node/town-lessons-v23/lesson-04.js",
    "signal-runner-node/town-lessons-v23/lesson-04-ui.js",
    "signal-runner-node/town-lessons-v23/lesson-05.js",
    "signal-runner-node/town-lessons-v23/lesson-05-ui.js",
    "signal-runner-node/town-lessons-v23/lesson-06.js",
    "signal-runner-node/town-lessons-v23/lesson-06-ui.js",
    "signal-runner-node/town-lessons-v23/lesson-07.js",
    "signal-runner-node/town-lessons-v23/lesson-07-ui.js",
    "signal-runner-node/town-lessons-v23/lesson-08.js",
    "signal-runner-node/town-lessons-v23/lesson-08-ui.js",
    "signal-runner-node/town-lessons-v23/lesson-09.js",
    "signal-runner-node/town-lessons-v23/lesson-09-ui.js",
    "signal-runner-node/town-lessons-v23/lesson-10.js",
    "signal-runner-node/town-lessons-v23/lesson-10-ui.js",
    "signal-runner-node/town-lessons-v23/lesson-11.js",
    "signal-runner-node/town-lessons-v23/lesson-11-ui.js",
    "signal-runner-node/town-lessons-v23/lesson-14.js",
    "signal-runner-node/town-lessons-v23/lesson-14-ui.js"
  ];
  for (const file of jsFilesToScan) {
    const src = await read(file);
    for (const match of src.matchAll(/(["'])([^"'\n]+)\1/g)) {
      const literal = match[2];
      const pattern = file === "signal-runner-node/app.js"
        ? /\.(?:css|html|js)(?:[?#].*)?$/i
        : /\.(?:css|html|js|png|webp|svg|jpg|jpeg|gif)(?:[?#].*)?$/i;
      assert.equal(
        pattern.test(literal),
        false,
        `${file} must not contain quoted asset-like literal: ${literal}`
      );
    }
  }

  for (const file of [
    "signal-runner-node/world-props/collectible.js",
    "signal-runner-node/world-props/delivery-house.js",
    "signal-runner-node/world-props/farm-plot.js",
    "signal-runner-node/town-lessons-v23/lesson-01.js",
    "signal-runner-node/town-lessons-v23/lesson-01-ui.js",
    "signal-runner-node/town-lessons-v23/lesson-02.js",
    "signal-runner-node/town-lessons-v23/lesson-02-ui.js",
    "signal-runner-node/town-lessons-v23/lesson-03.js",
    "signal-runner-node/town-lessons-v23/lesson-03-ui.js"
  ]) {
    const src = await read(file);
    assert.equal(/\bbeacon\b/i.test(src), false, `${file} must not mention beacon`);
  }

  function extractAppFunction(name) {
    const start = appSource.indexOf(`  function ${name}(`);
    assert.ok(start >= 0, `app.js function ${name} must exist`);
    const end = appSource.indexOf("\n  }", start) + 4;
    return appSource.slice(start, end);
  }

  function makeStorage(seed = {}) {
    const map = new Map(Object.entries(seed));
    return {
      getItem: (k) => (map.has(k) ? map.get(k) : null),
      setItem: (k, v) => map.set(k, String(v)),
      dump: () => Object.fromEntries(map.entries())
    };
  }

  function makeFakeElement(tagName = "div") {
    return {
      tagName: tagName.toUpperCase(),
      hidden: false,
      dataset: {},
      children: [],
      attrs: {},
      className: "",
      href: "",
      textContent: "",
      get childElementCount() { return this.children.length; },
      setAttribute(k, v) { this.attrs[k] = String(v); },
      replaceChildren(...nodes) { this.children = nodes; }
    };
  }

  const syncCalls = [];
  const switchEl = makeFakeElement("div");
  const store = makeStorage({
    "signalRunnerNode.early.v1.8.u1.core-v1.6-09": JSON.stringify({ version: 7, completed: true, hintLevel: 2 }),
    "signalRunnerNode.early.v1.7.u1.core-v1.6-11": JSON.stringify({ version: 7, completed: true })
  });
  const ctx = makeContext({
    location: { pathname: "/signal-runner-node/index.html".replace(".html", ""), search: "" },
    localStorage: store,
    authUser: { id: "u1" },
    isLocalPreview: false,
    accountEpoch: 1,
    earlyRevision: 0,
    earlyStorage: "",
    earlyDirty: new Set(),
    earlySyncTimer: null,
    earlyProfiles: new Map(),
    storageKey: "signalRunnerNode.progress",
    courseMissions: [
      { id: "course-09", lessonNo: 9, contentId: "core-v1.6-09" },
      { id: "course-11", lessonNo: 11, contentId: "core-v1.6-11" },
      { id: "course-01", lessonNo: 1, contentId: "core-v1.6-01" }
    ],
    early: {
      profile: (saved) => ({ version: 7, completed: false, hintLevel: 0, ...(saved || {}) }),
      mission: (base) => base
    },
    CodeQuestEvidence: { expose() {} },
    CodeQuestStructuredLessons: {
      getVariant: (ver, no) => (ver === "2.3" && no === 9 ? { revision: "2.3-09.1" } : null)
    },
    isCourseTrack: () => true,
    queueLessonSync: (id, status) => syncCalls.push({ id, status }),
    dom: { townVersionSwitch: switchEl },
    document: {
      querySelector: (sel) => (sel === "#townVersionSwitch" ? switchEl : null),
      createElement: (tag) => makeFakeElement(tag)
    }
  });
  // Restore realistic pathname containing dot-extension without a literal in source
  ctx.location.pathname = `/signal-runner-node/index.${"ht"}${"ml"}`;

  for (const fn of [
    "activeTownVer",
    "isIsolatedTownVer",
    "activeProgressStorageKey",
    "earlyStorageKey",
    "legacyEarlyStorageKey",
    "earlyProfile",
    "saveEarlyProfile",
    "renderTownVersionSwitch"
  ]) {
    vm.runInContext(extractAppFunction(fn), ctx);
  }

  // Default v2.2 behavior: reads v1.8/v1.7 keys, queues cloud sync
  assert.equal(ctx.activeTownVer(), null);
  assert.equal(ctx.earlyStorageKey("course-09"), "signalRunnerNode.early.v1.8.u1.core-v1.6-09");
  assert.equal(ctx.earlyProfile("course-09").completed, true);
  assert.equal(ctx.earlyProfile("course-11").completed, true, "v2.2 reads legacy v1.7 fallback");
  ctx.saveEarlyProfile("course-09", { sync: true });
  assert.equal(ctx.earlyDirty.has("course-09"), true);

  // Switch widget on lesson 9 (has 2.3 variant) vs lesson 1 (no 2.3 variant)
  ctx.renderTownVersionSwitch({ id: "course-09", lessonNo: 9 });
  assert.equal(switchEl.hidden, false);
  assert.equal(switchEl.children.length, 2);
  assert.equal(switchEl.children[0].className.includes("is-active"), true);
  assert.equal(switchEl.children[1].className.includes("is-active"), false);
  assert.ok(switchEl.children[1].href.includes("ver=2.3"));
  assert.ok(switchEl.children[1].href.includes("lesson=course-09"));
  assert.equal(switchEl.children[0].href.includes("ver="), false);

  ctx.renderTownVersionSwitch({ id: "course-01", lessonNo: 1 });
  assert.equal(switchEl.hidden, true);

  // Switch to ?ver=2.3: isolated storage keys, no legacy fallback, skips cloud sync
  ctx.location.search = "?ver=2.3&lesson=course-09";
  ctx.earlyProfiles = new Map();
  ctx.earlyDirty.clear();
  assert.equal(ctx.activeTownVer(), "2.3");
  assert.equal(ctx.earlyStorageKey("course-09"), "signalRunnerNode.early.v1.8.ver-2.3.u1.core-v1.6-09");
  assert.equal(ctx.earlyProfile("course-09").completed, false, "v2.3 must not read v2.2 progress");
  assert.equal(ctx.earlyProfile("course-11").completed, false, "v2.3 must not fallback to v1.7");
  ctx.saveEarlyProfile("course-09", { sync: true });
  assert.equal(ctx.earlyDirty.size, 0, "v2.3 must skip cloud sync");
  assert.equal(syncCalls.length, 0);
  assert.ok(store.getItem("signalRunnerNode.early.v1.8.ver-2.3.u1.core-v1.6-09"));

  ctx.renderTownVersionSwitch({ id: "course-09", lessonNo: 9 });
  assert.equal(switchEl.hidden, false);
  assert.equal(switchEl.children[0].className.includes("is-active"), false);
  assert.equal(switchEl.children[1].className.includes("is-active"), true);
}

// ---------------------------------------------------------------------------
// 3. town-rules.js & learning-evidence.js: diorama / zones / requireSupplyId / requireWaterGate
// ---------------------------------------------------------------------------
{
  const ctx = makeContext();
  await loadScripts(ctx, [
    "signal-runner-node/town-rules.js",
    "signal-runner-node/learning-evidence.js"
  ]);
  const Rules = ctx.CodeQuestTownRules;
  const Ev = ctx.CodeQuestEvidence;

  const validTown = {
    version: "2.3",
    diorama: true,
    zones: {
      "0,0": "farm",
      "1,0": "plaza",
      "2,0": "fort",
      "3,0": "workshop"
    },
    requireSupplyId: "SUP_WOOD",
    requireWaterGate: "G_WATER",
    sites: [{ id: "H1", at: { x: 1, y: 0 }, parts: [] }],
    plots: [{ id: "F1", at: { x: 0, y: 0 }, state: "empty", ripe: false }]
  };
  assert.equal(Rules.validate(validTown), true);

  assert.throws(() => Rules.validate({ diorama: "yes" }), /布尔/);
  assert.throws(() => Rules.validate({ zones: [] }), /对象/);
  assert.throws(() => Rules.validate({ zones: { "0,0": "lava" } }), /farm、plaza、fort 或 workshop/);
  assert.throws(() => Rules.validate({ requireSupplyId: "" }), /非空字符串/);
  assert.throws(() => Rules.validate({ requireSupplyId: 123 }), /非空字符串/);
  assert.throws(() => Rules.validate({ requireWaterGate: "  " }), /非空字符串/);

  const baseMission = {
    contentRevision: "2.3-09.1",
    grid: ["ggggg", "gSggg", "ggggg"],
    startOverride: { x: 1, y: 1 },
    startDir: "E",
    targetPositions: [],
    required: 0,
    energy: 30,
    town: {
      version: "2.3",
      sites: [{ id: "H1", at: { x: 2, y: 1 }, parts: [] }],
      plots: [{ id: "F1", at: { x: 3, y: 1 }, state: "empty", ripe: false }]
    }
  };
  const fpBase = Ev.fingerprint(baseMission);
  const fpSupply = Ev.fingerprint({
    ...baseMission,
    town: { ...baseMission.town, requireSupplyId: "SUP_WOOD" }
  });
  const fpSupplyOther = Ev.fingerprint({
    ...baseMission,
    town: { ...baseMission.town, requireSupplyId: "SUP_STONE" }
  });
  const fpWater = Ev.fingerprint({
    ...baseMission,
    town: { ...baseMission.town, requireWaterGate: "G_WATER" }
  });
  assert.notEqual(fpSupply, fpBase);
  assert.notEqual(fpSupplyOther, fpSupply);
  assert.notEqual(fpWater, fpBase);

  // Diorama & zones are visual presentation metadata and must not alter semantic fingerprint
  const fpVisualOnly = Ev.fingerprint({
    ...baseMission,
    town: { ...baseMission.town, diorama: true, zones: { "1,1": "workshop" } }
  });
  assert.equal(fpVisualOnly, fpBase);

  // Stationary balloon support in town-rules.js (validate, initialState, advanceTick)
  assert.throws(
    () => Rules.validate({ balloons: [{ id: "B_bad", path: [{ x: 1, y: 1 }], stationary: "yes" }] }),
    /stationary 必须是布尔值/
  );
  assert.throws(
    () => Rules.validate({ balloons: [{ id: "B_bad2", path: [{ x: 1, y: 1 }], stationary: 1 }] }),
    /stationary 必须是布尔值/
  );

  const balloonTown = {
    version: "2.3",
    gate: { at: { x: 2, y: 1 }, hp: 3 },
    balloons: [
      { id: "B_1pt", path: [{ x: 4, y: 1 }], spawnTick: 0 },
      { id: "B_flag", path: [{ x: 2, y: 1 }, { x: 1, y: 1 }], stationary: true, spawnTick: 0 },
      { id: "B_delayed", path: [{ x: 5, y: 1 }], stationary: true, spawnTick: 2 },
      { id: "B_move", path: [{ x: 3, y: 1 }, { x: 2, y: 1 }], stationary: false, spawnTick: 0 }
    ]
  };
  assert.equal(Rules.validate(balloonTown), true);

  const simBalloonState = { town: Rules.initialState(balloonTown) };
  assert.equal(simBalloonState.town.balloons[0].stationary, true, "1-point path implies stationary: true");
  assert.equal(simBalloonState.town.balloons[1].stationary, true, "explicit stationary: true preserved");
  assert.equal(simBalloonState.town.balloons[2].stationary, true);
  assert.equal(simBalloonState.town.balloons[2].status, "pending");
  assert.equal(simBalloonState.town.balloons[3].stationary, false, "2-point moving balloon keeps stationary: false");

  for (let tick = 1; tick <= 5; tick += 1) {
    Rules.advanceTick(simBalloonState, tick);
    assert.equal(simBalloonState.town.balloons[0].status, "active", `B_1pt active at tick ${tick}`);
    assert.equal(simBalloonState.town.balloons[0].stepIndex, 0);
    assert.deepEqual(plain(simBalloonState.town.balloons[0].at), { x: 4, y: 1 });
    assert.equal(simBalloonState.town.balloons[1].status, "active", `B_flag active at tick ${tick}`);
    assert.equal(simBalloonState.town.balloons[1].stepIndex, 0);
    assert.deepEqual(plain(simBalloonState.town.balloons[1].at), { x: 2, y: 1 });
    if (tick >= 2) {
      assert.equal(simBalloonState.town.balloons[2].status, "active", `B_delayed stays active at tick ${tick}`);
      assert.equal(simBalloonState.town.balloons[2].stepIndex, 0);
      assert.deepEqual(plain(simBalloonState.town.balloons[2].at), { x: 5, y: 1 });
    }
  }
  assert.equal(simBalloonState.town.balloons[3].status, "reached-gate", "moving balloon still reaches gate");
  assert.equal(simBalloonState.town.gate.hp, 2, "only B_move hits gate; stationary B_flag on gate tile never damages gate");
}

// ---------------------------------------------------------------------------
// 4. build.js (requireSupplyId) & farm.js (requireWaterGate) runtime behavior
// ---------------------------------------------------------------------------
{
  const ctx = makeContext();
  await loadScripts(ctx, [
    "signal-runner-node/vendor/skulpt-1.2.0.min.js",
    "signal-runner-node/world-rules.js",
    "signal-runner-node/town-rules.js",
    "signal-runner-node/town-actions/registry.js",
    "signal-runner-node/town-actions/build.js",
    "signal-runner-node/town-actions/farm.js",
    "signal-runner-node/python-runtime-core.js"
  ]);
  const Actions = ctx.CodeQuestTownActions;
  const Runtime = ctx.CodeQuestPythonRuntime;

  // Zero-regression: no extra action names registered
  assert.deepEqual(plain(Actions.list()).sort(), ["build", "harvest", "is_ripe", "plant"]);

  const grid = [
    "gggggg",
    "gSgggg",
    "gggggg"
  ];

  // 4a. requireSupplyId check: no-site before no-wood; no-wood fails until activate_supply() runs
  {
    const rt = Runtime.create({
      Sk: ctx.Sk,
      initialEnergy: 30,
      allowedFunctions: new Set(["move", "turn_left", "turn_right", "build", "activate_supply"]),
      world: {
        grid,
        start: { x: 1, y: 1 },
        startDir: "E",
        required: 0,
        terrain: {
          version: "1.8",
          heights: {},
          stairs: [],
          portals: [],
          switches: [],
          gates: [],
          supplies: [{ id: "SUP_WOOD", at: { x: 2, y: 1 }, amount: 10 }]
        }
      },
      town: {
        version: "2.3",
        requireSupplyId: "SUP_WOOD",
        sites: [{ id: "H1", at: { x: 4, y: 1 }, parts: [] }]
      }
    });

    // Not facing site -> no-site
    let errNoSite = null;
    try {
      await rt.compile('build("wall")');
    } catch (err) {
      errNoSite = err;
    }
    assert.ok(errNoSite);
    assert.equal(errNoSite.partialEvents.at(-1).failure, "no-site");

    // Facing site without supply -> no-wood at tick 2 (after 2 moves)
    let errNoWood = null;
    try {
      await rt.compile('move()\nmove()\nbuild("wall")\nbuild("roof")');
    } catch (err) {
      errNoWood = err;
    }
    assert.ok(errNoWood);
    assert.match(Runtime.friendlyErrorMessage(errNoWood), /activate_supply\(\)/);
    assert.equal(errNoWood.partialState.ticks, 2);
    assert.deepEqual(plain(errNoWood.partialState.town.lastFailure), {
      action: "build",
      failure: "no-wood",
      siteId: "H1",
      part: "wall",
      at: { x: 4, y: 1 }
    });
    assert.equal(errNoWood.partialEvents.at(-1).failure, "no-wood");
    assert.deepEqual(plain(errNoWood.partialState.town.sites[0].parts), []);

    // Collect wood at (2,1) first -> build succeeds and clears lastFailure
    const okRes = await rt.compile([
      "move()",
      "activate_supply()",
      "move()",
      'build("wall")',
      'build("roof")',
      'build("door")'
    ].join("\n"));
    assert.equal(okRes.finalState.ticks, 6);
    assert.deepEqual(plain(okRes.finalState.town.sites[0].parts), ["wall", "roof", "door"]);
    assert.equal(okRes.finalState.town.lastFailure, null);
  }

  // 4b. requireWaterGate check: no-plot before dry-plot; dry-plot turns wasted until activate_switch()
  {
    const rt = Runtime.create({
      Sk: ctx.Sk,
      initialEnergy: 30,
      allowedFunctions: new Set(["move", "plant", "activate_switch"]),
      world: {
        grid,
        start: { x: 1, y: 1 },
        startDir: "E",
        required: 0,
        terrain: {
          version: "1.8",
          heights: {},
          stairs: [],
          portals: [],
          switches: [{ id: "SW_WATER", at: { x: 2, y: 1 } }],
          gates: [{ id: "G_WATER", at: { x: 4, y: 2 }, switchId: "SW_WATER" }]
        }
      },
      town: {
        version: "2.3",
        requireWaterGate: "G_WATER",
        plots: [{ id: "F1", at: { x: 3, y: 1 }, state: "empty", ripe: false }]
      }
    });

    // Off-plot -> no-plot
    let errNoPlot = null;
    try {
      await rt.compile("plant()");
    } catch (err) {
      errNoPlot = err;
    }
    assert.ok(errNoPlot);
    assert.equal(errNoPlot.partialEvents.at(-1).failure, "no-plot");

    // On-plot with water gate closed -> dry-plot, plot becomes wasted, stops execution
    let errDry = null;
    try {
      await rt.compile("move()\nmove()\nplant()\nmove()");
    } catch (err) {
      errDry = err;
    }
    assert.ok(errDry);
    assert.match(Runtime.friendlyErrorMessage(errDry), /activate_switch\(\)/);
    assert.equal(errDry.partialState.ticks, 2);
    assert.equal(errDry.partialState.town.plots[0].state, "wasted");
    const dryEvt = errDry.partialEvents.at(-1);
    assert.equal(dryEvt.type, "town-plant");
    assert.equal(dryEvt.failure, "dry-plot");
    assert.deepEqual(plain(dryEvt.town), {
      plotId: "F1",
      at: { x: 3, y: 1 },
      before: "empty",
      after: "wasted"
    });

    // Activate switch at (2,1) then move to (3,1) and plant -> seeded
    const okRes = await rt.compile("move()\nactivate_switch()\nmove()\nplant()");
    assert.equal(okRes.finalState.ticks, 4);
    assert.equal(okRes.finalState.gates.G_WATER, true);
    assert.equal(okRes.finalState.town.plots[0].state, "seeded");
  }

  // 4c. Sk.builtins.collect collectibleKind wording adaptation & zero-regression
  {
    const collectGrid = [
      "gggggg",
      "gSgBBg",
      "gggggg"
    ];
    const makeCollectRt = (townConfig) => Runtime.create({
      Sk: ctx.Sk,
      initialEnergy: 20,
      allowedFunctions: new Set(["move", "collect"]),
      world: {
        grid: collectGrid,
        start: { x: 1, y: 1 },
        startDir: "E",
        required: 2,
        targetPositions: [{ x: 3, y: 1 }, { x: 4, y: 1 }]
      },
      ...(townConfig ? { town: townConfig } : {})
    });

    const runExpectFail = async (rt, code) => {
      let caught = null;
      try {
        await rt.compile(code);
      } catch (err) {
        caught = err;
      }
      assert.ok(caught, `expected runtime error for:\n${code}`);
      return caught;
    };

    // Default (no collectibleKind) keeps gem wording 100% unchanged
    const gemRt = makeCollectRt(null);
    const gemOk = await gemRt.compile("move()\nmove()\ncollect()\nmove()\ncollect()");
    const gemEvt = gemOk.events.find((e) => e.type === "collect");
    assert.equal(gemEvt.message, "第 3 行 collect()：已采集 1 / 2 座宝石。");

    const gemEmpty = await runExpectFail(gemRt, "collect()");
    assert.equal(Runtime.friendlyErrorMessage(gemEmpty), "当前位置没有可以采集的宝石。");
    assert.equal(gemEmpty.partialEvents.at(-1).type, "action-fail");
    assert.equal(gemEmpty.partialEvents.at(-1).failureKind, "empty-collect");

    const gemDup = await runExpectFail(gemRt, "move()\nmove()\ncollect()\ncollect()");
    assert.equal(Runtime.friendlyErrorMessage(gemDup), "这座宝石已经采集过了。");
    assert.equal(gemDup.partialEvents.at(-1).failureKind, "duplicate-collect");

    // Non-world default fallback stays gem
    const nonWorldGemRt = Runtime.create({
      Sk: ctx.Sk,
      initialEnergy: 10,
      beaconPosition: 1,
      allowedFunctions: new Set(["move", "collect"])
    });
    const nonWorldOk = await nonWorldGemRt.compile("move()\ncollect()");
    assert.equal(nonWorldOk.events.find((e) => e.type === "collect").message, "第 2 行 collect()：宝石采集完成。");
    const nonWorldEmpty = await runExpectFail(nonWorldGemRt, "collect()");
    assert.equal(Runtime.friendlyErrorMessage(nonWorldEmpty), "当前位置没有可以采集的宝石。");

    // Unknown collectibleKind falls back to default gem wording
    const unknownKindRt = makeCollectRt({ version: "2.3", collectibleKind: "gem" });
    const unknownOk = await unknownKindRt.compile("move()\nmove()\ncollect()");
    assert.equal(unknownOk.events.find((e) => e.type === "collect").message, "第 3 行 collect()：已采集 1 / 2 座宝石。");

    // wood / seed / bread / letter swap nouns & verbs while preserving event type & failureKind
    const kindExpectations = [
      {
        kind: "wood",
        successMsg: "第 3 行 collect()：已拾取 1 / 2 块木材。",
        emptyMsg: "当前位置没有可以拾取的木材。",
        dupMsg: "这块木材已经拾取过了。"
      },
      {
        kind: "seed",
        successMsg: "第 3 行 collect()：已拾取 1 / 2 袋种子。",
        emptyMsg: "当前位置没有可以拾取的种子。",
        dupMsg: "这袋种子已经拾取过了。"
      },
      {
        kind: "bread",
        successMsg: "第 3 行 collect()：已拾取 1 / 2 份面包。",
        emptyMsg: "当前位置没有可以拾取的面包。",
        dupMsg: "这份面包已经拾取过了。"
      },
      {
        kind: "letter",
        successMsg: "第 3 行 collect()：已拾取 1 / 2 封信件。",
        emptyMsg: "当前位置没有可以拾取的信件。",
        dupMsg: "这封信件已经拾取过了。"
      }
    ];
    for (const spec of kindExpectations) {
      const rt = makeCollectRt({ version: "2.3", collectibleKind: spec.kind });
      const ok = await rt.compile("move()\nmove()\ncollect()");
      const collectEvt = ok.events.find((e) => e.type === "collect");
      assert.ok(collectEvt, `${spec.kind}: collect event must exist`);
      assert.equal(collectEvt.message, spec.successMsg);

      const emptyErr = await runExpectFail(rt, "collect()");
      assert.equal(Runtime.friendlyErrorMessage(emptyErr), spec.emptyMsg);
      assert.equal(emptyErr.partialEvents.at(-1).type, "action-fail");
      assert.equal(emptyErr.partialEvents.at(-1).failureKind, "empty-collect");

      const dupErr = await runExpectFail(rt, "move()\nmove()\ncollect()\ncollect()");
      assert.equal(Runtime.friendlyErrorMessage(dupErr), spec.dupMsg);
      assert.equal(dupErr.partialEvents.at(-1).type, "action-fail");
      assert.equal(dupErr.partialEvents.at(-1).failureKind, "duplicate-collect");
    }
  }

  // 4d. Sk.builtins.upload collectibleKind wording adaptation & zero-regression
  {
    const uploadGrid = [
      "ggggggg",
      "gSgBBRg",
      "ggggggg"
    ];
    const makeUploadRt = (townConfig) => Runtime.create({
      Sk: ctx.Sk,
      initialEnergy: 20,
      allowedFunctions: new Set(["move", "collect", "upload"]),
      world: {
        grid: uploadGrid,
        start: { x: 1, y: 1 },
        startDir: "E",
        required: 2,
        targetPositions: [{ x: 3, y: 1 }, { x: 4, y: 1 }]
      },
      ...(townConfig ? { town: townConfig } : {})
    });
    const runUploadFail = async (rt, code) => {
      let caught = null;
      try {
        await rt.compile(code);
      } catch (err) {
        caught = err;
      }
      assert.ok(caught, `expected runtime error for:\n${code}`);
      return caught;
    };

    // Bread collectibleKind uses market stall / bread wording
    const breadRt = makeUploadRt({ version: "2.3", collectibleKind: "bread" });
    const awayBreadErr = await runUploadFail(breadRt, "upload()");
    assert.equal(Runtime.friendlyErrorMessage(awayBreadErr), "上架失败：Nova 还没有到达商铺货台。");
    assert.equal(awayBreadErr.partialEvents.at(-1).type, "action-fail");
    assert.equal(awayBreadErr.partialEvents.at(-1).failureKind, "upload-away-from-relay");

    const missingBreadErr = await runUploadFail(breadRt, "move()\nmove()\ncollect()\nmove()\nmove()\nupload()");
    assert.equal(Runtime.friendlyErrorMessage(missingBreadErr), "上架失败：还差 1 份面包。");
    assert.equal(missingBreadErr.partialEvents.at(-1).type, "action-fail");
    assert.equal(missingBreadErr.partialEvents.at(-1).failureKind, "missing-beacons");

    const okBread = await breadRt.compile([
      "move()",
      "move()",
      "collect()",
      "move()",
      "collect()",
      "move()",
      "upload()"
    ].join("\n"));
    assert.equal(okBread.finalState.uploaded, true);
    const breadUploadEvt = okBread.events.find((e) => e.type === "upload");
    assert.equal(breadUploadEvt.message, "第 7 行 upload()：面包已全部上架，商铺开张完成。");

    // Default (no collectibleKind) keeps relay/gem wording verbatim
    const gemRt = makeUploadRt(null);
    const awayGemErr = await runUploadFail(gemRt, "upload()");
    assert.equal(Runtime.friendlyErrorMessage(awayGemErr), "上传失败：Nova 还没有到达中继站。");
    assert.equal(awayGemErr.partialEvents.at(-1).failureKind, "upload-away-from-relay");

    const missingGemErr = await runUploadFail(gemRt, "move()\nmove()\ncollect()\nmove()\nmove()\nupload()");
    assert.equal(Runtime.friendlyErrorMessage(missingGemErr), "上传失败：还需要 1 座宝石。");
    assert.equal(missingGemErr.partialEvents.at(-1).failureKind, "missing-beacons");

    const okGem = await gemRt.compile([
      "move()",
      "move()",
      "collect()",
      "move()",
      "collect()",
      "move()",
      "upload()"
    ].join("\n"));
    assert.equal(okGem.finalState.uploaded, true);
    const gemUploadEvt = okGem.events.find((e) => e.type === "upload");
    assert.equal(gemUploadEvt.message, "第 7 行 upload()：任务数据上传完成。");
  }

  // 4e. Stationary balloons survive multi-tick wait() in Skulpt and pop cleanly on aim() + fire()
  {
    const cannonCtx = makeContext();
    await loadScripts(cannonCtx, [
      "signal-runner-node/vendor/skulpt-1.2.0.min.js",
      "signal-runner-node/world-rules.js",
      "signal-runner-node/town-rules.js",
      "signal-runner-node/town-actions/registry.js",
      "signal-runner-node/town-actions/cannon.js",
      "signal-runner-node/python-runtime-core.js"
    ]);
    const CannonRuntime = cannonCtx.CodeQuestPythonRuntime;
    const rt = CannonRuntime.create({
      Sk: cannonCtx.Sk,
      initialEnergy: 30,
      allowedFunctions: new Set(["wait", "aim", "fire"]),
      world: {
        grid: ["gggggggg", "gSgggggg", "gggggggg", "gggggggg"],
        start: { x: 1, y: 1 },
        startDir: "E",
        required: 0
      },
      town: {
        version: "2.3",
        cannons: [{ id: "C1", at: { x: 1, y: 1 }, facing: "E", range: 4, ammo: 2 }],
        balloons: [
          { id: "B_stat1", path: [{ x: 4, y: 1 }], spawnTick: 0 },
          { id: "B_stat2", path: [{ x: 3, y: 2 }, { x: 4, y: 2 }], stationary: true, spawnTick: 0 },
          { id: "B_move", path: [{ x: 5, y: 1 }, { x: 4, y: 1 }, { x: 3, y: 1 }], spawnTick: 0 }
        ],
        gate: { at: { x: 3, y: 1 }, hp: 2 }
      }
    });

    const res = await rt.compile([
      "wait()",
      "wait()",
      "wait()",
      "wait()",
      "wait()",
      "aim(4, 1)",
      "fire()",
      "aim(3, 2)",
      "fire()"
    ].join("\n"));

    assert.equal(res.finalState.ticks, 9);
    assert.equal(res.finalState.town.poppedCount, 2);
    assert.equal(res.finalState.town.balloons[0].status, "popped");
    assert.equal(res.finalState.town.balloons[1].status, "popped");
    assert.equal(res.finalState.town.balloons[2].status, "reached-gate");
    assert.equal(res.finalState.town.gate.hp, 1);
  }
}

// ---------------------------------------------------------------------------
// 5. world-scene.js diorama mode & 6 new/extended 3D props
// ---------------------------------------------------------------------------
{
  const stats = { materialsCreated: 0, geometriesCreated: 0 };
  const ambientCallbacks = [];
  let lastCameraPos = null;
  let lastLookAt = null;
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
    traverse(fn) {
      fn(this);
      this.children.forEach((c) => c.traverse?.(fn));
    }
  }
  class MockGeo {
    constructor(kind = "Mock") {
      stats.geometriesCreated += 1;
      this.kind = kind;
      this.attributes = {};
    }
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
    constructor(opts = {}) {
      stats.materialsCreated += 1;
      this.opts = opts;
      this.color = opts.color;
    }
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
      constructor(geo, mat) {
        super();
        this.isMesh = true;
        this.geometry = geo;
        this.material = mat;
      }
    },
    Sprite: class extends MockNode {
      constructor(mat) { super(); this.isSprite = true; this.material = mat; }
    },
    Fog: class {},
    PerspectiveCamera: class extends MockNode {
      constructor() { super(); this.matrixWorld = {}; this.aspect = 1.5; }
      updateMatrixWorld() {}
      updateProjectionMatrix() {}
      lookAt(x, y, z) {
        lastCameraPos = { x: this.position.x, y: this.position.y, z: this.position.z };
        lastLookAt = { x, y, z };
      }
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
    ExtrudeGeometry: class extends MockGeo { constructor() { super("Extrude"); } },
    CylinderGeometry: class extends MockGeo { constructor() { super("Cylinder"); } },
    CircleGeometry: class extends MockGeo { constructor() { super("Circle"); } },
    SphereGeometry: class extends MockGeo { constructor() { super("Sphere"); } },
    IcosahedronGeometry: class extends MockGeo { constructor() { super("Icosahedron"); } },
    DodecahedronGeometry: class extends MockGeo { constructor() { super("Dodecahedron"); } },
    ConeGeometry: class extends MockGeo { constructor() { super("Cone"); } },
    OctahedronGeometry: class extends MockGeo { constructor() { super("Octahedron"); } },
    TorusGeometry: class extends MockGeo { constructor() { super("Torus"); } },
    BoxGeometry: class extends MockGeo { constructor() { super("Box"); } },
    PlaneGeometry: class extends MockGeo { constructor() { super("Plane"); } },
    BufferGeometry: class extends MockGeo { constructor() { super("Buffer"); } },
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
    location: { search: "?debug3d=1" },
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
    "signal-runner-node/world-props/town.js",
    "signal-runner-node/world-props/collectible.js",
    "signal-runner-node/world-props/delivery-house.js",
    "signal-runner-node/world-props/farm-plot.js",
    "signal-runner-node/world-props/windmill.js",
    "signal-runner-node/world-props/canal.js",
    "signal-runner-node/world-props/bakery.js",
    "signal-runner-node/world-props/shop-live.js",
    "signal-runner-node/world-props/plank-bridge.js",
    "signal-runner-node/world-props/construction-site.js",
    "signal-runner-node/world-scene.js"
  ]);

  const Props = ctx.CodeQuestWorldProps;
  for (const kind of [
    "collectible",
    "delivery-house",
    "farm-plot",
    "windmill",
    "canal",
    "bakery",
    "blacksmith",
    "shop-live",
    "plank-bridge",
    "construction-site"
  ]) {
    assert.ok(Props.kinds().includes(kind), `${kind} must be registered`);
  }

  const propCtx = {
    THREE,
    geometry: {
      box: new THREE.BoxGeometry(),
      cylinder: new THREE.CylinderGeometry(),
      roof: new THREE.ExtrudeGeometry(),
      gem: new THREE.OctahedronGeometry()
    },
    materials: {
      stone: new THREE.MeshStandardMaterial(),
      stoneDark: new THREE.MeshStandardMaterial(),
      wallCream: new THREE.MeshStandardMaterial(),
      roofOrange: new THREE.MeshStandardMaterial(),
      roofBlue: new THREE.MeshStandardMaterial(),
      wood: new THREE.MeshStandardMaterial(),
      woodDark: new THREE.MeshStandardMaterial(),
      gold: new THREE.MeshStandardMaterial()
    },
    part(group, geo, material, scale, position, rotation = [0, 0, 0], shadow = true) {
      const m = new THREE.Mesh(geo, material);
      m.scale.set(...scale);
      m.position.set(...position);
      m.rotation.set(...rotation);
      m.castShadow = shadow;
      m.receiveShadow = true;
      group.add(m);
      return m;
    },
    addAmbient(object, update) {
      const base = { x: object.position.x, y: object.position.y, z: object.position.z, ry: object.rotation.y };
      ambientCallbacks.push({ object, update: (t) => update(object, base, t) });
    }
  };

  // Warm up each prop once, then check zero allocations on subsequent builds
  Props.build("windmill", propCtx, { plots: [{ state: "empty" }] }, {});
  Props.build("canal", propCtx, { axis: "x", gateId: "G1" }, { liveState: { gates: { G1: false } } });
  Props.build("bakery", propCtx, {}, {});
  Props.build("blacksmith", propCtx, {}, {});
  Props.build("shop-live", propCtx, { stocked: false }, {});
  Props.build("plank-bridge", propCtx, { axis: "x" }, {});
  Props.build("construction-site", propCtx, { site: { id: "S1", parts: ["wall", "roof", "door"], theme: "bakery" } }, {});
  Props.build("collectible", propCtx, { collectibleKind: "wood", collected: false }, {});
  Props.build("delivery-house", propCtx, { progressive: true, roofColor: "blue" }, {});
  Props.build("farm-plot", propCtx, { unlockAt: 1 }, {});

  const matsAfterWarm = stats.materialsCreated;
  const geosAfterWarm = stats.geometriesCreated;

  // Test windmill slow vs fast spin (plots, spinOnComplete, and goalPad + requiredCollected)
  ambientCallbacks.length = 0;
  const wmSlow = Props.build("windmill", propCtx, { plots: [{ state: "empty" }] }, {});
  const slowRotor = wmSlow.children.find((c) => c.userData?.role === "windmill-rotor");
  assert.equal(wmSlow.userData.fastSpin, false);
  assert.equal(ambientCallbacks.length, 1);
  ambientCallbacks[0].update(1.0);
  const slowRotAt1 = Math.abs(slowRotor.rotation.z);

  ambientCallbacks.length = 0;
  const wmFast = Props.build("windmill", propCtx, {
    plots: [{ state: "seeded" }, { state: "harvested" }]
  }, {});
  const fastRotor = wmFast.children.find((c) => c.userData?.role === "windmill-rotor");
  assert.equal(wmFast.userData.fastSpin, true);
  assert.equal(ambientCallbacks.length, 1);
  ambientCallbacks[0].update(1.0);
  const fastRotAt1 = Math.abs(fastRotor.rotation.z);
  assert.ok(fastRotAt1 > slowRotAt1 * 2, "windmill rotates significantly faster when all plots worked");

  const wmCompleteOff = Props.build("windmill", propCtx, { spinOnComplete: true }, { simState: { completed: false } });
  const wmCompleteOn = Props.build("windmill", propCtx, { spinOnComplete: true }, { simState: { completed: true } });
  assert.equal(wmCompleteOff.userData.fastSpin, false);
  assert.equal(wmCompleteOn.userData.fastSpin, true);

  const wmGoalNeedMore = Props.build(
    "windmill",
    propCtx,
    { goalPad: { x: 4, y: 2 }, requiredCollected: 2 },
    { liveState: { x: 4, y: 2, collectedKeys: ["1,1"] } }
  );
  const wmGoalNotAtPad = Props.build(
    "windmill",
    propCtx,
    { goalPad: { x: 4, y: 2 }, requiredCollected: 2 },
    { liveState: { x: 3, y: 2, collectedKeys: ["1,1", "2,1"] } }
  );
  const wmGoalReady = Props.build(
    "windmill",
    propCtx,
    { goalPad: { x: 4, y: 2 }, requiredCollected: 2 },
    { liveState: { x: 4, y: 2, collectedKeys: ["1,1", "2,1"] } }
  );
  assert.equal(wmGoalNeedMore.userData.fastSpin, false);
  assert.equal(wmGoalNotAtPad.userData.fastSpin, false);
  assert.equal(wmGoalReady.userData.fastSpin, true);

  // Test canal dry vs flowing + axis z + optional flowDir (N/E/S/W)
  ambientCallbacks.length = 0;
  const canalDry = Props.build("canal", propCtx, { gateId: "G_WATER" }, {
    liveState: { gates: { G_WATER: false } }
  });
  assert.equal(canalDry.userData.canalFlowing, false);
  assert.equal(canalDry.userData.flowDir, null);
  assert.equal(ambientCallbacks.length, 0);

  const canalFlow = Props.build("canal", propCtx, { axis: "z" }, {
    liveState: {
      town: { requireWaterGate: "G_WATER" },
      gates: { G_WATER: true }
    }
  });
  assert.equal(canalFlow.userData.canalFlowing, true);
  assert.equal(canalFlow.userData.flowDir, null);
  assert.ok(Math.abs(canalFlow.children[0].rotation.y - Math.PI / 2) < 1e-6);
  assert.ok(ambientCallbacks.length >= 2, "flowing canal animates water ripples");
  const ripple0 = ambientCallbacks[0].object;
  const xBefore = ripple0.position.x;
  ambientCallbacks[0].update(0.7);
  assert.notEqual(ripple0.position.x, xBefore);

  // Test canal flowDir across all 4 directions, dry vs flowing arrow marker, and facing/axis precedence
  const countCanalMeshes = (node) => {
    let n = 0;
    node.traverse((c) => { if (c.isMesh) n += 1; });
    return n;
  };
  const dryBaseCount = countCanalMeshes(canalDry);
  const flowBaseCount = countCanalMeshes(canalFlow);
  for (const [dir, expectedYaw] of [
    ["E", 0],
    ["S", -Math.PI / 2],
    ["W", Math.PI],
    ["N", Math.PI / 2]
  ]) {
    ambientCallbacks.length = 0;
    const dryDir = Props.build("canal", propCtx, { gateId: "G_WATER", flowDir: dir }, {
      liveState: { gates: { G_WATER: false } }
    });
    assert.equal(dryDir.userData.flowDir, dir);
    assert.equal(dryDir.userData.canalFlowing, false);
    assert.ok(Math.abs(dryDir.children[0].rotation.y - expectedYaw) < 1e-6, `dry canal flowDir=${dir} yaw`);
    assert.equal(ambientCallbacks.length, 0, `dry canal flowDir=${dir} must not register ambient`);
    assert.ok(countCanalMeshes(dryDir) > dryBaseCount, `dry canal flowDir=${dir} adds direction arrow`);

    const flowDirObj = Props.build("canal", propCtx, { gateId: "G_WATER", flowDir: dir }, {
      liveState: { gates: { G_WATER: true } }
    });
    assert.equal(flowDirObj.userData.flowDir, dir);
    assert.equal(flowDirObj.userData.canalFlowing, true);
    assert.ok(Math.abs(flowDirObj.children[0].rotation.y - expectedYaw) < 1e-6, `flowing canal flowDir=${dir} yaw`);
    assert.ok(ambientCallbacks.length >= 2, `flowing canal flowDir=${dir} animates ripples`);
    assert.ok(countCanalMeshes(flowDirObj) > flowBaseCount, `flowing canal flowDir=${dir} adds direction arrow`);
  }
  const canalExplicitFacing = Props.build("canal", propCtx, { facing: "S", flowDir: "S" }, {});
  assert.equal(canalExplicitFacing.children[0].rotation.y, 0, "explicit facing leaves channel local rotation at 0");
  const canalExplicitAxis = Props.build("canal", propCtx, { axis: "z", flowDir: "N" }, {});
  assert.ok(Math.abs(canalExplicitAxis.children[0].rotation.y - Math.PI / 2) < 1e-6);

  // Test bakery & blacksmith + plank-bridge
  ambientCallbacks.length = 0;
  const bakery = Props.build("bakery", propCtx, {}, {});
  assert.equal(bakery.userData.kind, "bakery");
  assert.ok(ambientCallbacks.length >= 2, "bakery smoke animates");

  ambientCallbacks.length = 0;
  const blacksmith = Props.build("blacksmith", propCtx, {}, {});
  assert.equal(blacksmith.userData.kind, "blacksmith");
  assert.ok(ambientCallbacks.length >= 3, "blacksmith forge fire & smoke animate");

  const bridgeX = Props.build("plank-bridge", propCtx, { axis: "x" }, {});
  const bridgeZ = Props.build("plank-bridge", propCtx, { axis: "z" }, {});
  assert.equal(bridgeX.userData.kind, "plank-bridge");
  assert.ok(Math.abs(bridgeZ.children[0].rotation.y - Math.PI / 2) < 1e-6);

  // Test construction-site unthemed vs bakery / stall / cottage themes
  const countMeshes = (node) => {
    let n = 0;
    node.traverse((c) => { if (c.isMesh) n += 1; });
    return n;
  };
  const siteBase = Props.build("construction-site", propCtx, {
    site: { id: "H0", parts: ["wall", "roof", "door"] }
  }, {});
  const siteBakery = Props.build("construction-site", propCtx, {
    site: { id: "H1", parts: ["wall", "roof", "door"], theme: "bakery" }
  }, {});
  const siteStall = Props.build("construction-site", propCtx, {
    site: { id: "H2", parts: ["wall", "roof", "door"], theme: "stall" }
  }, {});
  const siteCottage = Props.build("construction-site", propCtx, {
    site: { id: "H3", parts: ["wall", "roof", "door"], theme: "cottage" }
  }, {});
  assert.equal(siteBase.userData.theme, undefined);
  assert.equal(siteBakery.userData.theme, "bakery");
  assert.equal(siteStall.userData.theme, "stall");
  assert.equal(siteCottage.userData.theme, "cottage");
  assert.ok(countMeshes(siteBakery) > countMeshes(siteBase));
  assert.ok(countMeshes(siteStall) > countMeshes(siteBase));
  assert.ok(countMeshes(siteCottage) > countMeshes(siteBase));

  const checkBounds = (rootGroup, label) => {
    const visit = (node, ox = 0, oy = 0, oz = 0) => {
      const lx = ox + (node === rootGroup ? 0 : node.position.x);
      const ly = oy + (node === rootGroup ? 0 : node.position.y);
      const lz = oz + (node === rootGroup ? 0 : node.position.z);
      if (node.isMesh) {
        assert.ok(Math.abs(lx) <= 0.36, `${label}: x=${lx} exceeds tile bounds`);
        assert.ok(Math.abs(lz) <= 0.36, `${label}: z=${lz} exceeds tile bounds`);
        assert.ok(ly < 0.72, `${label}: y=${ly} risks occluding world label`);
      }
      for (const child of node.children || []) visit(child, lx, ly, lz);
    };
    visit(rootGroup);
  };
  checkBounds(siteBakery, "siteBakery");
  checkBounds(siteStall, "siteStall");
  checkBounds(siteCottage, "siteCottage");

  // Test collectible (wood, seed, bread, letter) uncollected vs collected + ambient
  const collectibleMeshCounts = {};
  for (const kind of ["wood", "seed", "bread", "letter"]) {
    ambientCallbacks.length = 0;
    const uncollected = Props.build("collectible", propCtx, {
      collectibleKind: kind,
      at: { x: 2, y: 3 },
      collected: false
    }, {});
    assert.equal(uncollected.userData.kind, "collectible");
    assert.equal(uncollected.userData.collectibleKind, kind);
    assert.equal(uncollected.userData.collected, false);
    assert.equal(ambientCallbacks.length, 1, `${kind}: uncollected registers ambient float+spin`);
    const itemNode = ambientCallbacks[0].object;
    const y0 = itemNode.position.y;
    const ry0 = itemNode.rotation.y;
    ambientCallbacks[0].update(0.6);
    assert.notEqual(itemNode.position.y, y0, `${kind}: ambient updates y`);
    assert.notEqual(itemNode.rotation.y, ry0, `${kind}: ambient updates rotation.y`);
    checkBounds(uncollected, `collectible-${kind}`);
    collectibleMeshCounts[kind] = countMeshes(uncollected);

    ambientCallbacks.length = 0;
    const picked = Props.build("collectible", propCtx, {
      collectibleKind: kind,
      at: { x: 2, y: 3 },
      collected: true
    }, {});
    assert.equal(picked.userData.collected, true);
    assert.equal(ambientCallbacks.length, 0, `${kind}: collected does not float`);
    assert.ok(countMeshes(picked) < collectibleMeshCounts[kind], `${kind}: collected pad has fewer meshes`);
  }

  // Test delivery-house progressive (v2.3) vs non-progressive (v2.2)
  const house0 = Props.build("delivery-house", propCtx, {
    progressive: true,
    roofColor: "blue",
    requiredWood: 3,
    goalPad: { x: 6, y: 3 }
  }, { liveState: { x: 1, y: 3, collectedKeys: [] } });
  const house1 = Props.build("delivery-house", propCtx, {
    progressive: true,
    roofColor: "blue",
    requiredWood: 3,
    goalPad: { x: 6, y: 3 }
  }, { liveState: { x: 2, y: 3, collectedKeys: ["2,3"] } });
  const house2 = Props.build("delivery-house", propCtx, {
    progressive: true,
    roofColor: "blue",
    requiredWood: 3,
    goalPad: { x: 6, y: 3 }
  }, { liveState: { x: 4, y: 3, collectedKeys: ["2,3", "4,3"] } });
  const house3Away = Props.build("delivery-house", propCtx, {
    progressive: true,
    roofColor: "blue",
    requiredWood: 3,
    goalPad: { x: 6, y: 3 }
  }, { liveState: { x: 5, y: 3, collectedKeys: ["2,3", "4,3", "5,3"] } });
  ambientCallbacks.length = 0;
  const house3Arrived = Props.build("delivery-house", propCtx, {
    progressive: true,
    roofColor: "blue",
    requiredWood: 3,
    goalPad: { x: 6, y: 3 }
  }, { liveState: { x: 6, y: 3, collectedKeys: ["2,3", "4,3", "5,3"] } });
  assert.equal(house0.userData.stage, "stakes");
  assert.equal(house1.userData.stage, "wall");
  assert.equal(house2.userData.stage, "roof");
  assert.equal(house3Away.userData.stage, "roof");
  assert.equal(house3Arrived.userData.stage, "complete");
  assert.ok(ambientCallbacks.length >= 2, "complete delivery-house animates chimney smoke");
  const usedMaterials = (node) => {
    const set = new Set();
    node.traverse((c) => { if (c.isMesh && c.material) set.add(c.material); });
    return set;
  };
  assert.equal(usedMaterials(house0).has(propCtx.materials.wallCream), false, "stakes stage has no walls");
  assert.equal(usedMaterials(house1).has(propCtx.materials.wallCream), true, "wall stage adds cream walls");
  assert.equal(usedMaterials(house1).has(propCtx.materials.roofBlue), false, "wall stage has no roof");
  assert.equal(usedMaterials(house2).has(propCtx.materials.roofBlue), true, "roofColor blue uses blue roof");
  assert.ok(countMeshes(house2) < countMeshes(house3Arrived), "complete stage adds door, window box, emblem, and smoke");
  checkBounds(house3Arrived, "delivery-house-complete");

  const houseV22Wait = Props.build("delivery-house", propCtx, {
    progressive: false,
    requiredWood: 3,
    goalPad: { x: 7, y: 2 }
  }, { liveState: { x: 5, y: 2, collectedKeys: ["2,2", "4,2", "5,2"] } });
  const houseV22Done = Props.build("delivery-house", propCtx, {
    progressive: false,
    requiredWood: 3,
    goalPad: { x: 7, y: 2 }
  }, { simState: { completed: true, collected: new Set(["2,2", "4,2", "5,2"]), x: 7, y: 2 } });
  assert.equal(houseV22Wait.userData.stage, "stakes");
  assert.equal(houseV22Done.userData.stage, "complete");
  assert.equal(usedMaterials(houseV22Done).has(propCtx.materials.roofOrange), true, "default non-progressive uses orange roof");

  // Test farm-plot plowed soil vs bloomed sprouts & yellow flowers
  const plotLocked = Props.build("farm-plot", propCtx, { unlockAt: 1 }, { liveState: { collectedKeys: [] } });
  const plotUnlocked = Props.build("farm-plot", propCtx, { unlockAt: 1 }, { liveState: { collectedKeys: ["2,2"] } });
  assert.equal(plotLocked.userData.bloomed, false);
  assert.equal(plotUnlocked.userData.bloomed, true);
  assert.ok(countMeshes(plotUnlocked) > countMeshes(plotLocked));
  checkBounds(plotUnlocked, "farm-plot-bloomed");

  const plotNeedArrival = Props.build("farm-plot", propCtx, {
    unlockAt: 2,
    goalPad: { x: 5, y: 4 },
    requireArrival: true
  }, { liveState: { x: 4, y: 4, collectedKeys: ["2,2", "3,3"] } });
  const plotArrived = Props.build("farm-plot", propCtx, {
    unlockAt: 2,
    goalPad: { x: 5, y: 4 },
    requireArrival: true
  }, { liveState: { x: 5, y: 4, collectedKeys: ["2,2", "3,3"] } });
  const plotV22Done = Props.build("farm-plot", propCtx, {
    requiredCollected: 1,
    requireArrival: true,
    goalPad: { x: 6, y: 2 }
  }, { simState: { completed: true, collected: new Set(["3,3"]), x: 6, y: 2 } });
  assert.equal(plotNeedArrival.userData.bloomed, false);
  assert.equal(plotArrived.userData.bloomed, true);
  assert.equal(plotV22Done.userData.bloomed, true);

  // Test shop-live (unstocked vs stocked via prop.stocked, liveState.uploaded, simState.uploaded)
  ambientCallbacks.length = 0;
  const shopEmpty = Props.build("shop-live", propCtx, {}, { liveState: { uploaded: false } });
  assert.deepEqual(plain(shopEmpty.userData), { kind: "shop-live", stocked: false });
  assert.equal(ambientCallbacks.length, 0, "unstocked shop-live lanterns stay dark with no ambient glow");
  checkBounds(shopEmpty, "shop-live-empty");

  const shopStockedLive = Props.build("shop-live", propCtx, {}, { liveState: { uploaded: true } });
  assert.deepEqual(plain(shopStockedLive.userData), { kind: "shop-live", stocked: true });
  assert.ok(countMeshes(shopStockedLive) > countMeshes(shopEmpty), "stocked shop-live adds bread & produce on shelves");
  assert.ok(ambientCallbacks.length >= 1, "stocked shop-live registers lantern breathing ambient");
  const auraMesh = ambientCallbacks[0].object;
  ambientCallbacks[0].update(0);
  const scaleAt0 = auraMesh.scale.x;
  ambientCallbacks[0].update(0.5);
  assert.notEqual(auraMesh.scale.x, scaleAt0, "stocked shop-live lantern ambient breathes smoothly");
  checkBounds(shopStockedLive, "shop-live-stocked");

  const shopStockedSim = Props.build("shop-live", propCtx, {}, { simState: { uploaded: true } });
  assert.deepEqual(plain(shopStockedSim.userData), { kind: "shop-live", stocked: true });
  const shopOverrideFalse = Props.build("shop-live", propCtx, { stocked: false }, { liveState: { uploaded: true } });
  assert.deepEqual(plain(shopOverrideFalse.userData), { kind: "shop-live", stocked: false });

  assert.equal(stats.materialsCreated, matsAfterWarm, "new props must allocate zero materials after cache");
  assert.equal(stats.geometriesCreated, geosAfterWarm, "new props must allocate zero geometries after cache");

  // Verify DOM-free Node execution for collectible, delivery-house, farm-plot, windmill, shop-live, and canal
  {
    const noDomCtx = makeContext({ THREE });
    await loadScripts(noDomCtx, [
      "signal-runner-node/world-props/registry.js",
      "signal-runner-node/world-props/collectible.js",
      "signal-runner-node/world-props/delivery-house.js",
      "signal-runner-node/world-props/farm-plot.js",
      "signal-runner-node/world-props/windmill.js",
      "signal-runner-node/world-props/shop-live.js",
      "signal-runner-node/world-props/canal.js"
    ]);
    const noDomProps = noDomCtx.CodeQuestWorldProps;
    assert.ok(noDomProps.build("collectible", { THREE }, { collectibleKind: "seed" }, {}));
    assert.ok(noDomProps.build("delivery-house", { THREE }, { progressive: true }, { simState: { completed: true, collected: new Set(["a", "b", "c"]) } }));
    assert.ok(noDomProps.build("farm-plot", { THREE }, { unlockAt: 1 }, { liveState: { collectedKeys: ["a"] } }));
    assert.ok(noDomProps.build("windmill", { THREE }, { spinOnComplete: true }, { simState: { completed: true } }));
    assert.equal(noDomProps.build("shop-live", { THREE }, { stocked: false }, {}).userData.stocked, false);
    assert.equal(noDomProps.build("shop-live", { THREE }, { stocked: true }, {}).userData.stocked, true);
    assert.equal(noDomProps.build("canal", { THREE }, { flowDir: "S", flowing: true }, {}).userData.flowDir, "S");
  }

  // Full world-scene.js diorama vs non-diorama render checks
  const canvas = {
    clientWidth: 960,
    clientHeight: 640,
    isConnected: true,
    getBoundingClientRect: () => ({ width: 960, height: 640 })
  };
  const scene = ctx.CodeQuestWorldScene.create(canvas, {});
  assert.equal(scene.ok, true);

  const simState = {
    x: 0,
    y: 0,
    dir: "E",
    shield: 0,
    path: [],
    collected: new Set(),
    grid: {
      width: 5,
      height: 5,
      start: { x: 0, y: 0 },
      relay: null,
      voids: new Set(),
      waters: new Set(["2,2"]),
      walls: new Set(["4,0", "4,4"]),
      hazards: new Set(),
      materials: new Map(),
      beacons: new Map()
    }
  };

  const worldX = (x) => (x - 2) * 0.78;
  const worldZ = (y) => (y - 2) * 0.78;
  const nodesAt = (rootNode, x, y) => {
    const tx = worldX(x);
    const tz = worldZ(y);
    return rootNode.children.filter(
      (n) => Math.abs(n.position.x - tx) < 1e-4 && Math.abs(n.position.z - tz) < 1e-4
    );
  };

  // Non-diorama render: has scenery, crates on both walls, camera >= 6.25
  const v22Mission = {
    id: "v22-check",
    lessonNo: 9,
    town: { version: "2.2" },
    worldProps: [{ kind: "windmill", at: { x: 4, y: 0 } }]
  };
  scene.render(simState, v22Mission, {});
  const v22Root = capturedScene.children[0];
  const camDistV22 = Math.hypot(
    lastCameraPos.x - lastLookAt.x,
    lastCameraPos.y - lastLookAt.y,
    lastCameraPos.z - lastLookAt.z
  );
  assert.ok(camDistV22 >= 6.25, `non-diorama camera dist ${camDistV22} >= 6.25`);
  assert.equal(
    v22Root.children.some((n) => Math.abs(n.position.y + 0.72) < 1e-4),
    true,
    "non-diorama adds outer scenery plates"
  );
  assert.equal(
    nodesAt(v22Root, 4, 0).some((n) => !n.userData?.kind && n.children.length === 3),
    true,
    "non-diorama still adds wall crates under windmill at (4,0)"
  );
  assert.equal(
    nodesAt(v22Root, 4, 4).some((n) => !n.userData?.kind && n.children.length === 3),
    true,
    "non-diorama adds wall crates at empty wall (4,4)"
  );

  // Diorama render: skips scenery, centers water base, uses 4 zone colors, zooms camera in, skips occupied wall crates
  const dioramaMission = {
    id: "v23-check",
    lessonNo: 9,
    town: {
      version: "2.3",
      diorama: true,
      zones: {
        "0,0": "workshop",
        "1,0": "plaza",
        "2,0": "fort",
        "3,0": "farm"
      }
    },
    worldProps: [
      { kind: "windmill", at: { x: 4, y: 0 } },
      { kind: "plank-bridge", at: { x: 2, y: 2 } }
    ]
  };
  scene.render(simState, dioramaMission, {});
  const matsAfterDiorama = stats.materialsCreated;
  const geosAfterDiorama = stats.geometriesCreated;

  const camDistDiorama = Math.hypot(
    lastCameraPos.x - lastLookAt.x,
    lastCameraPos.y - lastLookAt.y,
    lastCameraPos.z - lastLookAt.z
  );
  assert.ok(camDistDiorama < camDistV22, "diorama camera pulls closer than v2.2");
  assert.equal(lastLookAt.y, -0.18, "diorama targetY raised to -0.18");

  // Check centered water base at x=0, z=0 and distinct zone colors
  const rootNode = capturedScene.children[0];
  assert.equal(
    rootNode.children.some((n) => Math.abs(n.position.y + 0.72) < 1e-4),
    false,
    "diorama skips outer addScenery plates"
  );
  assert.equal(
    nodesAt(rootNode, 4, 0).some((n) => !n.userData?.kind && n.children.length === 3),
    false,
    "diorama skips crates on wall (4,0) occupied by windmill"
  );
  assert.equal(
    nodesAt(rootNode, 4, 0).some((n) => n.userData?.kind === "windmill"),
    true,
    "diorama still renders windmill at (4,0)"
  );
  assert.equal(
    nodesAt(rootNode, 4, 4).some((n) => !n.userData?.kind && n.children.length === 3),
    true,
    "diorama renders crates on unoccupied wall (4,4)"
  );
  const boardMesh = rootNode.children.find((n) => n.isMesh && Math.abs(n.position.y + 0.8) < 1e-4);
  assert.ok(boardMesh, "water base board exists");
  assert.equal(boardMesh.position.x, 0);
  assert.equal(boardMesh.position.z, 0);

  const usedColors = new Set();
  rootNode.traverse((n) => {
    if (n.isMesh && n.material?.color !== undefined) usedColors.add(n.material.color);
  });
  assert.equal(usedColors.has(0x66dcef) || usedColors.has(0x55cfe5), true, "fort top color rendered");
  assert.equal(usedColors.has(0x33acc7), true, "fort side color rendered");
  assert.equal(usedColors.has(0x73bcff) || usedColors.has(0x62aef6), true, "workshop top color rendered");
  assert.equal(usedColors.has(0x3b78e0), true, "workshop side color rendered");

  // Re-render diorama: zero new materials, and only the single map water-surface BufferGeometry (or zero when waters is empty)
  scene.render(simState, dioramaMission, {});
  assert.equal(stats.materialsCreated, matsAfterDiorama);
  assert.equal(stats.geometriesCreated, geosAfterDiorama + 1, "only existing addWater surface allocates per render");

  const drySimState = {
    ...simState,
    grid: { ...simState.grid, waters: new Set() }
  };
  scene.render(drySimState, dioramaMission, {});
  const geosDry1 = stats.geometriesCreated;
  const matsDry1 = stats.materialsCreated;
  scene.render(drySimState, dioramaMission, {});
  assert.equal(stats.materialsCreated, matsDry1, "diorama re-render allocates 0 materials");
  assert.equal(stats.geometriesCreated, geosDry1, "diorama re-render without waters allocates 0 geometries");

  // Verify addTileDressing skips grass/shrubs on tiles occupied by town/worldProps in diorama mode
  const dressingSim = {
    ...drySimState,
    grid: {
      ...drySimState.grid,
      width: 6,
      height: 6,
      walls: new Set(),
      waters: new Set()
    }
  };
  // Find a farm tile (x,y) where seed = hash2(x+4, y+11) would trigger grass/pebble/shrub (%3===0 or %4===0 or %11===0)
  const hash2 = (x, y) => Math.abs((x * 73856093) ^ (y * 19349663)) % 97;
  let dressedCell = null;
  for (let y = 1; y < 6 && !dressedCell; y += 1) {
    for (let x = 1; x < 6 && !dressedCell; x += 1) {
      const seed = hash2(x + 4, y + 11);
      if (seed % 3 === 0 || seed % 4 === 0 || seed % 11 === 0) dressedCell = { x, y };
    }
  }
  assert.ok(dressedCell, "found cell eligible for tile dressing");
  const freeMission = {
    id: "dressing-free",
    lessonNo: 11,
    town: { version: "2.3", diorama: true, zones: { [`${dressedCell.x},${dressedCell.y}`]: "farm" } }
  };
  scene.render(dressingSim, freeMission, {});
  const freeMeshes = ctx.__cqp3d.meshes;

  const occupiedByPropMission = {
    id: "dressing-prop",
    lessonNo: 11,
    town: { version: "2.3", diorama: true, zones: { [`${dressedCell.x},${dressedCell.y}`]: "farm" } },
    worldProps: [{ kind: "plank-bridge", at: dressedCell }]
  };
  scene.render(dressingSim, occupiedByPropMission, {});
  const withPropMeshes = ctx.__cqp3d.meshes;
  const bridgeOnlyMeshes = (() => {
    let m = 0;
    Props.build("plank-bridge", propCtx, { axis: "x" }, {}).traverse((c) => { if (c.isMesh) m += 1; });
    return m;
  })();
  assert.ok(
    withPropMeshes < freeMeshes + bridgeOnlyMeshes,
    "occupied tile skips automatic tile dressing under prop"
  );

  // Verify world-scene.js renders collectibleKind + delivery-house + farm-plot cleanly
  const stage1Sim = {
    ...drySimState,
    x: 4,
    y: 1,
    collected: new Set(["2,1"]),
    completed: false,
    grid: {
      ...drySimState.grid,
      beacons: new Map([["2,1", { x: 2, y: 1 }], ["3,1", { x: 3, y: 1 }]])
    }
  };
  const stage1Mission = {
    id: "stage1-props-check",
    lessonNo: 1,
    required: 2,
    town: { version: "2.3", diorama: true, collectibleKind: "wood" },
    worldProps: [
      { kind: "delivery-house", at: { x: 4, y: 0 }, goalPad: { x: 4, y: 1 }, requiredWood: 2, progressive: true, roofColor: "blue" },
      { kind: "farm-plot", at: { x: 0, y: 1 }, unlockAt: 1 }
    ]
  };
  scene.render(stage1Sim, stage1Mission, {});
  const stage1Root = capturedScene.children[0];
  assert.equal(
    stage1Root.children.filter((n) => n.userData?.kind === "collectible").length,
    2,
    "world-scene builds collectible prop for each beacon when collectibleKind is set"
  );
  const renderedHouse = stage1Root.children.find((n) => n.userData?.kind === "delivery-house");
  assert.equal(renderedHouse?.userData?.stage, "wall");
  const renderedPlot = stage1Root.children.find((n) => n.userData?.kind === "farm-plot");
  assert.equal(renderedPlot?.userData?.bloomed, true);

  // Verify world-scene.js renders shop-live (live uploaded state) & canal (flowDir) cleanly
  const marketMission = {
    id: "stage1-shop-canal-check",
    lessonNo: 6,
    town: { version: "2.3", diorama: true, collectibleKind: "bread", requireWaterGate: "G_W" },
    worldProps: [
      { kind: "shop-live", at: { x: 1, y: 1 } },
      { kind: "canal", at: { x: 2, y: 1 }, flowDir: "S", gateId: "G_W" }
    ]
  };
  scene.render(drySimState, marketMission, { pythonState: { uploaded: false, gates: { G_W: false } } });
  let marketRoot = capturedScene.children[0];
  let renderedShop = marketRoot.children.find((n) => n.userData?.kind === "shop-live");
  let renderedCanal = marketRoot.children.find((n) => n.userData?.kind === "canal");
  assert.equal(renderedShop?.userData?.stocked, false);
  assert.equal(renderedCanal?.userData?.flowDir, "S");
  assert.equal(renderedCanal?.userData?.canalFlowing, false);

  scene.render(drySimState, marketMission, { pythonState: { uploaded: true, gates: { G_W: true } } });
  marketRoot = capturedScene.children[0];
  renderedShop = marketRoot.children.find((n) => n.userData?.kind === "shop-live");
  renderedCanal = marketRoot.children.find((n) => n.userData?.kind === "canal");
  assert.equal(renderedShop?.userData?.stocked, true);
  assert.equal(renderedCanal?.userData?.flowDir, "S");
  assert.equal(renderedCanal?.userData?.canalFlowing, true);
}

// ---------------------------------------------------------------------------
// 6. v2.3 lesson variants/shells & index.html script ordering
// ---------------------------------------------------------------------------
{
  const indexHtml = await read("signal-runner-node/index.html");
  const after48 = indexHtml.indexOf("./town-lessons/lesson-48-ui.js");
  const beforeCourse = indexHtml.indexOf("./course-data.js");
  assert.ok(after48 > 0 && beforeCourse > after48);

  const v23Files = [
    "signal-runner-node/town-lessons-v23/lesson-01.js",
    "signal-runner-node/town-lessons-v23/lesson-01-ui.js",
    "signal-runner-node/town-lessons-v23/lesson-02.js",
    "signal-runner-node/town-lessons-v23/lesson-02-ui.js",
    "signal-runner-node/town-lessons-v23/lesson-03.js",
    "signal-runner-node/town-lessons-v23/lesson-03-ui.js",
    "signal-runner-node/town-lessons-v23/lesson-04.js",
    "signal-runner-node/town-lessons-v23/lesson-04-ui.js",
    "signal-runner-node/town-lessons-v23/lesson-05.js",
    "signal-runner-node/town-lessons-v23/lesson-05-ui.js",
    "signal-runner-node/town-lessons-v23/lesson-06.js",
    "signal-runner-node/town-lessons-v23/lesson-06-ui.js",
    "signal-runner-node/town-lessons-v23/lesson-07.js",
    "signal-runner-node/town-lessons-v23/lesson-07-ui.js",
    "signal-runner-node/town-lessons-v23/lesson-08.js",
    "signal-runner-node/town-lessons-v23/lesson-08-ui.js",
    "signal-runner-node/town-lessons-v23/lesson-09.js",
    "signal-runner-node/town-lessons-v23/lesson-09-ui.js",
    "signal-runner-node/town-lessons-v23/lesson-10.js",
    "signal-runner-node/town-lessons-v23/lesson-10-ui.js",
    "signal-runner-node/town-lessons-v23/lesson-11.js",
    "signal-runner-node/town-lessons-v23/lesson-11-ui.js",
    "signal-runner-node/town-lessons-v23/lesson-14.js",
    "signal-runner-node/town-lessons-v23/lesson-14-ui.js"
  ];
  let prevPos = after48;
  for (const path of v23Files) {
    const tag = `./${path.replace("signal-runner-node/", "")}`;
    const pos = indexHtml.indexOf(tag);
    assert.ok(pos > prevPos && pos < beforeCourse, `${tag} must appear in order between lesson-48-ui and course-data`);
    prevPos = pos;
  }
  assert.ok(indexHtml.includes('id="townVersionSwitch"'), "index.html includes #townVersionSwitch container");

  const stripComments = (src) => src.replace(
    /"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|`(?:\\.|[^`\\])*`|\/\*[\s\S]*?\*\/|\/\/[^\n]*/g,
    (token) => (token.startsWith("/") ? " " : token)
  );
  const v23LessonNos = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 14];
  const registeredBySource = new Set();
  for (const no of v23LessonNos) {
    const pad = String(no).padStart(2, "0");
    const lessonSource = await read(`signal-runner-node/town-lessons-v23/lesson-${pad}.js`);
    if (/\.registerVariant\s*\(/.test(stripComments(lessonSource))) {
      registeredBySource.add(no);
    }
  }

  const shellCtx = makeContext();
  await loadScripts(shellCtx, [
    "signal-runner-node/python-runtime-core.js",
    "signal-runner-node/world-rules.js",
    "signal-runner-node/learning-evidence.js",
    "signal-runner-node/structured-lessons.js",
    "signal-runner-node/town-rules.js",
    ...v23Files
  ]);

  for (const no of v23LessonNos) {
    const variant = shellCtx.CodeQuestStructuredLessons.getVariant("2.3", no);
    if (registeredBySource.has(no)) {
      assert.ok(variant, `v2.3 lesson ${no} must register variant "2.3"`);
      assert.match(variant.revision, /^2\.3-/, `v2.3 lesson ${no} revision must start with 2.3-`);
    } else {
      assert.equal(variant, null, `v2.3 shell lesson ${no} must not register variant`);
    }
  }
}

console.log("v23-foundation: all multi-version, linkage, diorama, prop, and shell checks passed.");
