import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "../..");
const SRC = path.join(ROOT, "signal-runner-node");

const SCRIPTS_STANDARD = [
  "vendor/skulpt-1.2.0.min.js",
  "vendor/three.global.js",
  "world-rules.js",
  "town-rules.js",
  "town-actions/registry.js",
  "town-actions/mail.js",
  "learning-evidence.js",
  "early-lessons.js",
  "structured-lessons.js",
  "v16-course-overrides.js",
  "course-data.js",
  "python-runtime-core.js",
  "data-lessons.js",
  "data-lessons-ui.js",
  "world-props/registry.js",
  "world-props/town.js",
  "world-props/bakery.js",
  "world-props/windmill.js",
  "world-props/plank-bridge.js",
  "world-props/canal.js",
  "world-props/mailbox.js",
  "world-props/collectible.js",
  "world-scene.js",
  "town-lessons/lesson-23.js",
  "town-lessons/lesson-23-ui.js"
];

function createCanvas2DContextMock() {
  const base = {
    fillStyle: "",
    strokeStyle: "",
    font: "",
    textAlign: "center",
    textBaseline: "middle",
    lineWidth: 1,
    globalAlpha: 1,
    shadowColor: "",
    shadowBlur: 0,
    shadowOffsetX: 0,
    shadowOffsetY: 0,
    clearRect() {},
    fillRect() {},
    strokeRect() {},
    beginPath() {},
    closePath() {},
    moveTo() {},
    lineTo() {},
    quadraticCurveTo() {},
    bezierCurveTo() {},
    arc() {},
    ellipse() {},
    rect() {},
    roundRect() {},
    fill() {},
    stroke() {},
    clip() {},
    fillText() {},
    strokeText() {},
    save() {},
    restore() {},
    translate() {},
    rotate() {},
    scale() {},
    setTransform() {},
    resetTransform() {},
    drawImage() {},
    createImageData(w = 4, h = 4) {
      return { width: w, height: h, data: new Uint8ClampedArray(w * h * 4) };
    },
    getImageData(x = 0, y = 0, w = 4, h = 4) {
      return { width: w, height: h, data: new Uint8ClampedArray(w * h * 4) };
    },
    putImageData() {},
    measureText(text) {
      return { width: String(text || "").length * 10 };
    },
    createLinearGradient() {
      return { addColorStop() {} };
    },
    createRadialGradient() {
      return { addColorStop() {} };
    }
  };
  return new Proxy(base, {
    get(target, prop) {
      if (prop in target) return target[prop];
      return () => {};
    }
  });
}

function makeFakeElement(tag) {
  if (tag === "canvas") {
    return {
      width: 640,
      height: 420,
      clientWidth: 640,
      clientHeight: 420,
      style: {},
      parentElement: { clientWidth: 640, clientHeight: 420 },
      getBoundingClientRect: () => ({ left: 0, top: 0, width: 640, height: 420 }),
      addEventListener() {},
      removeEventListener() {},
      getContext() {
        return createCanvas2DContextMock();
      }
    };
  }
  return {
    tagName: String(tag || "div").toUpperCase(),
    style: {},
    children: [],
    clientWidth: 640,
    clientHeight: 420,
    textContent: "",
    innerHTML: "",
    setAttribute() {},
    getAttribute() { return ""; },
    appendChild(child) { this.children.push(child); return child; },
    remove() {},
    querySelector() { return null; },
    addEventListener() {},
    removeEventListener() {},
    classList: { add() {}, remove() {}, toggle() {} }
  };
}

function createFakeDocument() {
  return {
    createElement: (tag) => makeFakeElement(tag),
    createElementNS: (_ns, tag) => makeFakeElement(tag)
  };
}

function installStubRenderer(THREE, renderedScenes) {
  class StubRenderer {
    constructor() {
      this.domElement = makeFakeElement("canvas");
      this.shadowMap = { enabled: false, type: null };
      this.outputColorSpace = null;
      this.toneMapping = null;
      this.toneMappingExposure = 1;
    }
    setSize() {}
    setPixelRatio() {}
    setClearColor() {}
    render(scene) {
      if (scene) renderedScenes.push(scene);
    }
    dispose() {}
  }
  const overridden = Object.create(THREE);
  overridden.WebGLRenderer = StubRenderer;
  return overridden;
}

function createHarness(scriptList = SCRIPTS_STANDARD) {
  const warnings = [];
  const errors = [];
  const renderedScenes = [];
  const fakeDoc = createFakeDocument();

  const consoleProxy = {
    log: (...args) => console.log(...args),
    info: (...args) => console.info(...args),
    debug: () => {},
    warn: (...args) => warnings.push(args.map(String).join(" ")),
    error: (...args) => errors.push(args.map(String).join(" "))
  };

  const sandbox = {
    document: fakeDoc,
    console: consoleProxy,
    requestAnimationFrame: () => 1,
    cancelAnimationFrame: () => {},
    addEventListener() {},
    removeEventListener() {},
    devicePixelRatio: 1,
    performance: { now: () => Date.now() },
    setTimeout,
    clearTimeout,
    URLSearchParams,
    Map,
    Set,
    Math,
    JSON,
    Object,
    Array,
    Number,
    String,
    Boolean,
    RegExp,
    Error,
    Promise
  };
  sandbox.window = sandbox;
  sandbox.globalThis = sandbox;
  sandbox.self = sandbox;
  sandbox.location = { search: "?debug3d=1" };

  vm.createContext(sandbox);
  for (const rel of scriptList) {
    const abs = path.join(SRC, rel);
    const code = fs.readFileSync(abs, "utf8");
    vm.runInContext(code, sandbox, { filename: rel });
    if (rel === "vendor/three.global.js" && sandbox.THREE) {
      sandbox.THREE = installStubRenderer(sandbox.THREE, renderedScenes);
    }
  }
  return { root: sandbox, warnings, errors, renderedScenes };
}

function autoShrubCheck(x, y) {
  // Exact hash2 formula in world-scene.js (x+4, y+11) % 11 === 0
  const n = (Math.imul(x + 4, 73856093) ^ Math.imul(y + 11, 19349663)) >>> 0;
  return (n % 97) % 11 === 0;
}

function getBaseMission(root) {
  const list = root.SignalRunnerCourseData?.missions || [];
  const base = list.find((item) => item.lessonNo === 23);
  assert.ok(base, "course-data.js must contain lessonNo === 23");
  return base;
}

function countSceneMeshes(scene) {
  let meshes = 0;
  scene.traverse((obj) => {
    if (obj?.isMesh) meshes += 1;
  });
  return meshes;
}

function parseGridForScene(m) {
  const source = m.grid;
  const data = {
    width: source[0].length,
    height: source.length,
    start: { ...(m.startOverride || { x: 0, y: 0 }) },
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
      const k = `${x},${y}`;
      if (tile === "_" || tile === " ") data.voids.add(k);
      if (tile === "~") {
        data.voids.add(k);
        data.waters.add(k);
      }
      if (tile === "s") data.materials.set(k, "sand");
      if (tile === "g") data.materials.set(k, "grass");
      if (tile === "S") data.start = { x, y };
      if (tile === "#") data.walls.add(k);
      if (tile === "H") data.hazards.add(k);
      if (tile === "B") data.beacons.set(k, { x, y });
      if (tile === "R") data.relay = { x, y };
    });
  });
  for (const tp of m.targetPositions || []) {
    const k = `${tp.x},${tp.y}`;
    if (!data.beacons.has(k)) data.beacons.set(k, { x: tp.x, y: tp.y });
  }
  return data;
}

function buildReferenceDraft(L, m, p) {
  return L.reference(m, p);
}

function makeProfile(Early, revision, overrides = {}) {
  return Early.profile({
    version: Early.version,
    contentRevision: revision,
    ...overrides
  });
}

async function runStaticHygieneChecks() {
  const readPatterns = [
    /(?:\?\.|\.)\s*worldProps\b(?!\s*=(?!=))/g,
    /\[\s*["'`]worldProps["'`]\s*\](?!\s*=(?!=))/g,
    /\{[^}]*\bworldProps\b[^}]*\}\s*=(?!=)/g
  ];
  const files = [
    "signal-runner-node/town-lessons/lesson-23.js",
    "signal-runner-node/town-lessons/lesson-23-ui.js"
  ];
  for (const rel of files) {
    const text = fs.readFileSync(path.join(ROOT, rel), "utf8");
    const stripped = text.replace(/\/\/[^\n]*/g, "").replace(/\/\*[\s\S]*?\*\//g, "");
    for (const pat of readPatterns) {
      assert.equal(pat.test(stripped), false, `${rel} must not read .worldProps`);
    }
    assert.equal(
      /['"`][^'"`\n]*\.(?:js|html|css|png|webp|svg|woff2)\b[^'"`\n]*['"`]/i.test(text),
      false,
      `${rel} must not contain asset extension string literals`
    );
    assert.equal(/\bbeacon\b/i.test(text), false, `${rel} must not contain beacon`);
    assert.equal(/宝石/.test(text), false, `${rel} must not contain 宝石`);
    assert.equal(/中继站/.test(text), false, `${rel} must not contain 中继站`);
  }
  console.log("  [PASS] static hygiene checks (zero .worldProps reads, zero asset extensions, zero beacon/宝石/中继站)");
}

async function runContractAndOrderTests() {
  const { root } = createHarness(SCRIPTS_STANDARD);
  const L = root.CodeQuestTownLesson23;
  const UI = root.CodeQuestTownLesson23UI;
  const SL = root.CodeQuestStructuredLessons;
  const Ev = root.CodeQuestEvidence;

  assert.ok(L, "CodeQuestTownLesson23 exported");
  assert.ok(UI, "CodeQuestTownLesson23UI exported");
  assert.equal(L.LESSON_NO, 23);
  assert.equal(L.revision, "2.2-23.1");
  assert.equal(L.draft.length, 1, "draft(p) must declare 1 argument");
  assert.equal(L.compile.length, 2, "compile(m, d, Sk = root.Sk) must declare 2 arguments");
  assert.equal(SL.get(23), L, "supersede(23, adapter) must register active lesson 23");
  assert.equal(SL.getVariant("2.2", 23), L, 'registerVariant("2.2", 23, adapter) must register v2.2');
  assert.equal(SL.forRevision("2.2-23.1", 23), L);
  assert.notEqual(SL.forRevision("1.8-23.3", 23), L, "legacy 1.8 revision must not match v2.2 adapter");
  assert.equal(SL.forRevision("1.8-23.3", 23) ?? null, null, "legacy 1.8 revision must not resolve via forRevision");

  // Also test reverse UI/adapter script load order
  const reversedScripts = SCRIPTS_STANDARD.slice();
  const idx23 = reversedScripts.indexOf("town-lessons/lesson-23.js");
  const idxUi = reversedScripts.indexOf("town-lessons/lesson-23-ui.js");
  reversedScripts[idx23] = "town-lessons/lesson-23-ui.js";
  reversedScripts[idxUi] = "town-lessons/lesson-23.js";
  const rev = createHarness(reversedScripts);
  assert.ok(rev.root.CodeQuestTownLesson23 && rev.root.CodeQuestTownLesson23UI);
  assert.equal(rev.root.CodeQuestStructuredLessons.get(23), rev.root.CodeQuestTownLesson23);

  // Also test without v16-course-overrides.js
  const withoutOverrides = createHarness(
    SCRIPTS_STANDARD.filter((s) => s !== "v16-course-overrides.js")
  );
  const baseNoOv = getBaseMission(withoutOverrides.root);
  const pNoOv = makeProfile(
    withoutOverrides.root.CodeQuestEarlyLessons,
    withoutOverrides.root.CodeQuestTownLesson23.revision
  );
  const mNoOv = withoutOverrides.root.CodeQuestTownLesson23.mission(baseNoOv, pNoOv);
  assert.equal(mNoOv.town.collectibleKind, "letter");

  // Check draft purity & fingerprint sensitivity
  const base = getBaseMission(root);
  const p = makeProfile(root.CodeQuestEarlyLessons, L.revision);
  const m = L.mission(base, p);
  const fp0 = Ev.fingerprint(m);

  for (const shop of m.townLessonMeta.shopNames) {
    const res = L.edit(m, p, { field: `addr:${shop}`, value: `${m.townLessonMeta.addressBook[shop][0]},${m.townLessonMeta.addressBook[shop][1]}` });
    assert.equal(res.reset, true);
    assert.equal(Ev.fingerprint(m), fp0, "editing addressBook must not mutate fingerprint");
  }
  L.edit(m, p, { field: "lookupMode", value: "get" });
  L.edit(m, p, { field: "lookupKey", value: "target" });
  L.edit(m, p, { field: "guardMode", value: "if_else" });
  L.edit(m, p, { action: "add", value: "move" });
  L.edit(m, p, { action: "add", value: "collect" });
  const addedId = L.draft(p).commands[1].id;
  L.edit(m, p, { action: "select", value: addedId });
  L.edit(m, p, { action: "add", value: "dispatch_loop" });
  assert.equal(L.draft(p).commands[1].action, "dispatch_loop", "select + add replaces selected step");
  L.edit(m, p, { action: "undo" });
  assert.equal(L.draft(p).commands[1].action, "collect", "undo restores replaced step");
  L.edit(m, p, { action: "remove", value: addedId });
  L.edit(m, p, { action: "clear" });
  assert.equal(Ev.fingerprint(m), fp0, "no draft operation may mutate mission fingerprint");

  // Mutating world inputs MUST change fingerprint
  const cloneMailbox = JSON.parse(JSON.stringify(m));
  cloneMailbox.town.mailboxes[0].at.x += 1;
  assert.notEqual(Ev.fingerprint(cloneMailbox), fp0, "mutating mailbox coordinate must change fingerprint");

  const cloneInv = JSON.parse(JSON.stringify(m));
  cloneInv.town.inventory.letter = 5;
  assert.notEqual(Ev.fingerprint(cloneInv), fp0, "mutating inventory must change fingerprint");

  const cloneReqs = JSON.parse(JSON.stringify(m));
  cloneReqs.lessonInputs.requests.push("extra");
  assert.notEqual(Ev.fingerprint(cloneReqs), fp0, "mutating lessonInputs.requests must change fingerprint");

  // Limit enforcement test
  const limitedM = { ...m, limit: 2 };
  L.edit(limitedM, p, { action: "add", value: "move" });
  L.edit(limitedM, p, { action: "add", value: "collect" });
  const over = L.edit(limitedM, p, { action: "add", value: "report" });
  assert.equal(over.reset, false);
  assert.ok(over.notice.includes("最多放 2 张"), "limit cap must block exceeding card limit");

  console.log("  [PASS] contract, registration order, draft purity, undo/limit & fingerprint invariants");
}

async function runWorldAnd3DValidationTests() {
  const { root, warnings, errors, renderedScenes } = createHarness(SCRIPTS_STANDARD);
  const L = root.CodeQuestTownLesson23;
  const Ev = root.CodeQuestEvidence;
  const base = getBaseMission(root);

  const specs = [
    { phase: "guided", variant: 0, label: "guided" },
    { phase: "challenge", variant: 0, label: "challenge-0" },
    { phase: "challenge", variant: 1, label: "challenge-1" },
    { phase: "challenge", variant: 2, label: "challenge-2" }
  ];

  const fingerprints = new Set();
  const shopOrders = new Set();

  for (const spec of specs) {
    const p = makeProfile(root.CodeQuestEarlyLessons, L.revision, {
      phase: spec.phase,
      variant: spec.variant
    });
    const m = L.mission(base, p);

    assert.equal(Boolean(m.town?.diorama), false, `${spec.label} must use full island (!town.diorama)`);
    assert.ok(m.grid.length >= 9, `${spec.label} grid height >= 9`);
    assert.ok(m.grid[0].length >= 10, `${spec.label} grid width >= 10`);
    assert.equal(m.town.collectibleKind, "letter");
    assert.equal(m.town.inventory.letter, m.townLessonMeta.expectedDeliveries.length);
    assert.equal(m.required, 1);

    root.CodeQuestWorldRules.validate(m, m.terrain);
    root.CodeQuestTownRules.validate(m.town, m.grid);

    const missingKeys = m.townLessonMeta.requests.filter((k) => !m.townLessonMeta.shopNames.includes(k));
    assert.ok(missingKeys.length >= 1, `${spec.label} must include at least 1 unlisted request`);

    for (const sc of m.worldProps || []) {
      if (sc.facing !== undefined) {
        assert.equal(sc.facing, "E", `${spec.label} scenery ${sc.kind} must use +Z facing ("E")`);
      }
      if (sc.at) {
        const tile = m.grid[sc.at.y]?.[sc.at.x];
        if (tile === "g") {
          assert.equal(
            autoShrubCheck(sc.at.x, sc.at.y),
            false,
            `${spec.label} scenery ${sc.kind} at (${sc.at.x},${sc.at.y}) collides with auto-shrub`
          );
        }
      }
    }
    for (const mb of m.town.mailboxes || []) {
      const tile = m.grid[mb.at.y]?.[mb.at.x];
      if (tile === "g") {
        assert.equal(
          autoShrubCheck(mb.at.x, mb.at.y),
          false,
          `${spec.label} mailbox ${mb.address} at (${mb.at.x},${mb.at.y}) collides with auto-shrub`
        );
      }
    }

    fingerprints.add(Ev.fingerprint(m));
    shopOrders.add(m.townLessonMeta.shopNames.join("|"));

    // Build and inspect 3D scene across initial, post-collect, and post-deliver states
    const targetCanvas = root.document.createElement("canvas");
    const viewer = root.CodeQuestWorldScene.create(targetCanvas, {});
    const initialTown = root.CodeQuestTownRules.initialState(m.town);
    const parsedGrid = parseGridForScene(m);
    const makeSim = (x, y, dir, collectedArr, townState) => ({
      grid: parsedGrid,
      x,
      y,
      dir,
      energy: m.energy,
      required: m.required,
      collected: new Set(collectedArr),
      path: [],
      shield: 0,
      town: townState
    });

    viewer.render(makeSim(m.startOverride.x, m.startOverride.y, m.startDir, [], initialTown), m);
    assert.equal(errors.length, 0, `3D rendering produced errors: ${errors.join(" | ")}`);
    const sceneInitial = renderedScenes[renderedScenes.length - 1];
    assert.ok(sceneInitial, `${spec.label} must render initial 3D scene`);
    const initialMeshes = countSceneMeshes(sceneInitial);
    assert.ok(initialMeshes > 0 && initialMeshes < 1500, `${spec.label} mesh count ${initialMeshes} must be < 1500`);
    assert.ok(root.__cqp3d && root.__cqp3d.meshes < 1500, `${spec.label} __cqp3d.meshes (${root.__cqp3d?.meshes}) must be < 1500`);

    const postCollectTown = root.CodeQuestTownRules.initialState(m.town);
    const bagPos = m.targetPositions[0];
    viewer.render(makeSim(bagPos.x, bagPos.y, m.startDir, [`${bagPos.x},${bagPos.y}`], postCollectTown), m);
    assert.ok(countSceneMeshes(renderedScenes[renderedScenes.length - 1]) < 1500);

    const postDeliverTown = JSON.parse(JSON.stringify(postCollectTown));
    for (const mb of postDeliverTown.mailboxes) mb.delivered = true;
    postDeliverTown.inventory.letter = 0;
    viewer.render(makeSim(bagPos.x, bagPos.y, "S", [`${bagPos.x},${bagPos.y}`], postDeliverTown), m);
    assert.ok(countSceneMeshes(renderedScenes[renderedScenes.length - 1]) < 1500);
    assert.ok(root.__cqp3d.meshes < 1500);
  }

  assert.equal(fingerprints.size, 4, "Guided + 3 Challenge variants must produce 4 distinct fingerprints");
  assert.equal(shopOrders.size, 4, "Guided + 3 Challenge variants must reorder address_book keys");
  assert.equal(warnings.length, 0, `3D rendering produced warnings: ${warnings.join(" | ")}`);
  assert.equal(errors.length, 0, `3D rendering produced errors: ${errors.join(" | ")}`);

  console.log("  [PASS] full-island rules, scenery/mailbox auto-shrub checks, reordered keys & 3D (<1500 meshes, 0 warnings)");
}

async function runGameplayAndMasteryTests() {
  const { root } = createHarness(SCRIPTS_STANDARD);
  const L = root.CodeQuestTownLesson23;
  const Early = root.CodeQuestEarlyLessons;
  const base = getBaseMission(root);

  const p = makeProfile(Early, L.revision);
  const mGuided = L.mission(base, p);
  const dGuided = buildReferenceDraft(L, mGuided, p);

  const execGuided = await L.compile(mGuided, dGuided);
  assert.equal(execGuided.error, null, `Guided compile error: ${execGuided.error}`);
  assert.equal(execGuided.reorderedCheck?.ok, true, "Guided reordered address_book keys check must pass");
  const attGuided = L.assess(mGuided, dGuided, execGuided, false);
  assert.equal(attGuided.worldSuccess, true);
  assert.equal(attGuided.conceptSuccess, true);
  assert.equal(attGuided.success, true, `Guided assess failed: ${attGuided.failure}`);
  assert.equal(attGuided.town.collectedLetters, true);
  assert.equal(attGuided.town.skipWarningsLogged, true);
  assert.deepEqual(attGuided.town.deliveredNames, mGuided.townLessonMeta.expectedDeliveries);
  assert.deepEqual(attGuided.town.skipped, mGuided.townLessonMeta.missingRequests);
  L.record(p, attGuided);
  assert.equal(p.guidedComplete, true);
  assert.equal(p.mastered, false);

  // Alternative valid solution: omit optional trailing report, add benign turns before collect
  const dAlt = JSON.parse(JSON.stringify(dGuided));
  dAlt.commands = [
    { id: 1, action: "left" },
    { id: 2, action: "right" },
    { id: 3, action: "move" },
    { id: 4, action: "collect" },
    { id: 5, action: "dispatch_loop" }
  ];
  const execAlt = await L.compile(mGuided, dAlt);
  const attAlt = L.assess(mGuided, dAlt, execAlt, false);
  assert.equal(attAlt.success, true, `Alternative solution should pass: ${attAlt.failure}`);

  // All 3 challenge variants pass cleanly and reach mastered after >=2 independent variants
  p.phase = "challenge";
  for (const variant of [0, 1, 2]) {
    p.variant = variant;
    const mCh = L.mission(base, p);
    const dCh = buildReferenceDraft(L, mCh, p);
    const execCh = await L.compile(mCh, dCh);
    assert.equal(execCh.error, null, `Challenge ${variant} error: ${execCh.error}`);
    assert.equal(execCh.reorderedCheck?.ok, true, `Challenge ${variant} reordered check failed`);
    const attCh = L.assess(mCh, dCh, execCh, false);
    assert.equal(attCh.worldSuccess, true, `Challenge ${variant} worldSuccess failed: ${attCh.failure}`);
    assert.equal(attCh.conceptSuccess, true, `Challenge ${variant} conceptSuccess failed: ${attCh.failure}`);
    assert.equal(attCh.success, true, `Challenge ${variant} failed: ${attCh.failure}`);
    L.record(p, attCh);
  }
  assert.equal(p.mastered, true, "Lesson 23 must reach mastered after guided + independent challenges");

  // Reload recovery test
  const serialized = JSON.parse(JSON.stringify(p));
  const restored = Early.profile(serialized);
  L.reconcile(restored);
  assert.equal(restored.mastered, true, "Reloaded mastered profile must remain mastered after reconcile");
  assert.equal(restored.guidedComplete, true);

  console.log("  [PASS] Guided + Challenge 0/1/2 mastery, reordered-dict verification, alt solution & reload recovery");
}

async function runAntiMisconceptionAndFailureTests() {
  const { root } = createHarness(SCRIPTS_STANDARD);
  const L = root.CodeQuestTownLesson23;
  const Early = root.CodeQuestEarlyLessons;
  const base = getBaseMission(root);

  const freshGuided = () => {
    const p = makeProfile(Early, L.revision);
    const m = L.mission(base, p);
    const d = buildReferenceDraft(L, m, p);
    return { p, m, d };
  };

  // 1. Direct unguarded address_book[target] triggers real Python KeyError
  {
    const { m, d } = freshGuided();
    d.lookupMode = "bracket";
    const exec = await L.compile(m, d);
    assert.ok(exec.error && /KeyError/.test(exec.error), `Expected KeyError on bracket lookup, got: ${exec.error}`);
    const att = L.assess(m, d, exec, false);
    assert.equal(att.worldSuccess, false);
    assert.equal(att.success, false);
    assert.ok(/KeyError/.test(att.failure));
  }

  // 2. Hardcoded lookupMode="fixed" fails
  {
    const { m, d } = freshGuided();
    d.lookupMode = "fixed";
    const exec = await L.compile(m, d);
    const att = L.assess(m, d, exec, false);
    assert.equal(att.worldSuccess, false);
    assert.equal(att.success, false);
  }

  // 3. Wrong lookupKey ("__wrong__" or hardcoded shop name) fails
  {
    const { m, d } = freshGuided();
    d.lookupKey = "__wrong__";
    const exec = await L.compile(m, d);
    const att = L.assess(m, d, exec, false);
    assert.equal(att.worldSuccess, false);
    assert.equal(att.success, false);
  }

  // 4. guardMode="if_only" (forgetting else skip warning) fails concept check
  {
    const { m, d } = freshGuided();
    d.guardMode = "if_only";
    const exec = await L.compile(m, d);
    assert.equal(exec.error, null);
    const att = L.assess(m, d, exec, false);
    assert.equal(att.town.skipWarningsLogged, false);
    assert.equal(att.conceptSuccess, false);
    assert.equal(att.success, false);
    assert.ok(/else|缺键处理|跳过/.test(att.failure));
  }

  // 5. guardMode="no_guard" (reading None[0] without None check) hits real TypeError
  {
    const { m, d } = freshGuided();
    d.guardMode = "no_guard";
    const exec = await L.compile(m, d);
    assert.ok(exec.error && /None/.test(exec.error), `Expected None/TypeError failure, got: ${exec.error}`);
    const att = L.assess(m, d, exec, false);
    assert.equal(att.worldSuccess, false);
    assert.equal(att.success, false);
  }

  // 6. Dictionary value mutation (swapping two shop coordinates) changes Nova's physical destination -> mismatched deliver
  {
    const { m, d } = freshGuided();
    const [s0, s1] = m.townLessonMeta.shopNames;
    const orig0 = d.addressBook[s0];
    d.addressBook[s0] = d.addressBook[s1];
    d.addressBook[s1] = orig0;
    const exec = await L.compile(m, d);
    const att = L.assess(m, d, exec, false);
    assert.equal(att.worldSuccess, false);
    assert.equal(att.success, false);
    assert.ok(att.town.deliveries.some((item) => item.matched === false), "Swapped coordinates must lead to wrong mailbox");
    assert.ok(/投递偏离/.test(att.failure));
  }

  // 7. Missing collect() before dispatch fails
  {
    const { m, d } = freshGuided();
    d.commands = [
      { id: 1, action: "move" },
      { id: 2, action: "dispatch_loop" }
    ];
    const exec = await L.compile(m, d);
    const att = L.assess(m, d, exec, false);
    assert.equal(att.worldSuccess, false);
    assert.equal(att.success, false);
  }

  // 8. Manual deliver without dispatch_loop fails
  {
    const { m, d } = freshGuided();
    d.commands = [
      { id: 1, action: "move" },
      { id: 2, action: "collect" },
      { id: 3, action: "deliver" }
    ];
    const exec = await L.compile(m, d);
    const att = L.assess(m, d, exec, false);
    assert.equal(att.worldSuccess, false);
    assert.equal(att.success, false);
  }

  // 9. Unfilled pre-run validation: preview works safely, non-preview throws Chinese errors
  {
    const { m, d } = freshGuided();
    assert.ok(L.source(m, { ...d, commands: [] }, true).includes("address_book"));
    assert.throws(() => L.source(m, { ...d, commands: [] }, false), /选择指令/);
    assert.throws(() => L.source(m, { ...d, addressBook: {} }, false), /小镇地址簿/);
    assert.throws(() => L.source(m, { ...d, lookupMode: "" }, false), /查表方式/);
    assert.throws(() => L.source(m, { ...d, guardMode: "" }, false), /缺键处理方式/);
  }

  console.log("  [PASS] anti-misconceptions (KeyError, fixed key, if_only, no_guard, swapped coords, missing collect/loop, pre-run)");
}

async function runHintIsolationAndArchivalTests() {
  const { root } = createHarness(SCRIPTS_STANDARD);
  const L = root.CodeQuestTownLesson23;
  const Early = root.CodeQuestEarlyLessons;
  const base = getBaseMission(root);

  // Strong-hint isolation
  const p = makeProfile(Early, L.revision);
  const mG = L.mission(base, p);
  const dG = buildReferenceDraft(L, mG, p);
  const attG = L.assess(mG, dG, await L.compile(mG, dG), true);
  L.record(p, attG);
  assert.equal(p.guidedComplete, true);
  assert.equal(p.mastered, false);

  p.phase = "challenge";
  p.variant = 0;
  const mC0 = L.mission(base, p);
  const dC0 = buildReferenceDraft(L, mC0, p);
  const attC0Assisted = L.assess(mC0, dC0, await L.compile(mC0, dC0), true);
  L.record(p, attC0Assisted);
  assert.equal(p.mastered, false, "Assisted challenge pass must NOT grant mastery");

  // Solve two unassisted challenge variants -> mastered
  for (const variant of [1, 2]) {
    p.variant = variant;
    const mC = L.mission(base, p);
    const dC = buildReferenceDraft(L, mC, p);
    const attC = L.assess(mC, dC, await L.compile(mC, dC), false);
    L.record(p, attC);
  }
  assert.equal(p.mastered, true, "Two independent unassisted challenge passes must grant mastery");

  // 1.8 archival isolation (both 1.8-23.3 and 1.7-23-evidence)
  for (const legacyRev of ["1.8-23.3", "1.7-23-evidence"]) {
    const legacyRaw = {
      version: Early.version,
      contentRevision: legacyRev,
      phase: "challenge",
      variant: 1,
      completed: true,
      guidedComplete: true,
      mastered: true,
      attempts: [{ contentRevision: legacyRev, success: true }],
      transferEvidence: { legacyFp: { contentRevision: legacyRev, success: true } },
      dataDrafts: { 23: { routes: { a: "1,1" }, lookupMode: "get" } }
    };
    const archived = Early.profile(legacyRaw);
    L.mission(base, archived);
    L.reconcile(archived);
    assert.equal(archived.contentRevision, L.revision);
    assert.equal(archived.mastered, false, `${legacyRev} mastery must be archived`);
    assert.equal(archived.guidedComplete, false, `${legacyRev} guidedComplete must be archived`);
    assert.equal(archived.completed, false, `${legacyRev} completed must be archived`);
    assert.equal(archived.phase, "guided");
    assert.ok(archived.contentArchives?.[legacyRev], `${legacyRev} must be archived in contentArchives`);
  }

  console.log("  [PASS] strong-hint isolation & 1.8-23.* archival isolation");
}

async function runUiAndXssTests() {
  const { root } = createHarness(SCRIPTS_STANDARD);
  const L = root.CodeQuestTownLesson23;
  const Early = root.CodeQuestEarlyLessons;
  const base = getBaseMission(root);

  const p = makeProfile(Early, L.revision);
  const m = L.mission(base, p);
  const d = buildReferenceDraft(L, m, p);
  const exec = await L.compile(m, d);
  const att = L.assess(m, d, exec, false);
  L.record(p, att);

  const xssPayload = '<img src=x onerror=alert("xss")>';
  const badAttempt = {
    ...att,
    failure: xssPayload,
    events: [{ stepLabel: xssPayload, message: xssPayload, state: att.events?.[0]?.state }]
  };
  p.attempts = [badAttempt];

  const html = L.render(m, p, { storage: xssPayload });
  assert.ok(html.includes("小镇地址簿"), "render must include dictionary card heading");
  assert.ok(html.includes('data-lesson-field="addr:'), "render must expose addr: selects");
  assert.ok(html.includes('data-lesson-field="lookupMode"'), "render must expose lookupMode select");
  assert.ok(html.includes('data-lesson-field="guardMode"'), "render must expose guardMode select");
  assert.ok(html.includes("（未登记）"), "render must mark unlisted requests clearly");
  assert.ok(html.includes('<svg class="early-map parameter-map"'), "render must embed 2D SVG map");
  assert.equal(html.includes("<img src=x"), false, "XSS payload must be escaped in render output");
  assert.ok(html.includes("&lt;img src=x onerror=alert(&quot;xss&quot;)&gt;"));

  const built = L.builder(m, p, {
    notice: xssPayload,
    playback: { event: { programStep: "command-1", line: 1, message: xssPayload, state: att.events?.[att.events.length - 1]?.state } }
  });
  assert.equal(built.hideFunctionTab, true);
  assert.equal(built.functionTabLabel, "地址簿");
  assert.ok(typeof built.palette === "string" && built.palette.includes("dispatch_loop"));
  assert.ok(typeof built.list === "string" && built.list.includes("address_book.get(target)"));
  assert.equal(built.feedback.includes("<img src=x"), false, "XSS payload must be escaped in builder feedback");

  console.log("  [PASS] UI dictionary card, SVG map, builder contracts & XSS escaping");
}

async function main() {
  console.log("Running Lesson 23 (v2.2-23.1) verification suite...");
  await runStaticHygieneChecks();
  await runContractAndOrderTests();
  await runWorldAnd3DValidationTests();
  await runGameplayAndMasteryTests();
  await runAntiMisconceptionAndFailureTests();
  await runHintIsolationAndArchivalTests();
  await runUiAndXssTests();
  console.log("All Lesson 23 checks PASSED.");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
