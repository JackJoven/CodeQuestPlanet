// 归属工单：11 · 阶段 3（集市经济）（第 24 课 · 阶段 3 综合 · 集市调度日 · 课程适配器）
// PRD 第 5 节对应行：| 24 | 阶段综合 | 集市调度日：清单 + 价目表 + 库存 + 函数 | — | 各项分别有证据 | 缺货时仍派发 |
(function (root) {
  "use strict";

  const LESSON_NO = 24;
  const revision = "2.2-24.1";
  const FUNCTION_NAME = "dispatch_order";
  const DEFAULT_MAIN_LIMIT = 12;
  const MAX_MAIN_LIMIT = 24;
  const DEFAULT_FN_LIMIT = 8;
  const MAX_FN_LIMIT = 14;
  const MAX_ORDERS_LEN = 8;
  const MAX_LOOP_BODY = 6;
  const MAX_BRANCH_BODY = 6;

  const ACTIONS = {
    for_orders: { label: "遍历订单清单", code: "for item in orders:", kind: "logic" },
    dispatch_call: { label: "调用派发函数", code: `gems += ${FUNCTION_NAME}(item)`, kind: "logic" },
    inline_dispatch: { label: "直接内联派发", code: "# 不调用函数直接派发", kind: "dispatch" },
    return_hub: { label: "回总台", code: "return_hub()", kind: "motion" },
    report: { label: "上报总账", code: "report(gems, unfilled)", kind: "ledger" },
    stock_if: { label: "库存守卫分支", code: "if stock.get(item, 0) > 0: ... else: ...", kind: "logic" },
    lookup_route: { label: "查路线", code: "route = routes[item]", kind: "data" },
    dispatch_sell: { label: "派发并售卖", code: "deliver_task + sell(item)", kind: "market" },
    deliver_slip: { label: "投递回执", code: 'deliver(route["shopId"])', kind: "mail" },
    update_ledger: { label: "减库存记账", code: "stock[item] -= 1; filled; gems", kind: "ledger" },
    mark_unfilled: { label: "标记缺货", code: "unfilled.append(item)", kind: "guard" }
  };

  const MAIN_ALLOWED = ["for_orders", "dispatch_call", "inline_dispatch", "return_hub", "report"];
  const LOOP_BODY_ALLOWED = ["dispatch_call", "inline_dispatch", "return_hub"];
  const FUNCTION_ALLOWED = ["stock_if", "lookup_route", "dispatch_sell", "deliver_slip", "update_ledger", "mark_unfilled"];
  const FN_THEN_ALLOWED = ["lookup_route", "dispatch_sell", "deliver_slip", "update_ledger"];
  const FN_ELSE_ALLOWED = ["mark_unfilled", "dispatch_sell"];

  const TRAVERSAL_MODES = [
    { value: "orders", label: "遍历当前 orders 清单（for item in orders）" },
    { value: "fixed", label: "写死固定清单（不跟随 orders 变化）" }
  ];

  const LOOKUP_MODES = [
    { value: "dict", label: "按 item 查表（routes[item] 与 prices[item]）" },
    { value: "fixed", label: "写死第 1 座铺位与固定价格" }
  ];

  const STOCK_GUARDS = [
    { value: "gt0", label: "先检查 stock.get(item, 0) > 0（缺货不派发）" },
    { value: "ignore", label: "忽略库存（True：缺货也直接派发）" }
  ];

  const LEDGER_MODES = [
    { value: "shared", label: "共享账本：扣减 stock[item] 并 gems += prices[item]" },
    { value: "fixed1", label: "账本错误：每单固定加 1 宝石" },
    { value: "nodec", label: "账本错误：派发后忘记 stock[item] -= 1" },
    { value: "split", label: "分账错误：只记 income，不更新 gems" }
  ];

  const ALLOWED_FUNCTIONS = new Set([
    "move",
    "turn_left",
    "turn_right",
    "deliver_task",
    "return_hub",
    "sell",
    "deliver",
    "report",
    "range",
    "len",
    "append",
    "get"
  ]);

  const LANGUAGE_FEATURES = ["functions", "for-loops", "if-else"];

  const copy = (value) => JSON.parse(JSON.stringify(value));
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const hasOwn = (obj, key) => Boolean(obj && typeof obj === "object" && Object.prototype.hasOwnProperty.call(obj, key));
  const E = () => root.CodeQuestEvidence;

  function py(value) {
    return JSON.stringify(value)
      .replace(/\btrue\b/g, "True")
      .replace(/\bfalse\b/g, "False")
      .replace(/\bnull\b/g, "None");
  }

  function applyMarketGrid(width, height, roadCoords, waterCoords, start, hub) {
    const road = new Set(roadCoords.map(([x, y]) => `${x},${y}`));
    const water = new Set(waterCoords.map(([x, y]) => `${x},${y}`));
    const startKey = `${start.x},${start.y}`;
    const hubKey = `${hub.x},${hub.y}`;
    const rows = [];
    for (let y = 0; y < height; y += 1) {
      let row = "";
      for (let x = 0; x < width; x += 1) {
        const key = `${x},${y}`;
        if (key === startKey) row += "S";
        else if (key === hubKey) row += "R";
        else if (water.has(key)) row += "~";
        else if (road.has(key)) row += "s";
        else row += "g";
      }
      rows.push(row);
    }
    return rows;
  }

  function buildIslandTerrain({ grid, groundRoadCoords, upperRoadCoords, hillCoords, stairs }) {
    const groundSet = new Set(groundRoadCoords.map(([x, y]) => `${x},${y}`));
    const upperSet = new Set(upperRoadCoords.map(([x, y]) => `${x},${y}`));
    const hillSet = new Set(hillCoords.map(([x, y]) => `${x},${y}`));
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

  function simulateExpectedOrders(orders, prices, stock, initialWallet = 0) {
    const simStock = { ...stock };
    const expectedFilled = [];
    const expectedUnfilled = [];
    let expectedWallet = Number(initialWallet || 0);
    for (const item of orders) {
      const avail = Number(simStock[item] || 0);
      if (avail > 0) {
        simStock[item] = avail - 1;
        expectedFilled.push(item);
        expectedWallet += Number(prices[item] || 0);
      } else {
        expectedUnfilled.push(item);
      }
    }
    return { expectedFilled, expectedUnfilled, expectedWallet, expectedEndStock: simStock };
  }

  function makeDispatchScenario({
    key,
    phase,
    variant,
    title,
    variantTitle,
    goal,
    start,
    startDir,
    hub,
    groundRoadCoords,
    upperRoadCoords,
    waterCoords,
    hillCoords,
    stairs,
    bridges,
    canals,
    landmarks,
    trees,
    shops,
    mailboxes,
    orders,
    prices,
    stock,
    routes,
    worldLabels,
    hints
  }) {
    const roadCoords = [...groundRoadCoords, ...upperRoadCoords];
    const grid = applyMarketGrid(12, 9, roadCoords, waterCoords, start, hub);
    const terrain = buildIslandTerrain({
      grid,
      groundRoadCoords,
      upperRoadCoords,
      hillCoords,
      stairs
    });

    const props = [
      ...bridges.map((b) => ({ kind: "plank-bridge", at: copy(b.at), axis: b.axis, variant: "oak" })),
      ...canals.map((c) => ({ kind: "canal", at: copy(c.at), flowDir: c.flowDir, flowing: true })),
      ...landmarks.map((lm) => ({ ...copy(lm), facing: "E" })),
      ...trees.map((t) => ({ kind: "pines", at: copy(t), facing: "E" }))
    ];

    const sim = simulateExpectedOrders(orders, prices, stock, 0);
    const inventory = {
      wood: 0,
      seed: 0,
      wheat: 0,
      bread: 0,
      letter: sim.expectedFilled.length
    };
    for (const [item, count] of Object.entries(stock)) {
      inventory[item] = Number(count || 0);
    }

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
      hub,
      energy: 80,
      limit: DEFAULT_MAIN_LIMIT,
      fnLimit: DEFAULT_FN_LIMIT,
      terrain,
      shops,
      mailboxes,
      inventory,
      initialWallet: 0,
      orders,
      prices,
      stock,
      routes,
      expectedFilled: sim.expectedFilled,
      expectedUnfilled: sim.expectedUnfilled,
      expectedWallet: sim.expectedWallet,
      expectedEndStock: sim.expectedEndStock,
      bridges,
      stairs,
      canals,
      landmarks,
      trees,
      props,
      worldLabels,
      hints
    };
  }

  function makeScenarioGuided() {
    const groundRoadCoords = [
      [1, 3], [2, 3], [2, 4], [2, 5], [3, 5], [4, 5], [5, 5],
      [6, 5], [7, 5], [8, 5], [9, 5], [6, 4], [6, 3], [6, 2]
    ];
    const upperRoadCoords = [[9, 4], [9, 3], [8, 3]];
    const waterCoords = [[5, 0], [5, 1], [5, 2], [5, 3], [5, 4], [5, 6], [5, 7], [5, 8]];
    const hillCoords = [
      [1, 1], [3, 1], [10, 1], [10, 6], [1, 7], [4, 7], [0, 1], [0, 7], [11, 2], [11, 7], [8, 2]
    ];
    const shops = [
      { id: "S1", at: { x: 3, y: 4 }, prices: { "面包": 4 }, stock: { "面包": 1 } },
      { id: "S2", at: { x: 7, y: 2 }, prices: { "麦粒": 3, "种子": 2 }, stock: { "麦粒": 1, "种子": 0 } },
      { id: "S3", at: { x: 8, y: 2 }, prices: { "木材": 5 }, stock: { "木材": 1 } }
    ];
    const mailboxes = [
      { id: "M1", at: { x: 3, y: 6 }, address: "S1" },
      { id: "M2", at: { x: 6, y: 1 }, address: "S2" },
      { id: "M3", at: { x: 7, y: 3 }, address: "S3" }
    ];
    return makeDispatchScenario({
      key: "guided-0",
      phase: "guided",
      variant: 0,
      title: "阶段 3 综合 · 集市调度日",
      variantTitle: "引导岛 · 桥畔集市总调度（1 项缺货）",
      goal: "整理今日 orders 订单清单，在【蓝图】编写带参函数 def dispatch_order(item): 检查 stock.get(item, 0) > 0：有货才去对应店铺 sell(item) 并更新 stock 与 gems；缺货时绝不派发，直接记入 unfilled，回总台 R 上报。",
      start: { x: 1, y: 3 },
      startDir: "E",
      hub: { x: 2, y: 3 },
      groundRoadCoords,
      upperRoadCoords,
      waterCoords,
      hillCoords,
      stairs: [{ from: { x: 9, y: 5 }, to: { x: 9, y: 4 } }],
      bridges: [{ at: { x: 5, y: 5 }, axis: "x" }],
      canals: [1, 2, 3, 4, 6, 7].map((y) => ({ at: { x: 5, y }, flowDir: "S" })),
      landmarks: [
        { kind: "bakery", at: { x: 1, y: 1 }, label: "中央烘焙坊" },
        { kind: "windmill", at: { x: 3, y: 1 }, label: "西岸风车", spinOnComplete: true },
        { kind: "blacksmith", at: { x: 10, y: 1 }, label: "高台铁匠铺" },
        { kind: "house", at: { x: 10, y: 6 }, label: "东巷木屋" },
        { kind: "stall", at: { x: 1, y: 7 }, label: "南市果摊" },
        { kind: "crates", at: { x: 4, y: 7 }, label: "木料箱" }
      ],
      trees: [{ x: 0, y: 1 }, { x: 0, y: 7 }, { x: 11, y: 2 }, { x: 11, y: 7 }],
      shops,
      mailboxes,
      orders: ["面包", "麦粒", "种子", "木材"],
      prices: { "面包": 4, "麦粒": 3, "种子": 2, "木材": 5 },
      stock: { "面包": 1, "麦粒": 1, "种子": 0, "木材": 1 },
      routes: {
        "面包": { x: 3, y: 5, shopId: "S1" },
        "麦粒": { x: 6, y: 2, shopId: "S2" },
        "种子": { x: 6, y: 2, shopId: "S2" },
        "木材": { x: 8, y: 3, shopId: "S3" }
      },
      worldLabels: [
        { at: { x: 2, y: 3 }, text: "R 总调度台" },
        { at: { x: 3, y: 4 }, text: "S1 面包 4宝石" },
        { at: { x: 7, y: 2 }, text: "S2 麦粒3/种子缺" },
        { at: { x: 8, y: 2 }, text: "S3 木材 5宝石" }
      ],
      hints: [
        "先把「今日集市订单」依次排入清单（面包 → 麦粒 → 种子 → 木材），并配置下方 4 项调度规则（遍历 orders、查字典、stock.get(item, 0) > 0、共享 gems 账本）。",
        "切换到【蓝图】编写 def dispatch_order(item):：加入「库存守卫分支」，有货分支放入 查路线 → 派发并售卖 → 投递回执 → 减库存记账；缺货分支只放「标记缺货」。",
        "回到【主程序】依次加入：遍历订单清单（循环体内放入「调用派发函数 dispatch_order(item)」）→ 回总台 → 上报总账。"
      ]
    });
  }

  function makeScenarioChallenge0() {
    const groundRoadCoords = [
      [2, 6], [3, 6], [4, 6], [5, 6], [6, 6], [6, 7], [7, 7], [8, 7],
      [6, 5], [6, 4], [6, 3], [6, 2], [7, 2], [8, 2]
    ];
    const upperRoadCoords = [[5, 2], [4, 2], [4, 1]];
    const waterCoords = [
      [0, 4], [1, 4], [2, 4], [3, 4], [4, 4], [5, 4],
      [7, 4], [8, 4], [9, 4], [10, 4], [11, 4]
    ];
    const hillCoords = [
      [1, 1], [10, 2], [1, 7], [10, 6], [5, 7], [2, 2], [0, 1], [11, 1], [0, 7], [11, 7], [4, 0], [3, 1]
    ];
    const shops = [
      { id: "S1", at: { x: 9, y: 7 }, prices: { "木材": 6 }, stock: { "木材": 1 } },
      { id: "S2", at: { x: 9, y: 2 }, prices: { "面包": 4 }, stock: { "面包": 2 } },
      { id: "S3", at: { x: 4, y: 0 }, prices: { "麦粒": 5, "种子": 3 }, stock: { "麦粒": 1, "种子": 0 } }
    ];
    const mailboxes = [
      { id: "M1", at: { x: 8, y: 8 }, address: "S1" },
      { id: "M2", at: { x: 8, y: 1 }, address: "S2" },
      { id: "M3", at: { x: 3, y: 1 }, address: "S3" }
    ];
    return makeDispatchScenario({
      key: "challenge-0",
      phase: "challenge",
      variant: 0,
      title: "独立迁移 1 · 纵桥复购与库存消耗",
      variantTitle: "挑战岛 1 · 纵桥集市（含售罄复购与零库存）",
      goal: "订单中出现了两次「木材」（库存只有 1）和零库存「种子」！确保第一次派发「木材」后实时扣减 stock[item] -= 1，第二次遇到「木材」与「种子」都安全进入 unfilled。",
      start: { x: 2, y: 6 },
      startDir: "E",
      hub: { x: 3, y: 6 },
      groundRoadCoords,
      upperRoadCoords,
      waterCoords,
      hillCoords,
      stairs: [{ from: { x: 6, y: 2 }, to: { x: 5, y: 2 } }],
      bridges: [{ at: { x: 6, y: 4 }, axis: "z" }],
      canals: [1, 2, 3, 5, 7, 8, 9, 10].map((x) => ({ at: { x, y: 4 }, flowDir: "E" })),
      landmarks: [
        { kind: "bakery", at: { x: 1, y: 1 }, label: "北岸烘焙坊" },
        { kind: "windmill", at: { x: 10, y: 2 }, label: "东坡风车", spinOnComplete: true },
        { kind: "blacksmith", at: { x: 1, y: 7 }, label: "南岸铁匠铺" },
        { kind: "house", at: { x: 10, y: 6 }, label: "南村木屋" },
        { kind: "stall", at: { x: 5, y: 7 }, label: "木桥杂货摊" },
        { kind: "crates", at: { x: 2, y: 2 }, label: "储木箱" }
      ],
      trees: [{ x: 0, y: 1 }, { x: 11, y: 1 }, { x: 0, y: 7 }, { x: 11, y: 7 }],
      shops,
      mailboxes,
      orders: ["木材", "面包", "木材", "麦粒", "种子"],
      prices: { "木材": 6, "面包": 4, "麦粒": 5, "种子": 3 },
      stock: { "木材": 1, "面包": 2, "麦粒": 1, "种子": 0 },
      routes: {
        "木材": { x: 8, y: 7, shopId: "S1" },
        "面包": { x: 8, y: 2, shopId: "S2" },
        "麦粒": { x: 4, y: 1, shopId: "S3" },
        "种子": { x: 4, y: 1, shopId: "S3" }
      },
      worldLabels: [
        { at: { x: 3, y: 6 }, text: "R 总调度台" },
        { at: { x: 9, y: 7 }, text: "S1 木材6(余1)" },
        { at: { x: 9, y: 2 }, text: "S2 面包4(余2)" },
        { at: { x: 4, y: 0 }, text: "S3 麦粒5/种子缺" }
      ],
      hints: [
        "注意今日订单有 5 项：木材 → 面包 → 木材 → 麦粒 → 种子；不要漏掉第二个「木材」。",
        "因为「木材」只有 1 份库存，第一次派发后必须执行 stock[item] -= 1，这样第二单「木材」才会进 unfilled。",
        "最终应成交 3 单（15 宝石），unfilled 应为 [\"木材\", \"种子\"]。"
      ]
    });
  }

  function makeScenarioChallenge1() {
    const groundRoadCoords = [
      [10, 2], [10, 3], [10, 4], [10, 5], [9, 5], [8, 5], [7, 5],
      [6, 5], [5, 5], [4, 5], [3, 5], [3, 6], [3, 4], [3, 3], [2, 3]
    ];
    const upperRoadCoords = [[9, 6], [9, 7], [10, 7]];
    const waterCoords = [[7, 0], [7, 1], [7, 2], [7, 3], [7, 4], [7, 6], [7, 7], [7, 8]];
    const hillCoords = [
      [1, 1], [5, 2], [8, 1], [1, 5], [5, 7], [11, 5], [0, 2], [6, 1], [11, 1], [11, 6], [10, 6], [11, 7]
    ];
    const shops = [
      { id: "S1", at: { x: 10, y: 6 }, prices: { "麦粒": 4 }, stock: { "麦粒": 2 } },
      { id: "S2", at: { x: 2, y: 2 }, prices: { "面包": 5, "种子": 3 }, stock: { "面包": 1, "种子": 1 } },
      { id: "S3", at: { x: 2, y: 6 }, prices: { "木材": 7 }, stock: { "木材": 0 } }
    ];
    const mailboxes = [
      { id: "M1", at: { x: 11, y: 7 }, address: "S1" },
      { id: "M2", at: { x: 1, y: 3 }, address: "S2" },
      { id: "M3", at: { x: 4, y: 6 }, address: "S3" }
    ];
    return makeDispatchScenario({
      key: "challenge-1",
      phase: "challenge",
      variant: 1,
      title: "独立迁移 2 · 东岸发车与空仓禁派",
      variantTitle: "挑战岛 2 · 东台发车（S3 空仓木材禁派）",
      goal: "从东岸总调度台 S(10,2) 出发！「麦粒」可连续成交 2 单（库存 2），而西侧 S3「木材」库存为 0（空货箱），绝不可派发前往 S3！",
      start: { x: 10, y: 2 },
      startDir: "S",
      hub: { x: 10, y: 3 },
      groundRoadCoords,
      upperRoadCoords,
      waterCoords,
      hillCoords,
      stairs: [{ from: { x: 9, y: 5 }, to: { x: 9, y: 6 } }],
      bridges: [{ at: { x: 7, y: 5 }, axis: "x" }],
      canals: [1, 2, 3, 4, 6, 7].map((y) => ({ at: { x: 7, y }, flowDir: "S" })),
      landmarks: [
        { kind: "bakery", at: { x: 1, y: 1 }, label: "西坊烘焙" },
        { kind: "windmill", at: { x: 5, y: 2 }, label: "北风车", spinOnComplete: true },
        { kind: "blacksmith", at: { x: 8, y: 1 }, label: "东台铁匠铺" },
        { kind: "house", at: { x: 1, y: 5 }, label: "西巷木屋" },
        { kind: "stall", at: { x: 5, y: 7 }, label: "南货摊" },
        { kind: "crates", at: { x: 11, y: 5 }, label: "东区货箱" }
      ],
      trees: [{ x: 0, y: 2 }, { x: 6, y: 1 }, { x: 11, y: 1 }, { x: 11, y: 6 }],
      shops,
      mailboxes,
      orders: ["麦粒", "木材", "面包", "麦粒", "种子"],
      prices: { "麦粒": 4, "木材": 7, "面包": 5, "种子": 3 },
      stock: { "麦粒": 2, "木材": 0, "面包": 1, "种子": 1 },
      routes: {
        "麦粒": { x: 10, y: 7, shopId: "S1" },
        "面包": { x: 2, y: 3, shopId: "S2" },
        "种子": { x: 2, y: 3, shopId: "S2" },
        "木材": { x: 3, y: 6, shopId: "S3" }
      },
      worldLabels: [
        { at: { x: 10, y: 3 }, text: "R 总调度台" },
        { at: { x: 10, y: 6 }, text: "S1 麦粒4(余2)" },
        { at: { x: 2, y: 2 }, text: "S2 面包5/种子3" },
        { at: { x: 2, y: 6 }, text: "S3 木材缺货(0)" }
      ],
      hints: [
        "本岛 S3「木材」一开场就是 0 库存，3D 货架呈空木箱状态，因此遇到「木材」必须直接记入 unfilled。",
        "「麦粒」有 2 份库存，两次遇到都能通过 stock.get(item, 0) > 0 派发到 S1。",
        "最终成交 4 单（4 + 5 + 4 + 3 = 16 宝石），S3 零派发且 unfilled = [\"木材\"]。"
      ]
    });
  }

  function makeScenarioChallenge2() {
    const groundRoadCoords = [
      [1, 1], [2, 1], [3, 1], [4, 1], [5, 1], [6, 1], [6, 2], [6, 3], [6, 4], [6, 5],
      [5, 5], [4, 5], [3, 5]
    ];
    const upperRoadCoords = [[7, 5], [8, 5], [9, 5]];
    const waterCoords = [
      [0, 3], [1, 3], [2, 3], [3, 3], [4, 3], [5, 3],
      [7, 3], [8, 3], [9, 3], [10, 3], [11, 3]
    ];
    const hillCoords = [
      [8, 1], [10, 1], [1, 5], [1, 7], [5, 7], [10, 7], [0, 2], [11, 2], [0, 6], [11, 5], [9, 4], [9, 6]
    ];
    const shops = [
      { id: "S1", at: { x: 5, y: 0 }, prices: { "种子": 3 }, stock: { "种子": 1 } },
      { id: "S2", at: { x: 3, y: 6 }, prices: { "面包": 6 }, stock: { "面包": 1 } },
      { id: "S3", at: { x: 9, y: 4 }, prices: { "木材": 8, "麦粒": 5 }, stock: { "木材": 2, "麦粒": 0 } }
    ];
    const mailboxes = [
      { id: "M1", at: { x: 5, y: 2 }, address: "S1" },
      { id: "M2", at: { x: 2, y: 5 }, address: "S2" },
      { id: "M3", at: { x: 9, y: 6 }, address: "S3" }
    ];
    return makeDispatchScenario({
      key: "challenge-2",
      phase: "challenge",
      variant: 2,
      title: "独立迁移 3 · 北湾出发双阶市场",
      variantTitle: "挑战岛 3 · 西北湾双缺货拦截",
      goal: "带着 5 项新订单（种子 → 面包 → 木材 → 种子 → 麦粒）调度全岛：第二个「种子」（库存已耗尽）与「麦粒」（零库存）都不得派发！",
      start: { x: 1, y: 1 },
      startDir: "E",
      hub: { x: 2, y: 1 },
      groundRoadCoords,
      upperRoadCoords,
      waterCoords,
      hillCoords,
      stairs: [{ from: { x: 6, y: 5 }, to: { x: 7, y: 5 } }],
      bridges: [{ at: { x: 6, y: 3 }, axis: "z" }],
      canals: [1, 2, 3, 4, 5, 7, 8, 9, 10].map((x) => ({ at: { x, y: 3 }, flowDir: "E" })),
      landmarks: [
        { kind: "bakery", at: { x: 8, y: 1 }, label: "北岸烘焙坊" },
        { kind: "windmill", at: { x: 10, y: 1 }, label: "东坡风车", spinOnComplete: true },
        { kind: "blacksmith", at: { x: 1, y: 5 }, label: "西湾铁匠铺" },
        { kind: "house", at: { x: 1, y: 7 }, label: "南岸木屋" },
        { kind: "stall", at: { x: 5, y: 7 }, label: "南货摊" },
        { kind: "crates", at: { x: 10, y: 7 }, label: "储备箱" }
      ],
      trees: [{ x: 0, y: 2 }, { x: 11, y: 2 }, { x: 0, y: 6 }, { x: 11, y: 5 }],
      shops,
      mailboxes,
      orders: ["种子", "面包", "木材", "种子", "麦粒"],
      prices: { "种子": 3, "面包": 6, "木材": 8, "麦粒": 5 },
      stock: { "种子": 1, "面包": 1, "木材": 2, "麦粒": 0 },
      routes: {
        "种子": { x: 5, y: 1, shopId: "S1" },
        "面包": { x: 3, y: 5, shopId: "S2" },
        "木材": { x: 9, y: 5, shopId: "S3" },
        "麦粒": { x: 9, y: 5, shopId: "S3" }
      },
      worldLabels: [
        { at: { x: 2, y: 1 }, text: "R 总调度台" },
        { at: { x: 5, y: 0 }, text: "S1 种子3(余1)" },
        { at: { x: 3, y: 6 }, text: "S2 面包6(余1)" },
        { at: { x: 9, y: 4 }, text: "S3 木材8/麦粒缺" }
      ],
      hints: [
        "检查今日订单清单：共 5 项（种子、面包、木材、种子、麦粒），缺一项都不能通过。",
        "第一个「种子」在 S1 成交后库存归 0，第四单再次遇到「种子」与第五单「麦粒」一样不得派发。",
        "回 R(2,1) 上报总账应得 gems = 17（3 + 6 + 8），unfilled = [\"种子\", \"麦粒\"]。"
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
      const idx = Number.isInteger(num) ? ((num % SCENARIOS.challenges.length) + SCENARIOS.challenges.length) % SCENARIOS.challenges.length : 0;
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
    const variant = Number.isInteger(raw) ? ((raw % SCENARIOS.challenges.length) + SCENARIOS.challenges.length) % SCENARIOS.challenges.length : 0;
    return `${phase}-${variant}`;
  }

  function sanitizeActionList(rawList, allowedList, maxLen) {
    const allowed = new Set(allowedList);
    const out = [];
    for (const act of Array.isArray(rawList) ? rawList : []) {
      const s = String(act || "").trim();
      if (allowed.has(s)) out.push(s);
      if (out.length >= maxLen) break;
    }
    return out;
  }

  function sanitizeMainCommands(rawList, nextIdRef) {
    const allowed = new Set(MAIN_ALLOWED);
    const out = [];
    for (const item of Array.isArray(rawList) ? rawList.slice(0, MAX_MAIN_LIMIT) : []) {
      const act = String(item?.action || "").trim();
      if (!allowed.has(act)) continue;
      const numericId = Number(item?.id);
      const id = Number.isInteger(numericId) && numericId > 0 ? numericId : nextIdRef.value++;
      if (id >= nextIdRef.value) nextIdRef.value = id + 1;
      if (act === "for_orders") {
        out.push({
          id,
          action: "for_orders",
          body: sanitizeActionList(item?.body, LOOP_BODY_ALLOWED, MAX_LOOP_BODY)
        });
      } else {
        out.push({ id, action: act });
      }
    }
    return out;
  }

  function sanitizeDefCommands(rawList, nextIdRef) {
    const allowed = new Set(FUNCTION_ALLOWED);
    const out = [];
    for (const item of Array.isArray(rawList) ? rawList.slice(0, MAX_FN_LIMIT) : []) {
      const act = String(item?.action || "").trim();
      if (!allowed.has(act)) continue;
      const numericId = Number(item?.id);
      const id = Number.isInteger(numericId) && numericId > 0 ? numericId : nextIdRef.value++;
      if (id >= nextIdRef.value) nextIdRef.value = id + 1;
      if (act === "stock_if") {
        out.push({
          id,
          action: "stock_if",
          thenBody: sanitizeActionList(item?.thenBody, FN_THEN_ALLOWED, MAX_BRANCH_BODY),
          elseBody: sanitizeActionList(item?.elseBody, FN_ELSE_ALLOWED, MAX_BRANCH_BODY)
        });
      } else {
        out.push({ id, action: act });
      }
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
        orders: [],
        traversalMode: "",
        lookupMode: "",
        stockGuard: "",
        ledgerMode: "",
        definition: [],
        commands: [],
        activeTab: "main",
        selected: null,
        selectedFunction: null,
        nextId: 1,
        undo: null
      };
      target.townDrafts[key] = d;
    }

    const nextIdRef = { value: Math.max(1, Number(d.nextId) || 1) };
    d.orders = Array.isArray(d.orders)
      ? d.orders.filter((item) => typeof item === "string" && item.trim()).slice(0, MAX_ORDERS_LEN)
      : [];
    d.traversalMode = TRAVERSAL_MODES.some((opt) => opt.value === d.traversalMode) ? d.traversalMode : "";
    d.lookupMode = LOOKUP_MODES.some((opt) => opt.value === d.lookupMode) ? d.lookupMode : "";
    d.stockGuard = STOCK_GUARDS.some((opt) => opt.value === d.stockGuard) ? d.stockGuard : "";
    d.ledgerMode = LEDGER_MODES.some((opt) => opt.value === d.ledgerMode) ? d.ledgerMode : "";
    d.definition = sanitizeDefCommands(d.definition, nextIdRef);
    d.commands = sanitizeMainCommands(d.commands, nextIdRef);
    d.nextId = nextIdRef.value;
    d.activeTab = d.activeTab === "function" ? "function" : "main";
    d.selected = d.commands.some((c) => c.id === d.selected) ? d.selected : null;
    d.selectedFunction = d.definition.some((c) => c.id === d.selectedFunction) ? d.selectedFunction : null;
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
            dataDrafts: copy(p.dataDrafts || {})
          }
        };
      }
      p.contentRevision = revision;
      p.phase = "guided";
      p.variant = 0;
      p.townDrafts = {};
      p.dataDrafts = {};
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
      lessonMode: "v22-town-stage3-dispatch-capstone",
      grid: s.grid.slice(),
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
        mailboxes: copy(s.mailboxes),
        inventory: copy(s.inventory),
        wallet: s.initialWallet
      },
      data: {
        orders: copy(s.orders),
        prices: copy(s.prices),
        stock: copy(s.stock),
        routes: copy(s.routes),
        hub: [s.hub.x, s.hub.y],
        expectedFilled: copy(s.expectedFilled),
        expectedUnfilled: copy(s.expectedUnfilled),
        expectedWallet: s.expectedWallet
      },
      worldProps: copy(s.props),
      worldLabels: copy(s.worldLabels),
      allowed: MAIN_ALLOWED.slice(),
      limit,
      fnLimit: s.fnLimit,
      solution: [],
      solutionFn: [],
      routeChoices: [],
      pythonStudio: null,
      functionEnabled: true,
      townVariantTitle: s.variantTitle,
      semanticConstraints: {
        capability: "stage3-integrated-market-dispatch-4modules",
        functionName: FUNCTION_NAME,
        orders: copy(s.orders),
        prices: copy(s.prices),
        stock: copy(s.stock),
        routes: copy(s.routes),
        hub: copy(s.hub),
        expectedWallet: s.expectedWallet,
        limit,
        fnLimit: s.fnLimit
      },
      faultDescriptor: null,
      townLessonMeta: {
        title: s.title,
        variantTitle: s.variantTitle,
        start: copy(s.start),
        startDir: s.startDir,
        hub: copy(s.hub),
        bridges: copy(s.bridges),
        stairs: copy(s.stairs),
        canals: copy(s.canals),
        landmarks: copy(s.landmarks),
        trees: copy(s.trees),
        shops: copy(s.shops),
        mailboxes: copy(s.mailboxes)
      },
      early: {
        v18: true,
        independent: p.phase === "challenge",
        repairing: false,
        requiresUpload: false,
        key: `${revision}-${p.phase}-${p.variant}`,
        title: s.title,
        goal: s.goal,
        rule: "四项能力缺一不可：遍历当前 orders 列表、按 item 查字典 routes/prices、经由 def dispatch_order(item): 派发，并守卫 stock.get(item, 0) > 0（缺货时绝不派发，记入 unfilled，gems 与钱包一致）。",
        mainStarter: [],
        functionStarter: [],
        faulty: [],
        phaseLabels: ["集市调度引导岛", "独立调度迁移岛"],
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

  function emitFnStepLines(action, indent, d, firstRoute, firstPrice, inFunction) {
    if (action === "lookup_route") {
      if (d.lookupMode === "fixed") {
        return [`${indent}route = ${py({ x: firstRoute.x, y: firstRoute.y, shopId: firstRoute.shopId })}`];
      }
      return [`${indent}route = routes[item]`];
    }
    if (action === "dispatch_sell") {
      return [
        `${indent}deliver_task(item, [route["x"], route["y"]])`,
        `${indent}sell(item)`
      ];
    }
    if (action === "deliver_slip") {
      return [`${indent}deliver(route["shopId"])`];
    }
    if (action === "update_ledger") {
      const priceExpr = d.lookupMode === "fixed"
        ? String(firstPrice)
        : d.ledgerMode === "fixed1"
          ? "1"
          : "prices[item]";
      const lines = [];
      if (d.ledgerMode !== "nodec") {
        lines.push(`${indent}stock[item] = stock[item] - 1`);
      }
      lines.push(`${indent}filled.append(item)`);
      if (inFunction) {
        lines.push(`${indent}earned = ${priceExpr}`);
      } else if (d.ledgerMode === "split") {
        lines.push(`${indent}income = income + ${priceExpr}`);
      } else {
        lines.push(`${indent}gems = gems + ${priceExpr}`);
      }
      return lines;
    }
    if (action === "mark_unfilled") {
      return [`${indent}unfilled.append(item)`];
    }
    return [`${indent}earned = earned`];
  }

  function emitInlineDispatchLines(indent, d, firstRoute, firstPrice) {
    const condExpr = d.stockGuard === "ignore" ? "True" : "stock.get(item, 0) > 0";
    const lines = [`${indent}if ${condExpr}:`];
    lines.push(...emitFnStepLines("lookup_route", `${indent}    `, d, firstRoute, firstPrice, false));
    lines.push(...emitFnStepLines("dispatch_sell", `${indent}    `, d, firstRoute, firstPrice, false));
    lines.push(...emitFnStepLines("deliver_slip", `${indent}    `, d, firstRoute, firstPrice, false));
    lines.push(...emitFnStepLines("update_ledger", `${indent}    `, d, firstRoute, firstPrice, false));
    lines.push(`${indent}else:`);
    lines.push(...emitFnStepLines("mark_unfilled", `${indent}    `, d, firstRoute, firstPrice, false));
    return lines;
  }

  function describeProgram(m, d, preview = false) {
    const s = resolveScenarioForMission(m);
    const limit = Number.isInteger(m?.limit) && m.limit > 0 ? m.limit : DEFAULT_MAIN_LIMIT;
    const fnLimit = Number.isInteger(m?.fnLimit) && m.fnLimit > 0 ? m.fnLimit : DEFAULT_FN_LIMIT;
    const orders = Array.isArray(d?.orders) ? d.orders : [];
    const defList = Array.isArray(d?.definition) ? d.definition : [];
    const cmdList = Array.isArray(d?.commands) ? d.commands : [];

    if (!preview) {
      if (!orders.length) throw new Error("请先在「今日集市订单」加入要调度的商品。");
      if (!d?.traversalMode) throw new Error("请先在「调度规则配置」选择清单遍历来源。");
      if (!d?.lookupMode) throw new Error("请先在「调度规则配置」选择字典查表方式。");
      if (!d?.stockGuard) throw new Error("请先在「调度规则配置」选择库存守卫条件。");
      if (!d?.ledgerMode) throw new Error("请先在「调度规则配置」选择宝石账本记账方式。");
      if (!cmdList.length) throw new Error("请先从左侧“选择指令”加入循环、回总台与上报卡片。");
      if (cmdList.length > limit) throw new Error(`主程序最多放 ${limit} 张指令卡。`);
      if (defList.length > fnLimit) throw new Error(`蓝图函数 ${FUNCTION_NAME}(item) 最多放 ${fnLimit} 张指令卡。`);
      const callsDispatch = cmdList.some(
        (c) => c.action === "dispatch_call" || (c.action === "for_orders" && (c.body || []).includes("dispatch_call"))
      );
      if (callsDispatch && !defList.length) {
        throw new Error(`你调用了 ${FUNCTION_NAME}(item)，请先切到【蓝图】页签编排函数步骤。`);
      }
    }

    const firstRouteKey = Object.keys(s.routes)[0];
    const firstRoute = s.routes[firstRouteKey];
    const firstPrice = Number(s.prices[firstRouteKey] || 1);

    const lines = [
      `orders = ${py(orders)}`,
      `prices = ${py(s.prices)}`,
      `stock = ${py(s.stock)}`,
      `routes = ${py(s.routes)}`,
      `gems = ${Number(m?.town?.wallet || 0)}`,
      ...(d?.ledgerMode === "split" ? ["income = 0"] : []),
      "filled = []",
      "unfilled = []",
      ""
    ];

    const defSteps = [];
    const mainSteps = [];

    if (defList.length > 0) {
      lines.push(`def ${FUNCTION_NAME}(item):`);
      lines.push("    earned = 0");
      for (let idx = 0; idx < defList.length; idx += 1) {
        const item = defList[idx];
        const startLine = lines.length + 1;
        if (item.action === "stock_if") {
          const condExpr = d.stockGuard === "ignore" ? "True" : "stock.get(item, 0) > 0";
          const thenBody = Array.isArray(item.thenBody) ? item.thenBody : [];
          const elseBody = Array.isArray(item.elseBody) ? item.elseBody : [];
          lines.push(`    if ${condExpr}:`);
          if (thenBody.length === 0) {
            lines.push("        earned = earned");
          } else {
            for (const sub of thenBody) {
              lines.push(...emitFnStepLines(sub, "        ", d, firstRoute, firstPrice, true));
            }
          }
          lines.push("    else:");
          if (elseBody.length === 0) {
            lines.push("        earned = earned");
          } else {
            for (const sub of elseBody) {
              lines.push(...emitFnStepLines(sub, "        ", d, firstRoute, firstPrice, true));
            }
          }
          defSteps.push({
            id: `fn-${item.id}`,
            stepId: item.id,
            tab: "function",
            index: idx,
            kind: "stock_if",
            label: `if ${condExpr}`,
            code: `if ${condExpr}: ... else: ...`,
            line: startLine,
            endLine: lines.length
          });
        } else {
          lines.push(...emitFnStepLines(item.action, "    ", d, firstRoute, firstPrice, true));
          const info = ACTIONS[item.action] || { label: item.action, code: item.action };
          defSteps.push({
            id: `fn-${item.id}`,
            stepId: item.id,
            tab: "function",
            index: idx,
            kind: item.action,
            label: `${FUNCTION_NAME} · ${info.label}`,
            code: info.code,
            line: startLine,
            endLine: lines.length
          });
        }
      }
      lines.push("    return earned");
      lines.push("");
    }

    const emitMainBodyLine = (act, indent) => {
      if (act === "dispatch_call") {
        if (d?.ledgerMode === "split") {
          return [`${indent}income = income + ${FUNCTION_NAME}(item)`];
        }
        return [`${indent}gems = gems + ${FUNCTION_NAME}(item)`];
      }
      if (act === "inline_dispatch") {
        return emitInlineDispatchLines(indent, d, firstRoute, firstPrice);
      }
      if (act === "return_hub") return [`${indent}return_hub()`];
      if (act === "report") return [`${indent}report({"gems": gems, "unfilled": unfilled, "filled": filled})`];
      return [`${indent}gems = gems`];
    };

    for (let idx = 0; idx < cmdList.length; idx += 1) {
      const cmd = cmdList[idx];
      const startLine = lines.length + 1;
      if (cmd.action === "for_orders") {
        const iterable = d?.traversalMode === "fixed" ? py(s.orders.slice(0, 1)) : "orders";
        const body = Array.isArray(cmd.body) ? cmd.body : [];
        lines.push(`for item in ${iterable}:`);
        if (body.length === 0) {
          lines.push("    gems = gems");
        } else {
          for (const sub of body) {
            lines.push(...emitMainBodyLine(sub, "    "));
          }
        }
        mainSteps.push({
          id: `command-${cmd.id}`,
          stepId: cmd.id,
          tab: "main",
          index: idx,
          kind: "for_orders",
          body: body.slice(),
          label: `for item in ${iterable}`,
          code: `for item in ${iterable}: ${body.map((b) => ACTIONS[b]?.code || b).join("; ") || "(空)"}`,
          line: startLine,
          endLine: lines.length
        });
      } else {
        const info = ACTIONS[cmd.action];
        if (!info) throw new Error(`主程序第 ${idx + 1} 张卡无效。`);
        lines.push(...emitMainBodyLine(cmd.action, ""));
        mainSteps.push({
          id: `command-${cmd.id}`,
          stepId: cmd.id,
          tab: "main",
          index: idx,
          kind: cmd.action,
          label: info.label,
          code: info.code,
          line: startLine,
          endLine: lines.length
        });
      }
    }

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
        stepLabel: step?.label || "调度初始化"
      };
    });
  }

  // Strictly 2 declared parameters: compile(m, d, Sk = root.Sk) has .length === 2
  async function compile(m, d, Sk = root.Sk) {
    const desc = describeProgram(m, d, false);
    const runtime = root.CodeQuestPythonRuntime.create({
      Sk,
      initialEnergy: m.energy,
      apiCallLimit: 360,
      languageFeatures: LANGUAGE_FEATURES,
      allowedFunctions: ALLOWED_FUNCTIONS,
      courseInputs: {
        hub: copy(m.data.hub)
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
    }

    return {
      source: desc.source,
      events: mapEventsToSteps(rawEvents, desc),
      finalState,
      error,
      steps: copy(desc.steps)
    };
  }

  function compactTown(t) {
    if (!t || typeof t !== "object") return null;
    return {
      wallet: Number(t.wallet ?? 0),
      inventory: t.inventory ? { ...t.inventory } : {},
      sales: Array.isArray(t.sales) ? copy(t.sales) : [],
      deliveries: Array.isArray(t.deliveries) ? copy(t.deliveries) : [],
      shops: (t.shops || []).map((sh) => ({
        id: sh.id,
        at: sh.at ? { x: sh.at.x, y: sh.at.y } : null,
        prices: sh.prices ? { ...sh.prices } : {},
        stock: sh.stock ? { ...sh.stock } : {}
      })),
      mailboxes: (t.mailboxes || []).map((mb) => ({
        id: mb.id,
        at: mb.at ? { x: mb.at.x, y: mb.at.y } : null,
        address: mb.address ?? null,
        delivered: Boolean(mb.delivered)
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
      deliveries: Array.isArray(s.deliveries) ? copy(s.deliveries) : [],
      town: compactTown(s.town)
    };
  }

  function buildDispatchLedgerRows(m, rawEvents) {
    const orders = m?.data?.orders || [];
    const prices = m?.data?.prices || {};
    const initialStock = { ...(m?.data?.stock || {}) };
    const rows = [];
    const simStock = { ...initialStock };

    const sellEvents = rawEvents.filter((e) => e.type === "town-sell");
    const deliveryEvents = rawEvents.filter((e) => e.type === "delivery");
    let sellCursor = 0;

    for (let idx = 0; idx < orders.length; idx += 1) {
      const item = orders[idx];
      const stockBefore = Number(simStock[item] || 0);
      const shouldDispatch = stockBefore > 0;
      const expectedPrice = Number(prices[item] || 0);

      if (shouldDispatch) {
        simStock[item] = stockBefore - 1;
        const matchedSell = sellEvents[sellCursor] || null;
        if (matchedSell) sellCursor += 1;
        const ok = Boolean(
          matchedSell
          && !matchedSell.failure
          && matchedSell.town?.ok
          && matchedSell.town?.item === item
        );
        rows.push({
          index: idx + 1,
          item,
          stockBefore,
          shouldDispatch: true,
          dispatched: Boolean(matchedSell),
          priceDelta: ok ? Number(matchedSell.town.price || 0) : 0,
          expectedDelta: expectedPrice,
          walletAfter: matchedSell?.town?.wallet ?? null,
          matched: ok,
          statusText: ok ? `成交 +${expectedPrice} 宝石 ✓` : "漏派或出错 ×"
        });
      } else {
        const illegalDispatch = deliveryEvents.some(
          (e) => e.delivery?.task === item && (rows.filter((r) => r.item === item && r.shouldDispatch).length < deliveryEvents.filter((dEv) => dEv.delivery?.task === item).length)
        ) || sellEvents.some((e) => e.failure && e.town?.item === item);
        const ok = !illegalDispatch;
        rows.push({
          index: idx + 1,
          item,
          stockBefore: 0,
          shouldDispatch: false,
          dispatched: illegalDispatch,
          priceDelta: 0,
          expectedDelta: 0,
          walletAfter: null,
          matched: ok,
          statusText: ok ? "缺货拦截 → unfilled ✓" : "缺货仍派发 ×"
        });
      }
    }

    return rows;
  }

  function evaluateModuleProofs(m, d, execution) {
    const s = resolveScenarioForMission(m);
    const rawEvents = execution?.events || [];
    const finalState = execution?.finalState || {};
    const finalTown = finalState.town || {};
    const finalVars = finalState.variables || {};
    const sim = simulateExpectedOrders(s.orders, s.prices, s.stock, s.initialWallet);

    const sales = Array.isArray(finalTown.sales) ? finalTown.sales : [];
    const okSales = sales.filter((entry) => entry && entry.ok);
    const failedSales = sales.filter((entry) => !entry || !entry.ok);
    const soldItems = okSales.map((entry) => entry.item);

    const deliveries = Array.isArray(finalState.deliveries) ? finalState.deliveries : [];
    const dispatchedTasks = deliveries.map((entry) => entry.task);

    const hubPt = { x: s.hub.x, y: s.hub.y };
    const atHub = Number(finalState.x) === hubPt.x && Number(finalState.y) === hubPt.y;

    let lastActionIdx = -1;
    for (let i = rawEvents.length - 1; i >= 0; i -= 1) {
      if (["delivery", "town-sell", "town-deliver", "hub-return"].includes(rawEvents[i].type)) {
        lastActionIdx = i;
        break;
      }
    }
    const reportEvents = rawEvents.filter((e) => e.type === "report");
    const lastReport = reportEvents.at(-1) || null;
    const lastReportIdx = lastReport ? rawEvents.lastIndexOf(lastReport) : -1;
    const reportData = lastReport?.report;
    const reportedGems = typeof reportData === "object" && reportData !== null
      ? Number(reportData.gems)
      : Number(reportData);
    const reportedUnfilled = typeof reportData === "object" && reportData !== null
      ? reportData.unfilled
      : null;

    const reportAtHub = Boolean(
      lastReport
      && Number(lastReport.state?.x) === hubPt.x
      && Number(lastReport.state?.y) === hubPt.y
      && lastReportIdx > lastActionIdx
      && reportedGems === sim.expectedWallet
      && same(reportedUnfilled, sim.expectedUnfilled)
    );

    const deliveryEvents = rawEvents.filter((e) => e.type === "delivery");
    const sellEvents = rawEvents.filter((e) => e.type === "town-sell");
    const deliverEvents = rawEvents.filter((e) => e.type === "town-deliver");

    const worldSuccess = Boolean(
      !execution?.error
      && Number(finalTown.wallet) === sim.expectedWallet
      && failedSales.length === 0
      && sellEvents.every((e) => !e.failure)
      && same(soldItems, sim.expectedFilled)
      && same(dispatchedTasks, sim.expectedFilled)
      && atHub
      && reportAtHub
    );

    // Proof 1: listTraversal — student's orders list matches scenario orders & loop iterated orders
    const loopItems = rawEvents
      .filter((e) => e.type === "variable" && e.variable?.name === "item")
      .map((e) => e.variable.value);
    const usesOrdersForLoop = (d?.commands || []).some(
      (c) => c.action === "for_orders" && Array.isArray(c.body) && c.body.length > 0
    );
    const listTraversal = Boolean(
      !execution?.error
      && d?.traversalMode === "orders"
      && usesOrdersForLoop
      && same(d?.orders, s.orders)
      && same(loopItems, s.orders)
    );

    // Proof 2: dictLookup — routes[item] & prices[item] used dynamically
    const routeLookupMatches = deliveryEvents.length === sim.expectedFilled.length
      && deliveryEvents.every((ev, idx) => {
        const expectedItem = sim.expectedFilled[idx];
        const expectedRoute = s.routes[expectedItem];
        return ev.delivery?.task === expectedItem
          && same(ev.delivery?.destination, [expectedRoute.x, expectedRoute.y]);
      });
    const sellShopMatches = sellEvents.length === sim.expectedFilled.length
      && sellEvents.every((ev, idx) => {
        const expectedItem = sim.expectedFilled[idx];
        const expectedRoute = s.routes[expectedItem];
        return !ev.failure
          && ev.town?.item === expectedItem
          && ev.town?.shopId === expectedRoute.shopId
          && Number(ev.town?.price) === Number(s.prices[expectedItem]);
      });
    const hasLookupStep = (d?.definition || []).some(
      (st) => st.action === "lookup_route" || (st.action === "stock_if" && (st.thenBody || []).includes("lookup_route"))
    ) || (d?.commands || []).some((c) => c.action === "inline_dispatch" || (c.action === "for_orders" && (c.body || []).includes("inline_dispatch")));
    const dictLookup = Boolean(
      !execution?.error
      && d?.lookupMode === "dict"
      && hasLookupStep
      && routeLookupMatches
      && sellShopMatches
    );

    // Proof 3: fnDispatchWithParam — def dispatch_order(item): defined and invoked per order; all dispatches inside call
    const fnCalls = rawEvents.filter(
      (e) => e.type === "function-call" && e.functionCall?.name === FUNCTION_NAME
    );
    const fnCallIds = new Set(fnCalls.map((e) => e.callId).filter((id) => id !== null && id !== undefined));
    const fnReturns = rawEvents.filter(
      (e) => e.type === "function-return" && e.functionReturn?.name === FUNCTION_NAME
    );
    const allDispatchesInFn = deliveryEvents.length > 0
      && sellEvents.length > 0
      && deliveryEvents.every((e) => e.callId != null && fnCallIds.has(e.callId))
      && sellEvents.every((e) => e.callId != null && fnCallIds.has(e.callId))
      && deliverEvents.every((e) => e.callId != null && fnCallIds.has(e.callId));
    const fnArgsMatchOrders = fnCalls.length === s.orders.length
      && same(fnCalls.map((e) => e.functionCall?.arguments?.item), s.orders);
    const fnReturnsMatch = fnReturns.length === s.orders.length
      && fnReturns.every((e) => Number.isFinite(Number(e.functionReturn?.value)));
    const fnDispatchWithParam = Boolean(
      !execution?.error
      && (d?.definition || []).length > 0
      && allDispatchesInFn
      && fnArgsMatchOrders
      && fnReturnsMatch
    );

    // Proof 4: stockGuardAndLedger — stock.get(item, 0) > 0 guard, zero dispatch events on out-of-stock, gems === wallet
    const dispatchCountByItem = new Map();
    for (const ev of deliveryEvents) {
      const item = ev.delivery?.task;
      dispatchCountByItem.set(item, (dispatchCountByItem.get(item) || 0) + 1);
    }
    const sellCountByItem = new Map();
    for (const ev of sellEvents) {
      const item = ev.town?.item;
      sellCountByItem.set(item, (sellCountByItem.get(item) || 0) + 1);
    }
    const allItems = new Set([...s.orders, ...Object.keys(s.stock)]);
    const zeroOutOfStockDispatches = [...allItems].every((item) => {
      const expectedCount = sim.expectedFilled.filter((x) => x === item).length;
      return (dispatchCountByItem.get(item) || 0) === expectedCount
        && (sellCountByItem.get(item) || 0) === expectedCount
        && expectedCount <= Number(s.stock[item] || 0);
    }) && deliverEvents.length <= sim.expectedFilled.length
      && failedSales.length === 0
      && sellEvents.every((e) => !e.failure);

    const hasSplitVars = hasOwn(finalVars, "income") || hasOwn(finalVars, "spent");
    const ledgerMatchesWallet = hasOwn(finalVars, "gems")
      && Number(finalVars.gems) === Number(finalTown.wallet)
      && Number(finalTown.wallet) === sim.expectedWallet
      && reportedGems === Number(finalTown.wallet)
      && !hasSplitVars;

    const stockAndListsAccurate = same(finalVars.unfilled, sim.expectedUnfilled)
      && same(finalVars.filled, sim.expectedFilled)
      && same(finalVars.stock, sim.expectedEndStock);

    const stockGuardAndLedger = Boolean(
      !execution?.error
      && d?.stockGuard === "gt0"
      && d?.ledgerMode === "shared"
      && zeroOutOfStockDispatches
      && ledgerMatchesWallet
      && stockAndListsAccurate
    );

    const moduleProofs = {
      listTraversal: {
        ok: listTraversal,
        label: "列表遍历",
        summary: listTraversal
          ? `已通过 for item in orders 完整遍历全部 ${s.orders.length} 项订单`
          : !same(d?.orders, s.orders)
            ? `订单清单缺失或顺序不一致（当前 ${d?.orders?.length || 0}/${s.orders.length} 项）`
            : "未使用动态 orders 列表进行循环遍历"
      },
      dictLookup: {
        ok: dictLookup,
        label: "字典查表",
        summary: dictLookup
          ? "已用 routes[item] 与 prices[item] 准确查到铺位与单价"
          : "未使用字典查表或坐标/单价与 routes/prices 不一致"
      },
      fnDispatchWithParam: {
        ok: fnDispatchWithParam,
        label: "参数函数派发",
        summary: fnDispatchWithParam
          ? `已通过 def ${FUNCTION_NAME}(item): 带参调用处理全部 ${s.orders.length} 单`
          : "未通过带参函数 dispatch_order(item) 执行派发（不可内联跳过函数）"
      },
      stockGuardAndLedger: {
        ok: stockGuardAndLedger,
        label: "库存守卫与账本",
        summary: stockGuardAndLedger
          ? `缺货零派发（unfilled=${sim.expectedUnfilled.join("、")}），gems=${finalVars.gems} 与钱包完全对齐`
          : !zeroOutOfStockDispatches
            ? "发生了缺货强行派发或多余 sell() 尝试"
            : !ledgerMatchesWallet
              ? `gems 账本（${finalVars.gems ?? "未记"}）与世界钱包（${finalTown.wallet ?? 0}）不一致`
              : "stock 扣减或 unfilled/filled 记录未同步更新"
      }
    };

    const passedCount = [listTraversal, dictLookup, fnDispatchWithParam, stockGuardAndLedger].filter(Boolean).length;
    const conceptSuccess = passedCount === 4;

    return {
      worldSuccess,
      conceptSuccess,
      moduleProofs,
      passedCount,
      expectedFilled: sim.expectedFilled,
      expectedUnfilled: sim.expectedUnfilled,
      expectedWallet: sim.expectedWallet,
      finalWallet: Number(finalTown.wallet ?? 0),
      finalGems: hasOwn(finalVars, "gems") ? finalVars.gems : null,
      reportedGems: Number.isFinite(reportedGems) ? reportedGems : null,
      reportedUnfilled: Array.isArray(reportedUnfilled) ? reportedUnfilled : null,
      actualFilled: dispatchedTasks,
      actualUnfilled: Array.isArray(finalVars.unfilled) ? finalVars.unfilled : [],
      atHub,
      reportAtHub,
      zeroOutOfStockDispatches,
      ledgerMatchesWallet
    };
  }

  function buildFailureMessage(execution, evalResult, rawEvents) {
    const failedEvent = [...(rawEvents || [])].reverse().find((e) => e.failure);
    if (execution?.error) {
      if (failedEvent?.type === "town-sell" && ["no-inventory", "no-demand"].includes(failedEvent.failure)) {
        return `缺货拦截失败：对缺货商品「${failedEvent.town?.item || ""}」强行执行了派发与 sell()！请用 stock.get(item, 0) > 0 守卫，缺货时只记入 unfilled。`;
      }
      return execution.error;
    }
    const proofs = evalResult.moduleProofs;
    const failedList = [
      !proofs.listTraversal.ok ? `【${proofs.listTraversal.label}】${proofs.listTraversal.summary}` : "",
      !proofs.dictLookup.ok ? `【${proofs.dictLookup.label}】${proofs.dictLookup.summary}` : "",
      !proofs.fnDispatchWithParam.ok ? `【${proofs.fnDispatchWithParam.label}】${proofs.fnDispatchWithParam.summary}` : "",
      !proofs.stockGuardAndLedger.ok ? `【${proofs.stockGuardAndLedger.label}】${proofs.stockGuardAndLedger.summary}` : ""
    ].filter(Boolean);

    if (!evalResult.worldSuccess) {
      if (!evalResult.zeroOutOfStockDispatches) {
        return `缺货商品发生了派发事件！缺货时不得调用 deliver_task / sell()，请只记入 unfilled。`;
      }
      if (!evalResult.atHub || !evalResult.reportAtHub) {
        return "集市派发尚未回到总调度台 R 上报，请在循环结束后执行 return_hub() 与 report(gems, unfilled)。";
      }
      return failedList.length
        ? `集市调度任务尚未完成（已通过 ${evalResult.passedCount}/4 项）：${failedList.join("；")}。`
        : "成交订单、缺货记录或钱包总额与预期不一致，请检查调度逻辑。";
    }
    if (failedList.length) {
      return `虽然表面完成了世界交易，但阶段 3 四项独立证明未全通过（当前 ${evalResult.passedCount}/4 项，不可抵消）：${failedList.join("；")}。`;
    }
    return "";
  }

  function programModel(d) {
    return {
      orders: (d?.orders || []).slice(),
      traversalMode: d?.traversalMode || "",
      lookupMode: d?.lookupMode || "",
      stockGuard: d?.stockGuard || "",
      ledgerMode: d?.ledgerMode || "",
      definition: (d?.definition || []).map((st) => st.action === "stock_if"
        ? { action: st.action, thenBody: st.thenBody.slice(), elseBody: st.elseBody.slice() }
        : { action: st.action }),
      commands: (d?.commands || []).map((st) => st.action === "for_orders"
        ? { action: st.action, body: st.body.slice() }
        : { action: st.action })
    };
  }

  function assess(m, d, execution, assisted = false) {
    const rawEvents = execution?.events || [];
    const events = rawEvents.map((ev) => ({ ...ev, state: compactState(ev.state) }));
    const evalResult = evaluateModuleProofs(m, d, execution);
    const success = Boolean(evalResult.worldSuccess && evalResult.conceptSuccess);
    const failure = success ? "" : buildFailureMessage(execution, evalResult, rawEvents);
    const model = programModel(d);
    const ledgerRows = buildDispatchLedgerRows(m, rawEvents);
    const failEvent = [...rawEvents].reverse().find((e) => e.failure);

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
      errorCode: failEvent?.failure || "",
      source: execution?.source || "",
      events: copy(events),
      ledgerRows,
      finalWallet: evalResult.finalWallet,
      finalGems: evalResult.finalGems,
      reportedGems: evalResult.reportedGems,
      expectedWallet: evalResult.expectedWallet,
      expectedFilled: evalResult.expectedFilled,
      expectedUnfilled: evalResult.expectedUnfilled,
      actualFilled: evalResult.actualFilled,
      actualUnfilled: evalResult.actualUnfilled,
      modules: {
        listTraversal: evalResult.moduleProofs.listTraversal.ok,
        dictLookup: evalResult.moduleProofs.dictLookup.ok,
        fnDispatchWithParam: evalResult.moduleProofs.fnDispatchWithParam.ok,
        stockGuardAndLedger: evalResult.moduleProofs.stockGuardAndLedger.ok,
        passedCount: evalResult.passedCount,
        totalCount: 4,
        proofs: copy(evalResult.moduleProofs)
      },
      program: [],
      routeProgram: [],
      path: [],
      trace: [],
      programModel: model,
      programVersion: E().canonical(model),
      ruleVersion: E().canonical({ capability: "stage3-integrated-market-dispatch-4modules" }),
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
      orders: copy(d.orders),
      traversalMode: d.traversalMode,
      lookupMode: d.lookupMode,
      stockGuard: d.stockGuard,
      ledgerMode: d.ledgerMode,
      definition: copy(d.definition),
      commands: copy(d.commands),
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

  function edit(m, p, { action, field, value, limitOverride } = {}) {
    const d = draft(p);
    const mainLimit = Number.isInteger(limitOverride) && limitOverride > 0
      ? limitOverride
      : (Number.isInteger(m?.limit) && m.limit > 0 ? m.limit : DEFAULT_MAIN_LIMIT);
    const fnLimit = Number.isInteger(m?.fnLimit) && m.fnLimit > 0 ? m.fnLimit : DEFAULT_FN_LIMIT;

    if (field) {
      if (field === "traversalMode" && TRAVERSAL_MODES.some((opt) => opt.value === value)) {
        if (d.traversalMode === value) return { reset: false, notice: "" };
        remember(d);
        d.traversalMode = value;
        return { reset: true, notice: "" };
      }
      if (field === "lookupMode" && LOOKUP_MODES.some((opt) => opt.value === value)) {
        if (d.lookupMode === value) return { reset: false, notice: "" };
        remember(d);
        d.lookupMode = value;
        return { reset: true, notice: "" };
      }
      if (field === "stockGuard" && STOCK_GUARDS.some((opt) => opt.value === value)) {
        if (d.stockGuard === value) return { reset: false, notice: "" };
        remember(d);
        d.stockGuard = value;
        return { reset: true, notice: "" };
      }
      if (field === "ledgerMode" && LEDGER_MODES.some((opt) => opt.value === value)) {
        if (d.ledgerMode === value) return { reset: false, notice: "" };
        remember(d);
        d.ledgerMode = value;
        return { reset: true, notice: "" };
      }
      return { reset: false, notice: "" };
    }

    if (action === "order-add") {
      const item = String(value || "").trim();
      if (!item || d.orders.length >= MAX_ORDERS_LEN) {
        return { reset: false, notice: d.orders.length >= MAX_ORDERS_LEN ? `订单清单最多放 ${MAX_ORDERS_LEN} 项。` : "" };
      }
      remember(d);
      d.orders.push(item);
      return { reset: true, notice: "" };
    }
    if (action === "order-remove") {
      const idx = Number(value);
      if (!Number.isInteger(idx) || idx < 0 || idx >= d.orders.length) return { reset: false, notice: "" };
      remember(d);
      d.orders.splice(idx, 1);
      return { reset: true, notice: "" };
    }
    if (action === "order-left") {
      const idx = Number(value);
      if (!Number.isInteger(idx) || idx <= 0 || idx >= d.orders.length) return { reset: false, notice: "" };
      remember(d);
      [d.orders[idx - 1], d.orders[idx]] = [d.orders[idx], d.orders[idx - 1]];
      return { reset: true, notice: "" };
    }
    if (action === "order-right") {
      const idx = Number(value);
      if (!Number.isInteger(idx) || idx < 0 || idx >= d.orders.length - 1) return { reset: false, notice: "" };
      remember(d);
      [d.orders[idx + 1], d.orders[idx]] = [d.orders[idx], d.orders[idx + 1]];
      return { reset: true, notice: "" };
    }
    if (action === "order-clear") {
      remember(d);
      d.orders = [];
      return { reset: true, notice: "" };
    }

    if (action === "tab") {
      d.activeTab = value === "function" ? "function" : "main";
      return { reset: false, notice: "" };
    }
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
      const idx = d.definition.findIndex((st) => st.id === d.selectedFunction);
      if (idx < 0 && d.definition.length >= fnLimit) {
        return { reset: false, notice: `蓝图函数最多放 ${fnLimit} 张卡。` };
      }
      remember(d);
      const id = idx >= 0 ? d.definition[idx].id : d.nextId++;
      const step = act === "stock_if"
        ? { id, action: "stock_if", thenBody: [], elseBody: [] }
        : { id, action: act };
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
      const idx = d.definition.findIndex((st) => st.id === targetId);
      if (idx < 0) return { reset: false, notice: "" };
      remember(d);
      d.definition.splice(idx, 1);
      if (d.selectedFunction === targetId) d.selectedFunction = null;
      return { reset: true, notice: "" };
    }
    if (action === "fn-then-add" || action === "fn-else-add") {
      const branchKey = action === "fn-then-add" ? "thenBody" : "elseBody";
      const allowedBranch = action === "fn-then-add" ? FN_THEN_ALLOWED : FN_ELSE_ALLOWED;
      const { stepId, arg } = parseCompoundValue(value);
      if (!allowedBranch.includes(arg)) return { reset: false, notice: "" };
      const step = d.definition.find((st) => st.id === stepId && st.action === "stock_if");
      if (!step) return { reset: false, notice: "" };
      if (step[branchKey].length >= MAX_BRANCH_BODY) {
        return { reset: false, notice: `分支内最多放 ${MAX_BRANCH_BODY} 步。` };
      }
      remember(d);
      step[branchKey].push(arg);
      return { reset: true, notice: "" };
    }
    if (action === "fn-then-pop" || action === "fn-else-pop") {
      const branchKey = action === "fn-then-pop" ? "thenBody" : "elseBody";
      const { stepId } = parseCompoundValue(value);
      const step = d.definition.find((st) => st.id === stepId && st.action === "stock_if");
      if (!step || step[branchKey].length === 0) return { reset: false, notice: "" };
      remember(d);
      step[branchKey].pop();
      return { reset: true, notice: "" };
    }
    if (action === "fn-then-clear" || action === "fn-else-clear") {
      const branchKey = action === "fn-then-clear" ? "thenBody" : "elseBody";
      const { stepId } = parseCompoundValue(value);
      const step = d.definition.find((st) => st.id === stepId && st.action === "stock_if");
      if (!step) return { reset: false, notice: "" };
      remember(d);
      step[branchKey] = [];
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
        d.orders = copy(d.undo.orders || []);
        d.traversalMode = d.undo.traversalMode || "";
        d.lookupMode = d.undo.lookupMode || "";
        d.stockGuard = d.undo.stockGuard || "";
        d.ledgerMode = d.undo.ledgerMode || "";
        d.definition = copy(d.undo.definition || []);
        d.commands = copy(d.undo.commands || []);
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
      const idx = d.commands.findIndex((c) => c.id === d.selected);
      if (idx < 0 && d.commands.length >= mainLimit) {
        return { reset: false, notice: `主程序最多放 ${mainLimit} 张卡。` };
      }
      remember(d);
      const id = idx >= 0 ? d.commands[idx].id : d.nextId++;
      const step = act === "for_orders"
        ? { id, action: "for_orders", body: [] }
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
      const idx = d.commands.findIndex((c) => c.id === targetId);
      if (idx < 0) return { reset: false, notice: "" };
      remember(d);
      d.commands.splice(idx, 1);
      if (d.selected === targetId) d.selected = null;
      return { reset: true, notice: "" };
    }
    if (action === "loop-body-add") {
      const { stepId, arg } = parseCompoundValue(value);
      if (!LOOP_BODY_ALLOWED.includes(arg)) return { reset: false, notice: "" };
      const step = d.commands.find((st) => st.id === stepId && st.action === "for_orders");
      if (!step) return { reset: false, notice: "" };
      if (step.body.length >= MAX_LOOP_BODY) {
        return { reset: false, notice: `循环体内最多放 ${MAX_LOOP_BODY} 步。` };
      }
      remember(d);
      step.body.push(arg);
      return { reset: true, notice: "" };
    }
    if (action === "loop-body-pop") {
      const { stepId, arg } = parseCompoundValue(value);
      const step = d.commands.find((st) => st.id === stepId && st.action === "for_orders");
      if (!step || step.body.length === 0) return { reset: false, notice: "" };
      const popIdx = Number(arg);
      remember(d);
      if (Number.isInteger(popIdx) && popIdx >= 0 && popIdx < step.body.length) {
        step.body.splice(popIdx, 1);
      } else {
        step.body.pop();
      }
      return { reset: true, notice: "" };
    }

    return { reset: false, notice: "" };
  }

  function feedback(m, p, attempt) {
    if (!attempt) {
      return "先排好今日 orders 订单与 4 项调度规则，在【蓝图】编写带库存守卫的 def dispatch_order(item):，再到【主程序】用 for 循环调用并回总台 R 上报。";
    }
    if (!attempt.success) {
      return attempt.failure || "对照四项证明仪表盘与账本明细，检查列表遍历、字典查表、函数派发与缺货守卫。";
    }
    if (p.mastered) {
      return "第 24 课阶段 3 综合已掌握！你已能把列表、字典、带参函数与共享 gems 账本组合成完整的集市调度系统。";
    }
    if (m.early?.independent) {
      return attempt.assisted
        ? "本岛已完成，但使用过强提示。点“换一张独立岛”无帮助独立通关即可达成已掌握。"
        : "独立集市调度迁移通过！";
    }
    return attempt.assisted
      ? "引导调度已完成！点“下一步：独立调度迁移岛”自己独立完成一次即可掌握。"
      : "四项能力证明全部成立！点“下一步：独立调度迁移岛”挑战变动的订单与库存。";
  }

  function reference(m, p) {
    const s = resolveScenarioForMission(m);
    const d = draft(p);
    remember(d);
    let nextId = Math.max(1, Number(d.nextId) || 1);
    d.orders = copy(s.orders);
    d.traversalMode = "orders";
    d.lookupMode = "dict";
    d.stockGuard = "gt0";
    d.ledgerMode = "shared";
    d.definition = [
      {
        id: nextId++,
        action: "stock_if",
        thenBody: ["lookup_route", "dispatch_sell", "deliver_slip", "update_ledger"],
        elseBody: ["mark_unfilled"]
      }
    ];
    d.commands = [
      { id: nextId++, action: "for_orders", body: ["dispatch_call"] },
      { id: nextId++, action: "return_hub" },
      { id: nextId++, action: "report" }
    ];
    d.nextId = nextId;
    d.selected = null;
    d.selectedFunction = null;
    return d;
  }

  const adapter = {
    revision,
    LESSON_NO,
    FUNCTION_NAME,
    DEFAULT_MAIN_LIMIT,
    MAX_MAIN_LIMIT,
    DEFAULT_FN_LIMIT,
    MAX_FN_LIMIT,
    ACTIONS,
    MAIN_ALLOWED,
    LOOP_BODY_ALLOWED,
    FUNCTION_ALLOWED,
    FN_THEN_ALLOWED,
    FN_ELSE_ALLOWED,
    TRAVERSAL_MODES,
    LOOKUP_MODES,
    STOCK_GUARDS,
    LEDGER_MODES,
    scenario,
    resolveScenarioForMission,
    simulateExpectedOrders,
    describeProgram,
    mission,
    draft,
    source: (m, d) => source(m, d, false),
    compile,
    assess,
    record,
    reconcile,
    render: (m, p, context = {}) => root.CodeQuestTownLesson24UI.render(m, p, context),
    builder: (m, p, context = {}) => root.CodeQuestTownLesson24UI.builder(m, p, context),
    edit,
    feedback,
    reference
  };

  root.CodeQuestTownLesson24 = adapter;
  root.CodeQuestStructuredLessons.supersede(LESSON_NO, adapter);
  root.CodeQuestStructuredLessons.registerVariant("2.2", LESSON_NO, adapter);
})(typeof globalThis !== "undefined" ? globalThis : window);
