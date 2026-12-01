// 归属工单：09 · v2.3 第 3 课（悬崖石阶 vs 河岸双桥去面包房 · 路线成本课程适配器）
// 注册为 ?ver=2.3 变体，保持默认路由 1.8-03.1 完全不变。
(function (root) {
  "use strict";

  const LESSON_NO = 3;
  const VERSION_KEY = "2.3";
  const revision = "2.3-03.1";
  const DEFAULT_LIMIT = 20;
  const MAX_LIMIT = 64;
  const ALLOWED = ["move", "left", "right", "collect"];

  const ACTIONS = {
    move: { label: "前进", code: "move()", kind: "move" },
    left: { label: "左转", code: "turn_left()", kind: "turn" },
    right: { label: "右转", code: "turn_right()", kind: "turn" },
    collect: { label: "拾取面包", code: "collect()", kind: "collect" }
  };

  const ALLOWED_FUNCTIONS = new Set(["move", "turn_left", "turn_right", "collect"]);

  const E = () => root.CodeQuestEvidence;
  const copy = (value) => E().clone(value);

  function normalizeAction(value) {
    const raw = String(value || "").trim();
    if (raw === "turn_left") return "left";
    if (raw === "turn_right") return "right";
    return ALLOWED.includes(raw) ? raw : null;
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

  function scenarioGuided() {
    const grid = [
      "__#####g#_",
      "_#####gBs#",
      "_#ggggggs#",
      "#ggg~~~~s~",
      "#g##~###s#",
      "#Ssssssss#",
      "####~####_",
      "____~_____"
    ];
    const start = { x: 1, y: 5 };
    const target = { x: 7, y: 1 };
    const heights = {
      "2,2": 1, "3,2": 1, "4,2": 1, "5,2": 1, "6,2": 1, "7,2": 1,
      "6,1": 1, "7,1": 1, "7,0": 1
    };
    const stairs = [
      { from: { x: 3, y: 3 }, to: { x: 3, y: 2 } },
      { from: { x: 8, y: 1 }, to: { x: 7, y: 1 } }
    ];
    const bridges = [
      { at: { x: 4, y: 5 }, axis: "x" },
      { at: { x: 8, y: 3 }, axis: "z" }
    ];
    const corridors = {
      stair: ["1,4", "1,3", "2,3", "3,3", "2,2", "3,2", "4,2", "5,2", "6,2", "7,2", "6,1"],
      flat: ["2,5", "3,5", "4,5", "5,5", "6,5", "7,5", "8,5", "8,4", "8,3", "8,2", "8,1"]
    };
    const stairSet = new Set(corridors.stair);
    const flatSet = new Set(corridors.flat);
    const zones = makeZones(grid, (x, y) => {
      const key = `${x},${y}`;
      if (stairSet.has(key)) {
        return x <= 3 ? "fort" : "farm";
      }
      if (flatSet.has(key)) {
        return x <= 5 ? "workshop" : "plaza";
      }
      if (y <= 1 && x <= 4) return "fort";
      if (y <= 1 && x <= 6) return "farm";
      if (y <= 1 && x >= 7) return "plaza";
      if (x <= 5) return "workshop";
      return "plaza";
    });
    const props = [
      ...bridges.map((b) => ({ kind: "plank-bridge", at: b.at, axis: b.axis })),
      { kind: "bakery", at: { x: 7, y: 0 }, facing: "S" },
      { kind: "house", at: { x: 0, y: 5 }, facing: "E" },
      { kind: "castle", at: { x: 3, y: 1 }, facing: "S" },
      { kind: "target", at: { x: 2, y: 1 }, facing: "S" },
      { kind: "cannon", at: { x: 0, y: 3 }, facing: "E" },
      { kind: "pines", at: { x: 1, y: 2 } },
      { kind: "pines", at: { x: 4, y: 1 } },
      { kind: "field", at: { x: 5, y: 1 } },
      { kind: "windmill", at: { x: 5, y: 0 }, facing: "S" },
      { kind: "blacksmith", at: { x: 5, y: 4 }, facing: "S" },
      { kind: "stall", at: { x: 7, y: 4 }, facing: "S" },
      { kind: "crates", at: { x: 2, y: 6 } },
      { kind: "crates", at: { x: 6, y: 4 } },
      { kind: "house-blue", at: { x: 9, y: 4 }, facing: "W" }
    ];
    const routes = {
      stair: {
        id: "stair",
        label: "石阶近道",
        summary: "经青蓝哨塔与农场石阶上山",
        commands: [
          "left", "move", "move", "right", "move", "move",
          "left", "move", "right", "move", "move", "move", "move",
          "left", "move", "collect"
        ],
        moves: 10,
        turns: 5,
        total: 16
      },
      flat: {
        id: "flat",
        label: "河岸双桥",
        summary: "沿工坊广场跨两座木桥去面包房",
        commands: [
          "move", "move", "move", "move", "move", "move", "move",
          "left", "move", "move", "move", "move",
          "left", "move", "collect"
        ],
        moves: 12,
        turns: 2,
        total: 15
      }
    };
    return {
      title: "悬崖石阶 vs 河岸双桥",
      objective: "moves",
      goal: "先选出「前进次数最少」的路线，再编排程序走去山顶面包房前拾取面包。",
      rule: "成本按真实执行计数：前进、左转、右转、拾取各算 1 条；台阶跨步仍只算 1 次前进，无台阶的高差不能强闯。",
      grid,
      start,
      startDir: "E",
      target,
      energy: 36,
      limit: DEFAULT_LIMIT,
      terrain: { version: "1.8", heights, stairs, portals: [], switches: [], gates: [] },
      town: { version: "2.3", diorama: true, collectibleKind: "bread", zones },
      bridges,
      corridors,
      routes,
      props,
      worldLabels: [
        { at: start, text: "村口起点" },
        { at: { x: 3, y: 2 }, text: "石阶近道" },
        { at: { x: 8, y: 3 }, text: "河岸双桥" },
        { at: target, text: "面包房前" }
      ],
      hints: [
        "本阶段要比的是「前进次数最少」，先数两条路线各自需要走多少格。",
        "石阶近道只需 10 次前进（5 次转向），河岸双桥要 12 次前进（2 次转向）。记得选好对应计划再按该路线编程。",
        "选定「石阶近道」：左转走 2 格到 (1,3) → 右转走 2 格到 (3,3) → 左转上石阶到 (3,2) → 右转走 4 格到 (7,2) → 左转走 1 格到面包格执行 collect()。"
      ]
    };
  }

  function scenarioVariant0() {
    const grid = [
      "_#g#####__",
      "#sBgg####_",
      "#s##g####_",
      "~s~~ggg~~#",
      "#s#~~gggg#",
      "#s##~###g#",
      "#sssssssS#",
      "_###~####_"
    ];
    const start = { x: 8, y: 6 };
    const target = { x: 2, y: 1 };
    const heights = {
      "2,0": 1, "2,1": 1, "3,1": 1, "4,1": 1,
      "4,2": 1, "4,3": 1, "5,3": 1, "6,3": 1, "5,4": 1
    };
    const stairs = [
      { from: { x: 6, y: 4 }, to: { x: 6, y: 3 } },
      { from: { x: 1, y: 1 }, to: { x: 2, y: 1 } }
    ];
    const bridges = [
      { at: { x: 4, y: 6 }, axis: "x" },
      { at: { x: 1, y: 3 }, axis: "z" }
    ];
    const corridors = {
      stair: ["8,5", "8,4", "7,4", "6,4", "5,4", "6,3", "5,3", "4,3", "4,2", "4,1", "3,1"],
      flat: ["7,6", "6,6", "5,6", "4,6", "3,6", "2,6", "1,6", "1,5", "1,4", "1,3", "1,2", "1,1"]
    };
    const stairSet = new Set(corridors.stair);
    const flatSet = new Set(corridors.flat);
    const zones = makeZones(grid, (x, y) => {
      const key = `${x},${y}`;
      if (stairSet.has(key)) {
        return x >= 6 || y >= 4 ? "fort" : "farm";
      }
      if (flatSet.has(key)) {
        return x >= 4 ? "workshop" : "plaza";
      }
      if (x >= 5 && y <= 4) return "fort";
      if (x >= 3 && x <= 4 && y <= 2) return "farm";
      if (x >= 5 && y >= 5) return "workshop";
      return "plaza";
    });
    const props = [
      ...bridges.map((b) => ({ kind: "plank-bridge", at: b.at, axis: b.axis })),
      { kind: "bakery", at: { x: 2, y: 0 }, facing: "S" },
      { kind: "house", at: { x: 9, y: 6 }, facing: "W" },
      { kind: "blacksmith", at: { x: 5, y: 5 }, facing: "S" },
      { kind: "stall", at: { x: 2, y: 5 }, facing: "S" },
      { kind: "crates", at: { x: 2, y: 7 } },
      { kind: "house-blue", at: { x: 0, y: 5 }, facing: "E" },
      { kind: "castle", at: { x: 5, y: 2 }, facing: "S" },
      { kind: "target", at: { x: 7, y: 2 }, facing: "W" },
      { kind: "cannon", at: { x: 8, y: 2 }, facing: "W" },
      { kind: "pines", at: { x: 3, y: 2 } },
      { kind: "field", at: { x: 3, y: 0 } },
      { kind: "windmill", at: { x: 5, y: 0 }, facing: "S" }
    ];
    const routes = {
      stair: {
        id: "stair",
        label: "石阶近道",
        summary: "经要塞台阶与果园平台折返",
        commands: [
          "right", "move", "move", "left", "move", "move",
          "right", "move", "left", "move", "move",
          "right", "move", "move", "left", "move", "move", "collect"
        ],
        moves: 11,
        turns: 6,
        total: 18
      },
      flat: {
        id: "flat",
        label: "河岸双桥",
        summary: "沿南街跨双木桥直行少转弯",
        commands: [
          "move", "move", "move", "move", "move", "move", "move",
          "right", "move", "move", "move", "move", "move",
          "right", "move", "collect"
        ],
        moves: 13,
        turns: 2,
        total: 16
      }
    };
    return {
      title: "河岸南街双桥（总指令最少）",
      objective: "total",
      goal: "优化目标改为「全部指令最少」。重新比较两条路线的前进与转向总数再编程。",
      rule: "转向也会消耗 1 条指令；总指令 = 前进 + 左转/右转 + 拾取。必须先选计划再按该走廊实跑。",
      grid,
      start,
      startDir: "W",
      target,
      energy: 36,
      limit: DEFAULT_LIMIT,
      terrain: { version: "1.8", heights, stairs, portals: [], switches: [], gates: [] },
      town: { version: "2.3", diorama: true, collectibleKind: "bread", zones },
      bridges,
      corridors,
      routes,
      props,
      worldLabels: [
        { at: start, text: "东村起点" },
        { at: { x: 6, y: 3 }, text: "石阶近道" },
        { at: { x: 1, y: 3 }, text: "河岸双桥" },
        { at: target, text: "面包房前" }
      ],
      hints: [
        "目标变成「全部指令最少」时，每次左转/右转也要算 1 条指令。",
        "石阶近道虽然只有 11 次前进，但要转 6 次弯（共 18 条）；河岸双桥直行只转 2 次弯（共 16 条）。",
        "选定「河岸双桥」：向西直走 7 格过第一座木桥到 (1,6) → 右转往北走 5 格过第二座木桥到 (1,1) → 右转走 1 格上台阶到面包格 collect()。"
      ]
    };
  }

  function scenarioVariant1() {
    const grid = [
      "_###~####_",
      "#Ssssssss#",
      "#g##~###s#",
      "#ggg~~~~s~",
      "##gggg#gs#",
      "_###gggBs#",
      "_########_",
      "__######__"
    ];
    const start = { x: 1, y: 1 };
    const target = { x: 7, y: 5 };
    const heights = {
      "2,4": 1, "3,4": 1, "4,4": 1, "5,4": 1,
      "4,5": 1, "5,5": 1, "6,5": 1, "7,5": 1, "7,4": 1
    };
    const stairs = [
      { from: { x: 3, y: 3 }, to: { x: 3, y: 4 } },
      { from: { x: 8, y: 5 }, to: { x: 7, y: 5 } }
    ];
    const bridges = [
      { at: { x: 4, y: 1 }, axis: "x" },
      { at: { x: 8, y: 3 }, axis: "z" }
    ];
    const corridors = {
      stair: ["1,2", "1,3", "2,3", "3,3", "2,4", "3,4", "4,4", "5,4", "4,5", "5,5", "6,5"],
      flat: ["2,1", "3,1", "4,1", "5,1", "6,1", "7,1", "8,1", "8,2", "8,3", "8,4", "8,5"]
    };
    const stairSet = new Set(corridors.stair);
    const flatSet = new Set(corridors.flat);
    const zones = makeZones(grid, (x, y) => {
      const key = `${x},${y}`;
      if (stairSet.has(key)) {
        return x <= 3 ? "fort" : "farm";
      }
      if (flatSet.has(key)) {
        return x <= 6 ? "workshop" : "plaza";
      }
      if (y >= 5 && x <= 3) return "fort";
      if (y >= 5 && x <= 6) return "farm";
      if (x <= 5) return "workshop";
      return "plaza";
    });
    const props = [
      ...bridges.map((b) => ({ kind: "plank-bridge", at: b.at, axis: b.axis })),
      { kind: "bakery", at: { x: 7, y: 4 }, facing: "S" },
      { kind: "house", at: { x: 0, y: 1 }, facing: "E" },
      { kind: "blacksmith", at: { x: 5, y: 2 }, facing: "N" },
      { kind: "stall", at: { x: 7, y: 2 }, facing: "N" },
      { kind: "crates", at: { x: 2, y: 0 } },
      { kind: "house-blue", at: { x: 9, y: 4 }, facing: "W" },
      { kind: "castle", at: { x: 1, y: 5 }, facing: "E" },
      { kind: "cannon", at: { x: 2, y: 6 }, facing: "N" },
      { kind: "target", at: { x: 0, y: 3 }, facing: "E" },
      { kind: "pines", at: { x: 4, y: 6 } },
      { kind: "field", at: { x: 5, y: 6 } },
      { kind: "windmill", at: { x: 6, y: 6 }, facing: "N" }
    ];
    const routes = {
      stair: {
        id: "stair",
        label: "石阶近道",
        summary: "10 前进 + 5 转向，总成本 16",
        commands: [
          "move", "move", "left", "move", "move",
          "right", "move", "left", "move", "move",
          "right", "move", "left", "move", "move", "collect"
        ],
        moves: 10,
        turns: 5,
        total: 16
      },
      flat: {
        id: "flat",
        label: "河岸双桥",
        summary: "12 前进 + 3 转向，总成本 16",
        commands: [
          "left", "move", "move", "move", "move", "move", "move", "move",
          "right", "move", "move", "move", "move",
          "right", "move", "collect"
        ],
        moves: 12,
        turns: 3,
        total: 16
      }
    };
    return {
      title: "北岸双桥等成本挑战（16 = 16）",
      objective: "tie",
      goal: "两条路线现在都需要 16 条指令。任选一条作为计划，但实跑路线与成本必须与计划一致。",
      rule: "等成本时两方案都最优，关键在于「言行一致」：不能选 A 走 B，也不能在路上多余折返。",
      grid,
      start,
      startDir: "S",
      target,
      energy: 36,
      limit: DEFAULT_LIMIT,
      terrain: { version: "1.8", heights, stairs, portals: [], switches: [], gates: [] },
      town: { version: "2.3", diorama: true, collectibleKind: "bread", zones },
      bridges,
      corridors,
      routes,
      props,
      worldLabels: [
        { at: start, text: "西北起点" },
        { at: { x: 3, y: 4 }, text: "石阶近道" },
        { at: { x: 8, y: 3 }, text: "河岸双桥" },
        { at: target, text: "面包房前" }
      ],
      hints: [
        "本图石阶近道（10+5+1=16）与河岸双桥（12+3+1=16）总成本完全相等。",
        "选哪条都可以通关，但你的行前计划必须与实际走过的走廊完全对应，且总指令不超过 16。",
        "例如选「河岸双桥」：从朝南起点先左转朝东走 7 格过北桥到 (8,1) → 右转往南走 4 格过东桥到 (8,5) → 右转上台阶到 (7,5) 执行 collect()。"
      ]
    };
  }

  function scenarioVariant2() {
    const grid = [
      "_####~###_",
      "##sssssss#",
      "_gB##~##s#",
      "##ggg~~~s~",
      "####ggg#s#",
      "######ggS#",
      "_########_",
      "__######__"
    ];
    const start = { x: 8, y: 5 };
    const target = { x: 2, y: 2 };
    const heights = {
      "6,4": 1, "5,4": 1, "4,4": 1, "2,1": 1,
      "4,3": 2, "3,3": 2, "2,3": 2, "2,2": 2, "1,2": 2
    };
    const stairs = [
      { from: { x: 6, y: 5 }, to: { x: 6, y: 4 } },
      { from: { x: 4, y: 4 }, to: { x: 4, y: 3 } },
      { from: { x: 3, y: 1 }, to: { x: 2, y: 1 } },
      { from: { x: 2, y: 1 }, to: { x: 2, y: 2 } }
    ];
    const bridges = [
      { at: { x: 8, y: 3 }, axis: "z" },
      { at: { x: 5, y: 1 }, axis: "x" }
    ];
    const corridors = {
      stair: ["7,5", "6,5", "6,4", "5,4", "4,4", "4,3", "3,3", "2,3"],
      flat: ["8,4", "8,3", "8,2", "8,1", "7,1", "6,1", "5,1", "4,1", "3,1", "2,1"]
    };
    const stairSet = new Set(corridors.stair);
    const flatSet = new Set(corridors.flat);
    const zones = makeZones(grid, (x, y) => {
      const key = `${x},${y}`;
      if (stairSet.has(key)) {
        return x >= 5 ? "fort" : "farm";
      }
      if (flatSet.has(key)) {
        return x >= 7 ? "workshop" : "plaza";
      }
      if (x >= 5 && y >= 4) return "fort";
      if (x <= 4 && y >= 2) return "farm";
      if (x >= 7) return "workshop";
      return "plaza";
    });
    const props = [
      ...bridges.map((b) => ({ kind: "plank-bridge", at: b.at, axis: b.axis })),
      { kind: "bakery", at: { x: 1, y: 2 }, facing: "E" },
      { kind: "house", at: { x: 9, y: 5 }, facing: "W" },
      { kind: "blacksmith", at: { x: 6, y: 2 }, facing: "N" },
      { kind: "stall", at: { x: 4, y: 2 }, facing: "N" },
      { kind: "crates", at: { x: 7, y: 0 } },
      { kind: "house-blue", at: { x: 9, y: 1 }, facing: "W" },
      { kind: "castle", at: { x: 3, y: 4 }, facing: "N" },
      { kind: "cannon", at: { x: 4, y: 5 }, facing: "N" },
      { kind: "target", at: { x: 7, y: 4 }, facing: "E" },
      { kind: "pines", at: { x: 1, y: 3 } },
      { kind: "field", at: { x: 2, y: 4 } },
      { kind: "windmill", at: { x: 3, y: 5 }, facing: "N" }
    ];
    const routes = {
      stair: {
        id: "stair",
        label: "石阶近道",
        summary: "连登 1 层与 2 层双台阶，步数最少",
        commands: [
          "left", "move", "move", "right", "move",
          "left", "move", "move", "right", "move",
          "left", "move", "move", "right", "move", "collect"
        ],
        moves: 9,
        turns: 6,
        total: 16
      },
      flat: {
        id: "flat",
        label: "河岸双桥",
        summary: "绕过东桥与北桥再连续爬坡",
        commands: [
          "move", "move", "move", "move",
          "left", "move", "move", "move", "move", "move", "move",
          "left", "move", "collect"
        ],
        moves: 11,
        turns: 2,
        total: 14
      }
    };
    return {
      title: "双台阶山顶面包坊（前进最少）",
      objective: "moves",
      goal: "面前的山顶升至 2 层高台，优化目标切回「前进次数最少」。重新比较双台阶近道与绕桥大道再编程。",
      rule: "遇到 2 层高台时，必须逐级沿着相连台阶从 0 层 → 1 层 → 2 层攀登；先比前进次数再编码。",
      grid,
      start,
      startDir: "N",
      target,
      energy: 36,
      limit: DEFAULT_LIMIT,
      terrain: { version: "1.8", heights, stairs, portals: [], switches: [], gates: [] },
      town: { version: "2.3", diorama: true, collectibleKind: "bread", zones },
      bridges,
      corridors,
      routes,
      props,
      worldLabels: [
        { at: start, text: "东南起点" },
        { at: { x: 4, y: 3 }, text: "双台阶近道" },
        { at: { x: 5, y: 1 }, text: "河岸双桥" },
        { at: target, text: "2层面包房" }
      ],
      hints: [
        "别惯性选总指令少的平路——本图目标已切回「前进次数最少」。",
        "双台阶石阶近道只需 9 次前进（连登 1 层与 2 层台阶）；河岸双桥要 11 次前进。",
        "选定「石阶近道」：先左转朝西走 2 格到 (6,5) → 右转上 1 层台阶到 (6,4) → 左转走 2 格到 (4,4) → 右转上 2 层台阶到 (4,3) → 左转走 2 格到 (2,3) → 右转进面包格 collect()。"
      ]
    };
  }

  function scenario(phase, variant = 0) {
    if (phase === "challenge") {
      const idx = (((Number(variant) || 0) % 3) + 3) % 3;
      if (idx === 0) return scenarioVariant0();
      if (idx === 1) return scenarioVariant1();
      return scenarioVariant2();
    }
    return scenarioGuided();
  }

  function draft(p) {
    const phase = p.phase === "challenge" ? "challenge" : "guided";
    const variant = phase === "challenge" ? (((Number(p.variant) || 0) % 3) + 3) % 3 : 0;
    const key = `${phase}-${variant}`;
    p.townDrafts ||= {};
    if (!p.townDrafts[key]) {
      p.townDrafts[key] = {
        commands: [],
        selected: null,
        nextId: 1,
        undo: null,
        plan: null
      };
    }
    const d = p.townDrafts[key];
    d.commands = Array.isArray(d.commands)
      ? d.commands
        .map((c) => ({ id: Number(c?.id), action: normalizeAction(c?.action) }))
        .filter((c) => Number.isInteger(c.id) && c.id > 0 && c.action)
        .slice(0, MAX_LIMIT)
      : [];
    d.nextId = Math.max(Number(d.nextId) || 1, 1, ...d.commands.map((c) => Number(c.id) + 1));
    if (!d.commands.some((c) => c.id === d.selected)) d.selected = null;
    if (!["stair", "flat"].includes(d.plan)) d.plan = null;
    return d;
  }

  function programModel(d) {
    return {
      plan: d.plan || null,
      commands: (d.commands || []).map((c) => ({ id: c.id, action: c.action }))
    };
  }

  function archiveOldRevision(p) {
    if (p.contentRevision === revision) return;
    if (p.contentRevision) {
      p.contentArchives = {
        ...p.contentArchives,
        [p.contentRevision]: {
          attempts: copy(p.attempts || []),
          guidedEvidence: copy(p.guidedEvidence || null),
          repairEvidence: copy(p.repairEvidence || null),
          transferEvidence: copy(p.transferEvidence || {}),
          townDrafts: copy(p.townDrafts || {}),
          navigationDrafts: copy(p.navigationDrafts || {})
        }
      };
    }
    Object.assign(p, {
      contentRevision: revision,
      phase: "guided",
      variant: 0,
      townDrafts: {},
      mastered: false,
      completed: false,
      guidedComplete: false,
      guidedEvidence: null,
      repairEvidence: null,
      transferEvidence: {},
      explanationEvidence: null,
      attempts: []
    });
  }

  function mission(base, p, options = {}) {
    archiveOldRevision(p);
    p.attempts = (p.attempts || []).filter((a) => a.contentRevision === revision);

    const s = scenario(p.phase, p.variant);
    const limit = Number.isInteger(options?.limitOverride) && options.limitOverride > 0
      ? options.limitOverride
      : s.limit;
    const phase = p.phase === "challenge" ? "challenge" : "guided";
    const variant = phase === "challenge" ? (((Number(p.variant) || 0) % 3) + 3) % 3 : 0;

    const optimalMoves = Math.min(s.routes.stair.moves, s.routes.flat.moves);
    const optimalTotal = Math.min(s.routes.stair.total, s.routes.flat.total);

    const m = {
      ...base,
      lessonNo: LESSON_NO,
      contentRevision: revision,
      lessonMode: "v23-town-route-cost",
      grid: s.grid,
      startOverride: copy(s.start),
      startDir: s.startDir,
      targetPositions: [copy(s.target)],
      required: 1,
      energy: s.energy,
      terrain: copy(s.terrain),
      town: copy(s.town),
      worldProps: copy(s.props || []),
      worldLabels: copy(s.worldLabels || []),
      allowed: [],
      limit,
      functionEnabled: false,
      solution: [],
      solutionFn: [],
      pythonStudio: null,
      routeChoices: [],
      semanticConstraints: {
        capability: "route-cost",
        objective: s.objective,
        limit,
        optimalMoves,
        optimalTotal
      },
      faultDescriptor: null,
      townLessonMeta: {
        title: s.title,
        objective: s.objective,
        bridges: copy(s.bridges || []),
        corridors: copy(s.corridors),
        routes: copy(s.routes)
      },
      early: {
        v18: true,
        independent: phase === "challenge",
        repairing: false,
        key: `${revision}-${phase}-${variant}`,
        requiresUpload: false,
        title: s.title,
        goal: s.goal,
        rule: s.rule,
        mainStarter: [],
        functionStarter: [],
        faulty: [],
        phaseLabels: ["选路对比与规划", "优化目标迁移"],
        targets: [{ ...copy(s.target), label: "面包" }],
        prediction: { options: [] },
        hints: s.hints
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

  function describeProgram(m, d, preview = false) {
    const commands = d.commands || [];
    const limit = Number.isInteger(m?.limit) && m.limit > 0 ? m.limit : DEFAULT_LIMIT;
    if (!preview && !d.plan) {
      throw new Error("先在上方选择你计划走的路线（石阶近道或河岸双桥）。");
    }
    if (!preview && !commands.length) {
      throw new Error("先点一条指令卡，加入程序。");
    }
    if (!preview && commands.length > limit) {
      throw new Error(`最多放 ${limit} 条指令。`);
    }
    const lines = [];
    const steps = [];
    commands.forEach((item, index) => {
      const action = normalizeAction(item?.action);
      const info = action ? ACTIONS[action] : null;
      if (!info) throw new Error(`第 ${index + 1} 条指令无效。`);
      lines.push(info.code);
      steps.push({
        id: `command-${item.id}`,
        commandId: item.id,
        index,
        kind: info.kind,
        action,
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
      apiCallLimit: 120,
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
      const result = await runtime.compile(desc.source);
      execution = { source: desc.source, events: result.events, finalState: result.finalState, error: null };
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
      ticks: s.ticks,
      collected: Boolean(s.collected),
      collectedKeys: Array.isArray(s.collectedKeys) ? s.collectedKeys.slice() : []
    };
  }

  function identifyCorridor(visitedPoints, meta) {
    const stairSet = new Set(meta?.corridors?.stair || []);
    const flatSet = new Set(meta?.corridors?.flat || []);
    let touchedStair = false;
    let touchedFlat = false;
    for (const pt of visitedPoints) {
      const key = `${pt.x},${pt.y}`;
      if (stairSet.has(key)) touchedStair = true;
      if (flatSet.has(key)) touchedFlat = true;
    }
    if (touchedStair && !touchedFlat) return "stair";
    if (touchedFlat && !touchedStair) return "flat";
    if (touchedStair && touchedFlat) return "mixed";
    return "custom";
  }

  function assess(m, d, execution, assisted = false) {
    const rawEvents = execution.events || [];
    const events = rawEvents.map((event) => ({ ...event, state: compactState(event.state) }));
    const finalState = execution.finalState || {};
    const target = m.targetPositions[0];
    const atTarget = Number(finalState.x) === Number(target.x) && Number(finalState.y) === Number(target.y);
    const targetKey = `${target.x},${target.y}`;
    const collectedBread = Array.isArray(finalState.collectedKeys)
      && finalState.collectedKeys.includes(targetKey)
      && finalState.collectedKeys.length >= 1;
    const worldSuccess = !execution.error && atTarget && collectedBread;

    const visitedPoints = [{ x: Number(m.startOverride.x), y: Number(m.startOverride.y) }];
    for (const evt of rawEvents) {
      if (evt.type === "move" && evt.state && Number.isFinite(Number(evt.state.x)) && Number.isFinite(Number(evt.state.y))) {
        visitedPoints.push({ x: Number(evt.state.x), y: Number(evt.state.y) });
      }
    }

    const moves = rawEvents.filter((e) => e.type === "move").length;
    const turns = rawEvents.filter((e) => e.type === "turn").length;
    const collects = rawEvents.filter((e) => e.type === "collect").length;
    const costs = { moves, turns, collects, total: moves + turns + collects };

    const meta = m.townLessonMeta;
    const actualRoute = identifyCorridor(visitedPoints, meta);
    const objective = m.semanticConstraints.objective;
    const expectedRoutes = objective === "moves" ? ["stair"] : objective === "tie" ? ["stair", "flat"] : ["flat"];
    const routeMatchesPlan = Boolean(d.plan && actualRoute === d.plan);
    const routeMatchesObjective = expectedRoutes.includes(actualRoute);
    const chosenRouteMeta = meta.routes[actualRoute] || null;
    const optimalCostMet = Boolean(chosenRouteMeta) && (
      objective === "moves"
        ? costs.moves <= chosenRouteMeta.moves
        : costs.total <= chosenRouteMeta.total
    );

    const conceptSuccess = Boolean(worldSuccess && routeMatchesPlan && routeMatchesObjective && optimalCostMet);

    const failEvent = [...rawEvents].reverse().find(
      (e) => e.failure || e.failureKind || e.type === "collision-fail" || e.type === "fall" || e.type === "action-fail"
    );
    const errorCode = failEvent?.failure || failEvent?.failureKind || (
      failEvent?.type === "collision-fail" ? "collision-fail" : failEvent?.type === "fall" ? "fall" : ""
    );

    let failure = execution.error || "";
    if (!failure && !collectedBread) {
      failure = "还没有走到面包房前执行 collect() 拾取面包。";
    } else if (!failure && !atTarget) {
      failure = "拿到面包后请留在面包房前的终点格上。";
    } else if (!failure && !d.plan) {
      failure = "先在上方选择你的行前路线计划。";
    } else if (!failure && actualRoute === "mixed") {
      failure = "你中途穿进了另一条路线，请只沿着选定走廊前往面包房。";
    } else if (!failure && !routeMatchesPlan) {
      failure = "实际路线与计划不一致。请按选定路线前进，或重新切换行前计划。";
    } else if (!failure && !routeMatchesObjective) {
      const winner = meta.routes[expectedRoutes[0]];
      const goalText = objective === "moves"
        ? `前进次数最少（${winner.moves} 次前进）`
        : `全部指令最少（共 ${winner.total} 条）`;
      failure = `路线与计划一致，但当前阶段目标是「${goalText}」，${winner.label}成本更低。`;
    } else if (!failure && !optimalCostMet) {
      failure = objective === "moves"
        ? `已沿${chosenRouteMeta.label}到达，但还可以更省步数（最优 ${chosenRouteMeta.moves} 次前进，当前 ${costs.moves} 次）。`
        : `已沿${chosenRouteMeta.label}到达，但有多余指令（最优共 ${chosenRouteMeta.total} 条，当前 ${costs.total} 条）。`;
    }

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
      plan: d.plan || null,
      actualRoute,
      objective,
      costs,
      routeMatchesPlan,
      routeMatchesObjective,
      optimalCostMet,
      visitedPath: visitedPoints,
      source: execution.source,
      events: copy(events),
      program: [],
      routeProgram: [],
      path: [],
      trace: [],
      programModel: model,
      programVersion: E().canonical(model),
      ruleVersion: E().canonical({ capability: "route-cost" }),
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
      nextId: d.nextId,
      plan: d.plan
    };
  }

  function edit(m, p, { action, value, limitOverride } = {}) {
    const d = draft(p);
    const limit = Number.isInteger(limitOverride) && limitOverride > 0
      ? limitOverride
      : (Number.isInteger(m?.limit) && m.limit > 0 ? m.limit : DEFAULT_LIMIT);

    if (action === "select") {
      const targetId = Number(value);
      d.selected = d.selected === targetId ? null : targetId;
      return { reset: false, notice: "" };
    }
    if (action === "plan") {
      if (["stair", "flat"].includes(value)) {
        d.plan = value;
        return { reset: true, notice: "" };
      }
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
        return { reset: false, notice: `最多放 ${limit} 条指令。` };
      }
      remember(d);
      const item = { id: index >= 0 ? d.commands[index].id : d.nextId++, action: normalized };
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
      return "先比较两条路线的「前进次数」和「总指令数」，选好行前计划后再编排送面程序。";
    }
    if (!attempt.success) {
      if (attempt.errorCode === "terrain" || /没有相连台阶/.test(attempt.failure || "")) {
        return "这里有高差悬崖，必须沿台阶格上下，不能强闯。";
      }
      if (attempt.errorCode === "empty-collect" || /没有可以拾取的面包/.test(attempt.failure || "")) {
        return "collect() 要站在冒烟面包房前的面包格上再执行。";
      }
      return attempt.failure || "请检查行前路线计划、实际走向与指令数量。";
    }
    if (p.mastered) {
      return "本课已掌握！你已能在不同成本目标（最少前进、最少总指令、等成本规划）下独立选择并编排最优送面路线。";
    }
    if (m.early.independent) {
      return attempt.assisted || p.assisted
        ? "借助参考程序或强提示完成了本图，点「换一个等价版本」独立完成即可掌握。"
        : "迁移完成！点「再练一张（可选）」还可以体验等成本与双台阶高台布局。";
    }
    return attempt.assisted
      ? "你借助帮助完成了本阶段！点下方「下一步：优化目标迁移」独立挑战新目标。"
      : "选对了前进次数最少的石阶近道！点下方「下一步：优化目标迁移」迎接目标变化。";
  }

  function reference(m, p) {
    const d = draft(p);
    const meta = m.townLessonMeta;
    const obj = m.semanticConstraints.objective;
    const chosenId = obj === "total" ? "flat" : "stair";
    const chosen = meta.routes[chosenId];
    d.plan = chosenId;
    d.commands = (chosen.commands || []).map((action, index) => ({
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
    render: (m, p, context) => root.CodeQuestTownV23Lesson03UI.render(m, p, context),
    builder: (m, p, context) => root.CodeQuestTownV23Lesson03UI.builder(m, p, context),
    edit,
    feedback,
    reference
  };

  root.CodeQuestTownV23Lesson03 = {
    revision,
    DEFAULT_LIMIT,
    ALLOWED,
    ACTIONS,
    scenario,
    describeProgram,
    ...adapter
  };

  root.CodeQuestStructuredLessons.registerVariant(VERSION_KEY, LESSON_NO, adapter);
})(typeof globalThis !== "undefined" ? globalThis : window);
