import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";

const root = new URL("../../", import.meta.url);
const scriptExt = `.${"j"}${"s"}`;
const readModule = (basePath) => readFile(new URL(`${basePath}${scriptExt}`, root), "utf8");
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

async function loadModules(ctx, basePaths) {
  const sources = await Promise.all(basePaths.map(readModule));
  sources.forEach((source, i) => {
    vm.runInContext(source, ctx, { filename: `${basePaths[i]}${scriptExt}` });
  });
}

function stripComments(source) {
  return source.replace(
    /"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|`(?:\\.|[^`\\])*`|\/\*[\s\S]*?\*\/|\/\/[^\n]*/g,
    (token) => (token.startsWith("/") ? " " : token)
  );
}

function createMockThree(options = {}) {
  let materialCreates = 0;
  let geometryCreates = 0;

  function Vec3(x = 0, y = 0, z = 0) {
    return {
      x, y, z,
      set(nx, ny, nz) { this.x = nx; this.y = ny; this.z = nz; return this; },
      setScalar(s) { this.x = s; this.y = s; this.z = s; return this; }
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
    traverse(fn) {
      fn(this);
      this.children.forEach((c) => c.traverse?.(fn));
    }
  }

  class MockMaterial {
    constructor(params = {}) {
      materialCreates += 1;
      this.params = params;
      this.color = params.color;
    }
  }

  class MockGeo {
    constructor(kind, params) {
      geometryCreates += 1;
      this.kind = kind;
      this.params = params;
    }
  }

  const THREE = {
    Group: class extends MockNode {},
    Mesh: class extends MockNode {
      constructor(geo, mat) {
        super();
        this.isMesh = true;
        this.geometry = geo;
        this.material = mat;
      }
    },
    MeshStandardMaterial: MockMaterial,
    BoxGeometry: class extends MockGeo {
      constructor(w, h, d) { super("Box", { w, h, d }); }
    },
    CylinderGeometry: class extends MockGeo {
      constructor(rt, rb, h, segs) { super("Cylinder", { rt, rb, h, segs }); }
    },
    SphereGeometry: class extends MockGeo {
      constructor(r, ws, hs) { super("Sphere", { r, ws, hs }); }
    }
  };

  if (!options.minimal) {
    THREE.MeshPhysicalMaterial = MockMaterial;
    THREE.MeshBasicMaterial = MockMaterial;
    THREE.ConeGeometry = class extends MockGeo {
      constructor(r, h, segs) { super("Cone", { r, h, segs }); }
    };
  }

  return {
    THREE,
    counts: () => ({ materials: materialCreates, geometries: geometryCreates })
  };
}

function collectPropStats(rootNode) {
  const meshes = [];
  const roles = new Map();
  let maxTopY = -Infinity;

  const visit = (node, ox = 0, oy = 0, oz = 0) => {
    const lx = ox + (node === rootNode ? 0 : node.position.x);
    const ly = oy + (node === rootNode ? 0 : node.position.y);
    const lz = oz + (node === rootNode ? 0 : node.position.z);
    if (node.userData?.role) {
      roles.set(node.userData.role, node);
    }
    if (node.isMesh) {
      const g = node.geometry.params || {};
      const halfH = node.geometry.kind === "Sphere"
        ? (g.r || 0) * node.scale.y
        : ((g.h || 0) / 2) * node.scale.y;
      maxTopY = Math.max(maxTopY, ly + halfH);
      meshes.push({
        geo: node.geometry,
        mat: node.material,
        geoKind: node.geometry.kind,
        color: node.material.color,
        x: lx,
        y: ly,
        z: lz
      });
    }
    node.children.forEach((c) => visit(c, lx, ly, lz));
  };

  visit(rootNode);
  return {
    meshCount: meshes.length,
    maxTopY,
    meshes,
    roles,
    geos: new Set(meshes.map((m) => m.geo)),
    mats: new Set(meshes.map((m) => m.mat)),
    colors: [...new Set(meshes.map((m) => m.color))].sort()
  };
}

// ---------------------------------------------------------------------------
// 0. Static red-line hygiene guard across all 7 target source modules
// ---------------------------------------------------------------------------
{
  const assetLiteralPattern = new RegExp(
    `\\.(?:${["css", "html", "j" + "s", "png", "webp", "svg", "woff2", "jpg", "jpeg", "gif"].join("|")})(?:[?#].*)?$`,
    "i"
  );
  const forbiddenTerm = new RegExp(`\\b${"bea"}${"con"}\\b`, "i");

  const propBases = [
    "signal-runner-node/world-props/watch-tower",
    "signal-runner-node/world-props/mailbox",
    "signal-runner-node/world-props/ferry"
  ];
  const allTargetBases = [
    "signal-runner-node/town-rules",
    "signal-runner-node/town-actions/scout",
    "signal-runner-node/town-actions/mail",
    "signal-runner-node/town-actions/ferry",
    ...propBases
  ];

  for (const base of allTargetBases) {
    const src = await readModule(base);
    for (const match of src.matchAll(/(["'])([^"'\n]+)\1/g)) {
      assert.equal(
        assetLiteralPattern.test(match[2]),
        false,
        `${base} must not contain quoted asset-like literal: ${match[2]}`
      );
    }
    assert.equal(forbiddenTerm.test(src), false, `${base} must not contain forbidden term`);
  }

  for (const propBase of propBases) {
    const src = await readModule(propBase);
    const stripped = stripComments(src);
    assert.equal(/\bdocument\b/.test(stripped), false, `${propBase} must have zero DOM dependencies`);
    assert.match(stripped, /\bnew\s+WeakMap\b/, `${propBase} must cache assets in a WeakMap per THREE instance`);
  }

  const watchTowerCode = stripComments(await readModule("signal-runner-node/world-props/watch-tower"));
  assert.equal(/\bscout\b|\bresult\b/.test(watchTowerCode), false, "watch-tower code must never read scout or result");
}

// ---------------------------------------------------------------------------
// 1. town-rules.js: scout validation, initialState, and semantic fingerprint
// ---------------------------------------------------------------------------
{
  const ctx = makeContext();
  await loadModules(ctx, [
    "signal-runner-node/town-rules",
    "signal-runner-node/learning-evidence"
  ]);

  const Rules = ctx.CodeQuestTownRules;
  const Ev = ctx.CodeQuestEvidence;
  const grid = [
    "gggggg",
    "gSgggg",
    "gggggg"
  ];

  assert.equal(Rules.validate({ scout: { towerAt: { x: 2, y: 1 }, result: "泡泡", range: 1 } }, grid), true);
  assert.equal(Rules.validate({ scout: { towerAt: { x: 0, y: 0 }, range: 0 } }, grid), true);
  assert.equal(Rules.validate({ scout: { towerAt: { x: 1, y: 1 } } }, grid), true);
  assert.equal(Rules.validate({ scout: null }, grid), true);

  assert.throws(() => Rules.validate({ scout: "bad" }, grid), /对象/);
  assert.throws(() => Rules.validate({ scout: [] }, grid), /对象/);
  assert.throws(() => Rules.validate({ scout: {} }, grid), /坐标/);
  assert.throws(() => Rules.validate({ scout: { towerAt: { x: -1, y: 0 } } }, grid), /非负整数/);
  assert.throws(() => Rules.validate({ scout: { towerAt: { x: 6, y: 0 } } }, grid), /超出/);
  assert.throws(() => Rules.validate({ scout: { towerAt: { x: 1, y: 1 }, result: 42 } }, grid), /字符串/);
  assert.throws(() => Rules.validate({ scout: { towerAt: { x: 1, y: 1 }, result: null } }, grid), /字符串/);
  assert.throws(() => Rules.validate({ scout: { towerAt: { x: 1, y: 1 }, range: -1 } }, grid), /非负整数/);
  assert.throws(() => Rules.validate({ scout: { towerAt: { x: 1, y: 1 }, range: 1.5 } }, grid), /非负整数/);

  const sourceTown = {
    version: "2.2",
    scout: { towerAt: { x: 2, y: 1 }, result: "泡泡", range: 1 },
    mailboxes: [{ id: "M1", at: { x: 3, y: 1 }, address: "面包店" }],
    shops: [{ id: "S1", at: { x: 4, y: 1 }, prices: { bread: 2 }, stock: { bread: 2 } }]
  };
  const stateTown = Rules.initialState(sourceTown);
  assert.deepEqual(plain(stateTown.scout), { towerAt: { x: 2, y: 1 }, result: "泡泡", range: 1 });
  assert.equal(stateTown.scouted, false);
  assert.deepEqual(plain(stateTown.deliveries), []);
  assert.deepEqual(plain(stateTown.sales), []);
  assert.deepEqual(plain(stateTown.purchases), []);
  stateTown.scout.towerAt.x = 99;
  assert.equal(sourceTown.scout.towerAt.x, 2, "initialState must deep-clone scout.towerAt");

  const minimalState = Rules.initialState({ version: "2.2" });
  assert.equal(minimalState.scout, null);
  assert.equal(minimalState.scouted, false);
  assert.deepEqual(plain(minimalState.deliveries), []);
  assert.deepEqual(plain(minimalState.sales), []);
  assert.deepEqual(plain(minimalState.purchases), []);

  // Critical Lesson 20 requirement: different scout.result / towerAt / range -> distinct fingerprints
  const baseMission = {
    contentRevision: "2.2-20.1",
    grid,
    startOverride: { x: 1, y: 1 },
    startDir: "E",
    targetPositions: [],
    required: 0,
    energy: 30,
    town: { version: "2.2", scout: { towerAt: { x: 2, y: 1 }, result: "泡泡" } }
  };
  const fpBubble = Ev.fingerprint(baseMission);
  const fpSafe = Ev.fingerprint({
    ...baseMission,
    town: { version: "2.2", scout: { towerAt: { x: 2, y: 1 }, result: "安全" } }
  });
  const fpMovedTower = Ev.fingerprint({
    ...baseMission,
    town: { version: "2.2", scout: { towerAt: { x: 3, y: 1 }, result: "泡泡" } }
  });
  const fpRange = Ev.fingerprint({
    ...baseMission,
    town: { version: "2.2", scout: { towerAt: { x: 2, y: 1 }, result: "泡泡", range: 1 } }
  });
  assert.notEqual(fpBubble, fpSafe, "different scout.result must produce distinct fingerprints");
  assert.notEqual(fpBubble, fpMovedTower, "different scout.towerAt must produce distinct fingerprints");
  assert.notEqual(fpBubble, fpRange, "different scout.range must produce distinct fingerprints");
}

// ---------------------------------------------------------------------------
// 2. Skulpt runtime tests: look(), deliver(), ferry_docked()
// ---------------------------------------------------------------------------
{
  const ctx = makeContext();
  await loadModules(ctx, [
    "signal-runner-node/vendor/skulpt-1.2.0.min",
    "signal-runner-node/world-rules",
    "signal-runner-node/town-rules",
    "signal-runner-node/town-actions/registry",
    "signal-runner-node/town-actions/scout",
    "signal-runner-node/town-actions/mail",
    "signal-runner-node/town-actions/ferry",
    "signal-runner-node/python-runtime-core"
  ]);

  const Actions = ctx.CodeQuestTownActions;
  const Rules = ctx.CodeQuestTownRules;
  const Runtime = ctx.CodeQuestPythonRuntime;

  assert.deepEqual(plain(Actions.list()).sort(), ["deliver", "ferry_docked", "look"]);
  assert.equal(Actions.get("look").sensing, true);
  assert.equal(Actions.get("deliver").sensing, false);
  assert.equal(Actions.get("ferry_docked").sensing, true);

  const grid = [
    "g#gggggg",
    "gSgggggg",
    "gggggggg"
  ];
  const baseWorld = {
    grid,
    start: { x: 1, y: 1 },
    startDir: "E",
    required: 0
  };
  const allowedFunctions = new Set([
    "move",
    "turn_left",
    "turn_right",
    "wait",
    "range",
    "look",
    "deliver",
    "ferry_docked"
  ]);

  function makeRuntime(town, extra = {}) {
    return Runtime.create({
      Sk: ctx.Sk,
      initialEnergy: 40,
      apiCallLimit: 120,
      allowedFunctions,
      languageFeatures: ["if-else", "for-loops", "while-loops", "variables", "lists"],
      town,
      world: extra.world || baseWorld
    });
  }

  // 2a. look() on watch-tower returns scout.result, sets town.scouted = true, costs 0 ticks & drives branch
  {
    const townBubble = {
      version: "2.2",
      scout: { towerAt: { x: 2, y: 1 }, result: "泡泡" }
    };
    const rt = makeRuntime(townBubble);
    const res = await rt.compile([
      "move()",
      "report = look()",
      "if report == '泡泡':",
      "    turn_right()",
      "    move()",
      "else:",
      "    move()"
    ].join("\n"));

    assert.equal(res.finalState.variables.report, "泡泡");
    assert.equal(res.finalState.town.scouted, true, "look() must mark state.town.scouted = true");
    assert.equal(res.finalState.x, 2);
    assert.equal(res.finalState.y, 2);
    assert.equal(res.finalState.ticks, 3, "move + turn_right + move = 3 ticks; look() costs 0");

    const lookEvents = res.events.filter((e) => e.type === "town-look");
    assert.equal(lookEvents.length, 1);
    assert.equal(lookEvents[0].sensing, true);
    assert.equal(lookEvents[0].tick, 1);
    assert.equal(lookEvents[0].value, "泡泡");
    assert.deepEqual(plain(lookEvents[0].town), {
      towerAt: { x: 2, y: 1 },
      at: { x: 2, y: 1 },
      report: "泡泡"
    });
  }

  // 2b. look() default fallback "安全" & argument validation
  {
    const townSafe = {
      version: "2.2",
      scout: { towerAt: { x: 1, y: 1 } }
    };
    const rt = makeRuntime(townSafe);
    const res = await rt.compile("info = look()");
    assert.equal(res.finalState.variables.info, "安全");
    assert.equal(res.finalState.town.scouted, true);
    assert.equal(res.finalState.ticks, 0);
    await assert.rejects(() => rt.compile("look('extra')"), (err) => err.category === "syntax");
  }

  // 2c. look() off-tower fails with no-tower, leaves scouted=false, and stops immediately
  {
    const town = {
      version: "2.2",
      scout: { towerAt: { x: 2, y: 1 }, result: "泡泡" }
    };
    const rt = makeRuntime(town);
    let caught = null;
    try {
      await rt.compile("look()\nmove()");
    } catch (error) {
      caught = error;
    }
    assert.ok(caught, "look() off watch-tower must throw");
    assert.equal(caught.partialState.ticks, 0);
    assert.equal(caught.partialState.x, 1);
    assert.equal(caught.partialState.town.scouted, false);
    const lastEvt = caught.partialEvents.at(-1);
    assert.equal(lastEvt.type, "town-look");
    assert.equal(lastEvt.failure, "no-tower");
    assert.match(lastEvt.message, /请先站到瞭望塔上再调用 look\(\)/);
  }

  // 2d. look() blocked-tile adjacency (dist=1) & explicit scout.range overrides
  {
    const townBlocked = {
      version: "2.2",
      scout: { towerAt: { x: 1, y: 0 }, result: "安全" }
    };
    const rtBlocked = makeRuntime(townBlocked);
    const okRes = await rtBlocked.compile("r = look()");
    assert.equal(okRes.finalState.variables.r, "安全");
    assert.equal(okRes.finalState.town.scouted, true);

    let caught = null;
    try {
      await rtBlocked.compile("move()\nlook()");
    } catch (error) {
      caught = error;
    }
    assert.ok(caught, "look() at dist=2 from blocked watch-tower must fail");
    assert.equal(caught.partialEvents.at(-1).failure, "no-tower");

    // Explicit range=2 allows dist=2 and rejects dist=3
    const rtRange2 = makeRuntime({
      version: "2.2",
      scout: { towerAt: { x: 3, y: 1 }, result: "前方畅通", range: 2 }
    });
    const okRange2 = await rtRange2.compile("r = look()");
    assert.equal(okRange2.finalState.variables.r, "前方畅通");

    const rtRange0Blocked = makeRuntime({
      version: "2.2",
      scout: { towerAt: { x: 1, y: 0 }, result: "安全", range: 0 }
    });
    await assert.rejects(() => rtRange0Blocked.compile("look()"), /瞭望塔/);
  }

  // 2e. deliver() normal delivery (underfoot and adjacent) + wrong address still legally executed & logged with matched
  {
    const originalTown = {
      version: "2.2",
      mailboxes: [
        { id: "M1", at: { x: 2, y: 1 }, address: "面包店" },
        { id: "M2", at: { x: 4, y: 2 }, address: "花店" }
      ],
      inventory: { wood: 0, seed: 0, wheat: 0, bread: 0, letter: 4 }
    };
    const snapshot = plain(originalTown);
    const rt = makeRuntime(originalTown);
    const res = await rt.compile([
      "deliver('面包店')",
      "move()",
      "deliver('花店')",
      "move()",
      "move()",
      "deliver()",
      "deliver('')"
    ].join("\n"));

    assert.equal(res.finalState.ticks, 7, "3 moves + 4 deliver() = 7 ticks");
    assert.equal(res.finalState.town.inventory.letter, 0);
    assert.equal(res.finalState.town.mailboxes[0].delivered, true);
    assert.equal(res.finalState.town.mailboxes[1].delivered, true);

    assert.deepEqual(plain(res.finalState.town.deliveries), [
      { mailboxId: "M1", address: "面包店", expected: "面包店", matched: true, at: { x: 2, y: 1 }, tick: 1 },
      { mailboxId: "M1", address: "面包店", expected: "花店", matched: false, at: { x: 2, y: 1 }, tick: 3 },
      { mailboxId: "M2", address: "花店", expected: null, matched: null, at: { x: 4, y: 2 }, tick: 6 },
      { mailboxId: "M2", address: "花店", expected: "", matched: false, at: { x: 4, y: 2 }, tick: 7 }
    ]);

    const deliverEvents = res.events.filter((e) => e.type === "town-deliver");
    assert.equal(deliverEvents.length, 4);
    assert.equal(deliverEvents[0].failure, undefined);
    assert.equal(deliverEvents[0].town.matched, true);
    assert.equal(deliverEvents[1].failure, undefined, "wrong-address delivery must stay legal");
    assert.equal(deliverEvents[1].town.address, "面包店");
    assert.equal(deliverEvents[1].town.expected, "花店");
    assert.equal(deliverEvents[1].town.matched, false);
    assert.equal(deliverEvents[2].town.mailboxId, "M2");
    assert.equal(deliverEvents[2].town.matched, null);
    assert.equal(deliverEvents[3].town.matched, false);

    // Original mission.town must remain unmutated & fresh compile resets cleanly
    assert.deepEqual(plain(originalTown), snapshot);
    const resetRun = await rt.compile("deliver('面包店')");
    assert.equal(resetRun.finalState.town.inventory.letter, 3);
    assert.equal(resetRun.finalState.town.deliveries.length, 1);

    // Invalid arg type rejected
    await assert.rejects(() => rt.compile("deliver(123)"), (err) => err.category === "syntax");
  }

  // 2f. deliver() with no letters fails with no-letter
  {
    const town = {
      version: "2.2",
      mailboxes: [{ id: "M1", at: { x: 1, y: 1 }, address: "面包店" }],
      inventory: { wood: 0, seed: 0, wheat: 0, bread: 0, letter: 0 }
    };
    const rt = makeRuntime(town);
    let caught = null;
    try {
      await rt.compile("deliver()\nmove()");
    } catch (error) {
      caught = error;
    }
    assert.ok(caught, "deliver() without letters must fail");
    assert.equal(caught.partialState.ticks, 0);
    assert.equal(caught.partialState.x, 1);
    assert.equal(caught.partialState.town.mailboxes[0].delivered, undefined);
    const lastEvt = caught.partialEvents.at(-1);
    assert.equal(lastEvt.type, "town-deliver");
    assert.equal(lastEvt.failure, "no-letter");
    assert.match(lastEvt.message, /背包里没有信件可以投递/);
  }

  // 2g. deliver() with no nearby mailbox fails with no-mailbox
  {
    const town = {
      version: "2.2",
      mailboxes: [{ id: "M1", at: { x: 5, y: 2 }, address: "花店" }],
      inventory: { wood: 0, seed: 0, wheat: 0, bread: 0, letter: 2 }
    };
    const rt = makeRuntime(town);
    let caught = null;
    try {
      await rt.compile("deliver()\nmove()");
    } catch (error) {
      caught = error;
    }
    assert.ok(caught, "deliver() far from mailbox must fail");
    assert.equal(caught.partialState.ticks, 0);
    assert.equal(caught.partialState.town.inventory.letter, 2);
    const lastEvt = caught.partialEvents.at(-1);
    assert.equal(lastEvt.type, "town-deliver");
    assert.equal(lastEvt.failure, "no-mailbox");
    assert.match(lastEvt.message, /附近没有邮箱可以投递/);
  }

  // 2h. ferry_docked() tracks schedule across wait() and move() without advancing ticks itself
  {
    const town = {
      version: "2.2",
      ferry: { dock: { x: 4, y: 1 }, schedule: [3, 7] }
    };
    const rt = makeRuntime(town);
    const res = await rt.compile([
      "waits = 0",
      "while not ferry_docked():",
      "    wait()",
      "    waits = waits + 1",
      "at_first = ferry_docked()",
      "wait()",
      "after_depart = ferry_docked()",
      "while not ferry_docked():",
      "    wait()",
      "at_second = ferry_docked()"
    ].join("\n"));

    assert.equal(res.finalState.variables.waits, 3, "must wait exactly 3 ticks to reach schedule[0]=3");
    assert.equal(res.finalState.variables.at_first, true);
    assert.equal(res.finalState.variables.after_depart, false, "tick 4 is not in schedule [3, 7]");
    assert.equal(res.finalState.variables.at_second, true);
    assert.equal(res.finalState.ticks, 7, "ferry_docked() never advances ticks; total ticks equals 7");

    const ferryEvents = res.events.filter((e) => e.type === "town-ferry_docked");
    assert.deepEqual(
      plain(ferryEvents.map((e) => [e.sensing, e.tick, e.value, e.town.docked, e.town.tick])),
      [
        [true, 0, false, false, 0],
        [true, 1, false, false, 1],
        [true, 2, false, false, 2],
        [true, 3, true, true, 3],
        [true, 3, true, true, 3],
        [true, 4, false, false, 4],
        [true, 4, false, false, 4],
        [true, 5, false, false, 5],
        [true, 6, false, false, 6],
        [true, 7, true, true, 7],
        [true, 7, true, true, 7]
      ]
    );
    assert.match(ferryEvents[0].message, /ferry_docked\(\) → False/);
    assert.match(ferryEvents[3].message, /ferry_docked\(\) → True/);

    // Tick-advancing move() also syncs ferry_docked() via advanceTick()
    const moveSyncRes = await makeRuntime({
      version: "2.2",
      ferry: { dock: { x: 4, y: 1 }, schedule: [2] }
    }).compile("d0 = ferry_docked()\nmove()\nd1 = ferry_docked()\nmove()\nd2 = ferry_docked()\nmove()\nd3 = ferry_docked()");
    assert.equal(moveSyncRes.finalState.variables.d0, false);
    assert.equal(moveSyncRes.finalState.variables.d1, false);
    assert.equal(moveSyncRes.finalState.variables.d2, true);
    assert.equal(moveSyncRes.finalState.variables.d3, false);

    // Tick 0 already docked requires zero waits
    const instantRt = makeRuntime({
      version: "2.2",
      ferry: { dock: { x: 4, y: 1 }, schedule: [0, 4] }
    });
    const instantRes = await instantRt.compile([
      "waits = 0",
      "while not ferry_docked():",
      "    wait()",
      "    waits = waits + 1"
    ].join("\n"));
    assert.equal(instantRes.finalState.variables.waits, 0);
    assert.equal(instantRes.finalState.ticks, 0);

    // Confirm initialState starts docked cleanly & no-ferry reads False safely
    assert.equal(Rules.initialState(town).ferry.docked, false);
    assert.equal(Rules.initialState({ version: "2.2", ferry: { dock: { x: 4, y: 1 }, schedule: [0] } }).ferry.docked, true);
    const noFerryRes = await makeRuntime({ version: "2.2" }).compile("d = ferry_docked()");
    assert.equal(noFerryRes.finalState.variables.d, false);

    await assert.rejects(() => rt.compile("ferry_docked(1)"), (err) => err.category === "syntax");
  }
}

// ---------------------------------------------------------------------------
// 3. 3D props tests: watch-tower, mailbox, ferry (state, animation, WeakMap cache, no DOM)
// ---------------------------------------------------------------------------
{
  const firstMock = createMockThree();
  const ctx = makeContext({ THREE: firstMock.THREE });
  // Guard that document is completely absent (no DOM usage allowed)
  Object.defineProperty(ctx, "document", {
    get() {
      throw new Error("World props must not access document");
    }
  });

  await loadModules(ctx, [
    "signal-runner-node/world-props/registry",
    "signal-runner-node/world-props/watch-tower",
    "signal-runner-node/world-props/mailbox",
    "signal-runner-node/world-props/ferry"
  ]);

  assert.deepEqual(plain(ctx.CodeQuestWorldProps.kinds()).sort(), ["ferry", "mailbox", "watch-tower"]);

  function makePropCtx(THREE, ambients) {
    return {
      THREE,
      addAmbient(obj, fn) {
        ambients.push({ obj, fn });
      },
      part(group, geo, material, scale, position, rotation = [0, 0, 0], shadow = true) {
        const mesh = new THREE.Mesh(geo, material);
        mesh.scale.set(...scale);
        mesh.position.set(...position);
        mesh.rotation.set(...rotation);
        mesh.castShadow = shadow;
        mesh.receiveShadow = true;
        group.add(mesh);
        return mesh;
      }
    };
  }

  const ambients = [];
  const propCtx = makePropCtx(firstMock.THREE, ambients);

  // 3a. watch-tower prop: tall timber tower, brass telescope, panning animation, and zero scout.result leak
  const towerBubble = ctx.CodeQuestWorldProps.build(
    "watch-tower",
    propCtx,
    { kind: "watch-tower", scout: { result: "泡泡" } },
    { simState: { town: { scout: { result: "泡泡" } } } }
  );
  const towerSafe = ctx.CodeQuestWorldProps.build(
    "watch-tower",
    propCtx,
    { kind: "watch-tower", scout: { result: "安全" } },
    { simState: { town: { scout: { result: "安全" } } } }
  );
  assert.deepEqual(plain(towerBubble.userData), { kind: "watch-tower" });
  assert.deepEqual(plain(towerSafe.userData), { kind: "watch-tower" });

  const towerBubbleStats = collectPropStats(towerBubble);
  const towerSafeStats = collectPropStats(towerSafe);
  assert.equal(towerBubbleStats.meshCount, towerSafeStats.meshCount, "watch-tower must not leak scout result via mesh count");
  assert.deepEqual(towerBubbleStats.colors, towerSafeStats.colors, "watch-tower must not leak scout result via color");
  assert.ok(towerBubbleStats.maxTopY > 0.9, "watch-tower must be a tall lookout structure");
  for (const m of towerBubbleStats.meshes) {
    assert.ok(Math.abs(m.x) <= 0.36 && Math.abs(m.z) <= 0.36, "watch-tower meshes stay within tile bounds");
  }
  const scopeNode = towerBubbleStats.roles.get("watch-tower-telescope");
  assert.ok(scopeNode, "watch-tower must include a rotatable telescope group");
  const scopeStats = collectPropStats(scopeNode);
  assert.ok(scopeStats.colors.includes(0xf0be43), "watch-tower telescope features brass finish");
  const scopeAnim = ambients.find((a) => a.obj === scopeNode);
  assert.ok(scopeAnim, "telescope must register an ambient panning animation");
  scopeAnim.fn(scopeNode, null, 0);
  const rotAtZero = scopeNode.rotation.y;
  scopeAnim.fn(scopeNode, { ry: 0.25 }, 1.5);
  assert.notEqual(scopeNode.rotation.y, rotAtZero, "telescope must pan when ambient animation runs");

  // 3b. mailbox prop: undelivered (flag lowered) vs delivered (flag raised + sealing-wax envelope + rotating star)
  const mbEmpty = ctx.CodeQuestWorldProps.build(
    "mailbox",
    propCtx,
    { kind: "mailbox", mailbox: { id: "M1", address: "面包店", delivered: false } },
    {}
  );
  const mbDone = ctx.CodeQuestWorldProps.build(
    "mailbox",
    propCtx,
    { kind: "mailbox", mailbox: { id: "M1", address: "面包店", delivered: true } },
    {}
  );
  const mbRuntimeDone = ctx.CodeQuestWorldProps.build(
    "mailbox",
    propCtx,
    { kind: "mailbox", mailboxId: "M1" },
    { liveState: { town: { mailboxes: [{ id: "M1", delivered: true }] } } }
  );
  assert.deepEqual(plain(mbEmpty.userData), { kind: "mailbox", mailboxId: "M1", delivered: false });
  assert.deepEqual(plain(mbDone.userData), { kind: "mailbox", mailboxId: "M1", delivered: true });
  assert.deepEqual(plain(mbRuntimeDone.userData), { kind: "mailbox", mailboxId: "M1", delivered: true });

  const mbEmptyStats = collectPropStats(mbEmpty);
  const mbDoneStats = collectPropStats(mbDone);
  const emptyFlag = mbEmptyStats.roles.get("mailbox-flag");
  const doneFlag = mbDoneStats.roles.get("mailbox-flag");
  assert.ok(emptyFlag && doneFlag, "both mailbox states must include the side flag");
  assert.equal(emptyFlag.userData.raised, false);
  assert.equal(doneFlag.userData.raised, true);
  assert.ok(Math.abs(emptyFlag.rotation.x - Math.PI / 2) < 0.01, "undelivered flag must lie flat");
  assert.ok(Math.abs(doneFlag.rotation.x) < 0.01, "delivered flag must stand upright");
  assert.equal(mbEmptyStats.roles.has("mailbox-envelope"), false);
  assert.equal(mbEmptyStats.roles.has("mailbox-sparkle"), false);
  assert.equal(mbDoneStats.roles.has("mailbox-envelope"), true, "delivered mailbox shows peeking envelope");
  assert.equal(mbDoneStats.roles.has("mailbox-sparkle"), true, "delivered mailbox shows rotating golden star");
  assert.ok(mbDoneStats.colors.includes(0xe11d48), "delivered mailbox envelope displays red wax seal");
  assert.ok(mbDoneStats.colors.includes(0xffe45e), "delivered mailbox displays golden starlight");
  assert.ok(mbDoneStats.meshCount > mbEmptyStats.meshCount);
  assert.ok(mbDoneStats.maxTopY > mbEmptyStats.maxTopY + 0.1, "delivered mailbox rises taller with flag and sparkle");

  const sparkleNode = mbDoneStats.roles.get("mailbox-sparkle");
  const sparkleAnim = ambients.find((a) => a.obj === sparkleNode);
  assert.ok(sparkleAnim, "delivered mailbox starlight registers ambient bob/spin");
  sparkleAnim.fn(sparkleNode, null, 0.7);
  assert.notEqual(sparkleNode.rotation.y, 0);

  // 3c. ferry prop: docked (pier + green lamp + lowered gangplank + moored striped-sail boat)
  // vs undocked (amber lamp + raised gangplank + boat far out in harbor > 1.0 + wake ripple)
  const ferryDocked = ctx.CodeQuestWorldProps.build(
    "ferry",
    propCtx,
    { kind: "ferry", ferry: { dock: { x: 4, y: 1 }, schedule: [3, 7], docked: true } },
    {}
  );
  const ferryAway = ctx.CodeQuestWorldProps.build(
    "ferry",
    propCtx,
    { kind: "ferry", ferry: { dock: { x: 4, y: 1 }, schedule: [3, 7], docked: false } },
    {}
  );
  assert.deepEqual(plain(ferryDocked.userData), { kind: "ferry", docked: true });
  assert.deepEqual(plain(ferryAway.userData), { kind: "ferry", docked: false });

  const dockedStats = collectPropStats(ferryDocked);
  const awayStats = collectPropStats(ferryAway);
  const dockedBoat = dockedStats.roles.get("ferry-boat");
  const awayBoat = awayStats.roles.get("ferry-boat");
  const dockedGangplank = dockedStats.roles.get("ferry-gangplank");
  const awayGangplank = awayStats.roles.get("ferry-gangplank");
  const dockedLamp = dockedStats.roles.get("ferry-lamp");
  const awayLamp = awayStats.roles.get("ferry-lamp");

  assert.ok(dockedBoat && awayBoat, "both ferry states must include ferry-boat group");
  assert.ok(dockedGangplank && awayGangplank, "both ferry states must include ferry-gangplank group");
  assert.ok(dockedLamp && awayLamp, "both ferry states must include ferry-lamp");
  assert.equal(dockedLamp.userData.docked, true);
  assert.equal(awayLamp.userData.docked, false);
  assert.notEqual(dockedLamp.material.color, awayLamp.material.color, "signal lamp changes color between docked/away");
  assert.equal(dockedGangplank.userData.lowered, true);
  assert.equal(dockedGangplank.userData.raised, false);
  assert.equal(awayGangplank.userData.lowered, false);
  assert.equal(awayGangplank.userData.raised, true);
  assert.ok(Math.abs(dockedGangplank.rotation.x) < 0.25, "docked gangplank is lowered horizontally");
  assert.ok(awayGangplank.rotation.x < -0.9, "undocked gangplank is raised upright");
  assert.equal(dockedStats.roles.has("ferry-wake"), false);
  assert.equal(awayStats.roles.has("ferry-wake"), true, "undocked ferry displays wake ripple");

  const boatStats = collectPropStats(dockedBoat);
  assert.ok(boatStats.colors.includes(0x2d8cf0) && boatStats.colors.includes(0xffffff), "ferry boat has striped blue-white sail");

  const dx = awayBoat.position.x - dockedBoat.position.x;
  const dz = awayBoat.position.z - dockedBoat.position.z;
  const displacement = Math.hypot(dx, dz);
  assert.ok(displacement > 1.0, `undocked ferry must displace clearly from pier (got ${displacement.toFixed(2)})`);
  assert.notEqual(awayBoat.rotation.y, dockedBoat.rotation.y, "undocked ferry angles out toward open water");

  const dockedBoatAnim = ambients.find((a) => a.obj === dockedBoat);
  const awayBoatAnim = ambients.find((a) => a.obj === awayBoat);
  assert.ok(dockedBoatAnim && awayBoatAnim, "both ferry boat states register bobbing animations");
  dockedBoatAnim.fn(dockedBoat, null, 0.8);
  awayBoatAnim.fn(awayBoat, null, 0.8);
  assert.notEqual(dockedBoat.rotation.z, 0);
  assert.notEqual(awayBoat.rotation.z, 0);

  // 3d. Cache reuse on first THREE instance: repeated rebuilds allocate zero new geometries or materials
  const afterFirst = firstMock.counts();
  assert.ok(afterFirst.materials > 0 && afterFirst.geometries > 0);
  for (let i = 0; i < 4; i += 1) {
    ctx.CodeQuestWorldProps.build("watch-tower", propCtx, { kind: "watch-tower" }, {});
    ctx.CodeQuestWorldProps.build("mailbox", propCtx, { kind: "mailbox", mailbox: { id: "M2", delivered: i % 2 === 0 } }, {});
    ctx.CodeQuestWorldProps.build("ferry", propCtx, { kind: "ferry", ferry: { docked: i % 2 === 0 } }, {});
  }
  assert.deepEqual(firstMock.counts(), afterFirst, "repeated builds with same THREE must allocate zero new assets");

  // 3e. Minimal THREE instance fallback + WeakMap cache isolation across alternating THREE instances
  const secondMock = createMockThree({ minimal: true });
  const bareCtx = { THREE: secondMock.THREE };
  const rebuiltTower = ctx.CodeQuestWorldProps.build("watch-tower", bareCtx, { kind: "watch-tower" }, {});
  const rebuiltMailbox = ctx.CodeQuestWorldProps.build("mailbox", bareCtx, { mailbox: { id: "M9", delivered: true } }, {});
  const rebuiltFerry = ctx.CodeQuestWorldProps.build("ferry", bareCtx, { ferry: { docked: false } }, {});

  const secondCounts = secondMock.counts();
  assert.ok(secondCounts.materials > 0 && secondCounts.geometries > 0, "new THREE instance must build fresh cached assets");
  const rebuiltTowerStats = collectPropStats(rebuiltTower);
  const rebuiltMailboxStats = collectPropStats(rebuiltMailbox);
  const rebuiltFerryStats = collectPropStats(rebuiltFerry);
  for (const geo of rebuiltTowerStats.geos) assert.equal(towerBubbleStats.geos.has(geo), false, "no stale watch-tower geometry leak");
  for (const geo of rebuiltMailboxStats.geos) assert.equal(mbDoneStats.geos.has(geo), false, "no stale mailbox geometry leak");
  for (const geo of rebuiltFerryStats.geos) assert.equal(awayStats.geos.has(geo), false, "no stale ferry geometry leak");

  // Second round with secondMock reuses its own WeakMap cache cleanly
  ctx.CodeQuestWorldProps.build("watch-tower", bareCtx, { kind: "watch-tower" }, {});
  ctx.CodeQuestWorldProps.build("mailbox", bareCtx, { mailbox: { id: "M9", delivered: false } }, {});
  ctx.CodeQuestWorldProps.build("ferry", bareCtx, { ferry: { docked: true } }, {});
  assert.deepEqual(secondMock.counts(), secondCounts, "second THREE instance cache must stabilize after first build");

  // Switching BACK to firstMock must ALSO allocate zero new assets (proves WeakMap vs single-slot cache)
  ctx.CodeQuestWorldProps.build("watch-tower", propCtx, { kind: "watch-tower" }, {});
  ctx.CodeQuestWorldProps.build("mailbox", propCtx, { kind: "mailbox", mailbox: { id: "M1", delivered: true } }, {});
  ctx.CodeQuestWorldProps.build("ferry", propCtx, { kind: "ferry", ferry: { docked: true } }, {});
  assert.deepEqual(firstMock.counts(), afterFirst, "WeakMap must retain first THREE cache when alternating instances");
}

console.log("action-scout-mail-ferry: all scout/mail/ferry action and 3D prop tests passed.");
