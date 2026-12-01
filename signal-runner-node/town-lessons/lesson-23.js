// 归属工单：11 · 阶段 3（集市经济）（第 23 课 · 字典查表 · 小镇地址簿 · 课程适配器）
// PRD 第 5 节对应行：| 23 | 字典 | **地址簿**：查“面包店”在哪个坐标再去送货 | — | 由字典查询结果决定目的地；改字典值后去向随之改变 | 固定坐标；缺键时不处理 |
(function (root) {
  "use strict";

  const LESSON_NO = 23;
  const revision = "2.2-23.1";
  const DEFAULT_LIMIT = 14;
  const MAX_LIMIT = 24;

  const ACTIONS = {
    move: { label: "前进", code: "move()", kind: "motion" },
    left: { label: "左转", code: "turn_left()", kind: "turn" },
    right: { label: "右转", code: "turn_right()", kind: "turn" },
    collect: { label: "取信袋", code: "collect()", kind: "mail" },
    dispatch_loop: { label: "查地址簿派送", code: "for target in requests:", kind: "logic" },
    deliver: { label: "原地投递", code: "deliver()", kind: "mail" },
    report: { label: "汇报派送", code: "report(delivered)", kind: "logic" }
  };

  const ALLOWED_ACTIONS = Object.keys(ACTIONS);
  const ALLOWED_FUNCTIONS = new Set([
    "move",
    "turn_left",
    "turn_right",
    "collect",
    "deliver",
    "get",
    "append",
    "report"
  ]);
  const LANGUAGE_FEATURES = ["functions", "for-loops", "if-else"];

  const LOOKUP_MODES = [
    { value: "get", label: "address_book.get(target)（安全查表，缺键得 None）" },
    { value: "bracket", label: "address_book[target]（直接下标，缺键报 KeyError）" },
    { value: "fixed", label: "固定写死一个店铺键（忽略 target 变量）" }
  ];

  const GUARD_MODES = [
    { value: "if_else", label: "if pos is not None: 送达 + else: 跳过并警告" },
    { value: "if_only", label: "只写 if pos is not None:（漏掉 else 跳过警告）" },
    { value: "no_guard", label: "不检查 None，直接按 pos 出发（空值会报错）" }
  ];

  const DIRECTIONS = ["N", "E", "S", "W"];
  const DIR_VECTORS = {
    N: { x: 0, y: -1 },
    E: { x: 1, y: 0 },
    S: { x: 0, y: 1 },
    W: { x: -1, y: 0 }
  };
  const DIR_LABELS = { N: "北", E: "东", S: "南", W: "西" };

  const E = () => root.CodeQuestEvidence;
  const copy = (value) => (E() ? E().clone(value) : JSON.parse(JSON.stringify(value)));

  function coordKey(at) {
    return `${Number(at.x)},${Number(at.y)}`;
  }

  function parseCoordKey(str) {
    const match = String(str ?? "").trim().match(/^(\d+)\s*,\s*(\d+)$/);
    if (!match) return null;
    return [Number(match[1]), Number(match[2])];
  }

  function pyStr(value) {
    return JSON.stringify(String(value ?? ""));
  }

  function buildIslandGrid(width, height, streetCoords, waterCoords, start, bagAt) {
    const street = new Set(streetCoords.map(([x, y]) => `${x},${y}`));
    const water = new Set(waterCoords.map(([x, y]) => `${x},${y}`));
    const startKey = coordKey(start);
    const bagKey = coordKey(bagAt);
    const rows = [];
    for (let y = 0; y < height; y += 1) {
      let row = "";
      for (let x = 0; x < width; x += 1) {
        const key = `${x},${y}`;
        if (key === startKey) row += "S";
        else if (key === bagKey) row += "B";
        else if (water.has(key)) row += "~";
        else if (street.has(key)) row += "s";
        else row += "g";
      }
      rows.push(row);
    }
    return rows;
  }

  function buildIslandTerrain(grid, hill1Coords = [], hill2Coords = []) {
    const h1 = new Set(hill1Coords.map(([x, y]) => `${x},${y}`));
    const h2 = new Set(hill2Coords.map(([x, y]) => `${x},${y}`));
    const heights = {};
    for (let y = 0; y < grid.length; y += 1) {
      const row = grid[y] || "";
      for (let x = 0; x < row.length; x += 1) {
        const ch = row[x];
        if (ch === "_" || ch === " " || ch === "~" || ch === "#") continue;
        const key = `${x},${y}`;
        if (h2.has(key)) heights[key] = 2;
        else if (h1.has(key)) heights[key] = 1;
      }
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

  function makeDirectoryScenario({
    key,
    phase,
    variant,
    title,
    variantTitle,
    goal,
    width = 12,
    height = 9,
    start,
    startDir,
    bagAt,
    mainAxis,
    mainLine,
    streetCoords,
    waterCoords,
    hill1Coords,
    hill2Coords,
    bridges,
    canals,
    mailboxes,
    addressOrder,
    requests,
    landmarks,
    trees,
    refWalk,
    hints
  }) {
    const grid = buildIslandGrid(width, height, streetCoords, waterCoords, start, bagAt);
    const terrain = buildIslandTerrain(grid, hill1Coords, hill2Coords);
    const boxByAddress = new Map(mailboxes.map((mb) => [mb.address, mb]));

    const addressBook = {};
    for (const shopName of addressOrder) {
      const mb = boxByAddress.get(shopName);
      if (mb) addressBook[shopName] = [mb.at.x, mb.at.y];
    }

    const expectedDeliveries = requests.filter((name) => Object.prototype.hasOwnProperty.call(addressBook, name));
    const missingRequests = requests.filter((name) => !Object.prototype.hasOwnProperty.call(addressBook, name));

    const props = [
      ...bridges.map((b) => ({ kind: "plank-bridge", at: copy(b.at), axis: b.axis, variant: "oak" })),
      ...canals.map((c) => ({ kind: "canal", at: copy(c.at), flowDir: c.flowDir || "S", flowing: true })),
      ...landmarks.map((lm) => ({ ...copy(lm), facing: "E" })),
      ...trees.map((t) => ({ kind: "pines", at: { x: t[0], y: t[1] }, facing: "E" }))
    ];

    const worldLabels = [
      { at: copy(start), text: "市政厅起点" },
      { at: copy(bagAt), text: "待发信袋" },
      ...mailboxes.map((mb) => ({
        at: copy(mb.at),
        text: `${mb.address} (${mb.at.x},${mb.at.y})`
      }))
    ];

    const coordOptions = mailboxes.map((mb) => ({
      value: coordKey(mb.at),
      label: `(${mb.at.x}, ${mb.at.y}) · ${mb.id} 邮箱`
    }));

    return {
      key,
      phase,
      variant,
      title,
      variantTitle,
      goal,
      grid,
      start: copy(start),
      startDir,
      bagAt: copy(bagAt),
      mainAxis,
      mainLine,
      energy: 72,
      limit: DEFAULT_LIMIT,
      terrain,
      mailboxes: copy(mailboxes),
      addressBook,
      shopNames: addressOrder.slice(),
      requests: requests.slice(),
      expectedDeliveries,
      missingRequests,
      coordOptions,
      bridges: copy(bridges),
      canals: copy(canals),
      landmarks: copy(landmarks),
      trees: copy(trees),
      props,
      worldLabels,
      refCommands: [...refWalk, "collect", "dispatch_loop", "report"],
      hints: hints.slice()
    };
  }

  function makeScenarioGuided() {
    // 12x9 引导岛：横街 y=4，纵河 x=5，木桥 (5,4)；3 店铺 + 1 未登记 "糖果屋"
    const streetCoords = [
      [1, 4], [2, 4], [3, 4], [4, 4], [5, 4], [6, 4], [7, 4], [8, 4], [9, 4], [10, 4]
    ];
    const waterCoords = [
      [5, 0], [5, 1], [5, 2], [5, 3], [5, 5], [5, 6], [5, 7], [5, 8]
    ];
    const mailboxes = [
      { id: "M1", at: { x: 3, y: 3 }, address: "面包店" },
      { id: "M2", at: { x: 7, y: 3 }, address: "风车坊" },
      { id: "M3", at: { x: 9, y: 5 }, address: "铁匠铺" }
    ];
    return makeDirectoryScenario({
      key: "guided-0",
      phase: "guided",
      variant: 0,
      title: "字典查表 · 小镇地址簿",
      variantTitle: "引导岛 · 市政厅横街地址簿（3 店 + 1 缺键）",
      goal: "先在「小镇地址簿」为面包店、风车坊、铁匠铺填好地图坐标，选用 address_book.get(target) 与 if/else 跳过保护；再编排前进取信袋并按订单清单逐户投递！",
      start: { x: 1, y: 4 },
      startDir: "E",
      bagAt: { x: 2, y: 4 },
      mainAxis: "x",
      mainLine: 4,
      streetCoords,
      waterCoords,
      hill1Coords: [[1, 2], [2, 2], [7, 2], [9, 6], [10, 2], [3, 6], [1, 6], [10, 5]],
      hill2Coords: [[0, 1], [11, 1], [0, 7], [11, 7]],
      bridges: [{ at: { x: 5, y: 4 }, axis: "x" }],
      canals: [1, 2, 3, 5, 6, 7].map((y) => ({ at: { x: 5, y }, flowDir: "S" })),
      mailboxes,
      addressOrder: ["面包店", "风车坊", "铁匠铺"],
      requests: ["面包店", "糖果屋", "铁匠铺", "风车坊"],
      landmarks: [
        { kind: "bakery", at: { x: 2, y: 2 }, label: "面包店" },
        { kind: "windmill", at: { x: 7, y: 2 }, label: "风车坊", spinOnComplete: true },
        { kind: "blacksmith", at: { x: 9, y: 6 }, label: "铁匠铺" },
        { kind: "house", at: { x: 1, y: 2 }, label: "西巷民居" },
        { kind: "house-blue", at: { x: 10, y: 2 }, label: "东坡蓝屋" },
        { kind: "stall", at: { x: 3, y: 6 }, label: "早市花摊" },
        { kind: "crates", at: { x: 1, y: 6 } },
        { kind: "crates", at: { x: 10, y: 5 } }
      ],
      trees: [[0, 1], [0, 7], [11, 1], [11, 7]],
      refWalk: ["move"],
      hints: [
        "在「小镇地址簿」对照地图标签填写坐标：面包店→(3,3)、风车坊→(7,3)、铁匠铺→(9,5)。",
        "订单里的「糖果屋」不在地址簿里！如果用 address_book[target] 会触发 KeyError 中断，必须改用 address_book.get(target) 并配好 if pos is not None / else 跳过日志。",
        "程序卡片：前进 → 取信袋 collect() → 查地址簿派送（for target in requests:）→ 汇报派送。"
      ]
    });
  }

  function makeScenarioChallenge0() {
    // 12x9 挑战岛 1：东向西横街 y=5，纵河 x=6，木桥 (6,5)；重排键顺序 + 首项即缺键 "未登记花摊"
    const streetCoords = [
      [1, 5], [2, 5], [3, 5], [4, 5], [5, 5], [6, 5], [7, 5], [8, 5], [9, 5], [10, 5]
    ];
    const waterCoords = [
      [6, 0], [6, 1], [6, 2], [6, 3], [6, 4], [6, 6], [6, 7], [6, 8]
    ];
    const mailboxes = [
      { id: "M1", at: { x: 3, y: 4 }, address: "农庄" },
      { id: "M2", at: { x: 8, y: 4 }, address: "铁匠铺" },
      { id: "M3", at: { x: 4, y: 6 }, address: "面包店" },
      { id: "M4", at: { x: 2, y: 6 }, address: "风车坊" }
    ];
    return makeDirectoryScenario({
      key: "challenge-0",
      phase: "challenge",
      variant: 0,
      title: "字典查表 · 小镇地址簿",
      variantTitle: "挑战岛 1 · 西行南岸（重排键序 · 首单缺键）",
      goal: "地址簿换了新镇区与键顺序，且第一笔订单「未登记花摊」就不在字典里！用 address_book.get(target) 按名字查坐标，跳过未登记订单并投递其余 3 家。",
      start: { x: 10, y: 5 },
      startDir: "W",
      bagAt: { x: 9, y: 5 },
      mainAxis: "x",
      mainLine: 5,
      streetCoords,
      waterCoords,
      hill1Coords: [[2, 3], [8, 3], [4, 7], [2, 7], [10, 2], [1, 2], [10, 7], [7, 2]],
      hill2Coords: [[0, 1], [0, 7], [11, 1], [11, 6]],
      bridges: [{ at: { x: 6, y: 5 }, axis: "x" }],
      canals: [1, 2, 3, 4, 6, 7].map((y) => ({ at: { x: 6, y }, flowDir: "S" })),
      mailboxes,
      addressOrder: ["农庄", "铁匠铺", "面包店", "风车坊"],
      requests: ["未登记花摊", "面包店", "铁匠铺", "农庄"],
      landmarks: [
        { kind: "house", at: { x: 2, y: 3 }, label: "农庄" },
        { kind: "blacksmith", at: { x: 8, y: 3 }, label: "铁匠铺" },
        { kind: "bakery", at: { x: 4, y: 7 }, label: "面包店" },
        { kind: "windmill", at: { x: 2, y: 7 }, label: "风车坊", spinOnComplete: true },
        { kind: "house-blue", at: { x: 10, y: 2 }, label: "东坡蓝屋" },
        { kind: "stall", at: { x: 1, y: 2 }, label: "集市摊" },
        { kind: "crates", at: { x: 10, y: 7 } },
        { kind: "crates", at: { x: 7, y: 2 } }
      ],
      trees: [[0, 1], [0, 7], [11, 1], [11, 6]],
      refWalk: ["move"],
      hints: [
        "本岛地址簿共有 4 家店铺，但订单只投其中 3 家且第 1 单是「未登记花摊」；不要写死坐标或固定键。",
        "查表时必须选用 address_book.get(target) 与「当前订单 target」，并在 else 分支记录跳过警告。",
        "起点 (10,5) 朝西走 1 步到 (9,5) 取信袋，再运行「查地址簿派送」与「汇报派送」。"
      ]
    });
  }

  function makeScenarioChallenge1() {
    // 12x9 挑战岛 2：南北纵街 x=5，横河 y=4，z向木桥 (5,4)；4 店铺重排键序 + 2 个缺键
    const streetCoords = [
      [5, 1], [5, 2], [5, 3], [5, 4], [5, 5], [5, 6], [5, 7]
    ];
    const waterCoords = [
      [0, 4], [1, 4], [2, 4], [3, 4], [4, 4], [6, 4], [7, 4], [8, 4], [9, 4], [10, 4], [11, 4]
    ];
    const mailboxes = [
      { id: "M1", at: { x: 4, y: 2 }, address: "风车坊" },
      { id: "M2", at: { x: 6, y: 6 }, address: "农庄" },
      { id: "M3", at: { x: 6, y: 3 }, address: "铁匠铺" },
      { id: "M4", at: { x: 4, y: 5 }, address: "面包店" }
    ];
    return makeDirectoryScenario({
      key: "challenge-1",
      phase: "challenge",
      variant: 1,
      title: "字典查表 · 小镇地址簿",
      variantTitle: "挑战岛 2 · 纵街南北渡桥（重排键序 · 双缺键）",
      goal: "街道改为南北纵贯过木桥！补全重新排序的地址簿，用 address_book.get(target) 动态跨桥投递并跳过「糖果屋」与「山顶灯屋」两笔未登记订单。",
      start: { x: 5, y: 7 },
      startDir: "N",
      bagAt: { x: 5, y: 6 },
      mainAxis: "z",
      mainLine: 5,
      streetCoords,
      waterCoords,
      hill1Coords: [[2, 2], [6, 7], [7, 2], [3, 6], [9, 2], [2, 6], [9, 6], [1, 2]],
      hill2Coords: [[0, 1], [11, 1], [0, 7], [11, 7]],
      bridges: [{ at: { x: 5, y: 4 }, axis: "z" }],
      canals: [1, 2, 3, 7, 8, 9, 10].map((x) => ({ at: { x, y: 4 }, flowDir: "E" })),
      mailboxes,
      addressOrder: ["风车坊", "农庄", "铁匠铺", "面包店"],
      requests: ["农庄", "面包店", "糖果屋", "风车坊", "山顶灯屋"],
      landmarks: [
        { kind: "windmill", at: { x: 2, y: 2 }, label: "风车坊", spinOnComplete: true },
        { kind: "house", at: { x: 6, y: 7 }, label: "农庄" },
        { kind: "blacksmith", at: { x: 7, y: 2 }, label: "铁匠铺" },
        { kind: "bakery", at: { x: 3, y: 6 }, label: "面包店" },
        { kind: "house-blue", at: { x: 9, y: 2 }, label: "北坡蓝屋" },
        { kind: "stall", at: { x: 2, y: 6 }, label: "南岸花摊" },
        { kind: "stall", at: { x: 9, y: 6 }, label: "东湾货摊" },
        { kind: "crates", at: { x: 1, y: 2 } }
      ],
      trees: [[0, 1], [11, 1], [0, 7], [11, 7]],
      refWalk: ["move"],
      hints: [
        "本岛地址簿键顺序已重排为「风车坊、农庄、铁匠铺、面包店」，订单中只有前 3 家在列，另两家未登记。",
        "确认面包店→(4,5)、农庄→(6,6)、风车坊→(4,2)、铁匠铺→(6,3)。",
        "起点 (5,7) 朝北前进 1 步取信袋，再运行「查地址簿派送」与「汇报派送」。"
      ]
    });
  }

  function makeScenarioChallenge2() {
    // 12x9 挑战岛 3：北角入口东行转南纵街 x=6，横河 y=4，z向木桥 (6,4)；起点 (4,1) 距信袋 (6,1) 需走 2 步
    const streetCoords = [
      [4, 1], [5, 1], [6, 1], [6, 2], [6, 3], [6, 4], [6, 5], [6, 6], [6, 7]
    ];
    const waterCoords = [
      [0, 4], [1, 4], [2, 4], [3, 4], [4, 4], [5, 4], [7, 4], [8, 4], [9, 4], [10, 4], [11, 4]
    ];
    const mailboxes = [
      { id: "M1", at: { x: 7, y: 5 }, address: "铁匠铺" },
      { id: "M2", at: { x: 5, y: 3 }, address: "面包店" },
      { id: "M3", at: { x: 7, y: 2 }, address: "风车坊" },
      { id: "M4", at: { x: 5, y: 6 }, address: "海风杂货" }
    ];
    return makeDirectoryScenario({
      key: "challenge-2",
      phase: "challenge",
      variant: 2,
      title: "字典查表 · 小镇地址簿",
      variantTitle: "挑战岛 3 · 东湾双岸纵街（2 步取袋 · 重排键序）",
      goal: "先沿北廊东行 2 步拿到待发信袋，再靠安全字典查表把信送到海风杂货、面包店与铁匠铺，并安全跳过「未登记花摊」。",
      start: { x: 4, y: 1 },
      startDir: "E",
      bagAt: { x: 6, y: 1 },
      mainAxis: "z",
      mainLine: 6,
      streetCoords,
      waterCoords,
      hill1Coords: [[9, 5], [3, 3], [8, 2], [4, 6], [2, 2], [10, 2], [2, 6], [10, 6]],
      hill2Coords: [[0, 1], [11, 1], [0, 7], [11, 7]],
      bridges: [{ at: { x: 6, y: 4 }, axis: "z" }],
      canals: [1, 2, 3, 4, 8, 9, 10].map((x) => ({ at: { x, y: 4 }, flowDir: "E" })),
      mailboxes,
      addressOrder: ["铁匠铺", "面包店", "风车坊", "海风杂货"],
      requests: ["海风杂货", "面包店", "未登记花摊", "铁匠铺"],
      landmarks: [
        { kind: "blacksmith", at: { x: 9, y: 5 }, label: "铁匠铺" },
        { kind: "bakery", at: { x: 3, y: 3 }, label: "面包店" },
        { kind: "windmill", at: { x: 8, y: 2 }, label: "风车坊", spinOnComplete: true },
        { kind: "stall", at: { x: 4, y: 6 }, label: "海风杂货" },
        { kind: "house", at: { x: 2, y: 2 }, label: "西北木屋" },
        { kind: "house-blue", at: { x: 10, y: 2 }, label: "东北蓝屋" },
        { kind: "crates", at: { x: 2, y: 6 } },
        { kind: "crates", at: { x: 10, y: 6 } }
      ],
      trees: [[0, 1], [11, 1], [0, 7], [11, 7]],
      refWalk: ["move", "move"],
      hints: [
        "注意观察信袋位置：从 (4,1) 到 (6,1) 需要连续前进 2 步再 collect()。",
        "地址簿按「铁匠铺、面包店、风车坊、海风杂货」排序，订单却先去南岸海风杂货，再回北岸面包店，动态按键查表才能自动走对。",
        "确保使用 address_book.get(target) 并同时勾选 if pos is not None / else 跳过警告。"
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
      const len = SCENARIOS.challenges.length;
      const idx = ((Number(variant) || 0) % len + len) % len;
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
    const len = SCENARIOS.challenges.length;
    const variant = Number.isInteger(raw) && raw >= 0 && raw < len ? raw : 0;
    return `${phase}-${variant}`;
  }

  function normalizeStepAction(rawAction) {
    const a = String(rawAction || "").trim();
    if (a === "turn_left") return "left";
    if (a === "turn_right") return "right";
    return a;
  }

  function sanitizeAddressBook(raw) {
    const out = {};
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return out;
    for (const [k, v] of Object.entries(raw)) {
      const name = String(k || "").trim().slice(0, 32);
      if (!name) continue;
      const strVal = String(v ?? "").trim();
      out[name] = parseCoordKey(strVal) ? strVal : "";
    }
    return out;
  }

  function sanitizeCommands(rawList, nextIdRef) {
    const out = [];
    for (const item of Array.isArray(rawList) ? rawList.slice(0, MAX_LIMIT) : []) {
      const action = normalizeStepAction(item?.action);
      if (!Object.prototype.hasOwnProperty.call(ACTIONS, action)) continue;
      const rawId = Number(item?.id);
      const id = Number.isInteger(rawId) && rawId > 0 ? rawId : nextIdRef.value++;
      if (id >= nextIdRef.value) nextIdRef.value = id + 1;
      out.push({ id, action });
    }
    return out;
  }

  // Strictly 1 declared parameter: draft(p), key derived solely from p.
  function draft(p) {
    const target = p && typeof p === "object" ? p : {};
    target.townDrafts = target.townDrafts && typeof target.townDrafts === "object" ? target.townDrafts : {};
    const key = taskKeyFromProgress(target);
    let d = target.townDrafts[key];
    if (!d || typeof d !== "object") {
      d = {
        addressBook: {},
        lookupMode: "",
        lookupKey: "target",
        guardMode: "",
        commands: [],
        selected: null,
        nextId: 1,
        undo: null
      };
      target.townDrafts[key] = d;
    }

    const nextIdRef = { value: Math.max(1, Number(d.nextId) || 1) };
    d.addressBook = sanitizeAddressBook(d.addressBook);
    d.lookupMode = ["get", "bracket", "fixed"].includes(d.lookupMode) ? d.lookupMode : "";
    d.lookupKey = typeof d.lookupKey === "string" && d.lookupKey.trim() ? d.lookupKey.trim().slice(0, 32) : "target";
    d.guardMode = ["if_else", "if_only", "no_guard"].includes(d.guardMode) ? d.guardMode : "";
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
      lessonMode: "v22-town-dictionary-address-book",
      title: s.title,
      grid: s.grid.slice(),
      startOverride: copy(s.start),
      startDir: s.startDir,
      targetPositions: [copy(s.bagAt)],
      required: 1,
      energy: s.energy,
      terrain: copy(s.terrain),
      town: {
        version: "2.2",
        diorama: false,
        collectibleKind: "letter",
        mailboxes: copy(s.mailboxes),
        inventory: {
          wood: 0,
          seed: 0,
          wheat: 0,
          bread: 0,
          letter: s.expectedDeliveries.length
        },
        wallet: 0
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
      lessonInputs: {
        addressOrder: s.shopNames.slice(),
        requests: s.requests.slice()
      },
      townLessonMeta: {
        title: s.title,
        variantTitle: s.variantTitle,
        start: copy(s.start),
        startDir: s.startDir,
        bagAt: copy(s.bagAt),
        mainAxis: s.mainAxis,
        mainLine: s.mainLine,
        shopNames: s.shopNames.slice(),
        addressBook: copy(s.addressBook),
        requests: s.requests.slice(),
        expectedDeliveries: s.expectedDeliveries.slice(),
        missingRequests: s.missingRequests.slice(),
        coordOptions: copy(s.coordOptions),
        bridges: copy(s.bridges),
        canals: copy(s.canals),
        landmarks: copy(s.landmarks),
        trees: copy(s.trees)
      },
      semanticConstraints: {
        capability: "dictionary-address-book-get",
        mainAxis: s.mainAxis,
        mainLine: s.mainLine,
        addressBook: copy(s.addressBook),
        addressOrder: s.shopNames.slice(),
        requests: s.requests.slice(),
        expectedDeliveries: s.expectedDeliveries.slice(),
        missingRequests: s.missingRequests.slice(),
        limit
      },
      faultDescriptor: null,
      early: {
        v18: true,
        independent: p.phase === "challenge",
        repairing: false,
        requiresUpload: false,
        key: `${revision}-${p.phase}-${s.variant}`,
        title: s.title,
        goal: s.goal,
        rule: "字典按「键名」查值，与键排列顺序无关。用 pos = address_book.get(target) 安全查表：if pos is not None: 导航并用 deliver(target) 投递；else: 记录跳过警告（不可用 address_book[target] 硬查缺键）。",
        mainStarter: [],
        functionStarter: [],
        faulty: [],
        phaseLabels: ["构造地址簿查表", "跨岸换序独立迁移"],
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

  function buildAddressDictEntries(s, d, reverseKeys = false) {
    const names = reverseKeys ? s.shopNames.slice().reverse() : s.shopNames.slice();
    const entries = [];
    for (const shopName of names) {
      const parsed = parseCoordKey(d?.addressBook?.[shopName]);
      if (parsed) {
        entries.push({ shopName, coord: parsed });
      }
    }
    return entries;
  }

  function traceMotionBeforeLoop(s, commands) {
    let x = s.start.x;
    let y = s.start.y;
    let dirIdx = Math.max(0, DIRECTIONS.indexOf(s.startDir));
    for (const cmd of commands) {
      if (cmd.action === "dispatch_loop") break;
      if (cmd.action === "left") dirIdx = (dirIdx + 3) % 4;
      else if (cmd.action === "right") dirIdx = (dirIdx + 1) % 4;
      else if (cmd.action === "move") {
        const vec = DIR_VECTORS[DIRECTIONS[dirIdx]];
        const nx = x + vec.x;
        const ny = y + vec.y;
        const tile = s.grid[ny]?.[nx] || "_";
        if (!["_", " ", "~", "#"].includes(tile)) {
          x = nx;
          y = ny;
        }
      }
    }
    return { x, y, dirIdx };
  }

  function buildNavigationHelpers(s) {
    const mainLine = Number(s.mainLine);
    const axisLoop = s.mainAxis === "z"
      ? [
          `    while cx != ${mainLine} and cy != ty:`,
          `        cx, cy, cdir = step_dir(cx, cy, cdir, 1 if cx < ${mainLine} else -1, 0)`,
          "    while cy != ty:",
          "        cx, cy, cdir = step_dir(cx, cy, cdir, 0, 1 if cy < ty else -1)",
          "    while cx - tx > 1 or tx - cx > 1:",
          "        cx, cy, cdir = step_dir(cx, cy, cdir, 1 if cx < tx else -1, 0)"
        ]
      : [
          `    while cy != ${mainLine} and cx != tx:`,
          `        cx, cy, cdir = step_dir(cx, cy, cdir, 0, 1 if cy < ${mainLine} else -1)`,
          "    while cx != tx:",
          "        cx, cy, cdir = step_dir(cx, cy, cdir, 1 if cx < tx else -1, 0)",
          "    while cy - ty > 1 or ty - cy > 1:",
          "        cx, cy, cdir = step_dir(cx, cy, cdir, 0, 1 if cy < ty else -1)"
        ];

    return [
      "def face_dir(cdir, want):",
      "    diff = (want - cdir) % 4",
      "    if diff == 1:",
      "        turn_right()",
      "    elif diff == 3:",
      "        turn_left()",
      "    elif diff == 2:",
      "        turn_right()",
      "        turn_right()",
      "    return want",
      "",
      "def step_dir(cx, cy, cdir, dx, dy):",
      "    if dx > 0:",
      "        cdir = face_dir(cdir, 1)",
      "    elif dx < 0:",
      "        cdir = face_dir(cdir, 3)",
      "    elif dy > 0:",
      "        cdir = face_dir(cdir, 2)",
      "    elif dy < 0:",
      "        cdir = face_dir(cdir, 0)",
      "    move()",
      "    return cx + dx, cy + dy, cdir",
      "",
      "def go_to(cx, cy, cdir, pos):",
      "    tx = pos[0]",
      "    ty = pos[1]",
      ...axisLoop,
      "    if ty < cy:",
      "        cdir = face_dir(cdir, 0)",
      "    elif tx > cx:",
      "        cdir = face_dir(cdir, 1)",
      "    elif ty > cy:",
      "        cdir = face_dir(cdir, 2)",
      "    elif tx < cx:",
      "        cdir = face_dir(cdir, 3)",
      "    return cx, cy, cdir"
    ];
  }

  function describeProgram(m, d, preview = false, options = {}) {
    const s = resolveScenarioForMission(m);
    const commands = Array.isArray(d?.commands) ? d.commands : [];
    const limit = Number.isInteger(m?.limit) && m.limit > 0 ? m.limit : DEFAULT_LIMIT;
    const dictEntries = buildAddressDictEntries(s, d, Boolean(options.reverseKeys));
    const hasDispatch = commands.some((c) => c.action === "dispatch_loop");

    if (!preview && commands.length === 0) {
      throw new Error("请先从左侧“选择指令”加入前进、取信袋与查表派送卡片。");
    }
    if (!preview && commands.length > limit) {
      throw new Error(`最多放 ${limit} 张指令卡。`);
    }
    if (!preview && hasDispatch && dictEntries.length === 0) {
      throw new Error("请先在「小镇地址簿」为店铺选好对应的地图坐标。");
    }
    if (!preview && hasDispatch && !d?.lookupMode) {
      throw new Error("请先在「查表与守卫设置」选择字典查表方式。");
    }
    if (!preview && hasDispatch && !d?.guardMode) {
      throw new Error("请先在「查表与守卫设置」选择缺键处理方式。");
    }

    const dictLiteral = dictEntries.length
      ? `{${dictEntries.map((e) => `${pyStr(e.shopName)}: (${e.coord[0]}, ${e.coord[1]})`).join(", ")}}`
      : "{}";
    const requestsLiteral = `[${s.requests.map(pyStr).join(", ")}]`;

    const lines = [
      `address_book = ${dictLiteral}`,
      `requests = ${requestsLiteral}`,
      "delivered = []",
      "skipped = []"
    ];

    if (hasDispatch || preview) {
      lines.push("", ...buildNavigationHelpers(s), "");
    } else {
      lines.push("");
    }

    const preLoopPose = traceMotionBeforeLoop(s, commands);
    const steps = [];
    const lookupMode = d?.lookupMode || "get";
    const fixedKey = d?.lookupKey && d.lookupKey !== "target"
      ? (d.lookupKey === "__wrong__" ? "未登记地址" : d.lookupKey)
      : s.shopNames[0];
    const lookupExpr = lookupMode === "bracket"
      ? (d?.lookupKey && d.lookupKey !== "target" ? `address_book[${pyStr(fixedKey)}]` : "address_book[target]")
      : (lookupMode === "fixed" || (d?.lookupKey && d.lookupKey !== "target"))
        ? `address_book.get(${pyStr(fixedKey)})`
        : "address_book.get(target)";

    const guardMode = d?.guardMode || "if_else";

    for (let index = 0; index < commands.length; index += 1) {
      const cmd = commands[index];
      const info = ACTIONS[cmd.action];
      if (!info) throw new Error(`第 ${index + 1} 条指令无效。`);
      const startLine = lines.length + 1;
      let codeSummary = info.code;

      if (cmd.action === "move") {
        lines.push("move()");
      } else if (cmd.action === "left") {
        lines.push("turn_left()");
      } else if (cmd.action === "right") {
        lines.push("turn_right()");
      } else if (cmd.action === "collect") {
        lines.push("collect()");
      } else if (cmd.action === "deliver") {
        lines.push("deliver()");
      } else if (cmd.action === "report") {
        lines.push("report(delivered)");
      } else if (cmd.action === "dispatch_loop") {
        codeSummary = `pos = ${lookupExpr}`;
        lines.push(`cx, cy, cdir = ${preLoopPose.x}, ${preLoopPose.y}, ${preLoopPose.dirIdx}`);
        lines.push("for target in requests:");
        lines.push(`    pos = ${lookupExpr}`);
        if (guardMode === "no_guard") {
          lines.push("    cx, cy, cdir = go_to(cx, cy, cdir, pos)");
          lines.push("    deliver(target)");
          lines.push("    delivered.append(target)");
        } else if (guardMode === "if_only") {
          lines.push("    if pos is not None:");
          lines.push("        cx, cy, cdir = go_to(cx, cy, cdir, pos)");
          lines.push("        deliver(target)");
          lines.push("        delivered.append(target)");
        } else {
          lines.push("    if pos is not None:");
          lines.push("        cx, cy, cdir = go_to(cx, cy, cdir, pos)");
          lines.push("        deliver(target)");
          lines.push("        delivered.append(target)");
          lines.push("    else:");
          lines.push("        skipped.append(target)");
          lines.push('        report("未登记地址，跳过: " + target)');
        }
      }

      steps.push({
        id: `command-${cmd.id}`,
        commandId: cmd.id,
        index,
        kind: cmd.action,
        label: info.label,
        code: codeSummary,
        line: startLine,
        endLine: lines.length
      });
    }

    return {
      source: lines.join("\n"),
      steps,
      dictEntries,
      lookupExpr,
      guardMode
    };
  }

  function source(m, d, preview = false) {
    return describeProgram(m, d, preview).source;
  }

  function formatRuntimeFailure(error) {
    const baseMsg = root.CodeQuestPythonRuntime.friendlyErrorMessage(error);
    if (/KeyError/i.test(baseMsg)) {
      return `${baseMsg}（直接用 address_book[target] 访问未登记店铺触发了 Python KeyError，请改用 address_book.get(target) 并判断 is not None）`;
    }
    if (/NoneType|subscriptable/i.test(baseMsg)) {
      return `${baseMsg}（未检查 pos is not None 就直接读取坐标，导致空值 None 报错）`;
    }
    return baseMsg;
  }

  async function runSingleExecution(m, code, Sk) {
    const runtime = root.CodeQuestPythonRuntime.create({
      Sk,
      initialEnergy: m.energy,
      apiCallLimit: 240,
      allowedFunctions: ALLOWED_FUNCTIONS,
      languageFeatures: LANGUAGE_FEATURES,
      town: m.town,
      world: {
        grid: m.grid,
        start: copy(m.startOverride),
        startDir: m.startDir,
        required: m.required,
        targetPositions: copy(m.targetPositions),
        terrain: copy(m.terrain)
      }
    });

    try {
      const result = await runtime.compile(code);
      return {
        events: result.events || [],
        finalState: result.finalState || {},
        error: null
      };
    } catch (error) {
      return {
        events: error.partialEvents || [],
        finalState: error.partialState || {},
        error: formatRuntimeFailure(error)
      };
    }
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
      const inFn = event.callId !== null && event.callId !== undefined;
      const step = inFn
        ? callStepById.get(event.callId) || null
        : (desc.steps.find((st) => event.line >= st.line && event.line <= st.endLine) || null);
      return {
        ...event,
        programStep: step?.id || null,
        stepLabel: step?.label || "地址簿初始化"
      };
    });
  }

  // Strictly 2 declared parameters: compile(m, d, Sk = root.Sk) has .length === 2.
  async function compile(m, d, Sk = root.Sk) {
    const desc = describeProgram(m, d, false);
    const primary = await runSingleExecution(m, desc.source, Sk);

    let reorderedCheck = null;
    if (!primary.error) {
      const reversedDesc = describeProgram(m, d, false, { reverseKeys: true });
      const reversedExec = await runSingleExecution(m, reversedDesc.source, Sk);
      reorderedCheck = {
        ok: !reversedExec.error
          && JSON.stringify(reversedExec.finalState?.town?.deliveries || [])
            === JSON.stringify(primary.finalState?.town?.deliveries || [])
          && JSON.stringify(reversedExec.finalState?.variables?.skipped || [])
            === JSON.stringify(primary.finalState?.variables?.skipped || []),
        error: reversedExec.error || null
      };
    }

    return {
      source: desc.source,
      events: mapEventsToSteps(primary.events, desc),
      finalState: primary.finalState,
      error: primary.error,
      reorderedCheck
    };
  }

  function compactTown(t) {
    if (!t || typeof t !== "object") return null;
    return {
      collectibleKind: t.collectibleKind || "letter",
      inventory: { letter: Number(t.inventory?.letter || 0) },
      mailboxes: (t.mailboxes || []).map((mb) => ({
        id: mb.id,
        at: mb.at ? { x: mb.at.x, y: mb.at.y } : null,
        address: mb.address,
        delivered: Boolean(mb.delivered)
      })),
      deliveries: Array.isArray(t.deliveries) ? copy(t.deliveries) : [],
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
      collected: Boolean(s.collected),
      collectedKeys: Array.isArray(s.collectedKeys) ? s.collectedKeys.slice() : [],
      variables: s.variables ? copy(s.variables) : {},
      reports: Array.isArray(s.reports) ? copy(s.reports) : [],
      ticks: s.ticks,
      town: compactTown(s.town)
    };
  }

  function programModel(d) {
    return {
      addressBook: copy(d?.addressBook || {}),
      lookupMode: d?.lookupMode || "",
      lookupKey: d?.lookupKey || "target",
      guardMode: d?.guardMode || "",
      commands: (d?.commands || []).map((c) => ({ id: c.id, action: c.action }))
    };
  }

  function sameArray(a, b) {
    return JSON.stringify(a || []) === JSON.stringify(b || []);
  }

  function assess(m, d, execution, assisted = false) {
    const s = resolveScenarioForMission(m);
    const rawEvents = execution?.events || [];
    const events = rawEvents.map((ev) => ({ ...ev, state: compactState(ev.state) }));
    const finalState = execution?.finalState || {};
    const finalTown = finalState.town || null;
    const deliveries = Array.isArray(finalTown?.deliveries) ? finalTown.deliveries : [];
    const reports = Array.isArray(finalState.reports) ? finalState.reports : [];
    const skippedVar = Array.isArray(finalState.variables?.skipped) ? finalState.variables.skipped : [];
    const deliveredVar = Array.isArray(finalState.variables?.delivered) ? finalState.variables.delivered : [];
    const addressBookVar = finalState.variables?.address_book || null;

    const collectIdx = rawEvents.findIndex((e) => e.type === "collect");
    const firstDeliverIdx = rawEvents.findIndex((e) => e.type === "town-deliver");
    const collectedLetters = Boolean(
      finalState.collected
      && Array.isArray(finalState.collectedKeys)
      && finalState.collectedKeys.length >= 1
      && collectIdx >= 0
      && (firstDeliverIdx < 0 || collectIdx < firstDeliverIdx)
    );

    const deliveredNames = deliveries.map((item) => item.address);
    const allMatched = deliveries.length === s.expectedDeliveries.length
      && deliveries.every((item) => item.matched === true && item.address === item.expected);
    const orderMatches = sameArray(deliveredNames, s.expectedDeliveries);

    const skipWarningsLogged = s.missingRequests.every((missingName) => (
      reports.some((rep) => typeof rep === "string" && rep.includes(missingName) && /跳过|未登记/.test(rep))
      && skippedVar.includes(missingName)
    ));

    const allRegisteredMatchedInDraft = s.shopNames.every((shopName) => {
      const expected = s.addressBook[shopName];
      const parsed = parseCoordKey(d?.addressBook?.[shopName]);
      return Boolean(parsed && parsed[0] === expected[0] && parsed[1] === expected[1]);
    });

    const usesDynamicGet = Boolean(
      d?.lookupMode === "get"
      && d?.lookupKey === "target"
      && d?.guardMode === "if_else"
      && (d?.commands || []).some((c) => c.action === "dispatch_loop")
    );

    const reorderedOk = execution?.reorderedCheck ? Boolean(execution.reorderedCheck.ok) : true;
    const worldSuccess = Boolean(
      !execution?.error
      && collectedLetters
      && allMatched
      && orderMatches
    );
    const conceptSuccess = Boolean(
      worldSuccess
      && usesDynamicGet
      && allRegisteredMatchedInDraft
      && skipWarningsLogged
      && reorderedOk
      && addressBookVar
      && Object.keys(addressBookVar).length === s.shopNames.length
    );
    const success = Boolean(worldSuccess && conceptSuccess);

    const mismatchedDelivery = deliveries.find((item) => item.matched === false) || null;
    let failure = execution?.error || "";
    if (!failure && !collectedLetters) {
      failure = "请先走到镇公所待发信袋格执行 collect() 取齐信件，再按地址簿逐户派送。";
    } else if (!failure && mismatchedDelivery) {
      failure = `投递偏离：订单要送往「${mismatchedDelivery.expected}」，但实际去到了「${mismatchedDelivery.address}」邮箱！请核对「小镇地址簿」坐标与查表键。`;
    } else if (!failure && !allMatched) {
      failure = `还有订单未准确送达：预期送达 ${s.expectedDeliveries.join(" → ")}，实际送达 ${deliveredNames.join(" → ") || "无"}。`;
    } else if (!failure && !orderMatches) {
      failure = `送达顺序与订单不一致：应按 ${s.expectedDeliveries.join(" → ")} 派送。`;
    } else if (!failure && d?.lookupMode !== "get") {
      failure = "必须使用安全的 address_book.get(target) 查表，不能用中括号或写死固定键。";
    } else if (!failure && d?.lookupKey !== "target") {
      failure = "查表时必须用当前变量 target（address_book.get(target)），不能写死店铺名。";
    } else if (!failure && !skipWarningsLogged) {
      failure = `缺少缺键处理警告：当订单出现未登记店铺（${s.missingRequests.join("、")}）时，必须通过 else 分支跳过并输出警告日志。`;
    } else if (!failure && !conceptSuccess) {
      failure = "地址簿字典查表与缺键保护证据还不完整，请检查字典配置与分支守卫。";
    }

    const model = programModel(d);
    const ruleSignature = conceptSuccess
      ? {
          capability: "dictionary-address-book-get",
          lookupMode: "get",
          lookupKey: "target",
          guardMode: "if_else",
          collectibleKind: "letter"
        }
      : {
          lookupMode: d?.lookupMode || "unset",
          lookupKey: d?.lookupKey || "unset",
          guardMode: d?.guardMode || "unset"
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
      conceptSuccess,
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
      ruleVersion: E().canonical(ruleSignature),
      practiceOnly: false,
      targetOrderCorrect: Boolean(orderMatches),
      predictionCorrect: true,
      town: {
        collectibleKind: "letter",
        collectedLetters,
        deliveries: copy(deliveries),
        deliveredNames,
        deliveredVar,
        skipped: skippedVar,
        reports: copy(reports),
        expectedDeliveries: s.expectedDeliveries.slice(),
        missingRequests: s.missingRequests.slice(),
        skipWarningsLogged,
        lookupMode: d?.lookupMode || "",
        lookupKey: d?.lookupKey || "target",
        guardMode: d?.guardMode || "",
        reorderedOk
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
      addressBook: copy(d.addressBook),
      lookupMode: d.lookupMode,
      lookupKey: d.lookupKey,
      guardMode: d.guardMode,
      commands: copy(d.commands),
      selected: d.selected,
      nextId: d.nextId
    };
  }

  function edit(m, p, { action, field, value, limitOverride } = {}) {
    const d = draft(p);
    const s = resolveScenarioForMission(m);
    const limit = Number.isInteger(limitOverride) && limitOverride > 0
      ? limitOverride
      : (Number.isInteger(m?.limit) && m.limit > 0 ? m.limit : s.limit);

    if (typeof field === "string" && field.startsWith("addr:")) {
      const shopName = field.slice(5);
      if (!s.shopNames.includes(shopName)) return { reset: false, notice: "" };
      const raw = String(value ?? "").trim();
      const nextCoord = raw === "" ? "" : (parseCoordKey(raw) ? raw : null);
      if (nextCoord === null || d.addressBook[shopName] === nextCoord) return { reset: false, notice: "" };
      remember(d);
      d.addressBook[shopName] = nextCoord;
      return { reset: true, notice: "" };
    }

    if (field === "lookupMode") {
      const next = String(value ?? "");
      if (!["", "get", "bracket", "fixed"].includes(next) || d.lookupMode === next) return { reset: false, notice: "" };
      remember(d);
      d.lookupMode = next;
      return { reset: true, notice: "" };
    }

    if (field === "lookupKey") {
      const next = String(value ?? "").trim();
      const valid = next === "target" || next === "__wrong__" || s.shopNames.includes(next);
      if (!valid || d.lookupKey === next) return { reset: false, notice: "" };
      remember(d);
      d.lookupKey = next;
      return { reset: true, notice: "" };
    }

    if (field === "guardMode") {
      const next = String(value ?? "");
      if (!["", "if_else", "if_only", "no_guard"].includes(next) || d.guardMode === next) return { reset: false, notice: "" };
      remember(d);
      d.guardMode = next;
      return { reset: true, notice: "" };
    }

    if (action === "select") {
      const targetId = Number(value);
      d.selected = d.selected === targetId ? null : targetId;
      return { reset: false, notice: "" };
    }

    if (action === "undo") {
      if (d.undo) {
        d.addressBook = sanitizeAddressBook(d.undo.addressBook);
        d.lookupMode = d.undo.lookupMode || "";
        d.lookupKey = d.undo.lookupKey || "target";
        d.guardMode = d.undo.guardMode || "";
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
      const norm = normalizeStepAction(value);
      if (!Object.prototype.hasOwnProperty.call(ACTIONS, norm)) return { reset: false, notice: "不支持的指令卡。" };
      const index = d.commands.findIndex((c) => c.id === d.selected);
      if (index < 0 && d.commands.length >= limit) {
        return { reset: false, notice: `最多放 ${limit} 张指令卡。` };
      }
      remember(d);
      const id = index >= 0 ? d.commands[index].id : d.nextId++;
      const step = { id, action: norm };
      if (index >= 0) d.commands.splice(index, 1, step);
      else d.commands.push(step);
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
      return "提示：先在「小镇地址簿」补全店铺坐标并选择 .get(target) 与 if/else 跳过保护，再取信袋、遍历订单派送。";
    }
    if (!attempt.success) {
      return attempt.failure || "请核对地址簿坐标、查表方式与缺键 else 跳过日志。";
    }
    if (p.mastered) {
      return "第 23 课已掌握！无论地址簿键顺序怎么变化，address_book.get(target) 都能精准找对邮箱并安全跳过未登记地址。";
    }
    if (m.early?.independent) {
      return attempt.assisted
        ? "本岛已完成，但使用了强提示。点“换一个等价版本”独立通关即可掌握。"
        : "跨岸地址簿迁移验证完成！";
    }
    return attempt.assisted
      ? "引导岛完成！点击“下一步：跨岸换序独立迁移”自己独立通关即可掌握。"
      : "引导岛成功！全部已登记信件准确送达，未登记订单已安全跳过并留痕。点“下一步”进入挑战！";
  }

  function reference(m, p) {
    const s = resolveScenarioForMission(m);
    const d = draft(p);
    remember(d);
    d.addressBook = Object.fromEntries(
      s.shopNames.map((name) => [name, `${s.addressBook[name][0]},${s.addressBook[name][1]}`])
    );
    d.lookupMode = "get";
    d.lookupKey = "target";
    d.guardMode = "if_else";
    let nextId = Math.max(1, Number(d.nextId) || 1);
    d.commands = s.refCommands.map((action) => ({ id: nextId++, action }));
    d.nextId = nextId;
    d.selected = null;
    return d;
  }

  const adapter = {
    LESSON_NO,
    revision,
    DEFAULT_LIMIT,
    MAX_LIMIT,
    ACTIONS,
    ALLOWED_ACTIONS,
    LOOKUP_MODES,
    GUARD_MODES,
    DIR_LABELS,
    scenario,
    resolveScenarioForMission,
    draft,
    mission,
    describeProgram,
    source,
    compile,
    assess,
    record,
    reconcile,
    edit,
    feedback,
    reference,
    render: (m, p, context = {}) => root.CodeQuestTownLesson23UI.render(m, p, context),
    builder: (m, p, context = {}) => root.CodeQuestTownLesson23UI.builder(m, p, context),
    map: (m, state = null, context = {}) => root.CodeQuestTownLesson23UI.map(m, state, context)
  };

  root.CodeQuestTownLesson23 = adapter;
  root.CodeQuestStructuredLessons.supersede(LESSON_NO, adapter);
  root.CodeQuestStructuredLessons.registerVariant("2.2", LESSON_NO, adapter);
})(typeof globalThis !== "undefined" ? globalThis : window);
