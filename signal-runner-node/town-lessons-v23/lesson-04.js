// 归属工单：11 · v2.3 第 4 课（四色溪谷木桥石阶修风车 · 首次偏离调试课程适配器）
// 注册为 ?ver=2.3 变体，保持默认第 4 课路由完全不变。
(function (root) {
  "use strict";

  const LESSON_NO = 4;
  const VERSION_KEY = "2.3";
  const revision = "2.3-04.1";
  const DEFAULT_LIMIT = 16;
  const MAX_LIMIT = 40;
  const DIRS = ["N", "E", "S", "W"];
  const ALLOWED_COMMANDS = ["move", "left", "right", "collect"];

  const ACTIONS = {
    move: { label: "前进", code: "move()", kind: "move" },
    left: { label: "左转", code: "turn_left()", kind: "turn" },
    right: { label: "右转", code: "turn_right()", kind: "turn" },
    collect: { label: "拾取木材", code: "collect()", kind: "collect" }
  };

  const DIR_LABELS = { N: "北", E: "东", S: "南", W: "西" };

  const E = () => root.CodeQuestEvidence;
  const copy = (value) => E().clone(value);

  function normalizeAction(value) {
    const raw = String(value || "").trim();
    if (raw === "turn_left") return "left";
    if (raw === "turn_right") return "right";
    return ALLOWED_COMMANDS.includes(raw) ? raw : null;
  }

  function makeZones(grid, resolver) {
    const zones = {};
    grid.forEach((row, y) => {
      [...row].forEach((tile, x) => {
        if (tile === "_" || tile === " " || tile === "~") return;
        const zone = resolver(x, y, tile);
        if (zone) zones[`${x},${y}`] = zone;
      });
    });
    return zones;
  }

  function buildScenarioGuided() {
    // 8×8 四色溪谷木桥石阶风车坡（引导构造，起点朝东 E，faultStep = 8 台阶折返处转向反向）：
    // 深蓝 workshop 工具坊起点 S(1,2) -> 跨暖木 plank-bridge(3,3) 进暖沙 plaza -> 上台阶登 Height=1 绿地 farm 风车高台拾取风车零件 B(5,1)
    const grid = [
      "_##~###_",
      "##s~#Bg#",
      "#Ss~sgg#",
      "#gsssgg#",
      "###~ggg#",
      "_##~#g#_",
      "_##~###_",
      "__#~#___"
    ];
    const start = { x: 1, y: 2 };
    const target = { x: 5, y: 1 };
    const bridges = [{ at: { x: 3, y: 3 }, axis: "x" }];
    const props = [
      { kind: "plank-bridge", at: { x: 3, y: 3 }, axis: "x" },
      { kind: "windmill", at: { x: 6, y: 1 }, facing: "S", spinOnComplete: true, goalPad: target, requiredCollected: 1 },
      { kind: "farm-plot", at: { x: 6, y: 2 }, unlockAt: 1 },
      { kind: "canal", at: { x: 4, y: 1 }, axis: "x", flowing: true },
      { kind: "canal", at: { x: 4, y: 0 }, axis: "x", flowing: false },
      { kind: "house-blue", at: { x: 1, y: 1 }, facing: "S" },
      { kind: "house-blue", at: { x: 7, y: 2 }, facing: "W" },
      { kind: "crates", at: { x: 0, y: 2 } },
      { kind: "crates", at: { x: 0, y: 3 } },
      { kind: "crates", at: { x: 1, y: 4 } },
      { kind: "stall", at: { x: 2, y: 0 }, facing: "S" },
      { kind: "cannon", at: { x: 6, y: 5 }, facing: "W" },
      { kind: "target", at: { x: 4, y: 5 }, facing: "E" },
      { kind: "pines", at: { x: 1, y: 0 } },
      { kind: "pines", at: { x: 6, y: 0 } },
      { kind: "pines", at: { x: 2, y: 5 } }
    ];
    const zones = makeZones(grid, (x, y) => {
      if (x <= 2 && y >= 1 && y <= 4) return "workshop";
      if (y >= 4) return "fort";
      if (x >= 4 && !(x === 4 && (y === 2 || y === 3))) return "farm";
      return "plaza";
    });
    const correct = [
      "move", "right", "move", "left", "move", "move", "move",
      "left", "move", "move", "collect"
    ];
    const faultStep = 8;
    const faulty = correct.slice();
    faulty[faultStep - 1] = "right";
    return {
      title: "溪谷木桥石阶修风车",
      goal: "预设程序能运行，但在登上台阶后拐进了南侧空露台。先运行故障程序观察，再定位首次偏离步骤并做最小局部修复，取到风车零件让风车加速转动！",
      grid,
      start,
      startDir: "E",
      target,
      bridges,
      energy: 32,
      limit: 14,
      faultStep,
      faultKind: "stair-turn-reversal",
      faulty,
      correct,
      terrain: {
        version: "1.8",
        heights: {
          "5,1": 1, "6,1": 1,
          "5,2": 1, "6,2": 1,
          "5,3": 1, "6,3": 1,
          "5,4": 1, "6,4": 1,
          "5,5": 1
        },
        stairs: [{ from: { x: 4, y: 3 }, to: { x: 5, y: 3 } }],
        portals: [],
        switches: [],
        gates: []
      },
      town: {
        version: VERSION_KEY,
        diorama: true,
        collectibleKind: "wood",
        zones
      },
      props,
      worldLabels: [
        { at: start, text: "工具坊 · 朝东" },
        { at: { x: 3, y: 3 }, text: "溪谷木桥" },
        { at: { x: 5, y: 3 }, text: "石阶折返口" },
        { at: target, text: "风车零件" }
      ],
      hints: [
        "报错出现在最后的 collect()，但真正走偏发生在更早的台阶折返转向处。",
        "先点「运行」跑完故障程序，对照第 1 步到第 8 步，看看跨过木桥、走上台阶后面向东时应该往哪转才能去风车高台。",
        "局部提示：第 8 步是首次偏离，把第 8 步的「右转 turn_right()」替换成「左转 turn_left()」，其余步骤保持不动。"
      ]
    };
  }

  function buildScenarioVariant0() {
    // 变体 0（起点朝南 S，faultStep = 5 过南北木桥进入广场后转向反向）：
    // Height=1 工具坊下台阶 -> 南北向 plank-bridge(4,3) -> plaza 桥南转向走反进西侧 fort 空露台 -> 登东阶取风车零件 B(6,5)
    const grid = [
      "_######_",
      "##ggSg#_",
      "#gggsg#_",
      "~~~~s~~~",
      "#gggsgg#",
      "#ggsssB#",
      "###gggg#",
      "_######_"
    ];
    const start = { x: 4, y: 1 };
    const target = { x: 6, y: 5 };
    const bridges = [{ at: { x: 4, y: 3 }, axis: "z" }];
    const props = [
      { kind: "plank-bridge", at: { x: 4, y: 3 }, axis: "z" },
      { kind: "windmill", at: { x: 6, y: 4 }, facing: "S", spinOnComplete: true, goalPad: target, requiredCollected: 1 },
      { kind: "farm-plot", at: { x: 6, y: 6 }, unlockAt: 1 },
      { kind: "canal", at: { x: 7, y: 4 }, axis: "z", flowing: true },
      { kind: "canal", at: { x: 7, y: 3 }, axis: "z", flowing: true },
      { kind: "house-blue", at: { x: 5, y: 0 }, facing: "S" },
      { kind: "house-blue", at: { x: 7, y: 5 }, facing: "W" },
      { kind: "crates", at: { x: 3, y: 0 } },
      { kind: "crates", at: { x: 4, y: 0 } },
      { kind: "stall", at: { x: 1, y: 1 }, facing: "S" },
      { kind: "cannon", at: { x: 1, y: 6 }, facing: "E" },
      { kind: "target", at: { x: 2, y: 6 }, facing: "W" },
      { kind: "pines", at: { x: 1, y: 0 } },
      { kind: "pines", at: { x: 7, y: 6 } }
    ];
    const zones = makeZones(grid, (x, y) => {
      if (y <= 2 && x >= 3) return "workshop";
      if (y <= 2 && x <= 2) return "plaza";
      if (x === 4 || (x === 5 && y === 5)) return "plaza";
      if (x <= 3 && y >= 4) return "fort";
      return "farm";
    });
    const correct = [
      "move", "move", "move", "move",
      "left", "move", "move", "collect"
    ];
    const faultStep = 5;
    const faulty = correct.slice();
    faulty[faultStep - 1] = "right";
    return {
      title: "迁移 · 朝南过桥分岔调试",
      goal: "Nova 从北岸高台工具坊朝南出发！先运行故障程序观察过桥后在哪一步拐错进西侧空台，标记步数并只替换那一处。",
      grid,
      start,
      startDir: "S",
      target,
      bridges,
      energy: 32,
      limit: 12,
      faultStep,
      faultKind: "post-bridge-reversal",
      faulty,
      correct,
      terrain: {
        version: "1.8",
        heights: {
          "3,1": 1, "4,1": 1, "5,1": 1,
          "6,4": 1, "6,5": 1, "6,6": 1, "5,6": 1
        },
        stairs: [
          { from: { x: 4, y: 1 }, to: { x: 4, y: 2 } },
          { from: { x: 5, y: 5 }, to: { x: 6, y: 5 } }
        ],
        portals: [],
        switches: [],
        gates: []
      },
      town: {
        version: VERSION_KEY,
        diorama: true,
        collectibleKind: "wood",
        zones
      },
      props,
      worldLabels: [
        { at: start, text: "高台 · 朝南" },
        { at: { x: 4, y: 3 }, text: "南北木桥" },
        { at: { x: 4, y: 5 }, text: "桥南路口" },
        { at: target, text: "风车零件" }
      ],
      hints: [
        "Nova 朝南走下台阶并跨过木桥后，面向南边时，它的左手边才是东侧风车坡！",
        "前 4 步前进完全正确，直到过桥后的分岔路口转向错了方向。",
        "局部提示：标记首次偏离为第 5 步，把第 5 步的「右转 turn_right()」改成「左转 turn_left()」。"
      ]
    };
  }

  function buildScenarioVariant1() {
    // 变体 1（起点朝西 W，faultStep = 9 高台西缘折返转向反向）：
    // 东南 workshop(6,5) 朝西 -> 跨木桥(4,4) -> 登台阶(3,4)->(2,4) 上 Height=1 平台 -> 西走至(1,4)折返处误左转进南侧 fort 空台
    const grid = [
      "_###~##_",
      "#gg#~##_",
      "#Bg#~g##",
      "#gg#~gg#",
      "#ggsssg#",
      "#gg#~sS#",
      "#gg#~###",
      "_###~##_"
    ];
    const start = { x: 6, y: 5 };
    const target = { x: 1, y: 2 };
    const bridges = [{ at: { x: 4, y: 4 }, axis: "x" }];
    const props = [
      { kind: "plank-bridge", at: { x: 4, y: 4 }, axis: "x" },
      { kind: "windmill", at: { x: 2, y: 2 }, facing: "W", spinOnComplete: true, goalPad: target, requiredCollected: 1 },
      { kind: "farm-plot", at: { x: 2, y: 1 }, unlockAt: 1 },
      { kind: "canal", at: { x: 3, y: 2 }, axis: "x", flowing: true },
      { kind: "canal", at: { x: 3, y: 1 }, axis: "x", flowing: false },
      { kind: "house-blue", at: { x: 7, y: 5 }, facing: "W" },
      { kind: "house-blue", at: { x: 0, y: 2 }, facing: "E" },
      { kind: "crates", at: { x: 5, y: 6 } },
      { kind: "crates", at: { x: 6, y: 6 } },
      { kind: "crates", at: { x: 7, y: 4 } },
      { kind: "stall", at: { x: 5, y: 2 }, facing: "S" },
      { kind: "cannon", at: { x: 3, y: 6 }, facing: "N" },
      { kind: "target", at: { x: 3, y: 5 }, facing: "N" },
      { kind: "pines", at: { x: 1, y: 0 } },
      { kind: "pines", at: { x: 5, y: 1 } }
    ];
    const zones = makeZones(grid, (x, y) => {
      if (x >= 5 && y >= 4) return "workshop";
      if (x <= 3 && y >= 5) return "fort";
      if (x <= 3 && y <= 4 && !(x === 3 && y === 4)) return "farm";
      return "plaza";
    });
    const correct = [
      "move", "right", "move", "left", "move", "move", "move", "move",
      "right", "move", "move", "collect"
    ];
    const faultStep = 9;
    const faulty = correct.slice();
    faulty[faultStep - 1] = "left";
    return {
      title: "迁移 · 朝西登台折返调试",
      goal: "Nova 从东南工具坊朝西出发！先运行故障程序观察上台阶走到西侧台角后哪一步转错，标记首次偏离并做最小修复。",
      grid,
      start,
      startDir: "W",
      target,
      bridges,
      energy: 36,
      limit: 16,
      faultStep,
      faultKind: "plateau-corner-reversal",
      faulty,
      correct,
      terrain: {
        version: "1.8",
        heights: {
          "1,1": 1, "2,1": 1,
          "1,2": 1, "2,2": 1,
          "1,3": 1, "2,3": 1,
          "1,4": 1, "2,4": 1,
          "1,5": 1, "1,6": 1
        },
        stairs: [{ from: { x: 3, y: 4 }, to: { x: 2, y: 4 } }],
        portals: [],
        switches: [],
        gates: []
      },
      town: {
        version: VERSION_KEY,
        diorama: true,
        collectibleKind: "wood",
        zones
      },
      props,
      worldLabels: [
        { at: start, text: "工具坊 · 朝西" },
        { at: { x: 4, y: 4 }, text: "跨溪木桥" },
        { at: { x: 1, y: 4 }, text: "高台转角" },
        { at: target, text: "风车零件" }
      ],
      hints: [
        "跨过木桥、上台阶走到西侧高台边沿 (1, 4) 时，Nova 仍然面向西边。",
        "面向西边时，右手边是北面风车，左手边是南面空露台。",
        "局部提示：首次偏离是第 9 步，把第 9 步的「左转 turn_left()」替换成「右转 turn_right()」。"
      ]
    };
  }

  function buildScenarioVariant2() {
    // 变体 2（起点朝北 N，两级石阶 Height 0 -> 1 -> 2，faultStep = 7 登上 1 层平台后折返处转向反向）：
    // 西南 workshop(2,5) 朝北 -> 跨木桥(3,3) -> 登 1 层石阶(4,3)->(5,3) -> 误右转走去南侧 fort 空台，修好后左转登 2 层石阶(5,3)->(5,2)->B(5,1)
    const grid = [
      "_##~###_",
      "##g~#Bg#",
      "#gg~#gg#",
      "#gssssg#",
      "#gs~ggg#",
      "#gS~#g#_",
      "###~###_",
      "_##~###_"
    ];
    const start = { x: 2, y: 5 };
    const target = { x: 5, y: 1 };
    const bridges = [{ at: { x: 3, y: 3 }, axis: "x" }];
    const props = [
      { kind: "plank-bridge", at: { x: 3, y: 3 }, axis: "x" },
      { kind: "windmill", at: { x: 6, y: 1 }, facing: "S", spinOnComplete: true, goalPad: target, requiredCollected: 1 },
      { kind: "farm-plot", at: { x: 6, y: 2 }, unlockAt: 1 },
      { kind: "canal", at: { x: 4, y: 1 }, axis: "x", flowing: true },
      { kind: "canal", at: { x: 4, y: 2 }, axis: "x", flowing: true },
      { kind: "house-blue", at: { x: 1, y: 6 }, facing: "N" },
      { kind: "house-blue", at: { x: 7, y: 2 }, facing: "W" },
      { kind: "crates", at: { x: 0, y: 5 } },
      { kind: "crates", at: { x: 2, y: 6 } },
      { kind: "stall", at: { x: 1, y: 1 }, facing: "S" },
      { kind: "cannon", at: { x: 6, y: 6 }, facing: "W" },
      { kind: "target", at: { x: 4, y: 6 }, facing: "E" },
      { kind: "pines", at: { x: 2, y: 0 } },
      { kind: "pines", at: { x: 6, y: 0 } }
    ];
    const zones = makeZones(grid, (x, y) => {
      if (x <= 2 && y >= 4) return "workshop";
      if (x <= 3 && y <= 3) return "plaza";
      if (x === 4 && y === 3) return "plaza";
      if (x >= 4 && y >= 4) return "fort";
      return "farm";
    });
    const correct = [
      "move", "move", "right", "move", "move", "move",
      "left", "move", "move", "collect"
    ];
    const faultStep = 7;
    const faulty = correct.slice();
    faulty[faultStep - 1] = "right";
    return {
      title: "迁移 · 朝北两级石阶调试",
      goal: "风车坐落在 2 层山顶！Nova 从西南工具坊朝北出发，先运行故障程序观察在 1 层石阶平台哪一步转错，标记并最小修复后登顶 2 层风车台。",
      grid,
      start,
      startDir: "N",
      target,
      bridges,
      energy: 36,
      limit: 14,
      faultStep,
      faultKind: "two-tier-stair-reversal",
      faulty,
      correct,
      terrain: {
        version: "1.8",
        heights: {
          "5,3": 1, "6,3": 1,
          "5,4": 1, "6,4": 1,
          "5,5": 1,
          "5,1": 2, "6,1": 2,
          "5,2": 2, "6,2": 2
        },
        stairs: [
          { from: { x: 4, y: 3 }, to: { x: 5, y: 3 } },
          { from: { x: 5, y: 3 }, to: { x: 5, y: 2 } }
        ],
        portals: [],
        switches: [],
        gates: []
      },
      town: {
        version: VERSION_KEY,
        diorama: true,
        collectibleKind: "wood",
        zones
      },
      props,
      worldLabels: [
        { at: start, text: "工具坊 · 朝北" },
        { at: { x: 3, y: 3 }, text: "溪谷木桥" },
        { at: { x: 5, y: 3 }, text: "1层台阶平台" },
        { at: target, text: "2层风车零件" }
      ],
      hints: [
        "注意第 2 级石阶在 (5, 3) 的北面，一直往上通向 2 层风车高台。",
        "前 6 步已经顺利跨过木桥并登上 1 层平台 (5, 3)，问题出在刚登上 1 层后的转向。",
        "局部提示：标记首次偏离为第 7 步，把第 7 步的「右转 turn_right()」替换成「左转 turn_left()」。"
      ]
    };
  }

  function normalizePhaseVariant(phase, variant = 0) {
    const cleanPhase = phase === "challenge" ? "challenge" : "guided";
    const cleanVariant = cleanPhase === "challenge" ? (((Number(variant) || 0) % 3) + 3) % 3 : 0;
    return { phase: cleanPhase, variant: cleanVariant };
  }

  function scenario(phase, variant = 0) {
    const norm = normalizePhaseVariant(phase, variant);
    if (norm.phase !== "challenge") {
      return buildScenarioGuided();
    }
    if (norm.variant === 1) return buildScenarioVariant1();
    if (norm.variant === 2) return buildScenarioVariant2();
    return buildScenarioVariant0();
  }

  function authorCommands(phase, variant = 0) {
    const s = scenario(phase, variant);
    return (s.correct || []).map((action, index) => ({
      id: index + 1,
      action
    }));
  }

  function draft(p) {
    const norm = normalizePhaseVariant(p.phase, p.variant);
    const taskKey = `${norm.phase}-${norm.variant}`;
    const s = scenario(norm.phase, norm.variant);
    p.townDrafts ||= {};
    if (!p.townDrafts[taskKey] || typeof p.townDrafts[taskKey] !== "object") {
      p.townDrafts[taskKey] = {
        commands: s.faulty.map((action, index) => ({ id: index + 1, action })),
        selected: null,
        undo: null,
        nextId: s.faulty.length + 1,
        diagnosis: null
      };
    }
    const d = p.townDrafts[taskKey];
    const clean = [];
    let nextId = 1;
    for (const item of Array.isArray(d.commands) ? d.commands.slice(0, MAX_LIMIT) : []) {
      const action = normalizeAction(item?.action);
      if (!action) continue;
      const rawId = Number(item?.id);
      const id = Number.isInteger(rawId) && rawId > 0 ? rawId : nextId;
      clean.push({ id, action });
      nextId = Math.max(nextId, id + 1);
    }
    d.commands = clean;
    d.nextId = Math.max(Number(d.nextId) || 1, nextId);
    if (!d.commands.some((c) => c.id === d.selected)) d.selected = null;
    if (d.undo !== null && typeof d.undo !== "object") d.undo = null;
    const parsedDiag = d.diagnosis === "" || d.diagnosis === null || d.diagnosis === undefined
      ? null
      : Number(d.diagnosis);
    d.diagnosis = Number.isInteger(parsedDiag) && parsedDiag >= 1 && parsedDiag <= MAX_LIMIT
      ? parsedDiag
      : null;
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
            debugRuns: copy(p.debugRuns || {}),
            foundationDrafts: copy(p.foundationDrafts || {})
          }
        };
      }
      p.contentRevision = revision;
      p.phase = "guided";
      p.variant = 0;
      p.townDrafts = {};
      p.debugRuns = {};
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
    p.debugRuns ||= {};

    const norm = normalizePhaseVariant(p.phase, p.variant);
    const s = scenario(norm.phase, norm.variant);
    const independent = norm.phase === "challenge";
    const limit = Number.isInteger(options?.limitOverride) && options.limitOverride > 0
      ? options.limitOverride
      : (s.limit || DEFAULT_LIMIT);
    const earlyKey = `${revision}-${norm.phase}-${norm.variant}`;
    const windmillProp = (s.props || []).find((prop) => prop.kind === "windmill") || null;

    const m = {
      ...base,
      lessonNo: LESSON_NO,
      contentRevision: revision,
      lessonMode: "v23-town-debug",
      grid: s.grid.slice(),
      startOverride: copy(s.start),
      startDir: s.startDir,
      targetPositions: [copy(s.target)],
      required: 1,
      energy: s.energy,
      limit,
      allowed: [],
      solution: [],
      solutionFn: [],
      routeChoices: [],
      pythonStudio: null,
      functionEnabled: false,
      terrain: copy(s.terrain),
      town: copy(s.town),
      worldProps: copy(s.props),
      worldLabels: copy(s.worldLabels || []),
      debugObserved: Boolean(p.debugRuns?.[earlyKey]),
      semanticConstraints: {
        capability: "first-deviation-debug",
        faultStep: s.faultStep,
        faultyLength: s.faulty.length,
        expectedLength: s.correct.length,
        goalPad: copy(s.target),
        requiredCollected: 1,
        limit
      },
      faultDescriptor: {
        faultStep: s.faultStep,
        faulty: copy(s.faulty),
        kind: s.faultKind
      },
      townLessonMeta: {
        title: s.title,
        goalPad: copy(s.target),
        faultStep: s.faultStep,
        faulty: copy(s.faulty),
        correct: copy(s.correct),
        bridges: copy(s.bridges || []),
        windmillAt: copy(windmillProp?.at || null),
        farmPlots: copy((s.props || []).filter((prop) => prop.kind === "farm-plot").map((prop) => ({
          at: prop.at,
          unlockAt: prop.unlockAt
        }))),
        canals: copy((s.props || []).filter((prop) => prop.kind === "canal").map((prop) => ({
          at: prop.at,
          axis: prop.axis || "x",
          flowing: Boolean(prop.flowing)
        }))),
        decor: copy((s.props || []).filter((prop) => !["plank-bridge", "windmill", "farm-plot", "canal"].includes(prop.kind)).map((prop) => ({
          kind: prop.kind,
          at: prop.at
        })))
      },
      early: {
        v18: true,
        independent,
        repairing: true,
        requiresUpload: false,
        key: earlyKey,
        title: s.title,
        goal: s.goal,
        rule: "先运行预设的故障起始程序并留下观察记录，再点选「首次偏离步骤」并只替换那一处错误指令，取到风车零件后风车就会加速转动！",
        phaseLabels: ["溪谷修风车调试", "陌生沙盘调试迁移"],
        mainStarter: copy(s.faulty),
        functionStarter: [],
        faulty: copy(s.faulty),
        faultStep: s.faultStep,
        targets: [{ ...copy(s.target), label: "风车零件" }],
        prediction: { options: [] },
        hints: s.hints.slice()
      }
    };

    draft(p);
    const fp = E().fingerprint(m);
    if (fp !== p.currentFingerprint) {
      E().enter(p, m);
    } else if (p.assisted || (p.hintLevel || 0) > (p.semanticExposures?.[fp]?.hintLevel || 0)) {
      E().expose(p, m, p.hintLevel || 0, p.assisted);
    }
    p.mastered = E().stateGate(p, revision).mastered;
    return m;
  }

  function program(m, d, preview = false) {
    const commands = Array.isArray(d?.commands) ? d.commands : [];
    const limit = Number.isInteger(m?.limit) && m.limit > 0 ? m.limit : DEFAULT_LIMIT;
    if (!preview && commands.length === 0) {
      throw new Error("请先从左侧加入指令卡，或点「重跑故障方案」恢复起始程序。");
    }
    if (!preview && commands.length > limit) {
      throw new Error(`最多放 ${limit} 张指令卡。`);
    }
    const lines = [];
    const steps = [];
    commands.forEach((command, index) => {
      const action = normalizeAction(command?.action);
      const info = ACTIONS[action];
      if (!info) throw new Error(`第 ${index + 1} 条指令无法识别。`);
      lines.push(info.code);
      steps.push({
        id: `command-${command.id}`,
        commandId: command.id,
        index,
        kind: info.kind,
        action,
        label: info.label,
        code: info.code,
        line: index + 1,
        endLine: index + 1
      });
    });
    return { source: lines.join("\n"), steps };
  }

  function source(m, d) {
    return program(m, d, false).source;
  }

  async function compile(m, d, Sk = root.Sk) {
    const desc = program(m, d, false);
    const runtime = root.CodeQuestPythonRuntime.create({
      Sk,
      initialEnergy: m.energy,
      apiCallLimit: 120,
      allowedFunctions: new Set(["move", "turn_left", "turn_right", "collect"]),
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
      const res = await runtime.compile(desc.source);
      execution = {
        source: desc.source,
        events: res.events,
        finalState: res.finalState,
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

    execution.events = (execution.events || []).map((event) => {
      const step = desc.steps.find((s) => event.line >= s.line && event.line <= s.endLine) || null;
      return {
        ...event,
        programStep: step?.id || null,
        stepLabel: step?.label || ""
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
      collectedKeys: Array.isArray(s.collectedKeys) ? s.collectedKeys.slice() : [],
      ticks: s.ticks
    };
  }

  function isMinimalLocalFix(actions, faulty, faultStep) {
    const faultIndex = faultStep - 1;
    if (!Array.isArray(actions) || !Array.isArray(faulty) || actions.length !== faulty.length) {
      return false;
    }
    if (faultIndex < 0 || faultIndex >= faulty.length) return false;
    const diffIndices = [];
    for (let i = 0; i < faulty.length; i += 1) {
      if (actions[i] !== faulty[i]) diffIndices.push(i);
    }
    return diffIndices.length === 1 && diffIndices[0] === faultIndex;
  }

  function assess(m, d, execution, assisted = false) {
    const rawEvents = execution?.events || [];
    const events = rawEvents.map((event) => ({ ...event, state: compactState(event.state) }));
    const finalState = execution?.finalState || {};
    const collectedKeys = Array.isArray(finalState.collectedKeys) ? finalState.collectedKeys : [];
    const targets = m.targetPositions || [];
    const goalPad = m.townLessonMeta?.goalPad || m.semanticConstraints?.goalPad || targets[0];

    const collectedAll = targets.length > 0
      && collectedKeys.length >= Number(m.required || targets.length)
      && targets.every((pt) => collectedKeys.includes(`${pt.x},${pt.y}`));
    const atGoal = Boolean(
      goalPad
      && Number.isFinite(Number(finalState.x))
      && Number.isFinite(Number(finalState.y))
      && Number(finalState.x) === Number(goalPad.x)
      && Number(finalState.y) === Number(goalPad.y)
    );
    const worldSuccess = !execution?.error && collectedAll && atGoal;

    const actions = (d?.commands || []).map((c) => normalizeAction(c?.action));
    const meta = m.townLessonMeta || {};
    const faulty = Array.isArray(meta.faulty) ? meta.faulty : [];
    const faultStep = Number(meta.faultStep || m.semanticConstraints?.faultStep || 1);
    const isFaulty = actions.length === faulty.length && actions.every((a, i) => a === faulty[i]);

    const observed = Boolean(m.debugObserved);
    const rawDiag = d?.diagnosis;
    const diagnosis = rawDiag === "" || rawDiag === null || rawDiag === undefined
      ? null
      : (Number.isInteger(Number(rawDiag)) ? Number(rawDiag) : null);
    const diagnosisCorrect = diagnosis === faultStep;
    const fixed = Boolean(worldSuccess && isMinimalLocalFix(actions, faulty, faultStep));
    const conceptSuccess = Boolean(observed && diagnosisCorrect && fixed);

    const failEvent = [...events].reverse().find(
      (e) => e.failure || e.failureKind || e.type === "collision-fail" || e.type === "fall" || e.type === "action-fail"
    );
    const errorCode = failEvent?.failureKind || failEvent?.failure || (failEvent?.type === "collision-fail" ? "collision-fail" : "");

    let failure = execution?.error || "";
    if (!failure && !collectedAll) {
      failure = "还没有在风车高台拾取风车零件（木材），风车还无法加速转动。";
    } else if (!failure && !atGoal) {
      failure = "风车零件已经拾取，但后面的多余步骤让 Nova 离开了风车高台。";
    } else if (!failure && !observed) {
      failure = "还没有先运行预设的故障程序留下排查证据！请点「重跑故障方案」运行一次，再定位首次偏离步骤并修复。";
    } else if (!failure && !diagnosisCorrect) {
      failure = diagnosis
        ? `你标记的第 ${diagnosis} 步不是首次偏离步骤，请从第 1 步开始对照轨迹找出最早拐偏的一步。`
        : "请先在排查面板点选「首次偏离是第几步」，再验证最小修复。";
    } else if (!failure && !fixed) {
      failure = `风车零件拿到了，但没有在第 ${faultStep} 步做最小局部修复（只替换首次偏离的那 1 条指令即可）。`;
    }

    const model = {
      commands: copy(actions.map((action) => ({ action }))),
      diagnosis
    };
    const windmillFast = Boolean(worldSuccess);
    const bloomedPlots = collectedKeys.length >= 1 ? 1 : 0;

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
      isFaulty,
      observed,
      diagnosis,
      faultStep,
      diagnosisCorrect,
      fixed,
      windmillFast,
      bloomedPlots,
      debugEvidence: {
        isFaulty,
        observed,
        diagnosis,
        faultStep,
        diagnosisCorrect,
        fixed,
        collectedCount: collectedKeys.length,
        atGoal,
        windmillFast,
        bloomedPlots
      },
      source: execution?.source || "",
      events: copy(events),
      program: [],
      routeProgram: [],
      path: [],
      trace: [],
      programModel: model,
      programVersion: E().canonical(model),
      ruleVersion: E().canonical({
        capability: "first-deviation-debug",
        requireObservation: true,
        requireMinimalFix: true
      }),
      practiceOnly: false,
      targetOrderCorrect: true,
      predictionCorrect: true
    };
  }

  function record(p, attempt) {
    p.attempts = [...(p.attempts || []), copy(attempt)].slice(-12);
    if (attempt.isFaulty && !attempt.worldSuccess) {
      p.debugRuns = { ...(p.debugRuns || {}), [attempt.challengeKey]: true };
    }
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
      selected: d.selected,
      nextId: d.nextId,
      diagnosis: d.diagnosis
    };
  }

  function edit(m, p, { action, field, value, limitOverride } = {}) {
    const d = draft(p);
    const limit = Number.isInteger(limitOverride) && limitOverride > 0
      ? limitOverride
      : (Number.isInteger(m?.limit) && m.limit > 0 ? m.limit : DEFAULT_LIMIT);

    if (action === "diagnosis" || field === "diagnosis") {
      const step = Number(value);
      if (Number.isInteger(step) && step >= 1 && step <= MAX_LIMIT) {
        d.diagnosis = step;
        return { reset: false, notice: `已标记第 ${step} 步为首次偏离步骤。` };
      }
      return { reset: false, notice: "" };
    }

    if (action === "faulty") {
      remember(d);
      const norm = normalizePhaseVariant(p.phase, p.variant);
      const s = scenario(norm.phase, norm.variant);
      d.commands = s.faulty.map((act, index) => ({ id: index + 1, action: act }));
      d.nextId = d.commands.length + 1;
      d.selected = null;
      d.diagnosis = null;
      return { reset: true, notice: "已重新加载起始故障程序，请先运行一次观察首次偏离。" };
    }

    if (action === "select") {
      const id = Number(value);
      d.selected = d.selected === id ? null : id;
      return { reset: false, notice: "" };
    }
    if (action === "append-end") {
      d.selected = null;
      return { reset: false, notice: "" };
    }
    if (action === "undo") {
      if (d.undo) {
        d.commands = copy(d.undo.commands || []);
        d.selected = d.undo.selected ?? null;
        d.nextId = Number(d.undo.nextId) || d.nextId;
        d.diagnosis = d.undo.diagnosis ?? null;
        d.undo = null;
      } else if (d.commands.length) {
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
      const command = { id: index >= 0 ? d.commands[index].id : d.nextId++, action: normalized };
      if (index >= 0) d.commands.splice(index, 1, command);
      else d.commands.push(command);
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
      return "先点击「运行」跑一遍预设故障程序，观察 Nova 在哪一步开始拐进错路，再点选首次偏离步骤并只替换那一处。";
    }
    if (attempt.isFaulty && !attempt.worldSuccess) {
      return "已留下故障程序运行证据！虽然报错发生在最后，但请从第 1 步开始核对拐偏的位置，点选首次偏离步骤号后再做最小替换。";
    }
    if (!attempt.success) {
      if (/台阶/.test(attempt.failure || "")) {
        return "高台与地面之间必须沿相连台阶上下，不能直接横穿悬崖；请对照台阶位置和转向方向。";
      }
      if (attempt.errorCode === "empty-collect") {
        return "这里没有风车零件！往回看前面哪一次左转/右转把 Nova 带进了空露台。";
      }
      if (["terrain", "collision-fail", "wall", "side-edge"].includes(attempt.errorCode)) {
        return "Nova 撞上了障碍、悬崖或溪水，请检查偏离步骤号并把误转向替换为正确方向。";
      }
      return attempt.failure || "请确认先跑故障程序、选中正确偏离步数并只修改那一处错误指令。";
    }
    if (p.mastered) {
      return "本课已掌握！你已能在不同四色溪谷地形与朝向下独立定位首次偏离并最小修复，让风车欢快加速转动！";
    }
    if (m.early?.independent) {
      return attempt.assisted || p.assisted
        ? "借助参考程序完成了本图，点「换一个等价版本」独立排查并最小修复即可掌握。"
        : "迁移排查完成！花田开花、风车也加速转起来了。";
    }
    return attempt.assisted
      ? "风车修好了，但本图用过参考提示；点「下一步：陌生沙盘调试迁移」独立完成即可掌握。"
      : "风车加速转起来、花田也开出花朵了！接着进入「陌生沙盘调试迁移」挑战新溪谷！";
  }

  function reference(m, p) {
    const d = draft(p);
    const norm = normalizePhaseVariant(p.phase, p.variant);
    const s = scenario(norm.phase, norm.variant);
    d.commands = s.correct.map((action, index) => ({ id: index + 1, action }));
    d.nextId = d.commands.length + 1;
    d.selected = null;
    d.undo = null;
    d.diagnosis = s.faultStep;
    E().expose(p, m, 3, true);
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
    render: (m, p, context) => root.CodeQuestTownV23Lesson04UI.render(m, p, context),
    builder: (m, p, context) => root.CodeQuestTownV23Lesson04UI.builder(m, p, context),
    edit,
    feedback,
    reference
  };

  root.CodeQuestTownV23Lesson04 = {
    LESSON_NO,
    VERSION_KEY,
    revision,
    DEFAULT_LIMIT,
    MAX_LIMIT,
    ALLOWED_COMMANDS,
    ACTIONS,
    DIR_LABELS,
    scenario,
    authorCommands,
    program,
    describeProgram: program,
    ...adapter
  };

  root.CodeQuestStructuredLessons.registerVariant(VERSION_KEY, LESSON_NO, adapter);
})(typeof globalThis !== "undefined" ? globalThis : window);
