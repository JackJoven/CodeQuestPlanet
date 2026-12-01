// 归属工单：09 · 阶段 2 其余课（第 15 课：while 循环 · 水塔打水 · 课程适配器）
// PRD 第 5 节对应行：| 15 | while | **打水**：水塔没满就一直打 | `pump` `tank_full` | `while not tank_full()` 循环，迭代次数等于剩余容量（含 0 次边界） | 写固定次数；水满还打 |
(function (root) {
  "use strict";

  const LESSON_NO = 15;
  const revision = "2.2-15.1";
  const LIMIT = 14;
  const ALLOWED_FUNCTIONS = new Set(["move", "turn_left", "turn_right", "wait", "pump", "tank_full", "range"]);
  const LANGUAGE_FEATURES = ["for-loops"];

  const SIMPLE_ACTIONS = {
    move: { label: "前进", code: "move()", kind: "move" },
    left: { label: "左转", code: "turn_left()", kind: "turn" },
    right: { label: "右转", code: "turn_right()", kind: "turn" },
    pump: { label: "打水", code: "pump()", kind: "pump" }
  };

  const ACTIONS = {
    ...SIMPLE_ACTIONS,
    repeat_pump: { label: "固定重复打水", code: "for _ in range(n):", kind: "logic" },
    while_pump: { label: "按水位循环", code: "while 条件:", kind: "logic" }
  };

  const WHILE_CONDITIONS = {
    not_full: "not tank_full()",
    full: "tank_full()",
    always: "True"
  };

  const WHILE_BODIES = {
    pump: "pump()",
    wait: "wait()"
  };

  const HIDDEN_CAPACITIES = [
    { key: "rem-0", label: "满塔边界（余 0）", capacity: 6, level: 6, remaining: 0 },
    { key: "rem-1", label: "差 1 满（余 1）", capacity: 6, level: 5, remaining: 1 },
    { key: "rem-6", label: "空塔注满（余 6）", capacity: 6, level: 0, remaining: 6 }
  ];

  const E = () => root.CodeQuestEvidence;
  const copy = (value) => E().clone(value);

  function normalizeAction(value) {
    const raw = String(value || "").trim();
    if (raw === "turn_left") return "left";
    if (raw === "turn_right") return "right";
    if (raw === "while") return "while_pump";
    if (raw === "repeat") return "repeat_pump";
    return Object.prototype.hasOwnProperty.call(ACTIONS, raw) ? raw : null;
  }

  function isValidRepeatCount(value) {
    if (value === "" || value === null || value === undefined) return false;
    const n = Number(value);
    return Number.isInteger(n) && n >= 1 && n <= 8;
  }

  function buildIslandTerrain(grid, walkableCoords, highHills = []) {
    const walkableSet = new Set(walkableCoords.map(([x, y]) => `${x},${y}`));
    const hillSet = new Set(highHills.map(([x, y]) => `${x},${y}`));
    const heights = {};
    for (let y = 0; y < grid.length; y += 1) {
      const row = grid[y] || "";
      for (let x = 0; x < row.length; x += 1) {
        const ch = row[x];
        if (ch === "_" || ch === " " || ch === "~" || ch === "#") continue;
        const key = `${x},${y}`;
        if (walkableSet.has(key)) continue;
        heights[key] = hillSet.has(key) ? 2 : 1;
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
      .filter((item) => item?.at && item.kind && item.kind !== "plank-bridge")
      .map((item) => ({ kind: item.kind, at: { x: item.at.x, y: item.at.y } }));
  }

  function buildOrchardScenario({
    title,
    variantTitle,
    goal,
    grid,
    start,
    startDir,
    pumpSpot,
    wellAt,
    capacity,
    level,
    walkableCoords,
    highHills,
    bridges,
    canals,
    farmPlots,
    windmillAt,
    houses,
    stalls,
    crates,
    pines,
    refWalk,
    hints
  }) {
    const props = [
      ...bridges.map((b) => ({ kind: "plank-bridge", at: copy(b.at), axis: b.axis })),
      ...canals.map((c) => ({ kind: "canal", at: copy(c.at), flowing: true, flowDir: c.flowDir })),
      ...farmPlots.map(([x, y]) => ({ kind: "farm-plot", at: { x, y }, collectedCount: 1, unlockAt: 1 })),
      { kind: "windmill", at: copy(windmillAt), facing: "E", spinOnComplete: true },
      ...houses.map((h) => ({ kind: h.kind || "house", at: { x: h.x, y: h.y }, facing: h.facing || "E" })),
      ...stalls.map((st) => ({ kind: "stall", at: { x: st.x, y: st.y }, facing: st.facing || "E" })),
      ...crates.map(([x, y]) => ({ kind: "crates", at: { x, y } })),
      ...pines.map(([x, y]) => ({ kind: "pines", at: { x, y } }))
    ];

    const terrain = buildIslandTerrain(grid, walkableCoords, highHills);
    const town = {
      version: "2.2",
      wells: [{ id: "W1", at: copy(wellAt), capacity, level }]
    };

    const worldLabels = [
      { at: copy(start), text: "果园工坊" },
      { at: copy(pumpSpot), text: "打水点", waypoint: true },
      { at: copy(wellAt), text: `W1 水塔 ${level}/${capacity}` }
    ];

    return {
      title,
      variantTitle,
      goal,
      grid,
      start,
      startDir,
      pumpSpot,
      wellAt,
      capacity,
      level,
      energy: 48,
      terrain,
      town,
      props,
      landmarks: extractLandmarks(props),
      bridges,
      canals,
      farmPlots: farmPlots.map(([x, y]) => ({ x, y })),
      worldLabels,
      refCommands: [...refWalk, "while_pump"],
      hints
    };
  }

  function scenario(phase, variant = 0) {
    if (phase !== "challenge") {
      // Guided: 10x7 东坡果园水塔，起点 (2,3) 朝东跨木桥 (4,3) 到打水点 (6,3)，W1@(6,2) cap=5 level=2 (余 3)
      return buildOrchardScenario({
        title: "水塔打水：没满就一直打",
        variantTitle: "东坡果园水塔（5 格容量 · 初始 2 格）",
        goal: "东坡果园的水塔 W1 现在有 2/5 格水。走到水井旁，用 while 循环在『水塔还没满』时反复打水；你的程序还必须同时通过隐藏水塔（余 0、余 1、余 6）测试！",
        grid: [
          "_gggggggg_",
          "gggg~ggggg",
          "gggg~#gggg",
          "ggSssss#gg",
          "gggg~#g#gg",
          "gggg~ggggg",
          "_ggg~gggg_"
        ],
        start: { x: 2, y: 3 },
        startDir: "E",
        pumpSpot: { x: 6, y: 3 },
        wellAt: { x: 6, y: 2 },
        capacity: 5,
        level: 2,
        walkableCoords: [[2, 3], [3, 3], [4, 3], [5, 3], [6, 3]],
        highHills: [[2, 1], [1, 1]],
        bridges: [{ at: { x: 4, y: 3 }, axis: "x" }],
        canals: [
          { at: { x: 7, y: 2 }, flowDir: "E" },
          { at: { x: 8, y: 2 }, flowDir: "S" },
          { at: { x: 8, y: 3 }, flowDir: "S" }
        ],
        farmPlots: [[8, 4], [8, 5], [7, 5], [6, 5]],
        windmillAt: { x: 2, y: 1 },
        houses: [
          { kind: "house", x: 1, y: 2, facing: "E" },
          { kind: "house-blue", x: 5, y: 1, facing: "E" }
        ],
        stalls: [{ x: 1, y: 5, facing: "E" }],
        crates: [[1, 4], [5, 5]],
        pines: [[0, 1], [2, 0], [7, 0], [9, 5]],
        refWalk: ["move", "move", "move", "move"],
        hints: [
          "先数清从起点 (2,3) 朝东跨过木桥走到蓝色『打水点』(6,3) 需要几步『前进』；到了水井旁再开始检查水位。",
          "只打 3 次虽然能填满眼前这座 2/5 的水塔，但遇到『余 0』或『余 1』会溢出、遇到『余 6』会打不满。要用 while 每次重新检查 tank_full()。",
          "局部示例：上方设 while 条件为 not tank_full()、动作为 pump()；左侧放 4 次『前进』再接 1 张『按水位循环』。"
        ]
      });
    }

    const v = ((Number(variant) || 0) % 3 + 3) % 3;
    if (v === 0) {
      // Challenge V0: 10x7 南桥水车果园，起点 (3,5) 朝北过 z-木桥 (3,3) 后右转到 (5,2)，W1@(5,1) cap=6 level=2 (余 4)
      return buildOrchardScenario({
        title: "独立打水 · 南桥水车果园",
        variantTitle: "南桥水车果园（6 格容量 · 初始 2 格）",
        goal: "换到了南桥果园：先朝北过木桥再右转走到水塔旁，用同一套『未知余量也能停』的 while 循环注满水塔，并通过余 0 / 1 / 6 验证。",
        grid: [
          "_gggggggg_",
          "gggggggggg",
          "gggsss#ggg",
          "~~~s~~~~~~",
          "gg#s#ggggg",
          "gggSgggggg",
          "_gggggggg_"
        ],
        start: { x: 3, y: 5 },
        startDir: "N",
        pumpSpot: { x: 5, y: 2 },
        wellAt: { x: 5, y: 1 },
        capacity: 6,
        level: 2,
        walkableCoords: [[3, 5], [3, 4], [3, 3], [3, 2], [4, 2], [5, 2]],
        highHills: [[1, 1], [0, 1]],
        bridges: [{ at: { x: 3, y: 3 }, axis: "z" }],
        canals: [
          { at: { x: 6, y: 1 }, flowDir: "E" },
          { at: { x: 7, y: 1 }, flowDir: "E" },
          { at: { x: 8, y: 1 }, flowDir: "S" }
        ],
        farmPlots: [[7, 2], [8, 2], [8, 4], [7, 5]],
        windmillAt: { x: 1, y: 1 },
        houses: [
          { kind: "house", x: 1, y: 4, facing: "E" },
          { kind: "house-blue", x: 4, y: 0, facing: "E" }
        ],
        stalls: [{ x: 2, y: 5, facing: "E" }],
        crates: [[0, 4], [5, 5]],
        pines: [[0, 1], [2, 0], [7, 0], [9, 4]],
        refWalk: ["move", "move", "move", "right", "move", "move"],
        hints: [
          "起点 (3,5) 朝北：先走 3 步过桥到拐角 (3,2)，右转朝东再走 2 步就能贴近水塔 W1。",
          "无论眼前水塔差几格，循环规则都一样：只要还没满（not tank_full()）就打水（pump()）。",
          "局部示例：上方选 not tank_full() 与 pump()；程序放入 前进×3 → 右转 → 前进×2 → 按水位循环。"
        ]
      });
    }

    if (v === 1) {
      // Challenge V1: 11x7 西岸梯田水站，起点 (8,4) 朝西过 x-木桥 (5,4) 后右转到 (4,2)，W1@(4,1) cap=4 level=3 (余 1)
      return buildOrchardScenario({
        title: "独立打水 · 西岸梯田水站",
        variantTitle: "西岸梯田水站（4 格容量 · 初始 3 格）",
        goal: "西岸水塔已经快满了（3/4 格）。记住不能写死打水次数：先朝西过桥北上到水塔旁，再用 while 循环自动补满并适应余 0 / 1 / 6。",
        grid: [
          "_gggg~gggg_",
          "ggggg~ggggg",
          "ggggs~ggggg",
          "ggg#s~ggggg",
          "ggggssssSgg",
          "ggggg~ggggg",
          "_gggg~gggg_"
        ],
        start: { x: 8, y: 4 },
        startDir: "W",
        pumpSpot: { x: 4, y: 2 },
        wellAt: { x: 4, y: 1 },
        capacity: 4,
        level: 3,
        walkableCoords: [[8, 4], [7, 4], [6, 4], [5, 4], [4, 4], [4, 3], [4, 2]],
        highHills: [[7, 1], [8, 1]],
        bridges: [{ at: { x: 5, y: 4 }, axis: "x" }],
        canals: [
          { at: { x: 3, y: 1 }, flowDir: "W" },
          { at: { x: 2, y: 1 }, flowDir: "S" },
          { at: { x: 2, y: 2 }, flowDir: "S" }
        ],
        farmPlots: [[1, 1], [1, 2], [1, 3], [2, 3]],
        windmillAt: { x: 7, y: 1 },
        houses: [
          { kind: "house", x: 9, y: 3, facing: "E" },
          { kind: "house-blue", x: 1, y: 5, facing: "E" }
        ],
        stalls: [{ x: 8, y: 2, facing: "E" }],
        crates: [[3, 4], [9, 5]],
        pines: [[1, 0], [6, 1], [0, 4], [10, 2]],
        refWalk: ["move", "move", "move", "move", "right", "move", "move"],
        hints: [
          "Nova 从 (8,4) 朝西出发，向西走 4 步到 (4,4)，右转朝北走 2 步到达打水点 (4,2)。",
          "眼前水塔只差 1 格，但测试里还有余 0 和余 6 的空水塔，千万别放单张 pump() 或固定重复。",
          "局部示例：上方选 not tank_full() 与 pump()；程序放 前进×4 → 右转 → 前进×2 → 按水位循环。"
        ]
      });
    }

    // Challenge V2: 10x8 南湾蓄水果园，起点 (3,2) 朝南折向东再过 z-木桥 (6,4) 到 (6,5)，W1@(5,5) cap=6 level=0 (余 6)
    return buildOrchardScenario({
      title: "独立打水 · 南湾蓄水果园",
      variantTitle: "南湾蓄水果园（6 格容量 · 初始 0 格）",
      goal: "南湾的水塔完全空着（0/6 格）。沿着折线果园路跨过南溪木桥来到水塔旁，用 while 循环一气注满全部 6 格水，并通过余 0 / 1 / 6 测试。",
      grid: [
        "_gggggggg_",
        "gggggggggg",
        "gg#Sgggggg",
        "gggssssggg",
        "~~~~~~s~~~",
        "ggggggs#gg",
        "gggggg#ggg",
        "_gggggggg_"
      ],
      start: { x: 3, y: 2 },
      startDir: "S",
      pumpSpot: { x: 6, y: 5 },
      wellAt: { x: 5, y: 5 },
      capacity: 6,
      level: 0,
      walkableCoords: [[3, 2], [3, 3], [4, 3], [5, 3], [6, 3], [6, 4], [6, 5]],
      highHills: [[7, 1], [8, 1]],
      bridges: [{ at: { x: 6, y: 4 }, axis: "z" }],
      canals: [
        { at: { x: 4, y: 5 }, flowDir: "W" },
        { at: { x: 3, y: 5 }, flowDir: "W" },
        { at: { x: 2, y: 5 }, flowDir: "S" }
      ],
      farmPlots: [[1, 5], [1, 6], [2, 6], [3, 6]],
      windmillAt: { x: 7, y: 1 },
      houses: [
        { kind: "house", x: 1, y: 1, facing: "E" },
        { kind: "house-blue", x: 8, y: 2, facing: "E" }
      ],
      stalls: [{ x: 4, y: 1, facing: "E" }],
      crates: [[0, 3], [8, 5]],
      pines: [[0, 1], [5, 0], [9, 3], [5, 7]],
      refWalk: ["move", "left", "move", "move", "move", "right", "move", "move"],
      hints: [
        "起点 (3,2) 朝南：先走 1 步到 (3,3)，左转朝东走 3 步到 (6,3)，再右转朝南走 2 步跨过木桥到达 (6,5)。",
        "站到打水点 (6,5) 时水塔 W1 就在西侧 (5,5)，用 while not tank_full(): pump() 会自动打满 6 次。",
        "局部示例：上方选 not tank_full() 与 pump()；程序为 前进 → 左转 → 前进×3 → 右转 → 前进×2 → 按水位循环。"
      ]
    });
  }

  function draft(p) {
    const phase = p?.phase === "challenge" ? "challenge" : "guided";
    const variant = Number.isInteger(Number(p?.variant)) ? Number(p.variant) : 0;
    const taskKey = `${phase}-${variant}`;
    p.townDrafts ||= {};
    if (!p.townDrafts[taskKey] || typeof p.townDrafts[taskKey] !== "object") {
      p.townDrafts[taskKey] = {
        commands: [],
        selected: null,
        nextId: 1,
        undo: null,
        fields: {
          whileCondition: "",
          whileBody: "",
          repeatCount: ""
        }
      };
    }
    const d = p.townDrafts[taskKey];
    const cleanCommands = [];
    let nextId = 1;
    for (const item of Array.isArray(d.commands) ? d.commands.slice(0, LIMIT) : []) {
      const action = normalizeAction(item?.action);
      if (!action) continue;
      const rawId = Number(item?.id);
      const id = Number.isInteger(rawId) && rawId > 0 ? rawId : nextId;
      cleanCommands.push({ id, action });
      nextId = Math.max(nextId, id + 1);
    }
    d.commands = cleanCommands;
    d.nextId = Math.max(Number(d.nextId) || 1, nextId);
    if (!d.commands.some((c) => c.id === d.selected)) d.selected = null;
    if (d.undo !== null && typeof d.undo !== "object") d.undo = null;
    const rawFields = d.fields || {};
    d.fields = {
      whileCondition: Object.prototype.hasOwnProperty.call(WHILE_CONDITIONS, rawFields.whileCondition)
        ? rawFields.whileCondition
        : "",
      whileBody: Object.prototype.hasOwnProperty.call(WHILE_BODIES, rawFields.whileBody)
        ? rawFields.whileBody
        : "",
      repeatCount: isValidRepeatCount(rawFields.repeatCount) ? Number(rawFields.repeatCount) : ""
    };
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
      p.hintLevel = 0;
      p.assisted = false;
      p.currentFingerprint = "";
    }
    p.attempts = (p.attempts || []).filter((a) => a.contentRevision === revision);

    const s = scenario(p.phase, p.variant);
    const override = options?.limitOverride ?? base?.limitOverride;
    const limit = Number.isInteger(override) && override > 0 ? override : LIMIT;
    const challenge = p.phase === "challenge";

    const m = {
      ...base,
      lessonNo: LESSON_NO,
      contentRevision: revision,
      lessonMode: "v22-town-while-pump",
      title: s.title,
      grid: s.grid,
      startOverride: copy(s.start),
      startDir: s.startDir,
      targetPositions: [],
      required: 0,
      limit,
      energy: s.energy,
      terrain: copy(s.terrain),
      town: copy(s.town),
      worldProps: copy(s.props),
      worldLabels: copy(s.worldLabels),
      allowed: [],
      solution: [],
      solutionFn: [],
      routeChoices: [],
      pythonStudio: null,
      functionEnabled: false,
      semanticConstraints: {
        capability: "while-tank-full",
        stopCondition: "tank_full",
        verificationCapacities: [0, 1, 6],
        pumpSpot: copy(s.pumpSpot),
        limit
      },
      townLessonMeta: {
        title: s.title,
        variantTitle: s.variantTitle,
        pumpSpot: copy(s.pumpSpot),
        wellAt: copy(s.wellAt),
        capacity: s.capacity,
        level: s.level,
        landmarks: copy(s.landmarks),
        bridges: copy(s.bridges),
        canals: copy(s.canals),
        farmPlots: copy(s.farmPlots),
        refCommands: s.refCommands.slice()
      },
      faultDescriptor: null,
      early: {
        v18: true,
        independent: challenge,
        repairing: false,
        requiresUpload: false,
        key: `${revision}-${p.phase}-${p.variant}`,
        title: s.title,
        goal: s.goal,
        rule: "while 会在每轮打水前检查 tank_full()：没满（not tank_full()）才打水，满塔时执行 0 次并立刻停下。",
        mainStarter: [],
        functionStarter: [],
        faulty: [],
        phaseLabels: ["搭建水塔 while 循环", "果园迁移与容量验证"],
        targets: [],
        prediction: { options: [] },
        hints: s.hints.slice()
      }
    };

    draft(p);
    const fp = E().fingerprint(m);
    if (fp !== p.currentFingerprint) {
      E().enter(p, m);
    } else if (p.semanticExposures?.[fp]?.assisted) {
      p.assisted = true;
      p.hintLevel = Math.max(p.hintLevel || 0, p.semanticExposures[fp].hintLevel || 0);
    } else if (p.assisted || (p.hintLevel || 0) > (p.semanticExposures?.[fp]?.hintLevel || 0)) {
      E().expose(p, m, p.hintLevel || 0, p.assisted);
    }
    p.mastered = E().stateGate(p, revision).mastered;
    return m;
  }

  function program(m, d, preview = false) {
    const commands = Array.isArray(d?.commands) ? d.commands : [];
    const limit = Number.isInteger(m?.limit) && m.limit > 0 ? m.limit : LIMIT;
    if (!preview && !commands.length) {
      throw new Error("请先从左侧“选择指令”加入移动和打水指令卡。");
    }
    if (!preview && commands.length > limit) {
      throw new Error(`最多放 ${limit} 张指令卡。`);
    }

    const fields = d?.fields || {};
    const usesWhile = commands.some((c) => c.action === "while_pump");
    const usesRepeat = commands.some((c) => c.action === "repeat_pump");

    if (!preview && usesWhile && !WHILE_CONDITIONS[fields.whileCondition]) {
      throw new Error("请先在上方选择 while 的继续条件（如 not tank_full()）。");
    }
    if (!preview && usesWhile && !WHILE_BODIES[fields.whileBody]) {
      throw new Error("请先在上方选择 while 循环里要做的动作（如 pump()）。");
    }
    if (!preview && usesRepeat && !isValidRepeatCount(fields.repeatCount)) {
      throw new Error("请先在上方选择“固定重复次数”（1–8）。");
    }

    const condCode = WHILE_CONDITIONS[fields.whileCondition] || "?";
    const bodyCode = WHILE_BODIES[fields.whileBody] || "?";
    const repeatText = isValidRepeatCount(fields.repeatCount) ? String(fields.repeatCount) : "?";

    const lines = [];
    const steps = [];

    commands.forEach((cmd, index) => {
      const startLine = lines.length + 1;
      let blockLines;
      let label;
      if (cmd.action === "while_pump") {
        blockLines = [
          `while ${condCode}:`,
          `    ${bodyCode}`
        ];
        label = `条件循环 while ${condCode}`;
      } else if (cmd.action === "repeat_pump") {
        blockLines = [
          `for _ in range(${repeatText}):`,
          "    pump()"
        ];
        label = `固定重复 ${repeatText} 次打水`;
      } else {
        const info = SIMPLE_ACTIONS[cmd.action];
        if (!info) {
          throw new Error(`第 ${index + 1} 条指令无法识别。`);
        }
        blockLines = [info.code];
        label = info.label;
      }
      for (const line of blockLines) lines.push(line);
      steps.push({
        id: `command-${cmd.id}`,
        commandId: cmd.id,
        index,
        kind: cmd.action,
        label,
        code: blockLines.join("\n"),
        line: startLine,
        endLine: lines.length
      });
    });

    return { source: lines.join("\n"), steps };
  }

  function source(m, d, preview = false) {
    return program(m, d, preview).source;
  }

  function summarizeWellExecution(townConfig, events, finalState, errorMsg) {
    const wellCfg = townConfig?.wells?.[0] || { id: "W1", capacity: 5, level: 0 };
    const startLevel = Number(wellCfg.level ?? 0);
    const capacity = Number(wellCfg.capacity ?? 5);
    const expectedPumps = Math.max(0, capacity - startLevel);
    const finalWell = finalState?.town?.wells?.[0] || null;
    const rawPumpEvents = (events || []).filter((e) => e.type === "town-pump");
    const goodPumpEvents = rawPumpEvents.filter((e) => !e.failure);
    const tankChecks = (events || []).filter((e) => e.type === "town-tank_full");
    const lastFailure = finalState?.town?.lastFailure?.code || rawPumpEvents.find((e) => e.failure)?.failure || null;
    const overflowed = Boolean(
      finalWell?.overflowed
      || lastFailure === "well-overflow"
      || rawPumpEvents.some((e) => e.failure === "well-overflow")
    );
    const finalLevel = finalWell ? Number(finalWell.level) : startLevel + goodPumpEvents.length;
    const errorCode = lastFailure
      || (events || []).find((e) => e.failure)?.failure
      || (errorMsg && /太多次/.test(errorMsg) ? "infinite-loop" : null)
      || (errorMsg ? "runtime" : null);

    return {
      capacity,
      startLevel,
      expectedPumps,
      actualPumps: goodPumpEvents.length,
      attemptedPumps: rawPumpEvents.length,
      tankChecks: tankChecks.length,
      finalLevel,
      overflowed,
      errorCode,
      error: errorMsg || null,
      passed: Boolean(
        !errorMsg
        && !overflowed
        && finalLevel === capacity
        && goodPumpEvents.length === expectedPumps
        && tankChecks.length >= 1
      )
    };
  }

  async function runScenarioWithSkulpt(m, townSpec, code, Sk) {
    const runtime = root.CodeQuestPythonRuntime.create({
      Sk,
      initialEnergy: m.energy,
      apiCallLimit: 120,
      allowedFunctions: ALLOWED_FUNCTIONS,
      languageFeatures: LANGUAGE_FEATURES,
      town: townSpec,
      world: {
        grid: m.grid,
        start: m.startOverride,
        startDir: m.startDir,
        required: m.required,
        targetPositions: m.targetPositions,
        terrain: m.terrain
      }
    });

    try {
      const result = await runtime.compile(code);
      return {
        events: result.events || [],
        finalState: result.finalState || {},
        error: null
      };
    } catch (error) {
      return {
        events: error.partialEvents || [],
        finalState: error.partialState || {},
        error: root.CodeQuestPythonRuntime.friendlyErrorMessage(error)
      };
    }
  }

  async function compile(m, d, Sk = root.Sk) {
    const description = program(m, d, false);
    const code = description.source;

    const primaryRun = await runScenarioWithSkulpt(m, m.town, code, Sk);
    const mappedEvents = primaryRun.events.map((event) => {
      const step = description.steps.find((s) => event.line >= s.line && event.line <= s.endLine);
      return {
        ...event,
        programStep: step?.id || null,
        stepLabel: step?.label || "水塔打水"
      };
    });

    const primaryWell = m.town?.wells?.[0] || { id: "W1", at: { x: 0, y: 0 }, capacity: 5, level: 0 };
    const fixtureResults = [];
    for (const fx of HIDDEN_CAPACITIES) {
      const fxTown = {
        version: m.town?.version || "2.2",
        wells: [{
          id: primaryWell.id,
          at: copy(primaryWell.at),
          capacity: fx.capacity,
          level: fx.level
        }]
      };
      const fxRun = await runScenarioWithSkulpt(m, fxTown, code, Sk);
      const summary = summarizeWellExecution(fxTown, fxRun.events, fxRun.finalState, fxRun.error);
      fixtureResults.push({
        key: fx.key,
        label: fx.label,
        remaining: fx.remaining,
        ...summary
      });
    }

    return {
      source: code,
      events: mappedEvents,
      finalState: primaryRun.finalState,
      error: primaryRun.error,
      fixtureResults
    };
  }

  function compactTown(t) {
    if (!t) return null;
    return {
      wells: (t.wells || []).map((w) => ({
        id: w.id,
        at: w.at ? { x: w.at.x, y: w.at.y } : null,
        level: Number(w.level || 0),
        capacity: Number(w.capacity ?? 5),
        overflowed: Boolean(w.overflowed)
      })),
      lastFailure: t.lastFailure ? copy(t.lastFailure) : null
    };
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
      town: compactTown(s.town)
    };
  }

  function assess(m, d, execution, assisted = false) {
    const rawEvents = execution.events || [];
    const events = rawEvents.map((event) => ({
      ...event,
      state: compactState(event.state)
    }));
    const primarySummary = summarizeWellExecution(
      m.town,
      rawEvents,
      execution.finalState,
      execution.error
    );

    const fixtureResults = Array.isArray(execution.fixtureResults)
      ? copy(execution.fixtureResults)
      : [];
    const requiredKeys = HIDDEN_CAPACITIES.map((fx) => fx.key);
    const fixturesComplete = requiredKeys.every((key) => fixtureResults.some((item) => item.key === key));
    const fixturesOk = Boolean(
      fixturesComplete
      && fixtureResults.every((item) => item.passed === true)
    );

    const worldSuccess = Boolean(
      !execution.error
      && !primarySummary.overflowed
      && primarySummary.finalLevel === primarySummary.capacity
      && primarySummary.actualPumps === primarySummary.expectedPumps
    );

    const rangeEvents = rawEvents.filter((e) => e.type === "range-input");
    const tankChecks = rawEvents.filter((e) => e.type === "town-tank_full");
    const lastTankCheck = tankChecks.at(-1) || null;
    const lastPumpIndex = rawEvents.map((e) => e.type).lastIndexOf("town-pump");
    const lastTankIndex = rawEvents.map((e) => e.type).lastIndexOf("town-tank_full");

    const whileStopEvidence = Boolean(
      rangeEvents.length === 0
      && tankChecks.length >= primarySummary.expectedPumps + 1
      && lastTankCheck?.value === true
      && lastTankIndex > lastPumpIndex
    );

    const conceptSuccess = Boolean(worldSuccess && fixturesOk && whileStopEvidence);

    let failure = execution.error || "";
    if (!failure && !worldSuccess) {
      if (primarySummary.overflowed) {
        failure = "水塔溢出来了！打水前要先用 tank_full() 检查水位。";
      } else if (primarySummary.finalLevel < primarySummary.capacity) {
        failure = `当前水塔只打到 ${primarySummary.finalLevel}/${primarySummary.capacity} 格，还没注满（是不是把 while 条件写反了？）。`;
      } else {
        failure = "当前水塔尚未正确注满，请检查路线与循环停止条件。";
      }
    } else if (!failure && !fixturesOk) {
      const failedList = fixtureResults.filter((f) => !f.passed);
      const overflowHit = failedList.some((f) => f.overflowed || f.errorCode === "well-overflow");
      const underfillHit = failedList.some((f) => !f.error && f.finalLevel < f.capacity);
      if (overflowHit || underfillHit) {
        const detail = failedList
          .map((f) => `${f.label}:${f.overflowed ? "溢出" : f.error ? f.errorCode : `水位${f.finalLevel}/${f.capacity}`}`)
          .join("、");
        failure = `眼前这座水塔凑巧打满了，但固定次数不能适应不同余量（${detail}）。请改用 while not tank_full(): 循环打水！`;
      } else {
        failure = "隐藏水塔容量验证（余 0、余 1、余 6）尚未全部通过，请用 while not tank_full(): 控制打水停止。";
      }
    } else if (!failure && !whileStopEvidence) {
      failure = "需要用 while not tank_full(): 在每轮打水前检查水位并在满塔时停止，不能使用固定次数的重复。";
    }

    const model = {
      commands: (d?.commands || []).map((c) => ({ id: c.id, action: c.action })),
      fields: copy(d?.fields || {})
    };
    const ruleSignature = conceptSuccess
      ? { capability: "while-tank-full", stopCondition: "tank_full" }
      : {
          whileCondition: model.fields.whileCondition || "",
          whileBody: model.fields.whileBody || "",
          repeatCount: model.fields.repeatCount || "",
          hasRange: rangeEvents.length > 0
        };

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
      source: execution.source,
      events: copy(events),
      fixtureResults,
      fixturesOk,
      programModel: model,
      programVersion: E().canonical(model),
      ruleVersion: E().canonical(ruleSignature),
      practiceOnly: false,
      trace: [],
      town: {
        wellId: m.town?.wells?.[0]?.id || "W1",
        startLevel: primarySummary.startLevel,
        finalLevel: primarySummary.finalLevel,
        capacity: primarySummary.capacity,
        expectedPumps: primarySummary.expectedPumps,
        actualPumps: primarySummary.actualPumps,
        tankChecks: primarySummary.tankChecks,
        overflowed: primarySummary.overflowed,
        fixturesOk
      }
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
      fields: copy(d.fields),
      selected: d.selected,
      nextId: d.nextId
    };
  }

  function edit(m, p, { action, field, value, limitOverride } = {}) {
    const d = draft(p);
    const limit = Number.isInteger(limitOverride) && limitOverride > 0
      ? limitOverride
      : (Number.isInteger(m?.limit) && m.limit > 0 ? m.limit : LIMIT);

    if (field) {
      remember(d);
      if (field === "whileCondition") {
        d.fields.whileCondition = Object.prototype.hasOwnProperty.call(WHILE_CONDITIONS, value) ? value : "";
      } else if (field === "whileBody") {
        d.fields.whileBody = Object.prototype.hasOwnProperty.call(WHILE_BODIES, value) ? value : "";
      } else if (field === "repeatCount") {
        d.fields.repeatCount = isValidRepeatCount(value) ? Number(value) : "";
      }
      return { reset: true, notice: "" };
    }

    if (action === "select") {
      const targetId = Number(value);
      d.selected = d.selected === targetId ? null : targetId;
      return { reset: false, notice: "" };
    }

    if (action === "append-end") {
      d.selected = null;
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

    if (action === "add") {
      const normalized = normalizeAction(value);
      if (!normalized) return { reset: false, notice: "" };
      const index = d.commands.findIndex((c) => c.id === d.selected);
      if (index < 0 && d.commands.length >= limit) {
        return { reset: false, notice: `最多放 ${limit} 张指令卡。` };
      }
      remember(d);
      const item = {
        id: index >= 0 ? d.commands[index].id : d.nextId++,
        action: normalized
      };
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

    return { reset: false, notice: "" };
  }

  function feedback(m, p, attempt) {
    if (!attempt) {
      return "先选好 while 条件与循环动作，走到水塔旁后点“运行”查看主水塔与余 0 / 1 / 6 测试结果。";
    }
    if (!attempt.success) {
      return attempt.failure || "请检查是否已走到水井旁，并使用 while not tank_full(): 循环打水。";
    }
    if (p.mastered) {
      return "第 15 课已掌握！无论水塔剩 0、1 还是 6 格容量，while not tank_full(): 都能自动停在满水瞬间。";
    }
    if (m.early.independent) {
      return attempt.assisted
        ? "本图已完成，但之前看过强提示。请点“换一个等价版本”独立再打一次水塔。"
        : "独立迁移完成！全部容量验证均已通过。";
    }
    return attempt.assisted
      ? "你借助参考程序注满了水塔并全过 0/1/6 验证！点“下一步：果园迁移与容量验证”独立完成即可掌握。"
      : "太棒了！主水塔与隐藏余量（0 / 1 / 6）全部精确注满。点“下一步：果园迁移与容量验证”挑战新果园！";
  }

  function reference(m, p) {
    const d = draft(p);
    remember(d);
    const meta = m.townLessonMeta || scenario(p.phase, p.variant);
    const refCmds = meta.refCommands || [];
    d.commands = refCmds.map((action, index) => ({
      id: index + 1,
      action
    }));
    d.nextId = d.commands.length + 1;
    d.selected = null;
    d.fields = {
      whileCondition: "not_full",
      whileBody: "pump",
      repeatCount: ""
    };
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
    render: (m, p, context) => root.CodeQuestTownLesson15UI.render(m, p, context),
    builder: (m, p, context) => root.CodeQuestTownLesson15UI.builder(m, p, context),
    edit,
    feedback,
    reference
  };

  root.CodeQuestTownLesson15 = {
    LESSON_NO,
    revision,
    LIMIT,
    ACTIONS,
    SIMPLE_ACTIONS,
    WHILE_CONDITIONS,
    WHILE_BODIES,
    HIDDEN_CAPACITIES,
    scenario,
    program,
    ...adapter
  };

  root.CodeQuestStructuredLessons.supersede(LESSON_NO, adapter);
  root.CodeQuestStructuredLessons.registerVariant("2.2", LESSON_NO, adapter);
})(typeof globalThis !== "undefined" ? globalThis : window);
