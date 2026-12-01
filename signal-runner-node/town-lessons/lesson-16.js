// 归属工单：09 · 阶段 2 其余课（第 16 课 · 阶段 2 综合 · 自动化农场 · 课程适配器）
// PRD 第 5 节对应行：| 16 | 阶段综合 | 自动化农场：盖仓库（函数）、播种（循环）、收割（条件）、打水（while） | — | 四项分别有证据 | 某项缺失被其他项掩盖 |
(function (root) {
  "use strict";

  const LESSON_NO = 16;
  const revision = "2.2-16.1";
  const FUNCTION_NAME = "build_granary";
  const DEFAULT_MAIN_LIMIT = 36;
  const DEFAULT_FN_LIMIT = 8;
  const MAX_REPEAT_COUNT = 12;
  const MAX_WHILE_BODY = 4;
  const HIDDEN_WELL_REMAINING = [0, 1, 4];

  const ACTIONS = {
    move: { label: "前进", code: "move()", kind: "motion" },
    left: { label: "左转", code: "turn_left()", kind: "motion" },
    right: { label: "右转", code: "turn_right()", kind: "motion" },
    wall: { label: "筑墙", code: 'build("wall")', kind: "build" },
    roof: { label: "盖顶", code: 'build("roof")', kind: "build" },
    door: { label: "装门", code: 'build("door")', kind: "build" },
    call: { label: "建仓库函数", code: `${FUNCTION_NAME}()`, kind: "logic" },
    plant: { label: "播种", code: "plant()", kind: "farm" },
    if_harvest: { label: "成熟才收割", code: "if is_ripe(): harvest()", kind: "logic" },
    harvest: { label: "直接收割", code: "harvest()", kind: "farm" },
    pump: { label: "打水", code: "pump()", kind: "well" },
    wait: { label: "等待", code: "wait()", kind: "well" },
    repeat: { label: "for 循环", code: "for _ in range(N):", kind: "logic" },
    while_loop: { label: "while 循环", code: "while not tank_full():", kind: "logic" }
  };

  const MAIN_ALLOWED = [
    "move",
    "left",
    "right",
    "call",
    "repeat",
    "if_harvest",
    "while_loop",
    "plant",
    "pump",
    "wall",
    "roof",
    "door",
    "harvest"
  ];
  const FUNCTION_ALLOWED = ["wall", "roof", "door", "move", "left", "right"];
  const REPEAT_BODY_ALLOWED = ["move", "left", "right", "plant", "if_harvest", "harvest", "pump"];
  const WHILE_BODY_ALLOWED = ["pump", "wait"];
  const WHILE_CONDITIONS = [
    { value: "not tank_full()", label: "水池未满 (not tank_full())" },
    { value: "tank_full()", label: "水池已满 (tank_full())" }
  ];

  const copy = (value) => JSON.parse(JSON.stringify(value));
  const E = () => root.CodeQuestEvidence;

  function applyTiles(width, height, stoneCoords, waterCoords) {
    const stone = new Set(stoneCoords.map(([x, y]) => `${x},${y}`));
    const water = new Set(waterCoords.map(([x, y]) => `${x},${y}`));
    const rows = [];
    for (let y = 0; y < height; y += 1) {
      let row = "";
      for (let x = 0; x < width; x += 1) {
        const key = `${x},${y}`;
        if (water.has(key)) row += "~";
        else if (stone.has(key)) row += "s";
        else row += "g";
      }
      rows.push(row);
    }
    return rows;
  }

  function makeHeightMap(terraceCoords, hillCoords) {
    const heights = {};
    terraceCoords.forEach(([x, y]) => {
      heights[`${x},${y}`] = 1;
    });
    hillCoords.forEach(([x, y]) => {
      heights[`${x},${y}`] = 2;
    });
    return heights;
  }

  function buildZoneSpecs(spec) {
    const zones = {};
    (spec.workshopCells || []).forEach(([x, y]) => {
      zones[`${x},${y}`] = "workshop";
    });
    (spec.seedZoneCells || []).forEach(([x, y]) => {
      zones[`${x},${y}`] = "farm";
    });
    (spec.harvestZoneCells || []).forEach(([x, y]) => {
      zones[`${x},${y}`] = "farm";
    });
    (spec.orchardCells || []).forEach(([x, y]) => {
      zones[`${x},${y}`] = "plaza";
    });
    return zones;
  }

  function makeScenarioGuided() {
    const stone = [
      [1, 3], [2, 3], [3, 3], [4, 3], [5, 3], [9, 3], [10, 3],
      [10, 4], [10, 5],
      [6, 6], [5, 6], [4, 6], [3, 6]
    ];
    const water = [
      [5, 0], [5, 1], [5, 2], [5, 4], [5, 5], [5, 7], [5, 8]
    ];
    const terrace = [
      [10, 4], [10, 5], [9, 5], [8, 5], [7, 5], [6, 5]
    ];
    const hills = [
      [1, 1], [3, 1], [6, 1], [10, 1], [10, 7], [1, 7], [0, 2], [11, 3], [8, 7], [0, 6]
    ];
    const landmarks = [
      { kind: "bakery", at: { x: 1, y: 1 }, label: "烘培坊", facing: "E" },
      { kind: "crates", at: { x: 3, y: 1 }, label: "木料箱", facing: "E" },
      { kind: "windmill", at: { x: 6, y: 1 }, label: "风车", facing: "E", spinOnComplete: true },
      { kind: "house-blue", at: { x: 10, y: 1 }, label: "农舍", facing: "E" },
      { kind: "house", at: { x: 10, y: 7 }, label: "村屋", facing: "E" },
      { kind: "stall", at: { x: 1, y: 7 }, label: "集市摊", facing: "E" }
    ];
    const trees = [
      { kind: "pines", at: { x: 0, y: 2 }, facing: "E" },
      { kind: "pines", at: { x: 11, y: 3 }, facing: "E" },
      { kind: "pines", at: { x: 8, y: 7 }, facing: "E" },
      { kind: "pines", at: { x: 0, y: 6 }, facing: "E" }
    ];
    const canals = [5, 1, 2, 4, 5, 7].slice(1).map((y) => ({
      kind: "canal",
      at: { x: 5, y },
      dir: "S",
      flowing: true
    }));
    const bridges = [
      { kind: "plank-bridge", at: { x: 5, y: 3 }, axis: "x", variant: "oak" },
      { kind: "plank-bridge", at: { x: 5, y: 6 }, axis: "x", variant: "oak" }
    ];
    return {
      key: "guided-0",
      phase: "guided",
      variant: 0,
      title: "第 16 课 · 阶段 2 综合：自动化农场",
      variantTitle: "引导岛 · 四区全自动农场",
      goal: "用 build_granary() 建好 2 座仓库，用 for 循环播种 3 块秧田，用 if is_ripe() 仅收割成熟金麦，并用 while not tank_full() 蓄满水塔。",
      grid: applyTiles(12, 9, stone, water),
      start: { x: 1, y: 3 },
      startDir: "E",
      energy: 85,
      limit: 34,
      fnLimit: DEFAULT_FN_LIMIT,
      terrain: {
        version: "1.8",
        heights: makeHeightMap(terrace, hills),
        stairs: [
          { from: { x: 10, y: 3 }, to: { x: 10, y: 4 } },
          { from: { x: 6, y: 5 }, to: { x: 6, y: 6 } }
        ]
      },
      sites: [
        { id: "G1", at: { x: 2, y: 2 }, kind: "house", parts: [] },
        { id: "G2", at: { x: 4, y: 2 }, kind: "house", parts: [] }
      ],
      seedPlots: [
        { id: "F1", at: { x: 6, y: 3 }, state: "empty", ripe: false, role: "seed" },
        { id: "F2", at: { x: 7, y: 3 }, state: "empty", ripe: false, role: "seed" },
        { id: "F3", at: { x: 8, y: 3 }, state: "empty", ripe: false, role: "seed" }
      ],
      harvestPlots: [
        { id: "R1", at: { x: 9, y: 5 }, state: "ripe", ripe: true, role: "harvest" },
        { id: "R2", at: { x: 8, y: 5 }, state: "unripe", ripe: false, role: "harvest" },
        { id: "R3", at: { x: 7, y: 5 }, state: "ripe", ripe: true, role: "harvest" },
        { id: "R4", at: { x: 6, y: 5 }, state: "unripe", ripe: false, role: "harvest" }
      ],
      wells: [
        { id: "W1", at: { x: 2, y: 6 }, capacity: 5, level: 2 }
      ],
      zones: buildZoneSpecs({
        workshopCells: [[1, 2], [2, 2], [3, 2], [4, 2], [1, 3], [2, 3], [3, 3], [4, 3]],
        seedZoneCells: [[6, 3], [7, 3], [8, 3], [9, 3]],
        harvestZoneCells: [[6, 5], [7, 5], [8, 5], [9, 5], [10, 4], [10, 5]],
        orchardCells: [[2, 6], [3, 6], [4, 6]]
      }),
      bridges: [{ x: 5, y: 3, axis: "x" }, { x: 5, y: 6, axis: "x" }],
      water,
      worldLabels: [
        { at: { x: 3, y: 2 }, text: "A 仓库工地 · 函数", color: "#ffd591" },
        { at: { x: 7, y: 3 }, text: "B 空白秧田 · for", color: "#8ff0c0" },
        { at: { x: 8, y: 5 }, text: "C 金麦梯田 · if", color: "#ffe08a" },
        { at: { x: 2, y: 6 }, text: "D 果园水塔 · while", color: "#8be5ff" }
      ],
      landmarks,
      props: [...bridges, ...canals, ...landmarks, ...trees],
      hints: [
        "先点开【蓝图】页签，在 build_granary() 里放入 wall、roof、door 三张建造卡。",
        "回到【主程序】：先走过北桥用 for _ in range(3): move(); plant() 播 3 块秧田；上梯田后用 for _ in range(4): move(); if is_ripe(): harvest() 只收成熟麦。",
        "最后走到果园水塔旁，放一张 while not tank_full(): pump()，系统会同时检验隐藏蓄水缺口 0、1、4 格。"
      ],
      referenceDef: [
        { action: "wall" },
        { action: "roof" },
        { action: "door" }
      ],
      referenceMain: [
        { action: "move" },
        { action: "left" },
        { action: "call" },
        { action: "right" },
        { action: "repeat", count: 2, body: ["move"] },
        { action: "left" },
        { action: "call" },
        { action: "right" },
        { action: "move" },
        { action: "repeat", count: 3, body: ["move", "plant"] },
        { action: "repeat", count: 2, body: ["move"] },
        { action: "right" },
        { action: "repeat", count: 2, body: ["move"] },
        { action: "right" },
        { action: "repeat", count: 4, body: ["move", "if_harvest"] },
        { action: "left" },
        { action: "move" },
        { action: "right" },
        { action: "repeat", count: 3, body: ["move"] },
        { action: "while_loop", cond: "not tank_full()", body: ["pump"] }
      ]
    };
  }

  function makeScenarioChallenge0() {
    const stone = [
      [1, 2], [2, 2], [3, 2], [4, 2], [9, 2], [10, 2],
      [10, 3], [10, 4], [10, 5],
      [5, 6], [4, 6], [3, 6]
    ];
    const water = [
      [4, 0], [4, 1], [4, 3], [4, 4], [4, 5], [4, 7], [4, 8]
    ];
    const terrace = [
      [10, 3], [10, 4], [10, 5], [9, 5], [8, 5], [7, 5], [6, 5], [5, 5]
    ];
    const hills = [
      [1, 0], [2, 0], [6, 0], [10, 0], [1, 7], [8, 7], [10, 7], [11, 4]
    ];
    const landmarks = [
      { kind: "house", at: { x: 2, y: 0 }, label: "木屋", facing: "E" },
      { kind: "windmill", at: { x: 6, y: 0 }, label: "风车", facing: "E", spinOnComplete: true },
      { kind: "bakery", at: { x: 10, y: 0 }, label: "面包坊", facing: "E" },
      { kind: "house-blue", at: { x: 1, y: 7 }, label: "蓝顶屋", facing: "E" },
      { kind: "stall", at: { x: 8, y: 7 }, label: "集市摊", facing: "E" },
      { kind: "crates", at: { x: 10, y: 7 }, label: "仓储箱", facing: "E" }
    ];
    const trees = [
      { kind: "pines", at: { x: 1, y: 0 }, facing: "E" },
      { kind: "pines", at: { x: 11, y: 4 }, facing: "E" }
    ];
    const canals = [1, 3, 4, 5, 7].map((y) => ({
      kind: "canal",
      at: { x: 4, y },
      dir: "S",
      flowing: true
    }));
    const bridges = [
      { kind: "plank-bridge", at: { x: 4, y: 2 }, axis: "x", variant: "oak" },
      { kind: "plank-bridge", at: { x: 4, y: 6 }, axis: "x", variant: "oak" }
    ];
    return {
      key: "challenge-0",
      phase: "challenge",
      variant: 0,
      title: "第 16 课 · 阶段 2 综合：自动化农场",
      variantTitle: "挑战岛 1 · 南侧工地与四连秧田",
      goal: "仓库在道路南侧！调整转向调用 build_granary() 建 2 座仓库，用 for 播 4 块新秧田，在 5 格金麦梯田用 if is_ripe() 筛选收割，并蓄满水塔。",
      grid: applyTiles(12, 9, stone, water),
      start: { x: 1, y: 2 },
      startDir: "E",
      energy: 90,
      limit: 36,
      fnLimit: DEFAULT_FN_LIMIT,
      terrain: {
        version: "1.8",
        heights: makeHeightMap(terrace, hills),
        stairs: [
          { from: { x: 10, y: 2 }, to: { x: 10, y: 3 } },
          { from: { x: 5, y: 5 }, to: { x: 5, y: 6 } }
        ]
      },
      sites: [
        { id: "G1", at: { x: 2, y: 3 }, kind: "house", parts: [] },
        { id: "G2", at: { x: 3, y: 3 }, kind: "house", parts: [] }
      ],
      seedPlots: [
        { id: "F1", at: { x: 5, y: 2 }, state: "empty", ripe: false, role: "seed" },
        { id: "F2", at: { x: 6, y: 2 }, state: "empty", ripe: false, role: "seed" },
        { id: "F3", at: { x: 7, y: 2 }, state: "empty", ripe: false, role: "seed" },
        { id: "F4", at: { x: 8, y: 2 }, state: "empty", ripe: false, role: "seed" }
      ],
      harvestPlots: [
        { id: "R1", at: { x: 9, y: 5 }, state: "unripe", ripe: false, role: "harvest" },
        { id: "R2", at: { x: 8, y: 5 }, state: "ripe", ripe: true, role: "harvest" },
        { id: "R3", at: { x: 7, y: 5 }, state: "unripe", ripe: false, role: "harvest" },
        { id: "R4", at: { x: 6, y: 5 }, state: "ripe", ripe: true, role: "harvest" },
        { id: "R5", at: { x: 5, y: 5 }, state: "ripe", ripe: true, role: "harvest" }
      ],
      wells: [
        { id: "W1", at: { x: 2, y: 6 }, capacity: 4, level: 2 }
      ],
      zones: buildZoneSpecs({
        workshopCells: [[1, 2], [2, 2], [3, 2], [2, 3], [3, 3]],
        seedZoneCells: [[5, 2], [6, 2], [7, 2], [8, 2], [9, 2]],
        harvestZoneCells: [[5, 5], [6, 5], [7, 5], [8, 5], [9, 5], [10, 3], [10, 4], [10, 5]],
        orchardCells: [[2, 6], [3, 6], [4, 6]]
      }),
      bridges: [{ x: 4, y: 2, axis: "x" }, { x: 4, y: 6, axis: "x" }],
      water,
      worldLabels: [
        { at: { x: 2, y: 3 }, text: "A 仓库工地 · 函数", color: "#ffd591" },
        { at: { x: 7, y: 2 }, text: "B 4格秧田 · for", color: "#8ff0c0" },
        { at: { x: 7, y: 5 }, text: "C 5格梯田 · if", color: "#ffe08a" },
        { at: { x: 2, y: 6 }, text: "D 果园水塔 · while", color: "#8be5ff" }
      ],
      landmarks,
      props: [...bridges, ...canals, ...landmarks, ...trees],
      hints: [
        "本岛两座仓库工地紧挨路南（G1 与 G2 相邻），记得向南（turn_right()）对齐再调用 build_granary()。",
        "过桥后秧田增至 4 格，请把 for 循环次数改为 4；梯田有 5 格且第 1 格未成熟，用 for _ in range(5): move(); if is_ripe(): harvest()。",
        "水塔当前缺水 2 格，但仍必须使用 while not tank_full(): pump() 才能通过隐藏水位检查。"
      ],
      referenceDef: [
        { action: "wall" },
        { action: "roof" },
        { action: "door" }
      ],
      referenceMain: [
        { action: "move" },
        { action: "right" },
        { action: "call" },
        { action: "left" },
        { action: "move" },
        { action: "right" },
        { action: "call" },
        { action: "left" },
        { action: "move" },
        { action: "repeat", count: 4, body: ["move", "plant"] },
        { action: "repeat", count: 2, body: ["move"] },
        { action: "right" },
        { action: "repeat", count: 3, body: ["move"] },
        { action: "right" },
        { action: "repeat", count: 5, body: ["move", "if_harvest"] },
        { action: "left" },
        { action: "move" },
        { action: "right" },
        { action: "repeat", count: 2, body: ["move"] },
        { action: "while_loop", cond: "not tank_full()", body: ["pump"] }
      ]
    };
  }

  function makeScenarioChallenge1() {
    const stone = [
      [1, 1], [2, 1], [3, 1], [4, 1], [5, 1], [9, 1],
      [9, 2], [9, 3], [9, 4], [9, 5],
      [3, 5], [2, 5]
    ];
    const water = [
      [0, 4], [1, 4], [2, 4], [3, 4], [4, 4], [5, 4], [6, 4], [7, 4], [8, 4], [10, 4], [11, 4]
    ];
    const terrace = [
      [9, 5], [8, 5], [7, 5], [6, 5], [5, 5], [4, 5]
    ];
    const hills = [
      [6, 0], [11, 1], [0, 2], [1, 7], [5, 7], [9, 7], [6, 7], [11, 6]
    ];
    const landmarks = [
      { kind: "windmill", at: { x: 11, y: 1 }, label: "风车", facing: "E", spinOnComplete: true },
      { kind: "crates", at: { x: 0, y: 2 }, label: "工具箱", facing: "E" },
      { kind: "house", at: { x: 1, y: 7 }, label: "果农屋", facing: "E" },
      { kind: "bakery", at: { x: 5, y: 7 }, label: "面包坊", facing: "E" },
      { kind: "stall", at: { x: 6, y: 7 }, label: "麦市摊", facing: "E" },
      { kind: "house-blue", at: { x: 9, y: 7 }, label: "水闸屋", facing: "E" }
    ];
    const trees = [
      { kind: "pines", at: { x: 6, y: 0 }, facing: "E" },
      { kind: "pines", at: { x: 11, y: 6 }, facing: "E" }
    ];
    const canals = [1, 2, 3, 5, 6, 7, 8, 10].map((x) => ({
      kind: "canal",
      at: { x, y: 4 },
      dir: "E",
      flowing: true
    }));
    const bridges = [
      { kind: "plank-bridge", at: { x: 9, y: 4 }, axis: "z", variant: "oak" }
    ];
    return {
      key: "challenge-1",
      phase: "challenge",
      variant: 1,
      title: "第 16 课 · 阶段 2 综合：自动化农场",
      variantTitle: "挑战岛 2 · 东西横渠与纵向木桥",
      goal: "从西北角出发，建 2 座仓库、for 播 3 块北岸秧田后南跨木桥，在 5 格梯田用 if is_ripe() 甄别成熟金麦，再用 while 蓄满 4 格缺水水塔。",
      grid: applyTiles(12, 9, stone, water),
      start: { x: 1, y: 1 },
      startDir: "E",
      energy: 95,
      limit: 36,
      fnLimit: DEFAULT_FN_LIMIT,
      terrain: {
        version: "1.8",
        heights: makeHeightMap(terrace, hills),
        stairs: [
          { from: { x: 9, y: 4 }, to: { x: 9, y: 5 } },
          { from: { x: 4, y: 5 }, to: { x: 3, y: 5 } }
        ]
      },
      sites: [
        { id: "G1", at: { x: 2, y: 2 }, kind: "house", parts: [] },
        { id: "G2", at: { x: 4, y: 2 }, kind: "house", parts: [] }
      ],
      seedPlots: [
        { id: "F1", at: { x: 6, y: 1 }, state: "empty", ripe: false, role: "seed" },
        { id: "F2", at: { x: 7, y: 1 }, state: "empty", ripe: false, role: "seed" },
        { id: "F3", at: { x: 8, y: 1 }, state: "empty", ripe: false, role: "seed" }
      ],
      harvestPlots: [
        { id: "R1", at: { x: 8, y: 5 }, state: "ripe", ripe: true, role: "harvest" },
        { id: "R2", at: { x: 7, y: 5 }, state: "unripe", ripe: false, role: "harvest" },
        { id: "R3", at: { x: 6, y: 5 }, state: "ripe", ripe: true, role: "harvest" },
        { id: "R4", at: { x: 5, y: 5 }, state: "unripe", ripe: false, role: "harvest" },
        { id: "R5", at: { x: 4, y: 5 }, state: "ripe", ripe: true, role: "harvest" }
      ],
      wells: [
        { id: "W1", at: { x: 1, y: 5 }, capacity: 6, level: 2 }
      ],
      zones: buildZoneSpecs({
        workshopCells: [[1, 1], [2, 1], [3, 1], [4, 1], [2, 2], [4, 2]],
        seedZoneCells: [[6, 1], [7, 1], [8, 1], [9, 1]],
        harvestZoneCells: [[4, 5], [5, 5], [6, 5], [7, 5], [8, 5], [9, 5]],
        orchardCells: [[1, 5], [2, 5], [3, 5]]
      }),
      bridges: [{ x: 9, y: 4, axis: "z" }],
      water,
      worldLabels: [
        { at: { x: 3, y: 2 }, text: "A 仓库工地 · 函数", color: "#ffd591" },
        { at: { x: 7, y: 1 }, text: "B 北岸秧田 · for", color: "#8ff0c0" },
        { at: { x: 6, y: 5 }, text: "C 梯田麦区 · if", color: "#ffe08a" },
        { at: { x: 1, y: 5 }, text: "D 西南水塔 · while", color: "#8be5ff" }
      ],
      landmarks,
      props: [...bridges, ...canals, ...landmarks, ...trees],
      hints: [
        "仓库工地在北路南侧，面向南调用 build_granary() 建完 2 座仓库，然后直接向东用 for 循环播种 3 格北岸秧田。",
        "走到 (9,1) 后右转朝南跨过东西大河上的纵桥 (9,4)，踏上梯田 (9,5) 后再右转朝西。",
        "梯田共有 5 格且熟/青交错（熟、青、熟、青、熟），接着下台阶到 (2,5) 用 while not tank_full(): pump() 灌满 6 格水塔。"
      ],
      referenceDef: [
        { action: "wall" },
        { action: "roof" },
        { action: "door" }
      ],
      referenceMain: [
        { action: "move" },
        { action: "right" },
        { action: "call" },
        { action: "left" },
        { action: "repeat", count: 2, body: ["move"] },
        { action: "right" },
        { action: "call" },
        { action: "left" },
        { action: "move" },
        { action: "repeat", count: 3, body: ["move", "plant"] },
        { action: "move" },
        { action: "right" },
        { action: "repeat", count: 4, body: ["move"] },
        { action: "right" },
        { action: "repeat", count: 5, body: ["move", "if_harvest"] },
        { action: "repeat", count: 2, body: ["move"] },
        { action: "while_loop", cond: "not tank_full()", body: ["pump"] }
      ]
    };
  }

  function makeScenarioChallenge2() {
    const stone = [
      [2, 6], [2, 5], [2, 4], [2, 3], [2, 2],
      [3, 2], [4, 2], [5, 2], [10, 2],
      [10, 3], [10, 4], [10, 5],
      [6, 6]
    ];
    const water = [
      [5, 0], [5, 1], [5, 3], [5, 4], [5, 5], [5, 6], [5, 7], [5, 8]
    ];
    const terrace = [
      [10, 3], [10, 4], [10, 5], [9, 5], [8, 5], [7, 5], [6, 5]
    ];
    const hills = [
      [0, 1], [1, 1], [4, 0], [8, 0], [11, 1], [1, 7], [8, 7], [11, 7]
    ];
    const landmarks = [
      { kind: "crates", at: { x: 1, y: 1 }, label: "木料堆", facing: "E" },
      { kind: "house", at: { x: 4, y: 0 }, label: "谷屋", facing: "E" },
      { kind: "windmill", at: { x: 8, y: 0 }, label: "风车", facing: "E", spinOnComplete: true },
      { kind: "house-blue", at: { x: 11, y: 1 }, label: "蓝顶屋", facing: "E" },
      { kind: "stall", at: { x: 1, y: 7 }, label: "南集市", facing: "E" },
      { kind: "bakery", at: { x: 8, y: 7 }, label: "烘培坊", facing: "E" }
    ];
    const trees = [
      { kind: "pines", at: { x: 0, y: 1 }, facing: "E" },
      { kind: "pines", at: { x: 11, y: 7 }, facing: "E" }
    ];
    const canals = [1, 3, 4, 5, 6, 7].map((y) => ({
      kind: "canal",
      at: { x: 5, y },
      dir: "S",
      flowing: true
    }));
    const bridges = [
      { kind: "plank-bridge", at: { x: 5, y: 2 }, axis: "x", variant: "oak" }
    ];
    return {
      key: "challenge-2",
      phase: "challenge",
      variant: 2,
      title: "第 16 课 · 阶段 2 综合：自动化农场",
      variantTitle: "挑战岛 3 · 北行双仓与高台水塔",
      goal: "从西南朝北出发！左转面对西侧工地调用 build_granary() 建 2 座仓库，右转过桥 for 播 4 格秧田，梯田 4 格筛选收割后下阶蓄满空水塔。",
      grid: applyTiles(12, 9, stone, water),
      start: { x: 2, y: 6 },
      startDir: "N",
      energy: 95,
      limit: 38,
      fnLimit: DEFAULT_FN_LIMIT,
      terrain: {
        version: "1.8",
        heights: makeHeightMap(terrace, hills),
        stairs: [
          { from: { x: 10, y: 2 }, to: { x: 10, y: 3 } },
          { from: { x: 6, y: 5 }, to: { x: 6, y: 6 } }
        ]
      },
      sites: [
        { id: "G1", at: { x: 1, y: 5 }, kind: "house", parts: [] },
        { id: "G2", at: { x: 1, y: 4 }, kind: "house", parts: [] }
      ],
      seedPlots: [
        { id: "F1", at: { x: 6, y: 2 }, state: "empty", ripe: false, role: "seed" },
        { id: "F2", at: { x: 7, y: 2 }, state: "empty", ripe: false, role: "seed" },
        { id: "F3", at: { x: 8, y: 2 }, state: "empty", ripe: false, role: "seed" },
        { id: "F4", at: { x: 9, y: 2 }, state: "empty", ripe: false, role: "seed" }
      ],
      harvestPlots: [
        { id: "R1", at: { x: 9, y: 5 }, state: "unripe", ripe: false, role: "harvest" },
        { id: "R2", at: { x: 8, y: 5 }, state: "ripe", ripe: true, role: "harvest" },
        { id: "R3", at: { x: 7, y: 5 }, state: "ripe", ripe: true, role: "harvest" },
        { id: "R4", at: { x: 6, y: 5 }, state: "unripe", ripe: false, role: "harvest" }
      ],
      wells: [
        { id: "W1", at: { x: 6, y: 7 }, capacity: 5, level: 0 }
      ],
      zones: buildZoneSpecs({
        workshopCells: [[2, 6], [2, 5], [2, 4], [1, 5], [1, 4]],
        seedZoneCells: [[6, 2], [7, 2], [8, 2], [9, 2], [10, 2]],
        harvestZoneCells: [[6, 5], [7, 5], [8, 5], [9, 5], [10, 3], [10, 4], [10, 5]],
        orchardCells: [[6, 6], [6, 7]]
      }),
      bridges: [{ x: 5, y: 2, axis: "x" }],
      water,
      worldLabels: [
        { at: { x: 1, y: 4 }, text: "A 西列仓库 · 函数", color: "#ffd591" },
        { at: { x: 7, y: 2 }, text: "B 4格秧田 · for", color: "#8ff0c0" },
        { at: { x: 8, y: 5 }, text: "C 梯田麦区 · if", color: "#ffe08a" },
        { at: { x: 6, y: 7 }, text: "D 南果园水塔 · while", color: "#8be5ff" }
      ],
      landmarks,
      props: [...bridges, ...canals, ...landmarks, ...trees],
      hints: [
        "起点在西南且初始朝北！先北行建西侧两座仓库（向左转向西建 G1 与 G2），再到北角 (2,2) 右转朝东。",
        "过桥 (5,2) 后用 for _ in range(4): move(); plant() 播完 4 块秧田，上梯田用 for _ in range(4): move(); if is_ripe(): harvest() 只收中间两块成熟麦。",
        "在 R4(6,5) 左转朝南下一格到 (6,6)，紧邻南水塔 W1(6,7)，执行 while not tank_full(): pump() 灌满 5 格。"
      ],
      referenceDef: [
        { action: "wall" },
        { action: "roof" },
        { action: "door" }
      ],
      referenceMain: [
        { action: "move" },
        { action: "left" },
        { action: "call" },
        { action: "right" },
        { action: "move" },
        { action: "left" },
        { action: "call" },
        { action: "right" },
        { action: "repeat", count: 2, body: ["move"] },
        { action: "right" },
        { action: "repeat", count: 3, body: ["move"] },
        { action: "repeat", count: 4, body: ["move", "plant"] },
        { action: "move" },
        { action: "right" },
        { action: "repeat", count: 3, body: ["move"] },
        { action: "right" },
        { action: "repeat", count: 4, body: ["move", "if_harvest"] },
        { action: "left" },
        { action: "move" },
        { action: "while_loop", cond: "not tank_full()", body: ["pump"] }
      ]
    };
  }

  function buildScenarios() {
    const guided = makeScenarioGuided();
    const challenges = [
      makeScenarioChallenge0(),
      makeScenarioChallenge1(),
      makeScenarioChallenge2()
    ];
    return { guided, challenges };
  }

  const SCENARIOS = buildScenarios();

  function scenario(phase = "guided", variant = 0) {
    if (phase === "challenge") {
      const idx = Math.max(0, Number(variant) || 0) % SCENARIOS.challenges.length;
      return SCENARIOS.challenges[idx];
    }
    return SCENARIOS.guided;
  }

  function resolveScenarioForMission(m) {
    const key = String(m?.early?.key || "");
    const match = key.match(/challenge-(\d+)$/);
    if (match) return scenario("challenge", Number(match[1]));
    return scenario("guided", 0);
  }

  function keyFromProgress(p) {
    return `${p?.phase || "guided"}-${Number(p?.variant || 0)}`;
  }

  function sanitizeStepList(rawList, allowedList, nextIdRef) {
    const allowed = new Set(allowedList);
    const out = [];
    for (const item of Array.isArray(rawList) ? rawList : []) {
      const act = String(item?.action || "");
      if (!allowed.has(act)) continue;
      const numericId = Number(item?.id);
      const id = Number.isInteger(numericId) && numericId > 0 ? numericId : nextIdRef.value++;
      if (id >= nextIdRef.value) nextIdRef.value = id + 1;

      if (act === "repeat") {
        const count = Math.min(MAX_REPEAT_COUNT, Math.max(1, Number.parseInt(item?.count, 10) || 3));
        const body = (Array.isArray(item?.body) ? item.body : ["move", "plant"])
          .map((b) => String(b || ""))
          .filter((b) => REPEAT_BODY_ALLOWED.includes(b))
          .slice(0, 6);
        out.push({ id, action: "repeat", count, body: body.length ? body : ["move"] });
      } else if (act === "while_loop") {
        const cond = WHILE_CONDITIONS.some((c) => c.value === item?.cond) ? item.cond : "not tank_full()";
        const body = (Array.isArray(item?.body) ? item.body : ["pump"])
          .map((b) => String(b || ""))
          .filter((b) => WHILE_BODY_ALLOWED.includes(b))
          .slice(0, MAX_WHILE_BODY);
        out.push({ id, action: "while_loop", cond, body: body.length ? body : ["pump"] });
      } else {
        out.push({ id, action: act });
      }
    }
    return out;
  }

  function draft(p) {
    p.townDrafts = p.townDrafts && typeof p.townDrafts === "object" ? p.townDrafts : {};
    const key = keyFromProgress(p);
    let d = p.townDrafts[key];
    if (!d || typeof d !== "object") {
      d = {
        commands: [],
        definition: [],
        activeTab: "main",
        selected: null,
        selectedFunction: null,
        nextId: 1,
        undo: null
      };
      p.townDrafts[key] = d;
    }

    const nextIdRef = { value: Math.max(1, Number(d.nextId) || 1) };
    d.definition = sanitizeStepList(d.definition, FUNCTION_ALLOWED, nextIdRef);
    d.commands = sanitizeStepList(d.commands, MAIN_ALLOWED, nextIdRef);
    d.nextId = nextIdRef.value;
    d.activeTab = d.activeTab === "function" ? "function" : "main";
    d.selected = d.commands.some((s) => s.id === d.selected) ? d.selected : null;
    d.selectedFunction = d.definition.some((s) => s.id === d.selectedFunction) ? d.selectedFunction : null;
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
      p.hintLevel = 0;
      p.assisted = false;
      p.currentFingerprint = "";
    }
    p.attempts = (p.attempts || []).filter((a) => a.contentRevision === revision);

    const s = scenario(p.phase, p.variant);
    const override = options?.limitOverride ?? base?.limitOverride;
    const limit = Number.isInteger(override) && override > 0 ? override : s.limit;

    const m = {
      ...base,
      lessonNo: LESSON_NO,
      contentRevision: revision,
      lessonMode: "v22-town-stage2-farm",
      grid: s.grid,
      startOverride: copy(s.start),
      startDir: s.startDir,
      targetPositions: [],
      required: 0,
      energy: s.energy,
      terrain: copy(s.terrain),
      town: {
        version: "2.2",
        diorama: false,
        zones: copy(s.zones),
        sites: copy(s.sites),
        plots: [...copy(s.seedPlots), ...copy(s.harvestPlots)],
        wells: copy(s.wells),
        inventory: {
          wood: 6,
          seed: s.seedPlots.length + 2,
          wheat: 0,
          bread: 0,
          letter: 0
        }
      },
      worldProps: copy(s.props),
      worldLabels: copy(s.worldLabels),
      allowed: MAIN_ALLOWED.slice(),
      limit,
      fnLimit: s.fnLimit,
      solution: copy(s.referenceMain),
      solutionFn: copy(s.referenceDef),
      routeChoices: [],
      pythonStudio: null,
      functionEnabled: true,
      townVariantTitle: s.variantTitle,
      semanticConstraints: {
        capability: "stage2-integrated-farm-4modules",
        functionName: FUNCTION_NAME,
        siteCount: s.sites.length,
        seedPlotCount: s.seedPlots.length,
        harvestPlotCount: s.harvestPlots.length,
        ripeCount: s.harvestPlots.filter((pl) => pl.ripe).length,
        unripeCount: s.harvestPlots.filter((pl) => !pl.ripe).length,
        hiddenWellCapacities: HIDDEN_WELL_REMAINING.slice(),
        limit,
        fnLimit: s.fnLimit
      },
      faultDescriptor: null,
      townLessonMeta: {
        title: s.title,
        variantTitle: s.variantTitle,
        start: copy(s.start),
        startDir: s.startDir,
        sites: copy(s.sites),
        seedPlots: copy(s.seedPlots),
        harvestPlots: copy(s.harvestPlots),
        wells: copy(s.wells),
        zones: copy(s.zones),
        bridges: copy(s.bridges),
        water: copy(s.water),
        landmarks: copy(s.landmarks),
        refDef: copy(s.referenceDef),
        refMain: copy(s.referenceMain)
      },
      early: {
        v18: true,
        independent: p.phase === "challenge",
        repairing: false,
        requiresUpload: false,
        key: `${revision}-${p.phase}-${p.variant}`,
        title: s.title,
        goal: s.goal,
        rule: "四项能力缺一不可：仓库必须由 def build_granary(): 建造，秧田必须由 for 循环播种，梯田必须用 if is_ripe(): 过滤收割，水塔必须用 while not tank_full(): pump() 蓄满（含隐藏水位 0/1/4 验证）。",
        mainStarter: [],
        functionStarter: [],
        faulty: [],
        phaseLabels: ["四区综合引导岛", "独立农场迁移岛"],
        targets: [],
        prediction: { options: [] },
        hints: copy(s.hints)
      }
    };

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

  function emitSingleActionLines(action, indent) {
    if (action === "if_harvest") {
      return [
        `${indent}if is_ripe():`,
        `${indent}    harvest()`
      ];
    }
    const info = ACTIONS[action];
    if (!info) {
      throw new Error(`无法识别的动作卡片：${action}`);
    }
    return [`${indent}${info.code}`];
  }

  function describeProgram(m, d, preview = false) {
    const defList = Array.isArray(d?.definition) ? d.definition : [];
    const cmdList = Array.isArray(d?.commands) ? d.commands : [];
    const mainLimit = Number.isInteger(m?.limit) && m.limit > 0 ? m.limit : DEFAULT_MAIN_LIMIT;
    const fnLimit = Number.isInteger(m?.fnLimit) && m.fnLimit > 0 ? m.fnLimit : DEFAULT_FN_LIMIT;

    if (!preview && cmdList.length === 0) {
      throw new Error("请先在【主程序】添加指令卡片，带领 Nova 完成四个农场区域。");
    }
    if (!preview && cmdList.length > mainLimit) {
      throw new Error(`主程序最多放 ${mainLimit} 张指令卡。`);
    }
    if (!preview && defList.length > fnLimit) {
      throw new Error(`蓝图函数 ${FUNCTION_NAME}() 最多放 ${fnLimit} 张指令卡。`);
    }
    const callsGranary = cmdList.some((step) => step.action === "call");
    if (!preview && callsGranary && defList.length === 0) {
      throw new Error(`你调用了 ${FUNCTION_NAME}()，请先切换到【蓝图】页签填入筑墙、盖顶、装门卡片。`);
    }

    const lines = [];
    const defSteps = [];
    const mainSteps = [];

    if (defList.length > 0) {
      lines.push(`def ${FUNCTION_NAME}():`);
      defList.forEach((item, index) => {
        const info = ACTIONS[item.action];
        if (!info || !FUNCTION_ALLOWED.includes(item.action)) {
          throw new Error(`蓝图第 ${index + 1} 张卡无法识别。`);
        }
        const startLine = lines.length + 1;
        const codeLines = emitSingleActionLines(item.action, "    ");
        lines.push(...codeLines);
        defSteps.push({
          id: `fn-${item.id}`,
          stepId: item.id,
          tab: "function",
          index,
          kind: item.action,
          label: `${FUNCTION_NAME} · ${info.label}`,
          code: info.code,
          line: startLine,
          endLine: lines.length
        });
      });
      lines.push("");
    }

    cmdList.forEach((item, index) => {
      const startLine = lines.length + 1;
      if (item.action === "repeat") {
        const count = Math.min(MAX_REPEAT_COUNT, Math.max(1, Number.parseInt(item.count, 10) || 1));
        const body = Array.isArray(item.body) && item.body.length ? item.body : ["move"];
        lines.push(`for _ in range(${count}):`);
        body.forEach((sub) => {
          lines.push(...emitSingleActionLines(sub, "    "));
        });
        mainSteps.push({
          id: `main-${item.id}`,
          stepId: item.id,
          tab: "main",
          index,
          kind: "repeat",
          count,
          body: body.slice(),
          label: `for ×${count}（${body.map((b) => ACTIONS[b]?.label || b).join(" → ")}）`,
          code: `for _ in range(${count}): ${body.map((b) => ACTIONS[b]?.code || b).join("; ")}`,
          line: startLine,
          endLine: lines.length
        });
      } else if (item.action === "while_loop") {
        const cond = WHILE_CONDITIONS.some((c) => c.value === item.cond) ? item.cond : "not tank_full()";
        const body = Array.isArray(item.body) && item.body.length ? item.body : ["pump"];
        lines.push(`while ${cond}:`);
        body.forEach((sub) => {
          lines.push(...emitSingleActionLines(sub, "    "));
        });
        mainSteps.push({
          id: `main-${item.id}`,
          stepId: item.id,
          tab: "main",
          index,
          kind: "while_loop",
          cond,
          body: body.slice(),
          label: `while ${cond}`,
          code: `while ${cond}: ${body.map((b) => ACTIONS[b]?.code || b).join("; ")}`,
          line: startLine,
          endLine: lines.length
        });
      } else if (item.action === "if_harvest") {
        lines.push(...emitSingleActionLines("if_harvest", ""));
        mainSteps.push({
          id: `main-${item.id}`,
          stepId: item.id,
          tab: "main",
          index,
          kind: "if_harvest",
          label: ACTIONS.if_harvest.label,
          code: ACTIONS.if_harvest.code,
          line: startLine,
          endLine: lines.length
        });
      } else {
        const info = ACTIONS[item.action];
        if (!info || !MAIN_ALLOWED.includes(item.action)) {
          throw new Error(`主程序第 ${index + 1} 张卡无法识别。`);
        }
        lines.push(info.code);
        mainSteps.push({
          id: `main-${item.id}`,
          stepId: item.id,
          tab: "main",
          index,
          kind: item.action,
          label: info.label,
          code: info.code,
          line: startLine,
          endLine: lines.length
        });
      }
    });

    return {
      source: lines.join("\n"),
      steps: [...defSteps, ...mainSteps],
      defSteps,
      mainSteps
    };
  }

  function source(m, d, preview = false) {
    return describeProgram(m, d, preview).source;
  }

  async function runSingleWorld(m, townSpec, sourceCode, Sk = root.Sk) {
    const runtime = root.CodeQuestPythonRuntime.create({
      Sk,
      initialEnergy: m.energy,
      apiCallLimit: 180,
      languageFeatures: ["functions", "for-loops", "if-else"],
      allowedFunctions: new Set([
        "move",
        "turn_left",
        "turn_right",
        "build",
        "plant",
        "is_ripe",
        "harvest",
        "pump",
        "tank_full",
        "wait",
        "range"
      ]),
      town: copy(townSpec),
      world: {
        grid: m.grid,
        start: m.startOverride,
        startDir: m.startDir,
        required: 0,
        targetPositions: [],
        terrain: copy(m.terrain)
      }
    });

    try {
      const result = await runtime.compile(sourceCode);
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

  function mapEventsToSteps(events, desc) {
    const callStepById = new Map();
    for (const event of events || []) {
      if (event.type === "function-call" && event.callId !== null && event.callId !== undefined) {
        const caller = desc.mainSteps.find((st) => event.line >= st.line && event.line <= st.endLine) || null;
        if (caller) callStepById.set(event.callId, caller);
      }
    }
    return (events || []).map((event) => {
      const inFn = event.callId !== null && event.callId !== undefined;
      const pool = inFn ? desc.defSteps : desc.mainSteps;
      const step = pool.find((st) => event.line >= st.line && event.line <= st.endLine)
        || desc.steps.find((st) => event.line >= st.line && event.line <= st.endLine)
        || null;
      const caller = inFn ? callStepById.get(event.callId) || null : null;
      return {
        ...event,
        programStep: step?.id || null,
        callProgramStep: caller?.id || null,
        stepLabel: step?.label || ""
      };
    });
  }

  async function runHiddenWellProbes(m, sourceCode, Sk) {
    const baseWells = Array.isArray(m.town?.wells) ? m.town.wells : [];
    const results = [];
    for (const remaining of HIDDEN_WELL_REMAINING) {
      const probeTown = copy(m.town);
      probeTown.wells = baseWells.map((w) => {
        const cap = Math.max(5, Number(w.capacity) || 5);
        return {
          ...w,
          capacity: cap,
          level: cap - remaining,
          overflowed: false
        };
      });
      const probeExec = await runSingleWorld(m, probeTown, sourceCode, Sk);
      const endWell = probeExec.finalState?.town?.wells?.[0] || null;
      const tankChecks = (probeExec.events || []).filter((e) => e.type === "town-tank_full").length;
      const full = Boolean(
        !probeExec.error
        && endWell
        && !endWell.overflowed
        && Number(endWell.level) >= Number(endWell.capacity)
      );
      results.push({
        remaining,
        capacity: endWell?.capacity ?? probeTown.wells[0]?.capacity ?? 5,
        startLevel: probeTown.wells[0]?.level ?? 0,
        endLevel: endWell?.level ?? null,
        full,
        overflowed: Boolean(endWell?.overflowed),
        tankChecks,
        error: probeExec.error || ""
      });
    }
    return results;
  }

  async function compile(m, d, Sk = root.Sk) {
    const desc = describeProgram(m, d, false);
    const primary = await runSingleWorld(m, m.town, desc.source, Sk);
    const hiddenWellChecks = !primary.error
      ? await runHiddenWellProbes(m, desc.source, Sk)
      : [];

    return {
      source: desc.source,
      events: mapEventsToSteps(primary.events, desc),
      finalState: primary.finalState,
      error: primary.error,
      steps: copy(desc.steps),
      hiddenWellChecks
    };
  }

  function compactTown(t) {
    if (!t || typeof t !== "object") return null;
    return {
      sites: (t.sites || []).map((st) => ({
        id: st.id,
        at: st.at ? { x: st.at.x, y: st.at.y } : null,
        parts: Array.isArray(st.parts) ? st.parts.slice() : []
      })),
      plots: (t.plots || []).map((pl) => ({
        id: pl.id,
        at: pl.at ? { x: pl.at.x, y: pl.at.y } : null,
        state: pl.state || "empty",
        ripe: Boolean(pl.ripe)
      })),
      wells: (t.wells || []).map((w) => ({
        id: w.id,
        at: w.at ? { x: w.at.x, y: w.at.y } : null,
        capacity: Number(w.capacity) || 0,
        level: Number(w.level) || 0,
        overflowed: Boolean(w.overflowed)
      }))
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

  function evaluateModuleProofs(m, d, execution) {
    const s = resolveScenarioForMission(m);
    const rawEvents = execution?.events || [];
    const finalTown = execution?.finalState?.town || {};
    const finalSites = Array.isArray(finalTown.sites) ? finalTown.sites : (m.town?.sites || []);
    const finalPlots = Array.isArray(finalTown.plots) ? finalTown.plots : (m.town?.plots || []);
    const finalWells = Array.isArray(finalTown.wells) ? finalTown.wells : (m.town?.wells || []);
    const desc = describeProgram(m, d, true);

    // 1. World outcomes
    const expectedParts = ["wall", "roof", "door"];
    const siteComplete = (st) => expectedParts.every((p, idx) => st?.parts?.[idx] === p) && st?.parts?.length === 3;
    const builtSiteIds = finalSites.filter(siteComplete).map((st) => st.id);
    const allSitesBuilt = s.sites.length > 0 && builtSiteIds.length === s.sites.length;

    const plotById = new Map(finalPlots.map((pl) => [pl.id, pl]));
    const seedIds = s.seedPlots.map((pl) => pl.id);
    const plantedSeedIds = seedIds.filter((id) => plotById.get(id)?.state === "seeded");
    const allSeedPlotsPlanted = seedIds.length > 0 && plantedSeedIds.length === seedIds.length;

    const expectedRipeIds = s.harvestPlots.filter((pl) => pl.ripe).map((pl) => pl.id);
    const expectedUnripeIds = s.harvestPlots.filter((pl) => !pl.ripe).map((pl) => pl.id);
    const harvestedRipeIds = expectedRipeIds.filter((id) => plotById.get(id)?.state === "harvested");
    const intactUnripeIds = expectedUnripeIds.filter((id) => plotById.get(id)?.state === "unripe");
    const wastedIds = finalPlots.filter((pl) => pl?.state === "wasted").map((pl) => pl.id);
    const unripeFailures = rawEvents.filter((e) => e.type === "town-harvest" && e.failure === "unripe");
    const allRipeHarvested = expectedRipeIds.length > 0 && harvestedRipeIds.length === expectedRipeIds.length;
    const allUnripeSafe = wastedIds.length === 0
      && unripeFailures.length === 0
      && intactUnripeIds.length === expectedUnripeIds.length;

    const well = finalWells[0] || null;
    const wellFull = Boolean(well && !well.overflowed && Number(well.level) >= Number(well.capacity));

    const worldSuccess = Boolean(
      !execution?.error
      && allSitesBuilt
      && allSeedPlotsPlanted
      && allRipeHarvested
      && allUnripeSafe
      && wellFull
    );

    // 2. Module 1 proof: granaryByFn
    const granaryCalls = rawEvents.filter(
      (e) => e.type === "function-call" && e.functionCall?.name === FUNCTION_NAME
    );
    const granaryCallIds = new Set(granaryCalls.map((e) => e.callId).filter((id) => id !== null && id !== undefined));
    const fnBuildsBySite = new Map();
    for (const ev of rawEvents) {
      if (ev.type === "town-build" && !ev.failure && granaryCallIds.has(ev.callId) && ev.town?.siteId) {
        const parts = fnBuildsBySite.get(ev.town.siteId) || [];
        parts.push(ev.town.part);
        fnBuildsBySite.set(ev.town.siteId, parts);
      }
    }
    const allSitesBuiltByFn = s.sites.every((st) => {
      const builtParts = fnBuildsBySite.get(st.id) || [];
      return expectedParts.every((p) => builtParts.includes(p));
    });
    const granaryByFn = Boolean(
      !execution?.error
      && allSitesBuilt
      && (d.definition || []).length > 0
      && granaryCalls.length >= s.sites.length
      && allSitesBuiltByFn
    );

    // 3. Module 2 proof: seedingByFor
    const repeatStepsWithRange = desc.mainSteps.filter((st) => {
      if (st.kind !== "repeat") return false;
      return rawEvents.some((e) => e.type === "range-input" && e.line >= st.line && e.line <= st.endLine);
    });
    const plantedInFor = new Set();
    for (const ev of rawEvents) {
      if (ev.type === "town-plant" && !ev.failure && ev.town?.plotId && seedIds.includes(ev.town.plotId)) {
        const insideFor = repeatStepsWithRange.some((st) => ev.line > st.line && ev.line <= st.endLine);
        if (insideFor) plantedInFor.add(ev.town.plotId);
      }
    }
    const seedingByFor = Boolean(
      !execution?.error
      && allSeedPlotsPlanted
      && seedIds.every((id) => plantedInFor.has(id))
    );

    // 4. Module 3 proof: harvestByIfRipe
    const harvestZoneIds = new Set(s.harvestPlots.map((pl) => pl.id));
    const ifHarvestLinePairs = [];
    for (const st of desc.mainSteps) {
      if (st.kind === "if_harvest") {
        ifHarvestLinePairs.push({ condLine: st.line, harvestLine: st.endLine });
      } else if (st.kind === "repeat" && Array.isArray(st.body)) {
        let cursor = st.line + 1;
        for (const sub of st.body) {
          if (sub === "if_harvest") {
            ifHarvestLinePairs.push({ condLine: cursor, harvestLine: cursor + 1 });
            cursor += 2;
          } else {
            cursor += 1;
          }
        }
      }
    }
    const lastRipeSenseByPlot = new Map();
    const sensedZoneCPlots = new Set();
    const guardedHarvested = new Set();
    let unguardedHarvestDetected = false;
    for (const ev of rawEvents) {
      if (ev.type === "town-is_ripe" && ev.town?.plotId) {
        if (harvestZoneIds.has(ev.town.plotId)) sensedZoneCPlots.add(ev.town.plotId);
        lastRipeSenseByPlot.set(ev.town.plotId, Boolean(ev.value));
      } else if (ev.type === "town-harvest") {
        if (ev.failure === "unripe") {
          unguardedHarvestDetected = true;
          continue;
        }
        const plotId = ev.town?.plotId;
        const fromIfCard = ifHarvestLinePairs.some((pair) => ev.line === pair.harvestLine);
        if (plotId && lastRipeSenseByPlot.get(plotId) === true && fromIfCard) {
          guardedHarvested.add(plotId);
        } else {
          unguardedHarvestDetected = true;
        }
      }
    }
    const harvestByIfRipe = Boolean(
      !execution?.error
      && allRipeHarvested
      && allUnripeSafe
      && !unguardedHarvestDetected
      && expectedRipeIds.every((id) => guardedHarvested.has(id))
      && s.harvestPlots.every((pl) => sensedZoneCPlots.has(pl.id))
    );

    // 5. Module 4 proof: wateringByWhile
    const hiddenChecks = Array.isArray(execution?.hiddenWellChecks) ? execution.hiddenWellChecks : [];
    const hiddenAllPassed = hiddenChecks.length === HIDDEN_WELL_REMAINING.length
      && hiddenChecks.every((chk) => chk.full && !chk.overflowed && !chk.error && chk.tankChecks > 0);
    const hasWhileNotTankFull = desc.mainSteps.some(
      (st) => st.kind === "while_loop" && st.cond === "not tank_full()" && st.body.includes("pump")
    );
    const visibleTankChecks = rawEvents.filter((e) => e.type === "town-tank_full").length;
    const hasRawMainPump = desc.mainSteps.some((st) => st.kind === "pump" || (st.kind === "repeat" && st.body.includes("pump")));
    const wateringByWhile = Boolean(
      !execution?.error
      && wellFull
      && hasWhileNotTankFull
      && !hasRawMainPump
      && visibleTankChecks > 0
      && hiddenAllPassed
    );

    const moduleProofs = {
      granaryByFn: {
        ok: granaryByFn,
        label: "函数仓库",
        summary: granaryByFn
          ? `已调用 ${FUNCTION_NAME}() ×${granaryCalls.length} 建成 ${builtSiteIds.length}/${s.sites.length} 座仓库`
          : allSitesBuilt
            ? `仓库已建成，但未全程通过 ${FUNCTION_NAME}() 建造`
            : `已完成 ${builtSiteIds.length}/${s.sites.length} 座仓库`
      },
      seedingByFor: {
        ok: seedingByFor,
        label: "循环播种",
        summary: seedingByFor
          ? `已通过 for 循环播完 ${plantedSeedIds.length}/${seedIds.length} 块秧田`
          : allSeedPlotsPlanted
            ? "秧田已播完，但未使用 for 循环（存在手写平铺）"
            : `已播种 ${plantedSeedIds.length}/${seedIds.length} 块秧田`
      },
      harvestByIfRipe: {
        ok: harvestByIfRipe,
        label: "条件收割",
        summary: harvestByIfRipe
          ? `已检测全部 ${s.harvestPlots.length} 块麦田并精准收割 ${harvestedRipeIds.length} 块成熟麦`
          : wastedIds.length > 0 || unripeFailures.length > 0
            ? `发生误割青麦导致枯萎（${wastedIds.join("、") || "unripe"}）`
            : allRipeHarvested && allUnripeSafe
              ? "金麦虽收完，但未对每块麦田使用 if is_ripe(): 条件检查"
              : `已安全收割 ${harvestedRipeIds.length}/${expectedRipeIds.length} 块成熟麦`
      },
      wateringByWhile: {
        ok: wateringByWhile,
        label: "while打水",
        summary: wateringByWhile
          ? "已用 while not tank_full(): pump() 蓄满水塔并通过隐藏水位 [0/1/4] 检验"
          : !hasWhileNotTankFull
            ? "未使用 while not tank_full(): pump()（固定次数无法适应变化水位）"
            : wellFull
              ? "可见水位虽满，但隐藏水位 [0/1/4] 验证未全部通过"
              : "果园水塔尚未蓄满"
      }
    };

    const conceptSuccess = Boolean(
      granaryByFn && seedingByFor && harvestByIfRipe && wateringByWhile
    );
    const passedCount = [granaryByFn, seedingByFor, harvestByIfRipe, wateringByWhile].filter(Boolean).length;

    return {
      worldSuccess,
      conceptSuccess,
      moduleProofs,
      passedCount,
      allSitesBuilt,
      allSeedPlotsPlanted,
      allRipeHarvested,
      allUnripeSafe,
      wellFull,
      wastedIds,
      unripeFailuresCount: unripeFailures.length,
      hiddenChecks
    };
  }

  function buildFailureMessage(execution, evalResult) {
    if (execution?.error) return execution.error;
    if (evalResult.wastedIds.length > 0 || evalResult.unripeFailuresCount > 0) {
      return `在金麦梯田对未成熟小麦直接执行了 harvest()，麦苗已枯萎（${evalResult.wastedIds.join("、") || "wasted"}）！请用 if is_ripe(): harvest() 保护青苗。`;
    }
    const proofs = evalResult.moduleProofs;
    const failed = [
      !proofs.granaryByFn.ok ? `【${proofs.granaryByFn.label}】${proofs.granaryByFn.summary}` : "",
      !proofs.seedingByFor.ok ? `【${proofs.seedingByFor.label}】${proofs.seedingByFor.summary}` : "",
      !proofs.harvestByIfRipe.ok ? `【${proofs.harvestByIfRipe.label}】${proofs.harvestByIfRipe.summary}` : "",
      !proofs.wateringByWhile.ok ? `【${proofs.wateringByWhile.label}】${proofs.wateringByWhile.summary}` : ""
    ].filter(Boolean);
    if (!failed.length) return "";
    if (evalResult.worldSuccess) {
      return `虽然农场表面完成了，但以下核心编程能力未过关（已通过 ${evalResult.passedCount}/4 项，不能相互抵消）：${failed.join("；")}。`;
    }
    return `阶段 2 综合任务尚未全部通过（已通过 ${evalResult.passedCount}/4 项）：${failed.join("；")}。`;
  }

  function programModel(d) {
    return {
      definition: (d?.definition || []).map((s) => ({ action: s.action })),
      commands: (d?.commands || []).map((s) => {
        if (s.action === "repeat") return { action: "repeat", count: s.count, body: s.body.slice() };
        if (s.action === "while_loop") return { action: "while_loop", cond: s.cond, body: s.body.slice() };
        return { action: s.action };
      })
    };
  }

  function assess(m, d, execution, assisted = false) {
    const rawEvents = execution?.events || [];
    const events = rawEvents.map((ev) => ({ ...ev, state: compactState(ev.state) }));
    const evalResult = evaluateModuleProofs(m, d, execution);
    const success = Boolean(evalResult.worldSuccess && evalResult.conceptSuccess);
    const failure = success ? "" : buildFailureMessage(execution, evalResult);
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
      worldSuccess: Boolean(evalResult.worldSuccess),
      success,
      failure,
      source: execution?.source || "",
      events: copy(events),
      program: [],
      routeProgram: [],
      path: [],
      trace: [],
      programModel: model,
      programVersion: E().canonical(model),
      ruleVersion: E().canonical({ capability: "stage2-integrated-farm-4modules" }),
      practiceOnly: false,
      targetOrderCorrect: true,
      predictionCorrect: true,
      modules: {
        granaryByFn: evalResult.moduleProofs.granaryByFn.ok,
        seedingByFor: evalResult.moduleProofs.seedingByFor.ok,
        harvestByIfRipe: evalResult.moduleProofs.harvestByIfRipe.ok,
        wateringByWhile: evalResult.moduleProofs.wateringByWhile.ok,
        passedCount: evalResult.passedCount,
        totalCount: 4,
        proofs: copy(evalResult.moduleProofs),
        hiddenWellChecks: copy(evalResult.hiddenChecks)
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
      definition: copy(d.definition),
      activeTab: d.activeTab,
      selected: d.selected,
      selectedFunction: d.selectedFunction,
      nextId: d.nextId
    };
  }

  function parseCompoundValue(rawValue) {
    const str = String(rawValue ?? "");
    const sep = str.indexOf(":");
    if (sep < 0) return { stepId: Number(str), arg: "" };
    return {
      stepId: Number(str.slice(0, sep)),
      arg: str.slice(sep + 1)
    };
  }

  function edit(m, p, { action, field, value } = {}) {
    const d = draft(p);
    const mainLimit = Number.isInteger(m?.limit) && m.limit > 0 ? m.limit : DEFAULT_MAIN_LIMIT;
    const fnLimit = Number.isInteger(m?.fnLimit) && m.fnLimit > 0 ? m.fnLimit : DEFAULT_FN_LIMIT;

    // Function-tab explicit actions (#structuredFunctionPanel)
    if (action === "select-function") {
      const targetId = Number(value);
      d.selectedFunction = d.selectedFunction === targetId ? null : targetId;
      return { reset: false, notice: "" };
    }
    if (action === "clear-function") {
      remember(d);
      d.definition = [];
      d.selectedFunction = null;
      return { reset: true, notice: "" };
    }
    if (action === "add-function") {
      const act = String(value || "");
      if (!FUNCTION_ALLOWED.includes(act)) return { reset: false, notice: "" };
      const idx = d.definition.findIndex((s) => s.id === d.selectedFunction);
      if (idx < 0 && d.definition.length >= fnLimit) {
        return { reset: false, notice: `蓝图函数最多放 ${fnLimit} 张卡。` };
      }
      remember(d);
      const id = idx >= 0 ? d.definition[idx].id : d.nextId++;
      const step = { id, action: act };
      if (idx >= 0) {
        d.definition.splice(idx, 1, step);
        d.selectedFunction = null;
      } else {
        d.definition.push(step);
      }
      return { reset: true, notice: "" };
    }
    if (action === "remove-function") {
      const targetId = Number(value);
      const idx = d.definition.findIndex((s) => s.id === targetId);
      if (idx < 0) return { reset: false, notice: "" };
      remember(d);
      d.definition.splice(idx, 1);
      if (d.selectedFunction === targetId) d.selectedFunction = null;
      return { reset: true, notice: "" };
    }

    if (action === "tab") {
      d.activeTab = value === "function" ? "function" : "main";
      return { reset: false, notice: "" };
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
        d.commands = copy(d.undo.commands || []);
        d.definition = copy(d.undo.definition || []);
        d.activeTab = d.undo.activeTab === "function" ? "function" : "main";
        d.selected = d.undo.selected ?? null;
        d.selectedFunction = d.undo.selectedFunction ?? null;
        d.nextId = Number(d.undo.nextId) || d.nextId;
        d.undo = null;
      } else if (d.commands.length) {
        d.commands.pop();
        d.selected = null;
      } else if (d.definition.length) {
        d.definition.pop();
        d.selectedFunction = null;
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
      const act = String(value || "");
      if (!MAIN_ALLOWED.includes(act)) return { reset: false, notice: "" };
      const idx = d.commands.findIndex((s) => s.id === d.selected);
      if (idx < 0 && d.commands.length >= mainLimit) {
        return { reset: false, notice: `主程序最多放 ${mainLimit} 张卡。` };
      }
      remember(d);
      const id = idx >= 0 ? d.commands[idx].id : d.nextId++;
      const step = act === "repeat"
        ? { id, action: "repeat", count: 3, body: ["move", "plant"] }
        : act === "while_loop"
          ? { id, action: "while_loop", cond: "not tank_full()", body: ["pump"] }
          : { id, action: act };
      if (idx >= 0) {
        d.commands.splice(idx, 1, step);
        d.selected = null;
      } else {
        d.commands.push(step);
      }
      return { reset: true, notice: "" };
    }
    if (action === "remove") {
      const targetId = Number(value);
      const idx = d.commands.findIndex((s) => s.id === targetId);
      if (idx < 0) return { reset: false, notice: "" };
      remember(d);
      d.commands.splice(idx, 1);
      if (d.selected === targetId) d.selected = null;
      return { reset: true, notice: "" };
    }

    // Nested loop / while step controls
    if (action === "repeat-count") {
      const { stepId, arg } = parseCompoundValue(value);
      const step = d.commands.find((s) => s.id === stepId && s.action === "repeat");
      if (!step) return { reset: false, notice: "" };
      remember(d);
      const delta = arg === "inc" ? 1 : arg === "dec" ? -1 : 0;
      const next = delta !== 0 ? step.count + delta : (Number.parseInt(arg, 10) || step.count);
      step.count = Math.min(MAX_REPEAT_COUNT, Math.max(1, next));
      return { reset: true, notice: "" };
    }
    if (field === "repeat-count") {
      const targetId = Number(d.selected);
      const step = d.commands.find((s) => s.id === targetId && s.action === "repeat");
      if (!step) return { reset: false, notice: "" };
      remember(d);
      step.count = Math.min(MAX_REPEAT_COUNT, Math.max(1, Number.parseInt(value, 10) || 1));
      return { reset: true, notice: "" };
    }
    if (action === "repeat-body-add") {
      const { stepId, arg } = parseCompoundValue(value);
      const step = d.commands.find((s) => s.id === stepId && s.action === "repeat");
      if (!step || !REPEAT_BODY_ALLOWED.includes(arg) || step.body.length >= 6) {
        return { reset: false, notice: "" };
      }
      remember(d);
      step.body.push(arg);
      return { reset: true, notice: "" };
    }
    if (action === "repeat-body-pop") {
      const { stepId, arg } = parseCompoundValue(value);
      const step = d.commands.find((s) => s.id === stepId && s.action === "repeat");
      const removeIdx = Number.parseInt(arg, 10);
      if (!step || step.body.length <= 1) return { reset: false, notice: "" };
      remember(d);
      if (Number.isInteger(removeIdx) && removeIdx >= 0 && removeIdx < step.body.length) {
        step.body.splice(removeIdx, 1);
      } else {
        step.body.pop();
      }
      return { reset: true, notice: "" };
    }
    if (action === "while-cond") {
      const { stepId, arg } = parseCompoundValue(value);
      const step = d.commands.find((s) => s.id === stepId && s.action === "while_loop");
      if (!step || !WHILE_CONDITIONS.some((c) => c.value === arg)) return { reset: false, notice: "" };
      remember(d);
      step.cond = arg;
      return { reset: true, notice: "" };
    }
    if (action === "while-body-add") {
      const { stepId, arg } = parseCompoundValue(value);
      const step = d.commands.find((s) => s.id === stepId && s.action === "while_loop");
      if (!step || !WHILE_BODY_ALLOWED.includes(arg) || step.body.length >= MAX_WHILE_BODY) {
        return { reset: false, notice: "" };
      }
      remember(d);
      step.body.push(arg);
      return { reset: true, notice: "" };
    }
    if (action === "while-body-pop") {
      const { stepId, arg } = parseCompoundValue(value);
      const step = d.commands.find((s) => s.id === stepId && s.action === "while_loop");
      const removeIdx = Number.parseInt(arg, 10);
      if (!step || step.body.length <= 1) return { reset: false, notice: "" };
      remember(d);
      if (Number.isInteger(removeIdx) && removeIdx >= 0 && removeIdx < step.body.length) {
        step.body.splice(removeIdx, 1);
      } else {
        step.body.pop();
      }
      return { reset: true, notice: "" };
    }
    return { reset: false, notice: "" };
  }

  function feedback(m, p, attempt) {
    if (!attempt) return "";
    if (attempt.success) {
      if (attempt.assisted) {
        return "四个农场模块全部过关！因本轮使用过强提示，请点击“换一张独立岛”独立通关一次以记录掌握证据。";
      }
      if (attempt.phase === "guided") {
        return "阶段 2 引导岛 4 项能力证据全部成立！点击“下一步：独立农场迁移岛”继续挑战。";
      }
      return "太棒了！函数建仓、for 循环播种、if 条件收割与 while 蓄水四项能力在迁移岛全部验证通过！";
    }
    return attempt.failure || "四项能力尚未全部达成，请查看下方 4 项证据仪表盘逐步排查。";
  }

  function instantiateCardList(specs, nextIdRef) {
    return (specs || []).map((spec) => {
      const id = nextIdRef.value++;
      if (spec.action === "repeat") {
        return {
          id,
          action: "repeat",
          count: spec.count,
          body: spec.body.slice()
        };
      }
      if (spec.action === "while_loop") {
        return {
          id,
          action: "while_loop",
          cond: spec.cond,
          body: spec.body.slice()
        };
      }
      return { id, action: spec.action };
    });
  }

  function reference(m, p) {
    const s = resolveScenarioForMission(m);
    const d = draft(p);
    remember(d);
    const nextIdRef = { value: Math.max(1, Number(d.nextId) || 1) };
    d.definition = instantiateCardList(s.referenceDef, nextIdRef);
    d.commands = instantiateCardList(s.referenceMain, nextIdRef);
    d.nextId = nextIdRef.value;
    d.activeTab = "main";
    d.selected = null;
    d.selectedFunction = null;
    return d;
  }

  function render(m, p, context = {}) {
    return root.CodeQuestTownLesson16UI.render(m, p, context);
  }

  function builder(m, p, context = {}) {
    return root.CodeQuestTownLesson16UI.builder(m, p, context);
  }

  const adapter = {
    revision,
    LESSON_NO,
    FUNCTION_NAME,
    ACTIONS,
    MAIN_ALLOWED,
    FUNCTION_ALLOWED,
    REPEAT_BODY_ALLOWED,
    WHILE_BODY_ALLOWED,
    WHILE_CONDITIONS,
    DEFAULT_MAIN_LIMIT,
    DEFAULT_FN_LIMIT,
    HIDDEN_WELL_REMAINING,
    scenario,
    mission,
    draft,
    describeProgram,
    source,
    compile,
    assess,
    record,
    reconcile,
    edit,
    feedback,
    reference,
    render,
    builder
  };

  root.CodeQuestTownLesson16 = adapter;
  root.CodeQuestStructuredLessons.supersede(LESSON_NO, adapter);
  root.CodeQuestStructuredLessons.registerVariant("2.2", LESSON_NO, adapter);
})(typeof globalThis !== "undefined" ? globalThis : window);
