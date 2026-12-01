// 归属工单：09a · v2.2 第 10 课：函数调用约定（支路盖房后回到路口且朝向不变）（课程适配器）
// PRD 第 5 节对应行：| 10 | 调用约定 | 每盖完一座要回到“路口、朝东”，否则下一座盖歪 | — | 每次调用结束时位置与朝向满足约定 | 函数结束朝向不一致 |
(function (root) {
  "use strict";

  const LESSON_NO = 10;
  const revision = "2.2-10.2";
  const FUNCTION_NAME = "build_house";
  const FUNCTION_LIMIT = 10;
  const REQUIRED_PARTS = ["wall", "roof", "door"];
  const MAIN_ALLOWED = ["move", "call"];
  const FUNCTION_ALLOWED = ["move", "left", "right", "wall", "roof", "door"];

  const ACTIONS = {
    move: { label: "前进", code: "move()", kind: "move" },
    left: { label: "左转", code: "turn_left()", kind: "turn" },
    right: { label: "右转", code: "turn_right()", kind: "turn" },
    wall: { label: "盖墙", code: 'build("wall")', kind: "build" },
    roof: { label: "盖屋顶", code: 'build("roof")', kind: "build" },
    door: { label: "装门", code: 'build("door")', kind: "build" },
    call: { label: "调用蓝图", code: `${FUNCTION_NAME}()`, kind: "logic" }
  };

  const DIR_LABELS = { N: "北", E: "东", S: "南", W: "西" };

  const E = () => root.CodeQuestEvidence;
  const copy = (value) => E().clone(value);

  function buildIslandTerrain(rows, siteXs, siteY, windmillAt) {
    const heights = {};
    const siteSet = new Set(siteXs);
    for (let y = 0; y < rows.length; y += 1) {
      for (let x = 0; x < rows[y].length; x += 1) {
        if (rows[y][x] !== "g") continue;
        if (y === siteY && siteSet.has(x)) continue;
        const isHill = Boolean(
          windmillAt
          && x === windmillAt.x
          && (y === windmillAt.y || y === 0)
        );
        heights[`${x},${y}`] = isHill ? 2 : 1;
      }
    }
    return {
      version: "1.8",
      heights,
      stairs: [],
      portals: [],
      switches: [],
      gates: []
    };
  }

  function extractLandmarks(props) {
    return (props || [])
      .filter((item) => item?.at && item.kind)
      .map((item) => ({ kind: item.kind, at: { x: item.at.x, y: item.at.y } }));
  }

  function buildMainStreetScenario({ title, goal, startX, siteXs, limit, hints, scenery }) {
    const width = 12;
    const height = 8;
    const streetY = 4;
    const branchY = 3;
    const siteY = 2;
    const canalY = 5;

    const rows = Array.from({ length: height }, () => Array(width).fill("g"));
    for (const [cx, cy] of [[0, 0], [width - 1, 0], [0, height - 1], [width - 1, height - 1]]) {
      rows[cy][cx] = "_";
    }
    for (let x = 1; x < width - 1; x += 1) {
      rows[canalY][x] = "~";
      rows[streetY][x] = "s";
    }
    rows[streetY][0] = "#";
    rows[streetY][width - 1] = "#";
    rows[streetY][startX] = "S";

    const sites = [];
    const junctions = [];
    const branches = [];
    const refMain = [];
    let cursorX = startX;

    siteXs.forEach((sx) => {
      rows[branchY][sx - 1] = "#";
      rows[branchY][sx + 1] = "#";
      rows[1][sx] = "#";
    });
    siteXs.forEach((sx, index) => {
      rows[branchY][sx] = "s";
      rows[siteY][sx] = "g";
      const id = `H${index + 1}`;
      sites.push({ id, at: { x: sx, y: siteY }, kind: "house", parts: [] });
      junctions.push({ id: `J${index + 1}`, siteId: id, at: { x: sx, y: streetY }, expectedDir: "E" });
      branches.push({ id: `B${index + 1}`, siteId: id, at: { x: sx, y: branchY } });

      const steps = sx - cursorX;
      for (let step = 0; step < steps; step += 1) {
        refMain.push("move");
      }
      refMain.push("call");
      cursorX = sx;
    });

    const props = [
      { kind: "windmill", at: copy(scenery.windmillAt), facing: "S", spinOnComplete: true },
      { kind: "bakery", at: copy(scenery.bakeryAt), facing: "S" },
      { kind: "blacksmith", at: copy(scenery.blacksmithAt), facing: "S" },
      { kind: "well", at: copy(scenery.wellAt), level: 3, capacity: 5 },
      { kind: "canal", at: copy(scenery.canalAt), flowing: true, flowDir: "E" },
      { kind: "shop-live", at: copy(scenery.shopAt), facing: "N", stocked: true },
      ...scenery.houses.map((h) => ({ kind: h.kind, at: { x: h.x, y: h.y }, facing: h.facing || "S" })),
      ...scenery.stalls.map((st) => ({ kind: "stall", at: { x: st.x, y: st.y }, facing: st.facing || "S" })),
      ...scenery.plots.map(([x, y]) => ({ kind: "farm-plot", at: { x, y }, collectedCount: 1, unlockAt: 1 })),
      ...scenery.crates.map(([x, y]) => ({ kind: "crates", at: { x, y } })),
      ...scenery.pines.map(([x, y]) => ({ kind: "pines", at: { x, y } }))
    ];

    const terrain = buildIslandTerrain(rows, siteXs, siteY, scenery.windmillAt);
    const refFn = ["left", "move", "wall", "roof", "door", "left", "left", "move", "left"];
    const worldLabels = [
      ...sites.map((site, i) => ({ at: { x: site.at.x, y: site.at.y }, text: `${i + 1}号工地` })),
      ...junctions.map((j, i) => ({ at: { x: j.at.x, y: j.at.y }, text: `路口${i + 1}→E`, waypoint: true }))
    ];

    return {
      title,
      goal,
      grid: rows.map((row) => row.join("")),
      start: { x: startX, y: streetY },
      startDir: "E",
      energy: 50,
      limit,
      terrain,
      props,
      landmarks: extractLandmarks(props),
      sites,
      junctions,
      branches,
      worldLabels,
      refMain,
      refFn,
      hints
    };
  }

  function scenario(phase, variant = 0) {
    if (phase === "challenge") {
      const idx = ((Number(variant) % 3) + 3) % 3;
      if (idx === 0) {
        return buildMainStreetScenario({
          title: "工匠大道 · 三户渐宽间距",
          goal: "工匠大道北侧有 3 座不等距（1、3、5 格）的支路工地，南侧是沿街水渠。主程序只能前进和调用，靠函数内部守住『回到原路口且朝东』约定。",
          startX: 1,
          siteXs: [2, 5, 10],
          limit: 16,
          scenery: {
            windmillAt: { x: 7, y: 1 },
            bakeryAt: { x: 1, y: 1 },
            blacksmithAt: { x: 8, y: 2 },
            wellAt: { x: 3, y: 6 },
            canalAt: { x: 4, y: 6 },
            shopAt: { x: 7, y: 6 },
            houses: [
              { kind: "house", x: 3, y: 2, facing: "S" },
              { kind: "house-blue", x: 9, y: 1, facing: "S" },
              { kind: "house-blue", x: 1, y: 6, facing: "N" },
              { kind: "house", x: 10, y: 6, facing: "N" }
            ],
            stalls: [
              { x: 7, y: 3, facing: "S" },
              { x: 6, y: 6, facing: "N" }
            ],
            plots: [[6, 1], [8, 1], [5, 6], [8, 6]],
            crates: [[0, 3], [0, 6], [11, 6]],
            pines: [[1, 0], [3, 0], [6, 0], [9, 0], [0, 1], [11, 2], [8, 3], [2, 7], [5, 7], [9, 7]]
          },
          hints: [
            "主程序不能转向，只负责沿着工匠大道走过 1、3、5 格并调用 build_house()。",
            "每次进北支路盖完房后，要掉头走回主街路口，再左转恢复朝东（E），否则下一步前进会立刻偏进支路或水渠。",
            "参考函数（9 张）：左转 → 前进 → 盖墙 → 盖屋顶 → 装门 → 左转 → 左转 → 前进 → 左转。"
          ]
        });
      }
      if (idx === 1) {
        return buildMainStreetScenario({
          title: "工匠大道 · 三户先远后近",
          goal: "这次 3 座支路工地间隔变为 4、2、3 格。保持同一份严守出口约定的 build_house()，只调整主街上的步数。",
          startX: 1,
          siteXs: [5, 7, 10],
          limit: 16,
          scenery: {
            windmillAt: { x: 3, y: 1 },
            bakeryAt: { x: 2, y: 2 },
            blacksmithAt: { x: 1, y: 2 },
            wellAt: { x: 4, y: 6 },
            canalAt: { x: 5, y: 6 },
            shopAt: { x: 6, y: 6 },
            houses: [
              { kind: "house", x: 1, y: 1, facing: "S" },
              { kind: "house-blue", x: 9, y: 1, facing: "S" },
              { kind: "house", x: 1, y: 6, facing: "N" },
              { kind: "house-blue", x: 10, y: 6, facing: "N" }
            ],
            stalls: [
              { x: 3, y: 3, facing: "S" },
              { x: 8, y: 6, facing: "N" }
            ],
            plots: [[2, 1], [4, 1], [3, 6], [7, 6]],
            crates: [[0, 3], [2, 3], [0, 6], [11, 6]],
            pines: [[1, 0], [4, 0], [6, 0], [8, 0], [10, 0], [0, 2], [11, 1], [1, 7], [6, 7], [9, 7]]
          },
          hints: [
            "只要 build_house() 每次都回到调用它的路口并恢复向东，同一份函数就能直接用于任何路口间距。",
            "函数结尾若忘了最后一次左转（停在朝南），下一步主程序前进就会立刻撞向南侧水渠。",
            "参考函数：左转 → 前进 → 盖墙 → 盖屋顶 → 装门 → 两次左转（或两次右转）掉头 → 前进 → 左转。"
          ]
        });
      }
      return buildMainStreetScenario({
        title: "工匠大道 · 三户错落街区",
        goal: "长街北侧 3 座工地分别隔 3、4、2 格。检查函数每次结束时的位置与朝向，一次性盖完 3 座小屋。",
        startX: 1,
        siteXs: [4, 8, 10],
        limit: 16,
        scenery: {
          windmillAt: { x: 2, y: 1 },
          bakeryAt: { x: 6, y: 1 },
          blacksmithAt: { x: 1, y: 2 },
          wellAt: { x: 3, y: 6 },
          canalAt: { x: 4, y: 6 },
          shopAt: { x: 7, y: 6 },
          houses: [
            { kind: "house", x: 5, y: 2, facing: "S" },
            { kind: "house-blue", x: 7, y: 1, facing: "S" },
            { kind: "house-blue", x: 1, y: 6, facing: "N" },
            { kind: "house", x: 10, y: 6, facing: "N" }
          ],
          stalls: [
            { x: 2, y: 3, facing: "S" },
            { x: 6, y: 6, facing: "N" }
          ],
          plots: [[1, 1], [3, 1], [5, 6], [8, 6]],
          crates: [[0, 3], [1, 3], [0, 6], [11, 6]],
          pines: [[1, 0], [3, 0], [5, 0], [7, 0], [9, 0], [0, 1], [11, 2], [6, 3], [2, 7], [6, 7], [9, 7]]
        },
        hints: [
          "先数清从起点到 1 号路口（3 步）、再到 2 号（4 步）和 3 号（2 步）的主街步数。",
          "在蓝图末尾务必同时满足两件事：退回主街路口格，并且面向东（E）。",
          "参考函数（9 张）：左转 → 前进 → 盖墙 → 盖屋顶 → 装门 → 左转 → 左转 → 前进 → 左转。"
        ]
      });
    }

    return buildMainStreetScenario({
      title: "工匠大道 · 支路盖房与路口约定",
      goal: "工匠大道北侧有 2 座支路工地，南侧紧邻水渠公园。主程序只能『前进』与『调用蓝图』。把进支路、盖房、退回原路口并恢复朝东都写进 build_house()。",
      startX: 1,
      siteXs: [3, 8],
      limit: 12,
      scenery: {
        windmillAt: { x: 5, y: 1 },
        bakeryAt: { x: 1, y: 1 },
        blacksmithAt: { x: 10, y: 2 },
        wellAt: { x: 2, y: 6 },
        canalAt: { x: 3, y: 6 },
        shopAt: { x: 6, y: 6 },
        houses: [
          { kind: "house", x: 1, y: 2, facing: "S" },
          { kind: "house-blue", x: 10, y: 1, facing: "S" },
          { kind: "house", x: 1, y: 6, facing: "N" },
          { kind: "house-blue", x: 10, y: 6, facing: "N" }
        ],
        stalls: [
          { x: 5, y: 3, facing: "S" },
          { x: 5, y: 6, facing: "N" }
        ],
        plots: [[4, 1], [6, 1], [4, 6], [8, 6]],
        crates: [[0, 3], [0, 6], [11, 6]],
        pines: [[1, 0], [2, 0], [6, 0], [9, 0], [0, 1], [11, 2], [2, 7], [7, 7], [9, 7]]
      },
      hints: [
        "主程序没有左转/右转卡：进入北侧支路、盖好房子、回到主街并重新面向东，必须全部写在『蓝图』build_house() 里。",
        "走到路口后：左转面向北 → 前进到支路 → 按 墙 → 屋顶 → 门 盖房 → 掉头走回主街路口 → 再左转恢复向东（→ E）。",
        "参考主程序（9 张）：2 次前进 → 调用 → 5 次前进 → 调用；参考蓝图（9 张）：左转 → 前进 → 盖墙 → 盖屋顶 → 装门 → 左转 → 左转 → 前进 → 左转。"
      ]
    });
  }

  function programModel(d) {
    return {
      commands: (d.commands || []).map((c) => ({ id: c.id, action: c.action })),
      functionCommands: (d.functionCommands || []).map((c) => ({ id: c.id, action: c.action }))
    };
  }

  function draft(p) {
    const taskKey = `${p.phase}-${p.variant}`;
    p.townDrafts ||= {};
    if (!p.townDrafts[taskKey] || typeof p.townDrafts[taskKey] !== "object") {
      p.townDrafts[taskKey] = {
        commands: [],
        functionCommands: [],
        selected: null,
        selectedFunction: null,
        nextId: 1,
        nextFunctionId: 101,
        undo: null
      };
    }
    const d = p.townDrafts[taskKey];
    d.commands = Array.isArray(d.commands)
      ? d.commands.filter((c) => MAIN_ALLOWED.includes(c?.action))
      : [];
    d.functionCommands = Array.isArray(d.functionCommands)
      ? d.functionCommands.filter((c) => FUNCTION_ALLOWED.includes(c?.action)).slice(0, FUNCTION_LIMIT)
      : [];
    d.nextId = Math.max(Number(d.nextId) || 1, 1, ...d.commands.map((c) => Number(c.id) + 1));
    d.nextFunctionId = Math.max(
      Number(d.nextFunctionId) || 101,
      101,
      ...d.functionCommands.map((c) => Number(c.id) + 1)
    );
    if (!d.commands.some((c) => c.id === d.selected)) d.selected = null;
    if (!d.functionCommands.some((c) => c.id === d.selectedFunction)) d.selectedFunction = null;
    if (d.undo !== null && typeof d.undo !== "object") d.undo = null;
    return d;
  }

  function mission(base, p, options = {}) {
    if (p.contentRevision !== revision) {
      if (p.contentRevision) {
        p.contentArchives = {
          ...p.contentArchives,
          [p.contentRevision]: {
            attempts: copy(p.attempts || []),
            guidedEvidence: p.guidedEvidence ? copy(p.guidedEvidence) : null,
            repairEvidence: p.repairEvidence ? copy(p.repairEvidence) : null,
            transferEvidence: copy(p.transferEvidence || {}),
            townDrafts: copy(p.townDrafts || {}),
            progressiveDrafts: copy(p.progressiveDrafts || {})
          }
        };
      }
      p.contentRevision = revision;
      p.phase = "guided";
      p.variant = 0;
      p.townDrafts = {};
      p.mastered = false;
      p.completed = false;
      p.guidedComplete = false;
      p.guidedEvidence = null;
      p.repairEvidence = null;
      p.transferEvidence = {};
      p.explanationEvidence = null;
      p.attempts = [];
    }
    p.attempts = (p.attempts || []).filter((a) => a.contentRevision === revision);

    const s = scenario(p.phase, p.variant);
    const override = options?.limitOverride ?? base?.limitOverride;
    const limit = Number.isInteger(override) && override > 0 ? override : s.limit;

    const m = {
      ...base,
      lessonNo: LESSON_NO,
      contentRevision: revision,
      lessonMode: "v22-town-function-contract",
      grid: s.grid,
      startOverride: copy(s.start),
      startDir: s.startDir,
      targetPositions: [],
      required: 0,
      energy: s.energy,
      terrain: copy(s.terrain),
      town: {
        version: "2.2",
        sites: copy(s.sites)
      },
      worldProps: copy(s.props),
      worldLabels: copy(s.worldLabels),
      allowed: [],
      limit,
      functionLimit: FUNCTION_LIMIT,
      functionEnabled: true,
      solution: [],
      solutionFn: [],
      pythonStudio: null,
      routeChoices: [],
      semanticConstraints: {
        capability: "function-exit-contract",
        functionName: FUNCTION_NAME,
        expectedExitDir: "E",
        junctions: copy(s.junctions),
        limit,
        functionLimit: FUNCTION_LIMIT
      },
      faultDescriptor: null,
      townLessonMeta: {
        title: s.title,
        junctions: copy(s.junctions),
        branches: copy(s.branches),
        landmarks: copy(s.landmarks || []),
        refMain: s.refMain.slice(),
        refFn: s.refFn.slice()
      },
      early: {
        v18: true,
        independent: p.phase === "challenge",
        repairing: false,
        key: `${revision}-${p.phase}-${p.variant}`,
        requiresUpload: false,
        title: s.title,
        goal: s.goal,
        rule: "主程序只走主街（前进）并调用 build_house()；函数必须进北侧支路按 墙 → 屋顶 → 门 盖房，再退回原路口并恢复向东（E）朝向。",
        mainStarter: [],
        functionStarter: [],
        faulty: [],
        phaseLabels: ["守住函数出口约定", "不等距路口迁移"],
        targets: [],
        prediction: { options: [] },
        hints: s.hints.slice()
      }
    };
    draft(p);
    if (E().fingerprint(m) !== p.currentFingerprint) E().enter(p, m);
    p.mastered = E().stateGate(p, revision).mastered;
    return m;
  }

  function describeProgram(m, d, preview = false) {
    const commands = d.commands || [];
    const fnCommands = d.functionCommands || [];
    const limit = Number.isInteger(m?.limit) && m.limit > 0 ? m.limit : 16;

    if (!preview && !commands.length) {
      throw new Error("先在『主程序』点一张指令卡，再运行。");
    }
    if (!preview && commands.length > limit) {
      throw new Error(`主程序最多放 ${limit} 张指令卡。`);
    }
    if (fnCommands.length > FUNCTION_LIMIT) {
      throw new Error(`蓝图最多放 ${FUNCTION_LIMIT} 张指令卡。`);
    }
    if (!preview && commands.some((c) => c.action === "call") && !fnCommands.length) {
      throw new Error("主程序调用了 build_house()，请先切到「蓝图」页签编写进支路、盖房与退回朝东的步骤。");
    }

    const lines = [];
    const steps = [];
    const hasCall = commands.some((c) => c.action === "call");
    if (fnCommands.length || hasCall) {
      lines.push(`def ${FUNCTION_NAME}():`);
      if (!fnCommands.length) {
        lines.push("    # 请在「蓝图」页签加入指令");
      } else {
        fnCommands.forEach((item, index) => {
          const info = ACTIONS[item.action];
          if (!info) throw new Error(`蓝图第 ${index + 1} 条指令无效。`);
          lines.push(`    ${info.code}`);
          steps.push({
            id: `function-${item.id}`,
            commandId: item.id,
            scope: "function",
            index,
            kind: info.kind,
            action: item.action,
            label: `蓝图 · ${info.label}`,
            code: info.code,
            line: lines.length,
            endLine: lines.length
          });
        });
      }
      lines.push("");
    }

    commands.forEach((item, index) => {
      const info = ACTIONS[item.action];
      if (!info) throw new Error(`主程序第 ${index + 1} 条指令无效。`);
      lines.push(info.code);
      steps.push({
        id: `command-${item.id}`,
        commandId: item.id,
        scope: "main",
        index,
        kind: info.kind,
        action: item.action,
        label: info.label,
        code: info.code,
        line: lines.length,
        endLine: lines.length
      });
    });

    return { source: lines.join("\n"), steps };
  }

  function source(m, d) {
    return describeProgram(m, d, false).source;
  }

  async function compile(m, d, Sk = root.Sk) {
    const desc = describeProgram(m, d, false);
    const runtime = root.CodeQuestPythonRuntime.create({
      Sk,
      initialEnergy: m.energy,
      apiCallLimit: 240,
      allowedFunctions: new Set(["move", "turn_left", "turn_right", "build"]),
      languageFeatures: ["functions"],
      town: m.town,
      world: {
        grid: m.grid,
        start: m.startOverride,
        startDir: m.startDir,
        required: m.required,
        targetPositions: m.targetPositions,
        terrain: m.terrain
      }
    });

    let execution;
    try {
      const result = await runtime.compile(desc.source);
      execution = {
        source: desc.source,
        events: result.events,
        finalState: result.finalState,
        error: null
      };
    } catch (error) {
      execution = {
        source: desc.source,
        events: error.partialEvents || [],
        finalState: error.partialState || {},
        error: root.CodeQuestPythonRuntime.friendlyErrorMessage(error)
      };
    }

    const callSteps = new Map();
    execution.events = (execution.events || []).map((event) => {
      const lineStep = desc.steps.find((s) => event.line >= s.line && event.line <= s.endLine) || null;
      if (event.type === "function-call" && lineStep) {
        callSteps.set(event.callId, lineStep);
      }
      const callStep = event.callId ? callSteps.get(event.callId) || null : null;
      const programStep = event.type === "function-end"
        ? (callStep?.id || lineStep?.id || null)
        : (lineStep?.id || callStep?.id || null);
      const stepLabel = event.type === "function-end"
        ? "蓝图调用结束"
        : (lineStep?.label || callStep?.label || "蓝图定义");
      return {
        ...event,
        programStep,
        callProgramStep: callStep?.id || null,
        stepLabel
      };
    });

    return execution;
  }

  function compactState(s) {
    if (!s || typeof s !== "object") return {};
    return {
      x: s.x,
      y: s.y,
      direction: s.direction,
      directionName: s.directionName,
      energy: s.energy,
      ticks: s.ticks,
      town: s.town ? {
        sites: (s.town.sites || []).map((site) => ({
          id: site.id,
          at: site.at ? { x: site.at.x, y: site.at.y } : null,
          parts: Array.isArray(site.parts) ? site.parts.slice() : []
        })),
        lastFailure: s.town.lastFailure ? copy(s.town.lastFailure) : null
      } : undefined
    };
  }

  function isSiteComplete(site) {
    return Array.isArray(site?.parts)
      && site.parts.length === REQUIRED_PARTS.length
      && REQUIRED_PARTS.every((part, idx) => site.parts[idx] === part);
  }

  function functionPairs(events) {
    const calls = (events || []).filter(
      (e) => e.type === "function-call" && e.functionCall?.name === FUNCTION_NAME
    );
    const ends = (events || []).filter(
      (e) => e.type === "function-end" && e.functionEnd?.name === FUNCTION_NAME
    );
    return calls.map((call) => ({
      call,
      end: ends.find((end) => end.callId === call.callId) || null
    }));
  }

  function assess(m, d, execution, assisted = false) {
    const rawEvents = execution.events || [];
    const events = rawEvents.map((event) => ({ ...event, state: compactState(event.state) }));
    const sites = m.town?.sites || [];
    const finalSites = execution.finalState?.town?.sites || [];

    const worldSuccess = !execution.error
      && sites.length > 0
      && finalSites.length === sites.length
      && finalSites.every(isSiteComplete);

    const pairs = functionPairs(events);
    const calls = pairs.map(({ call, end }, idx) => {
      const startPos = { x: call.state?.x, y: call.state?.y };
      const startDir = call.state?.directionName || null;
      const endPos = end ? { x: end.state?.x, y: end.state?.y } : null;
      const endDir = end ? (end.state?.directionName || null) : null;
      const returned = Boolean(end);
      const samePos = Boolean(
        returned
        && Number.isFinite(Number(startPos.x))
        && Number.isFinite(Number(startPos.y))
        && endPos.x === startPos.x
        && endPos.y === startPos.y
      );
      const sameDir = Boolean(returned && startDir && endDir && endDir === startDir);
      const contractOk = Boolean(returned && samePos && sameDir);

      const buildEvents = events.filter(
        (e) => e.callId === call.callId && e.type === "town-build"
      );
      const partsBuilt = buildEvents.map((e) => e.town?.part || null);
      const builtSiteIds = [...new Set(
        buildEvents.filter((e) => !e.failure && e.town?.siteId).map((e) => e.town.siteId)
      )];
      const targetSiteId = builtSiteIds.length === 1 ? builtSiteIds[0] : null;
      const allOnSingleSite = Boolean(
        targetSiteId
        && buildEvents.length === REQUIRED_PARTS.length
        && buildEvents.every((e) => !e.failure && e.town?.siteId === targetSiteId)
      );
      const orderedParts = partsBuilt.length === REQUIRED_PARTS.length
        && REQUIRED_PARTS.every((part, partIdx) => partsBuilt[partIdx] === part);
      const completedLast = Boolean(
        buildEvents.length === REQUIRED_PARTS.length
        && (buildEvents[2]?.town?.completed === true || buildEvents[2]?.completed === true)
      );
      const enteredBranch = events.some((e) => e.callId === call.callId && e.type === "move");
      const valid = Boolean(contractOk && allOnSingleSite && orderedParts && completedLast && enteredBranch);

      return {
        callIndex: idx + 1,
        callId: call.callId,
        programStep: call.programStep || null,
        targetSiteId,
        startPos,
        startDir,
        endPos,
        endDir,
        returned,
        samePos,
        sameDir,
        contractOk,
        enteredBranch,
        parts: partsBuilt,
        valid
      };
    });

    const contractViolations = calls.filter((c) => c.returned && !c.contractOk);
    const contractsOk = pairs.length > 0 && pairs.every(
      ({ call, end }) => Boolean(
        end
        && call
        && end.state?.x === call.state?.x
        && end.state?.y === call.state?.y
        && end.state?.directionName === call.state?.directionName
      )
    );
    const completedSiteIds = new Set(calls.filter((c) => c.valid).map((c) => c.targetSiteId));
    const conceptSuccess = Boolean(
      worldSuccess
      && pairs.length === sites.length
      && contractsOk
      && calls.every((c) => c.valid)
      && completedSiteIds.size === sites.length
    );

    const lastEvent = rawEvents.at(-1) || null;
    const errorCode = execution.error
      ? (lastEvent?.failure || lastEvent?.failureKind || (lastEvent?.type === "collision-fail" ? "collision" : "runtime"))
      : (contractViolations.length > 0 ? "contract-violation" : "");

    let failure = execution.error || "";
    if (!failure && contractViolations.length > 0) {
      failure = "函数每次结束时必须回到原路口位置并恢复向东（E）朝向。";
    } else if (!failure && !worldSuccess) {
      const unfinished = sites
        .filter((site) => !isSiteComplete(finalSites.find((fs) => fs.id === site.id)))
        .map((site) => site.id);
      failure = unfinished.length
        ? `还有工地（${unfinished.join("、")}）没有按 墙 → 屋顶 → 门 的顺序盖完小屋。`
        : "还有工地没有按 墙 → 屋顶 → 门 的顺序盖完小屋。";
    } else if (!failure && !conceptSuccess) {
      if (pairs.length !== sites.length) {
        failure = `需要为全部 ${sites.length} 块工地各调用一次 build_house()，并确保每次结束时回到原路口且朝东（E）。`;
      } else {
        failure = "函数每次结束时必须回到原路口位置并恢复向东（E）朝向。";
      }
    }

    return {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
      at: new Date().toISOString(),
      lessonNo: LESSON_NO,
      contentRevision: revision,
      fingerprint: E().fingerprint(m),
      challengeKey: m.early.key,
      phase: m.early.independent ? "challenge" : "guided",
      independent: Boolean(m.early.independent),
      assisted: Boolean(assisted),
      worldSuccess: Boolean(worldSuccess),
      success: Boolean(worldSuccess && conceptSuccess),
      failure,
      errorCode,
      calls,
      contractsOk: Boolean(contractsOk),
      contractViolations,
      callCount: pairs.length,
      expectedCalls: sites.length,
      completedSites: [...completedSiteIds],
      totalSites: sites.length,
      builtSites: finalSites.filter(isSiteComplete).map((s) => s.id),
      source: execution.source,
      events: copy(events),
      programModel: programModel(d),
      programVersion: E().canonical(programModel(d)),
      ruleVersion: E().canonical({
        capability: "function-exit-contract",
        functionName: FUNCTION_NAME,
        expectedExitDir: "E"
      }),
      program: [],
      routeProgram: [],
      path: [],
      trace: [],
      practiceOnly: false,
      targetOrderCorrect: true,
      predictionCorrect: true
    };
  }

  function record(p, attempt) {
    p.attempts = [...(p.attempts || []), copy(attempt)].slice(-12);
    if (attempt.worldSuccess) p.completed = true;
    if (attempt.success) {
      if (attempt.phase === "guided") {
        p.guidedComplete = true;
        p.guidedEvidence = copy(attempt);
      }
      if (attempt.independent) {
        p.transferEvidence = E().mergeTransferProofs(p.transferEvidence, { [attempt.fingerprint]: copy(attempt) });
      }
    }
    p.mastered = E().stateGate(p, revision).mastered;
  }

  function reconcile(p) {
    p.mastered = E().stateGate(p, revision).mastered;
  }

  function remember(d) {
    d.undo = {
      commands: copy(d.commands),
      functionCommands: copy(d.functionCommands),
      selected: d.selected,
      selectedFunction: d.selectedFunction,
      nextId: d.nextId,
      nextFunctionId: d.nextFunctionId
    };
  }

  function edit(m, p, { action, field, value, limitOverride } = {}) {
    void field;
    const d = draft(p);
    const limit = Number.isInteger(limitOverride) && limitOverride > 0
      ? limitOverride
      : (Number.isInteger(m?.limit) && m.limit > 0 ? m.limit : 16);

    if (action === "select") {
      const targetId = Number(value);
      d.selected = d.selected === targetId ? null : targetId;
      return { reset: false, notice: "" };
    }
    if (action === "append-end") {
      d.selected = null;
      return { reset: false, notice: "" };
    }
    if (action === "select-function") {
      const targetId = Number(value);
      d.selectedFunction = d.selectedFunction === targetId ? null : targetId;
      return { reset: false, notice: "" };
    }
    if (action === "undo") {
      if (d.undo) {
        Object.assign(d, d.undo);
        d.undo = null;
      } else {
        d.commands.pop();
        d.selected = null;
      }
      return { reset: true, notice: "" };
    }
    if (action === "clear") {
      remember(d);
      d.commands = [];
      d.selected = null;
      return { reset: true, notice: "" };
    }
    if (action === "clear-function") {
      remember(d);
      d.functionCommands = [];
      d.selectedFunction = null;
      return { reset: true, notice: "" };
    }
    if (action === "add" && MAIN_ALLOWED.includes(value)) {
      const index = d.commands.findIndex((c) => c.id === d.selected);
      if (index < 0 && d.commands.length >= limit) {
        return { reset: false, notice: `主程序最多放 ${limit} 张指令卡。` };
      }
      remember(d);
      const item = { id: index >= 0 ? d.commands[index].id : d.nextId++, action: value };
      if (index >= 0) d.commands.splice(index, 1, item);
      else d.commands.push(item);
      d.selected = null;
      return { reset: true, notice: "" };
    }
    if (action === "remove") {
      const index = d.commands.findIndex((c) => c.id === Number(value));
      if (index >= 0) {
        remember(d);
        d.commands.splice(index, 1);
        d.selected = null;
      }
      return { reset: true, notice: "" };
    }
    if (action === "add-function" && FUNCTION_ALLOWED.includes(value)) {
      const index = d.functionCommands.findIndex((c) => c.id === d.selectedFunction);
      if (index < 0 && d.functionCommands.length >= FUNCTION_LIMIT) {
        return { reset: false, notice: `蓝图最多放 ${FUNCTION_LIMIT} 张指令卡。` };
      }
      remember(d);
      const item = { id: index >= 0 ? d.functionCommands[index].id : d.nextFunctionId++, action: value };
      if (index >= 0) d.functionCommands.splice(index, 1, item);
      else d.functionCommands.push(item);
      d.selectedFunction = null;
      return { reset: true, notice: "" };
    }
    if (action === "remove-function") {
      const index = d.functionCommands.findIndex((c) => c.id === Number(value));
      if (index >= 0) {
        remember(d);
        d.functionCommands.splice(index, 1);
        if (d.selectedFunction === Number(value)) d.selectedFunction = null;
      }
      return { reset: true, notice: "" };
    }
    return { reset: false, notice: "" };
  }

  function feedback(m, p, attempt) {
    if (!attempt) {
      return "先在『蓝图』页签写好进支路、盖房并退回路口朝东（E）的 build_house()，再回『主程序』沿主街调用。";
    }
    if (!attempt.success) {
      const violation = (attempt.contractViolations || [])[0];
      if (violation && attempt.errorCode !== "contract-violation") {
        const endPosText = violation.endPos ? `(${violation.endPos.x},${violation.endPos.y})` : "原位外";
        const endDirText = DIR_LABELS[violation.endDir] || violation.endDir || "未知";
        return `${attempt.failure}（第 ${violation.callIndex} 次调用结束时停在 ${endPosText} 朝${endDirText}，未回到原路口并恢复向东（E），导致后续走偏。）`;
      }
      return attempt.failure || "函数每次结束时必须回到原路口位置并恢复向东（E）朝向。";
    }
    if (p.mastered) {
      return "本课已掌握！你在不同路口间距下都守住了『回到原路口且朝向不变』的函数调用约定。";
    }
    if (m.early.independent) {
      return attempt.assisted
        ? "借助参考程序完成了本图，点「换一个等价版本」独立完成即可掌握。"
        : "迁移完成！再试一张等价版本可继续巩固。";
    }
    return attempt.assisted
      ? "你借助参考程序守住了路口约定！点下方「下一步：不等距路口迁移」独立完成即可掌握。"
      : "2 座支路小屋全部守约完工！点下方「下一步：不等距路口迁移」挑战 3 座不等距工地。";
  }

  function reference(m, p) {
    const d = draft(p);
    const meta = m.townLessonMeta || scenario(p.phase, p.variant);
    d.functionCommands = (meta.refFn || []).map((action, index) => ({
      id: 101 + index,
      action
    }));
    d.nextFunctionId = 101 + d.functionCommands.length;
    d.selectedFunction = null;

    d.commands = (meta.refMain || []).map((action, index) => ({
      id: index + 1,
      action
    }));
    d.nextId = d.commands.length + 1;
    d.selected = null;
    d.undo = null;
    return d;
  }

  const adapter = {
    revision,
    mission,
    draft,
    source,
    compile,
    assess,
    record,
    reconcile,
    render: (m, p, context) => root.CodeQuestTownLesson10UI.render(m, p, context),
    builder: (m, p, context) => root.CodeQuestTownLesson10UI.builder(m, p, context),
    edit,
    feedback,
    reference
  };

  root.CodeQuestTownLesson10 = {
    revision,
    FUNCTION_NAME,
    FUNCTION_LIMIT,
    REQUIRED_PARTS,
    ACTIONS,
    MAIN_ALLOWED,
    FUNCTION_ALLOWED,
    DIR_LABELS,
    scenario,
    describeProgram,
    functionPairs,
    ...adapter
  };

  root.CodeQuestStructuredLessons.supersede(LESSON_NO, adapter);
  root.CodeQuestStructuredLessons.registerVariant("2.2", LESSON_NO, adapter);
})(typeof globalThis !== "undefined" ? globalThis : window);
