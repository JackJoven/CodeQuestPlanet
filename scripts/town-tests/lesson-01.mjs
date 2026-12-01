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
  "signal-runner-node/course-data.js",
  "signal-runner-node/v16-course-overrides.js",
  "signal-runner-node/early-lessons.js",
  "signal-runner-node/town-lessons/lesson-01.js",
  "signal-runner-node/town-lessons/lesson-01-ui.js"
];

for (const file of scripts) {
  vm.runInContext(await read(file), ctx, { filename: file });
}

const E = ctx.CodeQuestEarlyLessons;
const Ev = ctx.CodeQuestEvidence;
const Rules = ctx.CodeQuestTownRules;
const WorldRules = ctx.CodeQuestWorldRules;
const adapter = ctx.CodeQuestStructuredLessons.get(1);
const base = ctx.SignalRunnerCourseData.missions[0];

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

// ---------------------------------------------------------------------------
// 0. Registration, exports, non-diorama town config, and unique fingerprints
// ---------------------------------------------------------------------------
check("supersede registered lesson 1 with revision 2.2-01.1 and global exports", () => {
  assert.equal(base.id, "course-01");
  assert.equal(adapter.revision, "2.2-01.1");
  assert.equal(typeof adapter.builder, "function");
  assert.equal(ctx.CodeQuestTownLesson01.revision, "2.2-01.1");
  assert.equal(typeof ctx.CodeQuestTownLesson01UI.render, "function");
  assert.equal(typeof ctx.CodeQuestTownLesson01UI.builder, "function");
  assert.equal(ctx.CodeQuestStructuredLessons.forRevision("2.2-01.1").revision, "2.2-01.1");
});

const guidedP = E.profile();
const guidedM = E.mission(base, guidedP);
const guidedFp = Ev.fingerprint(guidedM);

check("guided 9x5 baseline and 3 linear challenge variants have valid town/terrain and unique fingerprints", () => {
  assert.equal(guidedM.grid.length, 5);
  assert.equal(guidedM.grid[0].length, 9);
  assert.deepEqual(plain(guidedM.startOverride), { x: 1, y: 2 });
  assert.equal(guidedM.startDir, "E");
  assert.deepEqual(plain(guidedM.targetPositions), [{ x: 2, y: 2 }, { x: 4, y: 2 }, { x: 5, y: 2 }]);
  assert.equal(guidedM.required, 3);
  assert.equal(guidedM.limit, 11);
  assert.equal(guidedM.functionEnabled, false);
  assert.deepEqual(plain(guidedM.town), { version: "2.2", collectibleKind: "wood" });
  assert.equal(Boolean(guidedM.town.diorama), false);
  assert.deepEqual(plain(guidedM.townLessonMeta.goalPad), { x: 7, y: 2 });
  assert.deepEqual(plain(guidedM.townLessonMeta.houseAt), { x: 7, y: 1 });

  const seenFps = new Set([guidedFp]);
  const scenarios = [
    { name: "guided", m: guidedM },
    ...[0, 1, 2].map((variant) => {
      const p = E.profile();
      adapter.mission(base, p);
      p.phase = "challenge";
      p.variant = variant;
      return { name: `challenge-${variant}`, m: adapter.mission(base, p) };
    })
  ];

  for (const { name, m } of scenarios) {
    assert.ok(m.grid.length >= 5, `${name} height >= 5`);
    assert.ok(m.grid[0].length >= 9, `${name} width >= 9`);
    const activeTiles = m.grid.flatMap((r) => [...r]).filter((t) => t !== "_").length;
    assert.ok(activeTiles >= 15, `${name} active tiles (${activeTiles}) >= 15`);
    assert.equal(Rules.validate(m.town, m.grid), true);
    WorldRules.validate(m, m.terrain);
    assert.equal(m.town.collectibleKind, "wood");
    assert.equal(Boolean(m.town.diorama), false);
    if (name !== "guided") {
      const fp = Ev.fingerprint(m);
      assert.equal(seenFps.has(fp), false, `${name} fingerprint must be unique`);
      seenFps.add(fp);
    }
  }

  // Fingerprint sensitivity checks
  const mutTarget = plain(guidedM);
  mutTarget.targetPositions[0].x = 3;
  assert.notEqual(Ev.fingerprint(mutTarget), guidedFp);

  const mutRequired = plain(guidedM);
  mutRequired.required = 2;
  assert.notEqual(Ev.fingerprint(mutRequired), guidedFp);

  const mutDir = plain(guidedM);
  mutDir.startDir = "W";
  assert.notEqual(Ev.fingerprint(mutDir), guidedFp);

  const mutTown = plain(guidedM);
  mutTown.town.collectibleKind = "seed";
  assert.notEqual(Ev.fingerprint(mutTown), guidedFp);

  const mutLimit = plain(guidedM);
  mutLimit.semanticConstraints.limit = 15;
  assert.notEqual(Ev.fingerprint(mutLimit), guidedFp);
});

// ---------------------------------------------------------------------------
// 1. Reference solutions: guided (9 cards) + all 3 linear challenge variants
// ---------------------------------------------------------------------------
{
  const p = E.profile();
  const g = await runLesson(p, (d, m) => adapter.reference(m, p));
  check("fixture 1a: guided reference (9 cards) collects 3 woods and reaches goalPad", () => {
    assert.equal(g.d.commands.length, 9);
    assert.equal(g.execution.error, null);
    assert.equal(g.attempt.worldSuccess, true);
    assert.equal(g.attempt.success, true, g.attempt.failure);
    assert.equal(g.attempt.collectedCount, 3);
    assert.equal(g.attempt.atGoalPad, true);
    assert.equal(g.attempt.allCollectsBeforeGoal, true);
    assert.equal(p.completed, true);
    assert.equal(p.guidedComplete, true);
    assert.equal(p.mastered, false);
  });

  p.phase = "challenge";
  p.variant = 0;
  const c0 = await runLesson(p, (d, m) => adapter.reference(m, p));
  check("fixture 1b: challenge variant 0 (westbound E<-W) passes and grants mastered === true", () => {
    assert.equal(c0.m.startDir, "W");
    assert.equal(c0.execution.error, null);
    assert.equal(c0.attempt.worldSuccess, true);
    assert.equal(c0.attempt.success, true, c0.attempt.failure);
    assert.notEqual(c0.attempt.fingerprint, g.attempt.fingerprint);
    assert.equal(p.mastered, true);
  });

  for (const variant of [1, 2]) {
    const vp = E.profile();
    await runLesson(vp, (d, m) => adapter.reference(m, vp));
    vp.phase = "challenge";
    vp.variant = variant;
    const cv = await runLesson(vp, (d, m) => adapter.reference(m, vp));
    check(`fixture 1c: challenge variant ${variant} reference passes cleanly`, () => {
      assert.equal(cv.execution.error, null);
      assert.equal(cv.attempt.worldSuccess, true);
      assert.equal(cv.attempt.success, true, cv.attempt.failure);
      assert.equal(vp.mastered, true);
    });
  }
}

// ---------------------------------------------------------------------------
// 2. Misconception & boundary fixtures (real Skulpt execution)
// ---------------------------------------------------------------------------
{
  // 2a. Too few steps (stops at (6,2), one step short of goalPad (7,2))
  const pShort = E.profile();
  const shortRes = await runLesson(pShort, (d) => {
    d.commands = ["move", "collect", "move", "move", "collect", "move", "collect", "move"]
      .map((action, i) => ({ id: i + 1, action }));
  });
  check("fixture 2a: stopping 1 step short of goalPad fails worldSuccess and success", () => {
    assert.equal(shortRes.execution.error, null);
    assert.equal(shortRes.attempt.collectedCount, 3);
    assert.equal(shortRes.attempt.atGoalPad, false);
    assert.equal(shortRes.attempt.worldSuccess, false);
    assert.equal(shortRes.attempt.success, false);
    assert.match(shortRes.attempt.failure, /终点/);
  });

  // 2b. One step too many past goalPad -> blocked by edge boundary (collision-fail)
  const pOvershoot = E.profile();
  const overRes = await runLesson(pOvershoot, (d) => {
    d.commands = ["move", "collect", "move", "move", "collect", "move", "collect", "move", "move", "move"]
      .map((action, i) => ({ id: i + 1, action }));
  });
  check("fixture 2b: extra move() past goalPad hits platform edge and fails in Skulpt", () => {
    assert.match(overRes.execution.error, /没有可通行的地面/);
    assert.equal(overRes.execution.events.at(-1).type, "collision-fail");
    assert.equal(overRes.attempt.worldSuccess, false);
    assert.equal(overRes.attempt.success, false);
  });

  // 2b2. Stepping onto goalPad then continuing onto an extra walkable tile past goalPad fails atGoalPad
  const pWalkPast = E.profile();
  const mWalkPast = plain(adapter.mission(base, pWalkPast));
  mWalkPast.grid = [
    "__________",
    "_gggggggg_",
    "_SsssssRg_",
    "_gggggggg_",
    "__________"
  ];
  const dWalkPast = adapter.draft(pWalkPast);
  dWalkPast.commands = ["move", "collect", "move", "move", "collect", "move", "collect", "move", "move", "move"]
    .map((action, i) => ({ id: i + 1, action }));
  const execWalkPast = await adapter.compile(mWalkPast, plain(dWalkPast), ctx.Sk);
  const attemptWalkPast = adapter.assess(mWalkPast, plain(dWalkPast), execWalkPast, false);
  check("fixture 2b2: reaching goalPad then walking past onto next tile fails worldSuccess and success", () => {
    assert.equal(execWalkPast.error, null);
    assert.equal(attemptWalkPast.collectedCount, 3);
    assert.equal(attemptWalkPast.atGoalPad, false);
    assert.equal(attemptWalkPast.worldSuccess, false);
    assert.equal(attemptWalkPast.success, false);
  });

  // 2c. Missed 1 wood (collects 2/3 and stops at goalPad)
  const pMissOne = E.profile();
  const missRes = await runLesson(pMissOne, (d) => {
    d.commands = ["move", "collect", "move", "move", "move", "collect", "move", "move"]
      .map((action, i) => ({ id: i + 1, action }));
  });
  check("fixture 2c: missing 1 wood while reaching goalPad fails worldSuccess and success", () => {
    assert.equal(missRes.execution.error, null);
    assert.equal(missRes.attempt.collectedCount, 2);
    assert.equal(missRes.attempt.atGoalPad, true);
    assert.equal(missRes.attempt.worldSuccess, false);
    assert.equal(missRes.attempt.success, false);
    assert.match(missRes.attempt.failure, /还差 1 块木材/);
  });

  // 2d. No collect() at all, walks straight to goalPad
  const pNoCollect = E.profile();
  const noCollectRes = await runLesson(pNoCollect, (d) => {
    d.commands = Array.from({ length: 6 }, (_, i) => ({ id: i + 1, action: "move" }));
  });
  check("fixture 2d: walking to goalPad without collecting wood fails", () => {
    assert.equal(noCollectRes.execution.error, null);
    assert.equal(noCollectRes.attempt.collectedCount, 0);
    assert.equal(noCollectRes.attempt.worldSuccess, false);
    assert.equal(noCollectRes.attempt.success, false);
  });

  // 2e. Calling collect() on an empty tile -> empty-collect
  const pEmptyCollect = E.profile();
  const emptyRes = await runLesson(pEmptyCollect, (d) => {
    d.commands = [{ id: 1, action: "collect" }];
  });
  check("fixture 2e: collect() on empty tile produces empty-collect failure in Skulpt", () => {
    assert.match(emptyRes.execution.error, /当前位置没有可以拾取的木材/);
    const lastEvt = emptyRes.execution.events.at(-1);
    assert.equal(lastEvt.type, "action-fail");
    assert.equal(lastEvt.failureKind, "empty-collect");
    assert.equal(emptyRes.attempt.worldSuccess, false);
    assert.equal(emptyRes.attempt.success, false);
  });

  // 2f. Calling collect() twice on the same wood -> duplicate-collect
  const pDupCollect = E.profile();
  const dupRes = await runLesson(pDupCollect, (d) => {
    d.commands = [
      { id: 1, action: "move" },
      { id: 2, action: "collect" },
      { id: 3, action: "collect" }
    ];
  });
  check("fixture 2f: duplicate collect() on same wood produces duplicate-collect failure", () => {
    assert.match(dupRes.execution.error, /这块木材已经拾取过了/);
    const lastEvt = dupRes.execution.events.at(-1);
    assert.equal(lastEvt.type, "action-fail");
    assert.equal(lastEvt.failureKind, "duplicate-collect");
    assert.equal(dupRes.attempt.worldSuccess, false);
    assert.equal(dupRes.attempt.success, false);
  });

  // 2g. Boundary: empty program source error & card limit enforcement
  check("fixture 2g: empty program throws Chinese guidance and edit enforces limit 11", () => {
    const pLim = E.profile();
    const mLim = adapter.mission(base, pLim);
    assert.throws(() => adapter.source(mLim, adapter.draft(pLim)), /先点一条指令/);
    for (let i = 0; i < mLim.limit; i += 1) {
      assert.equal(adapter.edit(mLim, pLim, { action: "add", value: "move" }).reset, true);
    }
    const blocked = adapter.edit(mLim, pLim, { action: "add", value: "collect" });
    assert.equal(blocked.reset, false);
    assert.match(blocked.notice, /最多放 11 张/);
  });
}

// ---------------------------------------------------------------------------
// 3. Strong-hint isolation, reload recovery (trace: []), legacy archival, edit
// ---------------------------------------------------------------------------
{
  const p = E.profile();
  const mG = adapter.mission(base, p);
  p.assisted = true;
  Ev.expose(p, mG, 3, true);
  await runLesson(p, (d, m) => adapter.reference(m, p));
  assert.equal(p.guidedComplete, true);
  assert.equal(p.mastered, false);

  // Exposed challenge variant 0 cannot grant mastery even after switching away and back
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
  assert.equal(p.assisted, true);
  await runLesson(p, (d, m) => adapter.reference(m, p));
  assert.equal(p.mastered, false);

  // Clean unexposed challenge variant 1 grants mastery
  p.phase = "challenge";
  p.variant = 1;
  const mC1 = adapter.mission(base, p);
  assert.equal(p.assisted, false);
  await runLesson(p, (d, m) => adapter.reference(m, p));
  assert.equal(p.mastered, true);

  const attemptCountBeforeReload = p.attempts.length;
  const reloaded = E.profile(JSON.parse(JSON.stringify(p)));
  adapter.reconcile(reloaded);
  const reloadedM = adapter.mission(base, reloaded);
  check("fixture 3a: strong-hint isolation and reload recovery (trace: []) survive E.profile round-trip", () => {
    assert.equal(reloaded.contentRevision, "2.2-01.1");
    assert.equal(reloaded.mastered, true);
    assert.equal(reloaded.attempts.length, attemptCountBeforeReload);
    assert.ok(reloaded.attempts.every((a) => Array.isArray(a.trace)));
    assert.ok(Object.keys(reloaded.townDrafts || {}).length >= 3);
    assert.equal(reloadedM.early.key, mC1.early.key);
  });
}

check("fixture 3b: legacy 1.8-01.1 profile is archived and does not inherit mastery", () => {
  const legacy = E.profile();
  legacy.contentRevision = "1.8-01.1";
  legacy.mastered = true;
  legacy.completed = true;
  legacy.guidedComplete = true;
  legacy.guidedEvidence = { id: "legacy-1", contentRevision: "1.8-01.1", success: true };

  const upgradedM = adapter.mission(base, legacy);
  assert.equal(upgradedM.contentRevision, "2.2-01.1");
  assert.equal(legacy.contentRevision, "2.2-01.1");
  assert.equal(legacy.mastered, false);
  assert.equal(legacy.completed, false);
  assert.equal(legacy.guidedComplete, false);
  assert.equal(legacy.contentArchives["1.8-01.1"].guidedEvidence.id, "legacy-1");
});

check("fixture 3c: edit supports select/replace, remove, undo, clear, and append-end", () => {
  const p = E.profile();
  const m = adapter.mission(base, p);
  adapter.edit(m, p, { action: "add", value: "move" });
  adapter.edit(m, p, { action: "add", value: "move" });
  const d = adapter.draft(p);
  const firstId = d.commands[0].id;
  adapter.edit(m, p, { action: "select", value: firstId });
  assert.equal(d.selected, firstId);
  adapter.edit(m, p, { action: "add", value: "collect" });
  assert.equal(d.commands[0].action, "collect");
  assert.equal(d.commands[0].id, firstId);
  assert.equal(d.selected, null);
  adapter.edit(m, p, { action: "undo" });
  assert.equal(d.commands[0].action, "move");
  adapter.edit(m, p, { action: "remove", value: firstId });
  assert.equal(d.commands.length, 1);
  adapter.edit(m, p, { action: "select", value: d.commands[0].id });
  adapter.edit(m, p, { action: "append-end" });
  assert.equal(d.selected, null);
  adapter.edit(m, p, { action: "clear" });
  assert.equal(d.commands.length, 0);
});

// ---------------------------------------------------------------------------
// 4. UI contract: builder(), render(), map()
// ---------------------------------------------------------------------------
check("fixture 4: UI exposes only move/collect, hides function tab, escapes HTML, and renders minimap labels", () => {
  const p = E.profile();
  const m = adapter.mission(base, p);
  adapter.reference(m, p);
  const view = adapter.builder(m, p, {
    running: false,
    notice: "提示<script>alert(1)</script>",
    playback: {
      event: {
        line: 2,
        programStep: "command-2",
        message: "第 2 行 collect()：已拾取 1 / 3 块木材。",
        state: { x: 2, y: 2, directionName: "E", collectedKeys: ["2,2"] }
      }
    }
  });

  assert.equal(view.hideFunctionTab, true);
  assert.equal(view.count, 9);
  assert.match(view.palette, /前进/);
  assert.match(view.palette, /拾取木材/);
  assert.equal(view.palette.includes("turn_left"), false);
  assert.equal(view.palette.includes("turn_right"), false);
  assert.match(view.list, /class="program-replace" data-lesson-action="select"/);
  assert.match(view.list, /data-lesson-action="remove"/);
  assert.match(view.list, /is-current/);
  assert.match(view.feedback, /&lt;script&gt;alert\(1\)&lt;\/script&gt;/);

  const html = adapter.render(m, p, {
    storage: "已自动保存",
    running: false,
    state: { x: 7, y: 2, dir: "E", collected: new Set(["2,2", "4,2", "5,2"]), completed: true }
  });
  for (const cls of [
    "early-heading", "early-phases", "early-goal", "foundation-rule",
    "parameter-support", "early-help-details", "parameter-code",
    "parameter-overview", "early-mastery"
  ]) {
    assert.ok(html.includes(cls), `render() must include CSS class ${cls}`);
  }
  assert.equal(html.includes("structured-program-overview"), false);
  assert.match(html, /已/);
  assert.match(html, /终/);
  assert.match(html, /屋/);
  assert.match(html, /→/);
});

// ---------------------------------------------------------------------------
// 5. world-scene.js non-sandbox (!diorama) render (<1500 meshes) & static guards
// ---------------------------------------------------------------------------
{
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
    toNonIndexed() { return { getAttribute: () => ({ array: new Float32Array(3), itemSize: 3 }) }; }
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
  let capturedScene = null;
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
  for (const file of [
    "signal-runner-node/town-rules.js",
    "signal-runner-node/world-props/registry.js",
    "signal-runner-node/world-props/town.js",
    "signal-runner-node/world-props/collectible.js",
    "signal-runner-node/world-props/delivery-house.js",
    "signal-runner-node/world-scene.js"
  ]) {
    vm.runInContext(await read(file), sceneCtx, { filename: file });
  }

  const canvas = {
    clientWidth: 960,
    clientHeight: 640,
    isConnected: true,
    getBoundingClientRect: () => ({ width: 960, height: 640 })
  };
  const scene = sceneCtx.CodeQuestWorldScene.create(canvas, {});
  assert.equal(scene.ok, true);

  function parseGrid(source, targets) {
    const beacons = new Map();
    const voids = new Set();
    const materials = new Map();
    let start = { x: 0, y: 0 };
    let relay = null;
    source.forEach((row, y) => [...row].forEach((tile, x) => {
      const k = `${x},${y}`;
      if (tile === "_") voids.add(k);
      if (tile === "s") materials.set(k, "sand");
      if (tile === "g") materials.set(k, "grass");
      if (tile === "S") start = { x, y };
      if (tile === "R") relay = { x, y };
    }));
    for (const t of targets) beacons.set(`${t.x},${t.y}`, { x: t.x, y: t.y });
    return {
      width: source[0].length,
      height: source.length,
      start,
      relay,
      voids,
      waters: new Set(),
      walls: new Set(),
      hazards: new Set(),
      materials,
      beacons
    };
  }

  const grid = parseGrid(guidedM.grid, guidedM.targetPositions);
  const simStart = { x: 1, y: 2, dir: "E", shield: 0, path: [], collected: new Set(), completed: false, grid };
  scene.render(simStart, guidedM, {});
  const rootStart = capturedScene.children[0];
  const meshesStart = sceneCtx.__cqp3d.meshes;
  const hasNonDioramaScenery = rootStart.children.some((n) => Math.abs(n.position.y + 0.72) < 1e-4);
  const startCollectibles = rootStart.children
    .filter((n) => n.userData?.kind === "collectible")
    .map((n) => ({ ...n.userData }));
  const houseStart = { ...rootStart.children.find((n) => n.userData?.kind === "delivery-house")?.userData };

  const simMid = {
    ...simStart,
    x: 5,
    y: 2,
    collected: new Set(["2,2", "4,2", "5,2"]),
    completed: false
  };
  scene.render(simMid, guidedM, {});
  const rootMid = capturedScene.children[0];
  const houseMid = { ...rootMid.children.find((n) => n.userData?.kind === "delivery-house")?.userData };

  const simDone = {
    ...simStart,
    x: 7,
    y: 2,
    collected: new Set(["2,2", "4,2", "5,2"]),
    completed: true
  };
  scene.render(simDone, guidedM, {});
  const rootDone = capturedScene.children[0];
  const meshesDone = sceneCtx.__cqp3d.meshes;
  const doneCollectibles = rootDone.children
    .filter((n) => n.userData?.kind === "collectible")
    .map((n) => ({ ...n.userData }));
  const houseDone = { ...rootDone.children.find((n) => n.userData?.kind === "delivery-house")?.userData };

  check("fixture 5a: world-scene non-diorama renders wood collectibles and instant-complete delivery-house (<1500 meshes)", () => {
    assert.ok(meshesStart > 0 && meshesStart < 1500, `start mesh count ${meshesStart} < 1500`);
    assert.ok(meshesDone > 0 && meshesDone < 1500, `done mesh count ${meshesDone} < 1500`);
    assert.equal(hasNonDioramaScenery, true, "non-diorama includes outer scenery");
    assert.equal(startCollectibles.length, 3);
    assert.ok(startCollectibles.every((d) => d.collectibleKind === "wood" && d.collected === false));
    assert.equal(doneCollectibles.length, 3);
    assert.ok(doneCollectibles.every((d) => d.collectibleKind === "wood" && d.collected === true));

    assert.equal(houseStart.progressive, false);
    assert.equal(houseStart.stage, "stakes");
    assert.equal(houseMid.stage, "stakes", "non-progressive house stays stakes until arrival at goalPad");
    assert.equal(houseDone.stage, "complete");
    assert.equal(houseDone.roofColor, "orange");

    // All 3 challenge variants render cleanly in non-diorama mode under 1500 meshes
    for (const variant of [0, 1, 2]) {
      const vp = E.profile();
      adapter.mission(base, vp);
      vp.phase = "challenge";
      vp.variant = variant;
      const vmMission = adapter.mission(base, vp);
      const vGrid = parseGrid(vmMission.grid, vmMission.targetPositions);
      const vSimDone = {
        x: vmMission.townLessonMeta.goalPad.x,
        y: vmMission.townLessonMeta.goalPad.y,
        dir: vmMission.startDir,
        shield: 0,
        path: [],
        collected: new Set(vmMission.targetPositions.map((pt) => `${pt.x},${pt.y}`)),
        completed: true,
        grid: vGrid
      };
      scene.render(vSimDone, vmMission, {});
      assert.ok(sceneCtx.__cqp3d.meshes < 1500, `variant ${variant} mesh count < 1500`);
      const vHouse = capturedScene.children[0].children.find((n) => n.userData?.kind === "delivery-house");
      assert.equal(vHouse?.userData?.progressive, false);
      assert.equal(vHouse?.userData?.stage, "complete");
    }
  });
}

// Static guard: zero .worldProps reads, zero .html/.js/.css literals, zero forbidden term
{
  const files = [
    "signal-runner-node/town-lessons/lesson-01.js",
    "signal-runner-node/town-lessons/lesson-01-ui.js"
  ];
  const forbiddenTerm = new RegExp(`\\b${"bea"}${"con"}\\b`, "i");
  const sources = await Promise.all(files.map(read));
  check("fixture 5b: lesson-01 files contain zero worldProps reads, zero asset literals, and zero forbidden terms", () => {
    for (let i = 0; i < files.length; i += 1) {
      const file = files[i];
      const src = sources[i];
      const stripped = src.replace(
        /"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|`(?:\\.|[^`\\])*`|\/\*[\s\S]*?\*\/|\/\/[^\n]*/g,
        (token) => (token.startsWith("/") ? " " : token)
      );
      assert.equal(/(?:\?\.|\.)\s*worldProps\b(?!\s*=(?!=))/.test(stripped), false, `${file} must not read .worldProps`);
      assert.equal(/\[\s*["'`]worldProps["'`]\s*\](?!\s*=(?!=))/.test(stripped), false, `${file} must not read ["worldProps"]`);
      assert.equal(/\{[^}]*\bworldProps\b[^}]*\}\s*=(?!=)/.test(stripped), false, `${file} must not destructure worldProps`);
      for (const match of src.matchAll(/(["'])([^"'\n]+)\1/g)) {
        assert.equal(/\.(?:css|html|js)(?:[?#].*)?$/i.test(match[2]), false, `${file} must not contain asset literal ${match[2]}`);
      }
      assert.equal(forbiddenTerm.test(src), false, `${file} must not mention forbidden term`);
    }
  });
}

console.log(`lesson-01: ${passed} checks passed.`);
