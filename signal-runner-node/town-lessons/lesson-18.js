// 归属工单：11 · 阶段 3（集市经济）（第 18 课：共享预算 · 一本账 · 课程适配器）
// PRD 第 5 节对应行：| 18 | 共享预算 | 一本账：买种子花宝石、卖菜挣宝石，钱不够就买不了 | `buy` | 所有收支读写同一个 `gems` 变量，最终值 = 世界宝石数 | 用两个变量分别记，最后对不上 |
(function (root) {
  "use strict";

  const LESSON_NO = 18;
  const revision = "2.2-18.1";
  const DEFAULT_LIMIT = 34;
  const MAX_LIMIT = 48;

  const ALLOWED_FUNCTIONS = new Set(["move", "turn_left", "turn_right", "buy", "sell", "report"]);
  const LANGUAGE_FEATURES = [];

  const ACTIONS = {
    move: { label: "前进", code: "move()", kind: "motion" },
    left: { label: "左转", code: "turn_left()", kind: "motion" },
    right: { label: "右转", code: "turn_right()", kind: "motion" },
    buy_seed: { label: "买种子", code: 'buy("seed")', kind: "market", item: "seed" },
    sell_bread: { label: "卖面包", code: 'sell("bread")', kind: "market", item: "bread" },
    buy_wood: { label: "买木材", code: 'buy("wood")', kind: "market", item: "wood" },
    report: { label: "上报总账", code: "report(gems)", kind: "ledger" }
  };

  const ALLOWED_ACTIONS = Object.keys(ACTIONS);

  const LEDGER_MODES = [
    { value: "shared", label: "一本共享账本（只用 gems）" },
    { value: "split", label: "两本分账（income / spent 分开记）" }
  ];

  const BUY_RULES = [
    { value: "sub", label: "支出扣除（- 价格）" },
    { value: "skip", label: "漏记支出（不扣减）" }
  ];

  const SELL_RULES = [
    { value: "add", label: "收入加上（+ 价格）" },
    { value: "skip", label: "漏记收入（不增加）" }
  ];

  const ITEM_LABELS = {
    seed: "种子",
    bread: "面包",
    wood: "木材"
  };

  const E = () => root.CodeQuestEvidence;
  const copy = (value) => JSON.parse(JSON.stringify(value));

  function applyMarketGrid(width, height, roadCoords, waterCoords, start, hall) {
    const road = new Set(roadCoords.map(([x, y]) => `${x},${y}`));
    const water = new Set(waterCoords.map(([x, y]) => `${x},${y}`));
    const startKey = `${start.x},${start.y}`;
    const hallKey = `${hall.x},${hall.y}`;
    const rows = [];
    for (let y = 0; y < height; y += 1) {
      let row = "";
      for (let x = 0; x < width; x += 1) {
        const key = `${x},${y}`;
        if (key === startKey) row += "S";
        else if (key === hallKey) row += "R";
        else if (water.has(key)) row += "~";
        else if (road.has(key)) row += "s";
        else row += "g";
      }
      rows.push(row);
    }
    return rows;
  }

  function buildIslandTerrain({
    grid,
    groundRoadCoords,
    upperRoadCoords,
    hillCoords,
    shopHeights,
    stairs
  }) {
    const groundSet = new Set(groundRoadCoords.map(([x, y]) => `${x},${y}`));
    const upperSet = new Set(upperRoadCoords.map(([x, y]) => `${x},${y}`));
    const hillSet = new Set(hillCoords.map(([x, y]) => `${x},${y}`));
    const shopHeightMap = new Map((shopHeights || []).map(([x, y, h]) => [`${x},${y}`, h]));
    const heights = {};

    const upperNeighbors = new Set();
    for (const [ux, uy] of upperRoadCoords) {
      for (const [dx, dy] of [[0, -1], [1, 0], [0, 1], [-1, 0]]) {
        upperNeighbors.add(`${ux + dx},${uy + dy}`);
      }
    }

    for (let y = 0; y < grid.length; y += 1) {
      const row = grid[y] || "";
      for (let x = 0; x < row.length; x += 1) {
        const ch = row[x];
        if (ch === "_" || ch === " " || ch === "~" || ch === "#") continue;
        const key = `${x},${y}`;
        if (groundSet.has(key)) continue;
        if (upperSet.has(key)) {
          heights[key] = 1;
        } else if (shopHeightMap.has(key)) {
          heights[key] = shopHeightMap.get(key);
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

  function makeSquareScenario({
    key,
    phase,
    variant,
    title,
    variantTitle,
    goal,
    start,
    startDir,
    hall,
    wallet,
    initialBread,
    expectedBreadSales,
    expectedWallet,
    groundRoadCoords,
    upperRoadCoords,
    waterCoords,
    hillCoords,
    stairs,
    shops,
    shopHeights,
    bridges,
    canals,
    landmarks,
    trees,
    worldLabels,
    refCommands,
    hints
  }) {
    const roadCoords = [...groundRoadCoords, ...upperRoadCoords];
    const grid = applyMarketGrid(12, 9, roadCoords, waterCoords, start, hall);
    const terrain = buildIslandTerrain({
      grid,
      groundRoadCoords,
      upperRoadCoords,
      hillCoords,
      shopHeights,
      stairs
    });
    const props = [
      ...bridges.map((b) => ({ kind: "plank-bridge", at: copy(b.at), axis: b.axis, variant: "oak" })),
      ...canals.map((c) => ({ kind: "canal", at: copy(c.at), flowDir: c.flowDir, flowing: true })),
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
      start,
      startDir,
      hall,
      energy: 64,
      limit: DEFAULT_LIMIT,
      wallet,
      initialBread,
      expectedBreadSales,
      expectedWallet,
      terrain,
      shops,
      bridges,
      stairs,
      landmarks,
      props,
      worldLabels,
      refCommands,
      hints
    };
  }

  function makeScenarioGuided() {
    const groundRoadCoords = [
      [1, 6], [1, 5], [2, 5], [3, 5], [4, 5], [5, 5], [6, 5], [7, 5], [8, 5], [8, 4]
    ];
    const upperRoadCoords = [
      [8, 3], [9, 3], [10, 3]
    ];
    const waterCoords = [
      [4, 0], [4, 1], [4, 2], [4, 3], [4, 4], [4, 6], [4, 7], [4, 8]
    ];
    const hillCoords = [
      [1, 1], [3, 1], [6, 1], [10, 1], [1, 7], [6, 7], [0, 3], [11, 2], [11, 6], [5, 7], [9, 2]
    ];
    const shops = [
      { id: "S1", at: { x: 2, y: 4 }, prices: { seed: 3 }, stock: { seed: 1 } },
      { id: "S2", at: { x: 6, y: 4 }, prices: { bread: 6 }, stock: { bread: 1 } },
      { id: "S3", at: { x: 9, y: 2 }, prices: { wood: 5 }, stock: { wood: 2 } }
    ];
    const shopHeights = [
      [2, 4, 1],
      [6, 4, 1],
      [9, 2, 2]
    ];
    const bridges = [
      { at: { x: 4, y: 5 }, axis: "x" }
    ];
    const canals = [1, 2, 3, 4, 6, 7].map((y) => ({ at: { x: 4, y }, flowDir: "S" }));
    const landmarks = [
      { kind: "bakery", at: { x: 1, y: 1 }, label: "烘培坊" },
      { kind: "windmill", at: { x: 3, y: 1 }, label: "风车", spinOnComplete: true },
      { kind: "house", at: { x: 6, y: 1 }, label: "东巷木屋" },
      { kind: "stall", at: { x: 10, y: 1 }, label: "花果摊" },
      { kind: "house-blue", at: { x: 1, y: 7 }, label: "蓝顶账房" },
      { kind: "crates", at: { x: 6, y: 7 }, label: "木料箱" }
    ];
    const trees = [
      { x: 0, y: 3 },
      { x: 11, y: 2 },
      { x: 11, y: 6 },
      { x: 5, y: 7 }
    ];
    return makeSquareScenario({
      key: "guided-0",
      phase: "guided",
      variant: 0,
      title: "共享预算 · 集市一本账",
      variantTitle: "引导广场 · 桥市与高台木坊（起步 4 宝石）",
      goal: "带着 4 宝石和 1 份面包逛集市：在 S1 买种子(-3)、去 S2 卖面包(+6)、上台阶到 S3 买木材(-5)，最后到总账大厅 R 上报同一本 gems 账本。",
      start: { x: 1, y: 6 },
      startDir: "N",
      hall: { x: 10, y: 3 },
      wallet: 4,
      initialBread: 1,
      expectedBreadSales: 1,
      expectedWallet: 2,
      groundRoadCoords,
      upperRoadCoords,
      waterCoords,
      hillCoords,
      stairs: [{ from: { x: 8, y: 4 }, to: { x: 8, y: 3 } }],
      shops,
      shopHeights,
      bridges,
      canals,
      landmarks,
      trees,
      worldLabels: [
        { at: { x: 1, y: 6 }, text: "集市起点 4宝石" },
        { at: { x: 2, y: 4 }, text: "S1 种子店 3宝石" },
        { at: { x: 6, y: 4 }, text: "S2 面包收购 +6宝石" },
        { at: { x: 9, y: 2 }, text: "S3 木材店 5宝石" },
        { at: { x: 10, y: 3 }, text: "R 总账大厅" }
      ],
      refCommands: [
        "move", "right", "move", "buy_seed",
        "move", "move", "move", "move", "sell_bread",
        "move", "move", "left", "move", "move", "right", "move", "buy_wood",
        "move", "report"
      ],
      hints: [
        "先配置上方【共享账本设置】：记账方式选「一本共享账本（只用 gems）」，买入选「- 价格」，卖出选「+ 价格」。",
        "不要还没卖面包就去买木材（起步 4 宝石买不起 5 宝石木材）；先在 S1 买种子(4→1)，过木桥去 S2 卖面包(1→7)，再上台阶到 S3 买木材(7→2)。",
        "参考路线：前进 → 右转 → 前进 → 买种子 → 前进×4 → 卖面包 → 前进×2 → 左转 → 前进×2 → 右转 → 前进 → 买木材 → 前进 → 上报总账。"
      ]
    });
  }

  function makeScenarioChallenge0() {
    const groundRoadCoords = [
      [2, 6], [3, 6], [4, 6], [5, 6], [6, 6], [6, 5], [6, 4], [6, 3], [6, 2]
    ];
    const upperRoadCoords = [
      [6, 1], [5, 1], [4, 1], [3, 1]
    ];
    const waterCoords = [
      [0, 4], [1, 4], [2, 4], [3, 4], [4, 4], [5, 4], [7, 4], [8, 4], [9, 4], [10, 4], [11, 4]
    ];
    const hillCoords = [
      [1, 1], [8, 1], [10, 2], [1, 7], [9, 6], [2, 2], [0, 2], [10, 0], [11, 5], [8, 7], [4, 0]
    ];
    const shops = [
      { id: "S2", at: { x: 4, y: 5 }, prices: { bread: 9 }, stock: { bread: 1 } },
      { id: "S1", at: { x: 5, y: 2 }, prices: { seed: 4 }, stock: { seed: 1 } },
      { id: "S3", at: { x: 4, y: 0 }, prices: { wood: 6 }, stock: { wood: 2 } }
    ];
    const shopHeights = [
      [4, 5, 1],
      [5, 2, 2],
      [4, 0, 2]
    ];
    const bridges = [
      { at: { x: 6, y: 4 }, axis: "z" }
    ];
    const canals = [1, 2, 3, 5, 7, 8, 9, 10].map((x) => ({ at: { x, y: 4 }, flowDir: "E" }));
    const landmarks = [
      { kind: "bakery", at: { x: 1, y: 1 }, label: "北岸面包坊" },
      { kind: "windmill", at: { x: 8, y: 1 }, label: "风车", spinOnComplete: true },
      { kind: "house", at: { x: 10, y: 2 }, label: "河畔小屋" },
      { kind: "house-blue", at: { x: 1, y: 7 }, label: "南岸蓝屋" },
      { kind: "stall", at: { x: 9, y: 6 }, label: "南市果摊" },
      { kind: "crates", at: { x: 2, y: 2 }, label: "货箱堆" }
    ];
    const trees = [
      { x: 0, y: 2 },
      { x: 10, y: 0 },
      { x: 11, y: 5 },
      { x: 8, y: 7 }
    ];
    return makeSquareScenario({
      key: "challenge-0",
      phase: "challenge",
      variant: 0,
      title: "独立迁移 1 · 先卖后买渡河集市",
      variantTitle: "挑战广场 1 · 纵桥先卖后买（起步 2 宝石）",
      goal: "起步只有 2 宝石和 1 份面包！先到 S2 卖面包(+9)攒够钱，再北跨木桥去 S1 买种子(-4)、登高台去 S3 买木材(-6)，到 R 上报真实 gems。",
      start: { x: 2, y: 6 },
      startDir: "E",
      hall: { x: 3, y: 1 },
      wallet: 2,
      initialBread: 1,
      expectedBreadSales: 1,
      expectedWallet: 1,
      groundRoadCoords,
      upperRoadCoords,
      waterCoords,
      hillCoords,
      stairs: [{ from: { x: 6, y: 2 }, to: { x: 6, y: 1 } }],
      shops,
      shopHeights,
      bridges,
      canals,
      landmarks,
      trees,
      worldLabels: [
        { at: { x: 2, y: 6 }, text: "集市起点 2宝石" },
        { at: { x: 4, y: 5 }, text: "S2 面包收购 +9宝石" },
        { at: { x: 5, y: 2 }, text: "S1 种子店 4宝石" },
        { at: { x: 4, y: 0 }, text: "S3 木材店 6宝石" },
        { at: { x: 3, y: 1 }, text: "R 总账大厅" }
      ],
      refCommands: [
        "move", "move", "sell_bread",
        "move", "move", "left", "move", "move", "move", "move", "buy_seed",
        "move", "left", "move", "move", "buy_wood",
        "move", "report"
      ],
      hints: [
        "起步只有 2 宝石，种子(4)和木材(6)都买不起，必须先在南岸 S2 卖掉面包(2→11)。",
        "北跨纵桥到 (6,2) 紧邻 S1 买种子(11→7)，再向北上台阶到 (6,1)，左转向西到 (4,1) 买木材(7→1)。",
        "同样保持「一本共享账本（只用 gems）」，在 R(3,1) 上报 report(gems) 应为 1。"
      ]
    });
  }

  function makeScenarioChallenge1() {
    const groundRoadCoords = [
      [9, 5], [8, 5], [7, 5], [6, 5], [5, 5], [4, 5], [3, 5], [3, 6]
    ];
    const upperRoadCoords = [
      [10, 2], [10, 3], [10, 4], [10, 5]
    ];
    const waterCoords = [
      [7, 0], [7, 1], [7, 2], [7, 3], [7, 4], [7, 6], [7, 7], [7, 8]
    ];
    const hillCoords = [
      [1, 1], [3, 1], [5, 2], [8, 1], [1, 6], [5, 7], [0, 3], [6, 1], [11, 6], [9, 7], [11, 3]
    ];
    const shops = [
      { id: "S1", at: { x: 11, y: 3 }, prices: { seed: 4 }, stock: { seed: 1 } },
      { id: "S2", at: { x: 9, y: 4 }, prices: { bread: 5 }, stock: { bread: 2 } },
      { id: "S3", at: { x: 4, y: 4 }, prices: { wood: 8 }, stock: { wood: 2 } }
    ];
    const shopHeights = [
      [11, 3, 2],
      [9, 4, 2],
      [4, 4, 1]
    ];
    const bridges = [
      { at: { x: 7, y: 5 }, axis: "x" }
    ];
    const canals = [1, 2, 3, 4, 6, 7].map((y) => ({ at: { x: 7, y }, flowDir: "S" }));
    const landmarks = [
      { kind: "bakery", at: { x: 1, y: 1 }, label: "西坊烘培" },
      { kind: "windmill", at: { x: 3, y: 1 }, label: "北风车", spinOnComplete: true },
      { kind: "house", at: { x: 5, y: 2 }, label: "钟楼小屋" },
      { kind: "house-blue", at: { x: 8, y: 1 }, label: "东台蓝屋" },
      { kind: "stall", at: { x: 1, y: 6 }, label: "西巷市摊" },
      { kind: "crates", at: { x: 5, y: 7 }, label: "储木箱" }
    ];
    const trees = [
      { x: 0, y: 3 },
      { x: 6, y: 1 },
      { x: 11, y: 6 },
      { x: 9, y: 7 }
    ];
    return makeSquareScenario({
      key: "challenge-1",
      phase: "challenge",
      variant: 1,
      title: "独立迁移 2 · 双份面包与高台出发",
      variantTitle: "挑战广场 2 · 双面包收购（起步 5 宝石）",
      goal: "带着 5 宝石和 2 份面包从东高台出发：先在 S1 买种子(-4)，下台阶到 S2 把 2 份面包全部卖出(+5×2)，过桥去 S3 买木材(-8)，最后到 R 上报 gems。",
      start: { x: 10, y: 2 },
      startDir: "S",
      hall: { x: 3, y: 6 },
      wallet: 5,
      initialBread: 2,
      expectedBreadSales: 2,
      expectedWallet: 3,
      groundRoadCoords,
      upperRoadCoords,
      waterCoords,
      hillCoords,
      stairs: [{ from: { x: 10, y: 5 }, to: { x: 9, y: 5 } }],
      shops,
      shopHeights,
      bridges,
      canals,
      landmarks,
      trees,
      worldLabels: [
        { at: { x: 10, y: 2 }, text: "高台起点 5宝石" },
        { at: { x: 11, y: 3 }, text: "S1 种子店 4宝石" },
        { at: { x: 9, y: 4 }, text: "S2 面包收购 +5×2" },
        { at: { x: 4, y: 4 }, text: "S3 木材店 8宝石" },
        { at: { x: 3, y: 6 }, text: "R 总账大厅" }
      ],
      refCommands: [
        "move", "buy_seed",
        "move", "move", "right", "move", "sell_bread", "sell_bread",
        "move", "move", "move", "move", "move", "buy_wood",
        "move", "left", "move", "report"
      ],
      hints: [
        "这关背包里有 2 份面包！在 S1 买种子(5→1)后，只卖 1 份面包(1→6)仍买不起 8 宝石的木材。",
        "在 S2 连续执行两次「卖面包」(1→6→11)，再去 S3 买木材(11→3)，最后左转向南走到 R(3,6)。",
        "确认共用同一个 gems 变量记录全部收支（5 - 4 + 5 + 5 - 8 = 3），在总账大厅上报 3。"
      ]
    });
  }

  function makeScenarioChallenge2() {
    const groundRoadCoords = [
      [1, 1], [2, 1], [2, 2], [2, 3], [2, 4], [2, 5], [3, 5], [4, 5], [5, 5], [6, 5]
    ];
    const upperRoadCoords = [
      [7, 5], [8, 5], [9, 5]
    ];
    const waterCoords = [
      [0, 3], [1, 3], [3, 3], [4, 3], [5, 3], [6, 3], [7, 3], [8, 3], [9, 3], [10, 3], [11, 3]
    ];
    const hillCoords = [
      [5, 1], [8, 1], [10, 1], [1, 5], [10, 6], [1, 7], [0, 2], [6, 2], [4, 7], [11, 4], [8, 4]
    ];
    const shops = [
      { id: "S1", at: { x: 2, y: 0 }, prices: { seed: 4 }, stock: { seed: 1 } },
      { id: "S2", at: { x: 5, y: 6 }, prices: { bread: 9 }, stock: { bread: 1 } },
      { id: "S3", at: { x: 8, y: 4 }, prices: { wood: 7 }, stock: { wood: 2 } }
    ];
    const shopHeights = [
      [2, 0, 1],
      [5, 6, 1],
      [8, 4, 2]
    ];
    const bridges = [
      { at: { x: 2, y: 3 }, axis: "z" }
    ];
    const canals = [1, 3, 4, 5, 6, 7, 8, 9, 10].map((x) => ({ at: { x, y: 3 }, flowDir: "E" }));
    const landmarks = [
      { kind: "bakery", at: { x: 5, y: 1 }, label: "北岸面包坊" },
      { kind: "windmill", at: { x: 8, y: 1 }, label: "东坡风车", spinOnComplete: true },
      { kind: "house", at: { x: 10, y: 1 }, label: "木屋" },
      { kind: "house-blue", at: { x: 1, y: 5 }, label: "蓝顶账房" },
      { kind: "stall", at: { x: 10, y: 6 }, label: "南湾花摊" },
      { kind: "crates", at: { x: 1, y: 7 }, label: "货箱" }
    ];
    const trees = [
      { x: 0, y: 2 },
      { x: 6, y: 2 },
      { x: 4, y: 7 },
      { x: 11, y: 4 }
    ];
    return makeSquareScenario({
      key: "challenge-2",
      phase: "challenge",
      variant: 2,
      title: "独立迁移 3 · 南湾双阶石市",
      variantTitle: "挑战广场 3 · 西北起步纵桥石阶（起步 6 宝石）",
      goal: "带着 6 宝石和 1 份面包从西北出发：S1 买种子(-4) → 南跨木桥 → S2 卖面包(+9) → 东登石阶到 S3 买木材(-7) → R 上报 gems。",
      start: { x: 1, y: 1 },
      startDir: "E",
      hall: { x: 9, y: 5 },
      wallet: 6,
      initialBread: 1,
      expectedBreadSales: 1,
      expectedWallet: 4,
      groundRoadCoords,
      upperRoadCoords,
      waterCoords,
      hillCoords,
      stairs: [{ from: { x: 6, y: 5 }, to: { x: 7, y: 5 } }],
      shops,
      shopHeights,
      bridges,
      canals,
      landmarks,
      trees,
      worldLabels: [
        { at: { x: 1, y: 1 }, text: "集市起点 6宝石" },
        { at: { x: 2, y: 0 }, text: "S1 种子店 4宝石" },
        { at: { x: 5, y: 6 }, text: "S2 面包收购 +9宝石" },
        { at: { x: 8, y: 4 }, text: "S3 木材店 7宝石" },
        { at: { x: 9, y: 5 }, text: "R 总账大厅" }
      ],
      refCommands: [
        "move", "buy_seed",
        "right", "move", "move", "move", "move",
        "left", "move", "move", "move", "sell_bread",
        "move", "move", "move", "buy_wood",
        "move", "report"
      ],
      hints: [
        "起步 6 宝石足够先买 S1 的种子(6→2)，但仍不足以买 7 宝石木材；跨桥后先到 S2 卖面包(2→11)。",
        "继续向东走上石阶 (6,5)→(7,5)，在 (8,5) 买木材(11→4)，再往前一步就到 R(9,5)。",
        "使用共享变量 gems 记录 6 - 4 + 9 - 7 = 4，在 R 上报 4 即可通过。"
      ]
    });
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
      const idx = ((Number(variant) || 0) % SCENARIOS.challenges.length + SCENARIOS.challenges.length) % SCENARIOS.challenges.length;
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

  function sanitizeCommands(rawList, nextIdRef) {
    const out = [];
    for (const item of Array.isArray(rawList) ? rawList.slice(0, MAX_LIMIT) : []) {
      const act = String(item?.action || "").trim();
      if (!Object.prototype.hasOwnProperty.call(ACTIONS, act)) continue;
      const numericId = Number(item?.id);
      const id = Number.isInteger(numericId) && numericId > 0 ? numericId : nextIdRef.value++;
      if (id >= nextIdRef.value) nextIdRef.value = id + 1;
      out.push({ id, action: act });
    }
    return out;
  }

  function draft(p) {
    const target = p && typeof p === "object" ? p : {};
    target.townDrafts = target.townDrafts && typeof target.townDrafts === "object" ? target.townDrafts : {};
    const key = keyFromProgress(target);
    let d = target.townDrafts[key];
    if (!d || typeof d !== "object") {
      d = {
        ledgerMode: "",
        buyRule: "",
        sellRule: "",
        commands: [],
        selected: null,
        nextId: 1,
        undo: null
      };
      target.townDrafts[key] = d;
    }

    const nextIdRef = { value: Math.max(1, Number(d.nextId) || 1) };
    d.ledgerMode = ["shared", "split"].includes(d.ledgerMode) ? d.ledgerMode : "";
    d.buyRule = ["sub", "skip"].includes(d.buyRule) ? d.buyRule : "";
    d.sellRule = ["add", "skip"].includes(d.sellRule) ? d.sellRule : "";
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
            advancedDrafts: copy(p.advancedDrafts || {})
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
      lessonMode: "v22-town-shared-ledger",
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
        shops: copy(s.shops),
        inventory: {
          wood: 0,
          seed: 0,
          wheat: 0,
          bread: s.initialBread,
          letter: 0
        },
        wallet: s.wallet
      },
      worldProps: copy(s.props),
      worldLabels: copy(s.worldLabels),
      allowed: ALLOWED_ACTIONS.slice(),
      limit,
      solution: [],
      solutionFn: [],
      routeChoices: [],
      pythonStudio: null,
      functionEnabled: false,
      townVariantTitle: s.variantTitle,
      semanticConstraints: {
        capability: "shared-gems-ledger",
        startWallet: s.wallet,
        expectedWallet: s.expectedWallet,
        expectedBreadSales: s.expectedBreadSales,
        hall: copy(s.hall),
        shops: s.shops.map((sh) => ({ id: sh.id, at: copy(sh.at), prices: copy(sh.prices), stock: copy(sh.stock) })),
        limit
      },
      faultDescriptor: null,
      townLessonMeta: {
        title: s.title,
        variantTitle: s.variantTitle,
        start: copy(s.start),
        startDir: s.startDir,
        hall: copy(s.hall),
        wallet: s.wallet,
        initialBread: s.initialBread,
        expectedBreadSales: s.expectedBreadSales,
        expectedWallet: s.expectedWallet,
        shops: copy(s.shops),
        bridges: copy(s.bridges),
        stairs: copy(s.stairs),
        landmarks: copy(s.landmarks)
      },
      early: {
        v18: true,
        independent: p.phase === "challenge",
        repairing: false,
        requiresUpload: false,
        key: `${revision}-${p.phase}-${p.variant}`,
        title: s.title,
        goal: s.goal,
        rule: "一本共享账本规则：买入支出(-价格)与卖出收入(+价格)必须读写同一个 gems 变量，使任意时刻 gems 与钱包一致；钱不够或货缺时无法买入。",
        mainStarter: [],
        functionStarter: [],
        faulty: [],
        phaseLabels: ["共享账本引导广场", "独立集市迁移挑战"],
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

  function itemPriceFromMission(m, item) {
    const shops = m?.town?.shops || [];
    for (const shop of shops) {
      if (shop?.prices && Object.prototype.hasOwnProperty.call(shop.prices, item)) {
        const val = Number(shop.prices[item]);
        if (Number.isFinite(val) && val > 0) return val;
      }
    }
    return 0;
  }

  function program(m, d, preview = false) {
    const commands = Array.isArray(d?.commands) ? d.commands : [];
    const limit = Number.isInteger(m?.limit) && m.limit > 0 ? m.limit : DEFAULT_LIMIT;
    const startWallet = Number(m?.town?.wallet ?? 0);

    if (!preview && commands.length === 0) {
      throw new Error("请先从左侧“选择指令”加入移动、买卖与上报卡片。");
    }
    if (!preview && commands.length > limit) {
      throw new Error(`最多放 ${limit} 张指令卡。`);
    }
    if (!preview && !d?.ledgerMode) {
      throw new Error("请先在「共享账本设置」选择记账方式（一本共享账本或两本分账）。");
    }
    if (!preview && !d?.buyRule) {
      throw new Error("请先在「共享账本设置」选择买入花销怎么记账。");
    }
    if (!preview && !d?.sellRule) {
      throw new Error("请先在「共享账本设置」选择卖出收入怎么记账。");
    }

    const lines = [`gems = ${startWallet}`];
    if (d?.ledgerMode === "split") {
      lines.push("income = 0", "spent = 0");
    }

    const seedPrice = itemPriceFromMission(m, "seed");
    const breadPrice = itemPriceFromMission(m, "bread");
    const woodPrice = itemPriceFromMission(m, "wood");
    const steps = [];

    for (let index = 0; index < commands.length; index += 1) {
      const cmd = commands[index];
      const info = ACTIONS[cmd.action];
      if (!info) throw new Error(`第 ${index + 1} 条指令无效。`);
      const startLine = lines.length + 1;
      let codeText = info.code;

      if (cmd.action === "buy_seed" || cmd.action === "buy_wood") {
        const item = info.item;
        const price = item === "seed" ? seedPrice : woodPrice;
        if (d?.ledgerMode === "shared" && d?.buyRule === "sub") {
          lines.push(`if buy("${item}"):`, `    gems = gems - ${price}`);
          codeText = `if buy("${item}"): gems -= ${price}`;
        } else if (d?.ledgerMode === "split" && d?.buyRule === "sub") {
          lines.push(`if buy("${item}"):`, `    spent = spent + ${price}`);
          codeText = `if buy("${item}"): spent += ${price}`;
        } else if (d?.buyRule === "skip") {
          lines.push(`buy("${item}")`);
          codeText = `buy("${item}")  # 未扣减 ${price}`;
        } else {
          lines.push(`buy("${item}")`);
        }
      } else if (cmd.action === "sell_bread") {
        if (d?.ledgerMode === "shared" && d?.sellRule === "add") {
          lines.push('if sell("bread"):', `    gems = gems + ${breadPrice}`);
          codeText = `if sell("bread"): gems += ${breadPrice}`;
        } else if (d?.ledgerMode === "split" && d?.sellRule === "add") {
          lines.push('if sell("bread"):', `    income = income + ${breadPrice}`);
          codeText = `if sell("bread"): income += ${breadPrice}`;
        } else if (d?.sellRule === "skip") {
          lines.push('sell("bread")');
          codeText = `sell("bread")  # 未记入 +${breadPrice}`;
        } else {
          lines.push('sell("bread")');
        }
      } else {
        lines.push(info.code);
      }

      steps.push({
        id: `command-${cmd.id}`,
        commandId: cmd.id,
        index,
        kind: cmd.action,
        label: info.label,
        code: codeText,
        line: startLine,
        endLine: lines.length
      });
    }

    return { source: lines.join("\n"), steps };
  }

  function source(m, d, preview = false) {
    return program(m, d, preview).source;
  }

  async function compile(m, d, Sk = root.Sk) {
    const description = program(m, d, false);
    const runtime = root.CodeQuestPythonRuntime.create({
      Sk,
      initialEnergy: m.energy,
      apiCallLimit: 180,
      allowedFunctions: ALLOWED_FUNCTIONS,
      languageFeatures: LANGUAGE_FEATURES,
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
      const result = await runtime.compile(description.source);
      execution = {
        source: description.source,
        events: result.events,
        finalState: result.finalState,
        error: null
      };
    } catch (error) {
      execution = {
        source: description.source,
        events: error.partialEvents || [],
        finalState: error.partialState || {},
        error: root.CodeQuestPythonRuntime.friendlyErrorMessage(error)
      };
    }

    execution.events = (execution.events || []).map((event) => {
      const step = description.steps.find((s) => event.line >= s.line && event.line <= s.endLine);
      return {
        ...event,
        programStep: step?.id || null,
        stepLabel: step?.label || "账本初始化"
      };
    });
    return execution;
  }

  function compactTown(t) {
    if (!t || typeof t !== "object") return null;
    return {
      wallet: Number(t.wallet ?? 0),
      inventory: t.inventory ? { ...t.inventory } : {},
      purchases: Array.isArray(t.purchases) ? copy(t.purchases) : [],
      sales: Array.isArray(t.sales) ? copy(t.sales) : [],
      shops: (t.shops || []).map((sh) => ({
        id: sh.id,
        at: sh.at ? { x: sh.at.x, y: sh.at.y } : null,
        prices: sh.prices ? { ...sh.prices } : {},
        stock: sh.stock ? { ...sh.stock } : {}
      })),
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
      variables: s.variables ? copy(s.variables) : {},
      reports: Array.isArray(s.reports) ? copy(s.reports) : [],
      town: compactTown(s.town)
    };
  }

  function buildLedgerRows(m, d, rawEvents) {
    const startWallet = Number(m?.town?.wallet ?? 0);
    const rows = [];
    const initGemsEv = rawEvents.find((e) => e.type === "variable" && e.variable?.name === "gems");
    let currentGems = initGemsEv ? Number(initGemsEv.variable.value) : startWallet;
    let currentWallet = startWallet;

    rows.push({
      seq: 0,
      kind: "init",
      actionLabel: "初始建账",
      item: "",
      actualDelta: 0,
      walletAfter: startWallet,
      ledgerVar: "gems",
      ledgerValue: currentGems,
      ledgerDetail: `gems = ${currentGems}`,
      matched: currentGems === startWallet,
      statusText: currentGems === startWallet ? "一致 ✓" : "初始不一致 ×"
    });

    let seq = 1;
    for (let i = 0; i < rawEvents.length; i += 1) {
      const ev = rawEvents[i];
      if (ev.type === "town-buy" || ev.type === "town-sell") {
        const isBuy = ev.type === "town-buy";
        const item = ev.town?.item || "";
        const label = ITEM_LABELS[item] || item;
        const price = Number(ev.town?.price || 0);
        const actionLabel = `${isBuy ? "买入" : "卖出"}${label}`;

        if (ev.failure) {
          rows.push({
            seq: seq++,
            kind: "fail",
            actionLabel,
            item,
            actualDelta: 0,
            walletAfter: Number(ev.town?.wallet ?? currentWallet),
            ledgerVar: "—",
            ledgerValue: currentGems,
            ledgerDetail: `世界拦截：${ev.failure}`,
            matched: false,
            statusText: "交易失败 ×"
          });
          continue;
        }

        const actualDelta = isBuy ? -price : price;
        currentWallet = Number(ev.town?.wallet ?? currentWallet + actualDelta);

        let varEv = null;
        for (let j = i + 1; j < rawEvents.length; j += 1) {
          const next = rawEvents[j];
          if (next.type === "town-buy" || next.type === "town-sell" || next.type === "report") break;
          if (next.type === "variable" && (!ev.programStep || next.programStep === ev.programStep)) {
            if (["gems", "spent", "income"].includes(next.variable?.name)) {
              varEv = next;
              break;
            }
          }
        }

        let ledgerVar = "未更新";
        let ledgerDetail = `未写入（gems 仍为 ${currentGems}）`;
        if (varEv?.variable?.name === "gems") {
          const prev = Number(varEv.variable.previousValue);
          const nextVal = Number(varEv.variable.value);
          const diff = nextVal - prev;
          currentGems = nextVal;
          ledgerVar = "gems";
          ledgerDetail = `gems: ${prev} → ${nextVal} (${diff >= 0 ? `+${diff}` : diff})`;
        } else if (varEv?.variable) {
          const vName = varEv.variable.name;
          const nextVal = Number(varEv.variable.value);
          ledgerVar = vName;
          ledgerDetail = `分账 ${vName} → ${nextVal}（gems 仍 ${currentGems}）`;
        }

        const matched = Boolean(varEv?.variable?.name === "gems" && currentGems === currentWallet);
        rows.push({
          seq: seq++,
          kind: isBuy ? "buy" : "sell",
          actionLabel,
          item,
          actualDelta,
          walletAfter: currentWallet,
          ledgerVar,
          ledgerValue: currentGems,
          ledgerDetail,
          matched,
          statusText: matched ? "一致 ✓" : `偏差 ${currentGems - currentWallet} ×`
        });
      } else if (ev.type === "report") {
        const reported = Number(ev.report);
        const ok = Number.isFinite(reported)
          && reported === currentWallet
          && d?.ledgerMode === "shared"
          && d?.buyRule === "sub"
          && d?.sellRule === "add";
        rows.push({
          seq: seq++,
          kind: "report",
          actionLabel: "总账上报",
          item: "",
          actualDelta: 0,
          walletAfter: currentWallet,
          ledgerVar: "gems",
          ledgerValue: reported,
          ledgerDetail: `report(gems) = ${reported}`,
          matched: ok,
          statusText: ok ? "对账通过 ✓" : "账实不符 ×"
        });
      }
    }

    return rows;
  }

  function programModel(d) {
    return {
      ledgerMode: d?.ledgerMode || "",
      buyRule: d?.buyRule || "",
      sellRule: d?.sellRule || "",
      commands: (d?.commands || []).map((c) => ({ id: c.id, action: c.action }))
    };
  }

  function assess(m, d, execution, assisted = false) {
    const s = resolveScenarioForMission(m);
    const rawEvents = execution?.events || [];
    const events = rawEvents.map((ev) => ({ ...ev, state: compactState(ev.state) }));
    const finalState = execution?.finalState || {};
    const finalTown = finalState.town || {};
    const purchases = Array.isArray(finalTown.purchases) ? finalTown.purchases.filter((p) => p.ok) : [];
    const sales = Array.isArray(finalTown.sales) ? finalTown.sales.filter((sa) => sa.ok) : [];

    const seedPurchases = purchases.filter((p) => p.item === "seed").length;
    const woodPurchases = purchases.filter((p) => p.item === "wood").length;
    const breadSales = sales.filter((sa) => sa.item === "bread").length;

    const atHall = Boolean(
      Number(finalState.x) === s.hall.x
      && Number(finalState.y) === s.hall.y
    );

    let lastMarketIdx = -1;
    for (let i = rawEvents.length - 1; i >= 0; i -= 1) {
      if ((rawEvents[i].type === "town-buy" || rawEvents[i].type === "town-sell") && !rawEvents[i].failure) {
        lastMarketIdx = i;
        break;
      }
    }

    const reportEvents = rawEvents.filter((e) => e.type === "report");
    const lastReport = reportEvents.at(-1) || null;
    const lastReportIdx = lastReport ? rawEvents.lastIndexOf(lastReport) : -1;
    const reportAtHall = Boolean(
      lastReport
      && Number(lastReport.state?.x) === s.hall.x
      && Number(lastReport.state?.y) === s.hall.y
      && lastReportIdx > lastMarketIdx
    );

    const allTradesDone = Boolean(
      seedPurchases >= 1
      && woodPurchases >= 1
      && breadSales >= s.expectedBreadSales
      && Number(finalTown.wallet) === s.expectedWallet
    );

    const worldSuccess = Boolean(
      !execution?.error
      && allTradesDone
      && atHall
      && reportAtHall
    );

    const ledgerRows = buildLedgerRows(m, d, rawEvents);
    const marketRows = ledgerRows.filter((row) => row.kind === "buy" || row.kind === "sell");
    const allMarketRowsSynced = marketRows.length >= 3 && marketRows.every((row) => row.matched);
    const reportedGems = lastReport ? Number(lastReport.report) : null;
    const finalWallet = Number(finalTown.wallet ?? m.town?.wallet ?? 0);
    const splitVarUsed = rawEvents.some(
      (e) => e.type === "variable" && (e.variable?.name === "income" || e.variable?.name === "spent")
    );

    const conceptSuccess = Boolean(
      worldSuccess
      && d?.ledgerMode === "shared"
      && d?.buyRule === "sub"
      && d?.sellRule === "add"
      && !splitVarUsed
      && reportedGems === finalWallet
      && Number(finalState.variables?.gems) === finalWallet
      && allMarketRowsSynced
    );

    const failEvent = [...rawEvents].reverse().find((e) => e.failure);
    const errorCode = failEvent?.failure || finalTown.lastFailure?.code || "";

    let failure = "";
    if (execution?.error) {
      if (errorCode === "no-gems") {
        failure = `宝石不够！${execution.error} 请先卖面包赚取足够宝石，再买更贵的货物或控制预算。`;
      } else if (errorCode === "out-of-stock") {
        failure = `商店已经缺货（stock = 0）！${execution.error}`;
      } else if (errorCode === "no-shop") {
        failure = "请让 Nova 走到商店旁（相邻一格）再执行 buy() 或 sell()。";
      } else {
        failure = execution.error;
      }
    } else if (!worldSuccess) {
      if (seedPurchases < 1 || breadSales < s.expectedBreadSales || woodPurchases < 1) {
        const missing = [];
        if (seedPurchases < 1) missing.push('S1 买种子 buy("seed")');
        if (breadSales < s.expectedBreadSales) missing.push(`S2 卖面包 sell("bread") ×${s.expectedBreadSales}`);
        if (woodPurchases < 1) missing.push('S3 买木材 buy("wood")');
        failure = `集市采购与出售尚未完成，还差：${missing.join("、")}。`;
      } else if (!atHall) {
        failure = `交易已完成，请继续走到总账大厅 R (${s.hall.x}, ${s.hall.y}) 并执行上报总账 report(gems)。`;
      } else if (!reportAtHall) {
        failure = "已到达总账大厅 R，但还没有在完成全部交易后调用「上报总账 report(gems)」。";
      } else {
        failure = "集市交易结果与预期不一致，请检查购买与出售次数。";
      }
    } else if (!conceptSuccess) {
      if (d?.ledgerMode === "split" || splitVarUsed) {
        failure = `虽然世界交易全部跑完了，但你使用了两本分账（spent / income），没有用同一个 gems 变量记一本账！上报 gems = ${reportedGems}，实际钱包 = ${finalWallet}。`;
      } else if (d?.buyRule === "skip") {
        failure = `虽然世界交易全部跑完了，但买入花销没有从 gems 扣除！上报 gems = ${reportedGems}，实际钱包 = ${finalWallet}。`;
      } else if (d?.sellRule === "skip") {
        failure = `虽然世界交易全部跑完了，但卖出收入没有加到 gems！上报 gems = ${reportedGems}，实际钱包 = ${finalWallet}。`;
      } else {
        failure = `账本变量 gems（上报 ${reportedGems}）与世界钱包（${finalWallet}）对不上，请检查账本设置。`;
      }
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
      ledgerMode: d?.ledgerMode || "",
      buyRule: d?.buyRule || "",
      sellRule: d?.sellRule || "",
      startWallet: Number(m.town?.wallet ?? 0),
      expectedWallet: s.expectedWallet,
      finalWallet,
      reportedGems,
      finalLedgerGems: finalState.variables?.gems ?? null,
      finalIncome: finalState.variables?.income ?? null,
      finalSpent: finalState.variables?.spent ?? null,
      ledgerRows,
      town: {
        wallet: finalWallet,
        inventory: finalTown.inventory ? { ...finalTown.inventory } : {},
        purchases: copy(purchases),
        sales: copy(sales),
        atHall,
        reportAtHall
      },
      source: execution?.source || "",
      events: copy(events),
      programModel: model,
      programVersion: E().canonical(model),
      ruleVersion: E().canonical({ capability: "shared-gems-ledger" }),
      practiceOnly: false,
      program: [],
      routeProgram: [],
      path: [],
      trace: [],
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
      ledgerMode: d.ledgerMode,
      buyRule: d.buyRule,
      sellRule: d.sellRule,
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
      if (field === "ledgerMode") {
        const next = ["shared", "split"].includes(value) ? value : "";
        if (d.ledgerMode === next) return { reset: false, notice: "" };
        remember(d);
        d.ledgerMode = next;
        return { reset: true, notice: "" };
      }
      if (field === "buyRule") {
        const next = ["sub", "skip"].includes(value) ? value : "";
        if (d.buyRule === next) return { reset: false, notice: "" };
        remember(d);
        d.buyRule = next;
        return { reset: true, notice: "" };
      }
      if (field === "sellRule") {
        const next = ["add", "skip"].includes(value) ? value : "";
        if (d.sellRule === next) return { reset: false, notice: "" };
        remember(d);
        d.sellRule = next;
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
        d.ledgerMode = d.undo.ledgerMode || "";
        d.buyRule = d.undo.buyRule || "";
        d.sellRule = d.undo.sellRule || "";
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

    if (action === "add" && Object.prototype.hasOwnProperty.call(ACTIONS, value)) {
      const index = d.commands.findIndex((c) => c.id === d.selected);
      if (index < 0 && d.commands.length >= limit) {
        return { reset: false, notice: `最多放 ${limit} 张指令卡。` };
      }
      remember(d);
      const id = index >= 0 ? d.commands[index].id : d.nextId++;
      const item = { id, action: value };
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
      return "先设置一本共享账本规则（buy 扣 gems、sell 加 gems），再沿集市路线完成买卖并在总账大厅 report(gems)。";
    }
    if (!attempt.success) {
      return attempt.failure || "对照下方「一本账对照表」检查 gems 变量与实际钱包的偏差，调整后再运行。";
    }
    if (p.mastered) {
      return "第 18 课已掌握！不同起步钱包与买卖顺序下，你都能用同一个 gems 变量把集市收支记成一本准账。";
    }
    if (m.early?.independent) {
      return attempt.assisted
        ? "本图已完成，但之前看过强提示。点“换一个等价版本”独立记账通关即可掌握。"
        : "独立集市迁移完成！";
    }
    return attempt.assisted
      ? "引导集市已完成！点“下一步：独立集市迁移挑战”自己独立完成一次即可掌握。"
      : "集市收支全部对账一致！点“下一步：独立集市迁移挑战”挑战新集市广场。";
  }

  function reference(m, p) {
    const s = resolveScenarioForMission(m);
    const d = draft(p);
    remember(d);
    d.ledgerMode = "shared";
    d.buyRule = "sub";
    d.sellRule = "add";
    d.commands = (s.refCommands || []).map((action, index) => ({
      id: index + 1,
      action
    }));
    d.nextId = d.commands.length + 1;
    d.selected = null;
    return d;
  }

  const adapter = {
    revision,
    LESSON_NO,
    DEFAULT_LIMIT,
    MAX_LIMIT,
    ACTIONS,
    ALLOWED_ACTIONS,
    LEDGER_MODES,
    BUY_RULES,
    SELL_RULES,
    scenario,
    program,
    mission,
    draft,
    source: (m, d) => source(m, d, false),
    compile,
    assess,
    record,
    reconcile,
    render: (m, p, context = {}) => root.CodeQuestTownLesson18UI.render(m, p, context),
    builder: (m, p, context = {}) => root.CodeQuestTownLesson18UI.builder(m, p, context),
    edit,
    feedback,
    reference
  };

  root.CodeQuestTownLesson18 = adapter;
  root.CodeQuestStructuredLessons.supersede(LESSON_NO, adapter);
  root.CodeQuestStructuredLessons.registerVariant("2.2", LESSON_NO, adapter);
})(typeof globalThis !== "undefined" ? globalThis : window);
