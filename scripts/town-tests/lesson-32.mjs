#!/usr/bin/env node
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";

const ROOT = path.resolve(import.meta.dirname, "../..");
const RUNNER_DIR = path.join(ROOT, "signal-runner-node");

function loadScript(ctx, relPath) {
  const fullPath = path.join(RUNNER_DIR, relPath);
  const code = fs.readFileSync(fullPath, "utf8");
  vm.runInContext(code, ctx, { filename: fullPath });
}

function makeCanvas2dContext() {
  return {
    fillStyle: "#000000",
    strokeStyle: "#000000",
    lineWidth: 1,
    font: "12px sans-serif",
    textAlign: "left",
    textBaseline: "alphabetic",
    clearRect() {},
    fillRect() {},
    strokeRect() {},
    beginPath() {},
    closePath() {},
    moveTo() {},
    lineTo() {},
    arc() {},
    ellipse() {},
    roundRect() {},
    quadraticCurveTo() {},
    fill() {},
    stroke() {},
    save() {},
    restore() {},
    translate() {},
    rotate() {},
    scale() {},
    fillText() {},
    strokeText() {},
    measureText(text) {
      return { width: String(text || "").length * 10 };
    },
    createLinearGradient() {
      return { addColorStop() {} };
    },
    createRadialGradient() {
      return { addColorStop() {} };
    },
    getImageData() {
      return { data: new Uint8ClampedArray(16) };
    },
    putImageData() {}
  };
}

function makeFakeElement(tagName) {
  const children = [];
  const classSet = new Set();
  const el = {
    tagName: String(tagName || "DIV").toUpperCase(),
    style: {},
    dataset: {},
    width: 512,
    height: 320,
    clientWidth: 800,
    clientHeight: 520,
    children,
    classList: {
      add(...names) { names.forEach((n) => classSet.add(n)); },
      remove(...names) { names.forEach((n) => classSet.delete(n)); },
      contains(name) { return classSet.has(name); },
      toggle(name, force) {
        if (force === undefined) {
          if (classSet.has(name)) { classSet.delete(name); return false; }
          classSet.add(name); return true;
        }
        if (force) classSet.add(name);
        else classSet.delete(name);
        return Boolean(force);
      }
    },
    appendChild(child) {
      children.push(child);
      return child;
    },
    removeChild(child) {
      const idx = children.indexOf(child);
      if (idx >= 0) children.splice(idx, 1);
      return child;
    },
    setAttribute(k, v) {
      this[k] = v;
    },
    getAttribute(k) {
      return this[k] ?? null;
    },
    addEventListener() {},
    removeEventListener() {},
    getBoundingClientRect() {
      return { left: 0, top: 0, width: 800, height: 520, right: 800, bottom: 520 };
    },
    getContext(kind) {
      if (kind === "2d") return makeCanvas2dContext();
      return null;
    },
    querySelector() { return null; },
    querySelectorAll() { return []; }
  };
  return el;
}

function createRuntimeContext({ with3d = false } = {}) {
  const warnings = [];
  const fakeDoc = {
    createElement: (tag) => makeFakeElement(tag),
    getElementById: () => null,
    querySelector: () => null,
    querySelectorAll: () => [],
    addEventListener() {}
  };

  const sandbox = {
    console: {
      log: (...a) => console.log(...a),
      info: (...a) => console.info(...a),
      warn: (...a) => warnings.push(a.map(String).join(" ")),
      error: (...a) => warnings.push("ERROR:" + a.map(String).join(" "))
    },
    URLSearchParams,
    setTimeout,
    clearTimeout,
    requestAnimationFrame: () => 0,
    cancelAnimationFrame: () => {},
    performance: { now: () => Date.now() },
    devicePixelRatio: 1,
    document: fakeDoc,
    location: { search: "" }
  };
  sandbox.globalThis = sandbox;
  sandbox.window = sandbox;
  sandbox.self = sandbox;

  const ctx = vm.createContext(sandbox);

  loadScript(ctx, "vendor/skulpt-1.2.0.min.js");
  if (with3d) {
    loadScript(ctx, "vendor/three.global.js");
    // Lightweight headless renderer shim so Three.js builds full scene graphs cleanly without GPU/WebGL context
    vm.runInContext(`
      THREE.WebGLRenderer = function WebGLRenderer() {
        this.domElement = document.createElement("canvas");
        this.shadowMap = { enabled: false, type: 0 };
        this.outputColorSpace = "";
        this.toneMapping = 0;
        this.toneMappingExposure = 1;
        this.setPixelRatio = function () {};
        this.setSize = function () {};
        this.setClearColor = function () {};
        this.render = function () {};
        this.dispose = function () {};
      };
    `, ctx);
  }

  loadScript(ctx, "learning-evidence.js");
  loadScript(ctx, "early-lessons.js");
  loadScript(ctx, "structured-lessons.js");
  loadScript(ctx, "foundation-lessons.js");
  loadScript(ctx, "systems-lessons.js");
  loadScript(ctx, "collaboration-lessons.js");
  loadScript(ctx, "collaboration-lessons-ui.js");
  loadScript(ctx, "world-rules.js");
  loadScript(ctx, "town-rules.js");
  loadScript(ctx, "town-actions/registry.js");
  loadScript(ctx, "town-actions/build.js");
  loadScript(ctx, "town-actions/farm.js");
  loadScript(ctx, "town-actions/ferry.js");
  loadScript(ctx, "town-actions/mail.js");
  loadScript(ctx, "python-runtime-core.js");

  if (with3d) {
    loadScript(ctx, "world-props/registry.js");
    loadScript(ctx, "world-props/plank-bridge.js");
    loadScript(ctx, "world-props/crop-plot.js");
    loadScript(ctx, "world-props/ferry.js");
    loadScript(ctx, "world-props/bakery.js");
    loadScript(ctx, "world-props/canal.js");
    loadScript(ctx, "world-props/windmill.js");
    loadScript(ctx, "world-props/town.js");
    loadScript(ctx, "world-scene.js");
    vm.runInContext(`
      globalThis.__makeParsedGrid = function (rows) {
        const height = rows.length;
        const width = (rows[0] || "").length;
        const voids = new Set();
        const waters = new Set();
        const walls = new Set();
        const hazards = new Set();
        const beacons = new Map();
        const materials = new Map();
        let start = { x: 0, y: 0 };
        let relay = null;
        for (let y = 0; y < height; y += 1) {
          for (let x = 0; x < width; x += 1) {
            const ch = rows[y][x];
            const key = x + "," + y;
            if (ch === "~") {
              voids.add(key);
              waters.add(key);
            } else if (ch === "_") {
              voids.add(key);
            } else if (ch === "#") {
              walls.add(key);
            } else if (ch === "g") {
              materials.set(key, "grass");
            } else if (ch === "s") {
              materials.set(key, "stone");
            } else if (ch === "S") {
              start = { x, y };
              materials.set(key, "stone");
            } else if (ch === "R") {
              relay = { x, y };
              materials.set(key, "sand");
            } else if (ch === "B") {
              beacons.set(key, { x, y });
              materials.set(key, "sand");
            }
          }
        }
        return { width, height, voids, waters, walls, hazards, beacons, relay, start, materials };
      };
    `, ctx);
  }

  loadScript(ctx, "town-lessons/lesson-32.js");
  loadScript(ctx, "town-lessons/lesson-32-ui.js");

  return { ctx, warnings };
}

function hash2(x, y) {
  return Math.abs((x * 73856093) ^ (y * 19349663)) % 97;
}

function isShrubAutoCell(grid, x, y) {
  if (grid?.[y]?.[x] !== "g") return false;
  return hash2(x + 4, y + 11) % 11 === 0;
}

// 1. Static & boundary checks
{
  const runtimeSrc = fs.readFileSync(path.join(RUNNER_DIR, "town-lessons/lesson-32.js"), "utf8");
  const uiSrc = fs.readFileSync(path.join(RUNNER_DIR, "town-lessons/lesson-32-ui.js"), "utf8");

  for (const [name, src] of [["lesson-32.js", runtimeSrc], ["lesson-32-ui.js", uiSrc]]) {
    assert.equal(/\.\s*worldProps\b|\[["']worldProps["']\]/.test(src), false, `${name} must never read .worldProps`);
    const extPattern = new RegExp("\\.(?:" + ["js", "html", "css", "png", "webp", "svg", "woff2"].join("|") + ")\\b", "i");
    assert.equal(extPattern.test(src), false, `${name} must contain zero file extension literals`);
    const forbiddenTerm = new RegExp(["bea" + "con", "中继" + "站"].join("|"), "i");
    assert.equal(forbiddenTerm.test(src), false, `${name} must contain zero forbidden legacy terms`);
    assert.equal(/\bdocument\b/.test(src), false, `${name} must remain DOM-free`);
  }
  console.log("PASS [1/8] static & boundary contracts");
}

// 2. Exports, supersede/registerVariant, exact arities, & 1.8-32.* archival
{
  const { ctx } = createRuntimeContext();
  const adapter = ctx.CodeQuestTownLesson32;
  const ui = ctx.CodeQuestTownLesson32UI;
  const registry = ctx.CodeQuestStructuredLessons;

  assert.ok(adapter, "CodeQuestTownLesson32 exported");
  assert.ok(ui && typeof ui.render === "function" && typeof ui.builder === "function" && typeof ui.map === "function", "CodeQuestTownLesson32UI exports render/builder/map");
  assert.equal(adapter.revision, "2.2-32.1");
  assert.equal(adapter.draft.length, 1, "draft(p) exact 1-arg contract");
  assert.equal(adapter.compile.length, 2, "compile(m, d, Sk=root.Sk) exact 2-arg contract");

  const mockMission = { lessonNo: 32, early: { v18: true, lesson: 32 } };
  assert.equal(registry.get(32), adapter);
  assert.equal(registry.get(mockMission), adapter);
  assert.equal(registry.forRevision("2.2-32.1"), adapter);
  ctx.location.search = "?ver=2.2";
  assert.equal(registry.get(mockMission), adapter);
  ctx.location.search = "";

  // Archival test: legacy 1.8-32.1 profile
  const legacyProfile = ctx.CodeQuestEarlyLessons.profile({
    version: 7,
    lesson: 32,
    contentRevision: "1.8-32.1",
    guidedComplete: true,
    guided: true,
    mastered: true,
    guidedEvidence: { contentRevision: "1.8-32.1", fingerprint: "old-fp", success: true },
    transferEvidence: { "legacy-0": { contentRevision: "1.8-32.1", independent: true } },
    attempts: [{ id: "old-1", success: true, trace: [] }]
  });
  adapter.reconcile(legacyProfile);
  assert.equal(legacyProfile.contentRevision, "2.2-32.1");
  assert.equal(legacyProfile.guidedComplete, false);
  assert.equal(legacyProfile.guided, false);
  assert.equal(legacyProfile.mastered, false);
  assert.equal(legacyProfile.guidedEvidence, null);
  assert.equal(Object.keys(legacyProfile.transferEvidence).length, 0);
  assert.ok(legacyProfile.archivedRevisions["1.8-32.1"], "1.8-32.1 archived cleanly");

  console.log("PASS [2/8] registration, arities & 1.8-32.* archival");
}

// 3. 4-island geometry, auto-shrub zero overlap, +Z facing, & fingerprint invariance
{
  const { ctx } = createRuntimeContext();
  const adapter = ctx.CodeQuestTownLesson32;
  const EVIDENCE = ctx.CodeQuestEvidence;
  const TOWN_RULES = ctx.CodeQuestTownRules;

  const variants = [
    { phase: "guided", variant: 0 },
    { phase: "challenge", variant: 0 },
    { phase: "challenge", variant: 1 },
    { phase: "challenge", variant: 2 }
  ];

  const fingerprints = new Set();
  const ruleVersions = new Set();

  for (const v of variants) {
    const p = ctx.CodeQuestEarlyLessons.profile({ version: 7, lesson: 32, phase: v.phase, variant: v.variant });
    adapter.reconcile(p);
    const m = adapter.mission({ id: `base-${v.phase}-${v.variant}`, lessonNo: 32 }, p);

    assert.equal(m.town.diorama, false, `${m.id} must have diorama=false`);
    assert.ok(m.grid.length >= 9 && m.grid[0].length >= 13, `${m.id} must be >= 13x9`);
    TOWN_RULES.validate(m.town, m.grid);

    // Every gap must start as unbridged water "~" and have zero pre-placed plank-bridge props
    for (const [gx, gy] of m.data.gaps) {
      assert.equal(m.grid[gy][gx], "~", `${m.id} gap [${gx},${gy}] starts unbridged`);
    }
    assert.equal(m.worldProps.some((pr) => pr.kind === "plank-bridge"), false, `${m.id} starts with zero ghost planks`);

    // Scenic buildings/trees must face +Z ("E")
    for (const pr of m.worldProps) {
      assert.equal(pr.facing, "E", `${m.id} prop ${pr.id} uses facing: E (+Z)`);
      assert.equal(isShrubAutoCell(m.grid, pr.at.x, pr.at.y), false, `${m.id} prop ${pr.id} has no auto-shrub overlap`);
    }
    for (const plot of m.town.plots) {
      assert.equal(isShrubAutoCell(m.grid, plot.at.x, plot.at.y), false, `${m.id} plot ${plot.id} has no auto-shrub overlap`);
    }

    // Two distinct initial villager objects
    assert.ok(m.objects["农夫"] && m.objects["快递员"], `${m.id} declares both 农夫 and 快递员`);
    assert.notDeepEqual([m.objects["农夫"].x, m.objects["农夫"].y], [m.objects["快递员"].x, m.objects["快递员"].y]);

    const fpBefore = EVIDENCE.fingerprint(m);
    fingerprints.add(fpBefore);

    // Editing draft must NOT mutate fingerprint(m)
    adapter.edit(p, { action: "field", field: "traversal", value: "fixed" });
    adapter.edit(p, { action: "gap-clear" });
    const fpAfterEdit = EVIDENCE.fingerprint(m);
    assert.equal(fpAfterEdit, fpBefore, `${m.id} fingerprint(m) invariant on draft edit`);

    // Check attempt ruleVersion constant across variants
    const pClean = ctx.CodeQuestEarlyLessons.profile({ version: 7, lesson: 32, phase: v.phase, variant: v.variant });
    adapter.reconcile(pClean);
    const mClean = adapter.mission({ lessonNo: 32 }, pClean);
    const dClean = adapter.draft(pClean);
    const exec = await adapter.compile(mClean, dClean, ctx.Sk);
    const att = adapter.assess(mClean, dClean, exec, false);
    ruleVersions.add(att.ruleVersion);
  }

  assert.equal(fingerprints.size, 4, "all 4 archipelago variants produce distinct mission fingerprints");
  assert.equal(ruleVersions.size, 1, "ruleVersion constant across Guided + Challenge variants");

  // Direct fingerprint sensitivity check on mutated grid / town / data
  const pSens = ctx.CodeQuestEarlyLessons.profile({ version: 7, lesson: 32, phase: "guided" });
  adapter.reconcile(pSens);
  const mSens = adapter.mission({ lessonNo: 32 }, pSens);
  const baseFp = EVIDENCE.fingerprint(mSens);
  const mMutGrid = structuredClone(mSens);
  mMutGrid.grid[4] = mMutGrid.grid[4].replace("R", "s");
  assert.notEqual(EVIDENCE.fingerprint(mMutGrid), baseFp, "grid mutation alters fingerprint");
  const mMutTown = structuredClone(mSens);
  mMutTown.town.ferry.schedule = [99];
  assert.notEqual(EVIDENCE.fingerprint(mMutTown), baseFp, "town schedule mutation alters fingerprint");
  const mMutData = structuredClone(mSens);
  mMutData.data.gaps.push([6, 4]);
  assert.notEqual(EVIDENCE.fingerprint(mMutData), baseFp, "data.gaps mutation alters fingerprint");

  console.log("PASS [3/8] 4-island geometry, auto-shrub clearance & fingerprint contracts");
}

// 4. Guided + all 3 Challenge mastery (4/4 proofs) + alternative traversal="index"
{
  const { ctx } = createRuntimeContext();
  const adapter = ctx.CodeQuestTownLesson32;
  const p = ctx.CodeQuestEarlyLessons.profile({ version: 7, lesson: 32, phase: "guided" });
  adapter.reconcile(p);

  // Guided run
  const mg = adapter.mission({ lessonNo: 32 }, p);
  const dg = adapter.draft(p);
  const eg = await adapter.compile(mg, dg, ctx.Sk);
  const ag = adapter.assess(mg, dg, eg, false);
  assert.equal(ag.worldSuccess, true, `guided worldSuccess failed: ${ag.failure}`);
  assert.equal(ag.passedCount, 4, `guided passedCount expected 4, got ${ag.passedCount}: ${ag.failure}`);
  assert.equal(ag.conceptSuccess, true);
  assert.equal(ag.success, true);
  assert.equal(ag.finalObjects["农夫"].cargo, 0, "farmer handed over all wheat (cargo=0)");
  assert.equal(ag.finalObjects["快递员"].cargo, 1, "courier carries wheat cleanly (cargo=1)");
  assert.equal(ag.finalObjects["快递员"].x, mg.townMeta.bakeryGoal.x, "courier landed on Bakery R x");
  assert.equal(ag.finalObjects["快递员"].y, mg.townMeta.bakeryGoal.y, "courier landed on Bakery R y");
  assert.equal(ag.ferryFixtures.length, 4, "all 4 hidden ferry schedule fixtures executed");
  assert.equal(ag.ferryFixtures.every((f) => f.passed), true);

  adapter.record(p, ag);
  assert.equal(p.guidedComplete, true);
  assert.equal(p.mastered, false, "mastered stays false until challenge transfer clears");

  // Alternative valid solution: index-based traversal on Guided
  const pAlt = ctx.CodeQuestEarlyLessons.profile({ version: 7, lesson: 32, phase: "guided" });
  adapter.reconcile(pAlt);
  const mAlt = adapter.mission({ lessonNo: 32 }, pAlt);
  adapter.edit(pAlt, { action: "field", field: "traversal", value: "index" });
  const dAlt = adapter.draft(pAlt);
  const eAlt = await adapter.compile(mAlt, dAlt, ctx.Sk);
  const aAlt = adapter.assess(mAlt, dAlt, eAlt, false);
  assert.equal(aAlt.conceptSuccess, true, `index traversal alternative solution failed: ${aAlt.failure}`);

  // Run all 3 Challenge variants on profile `p` (after Guided)
  for (const idx of [0, 1, 2]) {
    adapter.edit(p, { action: "challenge-variant", index: idx });
    const mc = adapter.mission({ lessonNo: 32 }, p);
    const dc = adapter.draft(p);
    const ec = await adapter.compile(mc, dc, ctx.Sk);
    const ac = adapter.assess(mc, dc, ec, false);
    assert.equal(ac.worldSuccess, true, `challenge-${idx} worldSuccess failed: ${ac.failure}`);
    assert.equal(ac.passedCount, 4, `challenge-${idx} 4/4 proofs failed: ${ac.failure}`);
    assert.equal(ac.conceptSuccess, true);
    adapter.record(p, ac);
    assert.equal(p.mastered, true, `mastered=true after challenge-${idx}`);
    assert.ok(p.transferEvidence[`challenge-${idx}`]?.independent);
  }

  console.log("PASS [4/8] Guided + Challenge 0..2 mastery + alternative index traversal");
}

// 5. All 4 independent module failure modes (3/4 NEVER passes!)
{
  const { ctx } = createRuntimeContext();
  const adapter = ctx.CodeQuestTownLesson32;

  async function runMode(editFn) {
    const p = ctx.CodeQuestEarlyLessons.profile({ version: 7, lesson: 32, phase: "guided" });
    adapter.reconcile(p);
    editFn(p, adapter);
    const m = adapter.mission({ lessonNo: 32 }, p);
    const d = adapter.draft(p);
    const exec = await adapter.compile(m, d, ctx.Sk);
    const att = adapter.assess(m, d, exec, false);
    return { exec, att, m };
  }

  // Mode 1a: Missing bridge gap coordinate -> clean blueprint reset drops farmer into water "~"
  const m1a = await runMode((p) => {
    adapter.edit(p, { action: "gap-remove", index: 1 });
  });
  assert.equal(m1a.att.worldSuccess, false, "missing gap fails cleanly from unbridged blueprint");
  assert.equal(m1a.att.modules.find((x) => x.id === "bridgeByData").passed, false);
  assert.equal(m1a.att.conceptSuccess, false);

  // Mode 1b: Missing build_world command card -> runtime error
  const m1b = await runMode((p) => {
    adapter.edit(p, { action: "remove", index: 0 });
  });
  assert.equal(m1b.att.conceptSuccess, false);
  assert.equal(m1b.att.modules.find((x) => x.id === "bridgeByData").passed, false);

  // Mode 1c: Hardcoded fixed bridge_count=2 (passes visible worldSuccess=true, fails hidden +1 probe -> 3/4 blocked!)
  const m1c = await runMode((p) => {
    adapter.edit(p, { action: "field", field: "traversal", value: "fixed" });
    adapter.edit(p, { action: "field", field: "bridgeCount", value: 2 });
  });
  assert.equal(m1c.att.worldSuccess, true, "fixed bridge=2 coincidentally crosses visible canal");
  assert.equal(m1c.att.modules.find((x) => x.id === "bridgeByData").passed, false, "bridgeByData fails +1 hidden probe");
  assert.equal(m1c.att.passedCount, 3, "exactly 3/4 pass when bridgeByData is hardcoded");
  assert.equal(m1c.att.partialTrap, true);
  assert.equal(m1c.att.conceptSuccess, false, "3/4 MUST NEVER pass");

  // Mode 2a: Wrong capability - courier.harvest() in Skulpt
  const m2a = await runMode((p) => {
    adapter.edit(p, { action: "field", field: "roles", value: "courier_harvest" });
  });
  assert.equal(m2a.att.modules.find((x) => x.id === "villagerRoles").passed, false);
  assert.equal(
    m2a.exec.failureKind === "object-capability" ||
    m2a.exec.events.some((e) => e.type === "action-fail" && e.failureKind === "object-capability"),
    true,
    "Skulpt capability guard fired"
  );
  assert.equal(m2a.att.conceptSuccess, false);

  // Mode 2b: Wrong capability - farmer.deliver_festival() in Skulpt
  const m2b = await runMode((p) => {
    adapter.edit(p, { action: "field", field: "roles", value: "farmer_ferry" });
  });
  assert.equal(m2b.att.modules.find((x) => x.id === "villagerRoles").passed, false);
  assert.equal(
    m2b.exec.failureKind === "object-capability" ||
    m2b.exec.events.some((e) => e.type === "action-fail" && e.failureKind === "object-capability"),
    true
  );
  assert.equal(m2b.att.conceptSuccess, false);

  // Mode 2c: Aliasing misconception courier = farmer
  const m2c = await runMode((p) => {
    adapter.edit(p, { action: "field", field: "instanceMode", value: "alias" });
  });
  assert.equal(m2c.att.modules.find((x) => x.id === "villagerRoles").passed, false);
  assert.equal(Object.keys(m2c.exec.finalObjects || {}).includes("快递员"), false, "no separate Courier instance in state.objects");
  assert.equal(m2c.att.conceptSuccess, false);

  // Mode 3a: Non-colocated handoff (apart) -> Skulpt __object_transfer__ fails
  const m3a = await runMode((p) => {
    adapter.edit(p, { action: "field", field: "meeting", value: "apart" });
  });
  assert.equal(m3a.att.modules.find((x) => x.id === "colocatedHandoff").passed, false);
  assert.match(m3a.att.failure || "", /同在会合格|会合/, "Skulpt enforces same-cell transfer");
  assert.equal(m3a.att.conceptSuccess, false);

  // Mode 3b: Wrong transfer direction courier -> farmer
  const m3b = await runMode((p) => {
    adapter.edit(p, { action: "field", field: "transferDir", value: "courier_to_farmer" });
  });
  assert.equal(m3b.att.modules.find((x) => x.id === "colocatedHandoff").passed, false);
  assert.equal(m3b.att.conceptSuccess, false);

  // Mode 3c: Skipping transfer command -> fails item conservation
  const m3c = await runMode((p) => {
    adapter.edit(p, { action: "remove", index: 5 }); // handoff_wheat
  });
  assert.equal(m3c.att.modules.find((x) => x.id === "colocatedHandoff").passed, false);
  assert.equal(m3c.att.conceptSuccess, false);

  // Mode 4a: Fixed ferry wait count (matches visible delay=2, fails hidden [0,1,3] -> 3/4 blocked!)
  const m4a = await runMode((p) => {
    adapter.edit(p, { action: "field", field: "waiting", value: "fixed" });
    adapter.edit(p, { action: "field", field: "fixedWaitCount", value: 2 });
  });
  assert.equal(m4a.att.worldSuccess, true, "fixedWait=2 coincidentally matches visible Guided boat");
  assert.equal(m4a.att.modules.find((x) => x.id === "scheduledFerry").passed, false);
  assert.equal(m4a.att.passedCount, 3, "exactly 3/4 pass when wait count is fixed");
  assert.equal(m4a.att.partialTrap, true);
  assert.equal(m4a.att.conceptSuccess, false, "3/4 MUST NEVER pass");

  // Mode 4b: Unbounded while not ferry_docked() (passes visible + [0,1,3], hits apiCallLimit=120 on schedule=[]!)
  const t0 = Date.now();
  const m4b = await runMode((p) => {
    adapter.edit(p, { action: "field", field: "waiting", value: "recheck_unbounded" });
  });
  const elapsed = Date.now() - t0;
  assert.ok(elapsed < 2000, `unbounded while aborted quickly (${elapsed}ms)`);
  assert.equal(m4b.att.worldSuccess, true);
  assert.equal(m4b.att.ferryFixtures.filter((f) => f.label !== "schedule=[]").every((f) => f.passed), true);
  assert.equal(m4b.att.ferryFixtures.find((f) => f.label === "schedule=[]").passed, false, "empty schedule [] catches missing max_wait guard");
  assert.equal(m4b.att.modules.find((x) => x.id === "scheduledFerry").passed, false);
  assert.equal(m4b.att.passedCount, 3);
  assert.equal(m4b.att.conceptSuccess, false, "3/4 unbounded while MUST NEVER pass");

  console.log("PASS [5/8] all 4 independent module failure modes blocked cleanly (3/4 rejected)");
}

// 6. Hint isolation & reload recovery
{
  const { ctx } = createRuntimeContext();
  const adapter = ctx.CodeQuestTownLesson32;
  const EARLY = ctx.CodeQuestEarlyLessons;

  const p = EARLY.profile({ version: 7, lesson: 32, phase: "guided" });
  adapter.reconcile(p);
  const mg = adapter.mission({ lessonNo: 32 }, p);
  const dg = adapter.draft(p);
  const eg = await adapter.compile(mg, dg, ctx.Sk);

  // Assisted run on Guided -> semanticExposures latches, must NOT unlock guided
  const agAssisted = adapter.assess(mg, dg, eg, true);
  adapter.record(p, agAssisted);
  assert.equal(p.guidedComplete, false, "assisted Guided does NOT clear guided gate");
  assert.equal(p.guidedEvidence, null);

  // Even subsequent unassisted attempt on the same exposed fingerprint remains blocked by semanticExposures!
  const agRetrySameFp = adapter.assess(mg, dg, eg, false);
  adapter.record(p, agRetrySameFp);
  assert.equal(p.guidedComplete, false, "hint exposure isolates assisted fingerprint cleanly");

  // Fresh independent profile clears Guided + Challenge 0, then survives JSON serialize + reload recovery
  const pClean = EARLY.profile({ version: 7, lesson: 32, phase: "guided" });
  adapter.reconcile(pClean);
  const m1 = adapter.mission({ lessonNo: 32 }, pClean);
  const d1 = adapter.draft(pClean);
  adapter.record(pClean, adapter.assess(m1, d1, await adapter.compile(m1, d1, ctx.Sk), false));

  adapter.edit(pClean, { action: "challenge-variant", index: 0 });
  const m2 = adapter.mission({ lessonNo: 32 }, pClean);
  const d2 = adapter.draft(pClean);
  // Test assisted Challenge 0 first -> stays non-mastered
  adapter.record(pClean, adapter.assess(m2, d2, await adapter.compile(m2, d2, ctx.Sk), true));
  assert.equal(pClean.mastered, false, "assisted Challenge 0 does NOT unlock mastery");

  // Independent Challenge 1 -> unlocks mastery!
  adapter.edit(pClean, { action: "challenge-variant", index: 1 });
  const m3 = adapter.mission({ lessonNo: 32 }, pClean);
  const d3 = adapter.draft(pClean);
  adapter.record(pClean, adapter.assess(m3, d3, await adapter.compile(m3, d3, ctx.Sk), false));
  assert.equal(pClean.mastered, true);

  // Reload recovery simulation via JSON roundtrip + EarlyLessons.profile + reconcile
  const saved = JSON.parse(JSON.stringify(pClean));
  const restored = EARLY.profile(saved);
  adapter.reconcile(restored);
  assert.equal(restored.guidedComplete, true);
  assert.equal(restored.mastered, true);
  assert.ok(restored.attempts.length >= 3, "attempts with id & trace survive reload recovery");
  assert.ok(restored.transferEvidence["challenge-1"]?.independent);

  console.log("PASS [6/8] strong-hint isolation & reload recovery verified");
}

// 7. UI 4-proof dashboard, builder() contract & XSS escaping
{
  const { ctx } = createRuntimeContext();
  const adapter = ctx.CodeQuestTownLesson32;
  const ui = ctx.CodeQuestTownLesson32UI;
  const p = ctx.CodeQuestEarlyLessons.profile({ version: 7, lesson: 32, phase: "guided" });
  adapter.reconcile(p);
  const m = adapter.mission({ lessonNo: 32 }, p);

  const pendingHtml = adapter.render(m, p, {});
  for (const modId of ["bridgeByData", "villagerRoles", "colocatedHandoff", "scheduledFerry"]) {
    assert.ok(pendingHtml.includes(`data-module-proof="${modId}"`), `dashboard includes ${modId}`);
    assert.ok(pendingHtml.includes(`data-module-status="pending"`), "initial dashboard shows pending");
  }

  // Passing render + builder contract
  const d = adapter.draft(p);
  const exec = await adapter.compile(m, d, ctx.Sk);
  const passAttempt = adapter.assess(m, d, exec, false);
  const passHtml = adapter.render(m, p, { attempt: passAttempt });
  assert.ok(passHtml.includes(`data-module-status="pass"`));
  assert.ok(passHtml.includes("4/4 全部过关"));

  const b = adapter.builder(m, p, { attempt: passAttempt });
  assert.equal(typeof b.palette, "string");
  assert.equal(typeof b.list, "string");
  assert.equal(b.hideFunctionTab, true);
  assert.equal(b.count, 9);

  // XSS escaping test on untrusted failure / event text
  const xssPayload = `<img src=x onerror=alert("xss")><script>boom()</script>`;
  const xssAttempt = {
    ...passAttempt,
    conceptSuccess: false,
    passedCount: 3,
    failure: xssPayload,
    events: [{ type: "error", message: xssPayload }],
    modules: passAttempt.modules.map((item, idx) => (idx === 0 ? { ...item, passed: false, detail: xssPayload } : item))
  };
  const safeHtml = adapter.render(m, p, { attempt: xssAttempt });
  assert.equal(safeHtml.includes("<img src=x"), false, "raw XSS <img> tag escaped");
  assert.equal(safeHtml.includes("<script>boom"), false, "raw XSS <script> tag escaped");
  assert.ok(safeHtml.includes("&lt;img src=x"), "XSS text escaped with &lt;");

  const svg = ui.map(m, p, { attempt: passAttempt });
  assert.ok(svg.startsWith("<svg") && svg.includes("</svg>"), "valid SVG archipelago map emitted");

  console.log("PASS [7/8] UI 4-proof dashboard, builder() & XSS escaping");
}

// 8. 3D scene rendering (all 4 variants, unbridged vs bridged, docked vs undocked ferry, <1500 meshes, 0 warnings)
{
  const { ctx, warnings } = createRuntimeContext({ with3d: true });
  const adapter = ctx.CodeQuestTownLesson32;
  ctx.location.search = "?debug3d=1";
  ctx.devicePixelRatio = 1;

  function renderAndAudit(missionObj, stateObj, label) {
    const parent = ctx.document.createElement("div");
    const canvas = ctx.document.createElement("canvas");
    canvas.parentElement = parent;
    parent.appendChild(canvas);
    const ctrl = ctx.CodeQuestWorldScene.create(canvas, {});
    assert.equal(ctrl.ok, true, `${label} WebGL scene init ok`);
    const parsedGrid = Array.isArray(stateObj.grid) ? ctx.__makeParsedGrid(stateObj.grid) : stateObj.grid;
    const simState = vm.runInContext("({ collected: new Set(), path: [], shield: 0, dir: 'E' })", ctx);
    Object.assign(simState, stateObj, { grid: parsedGrid, dir: stateObj.dir || stateObj.directionName || "E" });
    ctrl.render(simState, missionObj, {});
    const dbg = ctx.__cqp3d;
    assert.ok(dbg, `${label} __cqp3d debug telemetry populated`);
    assert.ok(dbg.meshes > 40 && dbg.meshes < 1500, `${label} mesh count ${dbg.meshes} must be in (40, 1500)`);
    assert.equal(dbg.objects, 2, `${label} renders 2 villager instances`);
    assert.ok(dbg.labels >= 2, `${label} renders floating villager & world labels`);
    assert.ok((dbg.props["crop-plot"] || 0) >= 1, `${label} renders crop-plot`);
    assert.equal(dbg.props["ferry"], 1, `${label} renders ferry`);
    assert.equal(dbg.props["bakery"], 1, `${label} renders bakery`);
    assert.equal(dbg.props["windmill"], 1, `${label} renders windmill`);
    assert.ok((dbg.props["house"] || 0) >= 1, `${label} renders house`);
    assert.ok((dbg.props["house-blue"] || 0) >= 1, `${label} renders house-blue`);
    assert.ok((dbg.props["stall"] || 0) >= 1, `${label} renders stall`);
    assert.ok((dbg.props["crates"] || 0) >= 1, `${label} renders crates`);
    assert.ok((dbg.props["pines"] || 0) >= 1, `${label} renders pines`);
    assert.ok((dbg.props["canal"] || 0) >= 1, `${label} renders canal`);
    console.log(`  3D ${label}: meshes=${dbg.meshes} objects=${dbg.objects} bridges=${dbg.props["plank-bridge"] || 0} labels=${dbg.labels}`);
    return dbg;
  }

  for (const v of [
    { phase: "guided", variant: 0 },
    { phase: "challenge", variant: 0 },
    { phase: "challenge", variant: 1 },
    { phase: "challenge", variant: 2 }
  ]) {
    const p = ctx.CodeQuestEarlyLessons.profile({ version: 7, lesson: 32, phase: v.phase, variant: v.variant });
    adapter.reconcile(p);
    const mUnbridged = adapter.mission({ lessonNo: 32 }, p);
    const initialAudit = renderAndAudit(mUnbridged, {
      x: mUnbridged.start[0],
      y: mUnbridged.start[1],
      directionName: mUnbridged.startDir,
      grid: mUnbridged.grid,
      town: { ...mUnbridged.town, ferry: { ...mUnbridged.town.ferry, docked: false } },
      objects: mUnbridged.objects
    }, `${mUnbridged.id}:unbridged-undocked`);
    assert.equal(initialAudit.props["plank-bridge"] || 0, 0, `${mUnbridged.id} starts unbridged with 0 plank-bridges`);

    // Bridged + Ferry Docked post-run render
    const d = adapter.draft(p);
    const exec = await adapter.compile(mUnbridged, d, ctx.Sk);
    const mBridged = {
      ...mUnbridged,
      grid: exec.finalGrid,
      worldProps: exec.builtWorldProps,
      objects: exec.finalObjects
    };
    const dockedAudit = renderAndAudit(mBridged, {
      x: exec.finalObjects["快递员"].x,
      y: exec.finalObjects["快递员"].y,
      directionName: exec.finalObjects["快递员"].directionName || "E",
      grid: exec.finalGrid,
      town: { ...exec.finalTown, ferry: { ...exec.finalTown.ferry, docked: true } },
      objects: exec.finalObjects
    }, `${mUnbridged.id}:bridged-docked`);
    assert.equal(
      dockedAudit.props["plank-bridge"],
      mUnbridged.data.gaps.length,
      `${mUnbridged.id} 3D scene renders ${mUnbridged.data.gaps.length} plank-bridges`
    );
    assert.ok(dockedAudit.meshes >= initialAudit.meshes, `${mUnbridged.id} bridged state includes plank-bridge geometry`);
  }

  ctx.location.search = "";
  assert.equal(warnings.length, 0, `expected 0 3D scene warnings, got: ${warnings.join(" | ")}`);
  console.log("PASS [8/8] 3D multi-object + plank-bridge + ferry rendering (<1500 meshes, 0 warnings)");
}

console.log("ALL LESSON 32 CHECKS PASSED.");
