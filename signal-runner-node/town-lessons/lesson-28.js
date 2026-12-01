// 归属工单：12 · 阶段 4（规划与协作）（第 28 课 · 实例状态独立 · 两辆运货车 · 课程适配器）
// PRD 第 5 节对应行：| 28 | 实例状态 | 两辆同款运货车，各自载重与位置独立 | — | 修改一个实例不影响另一个 | 共用一份状态 |
(function (root) {
  "use strict";

  const LESSON_NO = 28;
  const REVISION = "2.2-28.1";
  const DEFAULT_LIMIT = 18;
  const MAX_LIMIT = 24;

  const OWNERSHIP_MODES = ["separate", "alias"];
  const CHARGE_TARGETS = ["cart_b", "cart_a", "both", "none"];

  const OWNERSHIP_LABELS = {
    separate: "cart_b = Cart(...)（分别创建两辆独立运货车）",
    alias: "cart_b = cart_a（别名指向同一辆车）"
  };

  const CHARGE_LABELS = {
    cart_b: "cart_b.recharge(...)（只给东港车 cart_b 充能）",
    cart_a: "cart_a.recharge(...)（只给西港车 cart_a 充能）",
    both: "cart_a 与 cart_b 各自充能",
    none: "不额外充能（保持初始电量）"
  };

  const ACTIONS = {
    recharge: { label: "运货车充能", code: "cart.recharge(k)", kind: "logic" },
    move_a: { label: "西港车前进", code: "cart_a.move()", kind: "motion" },
    collect_a: { label: "西港车装货", code: "cart_a.collect()", kind: "collect" },
    deliver_a: { label: "西港车投递", code: "deliver_cart(cart_a, ...)", kind: "mail" },
    move_b: { label: "东港车前进", code: "cart_b.move()", kind: "motion" },
    collect_b: { label: "东港车装货", code: "cart_b.collect()", kind: "collect" },
    deliver_b: { label: "东港车投递", code: "deliver_cart(cart_b, ...)", kind: "mail" },
    finish: { label: "提交双港回执", code: "finish_mission()", kind: "logic" }
  };

  const ALLOWED_ACTIONS = Object.keys(ACTIONS);
  const ALLOWED_FUNCTIONS = new Set([
    "Cart",
    "Explorer",
    "_raw_move",
    "move",
    "collect",
    "scan",
    "recharge",
    "deliver",
    "is_path_clear",
    "finish_mission"
  ]);
  const LANGUAGE_FEATURES = ["functions", "if-else"];

  const E = () => root.CodeQuestEvidence;
  const copy = (value) => (value === undefined ? undefined : JSON.parse(JSON.stringify(value)));
  const pyStr = (value) => JSON.stringify(String(value ?? ""));

  function buildHarborGrid({ width, height, roadCoords, waterCoords, rockCoords, start, pickupCoords }) {
    const road = new Set((roadCoords || []).map(([x, y]) => `${x},${y}`));
    const water = new Set((waterCoords || []).map(([x, y]) => `${x},${y}`));
    const rock = new Set((rockCoords || []).map(([x, y]) => `${x},${y}`));
    const pickups = new Set((pickupCoords || []).map((pt) => `${pt.x},${pt.y}`));
    const startKey = `${start.x},${start.y}`;
    const rows = [];
    for (let y = 0; y < height; y += 1) {
      let row = "";
      for (let x = 0; x < width; x += 1) {
        const key = `${x},${y}`;
        if (key === startKey) row += "S";
        else if (pickups.has(key)) row += "B";
        else if (water.has(key)) row += "~";
        else if (rock.has(key)) row += "#";
        else if (road.has(key)) row += "s";
        else row += "g";
      }
      rows.push(row);
    }
    return rows;
  }

  function buildHarborTerrain(grid, hillCoords = []) {
    const hillSet = new Set(hillCoords.map(([x, y]) => `${x},${y}`));
    const heights = {};
    for (let y = 0; y < grid.length; y += 1) {
      const row = grid[y] || "";
      for (let x = 0; x < row.length; x += 1) {
        if (row[x] !== "g") continue;
        const key = `${x},${y}`;
        if (hillSet.has(key)) heights[key] = 1;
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

  function makeHarborVariant(spec) {
    const grid = buildHarborGrid({
      width: spec.width,
      height: spec.height,
      roadCoords: spec.roadCoords,
      waterCoords: spec.waterCoords,
      rockCoords: spec.rockCoords,
      start: spec.depotA.start,
      pickupCoords: [spec.depotA.pickupAt, spec.depotB.pickupAt]
    });
    const terrain = buildHarborTerrain(grid, spec.hills || []);
    const mailboxes = [
      {
        id: spec.depotA.mailboxId,
        at: copy(spec.depotA.mailboxAt),
        address: spec.depotA.address,
        delivered: false
      },
      {
        id: spec.depotB.mailboxId,
        at: copy(spec.depotB.mailboxAt),
        address: spec.depotB.address,
        delivered: false
      }
    ];
    const props = [
      ...spec.bridges.map((b) => ({ kind: "plank-bridge", at: copy(b.at), axis: b.axis, variant: "oak" })),
      ...spec.canals.map((c) => ({ kind: "canal", at: copy(c.at), flowing: true, flowDir: c.flowDir || "S" })),
      ...spec.landmarks.map((lm) => ({ ...copy(lm), facing: "E" }))
    ];
    const landmarks = spec.landmarks.map((lm) => ({ kind: lm.kind, at: copy(lm.at), label: lm.label || "" }));
    const worldLabels = [
      { at: copy(spec.depotA.start), text: "西港 cart_a" },
      { at: copy(spec.depotB.start), text: "东港 cart_b" },
      { at: copy(spec.depotA.mailboxAt), text: `${spec.depotA.mailboxId}·${spec.depotA.address}` },
      { at: copy(spec.depotB.mailboxAt), text: `${spec.depotB.mailboxId}·${spec.depotB.address}` }
    ];

    return {
      key: spec.key,
      phase: spec.phase,
      variant: spec.variant,
      title: "第 28 课 · 实例状态独立 · 两辆运货车",
      variantTitle: spec.variantTitle,
      goal: spec.goal,
      grid,
      terrain,
      start: copy(spec.depotA.start),
      startDir: spec.depotA.dir,
      targetPositions: [copy(spec.depotA.pickupAt), copy(spec.depotB.pickupAt)],
      required: 2,
      energy: 64,
      limit: spec.limit || DEFAULT_LIMIT,
      depotA: copy(spec.depotA),
      depotB: copy(spec.depotB),
      rechargeAmount: spec.rechargeAmount,
      mailboxes,
      bridges: copy(spec.bridges),
      canals: copy(spec.canals),
      landmarks,
      props,
      worldLabels,
      hints: spec.hints.slice(),
      referenceCommands: copy(spec.referenceCommands)
    };
  }

  const SCENARIO_SPECS = {
    guided: makeHarborVariant({
      key: "guided-0",
      phase: "guided",
      variant: 0,
      variantTitle: "引导港 · 双港东西直航（13×9）",
      goal: "用 Cart(...) 为西港与东港分别创建独立的 cart_a 与 cart_b，只给缺电的 cart_b 充能后，各自前进装货并投递到本港邮箱，最后提交双港回执。",
      width: 13,
      height: 9,
      roadCoords: [
        [5, 2], [6, 2], [7, 2],
        [1, 4], [2, 4], [3, 4], [4, 4], [5, 4],
        [7, 4], [8, 4], [9, 4], [10, 4], [11, 4]
      ],
      waterCoords: [
        [6, 0], [6, 1], [6, 3], [6, 4], [6, 5], [6, 6], [6, 7], [6, 8]
      ],
      rockCoords: [],
      bridges: [{ at: { x: 6, y: 2 }, axis: "x" }],
      canals: [0, 1, 3, 4, 5, 6, 7, 8].map((y) => ({ at: { x: 6, y }, flowDir: "S" })),
      depotA: {
        name: "cart_a",
        label: "西港运货车",
        start: { x: 1, y: 4 },
        dir: "E",
        energy: 4,
        cargo: 0,
        capacity: 2,
        steps: 3,
        pickupAt: { x: 2, y: 4 },
        dropAt: { x: 4, y: 4 },
        mailboxId: "M1",
        mailboxAt: { x: 4, y: 5 },
        address: "西港仓库"
      },
      depotB: {
        name: "cart_b",
        label: "东港运货车",
        start: { x: 11, y: 4 },
        dir: "W",
        energy: 1,
        cargo: 1,
        capacity: 3,
        steps: 3,
        pickupAt: { x: 9, y: 4 },
        dropAt: { x: 8, y: 4 },
        mailboxId: "M2",
        mailboxAt: { x: 8, y: 5 },
        address: "东港烘焙坊"
      },
      rechargeAmount: 3,
      hills: [[0, 1], [1, 1], [2, 1], [10, 1], [11, 1], [0, 7], [11, 7]],
      landmarks: [
        { kind: "house-blue", at: { x: 1, y: 2 }, label: "西港调度屋" },
        { kind: "bakery", at: { x: 8, y: 2 }, label: "东港烘焙坊" },
        { kind: "windmill", at: { x: 10, y: 2 }, spinOnComplete: true, label: "港湾风车" },
        { kind: "house", at: { x: 2, y: 6 }, label: "西岸民居" },
        { kind: "stall", at: { x: 10, y: 6 }, label: "海鲜杂货摊" },
        { kind: "crates", at: { x: 1, y: 5 } },
        { kind: "crates", at: { x: 11, y: 5 } },
        { kind: "pines", at: { x: 0, y: 1 } },
        { kind: "pines", at: { x: 11, y: 1 } },
        { kind: "pines", at: { x: 0, y: 7 } },
        { kind: "pines", at: { x: 11, y: 7 } }
      ],
      hints: [
        "看上方的实例观察面板：cart_a 有 4 点能量足够走 3 步；cart_b 只有 1 点能量，必须先充能再开走。",
        "不要选 cart_b = cart_a（别名），否则 cart_b 会指向同一辆 cart_a，导致西港车越线跌进运河或耗尽能量，东港也没人送货。",
        "推荐设置：实例创建选「分别创建两辆独立运货车」，充能对象选「cart_b.recharge(3)」；程序顺序为：西港车(前进→装货→前进→前进→投递) + 充能 + 东港车(前进→前进→装货→前进→投递) + 提交双港回执。"
      ],
      referenceCommands: [
        "move_a", "collect_a", "move_a", "move_a", "deliver_a",
        "recharge",
        "move_b", "move_b", "collect_b", "move_b", "deliver_b",
        "finish"
      ]
    }),
    challenges: [
      makeHarborVariant({
        key: "challenge-0",
        phase: "challenge",
        variant: 0,
        variantTitle: "独立迁移 1 · 南北纵贯双港（13×9）",
        goal: "西港车 cart_a 朝南行驶、东港车 cart_b 朝北行驶！确认两辆车各自独立的初始坐标、朝向、电量与载货数，分别完成 4 步航道投递。",
        width: 13,
        height: 9,
        roadCoords: [
          [5, 4], [6, 4], [7, 4],
          [3, 1], [3, 2], [3, 3], [3, 4], [3, 5], [3, 6],
          [9, 2], [9, 3], [9, 4], [9, 5], [9, 6], [9, 7]
        ],
        waterCoords: [
          [6, 0], [6, 1], [6, 2], [6, 3], [6, 5], [6, 6], [6, 7], [6, 8]
        ],
        rockCoords: [[3, 7], [9, 1]],
        bridges: [{ at: { x: 6, y: 4 }, axis: "x" }],
        canals: [0, 1, 2, 3, 5, 6, 7, 8].map((y) => ({ at: { x: 6, y }, flowDir: "S" })),
        depotA: {
          name: "cart_a",
          label: "西港运货车",
          start: { x: 3, y: 1 },
          dir: "S",
          energy: 5,
          cargo: 1,
          capacity: 3,
          steps: 4,
          pickupAt: { x: 3, y: 2 },
          dropAt: { x: 3, y: 5 },
          mailboxId: "M1",
          mailboxAt: { x: 2, y: 5 },
          address: "西堤钟楼"
        },
        depotB: {
          name: "cart_b",
          label: "东港运货车",
          start: { x: 9, y: 7 },
          dir: "N",
          energy: 2,
          cargo: 2,
          capacity: 4,
          steps: 4,
          pickupAt: { x: 9, y: 5 },
          dropAt: { x: 9, y: 3 },
          mailboxId: "M2",
          mailboxAt: { x: 10, y: 3 },
          address: "东崖灯塔铺"
        },
        rechargeAmount: 4,
        hills: [[0, 1], [1, 2], [10, 2], [11, 1], [0, 7], [11, 7]],
        landmarks: [
          { kind: "house-blue", at: { x: 1, y: 2 }, label: "西堤调度室" },
          { kind: "stall", at: { x: 1, y: 5 }, label: "码头货摊" },
          { kind: "bakery", at: { x: 10, y: 2 }, label: "东崖面包房" },
          { kind: "windmill", at: { x: 11, y: 3 }, spinOnComplete: true, label: "崖顶风车" },
          { kind: "house", at: { x: 10, y: 6 }, label: "东港木屋" },
          { kind: "crates", at: { x: 2, y: 2 } },
          { kind: "crates", at: { x: 10, y: 7 } },
          { kind: "pines", at: { x: 0, y: 1 } },
          { kind: "pines", at: { x: 11, y: 1 } },
          { kind: "pines", at: { x: 0, y: 7 } },
          { kind: "pines", at: { x: 11, y: 7 } }
        ],
        hints: [
          "这关西港车道朝南（S）共 4 步，东港车道朝北（N）共 4 步；cart_b 初始只有 2 点能量，走完 4 步会中途缺电。",
          "只给 cart_a 充能无法帮到 cart_b；必须保证两个对象各自独立且给 cart_b 充能。",
          "西港：前进→装货→前进×3→投递；充能（cart_b）；东港：前进×2→装货→前进×2→投递；最后提交回执。"
        ],
        referenceCommands: [
          "move_a", "collect_a", "move_a", "move_a", "move_a", "deliver_a",
          "recharge",
          "move_b", "move_b", "collect_b", "move_b", "move_b", "deliver_b",
          "finish"
        ]
      }),
      makeHarborVariant({
        key: "challenge-1",
        phase: "challenge",
        variant: 1,
        variantTitle: "独立迁移 2 · 横跨运河双岸（14×9）",
        goal: "运河横贯南北两岸，纵桥连接南北码头！西岸 cart_a 朝西送 3 步，南湾 cart_b 朝东送 4 步（初始电量仅 2），独立完成双岸装货与投递。",
        width: 14,
        height: 9,
        roadCoords: [
          [7, 3], [7, 4], [7, 5],
          [1, 2], [2, 2], [3, 2], [4, 2], [5, 2],
          [8, 6], [9, 6], [10, 6], [11, 6], [12, 6]
        ],
        waterCoords: [
          [0, 4], [1, 4], [2, 4], [3, 4], [4, 4], [5, 4], [6, 4],
          [8, 4], [9, 4], [10, 4], [11, 4], [12, 4], [13, 4]
        ],
        rockCoords: [[0, 2], [13, 6]],
        bridges: [{ at: { x: 7, y: 4 }, axis: "z" }],
        canals: [1, 2, 5, 9, 10, 12].map((x) => ({ at: { x, y: 4 }, flowDir: "E" })),
        depotA: {
          name: "cart_a",
          label: "北岸运货车",
          start: { x: 5, y: 2 },
          dir: "W",
          energy: 5,
          cargo: 2,
          capacity: 4,
          steps: 3,
          pickupAt: { x: 4, y: 2 },
          dropAt: { x: 2, y: 2 },
          mailboxId: "M1",
          mailboxAt: { x: 2, y: 1 },
          address: "北岸面包屋"
        },
        depotB: {
          name: "cart_b",
          label: "南湾运货车",
          start: { x: 8, y: 6 },
          dir: "E",
          energy: 2,
          cargo: 0,
          capacity: 3,
          steps: 4,
          pickupAt: { x: 10, y: 6 },
          dropAt: { x: 12, y: 6 },
          mailboxId: "M2",
          mailboxAt: { x: 12, y: 7 },
          address: "南湾杂货摊"
        },
        rechargeAmount: 3,
        hills: [[1, 1], [5, 1], [10, 2], [11, 7], [2, 7], [12, 1]],
        landmarks: [
          { kind: "bakery", at: { x: 1, y: 1 }, label: "北岸面包屋" },
          { kind: "house-blue", at: { x: 5, y: 1 }, label: "北岸调度站" },
          { kind: "windmill", at: { x: 10, y: 2 }, spinOnComplete: true, label: "东坡风车" },
          { kind: "stall", at: { x: 11, y: 7 }, label: "南湾杂货摊" },
          { kind: "house", at: { x: 2, y: 7 }, label: "南岸仓库" },
          { kind: "crates", at: { x: 6, y: 1 } },
          { kind: "crates", at: { x: 9, y: 7 } },
          { kind: "pines", at: { x: 0, y: 0 } },
          { kind: "pines", at: { x: 12, y: 1 } },
          { kind: "pines", at: { x: 1, y: 7 } },
          { kind: "pines", at: { x: 13, y: 7 } }
        ],
        hints: [
          "这轮运河东西横向分隔两岸，cart_a 从 (5,2) 朝西走 3 步到 (2,2)，cart_b 从 (8,6) 朝东走 4 步到 (12,6)。",
          "cart_b 初始只有 2 点能量、0 件货物，走完 4 步并在 (10,6) 装货需要预先充能。",
          "分别创建 cart_a 与 cart_b，给 cart_b 充能，编排两条路线后提交回执。"
        ],
        referenceCommands: [
          "move_a", "collect_a", "move_a", "move_a", "deliver_a",
          "recharge",
          "move_b", "move_b", "collect_b", "move_b", "move_b", "deliver_b",
          "finish"
        ]
      }),
      makeHarborVariant({
        key: "challenge-2",
        phase: "challenge",
        variant: 2,
        variantTitle: "独立迁移 3 · 对角异向深水港（14×10）",
        goal: "西屿车 cart_a 从南朝北行驶 3 步，东湾车 cart_b 过桥旁朝东行驶 4 步（初始电量仅 1）！两车状态互不干扰，完成双港全部投递。",
        width: 14,
        height: 10,
        roadCoords: [
          [6, 5], [7, 5],
          [3, 3], [3, 4], [3, 5], [3, 6], [3, 7],
          [8, 5], [9, 5], [10, 5], [11, 5], [12, 5]
        ],
        waterCoords: [
          [7, 0], [7, 1], [7, 2], [7, 3], [7, 4], [7, 6], [7, 7], [7, 8], [7, 9]
        ],
        rockCoords: [[3, 2], [13, 5]],
        bridges: [{ at: { x: 7, y: 5 }, axis: "x" }],
        canals: [0, 1, 2, 3, 4, 6, 7, 8, 9].map((y) => ({ at: { x: 7, y }, flowDir: "S" })),
        depotA: {
          name: "cart_a",
          label: "西屿运货车",
          start: { x: 3, y: 7 },
          dir: "N",
          energy: 4,
          cargo: 2,
          capacity: 4,
          steps: 3,
          pickupAt: { x: 3, y: 6 },
          dropAt: { x: 3, y: 4 },
          mailboxId: "M1",
          mailboxAt: { x: 2, y: 4 },
          address: "西屿风车坊"
        },
        depotB: {
          name: "cart_b",
          label: "东湾运货车",
          start: { x: 8, y: 5 },
          dir: "E",
          energy: 1,
          cargo: 0,
          capacity: 2,
          steps: 4,
          pickupAt: { x: 9, y: 5 },
          dropAt: { x: 12, y: 5 },
          mailboxId: "M2",
          mailboxAt: { x: 12, y: 4 },
          address: "东湾货站"
        },
        rechargeAmount: 4,
        hills: [[1, 4], [4, 7], [11, 3], [11, 7], [9, 7], [12, 1]],
        landmarks: [
          { kind: "windmill", at: { x: 1, y: 4 }, spinOnComplete: true, label: "西屿风车坊" },
          { kind: "house-blue", at: { x: 4, y: 7 }, label: "西屿调度所" },
          { kind: "bakery", at: { x: 11, y: 3 }, label: "东湾烘焙坊" },
          { kind: "house", at: { x: 11, y: 7 }, label: "东湾货栈" },
          { kind: "stall", at: { x: 9, y: 7 }, label: "港湾早市" },
          { kind: "crates", at: { x: 2, y: 7 } },
          { kind: "crates", at: { x: 9, y: 3 } },
          { kind: "pines", at: { x: 0, y: 1 } },
          { kind: "pines", at: { x: 12, y: 1 } },
          { kind: "pines", at: { x: 1, y: 8 } },
          { kind: "pines", at: { x: 13, y: 8 } }
        ],
        hints: [
          "cart_a 从 (3,7) 朝北走 3 步到 (3,4)，在 (3,6) 装货；cart_b 从 (8,5) 朝东走 4 步到 (12,5)，在 (9,5) 装货。",
          "东湾 cart_b 初始只有 1 点能量，至少需要充能 4 点才能走完 4 步到达 (12,5)。",
          "独立创建两辆车并充能 cart_b，双线各自装货投递后提交回执。"
        ],
        referenceCommands: [
          "move_a", "collect_a", "move_a", "move_a", "deliver_a",
          "recharge",
          "move_b", "collect_b", "move_b", "move_b", "move_b", "deliver_b",
          "finish"
        ]
      })
    ]
  };

  function scenario(phase = "guided", variant = 0) {
    if (phase === "challenge") {
      const len = SCENARIO_SPECS.challenges.length;
      const idx = ((Number(variant) || 0) % len + len) % len;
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

  function sanitizeCommand(rawItem, fallbackId) {
    const action = typeof rawItem?.action === "string" ? rawItem.action.trim() : "";
    if (!ALLOWED_ACTIONS.includes(action)) return null;
    const rawId = Number(rawItem?.id);
    const id = Number.isInteger(rawId) && rawId > 0 ? rawId : fallbackId;
    if (action === "deliver_a" || action === "deliver_b") {
      const arg = typeof rawItem?.arg === "string" ? rawItem.arg.trim().slice(0, 24) : "";
      return { id, action, arg };
    }
    return { id, action };
  }

  // Strictly 1 declared parameter: draft(p).length === 1.
  function draft(p) {
    p.townDrafts = p.townDrafts && typeof p.townDrafts === "object" ? p.townDrafts : {};
    const key = taskKeyFromProgress(p);
    if (!p.townDrafts[key] || typeof p.townDrafts[key] !== "object") {
      p.townDrafts[key] = {
        fields: { ownership: "", chargeTarget: "" },
        commands: [],
        selected: null,
        nextId: 1,
        undo: null
      };
    }
    const d = p.townDrafts[key];
    const rawFields = d.fields && typeof d.fields === "object" ? d.fields : {};
    d.fields = {
      ownership: OWNERSHIP_MODES.includes(rawFields.ownership) ? rawFields.ownership : "",
      chargeTarget: CHARGE_TARGETS.includes(rawFields.chargeTarget) ? rawFields.chargeTarget : ""
    };
    const clean = [];
    let nextId = 1;
    for (const item of Array.isArray(d.commands) ? d.commands.slice(0, MAX_LIMIT) : []) {
      const norm = sanitizeCommand(item, nextId);
      if (norm) {
        clean.push(norm);
        nextId = Math.max(nextId, norm.id + 1);
      }
    }
    d.commands = clean;
    d.nextId = Math.max(Number(d.nextId) || 1, nextId);
    if (!d.commands.some((c) => c.id === d.selected)) d.selected = null;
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
          systemDrafts: copy(p.systemDrafts || {}),
          townDrafts: copy(p.townDrafts || {}),
          dataDrafts: copy(p.dataDrafts || {})
        }
      };
    }
    p.contentRevision = REVISION;
    p.phase = "guided";
    p.variant = 0;
    p.systemDrafts = {};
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

  function mission(base, p, options = {}) {
    archiveRevisionIfNeeded(p);
    p.attempts = (p.attempts || []).filter((a) => a.contentRevision === REVISION);

    const s = scenario(p.phase, p.variant);
    const override = options?.limitOverride ?? base?.limitOverride;
    const limit = Number.isInteger(override) && override > 0 ? override : s.limit;

    const m = {
      ...base,
      lessonNo: LESSON_NO,
      contentRevision: REVISION,
      lessonMode: "v22-town-independent-instances",
      title: s.title,
      grid: s.grid.slice(),
      startOverride: copy(s.start),
      startDir: s.startDir,
      targetPositions: copy(s.targetPositions),
      required: s.required,
      energy: s.energy,
      limit,
      terrain: copy(s.terrain),
      town: {
        version: "2.2",
        diorama: false,
        collectibleKind: "letter",
        mailboxes: copy(s.mailboxes),
        inventory: { wood: 0, seed: 0, wheat: 0, bread: 0, letter: 2 },
        wallet: 0
      },
      worldProps: copy(s.props),
      worldLabels: copy(s.worldLabels),
      allowed: ALLOWED_ACTIONS.slice(),
      solution: [],
      solutionFn: [],
      routeChoices: [],
      pythonStudio: null,
      functionEnabled: false,
      townVariantTitle: s.variantTitle,
      lessonInputs: {
        depotA: copy(s.depotA),
        depotB: copy(s.depotB),
        rechargeAmount: s.rechargeAmount
      },
      townLessonMeta: {
        title: s.title,
        variantTitle: s.variantTitle,
        depotA: copy(s.depotA),
        depotB: copy(s.depotB),
        rechargeAmount: s.rechargeAmount,
        mailboxes: copy(s.mailboxes),
        bridges: copy(s.bridges),
        canals: copy(s.canals),
        landmarks: copy(s.landmarks)
      },
      semanticConstraints: {
        capability: "independent-instance-state",
        collectibleKind: "letter",
        depotA: copy(s.depotA),
        depotB: copy(s.depotB),
        rechargeAmount: s.rechargeAmount,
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
        rule: "同类不等于同一辆车：用 Cart(...) 创建的两个实例各自保存坐标、朝向、剩余电量和载货；cart_b = cart_a 只是别名引用，修改一个会直接改变同一个对象。",
        mainStarter: [],
        functionStarter: [],
        faulty: [],
        phaseLabels: ["双港独立实例引导", "异向双港迁移"],
        targets: copy(s.targetPositions),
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

  function describeProgram(m, d, preview = false) {
    const s = resolveScenarioForMission(m);
    const commands = Array.isArray(d?.commands) ? d.commands : [];
    const fields = d?.fields || { ownership: "", chargeTarget: "" };
    const limit = Number.isInteger(m?.limit) && m.limit > 0 ? m.limit : DEFAULT_LIMIT;

    if (!preview && commands.length === 0) {
      throw new Error("请先从左侧点击指令卡，编排两辆运货车的行动。");
    }
    if (!preview && commands.length > limit) {
      throw new Error(`最多放 ${limit} 张指令卡。`);
    }
    if (!preview && !OWNERSHIP_MODES.includes(fields.ownership)) {
      throw new Error("请先选择实例创建方式（分别创建 cart_b = Cart(...) 还是别名 cart_b = cart_a）。");
    }
    const hasRechargeCard = commands.some((c) => c.action === "recharge");
    if (!preview && hasRechargeCard && !CHARGE_TARGETS.includes(fields.chargeTarget)) {
      throw new Error("请先选择充能接收对象（cart_b 或 cart_a）。");
    }

    const lines = [];
    const previewLines = [];
    const steps = [];
    const pushLine = (text, showInPreview = true) => {
      lines.push(text);
      const lineNo = lines.length;
      if (showInPreview) previewLines.push({ line: lineNo, text });
      return lineNo;
    };

    // Internal helper prelude: wraps Explorer.move so per-instance energy <= 0 throws real Skulpt failure,
    // and provides deliver_cart(cart, addr) that syncs active object before deliver(addr).
    pushLine("Cart = Explorer", false);
    pushLine("_raw_move = Explorer.move", false);
    pushLine("def _guarded_move(self):", false);
    pushLine('    assert self.energy > 0, self.name + " 能量耗尽，无法继续前进（low-energy）！"', false);
    pushLine("    _raw_move(self)", false);
    pushLine("Explorer.move = _guarded_move", false);
    pushLine("def deliver_cart(cart, addr):", false);
    pushLine("    cart.scan()", false);
    pushLine("    deliver(addr)", false);

    const a = s.depotA;
    const b = s.depotB;
    pushLine(`cart_a = Cart("cart_a", ${a.energy}, ${a.start.x}, ${a.start.y}, ${pyStr(a.dir)}, ${a.cargo}, ${a.capacity})`, true);
    if (fields.ownership === "alias") {
      pushLine("cart_b = cart_a", true);
    } else if (fields.ownership === "separate") {
      pushLine(`cart_b = Cart("cart_b", ${b.energy}, ${b.start.x}, ${b.start.y}, ${pyStr(b.dir)}, ${b.cargo}, ${b.capacity})`, true);
    } else {
      pushLine("cart_b = ?  # 请选择实例创建方式", true);
    }
    pushLine("", true);

    if (commands.length === 0) {
      pushLine("# 请从左侧添加两辆运货车的行驶、充能、装货与投递指令", true);
    }

    commands.forEach((item, index) => {
      let code = "";
      let label = ACTIONS[item.action]?.label || item.action;

      if (item.action === "recharge") {
        const amt = s.rechargeAmount;
        if (fields.chargeTarget === "cart_b") {
          code = `cart_b.recharge(${amt})`;
        } else if (fields.chargeTarget === "cart_a") {
          code = `cart_a.recharge(${amt})`;
        } else if (fields.chargeTarget === "both") {
          code = `cart_a.recharge(${amt})\ncart_b.recharge(${amt})`;
        } else if (fields.chargeTarget === "none") {
          code = "# 未给任何运货车充能";
        } else {
          code = `?.recharge(${amt})`;
        }
      } else if (item.action === "move_a") {
        code = "cart_a.move()";
      } else if (item.action === "collect_a") {
        code = "cart_a.collect()";
      } else if (item.action === "deliver_a") {
        const addr = item.arg || a.address;
        code = `deliver_cart(cart_a, ${pyStr(addr)})`;
      } else if (item.action === "move_b") {
        code = "cart_b.move()";
      } else if (item.action === "collect_b") {
        code = "cart_b.collect()";
      } else if (item.action === "deliver_b") {
        const addr = item.arg || b.address;
        code = `deliver_cart(cart_b, ${pyStr(addr)})`;
      } else if (item.action === "finish") {
        code = "finish_mission()";
      } else {
        throw new Error(`第 ${index + 1} 条指令无法识别。`);
      }

      const startLine = lines.length + 1;
      for (const part of code.split("\n")) {
        pushLine(part, true);
      }
      steps.push({
        id: `command-${item.id}`,
        commandId: item.id,
        index,
        kind: item.action,
        label,
        code,
        line: startLine,
        endLine: lines.length
      });
    });

    return {
      source: lines.join("\n"),
      lines,
      previewLines,
      steps
    };
  }

  function source(m, d, preview = false) {
    return describeProgram(m, d, preview).source;
  }

  function mapEventsToSteps(events, desc) {
    const helperNames = new Set(["_guarded_move", "deliver_cart"]);
    const internalVars = new Set(["Cart", "_raw_move"]);
    const callStepById = new Map();

    for (const ev of events || []) {
      if (ev.type === "function-call" && ev.callId !== null && ev.callId !== undefined) {
        const caller = desc.steps.find((st) => ev.line >= st.line && ev.line <= st.endLine) || null;
        if (caller) callStepById.set(ev.callId, caller);
      }
    }

    return (events || []).map((ev) => {
      const directStep = desc.steps.find((st) => ev.line >= st.line && ev.line <= st.endLine) || null;
      const callerStep = ev.callId ? (callStepById.get(ev.callId) || null) : null;
      const step = directStep || callerStep;
      const isHelperCall = Boolean(
        (ev.type === "function-call" && helperNames.has(ev.functionCall?.name))
        || (ev.type === "function-end" && helperNames.has(ev.functionEnd?.name))
        || (ev.type === "variable" && internalVars.has(ev.variable?.name))
      );
      return {
        ...ev,
        programStep: step?.id || null,
        stepLabel: step?.label || "实例初始化",
        internalHelper: isHelperCall
      };
    });
  }

  // Strictly 2 declared parameters: compile(m, d, Sk = root.Sk).length === 2.
  async function compile(m, d, Sk = root.Sk) {
    const s = resolveScenarioForMission(m);
    const desc = describeProgram(m, d, false);
    const townSpec = {
      version: "2.2",
      diorama: false,
      collectibleKind: "letter",
      mailboxes: copy(s.mailboxes),
      inventory: { wood: 0, seed: 0, wheat: 0, bread: 0, letter: 2 },
      wallet: 0
    };
    const runtime = root.CodeQuestPythonRuntime.create({
      Sk,
      initialEnergy: m.energy,
      apiCallLimit: 400,
      allowedFunctions: ALLOWED_FUNCTIONS,
      languageFeatures: LANGUAGE_FEATURES,
      objectModel: true,
      multiObject: true,
      town: townSpec,
      world: {
        grid: m.grid,
        start: copy(m.startOverride),
        startDir: m.startDir,
        required: m.required,
        targetPositions: copy(m.targetPositions),
        terrain: copy(m.terrain)
      }
    });

    let execution;
    try {
      const res = await runtime.compile(desc.source);
      execution = {
        events: res.events || [],
        finalState: res.finalState || {},
        error: null
      };
    } catch (error) {
      const rawMsg = root.CodeQuestPythonRuntime.friendlyErrorMessage(error);
      const cleanMsg = String(rawMsg || "").replace(/^AssertionError:\s*/i, "");
      execution = {
        events: error.partialEvents || [],
        finalState: error.partialState || {},
        error: cleanMsg
      };
    }

    return {
      source: desc.source,
      events: mapEventsToSteps(execution.events, desc),
      finalState: execution.finalState,
      error: execution.error
    };
  }

  function compactTown(t) {
    if (!t || typeof t !== "object") return null;
    return {
      collectibleKind: t.collectibleKind || "letter",
      inventory: t.inventory ? { letter: Number(t.inventory.letter || 0) } : { letter: 0 },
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

  function compactState(st) {
    if (!st || typeof st !== "object") return {};
    return {
      x: st.x,
      y: st.y,
      direction: st.direction,
      directionName: st.directionName,
      energy: st.energy,
      ticks: st.ticks,
      collectedKeys: Array.isArray(st.collectedKeys) ? st.collectedKeys.slice() : [],
      objects: st.objects ? copy(st.objects) : {},
      town: compactTown(st.town)
    };
  }

  function programModel(d) {
    return {
      fields: {
        ownership: d?.fields?.ownership || "",
        chargeTarget: d?.fields?.chargeTarget || ""
      },
      commands: (d?.commands || []).map((c) => (
        c.arg ? { id: c.id, action: c.action, arg: c.arg } : { id: c.id, action: c.action }
      ))
    };
  }

  function assess(m, d, execution, assisted = false) {
    const s = resolveScenarioForMission(m);
    const rawEvents = execution?.events || [];
    const events = rawEvents.map((ev) => ({ ...ev, state: compactState(ev.state) }));
    const finalState = execution?.finalState || {};
    const finalTown = finalState.town || {};
    const objects = finalState.objects || {};
    const cartA = objects.cart_a || null;
    const cartB = objects.cart_b || null;
    const mailboxes = Array.isArray(finalTown.mailboxes) ? finalTown.mailboxes : [];
    const deliveries = Array.isArray(finalTown.deliveries) ? finalTown.deliveries : [];
    const collectedKeys = Array.isArray(finalState.collectedKeys) ? finalState.collectedKeys : [];

    const a = s.depotA;
    const b = s.depotB;
    const aPickupKey = `${a.pickupAt.x},${a.pickupAt.y}`;
    const bPickupKey = `${b.pickupAt.x},${b.pickupAt.y}`;

    const mailboxA = mailboxes.find((mb) => mb.id === a.mailboxId) || null;
    const mailboxB = mailboxes.find((mb) => mb.id === b.mailboxId) || null;
    const deliveredA = Boolean(mailboxA?.delivered && deliveries.some((del) => del.mailboxId === a.mailboxId && del.matched === true));
    const deliveredB = Boolean(mailboxB?.delivered && deliveries.some((del) => del.mailboxId === b.mailboxId && del.matched === true));

    const cartAAtDrop = Boolean(cartA && cartA.x === a.dropAt.x && cartA.y === a.dropAt.y);
    const cartBAtDrop = Boolean(cartB && cartB.x === b.dropAt.x && cartB.y === b.dropAt.y);
    const cartACargoOk = Boolean(cartA && cartA.cargo === a.cargo + 1 && collectedKeys.includes(aPickupKey));
    const cartBCargoOk = Boolean(cartB && cartB.cargo === b.cargo + 1 && collectedKeys.includes(bPickupKey));
    const cartAEnergyOk = Boolean(cartA && Number(cartA.energy) >= 1);
    const cartBEnergyOk = Boolean(cartB && Number(cartB.energy) >= 1);

    const worldSuccess = Boolean(
      !execution?.error
      && finalState.dataComplete === true
      && cartA
      && cartB
      && cartAAtDrop
      && cartBAtDrop
      && cartACargoOk
      && cartBCargoOk
      && cartAEnergyOk
      && cartBEnergyOk
      && deliveredA
      && deliveredB
    );

    const fields = d?.fields || {};
    const independentObjects = Boolean(
      fields.ownership === "separate"
      && cartA
      && cartB
      && cartA.initialEnergy === a.energy
      && cartB.initialEnergy === b.energy
      && cartA.directionName === a.dir
      && cartB.directionName === b.dir
    );
    const validCharge = ["cart_b", "both"].includes(fields.chargeTarget)
      && Array.isArray(cartB?.actions)
      && cartB.actions.includes("recharge");

    const conceptSuccess = Boolean(
      worldSuccess
      && independentObjects
      && validCharge
      && Array.isArray(cartA?.actions) && cartA.actions.includes("move") && cartA.actions.includes("collect")
      && Array.isArray(cartB?.actions) && cartB.actions.includes("move") && cartB.actions.includes("collect")
    );

    const failEvt = [...rawEvents].reverse().find((ev) => ev.failure || ev.failureKind || ev.type === "fall" || ev.type === "collision-fail" || ev.type === "action-fail") || null;
    const isLowEnergyErr = Boolean(
      (execution?.error && /能量耗尽|low-energy/i.test(execution.error))
      || (cartB && Number(cartB.energy) <= 0 && !cartBAtDrop)
    );
    const cartAMovesCount = Array.isArray(cartA?.actions) ? cartA.actions.filter((act) => act === "move").length : 0;

    let errorCode = "";
    let failure = "";

    if (fields.ownership === "alias" || (!cartB && cartA)) {
      errorCode = "alias-shared-state";
      failure = `cart_b = cart_a 只是别名！cart_a 被连续驱动了 ${cartAMovesCount} 次${execution?.error ? `（${execution.error}）` : ""}，东港没有独立 cart_b 实例，货物也未送达「${b.address}」。`;
    } else if (isLowEnergyErr) {
      errorCode = "low-energy";
      failure = fields.chargeTarget === "cart_a"
        ? `只给 cart_a 充能不会增加 cart_b 的电量！cart_b 初始只有 ${b.energy} 点能量，在中途 (${cartB?.x ?? "?"}, ${cartB?.y ?? "?"}) 耗尽停驶。`
        : (execution?.error || `cart_b 电量耗尽，未能抵达「${b.address}」，请为 cart_b 充能。`);
    } else if (execution?.error) {
      errorCode = failEvt?.failureKind || failEvt?.failure || failEvt?.type || "runtime-error";
      failure = execution.error;
    } else if (!cartACargoOk || !cartBCargoOk) {
      errorCode = "missing-collect";
      failure = !cartACargoOk
        ? `西港车 cart_a 尚未在 (${a.pickupAt.x}, ${a.pickupAt.y}) 装上补充货物。`
        : `东港车 cart_b 尚未在 (${b.pickupAt.x}, ${b.pickupAt.y}) 装上补充货物。`;
    } else if (!deliveredA || !deliveredB) {
      const mismatch = deliveries.find((del) => del.matched === false);
      if (mismatch) {
        errorCode = "wrong-address";
        failure = `向 ${mismatch.mailboxId}（${mismatch.address}）投递时填成了「${mismatch.expected}」，请核对本港邮箱地址。`;
      } else {
        errorCode = "missed-mailbox";
        failure = !deliveredA
          ? `西港邮箱 ${a.mailboxId}（${a.address}）还未收到投递。`
          : `东港邮箱 ${b.mailboxId}（${b.address}）还未收到投递。`;
      }
    } else if (!cartAAtDrop || !cartBAtDrop) {
      errorCode = "wrong-position";
      failure = !cartAAtDrop
        ? `cart_a 停在 (${cartA?.x ?? "?"}, ${cartA?.y ?? "?"})，应停在西港投递位 (${a.dropAt.x}, ${a.dropAt.y})。`
        : `cart_b 停在 (${cartB?.x ?? "?"}, ${cartB?.y ?? "?"})，应停在东港投递位 (${b.dropAt.x}, ${b.dropAt.y})。`;
    } else if (finalState.dataComplete !== true) {
      errorCode = "missing-finish";
      failure = "两港都已送达，请在程序末尾加入「提交双港回执 finish_mission()」。";
    } else if (!conceptSuccess) {
      errorCode = "missing-instance-evidence";
      failure = "请确保分别创建两辆独立 Cart 实例并保留各自状态完成任务。";
    }

    const model = programModel(d);
    const snapshot = {
      cart_a: cartA ? copy(cartA) : null,
      cart_b: cartB ? copy(cartB) : null
    };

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
        ownership: fields.ownership || "",
        chargeTarget: fields.chargeTarget || "",
        objects: snapshot,
        deliveries: copy(deliveries),
        collectedKeys: collectedKeys.slice()
      },
      town: {
        collectibleKind: "letter",
        mailboxes: copy(mailboxes),
        deliveries: copy(deliveries)
      },
      program: [],
      routeProgram: [],
      path: [],
      trace: [],
      programModel: model,
      programVersion: E().canonical(model),
      ruleVersion: E().canonical({ capability: "independent-instance-state", collectibleKind: "letter" }),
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
    const s = resolveScenarioForMission(m);
    const limit = Number.isInteger(limitOverride) && limitOverride > 0
      ? limitOverride
      : (Number.isInteger(m?.limit) && m.limit > 0 ? m.limit : DEFAULT_LIMIT);

    if (field === "ownership") {
      const next = value === "" || OWNERSHIP_MODES.includes(value) ? String(value) : null;
      if (next === null) return { reset: false, notice: "无效的实例创建方式。" };
      if (d.fields.ownership === next) return { reset: false, notice: "" };
      remember(d);
      d.fields.ownership = next;
      return { reset: true, notice: "" };
    }

    if (field === "chargeTarget") {
      const next = value === "" || CHARGE_TARGETS.includes(value) ? String(value) : null;
      if (next === null) return { reset: false, notice: "无效的充能对象选择。" };
      if (d.fields.chargeTarget === next) return { reset: false, notice: "" };
      remember(d);
      d.fields.chargeTarget = next;
      return { reset: true, notice: "" };
    }

    if (typeof field === "string" && field.startsWith("deliverArg-")) {
      const cmdId = Number(field.slice("deliverArg-".length));
      const cmd = d.commands.find((c) => c.id === cmdId && (c.action === "deliver_a" || c.action === "deliver_b"));
      if (!cmd) return { reset: false, notice: "" };
      const allowedArgs = new Set(["", s.depotA.address, s.depotB.address]);
      const nextArg = String(value ?? "").trim();
      if (!allowedArgs.has(nextArg)) return { reset: false, notice: "无效的投递地址。" };
      if ((cmd.arg || "") === nextArg) return { reset: false, notice: "" };
      remember(d);
      cmd.arg = nextArg;
      return { reset: true, notice: "" };
    }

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
        d.fields = copy(d.undo.fields || { ownership: "", chargeTarget: "" });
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
      if (!ALLOWED_ACTIONS.includes(act)) return { reset: false, notice: "不支持的指令卡片。" };
      const idx = d.commands.findIndex((c) => c.id === d.selected);
      if (idx < 0 && d.commands.length >= limit) {
        return { reset: false, notice: `最多放 ${limit} 张指令卡。` };
      }
      remember(d);
      const id = idx >= 0 ? d.commands[idx].id : d.nextId++;
      const step = (act === "deliver_a" || act === "deliver_b")
        ? { id, action: act, arg: "" }
        : { id, action: act };
      if (idx >= 0) d.commands.splice(idx, 1, step);
      else d.commands.push(step);
      d.selected = null;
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
      return "提示：在上方选择实例创建方式与充能对象，再编排西港 cart_a 与东港 cart_b 的前进、装货、投递与提交。";
    }
    if (!attempt.success) {
      return attempt.failure || "双港运货车的状态验证尚未通过，请检查实例创建方式、充能目标与路线步骤。";
    }
    if (p.mastered) {
      return "第 28 课已掌握！cart_a 与 cart_b 各自独立保存坐标、电量与载货，修改一个实例绝不波及另一个。";
    }
    if (m.early?.independent) {
      return attempt.assisted
        ? "本港已完成，但之前看过强提示。请点「换一个等价港湾」独立完成一次以获得掌握。"
        : "独立迁移完成！";
    }
    return attempt.assisted
      ? "引导港完成（已记帮助），点击「下一步：异向双港迁移」独立完成即可掌握。"
      : "双港各自独立送达！点击「下一步：异向双港迁移」挑战不同方向与电量的港湾。";
  }

  function reference(m, p) {
    const s = resolveScenarioForMission(m);
    const d = draft(p);
    remember(d);
    d.fields = { ownership: "separate", chargeTarget: "cart_b" };
    let nextId = Math.max(1, Number(d.nextId) || 1);
    d.commands = (s.referenceCommands || []).map((act) => {
      const id = nextId++;
      if (act === "deliver_a" || act === "deliver_b") {
        return { id, action: act, arg: "" };
      }
      return { id, action: act };
    });
    d.nextId = nextId;
    d.selected = null;
    return d;
  }

  const adapter = {
    revision: REVISION,
    LESSON_NO,
    DEFAULT_LIMIT,
    MAX_LIMIT,
    OWNERSHIP_MODES,
    CHARGE_TARGETS,
    OWNERSHIP_LABELS,
    CHARGE_LABELS,
    ACTIONS,
    ALLOWED_ACTIONS,
    scenario,
    mission,
    draft,
    describeProgram,
    source: (m, d, preview = false) => source(m, d, preview),
    compile,
    assess,
    record,
    reconcile,
    edit,
    feedback,
    reference,
    render: (m, p, context = {}) => root.CodeQuestTownLesson28UI.render(m, p, context),
    builder: (m, p, context = {}) => root.CodeQuestTownLesson28UI.builder(m, p, context),
    map: (m, state, context = {}) => root.CodeQuestTownLesson28UI.map(m, state, context)
  };

  root.CodeQuestTownLesson28 = adapter;
  root.CodeQuestStructuredLessons.supersede(LESSON_NO, adapter);
  root.CodeQuestStructuredLessons.registerVariant("2.2", LESSON_NO, adapter);
})(typeof globalThis !== "undefined" ? globalThis : window);
