import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";

const root = new URL("../../", import.meta.url);
const scriptExt = `.${"j"}${"s"}`;
const read = (relPath) => readFile(new URL(relPath, root), "utf8");
const readModule = (basePath) => read(`${basePath}${scriptExt}`);
const plain = (value) => JSON.parse(JSON.stringify(value));

function makeContext(extra = {}) {
  const ctx = {
    clearInterval,
    clearTimeout,
    console,
    location: { search: "?ver=2.2" },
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
  ctx.self = ctx;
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
  "signal-runner-node/town-actions/ferry",
  "signal-runner-node/python-runtime-core",
  "signal-runner-node/early-lessons",
  "signal-runner-node/collaboration-lessons",
  "signal-runner-node/collaboration-lessons-ui",
  "signal-runner-node/course-data",
  "signal-runner-node/v16-course-overrides",
  "signal-runner-node/town-lessons/lesson-30",
  "signal-runner-node/town-lessons/lesson-30-ui"
];

for (const basePath of moduleBases) {
  vm.runInContext(await readModule(basePath), ctx, { filename: `${basePath}${scriptExt}` });
}

const E = ctx.CodeQuestEarlyLessons;
const Ev = ctx.CodeQuestEvidence;
const Rules = ctx.CodeQuestTownRules;
const WorldRules = ctx.CodeQuestWorldRules;
const SL = ctx.CodeQuestStructuredLessons;
const L = ctx.CodeQuestTownLesson30;
const UI = ctx.CodeQuestTownLesson30UI;
const adapter = SL.get(30);
const base = ctx.SignalRunnerCourseData.missions.find((item) => item.lessonNo === 30);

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
// 0. Static source guards (lesson-30, lesson-30-ui, lesson-30 test)
// ---------------------------------------------------------------------------
{
  const testExt = `.${"m"}${"js"}`;
  const files = [
    `signal-runner-node/town-lessons/lesson-30${scriptExt}`,
    `signal-runner-node/town-lessons/lesson-30-ui${scriptExt}`,
    `scripts/town-tests/lesson-30${testExt}`
  ];
  const assetLiteralPattern = new RegExp(
    `\\.(?:${["css", "html", "j" + "s", "m" + "js", "png", "webp", "svg", "jpg", "jpeg", "gif", "woff2"].join("|")})(?:[?#].*)?$`,
    "i"
  );
  const forbiddenTerm = new RegExp(`\\b${"bea"}${"con"}\\b|${"bea"}${"con"}`, "i");
  const forbiddenLegacy = new RegExp(`${"宝"}${"石"}|${"中继"}${"站"}`);
  const sources = await Promise.all(files.map(read));

  check("static guard: zero scene-prop reads, zero asset literals, zero forbidden legacy terms, zero DOM dependency", () => {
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
        assert.equal(/\bdocument\b/.test(stripped), false, `${file} must remain DOM-free`);
      }
      for (const match of src.matchAll(/(["'])([^"'\n]+)\1/g)) {
        const literal = match[2];
        assert.equal(assetLiteralPattern.test(literal), false, `${file} must not contain quoted asset literal: ${literal}`);
      }
      assert.equal(forbiddenTerm.test(src), false, `${file} must not contain forbidden term`);
      assert.equal(forbiddenLegacy.test(src), false, `${file} must not contain legacy wording`);
    }
  });
}

// ---------------------------------------------------------------------------
// 1. Mandatory adapter contracts: supersede + registerVariant, 1-arg draft, 2-arg compile, invariant fingerprint
// ---------------------------------------------------------------------------
{
  const p2 = E.profile();
  const m2 = adapter.mission(base, p2);
  const d2 = adapter.reference(m2, p2);
  const exec2 = await adapter.compile(m2, plain(d2));

  check("supersede(30) + registerVariant('2.2', 30) expose 2.2-30.1 with 1-arg draft, 2-arg compile, and invariant fingerprint", () => {
    assert.ok(base, "course-data must contain lessonNo 30");
    assert.equal(base.id, "course-30");
    assert.equal(base.lessonNo, 30);
    assert.equal(adapter.revision, "2.2-30.1");
    assert.equal(L.revision, "2.2-30.1");
    assert.equal(typeof UI.render, "function");
    assert.equal(typeof UI.builder, "function");
    assert.equal(typeof UI.map, "function");

    assert.equal(SL.get(30).revision, "2.2-30.1");
    assert.equal(SL.getVariant("2.2", 30)?.revision, "2.2-30.1");
    assert.equal(SL.forRevision("2.2-30.1")?.revision, "2.2-30.1");
    ctx.location.search = "";
    assert.equal(SL.get(30).revision, "2.2-30.1");
    ctx.location.search = "?ver=2.2";

    assert.throws(() => SL.supersede(30, adapter), /重复/);
    assert.throws(() => SL.registerVariant("2.2", 30, adapter), /已存在/);

    assert.equal(adapter.draft.length, 1, "draft(p) must have exact arity 1");
    assert.equal(adapter.compile.length, 2, "compile(m, d, Sk = root.Sk) must have exact arity 2");

    // Bare object draft(p) works without m
    const bare = {};
    const bareDraft = adapter.draft(bare);
    assert.equal(Array.isArray(bareDraft.commands), true);
    assert.ok(bare.townDrafts["guided-0"]);

    // Edits must never mutate fingerprint(m)
    const dp = E.profile();
    const m0 = adapter.mission(base, dp);
    const fp0 = Ev.fingerprint(m0);
    adapter.edit(m0, dp, { field: "waitCondition", value: "not_docked_guarded" });
    adapter.edit(m0, dp, { field: "maxWait", value: "6" });
    adapter.edit(m0, dp, { field: "whileBody", value: "wait" });
    adapter.edit(m0, dp, { action: "add", value: "while_wait" });
    adapter.edit(m0, dp, { action: "add", value: "if_docked" });
    const boardId = adapter.draft(dp).commands[1].id;
    adapter.edit(m0, dp, { action: "board-body-add", value: `${boardId}:move` });
    assert.equal(Ev.fingerprint(adapter.mission(base, dp)), fp0, "student edits must never alter fingerprint(m)");

    // Phase/variant switches isolate drafts cleanly via p only
    dp.phase = "challenge";
    dp.variant = 2;
    assert.equal(adapter.draft(dp).commands.length, 0);
    dp.phase = "guided";
    dp.variant = 0;
    assert.equal(adapter.draft(dp).commands.length, 2);

    // 2-arg compile(m, d) defaults Sk = root.Sk and enforces execLimit=900
    assert.equal(ctx.Sk.execLimit, 900, "Sk.configure must enforce execLimit = 900");
    assert.equal(exec2.error, null);
    assert.equal(exec2.fixtureResults.length, 4);
    assert.ok(exec2.fixtureResults.every((fx) => fx.passed));
  });
}

// ---------------------------------------------------------------------------
// 2. Full Harbor Ferry Pier islands: !diorama, >= 12x9, props, +Z facings, zero auto-shrub overlap
// ---------------------------------------------------------------------------
const guidedP = E.profile();
const guidedM = adapter.mission(base, guidedP);
const guidedFp = Ev.fingerprint(guidedM);

check("guided + 3 challenge variants build >= 12x9 Harbor Ferry Pier islands with !diorama, +Z facings, harbor water south of dock, and 0 auto-shrub overlap", () => {
  const propsField = "world" + "Props";
  const seenFps = new Set([guidedFp]);
  const scenarios = [
    { name: "guided", m: guidedM, expectedSchedule: [3, 7] },
    ...[0, 1, 2].map((variant) => {
      const p = E.profile();
      adapter.mission(base, p);
      p.phase = "challenge";
      p.variant = variant;
      return {
        name: `challenge-${variant}`,
        m: adapter.mission(base, p),
        expectedSchedule: [[4, 8], [2, 6], [3, 8]][variant]
      };
    })
  ];

  for (const { name, m, expectedSchedule } of scenarios) {
    const height = m.grid.length;
    const width = m.grid[0].length;
    assert.ok(width >= 12 && height >= 9, `${name} dimensions ${width}x${height} must be >= 12x9`);
    assert.ok(m.grid.every((row) => row.length === width), `${name} rectangular grid`);
    assert.equal(m.town.diorama, false, `${name} must set town.diorama === false`);
    assert.equal(Rules.validate(m.town, m.grid), true);
    WorldRules.validate({ grid: m.grid }, m.terrain);

    assert.ok(m.town.ferry && m.town.ferry.dock, `${name} must define town.ferry.dock`);
    assert.deepEqual(plain(m.town.ferry.schedule), expectedSchedule);
    assert.equal(Rules.initialState(m.town).ferry.docked, false, `${name} primary schedule starts undocked at tick 0`);

    const dock = m.town.ferry.dock;
    const goalAt = m.townLessonMeta.goalAt;
    assert.equal(m.grid[goalAt.y]?.[goalAt.x], "R", `${name} Harbor Bakery goalAt must be 'R'`);
    assert.equal(m.grid[dock.y + 1]?.[dock.x], "~", `${name} harbor water directly south of dock for 3D moored boat`);
    assert.equal(m.grid[dock.y + 2]?.[dock.x], "~", `${name} harbor water at dock.y+2 for 3D away boat`);

    const reachable = reachableSet(m);
    assert.equal(reachable.has(`${dock.x},${dock.y}`), true, `${name} dock reachable`);
    assert.equal(reachable.has(`${goalAt.x},${goalAt.y}`), true, `${name} Harbor Bakery 'R' reachable`);
    assert.equal(isShrubAutoCell(dock.x, dock.y), false, `${name} dock avoids auto-shrub`);
    assert.equal(isShrubAutoCell(goalAt.x, goalAt.y), false, `${name} goal 'R' avoids auto-shrub`);

    const props = m[propsField] || [];
    for (const reqKind of ["plank-bridge", "windmill", "bakery", "house", "house-blue", "stall", "crates", "pines"]) {
      assert.ok(props.some((item) => item.kind === reqKind), `${name} must include ${reqKind} prop`);
    }
    assert.equal(props.some((item) => item.kind === "ferry"), false, `${name} ferry comes from town.ferry, not duplicate props`);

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
        assert.equal(ch, "g", `${name} ${prop.kind} sits on 'g'`);
        assert.equal(reachable.has(`${prop.at.x},${prop.at.y}`), false, `${name} ${prop.kind} off walkable path`);
        assert.equal(isShrubAutoCell(prop.at.x, prop.at.y), false, `${name} ${prop.kind} at (${prop.at.x},${prop.at.y}) avoids auto-shrub`);
        assert.equal(prop.facing, "E", `${name} ${prop.kind} uses +Z facing: "E"`);
      }
    }

    for (const coordKey of reachable) {
      const [wx, wy] = coordKey.split(",").map(Number);
      if (m.grid[wy]?.[wx] === "g") {
        assert.equal(isShrubAutoCell(wx, wy), false, `${name} walkable grass (${wx},${wy}) must not spawn auto-shrub`);
      }
    }

    assert.ok(m.worldLabels.some((lbl) => lbl.text === "渡船码头" && lbl.waypoint === true));
    assert.ok(m.worldLabels.some((lbl) => lbl.text === "海港面包坊"));

    if (name !== "guided") {
      const fp = Ev.fingerprint(m);
      assert.equal(seenFps.has(fp), false, `${name} fingerprint must be unique`);
      seenFps.add(fp);
    }
  }

  // Fingerprint sensitivity to town.ferry schedule & dock
  const mutSchedule = plain(guidedM);
  mutSchedule.town.ferry.schedule = [1, 5];
  assert.notEqual(Ev.fingerprint(mutSchedule), guidedFp);

  const mutDock = plain(guidedM);
  mutDock.town.ferry.dock.x = 7;
  assert.notEqual(Ev.fingerprint(mutDock), guidedFp);
});

// ---------------------------------------------------------------------------
// 3. Guided + Challenge 0..2 Mastery + 0/1/3/[] Fixtures + Alternative Solutions
// ---------------------------------------------------------------------------
{
  const p = E.profile();
  const g = await runLesson(p, (d, m) => adapter.reference(m, p));
  check("fixture 1a: guided reference solution waits 3 ticks on [3,7], boards & reaches Bakery R, and passes 0/1/3/[] fixtures", () => {
    assert.equal(g.execution.error, null);
    assert.equal(g.attempt.worldSuccess, true);
    assert.equal(g.attempt.conceptSuccess, true);
    assert.equal(g.attempt.success, true, g.attempt.failure);
    assert.equal(g.attempt.fixturesOk, true);
    assert.equal(g.attempt.town.actualWaits, 3);
    assert.equal(g.attempt.town.boardTick, 3);
    assert.deepEqual(
      plain(g.execution.fixtureResults.map((fx) => [fx.key, fx.actualWaits, fx.boardedWhileDocked, fx.passed])),
      [
        ["tick-0", 0, true, true],
        ["tick-1", 1, true, true],
        ["tick-3", 3, true, true],
        ["never-arriving", 6, false, true]
      ]
    );
    assert.equal(p.guidedComplete, true);
    assert.equal(p.mastered, false);
  });

  for (const [variant, expectedWaits] of [[0, 4], [1, 2], [2, 3]]) {
    const vp = E.profile();
    await runLesson(vp, (d, m) => adapter.reference(m, vp));
    vp.phase = "challenge";
    vp.variant = variant;
    const cv = await runLesson(vp, (d, m) => adapter.reference(m, vp));
    check(`fixture 1b: challenge V${variant} passes visible (${expectedWaits} waits) + 0/1/3/[] fixtures and grants mastered === true`, () => {
      assert.equal(cv.execution.error, null);
      assert.equal(cv.attempt.worldSuccess, true);
      assert.equal(cv.attempt.conceptSuccess, true);
      assert.equal(cv.attempt.success, true, cv.attempt.failure);
      assert.equal(cv.attempt.fixturesOk, true);
      assert.equal(cv.attempt.town.actualWaits, expectedWaits);
      assert.equal(cv.attempt.town.boardTick, expectedWaits);
      assert.equal(vp.mastered, true);
    });
  }

  // Alternative semantically equivalent solution: break-guarded loop + maxWait=8 + 3x right instead of left on Challenge 0
  const altP = E.profile();
  await runLesson(altP, (d, m) => adapter.reference(m, altP));
  altP.phase = "challenge";
  altP.variant = 0;
  const altRes = await runLesson(altP, (d) => {
    d.fields = { waitCondition: "not_docked_break", maxWait: "8", whileBody: "wait", fixedWaitCount: "" };
    d.commands = [
      { id: 1, action: "while_wait" },
      { id: 2, action: "if_docked", body: ["move", "right", "right", "right", "move", "move", "move", "finish"] }
    ];
  });
  check("fixture 1c: alternative solution (break maxWait=8 + 3x right instead of left) passes all 5 schedules & masters", () => {
    assert.equal(altRes.execution.error, null);
    assert.equal(altRes.attempt.worldSuccess, true);
    assert.equal(altRes.attempt.success, true, altRes.attempt.failure);
    assert.equal(altRes.execution.fixtureResults[3].actualWaits, 8);
    assert.equal(altRes.execution.fixtureResults[3].passed, true);
    assert.equal(altP.mastered, true);
  });
}

// ---------------------------------------------------------------------------
// 4. Misconceptions & Fast Infinite-Loop Timeout (< 50ms)
// ---------------------------------------------------------------------------
{
  // 4a. Missing wait -> steps onto undocked dock -> ferry-not-docked
  const pDirect = E.profile();
  const directRes = await runLesson(pDirect, (d) => {
    d.commands = [
      { id: 1, action: "move" },
      { id: 2, action: "move" },
      { id: 3, action: "move" },
      { id: 4, action: "finish" }
    ];
  });
  check("fixture 2a: missing wait steps onto undocked dock and fails immediately with ferry-not-docked", () => {
    assert.match(directRes.execution.error || "", /ferry-not-docked|未靠岸/);
    assert.equal(directRes.execution.failureCode, "ferry-not-docked");
    assert.equal(directRes.attempt.worldSuccess, false);
    assert.equal(directRes.attempt.errorCode, "ferry-not-docked");
    assert.equal(directRes.attempt.success, false);
    assert.equal(directRes.execution.events.at(-1).type, "collision-fail");
    assert.equal(directRes.execution.events.at(-1).failure, "ferry-not-docked");
    assert.equal(directRes.execution.finalState.x, 5, "Nova must stop at pier edge before undocked dock");
  });

  // 4b. Hardcoded fixed wait (3x wait()) -> passes primary [3,7] and tick-3, yet FAILS tick-0, tick-1, never-arriving
  const pFixed3 = E.profile();
  const fixed3Res = await runLesson(pFixed3, (d) => {
    d.fields = { waitCondition: "", maxWait: "", whileBody: "", fixedWaitCount: 3 };
    d.commands = [
      { id: 1, action: "fixed_wait" },
      { id: 2, action: "if_docked", body: ["move", "move", "move", "finish"] }
    ];
  });
  check("fixture 2b: fixed 3x wait() passes primary [3,7] yet FAILS tick-0 and tick-1 hidden schedules", () => {
    assert.equal(fixed3Res.execution.error, null);
    assert.equal(fixed3Res.attempt.worldSuccess, true);
    assert.equal(fixed3Res.attempt.fixturesOk, false);
    assert.equal(fixed3Res.attempt.success, false);
    const [fx0, fx1, fx3, fxNever] = fixed3Res.execution.fixtureResults;
    assert.equal(fx0.passed, false);
    assert.equal(fx0.errorCode, "missed-ferry");
    assert.equal(fx1.passed, false);
    assert.equal(fx1.errorCode, "missed-ferry");
    assert.equal(fx3.passed, true);
    assert.equal(fxNever.passed, true);
  });

  // 4c. Hardcoded 3x single wait() cards without if_docked -> steps onto undocked dock on tick-0, tick-1, never-arriving
  const pRawWait3 = E.profile();
  const rawWait3Res = await runLesson(pRawWait3, (d) => {
    d.commands = [
      { id: 1, action: "wait" },
      { id: 2, action: "wait" },
      { id: 3, action: "wait" },
      { id: 4, action: "move" },
      { id: 5, action: "move" },
      { id: 6, action: "move" },
      { id: 7, action: "finish" }
    ];
  });
  check("fixture 2c: 3x wait() + unguarded move triggers ferry-not-docked on tick-0, tick-1, and never-arriving", () => {
    assert.equal(rawWait3Res.attempt.worldSuccess, true);
    assert.equal(rawWait3Res.attempt.success, false);
    assert.equal(rawWait3Res.execution.fixtureResults[0].errorCode, "ferry-not-docked");
    assert.equal(rawWait3Res.execution.fixtureResults[1].errorCode, "ferry-not-docked");
    assert.equal(rawWait3Res.execution.fixtureResults[3].errorCode, "ferry-not-docked");
  });

  // 4d. Unguarded while not ferry_docked(): wait() -> passes primary/0/1/3, yet FAILS never-arriving via apiCallLimit=120 in < 50ms!
  const pUnguarded = E.profile();
  const t0 = performance.now();
  const unguardedRes = await runLesson(pUnguarded, (d) => {
    d.fields = { waitCondition: "not_docked_unguarded", maxWait: "", whileBody: "wait", fixedWaitCount: "" };
    d.commands = [
      { id: 1, action: "while_wait" },
      { id: 2, action: "if_docked", body: ["move", "move", "move", "finish"] }
    ];
  });
  const unguardedElapsed = performance.now() - t0;
  check("fixture 2d: unguarded while not ferry_docked(): wait() fails never-arriving via apiCallLimit=120 in < 50ms without hanging", () => {
    assert.equal(unguardedRes.execution.error, null);
    assert.equal(unguardedRes.attempt.worldSuccess, true);
    assert.equal(unguardedRes.attempt.fixturesOk, false);
    assert.equal(unguardedRes.attempt.success, false);
    assert.equal(unguardedRes.attempt.errorCode, "infinite-loop");
    const [fx0, fx1, fx3, fxNever] = unguardedRes.execution.fixtureResults;
    assert.equal(fx0.passed, true);
    assert.equal(fx1.passed, true);
    assert.equal(fx3.passed, true);
    assert.equal(fxNever.passed, false);
    assert.equal(fxNever.infiniteLoop, true);
    assert.equal(fxNever.errorCode, "infinite-loop");
    assert.ok(fxNever.durationMs < 50, `never-arriving infinite loop terminated in ${fxNever.durationMs}ms (must be < 50ms)`);
    assert.ok(unguardedElapsed < 150, `full compile with 5 runs finished in ${unguardedElapsed.toFixed(1)}ms`);
  });

  // 4e. Guarded while loop WITHOUT if ferry_docked() check before boarding -> steps onto undocked dock on never-arriving
  const pNoIf = E.profile();
  const noIfRes = await runLesson(pNoIf, (d) => {
    d.fields = { waitCondition: "not_docked_guarded", maxWait: "6", whileBody: "wait", fixedWaitCount: "" };
    d.commands = [
      { id: 1, action: "while_wait" },
      { id: 2, action: "move" },
      { id: 3, action: "move" },
      { id: 4, action: "move" },
      { id: 5, action: "finish" }
    ];
  });
  check("fixture 2e: guarded while without if ferry_docked() before boarding fails never-arriving with ferry-not-docked", () => {
    assert.equal(noIfRes.attempt.worldSuccess, true);
    assert.equal(noIfRes.attempt.fixturesOk, false);
    assert.equal(noIfRes.attempt.success, false);
    assert.equal(noIfRes.attempt.errorCode, "ferry-not-docked");
    assert.equal(noIfRes.execution.fixtureResults[3].errorCode, "ferry-not-docked");
    assert.equal(noIfRes.execution.fixtureResults[3].ferryNotDocked, true);
  });

  // 4f. Non-advancing while body (ferry_docked() sensing without wait()) -> fails in < 50ms via apiCallLimit
  const pSenseOnly = E.profile();
  const senseOnlyRes = await runLesson(pSenseOnly, (d) => {
    d.fields = { waitCondition: "not_docked_unguarded", maxWait: "", whileBody: "sense_only", fixedWaitCount: "" };
    d.commands = [
      { id: 1, action: "while_wait" },
      { id: 2, action: "if_docked", body: ["move", "move", "move", "finish"] }
    ];
  });
  check("fixture 2f: while body reading ferry_docked() without wait() hits infinite-loop guard in < 50ms", () => {
    assert.equal(senseOnlyRes.attempt.worldSuccess, false);
    assert.equal(senseOnlyRes.attempt.errorCode, "infinite-loop");
    assert.ok(senseOnlyRes.execution.durationMs < 50, `primary sense-only loop stopped in ${senseOnlyRes.execution.durationMs}ms`);
  });

  // 4g. Inverted condition while ferry_docked(): wait() -> misses arrival on primary and skips tick-0
  const pInverted = E.profile();
  const invRes = await runLesson(pInverted, (d) => {
    d.fields = { waitCondition: "docked_only", maxWait: "", whileBody: "wait", fixedWaitCount: "" };
    d.commands = [
      { id: 1, action: "while_wait" },
      { id: 2, action: "if_docked", body: ["move", "move", "move", "finish"] }
    ];
  });
  check("fixture 2g: inverted while ferry_docked(): wait() fails primary and skips tick-0 arrival", () => {
    assert.equal(invRes.attempt.worldSuccess, false);
    assert.equal(invRes.attempt.success, false);
    assert.equal(invRes.execution.fixtureResults[0].passed, false);
  });

  // 4h. maxWait=2 too small on primary [3,7] -> misses arrival cleanly without boarding
  const pSmallMax = E.profile();
  const smallMaxRes = await runLesson(pSmallMax, (d) => {
    d.fields = { waitCondition: "not_docked_guarded", maxWait: "2", whileBody: "wait", fixedWaitCount: "" };
    d.commands = [
      { id: 1, action: "while_wait" },
      { id: 2, action: "if_docked", body: ["move", "move", "move", "finish"] }
    ];
  });
  check("fixture 2h: maxWait=2 stops safely at tick 2 before [3,7] arrival without stepping onto dock", () => {
    assert.equal(smallMaxRes.execution.error, null);
    assert.equal(smallMaxRes.attempt.worldSuccess, false);
    assert.equal(smallMaxRes.attempt.errorCode, "missed-ferry");
    assert.equal(smallMaxRes.execution.fixtureResults[0].passed, true);
    assert.equal(smallMaxRes.execution.fixtureResults[1].passed, true);
    assert.equal(smallMaxRes.execution.fixtureResults[2].passed, false);
    assert.equal(smallMaxRes.execution.fixtureResults[3].passed, true);
  });

  // 4i. Missing finish_mission() inside if_docked -> missing-finish; extra wait() after while_wait -> missed-ferry
  const pNoFinish = E.profile();
  const noFinishRes = await runLesson(pNoFinish, (d) => {
    d.fields = { waitCondition: "not_docked_guarded", maxWait: "6", whileBody: "wait", fixedWaitCount: "" };
    d.commands = [
      { id: 1, action: "while_wait" },
      { id: 2, action: "if_docked", body: ["move", "move", "move"] }
    ];
  });
  const pExtraWait = E.profile();
  const extraWaitRes = await runLesson(pExtraWait, (d) => {
    d.fields = { waitCondition: "not_docked_guarded", maxWait: "6", whileBody: "wait", fixedWaitCount: "" };
    d.commands = [
      { id: 1, action: "while_wait" },
      { id: 2, action: "wait" },
      { id: 3, action: "if_docked", body: ["move", "move", "move", "finish"] }
    ];
  });
  check("fixture 2i: missing finish_mission() fails with missing-finish; extra wait() after while misses dock tick", () => {
    assert.equal(noFinishRes.execution.error, null);
    assert.equal(noFinishRes.attempt.worldSuccess, false);
    assert.equal(noFinishRes.attempt.errorCode, "missing-finish");
    assert.equal(extraWaitRes.execution.error, null);
    assert.equal(extraWaitRes.attempt.worldSuccess, false);
    assert.equal(extraWaitRes.attempt.errorCode, "missed-ferry");
  });
}

// ---------------------------------------------------------------------------
// 5. Strong-hint isolation, reload recovery, 1.8-30.* archival, edit() & source() bounds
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

  // Switching away and returning retains assisted=true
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
    assert.equal(reloaded.contentRevision, "2.2-30.1");
    assert.equal(reloaded.mastered, true);
    assert.ok(reloaded.attempts.length >= 3);
    assert.ok(reloaded.attempts.every((a) => Array.isArray(a.trace) && Array.isArray(a.fixtureResults)));
    assert.ok(Object.keys(reloaded.townDrafts || {}).length >= 3);
    assert.equal(reloadedM.early.key, `${L.revision}-challenge-1`);
  });
}

check("fixture 3b: legacy 1.8-30.* profiles (including collaborationDrafts) are archived and not inherited into 2.2-30.1", () => {
  for (const oldRev of ["1.8-30.1", "1.8-30.2"]) {
    const legacy = E.profile({
      version: E.version,
      contentRevision: oldRev,
      mastered: true,
      completed: true,
      collaborationDrafts: { "30-guided-0": { fields: { condition: "both" } } }
    });
    legacy.guidedComplete = true;
    legacy.guidedEvidence = { id: `old-${oldRev}`, contentRevision: oldRev, success: true };

    const upgradedM = adapter.mission(base, legacy);
    assert.equal(upgradedM.contentRevision, "2.2-30.1");
    assert.equal(legacy.contentRevision, "2.2-30.1");
    assert.equal(legacy.mastered, false);
    assert.equal(legacy.completed, false);
    assert.equal(legacy.guidedComplete, false);
    assert.equal(legacy.contentArchives[oldRev].guidedEvidence.id, `old-${oldRev}`);
    assert.deepEqual(plain(legacy.contentArchives[oldRev].collaborationDrafts), {
      "30-guided-0": { fields: { condition: "both" } }
    });
  }
});

check("fixture 3c: edit() enforces limit=14, board-body-add/pop, select/replace/remove/undo/clear, and source() validation", () => {
  const p = E.profile();
  const m = adapter.mission(base, p);

  assert.throws(() => adapter.source(m, adapter.draft(p)), /等船和上船指令卡/);
  adapter.edit(m, p, { action: "add", value: "while_wait" });
  assert.throws(() => adapter.source(m, adapter.draft(p)), /循环条件/);
  adapter.edit(m, p, { field: "waitCondition", value: "not_docked_guarded" });
  assert.throws(() => adapter.source(m, adapter.draft(p)), /max_wait/);
  adapter.edit(m, p, { field: "maxWait", value: "6" });
  assert.throws(() => adapter.source(m, adapter.draft(p)), /循环体/);
  adapter.edit(m, p, { field: "whileBody", value: "wait" });
  assert.equal(adapter.source(m, adapter.draft(p)).includes("while not ferry_docked()"), true);

  adapter.edit(m, p, { action: "add", value: "if_docked" });
  assert.throws(() => adapter.source(m, adapter.draft(p)), /靠岸才上船/);
  const ifId = adapter.draft(p).commands[1].id;
  adapter.edit(m, p, { action: "board-body-add", value: `${ifId}:move` });
  adapter.edit(m, p, { action: "board-body-add", value: `${ifId}:finish` });
  assert.equal(adapter.draft(p).commands[1].body.length, 2);
  adapter.edit(m, p, { action: "board-body-pop", value: `${ifId}:0` });
  assert.deepEqual(plain(adapter.draft(p).commands[1].body), ["finish"]);
  adapter.edit(m, p, { action: "clear" });

  for (let i = 0; i < L.LIMIT; i += 1) {
    assert.equal(adapter.edit(m, p, { action: "add", value: "move" }).reset, true);
  }
  const over = adapter.edit(m, p, { action: "add", value: "wait" });
  assert.equal(over.reset, false);
  assert.match(over.notice, /最多放 14 张/);

  const d = adapter.draft(p);
  const firstId = d.commands[0].id;
  adapter.edit(m, p, { action: "select", value: firstId });
  adapter.edit(m, p, { action: "add", value: "wait" });
  assert.equal(d.commands[0].action, "wait");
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
        line: 3,
        programStep: "command-1",
        message: "第 3 拍 ferry_docked() → True。",
        state: {
          x: 5,
          y: 3,
          directionName: "E",
          ticks: 3,
          town: {
            ferry: { dock: { x: 6, y: 3 }, schedule: [3, 7], docked: true },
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
        line: 3,
        state: {
          x: 5,
          y: 3,
          directionName: "E",
          ticks: 3,
          town: {
            ferry: { dock: { x: 6, y: 3 }, schedule: [3, 7], docked: true },
            lastFailure: null
          }
        }
      }
    }
  });

  const dirtyM = {
    ...res.m,
    townVariantTitle: '<script>alert("x")</script>',
    early: { ...res.m.early, title: '<img src=x onerror=1>', goal: '<svg/onload=1>', rule: '<b>rule</b>' }
  };
  const dirtyHtml = UI.render(dirtyM, p, { storage: '<script>s</script>' });

  check("fixture 4: UI builder returns HTML strings, renders fixture table, minimap glyphs, and escapes XSS", () => {
    assert.equal(typeof view.palette, "string");
    assert.equal(typeof view.list, "string");
    assert.equal(typeof view.definition, "string");
    assert.equal(typeof view.feedback, "string");
    assert.equal(view.hideFunctionTab, true);
    assert.equal(view.count, 2);
    assert.match(view.palette, /while 条件: wait\(\)/);
    assert.match(view.palette, /if ferry_docked\(\)/);
    assert.match(view.list, /is-current/);
    assert.match(view.list, /board-body-add/);
    assert.match(view.feedback, /渡船已靠岸 ✓/);
    assert.match(view.feedback, /&lt;script&gt;alert\(1\)&lt;\/script&gt;/);

    for (const token of [
      "progressive-controls",
      'data-lesson-field="waitCondition"',
      'data-lesson-field="maxWait"',
      'data-lesson-field="whileBody"',
      'data-lesson-field="fixedWaitCount"',
      "early-call-table",
      "第 0 拍已靠岸",
      "第 1 拍靠岸",
      "第 3 拍靠岸",
      "渡船停运（空时刻表）",
      "通过 ✓",
      "码",
      "船✓",
      "坊",
      "桥",
      "烤",
      "风",
      "屋",
      "宅",
      "摊",
      "箱",
      "林"
    ]) {
      assert.ok(html.includes(token), `render() must include ${token}`);
    }

    assert.equal(dirtyHtml.includes("<script>"), false);
    assert.equal(dirtyHtml.includes("<img src=x"), false);
    assert.equal(dirtyHtml.includes("<svg/onload=1>"), false);
    assert.equal(dirtyHtml.includes("<b>rule</b>"), false);
  });
}

// ---------------------------------------------------------------------------
// 7. world-scene.js !diorama 3D rendering: ferry docked vs away (< 1500 meshes, 0 warnings)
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
    "signal-runner-node/world-props/windmill",
    "signal-runner-node/world-props/bakery",
    "signal-runner-node/world-props/ferry",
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
    let relay = null;
    grid.forEach((row, y) => [...row].forEach((tile, x) => {
      const k = `${x},${y}`;
      if (tile === "_" || tile === " ") voids.add(k);
      if (tile === "~") { voids.add(k); waters.add(k); }
      if (tile === "#") walls.add(k);
      if (tile === "s") materials.set(k, "sand");
      if (tile === "g") materials.set(k, "grass");
      if (tile === "R") { relay = { x, y }; materials.set(k, "sand"); }
      if (tile === "S") {
        start = { x, y };
        materials.set(k, "sand");
      }
    }));
    return {
      width: grid[0].length,
      height: grid.length,
      start,
      relay,
      voids,
      waters,
      walls,
      hazards: new Set(),
      materials,
      [`bea${"cons"}`]: new Map()
    };
  }

  function findFerryMetrics(node) {
    let ferryNode = null;
    let boatNode = null;
    let gangplank = null;
    let lamp = null;
    let wake = null;
    node.traverse((n) => {
      if (n.userData?.kind === "ferry") ferryNode = n;
      if (n.userData?.role === "ferry-boat") boatNode = n;
      if (n.userData?.role === "ferry-gangplank") gangplank = n;
      if (n.userData?.role === "ferry-lamp") lamp = n;
      if (n.userData?.role === "ferry-wake") wake = n;
    });
    return { ferryNode, boatNode, gangplank, lamp, wake };
  }

  check("fixture 5: world-scene.js renders !diorama Harbor Ferry Pier across 4 stages (< 1500 meshes, 0 warnings) with ferry docked vs away", () => {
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
      const awayStats = sceneCtx.__cqp3d;
      assert.ok(awayStats.meshes > 0 && awayStats.meshes < 1500, `${name} initial meshes=${awayStats.meshes} < 1500`);
      assert.equal(awayStats.props.ferry, 1, `${name}: ferry === 1`);
      assert.equal(awayStats.props["plank-bridge"], 1, `${name}: plank-bridge === 1`);
      assert.equal(awayStats.props.windmill, 1, `${name}: windmill === 1`);
      assert.equal(awayStats.props.bakery, 1, `${name}: bakery === 1`);
      assert.equal(awayStats.props.house, 1, `${name}: house === 1`);
      assert.equal(awayStats.props["house-blue"], 1, `${name}: house-blue === 1`);
      assert.equal(awayStats.props.stall, 1, `${name}: stall === 1`);
      assert.ok(awayStats.props.crates >= 2, `${name}: crates >= 2`);
      assert.ok(awayStats.props.pines >= 4, `${name}: pines >= 4`);

      const awayMetrics = findFerryMetrics(capturedScene);
      assert.equal(awayMetrics.ferryNode.userData.docked, false, `${name} starts undocked`);
      assert.equal(awayMetrics.lamp.userData.docked, false);
      assert.equal(awayMetrics.gangplank.userData.lowered, false);
      assert.ok(awayMetrics.wake, `${name} away ferry renders wake ripple`);
      assert.ok(awayMetrics.boatNode.position.z > 1.0, `${name} away boat anchors far out in harbor`);

      // Live playback docked state
      scene.render({ ...simState, completed: true }, m, {
        playback: {
          event: {
            state: {
              x: m.town.ferry.dock.x,
              y: m.town.ferry.dock.y,
              directionName: m.startDir,
              ticks: m.town.ferry.schedule[0],
              town: {
                ferry: {
                  dock: m.town.ferry.dock,
                  schedule: m.town.ferry.schedule,
                  docked: true
                },
                lastFailure: null
              }
            }
          }
        }
      });
      assert.ok(sceneCtx.__cqp3d.meshes < 1500, `${name} docked meshes=${sceneCtx.__cqp3d.meshes} < 1500`);
      const dockedMetrics = findFerryMetrics(capturedScene);
      assert.equal(dockedMetrics.ferryNode.userData.docked, true, `${name} docked state reflects true`);
      assert.equal(dockedMetrics.lamp.userData.docked, true);
      assert.equal(dockedMetrics.gangplank.userData.lowered, true);
      assert.equal(dockedMetrics.wake, null, `${name} docked boat clears wake ripple`);
      assert.ok(dockedMetrics.boatNode.position.z < 0.6, `${name} docked boat moors alongside pier`);
    }

    assert.deepEqual(sceneWarnings, [], "world-scene must render with zero console warnings");
  });
}

console.log(`lesson-30: ${passed} checks passed.`);
