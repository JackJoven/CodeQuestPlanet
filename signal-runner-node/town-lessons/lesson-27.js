// 归属工单：12 · 阶段 4（规划与协作）（第 27 课 · 对象与职责 · 村民分工 · 课程适配器）
// PRD 第 5 节对应行：| 27 | 对象 | **村民分工**：农夫只会种地，建筑师只会盖房 | 对象方法 | 每个任务由有能力的对象执行 | 让建筑师去种地 |
(function (root) {
  "use strict";

  const LESSON_NO = 27;
  const revision = "2.2-27.1";
  const DEFAULT_LIMIT = 24;
  const MAX_LIMIT = 36;
  const VILLAGER_ENERGY = 32;

  const FARMER_ID = "农夫";
  const BUILDER_ID = "建筑师";
  const REQUIRED_PARTS = ["wall", "roof", "door"];

  const ACTIONS = {
    farm_move: { role: "farm", method: "move()", label: "农田 · 前进", kind: "farm" },
    farm_left: { role: "farm", method: "turn_left()", label: "农田 · 左转", kind: "farm" },
    farm_right: { role: "farm", method: "turn_right()", label: "农田 · 右转", kind: "farm" },
    farm_plant: { role: "farm", method: "plant()", label: "农田 · 播种", kind: "farm" },
    farm_harvest: { role: "farm", method: "harvest()", label: "农田 · 收割", kind: "farm" },
    build_move: { role: "build", method: "move()", label: "盖房 · 前进", kind: "build" },
    build_left: { role: "build", method: "turn_left()", label: "盖房 · 左转", kind: "build" },
    build_right: { role: "build", method: "turn_right()", label: "盖房 · 右转", kind: "build" },
    build_wall: { role: "build", method: 'build("wall")', label: "盖房 · 盖墙", kind: "build" },
    build_roof: { role: "build", method: 'build("roof")', label: "盖房 · 盖屋顶", kind: "build" },
    build_door: { role: "build", method: 'build("door")', label: "盖房 · 装门", kind: "build" },
    finish: { role: "global", method: "finish_mission()", label: "提交合作委托", kind: "logic" }
  };

  const MAIN_ALLOWED = [
    "farm_move",
    "farm_left",
    "farm_right",
    "farm_plant",
    "farm_harvest",
    "build_move",
    "build_left",
    "build_right",
    "build_wall",
    "build_roof",
    "build_door",
    "finish"
  ];

  const RECEIVER_CHOICES = [
    { value: "farmer", label: "farmer · 农夫 (Farmer)" },
    { value: "builder", label: "builder · 建筑师 (Builder)" }
  ];

  const ALLOWED_FUNCTIONS = new Set([
    "Farmer",
    "Builder",
    "move",
    "turn_left",
    "turn_right",
    "wait",
    "plant",
    "harvest",
    "is_ripe",
    "build",
    "finish_mission"
  ]);

  const VILLAGER_PRELUDE = [
    "class Villager:",
    "    def __init__(self, name, energy, x=None, y=None, direction='E'):",
    "        self.name = name",
    "        self.energy = energy",
    "        __object_created__(name, self.kind, energy, x, y, direction, 0, 0)",
    "    def move(self):",
    "        __object_select__(self.name)",
    "        __object_before_action__(self.name, 'move')",
    "        move()",
    "        self.energy = self.energy - 1",
    "        __object_action__(self.name, self.kind, 'move')",
    "    def turn_left(self):",
    "        __object_select__(self.name)",
    "        turn_left()",
    "        __object_action__(self.name, self.kind, 'turn_left')",
    "    def turn_right(self):",
    "        __object_select__(self.name)",
    "        turn_right()",
    "        __object_action__(self.name, self.kind, 'turn_right')",
    "    def wait(self):",
    "        __object_select__(self.name)",
    "        wait()",
    "        __object_action__(self.name, self.kind, 'wait')",
    "",
    "class Farmer(Villager):",
    "    kind = 'Farmer'",
    "    def plant(self):",
    "        __object_select__(self.name)",
    "        plant()",
    "        __object_action__(self.name, self.kind, 'plant')",
    "    def harvest(self):",
    "        __object_select__(self.name)",
    "        harvest()",
    "        __object_action__(self.name, self.kind, 'harvest')",
    "    def is_ripe(self):",
    "        __object_select__(self.name)",
    "        __object_action__(self.name, self.kind, 'is_ripe')",
    "        return is_ripe()",
    "    def build(self, part='wall'):",
    "        __object_select__(self.name)",
    "        __object_capability_error__(self.name, self.kind, 'build')",
    "",
    "class Builder(Villager):",
    "    kind = 'Builder'",
    "    def build(self, part='wall'):",
    "        __object_select__(self.name)",
    "        build(part)",
    "        __object_action__(self.name, self.kind, 'build')",
    "    def plant(self):",
    "        __object_select__(self.name)",
    "        __object_capability_error__(self.name, self.kind, 'plant')",
    "    def harvest(self):",
    "        __object_select__(self.name)",
    "        __object_capability_error__(self.name, self.kind, 'harvest')",
    "    def is_ripe(self):",
    "        __object_select__(self.name)",
    "        __object_capability_error__(self.name, self.kind, 'is_ripe')"
  ].join("\n");

  const copy = (value) => JSON.parse(JSON.stringify(value));
  const E = () => root.CodeQuestEvidence;

  function applyHomesteadGrid(width, height, roadCoords, waterCoords, start) {
    const road = new Set(roadCoords.map(([x, y]) => `${x},${y}`));
    const water = new Set(waterCoords.map(([x, y]) => `${x},${y}`));
    const startKey = `${start.x},${start.y}`;
    const rows = [];
    for (let y = 0; y < height; y += 1) {
      let row = "";
      for (let x = 0; x < width; x += 1) {
        const key = `${x},${y}`;
        if (key === startKey) row += "S";
        else if (water.has(key)) row += "~";
        else if (road.has(key)) row += "s";
        else row += "g";
      }
      rows.push(row);
    }
    return rows;
  }

  function buildTerraceTerrain({
    grid,
    groundRoadCoords = [],
    upperRoadCoords = [],
    groundSiteCoords = [],
    upperSiteCoords = [],
    hillCoords = [],
    stairs = []
  }) {
    const groundSet = new Set([
      ...groundRoadCoords.map(([x, y]) => `${x},${y}`),
      ...groundSiteCoords.map(([x, y]) => `${x},${y}`)
    ]);
    const upperSet = new Set([
      ...upperRoadCoords.map(([x, y]) => `${x},${y}`),
      ...upperSiteCoords.map(([x, y]) => `${x},${y}`)
    ]);
    const hillSet = new Set(hillCoords.map(([x, y]) => `${x},${y}`));
    const upperNeighbors = new Set();
    for (const [ux, uy] of [...upperRoadCoords, ...upperSiteCoords]) {
      for (const [dx, dy] of [[0, -1], [1, 0], [0, 1], [-1, 0]]) {
        upperNeighbors.add(`${ux + dx},${uy + dy}`);
      }
    }

    const heights = {};
    for (let y = 0; y < grid.length; y += 1) {
      const row = grid[y] || "";
      for (let x = 0; x < row.length; x += 1) {
        const ch = row[x];
        if (ch === "_" || ch === " " || ch === "~" || ch === "#") continue;
        const key = `${x},${y}`;
        if (groundSet.has(key)) continue;
        if (upperSet.has(key)) {
          heights[key] = 1;
        } else if (hillSet.has(key) || upperNeighbors.has(key)) {
          heights[key] = 2;
        } else {
          heights[key] = 1;
        }
      }
    }
    return {
      version: "1.8",
      heights,
      stairs: copy(stairs || []),
      portals: [],
      switches: [],
      gates: []
    };
  }

  function makeHomesteadScenario({
    key,
    phase,
    variant,
    title,
    variantTitle,
    goal,
    width,
    height,
    farmer,
    builder,
    farmZoneLabel,
    buildZoneLabel,
    groundRoadCoords,
    upperRoadCoords,
    groundSiteCoords = [],
    upperSiteCoords = [],
    waterCoords,
    hillCoords = [],
    stairs,
    bridges,
    landmarks,
    trees,
    plots,
    sites,
    worldLabels,
    refCommands,
    hints
  }) {
    const roadCoords = [...groundRoadCoords, ...upperRoadCoords];
    const grid = applyHomesteadGrid(width, height, roadCoords, waterCoords, farmer.at);
    const terrain = buildTerraceTerrain({
      grid,
      groundRoadCoords,
      upperRoadCoords,
      groundSiteCoords,
      upperSiteCoords,
      hillCoords,
      stairs
    });
    const props = [
      ...bridges.map((b) => ({ kind: "plank-bridge", at: copy(b.at), axis: b.axis, variant: "oak" })),
      ...landmarks.map((lm) => ({ ...copy(lm), facing: "E" })),
      ...trees.map((t) => ({ kind: "pines", at: copy(t), facing: "E" }))
    ];

    return {
      key,
      phase,
      variant,
      title,
      variantTitle,
      goal,
      grid,
      start: copy(farmer.at),
      startDir: farmer.dir,
      energy: 60,
      limit: DEFAULT_LIMIT,
      terrain,
      farmer: copy(farmer),
      builder: copy(builder),
      farmZoneLabel,
      buildZoneLabel,
      plots: copy(plots),
      sites: copy(sites),
      bridges: copy(bridges),
      stairs: copy(stairs),
      landmarks: copy(landmarks),
      trees: copy(trees),
      props,
      worldLabels: copy(worldLabels),
      refCommands: copy(refCommands),
      hints: copy(hints)
    };
  }

  function makeScenarioGuided() {
    const width = 12;
    const height = 9;
    const groundRoadCoords = [
      [1, 5], [2, 5], [3, 5], [4, 5], [5, 5], [6, 5]
    ];
    const upperRoadCoords = [
      [6, 4], [6, 3], [7, 3], [8, 3]
    ];
    const upperSiteCoords = [[9, 3]];
    const waterCoords = [
      [5, 0], [5, 1], [5, 2], [5, 3], [5, 4], [5, 6], [5, 7], [5, 8]
    ];
    const hillCoords = [
      [2, 2], [8, 1], [10, 2], [3, 6], [7, 2], [0, 1], [1, 7], [10, 6], [11, 1]
    ];
    const farmer = { id: FARMER_ID, at: { x: 1, y: 5 }, dir: "E", zone: "西岸农田梯田" };
    const builder = { id: BUILDER_ID, at: { x: 7, y: 3 }, dir: "E", zone: "东岸木屋高台" };
    const plots = [
      { id: "F1", at: { x: 2, y: 5 }, state: "empty", ripe: false },
      { id: "F2", at: { x: 3, y: 5 }, state: "empty", ripe: false },
      { id: "F3", at: { x: 4, y: 5 }, state: "planted", ripe: true }
    ];
    const sites = [
      { id: "H1", at: { x: 9, y: 3 }, kind: "house", theme: "cottage", parts: [], facing: "E" }
    ];
    return makeHomesteadScenario({
      key: "guided-0",
      phase: "guided",
      variant: 0,
      title: "对象与职责 · 村民分工",
      variantTitle: "引导岛 · 西田东屋合作农庄",
      goal: "农夫 (Farmer) 负责种田与收割，建筑师 (Builder) 负责按 墙 → 屋顶 → 门 盖木屋。请先为两类任务分派拥有该能力的对象，再编排各自步骤！",
      width,
      height,
      farmer,
      builder,
      farmZoneLabel: "西岸农田梯田（F1–F3）",
      buildZoneLabel: "东岸高台工地（H1）",
      groundRoadCoords,
      upperRoadCoords,
      upperSiteCoords,
      waterCoords,
      hillCoords,
      stairs: [{ from: { x: 6, y: 5 }, to: { x: 6, y: 4 } }],
      bridges: [{ at: { x: 5, y: 5 }, axis: "x" }],
      landmarks: [
        { kind: "windmill", at: { x: 2, y: 2 }, spinOnComplete: true, label: "农庄风车" },
        { kind: "bakery", at: { x: 8, y: 1 }, label: "东坡烘焙坊" },
        { kind: "house", at: { x: 10, y: 2 }, label: "村舍小屋" },
        { kind: "stall", at: { x: 3, y: 6 }, label: "田边集市摊" },
        { kind: "crates", at: { x: 7, y: 2 }, label: "木材补给箱" }
      ],
      trees: [{ x: 0, y: 1 }, { x: 1, y: 7 }, { x: 10, y: 6 }, { x: 11, y: 1 }],
      plots,
      sites,
      worldLabels: [
        { at: { x: 3, y: 5 }, text: "西岸农田" },
        { at: { x: 5, y: 5 }, text: "木板桥" },
        { at: { x: 9, y: 3 }, text: "东台工地 H1" },
        { at: { x: 2, y: 2 }, text: "农庄风车" }
      ],
      refCommands: [
        "farm_move", "farm_plant", "farm_move", "farm_plant", "farm_move", "farm_harvest",
        "build_move", "build_wall", "build_roof", "build_door",
        "finish"
      ],
      hints: [
        "先看「村民能力卡片」：农夫 (farmer) 会 plant()/harvest()，建筑师 (builder) 会 build(\"wall\"/\"roof\"/\"door\")。把农田任务派给 builder 会触发真实报错「建筑师不会种田」！",
        "在上方下拉框选好「农田任务 → farmer」和「盖房任务 → builder」；农夫前方 3 块田依次是 空田、空田、熟麦，建筑师前方 1 步面对 H1。",
        "参考顺序：农夫 前进→播种→前进→播种→前进→收割；建筑师 前进→盖墙→盖屋顶→装门；最后点「提交合作委托」。"
      ]
    });
  }

  function makeScenarioChallenge0() {
    const width = 12;
    const height = 9;
    const groundRoadCoords = [
      [5, 5], [6, 5], [7, 5],
      [8, 5], [8, 4], [8, 3], [8, 2], [9, 2], [10, 2]
    ];
    const upperRoadCoords = [
      [2, 5], [3, 5], [4, 5]
    ];
    const upperSiteCoords = [[1, 5]];
    const waterCoords = [
      [6, 0], [6, 1], [6, 2], [6, 3], [6, 4], [6, 6], [6, 7], [6, 8]
    ];
    const hillCoords = [
      [10, 6], [2, 1], [1, 7], [8, 1], [2, 3], [0, 1], [0, 7], [11, 1], [11, 7]
    ];
    const farmer = { id: FARMER_ID, at: { x: 10, y: 2 }, dir: "W", zone: "东岸L形农田" };
    const builder = { id: BUILDER_ID, at: { x: 3, y: 5 }, dir: "W", zone: "西台高地工地" };
    const plots = [
      { id: "F1", at: { x: 9, y: 2 }, state: "planted", ripe: true },
      { id: "F2", at: { x: 8, y: 2 }, state: "empty", ripe: false },
      { id: "F3", at: { x: 8, y: 3 }, state: "empty", ripe: false }
    ];
    const sites = [
      { id: "H1", at: { x: 1, y: 5 }, kind: "house", theme: "cottage", parts: [], facing: "E" }
    ];
    return makeHomesteadScenario({
      key: "challenge-0",
      phase: "challenge",
      variant: 0,
      title: "独立迁移 1 · 东西岗位互换",
      variantTitle: "挑战岛 1 · 西台盖房与东岸弯道农田",
      goal: "两位村民对换了岛屿左右！建筑师 (Builder) 来到了西岸高台，农夫 (Farmer) 来到了东岸 L 形农田。按能力而不是按左右位置重新分工！",
      width,
      height,
      farmer,
      builder,
      farmZoneLabel: "东岸弯道农田（F1熟麦→F2→F3空田）",
      buildZoneLabel: "西岸高台工地（H1）",
      groundRoadCoords,
      upperRoadCoords,
      upperSiteCoords,
      waterCoords,
      hillCoords,
      stairs: [{ from: { x: 5, y: 5 }, to: { x: 4, y: 5 } }],
      bridges: [{ at: { x: 6, y: 5 }, axis: "x" }],
      landmarks: [
        { kind: "windmill", at: { x: 10, y: 6 }, spinOnComplete: true, label: "东庄风车" },
        { kind: "bakery", at: { x: 2, y: 1 }, label: "西台烘焙坊" },
        { kind: "house", at: { x: 1, y: 7 }, label: "西南木屋" },
        { kind: "stall", at: { x: 8, y: 1 }, label: "东市果摊" },
        { kind: "crates", at: { x: 2, y: 3 }, label: "石料木箱" }
      ],
      trees: [{ x: 0, y: 1 }, { x: 0, y: 7 }, { x: 11, y: 1 }, { x: 11, y: 7 }],
      plots,
      sites,
      worldLabels: [
        { at: { x: 1, y: 5 }, text: "西台工地 H1" },
        { at: { x: 6, y: 5 }, text: "跨河木桥" },
        { at: { x: 9, y: 2 }, text: "东岸农田" },
        { at: { x: 10, y: 6 }, text: "东庄风车" }
      ],
      refCommands: [
        "farm_move", "farm_harvest", "farm_move", "farm_plant", "farm_left", "farm_move", "farm_plant",
        "build_move", "build_wall", "build_roof", "build_door",
        "finish"
      ],
      hints: [
        "位置对换后，职责依然跟随类属：农田任务仍选 farmer，盖房任务仍选 builder。",
        "东岸农夫面朝西：先收割熟麦 F1，再走到 F2 播种，左转朝南走到 F3 播种。",
        "西台建筑师面朝西：前进一步面向 H1，按 墙 → 屋顶 → 门 顺序建造即可。"
      ]
    });
  }

  function makeScenarioChallenge1() {
    const width = 12;
    const height = 9;
    const groundRoadCoords = [
      [6, 3], [6, 4], [6, 5], [5, 5], [4, 5], [4, 6], [3, 6], [2, 6]
    ];
    const groundSiteCoords = [[2, 7]];
    const upperRoadCoords = [
      [6, 2], [7, 2], [8, 2], [9, 2], [10, 2]
    ];
    const waterCoords = [
      [0, 4], [1, 4], [2, 4], [3, 4], [4, 4], [5, 4],
      [7, 4], [8, 4], [9, 4], [10, 4], [11, 4]
    ];
    const hillCoords = [
      [2, 1], [10, 6], [4, 1], [5, 7], [1, 6], [0, 1], [11, 1], [0, 7], [11, 7]
    ];
    const farmer = { id: FARMER_ID, at: { x: 6, y: 2 }, dir: "S", zone: "北坡农田高台" };
    const builder = { id: BUILDER_ID, at: { x: 4, y: 6 }, dir: "W", zone: "南岸河湾工地" };
    const plots = [
      { id: "F1", at: { x: 8, y: 2 }, state: "empty", ripe: false },
      { id: "F2", at: { x: 9, y: 2 }, state: "planted", ripe: true },
      { id: "F3", at: { x: 10, y: 2 }, state: "empty", ripe: false }
    ];
    const sites = [
      { id: "H1", at: { x: 2, y: 7 }, kind: "house", theme: "bakery", parts: [], facing: "E" }
    ];
    return makeHomesteadScenario({
      key: "challenge-1",
      phase: "challenge",
      variant: 1,
      title: "独立迁移 2 · 南北双岸转身协作",
      variantTitle: "挑战岛 2 · 北坡梯田与南岸烘焙小屋",
      goal: "北坡农夫面向南站立，南岸建筑师距离工地 H1 两步并需左转朝南。先转向对齐路线，再让两位村民各自发挥专长！",
      width,
      height,
      farmer,
      builder,
      farmZoneLabel: "北坡高台农田（F1空→F2熟→F3空）",
      buildZoneLabel: "南岸河湾工地（H1）",
      groundRoadCoords,
      upperRoadCoords,
      groundSiteCoords,
      waterCoords,
      hillCoords,
      stairs: [{ from: { x: 6, y: 3 }, to: { x: 6, y: 2 } }],
      bridges: [{ at: { x: 6, y: 4 }, axis: "z" }],
      landmarks: [
        { kind: "windmill", at: { x: 2, y: 1 }, spinOnComplete: true, label: "山顶风车" },
        { kind: "bakery", at: { x: 10, y: 6 }, label: "南村烤坊" },
        { kind: "house", at: { x: 4, y: 1 }, label: "北坡农舍" },
        { kind: "stall", at: { x: 5, y: 7 }, label: "南岸货摊" },
        { kind: "crates", at: { x: 1, y: 6 }, label: "建材木箱" }
      ],
      trees: [{ x: 0, y: 1 }, { x: 11, y: 1 }, { x: 0, y: 7 }, { x: 11, y: 7 }],
      plots,
      sites,
      worldLabels: [
        { at: { x: 8, y: 2 }, text: "北坡农田" },
        { at: { x: 6, y: 4 }, text: "南北木桥" },
        { at: { x: 2, y: 7 }, text: "南岸工地 H1" },
        { at: { x: 2, y: 1 }, text: "山顶风车" }
      ],
      refCommands: [
        "farm_left", "farm_move", "farm_move", "farm_plant", "farm_move", "farm_harvest", "farm_move", "farm_plant",
        "build_move", "build_move", "build_left", "build_wall", "build_roof", "build_door",
        "finish"
      ],
      hints: [
        "农夫当前朝南 (S)，左转一次才面向东 (E)，越过 (7,2) 空地到达 F1(8,2) 开始播种。",
        "注意第 2 块田 F2(9,2) 已经是金黄熟麦要收割，第 3 块田 F3(10,2) 是空田要播种。",
        "建筑师从 (4,6) 朝西走两步到 (2,6)，再左转朝南面向 H1(2,7) 盖墙、屋顶、门。"
      ]
    });
  }

  function makeScenarioChallenge2() {
    const width = 13;
    const height = 9;
    const groundRoadCoords = [
      [5, 3], [6, 3], [7, 3], [8, 3], [9, 3], [10, 3], [11, 3]
    ];
    const upperRoadCoords = [
      [1, 1], [2, 1], [3, 1], [4, 1], [5, 1], [5, 2]
    ];
    const upperSiteCoords = [[4, 2], [2, 2]];
    const waterCoords = [
      [6, 0], [6, 1], [6, 2], [6, 4], [6, 5], [6, 6], [6, 7], [6, 8]
    ];
    const hillCoords = [
      [10, 6], [2, 5], [9, 5], [4, 6], [1, 5], [0, 1], [1, 7], [11, 1], [11, 7]
    ];
    const farmer = { id: FARMER_ID, at: { x: 8, y: 3 }, dir: "E", zone: "东岸丰收田垄" };
    const builder = { id: BUILDER_ID, at: { x: 5, y: 1 }, dir: "W", zone: "西北双屋高台" };
    const plots = [
      { id: "F1", at: { x: 9, y: 3 }, state: "empty", ripe: false },
      { id: "F2", at: { x: 10, y: 3 }, state: "planted", ripe: true },
      { id: "F3", at: { x: 11, y: 3 }, state: "empty", ripe: false }
    ];
    const sites = [
      { id: "H1", at: { x: 4, y: 2 }, kind: "house", theme: "cottage", parts: [], facing: "E" },
      { id: "H2", at: { x: 2, y: 2 }, kind: "house", theme: "stall", parts: [], facing: "E" }
    ];
    return makeHomesteadScenario({
      key: "challenge-2",
      phase: "challenge",
      variant: 2,
      title: "独立迁移 3 · 双屋工地与东岸农田",
      variantTitle: "挑战岛 3 · 西北双屋工地与东岸田垄",
      goal: "西北高台需要连续建成 H1、H2 两座小屋，东岸田垄需要播收 3 块田。准确分配两位村民并用各自方法完成全部委托！",
      width,
      height,
      farmer,
      builder,
      farmZoneLabel: "东岸农田（F1空→F2熟→F3空）",
      buildZoneLabel: "西北双屋高台（H1、H2）",
      groundRoadCoords,
      upperRoadCoords,
      upperSiteCoords,
      waterCoords,
      hillCoords,
      stairs: [{ from: { x: 5, y: 3 }, to: { x: 5, y: 2 } }],
      bridges: [{ at: { x: 6, y: 3 }, axis: "x" }],
      landmarks: [
        { kind: "windmill", at: { x: 10, y: 6 }, spinOnComplete: true, label: "南庄风车" },
        { kind: "bakery", at: { x: 2, y: 5 }, label: "西湾烘焙坊" },
        { kind: "house", at: { x: 9, y: 5 }, label: "东村木屋" },
        { kind: "stall", at: { x: 4, y: 6 }, label: "集市棚架" },
        { kind: "crates", at: { x: 1, y: 5 }, label: "木材堆" }
      ],
      trees: [{ x: 0, y: 1 }, { x: 1, y: 7 }, { x: 11, y: 1 }, { x: 11, y: 7 }],
      plots,
      sites,
      worldLabels: [
        { at: { x: 3, y: 2 }, text: "西北双工地" },
        { at: { x: 6, y: 3 }, text: "跨河木桥" },
        { at: { x: 10, y: 3 }, text: "东岸农田" },
        { at: { x: 10, y: 6 }, text: "南庄风车" }
      ],
      refCommands: [
        "farm_move", "farm_plant", "farm_move", "farm_harvest", "farm_move", "farm_plant",
        "build_move", "build_left", "build_wall", "build_roof", "build_door",
        "build_right", "build_move", "build_move", "build_left", "build_wall", "build_roof", "build_door",
        "finish"
      ],
      hints: [
        "西北高台共有 H1(4,2) 和 H2(2,2) 两座工地，都在建筑师朝西路径的南侧（左手边）。",
        "建筑师从 (5,1) 朝西走 1 步到 (4,1) 左转朝南盖 H1；右转回西走 2 步到 (2,1) 再左转朝南盖 H2。",
        "农夫从 (8,3) 朝东沿 F1(空)→F2(熟)→F3(空) 依次播种、收割、播种，最后点提交委托。"
      ]
    });
  }

  function buildScenarios() {
    return {
      guided: makeScenarioGuided(),
      challenges: [
        makeScenarioChallenge0(),
        makeScenarioChallenge1(),
        makeScenarioChallenge2()
      ]
    };
  }

  const SCENARIOS = buildScenarios();

  function scenario(phase = "guided", variant = 0) {
    if (phase === "challenge") {
      const num = Number(variant);
      const idx = Number.isInteger(num)
        ? ((num % SCENARIOS.challenges.length) + SCENARIOS.challenges.length) % SCENARIOS.challenges.length
        : 0;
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

  function taskKeyFromProgress(p) {
    const phase = p && p.phase === "challenge" ? "challenge" : "guided";
    const raw = p && p.variant !== undefined ? Number(p.variant) : 0;
    const variant = Number.isInteger(raw)
      ? ((raw % SCENARIOS.challenges.length) + SCENARIOS.challenges.length) % SCENARIOS.challenges.length
      : 0;
    return `${phase}-${variant}`;
  }

  function sanitizeCommands(rawList, nextIdRef) {
    const allowed = new Set(MAIN_ALLOWED);
    const out = [];
    for (const item of Array.isArray(rawList) ? rawList.slice(0, MAX_LIMIT) : []) {
      const act = String(item?.action || "").trim();
      if (!allowed.has(act)) continue;
      const rawId = Number(item?.id);
      const id = Number.isInteger(rawId) && rawId > 0 ? rawId : nextIdRef.value++;
      if (id >= nextIdRef.value) nextIdRef.value = id + 1;
      out.push({ id, action: act });
    }
    return out;
  }

  // Strictly 1 argument: draft(p)
  function draft(p) {
    const target = p && typeof p === "object" ? p : {};
    target.townDrafts = target.townDrafts && typeof target.townDrafts === "object" ? target.townDrafts : {};
    const key = taskKeyFromProgress(target);
    let d = target.townDrafts[key];
    if (!d || typeof d !== "object") {
      d = {
        farmReceiver: "",
        buildReceiver: "",
        commands: [],
        selected: null,
        nextId: 1,
        undo: null
      };
      target.townDrafts[key] = d;
    }

    const validReceivers = new Set(RECEIVER_CHOICES.map((opt) => opt.value));
    d.farmReceiver = validReceivers.has(d.farmReceiver) ? d.farmReceiver : "";
    d.buildReceiver = validReceivers.has(d.buildReceiver) ? d.buildReceiver : "";
    const nextIdRef = { value: Math.max(1, Number(d.nextId) || 1) };
    d.commands = sanitizeCommands(d.commands, nextIdRef);
    d.nextId = nextIdRef.value;
    d.selected = d.commands.some((c) => c.id === d.selected) ? d.selected : null;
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
            systemDrafts: copy(p.systemDrafts || {})
          }
        };
      }
      p.contentRevision = revision;
      p.phase = "guided";
      p.variant = 0;
      p.townDrafts = {};
      p.systemDrafts = {};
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

    const initialObjects = {
      [FARMER_ID]: {
        name: FARMER_ID,
        type: "Farmer",
        x: s.farmer.at.x,
        y: s.farmer.at.y,
        directionName: s.farmer.dir,
        energy: VILLAGER_ENERGY,
        actions: []
      },
      [BUILDER_ID]: {
        name: BUILDER_ID,
        type: "Builder",
        x: s.builder.at.x,
        y: s.builder.at.y,
        directionName: s.builder.dir,
        energy: VILLAGER_ENERGY,
        actions: []
      }
    };

    const m = {
      ...base,
      lessonNo: LESSON_NO,
      contentRevision: revision,
      lessonMode: "v22-town-villager-objects",
      grid: s.grid.slice(),
      startOverride: copy(s.start),
      startDir: s.startDir,
      targetPositions: [],
      required: 0,
      energy: s.energy,
      terrain: copy(s.terrain),
      objects: initialObjects,
      town: {
        version: "2.2",
        diorama: false,
        plots: copy(s.plots),
        sites: copy(s.sites),
        inventory: { wood: 0, seed: 0, wheat: 0, bread: 0, letter: 0 }
      },
      data: {
        farmer: copy(s.farmer),
        builder: copy(s.builder),
        farmZoneLabel: s.farmZoneLabel,
        buildZoneLabel: s.buildZoneLabel,
        plots: copy(s.plots),
        sites: copy(s.sites)
      },
      worldProps: copy(s.props),
      worldLabels: copy(s.worldLabels),
      allowed: MAIN_ALLOWED.slice(),
      limit,
      solution: [],
      solutionFn: [],
      routeChoices: [],
      pythonStudio: null,
      functionEnabled: false,
      townVariantTitle: s.variantTitle,
      semanticConstraints: {
        capability: "villager-role-responsibility",
        farmerStart: copy(s.farmer),
        builderStart: copy(s.builder),
        plotIds: s.plots.map((pl) => pl.id),
        siteIds: s.sites.map((st) => st.id),
        limit
      },
      faultDescriptor: null,
      townLessonMeta: {
        title: s.title,
        variantTitle: s.variantTitle,
        farmer: copy(s.farmer),
        builder: copy(s.builder),
        farmZoneLabel: s.farmZoneLabel,
        buildZoneLabel: s.buildZoneLabel,
        bridges: copy(s.bridges),
        stairs: copy(s.stairs),
        landmarks: copy(s.landmarks),
        trees: copy(s.trees)
      },
      early: {
        v18: true,
        independent: p.phase === "challenge",
        repairing: false,
        requiresUpload: false,
        key: `${revision}-${p.phase}-${p.variant}`,
        title: s.title,
        goal: s.goal,
        rule: "对象方法属于具备该能力的对象：只有 Farmer 拥有 plant()/harvest()，只有 Builder 拥有 build()；把方法交给错误对象会真实运行并触发能力错误。",
        mainStarter: [],
        functionStarter: [],
        faulty: [],
        phaseLabels: ["引导农庄分工", "岗位迁移验证"],
        targets: [],
        prediction: { options: [] },
        hints: copy(s.hints)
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

  function receiverExpression(role, d, preview = false) {
    if (role === "farm") {
      if (d?.farmReceiver === "builder") return "builder";
      if (d?.farmReceiver === "farmer") return "farmer";
      return preview ? "农田负责人" : "";
    }
    if (role === "build") {
      if (d?.buildReceiver === "farmer") return "farmer";
      if (d?.buildReceiver === "builder") return "builder";
      return preview ? "盖房负责人" : "";
    }
    return "";
  }

  function commandCode(action, d, preview = false) {
    const info = ACTIONS[action];
    if (!info) return String(action || "");
    if (info.role === "global") return info.method;
    const target = receiverExpression(info.role, d, preview);
    return `${target}.${info.method}`;
  }

  function describeProgram(m, d, preview = false) {
    const s = resolveScenarioForMission(m);
    const limit = Number.isInteger(m?.limit) && m.limit > 0 ? m.limit : DEFAULT_LIMIT;
    const cmdList = Array.isArray(d?.commands) ? d.commands : [];

    if (!preview) {
      if (!d?.farmReceiver) throw new Error("请先在上方选择「农田任务交给谁」。");
      if (!d?.buildReceiver) throw new Error("请先在上方选择「盖房任务交给谁」。");
      if (!cmdList.length) throw new Error("先点左侧指令卡加入程序，再运行。");
      if (cmdList.length > limit) throw new Error(`主程序最多放 ${limit} 张指令卡。`);
    }

    const lines = [
      `farmer = Farmer("${FARMER_ID}", ${VILLAGER_ENERGY}, ${s.farmer.at.x}, ${s.farmer.at.y}, "${s.farmer.dir}")`,
      `builder = Builder("${BUILDER_ID}", ${VILLAGER_ENERGY}, ${s.builder.at.x}, ${s.builder.at.y}, "${s.builder.dir}")`,
      ""
    ];
    const steps = [];

    for (let idx = 0; idx < cmdList.length; idx += 1) {
      const cmd = cmdList[idx];
      const info = ACTIONS[cmd.action];
      if (!info) throw new Error(`第 ${idx + 1} 条指令无效。`);
      const codeText = commandCode(cmd.action, d, preview);
      lines.push(codeText);
      steps.push({
        id: `command-${cmd.id}`,
        stepId: cmd.id,
        index: idx,
        kind: cmd.action,
        role: info.role,
        label: info.label,
        code: codeText,
        line: lines.length,
        endLine: lines.length
      });
    }

    return {
      source: lines.join("\n"),
      steps
    };
  }

  function source(m, d, preview = false) {
    return describeProgram(m, d, preview).source;
  }

  function formatCapabilityMessage(type, name, action) {
    if (type === "Builder" && (action === "plant" || action === "harvest" || action === "is_ripe")) {
      return `建筑师不会种田：${name} (${type}) 不具备 ${action}() 能力。`;
    }
    if (type === "Farmer" && action === "build") {
      return `农夫不会盖房：${name} (${type}) 不具备 ${action}() 能力。`;
    }
    return `${type} 实例 ${name} 不具备 ${action}() 能力。`;
  }

  function createLessonSk(baseSk) {
    if (!baseSk) throw new Error("缺少 Python 运行器。");
    const wrappedSk = Object.create(baseSk);
    let installedClassNames = [];

    function cleanupBuiltins() {
      for (const key of installedClassNames) {
        delete baseSk.builtins[key];
      }
      installedClassNames = [];
    }

    wrappedSk.importMainWithBody = function (name, dumpJS, body, canSuspend) {
      if (name !== "student") {
        return baseSk.importMainWithBody(name, dumpJS, body, canSuspend);
      }

      const mod = baseSk.importMainWithBody("__town_villagers__", false, VILLAGER_PRELUDE, false);
      const clsDict = mod && mod.$d ? mod.$d : {};
      for (const clsName of ["Villager", "Farmer", "Builder"]) {
        if (clsDict[clsName]) {
          baseSk.builtins[clsName] = clsDict[clsName];
          installedClassNames.push(clsName);
        }
      }

      const origCap = baseSk.builtins.__object_capability_error__;
      if (origCap) {
        baseSk.builtins.__object_capability_error__ = new baseSk.builtin.func(function (namePy, typePy, actionPy) {
          try {
            return origCap.tp$call([namePy, typePy, actionPy]);
          } catch (err) {
            const objName = String(baseSk.ffi.remapToJs(namePy));
            const objType = String(baseSk.ffi.remapToJs(typePy));
            const objAction = String(baseSk.ffi.remapToJs(actionPy));
            const reason = formatCapabilityMessage(objType, objName, objAction);
            throw new baseSk.builtin.RuntimeError(reason);
          }
        });
      }

      return baseSk.importMainWithBody(name, dumpJS, body, canSuspend);
    };

    wrappedSk.__cleanupTownVillagers = cleanupBuiltins;
    return wrappedSk;
  }

  function mapEventsToSteps(events, desc) {
    return (events || []).map((event) => {
      const step = desc.steps.find((st) => event.line >= st.line && event.line <= st.endLine) || null;
      let nextEvent = event;
      if (event.failureKind === "object-capability" && event.object) {
        const msg = formatCapabilityMessage(event.object.type, event.object.name, event.object.action);
        nextEvent = {
          ...event,
          message: `第 ${event.line || 1} 行：${msg}`
        };
      }
      return {
        ...nextEvent,
        programStep: step?.id || null,
        stepLabel: step?.label || "村民初始化"
      };
    });
  }

  // Strictly 2 declared parameters: compile(m, d, Sk = root.Sk) has .length === 2
  async function compile(m, d, Sk = root.Sk) {
    const desc = describeProgram(m, d, false);
    const lessonSk = createLessonSk(Sk);
    const runtime = root.CodeQuestPythonRuntime.create({
      Sk: lessonSk,
      initialEnergy: m.energy,
      apiCallLimit: 320,
      allowedFunctions: ALLOWED_FUNCTIONS,
      languageFeatures: [],
      objectModel: true,
      multiObject: true,
      town: copy(m.town),
      world: {
        grid: m.grid,
        start: copy(m.startOverride),
        startDir: m.startDir,
        required: 0,
        targetPositions: [],
        terrain: copy(m.terrain)
      }
    });

    let rawEvents = [];
    let finalState = {};
    let error = null;
    try {
      const result = await runtime.compile(desc.source);
      rawEvents = result.events || [];
      finalState = result.finalState || {};
    } catch (err) {
      rawEvents = err.partialEvents || [];
      finalState = err.partialState || {};
      error = root.CodeQuestPythonRuntime.friendlyErrorMessage(err);
    } finally {
      lessonSk.__cleanupTownVillagers();
    }

    return {
      source: desc.source,
      events: mapEventsToSteps(rawEvents, desc),
      finalState,
      error,
      steps: copy(desc.steps)
    };
  }

  function compactObjects(objs) {
    if (!objs || typeof objs !== "object") return {};
    const out = {};
    for (const [k, obj] of Object.entries(objs)) {
      if (!obj) continue;
      out[k] = {
        name: obj.name,
        type: obj.type,
        x: Number(obj.x),
        y: Number(obj.y),
        directionName: obj.directionName,
        energy: Number(obj.energy ?? 0),
        actions: Array.isArray(obj.actions) ? obj.actions.slice() : []
      };
    }
    return out;
  }

  function compactTown(t) {
    if (!t || typeof t !== "object") return null;
    return {
      plots: (t.plots || []).map((pl) => ({
        id: pl.id,
        at: pl.at ? { x: pl.at.x, y: pl.at.y } : null,
        state: pl.state || "empty",
        ripe: Boolean(pl.ripe)
      })),
      sites: (t.sites || []).map((st) => ({
        id: st.id,
        at: st.at ? { x: st.at.x, y: st.at.y } : null,
        kind: st.kind || "house",
        theme: st.theme || undefined,
        parts: Array.isArray(st.parts) ? st.parts.slice() : []
      })),
      inventory: t.inventory ? { ...t.inventory } : {},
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
      dataComplete: Boolean(s.dataComplete),
      objects: compactObjects(s.objects),
      town: compactTown(s.town)
    };
  }

  function isSiteComplete(site) {
    return Array.isArray(site?.parts)
      && site.parts.length === REQUIRED_PARTS.length
      && REQUIRED_PARTS.every((part, idx) => site.parts[idx] === part);
  }

  function evaluateAttempt(m, d, execution) {
    const s = resolveScenarioForMission(m);
    const rawEvents = execution?.events || [];
    const finalState = execution?.finalState || {};
    const finalTown = finalState.town || {};
    const objects = finalState.objects || {};
    const farmerObj = objects[FARMER_ID] || null;
    const builderObj = objects[BUILDER_ID] || null;

    const initialPlots = s.plots || [];
    const finalPlots = finalTown.plots || [];
    const initialSites = s.sites || [];
    const finalSites = finalTown.sites || [];

    const expectedPlantCount = initialPlots.filter((pl) => pl.state === "empty").length;
    const expectedHarvestCount = initialPlots.filter((pl) => Boolean(pl.ripe)).length;
    const expectedBuildCount = initialSites.length * REQUIRED_PARTS.length;

    const allPlotsComplete = finalPlots.length === initialPlots.length
      && initialPlots.every((initPlot) => {
        const cur = finalPlots.find((p) => p.id === initPlot.id);
        if (!cur) return false;
        return initPlot.ripe ? cur.state === "harvested" : cur.state === "seeded";
      });

    const allSitesComplete = finalSites.length === initialSites.length
      && initialSites.every((initSite) => {
        const cur = finalSites.find((st) => st.id === initSite.id);
        return isSiteComplete(cur);
      });

    const plantEvents = rawEvents.filter((e) => e.type === "town-plant" && !e.failure && !e.repeat);
    const harvestEvents = rawEvents.filter((e) => e.type === "town-harvest" && !e.failure);
    const buildEvents = rawEvents.filter((e) => e.type === "town-build" && !e.failure);
    const capFailEvent = rawEvents.find((e) => e.failureKind === "object-capability") || null;

    const farmerObjectActions = rawEvents.filter(
      (e) => e.type === "object-action" && e.object?.name === FARMER_ID && e.object?.type === "Farmer"
    );
    const builderObjectActions = rawEvents.filter(
      (e) => e.type === "object-action" && e.object?.name === BUILDER_ID && e.object?.type === "Builder"
    );

    const farmerPlants = farmerObjectActions.filter((e) => e.object?.action === "plant").length;
    const farmerHarvests = farmerObjectActions.filter((e) => e.object?.action === "harvest").length;
    const builderBuilds = builderObjectActions.filter((e) => e.object?.action === "build").length;

    const distinctVillagers = Boolean(
      farmerObj && builderObj
      && farmerObj.type === "Farmer"
      && builderObj.type === "Builder"
      && farmerObj.name !== builderObj.name
    );

    const worldSuccess = Boolean(
      !execution?.error
      && allPlotsComplete
      && allSitesComplete
    );

    const conceptSuccess = Boolean(
      worldSuccess
      && !capFailEvent
      && distinctVillagers
      && d?.farmReceiver === "farmer"
      && d?.buildReceiver === "builder"
      && plantEvents.length === expectedPlantCount
      && harvestEvents.length === expectedHarvestCount
      && buildEvents.length === expectedBuildCount
      && farmerPlants === expectedPlantCount
      && farmerHarvests === expectedHarvestCount
      && builderBuilds === expectedBuildCount
    );

    return {
      worldSuccess,
      conceptSuccess,
      allPlotsComplete,
      allSitesComplete,
      distinctVillagers,
      capFailEvent,
      expectedPlantCount,
      expectedHarvestCount,
      expectedBuildCount,
      farmerPlants,
      farmerHarvests,
      builderBuilds,
      farmerObj: farmerObj ? compactObjects({ [FARMER_ID]: farmerObj })[FARMER_ID] : null,
      builderObj: builderObj ? compactObjects({ [BUILDER_ID]: builderObj })[BUILDER_ID] : null,
      finalPlots: (finalPlots || []).map((pl) => ({ id: pl.id, state: pl.state })),
      finalSites: (finalSites || []).map((st) => ({ id: st.id, parts: (st.parts || []).slice() }))
    };
  }

  function buildFailureMessage(execution, evalResult, rawEvents) {
    if (evalResult.capFailEvent) {
      const obj = evalResult.capFailEvent.object || {};
      return formatCapabilityMessage(obj.type, obj.name, obj.action);
    }
    if (execution?.error) {
      return execution.error;
    }
    const wasted = rawEvents.find((e) => e.type === "town-harvest" && e.failure === "unripe");
    if (wasted) {
      return "切记熟麦才能收割！空田或青苗应使用 plant() 播种，不能直接 harvest()。";
    }
    if (!evalResult.allPlotsComplete && !evalResult.allSitesComplete) {
      return "农田播收与木屋建造都还没有完成，请为农夫和建筑师补齐各自动作。";
    }
    if (!evalResult.allPlotsComplete) {
      return "农田任务还没有完成：请确保所有空田都已播种 (seeded)，熟麦都已收割 (harvested)。";
    }
    if (!evalResult.allSitesComplete) {
      return "木屋建造还没有完成：请让建筑师在工地前按 wall → roof → door 顺序建造。";
    }
    if (!evalResult.conceptSuccess) {
      return "世界任务已完成，但对象职责归属证据不完整，请通过 farmer 与 builder 实例方法执行各自职责。";
    }
    return "";
  }

  function programModel(d) {
    return {
      farmReceiver: d?.farmReceiver || "",
      buildReceiver: d?.buildReceiver || "",
      commands: (d?.commands || []).map((cmd) => ({ action: cmd.action }))
    };
  }

  function assess(m, d, execution, assisted = false) {
    const rawEvents = execution?.events || [];
    const events = rawEvents.map((ev) => ({ ...ev, state: compactState(ev.state) }));
    const evalResult = evaluateAttempt(m, d, execution);
    const success = Boolean(evalResult.worldSuccess && evalResult.conceptSuccess);
    const failure = success ? "" : buildFailureMessage(execution, evalResult, rawEvents);
    const model = programModel(d);
    const failEvent = [...rawEvents].reverse().find((e) => e.failure || e.failureKind);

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
      errorCode: failEvent?.failureKind || failEvent?.failure || "",
      source: execution?.source || "",
      events: copy(events),
      evidence: {
        objects: compactObjects(execution?.finalState?.objects),
        capabilityFailure: evalResult.capFailEvent ? copy(evalResult.capFailEvent) : null,
        farmReceiver: d?.farmReceiver || "",
        buildReceiver: d?.buildReceiver || "",
        farmerPlants: evalResult.farmerPlants,
        farmerHarvests: evalResult.farmerHarvests,
        builderBuilds: evalResult.builderBuilds,
        expectedPlantCount: evalResult.expectedPlantCount,
        expectedHarvestCount: evalResult.expectedHarvestCount,
        expectedBuildCount: evalResult.expectedBuildCount,
        plots: evalResult.finalPlots,
        sites: evalResult.finalSites
      },
      program: [],
      routeProgram: [],
      path: [],
      trace: [],
      programModel: model,
      programVersion: E().canonical(model),
      ruleVersion: E().canonical({
        capability: "villager-role-responsibility",
        farmReceiver: d?.farmReceiver || "",
        buildReceiver: d?.buildReceiver || ""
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
      farmReceiver: d.farmReceiver,
      buildReceiver: d.buildReceiver,
      commands: copy(d.commands),
      selected: d.selected,
      nextId: d.nextId
    };
  }

  function edit(m, p, { action, field, value, limitOverride } = {}) {
    const d = draft(p);
    const limit = Number.isInteger(limitOverride) && limitOverride > 0
      ? limitOverride
      : (Number.isInteger(m?.limit) && m.limit > 0 ? m.limit : DEFAULT_LIMIT);

    if (field) {
      const valid = RECEIVER_CHOICES.some((opt) => opt.value === value);
      if (field === "farmReceiver" && valid) {
        if (d.farmReceiver === value) return { reset: false, notice: "" };
        remember(d);
        d.farmReceiver = value;
        return { reset: true, notice: "" };
      }
      if (field === "buildReceiver" && valid) {
        if (d.buildReceiver === value) return { reset: false, notice: "" };
        remember(d);
        d.buildReceiver = value;
        return { reset: true, notice: "" };
      }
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
        d.farmReceiver = d.undo.farmReceiver || "";
        d.buildReceiver = d.undo.buildReceiver || "";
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
      const act = String(value || "");
      if (!MAIN_ALLOWED.includes(act)) return { reset: false, notice: "" };
      const idx = d.commands.findIndex((c) => c.id === d.selected);
      if (idx < 0 && d.commands.length >= limit) {
        return { reset: false, notice: `最多放 ${limit} 张指令卡。` };
      }
      remember(d);
      const id = idx >= 0 ? d.commands[idx].id : d.nextId++;
      const step = { id, action: act };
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
      const idx = d.commands.findIndex((c) => c.id === targetId);
      if (idx < 0) return { reset: false, notice: "" };
      remember(d);
      d.commands.splice(idx, 1);
      if (d.selected === targetId) d.selected = null;
      return { reset: true, notice: "" };
    }

    return { reset: false, notice: "" };
  }

  function feedback(m, p, attempt) {
    if (!attempt) {
      return "先为农田与盖房任务分派有能力的村民，再从左侧加入对应步骤并运行。";
    }
    if (!attempt.success) {
      return attempt.failure || "检查两位村民的任务分工与路线步骤后再运行。";
    }
    if (p.mastered) {
      return "第 27 课已掌握！你已能按对象所属类型的真实能力分工协作。";
    }
    if (m.early?.independent) {
      return attempt.assisted
        ? "本岛已完成，但使用过强提示。点“换一张独立岛”无帮助独立通关即可掌握。"
        : "岗位迁移验证通过！";
    }
    return attempt.assisted
      ? "引导分工已完成！点“下一步：岗位迁移验证”自己独立完成一次即可掌握。"
      : "村民分工合作成功！点“下一步：岗位迁移验证”应对角色位置互换的新岛。";
  }

  function reference(m, p) {
    const s = resolveScenarioForMission(m);
    const d = draft(p);
    remember(d);
    let nextId = Math.max(1, Number(d.nextId) || 1);
    d.farmReceiver = "farmer";
    d.buildReceiver = "builder";
    d.commands = (s.refCommands || []).map((action) => ({ id: nextId++, action }));
    d.nextId = nextId;
    d.selected = null;
    return d;
  }

  const adapter = {
    revision,
    LESSON_NO,
    DEFAULT_LIMIT,
    MAX_LIMIT,
    FARMER_ID,
    BUILDER_ID,
    ACTIONS,
    MAIN_ALLOWED,
    RECEIVER_CHOICES,
    scenario,
    resolveScenarioForMission,
    commandCode,
    describeProgram,
    mission,
    draft,
    source: (m, d) => source(m, d, false),
    compile,
    assess,
    record,
    reconcile,
    render: (m, p, context = {}) => root.CodeQuestTownLesson27UI.render(m, p, context),
    builder: (m, p, context = {}) => root.CodeQuestTownLesson27UI.builder(m, p, context),
    edit,
    feedback,
    reference
  };

  root.CodeQuestTownLesson27 = adapter;
  root.CodeQuestStructuredLessons.supersede(LESSON_NO, adapter);
  root.CodeQuestStructuredLessons.registerVariant("2.2", LESSON_NO, adapter);
})(typeof globalThis !== "undefined" ? globalThis : window);
