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
  return {
    tagName: String(tagName || "DIV").toUpperCase(),
    style: {},
    dataset: {},
    width: 512,
    height: 320,
    clientWidth: 920,
    clientHeight: 580,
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
    setAttribute(k, v) {
      this[k] = v;
    },
    getAttribute(k) {
      return this[k] ?? null;
    },
    addEventListener() {},
    removeEventListener() {},
    getBoundingClientRect() {
      return { left: 0, top: 0, width: 920, height: 580, right: 920, bottom: 580 };
    },
    getContext(kind) {
      if (kind === "2d") return makeCanvas2dContext();
      return null;
    },
    querySelector() { return null; },
    querySelectorAll() { return []; }
  };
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
        this.render = function (scene) { globalThis.__lastRenderedScene = scene; };
        this.dispose = function () {};
      };
    `, ctx);
  }

  for (const file of [
    "world-rules.js",
    "learning-evidence.js",
    "structured-lessons.js",
    "town-rules.js",
    "python-runtime-core.js",
    "algorithm-lessons.js",
    "algorithm-lessons-ui.js",
    "course-data.js",
    "v16-course-overrides.js",
    "early-lessons.js"
  ]) {
    loadScript(ctx, file);
  }

  if (with3d) {
    for (const file of [
      "world-props/registry.js",
      "world-props/town.js",
      "world-props/bakery.js",
      "world-props/windmill.js",
      "world-props/canal.js",
      "world-props/well.js",
      "world-props/mailbox.js",
      "world-props/warehouse-crate.js",
      "world-props/bookshelf.js",
      "world-props/hedge-maze.js",
      "world-props/fire-station.js",
      "world-props/ice-cream-truck.js",
      "world-scene.js"
    ]) {
      loadScript(ctx, file);
    }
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
        rows.forEach((row, y) => {
          [...row].forEach((tile, x) => {
            const key = x + "," + y;
            if (tile === "_" || tile === " ") voids.add(key);
            if (tile === "~") { voids.add(key); waters.add(key); }
            if (tile === "s") materials.set(key, "sand");
            if (tile === "g") materials.set(key, "grass");
            if (tile === "S") start = { x, y };
            if (tile === "#") walls.add(key);
            if (tile === "H") hazards.add(key);
            if (tile === "B") beacons.set(key, { x, y });
            if (tile === "R") relay = { x, y };
          });
        });
        return { width, height, start, walls, hazards, beacons, voids, waters, materials, relay };
      };
    `, ctx);
  }

  return { ctx, warnings };
}

const DIRECTIONAL_PROPS = new Set([
  "warehouse-crate",
  "bookshelf",
  "fire-station",
  "ice-cream-truck",
  "house",
  "house-blue",
  "bakery",
  "windmill",
  "stall",
  "mailbox",
  "castle"
]);

// ---------------------------------------------------------------------------
// 1. Static safety & strict contract guards
// ---------------------------------------------------------------------------
{
  const algoSrc = fs.readFileSync(path.join(RUNNER_DIR, "algorithm-lessons.js"), "utf8");
  assert.equal(/(?:\?\.|\.)\s*worldProps\b(?!\s*=(?!=))/.test(algoSrc), false, "algorithm-lessons.js must not read .worldProps");

  const forbiddenTerm = new RegExp(`\\b${"bea"}${"con"}\\b`, "i");
  const assetLiteralPattern = /\.(?:css|html|ico|js|png|webp|svg|jpg|jpeg|gif|woff|woff2)(?:[?#].*)?$/i;
  for (const name of ["warehouse-crate.js", "bookshelf.js", "hedge-maze.js", "fire-station.js", "ice-cream-truck.js"]) {
    const propSrc = fs.readFileSync(path.join(RUNNER_DIR, "world-props", name), "utf8");
    for (const match of propSrc.matchAll(/(["'])([^"'\n]+)\1/g)) {
      assert.equal(assetLiteralPattern.test(match[2]), false, `${name} must not contain asset literal ${match[2]}`);
    }
    assert.equal(forbiddenTerm.test(propSrc), false, `${name} must not mention forbidden term`);
    assert.equal(/\bdocument\b|\bcreateElement\b|\binnerHTML\b/.test(propSrc), false, `${name} must stay DOM-free`);
  }
  console.log("PASS [1/5] static safety guards");
}

// ---------------------------------------------------------------------------
// 2. Lessons 33-48 metadata, worldProps spatial placement & TownRules checks
// ---------------------------------------------------------------------------
{
  const { ctx } = createRuntimeContext();
  const E = ctx.CodeQuestEarlyLessons;
  const A = ctx.CodeQuestAlgorithmLessons;
  const TownRules = ctx.CodeQuestTownRules;

  const expectedPropKinds = {
    33: ["warehouse-crate", "bakery", "windmill", "crates", "pines"],
    34: ["warehouse-crate", "bakery", "windmill", "crates", "pines"],
    35: ["warehouse-crate", "bakery", "windmill", "crates", "pines"],
    36: ["bookshelf", "house", "house-blue", "pines"],
    37: ["house", "house-blue", "mailbox", "stall", "pines"],
    38: ["house", "house-blue", "mailbox", "stall", "pines"],
    39: ["hedge-maze", "well", "stall", "pines"],
    40: ["hedge-maze", "well", "stall", "house", "pines"],
    41: ["fire-station", "house", "house-blue", "well", "pines"],
    42: ["fire-station", "house", "house-blue", "stall", "well", "pines"],
    43: ["canal", "windmill", "house", "crates", "pines"],
    44: ["canal", "windmill", "house", "house-blue", "crates", "pines"],
    45: ["ice-cream-truck", "house", "stall", "house-blue", "pines", "crates", "mailbox"],
    46: ["ice-cream-truck", "house", "stall", "house-blue", "pines", "crates", "mailbox"],
    47: ["castle", "house", "house-blue", "pines", "crates"],
    48: ["fire-station", "warehouse-crate", "bookshelf", "ice-cream-truck", "castle", "canal", "windmill"]
  };

  for (let no = 33; no <= 48; no += 1) {
    assert.equal(A.revision(no), `2.0-${String(no).padStart(2, "0")}.1`, `lesson ${no} preserves 2.0 revision`);
    for (const phase of ["guided", "challenge"]) {
      const p = E.profile();
      const base = ctx.SignalRunnerCourseData.missions[no - 1];
      E.mission(base, p);
      p.phase = phase;
      const m = E.mission(base, p);
      assert.equal(m.early.independent, phase === "challenge", `lesson ${no} ${phase} phase active`);
      assert.equal(TownRules.validate(m.town, m.grid), true, `lesson ${no} ${phase} town validates`);
      assert.equal(m.town.diorama, true, `lesson ${no} ${phase} sets town.diorama=true`);
      assert.ok(Array.isArray(m.worldProps) && m.worldProps.length > 0, `lesson ${no} ${phase} has worldProps`);

      const occupied = new Set();
      const stationSet = new Set((m.algorithmScene?.stations || []).map((s) => `${s.at.x},${s.at.y}`));
      const propKinds = new Set();

      for (const prop of m.worldProps) {
        const { x, y } = prop.at;
        assert.ok(y >= 0 && y < m.grid.length && x >= 0 && x < m.grid[0].length, `lesson ${no} ${phase} prop in bounds`);
        const tile = m.grid[y][x];
        assert.notEqual(tile, "_", `lesson ${no} ${phase} prop ${prop.kind}@(${x},${y}) must sit on ground, not '_' void`);
        assert.notEqual(tile, "S", `lesson ${no} ${phase} prop cannot sit on S`);
        assert.notEqual(tile, "B", `lesson ${no} ${phase} prop cannot sit on B`);
        const k = `${x},${y}`;
        assert.equal(occupied.has(k), false, `lesson ${no} ${phase} duplicate prop cell (${k})`);
        assert.equal(stationSet.has(k), false, `lesson ${no} ${phase} prop cannot overlap station (${k})`);
        occupied.add(k);
        propKinds.add(prop.kind);
        if (DIRECTIONAL_PROPS.has(prop.kind)) {
          assert.equal(prop.facing, "E", `lesson ${no} ${phase} directional prop ${prop.kind} must face E (+Z)`);
        }
      }

      for (const reqKind of expectedPropKinds[no]) {
        assert.ok(propKinds.has(reqKind), `lesson ${no} ${phase} must include ${reqKind}`);
      }

      if (no >= 33 && no <= 35) {
        const crates = m.worldProps.filter((pr) => pr.kind === "warehouse-crate");
        assert.equal(crates.length, m.algorithm.values.length, `lesson ${no} ${phase} crate count matches values`);
        crates.forEach((cr, idx) => {
          assert.equal(cr.stationIndex, idx);
          assert.equal(cr.lessonNo, no);
          assert.deepEqual(cr.value, m.algorithm.values[idx]);
          assert.equal(cr.spoiled, no === 34 ? !m.algorithm.values[idx][1] : false);
        });
      }

      if (no === 36) {
        const shelves = m.worldProps.filter((pr) => pr.kind === "bookshelf");
        assert.equal(shelves.length, m.algorithm.values.length, `lesson 36 ${phase} shelf count matches values`);
        shelves.forEach((sh, idx) => {
          assert.equal(sh.stationIndex, idx);
          assert.equal(sh.lessonNo, 36);
        });
      }

      if (no === 41 || no === 42 || no === 48) {
        const stations = m.worldProps.filter((pr) => pr.kind === "fire-station" && !pr.smoking);
        const burning = m.worldProps.filter((pr) => pr.kind === "fire-station" && pr.smoking);
        assert.equal(stations.length, 1, `lesson ${no} ${phase} has 1 fire-station`);
        assert.equal(burning.length, 1, `lesson ${no} ${phase} has 1 smoking fire-station`);
        assert.equal(burning[0].syncAlgorithm, true);
      }

      if (no === 44) {
        assert.equal(A.graphMinCost(m.algorithm, false), Infinity, `lesson 44 ${phase} remains disconnected`);
        const riverCols = phase === "guided" ? [6, 7, 8] : [4, 5, 6];
        for (const rx of riverCols) {
          for (let ry = 0; ry < m.grid.length; ry += 1) {
            assert.equal(m.grid[ry][rx], "_", `lesson 44 ${phase} river gap (${rx},${ry}) stays open water '_'`);
          }
        }
      }

      if (no === 45 || no === 46) {
        const trucks = m.worldProps.filter((pr) => pr.kind === "ice-cream-truck");
        assert.equal(trucks.length, 1);
        assert.equal(trucks[0].syncAlgorithm, true);
      }
    }
  }
  console.log("PASS [2/5] lessons 33-48 spatial placement, facing=E, and TownRules contracts (32 scenarios)");
}

// ---------------------------------------------------------------------------
// 3. Live 3D playback sync unit checks (warehouse-crate, bookshelf, fire-station, ice-cream-truck)
// ---------------------------------------------------------------------------
{
  const { ctx } = createRuntimeContext({ with3d: true });
  const Props = ctx.CodeQuestWorldProps;
  const THREE = ctx.THREE;
  const propCtx = { THREE };

  // 3a. warehouse-crate L34 spoiled + chosen + L35 swap pair
  const l34Spoiled = Props.build("warehouse-crate", propCtx,
    { kind: "warehouse-crate", stationIndex: 1, lessonNo: 34, value: [2, 0], spoiled: false },
    { simState: { algorithmVisual: { focus: 1, chosen: 2, values: [[8, 1], [2, 0], [5, 1]] } } });
  assert.equal(l34Spoiled.userData.active, true);
  assert.equal(l34Spoiled.userData.spoiled, true);
  assert.equal(l34Spoiled.userData.matched, false);

  const l34Matched = Props.build("warehouse-crate", propCtx,
    { kind: "warehouse-crate", stationIndex: 2, lessonNo: 34, value: [5, 1], spoiled: false },
    { simState: { algorithmVisual: { focus: 2, chosen: 2, values: [[8, 1], [2, 0], [5, 1]] } } });
  assert.equal(l34Matched.userData.matched, true);
  assert.equal(l34Matched.userData.spoiled, false);

  const swappedValues = [[3, ""], [5, "A"], [5, "B"]];
  const l33Miss = Props.build("warehouse-crate", propCtx,
    { kind: "warehouse-crate", stationIndex: 0, lessonNo: 33, value: 8 },
    { simState: { algorithmVisual: { focus: -1 } }, event: { report: ["result", -1] } });
  assert.equal(l33Miss.userData.active, false);
  assert.equal(l33Miss.userData.matched, false);

  const l35Swap0 = Props.build("warehouse-crate", propCtx,
    { kind: "warehouse-crate", stationIndex: 0, lessonNo: 35, value: [5, "A"] },
    { simState: { algorithmVisual: { focus: 0, values: swappedValues } }, event: { report: ["swap", 0, 1, swappedValues] } });
  const l35Swap1 = Props.build("warehouse-crate", propCtx,
    { kind: "warehouse-crate", stationIndex: 1, lessonNo: 35, value: [3, ""] },
    { simState: { algorithmVisual: { focus: 0, values: swappedValues } }, event: { report: ["swap", 0, 1, swappedValues] } });
  assert.equal(l35Swap0.userData.active, true);
  assert.equal(l35Swap1.userData.active, true, "second element of swap pair also lifts");
  assert.equal(l35Swap0.userData.value, 3, "swapped crate 0 adopts new value");
  assert.equal(l35Swap1.userData.value, 5, "swapped crate 1 adopts new value");

  // 3b. bookshelf L36 range exclusion & mid focus
  const plain = (v) => JSON.parse(JSON.stringify(v));
  const l36Excl = Props.build("bookshelf", propCtx,
    { kind: "bookshelf", stationIndex: 1, lessonNo: 36 },
    { simState: { algorithmVisual: { focus: 6, range: [5, 8] } } });
  const l36Mid = Props.build("bookshelf", propCtx,
    { kind: "bookshelf", stationIndex: 6, lessonNo: 36 },
    { simState: { algorithmVisual: { focus: 6, range: [5, 8] } } });
  const l36In = Props.build("bookshelf", propCtx,
    { kind: "bookshelf", stationIndex: 7, lessonNo: 36 },
    { simState: { algorithmVisual: { focus: 6, range: [5, 8] } } });
  assert.deepEqual(plain(l36Excl.userData), { kind: "bookshelf", excluded: true, mid: false });
  assert.deepEqual(plain(l36Mid.userData), { kind: "bookshelf", excluded: false, mid: true });
  assert.deepEqual(plain(l36In.userData), { kind: "bookshelf", excluded: false, mid: false });

  // 3c. fire-station L41/42 extinguishes once path found or completed
  const countRole = (node, role) => {
    let n = 0;
    node.traverse((c) => { if (c.userData?.role === role) n += 1; });
    return n;
  };
  const burning = Props.build("fire-station", propCtx,
    { kind: "fire-station", smoking: true, syncAlgorithm: true },
    { simState: { completed: false, algorithmVisual: { current: 28, frontier: [29] } } });
  assert.equal(burning.userData.smoking, true);
  assert.equal(countRole(burning, "fire-station-flame"), 3);
  assert.equal(countRole(burning, "fire-station-smoke"), 3);

  const stillBurningEmptyPath = Props.build("fire-station", propCtx,
    { kind: "fire-station", smoking: true, syncAlgorithm: true },
    { simState: { completed: false, algorithmVisual: { path: [] } } });
  assert.equal(stillBurningEmptyPath.userData.smoking, true);

  const savedByPath = Props.build("fire-station", propCtx,
    { kind: "fire-station", smoking: true, syncAlgorithm: true },
    { simState: { completed: false, algorithmVisual: { path: [54, 41, 40, 62] } } });
  assert.equal(savedByPath.userData.smoking, false);
  assert.equal(savedByPath.userData.extinguished, true);
  assert.equal(countRole(savedByPath, "fire-station-flame"), 0);
  assert.equal(countRole(savedByPath, "fire-station-smoke"), 0);

  const savedByComplete = Props.build("fire-station", propCtx,
    { kind: "fire-station", smoking: true, syncAlgorithm: true },
    { simState: { completed: true, algorithmVisual: null } });
  assert.equal(savedByComplete.userData.smoking, false);
  assert.equal(savedByComplete.userData.extinguished, true);

  // 3d. ice-cream-truck L45/46 celebrates on active route
  const idleTruck = Props.build("ice-cream-truck", propCtx,
    { kind: "ice-cream-truck", at: { x: 1, y: 0 }, syncAlgorithm: true },
    { simState: { algorithmVisual: null } });
  assert.equal(Boolean(idleTruck.userData.celebrating), false);

  const happyTruck = Props.build("ice-cream-truck", propCtx,
    { kind: "ice-cream-truck", at: { x: 1, y: 0 }, syncAlgorithm: true },
    { simState: { algorithmVisual: { route: [0, 2, 1, 3], focus: 3 } } });
  assert.equal(happyTruck.userData.celebrating, true);
  assert.equal(happyTruck.userData.routeLength, 4);

  console.log("PASS [3/5] live 3D playback sync verified across all dynamic props");
}

// ---------------------------------------------------------------------------
// 4. Full CodeQuestWorldScene 3D render audit across all 32 scenes + playback sync
// ---------------------------------------------------------------------------
{
  const { ctx, warnings } = createRuntimeContext({ with3d: true });
  const E = ctx.CodeQuestEarlyLessons;
  ctx.location.search = "?debug3d=1";

  const parent = ctx.document.createElement("div");
  const canvas = ctx.document.createElement("canvas");
  parent.appendChild(canvas);
  const ctrl = ctx.CodeQuestWorldScene.create(canvas, {});
  assert.equal(ctrl.ok, true);

  let maxMeshes = 0;
  let minMeshes = Infinity;
  for (let no = 33; no <= 48; no += 1) {
    for (const phase of ["guided", "challenge"]) {
      const p = E.profile();
      const base = ctx.SignalRunnerCourseData.missions[no - 1];
      E.mission(base, p);
      p.phase = phase;
      const m = E.mission(base, p);
      const parsedGrid = ctx.__makeParsedGrid(m.grid);
      const simState = vm.runInContext("({ collected: new Set(), path: [], shield: 0, dir: 'E', completed: false, algorithmVisual: null })", ctx);
      simState.grid = parsedGrid;
      simState.x = m.startOverride.x;
      simState.y = m.startOverride.y;
      if (no === 35) {
        simState.algorithmVisual = { focus: 0, values: m.algorithm.values.slice().reverse() };
      } else if (no === 36) {
        simState.algorithmVisual = { focus: 4, range: [3, 6] };
      } else if (no === 41 || no === 42) {
        simState.algorithmVisual = { path: [m.algorithm.start, m.algorithm.goal] };
      } else if (no === 45 || no === 46) {
        simState.algorithmVisual = { route: [0, 1, 2], focus: 2 };
      }
      ctrl.render(simState, m, {});
      const dbg = ctx.__cqp3d;
      assert.ok(dbg, `lesson ${no} ${phase} populated __cqp3d`);
      assert.ok(dbg.meshes > 40 && dbg.meshes < 1500, `lesson ${no} ${phase} meshes=${dbg.meshes} must be < 1500`);
      maxMeshes = Math.max(maxMeshes, dbg.meshes);
      minMeshes = Math.min(minMeshes, dbg.meshes);
      console.log(`  3D L${no} (${phase}): meshes=${dbg.meshes}, props=${JSON.stringify(dbg.props)}`);
    }
  }
  ctx.location.search = "";
  assert.equal(warnings.length, 0, `expected 0 3D warnings, got: ${warnings.join(" | ")}`);
  console.log(`PASS [4/5] 32/32 3D scenes rendered cleanly (meshes ${minMeshes}..${maxMeshes} < 1500, 0 warnings)`);
}

// ---------------------------------------------------------------------------
// 5. UI & XSS escaping checks across lessons 33-48
// ---------------------------------------------------------------------------
{
  const { ctx } = createRuntimeContext();
  const E = ctx.CodeQuestEarlyLessons;
  const UI = ctx.CodeQuestAlgorithmLessonUI;

  for (let no = 33; no <= 48; no += 1) {
    const p = E.profile();
    const m = E.mission(ctx.SignalRunnerCourseData.missions[no - 1], p);
    const html = UI.render(m, p, {
      storage: '<img src=x onerror=alert("xss")>',
      notice: '<script>boom()</script>'
    });
    assert.match(html, /先看懂这道题/);
    assert.match(html, /现在轮到你/);
    assert.equal(html.includes("<img src=x"), false, `lesson ${no} escapes storage XSS`);
    assert.equal(html.includes("<script>boom"), false, `lesson ${no} escapes script XSS`);

    const built = UI.builder(m, p, { notice: '<script>evil()</script>' });
    assert.equal(typeof built.palette, "string");
    assert.equal(typeof built.list, "string");
    assert.equal(built.hideFunctionTab, true);
    assert.equal(built.feedback.includes("<script>evil"), false, `lesson ${no} builder escapes notice XSS`);
  }
  console.log("PASS [5/5] UI & XSS escaping verified for lessons 33-48");
}

console.log("ALL LESSONS 33-48 STAGE 5-6 CHECKS PASSED.");
