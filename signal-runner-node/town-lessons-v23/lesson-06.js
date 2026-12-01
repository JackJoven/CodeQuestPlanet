// 归属工单：13 · v2.3 第 6 课（四色盛大集市开张 · 跨桥农庄与高台面包房双路备货）
// 注册为 ?ver=2.3 变体，保持默认路由第 6 课完全不变。
(function (root) {
  "use strict";

  const LESSON_NO = 6;
  const VERSION_KEY = "2.3";
  const revision = "2.3-06.1";
  const DEFAULT_LIMIT = 34;
  const MAX_LIMIT = 56;
  const DIRS = ["N", "E", "S", "W"];
  const ALLOWED_COMMANDS = ["move", "left", "right", "collect", "switch", "upload"];

  const ACTIONS = {
    move: { label: "前进", code: "move()", kind: "move" },
    left: { label: "左转", code: "turn_left()", kind: "turn" },
    right: { label: "右转", code: "turn_right()", kind: "turn" },
    collect: { label: "拾取面包", code: "collect()", kind: "collect" },
    switch: { label: "开店门", code: "activate_switch()", kind: "switch" },
    upload: { label: "上架开张", code: "upload()", kind: "upload" }
  };

  const ALLOWED_FUNCTIONS = new Set([
    "move",
    "turn_left",
    "turn_right",
    "collect",
    "activate_switch",
    "upload"
  ]);

  const DIR_LABELS = { N: "北", E: "东", S: "南", W: "西" };

  const E = () => root.CodeQuestEvidence;
  const copy = (value) => E().clone(value);

  function normalizeAction(value) {
    const raw = String(value || "").trim();
    if (raw === "turn_left") return "left";
    if (raw === "turn_right") return "right";
    if (raw === "activate_switch") return "switch";
    return ALLOWED_COMMANDS.includes(raw) ? raw : null;
  }

  function makeZones(grid, resolver) {
    const zones = {};
    for (let y = 0; y < grid.length; y += 1) {
      const row = grid[y] || "";
      for (let x = 0; x < row.length; x += 1) {
        const ch = row[x];
        if (ch === "_" || ch === " " || ch === "~") continue;
        const zone = resolver(x, y, ch);
        if (zone) zones[`${x},${y}`] = zone;
      }
    }
    return zones;
  }

  function buildScenarioGuided() {
    // 9×8 四色盛大集市开张沙盘（引导构造，起点 S(4,3) 朝北 N）：
    // 西翼：plank-bridge(3,3) 跨南北小溪进绿地 farm（windmill + farm-plot）取农庄面包 #1 (1,3)；
    // 东翼：沿 stairs(5,3)->(6,3) 登 Height=1 露台，在冒烟 bakery(7,2) 前取热面包 #2 (7,3)；
    // 南翼：暖沙 plaza（SW 点缀青蓝 fort 城堡/炮塔/靶牌），踩开关 SW1(4,5) 打开木门 G1(4,6)，进主摊 R(5,6)（shop-live + stall）执行 upload()！
    const grid = [
      "_##~####_",
      "###~s####",
      "#gg~sssg#",
      "#BssSsBs#",
      "~~~~s###_",
      "_##ss###_",
      "_###sRs#_",
      "__#####__"
    ];
    const start = { x: 4, y: 3 };
    const startDir = "N";
    const goalPad = { x: 5, y: 6 };
    const farmBread = { x: 1, y: 3 };
    const bakeryBread = { x: 7, y: 3 };
    const switchAt = { x: 4, y: 5 };
    const gateAt = { x: 4, y: 6 };
    const bridges = [{ at: { x: 3, y: 3 }, axis: "x" }];
    const heights = {
      "6,2": 1, "7,2": 1,
      "6,3": 1, "7,3": 1
    };
    const stairs = [{ from: { x: 5, y: 3 }, to: { x: 6, y: 3 } }];
    const switches = [{ id: "SW1", at: switchAt }];
    const gates = [{ id: "G1", at: gateAt, switchId: "SW1" }];

    const props = [
      { kind: "plank-bridge", at: { x: 3, y: 3 }, axis: "x" },
      { kind: "windmill", at: { x: 1, y: 1 }, goalPad, requiredCollected: 2 },
      { kind: "farm-plot", at: { x: 1, y: 2 }, unlockAt: 1 },
      { kind: "farm-plot", at: { x: 2, y: 2 }, unlockAt: 2, goalPad, requireArrival: true },
      { kind: "pines", at: { x: 1, y: 0 } },
      { kind: "pines", at: { x: 2, y: 0 } },
      { kind: "pines", at: { x: 0, y: 1 } },
      { kind: "field", at: { x: 2, y: 1 } },
      { kind: "pines", at: { x: 0, y: 2 } },
      { kind: "pines", at: { x: 0, y: 3 } },
      { kind: "crates", at: { x: 4, y: 0 } },
      { kind: "house-blue", at: { x: 5, y: 0 } },
      { kind: "crates", at: { x: 5, y: 1 } },
      { kind: "pines", at: { x: 6, y: 0 } },
      { kind: "pines", at: { x: 7, y: 0 } },
      { kind: "crates", at: { x: 6, y: 1 } },
      { kind: "pines", at: { x: 7, y: 1 } },
      { kind: "pines", at: { x: 8, y: 1 } },
      { kind: "bakery", at: { x: 7, y: 2 } },
      { kind: "pines", at: { x: 8, y: 2 } },
      { kind: "crates", at: { x: 8, y: 3 } },
      { kind: "crates", at: { x: 5, y: 4 } },
      { kind: "crates", at: { x: 6, y: 4 } },
      { kind: "pines", at: { x: 7, y: 4 } },
      { kind: "castle", at: { x: 1, y: 5 } },
      { kind: "cannon", at: { x: 2, y: 5 } },
      { kind: "pines", at: { x: 1, y: 6 } },
      { kind: "target", at: { x: 2, y: 6 } },
      { kind: "crates", at: { x: 3, y: 6 } },
      { kind: "crates", at: { x: 2, y: 7 } },
      { kind: "pines", at: { x: 3, y: 7 } },
      { kind: "shop-live", at: { x: 5, y: 5 } },
      { kind: "stall", at: { x: 6, y: 5 } },
      { kind: "house", at: { x: 7, y: 5 } },
      { kind: "crates", at: { x: 7, y: 6 } },
      { kind: "crates", at: { x: 4, y: 7 } },
      { kind: "crates", at: { x: 5, y: 7 } },
      { kind: "pines", at: { x: 6, y: 7 } }
    ];

    const zones = makeZones(grid, (x, y) => {
      if (x <= 3 && y <= 3) return "farm";
      if (x >= 4 && x <= 5 && y <= 3) return "workshop";
      if (x <= 3 && y >= 5) return "fort";
      return "plaza";
    });

    const refCommandsBridgeFirst = [
      "left", "move", "move", "move", "collect",
      "right", "right", "move", "move", "move",
      "move", "move", "move", "collect",
      "left", "left", "move", "move", "move",
      "left", "move", "move", "switch",
      "move", "left", "move", "upload"
    ];

    const refCommandsStairsFirst = [
      "right", "move", "move", "move", "collect",
      "left", "left", "move", "move", "move",
      "move", "move", "move", "collect",
      "right", "right", "move", "move", "move",
      "right", "move", "move", "switch",
      "move", "left", "move", "upload"
    ];

    return {
      title: "四色盛大集市开张",
      goal: "先跨西木桥进农庄、登东石阶去烤面包房收齐 2 份备货（先后顺序任选），再去南街按开关 SW1 开门，站上商铺主摊 R 上架亮灯开张！",
      grid,
      start,
      startDir,
      goalPad,
      switchAt,
      gateAt,
      farmBread,
      bakeryBread,
      breadSpots: [
        { ...farmBread, source: "farm", label: "农庄备货" },
        { ...bakeryBread, source: "bakery", label: "面包房备货" }
      ],
      bridges,
      energy: 38,
      limit: 32,
      terrain: {
        version: "1.8",
        heights,
        stairs,
        portals: [],
        switches,
        gates
      },
      town: {
        version: VERSION_KEY,
        diorama: true,
        collectibleKind: "bread",
        zones
      },
      props,
      worldLabels: [
        { at: start, text: "集市路口 · 朝北" },
        { at: farmBread, text: "农庄货品" },
        { at: bakeryBread, text: "热面包" },
        { at: switchAt, text: "店门开关" },
        { at: goalPad, text: "集市主摊" }
      ],
      refOrders: {
        bridgeFirst: refCommandsBridgeFirst,
        stairsFirst: refCommandsStairsFirst
      },
      hints: [
        "先把复杂开张任务拆成 3 段：1. 收齐西翼农庄与东翼高台面包房 2 份货品；2. 走到南街开关 SW1 执行 activate_switch() 开门；3. 进门站在主摊 R 执行 upload()。",
        "先西后东（先过木桥再爬石阶）与先东后西（先爬石阶再过木桥）都能通关！注意过门前必须先按 SW1，攀高台必须走 (5,3)→(6,3) 石阶。",
        "局部示例（先西后东）：左转 → 前进×3 → 拾取面包 → 右转×2 → 前进×6（回中心再上东台）→ 拾取面包 → 左转×2 → 前进×3 → 左转南下至开关开店门……"
      ]
    };
  }

  function buildScenarioVariant0() {
    // 变体 0（9×8，起点朝东 E）：
    // 北翼：跨南北向 plank-bridge(4,2) 进北岸 farm 取农庄货品 (4,1)；
    // 南翼：沿 stairs(4,4)->(4,5) 登 Height=1 南台在 bakery(5,6) 旁取热面包 (4,6)；
    // 东翼：暖沙 plaza 踩 SW1(5,3) 开 G1(6,3) 进 R(7,3)（shop-live(7,2) + stall(8,2)），SW 点缀青蓝 fort。
    const grid = [
      "_#######_",
      "##g#Bg###",
      "~~~~s~###",
      "_#ssSssR#",
      "_##ss###_",
      "_##sss##_",
      "_###Bg##_",
      "__#####__"
    ];
    const start = { x: 4, y: 3 };
    const startDir = "E";
    const goalPad = { x: 7, y: 3 };
    const farmBread = { x: 4, y: 1 };
    const bakeryBread = { x: 4, y: 6 };
    const switchAt = { x: 5, y: 3 };
    const gateAt = { x: 6, y: 3 };
    const bridges = [{ at: { x: 4, y: 2 }, axis: "z" }];
    const heights = {
      "4,5": 1, "5,5": 1,
      "4,6": 1, "5,6": 1
    };
    const stairs = [{ from: { x: 4, y: 4 }, to: { x: 4, y: 5 } }];
    const switches = [{ id: "SW1", at: switchAt }];
    const gates = [{ id: "G1", at: gateAt, switchId: "SW1" }];

    const props = [
      { kind: "plank-bridge", at: { x: 4, y: 2 }, axis: "z" },
      { kind: "windmill", at: { x: 3, y: 1 }, goalPad, requiredCollected: 2 },
      { kind: "farm-plot", at: { x: 2, y: 1 }, unlockAt: 1 },
      { kind: "farm-plot", at: { x: 5, y: 1 }, unlockAt: 2, goalPad, requireArrival: true },
      { kind: "pines", at: { x: 1, y: 0 } },
      { kind: "field", at: { x: 2, y: 0 } },
      { kind: "pines", at: { x: 3, y: 0 } },
      { kind: "pines", at: { x: 4, y: 0 } },
      { kind: "pines", at: { x: 5, y: 0 } },
      { kind: "pines", at: { x: 0, y: 1 } },
      { kind: "pines", at: { x: 1, y: 1 } },
      { kind: "pines", at: { x: 6, y: 0 } },
      { kind: "pines", at: { x: 7, y: 0 } },
      { kind: "crates", at: { x: 6, y: 1 } },
      { kind: "house", at: { x: 7, y: 1 } },
      { kind: "pines", at: { x: 8, y: 1 } },
      { kind: "crates", at: { x: 6, y: 2 } },
      { kind: "shop-live", at: { x: 7, y: 2 } },
      { kind: "stall", at: { x: 8, y: 2 } },
      { kind: "house-blue", at: { x: 1, y: 3 } },
      { kind: "crates", at: { x: 8, y: 3 } },
      { kind: "castle", at: { x: 1, y: 4 } },
      { kind: "cannon", at: { x: 2, y: 4 } },
      { kind: "crates", at: { x: 5, y: 4 } },
      { kind: "pines", at: { x: 6, y: 4 } },
      { kind: "crates", at: { x: 7, y: 4 } },
      { kind: "target", at: { x: 1, y: 5 } },
      { kind: "crates", at: { x: 2, y: 5 } },
      { kind: "crates", at: { x: 6, y: 5 } },
      { kind: "pines", at: { x: 7, y: 5 } },
      { kind: "pines", at: { x: 1, y: 6 } },
      { kind: "crates", at: { x: 2, y: 6 } },
      { kind: "pines", at: { x: 3, y: 6 } },
      { kind: "bakery", at: { x: 5, y: 6 } },
      { kind: "crates", at: { x: 6, y: 6 } },
      { kind: "pines", at: { x: 7, y: 6 } },
      { kind: "crates", at: { x: 2, y: 7 } },
      { kind: "pines", at: { x: 3, y: 7 } },
      { kind: "crates", at: { x: 4, y: 7 } },
      { kind: "crates", at: { x: 5, y: 7 } },
      { kind: "pines", at: { x: 6, y: 7 } }
    ];

    const zones = makeZones(grid, (x, y) => {
      if (y <= 1 && x <= 5) return "farm";
      if (x === 4 && y === 2) return "farm";
      if (x <= 3 && y >= 4) return "fort";
      if (x <= 4 && y === 3) return "workshop";
      if (x === 4 && y === 4) return "workshop";
      return "plaza";
    });

    const refCommandsBridgeFirst = [
      "left", "move", "move", "collect",
      "left", "left", "move", "move", "move", "move", "move", "collect",
      "left", "left", "move", "move", "move",
      "right", "move", "switch", "move", "move", "upload"
    ];

    const refCommandsStairsFirst = [
      "right", "move", "move", "move", "collect",
      "left", "left", "move", "move", "move", "move", "move", "collect",
      "left", "left", "move", "move",
      "left", "move", "switch", "move", "move", "upload"
    ];

    return {
      title: "南北桥阶 · 东街集市开张",
      goal: "Nova 从工坊朝东出发！先跨北桥进农庄、登南阶去面包房收齐 2 份备货，再去东街踩 SW1 开门并在主摊 R 上架开张。",
      grid,
      start,
      startDir,
      goalPad,
      switchAt,
      gateAt,
      farmBread,
      bakeryBread,
      breadSpots: [
        { ...farmBread, source: "farm", label: "农庄备货" },
        { ...bakeryBread, source: "bakery", label: "面包房备货" }
      ],
      bridges,
      energy: 36,
      limit: 30,
      terrain: {
        version: "1.8",
        heights,
        stairs,
        portals: [],
        switches,
        gates
      },
      town: {
        version: VERSION_KEY,
        diorama: true,
        collectibleKind: "bread",
        zones
      },
      props,
      worldLabels: [
        { at: start, text: "工坊 · 朝东" },
        { at: farmBread, text: "农庄货品" },
        { at: bakeryBread, text: "热面包" },
        { at: switchAt, text: "店门开关" },
        { at: goalPad, text: "集市主摊" }
      ],
      refOrders: {
        bridgeFirst: refCommandsBridgeFirst,
        stairsFirst: refCommandsStairsFirst
      },
      hints: [
        "这局木桥在北边、石阶在南边、集市商铺在东边，先北后南或先南后北都可以。",
        "去东侧商铺的走廊里 SW1 在 (5,3)、G1 在 (6,3)，站上 SW1 先按开关再进门上架。",
        "局部示例（先北后南）：左转 → 前进×2 → 拾取面包 → 左转×2 → 前进×5（下南台）→ 拾取面包 → 回中路口右转去东街……"
      ]
    };
  }

  function buildScenarioVariant1() {
    // 变体 1（9×8，起点朝西 W）：
    // 西翼：沿 stairs(3,4)->(2,4) 登 Height=1 西台在 bakery(1,3) 前取热面包 (1,4)；
    // 东翼：跨东西向 plank-bridge(5,4) 进东岸 farm（windmill + farm-plot）取农庄货品 (7,4)；
    // 北翼：暖沙 plaza 踩 SW1(4,1) 左转开 G1(3,1) 进主摊 R(2,1)（shop-live(2,0) + stall(3,0)），南侧点缀 fort。
    const grid = [
      "_####~##_",
      "#sRss~###",
      "####s~###",
      "#gsss~g##",
      "#BssSssBg",
      "_###s~###",
      "_####~##_",
      "__###~#__"
    ];
    const start = { x: 4, y: 4 };
    const startDir = "W";
    const goalPad = { x: 2, y: 1 };
    const bakeryBread = { x: 1, y: 4 };
    const farmBread = { x: 7, y: 4 };
    const switchAt = { x: 4, y: 1 };
    const gateAt = { x: 3, y: 1 };
    const bridges = [{ at: { x: 5, y: 4 }, axis: "x" }];
    const heights = {
      "1,3": 1, "2,3": 1,
      "1,4": 1, "2,4": 1
    };
    const stairs = [{ from: { x: 3, y: 4 }, to: { x: 2, y: 4 } }];
    const switches = [{ id: "SW1", at: switchAt }];
    const gates = [{ id: "G1", at: gateAt, switchId: "SW1" }];

    const props = [
      { kind: "plank-bridge", at: { x: 5, y: 4 }, axis: "x" },
      { kind: "windmill", at: { x: 7, y: 3 }, goalPad, requiredCollected: 2 },
      { kind: "farm-plot", at: { x: 6, y: 3 }, unlockAt: 1 },
      { kind: "farm-plot", at: { x: 8, y: 4 }, unlockAt: 2, goalPad, requireArrival: true },
      { kind: "pines", at: { x: 1, y: 0 } },
      { kind: "shop-live", at: { x: 2, y: 0 } },
      { kind: "stall", at: { x: 3, y: 0 } },
      { kind: "house", at: { x: 4, y: 0 } },
      { kind: "pines", at: { x: 6, y: 0 } },
      { kind: "pines", at: { x: 7, y: 0 } },
      { kind: "crates", at: { x: 0, y: 1 } },
      { kind: "pines", at: { x: 6, y: 1 } },
      { kind: "crates", at: { x: 7, y: 1 } },
      { kind: "pines", at: { x: 8, y: 1 } },
      { kind: "pines", at: { x: 0, y: 2 } },
      { kind: "crates", at: { x: 1, y: 2 } },
      { kind: "crates", at: { x: 2, y: 2 } },
      { kind: "crates", at: { x: 3, y: 2 } },
      { kind: "pines", at: { x: 6, y: 2 } },
      { kind: "field", at: { x: 7, y: 2 } },
      { kind: "pines", at: { x: 8, y: 2 } },
      { kind: "pines", at: { x: 0, y: 3 } },
      { kind: "bakery", at: { x: 1, y: 3 } },
      { kind: "pines", at: { x: 8, y: 3 } },
      { kind: "crates", at: { x: 0, y: 4 } },
      { kind: "castle", at: { x: 1, y: 5 } },
      { kind: "cannon", at: { x: 2, y: 5 } },
      { kind: "target", at: { x: 3, y: 5 } },
      { kind: "pines", at: { x: 6, y: 5 } },
      { kind: "crates", at: { x: 7, y: 5 } },
      { kind: "pines", at: { x: 8, y: 5 } },
      { kind: "pines", at: { x: 1, y: 6 } },
      { kind: "crates", at: { x: 2, y: 6 } },
      { kind: "pines", at: { x: 3, y: 6 } },
      { kind: "house-blue", at: { x: 4, y: 6 } },
      { kind: "pines", at: { x: 6, y: 6 } },
      { kind: "pines", at: { x: 7, y: 6 } },
      { kind: "crates", at: { x: 2, y: 7 } },
      { kind: "pines", at: { x: 3, y: 7 } },
      { kind: "crates", at: { x: 4, y: 7 } },
      { kind: "pines", at: { x: 6, y: 7 } }
    ];

    const zones = makeZones(grid, (x, y) => {
      if (x >= 5) return "farm";
      if (y >= 5 && x <= 3) return "fort";
      if ((x === 3 || x === 4) && y >= 3) return "workshop";
      return "plaza";
    });

    const refCommandsStairsFirst = [
      "move", "move", "move", "collect",
      "right", "right", "move", "move", "move",
      "move", "move", "move", "collect",
      "left", "left", "move", "move", "move",
      "right", "move", "move", "move", "switch",
      "left", "move", "move", "upload"
    ];

    const refCommandsBridgeFirst = [
      "right", "right", "move", "move", "move", "collect",
      "left", "left", "move", "move", "move",
      "move", "move", "move", "collect",
      "right", "right", "move", "move", "move",
      "left", "move", "move", "move", "switch",
      "left", "move", "move", "upload"
    ];

    return {
      title: "东西易位 · 北街集市开张",
      goal: "木桥换到东翼、石阶与面包房换到西翼，商铺搬到北街！朝西出发收齐 2 份备货（顺序任选），再北上按 SW1 开门进主摊 R 上架。",
      grid,
      start,
      startDir,
      goalPad,
      switchAt,
      gateAt,
      farmBread,
      bakeryBread,
      breadSpots: [
        { ...farmBread, source: "farm", label: "农庄备货" },
        { ...bakeryBread, source: "bakery", label: "面包房备货" }
      ],
      bridges,
      energy: 40,
      limit: 34,
      terrain: {
        version: "1.8",
        heights,
        stairs,
        portals: [],
        switches,
        gates
      },
      town: {
        version: VERSION_KEY,
        diorama: true,
        collectibleKind: "bread",
        zones
      },
      props,
      worldLabels: [
        { at: start, text: "工坊 · 朝西" },
        { at: bakeryBread, text: "热面包" },
        { at: farmBread, text: "农庄货品" },
        { at: switchAt, text: "店门开关" },
        { at: goalPad, text: "集市主摊" }
      ],
      refOrders: {
        bridgeFirst: refCommandsBridgeFirst,
        stairsFirst: refCommandsStairsFirst
      },
      hints: [
        "这局起点朝西正对西侧面包房石阶，背后东侧才是跨河木桥与农庄。",
        "向北走 3 格到 SW1(4,1) 开店门后，记得左转朝西经过 G1(3,1) 到达主摊 R(2,1)。",
        "局部示例（先西阶后东桥）：前进×3 → 拾取面包 → 右转×2 → 前进×6（过东桥到农庄）→ 拾取面包 → 返回中心路口右转北上……"
      ]
    };
  }

  function buildScenarioVariant2() {
    // 变体 2（9×8，起点朝南 S）：
    // 南翼：跨东西向 creek 上的 plank-bridge(4,4) 进南岸 farm 取农庄货品 (4,6)；
    // 西翼：沿 stairs(3,3)->(2,3) 登 Height=1 西台在 bakery(1,2) 前取热面包 (1,3)；
    // 东翼：暖沙 plaza 东行踩 SW1(6,3) 左转北上开 G1(6,2) 再右转进主摊 R(7,2)（shop-live(7,1) + stall(8,1)），北侧点缀 fort。
    const grid = [
      "_#######_",
      "####s####",
      "#gsss#sR#",
      "#BssSss##",
      "~~~~s~~~~",
      "_##gs###_",
      "_###Bg##_",
      "__#####__"
    ];
    const start = { x: 4, y: 3 };
    const startDir = "S";
    const goalPad = { x: 7, y: 2 };
    const farmBread = { x: 4, y: 6 };
    const bakeryBread = { x: 1, y: 3 };
    const switchAt = { x: 6, y: 3 };
    const gateAt = { x: 6, y: 2 };
    const bridges = [{ at: { x: 4, y: 4 }, axis: "z" }];
    const heights = {
      "1,2": 1, "2,2": 1,
      "1,3": 1, "2,3": 1
    };
    const stairs = [{ from: { x: 3, y: 3 }, to: { x: 2, y: 3 } }];
    const switches = [{ id: "SW1", at: switchAt }];
    const gates = [{ id: "G1", at: gateAt, switchId: "SW1" }];

    const props = [
      { kind: "plank-bridge", at: { x: 4, y: 4 }, axis: "z" },
      { kind: "windmill", at: { x: 3, y: 6 }, goalPad, requiredCollected: 2 },
      { kind: "farm-plot", at: { x: 3, y: 5 }, unlockAt: 1 },
      { kind: "farm-plot", at: { x: 5, y: 6 }, unlockAt: 2, goalPad, requireArrival: true },
      { kind: "pines", at: { x: 1, y: 0 } },
      { kind: "pines", at: { x: 2, y: 0 } },
      { kind: "cannon", at: { x: 3, y: 0 } },
      { kind: "castle", at: { x: 4, y: 0 } },
      { kind: "target", at: { x: 5, y: 0 } },
      { kind: "pines", at: { x: 6, y: 0 } },
      { kind: "pines", at: { x: 7, y: 0 } },
      { kind: "pines", at: { x: 0, y: 1 } },
      { kind: "pines", at: { x: 1, y: 1 } },
      { kind: "crates", at: { x: 2, y: 1 } },
      { kind: "house-blue", at: { x: 3, y: 1 } },
      { kind: "crates", at: { x: 5, y: 1 } },
      { kind: "crates", at: { x: 6, y: 1 } },
      { kind: "shop-live", at: { x: 7, y: 1 } },
      { kind: "stall", at: { x: 8, y: 1 } },
      { kind: "pines", at: { x: 0, y: 2 } },
      { kind: "bakery", at: { x: 1, y: 2 } },
      { kind: "crates", at: { x: 5, y: 2 } },
      { kind: "crates", at: { x: 8, y: 2 } },
      { kind: "crates", at: { x: 0, y: 3 } },
      { kind: "house", at: { x: 7, y: 3 } },
      { kind: "pines", at: { x: 8, y: 3 } },
      { kind: "pines", at: { x: 1, y: 5 } },
      { kind: "crates", at: { x: 2, y: 5 } },
      { kind: "field", at: { x: 5, y: 5 } },
      { kind: "pines", at: { x: 6, y: 5 } },
      { kind: "pines", at: { x: 7, y: 5 } },
      { kind: "pines", at: { x: 1, y: 6 } },
      { kind: "pines", at: { x: 2, y: 6 } },
      { kind: "crates", at: { x: 6, y: 6 } },
      { kind: "pines", at: { x: 7, y: 6 } },
      { kind: "crates", at: { x: 2, y: 7 } },
      { kind: "pines", at: { x: 3, y: 7 } },
      { kind: "crates", at: { x: 4, y: 7 } },
      { kind: "pines", at: { x: 5, y: 7 } },
      { kind: "pines", at: { x: 6, y: 7 } }
    ];

    const zones = makeZones(grid, (x, y) => {
      if (y >= 4) return "farm";
      if (x >= 3 && x <= 5 && y <= 1 && !(x === 4 && y === 1)) return "fort";
      if (x >= 3 && x <= 4 && y >= 1 && y <= 3) return "workshop";
      return "plaza";
    });

    const refCommandsBridgeFirst = [
      "move", "move", "move", "collect",
      "left", "left", "move", "move", "move",
      "left", "move", "move", "move", "collect",
      "right", "right", "move", "move", "move",
      "move", "move", "switch",
      "left", "move", "right", "move", "upload"
    ];

    const refCommandsStairsFirst = [
      "right", "move", "move", "move", "collect",
      "right", "right", "move", "move", "move",
      "right", "move", "move", "move", "collect",
      "left", "left", "move", "move", "move",
      "right", "move", "move", "switch",
      "left", "move", "right", "move", "upload"
    ];

    return {
      title: "南桥西阶 · 转角商铺开张",
      goal: "朝南出发！跨南木桥进农庄、攀西石阶去烤面包房收齐 2 份备货（顺序任选），再往东踩 SW1(6,3) 左拐进门，右拐站上 R(7,2) 上架开张。",
      grid,
      start,
      startDir,
      goalPad,
      switchAt,
      gateAt,
      farmBread,
      bakeryBread,
      breadSpots: [
        { ...farmBread, source: "farm", label: "农庄备货" },
        { ...bakeryBread, source: "bakery", label: "面包房备货" }
      ],
      bridges,
      energy: 40,
      limit: 34,
      terrain: {
        version: "1.8",
        heights,
        stairs,
        portals: [],
        switches,
        gates
      },
      town: {
        version: VERSION_KEY,
        diorama: true,
        collectibleKind: "bread",
        zones
      },
      props,
      worldLabels: [
        { at: start, text: "工坊 · 朝南" },
        { at: farmBread, text: "农庄货品" },
        { at: bakeryBread, text: "热面包" },
        { at: switchAt, text: "店门开关" },
        { at: goalPad, text: "集市主摊" }
      ],
      refOrders: {
        bridgeFirst: refCommandsBridgeFirst,
        stairsFirst: refCommandsStairsFirst
      },
      hints: [
        "起点朝南面对木桥，右手边是西翼面包房石阶，左手边是通往东街开关的路。",
        "到达 SW1(6,3) 按下开关后，需先左转朝北穿过 G1(6,2)，再右转朝东踏上主摊 R(7,2)。",
        "局部示例（先南桥后西阶）：前进×3 → 拾取面包 → 左转×2 → 前进×3 → 左转 → 前进×3 → 拾取面包 → 回中心直走东街至 SW1……"
      ]
    };
  }

  function scenario(phase, variant = 0) {
    if (phase !== "challenge") {
      return buildScenarioGuided();
    }
    const idx = (((Number(variant) || 0) % 3) + 3) % 3;
    if (idx === 1) return buildScenarioVariant1();
    if (idx === 2) return buildScenarioVariant2();
    return buildScenarioVariant0();
  }

  function authorCommands(phase, variant = 0, order = "bridgeFirst") {
    const s = scenario(phase, variant);
    const list = (s.refOrders && s.refOrders[order]) || s.refOrders?.bridgeFirst || [];
    return list.map((action, index) => ({
      id: index + 1,
      action
    }));
  }

  function draft(p) {
    p.townDrafts ||= {};
    const phase = p.phase === "challenge" ? "challenge" : "guided";
    const variant = phase === "challenge" ? (((Number(p.variant) || 0) % 3) + 3) % 3 : 0;
    const taskKey = `${phase}-${variant}`;
    if (!p.townDrafts[taskKey] || typeof p.townDrafts[taskKey] !== "object") {
      p.townDrafts[taskKey] = { commands: [], selected: null, undo: null, nextId: 1 };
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
    return d;
  }

  function programModel(d) {
    return {
      commands: (d?.commands || []).map((c) => ({ action: normalizeAction(c.action) })).filter((c) => c.action)
    };
  }

  function buildMeta(s) {
    const findAt = (kind) => s.props.find((prop) => prop.kind === kind)?.at || null;
    const farmPlots = s.props
      .filter((prop) => prop.kind === "farm-plot")
      .map((prop) => ({
        at: copy(prop.at),
        unlockAt: Number(prop.unlockAt || 1),
        requireArrival: Boolean(prop.requireArrival)
      }));
    const decor = s.props
      .filter((prop) => !["plank-bridge", "windmill", "farm-plot", "shop-live", "bakery", "stall"].includes(prop.kind))
      .map((prop) => ({ kind: prop.kind, at: copy(prop.at) }));
    return {
      title: s.title,
      goalPad: copy(s.goalPad),
      switchAt: copy(s.switchAt),
      gateAt: copy(s.gateAt),
      shopAt: copy(findAt("shop-live")),
      stallAt: copy(findAt("stall")),
      bakeryAt: copy(findAt("bakery")),
      windmillAt: copy(findAt("windmill")),
      breadSpots: copy(s.breadSpots),
      bridges: copy(s.bridges),
      farmPlots,
      decor,
      refOrders: copy(s.refOrders)
    };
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
            foundationDrafts: copy(p.foundationDrafts || {})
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
    const phase = p.phase === "challenge" ? "challenge" : "guided";
    const variant = phase === "challenge" ? (((Number(p.variant) || 0) % 3) + 3) % 3 : 0;
    const independent = phase === "challenge";
    const limit = Number.isInteger(options?.limitOverride) && options.limitOverride > 0
      ? options.limitOverride
      : (s.limit || DEFAULT_LIMIT);
    const breadPositions = [copy(s.farmBread), copy(s.bakeryBread)];
    const required = breadPositions.length;

    const m = {
      ...base,
      lessonNo: LESSON_NO,
      contentRevision: revision,
      lessonMode: "v23-town-segments",
      grid: s.grid.slice(),
      startOverride: copy(s.start),
      startDir: s.startDir,
      targetPositions: breadPositions,
      required,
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
      worldLabels: copy(s.worldLabels),
      semanticConstraints: {
        capability: "segmented-market-opening",
        initialDirection: s.startDir,
        goalPad: copy(s.goalPad),
        switchAt: copy(s.switchAt),
        gateAt: copy(s.gateAt),
        requiredCollected: required,
        requireGateOpen: true,
        requireUpload: true,
        allowBothOrders: true,
        limit
      },
      faultDescriptor: null,
      townLessonMeta: buildMeta(s),
      early: {
        v18: true,
        independent,
        repairing: false,
        requiresUpload: true,
        key: `${revision}-${phase}-${variant}`,
        title: s.title,
        goal: s.goal,
        rule: "分三段完成集市开张：① 双路备货（跨桥农庄与高台面包房顺序任选，收齐 2 份）；② 踩开关 SW1 执行 activate_switch() 开木门 G1；③ 进门站在主摊 R 执行 upload()，整座商铺摆满面包亮起金灯笼！",
        phaseLabels: ["双路备货开张", "分段迁移挑战"],
        mainStarter: [],
        functionStarter: [],
        faulty: [],
        targets: s.breadSpots.map((spot) => ({ x: spot.x, y: spot.y, label: spot.label })),
        prediction: { options: [] },
        hints: s.hints.slice()
      }
    };

    draft(p);
    const fp = E().fingerprint(m);
    m.early.fingerprint = fp;
    if (fp !== p.currentFingerprint) {
      E().enter(p, m);
    } else if (p.assisted || (p.hintLevel || 0) > (p.semanticExposures?.[fp]?.hintLevel || 0)) {
      E().expose(p, m, p.hintLevel || 0, p.assisted);
    }
    p.mastered = E().stateGate(p, revision).mastered;
    return m;
  }

  function describeProgram(m, d, preview = false) {
    const commands = Array.isArray(d?.commands) ? d.commands : [];
    const limit = Number.isInteger(m?.limit) && m.limit > 0 ? m.limit : DEFAULT_LIMIT;
    if (!preview && commands.length === 0) {
      throw new Error("请先从左侧点一条指令卡，加入程序。");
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

  function program(m, d, preview = false) {
    return describeProgram(m, d, preview);
  }

  function source(m, d) {
    return describeProgram(m, d, false).source;
  }

  async function compile(m, d, Sk = root.Sk) {
    const desc = describeProgram(m, d, false);
    const runtime = root.CodeQuestPythonRuntime.create({
      Sk,
      initialEnergy: m.energy,
      apiCallLimit: 160,
      allowedFunctions: ALLOWED_FUNCTIONS,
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
      gates: s.gates && typeof s.gates === "object" ? { ...s.gates } : {},
      uploaded: Boolean(s.uploaded),
      ticks: s.ticks
    };
  }

  function inferCollectionOrder(collectEvents, meta) {
    if (!collectEvents.length) return "none";
    const spots = meta?.breadSpots || [];
    const farmSpot = spots.find((s) => s.source === "farm");
    const bakerySpot = spots.find((s) => s.source === "bakery");
    const first = collectEvents[0]?.state;
    if (!first) return "unknown";
    if (farmSpot && Number(first.x) === farmSpot.x && Number(first.y) === farmSpot.y) return "bridge-first";
    if (bakerySpot && Number(first.x) === bakerySpot.x && Number(first.y) === bakerySpot.y) return "stairs-first";
    return "custom";
  }

  function assess(m, d, execution, assisted = false) {
    const rawEvents = execution?.events || [];
    const events = rawEvents.map((event) => ({ ...event, state: compactState(event.state) }));
    const finalState = execution?.finalState || {};
    const collectedKeys = Array.isArray(finalState.collectedKeys) ? finalState.collectedKeys : [];
    const targets = m.targetPositions || [];
    const required = Number(m.required || targets.length || 2);
    const goalPad = m.townLessonMeta?.goalPad || m.semanticConstraints?.goalPad;
    const gateId = m.terrain?.gates?.[0]?.id || "G1";

    const collectedAll = targets.length > 0
      && collectedKeys.length >= required
      && targets.every((pt) => collectedKeys.includes(`${pt.x},${pt.y}`));
    const gateOpen = Boolean(finalState.gates?.[gateId]);
    const uploaded = Boolean(finalState.uploaded);
    const atGoal = Boolean(
      goalPad
      && Number.isFinite(Number(finalState.x))
      && Number.isFinite(Number(finalState.y))
      && Number(finalState.x) === Number(goalPad.x)
      && Number(finalState.y) === Number(goalPad.y)
    );

    const worldSuccess = Boolean(!execution?.error && collectedAll && gateOpen && uploaded && atGoal);

    const collectEvents = events.filter((e) => e.type === "collect" && !e.failure);
    const switchEvents = events.filter((e) => e.type === "switch" && (e.openedGates?.includes(gateId) || e.state?.gates?.[gateId]));
    const uploadEvents = events.filter((e) => e.type === "upload" && !e.failure);

    const lastCollectIdx = collectEvents.length ? events.indexOf(collectEvents.at(-1)) : -1;
    const firstSwitchIdx = switchEvents.length ? events.indexOf(switchEvents[0]) : -1;
    const firstUploadIdx = uploadEvents.length ? events.indexOf(uploadEvents[0]) : -1;

    const orderValid = lastCollectIdx >= 0
      && firstSwitchIdx >= 0
      && firstUploadIdx > lastCollectIdx
      && firstUploadIdx > firstSwitchIdx;

    const conceptSuccess = Boolean(
      collectedAll
      && collectEvents.length === targets.length
      && switchEvents.length >= 1
      && uploadEvents.length >= 1
      && gateOpen
      && uploaded
      && atGoal
      && orderValid
    );

    const failEvent = [...events].reverse().find(
      (e) => e.failure || e.failureKind || e.type === "collision-fail" || e.type === "fall" || e.type === "action-fail"
    );
    const errorCode = failEvent?.failureKind || failEvent?.failure || (failEvent?.type === "collision-fail" ? "collision-fail" : "");

    let failure = execution?.error || "";
    if (!failure && !collectedAll) {
      failure = `还差 ${Math.max(1, required - collectedKeys.length)} 份备货没有拾取，请从跨桥农庄与高台面包房各取 1 份。`;
    } else if (!failure && !gateOpen) {
      failure = "还没有踩上店门开关 SW1 执行 activate_switch() 打开木门 G1。";
    } else if (!failure && !uploaded) {
      failure = "备货已齐并打开了店门，但还没有站上主摊 R 执行 upload() 上架开张。";
    } else if (!failure && !atGoal) {
      failure = "商铺已经上架开张，请让 Nova 停在主摊 R 上完成营业。";
    } else if (!failure && !conceptSuccess) {
      failure = "请依次完成「双路备货 → 开闸进店 → 货台开张」三段任务。";
    }

    const collectionOrder = inferCollectionOrder(collectEvents, m.townLessonMeta);
    const model = programModel(d);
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
      collectionOrder,
      segmentEvidence: {
        collectedCount: collectedKeys.length,
        requiredCount: required,
        collectedAll,
        collectionOrder,
        gateOpen,
        uploaded,
        atGoal,
        shopStocked: uploaded,
        windmillFast: collectedAll && atGoal,
        orderValid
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
        capability: "segmented-market-opening",
        requiredCollected: required,
        requireGateOpen: true,
        requireUpload: true,
        allowBothOrders: true
      }),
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
      selected: d.selected,
      nextId: d.nextId
    };
  }

  function edit(m, p, { action, field, value, limitOverride } = {}) {
    void field;
    const d = draft(p);
    const limit = Number.isInteger(limitOverride) && limitOverride > 0
      ? limitOverride
      : (Number.isInteger(m?.limit) && m.limit > 0 ? m.limit : DEFAULT_LIMIT);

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
      return `Nova 当前朝${DIR_LABELS[m.startDir] || "北"}：先收齐农庄与面包房 2 份备货（顺序任选），再踩 SW1 开店门，最后到主摊 R 上架开张！`;
    }
    if (!attempt.success) {
      if (attempt.errorCode === "empty-collect") {
        return "这里没有备货！请先走到农庄货品或面包房热面包格再执行 collect()。";
      }
      if (attempt.errorCode === "duplicate-collect") {
        return "这份备货已经拾取过了，请去另一翼取第 2 份。";
      }
      if (attempt.errorCode === "switch-away") {
        return "当前位置没有开关 SW1，先走到集市走廊的开关格再执行 activate_switch()。";
      }
      if (attempt.errorCode === "missing-beacons") {
        return "备货不足 2 份！必须先在跨桥农庄与高台面包房收齐 2 份物资，再到主摊 R 执行 upload()。";
      }
      if (attempt.errorCode === "upload-away-from-relay") {
        return "Nova 还没有到达店门内的集市主摊 R，进门站上货台再执行 upload()。";
      }
      if (/门还没有打开/.test(attempt.failure || "")) {
        return "店门 G1 还没打开！先站上开关 SW1 执行 activate_switch() 开门，才能走进主摊 R。";
      }
      if (/台阶/.test(attempt.failure || "")) {
        return "高台与地面之间有悬崖落差，必须沿着石阶格上下，不能强闯。";
      }
      if (["terrain", "collision-fail", "wall", "side-edge"].includes(attempt.errorCode) || /没有可通行的地面/.test(attempt.failure || "")) {
        return "Nova 走到了水边、围墙或木箱处，请检查转向与步数并沿着木桥、石阶和走廊前进。";
      }
      return attempt.failure || "请按「双路备货 → 开闸进店 → 货台开张」三段检查程序。";
    }
    if (p.mastered) {
      return "本课已掌握！你已在不同四色集市沙盘中独立完成双路备货、开闸进店与商铺上架开张！";
    }
    if (m.early?.independent) {
      return attempt.assisted || p.assisted
        ? "借助参考程序或强提示完成了本图，点「换一个等价版本」独立完成即可掌握。"
        : "迁移完成！整座商铺摆满面包果篮、灯笼亮起啦，再练一图巩固或前往下一课吧！";
    }
    return attempt.assisted
      ? "商铺已经摆满面包亮起金灯笼！本图使用过帮助，点「下一步：分段迁移挑战」独立完成即可掌握。"
      : "开张大吉！商铺摆满面包果篮、金灯笼亮起！接着进入「分段迁移挑战」迎接新布局。";
  }

  function reference(m, p, order = "bridgeFirst") {
    const d = draft(p);
    d.commands = authorCommands(p.phase, p.variant, order);
    d.nextId = d.commands.length + 1;
    d.selected = null;
    d.undo = null;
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
    render: (m, p, context) => root.CodeQuestTownV23Lesson06UI.render(m, p, context),
    builder: (m, p, context) => root.CodeQuestTownV23Lesson06UI.builder(m, p, context),
    edit,
    feedback,
    reference
  };

  root.CodeQuestTownV23Lesson06 = {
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
    describeProgram,
    ...adapter
  };

  root.CodeQuestStructuredLessons.registerVariant(VERSION_KEY, LESSON_NO, adapter);
})(typeof globalThis !== "undefined" ? globalThis : window);
