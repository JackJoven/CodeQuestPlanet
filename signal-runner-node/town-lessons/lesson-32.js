// 归属工单：12 · 阶段 4（规划与协作）（第 32 课 · 课程适配器）
// PRD 第 5 节对应行：| 32 | 阶段综合 | **丰收节**：数据、对象、交接、时间组合 | — | 各模块分别有证据 | 某模块缺失被掩盖 |

(function (root) {
  "use strict";

  const LESSON = 32;
  const REVISION = "2.2-32.1";
  const EVIDENCE = root.CodeQuestEvidence;
  const EARLY = root.CodeQuestEarlyLessons;
  const RUNTIME = root.CodeQuestPythonRuntime;
  const TOWN_RULES = root.CodeQuestTownRules;

  const MAX_CANAL_GAP_TILES = 6;
  const MAX_FIXED_BRIDGE = 6;
  const MAX_WAIT_GUARD = 6;
  const MAX_PROGRAM_COMMANDS = 16;
  const HIDDEN_FERRY_DELAYS = [0, 1, 3];
  const ARCHIVE_REVISIONS = ["1.8-32.1", "1.8-32.0"];

  const CAPABILITY_RULE_VERSION = EVIDENCE
    ? EVIDENCE.canonical({
        lesson: LESSON,
        capability: "stage4-harvest-festival-4modules",
        modules: ["bridgeByData", "villagerRoles", "colocatedHandoff", "scheduledFerry"]
      })
    : "stage4-harvest-festival-4modules";

  function clone(value) {
    return JSON.parse(JSON.stringify(value));
  }

  function hash2(x, y) {
    return Math.abs((x * 73856093) ^ (y * 19349663)) % 97;
  }

  function isAutoShrubCell(grid, x, y) {
    const ch = grid?.[y]?.[x];
    if (ch !== "g") return false;
    return hash2(x + 4, y + 11) % 11 === 0;
  }

  function clearShrubGrass(grid, protectedPoints) {
    const rows = grid.map((row) => row.split(""));
    for (const pt of protectedPoints) {
      const row = rows[pt.y];
      if (!row || row[pt.x] !== "g") continue;
      if (hash2(pt.x + 4, pt.y + 11) % 11 === 0) {
        row[pt.x] = "s";
      }
    }
    return rows.map((row) => row.join(""));
  }

  function makeScenario({
    id,
    phase,
    variantIndex,
    title,
    summary,
    story,
    badge,
    blueprintGrid,
    gaps,
    farmerStart,
    plot,
    meeting,
    courierStart,
    pierWait,
    ferryDock,
    bakeryGoal,
    visibleFerryDelay,
    visibleBridgeDelayNotice,
    routeLegs,
    windmillPos,
    bakeryPropPos,
    housePos,
    houseBluePos,
    stallPositions,
    cratePositions,
    pinePositions,
    canalPositions,
    heights,
    stairs
  }) {
    const protectedPoints = [
      farmerStart,
      plot,
      meeting,
      courierStart,
      pierWait,
      ferryDock,
      bakeryGoal,
      windmillPos,
      bakeryPropPos,
      housePos,
      houseBluePos,
      ...stallPositions,
      ...cratePositions,
      ...pinePositions
    ];
    const cleanGrid = clearShrubGrass(blueprintGrid, protectedPoints);
    const defaultGaps = gaps.map((pt) => [pt[0], pt[1]]);
    const extraBridgeTail = [gaps[gaps.length - 1][0] + 1, gaps[gaps.length - 1][1]];
    const scenicProps = [
      { id: `${id}-windmill`, kind: "windmill", at: clone(windmillPos), facing: "E", spinOnComplete: true },
      { id: `${id}-bakery`, kind: "bakery", at: clone(bakeryPropPos), facing: "E" },
      { id: `${id}-house`, kind: "house", at: clone(housePos), facing: "E" },
      { id: `${id}-house-blue`, kind: "house-blue", at: clone(houseBluePos), facing: "E" },
      ...stallPositions.map((pos, idx) => ({
        id: `${id}-stall-${idx}`,
        kind: "stall",
        at: clone(pos),
        facing: "E"
      })),
      ...cratePositions.map((pos, idx) => ({
        id: `${id}-crates-${idx}`,
        kind: "crates",
        at: clone(pos),
        facing: "E"
      })),
      ...pinePositions.map((pos, idx) => ({
        id: `${id}-pines-${idx}`,
        kind: "pines",
        at: clone(pos),
        facing: "E"
      })),
      ...canalPositions.map((pos, idx) => ({
        id: `${id}-canal-${idx}`,
        kind: "canal",
        at: clone(pos),
        facing: "E"
      }))
    ];

    const width = cleanGrid[0].length;
    const height = cleanGrid.length;
    const terrain = heights
      ? {
          version: "1.8",
          heights: clone(heights),
          stairs: clone(stairs || [])
        }
      : {
          version: "1.8",
          heights: Array.from({ length: height }, () => Array(width).fill(0)),
          stairs: []
        };

    // Estimate nominal ticks before ferry wait loop cleanly for visible map schedule
    const preLoopTicks =
      1 + // farmer.harvest() on plot
      routeLegs.stepsBeforePlot +
      routeLegs.stepsToPlaza;

    const apartPlaza = [meeting.x + 1, meeting.y];

    return {
      id,
      phase,
      variantIndex,
      title,
      summary,
      story,
      badge,
      grid: cleanGrid,
      blueprint: cleanGrid.slice(),
      defaultGaps,
      extraBridgeTail,
      farmerStart: clone(farmerStart),
      plot: clone(plot),
      meeting: clone(meeting),
      apartPlaza,
      courierStart: clone(courierStart),
      pierWait: clone(pierWait),
      ferryDock: clone(ferryDock),
      bakeryGoal: clone(bakeryGoal),
      visibleFerryDelay,
      visibleBridgeDelayNotice,
      estimatedPreLoopTicks: preLoopTicks,
      routeLegs: clone(routeLegs),
      scenicProps,
      terrain,
      worldLabels: [
        { id: `${id}-lbl-farm`, text: "西岸麦田", at: { x: farmerStart.x, y: Math.max(1, farmerStart.y - 2) }, color: "#854d0e" },
        { id: `${id}-lbl-plaza`, text: "中央会合广场", at: { x: meeting.x, y: Math.max(1, meeting.y - 2) }, color: "#1d4ed8" },
        { id: `${id}-lbl-pier`, text: "东港渡口", at: { x: ferryDock.x, y: Math.max(1, ferryDock.y - 2) }, color: "#0f766e" },
        { id: `${id}-lbl-bakery`, text: "丰收节面包坊", at: { x: bakeryGoal.x, y: Math.max(1, bakeryGoal.y - 2) }, color: "#b91c1c" }
      ]
    };
  }

  // Compute safe archipelago height maps (keeping main walkable islands at 0 and outer headland rim gently terraced)
  const SCENARIO_GUIDED = makeScenario({
    id: "guided-0",
    phase: "guided",
    variantIndex: 0,
    title: "示例关 · 丰收节三岛联运（双格断渠）",
    summary: "1) 按清单 gaps=[4,4],[5,4] 铺桥跨越西渠；2) 农夫收麦，快递员接力；3) 双方同站在中央广场 [7,4] 交接；4) 有上限 while 守候东港渡船送达面包坊 R。",
    story: "丰收节开幕在即！西岸麦田金黄待收，运河缺了两块桥板，东港潮汐渡船按时刻表靠岸。只有让清单、分工、同格交接与有边界守时全部分立成立，第一炉丰收节麦包才能准时出炉。",
    badge: "32 阶段综合 · 丰收节",
    blueprintGrid: [
      "~~~~~~~~~~~~~~~",
      "~gBg~~gggg~~gg~",
      "~ggg~~gssg~~gg~",
      "~ggs~~sssg~~gg~",
      "~Sgs~~sssss~Rg~",
      "~ggg~~sssg~~gg~",
      "~ggg~~gsgg~~gg~",
      "~ggg~~gggg~~gg~",
      "~~~~~~~~~~~~~~~"
    ],
    gaps: [[4, 4], [5, 4]],
    farmerStart: { x: 1, y: 4, dir: "E" },
    plot: { x: 2, y: 4 },
    meeting: { x: 7, y: 4 },
    courierStart: { x: 8, y: 4, dir: "W" },
    pierWait: { x: 9, y: 4 },
    ferryDock: { x: 10, y: 4 },
    bakeryGoal: { x: 12, y: 4 },
    visibleFerryDelay: 2,
    visibleBridgeDelayNotice: "西岸渠道断开 2 格 [4,4]、[5,4]，东港渡船按隐藏与可见两类时刻表靠岸",
    routeLegs: {
      stepsBeforePlot: 1,
      stepsToPlaza: 5,
      farmerTurns: 0,
      courierTurnsToPier: 0,
      stepsToPier: 0
    },
    windmillPos: { x: 1, y: 2 },
    bakeryPropPos: { x: 13, y: 3 },
    housePos: { x: 6, y: 2 },
    houseBluePos: { x: 12, y: 2 },
    stallPositions: [{ x: 6, y: 5 }, { x: 13, y: 5 }],
    cratePositions: [{ x: 2, y: 6 }, { x: 9, y: 5 }, { x: 12, y: 6 }],
    pinePositions: [{ x: 1, y: 6 }, { x: 8, y: 1 }, { x: 13, y: 1 }, { x: 13, y: 6 }],
    canalPositions: [{ x: 4, y: 2 }, { x: 5, y: 6 }, { x: 11, y: 2 }, { x: 11, y: 6 }]
  });

  const SCENARIO_CHALLENGE_0 = makeScenario({
    id: "challenge-0",
    phase: "challenge",
    variantIndex: 0,
    title: "挑战关 1 · 潮汐三格长渠",
    summary: "西岸与广场之间拉开到 3 格深渠 [4,3],[5,3],[6,3]，会合点北移到 [8,3]，渡船停靠延迟与航点全部变化。",
    story: "潮水涨满三格宽的深渠，码头向北移了一格。固定铺 2 块桥板或死记 2 次等待都会在这里露馅——必须让程序读取本关清单并重测船期。",
    badge: "挑战 1 · 三格长渠",
    blueprintGrid: [
      "~~~~~~~~~~~~~~~",
      "~ggg~~~gggg~gg~",
      "~gBg~~~ssgg~gg~",
      "~Sgs~~~ssss~Rg~",
      "~ggg~~~sssg~gg~",
      "~ggg~~~ssgg~gg~",
      "~ggg~~~gggg~gg~",
      "~ggg~~~gggg~gg~",
      "~~~~~~~~~~~~~~~"
    ],
    gaps: [[4, 3], [5, 3], [6, 3]],
    farmerStart: { x: 1, y: 3, dir: "E" },
    plot: { x: 2, y: 3 },
    meeting: { x: 8, y: 3 },
    courierStart: { x: 9, y: 3, dir: "W" },
    pierWait: { x: 9, y: 3 },
    ferryDock: { x: 10, y: 3 },
    bakeryGoal: { x: 12, y: 3 },
    visibleFerryDelay: 3,
    visibleBridgeDelayNotice: "西岸深渠拉开到 3 格 [4,3]..[6,3]，港口时刻表更晚靠岸",
    routeLegs: {
      stepsBeforePlot: 1,
      stepsToPlaza: 6,
      farmerTurns: 0,
      courierTurnsToPier: 0,
      stepsToPier: 0
    },
    windmillPos: { x: 1, y: 1 },
    bakeryPropPos: { x: 13, y: 2 },
    housePos: { x: 7, y: 1 },
    houseBluePos: { x: 12, y: 1 },
    stallPositions: [{ x: 7, y: 5 }, { x: 13, y: 5 }],
    cratePositions: [{ x: 2, y: 5 }, { x: 9, y: 5 }, { x: 12, y: 5 }],
    pinePositions: [{ x: 1, y: 6 }, { x: 8, y: 6 }, { x: 13, y: 6 }],
    canalPositions: [{ x: 4, y: 1 }, { x: 6, y: 5 }, { x: 11, y: 2 }, { x: 11, y: 5 }]
  });

  const SCENARIO_CHALLENGE_1 = makeScenario({
    id: "challenge-1",
    phase: "challenge",
    variantIndex: 1,
    title: "挑战关 2 · 南部四格大峡湾",
    summary: "峡湾横亘 4 格 [4,5]..[7,5]，广场与东港位于南岸 [9,5]..[11,5]，农夫与快递员须重新按数据完成会合与候船。",
    story: "节庆车队改道南岸长湾：四格跨海断渠横在眼前，东港航线也换成快速短停班次。任何一步写死格数或偷懒跳过会合都会破坏整场协作。",
    badge: "挑战 2 · 四格峡湾",
    blueprintGrid: [
      "~~~~~~~~~~~~~~~~",
      "~gBg~~~~gggg~ggg",
      "~ggg~~~~gssg~ggg",
      "~ggg~~~~sssg~ggg",
      "~ggg~~~~ssss~ggg",
      "~Sgs~~~~ssss~Rgg",
      "~ggg~~~~ssgg~ggg",
      "~ggg~~~~gggg~ggg",
      "~ggg~~~~gggg~ggg",
      "~~~~~~~~~~~~~~~~"
    ],
    gaps: [[4, 5], [5, 5], [6, 5], [7, 5]],
    farmerStart: { x: 1, y: 5, dir: "E" },
    plot: { x: 2, y: 5 },
    meeting: { x: 9, y: 5 },
    courierStart: { x: 10, y: 5, dir: "W" },
    pierWait: { x: 10, y: 5 },
    ferryDock: { x: 11, y: 5 },
    bakeryGoal: { x: 13, y: 5 },
    visibleFerryDelay: 1,
    visibleBridgeDelayNotice: "峡湾拉开到 4 格 [4,5]..[7,5]，对岸港湾 [12,*] 分隔东西岛",
    routeLegs: {
      stepsBeforePlot: 1,
      stepsToPlaza: 7,
      farmerTurns: 0,
      courierTurnsToPier: 0,
      stepsToPier: 0
    },
    windmillPos: { x: 1, y: 2 },
    bakeryPropPos: { x: 14, y: 4 },
    housePos: { x: 8, y: 2 },
    houseBluePos: { x: 13, y: 2 },
    stallPositions: [{ x: 8, y: 7 }, { x: 14, y: 7 }],
    cratePositions: [{ x: 2, y: 7 }, { x: 10, y: 7 }, { x: 13, y: 7 }],
    pinePositions: [{ x: 1, y: 7 }, { x: 9, y: 1 }, { x: 15, y: 1 }, { x: 15, y: 7 }],
    canalPositions: [{ x: 4, y: 3 }, { x: 6, y: 7 }, { x: 12, y: 3 }, { x: 12, y: 7 }]
  });

  const SCENARIO_CHALLENGE_2 = makeScenario({
    id: "challenge-2",
    phase: "challenge",
    variantIndex: 2,
    title: "挑战关 3 · 丰收夜集终极调度",
    summary: "16×10 节庆大群岛：麦田北偏、跨过 3 格弯折长桥后进入中央灯市广场 [8,5]，再到东港渡船送达夜集面包坊 R。",
    story: "压轴的夜集时刻到了！西岸农夫收割后要先跨过北偏渠道与弯道会合广场，再把刚收好的丰收麦交给快递员送上压轴末班渡船。",
    badge: "挑战 3 · 夜集压轴",
    blueprintGrid: [
      "~~~~~~~~~~~~~~~~",
      "~ggg~~~ggggg~~gg",
      "~gBg~~~gsssg~~gg",
      "~Sgs~~~ssssg~~gg",
      "~ggg~~~ssssg~~gg",
      "~ggg~~~ssssss~Rg",
      "~ggg~~~sssgg~~gg",
      "~ggg~~~ggggg~~gg",
      "~ggg~~~ggggg~~gg",
      "~~~~~~~~~~~~~~~~"
    ],
    gaps: [[4, 3], [5, 3], [6, 3]],
    farmerStart: { x: 1, y: 3, dir: "E" },
    plot: { x: 2, y: 3 },
    meeting: { x: 8, y: 5 },
    courierStart: { x: 9, y: 5, dir: "W" },
    pierWait: { x: 10, y: 5 },
    ferryDock: { x: 12, y: 5 },
    bakeryGoal: { x: 14, y: 5 },
    visibleFerryDelay: 2,
    visibleBridgeDelayNotice: "跨过 3 格北桥后须右转 2 格再左转抵达中央夜集广场 [8,5]",
    routeLegs: {
      stepsBeforePlot: 1,
      stepsToTurnCorner: 5,
      stepsSouth: 2,
      stepsAfterCorner: 1,
      stepsToPlaza: 8,
      farmerTurns: 2,
      courierTurnsToPier: 0,
      stepsToPier: 0
    },
    windmillPos: { x: 1, y: 1 },
    bakeryPropPos: { x: 15, y: 3 },
    housePos: { x: 7, y: 1 },
    houseBluePos: { x: 14, y: 1 },
    stallPositions: [{ x: 7, y: 7 }, { x: 14, y: 7 }],
    cratePositions: [{ x: 2, y: 7 }, { x: 10, y: 7 }, { x: 15, y: 7 }],
    pinePositions: [{ x: 1, y: 7 }, { x: 9, y: 1 }, { x: 15, y: 1 }, { x: 15, y: 8 }],
    canalPositions: [{ x: 4, y: 1 }, { x: 6, y: 7 }, { x: 13, y: 2 }, { x: 13, y: 7 }]
  });

  const CHALLENGE_SCENARIOS = [
    SCENARIO_CHALLENGE_0,
    SCENARIO_CHALLENGE_1,
    SCENARIO_CHALLENGE_2
  ];

  const COMMAND_DEFS = {
    build_world: {
      id: "build_world",
      label: "build_world(blueprint)",
      detail: "先按未铺桥原始蓝图重建群岛，确保从空白断渠重新起步。",
      role: "data"
    },
    place_bridges: {
      id: "place_bridges",
      label: "按清单铺木板桥",
      detail: "循环遍历 gaps 坐标，在每个缺口铺设 plank-bridge 木板桥。",
      role: "data"
    },
    harvest_wheat: {
      id: "harvest_wheat",
      label: "收割西岸熟麦",
      detail: "步入成熟麦田执行收割，获取 1 份丰收节小麦。",
      role: "farm"
    },
    cross_to_plaza: {
      id: "cross_to_plaza",
      label: "农夫跨桥赴广场",
      detail: "农夫携带小麦走过刚建好的木板桥，站在中央广场会合格。",
      role: "farm"
    },
    courier_meet: {
      id: "courier_meet",
      label: "快递员前往会合",
      detail: "快递员移动至会合策略指定的广场位置（同格会合或隔一格）。",
      role: "courier"
    },
    handoff_wheat: {
      id: "handoff_wheat",
      label: "transfer_to 交接小麦",
      detail: "在广场执行同格交接，将 1 份小麦守恒移交到快递员背包。",
      role: "handoff"
    },
    courier_to_pier: {
      id: "courier_to_pier",
      label: "快递员赴东港渡口",
      detail: "接过小麦后前往东港木栈道候船等待点。",
      role: "courier"
    },
    wait_ferry: {
      id: "wait_ferry",
      label: "按策略守候渡船",
      detail: "按所选循环与上限策略监测 ferry_docked()，避免漏船或死循环。",
      role: "ferry"
    },
    deliver_festival: {
      id: "deliver_festival",
      label: "登船送达面包坊 R",
      detail: "确认停靠且持有小麦后跨海送往丰收节面包坊 R 并收官。",
      role: "ferry"
    }
  };

  const DEFAULT_COMMANDS = [
    "build_world",
    "place_bridges",
    "harvest_wheat",
    "cross_to_plaza",
    "courier_meet",
    "handoff_wheat",
    "courier_to_pier",
    "wait_ferry",
    "deliver_festival"
  ];

  const VALID_COMMANDS = new Set(Object.keys(COMMAND_DEFS));

  const VILLAGER_PRELUDE = [
    "class Villager:",
    "    def __init__(self, name, kind, energy, x, y, direction, capacity):",
    "        self.name = name",
    "        self.kind = kind",
    "        self.type = kind",
    "        self.energy = energy",
    "        self.x = x",
    "        self.y = y",
    "        self.dir = direction",
    "        self.capacity = capacity",
    "        self.cargo = 0",
    "        __object_created__(self.name, self.kind, self.energy, self.x, self.y, self.dir, 0, self.capacity)",
    "",
    "    def _select(self):",
    "        __object_select__(self.name)",
    "",
    "    def move(self):",
    "        self._select()",
    "        __object_before_action__(self.name, 'move')",
    "        move()",
    "        if self.dir == 'N':",
    "            self.y = self.y - 1",
    "        elif self.dir == 'S':",
    "            self.y = self.y + 1",
    "        elif self.dir == 'E':",
    "            self.x = self.x + 1",
    "        elif self.dir == 'W':",
    "            self.x = self.x - 1",
    "        __object_action__(self.name, self.kind, 'move')",
    "",
    "    def turn_left(self):",
    "        self._select()",
    "        turn_left()",
    "        turns = {'N': 'W', 'W': 'S', 'S': 'E', 'E': 'N'}",
    "        self.dir = turns[self.dir]",
    "        __object_action__(self.name, self.kind, 'turn_left')",
    "",
    "    def turn_right(self):",
    "        self._select()",
    "        turn_right()",
    "        turns = {'N': 'E', 'E': 'S', 'S': 'W', 'W': 'N'}",
    "        self.dir = turns[self.dir]",
    "        __object_action__(self.name, self.kind, 'turn_right')",
    "",
    "    def wait(self):",
    "        self._select()",
    "        wait()",
    "        __object_action__(self.name, self.kind, 'wait')",
    "",
    "    def transfer_to(self, other, amount=1):",
    "        __object_transfer__(self.name, other.name, amount)",
    "        if self is other:",
    "            return",
    "        self.cargo = self.cargo - amount",
    "        other.cargo = other.cargo + amount",
    "",
    "class Farmer(Villager):",
    "    def __init__(self, name='农夫', x=0, y=0, direction='E'):",
    "        Villager.__init__(self, name, 'Farmer', 30, x, y, direction, 1)",
    "",
    "    def plant(self):",
    "        self._select()",
    "        plant()",
    "        __object_action__(self.name, self.kind, 'plant')",
    "",
    "    def is_ripe(self):",
    "        self._select()",
    "        return is_ripe()",
    "",
    "    def harvest(self):",
    "        self._select()",
    "        harvest()",
    "        self.cargo = self.cargo + 1",
    "        __object_action__(self.name, self.kind, 'collect')",
    "",
    "    def enter_plaza(self, same_tile=True):",
    "        self._select()",
    "        __object_capability_error__(self.name, self.kind, 'enter_plaza')",
    "",
    "    def move_to_pier(self):",
    "        self._select()",
    "        __object_capability_error__(self.name, self.kind, 'move_to_pier')",
    "",
    "    def deliver_festival(self, pos):",
    "        self._select()",
    "        __object_capability_error__(self.name, self.kind, 'deliver_festival')",
    "",
    "class Courier(Villager):",
    "    def __init__(self, name='快递员', x=0, y=0, direction='W'):",
    "        Villager.__init__(self, name, 'Courier', 30, x, y, direction, 2)",
    "",
    "    def harvest(self):",
    "        self._select()",
    "        __object_capability_error__(self.name, self.kind, 'harvest')",
    "",
    "    def plant(self):",
    "        self._select()",
    "        __object_capability_error__(self.name, self.kind, 'plant')",
    "",
    "    def enter_plaza(self, same_tile=True):",
    "        self._select()",
    "        if same_tile:",
    "            visit_station('plaza')",
    "            pt = __lesson32_station__('plaza')",
    "        else:",
    "            visit_station('apart_plaza')",
    "            pt = __lesson32_station__('apart_plaza')",
    "        self.x = pt[0]",
    "        self.y = pt[1]",
    "        __object_action__(self.name, self.kind, 'enter_plaza')",
    "",
    "    def move_to_pier(self):",
    "        self._select()",
    "        visit_station('pier')",
    "        pt = __lesson32_station__('pier')",
    "        self.x = pt[0]",
    "        self.y = pt[1]",
    "        self.dir = 'E'",
    "        __object_action__(self.name, self.kind, 'move_to_pier')",
    "",
    "    def deliver_festival(self, pos):",
    "        self._select()",
    "        if not ferry_docked():",
    "            __lesson32_ferry_error__('渡船还没有停靠在码头，无法登船送达丰收节面包坊！')",
    "        if self.cargo < 1:",
    "            __lesson32_ferry_error__('快递员背包里没有接手到小麦，无法完成丰收节派送。')",
    "        deliver_task('harvest-festival', pos)",
    "        self.x = pos[0]",
    "        self.y = pos[1]",
    "        __object_action__(self.name, self.kind, 'deliver_festival')"
  ].join("\n");

  function createLessonSk(baseSk, stations) {
    if (!baseSk) return null;
    const savedBuiltins = {};
    let loadedPrelude = false;
    let cleanedUp = false;
    let restoreState = null;

    function cleanup() {
      if (cleanedUp || !restoreState) return;
      cleanedUp = true;
      for (const key of Object.keys(savedBuiltins)) {
        if (savedBuiltins[key] === undefined) {
          delete baseSk.builtins[key];
        } else {
          baseSk.builtins[key] = savedBuiltins[key];
        }
      }
      if (restoreState.prevFerryError === undefined) delete baseSk.builtins.__lesson32_ferry_error__;
      else baseSk.builtins.__lesson32_ferry_error__ = restoreState.prevFerryError;
      if (restoreState.prevStation === undefined) delete baseSk.builtins.__lesson32_station__;
      else baseSk.builtins.__lesson32_station__ = restoreState.prevStation;
      if (restoreState.prevFarmer === undefined) delete baseSk.builtins.Farmer;
      else baseSk.builtins.Farmer = restoreState.prevFarmer;
      if (restoreState.prevCourier === undefined) delete baseSk.builtins.Courier;
      else baseSk.builtins.Courier = restoreState.prevCourier;
      if (restoreState.prevVillager === undefined) delete baseSk.builtins.Villager;
      else baseSk.builtins.Villager = restoreState.prevVillager;
    }

    const wrapper = Object.create(baseSk);
    wrapper.cleanup = cleanup;
    wrapper.configure = function (options) {
      return baseSk.configure(options);
    };
    wrapper.misceval = Object.create(baseSk.misceval);
    wrapper.misceval.asyncToPromise = function (fn, suspHandlers) {
      const promise = baseSk.misceval.asyncToPromise(fn, suspHandlers);
      return promise.then(
        (val) => {
          cleanup();
          return val;
        },
        (err) => {
          cleanup();
          throw err;
        }
      );
    };
    wrapper.importMainWithBody = function (name, dump, source, canSuspend) {
      if (!loadedPrelude) {
        loadedPrelude = true;
        restoreState = {
          prevFerryError: baseSk.builtins.__lesson32_ferry_error__,
          prevStation: baseSk.builtins.__lesson32_station__,
          prevFarmer: baseSk.builtins.Farmer,
          prevCourier: baseSk.builtins.Courier,
          prevVillager: baseSk.builtins.Villager
        };
        if (!baseSk.builtins.__lesson32_ferry_error__) {
          baseSk.builtins.__lesson32_ferry_error__ = new baseSk.builtin.func(function (msg) {
            throw new baseSk.builtin.RuntimeError(baseSk.ffi.remapToJs(msg));
          });
        }
        baseSk.builtins.__lesson32_station__ = new baseSk.builtin.func(function (key) {
          const nameKey = baseSk.ffi.remapToJs(key);
          const pt = stations?.[nameKey] || [0, 0];
          return baseSk.ffi.remapToPy([pt[0], pt[1]]);
        });
        const mod = baseSk.importMainWithBody("__town_villagers_32__", false, VILLAGER_PRELUDE, false);
        const table = mod.$d || {};
        for (const key of ["Villager", "Farmer", "Courier"]) {
          savedBuiltins[key] = baseSk.builtins[key];
          if (table[key]) {
            baseSk.builtins[key] = table[key];
          }
        }
        const res = baseSk.importMainWithBody(name, dump, source, canSuspend);
        if (!canSuspend) {
          cleanup();
        }
        return res;
      }
      return baseSk.importMainWithBody(name, dump, source, canSuspend);
    };
    return wrapper;
  }

  function ensureProfile(p) {
    if (!p.townDrafts || typeof p.townDrafts !== "object") {
      p.townDrafts = {};
    }
    if (!p.archivedRevisions || typeof p.archivedRevisions !== "object") {
      p.archivedRevisions = {};
    }
    if (!Array.isArray(p.attempts)) p.attempts = [];
    if (p.guidedEvidence === undefined) p.guidedEvidence = null;
    if (!p.transferEvidence || typeof p.transferEvidence !== "object") p.transferEvidence = {};
    if (!p.semanticExposures || typeof p.semanticExposures !== "object") p.semanticExposures = {};
    return p;
  }

  function activeChallengeIndex(p) {
    const raw = Number(p?.variant ?? p?.challengeVariant);
    if (!Number.isFinite(raw)) return 0;
    return Math.max(0, Math.min(CHALLENGE_SCENARIOS.length - 1, Math.trunc(raw)));
  }

  function pickScenario(p) {
    if (p?.phase === "challenge") {
      return CHALLENGE_SCENARIOS[activeChallengeIndex(p)];
    }
    return SCENARIO_GUIDED;
  }

  function scenarioKey(scenario) {
    return `${LESSON}:${scenario.id}`;
  }

  function normalizeGapPair(raw, scenario) {
    const width = scenario.grid[0].length;
    const height = scenario.grid.length;
    if (Array.isArray(raw) && raw.length >= 2) {
      const x = Math.max(1, Math.min(width - 2, Number(raw[0]) || 0));
      const y = Math.max(1, Math.min(height - 2, Number(raw[1]) || 0));
      return [x, y];
    }
    if (raw && typeof raw === "object") {
      const x = Math.max(1, Math.min(width - 2, Number(raw.x) || 0));
      const y = Math.max(1, Math.min(height - 2, Number(raw.y) || 0));
      return [x, y];
    }
    return null;
  }

  function sanitizeGaps(list, scenario, fallbackDefault = false) {
    const sourceList = Array.isArray(list) ? list : (fallbackDefault ? scenario.defaultGaps : []);
    const out = [];
    const seen = new Set();
    for (const item of sourceList) {
      const pair = normalizeGapPair(item, scenario);
      if (!pair) continue;
      const key = `${pair[0]},${pair[1]}`;
      if (seen.has(key)) continue;
      seen.add(key);
      out.push(pair);
      if (out.length >= MAX_CANAL_GAP_TILES) break;
    }
    return out;
  }

  function defaultDraftForScenario(scenario) {
    return {
      scenarioId: scenario.id,
      gaps: scenario.defaultGaps.map((pt) => [pt[0], pt[1]]),
      traversal: "all",
      bridgeCount: scenario.defaultGaps.length,
      instanceMode: "separate",
      roles: "split",
      meeting: "same",
      transferDir: "farmer_to_courier",
      waiting: "recheck_bounded",
      fixedWaitCount: scenario.visibleFerryDelay,
      maxWait: MAX_WAIT_GUARD,
      commands: DEFAULT_COMMANDS.slice(),
      undo: []
    };
  }

  function normalizeDraft(raw, scenario) {
    const base = defaultDraftForScenario(scenario);
    if (!raw || typeof raw !== "object") return base;
    const hasExplicitGaps = Array.isArray(raw.gaps);
    const gaps = sanitizeGaps(raw.gaps, scenario, !hasExplicitGaps);
    const traversal = ["all", "index", "fixed"].includes(raw.traversal) ? raw.traversal : base.traversal;
    const rawCount = Number(raw.bridgeCount);
    const bridgeCount = Number.isFinite(rawCount)
      ? Math.max(0, Math.min(MAX_FIXED_BRIDGE, Math.trunc(rawCount)))
      : base.bridgeCount;
    const instanceMode = ["separate", "alias"].includes(raw.instanceMode) ? raw.instanceMode : base.instanceMode;
    const roles = ["split", "courier_harvest", "farmer_ferry"].includes(raw.roles) ? raw.roles : base.roles;
    const meeting = ["same", "apart"].includes(raw.meeting) ? raw.meeting : base.meeting;
    const transferDir = ["farmer_to_courier", "courier_to_farmer"].includes(raw.transferDir)
      ? raw.transferDir
      : base.transferDir;
    const waiting = ["recheck_bounded", "recheck_unbounded", "fixed"].includes(raw.waiting)
      ? raw.waiting
      : base.waiting;
    const rawFixedWait = Number(raw.fixedWaitCount);
    const fixedWaitCount = Number.isFinite(rawFixedWait)
      ? Math.max(0, Math.min(8, Math.trunc(rawFixedWait)))
      : base.fixedWaitCount;
    const rawMaxWait = Number(raw.maxWait);
    const maxWait = Number.isFinite(rawMaxWait)
      ? Math.max(2, Math.min(12, Math.trunc(rawMaxWait)))
      : base.maxWait;
    const commands = Array.isArray(raw.commands)
      ? raw.commands.filter((id) => VALID_COMMANDS.has(id)).slice(0, MAX_PROGRAM_COMMANDS)
      : base.commands;
    const undo = Array.isArray(raw.undo) ? raw.undo.slice(-8) : [];
    return {
      scenarioId: scenario.id,
      gaps,
      traversal,
      bridgeCount,
      instanceMode,
      roles,
      meeting,
      transferDir,
      waiting,
      fixedWaitCount,
      maxWait,
      commands,
      undo
    };
  }

  function draft(p) {
    ensureProfile(p);
    const scenario = pickScenario(p);
    const key = scenarioKey(scenario);
    const existing = p.townDrafts[key];
    const clean = normalizeDraft(existing, scenario);
    p.townDrafts[key] = clone(clean);
    return clean;
  }

  function buildInitialObjects(scenario) {
    return {
      "农夫": {
        name: "农夫",
        type: "Farmer",
        kind: "Farmer",
        energy: 24,
        initialEnergy: 24,
        x: scenario.farmerStart.x,
        y: scenario.farmerStart.y,
        dir: scenario.farmerStart.dir,
        directionName: scenario.farmerStart.dir,
        cargo: 0,
        capacity: 1
      },
      "快递员": {
        name: "快递员",
        type: "Courier",
        kind: "Courier",
        energy: 24,
        initialEnergy: 24,
        x: scenario.courierStart.x,
        y: scenario.courierStart.y,
        dir: scenario.courierStart.dir,
        directionName: scenario.courierStart.dir,
        cargo: 0,
        capacity: 2
      }
    };
  }

  function buildWorldProps(scenario, builtGrid) {
    const props = clone(scenario.scenicProps);
    if (builtGrid) {
      for (const [gx, gy] of scenario.defaultGaps) {
        if (builtGrid[gy]?.[gx] === "s") {
          props.push({
            id: `${scenario.id}-bridge-${gx}-${gy}`,
            kind: "plank-bridge",
            at: { x: gx, y: gy },
            facing: "E"
          });
        }
      }
    }
    return props;
  }

  function buildMissionTown(scenario, visibleSchedule) {
    return {
      version: "2.2",
      diorama: false,
      plots: [
        {
          id: `${scenario.id}-wheat`,
          at: clone(scenario.plot),
          crop: "wheat",
          state: "growing",
          ripe: true
        }
      ],
      ferry: {
        dock: clone(scenario.ferryDock),
        schedule: visibleSchedule.slice()
      },
      inventory: {
        wheat: 0
      },
      worldLabels: clone(scenario.worldLabels),
      lighting: {
        preset: "harvest-festival"
      }
    };
  }

  function mission(base, p) {
    const scenario = pickScenario(p);
    const visibleSchedule = [scenario.estimatedPreLoopTicks + scenario.visibleFerryDelay];
    const town = buildMissionTown(scenario, visibleSchedule);
    const objects = buildInitialObjects(scenario);
    const worldProps = buildWorldProps(scenario, null);

    if (TOWN_RULES && typeof TOWN_RULES.validate === "function") {
      TOWN_RULES.validate(town, scenario.grid);
    }

    const data = {
      gaps: scenario.defaultGaps.map((pt) => [pt[0], pt[1]]),
      meeting: [scenario.meeting.x, scenario.meeting.y],
      bakery: [scenario.bakeryGoal.x, scenario.bakeryGoal.y],
      routeLegs: clone(scenario.routeLegs)
    };

    const next = {
      ...base,
      id: scenario.id,
      lesson: LESSON,
      lessonNo: base?.lessonNo || LESSON,
      levelTitle: `第 ${LESSON} 课 · ${scenario.title}`,
      goal: scenario.summary,
      phase: scenario.phase,
      variantIndex: scenario.variantIndex,
      grid: scenario.grid.slice(),
      start: [scenario.farmerStart.x, scenario.farmerStart.y],
      startDir: scenario.farmerStart.dir,
      energy: 30,
      terrain: clone(scenario.terrain),
      town,
      worldProps,
      objects,
      data,
      townMeta: {
        scenarioId: scenario.id,
        title: scenario.title,
        story: scenario.story,
        badge: scenario.badge,
        farmerStart: clone(scenario.farmerStart),
        courierStart: clone(scenario.courierStart),
        plot: clone(scenario.plot),
        meeting: clone(scenario.meeting),
        apartPlaza: scenario.apartPlaza.slice(),
        pierWait: clone(scenario.pierWait),
        ferryDock: clone(scenario.ferryDock),
        bakeryGoal: clone(scenario.bakeryGoal),
        visibleFerryDelay: scenario.visibleFerryDelay,
        visibleBridgeDelayNotice: scenario.visibleBridgeDelayNotice,
        estimatedPreLoopTicks: scenario.estimatedPreLoopTicks,
        routeLegs: clone(scenario.routeLegs),
        extraBridgeTail: scenario.extraBridgeTail.slice(),
        defaultGaps: scenario.defaultGaps.map((pt) => [pt[0], pt[1]])
      },
      courseRules: {
        multiObject: true,
        handoffMode: "same-cell",
        handoffCells: [[scenario.meeting.x, scenario.meeting.y]],
        strictTransferConservation: true
      },
      courseInputs: {
        blueprint: scenario.blueprint.slice(),
        gaps: scenario.defaultGaps.map((pt) => [pt[0], pt[1]]),
        stations: {
          plaza: [scenario.meeting.x, scenario.meeting.y],
          apart_plaza: scenario.apartPlaza.slice(),
          pier: [scenario.pierWait.x, scenario.pierWait.y],
          bakery: [scenario.bakeryGoal.x, scenario.bakeryGoal.y]
        }
      },
      hints: [
        "第 1 步先用 build_world(blueprint) 回到未铺桥的断渠起点，再用 for pos in gaps: place_bridge(pos) 按清单逐一铺木板桥，切勿写死固定座数。",
        "第 2~3 步保持 farmer = Farmer(...) 与 courier = Courier(...) 两个独立对象（切勿写成 courier = farmer 别名）；农夫收割跨桥后与快递员同站在中央广场同一格执行 farmer.transfer_to(courier, 1)。",
        "第 4 步在东港使用带次数上限的有界等待：while not ferry_docked() and waits < max_wait:，确认 ferry_docked() 为 True 再渡海送往丰收节面包坊 R。"
      ],
      early: {
        ...(base?.early || {}),
        v18: true,
        lesson: LESSON,
        revision: REVISION,
        phase: scenario.phase
      }
    };

    return next;
  }

  function formatCoords(list) {
    return `[${list.map((pt) => `[${pt[0]}, ${pt[1]}]`).join(", ")}]`;
  }

  function pythonForCommand(cmdId, scenario, d) {
    const legs = scenario.routeLegs;
    const isChallenge2 = scenario.id === "challenge-2";

    switch (cmdId) {
      case "build_world":
        return [
          "def place_bridge(pos):",
          "    place_tile(pos[0], pos[1], 's')",
          "",
          "build_world(blueprint)"
        ];
      case "place_bridges":
        if (d.traversal === "index") {
          return [
            "for i in range(len(gaps)):",
            "    place_bridge(gaps[i])"
          ];
        }
        if (d.traversal === "fixed") {
          return [
            `bridge_count = ${d.bridgeCount}`,
            "for i in range(bridge_count):",
            "    if i < len(gaps):",
            "        place_bridge(gaps[i])"
          ];
        }
        return [
          "for pos in gaps:",
          "    place_bridge(pos)"
        ];
      case "harvest_wheat": {
        const prefix = [];
        prefix.push(`farmer = Farmer('农夫', ${scenario.farmerStart.x}, ${scenario.farmerStart.y}, '${scenario.farmerStart.dir}')`);
        if (d.instanceMode === "alias") {
          prefix.push("courier = farmer  # 误区：用别名共用同一个实例");
        } else {
          prefix.push(`courier = Courier('快递员', ${scenario.courierStart.x}, ${scenario.courierStart.y}, '${scenario.courierStart.dir}')`);
        }
        for (let i = 0; i < legs.stepsBeforePlot; i += 1) {
          prefix.push("farmer.move()");
        }
        if (d.roles === "courier_harvest") {
          prefix.push("courier.harvest()  # 误区：派快递员去田里收麦");
        } else {
          prefix.push("farmer.harvest()");
        }
        return prefix;
      }
      case "cross_to_plaza": {
        const lines = [];
        if (isChallenge2) {
          lines.push(`for _ in range(${legs.stepsToTurnCorner}):`);
          lines.push("    farmer.move()");
          lines.push("farmer.turn_right()");
          lines.push(`for _ in range(${legs.stepsSouth}):`);
          lines.push("    farmer.move()");
          lines.push("farmer.turn_left()");
          lines.push(`for _ in range(${legs.stepsAfterCorner}):`);
          lines.push("    farmer.move()");
        } else {
          lines.push(`for _ in range(${legs.stepsToPlaza}):`);
          lines.push("    farmer.move()");
        }
        return lines;
      }
      case "courier_meet":
        return [
          d.meeting === "same"
            ? "courier.enter_plaza(True)"
            : "courier.enter_plaza(False)"
        ];
      case "handoff_wheat":
        return [
          d.transferDir === "courier_to_farmer"
            ? "courier.transfer_to(farmer, 1)"
            : "farmer.transfer_to(courier, 1)"
        ];
      case "courier_to_pier":
        return ["courier.move_to_pier()"];
      case "wait_ferry":
        if (d.waiting === "fixed") {
          return [
            `for _ in range(${d.fixedWaitCount}):`,
            "    courier.wait()"
          ];
        }
        if (d.waiting === "recheck_unbounded") {
          return [
            "while not ferry_docked():",
            "    courier.wait()"
          ];
        }
        return [
          "waits = 0",
          "while not ferry_docked() and waits < max_wait:",
          "    courier.wait()",
          "    waits = waits + 1"
        ];
      case "deliver_festival": {
        const sender = d.roles === "farmer_ferry" ? "farmer" : "courier";
        if (d.waiting === "recheck_bounded") {
          return [
            "if ferry_docked():",
            `    ${sender}.deliver_festival(bakery)`,
            "    finish_mission()"
          ];
        }
        return [
          `${sender}.deliver_festival(bakery)`,
          "finish_mission()"
        ];
      }
      default:
        return [];
    }
  }

  function source(m, d) {
    const scenario = pickScenarioFromMission(m);
    const clean = normalizeDraft(d, scenario);
    const blueprint = m?.courseInputs?.blueprint || scenario.blueprint;
    const lines = [
      `# 第 32 课 · ${scenario.title}`,
      `blueprint = ${JSON.stringify(blueprint)}`,
      `gaps = ${formatCoords(clean.gaps)}`,
      `bakery = [${scenario.bakeryGoal.x}, ${scenario.bakeryGoal.y}]`,
      `max_wait = ${clean.maxWait}`,
      ""
    ];
    for (const cmdId of clean.commands) {
      const snippet = pythonForCommand(cmdId, scenario, clean);
      for (const line of snippet) {
        lines.push(line);
      }
    }
    return lines.join("\n");
  }

  function pickScenarioFromMission(m) {
    const id = m?.townMeta?.scenarioId || m?.id;
    if (id === SCENARIO_CHALLENGE_0.id) return SCENARIO_CHALLENGE_0;
    if (id === SCENARIO_CHALLENGE_1.id) return SCENARIO_CHALLENGE_1;
    if (id === SCENARIO_CHALLENGE_2.id) return SCENARIO_CHALLENGE_2;
    return SCENARIO_GUIDED;
  }

  async function executeRuntime(m, rawSource, runtimeOptions = {}, baseSk = root.Sk) {
    if (!RUNTIME) {
      throw new Error("CodeQuestPythonRuntime 尚未加载，无法执行第 32 课仿真。");
    }
    const lessonSk = createLessonSk(baseSk, m.courseInputs?.stations);
    const bakeryGoal = [
      m?.townMeta?.bakeryGoal?.x ?? m?.data?.bakery?.[0] ?? 12,
      m?.townMeta?.bakeryGoal?.y ?? m?.data?.bakery?.[1] ?? 4
    ];
    const rt = RUNTIME.create({
      world: {
        grid: clone(m.grid),
        start: clone(m.start),
        startDir: m.startDir,
        energy: m.energy || 30
      },
      terrain: clone(m.terrain),
      town: clone(m.town),
      objects: clone(m.objects),
      initialEnergy: 30,
      multiObject: true,
      courseRules: clone(m.courseRules),
      courseInputs: clone(m.courseInputs),
      languageFeatures: ["functions", "for-loops", "if-else"],
      allowedFunctions: [
        "build_world",
        "place_tile",
        "place_bridge",
        "Villager",
        "Farmer",
        "Courier",
        "plant",
        "is_ripe",
        "harvest",
        "ferry_docked",
        "visit_station",
        "deliver_task",
        "finish_mission",
        "enter_plaza",
        "transfer_to",
        "move_to_pier",
        "deliver_festival",
        "move",
        "turn_left",
        "turn_right",
        "wait",
        "range",
        "len"
      ],
      allowedVariables: [
        "blueprint",
        "gaps",
        "bakery",
        "max_wait",
        "bridge_count",
        "farmer",
        "courier",
        "pos",
        "i",
        "_",
        "waits"
      ],
      apiCallLimit: runtimeOptions.apiCallLimit || 120,
      execLimit: runtimeOptions.execLimit || 900,
      maxTicks: runtimeOptions.maxTicks || 120,
      Sk: lessonSk
    });

    try {
      const compiled = await rt.compile(rawSource);
      const events = Array.isArray(compiled?.events) ? compiled.events : [];
      const finalState = compiled?.finalState || null;
      const finalGrid = finalState?.worldBuild?.grid || m.grid;
      const finalTown = finalState?.town || m.town;
      const finalObjects = finalState?.objects || m.objects;
      const deliveredToBakery = Boolean(
        (finalState?.deliveries || []).some(
          (item) =>
            item?.task === "harvest-festival" &&
            item?.destination?.[0] === bakeryGoal[0] &&
            item?.destination?.[1] === bakeryGoal[1]
        )
      );
      const worldSuccess = Boolean(
        finalGrid?.[bakeryGoal[1]]?.[bakeryGoal[0]] === "R" &&
        deliveredToBakery &&
        finalState?.dataComplete === true
      );
      return {
        ok: true,
        completed: true,
        worldSuccess,
        failure: null,
        failureKind: null,
        apiCalls: events.length,
        events,
        finalState,
        finalGrid,
        finalTown,
        finalObjects
      };
    } catch (err) {
      const events = Array.isArray(err?.partialEvents) ? err.partialEvents : [];
      const finalState = err?.partialState || null;
      const finalGrid = finalState?.worldBuild?.grid || m.grid;
      const finalTown = finalState?.town || m.town;
      const finalObjects = finalState?.objects || m.objects;
      const failure = RUNTIME.friendlyErrorMessage
        ? RUNTIME.friendlyErrorMessage(err)
        : String(err?.message || err || "运行失败");
      return {
        ok: false,
        completed: false,
        worldSuccess: false,
        failure,
        failureKind: err?.failureKind || "runtime-error",
        apiCalls: events.length,
        events,
        finalState,
        finalGrid,
        finalTown,
        finalObjects
      };
    }
  }

  function findPreLoopTick(events) {
    for (let i = events.length - 1; i >= 0; i -= 1) {
      const ev = events[i];
      const actor = typeof ev.object === "object" ? ev.object?.name : (ev.object || ev.objectName);
      const action = typeof ev.object === "object" ? ev.object?.action : (ev.action || ev.actionName);
      const t = ev.state?.ticks ?? ev.tick;
      if (ev.type === "object-action" && actor === "快递员" && action === "move_to_pier") {
        return Number(t) || 0;
      }
      if (ev.type === "station-visit" && (ev.station === "pier" || ev.stationVisit?.station === "pier")) {
        return Number(t) || 0;
      }
    }
    return null;
  }

  function evaluatePrimaryExecution(res, scenario, cleanDraft) {
    const events = res?.events || [];
    const finalObjects = res?.finalObjects || {};
    const farmerObj = finalObjects["农夫"] || null;
    const courierObj = finalObjects["快递员"] || null;
    const capabilityErrors = events.filter(
      (ev) => ev.type === "action-fail" && (ev.failureKind === "object-capability" || /不具备 .* 能力/.test(ev.message || ""))
    );
    const transferEvent = events.find((ev) => {
      if (ev.type !== "transfer" && ev.type !== "object-transfer") return false;
      const from = ev.transfer?.from || ev.from;
      const to = ev.transfer?.to || ev.to;
      return from === "农夫" && to === "快递员";
    });
    const farmerHarvested = Boolean(
      events.some((ev) => ev.type === "town-harvest") &&
      events.some(
        (ev) =>
          ev.type === "object-action" &&
          (typeof ev.object === "object" ? ev.object?.name : ev.object) === "农夫" &&
          ["collect", "harvest"].includes(typeof ev.object === "object" ? ev.object?.action : ev.action)
      )
    );
    const courierDelivered = events.some(
      (ev) =>
        ev.type === "object-action" &&
        (typeof ev.object === "object" ? ev.object?.name : ev.object) === "快递员" &&
        (typeof ev.object === "object" ? ev.object?.action : ev.action) === "deliver_festival"
    );
    const builtBridges = [];
    for (const [gx, gy] of scenario.defaultGaps) {
      if (res?.finalGrid?.[gy]?.[gx] === "s") {
        builtBridges.push([gx, gy]);
      }
    }
    const bridgeCountMatches = builtBridges.length === scenario.defaultGaps.length;

    const transferFarmerState = transferEvent?.state?.objects?.["农夫"];
    const transferCourierState = transferEvent?.state?.objects?.["快递员"];
    const handoffSameCell = Boolean(
      transferFarmerState &&
      transferCourierState &&
      Number(transferFarmerState.x) === scenario.meeting.x &&
      Number(transferFarmerState.y) === scenario.meeting.y &&
      Number(transferCourierState.x) === scenario.meeting.x &&
      Number(transferCourierState.y) === scenario.meeting.y
    );

    const plotAfter = res?.finalTown?.plots?.[0];
    const wheatConserved = Boolean(
      farmerHarvested &&
      plotAfter?.state === "harvested" &&
      farmerObj &&
      courierObj &&
      farmerObj.cargo === 0 &&
      courierObj.cargo === 1 &&
      (res?.finalTown?.inventory?.wheat || 0) >= 1 &&
      transferEvent
    );

    const distinctObjects = Boolean(
      farmerObj &&
      courierObj &&
      (farmerObj.type === "Farmer" || farmerObj.kind === "farmer") &&
      (courierObj.type === "Courier" || courierObj.kind === "courier") &&
      cleanDraft.instanceMode === "separate"
    );

    return {
      events,
      finalObjects,
      farmerObj,
      courierObj,
      capabilityErrors,
      transferEvent,
      farmerHarvested,
      courierDelivered,
      builtBridges,
      bridgeCountMatches,
      handoffSameCell,
      wheatConserved,
      distinctObjects,
      preLoopTick: findPreLoopTick(events)
    };
  }

  async function runHiddenBridgeProbe(m, scenario, cleanDraft, baseSk) {
    if (!cleanDraft.commands.includes("build_world") || !cleanDraft.commands.includes("place_bridges")) {
      return {
        passed: false,
        reason: "未同时使用 build_world(blueprint) 与清单铺桥逻辑。"
      };
    }

    // Widen canal by +1 gap to verify traversal reads dynamic gaps instead of fixed bridge count
    const width = scenario.grid[0].length;
    const tail = scenario.extraBridgeTail;
    if (!tail || tail[0] >= width - 1) {
      return { passed: cleanDraft.traversal !== "fixed", reason: "" };
    }

    const probeScenario = clone(scenario);
    const rowChars = probeScenario.grid[tail[1]].split("");
    rowChars[tail[0]] = "~";
    probeScenario.grid[tail[1]] = rowChars.join("");
    probeScenario.blueprint = probeScenario.grid.slice();

    const probeGaps = cleanDraft.gaps.map((pt) => [pt[0], pt[1]]);
    probeGaps.push([tail[0], tail[1]]);

    const probeMission = clone(m);
    probeMission.grid = probeScenario.grid.slice();
    probeMission.courseInputs = {
      ...probeMission.courseInputs,
      blueprint: probeScenario.blueprint.slice(),
      gaps: probeGaps
    };

    const probeDraft = {
      ...cleanDraft,
      gaps: probeGaps
    };
    const probeSource = source(probeMission, probeDraft);
    const probeRes = await executeRuntime(probeMission, probeSource, { apiCallLimit: 120, execLimit: 900 }, baseSk);

    const allBuilt = probeGaps.every(([gx, gy]) => probeRes?.finalGrid?.[gy]?.[gx] === "s");
    if (!probeRes?.ok || !allBuilt) {
      const detail = cleanDraft.traversal === "fixed"
        ? `固定铺 ${cleanDraft.bridgeCount} 座桥在隐藏“缺口加长 1 格”测试中坠渠：缺口清单多出 1 格却未铺满。`
        : (probeRes?.failure || "隐藏扩渠探测未能用 gaps 动态补齐新增缺口。");
      return {
        passed: false,
        reason: detail,
        probeResult: probeRes
      };
    }

    return {
      passed: true,
      reason: "通过隐藏扩渠 (+1 缺口) 探测：按 gaps 清单动态铺齐全部木板桥。",
      probeResult: probeRes
    };
  }

  async function runHiddenFerryProbes(m, scenario, cleanDraft, preLoopTick, baseSk) {
    if (preLoopTick == null) {
      return {
        passed: false,
        fixtures: [],
        reason: "快递员未能抵达东港渡口，无法开展时刻表隐藏实测。"
      };
    }

    const fixtures = [];
    for (const delay of HIDDEN_FERRY_DELAYS) {
      const probeMission = clone(m);
      probeMission.town = buildMissionTown(scenario, [preLoopTick + delay]);
      const probeSource = source(probeMission, cleanDraft);
      const res = await executeRuntime(probeMission, probeSource, { apiCallLimit: 120, execLimit: 900 }, baseSk);
      const delivered = Boolean(
        res?.ok &&
        res?.worldSuccess &&
        (res?.events || []).some(
          (ev) =>
            ev.type === "object-action" &&
            (typeof ev.object === "object" ? ev.object?.name : ev.object) === "快递员" &&
            (typeof ev.object === "object" ? ev.object?.action : ev.action) === "deliver_festival"
        )
      );
      fixtures.push({
        label: `delay=${delay}`,
        scheduleTick: preLoopTick + delay,
        passed: delivered,
        failure: res?.failure || null,
        ticks: res?.finalState?.ticks ?? null
      });
    }

    // Empty schedule [] probe: must NOT crash into apiCallLimit / infinite loop and must NOT falsely deliver
    const emptyMission = clone(m);
    emptyMission.town = buildMissionTown(scenario, []);
    const emptySource = source(emptyMission, cleanDraft);
    const emptyRes = await executeRuntime(emptyMission, emptySource, { apiCallLimit: 120, execLimit: 900 }, baseSk);
    const emptySafeStopped = Boolean(
      emptyRes?.completed &&
      !emptyRes?.worldSuccess &&
      !(emptyRes?.events || []).some(
        (ev) => (typeof ev.object === "object" ? ev.object?.action : ev.action) === "deliver_festival"
      ) &&
      (emptyRes?.apiCalls || 0) <= 120 &&
      !String(emptyRes?.failure || "").includes("安全上限") &&
      !String(emptyRes?.failure || "").includes("执行次数")
    );
    fixtures.push({
      label: "schedule=[]",
      scheduleTick: null,
      passed: emptySafeStopped,
      failure: emptyRes?.failure || null,
      apiCalls: emptyRes?.apiCalls || 0
    });

    const allFixturesOk = fixtures.every((f) => f.passed);
    let reason = "已通过 [0, 1, 3] 延误与 [] 空船期安全停止全部 4 组隐藏时刻表实测。";
    if (!allFixturesOk) {
      const firstFail = fixtures.find((f) => !f.passed);
      if (firstFail?.label === "schedule=[]") {
        reason = "空船期 schedule=[] 测试未安全停机：while not ferry_docked() 缺少上限保护，触发安全上限或错误登船。";
      } else {
        reason = `隐藏时刻表 ${firstFail?.label} 未送达：${firstFail?.failure || "固定等待次数无法适配变化船期。"}`;
      }
    }

    return {
      passed: allFixturesOk,
      fixtures,
      reason
    };
  }

  async function compile(m, d, Sk = root.Sk) {
    const scenario = pickScenarioFromMission(m);
    const clean = normalizeDraft(d, scenario);
    const src = source(m, clean);

    // Ensure visible blueprint starts cleanly unbridged on every run
    const primaryRes = await executeRuntime(m, src, { apiCallLimit: 120, execLimit: 900 }, Sk);
    const primaryAudit = evaluatePrimaryExecution(primaryRes, scenario, clean);

    const bridgeProbe = await runHiddenBridgeProbe(m, scenario, clean, Sk);
    const ferryProbe = await runHiddenFerryProbes(m, scenario, clean, primaryAudit.preLoopTick, Sk);

    const builtGrid = primaryRes?.finalGrid || scenario.grid;
    const builtProps = buildWorldProps(scenario, builtGrid);

    return {
      ...primaryRes,
      source: src,
      scenarioId: scenario.id,
      draftSnapshot: clone(clean),
      builtWorldProps: builtProps,
      primaryAudit,
      bridgeProbe,
      ferryProbe,
      lesson32Meta: {
        visiblePreLoopTick: primaryAudit.preLoopTick,
        expectedSchedule: m.town?.ferry?.schedule || []
      }
    };
  }

  function assess(m, d, execution, assisted) {
    const scenario = pickScenarioFromMission(m);
    const clean = normalizeDraft(d, scenario);
    const audit = execution?.primaryAudit || evaluatePrimaryExecution(execution, scenario, clean);
    const bridgeProbe = execution?.bridgeProbe || { passed: false, reason: "缺少桥梁动态验证结果。" };
    const ferryProbe = execution?.ferryProbe || { passed: false, reason: "缺少渡船时刻表验证结果。", fixtures: [] };

    const module1Passed = Boolean(
      execution?.ok &&
      audit.bridgeCountMatches &&
      bridgeProbe.passed
    );

    const module2Passed = Boolean(
      execution?.ok &&
      audit.distinctObjects &&
      audit.capabilityErrors.length === 0 &&
      audit.farmerHarvested &&
      audit.courierDelivered &&
      clean.roles === "split"
    );

    const module3Passed = Boolean(
      execution?.ok &&
      audit.handoffSameCell &&
      audit.wheatConserved &&
      clean.meeting === "same" &&
      clean.transferDir === "farmer_to_courier"
    );

    const module4Passed = Boolean(
      execution?.ok &&
      execution?.worldSuccess &&
      audit.courierDelivered &&
      ferryProbe.passed
    );

    const modules = [
      {
        id: "bridgeByData",
        title: "1. 数据清单动态建桥",
        passed: module1Passed,
        detail: module1Passed
          ? `已按 ${clean.gaps.length} 处 gaps 动态铺桥并通过 +1 扩渠实测。`
          : (bridgeProbe.reason || execution?.failure || "缺口桥板数量不匹配或写死循环次数。")
      },
      {
        id: "villagerRoles",
        title: "2. 独立实例与角色边界",
        passed: module2Passed,
        detail: module2Passed
          ? "Farmer 与 Courier 保持独立状态与专职能力，无别名污染。"
          : (audit.capabilityErrors[0]?.message || (clean.instanceMode === "alias" ? "使用了 courier = farmer 别名共用实例。" : "角色分工或对象实例不完整。"))
      },
      {
        id: "colocatedHandoff",
        title: "3. 同格会合与物资守恒",
        passed: module3Passed,
        detail: module3Passed
          ? `已在 [${scenario.meeting.x}, ${scenario.meeting.y}] 同格交接 1 份小麦（农夫 1→0，快递员 0→1）。`
          : (audit.handoffSameCell ? "小麦收割或交接守恒未达成。" : "交接时双方未处于同一广场格或交接方向错误。")
      },
      {
        id: "scheduledFerry",
        title: "4. 有界循环守候时刻表",
        passed: module4Passed,
        detail: module4Passed
          ? "有上限 while not ferry_docked() 通过 [0,1,3] 与 [] 空船期测试。"
          : (ferryProbe.reason || execution?.failure || "渡船等待逻辑未能兼容多船期或缺少安全停机。")
      }
    ];

    const passedCount = modules.filter((item) => item.passed).length;
    const worldSuccess = Boolean(execution?.ok && execution?.worldSuccess);
    const conceptSuccess = passedCount === 4 && worldSuccess;
    const success = conceptSuccess && !assisted;
    const independent = conceptSuccess && !assisted;
    const trace = Array.isArray(execution?.events) ? execution.events.slice() : [];
    const fingerprint = EVIDENCE ? EVIDENCE.fingerprint(m) : m.id;
    const partialTrap = worldSuccess && passedCount < 4;

    let failure = execution?.failure || null;
    if (!conceptSuccess && !failure) {
      const firstFailed = modules.find((item) => !item.passed);
      if (partialTrap) {
        failure = `虽然表面送达面包坊 R，但 4 项模块证明只通过 ${passedCount}/4（${firstFailed?.title} 未过关，不能算过关）。`;
      } else {
        failure = firstFailed?.detail || `请补齐全部 4 项独立协作证明（当前 ${passedCount}/4）。`;
      }
    }

    return {
      id: `l32-${scenario.id}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      at: new Date().toISOString(),
      lesson: LESSON,
      contentRevision: REVISION,
      scenarioId: scenario.id,
      phase: scenario.phase,
      variantIndex: scenario.variantIndex,
      fingerprint,
      ruleVersion: CAPABILITY_RULE_VERSION,
      timestamp: Date.now(),
      worldSuccess,
      conceptSuccess,
      success,
      independent,
      assisted: Boolean(assisted),
      failureKind: execution?.failureKind || (!conceptSuccess ? "capstone-proof-incomplete" : null),
      failure,
      passedCount,
      partialTrap,
      modules,
      ferryFixtures: ferryProbe.fixtures || [],
      finalState: execution?.finalState || null,
      finalGrid: execution?.finalGrid || scenario.grid,
      finalTown: execution?.finalTown || m.town,
      finalObjects: execution?.finalObjects || m.objects,
      builtWorldProps: execution?.builtWorldProps || buildWorldProps(scenario, execution?.finalGrid || scenario.grid),
      events: trace,
      trace,
      source: execution?.source || ""
    };
  }

  function record(p, attempt) {
    ensureProfile(p);
    p.contentRevision = REVISION;
    const nowIso = new Date().toISOString();

    const cleanAttempt = {
      ...attempt,
      id: attempt.id || `l32-${Date.now()}`,
      at: attempt.at || nowIso,
      trace: Array.isArray(attempt.trace) ? attempt.trace : []
    };
    p.attempts.push(cleanAttempt);
    if (p.attempts.length > 24) {
      p.attempts = p.attempts.slice(-24);
    }

    const oldExposure = p.semanticExposures?.[cleanAttempt.fingerprint] || {};
    if (cleanAttempt.assisted) {
      p.semanticExposures[cleanAttempt.fingerprint] = {
        ...oldExposure,
        hintLevel: Math.max(oldExposure.hintLevel || 0, p.hintLevel || 3),
        assisted: true,
        firstAssistedAt: oldExposure.firstAssistedAt || cleanAttempt.at
      };
      p.assisted = true;
    }

    const exposureNow = p.semanticExposures?.[cleanAttempt.fingerprint];
    const exposedBefore = Boolean(
      exposureNow?.assisted &&
      (!exposureNow.firstAssistedAt || exposureNow.firstAssistedAt <= cleanAttempt.at)
    );
    const isIndependentClean = Boolean(cleanAttempt.conceptSuccess && !cleanAttempt.assisted && !exposedBefore);

    if (isIndependentClean) {
      if (cleanAttempt.phase === "guided") {
        p.guidedEvidence = {
          contentRevision: REVISION,
          fingerprint: cleanAttempt.fingerprint,
          ruleVersion: cleanAttempt.ruleVersion,
          at: cleanAttempt.at,
          success: true,
          independent: true,
          passedCount: cleanAttempt.passedCount
        };
      } else if (cleanAttempt.phase === "challenge") {
        p.transferEvidence[cleanAttempt.scenarioId] = {
          contentRevision: REVISION,
          fingerprint: cleanAttempt.fingerprint,
          ruleVersion: cleanAttempt.ruleVersion,
          scenarioId: cleanAttempt.scenarioId,
          phase: "challenge",
          at: cleanAttempt.at,
          independent: true,
          assisted: false,
          success: true,
          passedCount: cleanAttempt.passedCount
        };
      }
    }

    const gate = EVIDENCE
      ? EVIDENCE.stateGate(p, REVISION)
      : { guided: Boolean(p.guidedEvidence?.success), transfer: false, mastered: false };
    p.guidedComplete = Boolean(gate.guided);
    p.guided = Boolean(gate.guided);
    p.mastered = Boolean(gate.mastered);
    return p;
  }

  function reconcile(p) {
    ensureProfile(p);
    const hasLegacyRevision = Boolean(
      p.contentRevision &&
      p.contentRevision !== REVISION &&
      (ARCHIVE_REVISIONS.includes(p.contentRevision) || String(p.contentRevision).startsWith("1.8-"))
    );

    if (hasLegacyRevision) {
      p.archivedRevisions[p.contentRevision] = {
        contentRevision: p.contentRevision,
        archivedAt: Date.now(),
        guidedEvidence: p.guidedEvidence ? clone(p.guidedEvidence) : null,
        transferEvidence: clone(p.transferEvidence || {}),
        attempts: clone(p.attempts || []),
        mastered: Boolean(p.mastered)
      };
      p.guidedEvidence = null;
      p.transferEvidence = {};
      p.semanticExposures = {};
      p.guidedComplete = false;
      p.guided = false;
      p.mastered = false;
      p.attempts = [];
    }

    p.contentRevision = REVISION;
    if (EVIDENCE && typeof EVIDENCE.stateGate === "function") {
      const gate = EVIDENCE.stateGate(p, REVISION);
      p.guidedComplete = Boolean(gate.guided);
      p.guided = Boolean(gate.guided);
      p.mastered = Boolean(gate.mastered);
    }
    return p;
  }

  function edit(p, input) {
    ensureProfile(p);
    const scenario = pickScenario(p);
    const d = draft(p);
    const prevSnapshot = clone(d);

    const recordUndo = () => {
      d.undo = [...(d.undo || []).slice(-7), prevSnapshot];
    };
    const commit = () => {
      const nextDraft = normalizeDraft(d, scenario);
      p.townDrafts[scenarioKey(scenario)] = nextDraft;
      return clone(nextDraft);
    };

    if (!input || typeof input !== "object") return d;

    if (input.action === "undo") {
      const previous = Array.isArray(d.undo) && d.undo.length > 0 ? d.undo.pop() : null;
      if (previous) {
        p.townDrafts[scenarioKey(scenario)] = normalizeDraft({ ...previous, undo: d.undo }, scenario);
      }
      return clone(p.townDrafts[scenarioKey(scenario)]);
    }

    if (input.action === "phase" && (input.phase === "guided" || input.phase === "challenge")) {
      p.phase = input.phase;
      return draft(p);
    }

    if (input.action === "challenge-variant") {
      const idx = Number(input.index);
      if (Number.isFinite(idx)) {
        const clamped = Math.max(0, Math.min(CHALLENGE_SCENARIOS.length - 1, Math.trunc(idx)));
        p.phase = "challenge";
        p.variant = clamped;
        p.challengeVariant = clamped;
      }
      return draft(p);
    }

    if (input.action === "reset-draft" || input.action === "clear") {
      recordUndo();
      if (input.action === "clear") {
        d.commands = [];
        return commit();
      }
      const fresh = defaultDraftForScenario(scenario);
      fresh.undo = d.undo;
      p.townDrafts[scenarioKey(scenario)] = fresh;
      return clone(fresh);
    }

    if (input.action === "add" && VALID_COMMANDS.has(input.id)) {
      recordUndo();
      if (d.commands.length < MAX_PROGRAM_COMMANDS) {
        d.commands.push(input.id);
      }
      return commit();
    }

    if (input.action === "remove" && Number.isFinite(Number(input.index))) {
      recordUndo();
      const idx = Math.trunc(Number(input.index));
      d.commands.splice(idx, 1);
      return commit();
    }

    if (input.action === "move" && Number.isFinite(Number(input.index)) && Number.isFinite(Number(input.delta))) {
      const idx = Math.trunc(Number(input.index));
      const nextIdx = idx + Math.trunc(Number(input.delta));
      if (idx >= 0 && idx < d.commands.length && nextIdx >= 0 && nextIdx < d.commands.length) {
        recordUndo();
        const [item] = d.commands.splice(idx, 1);
        d.commands.splice(nextIdx, 0, item);
      }
      return commit();
    }

    if (input.action === "select" && Number.isFinite(Number(input.index))) {
      p.selectedIndex = Math.trunc(Number(input.index));
      return commit();
    }

    if (input.action === "gap-add") {
      recordUndo();
      const width = scenario.grid[0].length;
      const height = scenario.grid.length;
      const x = Number.isFinite(Number(input.x)) ? Math.trunc(Number(input.x)) : scenario.defaultGaps[0][0];
      const y = Number.isFinite(Number(input.y)) ? Math.trunc(Number(input.y)) : scenario.defaultGaps[0][1];
      const clamped = [
        Math.max(1, Math.min(width - 2, x)),
        Math.max(1, Math.min(height - 2, y))
      ];
      d.gaps = sanitizeGaps([...d.gaps, clamped], scenario, false);
      return commit();
    }

    if (input.action === "gap-remove" && Number.isFinite(Number(input.index))) {
      recordUndo();
      const idx = Math.trunc(Number(input.index));
      if (idx >= 0 && idx < d.gaps.length) {
        d.gaps.splice(idx, 1);
      }
      return commit();
    }

    if (input.action === "gap-clear") {
      recordUndo();
      d.gaps = [];
      return commit();
    }

    if (input.action === "gap-reset") {
      recordUndo();
      d.gaps = scenario.defaultGaps.map((pt) => [pt[0], pt[1]]);
      return commit();
    }

    if (input.action === "gap-left" && Number.isFinite(Number(input.index))) {
      const idx = Math.trunc(Number(input.index));
      if (idx > 0 && idx < d.gaps.length) {
        recordUndo();
        const item = d.gaps[idx];
        d.gaps[idx] = d.gaps[idx - 1];
        d.gaps[idx - 1] = item;
      }
      return commit();
    }

    if (input.action === "gap-right" && Number.isFinite(Number(input.index))) {
      const idx = Math.trunc(Number(input.index));
      if (idx >= 0 && idx < d.gaps.length - 1) {
        recordUndo();
        const item = d.gaps[idx];
        d.gaps[idx] = d.gaps[idx + 1];
        d.gaps[idx + 1] = item;
      }
      return commit();
    }

    if (input.action === "field" && input.field) {
      recordUndo();
      if (input.field === "traversal" && ["all", "index", "fixed"].includes(input.value)) {
        d.traversal = input.value;
      } else if (input.field === "bridgeCount") {
        const val = Math.trunc(Number(input.value));
        if (Number.isFinite(val)) {
          d.bridgeCount = Math.max(0, Math.min(MAX_FIXED_BRIDGE, val));
        }
      } else if (input.field === "instanceMode" && ["separate", "alias"].includes(input.value)) {
        d.instanceMode = input.value;
      } else if (input.field === "roles" && ["split", "courier_harvest", "farmer_ferry"].includes(input.value)) {
        d.roles = input.value;
      } else if (input.field === "meeting" && ["same", "apart"].includes(input.value)) {
        d.meeting = input.value;
      } else if (input.field === "transferDir" && ["farmer_to_courier", "courier_to_farmer"].includes(input.value)) {
        d.transferDir = input.value;
      } else if (input.field === "waiting" && ["recheck_bounded", "recheck_unbounded", "fixed"].includes(input.value)) {
        d.waiting = input.value;
      } else if (input.field === "fixedWaitCount") {
        const val = Math.trunc(Number(input.value));
        if (Number.isFinite(val)) {
          d.fixedWaitCount = Math.max(0, Math.min(8, val));
        }
      } else if (input.field === "maxWait") {
        const val = Math.trunc(Number(input.value));
        if (Number.isFinite(val)) {
          d.maxWait = Math.max(2, Math.min(12, val));
        }
      }
      return commit();
    }

    return commit();
  }

  function feedback(m, p, attempt) {
    if (!attempt) {
      return {
        tone: "info",
        title: "准备开启丰收节四模块联动",
        detail: "逐项确认清单铺桥、农夫与快递员独立分工、同格广场交接与有上限候船逻辑。"
      };
    }
    if (attempt.conceptSuccess && attempt.assisted) {
      return {
        tone: "warn",
        title: "本轮通过，但包含系统提示辅助",
        detail: "要获得独立概念证据并解锁过关，请在不打开完整答案的情况下再独立运行一遍。"
      };
    }
    if (attempt.conceptSuccess) {
      return {
        tone: "success",
        title: `丰收节 4/4 模块全部通过`,
        detail: attempt.phase === "guided"
          ? "示例关已独立过关！接下来请切到「独立挑战」通过任意一关变形群岛。"
          : "挑战关已取得独立迁移证据，第 32 课阶段 4 综合圆满达标！"
      };
    }
    const passed = attempt.passedCount || 0;
    return {
      tone: "error",
      title: `尚差一环：模块证明 ${passed}/4`,
      detail: attempt.failure || "仍有模块证明未通过，请查看上方四联仪表盘定位具体故障。"
    };
  }

  function reference(m, p) {
    const scenario = pickScenario(p);
    const refDraft = defaultDraftForScenario(scenario);
    if (p && p.townDrafts) {
      p.townDrafts[scenarioKey(scenario)] = clone(refDraft);
    }
    return refDraft;
  }

  function describeProgram(m, p) {
    const scenario = pickScenarioFromMission(m);
    const d = draft(p);
    const rows = d.commands.map((id, idx) => {
      const def = COMMAND_DEFS[id];
      return {
        index: idx,
        id,
        label: def?.label || id,
        detail: def?.detail || "",
        role: def?.role || "data"
      };
    });
    return {
      scenario,
      draft: d,
      rows,
      code: source(m, d)
    };
  }

  function render(m, p, context) {
    const ui = root.CodeQuestTownLesson32UI;
    if (!ui || typeof ui.render !== "function") {
      return "<div class=\"early-panel\"><p>第 32 课界面尚未加载。</p></div>";
    }
    return ui.render(m, p, {
      ...context,
      lessonInfo: adapter,
      programInfo: describeProgram(m, p),
      commands: COMMAND_DEFS,
      challenges: CHALLENGE_SCENARIOS
    });
  }

  function builder(m, p, context) {
    const ui = root.CodeQuestTownLesson32UI;
    if (!ui || typeof ui.builder !== "function") {
      return {
        palette: "",
        list: "",
        definition: "",
        hideFunctionTab: true,
        functionTabLabel: "",
        count: 0,
        replacing: false,
        undo: false,
        feedback: null
      };
    }
    return ui.builder(m, p, {
      ...context,
      lessonInfo: adapter,
      programInfo: describeProgram(m, p),
      commands: COMMAND_DEFS,
      challenges: CHALLENGE_SCENARIOS
    });
  }

  const adapter = {
    lesson: LESSON,
    revision: REVISION,
    mission,
    draft,
    source,
    compile,
    assess,
    record,
    reconcile,
    render,
    builder,
    edit,
    feedback,
    reference
  };

  root.CodeQuestTownLesson32 = adapter;
  if (root.CodeQuestStructuredLessons) {
    if (typeof root.CodeQuestStructuredLessons.supersede === "function") {
      root.CodeQuestStructuredLessons.supersede(LESSON, adapter);
    }
    if (typeof root.CodeQuestStructuredLessons.registerVariant === "function") {
      root.CodeQuestStructuredLessons.registerVariant("2.2", LESSON, adapter);
    }
  }
})(typeof globalThis !== "undefined" ? globalThis : window);
