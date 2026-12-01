// 归属工单：12 · v2.3 第 5 课课程适配器（海港铁匠靶场·领弹登炮台按坐标清泡泡）
(function (root) {
  "use strict";

  const REVISION = "2.3-05.1";
  const LESSON_NO = 5;
  const WIDTH = 9;
  const HEIGHT = 8;
  const LIMIT = 22;
  const SUPPLY_ID = "S1";
  const CANNON_ID = "C1";
  const CANNON_RANGE = 10;
  const CANNON_AMMO = 6;
  const ALLOWED = ["move", "left", "right", "supply", "aim", "fire"];
  const RUNTIME_ALLOWED = new Set(["move", "turn_left", "turn_right", "activate_supply", "aim", "fire"]);

  const LABELS = {
    move: "前进",
    left: "左转",
    right: "右转",
    supply: "领炮弹",
    aim: "瞄准坐标",
    fire: "开炮"
  };

  const CARD_SUBTITLES = {
    move: "move()",
    left: "turn_left()",
    right: "turn_right()",
    supply: "去铁匠台领炮弹 activate_supply()",
    aim: "aim(x, y)",
    fire: "fire()"
  };

  const ACTION_ALIASES = {
    move: "move",
    left: "left",
    turn_left: "left",
    right: "right",
    turn_right: "right",
    supply: "supply",
    activate_supply: "supply",
    aim: "aim",
    fire: "fire"
  };

  function copy(value) {
    return value === undefined ? undefined : JSON.parse(JSON.stringify(value));
  }

  function E() {
    return root.CodeQuestEvidence || null;
  }

  function ruleVersion() {
    const spec = {
      capability: "coordinates-cannon-target",
      requireSupplyId: SUPPLY_ID,
      requireAdjacentCannon: true,
      requirePopped: 3
    };
    return E() && typeof E().canonical === "function" ? E().canonical(spec) : JSON.stringify(spec);
  }

  function buildZoneMap(rects) {
    const zones = {};
    for (let y = 0; y < HEIGHT; y += 1) {
      for (let x = 0; x < WIDTH; x += 1) {
        const match = rects.find((r) => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h);
        if (match) zones[`${x},${y}`] = match.id;
      }
    }
    return zones;
  }

  function stepCmd(item, id) {
    if (typeof item === "string") return { id, action: item };
    return { id, action: item.action, x: item.x, y: item.y };
  }

  function makeScenario(key, mode, variant, cfg) {
    const zones = buildZoneMap(cfg.zoneRects);
    const balloons = cfg.balloons.map((b) => ({
      id: b.id,
      stationary: true,
      path: [{ x: b.x, y: b.y }],
      spawnTick: 0
    }));
    const cannon = {
      id: CANNON_ID,
      at: copy(cfg.cannon.at),
      facing: cfg.cannon.facing,
      range: CANNON_RANGE,
      ammo: CANNON_AMMO,
      aim: null
    };
    const town = {
      diorama: true,
      zones,
      requireSupplyId: SUPPLY_ID,
      cannons: [cannon],
      balloons
    };
    const terrain = {
      version: "1.8",
      heights: copy(cfg.heights),
      stairs: copy(cfg.stairs),
      supplies: [{ id: SUPPLY_ID, at: copy(cfg.supplyAt), amount: CANNON_AMMO }]
    };
    const props = [
      { kind: "blacksmith", at: copy(cfg.blacksmithAt) },
      { kind: "plank-bridge", at: copy(cfg.bridge.at), axis: cfg.bridge.axis },
      { kind: "bakery", at: copy(cfg.bakeryAt) },
      { kind: "stall", at: copy(cfg.stallAt) },
      { kind: "windmill", at: copy(cfg.windmillAt), spinOnComplete: true },
      ...cfg.farmPlots.map((pt) => ({ kind: "farm-plot", at: copy(pt) }))
    ];
    const townLessonMeta = {
      scenarioKey: key,
      variantName: cfg.variantName,
      zoneRects: copy(cfg.zoneRects),
      blacksmithAt: copy(cfg.blacksmithAt),
      supplyAt: copy(cfg.supplyAt),
      bridge: copy(cfg.bridge),
      stairs: copy(cfg.stairs),
      bakeryAt: copy(cfg.bakeryAt),
      stallAt: copy(cfg.stallAt),
      windmillAt: copy(cfg.windmillAt),
      farmPlots: copy(cfg.farmPlots)
    };
    return {
      key,
      mode,
      variant,
      title: cfg.title,
      badge: cfg.badge,
      goal: cfg.goal,
      rule: "先读横坐标 x（顶部列号 0..8），再读纵坐标 y（左侧行号 0..7）；写出 aim(x, y) 前别把 (x, y) 写反成 (y, x)！",
      hints: cfg.hints.slice(),
      start: copy(cfg.start),
      startDir: cfg.startDir,
      grid: cfg.grid.slice(),
      terrain,
      town,
      props,
      townLessonMeta,
      referenceSolution: cfg.solution.map((item, idx) => stepCmd(item, idx + 1))
    };
  }

  const GUIDED_SCENARIO = makeScenario("v23-05-guided", "guided", 0, {
    variantName: "引导靶场 · 西港铁匠铺出发",
    title: "海港铁匠靶场 · 按坐标清泡泡",
    badge: "引导靶场",
    goal: "先到冒烟铁匠铺旁的补给台运行 activate_supply() 领炮弹，再过木桥、爬台阶站到炮台 C1 紧邻格，瞄准并击破 3 只静止泡泡怪。",
    zoneRects: [
      { id: "workshop", x: 0, y: 0, w: 4, h: 4 },
      { id: "fort", x: 4, y: 0, w: 5, h: 4 },
      { id: "plaza", x: 0, y: 4, w: 4, h: 4 },
      { id: "farm", x: 4, y: 4, w: 5, h: 4 }
    ],
    start: { x: 1, y: 1 },
    startDir: "E",
    grid: [
      "#ggg~gggg",
      "gSgssgggg",
      "gggg~gggg",
      "ggg~~gggg",
      "ggggggggg",
      "g#ggggggg",
      "gggggggg#",
      "g#ggggggg"
    ],
    blacksmithAt: { x: 0, y: 0 },
    supplyAt: { x: 2, y: 1 },
    bridge: { at: { x: 4, y: 1 }, axis: "x" },
    heights: {
      "6,0": 1, "7,0": 1, "8,0": 1,
      "6,1": 1, "7,1": 1, "8,1": 1,
      "6,2": 1, "7,2": 1, "8,2": 1
    },
    stairs: [{ from: { x: 5, y: 1 }, to: { x: 6, y: 1 } }],
    cannon: { at: { x: 7, y: 1 }, facing: "S" },
    bakeryAt: { x: 1, y: 5 },
    stallAt: { x: 1, y: 7 },
    windmillAt: { x: 8, y: 6 },
    farmPlots: [{ x: 7, y: 5 }, { x: 6, y: 6 }],
    balloons: [
      { id: "B1", x: 2, y: 5 },
      { id: "B2", x: 3, y: 6 },
      { id: "B3", x: 6, y: 4 }
    ],
    solution: [
      "move", "supply", "move", "move", "move", "move",
      { action: "aim", x: 2, y: 5 }, "fire",
      { action: "aim", x: 3, y: 6 }, "fire",
      { action: "aim", x: 6, y: 4 }, "fire"
    ],
    hints: [
      "步骤顺序：先向东走 1 格到 (2, 1) 用 activate_supply() 领炮弹，再过 (4, 1) 木桥并上 (5,1)->(6,1) 台阶站到 C1 旁。",
      "读坐标口诀：先看泡泡怪正上方列号 x，再看正左方行号 y，填进 aim(x, y) 后紧跟 fire()。",
      "本图 3 只泡泡怪分别在 (2, 5)、(3, 6)、(6, 4)；站在 (6, 1) 后依次执行 aim/fire 即可全清。"
    ]
  });

  const CHALLENGE_SCENARIOS = [
    makeScenario("v23-05-challenge-0", "challenge", 0, {
      variantName: "变体 A · 东南铁匠铺 -> 西南炮台",
      title: "海港铁匠靶场 · 独立迁移 A",
      badge: "变体 A",
      goal: "在东南工坊先到铁匠台 S1 领炮弹，向西过木桥并上台阶登上西南炮台 C1 紧邻格，按精确坐标击破北岸 3 只静止泡泡怪。",
      zoneRects: [
        { id: "plaza", x: 0, y: 0, w: 5, h: 4 },
        { id: "farm", x: 5, y: 0, w: 4, h: 4 },
        { id: "fort", x: 0, y: 4, w: 4, h: 4 },
        { id: "workshop", x: 4, y: 4, w: 5, h: 4 }
      ],
      start: { x: 7, y: 7 },
      startDir: "N",
      grid: [
        "ggggggggg",
        "g#ggggg#g",
        "ggg#ggggg",
        "ggggggggg",
        "gggg~gggg",
        "gggg~gggg",
        "ggggsggg#",
        "gggg~ggSg"
      ],
      blacksmithAt: { x: 8, y: 6 },
      supplyAt: { x: 7, y: 6 },
      bridge: { at: { x: 4, y: 6 }, axis: "x" },
      heights: {
        "0,5": 1, "1,5": 1, "2,5": 1,
        "0,6": 1, "1,6": 1, "2,6": 1,
        "0,7": 1, "1,7": 1, "2,7": 1
      },
      stairs: [{ from: { x: 3, y: 6 }, to: { x: 2, y: 6 } }],
      cannon: { at: { x: 1, y: 6 }, facing: "N" },
      bakeryAt: { x: 1, y: 1 },
      stallAt: { x: 3, y: 2 },
      windmillAt: { x: 7, y: 1 },
      farmPlots: [{ x: 6, y: 1 }, { x: 6, y: 2 }],
      balloons: [
        { id: "B1", x: 2, y: 1 },
        { id: "B2", x: 4, y: 2 },
        { id: "B3", x: 5, y: 3 }
      ],
      solution: [
        "move", "supply", "left", "move", "move", "move", "move", "move",
        { action: "aim", x: 2, y: 1 }, "fire",
        { action: "aim", x: 4, y: 2 }, "fire",
        { action: "aim", x: 5, y: 3 }, "fire"
      ],
      hints: [
        "从 (7, 7) 朝北走 1 格到 (7, 6) 领炮弹，再左转朝西穿过 (4, 6) 木桥并上台阶停在 (2, 6)。",
        "确认炮弹坐标先列后行：B1/B2/B3 的横坐标分别是 2、4、5，纵坐标分别是 1、2、3。",
        "参考顺序：move, supply, left, move×5 站到 (2, 6)，再依次 aim(2,1)/fire、aim(4,2)/fire、aim(5,3)/fire。"
      ]
    }),
    makeScenario("v23-05-challenge-1", "challenge", 1, {
      variantName: "变体 B · 东北工坊 -> 南桥东南炮台",
      title: "海港铁匠靶场 · 独立迁移 B",
      badge: "变体 B",
      goal: "在东北铁匠铺旁领炮弹，向南走过跨海木桥并登上海湾南堡 C1 旁高台，击破西岸广场与农场上空的 3 只泡泡怪。",
      zoneRects: [
        { id: "farm", x: 0, y: 0, w: 4, h: 4 },
        { id: "workshop", x: 4, y: 0, w: 5, h: 4 },
        { id: "plaza", x: 0, y: 4, w: 5, h: 4 },
        { id: "fort", x: 5, y: 4, w: 4, h: 4 }
      ],
      start: { x: 7, y: 1 },
      startDir: "W",
      grid: [
        "ggggg#ggg",
        "g#gggggSg",
        "ggggggggg",
        "gggg~~s~~",
        "ggggggggg",
        "ggg#ggggg",
        "g#ggggggg",
        "ggggggggg"
      ],
      blacksmithAt: { x: 5, y: 0 },
      supplyAt: { x: 6, y: 1 },
      bridge: { at: { x: 6, y: 3 }, axis: "z" },
      heights: {
        "6,5": 1, "7,5": 1, "8,5": 1,
        "6,6": 1, "7,6": 1, "8,6": 1,
        "6,7": 1, "7,7": 1, "8,7": 1
      },
      stairs: [{ from: { x: 6, y: 4 }, to: { x: 6, y: 5 } }],
      cannon: { at: { x: 7, y: 6 }, facing: "W" },
      windmillAt: { x: 1, y: 1 },
      farmPlots: [{ x: 1, y: 2 }, { x: 2, y: 2 }],
      stallAt: { x: 3, y: 5 },
      bakeryAt: { x: 1, y: 6 },
      balloons: [
        { id: "B1", x: 3, y: 2 },
        { id: "B2", x: 1, y: 5 },
        { id: "B3", x: 2, y: 5 }
      ],
      solution: [
        "move", "supply", "left", "move", "move", "move", "move", "move",
        { action: "aim", x: 3, y: 2 }, "fire",
        { action: "aim", x: 1, y: 5 }, "fire",
        { action: "aim", x: 2, y: 5 }, "fire"
      ],
      hints: [
        "从 (7, 1) 朝西走 1 格到 (6, 1) 领炮弹，再左转朝南过 (6, 3) 纵桥、上 (6,4)->(6,5) 台阶走到 (6, 6)。",
        "观察西侧目标：农场 1 只、广场 2 只，不要把列号 x 和行号 y 互换！",
        "站在 (6, 6) 紧邻 C1(7, 6) 后，依次瞄准 (3, 2)、(1, 5)、(2, 5) 并开炮。"
      ]
    }),
    makeScenario("v23-05-challenge-2", "challenge", 2, {
      variantName: "变体 C · 西南工坊 -> 北桥西北炮台",
      title: "海港铁匠靶场 · 独立迁移 C",
      badge: "变体 C",
      goal: "先到西南铁匠铺旁领炮弹，绕过工坊向北过桥并攀上西北角高台炮位 C1 旁，按精确坐标清除东侧 3 只静止泡泡怪。",
      zoneRects: [
        { id: "fort", x: 0, y: 0, w: 4, h: 4 },
        { id: "plaza", x: 4, y: 0, w: 5, h: 4 },
        { id: "workshop", x: 0, y: 4, w: 4, h: 4 },
        { id: "farm", x: 4, y: 4, w: 5, h: 4 }
      ],
      start: { x: 2, y: 5 },
      startDir: "S",
      grid: [
        "ggggggggg",
        "gggggg#gg",
        "gggggggg#",
        "~s~~~gggg",
        "ggggggggg",
        "ggSgggggg",
        "ggggggg#g",
        "g#ggggggg"
      ],
      blacksmithAt: { x: 1, y: 7 },
      supplyAt: { x: 2, y: 6 },
      bridge: { at: { x: 1, y: 3 }, axis: "z" },
      heights: {
        "0,0": 1, "1,0": 1, "2,0": 1,
        "0,1": 1, "1,1": 1, "2,1": 1
      },
      stairs: [{ from: { x: 1, y: 2 }, to: { x: 1, y: 1 } }],
      cannon: { at: { x: 1, y: 0 }, facing: "E" },
      bakeryAt: { x: 6, y: 1 },
      stallAt: { x: 8, y: 2 },
      windmillAt: { x: 7, y: 6 },
      farmPlots: [{ x: 6, y: 5 }, { x: 6, y: 6 }],
      balloons: [
        { id: "B1", x: 5, y: 1 },
        { id: "B2", x: 7, y: 2 },
        { id: "B3", x: 5, y: 4 }
      ],
      solution: [
        "move", "supply", "right", "move", "right", "move", "move", "move", "move", "move",
        { action: "aim", x: 5, y: 1 }, "fire",
        { action: "aim", x: 7, y: 2 }, "fire",
        { action: "aim", x: 5, y: 4 }, "fire"
      ],
      hints: [
        "先朝南走 1 格到 (2, 6) 领炮弹，再右转朝西到 (1, 6)、右转朝北直走 5 格过 (1, 3) 桥并登台阶至 (1, 1)。",
        "东岸广场与农场共停着 3 只泡泡怪；看准顶部 x 刻度与左侧 y 刻度，别把 (x, y) 写反。",
        "到达 (1, 1) 紧邻 C1(1, 0) 后，依次执行 aim(5, 1)/fire、aim(7, 2)/fire、aim(5, 4)/fire。"
      ]
    })
  ];

  function scenarioFor(mode, variant) {
    if (mode === "challenge") {
      const idx = ((Number(variant) || 0) % CHALLENGE_SCENARIOS.length + CHALLENGE_SCENARIOS.length) % CHALLENGE_SCENARIOS.length;
      return CHALLENGE_SCENARIOS[idx];
    }
    return GUIDED_SCENARIO;
  }

  function scenarioKeyForProfile(p) {
    const mode = p && p.phase === "challenge" ? "challenge" : "guided";
    return scenarioFor(mode, p && p.variant).key;
  }

  function normalizeCoord(raw, max) {
    if (raw === "" || raw === null || raw === undefined) return "";
    const n = Number(raw);
    return Number.isInteger(n) && n >= 0 && n < max ? n : "";
  }

  function normalizeCommand(item, fallbackId) {
    const id = Number(item && item.id) || fallbackId;
    const rawAction = ACTION_ALIASES[item && item.action] || "move";
    const action = ALLOWED.includes(rawAction) ? rawAction : "move";
    if (action === "aim") {
      return {
        id,
        action: "aim",
        x: normalizeCoord(item && item.x, WIDTH),
        y: normalizeCoord(item && item.y, HEIGHT)
      };
    }
    return { id, action };
  }

  function draft(p, m) {
    const key = m && m.early ? m.early.key : scenarioKeyForProfile(p);
    if (!p || typeof p !== "object") {
      return { commands: [], selected: null, undo: [], nextId: 1 };
    }
    if (!p.townDrafts || typeof p.townDrafts !== "object") p.townDrafts = {};
    const existing = p.townDrafts[key];
    if (existing && Array.isArray(existing.commands)) {
      let maxId = 0;
      existing.commands = existing.commands.map((cmd, idx) => {
        const norm = normalizeCommand(cmd, idx + 1);
        if (norm.id > maxId) maxId = norm.id;
        return norm;
      });
      if (!Array.isArray(existing.undo)) existing.undo = [];
      existing.nextId = Math.max(Number(existing.nextId) || 1, maxId + 1);
      if (existing.selected !== null && !existing.commands.some((c) => c.id === existing.selected)) {
        existing.selected = null;
      }
      return existing;
    }
    const created = { commands: [], selected: null, undo: [], nextId: 1 };
    p.townDrafts[key] = created;
    return created;
  }

  function saveDraft(p, m, d) {
    if (!p || typeof p !== "object") return;
    if (!p.townDrafts || typeof p.townDrafts !== "object") p.townDrafts = {};
    const key = m && m.early ? m.early.key : scenarioKeyForProfile(p);
    p.townDrafts[key] = d;
  }

  function formatStepCode(cmd) {
    if (cmd.action === "move") return "move()";
    if (cmd.action === "left") return "turn_left()";
    if (cmd.action === "right") return "turn_right()";
    if (cmd.action === "supply") return "activate_supply()";
    if (cmd.action === "fire") return "fire()";
    if (cmd.action === "aim") {
      const xs = cmd.x === "" || cmd.x === undefined || cmd.x === null ? "?" : String(cmd.x);
      const ys = cmd.y === "" || cmd.y === undefined || cmd.y === null ? "?" : String(cmd.y);
      return `aim(${xs}, ${ys})`;
    }
    return "move()";
  }

  function hasCompleteCoords(cmd) {
    return (
      cmd &&
      cmd.action === "aim" &&
      Number.isInteger(cmd.x) && cmd.x >= 0 && cmd.x < WIDTH &&
      Number.isInteger(cmd.y) && cmd.y >= 0 && cmd.y < HEIGHT
    );
  }

  function describeProgram(m, d, preview = false) {
    const commands = Array.isArray(d && d.commands) ? d.commands.map((c, idx) => normalizeCommand(c, idx + 1)) : [];
    const errors = [];
    if (!commands.length) {
      errors.push("主程序还没有放指令卡片，请先从右侧指令区添加积木。");
      if (!preview) throw new Error(errors[0]);
      return { commands, steps: [], lines: [], errors, source: "# 请从右侧指令区添加积木卡片" };
    }
    const steps = [];
    const lines = [];
    commands.forEach((cmd, idx) => {
      if (cmd.action === "aim" && !hasCompleteCoords(cmd)) {
        errors.push(`第 ${idx + 1} 张瞄准卡片 aim() 还没选好 x、y 整数坐标。`);
      }
      const code = formatStepCode(cmd);
      lines.push(code);
      steps.push({
        id: `command-${cmd.id}`,
        commandId: cmd.id,
        action: cmd.action,
        code,
        x: cmd.x,
        y: cmd.y,
        line: idx + 1
      });
    });
    if (!preview && errors.length) {
      throw new Error(errors[0]);
    }
    return {
      commands,
      steps,
      lines,
      errors,
      source: lines.join("\n")
    };
  }

  function source(m, d) {
    return describeProgram(m, d, false).source;
  }

  function reconcile(p) {
    if (!p || typeof p !== "object") return p;
    p.contentRevision = REVISION;
    if (E() && typeof E().stateGate === "function") {
      const gate = E().stateGate(p, REVISION);
      p.guidedComplete = Boolean(gate.guided);
      p.guidedDone = Boolean(gate.guided);
      p.mastered = Boolean(gate.mastered);
      p.completed = Boolean(gate.guided || gate.mastered);
    }
    return p;
  }

  function mission(base, p, options = {}) {
    reconcile(p);
    const mode = options.mode || (p && p.phase === "challenge" ? "challenge" : "guided");
    const variant = mode === "challenge"
      ? (((Number(options.variant ?? p?.variant) || 0) % CHALLENGE_SCENARIOS.length + CHALLENGE_SCENARIOS.length) % CHALLENGE_SCENARIOS.length)
      : 0;
    const s = scenarioFor(mode, variant);
    const limit = Number.isInteger(options.limitOverride) ? options.limitOverride : LIMIT;
    const early = {
      v18: true,
      independent: mode === "challenge",
      repairing: false,
      key: s.key,
      mode: s.mode,
      variant: s.variant,
      title: s.title,
      badge: s.badge,
      phaseLabels: ["引导靶场", "独立迁移"],
      goal: s.goal,
      rule: s.rule,
      hints: s.hints.slice(),
      mainStarter: [],
      requiresUpload: false
    };
    const out = {
      ...(base && typeof base === "object" ? copy(base) : {}),
      id: (base && base.id) || "course-05",
      lessonNo: LESSON_NO,
      revision: REVISION,
      contentArchives: true,
      variant,
      variantCount: CHALLENGE_SCENARIOS.length,
      start: copy(s.start),
      startOverride: copy(s.start),
      startDir: s.startDir,
      grid: s.grid.slice(),
      terrain: copy(s.terrain),
      town: copy(s.town),
      worldProps: copy(s.props),
      townLessonMeta: copy(s.townLessonMeta),
      required: 0,
      targetPositions: [],
      energy: 28,
      minEnergy: 0,
      limit,
      allowed: ALLOWED.slice(),
      solution: copy(s.referenceSolution),
      early,
      semanticConstraints: {
        limit,
        allowed: ALLOWED.slice(),
        requireSupplyId: SUPPLY_ID,
        requireAdjacentCannon: true,
        requirePopped: 3
      }
    };
    const fp = E() && typeof E().fingerprint === "function" ? E().fingerprint(out) : `${REVISION}:${s.key}`;
    out.fingerprint = fp;
    if (E() && typeof E().enter === "function" && p) {
      E().enter(p, out);
      out.exposedBefore = Boolean(p.assisted);
    } else {
      out.exposedBefore = Boolean(p && p.assisted);
    }
    out.learningEvidence = {
      fingerprint: fp,
      mode: s.mode,
      variant,
      exposedBefore: out.exposedBefore
    };
    return out;
  }

  function findClosestCannon(state) {
    const cannons = state && state.town && Array.isArray(state.town.cannons) ? state.town.cannons : [];
    let best = null;
    let bestDist = Infinity;
    for (const c of cannons) {
      if (!c || !c.at) continue;
      const dist = Math.abs(c.at.x - state.x) + Math.abs(c.at.y - state.y);
      if (dist < bestDist) {
        bestDist = dist;
        best = c;
      }
    }
    return { cannon: best, dist: bestDist };
  }

  function formatRuntimeError(err) {
    if (root.CodeQuestPythonRuntime && typeof root.CodeQuestPythonRuntime.friendlyErrorMessage === "function") {
      return root.CodeQuestPythonRuntime.friendlyErrorMessage(err);
    }
    return String((err && err.message) || err || "运行失败");
  }

  async function compile(m, d, Sk = root.Sk) {
    let desc;
    try {
      desc = describeProgram(m, d, false);
    } catch (validationErr) {
      return {
        steps: 0,
        energy: Number(m.energy || 28),
        collected: 0,
        uploaded: false,
        error: validationErr.message || String(validationErr),
        errorCode: "incomplete-program",
        events: [],
        trace: [],
        finalState: null,
        town: copy(m.town)
      };
    }

    const runtime = root.CodeQuestPythonRuntime.create({
      Sk,
      initialEnergy: Number(m.energy || 28),
      apiCallLimit: 120,
      allowedFunctions: RUNTIME_ALLOWED,
      town: m.town,
      world: {
        grid: m.grid,
        start: m.startOverride || m.start,
        startDir: m.startDir,
        required: m.required || 0,
        targetPositions: m.targetPositions || [],
        terrain: m.terrain
      }
    });

    const Actions = root.CodeQuestTownActions;
    const origGet = Actions && typeof Actions.get === "function" ? Actions.get : null;
    if (Actions && origGet) {
      Actions.get = function wrappedTownActionGet(name) {
        const spec = origGet.call(Actions, name);
        if (name !== "fire" || !spec) return spec;
        return Object.assign({}, spec, {
          run(state, args, ctx) {
            const { cannon, dist } = findClosestCannon(state);
            if (!cannon || dist > 1) {
              const code = cannon ? "no-adjacent-cannon" : "no-cannon";
              const msg = cannon
                ? `还没站到炮台 ${cannon.id} 的紧邻格（当前在 (${state.x}, ${state.y})），不能直接 fire()！`
                : "地图上没有可操作的炮台。";
              if (state && state.town) {
                state.town.lastFailure = {
                  action: "fire",
                  failure: code,
                  code,
                  cannonId: cannon ? cannon.id : "",
                  at: { x: state.x, y: state.y },
                  message: msg
                };
              }
              ctx.fail(code, msg, {
                cannonId: cannon ? cannon.id : "",
                at: { x: state.x, y: state.y }
              });
            }
            return spec.run(state, args, ctx);
          }
        });
      };
    }

    try {
      const compiled = await runtime.compile(desc.source);
      const finalState = compiled && compiled.finalState ? compiled.finalState : null;
      const events = compiled && Array.isArray(compiled.events) ? compiled.events : [];
      return {
        steps: finalState ? Number(finalState.steps || 0) : 0,
        energy: finalState ? Number(finalState.energy || 0) : Number(m.energy || 28),
        collected: 0,
        uploaded: false,
        error: null,
        errorCode: "",
        events,
        trace: finalState && Array.isArray(finalState.trace) ? finalState.trace.slice() : [],
        finalState,
        town: finalState && finalState.town ? finalState.town : copy(m.town)
      };
    } catch (err) {
      const finalState = err && err.partialState ? err.partialState : null;
      const events = err && Array.isArray(err.partialEvents) ? err.partialEvents : [];
      const lastFailure = finalState && finalState.town && finalState.town.lastFailure ? finalState.town.lastFailure : null;
      const errorCode = (err && err.code) || (lastFailure && (lastFailure.failure || lastFailure.code)) || "";
      return {
        steps: finalState ? Number(finalState.steps || 0) : 0,
        energy: finalState ? Number(finalState.energy || 0) : Number(m.energy || 28),
        collected: 0,
        uploaded: false,
        error: formatRuntimeError(err),
        errorCode,
        events,
        trace: finalState && Array.isArray(finalState.trace) ? finalState.trace.slice() : [],
        finalState,
        town: finalState && finalState.town ? finalState.town : copy(m.town)
      };
    } finally {
      if (Actions && origGet) Actions.get = origGet;
    }
  }

  function assess(m, d, execution, assisted = false) {
    const events = execution && Array.isArray(execution.events) ? execution.events : [];
    const finalState = execution && execution.finalState ? execution.finalState : null;
    const town = (finalState && finalState.town) || (execution && execution.town) || m.town || {};
    const balloons = Array.isArray(town.balloons) ? town.balloons : [];
    const poppedIds = balloons.filter((b) => b.status === "popped").map((b) => b.id);
    const poppedCount = poppedIds.length;
    const supplyUsed = Boolean(finalState && Array.isArray(finalState.suppliesUsed) && finalState.suppliesUsed.includes(SUPPLY_ID));

    const fireEvents = events.filter((e) => e.type === "town-fire");
    const hitFireEvents = fireEvents.filter((e) => !e.failure && e.hit === true);
    const missCount = fireEvents.filter((e) => !e.failure && e.hit === false).length;
    const hitPoppedIds = [
      ...new Set(
        hitFireEvents.flatMap((e) => {
          if (Array.isArray(e.popped)) return e.popped;
          if (e.town && e.town.balloonId) return [e.town.balloonId];
          if (e.balloonId) return [e.balloonId];
          return [];
        })
      )
    ];

    const lastFailure = town.lastFailure || null;
    const errorCode = (execution && execution.errorCode)
      || (lastFailure && (lastFailure.failure || lastFailure.code))
      || (events.find((e) => e.type === "town-action-failed")?.code)
      || "";

    const worldSuccess = !execution.error && poppedCount === 3;
    const conceptSuccess = Boolean(worldSuccess && supplyUsed && hitPoppedIds.length === 3);

    let failure = "";
    if (worldSuccess && !supplyUsed) {
      failure = "别忘了先到冒烟铁匠铺补给台运行 activate_supply() 领取炮弹！";
    } else if (!worldSuccess) {
      if (errorCode === "no-adjacent-cannon") {
        failure = "还没走过木桥、登台阶站到炮台 C1 紧邻格，不能开炮（no-adjacent-cannon）。";
      } else if (errorCode === "no-aim") {
        failure = "开炮前必须先用 aim(x, y) 指定目标坐标。";
      } else if (errorCode === "out-of-range") {
        failure = "瞄准坐标超出了炮台 C1 的射程范围。";
      } else if (errorCode === "out-of-bounds") {
        failure = "瞄准坐标超出了沙盘界内范围。";
      } else if (errorCode === "no-ammo") {
        failure = "炮台炮弹用光了，请减少打空的 aim(x, y) 次数。";
      } else if (execution && execution.error) {
        failure = execution.error;
      } else if (missCount > 0 && poppedCount < 3) {
        failure = "有炮弹打空了！记住 aim(x, y) 第 1 个参数是列号 x（左右），第 2 个参数是行号 y（上下），别把 (x, y) 写反成 (y, x)。";
      } else if (poppedCount < 3) {
        failure = `当前只击破 ${poppedCount}/3 只泡泡怪，请对剩余泡泡怪补充 aim(x, y) 与 fire()。`;
      }
    } else if (!conceptSuccess) {
      failure = "请确认 3 只泡泡怪均通过真实开炮击破并完成铁匠台领弹。";
    }

    const cmds = Array.isArray(d && d.commands) ? d.commands : [];
    const independent = Boolean(!assisted && !m.exposedBefore);
    return {
      id: `attempt-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      at: new Date().toISOString(),
      revision: REVISION,
      contentRevision: REVISION,
      challengeKey: m.early.key,
      mode: m.early.mode,
      phase: m.early.mode,
      variant: m.variant,
      fingerprint: m.fingerprint,
      ruleVersion: ruleVersion(),
      assisted: Boolean(assisted),
      exposedBefore: Boolean(m.exposedBefore || assisted),
      independent,
      worldSuccess,
      conceptSuccess,
      success: Boolean(worldSuccess && conceptSuccess),
      supplyCollected: supplyUsed,
      poppedCount,
      poppedIds,
      hitPoppedIds,
      missCount,
      errorCode,
      failure,
      steps: execution ? Number(execution.steps || 0) : 0,
      energy: execution ? Number(execution.energy || 0) : Number(m.energy || 28),
      program: cmds.map((c) => formatStepCode(c)),
      routeProgram: cmds.map((c) => c.action),
      path: [],
      trace: [],
      events: events.slice(-24).map((e) => ({
        type: e.type,
        message: e.message || "",
        stepLabel: e.line ? `第 ${e.line} 行` : "世界",
        failure: e.failure || e.code || "",
        hit: typeof e.hit === "boolean" ? e.hit : undefined
      }))
    };
  }

  function record(p, attempt) {
    if (!p || !attempt) return p;
    if (!Array.isArray(p.attempts)) p.attempts = [];
    const normalized = {
      ...attempt,
      id: attempt.id || `attempt-${Date.now()}-${p.attempts.length + 1}`,
      trace: Array.isArray(attempt.trace) ? attempt.trace : [],
      program: Array.isArray(attempt.program) ? attempt.program : [],
      routeProgram: Array.isArray(attempt.routeProgram) ? attempt.routeProgram : [],
      path: Array.isArray(attempt.path) ? attempt.path : []
    };
    p.attempts.push(normalized);
    if (p.attempts.length > 30) {
      p.attempts = p.attempts.slice(-30);
    }

    if (normalized.success) {
      const proofAt = normalized.at || new Date().toISOString();
      if (normalized.mode === "guided") {
        p.guidedEvidence = {
          contentRevision: REVISION,
          success: true,
          fingerprint: normalized.fingerprint,
          ruleVersion: normalized.ruleVersion,
          at: proofAt,
          attemptId: normalized.id
        };
      } else if (
        normalized.mode === "challenge" &&
        E() && typeof E().mergeTransferProofs === "function"
      ) {
        const proofKey = normalized.challengeKey || normalized.fingerprint;
        const proof = {
          contentRevision: REVISION,
          success: true,
          assisted: Boolean(normalized.assisted),
          independent: Boolean(!normalized.assisted && !normalized.exposedBefore),
          phase: "challenge",
          challengeKey: normalized.challengeKey,
          fingerprint: normalized.fingerprint,
          ruleVersion: normalized.ruleVersion,
          at: proofAt,
          attemptId: normalized.id
        };
        p.transferEvidence = E().mergeTransferProofs(p.transferEvidence || {}, { [proofKey]: proof });
      }
    }
    reconcile(p);
    return p;
  }

  function pushUndo(d) {
    if (!Array.isArray(d.undo)) d.undo = [];
    d.undo.push({
      commands: copy(d.commands),
      selected: d.selected,
      nextId: d.nextId
    });
    if (d.undo.length > 25) d.undo = d.undo.slice(-25);
  }

  function edit(m, p, change = {}) {
    const d = draft(p, m);
    if (typeof change.field === "string") {
      const match = /^aim-(x|y):(.+)$/.exec(change.field);
      if (match) {
        const axis = match[1];
        const cmdId = String(match[2]);
        const cmd = d.commands.find((c) => String(c.id) === cmdId && c.action === "aim");
        if (!cmd) return { reset: false, notice: "没有找到对应的 aim() 卡片。" };
        const max = axis === "x" ? WIDTH : HEIGHT;
        let nextVal = "";
        if (change.value !== "" && change.value !== null && change.value !== undefined) {
          const parsed = Number(change.value);
          if (!Number.isInteger(parsed) || parsed < 0 || parsed >= max) {
            return { reset: false, notice: `坐标 ${axis} 必须在 0 到 ${max - 1} 之间。` };
          }
          nextVal = parsed;
        }
        if (cmd[axis] === nextVal) return { reset: false, notice: "" };
        pushUndo(d);
        cmd[axis] = nextVal;
        saveDraft(p, m, d);
        return { reset: true, notice: "" };
      }
    }

    const act = change.action;
    if (act === "select") {
      const targetId = Number(change.value);
      d.selected = d.selected === targetId ? null : targetId;
      saveDraft(p, m, d);
      return { reset: false, notice: "" };
    }
    if (act === "add") {
      const cmdAction = ACTION_ALIASES[change.value];
      if (!cmdAction || !ALLOWED.includes(cmdAction)) {
        return { reset: false, notice: "该指令不在本课允许的积木栏中。" };
      }
      if (d.selected !== null) {
        const idx = d.commands.findIndex((c) => c.id === d.selected);
        if (idx >= 0) {
          pushUndo(d);
          d.commands[idx] = normalizeCommand({ id: d.selected, action: cmdAction, x: "", y: "" }, d.selected);
          d.selected = null;
          saveDraft(p, m, d);
          return { reset: true, notice: "" };
        }
        d.selected = null;
      }
      const limit = Number(m.limit || LIMIT);
      if (d.commands.length >= limit) {
        return { reset: false, notice: `程序最多放 ${limit} 张积木卡片。` };
      }
      pushUndo(d);
      const id = d.nextId;
      d.nextId += 1;
      d.commands.push(normalizeCommand({ id, action: cmdAction, x: "", y: "" }, id));
      saveDraft(p, m, d);
      return { reset: true, notice: "" };
    }
    if (act === "remove") {
      const targetId = Number(change.value);
      const idx = d.commands.findIndex((c) => c.id === targetId);
      if (idx < 0) return { reset: false, notice: "" };
      pushUndo(d);
      d.commands.splice(idx, 1);
      if (d.selected === targetId) d.selected = null;
      saveDraft(p, m, d);
      return { reset: true, notice: "" };
    }
    if (act === "clear") {
      if (!d.commands.length) return { reset: false, notice: "" };
      pushUndo(d);
      d.commands = [];
      d.selected = null;
      saveDraft(p, m, d);
      return { reset: true, notice: "" };
    }
    if (act === "undo") {
      const prev = Array.isArray(d.undo) && d.undo.length ? d.undo.pop() : null;
      if (!prev) {
        if (!d.commands.length) return { reset: false, notice: "" };
        d.commands.pop();
        d.selected = null;
        saveDraft(p, m, d);
        return { reset: true, notice: "" };
      }
      d.commands = copy(prev.commands);
      d.selected = prev.selected;
      d.nextId = prev.nextId;
      saveDraft(p, m, d);
      return { reset: true, notice: "" };
    }
    return { reset: false, notice: "" };
  }

  function feedback(m, p, attempt) {
    void m;
    void p;
    if (!attempt) {
      return "先到冒烟铁匠铺领炮弹，再过木桥登台阶站到炮台 C1 旁，按 (x, y) 瞄准并击破 3 只静止泡泡怪。";
    }
    if (attempt.success) {
      return attempt.assisted
        ? "参考演示通过（已使用强提示，请换张变体图独立通关以掌握本课）。"
        : "太棒了！已在铁匠铺领炮弹并登高台用精确坐标击破全部 3 只泡泡怪。";
    }
    return attempt.failure || "还没击破全部 3 只泡泡怪，检查路线与 (x, y) 坐标再试一次。";
  }

  function reference(m, p) {
    const s = scenarioFor(m && m.early ? m.early.mode : "guided", m ? m.variant : 0);
    const d = draft(p, m);
    d.commands = s.referenceSolution.map((item, idx) => normalizeCommand(item, idx + 1));
    d.selected = null;
    d.undo = [];
    d.nextId = d.commands.length + 1;
    saveDraft(p, m, d);
    return d;
  }

  function ui() {
    return root.CodeQuestTownV23Lesson05UI || null;
  }

  function builder(m, p, uiCtx) {
    return ui() && typeof ui().builder === "function" ? ui().builder(m, p, uiCtx) : {};
  }

  function render(m, p, uiCtx) {
    return ui() && typeof ui().render === "function" ? ui().render(m, p, uiCtx) : "";
  }

  const adapter = {
    revision: REVISION,
    lessonNo: LESSON_NO,
    allowed: ALLOWED.slice(),
    labels: { ...LABELS },
    cardSubtitles: { ...CARD_SUBTITLES },
    describeProgram,
    mission,
    draft,
    source,
    compile,
    assess,
    record,
    reconcile,
    builder,
    render,
    edit,
    feedback,
    reference
  };

  root.CodeQuestTownV23Lesson05 = adapter;
  if (root.CodeQuestStructuredLessons && typeof root.CodeQuestStructuredLessons.registerVariant === "function") {
    root.CodeQuestStructuredLessons.registerVariant("2.3", LESSON_NO, adapter);
  }
})(typeof globalThis !== "undefined" ? globalThis : window);
