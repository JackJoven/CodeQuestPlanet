// 归属工单：12 · 阶段 4（规划与协作）（第 26 课 · 数据建桥：木板桥施工单 · 课程适配器）
// PRD 第 5 节对应行：| 26 | 数据建桥 | 按施工清单造桥连通新岛（沿用现有数据建桥机制，外观换成木板桥） | — | 每项数据生成一块桥板，缺项就断 | 漏项、整体偏移 |
(function (root) {
  "use strict";

  const LESSON_NO = 26;
  const revision = "2.2-26.1";
  const DEFAULT_LIMIT = 8;
  const MAX_LIMIT = 16;
  const MAX_GAPS = 8;

  const ACTIONS = {
    build_world: { label: "载入原始蓝图", code: "build_world(blueprint)", kind: "data" },
    place_bridges: { label: "按清单铺木板桥", code: "for pos in gaps: place_bridge(pos)", kind: "logic" },
    cross_river: { label: "过桥直行到磨坊", code: "while not at_relay(): move()", kind: "motion" },
    move: { label: "前进一步", code: "move()", kind: "motion" },
    finish: { label: "磨坊验收提交", code: "finish_mission()", kind: "logic" }
  };

  const MAIN_ALLOWED = Object.keys(ACTIONS);

  const TRAVERSAL_MODES = [
    { value: "all", label: "for pos in gaps:（遍历当前全部缺口）" },
    { value: "index", label: "for i in range(len(gaps)):（按当前长度索引）" },
    { value: "fixed", label: "for i in range(bridge_count):（写死固定块数）" }
  ];

  const OFFSET_MODES = [
    { value: "0", label: "pos（+0 精准对准缺口）" },
    { value: "1", label: "pos + 1（整体偏移 +1 格）" }
  ];

  const BRIDGE_COUNTS = [
    { value: "1", label: "固定 1 块（range(1)）" },
    { value: "2", label: "固定 2 块（range(2)）" },
    { value: "3", label: "固定 3 块（range(3)）" },
    { value: "4", label: "固定 4 块（range(4)）" },
    { value: "5", label: "固定 5 块（range(5)）" }
  ];

  const ALLOWED_FUNCTIONS = new Set([
    "build_world",
    "place_tile",
    "move",
    "turn_left",
    "turn_right",
    "collect",
    "at_relay",
    "finish_mission",
    "range",
    "len",
    "report"
  ]);

  const LANGUAGE_FEATURES = ["functions", "for-loops", "if-else"];

  const E = () => root.CodeQuestEvidence;
  const copy = (value) => (E() ? E().clone(value) : JSON.parse(JSON.stringify(value)));
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const coordKey = (pt) => `${Number(pt.x)},${Number(pt.y)}`;

  function py(value) {
    return JSON.stringify(value)
      .replace(/\btrue\b/g, "True")
      .replace(/\bfalse\b/g, "False")
      .replace(/\bnull\b/g, "None");
  }

  function buildIslandGrid({ width, height, riverCols = [], riverRows = [], roads = [], start, supplyAt, millAt }) {
    const colSet = new Set(riverCols);
    const rowSet = new Set(riverRows);
    const roadSet = new Set(roads.map(([x, y]) => `${x},${y}`));
    const startKey = coordKey(start);
    const supplyKey = coordKey(supplyAt);
    const millKey = coordKey(millAt);
    const rows = [];
    for (let y = 0; y < height; y += 1) {
      let row = "";
      for (let x = 0; x < width; x += 1) {
        const key = `${x},${y}`;
        if (key === startKey) row += "S";
        else if (key === millKey) row += "R";
        else if (key === supplyKey) row += "B";
        else if (colSet.has(x) || rowSet.has(y)) row += "~";
        else if (roadSet.has(key)) row += "s";
        else row += "g";
      }
      rows.push(row);
    }
    return rows;
  }

  function buildIslandTerrain(grid, hillCoords = []) {
    const heights = {};
    for (const [x, y] of hillCoords) {
      const ch = grid[y]?.[x];
      if (ch === "g") heights[`${x},${y}`] = 1;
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

  function buildExpectedGrid(baseGrid, gaps) {
    const rows = baseGrid.map((row) => [...row]);
    for (const pos of gaps || []) {
      if (rows[pos.y]?.[pos.x] !== undefined) {
        rows[pos.y][pos.x] = "s";
      }
    }
    return rows.map((row) => row.join(""));
  }

  function makeScenario(spec) {
    const baseGrid = buildIslandGrid(spec.gridSpec);
    const terrain = buildIslandTerrain(baseGrid, spec.hillCoords);
    const expectedGrid = buildExpectedGrid(baseGrid, spec.gaps);

    const extSpec = spec.extendedSpec;
    const extendedBaseGrid = buildIslandGrid(extSpec.gridSpec);
    const extendedTerrain = buildIslandTerrain(extendedBaseGrid, extSpec.hillCoords || []);
    const extendedExpectedGrid = buildExpectedGrid(extendedBaseGrid, extSpec.gaps);

    const sceneryProps = [
      ...spec.canals.map((c) => ({ kind: "canal", at: copy(c.at), flowDir: c.flowDir, flowing: true })),
      ...spec.landmarks.map((lm) => ({ ...copy(lm), facing: "E" })),
      ...spec.trees.map(([x, y]) => ({ kind: "pines", at: { x, y }, facing: "E" }))
    ];

    return {
      key: spec.key,
      phase: spec.phase,
      variant: spec.variant,
      title: "数据建桥 · 木板桥施工单",
      variantTitle: spec.variantTitle,
      goal: spec.goal,
      width: spec.gridSpec.width,
      height: spec.gridSpec.height,
      baseGrid,
      expectedGrid,
      terrain,
      start: copy(spec.gridSpec.start),
      startDir: spec.startDir,
      supplyAt: copy(spec.gridSpec.supplyAt),
      millAt: copy(spec.gridSpec.millAt),
      gaps: copy(spec.gaps),
      bridgeAxis: spec.bridgeAxis,
      riverDesc: spec.riverDesc,
      canals: copy(spec.canals),
      landmarks: copy(spec.landmarks),
      trees: copy(spec.trees),
      sceneryProps,
      worldLabels: copy(spec.worldLabels),
      energy: 48,
      limit: DEFAULT_LIMIT,
      hints: spec.hints.slice(),
      extended: {
        baseGrid: extendedBaseGrid,
        expectedGrid: extendedExpectedGrid,
        terrain: extendedTerrain,
        start: copy(extSpec.gridSpec.start),
        startDir: spec.startDir,
        millAt: copy(extSpec.gridSpec.millAt),
        gaps: copy(extSpec.gaps)
      }
    };
  }

  function makeGuided() {
    // 13x9 全岛：西村 x=0..4，3 列宽南北河 x=5,6,7，东岸磨坊 x=8..12；过河方向 E，gaps 3 格
    const gaps = [{ x: 5, y: 5 }, { x: 6, y: 5 }, { x: 7, y: 5 }];
    const roads = [[2, 5], [3, 5], [4, 5], [8, 5], [9, 5], [10, 5]];
    const hillCoords = [
      [0, 1], [1, 2], [2, 2], [1, 6], [4, 6], [0, 7],
      [10, 2], [11, 2], [9, 7], [12, 1], [12, 7]
    ];
    const extGaps = [{ x: 5, y: 5 }, { x: 6, y: 5 }, { x: 7, y: 5 }, { x: 8, y: 5 }];
    const extRoads = [[2, 5], [3, 5], [4, 5], [9, 5], [10, 5], [11, 5]];

    return makeScenario({
      key: "guided-0",
      phase: "guided",
      variant: 0,
      variantTitle: "引导岛 · 西村东磨坊（3 格木桥）",
      goal: "用施工清单 gaps 记录河道缺口，先载入原始蓝图 build_world(blueprint)，再通过 for pos in gaps: place_bridge(pos) 逐格铺成木板桥，让 Nova 从西村安全跨河抵达东岸磨坊 R。",
      bridgeAxis: "x",
      startDir: "E",
      riverDesc: "3 格东西向跨河（y = 5，x = 5..7）",
      gaps,
      gridSpec: {
        width: 13,
        height: 9,
        riverCols: [5, 6, 7],
        roads,
        start: { x: 2, y: 5 },
        supplyAt: { x: 9, y: 5 },
        millAt: { x: 10, y: 5 }
      },
      hillCoords,
      canals: [
        { at: { x: 6, y: 1 }, flowDir: "S" },
        { at: { x: 6, y: 2 }, flowDir: "S" },
        { at: { x: 6, y: 3 }, flowDir: "S" },
        { at: { x: 6, y: 7 }, flowDir: "S" }
      ],
      landmarks: [
        { kind: "house", at: { x: 1, y: 2 }, label: "西村木屋" },
        { kind: "bakery", at: { x: 2, y: 2 }, label: "西村烘焙坊" },
        { kind: "stall", at: { x: 1, y: 6 }, label: "村口杂货摊" },
        { kind: "crates", at: { x: 4, y: 6 }, label: "桥头木料" },
        { kind: "windmill", at: { x: 10, y: 2 }, label: "东岸风车", spinOnComplete: true },
        { kind: "house-blue", at: { x: 11, y: 2 }, label: "磨坊工坊" },
        { kind: "crates", at: { x: 9, y: 7 }, label: "面粉粮箱" }
      ],
      trees: [[0, 1], [0, 7], [12, 1], [12, 7]],
      worldLabels: [
        { at: { x: 2, y: 5 }, text: "西村起点 S" },
        { at: { x: 6, y: 4 }, text: "3 格河道缺口" },
        { at: { x: 10, y: 5 }, text: "东岸磨坊 R" },
        { at: { x: 10, y: 2 }, text: "风车磨坊" }
      ],
      hints: [
        "先把河道缺口 (5, 5)、(6, 5)、(7, 5) 依次加入 gaps 清单，遍历方式选择「for pos in gaps:」，坐标偏移选择「pos（+0）」。",
        "如果把偏移选成 pos + 1，或漏掉任意一格，每次运行都会从原始蓝图重建并抹除旧桥板，Nova 会在水边碰撞停机！",
        "局部示例：载入原始蓝图 → 按清单铺木板桥 → 过桥直行到磨坊 → 磨坊验收提交。"
      ],
      extendedSpec: {
        gaps: extGaps,
        gridSpec: {
          width: 14,
          height: 9,
          riverCols: [5, 6, 7, 8],
          roads: extRoads,
          start: { x: 2, y: 5 },
          supplyAt: { x: 10, y: 5 },
          millAt: { x: 11, y: 5 }
        }
      }
    });
  }

  function makeChallenge0() {
    // 13x10 全岛：4 格南北向河道 y=3,4,5,6，过河列 x=6，朝北 N
    const gaps = [{ x: 6, y: 6 }, { x: 6, y: 5 }, { x: 6, y: 4 }, { x: 6, y: 3 }];
    const roads = [[6, 8], [6, 7], [6, 2], [6, 1]];
    const hillCoords = [
      [1, 8], [3, 8], [4, 8], [8, 8], [0, 7], [11, 8],
      [10, 1], [11, 1], [8, 1], [1, 1], [2, 1]
    ];
    const extGaps = [{ x: 6, y: 7 }, { x: 6, y: 6 }, { x: 6, y: 5 }, { x: 6, y: 4 }, { x: 6, y: 3 }];
    const extRoads = [[6, 9], [6, 8], [6, 2], [6, 1]];

    return makeScenario({
      key: "challenge-0",
      phase: "challenge",
      variant: 0,
      variantTitle: "迁移岛 1 · 南北纵桥（4 格深河）",
      goal: "河道扩宽为 4 格南北向水道（y = 6..3）！排好 4 格缺口清单并使用动态遍历 for pos in gaps:（写死 3 块会在第 4 格落水），从南村跨桥抵达北岸东磨坊 R。",
      bridgeAxis: "z",
      startDir: "N",
      riverDesc: "4 格南北向跨河（x = 6，y = 6..3）",
      gaps,
      gridSpec: {
        width: 13,
        height: 10,
        riverRows: [3, 4, 5, 6],
        roads,
        start: { x: 6, y: 8 },
        supplyAt: { x: 6, y: 2 },
        millAt: { x: 6, y: 1 }
      },
      hillCoords,
      canals: [
        { at: { x: 2, y: 4 }, flowDir: "E" },
        { at: { x: 4, y: 4 }, flowDir: "E" },
        { at: { x: 8, y: 4 }, flowDir: "E" },
        { at: { x: 10, y: 4 }, flowDir: "E" },
        { at: { x: 2, y: 5 }, flowDir: "E" },
        { at: { x: 10, y: 5 }, flowDir: "E" }
      ],
      landmarks: [
        { kind: "house", at: { x: 1, y: 8 }, label: "南岸木屋" },
        { kind: "bakery", at: { x: 3, y: 8 }, label: "村舍烘焙" },
        { kind: "stall", at: { x: 4, y: 8 }, label: "渡口摊位" },
        { kind: "crates", at: { x: 8, y: 8 }, label: "木桥堆料" },
        { kind: "windmill", at: { x: 10, y: 1 }, label: "东岸风车", spinOnComplete: true },
        { kind: "house-blue", at: { x: 11, y: 1 }, label: "磨坊工坊" },
        { kind: "crates", at: { x: 8, y: 1 }, label: "粮袋栈" }
      ],
      trees: [[0, 7], [11, 8], [1, 1], [2, 1]],
      worldLabels: [
        { at: { x: 6, y: 8 }, text: "西村起点 S" },
        { at: { x: 6, y: 5 }, text: "4 格南北河口" },
        { at: { x: 6, y: 1 }, text: "东岸磨坊 R" },
        { at: { x: 10, y: 1 }, text: "风车磨坊" }
      ],
      hints: [
        "本岛水道有 4 格（(6,6) 到 (6,3)），如果写死 range(3) 会漏掉最后一格直接停在河水边。",
        "确保 gaps 收齐全部 4 格，遍历方式选「for pos in gaps:」或「range(len(gaps))」，偏移保持 +0。",
        "如果缩短 gaps 再次运行，旧桥板会全部重建消失，方便对照每一格缺口是否真实铺通。"
      ],
      extendedSpec: {
        gaps: extGaps,
        gridSpec: {
          width: 13,
          height: 11,
          riverRows: [3, 4, 5, 6, 7],
          roads: extRoads,
          start: { x: 6, y: 9 },
          supplyAt: { x: 6, y: 2 },
          millAt: { x: 6, y: 1 }
        }
      }
    });
  }

  function makeChallenge1() {
    // 14x11 全岛：5 格南北向宽河 y=3..7，过河列 x=6，朝北 N
    const gaps = [
      { x: 6, y: 7 }, { x: 6, y: 6 }, { x: 6, y: 5 }, { x: 6, y: 4 }, { x: 6, y: 3 }
    ];
    const roads = [[6, 9], [6, 8], [6, 2], [6, 1]];
    const hillCoords = [
      [1, 9], [3, 9], [4, 9], [10, 9], [0, 8], [11, 9],
      [10, 1], [12, 1], [8, 1], [1, 1], [2, 1]
    ];
    const extGaps = [
      { x: 6, y: 8 }, { x: 6, y: 7 }, { x: 6, y: 6 }, { x: 6, y: 5 }, { x: 6, y: 4 }, { x: 6, y: 3 }
    ];
    const extRoads = [[6, 10], [6, 9], [6, 2], [6, 1]];

    return makeScenario({
      key: "challenge-1",
      phase: "challenge",
      variant: 1,
      variantTitle: "迁移岛 2 · 五孔长木桥（5 格宽河）",
      goal: "大河拓宽到 5 格南北水道（y = 7..3）！补全 5 格施工清单并保持动态遍历与 +0 坐标对齐，一气铺通长木桥到达北岸东磨坊 R。",
      bridgeAxis: "z",
      startDir: "N",
      riverDesc: "5 格南北向跨河（x = 6，y = 7..3）",
      gaps,
      gridSpec: {
        width: 14,
        height: 11,
        riverRows: [3, 4, 5, 6, 7],
        roads,
        start: { x: 6, y: 9 },
        supplyAt: { x: 6, y: 2 },
        millAt: { x: 6, y: 1 }
      },
      hillCoords,
      canals: [
        { at: { x: 2, y: 4 }, flowDir: "E" },
        { at: { x: 4, y: 4 }, flowDir: "E" },
        { at: { x: 9, y: 4 }, flowDir: "E" },
        { at: { x: 11, y: 4 }, flowDir: "E" },
        { at: { x: 3, y: 6 }, flowDir: "E" },
        { at: { x: 10, y: 6 }, flowDir: "E" }
      ],
      landmarks: [
        { kind: "house", at: { x: 1, y: 9 }, label: "西村农舍" },
        { kind: "bakery", at: { x: 3, y: 9 }, label: "村口烘焙坊" },
        { kind: "stall", at: { x: 4, y: 9 }, label: "南市果摊" },
        { kind: "crates", at: { x: 10, y: 9 }, label: "长桥木料" },
        { kind: "windmill", at: { x: 10, y: 1 }, label: "东岸风车", spinOnComplete: true },
        { kind: "house-blue", at: { x: 12, y: 1 }, label: "磨坊工坊" },
        { kind: "crates", at: { x: 8, y: 1 }, label: "新磨麦仓" }
      ],
      trees: [[0, 8], [11, 9], [1, 1], [2, 1]],
      worldLabels: [
        { at: { x: 6, y: 9 }, text: "西村起点 S" },
        { at: { x: 6, y: 5 }, text: "5 格宽河缺口" },
        { at: { x: 6, y: 1 }, text: "东岸磨坊 R" },
        { at: { x: 10, y: 1 }, text: "风车磨坊" }
      ],
      hints: [
        "5 格缺口从 (6,7) 一直延伸到 (6,3)，漏掉任何一格都会在河中碰撞停机。",
        "固定次数 range(3) 或 range(4) 均不够长，必须让循环由当前 gaps 数据清单决定。",
        "确认程序首步执行 build_world(blueprint) 清理重置蓝图，再遍历 gaps 并用 while not at_relay() 过桥。"
      ],
      extendedSpec: {
        gaps: extGaps,
        gridSpec: {
          width: 14,
          height: 12,
          riverRows: [3, 4, 5, 6, 7, 8],
          roads: extRoads,
          start: { x: 6, y: 10 },
          supplyAt: { x: 6, y: 2 },
          millAt: { x: 6, y: 1 }
        }
      }
    });
  }

  function makeChallenge2() {
    // 13x9 全岛：3 格南北向河道 y=3,4,5，过河列 x=5，朝南 S
    const gaps = [{ x: 5, y: 3 }, { x: 5, y: 4 }, { x: 5, y: 5 }];
    const roads = [[5, 1], [5, 2], [5, 6], [5, 7]];
    const hillCoords = [
      [1, 1], [2, 1], [10, 1], [8, 1], [0, 1], [12, 1],
      [9, 7], [11, 7], [2, 7], [0, 7], [12, 7]
    ];
    const extGaps = [{ x: 5, y: 3 }, { x: 5, y: 4 }, { x: 5, y: 5 }, { x: 5, y: 6 }];
    const extRoads = [[5, 1], [5, 2], [5, 7], [5, 8]];

    return makeScenario({
      key: "challenge-2",
      phase: "challenge",
      variant: 2,
      variantTitle: "迁移岛 3 · 朝南渡桥（3 格南向水道）",
      goal: "这次从北岸西村 (5,1) 朝南出发！在 gaps 清单填入 (5,3)、(5,4)、(5,5) 3 格缺口，动态铺桥连通南岸东磨坊 R，同时通过隐藏加宽河道验证。",
      bridgeAxis: "z",
      startDir: "S",
      riverDesc: "3 格南北向跨河（x = 5，y = 3..5）",
      gaps,
      gridSpec: {
        width: 13,
        height: 9,
        riverRows: [3, 4, 5],
        roads,
        start: { x: 5, y: 1 },
        supplyAt: { x: 5, y: 6 },
        millAt: { x: 5, y: 7 }
      },
      hillCoords,
      canals: [
        { at: { x: 2, y: 4 }, flowDir: "E" },
        { at: { x: 3, y: 4 }, flowDir: "E" },
        { at: { x: 8, y: 4 }, flowDir: "E" },
        { at: { x: 10, y: 4 }, flowDir: "E" }
      ],
      landmarks: [
        { kind: "house", at: { x: 1, y: 1 }, label: "北村木屋" },
        { kind: "bakery", at: { x: 2, y: 1 }, label: "北岸烘焙坊" },
        { kind: "stall", at: { x: 10, y: 1 }, label: "桥头集摊" },
        { kind: "crates", at: { x: 8, y: 1 }, label: "桥板堆料" },
        { kind: "windmill", at: { x: 9, y: 7 }, label: "东岸风车", spinOnComplete: true },
        { kind: "house-blue", at: { x: 11, y: 7 }, label: "磨坊工坊" },
        { kind: "crates", at: { x: 2, y: 7 }, label: "南岸面粉箱" }
      ],
      trees: [[0, 1], [12, 1], [0, 7], [12, 7]],
      worldLabels: [
        { at: { x: 5, y: 1 }, text: "西村起点 S" },
        { at: { x: 5, y: 4 }, text: "3 格南向河道" },
        { at: { x: 5, y: 7 }, text: "东岸磨坊 R" },
        { at: { x: 9, y: 7 }, text: "风车磨坊" }
      ],
      hints: [
        "起点朝南面向河道，把 (5,3)、(5,4)、(5,5) 依次加入 gaps 清单即可。",
        "不要选择 pos + 1 偏移（会漏掉第一格 (5,3) 落水），也不要选择写死固定块数。",
        "程序顺序：build_world(blueprint) → for pos in gaps: place_bridge(pos) → while not at_relay(): move() → finish_mission()。"
      ],
      extendedSpec: {
        gaps: extGaps,
        gridSpec: {
          width: 13,
          height: 10,
          riverRows: [3, 4, 5, 6],
          roads: extRoads,
          start: { x: 5, y: 1 },
          supplyAt: { x: 5, y: 7 },
          millAt: { x: 5, y: 8 }
        }
      }
    });
  }

  const SCENARIOS = {
    guided: makeGuided(),
    challenges: [makeChallenge0(), makeChallenge1(), makeChallenge2()]
  };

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
    const idx = Number.isInteger(raw)
      ? ((raw % SCENARIOS.challenges.length) + SCENARIOS.challenges.length) % SCENARIOS.challenges.length
      : 0;
    return `${phase}-${idx}`;
  }

  function normalizeGapList(rawGaps) {
    const out = [];
    for (const pt of Array.isArray(rawGaps) ? rawGaps.slice(0, MAX_GAPS) : []) {
      const x = Number(pt?.x);
      const y = Number(pt?.y);
      if (Number.isInteger(x) && Number.isInteger(y) && x >= 0 && y >= 0) {
        out.push({ x, y });
      }
    }
    return out;
  }

  function normalizeOffset(raw) {
    if (raw === "exact" || raw === 0 || raw === "0") return "0";
    if (raw === "shift" || raw === 1 || raw === "1") return "1";
    return "";
  }

  function normalizeTraversal(raw) {
    const v = String(raw || "");
    return TRAVERSAL_MODES.some((opt) => opt.value === v) ? v : "";
  }

  function normalizeBridgeCount(raw, fallback = 3) {
    const n = Number(raw);
    if (Number.isInteger(n) && n >= 1 && n <= 5) return n;
    return fallback;
  }

  // Strictly 1 argument: draft(p)
  function draft(p) {
    const target = p && typeof p === "object" ? p : {};
    target.townDrafts = target.townDrafts && typeof target.townDrafts === "object" ? target.townDrafts : {};
    const key = taskKeyFromProgress(target);
    let d = target.townDrafts[key];
    if (!d || typeof d !== "object") {
      d = {
        gaps: [],
        traversal: "",
        offset: "",
        bridgeCount: 3,
        commands: [],
        selected: null,
        nextId: 1,
        undo: null
      };
      target.townDrafts[key] = d;
    }

    const nextIdRef = { value: Math.max(1, Number(d.nextId) || 1) };
    const cleanCmds = [];
    for (const item of Array.isArray(d.commands) ? d.commands.slice(0, MAX_LIMIT) : []) {
      const act = String(item?.action || "").trim();
      if (!MAIN_ALLOWED.includes(act)) continue;
      const numericId = Number(item?.id);
      const id = Number.isInteger(numericId) && numericId > 0 ? numericId : nextIdRef.value++;
      if (id >= nextIdRef.value) nextIdRef.value = id + 1;
      cleanCmds.push({ id, action: act });
    }

    d.gaps = normalizeGapList(d.gaps);
    d.traversal = normalizeTraversal(d.traversal);
    d.offset = normalizeOffset(d.offset);
    d.bridgeCount = normalizeBridgeCount(d.bridgeCount, 3);
    d.commands = cleanCmds;
    d.nextId = nextIdRef.value;
    d.selected = cleanCmds.some((c) => c.id === d.selected) ? d.selected : null;
    if (d.undo !== null && typeof d.undo !== "object") d.undo = null;
    return d;
  }

  function buildWorldPropsForScenario(s, builtBridgeCoords = []) {
    const bridgeProps = [];
    const seen = new Set();
    for (const pt of builtBridgeCoords || []) {
      const x = Number(pt?.x);
      const y = Number(pt?.y);
      if (!Number.isInteger(x) || !Number.isInteger(y)) continue;
      if (s.baseGrid[y]?.[x] !== "~") continue;
      const key = `${x},${y}`;
      if (seen.has(key)) continue;
      seen.add(key);
      bridgeProps.push({
        kind: "plank-bridge",
        at: { x, y },
        axis: s.bridgeAxis,
        variant: "oak"
      });
    }
    return [...bridgeProps, ...copy(s.sceneryProps)];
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
            systemDrafts: copy(p.systemDrafts || {}),
            dataDrafts: copy(p.dataDrafts || {})
          }
        };
      }
      p.contentRevision = revision;
      p.phase = "guided";
      p.variant = 0;
      p.townDrafts = {};
      p.systemDrafts = {};
      p.townBridgePreview = {};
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
    const taskKey = taskKeyFromProgress(p);
    const builtPreview = Array.isArray(p.townBridgePreview?.[taskKey]) ? p.townBridgePreview[taskKey] : [];
    const override = options?.limitOverride ?? base?.limitOverride;
    const limit = Number.isInteger(override) && override > 0 ? override : s.limit;

    const m = {
      ...base,
      lessonNo: LESSON_NO,
      contentRevision: revision,
      lessonMode: "v22-town-data-bridge",
      grid: s.baseGrid.slice(),
      startOverride: copy(s.start),
      startDir: s.startDir,
      targetPositions: [],
      required: 0,
      energy: s.energy,
      terrain: copy(s.terrain),
      town: {
        version: "2.2",
        diorama: false,
        collectibleKind: "wood",
        inventory: { wood: 0, seed: 0, wheat: 0, bread: 0, letter: 0 },
        wallet: 0
      },
      data: {
        base: s.baseGrid.slice(),
        gaps: copy(s.gaps),
        axis: s.bridgeAxis,
        millAt: copy(s.millAt)
      },
      worldProps: buildWorldPropsForScenario(s, builtPreview),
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
        capability: "data-driven-plank-bridge",
        gaps: copy(s.gaps),
        axis: s.bridgeAxis,
        millAt: copy(s.millAt),
        limit
      },
      faultDescriptor: null,
      townLessonMeta: {
        title: s.title,
        variantTitle: s.variantTitle,
        width: s.width,
        height: s.height,
        riverDesc: s.riverDesc,
        bridgeAxis: s.bridgeAxis,
        start: copy(s.start),
        startDir: s.startDir,
        supplyAt: copy(s.supplyAt),
        millAt: copy(s.millAt),
        gaps: copy(s.gaps),
        canals: copy(s.canals),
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
        rule: "每次运行都先从原始未铺桥蓝图 build_world(blueprint) 干净重建；桥板坐标必须由当前 gaps 清单动态遍历生成，不得漏项、偏移或写死固定块数。",
        mainStarter: [],
        functionStarter: [],
        faulty: [],
        phaseLabels: ["施工单构造", "桥长变化迁移"],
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

  function describeProgram(m, d, preview = false, overrideData = null) {
    const s = resolveScenarioForMission(m);
    const limit = Number.isInteger(m?.limit) && m.limit > 0 ? m.limit : DEFAULT_LIMIT;
    const cmdList = Array.isArray(d?.commands) ? d.commands : [];
    const gapsList = overrideData ? overrideData.gaps : normalizeGapList(d?.gaps);
    const blueprintGrid = overrideData ? overrideData.baseGrid : s.baseGrid;

    if (!preview) {
      if (!d?.traversal) throw new Error("请先选择「施工循环方式」（遍历全部 gaps 或固定次数）。");
      if (!d?.offset) throw new Error("请先选择「施工坐标偏移」（+0 对准或 +1 偏移）。");
      if (!cmdList.length) throw new Error("请先从左侧“选择指令”加入蓝图与建桥卡片。");
      if (cmdList.length > limit) throw new Error(`程序最多放 ${limit} 张指令卡。`);
    }

    const offsetNum = d?.offset === "1" ? 1 : 0;
    const fixedCount = normalizeBridgeCount(d?.bridgeCount, 3);
    const dxExpr = s.bridgeAxis === "x" ? 'pos["x"] + offset' : 'pos["x"]';
    const dyExpr = s.bridgeAxis === "z" ? 'pos["y"] + offset' : 'pos["y"]';

    const lines = [
      `blueprint = ${py(blueprintGrid.map((row) => [...row]))}`,
      `gaps = ${py(gapsList)}`,
      `offset = ${offsetNum}`,
      ...(d?.traversal === "fixed" ? [`bridge_count = ${fixedCount}`] : []),
      "def place_bridge(pos):",
      `    place_tile(${dxExpr}, ${dyExpr}, "s")`,
      ""
    ];

    const steps = [];
    for (let idx = 0; idx < cmdList.length; idx += 1) {
      const cmd = cmdList[idx];
      const info = ACTIONS[cmd.action];
      if (!info) throw new Error(`第 ${idx + 1} 张指令卡无效。`);
      const startLine = lines.length + 1;
      let label = info.label;
      let code = info.code;

      if (cmd.action === "build_world") {
        lines.push("build_world(blueprint)");
      } else if (cmd.action === "place_bridges") {
        if (d?.traversal === "fixed") {
          lines.push("for i in range(bridge_count):", "    place_bridge(gaps[i])");
          code = `for i in range(${fixedCount}): place_bridge(gaps[i])`;
        } else if (d?.traversal === "index") {
          lines.push("for i in range(len(gaps)):", "    place_bridge(gaps[i])");
          code = "for i in range(len(gaps)): place_bridge(gaps[i])";
        } else {
          lines.push("for pos in gaps:", "    place_bridge(pos)");
          code = "for pos in gaps: place_bridge(pos)";
        }
      } else if (cmd.action === "cross_river") {
        lines.push("while not at_relay():", "    move()");
      } else if (cmd.action === "move") {
        lines.push("move()");
      } else if (cmd.action === "finish") {
        lines.push("finish_mission()");
      }

      steps.push({
        id: `command-${cmd.id}`,
        stepId: cmd.id,
        index: idx,
        kind: cmd.action,
        label,
        code,
        line: startLine,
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

  function mapEventsToSteps(events, desc) {
    const callStepById = new Map();
    for (const event of events || []) {
      if (event.type === "function-call" && event.callId !== null && event.callId !== undefined) {
        const caller = desc.steps.find((st) => event.line >= st.line && event.line <= st.endLine) || null;
        if (caller) callStepById.set(event.callId, caller);
      }
    }
    return (events || []).map((event) => {
      const caller = event.callId !== null && event.callId !== undefined
        ? callStepById.get(event.callId) || null
        : null;
      const step = caller || desc.steps.find((st) => event.line >= st.line && event.line <= st.endLine) || null;
      return {
        ...event,
        programStep: step?.id || null,
        stepLabel: step?.label || "蓝图准备"
      };
    });
  }

  async function runSkulptWorld(Sk, m, grid, terrain, start, startDir, sourceCode) {
    const runtime = root.CodeQuestPythonRuntime.create({
      Sk,
      initialEnergy: m.energy,
      apiCallLimit: 320,
      languageFeatures: LANGUAGE_FEATURES,
      allowedFunctions: ALLOWED_FUNCTIONS,
      town: copy(m.town),
      world: {
        grid: grid.slice(),
        start: copy(start),
        startDir,
        required: 0,
        targetPositions: [],
        terrain: copy(terrain)
      }
    });

    let events = [];
    let finalState = {};
    let error = null;
    try {
      const result = await runtime.compile(sourceCode);
      events = result.events || [];
      finalState = result.finalState || {};
    } catch (err) {
      events = err.partialEvents || [];
      finalState = err.partialState || {};
      error = root.CodeQuestPythonRuntime.friendlyErrorMessage(err);
    }
    return { events, finalState, error };
  }

  // Strictly 2 declared parameters: compile(m, d, Sk = root.Sk) has .length === 2
  async function compile(m, d, Sk = root.Sk) {
    const s = resolveScenarioForMission(m);
    const desc = describeProgram(m, d, false);
    const primary = await runSkulptWorld(
      Sk,
      m,
      s.baseGrid,
      s.terrain,
      s.start,
      s.startDir,
      desc.source
    );

    const mappedEvents = mapEventsToSteps(primary.events, desc);

    // Hidden length-mutation Skulpt probe: river expands by +1 tile (N -> N + 1).
    // Any hardcoded fixed count fails here even if it coincidentally matched N on the visible map.
    let probeResult = {
      ran: false,
      ok: false,
      error: null,
      expectedCount: s.extended.gaps.length,
      placedCount: 0,
      atMill: false,
      collisionFail: false
    };

    if (!primary.error) {
      const extDesc = describeProgram(m, d, false, {
        baseGrid: s.extended.baseGrid,
        gaps: s.extended.gaps
      });
      const probe = await runSkulptWorld(
        Sk,
        m,
        s.extended.baseGrid,
        s.extended.terrain,
        s.extended.start,
        s.extended.startDir,
        extDesc.source
      );
      const probeGrid = probe.finalState?.worldBuild?.grid || null;
      const probePlacements = probe.finalState?.worldBuild?.placements || [];
      const atExtMill = Number(probe.finalState?.x) === s.extended.millAt.x
        && Number(probe.finalState?.y) === s.extended.millAt.y;
      const collisionEvent = probe.events.find((ev) => ev.type === "collision-fail") || null;
      const gridMatched = same(probeGrid, s.extended.expectedGrid);
      probeResult = {
        ran: true,
        ok: Boolean(
          !probe.error
          && probe.finalState?.dataComplete
          && gridMatched
          && probePlacements.length === s.extended.gaps.length
          && atExtMill
        ),
        error: probe.error,
        expectedCount: s.extended.gaps.length,
        placedCount: probePlacements.length,
        atMill: atExtMill,
        collisionFail: Boolean(collisionEvent),
        attempted: collisionEvent ? { x: collisionEvent.attemptedX, y: collisionEvent.attemptedY } : null
      };
    }

    return {
      source: desc.source,
      events: mappedEvents,
      finalState: primary.finalState,
      error: primary.error,
      steps: copy(desc.steps),
      probeResult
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
      dataComplete: Boolean(st.dataComplete),
      worldBuild: st.worldBuild ? {
        active: Boolean(st.worldBuild.active),
        grid: Array.isArray(st.worldBuild.grid) ? st.worldBuild.grid.slice() : null,
        placements: Array.isArray(st.worldBuild.placements) ? copy(st.worldBuild.placements) : []
      } : null
    };
  }

  function hasAllUniqueGaps(studentGaps, expectedGaps) {
    if (!Array.isArray(studentGaps) || studentGaps.length !== expectedGaps.length) return false;
    const expectedKeys = new Set(expectedGaps.map(coordKey));
    const seen = new Set();
    for (const pt of studentGaps) {
      const k = coordKey(pt);
      if (!expectedKeys.has(k) || seen.has(k)) return false;
      seen.add(k);
    }
    return seen.size === expectedKeys.size;
  }

  function builtBridgeCoordsFromGrid(baseGrid, finalGrid) {
    if (!Array.isArray(finalGrid) || finalGrid.length !== baseGrid.length) return [];
    const built = [];
    for (let y = 0; y < baseGrid.length; y += 1) {
      const baseRow = baseGrid[y] || "";
      const finalRow = finalGrid[y] || "";
      for (let x = 0; x < baseRow.length; x += 1) {
        if (baseRow[x] === "~" && finalRow[x] === "s") {
          built.push({ x, y });
        }
      }
    }
    return built;
  }

  function assess(m, d, execution, assisted = false) {
    const s = resolveScenarioForMission(m);
    const rawEvents = execution?.events || [];
    const events = rawEvents.map((ev) => ({ ...ev, state: compactState(ev.state) }));
    const finalState = execution?.finalState || {};
    const worldBuild = finalState.worldBuild || {};
    const finalGrid = Array.isArray(worldBuild.grid) ? worldBuild.grid : null;
    const placements = Array.isArray(worldBuild.placements) ? worldBuild.placements : [];
    const collisionEv = [...rawEvents].reverse().find((ev) => ev.type === "collision-fail") || null;

    const rebuiltFromBase = events.some((ev) => ev.type === "world-build");
    const builtCoords = builtBridgeCoordsFromGrid(s.baseGrid, finalGrid);
    const allGapsBridged = Boolean(finalGrid && same(finalGrid, s.expectedGrid));
    const atMill = Number(finalState.x) === s.millAt.x && Number(finalState.y) === s.millAt.y;
    const submitted = Boolean(finalState.dataComplete);

    const worldSuccess = Boolean(
      !execution?.error
      && rebuiltFromBase
      && allGapsBridged
      && atMill
      && submitted
    );

    const dynamicTraversal = d?.traversal === "all" || d?.traversal === "index";
    const exactOffset = d?.offset === "0";
    const gapsValid = hasAllUniqueGaps(d?.gaps, s.gaps);
    const placementCountOk = placements.length === s.gaps.length;
    const probeOk = Boolean(execution?.probeResult?.ok);

    const conceptSuccess = Boolean(
      worldSuccess
      && dynamicTraversal
      && exactOffset
      && gapsValid
      && placementCountOk
      && probeOk
    );

    let failure = "";
    if (!conceptSuccess) {
      if (collisionEv) {
        const ax = collisionEv.attemptedX;
        const ay = collisionEv.attemptedY;
        if (d?.offset === "1") {
          failure = `坐标整体偏移 +1 导致河道 (${ax}, ${ay}) 未铺设木板，Nova 走到水域停机！请将偏移改为 pos（+0）。`;
        } else if (d?.traversal === "fixed") {
          failure = `固定块数循环仅铺设了 ${placements.length} 块，河道 (${ax}, ${ay}) 仍是水域，Nova 无法过河！`;
        } else {
          failure = `施工清单漏掉了河道 (${ax}, ${ay})，旧桥板已在重建时清空，Nova 在水边发生碰撞停机！`;
        }
      } else if (execution?.error) {
        failure = execution.error;
      } else if (!rebuiltFromBase) {
        failure = "请先加入「载入原始蓝图」build_world(blueprint)，确保每次从无桥蓝图干净重建。";
      } else if (!allGapsBridged) {
        failure = "河道缺口还未全部铺上木板桥，请核对 gaps 清单中的每一组坐标。";
      } else if (!atMill) {
        failure = `木桥已铺好，但 Nova 尚未走到东岸磨坊 R (${s.millAt.x}, ${s.millAt.y})。`;
      } else if (!submitted) {
        failure = "Nova 已抵达东岸磨坊，但还缺少「磨坊验收提交」finish_mission()。";
      } else if (!dynamicTraversal || !probeOk) {
        failure = `虽然当前 ${s.gaps.length} 格河道表面通过，但隐藏加宽河道（${s.extended.gaps.length} 格）测试失败：不能写死固定块数，请改用 for pos in gaps 或 range(len(gaps))！`;
      } else if (!gapsValid || !placementCountOk) {
        failure = "施工清单存在重复项或未按清单逐格铺设，请整理 gaps 清单后重试。";
      } else {
        failure = "世界任务已完成，但数据建桥的核心概念证据还不完整。";
      }
    }

    const gapRows = s.gaps.map((gap) => {
      const placed = Boolean(finalGrid && finalGrid[gap.y]?.[gap.x] === "s");
      const inList = (d?.gaps || []).some((pt) => Number(pt.x) === gap.x && Number(pt.y) === gap.y);
      return {
        x: gap.x,
        y: gap.y,
        inList,
        placed,
        statusText: placed ? "已铺木板 ✓" : "仍为水域 ~（断开）"
      };
    });

    const model = {
      gaps: normalizeGapList(d?.gaps),
      traversal: d?.traversal || "",
      offset: d?.offset || "",
      bridgeCount: d?.traversal === "fixed" ? normalizeBridgeCount(d?.bridgeCount, 3) : null,
      commands: (d?.commands || []).map((c) => c.action)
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
      worldSuccess,
      success: Boolean(worldSuccess && conceptSuccess),
      failure,
      errorCode: collisionEv ? "collision-fail" : (execution?.error ? "runtime-error" : ""),
      collisionAt: collisionEv ? { x: collisionEv.attemptedX, y: collisionEv.attemptedY } : null,
      source: execution?.source || "",
      events: copy(events),
      builtCoords,
      finalGrid: finalGrid ? finalGrid.slice() : s.baseGrid.slice(),
      gapRows,
      placementsCount: placements.length,
      expectedGapCount: s.gaps.length,
      probeResult: execution?.probeResult ? copy(execution.probeResult) : null,
      program: [],
      routeProgram: [],
      path: [],
      trace: [],
      programModel: model,
      programVersion: E().canonical(model),
      ruleVersion: E().canonical({ capability: "data-driven-plank-bridge" }),
      practiceOnly: false
    };
  }

  function record(p, attempt) {
    p.attempts = [...(p.attempts || []), copy(attempt)].slice(-12);
    p.townBridgePreview = p.townBridgePreview && typeof p.townBridgePreview === "object"
      ? p.townBridgePreview
      : {};
    const taskKey = taskKeyFromProgress(p);
    p.townBridgePreview[taskKey] = Array.isArray(attempt?.builtCoords) ? copy(attempt.builtCoords) : [];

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

  function clearPreview(p) {
    if (!p || typeof p !== "object") return;
    p.townBridgePreview = p.townBridgePreview && typeof p.townBridgePreview === "object"
      ? p.townBridgePreview
      : {};
    p.townBridgePreview[taskKeyFromProgress(p)] = [];
  }

  function remember(d) {
    d.undo = {
      gaps: copy(d.gaps),
      traversal: d.traversal,
      offset: d.offset,
      bridgeCount: d.bridgeCount,
      commands: copy(d.commands),
      selected: d.selected,
      nextId: d.nextId
    };
  }

  function parseGapCoord(raw) {
    const match = String(raw ?? "").trim().match(/^(\d+)\s*,\s*(\d+)$/);
    if (!match) return null;
    return { x: Number(match[1]), y: Number(match[2]) };
  }

  function edit(m, p, { action, field, value, limitOverride } = {}) {
    const d = draft(p);
    const limit = Number.isInteger(limitOverride) && limitOverride > 0
      ? limitOverride
      : (Number.isInteger(m?.limit) && m.limit > 0 ? m.limit : DEFAULT_LIMIT);

    if (field) {
      if (field === "traversal") {
        const clean = normalizeTraversal(value);
        if (!clean || d.traversal === clean) return { reset: false, notice: "" };
        remember(d);
        d.traversal = clean;
        clearPreview(p);
        return { reset: true, notice: "" };
      }
      if (field === "offset") {
        const clean = normalizeOffset(value);
        if (!clean || d.offset === clean) return { reset: false, notice: "" };
        remember(d);
        d.offset = clean;
        clearPreview(p);
        return { reset: true, notice: "" };
      }
      if (field === "bridgeCount") {
        const clean = normalizeBridgeCount(value, -1);
        if (clean < 1 || d.bridgeCount === clean) return { reset: false, notice: "" };
        remember(d);
        d.bridgeCount = clean;
        clearPreview(p);
        return { reset: true, notice: "" };
      }
      return { reset: false, notice: "" };
    }

    if (action === "gap-add") {
      const pt = parseGapCoord(value);
      if (!pt || d.gaps.length >= MAX_GAPS) {
        return { reset: false, notice: d.gaps.length >= MAX_GAPS ? `施工清单最多放 ${MAX_GAPS} 个坐标。` : "" };
      }
      remember(d);
      d.gaps.push(pt);
      clearPreview(p);
      return { reset: true, notice: "" };
    }
    if (action === "gap-remove") {
      const idx = Number(value);
      if (!Number.isInteger(idx) || idx < 0 || idx >= d.gaps.length) return { reset: false, notice: "" };
      remember(d);
      d.gaps.splice(idx, 1);
      clearPreview(p);
      return { reset: true, notice: "" };
    }
    if (action === "gap-pop") {
      if (!d.gaps.length) return { reset: false, notice: "" };
      remember(d);
      d.gaps.pop();
      clearPreview(p);
      return { reset: true, notice: "" };
    }
    if (action === "gap-left") {
      const idx = Number(value);
      if (!Number.isInteger(idx) || idx <= 0 || idx >= d.gaps.length) return { reset: false, notice: "" };
      remember(d);
      [d.gaps[idx - 1], d.gaps[idx]] = [d.gaps[idx], d.gaps[idx - 1]];
      clearPreview(p);
      return { reset: true, notice: "" };
    }
    if (action === "gap-right") {
      const idx = Number(value);
      if (!Number.isInteger(idx) || idx < 0 || idx >= d.gaps.length - 1) return { reset: false, notice: "" };
      remember(d);
      [d.gaps[idx + 1], d.gaps[idx]] = [d.gaps[idx], d.gaps[idx + 1]];
      clearPreview(p);
      return { reset: true, notice: "" };
    }
    if (action === "gap-clear") {
      remember(d);
      d.gaps = [];
      clearPreview(p);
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
        d.gaps = normalizeGapList(d.undo.gaps);
        d.traversal = normalizeTraversal(d.undo.traversal);
        d.offset = normalizeOffset(d.undo.offset);
        d.bridgeCount = normalizeBridgeCount(d.undo.bridgeCount, 3);
        d.commands = copy(d.undo.commands || []);
        d.selected = d.undo.selected ?? null;
        d.nextId = Number(d.undo.nextId) || d.nextId;
        d.undo = null;
      } else if (d.commands.length) {
        d.commands.pop();
        d.selected = null;
      }
      clearPreview(p);
      return { reset: true, notice: "" };
    }
    if (action === "clear") {
      remember(d);
      d.commands = [];
      d.selected = null;
      clearPreview(p);
      return { reset: true, notice: "" };
    }
    if (action === "add") {
      const act = String(value || "").trim();
      if (!MAIN_ALLOWED.includes(act)) return { reset: false, notice: "" };
      const idx = d.commands.findIndex((c) => c.id === d.selected);
      if (idx < 0 && d.commands.length >= limit) {
        return { reset: false, notice: `程序最多放 ${limit} 张指令卡。` };
      }
      remember(d);
      const id = idx >= 0 ? d.commands[idx].id : d.nextId++;
      const cmd = { id, action: act };
      if (idx >= 0) {
        d.commands.splice(idx, 1, cmd);
        d.selected = null;
      } else {
        d.commands.push(cmd);
      }
      clearPreview(p);
      return { reset: true, notice: "" };
    }
    if (action === "remove") {
      const targetId = Number(value);
      const idx = d.commands.findIndex((c) => c.id === targetId);
      if (idx < 0) return { reset: false, notice: "" };
      remember(d);
      d.commands.splice(idx, 1);
      if (d.selected === targetId) d.selected = null;
      clearPreview(p);
      return { reset: true, notice: "" };
    }

    return { reset: false, notice: "" };
  }

  function feedback(m, p, attempt) {
    if (!attempt) {
      return "先把河道缺口坐标加入 gaps 清单，再依次编排「载入原始蓝图 → 按清单铺木板桥 → 过桥直行到磨坊 → 磨坊验收提交」。";
    }
    if (!attempt.success) {
      return attempt.failure || "检查 gaps 清单、遍历方式（不可写死固定块数）与 +0 坐标对齐。";
    }
    if (p.mastered) {
      return "第 26 课数据建桥已掌握！木板桥已完全跟随施工数据动态重建且无旧桥板残留。";
    }
    if (m.early?.independent) {
      return attempt.assisted
        ? "本岛已完成，但使用过强提示。换一张独立迁移岛无帮助通过即可掌握。"
        : "独立迁移岛造桥通过！";
    }
    return attempt.assisted
      ? "引导建桥已完成！点“下一步：桥长变化迁移”自己独立完成即可掌握。"
      : "引导建桥与加宽河道验证通过！点“下一步：桥长变化迁移”迎接不同宽度的河道挑战。";
  }

  function reference(m, p) {
    const s = resolveScenarioForMission(m);
    const d = draft(p);
    remember(d);
    let nextId = Math.max(1, Number(d.nextId) || 1);
    d.gaps = copy(s.gaps);
    d.traversal = "all";
    d.offset = "0";
    d.bridgeCount = s.gaps.length;
    d.commands = [
      { id: nextId++, action: "build_world" },
      { id: nextId++, action: "place_bridges" },
      { id: nextId++, action: "cross_river" },
      { id: nextId++, action: "finish" }
    ];
    d.nextId = nextId;
    d.selected = null;
    clearPreview(p);
    return d;
  }

  const adapter = {
    revision,
    LESSON_NO,
    DEFAULT_LIMIT,
    MAX_LIMIT,
    MAX_GAPS,
    ACTIONS,
    MAIN_ALLOWED,
    TRAVERSAL_MODES,
    OFFSET_MODES,
    BRIDGE_COUNTS,
    scenario,
    resolveScenarioForMission,
    describeProgram,
    mission,
    draft,
    source: (m, d) => source(m, d, false),
    compile,
    assess,
    record,
    reconcile,
    render: (m, p, context = {}) => root.CodeQuestTownLesson26UI.render(m, p, context),
    builder: (m, p, context = {}) => root.CodeQuestTownLesson26UI.builder(m, p, context),
    edit,
    feedback,
    reference
  };

  root.CodeQuestTownLesson26 = adapter;
  root.CodeQuestStructuredLessons.supersede(LESSON_NO, adapter);
  root.CodeQuestStructuredLessons.registerVariant("2.2", LESSON_NO, adapter);
})(typeof globalThis !== "undefined" ? globalThis : window);
