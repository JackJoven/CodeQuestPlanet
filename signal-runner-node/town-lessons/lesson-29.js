// 归属工单：12 · 阶段 4（规划与协作）（第 29 课 · 同格交接 · 面包生产链 · 课程适配器）
// PRD 第 5 节对应行：| 29 | 交接协作 | **面包生产链**：农夫收麦 → 在会合点交给面包师 → 烤面包 | — | 同格会合交接，物品守恒 | 隔空交接；交接后两边都还有麦子 |
(function (root) {
  "use strict";

  const LESSON_NO = 29;
  const REVISION = "2.2-29.1";
  const DEFAULT_LIMIT = 26;
  const MAX_LIMIT = 34;
  const VILLAGER_ENERGY = 32;

  const FARMER_ID = "farmer";
  const BAKER_ID = "baker";

  const TRANSFER_DIRECTIONS = ["forward", "reverse"];
  const TRANSFER_LABELS = {
    forward: "farmer.transfer_to(baker)（农夫把小麦交给面包师）",
    reverse: "baker.transfer_to(farmer)（面包师反向转给农夫）"
  };

  const ACTIONS = {
    farmer_move: { role: "farmer", label: "农夫 · 前进", code: "farmer.move()", kind: "motion" },
    farmer_left: { role: "farmer", label: "农夫 · 左转", code: "farmer.turn_left()", kind: "turn" },
    farmer_right: { role: "farmer", label: "农夫 · 右转", code: "farmer.turn_right()", kind: "turn" },
    farmer_harvest: { role: "farmer", label: "农夫 · 收割小麦", code: "farmer.harvest()", kind: "farm" },
    transfer: { role: "handoff", label: "同格交接小麦", code: "farmer.transfer_to(baker)", kind: "logic" },
    baker_move: { role: "baker", label: "面包师 · 前进", code: "baker.move()", kind: "motion" },
    baker_left: { role: "baker", label: "面包师 · 左转", code: "baker.turn_left()", kind: "turn" },
    baker_right: { role: "baker", label: "面包师 · 右转", code: "baker.turn_right()", kind: "turn" },
    baker_bake: { role: "baker", label: "面包师 · 烤面包", code: "baker.bake()", kind: "craft" },
    finish: { role: "global", label: "提交生产回执", code: "finish_mission()", kind: "logic" }
  };

  const MAIN_ALLOWED = Object.keys(ACTIONS);

  const ALLOWED_FUNCTIONS = new Set([
    "Villager",
    "Farmer",
    "Baker",
    "move",
    "turn_left",
    "turn_right",
    "wait",
    "harvest",
    "is_ripe",
    "bake",
    "transfer_to",
    "at_relay",
    "finish_mission"
  ]);

  const E = () => root.CodeQuestEvidence;
  const copy = (value) => (value === undefined ? undefined : JSON.parse(JSON.stringify(value)));
  const coordKey = (x, y) => `${x},${y}`;

  function buildVillagerPrelude(handoffAt) {
    const hx = Number(handoffAt.x);
    const hy = Number(handoffAt.y);
    return [
      "class Villager:",
      "    _dirs = ['N', 'E', 'S', 'W']",
      "    _vecs = {'N': (0, -1), 'E': (1, 0), 'S': (0, 1), 'W': (-1, 0)}",
      "    def __init__(self, name, energy, x=0, y=0, direction='E', cargo=0, capacity=1):",
      "        self.name = name",
      "        self.energy = energy",
      "        self.x = x",
      "        self.y = y",
      "        self.direction = direction",
      "        self.cargo = cargo",
      "        self.carrying = cargo",
      "        self.capacity = capacity",
      "        __object_created__(name, self.kind, energy, x, y, direction, cargo, capacity)",
      "    def move(self):",
      "        __object_select__(self.name)",
      "        vx, vy = self._vecs[self.direction]",
      "        nx, ny = self.x + vx, self.y + vy",
      `        if not (nx == ${hx} and ny == ${hy}):`,
      "            __object_before_action__(self.name, 'move')",
      "        move()",
      "        self.x = nx",
      "        self.y = ny",
      "        self.energy = self.energy - 1",
      "        __object_action__(self.name, self.kind, 'move')",
      "    def turn_left(self):",
      "        __object_select__(self.name)",
      "        turn_left()",
      "        idx = (self._dirs.index(self.direction) + 3) % 4",
      "        self.direction = self._dirs[idx]",
      "        __object_action__(self.name, self.kind, 'turn_left')",
      "    def turn_right(self):",
      "        __object_select__(self.name)",
      "        turn_right()",
      "        idx = (self._dirs.index(self.direction) + 1) % 4",
      "        self.direction = self._dirs[idx]",
      "        __object_action__(self.name, self.kind, 'turn_right')",
      "    def wait(self):",
      "        __object_select__(self.name)",
      "        wait()",
      "        __object_action__(self.name, self.kind, 'wait')",
      "    def transfer_to(self, other, amount=1):",
      "        __object_transfer__(self.name, other.name, amount)",
      "        self.cargo = self.cargo - amount",
      "        self.carrying = self.cargo",
      "        other.cargo = other.cargo + amount",
      "        other.carrying = other.cargo",
      "",
      "class Farmer(Villager):",
      "    kind = 'Farmer'",
      "    def harvest(self):",
      "        __object_select__(self.name)",
      "        harvest()",
      "        self.cargo = self.cargo + 1",
      "        self.carrying = self.cargo",
      "        __object_action__(self.name, self.kind, 'harvest')",
      "    def is_ripe(self):",
      "        __object_select__(self.name)",
      "        __object_action__(self.name, self.kind, 'is_ripe')",
      "        return is_ripe()",
      "    def bake(self):",
      "        __object_select__(self.name)",
      "        __object_capability_error__(self.name, self.kind, 'bake')",
      "",
      "class Baker(Villager):",
      "    kind = 'Baker'",
      "    def bake(self):",
      "        __object_select__(self.name)",
      "        bake()",
      "        self.cargo = self.cargo - 1",
      "        self.carrying = self.cargo",
      "        __object_action__(self.name, self.kind, 'bake')",
      "    def harvest(self):",
      "        __object_select__(self.name)",
      "        __object_capability_error__(self.name, self.kind, 'harvest')",
      "    def is_ripe(self):",
      "        __object_select__(self.name)",
      "        __object_capability_error__(self.name, self.kind, 'is_ripe')"
    ].join("\n");
  }

  function buildPlazaGrid({ width, height, roadCoords, plotCoords, waterCoords, start, bakeryStop }) {
    const road = new Set((roadCoords || []).map(([x, y]) => coordKey(x, y)));
    const plots = new Set((plotCoords || []).map(([x, y]) => coordKey(x, y)));
    const water = new Set((waterCoords || []).map(([x, y]) => coordKey(x, y)));
    const startKey = coordKey(start.x, start.y);
    const stopKey = coordKey(bakeryStop.x, bakeryStop.y);
    const rows = [];
    for (let y = 0; y < height; y += 1) {
      let row = "";
      for (let x = 0; x < width; x += 1) {
        const key = coordKey(x, y);
        if (key === startKey) row += "S";
        else if (key === stopKey) row += "R";
        else if (water.has(key)) row += "~";
        else if (plots.has(key)) row += "g";
        else if (road.has(key)) row += "s";
        else row += "g";
      }
      rows.push(row);
    }
    return rows;
  }

  function buildPlazaTerrain({ grid, elevatedFn, stairs, handoffAt, gateAt }) {
    const heights = {};
    for (let y = 0; y < grid.length; y += 1) {
      const row = grid[y] || "";
      for (let x = 0; x < row.length; x += 1) {
        const ch = row[x];
        if (ch === "_" || ch === " " || ch === "~" || ch === "#") continue;
        if (elevatedFn(x, y, ch)) {
          heights[coordKey(x, y)] = 1;
        }
      }
    }
    return {
      version: "1.8",
      heights,
      stairs: copy(stairs || []),
      portals: [],
      switches: [{ id: "plate", at: copy(handoffAt) }],
      gates: [{ id: "handoff-gate", at: copy(gateAt), switchId: "plate" }]
    };
  }

  function makeScenarioVariant(spec) {
    const plotCoords = (spec.plots || []).map((pl) => [pl.at.x, pl.at.y]);
    const grid = buildPlazaGrid({
      width: spec.width,
      height: spec.height,
      roadCoords: spec.roadCoords,
      plotCoords,
      waterCoords: spec.waterCoords,
      start: spec.farmer.at,
      bakeryStop: spec.bakeryStop
    });
    const terrain = buildPlazaTerrain({
      grid,
      elevatedFn: spec.elevatedFn,
      stairs: spec.stairs,
      handoffAt: spec.handoffAt,
      gateAt: spec.gateAt
    });
    const props = [
      ...spec.bridges.map((b) => ({ kind: "plank-bridge", at: copy(b.at), axis: b.axis, variant: "oak" })),
      ...spec.landmarks.map((lm) => ({ ...copy(lm), facing: "E" })),
      ...spec.trees.map((t) => ({ kind: "pines", at: copy(t), facing: "E" }))
    ];

    return {
      key: spec.key,
      phase: spec.phase,
      variant: spec.variant,
      title: "同格交接 · 面包生产链",
      variantTitle: spec.variantTitle,
      goal: spec.goal,
      grid,
      start: copy(spec.farmer.at),
      startDir: spec.farmer.dir,
      energy: 64,
      limit: spec.limit || DEFAULT_LIMIT,
      terrain,
      farmer: copy(spec.farmer),
      baker: copy(spec.baker),
      handoffAt: copy(spec.handoffAt),
      gateAt: copy(spec.gateAt),
      bakeryStop: copy(spec.bakeryStop),
      bakeryAt: copy(spec.bakeryAt),
      plots: copy(spec.plots),
      bridges: copy(spec.bridges),
      stairs: copy(spec.stairs),
      landmarks: copy(spec.landmarks),
      trees: copy(spec.trees),
      props,
      worldLabels: copy(spec.worldLabels),
      referenceCommands: spec.referenceCommands.slice(),
      hints: spec.hints.slice()
    };
  }

  const SCENARIO_SPECS = {
    guided: makeScenarioVariant({
      key: "guided-0",
      phase: "guided",
      variant: 0,
      variantTitle: "引导岛 · 西岸麦田广场 → 东岸面包坊（13×9）",
      goal: "让农夫 (farmer) 在西岸台地收割熟麦后走到中央同格会合压力板，面包师 (baker) 走上同一块压力板完成 farmer.transfer_to(baker) 交接，再过门跨桥到东岸面包坊 R 烤出面包！",
      width: 13,
      height: 9,
      farmer: { id: FARMER_ID, at: { x: 1, y: 5 }, dir: "E", energy: VILLAGER_ENERGY, cargo: 0, capacity: 1, zone: "西岸麦田梯田" },
      baker: { id: BAKER_ID, at: { x: 6, y: 6 }, dir: "N", energy: VILLAGER_ENERGY, cargo: 0, capacity: 1, zone: "中央广场南侧" },
      handoffAt: { x: 6, y: 5 },
      gateAt: { x: 7, y: 5 },
      bakeryStop: { x: 10, y: 5 },
      bakeryAt: { x: 10, y: 4 },
      plots: [{ id: "F1", at: { x: 2, y: 5 }, state: "planted", ripe: true }],
      roadCoords: [
        [1, 5], [2, 5], [3, 5], [4, 5], [5, 5], [6, 5], [6, 6], [7, 5], [8, 5], [9, 5], [10, 5]
      ],
      waterCoords: [
        [8, 0], [8, 1], [8, 2], [8, 3], [8, 4], [8, 6], [8, 7], [8, 8]
      ],
      stairs: [{ from: { x: 3, y: 5 }, to: { x: 4, y: 5 } }],
      elevatedFn: (x) => x <= 3,
      bridges: [{ at: { x: 8, y: 5 }, axis: "x" }],
      landmarks: [
        { kind: "windmill", at: { x: 2, y: 2 }, spinOnComplete: true, label: "麦田风车" },
        { kind: "bakery", at: { x: 10, y: 4 }, label: "东岸面包坊" },
        { kind: "house", at: { x: 5, y: 2 }, label: "广场农舍" },
        { kind: "stall", at: { x: 11, y: 6 }, label: "面包集市摊" },
        { kind: "crates", at: { x: 1, y: 3 }, label: "麦捆箱" },
        { kind: "crates", at: { x: 10, y: 6 }, label: "面粉木箱" }
      ],
      trees: [{ x: 0, y: 1 }, { x: 11, y: 1 }, { x: 0, y: 7 }, { x: 12, y: 7 }],
      worldLabels: [
        { at: { x: 2, y: 5 }, text: "西岸麦田 F1" },
        { at: { x: 6, y: 5 }, text: "同格会合压力板" },
        { at: { x: 10, y: 5 }, text: "东岸面包坊 R" }
      ],
      referenceCommands: [
        "farmer_move", "farmer_harvest",
        "farmer_move", "farmer_move", "farmer_move", "farmer_move",
        "baker_move", "baker_right",
        "transfer",
        "baker_move", "baker_move", "baker_move", "baker_move", "baker_bake",
        "finish"
      ],
      hints: [
        "先选好上方交接方向：farmer.transfer_to(baker)。农夫必须先收割 F1(2,5) 的熟麦，再走到压力板 (6,5) 才能开启大门。",
        "面包师 baker 初始在 (6,6) 朝北，前进一步就和农夫同在会合压力板 (6,5)，右转朝东后再执行同格交接。",
        "交接后农夫留在 (6,5) 守住压力板让大门保持开启，面包师向东走 4 步穿过木板桥到达 R(10,5)，烤出面包并提交回执。"
      ]
    }),
    challenges: [
      makeScenarioVariant({
        key: "challenge-0",
        phase: "challenge",
        variant: 0,
        variantTitle: "独立迁移 1 · 北坡转弯梯田与北侧入场（13×9）",
        goal: "农夫面向南站立在西北坡，需要转弯收麦后再下台阶来到同格会合点 (6,3)；面包师从北侧等待位下移汇合并向东穿桥烤面包。",
        width: 13,
        height: 9,
        farmer: { id: FARMER_ID, at: { x: 1, y: 1 }, dir: "S", energy: VILLAGER_ENERGY, cargo: 0, capacity: 1, zone: "西北高坡" },
        baker: { id: BAKER_ID, at: { x: 6, y: 2 }, dir: "S", energy: VILLAGER_ENERGY, cargo: 0, capacity: 1, zone: "广场北侧" },
        handoffAt: { x: 6, y: 3 },
        gateAt: { x: 7, y: 3 },
        bakeryStop: { x: 11, y: 3 },
        bakeryAt: { x: 11, y: 2 },
        plots: [{ id: "F1", at: { x: 2, y: 3 }, state: "planted", ripe: true }],
        roadCoords: [
          [1, 1], [1, 2], [1, 3], [2, 3], [3, 3], [4, 3], [5, 3], [6, 3], [6, 2], [7, 3], [8, 3], [9, 3], [10, 3], [11, 3]
        ],
        waterCoords: [
          [8, 0], [8, 1], [8, 2], [8, 4], [8, 5], [8, 6], [8, 7], [8, 8]
        ],
        stairs: [{ from: { x: 3, y: 3 }, to: { x: 4, y: 3 } }],
        elevatedFn: (x) => x <= 3,
        bridges: [{ at: { x: 8, y: 3 }, axis: "x" }],
        landmarks: [
          { kind: "windmill", at: { x: 2, y: 1 }, spinOnComplete: true, label: "北岭风车" },
          { kind: "bakery", at: { x: 11, y: 2 }, label: "东湾面包坊" },
          { kind: "house", at: { x: 5, y: 1 }, label: "北坡农舍" },
          { kind: "stall", at: { x: 10, y: 6 }, label: "河畔货摊" },
          { kind: "crates", at: { x: 0, y: 3 }, label: "谷仓木箱" },
          { kind: "crates", at: { x: 10, y: 5 }, label: "烤坊木柴" }
        ],
        trees: [{ x: 0, y: 0 }, { x: 12, y: 0 }, { x: 0, y: 7 }, { x: 12, y: 7 }],
        worldLabels: [
          { at: { x: 2, y: 3 }, text: "西台熟麦 F1" },
          { at: { x: 6, y: 3 }, text: "同格会合压力板" },
          { at: { x: 11, y: 3 }, text: "东湾面包坊 R" }
        ],
        referenceCommands: [
          "farmer_move", "farmer_move", "farmer_left", "farmer_move", "farmer_harvest",
          "farmer_move", "farmer_move", "farmer_move", "farmer_move",
          "baker_move", "baker_left",
          "transfer",
          "baker_move", "baker_move", "baker_move", "baker_move", "baker_move", "baker_bake",
          "finish"
        ],
        hints: [
          "农夫从 (1,1) 朝南走 2 步到 (1,3)，左转朝东走 1 步到 F1(2,3) 收割熟麦，再向东走 4 步到达压力板 (6,3)。",
          "面包师从 (6,2) 朝南走 1 步进入压力板 (6,3)，注意此时要左转才会朝东面向大门 (7,3)！",
          "确认方向为 farmer.transfer_to(baker)，交接后农夫留守 (6,3)，面包师向东走 5 步到 R(11,3) 烤面包并提交。"
        ]
      }),
      makeScenarioVariant({
        key: "challenge-1",
        phase: "challenge",
        variant: 1,
        variantTitle: "独立迁移 2 · 横河纵桥与南岸拐角烤坊（13×10）",
        goal: "河道横贯东西，木板桥南北跨河！农夫在西北梯田收麦后下台阶南行至会合点 (6,3)，面包师从西侧来汇合后向南穿门过桥，再左转东行到达南岸烤坊。",
        width: 13,
        height: 10,
        farmer: { id: FARMER_ID, at: { x: 2, y: 1 }, dir: "E", energy: VILLAGER_ENERGY, cargo: 0, capacity: 1, zone: "西北麦田台地" },
        baker: { id: BAKER_ID, at: { x: 5, y: 3 }, dir: "E", energy: VILLAGER_ENERGY, cargo: 0, capacity: 1, zone: "中庭西候位" },
        handoffAt: { x: 6, y: 3 },
        gateAt: { x: 6, y: 4 },
        bakeryStop: { x: 9, y: 7 },
        bakeryAt: { x: 9, y: 6 },
        plots: [{ id: "F1", at: { x: 4, y: 1 }, state: "planted", ripe: true }],
        roadCoords: [
          [2, 1], [3, 1], [4, 1], [5, 1], [6, 1], [6, 2], [6, 3], [5, 3], [6, 4], [6, 5], [6, 6], [6, 7], [7, 7], [8, 7], [9, 7]
        ],
        waterCoords: [
          [0, 5], [1, 5], [2, 5], [3, 5], [4, 5], [5, 5], [7, 5], [8, 5], [9, 5], [10, 5], [11, 5], [12, 5]
        ],
        stairs: [{ from: { x: 5, y: 1 }, to: { x: 6, y: 1 } }],
        elevatedFn: (x, y) => x <= 5 && y <= 2,
        bridges: [{ at: { x: 6, y: 5 }, axis: "z" }],
        landmarks: [
          { kind: "windmill", at: { x: 2, y: 3 }, spinOnComplete: true, label: "西坡风车" },
          { kind: "bakery", at: { x: 9, y: 6 }, label: "南岸面包坊" },
          { kind: "house", at: { x: 9, y: 2 }, label: "东北民居" },
          { kind: "stall", at: { x: 4, y: 7 }, label: "南岸集市摊" },
          { kind: "crates", at: { x: 1, y: 2 }, label: "农具木箱" },
          { kind: "crates", at: { x: 10, y: 7 }, label: "面粉木箱" }
        ],
        trees: [{ x: 0, y: 1 }, { x: 11, y: 1 }, { x: 1, y: 8 }, { x: 11, y: 8 }],
        worldLabels: [
          { at: { x: 4, y: 1 }, text: "西北熟麦 F1" },
          { at: { x: 6, y: 3 }, text: "同格会合压力板" },
          { at: { x: 9, y: 7 }, text: "南岸面包坊 R" }
        ],
        referenceCommands: [
          "farmer_move", "farmer_move", "farmer_harvest",
          "farmer_move", "farmer_move", "farmer_right", "farmer_move", "farmer_move",
          "baker_move", "baker_right",
          "transfer",
          "baker_move", "baker_move", "baker_move", "baker_move", "baker_left", "baker_move", "baker_move", "baker_move", "baker_bake",
          "finish"
        ],
        hints: [
          "农夫从 (2,1) 朝东走 2 步到 F1(4,1) 收割，继续走 2 步下台阶到 (6,1)，右转朝南走 2 步到 (6,3)。",
          "面包师从 (5,3) 朝东走 1 步到 (6,3)，右转朝南面对大门 (6,4) 后执行 farmer.transfer_to(baker)。",
          "过南北木桥后到达南岸 (6,7)，左转朝东走 3 步到 R(9,7) 烤面包并提交。"
        ]
      }),
      makeScenarioVariant({
        key: "challenge-2",
        phase: "challenge",
        variant: 2,
        variantTitle: "独立迁移 3 · 双阶东西高台与折返烤坊（14×9）",
        goal: "西南麦田台地与东岸烤坊高台隔河相望！农夫朝北收麦后右转下西阶到 (6,4)，面包师汇合并接过小麦后过门跨桥，再登东阶北折至高台烤坊 R。",
        width: 14,
        height: 9,
        farmer: { id: FARMER_ID, at: { x: 1, y: 6 }, dir: "N", energy: VILLAGER_ENERGY, cargo: 0, capacity: 1, zone: "西南麦田台地" },
        baker: { id: BAKER_ID, at: { x: 6, y: 5 }, dir: "N", energy: VILLAGER_ENERGY, cargo: 0, capacity: 1, zone: "中庭南候位" },
        handoffAt: { x: 6, y: 4 },
        gateAt: { x: 7, y: 4 },
        bakeryStop: { x: 11, y: 3 },
        bakeryAt: { x: 11, y: 2 },
        plots: [{ id: "F1", at: { x: 1, y: 5 }, state: "planted", ripe: true }],
        roadCoords: [
          [1, 6], [1, 5], [1, 4], [2, 4], [3, 4], [4, 4], [5, 4], [6, 4], [6, 5], [7, 4], [8, 4], [9, 4], [10, 4], [10, 3], [11, 3]
        ],
        waterCoords: [
          [8, 0], [8, 1], [8, 2], [8, 3], [8, 5], [8, 6], [8, 7], [8, 8]
        ],
        stairs: [
          { from: { x: 3, y: 4 }, to: { x: 4, y: 4 } },
          { from: { x: 9, y: 4 }, to: { x: 10, y: 4 } }
        ],
        elevatedFn: (x) => x <= 3 || x >= 10,
        bridges: [{ at: { x: 8, y: 4 }, axis: "x" }],
        landmarks: [
          { kind: "windmill", at: { x: 2, y: 2 }, spinOnComplete: true, label: "西坡风车" },
          { kind: "bakery", at: { x: 11, y: 2 }, label: "东台面包坊" },
          { kind: "house", at: { x: 5, y: 1 }, label: "村口农舍" },
          { kind: "stall", at: { x: 4, y: 6 }, label: "麦香集市摊" },
          { kind: "crates", at: { x: 2, y: 6 }, label: "麦捆货箱" },
          { kind: "crates", at: { x: 12, y: 5 }, label: "高台木材箱" }
        ],
        trees: [{ x: 0, y: 1 }, { x: 12, y: 1 }, { x: 0, y: 7 }, { x: 12, y: 7 }],
        worldLabels: [
          { at: { x: 1, y: 5 }, text: "西南熟麦 F1" },
          { at: { x: 6, y: 4 }, text: "同格会合压力板" },
          { at: { x: 11, y: 3 }, text: "东台面包坊 R" }
        ],
        referenceCommands: [
          "farmer_move", "farmer_harvest", "farmer_move", "farmer_right",
          "farmer_move", "farmer_move", "farmer_move", "farmer_move", "farmer_move",
          "baker_move", "baker_right",
          "transfer",
          "baker_move", "baker_move", "baker_move", "baker_move",
          "baker_left", "baker_move", "baker_right", "baker_move", "baker_bake",
          "finish"
        ],
        hints: [
          "农夫从 (1,6) 朝北走 1 步到 F1(1,5) 收割熟麦，再北走 1 步到 (1,4)，右转朝东走 5 步下台阶到达 (6,4)。",
          "面包师从 (6,5) 朝北走 1 步到达压力板 (6,4)，右转朝东面对大门 (7,4)，完成 farmer.transfer_to(baker) 交接。",
          "过桥登东阶到 (10,4) 后，左转朝北走 1 步到 (10,3)，再右转朝东走 1 步到达 R(11,3) 烤面包并提交。"
        ]
      })
    ]
  };

  function scenario(phase = "guided", variant = 0) {
    if (phase === "challenge") {
      const len = SCENARIO_SPECS.challenges.length;
      const num = Number(variant);
      const idx = Number.isInteger(num) ? ((num % len) + len) % len : 0;
      return SCENARIO_SPECS.challenges[idx];
    }
    return SCENARIO_SPECS.guided;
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
    const len = SCENARIO_SPECS.challenges.length;
    const variant = Number.isInteger(raw) && raw >= 0 && raw < len ? raw : 0;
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

  // Strictly 1 declared parameter: draft(p).length === 1.
  function draft(p) {
    const target = p && typeof p === "object" ? p : {};
    target.townDrafts = target.townDrafts && typeof target.townDrafts === "object" ? target.townDrafts : {};
    const key = taskKeyFromProgress(target);
    let d = target.townDrafts[key];
    if (!d || typeof d !== "object") {
      d = {
        fields: { transferDirection: "" },
        commands: [],
        selected: null,
        nextId: 1,
        undo: null
      };
      target.townDrafts[key] = d;
    }

    const rawFields = d.fields && typeof d.fields === "object" ? d.fields : {};
    d.fields = {
      transferDirection: TRANSFER_DIRECTIONS.includes(rawFields.transferDirection) ? rawFields.transferDirection : ""
    };
    const nextIdRef = { value: Math.max(1, Number(d.nextId) || 1) };
    d.commands = sanitizeCommands(d.commands, nextIdRef);
    d.nextId = nextIdRef.value;
    d.selected = d.commands.some((c) => c.id === d.selected) ? d.selected : null;
    if (d.undo !== null && typeof d.undo !== "object") d.undo = null;
    return d;
  }

  function archiveRevisionIfNeeded(p) {
    if (p.contentRevision === REVISION) return;
    if (p.contentRevision) {
      p.contentArchives = {
        ...p.contentArchives,
        [p.contentRevision]: {
          attempts: copy(p.attempts || []),
          guidedEvidence: p.guidedEvidence ? copy(p.guidedEvidence) : null,
          repairEvidence: p.repairEvidence ? copy(p.repairEvidence) : null,
          transferEvidence: copy(p.transferEvidence || {}),
          collaborationDrafts: copy(p.collaborationDrafts || {}),
          systemDrafts: copy(p.systemDrafts || {}),
          townDrafts: copy(p.townDrafts || {})
        }
      };
    }
    p.contentRevision = REVISION;
    p.phase = "guided";
    p.variant = 0;
    p.collaborationDrafts = {};
    p.systemDrafts = {};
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

  function mission(base, p, options = {}) {
    archiveRevisionIfNeeded(p);
    p.attempts = (p.attempts || []).filter((a) => a.contentRevision === REVISION);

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
        initialEnergy: s.farmer.energy,
        energy: s.farmer.energy,
        cargo: s.farmer.cargo,
        carrying: s.farmer.cargo,
        capacity: s.farmer.capacity,
        actions: []
      },
      [BAKER_ID]: {
        name: BAKER_ID,
        type: "Baker",
        x: s.baker.at.x,
        y: s.baker.at.y,
        directionName: s.baker.dir,
        initialEnergy: s.baker.energy,
        energy: s.baker.energy,
        cargo: s.baker.cargo,
        carrying: s.baker.cargo,
        capacity: s.baker.capacity,
        actions: []
      }
    };

    const m = {
      ...base,
      lessonNo: LESSON_NO,
      contentRevision: REVISION,
      lessonMode: "v22-town-bakery-relay-handoff",
      title: s.title,
      grid: s.grid.slice(),
      startOverride: copy(s.start),
      startDir: s.startDir,
      targetPositions: [],
      required: 0,
      energy: s.energy,
      limit,
      terrain: copy(s.terrain),
      objects: initialObjects,
      town: {
        version: "2.2",
        diorama: false,
        plots: copy(s.plots),
        inventory: { wood: 0, seed: 0, wheat: 0, bread: 0, letter: 0 },
        baked: false
      },
      worldProps: copy(s.props),
      worldLabels: copy(s.worldLabels),
      allowed: MAIN_ALLOWED.slice(),
      solution: [],
      solutionFn: [],
      routeChoices: [],
      pythonStudio: null,
      functionEnabled: false,
      townVariantTitle: s.variantTitle,
      lessonInputs: {
        farmer: copy(s.farmer),
        baker: copy(s.baker),
        handoffAt: copy(s.handoffAt),
        gateAt: copy(s.gateAt),
        bakeryStop: copy(s.bakeryStop),
        bakeryAt: copy(s.bakeryAt),
        plots: copy(s.plots)
      },
      townLessonMeta: {
        title: s.title,
        variantTitle: s.variantTitle,
        farmer: copy(s.farmer),
        baker: copy(s.baker),
        handoffAt: copy(s.handoffAt),
        gateAt: copy(s.gateAt),
        bakeryStop: copy(s.bakeryStop),
        bakeryAt: copy(s.bakeryAt),
        bridges: copy(s.bridges),
        stairs: copy(s.stairs),
        landmarks: copy(s.landmarks),
        trees: copy(s.trees)
      },
      semanticConstraints: {
        capability: "same-cell-handoff",
        handoffAt: copy(s.handoffAt),
        gateAt: copy(s.gateAt),
        bakeryStop: copy(s.bakeryStop),
        plotIds: s.plots.map((pl) => pl.id),
        limit
      },
      faultDescriptor: null,
      early: {
        v18: true,
        independent: p.phase === "challenge",
        repairing: false,
        requiresUpload: false,
        key: `${REVISION}-${p.phase}-${p.variant}`,
        title: s.title,
        goal: s.goal,
        rule: "同格交接与物品守恒：农夫与面包师必须同时站在会合压力板同一格，farmer.transfer_to(baker) 才会把携带的小麦严格转移（发送方 -1、接收方 +1、总量不变），随后农夫留守压力板、面包师穿门过桥到 R 烤出面包。",
        mainStarter: [],
        functionStarter: [],
        faulty: [],
        phaseLabels: ["引导面包生产链", "异向交接迁移"],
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
    p.mastered = E().stateGate(p, REVISION).mastered;
    return m;
  }

  function commandCode(action, d) {
    if (action === "transfer") {
      const dir = d?.fields?.transferDirection;
      if (dir === "forward") return "farmer.transfer_to(baker)";
      if (dir === "reverse") return "baker.transfer_to(farmer)";
      return "?.transfer_to(?)";
    }
    return ACTIONS[action]?.code || String(action || "");
  }

  function describeProgram(m, d, preview = false) {
    const s = resolveScenarioForMission(m);
    const commands = Array.isArray(d?.commands) ? d.commands : [];
    const dirChoice = d?.fields?.transferDirection || "";
    const limit = Number.isInteger(m?.limit) && m.limit > 0 ? m.limit : DEFAULT_LIMIT;

    if (!preview && !TRANSFER_DIRECTIONS.includes(dirChoice)) {
      throw new Error("请先在上方选择交接方向（farmer.transfer_to(baker) 或 baker.transfer_to(farmer)）。");
    }
    if (!preview && commands.length === 0) {
      throw new Error("请先从左侧点击指令卡，编排农夫与面包师的生产链程序。");
    }
    if (!preview && commands.length > limit) {
      throw new Error(`最多放 ${limit} 张指令卡。`);
    }

    const lines = [
      `farmer = Farmer("${FARMER_ID}", ${s.farmer.energy}, ${s.farmer.at.x}, ${s.farmer.at.y}, "${s.farmer.dir}", ${s.farmer.cargo}, ${s.farmer.capacity})`,
      `baker = Baker("${BAKER_ID}", ${s.baker.energy}, ${s.baker.at.x}, ${s.baker.at.y}, "${s.baker.dir}", ${s.baker.cargo}, ${s.baker.capacity})`,
      ""
    ];
    const steps = [];

    if (commands.length === 0) {
      lines.push("# 请从左侧添加农夫收麦、同格交接与面包师烘焙指令");
    }

    commands.forEach((item, index) => {
      const info = ACTIONS[item.action];
      if (!info) throw new Error(`第 ${index + 1} 条指令无效。`);
      const code = commandCode(item.action, d);
      lines.push(code);
      steps.push({
        id: `command-${item.id}`,
        commandId: item.id,
        index,
        kind: item.action,
        role: info.role,
        label: info.label,
        code,
        line: lines.length,
        endLine: lines.length
      });
    });

    return {
      source: lines.join("\n"),
      lines,
      steps
    };
  }

  function source(m, d, preview = false) {
    return describeProgram(m, d, preview).source;
  }

  function formatCapabilityMessage(type, name, action) {
    if (type === "Farmer" && action === "bake") {
      return `农夫不会烤面包：${name} (${type}) 不具备 bake() 能力。`;
    }
    if (type === "Baker" && (action === "harvest" || action === "is_ripe")) {
      return `面包师不会割麦：${name} (${type}) 不具备 ${action}() 能力。`;
    }
    return `${type} 实例 ${name} 不具备 ${action}() 能力。`;
  }

  function createLessonSk(baseSk, handoffAt, activeActorRef) {
    if (!baseSk) throw new Error("缺少 Python 运行器。");
    const wrappedSk = Object.create(baseSk);
    const preludeSource = buildVillagerPrelude(handoffAt);
    let installedClassNames = [];
    let origSelect = null;

    function cleanup() {
      for (const key of installedClassNames) {
        delete baseSk.builtins[key];
      }
      installedClassNames = [];
      if (origSelect) {
        baseSk.builtins.__object_select__ = origSelect;
        origSelect = null;
      }
    }

    wrappedSk.importMainWithBody = function (name, dumpJS, body, canSuspend) {
      if (name !== "student") {
        return baseSk.importMainWithBody(name, dumpJS, body, canSuspend);
      }

      origSelect = baseSk.builtins.__object_select__;
      if (origSelect) {
        baseSk.builtins.__object_select__ = new baseSk.builtin.func(function (namePy) {
          activeActorRef.name = String(baseSk.ffi.remapToJs(namePy));
          return origSelect.tp$call([namePy]);
        });
      }

      const mod = baseSk.importMainWithBody("__town_bakery_villagers__", false, preludeSource, false);
      const clsDict = mod && mod.$d ? mod.$d : {};
      for (const clsName of ["Villager", "Farmer", "Baker"]) {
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
          } catch (_) {
            const objName = String(baseSk.ffi.remapToJs(namePy));
            const objType = String(baseSk.ffi.remapToJs(typePy));
            const objAction = String(baseSk.ffi.remapToJs(actionPy));
            throw new baseSk.builtin.RuntimeError(formatCapabilityMessage(objType, objName, objAction));
          }
        });
      }

      return baseSk.importMainWithBody(name, dumpJS, body, canSuspend);
    };

    wrappedSk.__cleanup = cleanup;
    return wrappedSk;
  }

  function enrichStateCarrying(st) {
    if (!st || typeof st !== "object") return st;
    if (st.objects && typeof st.objects === "object") {
      const enriched = {};
      for (const [key, obj] of Object.entries(st.objects)) {
        if (!obj) continue;
        const carrying = Number(obj.cargo ?? obj.carrying ?? 0);
        enriched[key] = { ...obj, cargo: carrying, carrying };
      }
      return { ...st, objects: enriched };
    }
    return st;
  }

  function mapEventsToSteps(events, desc) {
    return (events || []).map((ev) => {
      const step = desc.steps.find((st) => ev.line >= st.line && ev.line <= st.endLine) || null;
      let nextEv = ev;
      if (ev.failureKind === "object-capability" && ev.object) {
        const msg = formatCapabilityMessage(ev.object.type, ev.object.name, ev.object.action);
        nextEv = { ...ev, message: `第 ${ev.line || 1} 行：${msg}` };
      }
      return {
        ...nextEv,
        state: enrichStateCarrying(nextEv.state),
        programStep: step?.id || null,
        stepLabel: step?.label || "村民初始化"
      };
    });
  }

  function buildScopedTownActions(origTownActions, activeActorRef) {
    const baseHarvest = origTownActions?.get?.("harvest");
    const syncedHarvest = baseHarvest
      ? Object.freeze({
          ...baseHarvest,
          run(state, args, ctx) {
            const res = baseHarvest.run(state, args, ctx);
            if (res?.failure === "unripe") {
              state.town.lastFailure = { action: "harvest", code: "unripe", ...(res.town || {}) };
              ctx.fail("unripe", "麦子还没熟就收割，田变成枯草了。", res.town);
            }
            const actorName = activeActorRef.name || FARMER_ID;
            const actor = state.objects?.[actorName];
            if (actor) {
              const nextCarrying = Number(actor.cargo || 0) + 1;
              actor.cargo = nextCarrying;
              actor.carrying = nextCarrying;
              state.objects = { ...state.objects, [actorName]: { ...actor } };
            }
            return res;
          }
        })
      : null;

    const bakeAction = Object.freeze({
      name: "bake",
      args: [],
      sensing: false,
      run(state, _args, ctx) {
        const at = { x: Number(state?.x), y: Number(state?.y) };
        const tile = ctx.world?.grid?.[at.y]?.[at.x] || "_";
        if (!state?.town) {
          ctx.fail("no-town", "当前任务没有启用小镇状态。", { at });
        }
        if (tile !== "R") {
          state.town.lastFailure = { action: "bake", code: "not-at-bakery", at };
          ctx.fail("not-at-bakery", "面包师必须到达东岸面包坊工位 R 才能烘焙面包。", { at });
        }
        const actorName = activeActorRef.name || BAKER_ID;
        if (actorName !== BAKER_ID) {
          ctx.fail("object-capability", formatCapabilityMessage("Farmer", actorName, "bake"), { at });
        }
        const actor = state.objects?.[actorName];
        const carrying = Number(actor?.cargo || 0);
        const wheatInv = Number(state.town.inventory?.wheat || 0);
        if (carrying < 1 || wheatInv < 1) {
          state.town.lastFailure = { action: "bake", code: "no-wheat", at, carrying, wheat: wheatInv };
          ctx.fail("no-wheat", "面包师身上没有小麦，请先在会合点接过农夫的小麦。", {
            at,
            carrying,
            wheat: wheatInv
          });
        }
        if (!Array.isArray(state.transfers) || state.transfers.length === 0) {
          state.town.lastFailure = { action: "bake", code: "no-handoff", at };
          ctx.fail("no-handoff", "还没有完成农夫与面包师的同格交接。", { at });
        }

        const nextCarrying = carrying - 1;
        actor.cargo = nextCarrying;
        actor.carrying = nextCarrying;
        state.objects = { ...state.objects, [actorName]: { ...actor } };
        state.town.inventory.wheat = wheatInv - 1;
        state.town.inventory.bread = Number(state.town.inventory.bread || 0) + 1;
        state.town.baked = true;
        state.town.lastFailure = null;
        state.uploaded = true;

        return {
          message: `第 ${ctx.line} 行 bake()：面包师在面包坊烤出了金黄面包（小麦 1 → 0，面包 0 → ${state.town.inventory.bread}）。`,
          town: {
            baked: true,
            at,
            inventory: { ...state.town.inventory },
            bakerCarrying: nextCarrying
          }
        };
      }
    });

    return {
      ...origTownActions,
      get(name) {
        if (name === "bake") return bakeAction;
        if (name === "harvest" && syncedHarvest) return syncedHarvest;
        return origTownActions?.get?.(name);
      },
      has(name) {
        if (name === "bake") return true;
        return Boolean(origTownActions?.has?.(name));
      },
      validateArgs(name, rawArgs = [], options = {}) {
        if (name === "bake") {
          const args = Array.isArray(rawArgs) ? rawArgs : [];
          if (args.length > 0) {
            throw new Error(`bake() 最多接收 0 个参数，但传入了 ${args.length} 个。`);
          }
          return [];
        }
        return origTownActions.validateArgs(name, rawArgs, options);
      }
    };
  }

  function buildScopedWorldRules(origWorldRules, handoffAt, activeActorRef) {
    const scoped = Object.create(origWorldRules);
    scoped.movement = function (w, t, st, next) {
      const gate = t?.gates?.find((g) => origWorldRules.same(g.at, next));
      if (gate) {
        const sw = t?.switches?.find((s) => s.id === gate.switchId);
        if (sw) {
          const otherHoldingPlate = Object.values(st.objects || {}).some((o) => (
            o.name !== activeActorRef.name
            && Number(o.x) === Number(sw.at.x)
            && Number(o.y) === Number(sw.at.y)
          ));
          if (!otherHoldingPlate) {
            return "大门还没有开启：需要农夫留在会合点压力板上踩住开关，门才会保持打开。";
          }
        }
        const actorName = activeActorRef.name;
        const actorObj = actorName ? st.objects?.[actorName] : null;
        if (actorName === BAKER_ID && Number(actorObj?.cargo || 0) < 1) {
          return "面包师还没有拿到小麦，不能在交接完成前离开会合点通过大门。";
        }
      }
      if (next && Number(next.x) === Number(handoffAt.x) && Number(next.y) === Number(handoffAt.y)) {
        const stNoObj = { ...st, objects: {} };
        return origWorldRules.movement(w, t, stNoObj, next);
      }
      return origWorldRules.movement(w, t, st, next);
    };
    return scoped;
  }

  // Strictly 2 declared parameters: compile(m, d, Sk = root.Sk).length === 2.
  async function compile(m, d, Sk = root.Sk) {
    const s = resolveScenarioForMission(m);
    const desc = describeProgram(m, d, false);
    const activeActorRef = { name: null };
    const lessonSk = createLessonSk(Sk, s.handoffAt, activeActorRef);
    const origTownActions = root.CodeQuestTownActions;
    const origWorldRules = root.CodeQuestWorldRules;

    if (origTownActions) {
      root.CodeQuestTownActions = buildScopedTownActions(origTownActions, activeActorRef);
    }
    if (origWorldRules) {
      root.CodeQuestWorldRules = buildScopedWorldRules(origWorldRules, s.handoffAt, activeActorRef);
    }

    let runtime;
    try {
      runtime = root.CodeQuestPythonRuntime.create({
        Sk: lessonSk,
        initialEnergy: m.energy,
        apiCallLimit: 400,
        allowedFunctions: ALLOWED_FUNCTIONS,
        languageFeatures: [],
        objectModel: true,
        multiObject: true,
        courseRules: {
          handoffMode: "same-cell",
          handoffCells: [[s.handoffAt.x, s.handoffAt.y]],
          pressurePlates: [{ cell: [s.handoffAt.x, s.handoffAt.y], gateId: "handoff-gate" }]
        },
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
    } finally {
      if (origWorldRules) root.CodeQuestWorldRules = origWorldRules;
    }

    let execution;
    try {
      const res = await runtime.compile(desc.source);
      execution = {
        events: res.events || [],
        finalState: enrichStateCarrying(res.finalState || {}),
        error: null
      };
    } catch (error) {
      execution = {
        events: error.partialEvents || [],
        finalState: enrichStateCarrying(error.partialState || {}),
        error: root.CodeQuestPythonRuntime.friendlyErrorMessage(error)
      };
    } finally {
      lessonSk.__cleanup();
      if (origTownActions) root.CodeQuestTownActions = origTownActions;
    }

    return {
      source: desc.source,
      events: mapEventsToSteps(execution.events, desc),
      finalState: execution.finalState,
      error: execution.error,
      steps: copy(desc.steps)
    };
  }

  function compactObjects(objs) {
    if (!objs || typeof objs !== "object") return {};
    const out = {};
    for (const [key, obj] of Object.entries(objs)) {
      if (!obj) continue;
      const carrying = Number(obj.cargo ?? obj.carrying ?? 0);
      out[key] = {
        name: obj.name,
        type: obj.type,
        x: Number(obj.x),
        y: Number(obj.y),
        directionName: obj.directionName || "E",
        initialEnergy: Number(obj.initialEnergy ?? VILLAGER_ENERGY),
        energy: Number(obj.energy ?? 0),
        cargo: carrying,
        carrying,
        capacity: Number(obj.capacity ?? 1),
        actions: Array.isArray(obj.actions) ? obj.actions.slice() : []
      };
    }
    return out;
  }

  function compactTown(t) {
    if (!t || typeof t !== "object") return null;
    return {
      diorama: Boolean(t.diorama),
      baked: Boolean(t.baked),
      plots: (t.plots || []).map((pl) => ({
        id: pl.id,
        at: pl.at ? { x: pl.at.x, y: pl.at.y } : null,
        state: pl.state || "empty",
        ripe: Boolean(pl.ripe)
      })),
      inventory: {
        wood: Number(t.inventory?.wood || 0),
        seed: Number(t.inventory?.seed || 0),
        wheat: Number(t.inventory?.wheat || 0),
        bread: Number(t.inventory?.bread || 0),
        letter: Number(t.inventory?.letter || 0)
      },
      lastFailure: t.lastFailure ? copy(t.lastFailure) : null
    };
  }

  function compactState(st) {
    if (!st || typeof st !== "object") return {};
    return {
      x: st.x,
      y: st.y,
      direction: st.direction,
      directionName: st.directionName,
      energy: st.energy,
      ticks: st.ticks,
      gates: st.gates ? { ...st.gates } : {},
      transfers: Array.isArray(st.transfers) ? copy(st.transfers) : [],
      dataComplete: Boolean(st.dataComplete),
      uploaded: Boolean(st.uploaded),
      objects: compactObjects(st.objects),
      town: compactTown(st.town)
    };
  }

  function programModel(d) {
    return {
      fields: {
        transferDirection: d?.fields?.transferDirection || ""
      },
      commands: (d?.commands || []).map((c) => ({ id: c.id, action: c.action }))
    };
  }

  function analyzeConservation(events, s) {
    const harvestEv = events.find((ev) => ev.type === "town-harvest" && !ev.failure) || null;
    const transferEv = events.find((ev) => ev.type === "transfer") || null;
    const bakeEv = events.find((ev) => ev.type === "town-bake" && !ev.failure) || null;

    const afterHarvest = harvestEv?.state?.objects || {};
    const afterTransfer = transferEv?.state?.objects || {};
    const afterBake = bakeEv?.state?.objects || {};

    const harvestFarmer = Number(afterHarvest[FARMER_ID]?.carrying ?? -1);
    const harvestBaker = Number(afterHarvest[BAKER_ID]?.carrying ?? -1);
    const transferFarmer = Number(afterTransfer[FARMER_ID]?.carrying ?? -1);
    const transferBaker = Number(afterTransfer[BAKER_ID]?.carrying ?? -1);
    const bakeBaker = Number(afterBake[BAKER_ID]?.carrying ?? -1);

    const sameCellAtTransfer = Boolean(
      transferEv
      && afterTransfer[FARMER_ID]
      && afterTransfer[BAKER_ID]
      && Number(afterTransfer[FARMER_ID].x) === Number(s.handoffAt.x)
      && Number(afterTransfer[FARMER_ID].y) === Number(s.handoffAt.y)
      && Number(afterTransfer[BAKER_ID].x) === Number(s.handoffAt.x)
      && Number(afterTransfer[BAKER_ID].y) === Number(s.handoffAt.y)
    );

    const conservedAfterHarvest = Boolean(harvestEv && harvestFarmer === 1 && harvestBaker === 0 && harvestFarmer + harvestBaker === 1);
    const conservedAfterTransfer = Boolean(transferEv && transferFarmer === 0 && transferBaker === 1 && transferFarmer + transferBaker === 1);
    const conservedAfterBake = Boolean(bakeEv && bakeBaker === 0 && Number(bakeEv.state?.town?.inventory?.bread || 0) === 1);

    return {
      harvestEv,
      transferEv,
      bakeEv,
      sameCellAtTransfer,
      conservedAfterHarvest,
      conservedAfterTransfer,
      conservedAfterBake,
      totalBeforeTransfer: harvestEv ? harvestFarmer + harvestBaker : 0,
      totalAfterTransfer: transferEv ? transferFarmer + transferBaker : 0
    };
  }

  function assess(m, d, execution, assisted = false) {
    const s = resolveScenarioForMission(m);
    const rawEvents = execution?.events || [];
    const events = rawEvents.map((ev) => ({ ...ev, state: compactState(ev.state) }));
    const finalState = execution?.finalState || {};
    const finalTown = finalState.town || {};
    const objects = compactObjects(finalState.objects);
    const farmer = objects[FARMER_ID] || null;
    const baker = objects[BAKER_ID] || null;
    const transfers = Array.isArray(finalState.transfers) ? finalState.transfers : [];

    const allPlotsHarvested = Array.isArray(finalTown.plots)
      && finalTown.plots.length === s.plots.length
      && finalTown.plots.every((pl) => pl.state === "harvested");

    const bakerAtBakery = Boolean(
      baker
      && Number(baker.x) === Number(s.bakeryStop.x)
      && Number(baker.y) === Number(s.bakeryStop.y)
    );
    const farmerHoldingPlate = Boolean(
      farmer
      && Number(farmer.x) === Number(s.handoffAt.x)
      && Number(farmer.y) === Number(s.handoffAt.y)
      && finalState.gates?.["handoff-gate"] === true
    );
    const bakedOk = Boolean(
      finalTown.baked === true
      && Number(finalTown.inventory?.bread || 0) >= 1
      && Number(finalTown.inventory?.wheat || 0) === 0
      && Number(farmer?.carrying || 0) === 0
      && Number(baker?.carrying || 0) === 0
    );

    const conservation = analyzeConservation(events, s);
    const forwardTransfer = transfers.length === 1
      && transfers[0]?.from === FARMER_ID
      && transfers[0]?.to === BAKER_ID
      && Number(transfers[0]?.amount) === 1;

    const worldSuccess = Boolean(
      !execution?.error
      && allPlotsHarvested
      && bakerAtBakery
      && bakedOk
      && finalState.dataComplete === true
    );

    const conceptSuccess = Boolean(
      worldSuccess
      && d?.fields?.transferDirection === "forward"
      && forwardTransfer
      && farmerHoldingPlate
      && conservation.sameCellAtTransfer
      && conservation.conservedAfterHarvest
      && conservation.conservedAfterTransfer
      && conservation.conservedAfterBake
    );

    let errorCode = "";
    let failure = "";
    const rawMsg = String(execution?.error || "");
    const failEvt = [...rawEvents].reverse().find((ev) => ev.failure || ev.failureKind || ev.type === "collision-fail" || ev.type === "fall") || null;

    if (execution?.error) {
      if (/同在会合格|交接区/.test(rawMsg)) {
        errorCode = "non-colocated-transfer";
      } else if (/没有足够货物/.test(rawMsg)) {
        errorCode = d?.fields?.transferDirection === "reverse" ? "reverse-direction" : "missing-harvest";
      } else if (/交接完成前|大门还没有开启|门还没有打开/.test(rawMsg)) {
        errorCode = "moved-before-handoff";
      } else if (/没有小麦/.test(rawMsg)) {
        errorCode = "no-wheat-to-bake";
      } else {
        errorCode = failEvt?.failureKind || failEvt?.failure || failEvt?.type || "runtime-error";
      }
      failure = rawMsg;
    } else if (!allPlotsHarvested) {
      errorCode = "missing-harvest";
      failure = "农夫还没有到西岸熟麦田调用 farmer.harvest() 收割小麦。";
    } else if (!forwardTransfer) {
      errorCode = "missing-handoff";
      failure = "还没有在会合压力板执行 farmer.transfer_to(baker) 完成同格交接。";
    } else if (!bakedOk || !bakerAtBakery) {
      errorCode = "missing-bake";
      failure = "面包师还没有携带小麦走到东岸面包坊 R 执行 baker.bake() 烤出面包。";
    } else if (!farmerHoldingPlate) {
      errorCode = "guard-left-plate";
      failure = "交接后农夫应留在会合压力板上踩住开关，保持大门开启。";
    } else if (finalState.dataComplete !== true) {
      errorCode = "missing-finish";
      failure = "面包已经烤出，请在末尾加入「提交生产回执 finish_mission()」。";
    } else if (!conceptSuccess) {
      errorCode = "incomplete-evidence";
      failure = "同格交接与物品守恒证据不完整，请核对交接方向、位置与守板要求。";
    }

    const model = programModel(d);
    const snapshot = compactObjects(finalState.objects);

    return {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
      at: new Date().toISOString(),
      lessonNo: LESSON_NO,
      contentRevision: REVISION,
      fingerprint: E().fingerprint(m),
      challengeKey: m.early.key,
      phase: m.early.independent ? "challenge" : "guided",
      independent: Boolean(m.early.independent),
      assisted: Boolean(assisted),
      worldSuccess: Boolean(worldSuccess),
      conceptSuccess: Boolean(conceptSuccess),
      success: Boolean(worldSuccess && conceptSuccess),
      failure,
      errorCode,
      source: execution?.source || "",
      events: copy(events),
      objects: snapshot,
      evidence: {
        transferDirection: d?.fields?.transferDirection || "",
        objects: snapshot,
        transfers: copy(transfers),
        gateOpen: Boolean(finalState.gates?.["handoff-gate"]),
        baked: Boolean(finalTown.baked),
        inventory: compactTown(finalTown)?.inventory || { wheat: 0, bread: 0 },
        conservation: {
          sameCellAtTransfer: conservation.sameCellAtTransfer,
          conservedAfterHarvest: conservation.conservedAfterHarvest,
          conservedAfterTransfer: conservation.conservedAfterTransfer,
          conservedAfterBake: conservation.conservedAfterBake,
          totalBeforeTransfer: conservation.totalBeforeTransfer,
          totalAfterTransfer: conservation.totalAfterTransfer
        }
      },
      town: compactTown(finalTown),
      program: [],
      routeProgram: [],
      path: [],
      trace: [],
      programModel: model,
      programVersion: E().canonical(model),
      ruleVersion: E().canonical({
        capability: "same-cell-handoff",
        transferDirection: d?.fields?.transferDirection || ""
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
    p.mastered = E().stateGate(p, REVISION).mastered;
  }

  function reconcile(p) {
    p.mastered = E().stateGate(p, REVISION).mastered;
  }

  function remember(d) {
    d.undo = {
      fields: copy(d.fields),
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

    if (field === "transferDirection") {
      const next = value === "" || TRANSFER_DIRECTIONS.includes(value) ? String(value) : null;
      if (next === null) return { reset: false, notice: "无效的交接方向选择。" };
      if (d.fields.transferDirection === next) return { reset: false, notice: "" };
      remember(d);
      d.fields.transferDirection = next;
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
        d.fields = copy(d.undo.fields || { transferDirection: "" });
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
      const act = String(value || "").trim();
      if (!MAIN_ALLOWED.includes(act)) return { reset: false, notice: "不支持的指令卡片。" };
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
      const idx = d.commands.findIndex((c) => c.id === Number(value));
      if (idx >= 0) {
        remember(d);
        d.commands.splice(idx, 1);
        d.selected = null;
      }
      return { reset: true, notice: "" };
    }

    return { reset: false, notice: "" };
  }

  function feedback(m, p, attempt) {
    if (!attempt) {
      return "先选好交接方向，再编排农夫收麦进压力板、面包师同格交接后穿门跨桥烤面包。";
    }
    if (!attempt.success) {
      return attempt.failure || "同格交接或烘焙链条尚未完成，请检查两位村民位置、交接方向与守板状态。";
    }
    if (p.mastered) {
      return "第 29 课已掌握！你已掌握同格会合交接、物品守恒转移与压力板守门协作。";
    }
    if (m.early?.independent) {
      return attempt.assisted
        ? "本岛已完成，但使用过强提示。请点「换一个等价岛」无帮助独立完成以掌握。"
        : "异向交接迁移验证通过！";
    }
    return attempt.assisted
      ? "引导生产链已完成（已记帮助），请点「下一步：异向交接迁移」独立完成以掌握。"
      : "面包成功出炉！点击「下一步：异向交接迁移」挑战不同方位与桥向的新岛。";
  }

  function reference(m, p) {
    const s = resolveScenarioForMission(m);
    const d = draft(p);
    remember(d);
    d.fields = { transferDirection: "forward" };
    let nextId = Math.max(1, Number(d.nextId) || 1);
    d.commands = (s.referenceCommands || []).map((act) => ({ id: nextId++, action: act }));
    d.nextId = nextId;
    d.selected = null;
    return d;
  }

  const adapter = {
    revision: REVISION,
    LESSON_NO,
    DEFAULT_LIMIT,
    MAX_LIMIT,
    FARMER_ID,
    BAKER_ID,
    TRANSFER_DIRECTIONS,
    TRANSFER_LABELS,
    ACTIONS,
    MAIN_ALLOWED,
    scenario,
    resolveScenarioForMission,
    commandCode,
    describeProgram,
    mission,
    draft,
    source: (m, d, preview = false) => source(m, d, preview),
    compile,
    assess,
    record,
    reconcile,
    edit,
    feedback,
    reference,
    render: (m, p, context = {}) => root.CodeQuestTownLesson29UI.render(m, p, context),
    builder: (m, p, context = {}) => root.CodeQuestTownLesson29UI.builder(m, p, context),
    map: (m, state, context = {}) => root.CodeQuestTownLesson29UI.map(m, state, context)
  };

  root.CodeQuestTownLesson29 = adapter;
  root.CodeQuestStructuredLessons.supersede(LESSON_NO, adapter);
  root.CodeQuestStructuredLessons.registerVariant("2.2", LESSON_NO, adapter);
})(typeof globalThis !== "undefined" ? globalThis : window);
