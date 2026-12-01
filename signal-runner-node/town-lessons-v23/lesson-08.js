// 归属工单：15 · v2.3 第 8 课（四色开业庆典总动员 · 阶段 1 综合）
// 注册为 ?ver=2.3 变体，保持默认第 8 课路由完全不变。
(function (root) {
  "use strict";

  const LESSON_NO = 8;
  const VERSION_KEY = "2.3";
  const REVISION = "2.3-08.1";
  const WIDTH = 9;
  const HEIGHT = 8;
  const DEFAULT_LIMIT = 42;
  const MAX_LIMIT = 56;
  const DEFAULT_ENERGY = 56;
  const SWITCH_ID = "SW1";
  const GATE_ID = "G1";
  const CANNON_ID = "C1";
  const CANNON_RANGE = 10;
  const CANNON_AMMO = 4;
  const BALLOON_ID = "B1";

  const ALLOWED = ["move", "left", "right", "collect", "switch", "upload", "aim", "fire"];
  const RUNTIME_ALLOWED = new Set([
    "move",
    "turn_left",
    "turn_right",
    "collect",
    "activate_switch",
    "upload",
    "aim",
    "fire"
  ]);

  const LABELS = {
    move: "前进",
    left: "左转",
    right: "右转",
    collect: "拾取面包",
    switch: "开店门",
    upload: "上架开张",
    aim: "瞄准坐标",
    fire: "开炮"
  };

  const CARD_SUBTITLES = {
    move: "move()",
    left: "turn_left()",
    right: "turn_right()",
    collect: "collect()",
    switch: "activate_switch()",
    upload: "upload()",
    aim: "aim(x, y)",
    fire: "fire()"
  };

  const ACTION_ALIASES = {
    move: "move",
    left: "left",
    turn_left: "left",
    right: "right",
    turn_right: "right",
    collect: "collect",
    switch: "switch",
    activate_switch: "switch",
    upload: "upload",
    aim: "aim",
    fire: "fire"
  };

  const DIR_LABELS = { N: "北", E: "东", S: "南", W: "西" };

  function copy(value) {
    return value === undefined ? undefined : JSON.parse(JSON.stringify(value));
  }

  function E() {
    return root.CodeQuestEvidence || null;
  }

  function ruleVersion() {
    const spec = {
      capability: "stage-one-celebration-capstone",
      requiredCollected: 2,
      requireAdjacentCannon: true,
      requirePopped: 1,
      requireGateOpen: true,
      requireUpload: true
    };
    return E() && typeof E().canonical === "function" ? E().canonical(spec) : JSON.stringify(spec);
  }

  function stepCmd(item, id) {
    if (typeof item === "string") return { id, action: item };
    return { id, action: item.action, x: item.x, y: item.y };
  }

  function buildZoneMap(resolver) {
    const zones = {};
    for (let y = 0; y < HEIGHT; y += 1) {
      for (let x = 0; x < WIDTH; x += 1) {
        zones[`${x},${y}`] = resolver(x, y);
      }
    }
    return zones;
  }

  function makeScenario(key, mode, variant, cfg) {
    const zones = buildZoneMap(cfg.zoneAt);
    const cannon = {
      id: CANNON_ID,
      at: copy(cfg.cannon.at),
      facing: cfg.cannon.facing,
      range: CANNON_RANGE,
      ammo: CANNON_AMMO,
      aim: null
    };
    const balloon = {
      id: BALLOON_ID,
      stationary: true,
      path: [copy(cfg.balloon)],
      spawnTick: 0
    };
    const town = {
      version: VERSION_KEY,
      diorama: true,
      collectibleKind: "bread",
      zones,
      cannons: [cannon],
      balloons: [balloon]
    };
    const terrain = {
      version: "1.8",
      heights: copy(cfg.heights),
      stairs: copy(cfg.stairs),
      portals: [],
      switches: [{ id: SWITCH_ID, at: copy(cfg.switchAt) }],
      gates: [{ id: GATE_ID, at: copy(cfg.gateAt), switchId: SWITCH_ID }]
    };
    const props = [
      { kind: "plank-bridge", at: copy(cfg.bridge.at), axis: cfg.bridge.axis },
      {
        kind: "windmill",
        at: copy(cfg.windmillAt),
        spinOnComplete: true,
        goalPad: copy(cfg.goalPad),
        requiredCollected: 2
      },
      { kind: "farm-plot", at: copy(cfg.farmPlots[0]), unlockAt: 1 },
      {
        kind: "farm-plot",
        at: copy(cfg.farmPlots[1]),
        unlockAt: 2,
        goalPad: copy(cfg.goalPad),
        requireArrival: true
      },
      { kind: "bakery", at: copy(cfg.bakeryAt) },
      { kind: "blacksmith", at: copy(cfg.blacksmithAt) },
      { kind: "watch-tower", at: copy(cfg.watchTowerAt) },
      { kind: "castle", at: copy(cfg.castleAt) },
      { kind: "shop-live", at: copy(cfg.shopAt) },
      { kind: "stall", at: copy(cfg.stallAt) },
      ...cfg.decor.map((item) => ({ kind: item.kind, at: copy(item.at) }))
    ];
    const townLessonMeta = {
      scenarioKey: key,
      variantName: cfg.variantName,
      title: cfg.title,
      startDir: cfg.startDir,
      goalPad: copy(cfg.goalPad),
      switchAt: copy(cfg.switchAt),
      gateAt: copy(cfg.gateAt),
      shopAt: copy(cfg.shopAt),
      stallAt: copy(cfg.stallAt),
      bakeryAt: copy(cfg.bakeryAt),
      windmillAt: copy(cfg.windmillAt),
      blacksmithAt: copy(cfg.blacksmithAt),
      watchTowerAt: copy(cfg.watchTowerAt),
      castleAt: copy(cfg.castleAt),
      bridges: [copy(cfg.bridge)],
      stairs: copy(cfg.stairs),
      farmPlots: [
        { at: copy(cfg.farmPlots[0]), unlockAt: 1, requireArrival: false },
        { at: copy(cfg.farmPlots[1]), unlockAt: 2, requireArrival: true }
      ],
      breadSpots: [
        { ...copy(cfg.farmBread), source: "farm", label: "农庄物资" },
        { ...copy(cfg.bakeryBread), source: "bakery", label: "高台面包" }
      ],
      decor: copy(cfg.decor),
      faulty: Array.isArray(cfg.faulty) ? cfg.faulty.map((item, idx) => stepCmd(item, idx + 1)) : [],
      referenceOrders: copy(cfg.referenceOrders)
    };
    return {
      key,
      mode,
      variant,
      title: cfg.title,
      badge: cfg.badge,
      goal: cfg.goal,
      rule: "三线协同开业：1. 跨木桥进农庄 + 登石阶上高台面包房收齐 2 份物资；2. 登青蓝炮台 C1 紧邻格按 aim(x, y) + fire() 击破静止泡泡怪 B1；3. 踩 SW1 开店门 G1，进庆典商铺货台 R 执行 upload() 亮灯开张！",
      hints: cfg.hints.slice(),
      start: copy(cfg.start),
      startDir: cfg.startDir,
      grid: cfg.grid.slice(),
      terrain,
      town,
      props,
      goalPad: copy(cfg.goalPad),
      breadPositions: [copy(cfg.farmBread), copy(cfg.bakeryBread)],
      townLessonMeta,
      faulty: townLessonMeta.faulty,
      referenceSolution: cfg.solution.map((item, idx) => stepCmd(item, idx + 1)),
      altSolution: cfg.altSolution ? cfg.altSolution.map((item, idx) => stepCmd(item, idx + 1)) : null
    };
  }

  // 引导图（startDir = "E"）：
  // NW 绿地 farm: plank-bridge(3,3), farmBread(2,3), windmill(1,2), farm-plot(2,2)&(1,3)
  // NE 深蓝 workshop: start S(4,3) 朝东 E, stairs(5,3)->(6,3), bakeryBread(6,3)[h=1], bakery(6,2)[h=1]
  // SW 青蓝 fort: stairs(4,5)->(3,5), firing(3,5)[h=1], C1(2,5)[h=1], blacksmith(1,5), watch-tower(0,5), castle(1,6)
  // SE 暖沙 plaza: B1(5,4)[swap (4,5) 空地板], SW1(5,5), G1(6,5), R(7,5), shop-live(7,4), stall(8,4), house(8,5)
  const GUIDED_SCENARIO = makeScenario("v23-08-guided", "guided", 0, {
    variantName: "引导排查 · 东向启程修庆典",
    title: "四色开业庆典总动员 · 先跑故障再修全套",
    badge: "庆典故障排查",
    goal: "预设庆典程序既漏拾了高台面包房的 1 份面包，又把瞄准泡泡怪 B1 的 aim(x, y) 写反成 (y, x)！请先运行故障方案观察错误，再修补全套完成 3 项开业子任务。",
    zoneAt: (x, y) => {
      if (x <= 3 && y <= 3) return "farm";
      if (x >= 4 && y <= 3) return "workshop";
      if (x <= 3 && y >= 4) return "fort";
      return "plaza";
    },
    start: { x: 4, y: 3 },
    startDir: "E",
    grid: [
      "_##~####_",
      "##g~#ggg#",
      "#gg~gggg#",
      "#gBsSssg#",
      "~~~~sg###",
      "#gggsssR#",
      "_###s###_",
      "__#####__"
    ],
    bridge: { at: { x: 3, y: 3 }, axis: "x" },
    windmillAt: { x: 1, y: 2 },
    farmPlots: [{ x: 2, y: 2 }, { x: 1, y: 3 }],
    farmBread: { x: 2, y: 3 },
    bakeryAt: { x: 6, y: 2 },
    bakeryBread: { x: 6, y: 3 },
    heights: {
      "6,2": 1, "7,2": 1,
      "6,3": 1, "7,3": 1,
      "2,5": 1, "3,5": 1
    },
    stairs: [
      { from: { x: 5, y: 3 }, to: { x: 6, y: 3 } },
      { from: { x: 4, y: 5 }, to: { x: 3, y: 5 } }
    ],
    cannon: { at: { x: 2, y: 5 }, facing: "E" },
    blacksmithAt: { x: 1, y: 5 },
    watchTowerAt: { x: 0, y: 5 },
    castleAt: { x: 1, y: 6 },
    balloon: { x: 5, y: 4 },
    switchAt: { x: 5, y: 5 },
    gateAt: { x: 6, y: 5 },
    goalPad: { x: 7, y: 5 },
    shopAt: { x: 7, y: 4 },
    stallAt: { x: 8, y: 4 },
    decor: [
      { kind: "house-blue", at: { x: 4, y: 1 } },
      { kind: "house", at: { x: 8, y: 5 } },
      { kind: "pines", at: { x: 1, y: 0 } },
      { kind: "pines", at: { x: 0, y: 3 } },
      { kind: "crates", at: { x: 6, y: 4 } },
      { kind: "crates", at: { x: 6, y: 6 } },
      { kind: "pines", at: { x: 7, y: 6 } },
      { kind: "target", at: { x: 2, y: 6 } }
    ],
    faulty: [
      "move", "move",
      "left", "left", "move", "move", "move", "move", "collect",
      "left", "left", "move", "move", "right", "move", "move",
      "right", "move", { action: "aim", x: 4, y: 5 }, "fire",
      "left", "left", "move", "move", "switch", "move", "move", "upload"
    ],
    solution: [
      "move", "move", "collect",
      "left", "left", "move", "move", "move", "move", "collect",
      "left", "left", "move", "move", "right", "move", "move",
      "right", "move", { action: "aim", x: 5, y: 4 }, "fire",
      "left", "left", "move", "move", "switch", "move", "move", "upload"
    ],
    altSolution: [
      "left", "left", "move", "move", "collect",
      "left", "left", "move", "move", "move", "move", "collect",
      "left", "left", "move", "move", "left", "move", "move",
      "right", "move", { action: "aim", x: 5, y: 4 }, "fire",
      "left", "left", "move", "move", "switch", "move", "move", "upload"
    ],
    referenceOrders: {
      bakeryFirst: "先高台面包房 → 再跨桥农庄 → 登炮台清泡泡 → 开闸开张",
      farmFirst: "先跨桥农庄 → 再高台面包房 → 登炮台清泡泡 → 开闸开张"
    },
    hints: [
      "第一步必须先点击「运行」跑一遍预设故障程序，观察哪两处出了问题（不能直接绕过故障运行）。",
      "故障运行日志显示：1. 到第 2 处物资少取了 1 份面包，导致 upload() 报错；2. aim(4, 5) 把列号 x=5 与行号 y=4 写反，炮弹打空了。",
      "参考修正：在走到 (6, 3) 后补回 collect()，并把 aim(4, 5) 改回 aim(5, 4)，其余开闸与上架即可全项通过。"
    ]
  });

  const CHALLENGE_SCENARIOS = [
    // 变体 0（startDir = "N"）：
    // NW fort: stairs(4,2)->(3,2), firing(3,2)[h=1], C1(2,2)[h=1], blacksmith(1,2), watch-tower(1,1), castle(2,1)
    // NE plaza: B1(5,3)[swap (3,5) 空地板], SW1(5,2), G1(6,2), R(7,2), shop-live(7,1), stall(8,1)
    // SW workshop: stairs(3,4)->(2,4), bakeryBread(2,4)[h=1], bakery(2,5)[h=1]
    // SE farm: plank-bridge(4,5)[axis:"z"], farmBread(4,6), windmill(6,6), farm-plot(5,6)&(5,7)
    makeScenario("v23-08-challenge-0", "challenge", 0, {
      variantName: "变体 A · 朝北出发（南桥西阶 · 东北开张）",
      title: "四色开业庆典 · 独立迁移 A",
      badge: "变体 A",
      goal: "Nova 从中轴朝北出发！自己从零规划：跨南桥进农庄、登西阶去面包房取齐 2 份物资，上西北炮台 C1 击破 B1，再去东北踩 SW1 开门进 R 亮灯开张。",
      zoneAt: (x, y) => {
        if (x <= 3 && y <= 3) return "fort";
        if (x >= 4 && y <= 3) return "plaza";
        if (x >= 5 && y === 4) return "plaza";
        if (x <= 4 && y <= 4) return "workshop";
        if (x <= 3 && y >= 5) return "workshop";
        return "farm";
      },
      start: { x: 4, y: 4 },
      startDir: "N",
      grid: [
        "_#######_",
        "###gsg###",
        "##ggsssR#",
        "#gggsg###",
        "#gBsSs##_",
        "#gggs~~~~",
        "_###Bg##_",
        "__###g#__"
      ],
      bridge: { at: { x: 4, y: 5 }, axis: "z" },
      windmillAt: { x: 6, y: 6 },
      farmPlots: [{ x: 5, y: 6 }, { x: 5, y: 7 }],
      farmBread: { x: 4, y: 6 },
      bakeryAt: { x: 2, y: 5 },
      bakeryBread: { x: 2, y: 4 },
      heights: {
        "2,2": 1, "3,2": 1,
        "1,4": 1, "2,4": 1,
        "1,5": 1, "2,5": 1
      },
      stairs: [
        { from: { x: 4, y: 2 }, to: { x: 3, y: 2 } },
        { from: { x: 3, y: 4 }, to: { x: 2, y: 4 } }
      ],
      cannon: { at: { x: 2, y: 2 }, facing: "E" },
      blacksmithAt: { x: 1, y: 2 },
      watchTowerAt: { x: 1, y: 1 },
      castleAt: { x: 2, y: 1 },
      balloon: { x: 5, y: 3 },
      switchAt: { x: 5, y: 2 },
      gateAt: { x: 6, y: 2 },
      goalPad: { x: 7, y: 2 },
      shopAt: { x: 7, y: 1 },
      stallAt: { x: 8, y: 1 },
      decor: [
        { kind: "house-blue", at: { x: 7, y: 4 } },
        { kind: "house", at: { x: 8, y: 2 } },
        { kind: "crates", at: { x: 6, y: 1 } },
        { kind: "crates", at: { x: 6, y: 3 } },
        { kind: "pines", at: { x: 7, y: 3 } },
        { kind: "pines", at: { x: 7, y: 6 } },
        { kind: "target", at: { x: 1, y: 3 } }
      ],
      solution: [
        "left", "left", "move", "move", "collect",
        "left", "left", "move", "move", "left", "move", "move", "collect",
        "left", "left", "move", "move", "left", "move", "move", "left", "move",
        { action: "aim", x: 5, y: 3 }, "fire",
        "left", "left", "move", "move", "switch", "move", "move", "upload"
      ],
      altSolution: [
        "left", "move", "move", "collect",
        "left", "left", "move", "move", "right", "move", "move", "collect",
        "left", "left", "move", "move", "move", "move", "left", "move",
        { action: "aim", x: 5, y: 3 }, "fire",
        "left", "left", "move", "move", "switch", "move", "move", "upload"
      ],
      referenceOrders: {
        farmFirst: "先跨南桥农庄 → 再登西阶面包房 → 西北炮台清障 → 东北商铺开张",
        bakeryFirst: "先登西阶面包房 → 再跨南桥农庄 → 西北炮台清障 → 东北商铺开张"
      },
      hints: [
        "起点朝北 N：身后是南木桥 (4,5) 与农庄面包 (4,6)，左手西侧是石阶与高台面包房 (2,4)。",
        "炮台 C1 在西北高台 (2,2)，需要从 (4,2) 经台阶登上 (3,2)；静止泡泡怪 B1 悬停在 (5, 3)。",
        "东北广场开关 SW1 在 (5,2)、店门 G1 在 (6,2)、货台 R 在 (7,2)。"
      ]
    }),

    // 变体 1（startDir = "W"）：
    // NW farm: plank-bridge(3,3), farmBread(2,3), windmill(1,1), farm-plot(2,1)&(1,2)
    // NE fort: stairs(4,1)->(5,1), firing(5,1)[h=1], C1(6,1)[h=1], blacksmith(7,1), watch-tower(8,1), castle(7,2)
    // E workshop: stairs(5,3)->(6,3), bakeryBread(6,3)[h=1], bakery(7,3)[h=1]
    // SW plaza: SW1(4,5), G1(3,5), R(2,5), shop-live(2,4), stall(1,5), B1(5,6)[swap (6,5) 空地板]
    makeScenario("v23-08-challenge-1", "challenge", 1, {
      variantName: "变体 B · 朝西出发（西桥东阶 · 西南开张）",
      title: "四色开业庆典 · 独立迁移 B",
      badge: "变体 B",
      goal: "Nova 朝西出发正对木桥！跨西桥取农庄物资、登东阶取面包，再登东北炮台 C1 击破南侧泡泡怪 B1，最后南下开西南商铺门并上架开张。",
      zoneAt: (x, y) => {
        if (x <= 3 && y <= 3) return "farm";
        if (x >= 4 && y <= 2) return "fort";
        if (x >= 5 && y >= 3) return "workshop";
        return "plaza";
      },
      start: { x: 4, y: 3 },
      startDir: "W",
      grid: [
        "_##~####_",
        "##g~sgg##",
        "#gg~sgg##",
        "#gBsSsBg#",
        "~~##s###_",
        "##Rssgg##",
        "_###sg##_",
        "__#####__"
      ],
      bridge: { at: { x: 3, y: 3 }, axis: "x" },
      windmillAt: { x: 1, y: 1 },
      farmPlots: [{ x: 2, y: 1 }, { x: 1, y: 2 }],
      farmBread: { x: 2, y: 3 },
      bakeryAt: { x: 7, y: 3 },
      bakeryBread: { x: 6, y: 3 },
      heights: {
        "5,1": 1, "6,1": 1,
        "5,2": 1, "6,2": 1,
        "6,3": 1, "7,3": 1
      },
      stairs: [
        { from: { x: 4, y: 1 }, to: { x: 5, y: 1 } },
        { from: { x: 5, y: 3 }, to: { x: 6, y: 3 } }
      ],
      cannon: { at: { x: 6, y: 1 }, facing: "S" },
      blacksmithAt: { x: 7, y: 1 },
      watchTowerAt: { x: 8, y: 1 },
      castleAt: { x: 7, y: 2 },
      balloon: { x: 5, y: 6 },
      switchAt: { x: 4, y: 5 },
      gateAt: { x: 3, y: 5 },
      goalPad: { x: 2, y: 5 },
      shopAt: { x: 2, y: 4 },
      stallAt: { x: 1, y: 5 },
      decor: [
        { kind: "house", at: { x: 2, y: 6 } },
        { kind: "house-blue", at: { x: 7, y: 5 } },
        { kind: "crates", at: { x: 3, y: 4 } },
        { kind: "crates", at: { x: 5, y: 4 } },
        { kind: "pines", at: { x: 1, y: 0 } },
        { kind: "pines", at: { x: 7, y: 6 } },
        { kind: "target", at: { x: 5, y: 5 } }
      ],
      solution: [
        "move", "move", "collect",
        "left", "left", "move", "move", "move", "move", "collect",
        "left", "left", "move", "move", "right", "move", "move", "right", "move",
        { action: "aim", x: 5, y: 6 }, "fire",
        "left", "left", "move", "left", "move", "move", "move", "move", "switch", "right", "move", "move", "upload"
      ],
      altSolution: [
        "left", "left", "move", "move", "collect",
        "left", "left", "move", "move", "move", "move", "collect",
        "left", "left", "move", "move", "left", "move", "move", "right", "move",
        { action: "aim", x: 5, y: 6 }, "fire",
        "left", "left", "move", "left", "move", "move", "move", "move", "switch", "right", "move", "move", "upload"
      ],
      referenceOrders: {
        farmFirst: "先跨西桥农庄 → 再登东阶面包房 → 东北炮台清障 → 西南商铺开张",
        bakeryFirst: "先登东阶面包房 → 再跨西桥农庄 → 东北炮台清障 → 西南商铺开张"
      },
      hints: [
        "起点 (4, 3) 朝西 W：正前方是木桥 (3,3) 与农庄面包 (2,3)，背后东侧经石阶上 (6,3) 取高台面包。",
        "东北炮台 C1 位于 (6,1)，从 (4,1) 东行上石阶站到 (5,1)；静止泡泡怪 B1 在 (5, 6)，先读列号 5 再读行号 6。",
        "南街开关 SW1 在 (4,5)，按下后右转朝西经过门 G1(3,5) 到达货台 R(2,5)。"
      ]
    }),

    // 变体 2（startDir = "S"）：
    // NW fort: stairs(4,1)->(3,1), firing(3,1)[h=1], C1(2,1)[h=1], blacksmith(1,1), watch-tower(1,2), castle(2,2)
    // NE workshop: stairs(5,2)->(6,2), bakeryBread(6,2)[h=1], bakery(6,1)[h=1]
    // SE farm: plank-bridge(4,3)[axis:"z"], farmBread(5,4), windmill(7,5), farm-plot(5,5)&(6,5)
    // SW plaza: SW1(3,4), G1(2,4), R(1,4), shop-live(1,5), stall(0,4), B1(4,6)[swap (6,4) 空地板]
    makeScenario("v23-08-challenge-2", "challenge", 2, {
      variantName: "变体 C · 朝南出发（北台东坊 · 南桥西铺）",
      title: "四色开业庆典 · 独立迁移 C",
      badge: "变体 C",
      goal: "Nova 朝南面对跨水纵桥！收齐东北高台面包与南岸农庄物资，登西北炮台 C1 击破广场南缘的泡泡怪 B1，再开西南店门上架开张。",
      zoneAt: (x, y) => {
        if (x <= 3 && y <= 2) return "fort";
        if (x >= 4 && y <= 2) return "workshop";
        if (x <= 3 && y >= 3) return "plaza";
        return "farm";
      },
      start: { x: 4, y: 2 },
      startDir: "S",
      grid: [
        "_#######_",
        "##ggsggg#",
        "###gSsBg#",
        "~~~~s~~~~",
        "#RsssBgg#",
        "###gsgg#_".replace("#_", "##"),
        "_###g###_",
        "__#####__"
      ],
      bridge: { at: { x: 4, y: 3 }, axis: "z" },
      windmillAt: { x: 7, y: 5 },
      farmPlots: [{ x: 5, y: 5 }, { x: 6, y: 5 }],
      farmBread: { x: 5, y: 4 },
      bakeryAt: { x: 6, y: 1 },
      bakeryBread: { x: 6, y: 2 },
      heights: {
        "2,1": 1, "3,1": 1,
        "6,1": 1, "7,1": 1,
        "6,2": 1, "7,2": 1
      },
      stairs: [
        { from: { x: 4, y: 1 }, to: { x: 3, y: 1 } },
        { from: { x: 5, y: 2 }, to: { x: 6, y: 2 } }
      ],
      cannon: { at: { x: 2, y: 1 }, facing: "S" },
      blacksmithAt: { x: 1, y: 1 },
      watchTowerAt: { x: 1, y: 2 },
      castleAt: { x: 2, y: 2 },
      balloon: { x: 4, y: 6 },
      switchAt: { x: 3, y: 4 },
      gateAt: { x: 2, y: 4 },
      goalPad: { x: 1, y: 4 },
      shopAt: { x: 1, y: 5 },
      stallAt: { x: 0, y: 4 },
      decor: [
        { kind: "house", at: { x: 0, y: 5 } },
        { kind: "house-blue", at: { x: 5, y: 0 } },
        { kind: "crates", at: { x: 2, y: 5 } },
        { kind: "crates", at: { x: 7, y: 4 } },
        { kind: "pines", at: { x: 8, y: 4 } },
        { kind: "pines", at: { x: 6, y: 6 } },
        { kind: "target", at: { x: 3, y: 5 } }
      ],
      solution: [
        "left", "move", "move", "collect",
        "left", "left", "move", "move", "right", "move", "left", "move",
        { action: "aim", x: 4, y: 6 }, "fire",
        "left", "left", "move", "right", "move", "move", "move", "left", "move", "collect",
        "left", "left", "move", "move", "switch", "move", "move", "upload"
      ],
      altSolution: [
        "move", "move", "left", "move", "collect",
        "left", "left", "move", "right", "move", "move", "move", "left", "move",
        { action: "aim", x: 4, y: 6 }, "fire",
        "left", "left", "move", "right", "move", "left", "move", "move", "collect",
        "left", "left", "move", "move", "left", "move", "move", "right", "move", "switch", "move", "move", "upload"
      ],
      referenceOrders: {
        bakeryFirst: "先东北面包房 → 再西北炮台清障 → 再南桥农庄 → 西南商铺开张",
        farmFirst: "先南桥农庄 → 再西北炮台清障 → 东北面包房 → 西南商铺开张"
      },
      hints: [
        "起点 (4, 2) 朝南 S：正前方过 (4,3) 纵木桥到南岸农庄 (5,4)，左手东面是高台面包房 (6,2)。",
        "西北炮台 C1 位于 (2,1)，从 (4,1) 朝西上石阶至 (3,1)；南侧静止泡泡怪 B1 在 (4, 6)。",
        "西南广场开关 SW1 在 (3,4)，开启 G1(2,4) 后西行至货台 R(1,4) 上架。"
      ]
    })
  ];

  // Ensure row 5 in variant 2 has exact length 9 without string trickiness
  CHALLENGE_SCENARIOS[2].grid[5] = "###gsgg##";

  function normalizePhaseVariant(modeOrPhase, variant = 0) {
    const mode = modeOrPhase === "challenge" ? "challenge" : "guided";
    const cleanVariant = mode === "challenge" ? (((Number(variant) || 0) % CHALLENGE_SCENARIOS.length) + CHALLENGE_SCENARIOS.length) % CHALLENGE_SCENARIOS.length : 0;
    return { mode, variant: cleanVariant };
  }

  function scenarioFor(mode, variant) {
    const norm = normalizePhaseVariant(mode, variant);
    if (norm.mode === "challenge") {
      return CHALLENGE_SCENARIOS[norm.variant];
    }
    return GUIDED_SCENARIO;
  }

  function scenarioKeyForProfile(p, m) {
    const rawMode = m && m.early ? m.early.mode : (p && p.phase === "challenge" ? "challenge" : "guided");
    const rawVar = m ? m.variant : p?.variant;
    const norm = normalizePhaseVariant(rawMode, rawVar);
    return `${REVISION}-${norm.mode}-${norm.variant}`;
  }

  function normalizeCoord(raw, max) {
    if (raw === "" || raw === null || raw === undefined) return "";
    const n = Number(raw);
    return Number.isInteger(n) && n >= 0 && n < max ? n : "";
  }

  function normalizeCommand(item, fallbackId) {
    const id = Number(item && item.id) || fallbackId;
    const rawAction = ACTION_ALIASES[item && (typeof item === "string" ? item : item.action)] || "move";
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

  function sameCommandList(commands, expected) {
    if (!Array.isArray(commands) || !Array.isArray(expected) || commands.length !== expected.length) {
      return false;
    }
    for (let i = 0; i < commands.length; i += 1) {
      const a = normalizeCommand(commands[i], i + 1);
      const b = normalizeCommand(expected[i], i + 1);
      if (a.action !== b.action) return false;
      if (a.action === "aim" && (a.x !== b.x || a.y !== b.y)) return false;
    }
    return true;
  }

  function draft(p, m) {
    const key = scenarioKeyForProfile(p, m);
    const mode = m && m.early ? m.early.mode : (p && p.phase === "challenge" ? "challenge" : "guided");
    const variant = m ? m.variant : (p ? p.variant : 0);
    const s = scenarioFor(mode, variant);

    if (!p || typeof p !== "object") {
      const starter = mode === "guided" ? s.faulty.map((cmd, idx) => normalizeCommand(cmd, idx + 1)) : [];
      return { commands: starter, selected: null, undo: [], nextId: starter.length + 1 };
    }

    if (!p.townDrafts || typeof p.townDrafts !== "object") p.townDrafts = {};
    const existing = p.townDrafts[key];
    if (existing && Array.isArray(existing.commands)) {
      let maxId = 0;
      existing.commands = existing.commands.slice(0, MAX_LIMIT).map((cmd, idx) => {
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

    const starter = mode === "guided" ? s.faulty.map((cmd, idx) => normalizeCommand(cmd, idx + 1)) : [];
    const created = { commands: starter, selected: null, undo: [], nextId: starter.length + 1 };
    p.townDrafts[key] = created;
    return created;
  }

  function saveDraft(p, m, d) {
    if (!p || typeof p !== "object") return;
    if (!p.townDrafts || typeof p.townDrafts !== "object") p.townDrafts = {};
    const key = scenarioKeyForProfile(p, m);
    p.townDrafts[key] = d;
  }

  function formatStepCode(cmd) {
    if (cmd.action === "move") return "move()";
    if (cmd.action === "left") return "turn_left()";
    if (cmd.action === "right") return "turn_right()";
    if (cmd.action === "collect") return "collect()";
    if (cmd.action === "switch") return "activate_switch()";
    if (cmd.action === "upload") return "upload()";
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
    const limit = Number.isInteger(m && m.limit) && m.limit > 0 ? m.limit : DEFAULT_LIMIT;
    const errors = [];
    if (!commands.length) {
      errors.push("主程序还没有放指令卡片，请先从左侧指令区添加积木。");
      if (!preview) throw new Error(errors[0]);
      return { commands, steps: [], lines: [], errors, source: "# 请从左侧指令区添加积木卡片" };
    }
    if (!preview && commands.length > limit) {
      throw new Error(`最多放 ${limit} 张指令卡。`);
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
        index: idx,
        action: cmd.action,
        label: LABELS[cmd.action] || cmd.action,
        code,
        x: cmd.x,
        y: cmd.y,
        line: idx + 1,
        endLine: idx + 1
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
      p.completed = Boolean(gate.guided || gate.mastered || p.completed);
    }
    return p;
  }

  function mission(base, p, options = {}) {
    if (p && typeof p === "object") {
      if (p.contentRevision !== REVISION) {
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
        p.contentRevision = REVISION;
        p.phase = "guided";
        p.variant = 0;
        p.townDrafts = {};
        p.debugRuns = {};
        p.mastered = false;
        p.completed = false;
        p.guidedComplete = false;
        p.guidedDone = false;
        p.guidedEvidence = null;
        p.repairEvidence = null;
        p.transferEvidence = {};
        p.explanationEvidence = null;
        p.attempts = [];
        p.hintLevel = 0;
        p.assisted = false;
        p.currentFingerprint = "";
      }
      p.attempts = (p.attempts || []).filter((a) => a.contentRevision === REVISION);
      p.debugRuns ||= {};
    }

    const rawMode = options.mode || (p && p.phase === "challenge" ? "challenge" : "guided");
    const rawVariant = options.variant !== undefined ? options.variant : (p ? p.variant : 0);
    const norm = normalizePhaseVariant(rawMode, rawVariant);
    const s = scenarioFor(norm.mode, norm.variant);
    const limit = Number.isInteger(options.limitOverride) && options.limitOverride > 0 ? options.limitOverride : DEFAULT_LIMIT;
    const earlyKey = `${REVISION}-${norm.mode}-${norm.variant}`;
    const debugObserved = norm.mode === "challenge" ? true : Boolean(p && p.debugRuns && p.debugRuns[earlyKey]);

    const early = {
      v18: true,
      independent: norm.mode === "challenge",
      repairing: norm.mode === "guided",
      requiresUpload: true,
      key: earlyKey,
      mode: norm.mode,
      variant: norm.variant,
      title: s.title,
      badge: s.badge,
      phaseLabels: ["庆典故障排查", "三线独立迁移"],
      goal: s.goal,
      rule: s.rule,
      hints: s.hints.slice(),
      mainStarter: norm.mode === "guided" ? copy(s.faulty) : [],
      functionStarter: [],
      faulty: norm.mode === "guided" ? copy(s.faulty) : [],
      targets: s.townLessonMeta.breadSpots.map((spot) => ({ x: spot.x, y: spot.y, label: spot.label })),
      prediction: { options: [] }
    };

    const out = {
      ...(base && typeof base === "object" ? copy(base) : {}),
      id: (base && base.id) || "course-08",
      lessonNo: LESSON_NO,
      revision: REVISION,
      contentRevision: REVISION,
      lessonMode: "v23-town-celebration-capstone",
      contentArchives: true,
      variant: norm.variant,
      variantCount: CHALLENGE_SCENARIOS.length,
      start: copy(s.start),
      startOverride: copy(s.start),
      startDir: s.startDir,
      grid: s.grid.slice(),
      terrain: copy(s.terrain),
      town: copy(s.town),
      worldProps: copy(s.props),
      worldLabels: [
        { at: copy(s.start), text: `庆典起点 · 朝${DIR_LABELS[s.startDir] || "东"}` },
        { at: copy(s.breadPositions[0]), text: "农庄物资" },
        { at: copy(s.breadPositions[1]), text: "高台面包" },
        { at: copy(s.town.cannons[0].at), text: "炮台 C1" },
        { at: copy(s.town.balloons[0].path[0]), text: "泡泡怪 B1" },
        { at: copy(s.terrain.switches[0].at), text: "店门开关" },
        { at: copy(s.goalPad), text: "庆典商铺" }
      ],
      townLessonMeta: copy(s.townLessonMeta),
      required: 2,
      targetPositions: copy(s.breadPositions),
      energy: DEFAULT_ENERGY,
      minEnergy: 0,
      limit,
      allowed: ALLOWED.slice(),
      solution: copy(s.referenceSolution),
      solutionFn: [],
      routeChoices: [],
      pythonStudio: null,
      functionEnabled: false,
      debugObserved,
      faultDescriptor: norm.mode === "guided"
        ? { kind: "swapped-aim-and-missing-bread", faulty: copy(s.faulty) }
        : null,
      early,
      semanticConstraints: {
        capability: "stage-one-celebration-capstone",
        initialDirection: s.startDir,
        goalPad: copy(s.goalPad),
        switchAt: copy(s.terrain.switches[0].at),
        gateAt: copy(s.terrain.gates[0].at),
        requiredCollected: 2,
        requireGateOpen: true,
        requireUpload: true,
        requireAdjacentCannon: true,
        requirePopped: 1,
        limit
      }
    };

    if (p && typeof p === "object") {
      draft(p, out);
    }

    const fp = E() && typeof E().fingerprint === "function" ? E().fingerprint(out) : `${REVISION}:${s.key}`;
    out.fingerprint = fp;
    out.early.fingerprint = fp;

    if (E() && p) {
      if (fp !== p.currentFingerprint) {
        E().enter(p, out);
      } else if (p.assisted || (p.hintLevel || 0) > (p.semanticExposures?.[fp]?.hintLevel || 0)) {
        E().expose(p, out, p.hintLevel || 0, p.assisted);
      }
      if (p.semanticExposures?.[fp]?.assisted) {
        p.assisted = true;
      }
      out.exposedBefore = Boolean(p.assisted || p.semanticExposures?.[fp]?.assisted);
      reconcile(p);
    } else {
      out.exposedBefore = Boolean(p && p.assisted);
    }

    out.learningEvidence = {
      fingerprint: fp,
      mode: norm.mode,
      variant: norm.variant,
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
      const dist = Math.abs(Number(c.at.x) - Number(state.x)) + Math.abs(Number(c.at.y) - Number(state.y));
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
        energy: Number(m.energy || DEFAULT_ENERGY),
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
      initialEnergy: Number(m.energy || DEFAULT_ENERGY),
      apiCallLimit: 180,
      allowedFunctions: RUNTIME_ALLOWED,
      town: m.town,
      world: {
        grid: m.grid,
        start: m.startOverride || m.start,
        startDir: m.startDir,
        required: m.required || 2,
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

    let rawExecution;
    try {
      const compiled = await runtime.compile(desc.source);
      const finalState = compiled && compiled.finalState ? compiled.finalState : null;
      const events = compiled && Array.isArray(compiled.events) ? compiled.events : [];
      rawExecution = {
        steps: finalState ? Number(finalState.steps || events.filter((e) => ["move", "turn", "collect", "switch", "upload", "town-aim", "town-fire"].includes(e.type)).length) : 0,
        energy: finalState ? Number(finalState.energy || 0) : Number(m.energy || DEFAULT_ENERGY),
        collected: finalState && Array.isArray(finalState.collectedKeys) ? finalState.collectedKeys.length : 0,
        uploaded: Boolean(finalState && finalState.uploaded),
        source: desc.source,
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
      rawExecution = {
        steps: finalState ? Number(finalState.steps || events.filter((e) => ["move", "turn", "collect", "switch", "upload", "town-aim", "town-fire"].includes(e.type)).length) : 0,
        energy: finalState ? Number(finalState.energy || 0) : Number(m.energy || DEFAULT_ENERGY),
        collected: finalState && Array.isArray(finalState.collectedKeys) ? finalState.collectedKeys.length : 0,
        uploaded: Boolean(finalState && finalState.uploaded),
        source: desc.source,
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

    rawExecution.events = (rawExecution.events || []).map((event) => {
      const step = desc.steps.find((s) => event.line >= s.line && event.line <= s.endLine) || null;
      return {
        ...event,
        programStep: step?.id || null,
        stepLabel: step?.label || ""
      };
    });

    return rawExecution;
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
      gates: s.gates && typeof s.gates === "object" ? { ...s.gates } : {},
      uploaded: Boolean(s.uploaded),
      ticks: s.ticks
    };
  }

  function assess(m, d, execution, assisted = false) {
    const rawEvents = execution && Array.isArray(execution.events) ? execution.events : [];
    const events = rawEvents.map((e) => ({ ...e, state: compactState(e.state) }));
    const finalState = execution && execution.finalState ? execution.finalState : {};
    const town = (execution && execution.finalState && execution.finalState.town) || (execution && execution.town) || m.town || {};

    // Subtask 1: goodsCollected (2 bread from farm + bakery)
    const targets = m.targetPositions || [];
    const collectedKeys = Array.isArray(finalState.collectedKeys) ? finalState.collectedKeys : [];
    const collectEvents = events.filter((e) => e.type === "collect" && !e.failure);
    const goodsCollected = Boolean(
      targets.length === 2 &&
      collectedKeys.length >= 2 &&
      targets.every((pt) => collectedKeys.includes(`${pt.x},${pt.y}`)) &&
      collectEvents.length === 2
    );

    // Subtask 2: balloonPopped (B1 popped via real hit fire event at C1)
    const balloons = Array.isArray(town.balloons) ? town.balloons : [];
    const poppedIds = balloons.filter((b) => b.status === "popped").map((b) => b.id);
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
    const balloonPopped = Boolean(poppedIds.includes(BALLOON_ID) && hitPoppedIds.includes(BALLOON_ID));

    // Subtask 3: shopStocked (SW1 activated -> G1 opened -> uploaded at R and standing on R)
    const goalPad = m.townLessonMeta?.goalPad || m.semanticConstraints?.goalPad;
    const gateOpen = Boolean(finalState.gates && finalState.gates[GATE_ID]);
    const switchEvents = events.filter((e) => e.type === "switch" && (e.openedGates?.includes(GATE_ID) || e.state?.gates?.[GATE_ID]));
    const uploaded = Boolean(finalState.uploaded);
    const uploadEvents = events.filter((e) => e.type === "upload" && !e.failure);
    const atGoal = Boolean(
      goalPad &&
      Number.isFinite(Number(finalState.x)) &&
      Number.isFinite(Number(finalState.y)) &&
      Number(finalState.x) === Number(goalPad.x) &&
      Number(finalState.y) === Number(goalPad.y)
    );
    const shopStocked = Boolean(gateOpen && switchEvents.length >= 1 && uploaded && uploadEvents.length >= 1 && atGoal);

    const failEvent = [...events].reverse().find(
      (e) => e.failure || e.failureKind || e.code || e.type === "collision-fail" || e.type === "fall" || e.type === "action-fail"
    );
    const lastFailure = town.lastFailure || null;
    const rawErrorCode = (execution && execution.errorCode)
      || (lastFailure && (lastFailure.failure || lastFailure.code))
      || (failEvent && (failEvent.failureKind || failEvent.failure || failEvent.code))
      || (failEvent && failEvent.type === "collision-fail" ? "collision-fail" : "")
      || "";
    const errorCode = /^missing-/.test(rawErrorCode) ? "missing-goods" : rawErrorCode;

    const mode = m.early?.mode || (m.early?.independent ? "challenge" : "guided");
    const faultyStarter = Array.isArray(m.townLessonMeta?.faulty) ? m.townLessonMeta.faulty : [];
    const isFaulty = mode === "guided" && sameCommandList(d && d.commands, faultyStarter);
    const observed = mode === "challenge" ? true : Boolean(m.debugObserved);

    const worldSuccess = Boolean(!execution?.error && goodsCollected && balloonPopped && shopStocked);
    const conceptSuccess = Boolean(worldSuccess && observed);
    const success = Boolean(worldSuccess && conceptSuccess);

    let failure = "";
    if (execution && execution.error) {
      if (errorCode === "no-adjacent-cannon") {
        failure = "还没登上青蓝高台站到炮台 C1 紧邻格，不能直接 fire()（no-adjacent-cannon）。";
      } else if (errorCode === "no-aim") {
        failure = "开炮前必须先用 aim(x, y) 指定目标坐标（no-aim）。";
      } else if (errorCode === "out-of-range") {
        failure = "瞄准坐标超出了炮台 C1 的射程范围。";
      } else if (errorCode === "out-of-bounds") {
        failure = "瞄准坐标超出了 9×8 沙盘界内范围。";
      } else if (errorCode === "no-ammo") {
        failure = "炮台炮弹用光了，请减少打空的 aim(x, y) 次数。";
      } else if (errorCode === "missing-goods") {
        failure = "备货不足 2 份！必须先去跨桥农庄与高台面包房收齐 2 份面包，再站上货台 R 执行 upload()。";
      } else if (errorCode === "upload-away-from-relay") {
        failure = "还没进入店门到达庆典货台 R，踩 SW1 开门进 R 再执行 upload()。";
      } else if (errorCode === "empty-collect") {
        failure = "当前位置没有面包备货！请走到农庄或高台面包房面包格再执行 collect()。";
      } else if (errorCode === "duplicate-collect") {
        failure = "这份面包已经拾取过了，请前往另一处取第 2 份。";
      } else if (errorCode === "switch-away") {
        failure = "当前位置没有开关 SW1，请走到广场开关格再执行 activate_switch()。";
      } else if (/门还没有打开/.test(execution.error)) {
        failure = "店门 G1 还没打开！请先站上开关 SW1 执行 activate_switch() 开门再走进货台 R。";
      } else if (/台阶/.test(execution.error)) {
        failure = "高台与地面之间有悬崖落差，必须沿着相连台阶格上下，不能强闯。";
      } else {
        failure = execution.error;
      }
    } else if (!goodsCollected) {
      failure = `备货尚未收齐（当前 ${collectedKeys.length}/2 份）：请跨木桥去农庄、登台阶去高台面包房各拾取 1 份，总步数再多也不能少拿。`;
    } else if (!balloonPopped) {
      if (missCount > 0) {
        failure = "炮弹打空了！aim(x, y) 第 1 格填横坐标列号 x（0..8），第 2 格填纵坐标行号 y（0..7），别把 (x, y) 写反成 (y, x)。";
      } else {
        failure = "静止泡泡怪 B1 还没击破！请登上青蓝高台站到炮台 C1 紧邻格，用 aim(x, y) + fire() 击破 B1。";
      }
    } else if (!gateOpen) {
      failure = "还没有踩下门开关 SW1 执行 activate_switch() 打开店门 G1。";
    } else if (!uploaded) {
      failure = "前两项已完成，但还没有进门站在商铺货台 R 执行 upload() 上架开张。";
    } else if (!atGoal) {
      failure = "商铺已经上架开张，请让 Nova 停在庆典货台 R 上完成营业。";
    } else if (!observed) {
      failure = "三项庆典任务已全部跑通，但引导阶段要求先运行一遍预设故障程序留下调试轨迹！请点「重跑故障方案」运行一次再提交修复。";
    }

    const cmds = Array.isArray(d && d.commands) ? d.commands.map((c, idx) => normalizeCommand(c, idx + 1)) : [];
    const independent = Boolean(!assisted && !m.exposedBefore);
    const model = cmds.map((c) => (c.action === "aim" ? { action: "aim", x: c.x, y: c.y } : { action: c.action }));

    return {
      id: `attempt-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      at: new Date().toISOString(),
      lessonNo: LESSON_NO,
      revision: REVISION,
      contentRevision: REVISION,
      challengeKey: m.early.key,
      mode,
      phase: mode,
      variant: m.variant,
      fingerprint: m.fingerprint,
      ruleVersion: ruleVersion(),
      programModel: model,
      programVersion: E() && typeof E().canonical === "function" ? E().canonical(model) : JSON.stringify(model),
      assisted: Boolean(assisted),
      exposedBefore: Boolean(m.exposedBefore || assisted),
      independent,
      isFaulty,
      observed,
      goodsCollected,
      balloonPopped,
      shopStocked,
      collectedCount: collectedKeys.length,
      poppedCount: poppedIds.length,
      poppedIds,
      hitPoppedIds,
      missCount,
      gateOpen,
      uploaded,
      atGoal,
      windmillFast: Boolean(goodsCollected && atGoal),
      worldSuccess,
      conceptSuccess,
      success,
      errorCode,
      failure,
      steps: execution ? Number(execution.steps || 0) : 0,
      energy: execution ? Number(execution.energy || 0) : Number(m.energy || DEFAULT_ENERGY),
      source: execution?.source || "",
      program: cmds.map((c) => formatStepCode(c)),
      routeProgram: cmds.map((c) => c.action),
      path: [],
      trace: [],
      events: events.slice(-28).map((e) => ({
        type: e.type,
        message: e.message || "",
        stepLabel: e.line ? `第 ${e.line} 行` : "世界",
        failure: e.failure || e.failureKind || e.code || "",
        hit: typeof e.hit === "boolean" ? e.hit : undefined
      })),
      practiceOnly: false,
      targetOrderCorrect: true,
      predictionCorrect: true
    };
  }

  function record(p, attempt) {
    if (!p || !attempt) return p;
    if (!Array.isArray(p.attempts)) p.attempts = [];
    const normalized = {
      ...copy(attempt),
      id: attempt.id || `attempt-${Date.now()}-${p.attempts.length + 1}`,
      trace: [],
      program: Array.isArray(attempt.program) ? attempt.program.slice() : [],
      routeProgram: Array.isArray(attempt.routeProgram) ? attempt.routeProgram.slice() : [],
      path: []
    };
    p.attempts.push(normalized);
    if (p.attempts.length > 30) {
      p.attempts = p.attempts.slice(-30);
    }

    if (normalized.mode === "guided" && normalized.isFaulty && !normalized.success) {
      p.debugRuns = { ...(p.debugRuns || {}), [normalized.challengeKey]: true };
      p.debugObservation = copy(normalized);
    }

    if (normalized.worldSuccess) {
      p.completed = true;
    }

    if (normalized.success) {
      const proofAt = normalized.at || new Date().toISOString();
      if (normalized.mode === "guided") {
        p.guidedComplete = true;
        p.guidedDone = true;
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
    if (act === "faulty") {
      const mode = m && m.early ? m.early.mode : (p && p.phase === "challenge" ? "challenge" : "guided");
      const variant = m ? m.variant : (p ? p.variant : 0);
      const s = scenarioFor(mode, variant);
      pushUndo(d);
      d.commands = mode === "guided"
        ? s.faulty.map((item, idx) => normalizeCommand(item, idx + 1))
        : [];
      d.selected = null;
      d.nextId = d.commands.length + 1;
      saveDraft(p, m, d);
      return {
        reset: true,
        notice: mode === "guided"
          ? "已加载故障庆典方案，请先点击「运行」观察出错过程。"
          : "已清空当前程序，请从零编排独立迁移方案。"
      };
    }

    if (act === "select") {
      const targetId = Number(change.value);
      d.selected = d.selected === targetId ? null : targetId;
      saveDraft(p, m, d);
      return { reset: false, notice: "" };
    }
    if (act === "append-end") {
      d.selected = null;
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
      const limit = Number.isInteger(change.limitOverride) && change.limitOverride > 0
        ? change.limitOverride
        : Number(m?.limit || DEFAULT_LIMIT);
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
      if (idx >= 0) {
        pushUndo(d);
        d.commands.splice(idx, 1);
        if (d.selected === targetId) d.selected = null;
        saveDraft(p, m, d);
        return { reset: true, notice: "" };
      }
      return { reset: false, notice: "" };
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
    if (!attempt) {
      if (m && m.early && m.early.repairing) {
        return "引导任务：先直接点击「运行」跑一遍预设故障方案，观察它缺了哪份面包、为什么打空泡泡，再动手修全套！";
      }
      return "独立迁移：请从零编排 3 项庆典子任务——收齐农庄与面包房 2 份物资、上炮台 C1 击破 B1、踩 SW1 开门进 R 上架开张！";
    }
    if (attempt.mode === "guided" && attempt.isFaulty && !attempt.success) {
      return "已记录故障方案运行轨迹！对照提示可见：少拾了 1 份高台面包且 aim(x, y) 坐标写反。现在动手补齐备货并修好坐标！";
    }
    if (!attempt.success) {
      return attempt.failure || "仍有开业子任务未完成，请核对 3 项完成条再试一次。";
    }
    if (p && p.mastered) {
      return "阶段 1 综合已掌握！你在四色开业庆典中独立串联了跨桥农庄、高台面包房、炮台坐标射击与商铺开张！";
    }
    if (attempt.assisted || (p && p.assisted)) {
      return "参考演示通过（已使用强提示，请切换另一张迁移变体图独立通关以掌握本课）。";
    }
    if (attempt.mode === "guided") {
      return "故障已修好，三线齐开张！接着进入「三线独立迁移」，从零编排全新四色布局吧！";
    }
    return "太棒了！三线开业庆典全部独立完成，商铺灯笼点亮、风车欢快旋转！";
  }

  function authorCommands(modeOrPhase, variant = 0, order = "default") {
    const s = scenarioFor(modeOrPhase, variant);
    const list = order === "alt" && s.altSolution ? s.altSolution : s.referenceSolution;
    return copy(list);
  }

  function reference(m, p, order = "default") {
    const mode = m && m.early ? m.early.mode : (p && p.phase === "challenge" ? "challenge" : "guided");
    const variant = m ? m.variant : (p ? p.variant : 0);
    const s = scenarioFor(mode, variant);
    const d = draft(p, m);
    const chosen = order === "alt" && s.altSolution ? s.altSolution : s.referenceSolution;
    d.commands = chosen.map((item, idx) => normalizeCommand(item, idx + 1));
    d.selected = null;
    d.undo = [];
    d.nextId = d.commands.length + 1;
    saveDraft(p, m, d);
    if (E() && typeof E().expose === "function" && p && m) {
      E().expose(p, m, 3, true);
    }
    return d;
  }

  function ui() {
    return root.CodeQuestTownV23Lesson08UI || null;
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

  root.CodeQuestTownV23Lesson08 = {
    ...adapter,
    LESSON_NO,
    VERSION_KEY,
    DEFAULT_LIMIT,
    MAX_LIMIT,
    ALLOWED_COMMANDS: ALLOWED.slice(),
    ACTIONS: { ...LABELS },
    DIR_LABELS: { ...DIR_LABELS },
    scenarioFor,
    authorCommands
  };

  if (root.CodeQuestStructuredLessons && typeof root.CodeQuestStructuredLessons.registerVariant === "function") {
    root.CodeQuestStructuredLessons.registerVariant(VERSION_KEY, LESSON_NO, adapter);
  }
})(typeof globalThis !== "undefined" ? globalThis : window);
