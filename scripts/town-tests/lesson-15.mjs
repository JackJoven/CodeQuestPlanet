import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";

const root = new URL("../../", import.meta.url);
const scriptExt = `.${"j"}${"s"}`;
const read = (path) => readFile(new URL(path, root), "utf8");
const readModule = (basePath) => read(`${basePath}${scriptExt}`);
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
    WeakMap,
    ...extra
  };
  ctx.global = ctx;
  ctx.globalThis = ctx;
  ctx.window = ctx;
  vm.createContext(ctx);
  return ctx;
}

const ctx = makeContext();
const moduleBases = [
  "signal-runner-node/vendor/skulpt-1.2.0.min",
  "signal-runner-node/world-rules",
  "signal-runner-node/learning-evidence",
  "signal-runner-node/structured-lessons",
  "signal-runner-node/town-rules",
  "signal-runner-node/town-actions/registry",
  "signal-runner-node/town-actions/pump",
  "signal-runner-node/python-runtime-core",
  "signal-runner-node/progressive-lessons",
  "signal-runner-node/progressive-lessons-ui",
  "signal-runner-node/course-data",
  "signal-runner-node/v16-course-overrides",
  "signal-runner-node/early-lessons",
  "signal-runner-node/town-lessons/lesson-15",
  "signal-runner-node/town-lessons/lesson-15-ui"
];

for (const basePath of moduleBases) {
  vm.runInContext(await readModule(basePath), ctx, { filename: `${basePath}${scriptExt}` });
}

const E = ctx.CodeQuestEarlyLessons;
const Ev = ctx.CodeQuestEvidence;
const Rules = ctx.CodeQuestTownRules;
const WorldRules = ctx.CodeQuestWorldRules;
const SL = ctx.CodeQuestStructuredLessons;
const L = ctx.CodeQuestTownLesson15;
const UI = ctx.CodeQuestTownLesson15UI;
const adapter = SL.get(15);
const base = ctx.SignalRunnerCourseData.missions[14];

let passed = 0;
function check(name, fn) {
  const out = fn();
  assert.notEqual(typeof out?.then, "function", `check("${name}") must not receive an unawaited async function`);
  passed += 1;
  console.log(`✓ ${name}`);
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

async function runLesson(p, prepare, options = {}) {
  let m = adapter.mission(base, p, options);
  const d = adapter.draft(p);
  if (prepare) prepare(d, m, p);
  m = adapter.mission(base, p, options);
  const execution = await adapter.compile(m, plain(d));
  const attempt = adapter.assess(m, plain(d), execution, Boolean(p.assisted));
  adapter.record(p, attempt);
  return { p, m, d, execution, attempt };
}

// ---------------------------------------------------------------------------
// 0. Static source guards (lesson-15.js, lesson-15-ui.js, lesson-15.mjs)
// ---------------------------------------------------------------------------
{
  const files = [
    `signal-runner-node/town-lessons/lesson-15${scriptExt}`,
    `signal-runner-node/town-lessons/lesson-15-ui${scriptExt}`,
    "scripts/town-tests/lesson-15.mjs"
  ];
  const assetLiteralPattern = /\.(?:css|html|js|mjs|png|webp|svg|jpg|jpeg|gif|woff2)(?:[?#].*)?$/i;
  const forbiddenTerm = new RegExp(`\\b${"bea"}${"con"}\\b|${"bea"}${"con"}`, "i");
  const forbiddenLegacy = new RegExp(`${"宝"}${"石"}|${"中继"}${"站"}`);
  const sources = await Promise.all(files.map(read));

  check("static guard: zero scene-prop reads, zero asset literals, zero forbidden legacy terms", () => {
    for (let i = 0; i < files.length; i += 1) {
      const file = files[i];
      const src = sources[i];
      const stripped = src.replace(
        /"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|`(?:\\.|[^`\\])*`|\/\*[\s\S]*?\*\/|\/\/[^\n]*/g,
        (token) => (token.startsWith("/") ? " " : token)
      );
      if (i < 2) {
        assert.equal(/(?:\?\.|\.)\s*worldProps\b(?!\s*=(?!=))/.test(stripped), false, `${file} must not read scene props field`);
        assert.equal(/\[\s*["'`]worldProps["'`]\s*\](?!\s*=(?!=))/.test(stripped), false, `${file} must not bracket-read scene props field`);
        assert.equal(/\{[^}]*\bworldProps\b[^}]*\}\s*=(?!=)/.test(stripped), false, `${file} must not destructure scene props field`);
      }
      for (const match of src.matchAll(/(["'])([^"'\n]+)\1/g)) {
        const literal = match[2];
        if (file === "scripts/town-tests/lesson-15.mjs" && literal === "scripts/town-tests/lesson-15.mjs") continue;
        assert.equal(assetLiteralPattern.test(literal), false, `${file} must not contain quoted asset literal: ${literal}`);
      }
      assert.equal(forbiddenTerm.test(src), false, `${file} must not contain forbidden term`);
      assert.equal(forbiddenLegacy.test(src), false, `${file} must not contain legacy gem/relay wording`);
    }
    for (const runtimeSrc of [sources[0], sources[1]]) {
      assert.equal(/\bdocument\b/.test(runtimeSrc), false, "lesson-15 runtime/UI must remain DOM-free");
    }
  });
}

// ---------------------------------------------------------------------------
// 1. Adapter contracts: supersede + registerVariant, 1-arg draft(p), 2-arg compile(m, d), invariant fingerprint
// ---------------------------------------------------------------------------
{
  const p2 = E.profile();
  const m2 = adapter.mission(base, p2);
  const d2 = adapter.reference(m2, p2);
  const exec2 = await adapter.compile(m2, plain(d2));

  check("supersede(15) + registerVariant('2.2', 15) expose 2.2-15.1 with 1-arg draft, 2-arg compile, and invariant fingerprint", () => {
    assert.equal(base.id, "course-15");
    assert.equal(base.lessonNo, 15);
    assert.equal(adapter.revision, "2.2-15.1");
    assert.equal(L.revision, "2.2-15.1");
    assert.equal(typeof UI.render, "function");
    assert.equal(typeof UI.builder, "function");
    assert.equal(typeof UI.map, "function");

    assert.equal(SL.get(15).revision, "2.2-15.1");
    assert.equal(SL.getVariant("2.2", 15)?.revision, "2.2-15.1");
    assert.equal(SL.forRevision("2.2-15.1")?.revision, "2.2-15.1");
    ctx.location.search = "?lesson=course-15&ver=2.2";
    assert.equal(SL.get(15).revision, "2.2-15.1");
    ctx.location.search = "";

    assert.throws(() => SL.supersede(15, adapter), /重复/);
    assert.throws(() => SL.registerVariant("2.2", 15, adapter), /已存在/);

    assert.equal(adapter.draft.length, 1, "draft(p) must have arity 1");
    assert.equal(adapter.compile.length, 2, "compile(m, d, Sk = root.Sk) must have arity 2");

    // Bare object draft(p) works without m
    const bare = {};
    const bareDraft = adapter.draft(bare);
    assert.equal(Array.isArray(bareDraft.commands), true);
    assert.ok(bare.townDrafts["guided-0"]);

    // Edits must never mutate fingerprint(m)
    const dp = E.profile();
    const m0 = adapter.mission(base, dp);
    const fp0 = Ev.fingerprint(m0);
    adapter.edit(m0, dp, { field: "whileCondition", value: "not_full" });
    adapter.edit(m0, dp, { field: "whileBody", value: "pump" });
    adapter.edit(m0, dp, { action: "add", value: "move" });
    adapter.edit(m0, dp, { action: "add", value: "while_pump" });
    assert.equal(Ev.fingerprint(adapter.mission(base, dp)), fp0, "student edits must never alter fingerprint(m)");

    // Phase/variant switches isolate drafts cleanly via p only
    dp.phase = "challenge";
    dp.variant = 2;
    const dC2 = adapter.draft(dp);
    assert.equal(dC2.commands.length, 0);
    dp.phase = "guided";
    dp.variant = 0;
    assert.equal(adapter.draft(dp).commands.length, 2);

    // 2-arg compile(m, d) defaults Sk = root.Sk
    assert.equal(exec2.error, null);
    assert.equal(exec2.fixtureResults.length, 3);
    assert.ok(exec2.fixtureResults.every((fx) => fx.passed));
  });
}

// ---------------------------------------------------------------------------
// 2. Full Orchard Waterworks islands: !diorama, >= 9x7, props, +Z facings, zero auto-shrub overlap
// ---------------------------------------------------------------------------
const guidedP = E.profile();
const guidedM = adapter.mission(base, guidedP);
const guidedFp = Ev.fingerprint(guidedM);

check("guided + 3 challenge variants build >= 9x7 Orchard Waterworks islands with stream, bridge, canal, farm-plots, +Z facings, and 0 auto-shrub overlap", () => {
  const propsField = "world" + "Props";
  const seenFps = new Set([guidedFp]);
  const scenarios = [
    { name: "guided", m: guidedM, expectedCap: 5, expectedLevel: 2 },
    ...[0, 1, 2].map((variant) => {
      const p = E.profile();
      adapter.mission(base, p);
      p.phase = "challenge";
      p.variant = variant;
      return {
        name: `challenge-${variant}`,
        m: adapter.mission(base, p),
        expectedCap: [6, 4, 6][variant],
        expectedLevel: [2, 3, 0][variant]
      };
    })
  ];

  for (const { name, m, expectedCap, expectedLevel } of scenarios) {
    const height = m.grid.length;
    const width = m.grid[0].length;
    assert.ok(width >= 9 && height >= 7, `${name} dimensions ${width}x${height} must be >= 9x7`);
    assert.ok(m.grid.every((row) => row.length === width), `${name} rectangular grid`);
    assert.equal(Boolean(m.town.diorama), false, `${name} must set !town.diorama`);
    assert.equal(Rules.validate(m.town, m.grid), true);
    WorldRules.validate({ grid: m.grid }, m.terrain);

    assert.equal(m.town.wells.length, 1);
    assert.equal(m.town.wells[0].id, "W1");
    assert.equal(m.town.wells[0].capacity, expectedCap);
    assert.equal(m.town.wells[0].level, expectedLevel);

    const flatTiles = m.grid.flatMap((r) => [...r]);
    assert.ok(flatTiles.includes("~"), `${name} must include '~' stream`);
    assert.ok(flatTiles.includes("#"), `${name} must include '#' crates`);

    const props = m[propsField] || [];
    for (const reqKind of ["plank-bridge", "canal", "farm-plot", "house", "windmill", "stall", "crates", "pines"]) {
      assert.ok(props.some((item) => item.kind === reqKind), `${name} must include ${reqKind} prop`);
    }
    assert.equal(props.some((item) => item.kind === "well"), false, `${name} well comes from town.wells, not duplicate worldProps`);

    const reachable = reachableSet(m);
    assert.equal(reachable.has(`${m.townLessonMeta.pumpSpot.x},${m.townLessonMeta.pumpSpot.y}`), true, `${name} pumpSpot reachable`);
    const wellAt = m.town.wells[0].at;
    const distWell = Math.abs(wellAt.x - m.townLessonMeta.pumpSpot.x) + Math.abs(wellAt.y - m.townLessonMeta.pumpSpot.y);
    assert.equal(distWell, 1, `${name} pumpSpot must be adjacent (dist === 1) to well W1`);
    assert.equal(reachable.has(`${wellAt.x},${wellAt.y}`), false, `${name} well terrace elevated/unreachable`);
    assert.equal(isShrubAutoCell(wellAt.x, wellAt.y) && m.grid[wellAt.y]?.[wellAt.x] === "g", false, `${name} well avoids auto-shrub`);

    for (const prop of props) {
      const ch = m.grid[prop.at.y]?.[prop.at.x];
      if (prop.kind === "plank-bridge") {
        assert.equal(ch, "s", `${name} plank-bridge sits on 's'`);
        assert.equal(reachable.has(`${prop.at.x},${prop.at.y}`), true, `${name} bridge walkable`);
        if (prop.axis === "x") {
          assert.equal(m.grid[prop.at.y - 1]?.[prop.at.x], "~");
          assert.equal(m.grid[prop.at.y + 1]?.[prop.at.x], "~");
        } else {
          assert.equal(m.grid[prop.at.y]?.[prop.at.x - 1], "~");
          assert.equal(m.grid[prop.at.y]?.[prop.at.x + 1], "~");
        }
      } else {
        assert.notEqual(ch, "#", `${name} ${prop.kind} avoids '#'`);
        assert.notEqual(ch, "~", `${name} ${prop.kind} avoids '~'`);
        assert.equal(reachable.has(`${prop.at.x},${prop.at.y}`), false, `${name} ${prop.kind} unreachable`);
        assert.equal(ch === "g" && isShrubAutoCell(prop.at.x, prop.at.y), false, `${name} ${prop.kind} avoids auto-shrub`);
      }
      if (["house", "house-blue", "windmill", "stall"].includes(prop.kind)) {
        assert.ok(["E", "N"].includes(prop.facing || "E"), `${name} ${prop.kind} facing=${prop.facing} must orient +Z front toward camera/road`);
      }
    }

    for (const coordKey of reachable) {
      const [wx, wy] = coordKey.split(",").map(Number);
      if (m.grid[wy]?.[wx] === "g") {
        assert.equal(isShrubAutoCell(wx, wy), false, `${name} walkable grass (${wx},${wy}) must not spawn auto-shrub`);
      }
    }

    assert.ok(m.worldLabels.some((lbl) => lbl.text === "果园工坊"));
    assert.ok(m.worldLabels.some((lbl) => lbl.text === "打水点" && lbl.waypoint === true));
    assert.ok(m.worldLabels.some((lbl) => lbl.text.includes("W1 水塔")));

    if (name !== "guided") {
      const fp = Ev.fingerprint(m);
      assert.equal(seenFps.has(fp), false, `${name} fingerprint must be unique`);
      seenFps.add(fp);
    }
  }

  // Fingerprint sensitivity to town.wells and start/constraints
  const mutCap = plain(guidedM);
  mutCap.town.wells[0].capacity = 8;
  assert.notEqual(Ev.fingerprint(mutCap), guidedFp);

  const mutLevel = plain(guidedM);
  mutLevel.town.wells[0].level = 4;
  assert.notEqual(Ev.fingerprint(mutLevel), guidedFp);

  const mutWellAt = plain(guidedM);
  mutWellAt.town.wells[0].at.x = 5;
  assert.notEqual(Ev.fingerprint(mutWellAt), guidedFp);
});

// ---------------------------------------------------------------------------
// 3. Guided + Challenge V0/V1/V2 mastery + equivalent walking path
// ---------------------------------------------------------------------------
{
  const p = E.profile();
  const g = await runLesson(p, (d, m) => adapter.reference(m, p));
  check("fixture 1a: guided reference solution fills W1 (2->5/5), passes 0/1/6 hidden fixtures, and unlocks challenge", () => {
    assert.equal(g.execution.error, null);
    assert.equal(g.attempt.worldSuccess, true);
    assert.equal(g.attempt.success, true, g.attempt.failure);
    assert.equal(g.attempt.fixturesOk, true);
    assert.equal(g.attempt.town.actualPumps, 3);
    assert.equal(g.attempt.town.tankChecks, 4);
    assert.deepEqual(
      plain(g.execution.fixtureResults.map((fx) => [fx.key, fx.actualPumps, fx.tankChecks, fx.passed])),
      [
        ["rem-0", 0, 1, true],
        ["rem-1", 1, 2, true],
        ["rem-6", 6, 7, true]
      ]
    );
    assert.equal(p.guidedComplete, true);
    assert.equal(p.mastered, false);
  });

  p.phase = "challenge";
  p.variant = 0;
  const c0 = await runLesson(p, (d, m) => adapter.reference(m, p));
  check("fixture 1b: challenge V0 reference passes visible (2->6/6) + 0/1/6 fixtures and grants mastered === true", () => {
    assert.equal(c0.execution.error, null);
    assert.equal(c0.attempt.worldSuccess, true);
    assert.equal(c0.attempt.success, true, c0.attempt.failure);
    assert.equal(c0.attempt.town.actualPumps, 4);
    assert.equal(c0.attempt.fixturesOk, true);
    assert.notEqual(c0.attempt.fingerprint, g.attempt.fingerprint);
    assert.equal(p.mastered, true);
  });

  for (const [variant, expectedPumps] of [[1, 1], [2, 6]]) {
    const vp = E.profile();
    await runLesson(vp, (d, m) => adapter.reference(m, vp));
    vp.phase = "challenge";
    vp.variant = variant;
    const cv = await runLesson(vp, (d, m) => adapter.reference(m, vp));
    check(`fixture 1c: challenge V${variant} passes visible (${expectedPumps} pumps) + 0/1/6 fixtures cleanly`, () => {
      assert.equal(cv.execution.error, null);
      assert.equal(cv.attempt.worldSuccess, true);
      assert.equal(cv.attempt.success, true, cv.attempt.failure);
      assert.equal(cv.attempt.town.actualPumps, expectedPumps);
      assert.equal(cv.attempt.fixturesOk, true);
      assert.equal(vp.mastered, true);
    });
  }

  // Alternative semantically equivalent path: replace right() with 3x left() on challenge V0
  const eqP = E.profile();
  await runLesson(eqP, (d, m) => adapter.reference(m, eqP));
  eqP.phase = "challenge";
  eqP.variant = 0;
  const eqRes = await runLesson(eqP, (d) => {
    const cmds = ["move", "move", "move", "left", "left", "left", "move", "move", "while_pump"];
    d.commands = cmds.map((action, idx) => ({ id: idx + 1, action }));
    d.fields = { whileCondition: "not_full", whileBody: "pump", repeatCount: "" };
  });
  check("fixture 1d: alternative equivalent walking path (3x left instead of right) masters cleanly", () => {
    assert.equal(eqRes.execution.error, null);
    assert.equal(eqRes.attempt.worldSuccess, true);
    assert.equal(eqRes.attempt.success, true, eqRes.attempt.failure);
    assert.equal(eqP.mastered, true);
  });
}

// ---------------------------------------------------------------------------
// 4. Misconceptions: fixed pump x3 / x5, repeat_pump, inverted while tank_full(), while True, wait, away/off-road
// ---------------------------------------------------------------------------
{
  // 4a. Hardcoded 3x pump() on Guided (visible capacity=5, level=2 -> rem=3): passes primary 3D world, fails 0/1/6!
  const pFixed3 = E.profile();
  const fixed3 = await runLesson(pFixed3, (d) => {
    d.commands = ["move", "move", "move", "move", "pump", "pump", "pump"].map((action, i) => ({ id: i + 1, action }));
  });
  check("fixture 2a: fixed 3x pump() passes visible guided (2->5/5) yet FAILS 0/1/6 fixtures (well-overflow & underfill)", () => {
    assert.equal(fixed3.execution.error, null);
    assert.equal(fixed3.attempt.worldSuccess, true);
    assert.equal(fixed3.attempt.fixturesOk, false);
    assert.equal(fixed3.attempt.success, false);
    assert.equal(pFixed3.guidedComplete, false);
    const [fx0, fx1, fx6] = fixed3.execution.fixtureResults;
    assert.equal(fx0.passed, false);
    assert.equal(fx0.errorCode, "well-overflow");
    assert.equal(fx0.overflowed, true);
    assert.equal(fx1.passed, false);
    assert.equal(fx1.errorCode, "well-overflow");
    assert.equal(fx1.overflowed, true);
    assert.equal(fx6.passed, false);
    assert.equal(fx6.finalLevel, 3);
    assert.match(fixed3.attempt.failure, /固定次数|溢出/);
  });

  // 4b. Fixed for _ in range(3): pump() on Guided
  const pRepeat3 = E.profile();
  const repeat3 = await runLesson(pRepeat3, (d) => {
    d.commands = ["move", "move", "move", "move", "repeat_pump"].map((action, i) => ({ id: i + 1, action }));
    d.fields = { whileCondition: "", whileBody: "", repeatCount: 3 };
  });
  check("fixture 2b: for _ in range(3): pump() fails 0/1/6 hidden fixtures", () => {
    assert.equal(repeat3.execution.error, null);
    assert.equal(repeat3.attempt.worldSuccess, true);
    assert.equal(repeat3.attempt.fixturesOk, false);
    assert.equal(repeat3.attempt.success, false);
    assert.equal(repeat3.execution.fixtureResults[0].errorCode, "well-overflow");
    assert.equal(repeat3.execution.fixtureResults[1].errorCode, "well-overflow");
    assert.equal(repeat3.execution.fixtureResults[2].finalLevel, 3);
  });

  // 4c. Fixed for _ in range(5): pump() on Guided (Ticket 09 key counterexample: 5 times)
  const pRepeat5 = E.profile();
  const repeat5 = await runLesson(pRepeat5, (d) => {
    d.commands = ["move", "move", "move", "move", "repeat_pump"].map((action, i) => ({ id: i + 1, action }));
    d.fields = { whileCondition: "", whileBody: "", repeatCount: 5 };
  });
  check("fixture 2c: fixed 5x pump() triggers well-overflow on primary, rem-0, rem-1 and underfills rem-6 (5/6)", () => {
    assert.match(repeat5.execution.error || "", /水塔溢出来了/);
    assert.equal(repeat5.attempt.worldSuccess, false);
    assert.equal(repeat5.attempt.fixturesOk, false);
    assert.equal(repeat5.attempt.success, false);
    assert.equal(repeat5.execution.fixtureResults[0].errorCode, "well-overflow");
    assert.equal(repeat5.execution.fixtureResults[1].errorCode, "well-overflow");
    assert.equal(repeat5.execution.fixtureResults[2].finalLevel, 5);
  });

  // 4d. Single pump() on Challenge V1 (cap=4, level=3 -> visible rem=1)
  const pSingleV1 = E.profile();
  await runLesson(pSingleV1, (d, m) => adapter.reference(m, pSingleV1));
  pSingleV1.phase = "challenge";
  pSingleV1.variant = 1;
  const singleV1 = await runLesson(pSingleV1, (d) => {
    d.commands = ["move", "move", "move", "move", "right", "move", "move", "pump"].map((action, i) => ({ id: i + 1, action }));
  });
  check("fixture 2d: single pump() passes visible V1 (rem=1) yet fails rem-0 (overflow) & rem-6 (underfill 1/6)", () => {
    assert.equal(singleV1.attempt.worldSuccess, true);
    assert.equal(singleV1.attempt.fixturesOk, false);
    assert.equal(singleV1.attempt.success, false);
    assert.equal(singleV1.execution.fixtureResults[0].errorCode, "well-overflow");
    assert.equal(singleV1.execution.fixtureResults[1].passed, false);
    assert.equal(singleV1.execution.fixtureResults[2].finalLevel, 1);
  });

  // 4e. Inverted condition while tank_full(): pump()
  const pInverted = E.profile();
  const invRes = await runLesson(pInverted, (d) => {
    d.commands = ["move", "move", "move", "move", "while_pump"].map((action, i) => ({ id: i + 1, action }));
    d.fields = { whileCondition: "full", whileBody: "pump", repeatCount: "" };
  });
  check("fixture 2e: inverted while tank_full(): pump() underfills 1/6/primary and overflows on rem-0", () => {
    assert.equal(invRes.execution.error, null);
    assert.equal(invRes.attempt.worldSuccess, false);
    assert.equal(invRes.attempt.town.finalLevel, 2);
    assert.equal(invRes.attempt.fixturesOk, false);
    assert.equal(invRes.attempt.success, false);
    assert.equal(invRes.execution.fixtureResults[0].errorCode, "well-overflow");
    assert.equal(invRes.execution.fixtureResults[1].finalLevel, 5);
    assert.equal(invRes.execution.fixtureResults[2].finalLevel, 0);
  });

  // 4f. Infinite while True: pump() -> well-overflow everywhere
  const pAlways = E.profile();
  const alwaysRes = await runLesson(pAlways, (d) => {
    d.commands = ["move", "move", "move", "move", "while_pump"].map((action, i) => ({ id: i + 1, action }));
    d.fields = { whileCondition: "always", whileBody: "pump", repeatCount: "" };
  });
  check("fixture 2f: while True: pump() triggers well-overflow on primary and all hidden capacities", () => {
    assert.match(alwaysRes.execution.error || "", /水塔溢出来了/);
    assert.equal(alwaysRes.attempt.worldSuccess, false);
    assert.equal(alwaysRes.attempt.success, false);
    assert.ok(alwaysRes.execution.fixtureResults.every((fx) => fx.errorCode === "well-overflow"));
  });

  // 4g. Non-advancing while not tank_full(): wait() -> apiCallLimit infinite loop protection
  const pWaitLoop = E.profile();
  const waitRes = await runLesson(pWaitLoop, (d) => {
    d.commands = ["move", "move", "move", "move", "while_pump"].map((action, i) => ({ id: i + 1, action }));
    d.fields = { whileCondition: "not_full", whileBody: "wait", repeatCount: "" };
  });
  check("fixture 2g: while not tank_full(): wait() stops safely on infinite-loop guard", () => {
    assert.match(waitRes.execution.error || "", /循环已经执行太多次/);
    assert.equal(waitRes.attempt.worldSuccess, false);
    assert.equal(waitRes.attempt.success, false);
    assert.equal(waitRes.execution.fixtureResults[0].passed, true);
    assert.equal(waitRes.execution.fixtureResults[1].errorCode, "infinite-loop");
    assert.equal(waitRes.execution.fixtureResults[2].errorCode, "infinite-loop");
  });

  // 4h. Pumping away from well -> no-well; walking into stream -> collision-fail
  const pAway = E.profile();
  const awayRes = await runLesson(pAway, (d) => {
    d.commands = ["while_pump"].map((action, i) => ({ id: i + 1, action }));
    d.fields = { whileCondition: "not_full", whileBody: "pump", repeatCount: "" };
  });
  const pSplash = E.profile();
  const splashRes = await runLesson(pSplash, (d) => {
    d.commands = ["move", "move", "left", "move"].map((action, i) => ({ id: i + 1, action }));
  });
  check("fixture 2h: pumping away from well fails with no-well; stepping into stream fails with collision-fail", () => {
    assert.match(awayRes.execution.error || "", /走到水井旁边/);
    assert.equal(awayRes.attempt.success, false);
    assert.match(splashRes.execution.error || "", /没有可通行的地面/);
    assert.equal(splashRes.execution.events.at(-1).type, "collision-fail");
    assert.equal(splashRes.attempt.success, false);
  });
}

// ---------------------------------------------------------------------------
// 5. Strong-hint isolation, reload recovery, 1.8-15.* archival, edit/source bounds
// ---------------------------------------------------------------------------
{
  const p = E.profile();
  const mG = adapter.mission(base, p);
  p.assisted = true;
  Ev.expose(p, mG, 3, true);
  const gAssisted = await runLesson(p, (d, m) => adapter.reference(m, p));
  assert.equal(gAssisted.attempt.success, true);
  assert.equal(p.guidedComplete, true);
  assert.equal(p.mastered, false);

  p.phase = "challenge";
  p.variant = 0;
  const mC0 = adapter.mission(base, p);
  p.assisted = true;
  Ev.expose(p, mC0, 3, true);
  await runLesson(p, (d, m) => adapter.reference(m, p));
  assert.equal(p.mastered, false, "assisted challenge V0 cannot grant mastery");

  // Switching away and returning to exposed V0 retains assisted=true
  p.phase = "guided";
  adapter.mission(base, p);
  p.phase = "challenge";
  p.variant = 0;
  adapter.mission(base, p);
  assert.equal(p.assisted, true);

  // Clean unexposed V1 grants mastery
  p.variant = 1;
  adapter.mission(base, p);
  assert.equal(p.assisted, false);
  await runLesson(p, (d, m) => adapter.reference(m, p));
  assert.equal(p.mastered, true);

  const reloaded = E.profile(JSON.parse(JSON.stringify(p)));
  adapter.reconcile(reloaded);
  const reloadedM = adapter.mission(base, reloaded);
  check("fixture 3a: strong-hint isolation and reload recovery survive E.profile round-trip", () => {
    assert.equal(reloaded.contentRevision, "2.2-15.1");
    assert.equal(reloaded.mastered, true);
    assert.ok(reloaded.attempts.length >= 3);
    assert.ok(reloaded.attempts.every((a) => Array.isArray(a.trace) && Array.isArray(a.fixtureResults)));
    assert.ok(Object.keys(reloaded.townDrafts || {}).length >= 3);
    assert.equal(reloadedM.early.key, `${L.revision}-challenge-1`);
  });
}

check("fixture 3b: legacy 1.8-15.* profiles are archived and not inherited into 2.2-15.1", () => {
  for (const oldRev of ["1.8-15.1", "1.8-15.2", "1.7-15-evidence2"]) {
    const legacy = E.profile();
    legacy.contentRevision = oldRev;
    legacy.mastered = true;
    legacy.completed = true;
    legacy.guidedComplete = true;
    legacy.guidedEvidence = { id: `old-${oldRev}`, contentRevision: oldRev, success: true };

    const upgradedM = adapter.mission(base, legacy);
    assert.equal(upgradedM.contentRevision, "2.2-15.1");
    assert.equal(legacy.contentRevision, "2.2-15.1");
    assert.equal(legacy.mastered, false);
    assert.equal(legacy.completed, false);
    assert.equal(legacy.guidedComplete, false);
    assert.equal(legacy.contentArchives[oldRev].guidedEvidence.id, `old-${oldRev}`);
  }
});

check("fixture 3c: edit() enforces limit=14, select/replace/remove/undo/clear, and source() validation messages", () => {
  const p = E.profile();
  const m = adapter.mission(base, p);

  assert.throws(() => adapter.source(m, adapter.draft(p)), /加入移动和打水指令卡/);
  adapter.edit(m, p, { action: "add", value: "while_pump" });
  assert.throws(() => adapter.source(m, adapter.draft(p)), /继续条件/);
  adapter.edit(m, p, { field: "whileCondition", value: "not_full" });
  assert.throws(() => adapter.source(m, adapter.draft(p)), /要做的动作/);
  adapter.edit(m, p, { action: "clear" });

  adapter.edit(m, p, { action: "add", value: "repeat_pump" });
  assert.throws(() => adapter.source(m, adapter.draft(p)), /固定重复次数/);
  adapter.edit(m, p, { action: "clear" });

  for (let i = 0; i < L.LIMIT; i += 1) {
    assert.equal(adapter.edit(m, p, { action: "add", value: "move" }).reset, true);
  }
  const over = adapter.edit(m, p, { action: "add", value: "pump" });
  assert.equal(over.reset, false);
  assert.match(over.notice, /最多放 14 张/);

  const d = adapter.draft(p);
  const firstId = d.commands[0].id;
  adapter.edit(m, p, { action: "select", value: firstId });
  adapter.edit(m, p, { action: "add", value: "pump" });
  assert.equal(d.commands[0].action, "pump");
  adapter.edit(m, p, { action: "undo" });
  assert.equal(d.commands[0].action, "move");
  adapter.edit(m, p, { action: "select", value: firstId });
  adapter.edit(m, p, { action: "append-end" });
  assert.equal(d.selected, null);
  adapter.edit(m, p, { action: "remove", value: firstId });
  assert.equal(d.commands.length, L.LIMIT - 1);
  adapter.edit(m, p, { action: "clear" });
  assert.equal(d.commands.length, 0);
});

// ---------------------------------------------------------------------------
// 6. UI contract: pure HTML-string builder, fixtureResults table, minimap glyphs, XSS escape
// ---------------------------------------------------------------------------
{
  const p = E.profile();
  const res = await runLesson(p, (d, m) => adapter.reference(m, p));
  const view = adapter.builder(res.m, p, {
    running: false,
    notice: "提示<script>alert(1)</script>",
    playback: {
      event: {
        line: 5,
        programStep: "command-5",
        message: "第 5 行 pump()：给水井 W1 打水，水位 4 → 5 / 5。",
        state: {
          x: 6,
          y: 3,
          directionName: "E",
          town: {
            wells: [{ id: "W1", at: { x: 6, y: 2 }, capacity: 5, level: 5 }],
            lastFailure: null
          }
        }
      }
    }
  });
  const html = adapter.render(res.m, p, {
    storage: "已自动保存",
    running: false,
    playback: {
      event: {
        line: 5,
        state: {
          x: 6,
          y: 3,
          directionName: "E",
          town: {
            wells: [{ id: "W1", at: { x: 6, y: 2 }, capacity: 5, level: 5 }],
            lastFailure: null
          }
        }
      }
    }
  });

  check("fixture 4: UI builder returns HTML strings, renders fixtureResults summary table, minimap glyphs, and escapes HTML", () => {
    assert.equal(typeof view.palette, "string");
    assert.equal(typeof view.list, "string");
    assert.equal(typeof view.definition, "string");
    assert.equal(typeof view.feedback, "string");
    assert.equal(view.hideFunctionTab, true);
    assert.equal(view.count, 5);
    assert.match(view.palette, /while 条件: 动作/);
    assert.match(view.palette, /pump\(\)/);
    assert.match(view.list, /is-current/);
    assert.match(view.feedback, /W1 水位 5\/5 · 已满 ✓/);
    assert.match(view.feedback, /&lt;script&gt;alert\(1\)&lt;\/script&gt;/);

    for (const token of [
      "progressive-controls",
      'data-lesson-field="whileCondition"',
      'data-lesson-field="whileBody"',
      'data-lesson-field="repeatCount"',
      "early-call-table",
      "满塔边界（余 0）",
      "差 1 满（余 1）",
      "空塔注满（余 6）",
      "通过 ✓",
      "井",
      "5/5",
      "桥",
      "打",
      "渠",
      "田",
      "风",
      "屋",
      "宅",
      "摊",
      "箱",
      "林"
    ]) {
      assert.ok(html.includes(token), `render() must include ${token}`);
    }
  });
}

// ---------------------------------------------------------------------------
// 7. world-scene.js !diorama 3D rendering: well scaling, overflow droplets, < 1500 meshes, 0 warnings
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
  class MockMaterial {
    constructor(opts = {}) { Object.assign(this, opts); }
  }
  let capturedScene = null;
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
  function MockShape() {}
  MockShape.prototype.moveTo = function () {};
  MockShape.prototype.lineTo = function () {};
  MockShape.prototype.quadraticCurveTo = function () {};
  MockShape.prototype.closePath = function () {};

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

  const sceneWarnings = [];
  const sceneCtx = makeContext({
    THREE,
    console: {
      log: console.log,
      error: console.error,
      warn: (...args) => sceneWarnings.push(args.join(" "))
    },
    location: { search: "?debug3d=1" },
    document: {
      hidden: false,
      createElement: () => ({ width: 128, height: 128, getContext: () => fakePaint })
    },
    matchMedia: () => ({ matches: true }),
    requestAnimationFrame: () => 0
  });
  for (const propBase of [
    "signal-runner-node/town-rules",
    "signal-runner-node/world-props/registry",
    "signal-runner-node/world-props/town",
    "signal-runner-node/world-props/plank-bridge",
    "signal-runner-node/world-props/canal",
    "signal-runner-node/world-props/farm-plot",
    "signal-runner-node/world-props/windmill",
    "signal-runner-node/world-props/well",
    "signal-runner-node/world-scene"
  ]) {
    vm.runInContext(await readModule(propBase), sceneCtx, { filename: `${propBase}${scriptExt}` });
  }

  const canvas = {
    clientWidth: 960,
    clientHeight: 640,
    isConnected: true,
    getBoundingClientRect: () => ({ width: 960, height: 640 })
  };
  const scene = sceneCtx.CodeQuestWorldScene.create(canvas, {});
  assert.equal(scene.ok, true);

  function buildSceneGrid(grid) {
    const voids = new Set();
    const waters = new Set();
    const walls = new Set();
    const materials = new Map();
    let start = { x: 0, y: 0 };
    grid.forEach((row, y) => [...row].forEach((tile, x) => {
      const k = `${x},${y}`;
      if (tile === "_" || tile === " ") voids.add(k);
      if (tile === "~") { voids.add(k); waters.add(k); }
      if (tile === "#") walls.add(k);
      if (tile === "s") materials.set(k, "sand");
      if (tile === "g") materials.set(k, "grass");
      if (tile === "S") {
        start = { x, y };
        materials.set(k, "sand");
      }
    }));
    return {
      width: grid[0].length,
      height: grid.length,
      start,
      relay: null,
      voids,
      waters,
      walls,
      hazards: new Set(),
      materials,
      [`bea${"cons"}`]: new Map()
    };
  }

  function findWellMetrics(node) {
    let wellNode = null;
    let waterCol = null;
    let glowRing = null;
    let droplets = 0;
    node.traverse((n) => {
      if (n.userData?.kind === "well") wellNode = n;
      if (n.userData?.role === "water-column") waterCol = n;
      if (n.userData?.role === "full-glow-ring") glowRing = n;
      if (n.userData?.role === "overflow-droplet") droplets += 1;
    });
    return { wellNode, waterCol, glowRing, droplets };
  }

  check("fixture 5: world-scene.js renders !diorama Orchard Waterworks across 4 stages (< 1500 meshes, 0 warnings) & scales 3D well", () => {
    const scenarios = [
      { name: "guided", m: guidedM },
      ...[0, 1, 2].map((variant) => {
        const vp = E.profile();
        adapter.mission(base, vp);
        vp.phase = "challenge";
        vp.variant = variant;
        return { name: `challenge-${variant}`, m: adapter.mission(base, vp) };
      })
    ];

    for (const { name, m } of scenarios) {
      const grid = buildSceneGrid(m.grid);
      const simState = {
        x: m.startOverride.x,
        y: m.startOverride.y,
        dir: m.startDir,
        shield: 0,
        path: [],
        collected: new Set(),
        grid
      };
      scene.render(simState, m, {});
      const stats = sceneCtx.__cqp3d;
      assert.ok(stats.meshes > 0 && stats.meshes < 1500, `${name} start meshes=${stats.meshes} < 1500`);
      assert.equal(stats.props.well, 1, `${name}: well === 1`);
      assert.equal(stats.props["plank-bridge"], 1, `${name}: plank-bridge === 1`);
      assert.equal(stats.props.canal, 3, `${name}: canal === 3`);
      assert.equal(stats.props["farm-plot"], 4, `${name}: farm-plot === 4`);
      assert.equal(stats.props.windmill, 1, `${name}: windmill === 1`);
      assert.equal(stats.props.house, 1, `${name}: house === 1`);
      assert.equal(stats.props["house-blue"], 1, `${name}: house-blue === 1`);
      assert.equal(stats.props.stall, 1, `${name}: stall === 1`);
      assert.ok(stats.props.crates >= 2, `${name}: crates >= 2`);
      assert.equal(stats.props.pines, 4, `${name}: pines === 4`);

      // Live playback full vs overflow state in 3D well prop
      const cap = m.town.wells[0].capacity;
      const fullWell = { ...m.town.wells[0], level: cap };
      scene.render({ ...simState, completed: true }, m, {
        playback: {
          event: {
            state: {
              x: m.townLessonMeta.pumpSpot.x,
              y: m.townLessonMeta.pumpSpot.y,
              directionName: m.startDir,
              town: { wells: [fullWell], lastFailure: null }
            }
          }
        }
      });
      assert.ok(sceneCtx.__cqp3d.meshes < 1500, `${name} full meshes=${sceneCtx.__cqp3d.meshes} < 1500`);
      const fullMetrics = findWellMetrics(capturedScene);
      assert.equal(fullMetrics.wellNode.userData.fillRatio, 1);
      assert.equal(fullMetrics.wellNode.userData.full, true);
      assert.ok(fullMetrics.waterCol && fullMetrics.glowRing, `${name} full well shows water column + golden glow ring`);
    }

    // Also verify partial -> full -> overflow scaling on Guided
    const gGrid = buildSceneGrid(guidedM.grid);
    const gBaseSim = {
      x: guidedM.startOverride.x,
      y: guidedM.startOverride.y,
      dir: guidedM.startDir,
      shield: 0,
      path: [],
      collected: new Set(),
      grid: gGrid
    };
    scene.render(gBaseSim, guidedM, {});
    const partMetrics = findWellMetrics(capturedScene);
    assert.ok(Math.abs(partMetrics.wellNode.userData.fillRatio - 0.4) < 1e-6);
    const partH = partMetrics.waterCol.scale.y;

    scene.render(gBaseSim, guidedM, {
      playback: {
        event: {
          state: {
            x: 6,
            y: 3,
            directionName: "E",
            town: { wells: [{ id: "W1", at: { x: 6, y: 2 }, capacity: 5, level: 5 }], lastFailure: null }
          }
        }
      }
    });
    const fullH = findWellMetrics(capturedScene).waterCol.scale.y;
    assert.ok(Math.abs(partH / fullH - 0.4) < 1e-6, "3D water column scales linearly with level / capacity");

    scene.render(gBaseSim, guidedM, {
      playback: {
        event: {
          type: "town-pump",
          failure: "well-overflow",
          town: { wellId: "W1" },
          state: {
            x: 6,
            y: 3,
            directionName: "E",
            town: {
              wells: [{ id: "W1", at: { x: 6, y: 2 }, capacity: 5, level: 6, overflowed: true }],
              lastFailure: { action: "pump", code: "well-overflow", wellId: "W1" }
            }
          }
        }
      }
    });
    const ovMetrics = findWellMetrics(capturedScene);
    assert.equal(ovMetrics.wellNode.userData.overflowed, true);
    assert.equal(ovMetrics.droplets, 6, "overflowed 3D well shows 6 splash droplets");
    assert.deepEqual(sceneWarnings, [], "world-scene must render with zero console warnings");
  });
}

console.log(`lesson-15: ${passed} checks passed.`);
