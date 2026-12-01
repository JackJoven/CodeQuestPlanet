// 归属工单：11 · 阶段 3（集市经济）（第 21 课 · 列表遍历：邮局送信 · 课程适配器）
// PRD 第 5 节对应行：| 21 | 列表 | **邮局**：按订单清单把信送到各家 | `deliver` | 遍历列表，送达顺序 = 列表顺序 | 写死门牌顺序（换清单后失败） |
(function (root) {
  "use strict";

  const LESSON_NO = 21;
  const REVISION = "2.2-21.1";
  const DEFAULT_LIMIT = 12;
  const MAX_LIMIT = 24;
  const MAX_LOOP_BODY = 6;

  const TRAVERSAL_MODES = [
    "each",
    "index-zero",
    "skip-first",
    "skip-last",
    "index-one",
    "fixed"
  ];

  const TRAVERSAL_LABELS = {
    each: "for addr in orders:（逐项遍历全部）",
    "index-zero": "for i in range(len(orders)):（从 0 索引）",
    "skip-first": "for addr in orders[1:]:（跳过首项）",
    "skip-last": "for addr in orders[:-1]:（漏掉末项）",
    "index-one": "for i in range(1, len(orders)):（从 1 索引）",
    fixed: 'for addr in ["面包店", "风车坊", "农庄"]:（写死固定列表）'
  };

  const BODY_ACTIONS = {
    go_to_mailbox: "去目标邮箱",
    deliver: "投递信件",
    move: "前进",
    left: "左转",
    right: "右转"
  };

  const ACTIONS = {
    move: { label: "前进", code: "move()", kind: "motion" },
    left: { label: "左转", code: "turn_left()", kind: "motion" },
    right: { label: "右转", code: "turn_right()", kind: "motion" },
    collect: { label: "取信件", code: "collect()", kind: "motion" },
    deliver: { label: "投递信件", code: "deliver(...)", kind: "logic" },
    for_orders: { label: "遍历订单", code: "for addr in orders:", kind: "logic" },
    return_office: { label: "回邮局", code: "return_post_office()", kind: "logic" }
  };

  const MAIN_ALLOWED = Object.keys(ACTIONS);
  const LOOP_BODY_ALLOWED = Object.keys(BODY_ACTIONS);
  const ALLOWED_FUNCTIONS = new Set([
    "move",
    "turn_left",
    "turn_right",
    "collect",
    "deliver",
    "range",
    "len"
  ]);
  const LANGUAGE_FEATURES = ["for-loops", "lists", "functions", "if-else"];
  const FIXED_LITERAL_ORDERS = ["面包店", "风车坊", "农庄"];
  const DIR_NAMES = ["N", "E", "S", "W"];
  const DIR_VECTORS = [
    { x: 0, y: -1 },
    { x: 1, y: 0 },
    { x: 0, y: 1 },
    { x: -1, y: 0 }
  ];

  function E() {
    return root.CodeQuestEvidence;
  }

  function copy(value) {
    return value === undefined ? undefined : JSON.parse(JSON.stringify(value));
  }

  function pyString(value) {
    return JSON.stringify(String(value ?? ""));
  }

  function pyList(items) {
    return `[${(items || []).map((item) => pyString(item)).join(", ")}]`;
  }

  function normalizeAction(rawAction, allowLoop = false) {
    const a = String(rawAction || "").trim();
    if (a === "turn_left") return "left";
    if (a === "turn_right") return "right";
    if (allowLoop && MAIN_ALLOWED.includes(a)) return a;
    if (!allowLoop && LOOP_BODY_ALLOWED.includes(a)) return a;
    return null;
  }

  function buildGrid({ width, height, lane, start, letterAt, returnAt, water }) {
    const rows = Array.from({ length: height }, () => Array(width).fill("g"));
    for (const [wx, wy] of water || []) {
      rows[wy][wx] = "~";
    }
    for (const [lx, ly] of lane || []) {
      rows[ly][lx] = "s";
    }
    rows[letterAt.y][letterAt.x] = "B";
    rows[start.y][start.x] = "S";
    rows[returnAt.y][returnAt.x] = "R";
    return rows.map((row) => row.join(""));
  }

  function buildTerrain(grid, hillCoords = []) {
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

  function computeLaneDirs(lane) {
    const dirBetween = (a, b) => {
      const dx = b[0] - a[0];
      const dy = b[1] - a[1];
      if (dx === 1 && dy === 0) return 1;
      if (dx === -1 && dy === 0) return 3;
      if (dx === 0 && dy === 1) return 2;
      return 0;
    };
    const fwd = lane.map((pt, idx) => (idx < lane.length - 1 ? dirBetween(pt, lane[idx + 1]) : 0));
    const bwd = lane.map((pt, idx) => (idx > 0 ? dirBetween(pt, lane[idx - 1]) : 0));
    return { fwd, bwd };
  }

  function makeLaneVariant(spec) {
    const grid = buildGrid(spec);
    const terrain = buildTerrain(grid, spec.hills || []);
    const mailboxes = spec.mailboxes.map((mb) => ({
      id: mb.id,
      at: { x: mb.at.x, y: mb.at.y },
      address: mb.address,
      delivered: false
    }));
    const stops = Object.fromEntries(spec.mailboxes.map((mb) => [mb.address, mb.stopIndex]));
    const props = [
      ...spec.bridges.map((b) => ({ kind: "plank-bridge", at: copy(b.at), axis: b.axis, variant: "oak" })),
      ...spec.canals.map((c) => ({ kind: "canal", at: copy(c.at), flowing: true, flowDir: c.flowDir })),
      ...spec.landmarks.map((lm) => ({ ...copy(lm), facing: "E" }))
    ];
    const landmarks = spec.landmarks.map((lm) => ({ kind: lm.kind, at: copy(lm.at), facing: "E" }));
    const worldLabels = [
      { at: copy(spec.start), text: "邮局 S" },
      { at: copy(spec.letterAt), text: "待取信件" },
      { at: copy(spec.returnAt), text: "回执台 R" },
      ...mailboxes.map((mb) => ({ at: copy(mb.at), text: `${mb.id}·${mb.address}` }))
    ];

    return {
      key: spec.key,
      phase: spec.phase,
      variant: spec.variant,
      title: "第 21 课 · 列表遍历 · 邮局送信",
      variantTitle: spec.variantTitle,
      goal: spec.goal,
      grid,
      terrain,
      start: copy(spec.start),
      startDir: spec.startDir,
      letterAt: copy(spec.letterAt),
      returnAt: copy(spec.returnAt),
      orders: spec.orders.slice(),
      lane: copy(spec.lane),
      stops,
      mailboxes,
      bridges: copy(spec.bridges),
      canals: copy(spec.canals),
      landmarks,
      props,
      worldLabels,
      energy: 96,
      limit: spec.limit || DEFAULT_LIMIT,
      hints: spec.hints.slice(),
      referenceCommands: copy(spec.referenceCommands)
    };
  }

  const SCENARIO_SPECS = {
    guided: makeLaneVariant({
      key: "guided-0",
      phase: "guided",
      variant: 0,
      variantTitle: "引导巷 · 邮局东街（3 户按序送信）",
      goal: "先到待取信件处拾取信袋 collect()，再用 for addr in orders: 依次前往各家邮箱调用 deliver(addr) 投递，全部送完后回到回执台 R。",
      width: 12,
      height: 9,
      start: { x: 1, y: 4 },
      startDir: "E",
      letterAt: { x: 2, y: 4 },
      returnAt: { x: 1, y: 5 },
      orders: ["面包店", "风车坊", "农庄"],
      lane: [
        [1, 5], [1, 4], [2, 4], [3, 4], [4, 4],
        [5, 4], [6, 4], [7, 4], [8, 4], [9, 4]
      ],
      water: [[6, 0], [6, 1], [6, 2], [6, 3], [6, 5], [6, 6], [6, 7], [6, 8]],
      bridges: [{ at: { x: 6, y: 4 }, axis: "x" }],
      canals: [
        { at: { x: 6, y: 1 }, flowDir: "S" },
        { at: { x: 6, y: 2 }, flowDir: "S" },
        { at: { x: 6, y: 6 }, flowDir: "S" },
        { at: { x: 6, y: 7 }, flowDir: "S" }
      ],
      mailboxes: [
        { id: "M1", address: "面包店", at: { x: 3, y: 3 }, stopIndex: 3 },
        { id: "M2", address: "风车坊", at: { x: 5, y: 3 }, stopIndex: 5 },
        { id: "M3", address: "农庄", at: { x: 8, y: 3 }, stopIndex: 8 }
      ],
      hills: [[0, 1], [1, 1], [10, 1], [11, 1], [0, 7], [10, 6], [11, 7], [4, 6]],
      landmarks: [
        { kind: "house-blue", at: { x: 1, y: 2 }, label: "小镇邮局" },
        { kind: "bakery", at: { x: 2, y: 2 }, label: "面包店" },
        { kind: "windmill", at: { x: 5, y: 1 }, label: "风车坊", spinOnComplete: true },
        { kind: "house", at: { x: 8, y: 2 }, label: "东坡农庄" },
        { kind: "crates", at: { x: 9, y: 2 } },
        { kind: "stall", at: { x: 4, y: 6 }, label: "路边集摊" },
        { kind: "crates", at: { x: 2, y: 6 } },
        { kind: "pines", at: { x: 0, y: 1 } },
        { kind: "pines", at: { x: 10, y: 1 } },
        { kind: "pines", at: { x: 10, y: 6 } },
        { kind: "pines", at: { x: 0, y: 7 } }
      ],
      hints: [
        "先把邮局工作拆成三段：循环前「前进 → 取信件」，循环内「遍历订单」，循环外「回邮局」。",
        "在「遍历订单」卡片里，遍历方式不能跳过首项或末项，投递参数要选变量 addr（不要写死某个固定店名）。",
        "局部示例：前进 → 取信件 → 遍历订单(for addr in orders: 去目标邮箱 + deliver(addr)) → 回邮局。"
      ],
      referenceCommands: [
        { action: "move" },
        { action: "collect" },
        {
          action: "for_orders",
          traversal: "each",
          body: [
            { action: "go_to_mailbox" },
            { action: "deliver", arg: "addr" }
          ]
        },
        { action: "return_office" }
      ]
    }),
    challenges: [
      makeLaneVariant({
        key: "challenge-0",
        phase: "challenge",
        variant: 0,
        variantTitle: "挑战巷 1 · 乱序折返送信（3 户重排）",
        goal: "今天的投递清单顺序重排为 [\"风车坊\", \"农庄\", \"面包店\"]！用同一个 for 循环读取 orders 并把变量 addr 传给 deliver(addr)，按新顺序送达后回邮局 R。",
        width: 12,
        height: 9,
        start: { x: 10, y: 4 },
        startDir: "W",
        letterAt: { x: 9, y: 4 },
        returnAt: { x: 10, y: 5 },
        orders: ["风车坊", "农庄", "面包店"],
        lane: [
          [10, 5], [10, 4], [9, 4], [8, 4], [7, 4],
          [6, 4], [5, 4], [4, 4], [3, 4], [2, 4]
        ],
        water: [[5, 0], [5, 1], [5, 2], [5, 3], [5, 5], [5, 6], [5, 7], [5, 8]],
        bridges: [{ at: { x: 5, y: 4 }, axis: "x" }],
        canals: [
          { at: { x: 5, y: 1 }, flowDir: "S" },
          { at: { x: 5, y: 2 }, flowDir: "S" },
          { at: { x: 5, y: 6 }, flowDir: "S" },
          { at: { x: 5, y: 7 }, flowDir: "S" }
        ],
        mailboxes: [
          { id: "M1", address: "面包店", at: { x: 8, y: 3 }, stopIndex: 3 },
          { id: "M2", address: "风车坊", at: { x: 6, y: 5 }, stopIndex: 5 },
          { id: "M3", address: "农庄", at: { x: 3, y: 3 }, stopIndex: 8 }
        ],
        hills: [[0, 1], [1, 2], [11, 1], [11, 7], [1, 7], [9, 6]],
        landmarks: [
          { kind: "house-blue", at: { x: 10, y: 2 }, label: "东岸邮局" },
          { kind: "bakery", at: { x: 8, y: 2 }, label: "面包店" },
          { kind: "windmill", at: { x: 6, y: 6 }, label: "风车坊", spinOnComplete: true },
          { kind: "house", at: { x: 2, y: 2 }, label: "西岸农庄" },
          { kind: "stall", at: { x: 3, y: 6 }, label: "南坡集摊" },
          { kind: "crates", at: { x: 1, y: 2 } },
          { kind: "crates", at: { x: 9, y: 6 } },
          { kind: "pines", at: { x: 0, y: 1 } },
          { kind: "pines", at: { x: 11, y: 1 } },
          { kind: "pines", at: { x: 1, y: 7 } },
          { kind: "pines", at: { x: 11, y: 7 } }
        ],
        hints: [
          "路边门牌仍是面包店、风车坊、农庄，但订单清单 orders 的顺序已经重排；写死固定清单会送错顺序。",
          "使用 for addr in orders:（或 range(len(orders)) 从 0 遍历），go_to_mailbox(addr) 会带 Nova 折返到对应邮箱。",
          "确认循环前取信 collect()、循环内 go_to_mailbox(addr) + deliver(addr)、循环后 return_post_office()。"
        ],
        referenceCommands: [
          { action: "move" },
          { action: "collect" },
          {
            action: "for_orders",
            traversal: "each",
            body: [
              { action: "go_to_mailbox" },
              { action: "deliver", arg: "addr" }
            ]
          },
          { action: "return_office" }
        ]
      }),
      makeLaneVariant({
        key: "challenge-1",
        phase: "challenge",
        variant: 1,
        variantTitle: "挑战巷 2 · 四户扩容转角巷（4 户新订单）",
        goal: "街区扩建到 4 家住户！orders 变为 4 项且先走过溪桥前往农庄与花果铺。保持通用遍历结构，不要漏掉首项或第 4 项。",
        width: 12,
        height: 9,
        start: { x: 4, y: 1 },
        startDir: "S",
        letterAt: { x: 4, y: 2 },
        returnAt: { x: 3, y: 1 },
        orders: ["农庄", "花果铺", "面包店", "风车坊"],
        lane: [
          [3, 1], [4, 1], [4, 2], [4, 3], [4, 4],
          [4, 5], [5, 5], [6, 5], [7, 5], [8, 5], [9, 5]
        ],
        water: [[0, 3], [1, 3], [2, 3], [3, 3], [5, 3], [6, 3], [7, 3], [8, 3], [9, 3], [10, 3], [11, 3]],
        bridges: [{ at: { x: 4, y: 3 }, axis: "z" }],
        canals: [
          { at: { x: 1, y: 3 }, flowDir: "E" },
          { at: { x: 2, y: 3 }, flowDir: "E" },
          { at: { x: 6, y: 3 }, flowDir: "E" },
          { at: { x: 8, y: 3 }, flowDir: "E" },
          { at: { x: 10, y: 3 }, flowDir: "E" }
        ],
        mailboxes: [
          { id: "M1", address: "面包店", at: { x: 3, y: 4 }, stopIndex: 4 },
          { id: "M2", address: "风车坊", at: { x: 5, y: 6 }, stopIndex: 6 },
          { id: "M3", address: "农庄", at: { x: 6, y: 4 }, stopIndex: 7 },
          { id: "M4", address: "花果铺", at: { x: 9, y: 4 }, stopIndex: 10 }
        ],
        hills: [[0, 1], [10, 1], [1, 7], [9, 7], [10, 6], [2, 1]],
        landmarks: [
          { kind: "house-blue", at: { x: 5, y: 1 }, label: "北岸邮局" },
          { kind: "bakery", at: { x: 2, y: 5 }, label: "面包店" },
          { kind: "windmill", at: { x: 5, y: 7 }, label: "风车坊", spinOnComplete: true },
          { kind: "house", at: { x: 6, y: 7 }, label: "南巷农庄" },
          { kind: "stall", at: { x: 10, y: 4 }, label: "花果铺" },
          { kind: "crates", at: { x: 2, y: 1 } },
          { kind: "crates", at: { x: 10, y: 6 } },
          { kind: "pines", at: { x: 0, y: 1 } },
          { kind: "pines", at: { x: 10, y: 1 } },
          { kind: "pines", at: { x: 1, y: 7 } },
          { kind: "pines", at: { x: 9, y: 7 } }
        ],
        hints: [
          "这关共有 4 份订单：[\"农庄\", \"花果铺\", \"面包店\", \"风车坊\"]，如果用写死 3 项的旧清单会漏送花果铺。",
          "如果使用 range(len(orders)) 索引遍历，请务必从索引 0 开始，用 addr = orders[i] 传给投递动作。",
          "完成 4 户投递后，调用回邮局 return_post_office() 跨过纵桥回到 (3, 1) 回执台 R。"
        ],
        referenceCommands: [
          { action: "move" },
          { action: "collect" },
          {
            action: "for_orders",
            traversal: "each",
            body: [
              { action: "go_to_mailbox" },
              { action: "deliver", arg: "addr" }
            ]
          },
          { action: "return_office" }
        ]
      }),
      makeLaneVariant({
        key: "challenge-2",
        phase: "challenge",
        variant: 2,
        variantTitle: "挑战巷 3 · 北行跨河四户巷（4 户全新顺序）",
        goal: "从南村邮局朝北出发！orders 清单新增「蓝顶宅」，按 [\"蓝顶宅\", \"面包店\", \"农庄\", \"风车坊\"] 顺序穿越木桥送达全部 4 封信并返回 R。",
        width: 12,
        height: 9,
        start: { x: 2, y: 7 },
        startDir: "N",
        letterAt: { x: 2, y: 6 },
        returnAt: { x: 1, y: 7 },
        orders: ["蓝顶宅", "面包店", "农庄", "风车坊"],
        lane: [
          [1, 7], [2, 7], [2, 6], [2, 5], [3, 5], [4, 5],
          [5, 5], [6, 5], [7, 5], [8, 5], [9, 5], [9, 4], [9, 3]
        ],
        water: [[5, 0], [5, 1], [5, 2], [5, 3], [5, 4], [5, 6], [5, 7], [5, 8]],
        bridges: [{ at: { x: 5, y: 5 }, axis: "x" }],
        canals: [
          { at: { x: 5, y: 1 }, flowDir: "S" },
          { at: { x: 5, y: 2 }, flowDir: "S" },
          { at: { x: 5, y: 7 }, flowDir: "S" }
        ],
        mailboxes: [
          { id: "M1", address: "风车坊", at: { x: 1, y: 5 }, stopIndex: 3 },
          { id: "M2", address: "农庄", at: { x: 4, y: 6 }, stopIndex: 5 },
          { id: "M3", address: "面包店", at: { x: 6, y: 6 }, stopIndex: 7 },
          { id: "M4", address: "蓝顶宅", at: { x: 10, y: 3 }, stopIndex: 12 }
        ],
        hills: [[0, 1], [10, 1], [0, 7], [11, 7], [4, 7], [10, 5]],
        landmarks: [
          { kind: "windmill", at: { x: 1, y: 3 }, label: "风车坊", spinOnComplete: true },
          { kind: "house", at: { x: 3, y: 6 }, label: "南坡农庄" },
          { kind: "bakery", at: { x: 7, y: 7 }, label: "东巷面包店" },
          { kind: "house-blue", at: { x: 10, y: 2 }, label: "蓝顶宅" },
          { kind: "stall", at: { x: 7, y: 3 }, label: "北岸集摊" },
          { kind: "crates", at: { x: 4, y: 7 } },
          { kind: "crates", at: { x: 10, y: 5 } },
          { kind: "pines", at: { x: 0, y: 1 } },
          { kind: "pines", at: { x: 10, y: 1 } },
          { kind: "pines", at: { x: 0, y: 7 } },
          { kind: "pines", at: { x: 11, y: 7 } }
        ],
        hints: [
          "起点朝北 (N)，先前进 1 步取信袋 collect()，再用同一个列表遍历结构按 orders 顺序投递。",
          "无论是 for addr in orders: 还是从 0 开始的 range(len(orders))，只要不漏项且传入 deliver(addr) 都可通过。",
          "送完蓝顶宅、面包店、农庄、风车坊 4 家后，调用 return_post_office() 回到 (1, 7) 回执台 R。"
        ],
        referenceCommands: [
          { action: "move" },
          { action: "collect" },
          {
            action: "for_orders",
            traversal: "each",
            body: [
              { action: "go_to_mailbox" },
              { action: "deliver", arg: "addr" }
            ]
          },
          { action: "return_office" }
        ]
      })
    ]
  };

  function scenario(phase = "guided", variant = 0) {
    if (phase === "challenge") {
      const idx = ((Number(variant) || 0) % SCENARIO_SPECS.challenges.length + SCENARIO_SPECS.challenges.length) % SCENARIO_SPECS.challenges.length;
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
    const variant = Number.isInteger(raw) && raw >= 0 && raw < SCENARIO_SPECS.challenges.length ? raw : 0;
    return `${phase}-${variant}`;
  }

  function sanitizeBodyStep(rawItem, fallbackId) {
    const action = normalizeAction(rawItem?.action, false);
    if (!action) return null;
    const rawId = Number(rawItem?.id);
    const id = Number.isInteger(rawId) && rawId > 0 ? rawId : fallbackId;
    if (action === "deliver") {
      const arg = typeof rawItem?.arg === "string" ? rawItem.arg.trim().slice(0, 24) : "";
      return { id, action: "deliver", arg };
    }
    return { id, action };
  }

  function sanitizeCommand(rawItem, fallbackId) {
    const action = normalizeAction(rawItem?.action, true);
    if (!action) return null;
    const rawId = Number(rawItem?.id);
    const id = Number.isInteger(rawId) && rawId > 0 ? rawId : fallbackId;
    if (action === "deliver") {
      const arg = typeof rawItem?.arg === "string" ? rawItem.arg.trim().slice(0, 24) : "";
      return { id, action: "deliver", arg };
    }
    if (action !== "for_orders") {
      return { id, action };
    }
    const traversal = TRAVERSAL_MODES.includes(rawItem?.traversal) ? rawItem.traversal : "";
    const body = [];
    let nextBodyId = 1;
    for (const b of Array.isArray(rawItem?.body) ? rawItem.body.slice(0, MAX_LOOP_BODY) : []) {
      const clean = sanitizeBodyStep(b, nextBodyId);
      if (clean) {
        body.push(clean);
        nextBodyId = Math.max(nextBodyId, clean.id + 1);
      }
    }
    return {
      id,
      action: "for_orders",
      traversal,
      body,
      nextBodyId: Math.max(Number(rawItem?.nextBodyId) || 1, nextBodyId)
    };
  }

  // Strictly 1 declared parameter: draft(p).length === 1.
  function draft(p) {
    p.townDrafts = p.townDrafts && typeof p.townDrafts === "object" ? p.townDrafts : {};
    const key = taskKeyFromProgress(p);
    if (!p.townDrafts[key] || typeof p.townDrafts[key] !== "object") {
      p.townDrafts[key] = { commands: [], selected: null, nextId: 1, undo: null };
    }
    const d = p.townDrafts[key];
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

  function mission(base, p, options = {}) {
    if (p.contentRevision !== REVISION) {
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
      p.contentRevision = REVISION;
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
    p.attempts = (p.attempts || []).filter((a) => a.contentRevision === REVISION);

    const s = scenario(p.phase, p.variant);
    const override = options?.limitOverride ?? base?.limitOverride;
    const limit = Number.isInteger(override) && override > 0 ? override : s.limit;

    const m = {
      ...base,
      lessonNo: LESSON_NO,
      contentRevision: REVISION,
      lessonMode: "v22-town-list-traversal-mail",
      title: s.title,
      grid: s.grid.slice(),
      startOverride: copy(s.start),
      startDir: s.startDir,
      targetPositions: [copy(s.letterAt)],
      required: 1,
      energy: s.energy,
      limit,
      terrain: copy(s.terrain),
      town: {
        version: "2.2",
        diorama: false,
        collectibleKind: "letter",
        mailboxes: copy(s.mailboxes),
        inventory: { wood: 0, seed: 0, wheat: 0, bread: 0, letter: s.orders.length },
        wallet: 0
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
      lessonInputs: { orders: s.orders.slice() },
      townLessonMeta: {
        title: s.title,
        variantTitle: s.variantTitle,
        orders: s.orders.slice(),
        lane: copy(s.lane),
        stops: copy(s.stops),
        start: copy(s.start),
        startDir: s.startDir,
        letterAt: copy(s.letterAt),
        returnAt: copy(s.returnAt),
        goalAt: copy(s.returnAt),
        mailboxes: copy(s.mailboxes),
        bridges: copy(s.bridges),
        canals: copy(s.canals),
        landmarks: copy(s.landmarks)
      },
      semanticConstraints: {
        capability: "list-traversal-deliver",
        collectibleKind: "letter",
        orders: s.orders.slice(),
        mailboxCount: s.mailboxes.length,
        returnAt: copy(s.returnAt),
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
        rule: "列表遍历用 for addr in orders: 依次取出清单中的每个地址并传给 deliver(addr)；不能跳过元素，也不能写死门牌顺序。",
        mainStarter: [],
        functionStarter: [],
        faulty: [],
        phaseLabels: ["邮局清单引导", "巷道重排迁移"],
        targets: [{ ...copy(s.letterAt), label: "待取信件" }],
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

  function simulatePreLoopNav(s, commands) {
    let x = s.start.x;
    let y = s.start.y;
    let dirIdx = Math.max(0, DIR_NAMES.indexOf(s.startDir || "E"));
    for (const cmd of commands) {
      if (cmd.action === "for_orders" || cmd.action === "return_office") break;
      if (cmd.action === "left") {
        dirIdx = (dirIdx + 3) % 4;
      } else if (cmd.action === "right") {
        dirIdx = (dirIdx + 1) % 4;
      } else if (cmd.action === "move") {
        const vec = DIR_VECTORS[dirIdx];
        const nx = x + vec.x;
        const ny = y + vec.y;
        const tile = s.grid[ny]?.[nx] || "_";
        if (!["_", " ", "~", "#"].includes(tile)) {
          x = nx;
          y = ny;
        }
      }
    }
    const laneIdx = s.lane.findIndex(([lx, ly]) => lx === x && ly === y);
    return {
      laneIdx: laneIdx >= 0 ? laneIdx : 1,
      dirIdx
    };
  }

  function loopHeaderFor(traversal) {
    if (traversal === "each") return "for addr in orders:";
    if (traversal === "index-zero") return "for i in range(len(orders)):";
    if (traversal === "skip-first") return "for addr in orders[1:]:";
    if (traversal === "skip-last") return "for addr in orders[:-1]:";
    if (traversal === "index-one") return "for i in range(1, len(orders)):";
    if (traversal === "fixed") return `for addr in ${pyList(FIXED_LITERAL_ORDERS)}:`;
    return "for addr in ?:";
  }

  function bodyStepPython(b, preview) {
    if (b.action === "go_to_mailbox") return "go_to_mailbox(addr)";
    if (b.action === "move") return "move()";
    if (b.action === "left") return "turn_left()";
    if (b.action === "right") return "turn_right()";
    if (b.action === "deliver") {
      if (!b.arg) {
        if (!preview) {
          throw new Error("请先为循环内的 deliver() 选择投递地址（推荐变量 addr）。");
        }
        return "deliver(?)";
      }
      return b.arg === "addr" ? "deliver(addr)" : `deliver(${pyString(b.arg)})`;
    }
    throw new Error(`循环体中存在不支持的动作 ${String(b.action)}。`);
  }

  function describeProgram(m, d, preview = false, options = {}) {
    const s = resolveScenarioForMission(m);
    const commands = Array.isArray(d?.commands) ? d.commands : [];
    const limit = Number.isInteger(m?.limit) && m.limit > 0 ? m.limit : DEFAULT_LIMIT;
    if (!preview && commands.length === 0) {
      throw new Error("请先从左侧点击指令卡，加入我的程序。");
    }
    if (!preview && commands.length > limit) {
      throw new Error(`最多放 ${limit} 张指令卡。`);
    }

    const ordersList = Array.isArray(options.ordersOverride) ? options.ordersOverride : s.orders;
    const needsNav = commands.some((c) => (
      c.action === "return_office"
      || (c.action === "for_orders" && (c.body || []).some((b) => b.action === "go_to_mailbox"))
    ));

    const lines = [];
    const previewLines = [];
    const steps = [];

    const pushLine = (text, showInPreview = true) => {
      lines.push(text);
      const lineNo = lines.length;
      if (showInPreview) previewLines.push({ line: lineNo, text });
      return lineNo;
    };

    pushLine(`orders = ${pyList(ordersList)}`, true);

    if (needsNav) {
      const { fwd, bwd } = computeLaneDirs(s.lane);
      const navStart = simulatePreLoopNav(s, commands);
      const laneJson = JSON.stringify(s.lane);
      const stopsJson = JSON.stringify(s.stops);
      const fwdJson = JSON.stringify(fwd);
      const bwdJson = JSON.stringify(bwd);

      pushLine(`_lane = ${laneJson}`, false);
      pushLine(`_stops = ${stopsJson}`, false);
      pushLine(`_fwd = ${fwdJson}`, false);
      pushLine(`_bwd = ${bwdJson}`, false);
      pushLine(`_nav = [${navStart.laneIdx}, ${navStart.dirIdx}]`, false);
      pushLine("def _walk(target):", false);
      pushLine("    while _nav[0] != target:", false);
      pushLine("        while _nav[1] != (_fwd[_nav[0]] if target > _nav[0] else _bwd[_nav[0]]):", false);
      pushLine("            if 3 == ((_fwd[_nav[0]] if target > _nav[0] else _bwd[_nav[0]]) - _nav[1]) % 4:", false);
      pushLine("                turn_left()", false);
      pushLine("                _nav[0], _nav[1] = _nav[0], (_nav[1] + 3) % 4", false);
      pushLine("            else:", false);
      pushLine("                turn_right()", false);
      pushLine("                _nav[0], _nav[1] = _nav[0], (_nav[1] + 1) % 4", false);
      pushLine("        move()", false);
      pushLine("        _nav[0], _nav[1] = _nav[0] + (1 if target > _nav[0] else -1), _nav[1]", false);
      pushLine("def go_to_mailbox(addr):", false);
      pushLine("    if addr in _stops:", false);
      pushLine("        _walk(_stops[addr])", false);
      pushLine("def return_post_office():", false);
      pushLine("    _walk(0)", false);
    }

    pushLine("", true);

    if (commands.length === 0) {
      pushLine("# 请添加取信件、遍历订单与回邮局卡片", true);
    }

    commands.forEach((item, index) => {
      if (item.action === "for_orders") {
        if (!preview && !TRAVERSAL_MODES.includes(item.traversal)) {
          throw new Error(`请先为第 ${index + 1} 张「遍历订单」卡片选择列表遍历方式。`);
        }
        const body = Array.isArray(item.body) ? item.body : [];
        if (!preview && body.length === 0) {
          throw new Error(`请先往第 ${index + 1} 张「遍历订单」循环体中加入去邮箱和投递动作。`);
        }
        const header = loopHeaderFor(item.traversal);
        const startLine = pushLine(header, true);
        if (item.traversal === "index-zero" || item.traversal === "index-one") {
          pushLine("    addr = orders[i]", true);
        }
        const bodySteps = [];
        if (body.length === 0) {
          pushLine("    # 请添加循环体动作", true);
        } else {
          body.forEach((b) => {
            const code = bodyStepPython(b, preview);
            const bLine = pushLine(`    ${code}`, true);
            bodySteps.push({
              id: `${item.id}:${b.id}`,
              bodyId: b.id,
              action: b.action,
              arg: b.arg || "",
              label: BODY_ACTIONS[b.action] || b.action,
              code,
              line: bLine
            });
          });
        }
        steps.push({
          id: `command-${item.id}`,
          commandId: item.id,
          index,
          kind: "for_orders",
          traversal: item.traversal,
          label: TRAVERSAL_LABELS[item.traversal] || "遍历订单（未配置）",
          code: header,
          line: startLine,
          endLine: lines.length,
          bodySteps
        });
      } else if (item.action === "deliver") {
        if (!preview && !item.arg) {
          throw new Error(`请先为第 ${index + 1} 张投递卡片选择收件地址。`);
        }
        const code = item.arg ? `deliver(${pyString(item.arg)})` : "deliver(?)";
        const lineNo = pushLine(code, true);
        steps.push({
          id: `command-${item.id}`,
          commandId: item.id,
          index,
          kind: "deliver",
          label: item.arg ? `投递 ${item.arg}` : "投递（未选地址）",
          code,
          line: lineNo,
          endLine: lineNo,
          bodySteps: []
        });
      } else {
        const info = ACTIONS[item.action];
        if (!info) throw new Error(`第 ${index + 1} 条指令无法识别。`);
        const lineNo = pushLine(info.code, true);
        steps.push({
          id: `command-${item.id}`,
          commandId: item.id,
          index,
          kind: item.action,
          label: info.label,
          code: info.code,
          line: lineNo,
          endLine: lineNo,
          bodySteps: []
        });
      }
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

  async function runRuntimeExecution(m, s, ordersList, code, Sk) {
    const townSpec = {
      version: "2.2",
      diorama: false,
      collectibleKind: "letter",
      mailboxes: copy(s.mailboxes),
      inventory: { wood: 0, seed: 0, wheat: 0, bread: 0, letter: ordersList.length },
      wallet: 0
    };
    const runtime = root.CodeQuestPythonRuntime.create({
      Sk,
      initialEnergy: m.energy,
      apiCallLimit: 400,
      allowedFunctions: ALLOWED_FUNCTIONS,
      languageFeatures: LANGUAGE_FEATURES,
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

    try {
      const res = await runtime.compile(code);
      return {
        events: res.events || [],
        finalState: res.finalState || {},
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

  function summarizeProbe(s, probeKey, label, ordersList, execResult) {
    const finalState = execResult.finalState || {};
    const finalTown = finalState.town || {};
    const deliveries = Array.isArray(finalTown.deliveries) ? finalTown.deliveries : [];
    const deliveredOrder = deliveries.map((item) => item.address);
    const mailboxes = Array.isArray(finalTown.mailboxes) ? finalTown.mailboxes : [];
    const collectedOk = Number(finalState.collectedKeys?.length || 0) >= 1;
    const atReturn = Number(finalState.x) === s.returnAt.x && Number(finalState.y) === s.returnAt.y;

    let ok = false;
    let failureCode = "";
    let error = execResult.error || "";

    if (error) {
      failureCode = "runtime-error";
    } else if (!collectedOk) {
      failureCode = "missing-collect";
      error = "没有在邮局取信台拾取信件袋。";
    } else if (ordersList.length === 0) {
      const zeroDelivered = deliveries.length === 0 && mailboxes.every((mb) => !mb.delivered);
      ok = Boolean(zeroDelivered && atReturn);
      if (!zeroDelivered) {
        failureCode = "unexpected-delivery-on-empty";
        error = "空清单边界下不应投递任何信件。";
      } else if (!atReturn) {
        failureCode = "not-returned";
        error = "空清单边界下也应安全回到邮局回执台 R。";
      }
    } else {
      const allMatched = deliveries.length === ordersList.length && deliveries.every((item) => item.matched === true);
      const sameOrder = JSON.stringify(deliveredOrder) === JSON.stringify(ordersList);
      const requiredDelivered = ordersList.every((addr) => (
        mailboxes.some((mb) => mb.address === addr && mb.delivered === true)
      ));
      ok = Boolean(allMatched && sameOrder && requiredDelivered && atReturn);
      if (!allMatched || !sameOrder) {
        failureCode = "wrong-order-or-address";
        error = `换序测试要求顺序 ${ordersList.join(" → ")}，实际为 ${deliveredOrder.join(" → ") || "无"}。`;
      } else if (!requiredDelivered) {
        failureCode = "missed-mailbox";
        error = "换序测试中仍有订单邮箱未收到信件。";
      } else if (!atReturn) {
        failureCode = "not-returned";
        error = "换序测试结束后未能回到邮局回执台 R。";
      }
    }

    return {
      key: probeKey,
      label,
      orders: ordersList.slice(),
      deliveredOrder,
      ok,
      atReturn,
      failureCode,
      error
    };
  }

  function mapEventsToSteps(events, desc) {
    const helperCalls = new Set(["_walk", "go_to_mailbox", "return_post_office"]);
    const callStepById = new Map();
    const callBodyById = new Map();

    for (const ev of events || []) {
      if (ev.type === "function-call" && ev.callId !== null && ev.callId !== undefined) {
        const caller = desc.steps.find((st) => ev.line >= st.line && ev.line <= st.endLine) || null;
        const bodyCaller = caller?.bodySteps?.find((b) => b.line === ev.line) || null;
        if (caller) callStepById.set(ev.callId, caller);
        if (bodyCaller) callBodyById.set(ev.callId, bodyCaller);
      }
    }

    return (events || []).map((ev) => {
      const directStep = desc.steps.find((st) => ev.line >= st.line && ev.line <= st.endLine) || null;
      const directBody = directStep?.bodySteps?.find((b) => b.line === ev.line) || null;
      const callerStep = ev.callId ? (callStepById.get(ev.callId) || null) : null;
      const callerBody = ev.callId ? (callBodyById.get(ev.callId) || null) : null;
      const step = directStep || callerStep;
      const bodyStep = directBody || callerBody;
      const isInternal = Boolean(
        (ev.type === "function-call" && helperCalls.has(ev.functionCall?.name))
        || (ev.type === "function-end" && helperCalls.has(ev.functionEnd?.name))
      );

      return {
        ...ev,
        programStep: step?.id || null,
        loopBodyStep: bodyStep?.id || null,
        stepLabel: bodyStep ? `${step.label} → ${bodyStep.label}` : (step?.label || "订单准备"),
        internalHelper: isInternal
      };
    });
  }

  // Strictly 2 declared parameters: compile(m, d, Sk = root.Sk).length === 2.
  async function compile(m, d, Sk = root.Sk) {
    const s = resolveScenarioForMission(m);
    const desc = describeProgram(m, d, false);
    const primaryOrders = Array.isArray(m?.townLessonMeta?.orders) ? m.townLessonMeta.orders : s.orders;
    const primaryExec = await runRuntimeExecution(m, s, primaryOrders, desc.source, Sk);

    const rotatedOrders = primaryOrders.length > 1
      ? [...primaryOrders.slice(1), primaryOrders[0]]
      : primaryOrders.slice();
    const rotatedDesc = describeProgram(m, d, false, { ordersOverride: rotatedOrders });
    const rotatedExec = await runRuntimeExecution(m, s, rotatedOrders, rotatedDesc.source, Sk);

    const emptyDesc = describeProgram(m, d, false, { ordersOverride: [] });
    const emptyExec = await runRuntimeExecution(m, s, [], emptyDesc.source, Sk);

    const fixtureResults = [
      summarizeProbe(s, "rotated", "换序订单重排测试", rotatedOrders, rotatedExec),
      summarizeProbe(s, "empty", "空清单边界测试", [], emptyExec)
    ];

    return {
      source: desc.source,
      events: mapEventsToSteps(primaryExec.events, desc),
      finalState: primaryExec.finalState,
      error: primaryExec.error,
      fixtureResults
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
      variables: st.variables ? copy(st.variables) : {},
      town: compactTown(st.town)
    };
  }

  function programModel(d) {
    return {
      commands: (d?.commands || []).map((c) => {
        if (c.action === "for_orders") {
          return {
            id: c.id,
            action: "for_orders",
            traversal: c.traversal || "",
            body: (c.body || []).map((b) => (
              b.action === "deliver"
                ? { id: b.id, action: b.action, arg: b.arg || "" }
                : { id: b.id, action: b.action }
            ))
          };
        }
        if (c.action === "deliver") {
          return { id: c.id, action: "deliver", arg: c.arg || "" };
        }
        return { id: c.id, action: c.action };
      })
    };
  }

  function buildDeliveryRows(orders, rawEvents) {
    const deliverEvents = (rawEvents || []).filter((e) => e.type === "town-deliver" && !e.failure);
    const maxRows = Math.max(orders.length, deliverEvents.length);
    const rows = [];
    for (let i = 0; i < maxRows; i += 1) {
      const orderAddr = i < orders.length ? orders[i] : null;
      const ev = i < deliverEvents.length ? deliverEvents[i] : null;
      const town = ev?.town || null;
      const deliveredTo = town?.address || null;
      const expectedArg = town?.expected ?? null;
      const orderMatches = Boolean(orderAddr && deliveredTo === orderAddr && town?.matched === true);
      rows.push({
        index: i,
        orderAddr,
        deliveredTo,
        expectedArg,
        matched: town ? town.matched : null,
        orderMatches,
        statusText: !ev
          ? "漏送 ✗"
          : !orderAddr
            ? "多余投递 ✗"
            : town.matched === false
              ? `传参不符（传 ${expectedArg}）✗`
              : deliveredTo !== orderAddr
                ? `顺序不符（送至 ${deliveredTo}）✗`
                : "按序送达 ✓"
      });
    }
    return rows;
  }

  function assess(m, d, execution, assisted = false) {
    const s = resolveScenarioForMission(m);
    const orders = Array.isArray(m?.townLessonMeta?.orders) ? m.townLessonMeta.orders : s.orders;
    const rawEvents = execution?.events || [];
    const events = rawEvents.map((ev) => ({ ...ev, state: compactState(ev.state) }));
    const finalState = execution?.finalState || {};
    const finalTown = finalState.town || {};
    const finalMailboxes = Array.isArray(finalTown.mailboxes) ? finalTown.mailboxes : [];
    const deliveries = Array.isArray(finalTown.deliveries) ? finalTown.deliveries : [];
    const fixtureResults = Array.isArray(execution?.fixtureResults) ? copy(execution.fixtureResults) : [];
    const rotatedFx = fixtureResults.find((f) => f.key === "rotated") || null;
    const emptyFx = fixtureResults.find((f) => f.key === "empty") || null;
    const fixturesOk = Boolean(rotatedFx?.ok && emptyFx?.ok);

    const collectedLetter = Array.isArray(finalState.collectedKeys)
      && finalState.collectedKeys.length >= Number(m?.required || 1);
    const allMailboxesDelivered = s.mailboxes.length > 0
      && finalMailboxes.length === s.mailboxes.length
      && finalMailboxes.every((mb) => mb.delivered === true);
    const deliveredAddresses = deliveries.map((item) => item.address);
    const deliveriesInOrder = deliveries.length === orders.length
      && JSON.stringify(deliveredAddresses) === JSON.stringify(orders);
    const allArgsMatched = deliveries.length === orders.length
      && deliveries.every((item) => item.matched === true);
    const atReturnPad = Number(finalState.x) === s.returnAt.x && Number(finalState.y) === s.returnAt.y;

    const worldSuccess = Boolean(
      !execution?.error
      && collectedLetter
      && allMailboxesDelivered
      && deliveriesInOrder
      && allArgsMatched
      && atReturnPad
      && fixturesOk
    );

    const desc = describeProgram(m, d, true);
    const loopSteps = desc.steps.filter((st) => st.kind === "for_orders");
    const validLoopCards = loopSteps.filter((st) => st.traversal === "each" || st.traversal === "index-zero");

    const addrVars = rawEvents
      .filter((ev) => ev.type === "variable" && ev.variable?.name === "addr")
      .map((ev) => ev.variable.value);
    const addrVarsMatchOrders = JSON.stringify(addrVars) === JSON.stringify(orders);

    const usesIndexRange = validLoopCards.some((st) => st.traversal === "index-zero");
    const rangeEvents = rawEvents.filter((ev) => ev.type === "range-input" && ev.range?.expression === "len(orders)");
    const iVars = rawEvents
      .filter((ev) => ev.type === "variable" && ev.variable?.name === "i")
      .map((ev) => Number(ev.variable.value));
    const expectedIndices = orders.map((_, idx) => idx);
    const indexCheckOk = !usesIndexRange || (rangeEvents.length >= 1 && JSON.stringify(iVars) === JSON.stringify(expectedIndices));

    const loopDeliverBodies = validLoopCards.flatMap((st) => st.bodySteps.filter((b) => b.action === "deliver"));
    const deliverUsedLoopVar = loopDeliverBodies.length >= 1 && loopDeliverBodies.every((b) => b.arg === "addr");

    const loopEvents = rawEvents.filter((ev) => (
      validLoopCards.some((st) => ev.line >= st.line && ev.line <= st.endLine)
    ));
    const loopDeliverEvents = loopEvents.filter((ev) => ev.type === "town-deliver" && !ev.failure && ev.town?.matched === true);

    const conceptSuccess = Boolean(
      validLoopCards.length >= 1
      && addrVarsMatchOrders
      && indexCheckOk
      && deliverUsedLoopVar
      && loopDeliverEvents.length === orders.length
      && fixturesOk
    );

    const failEvent = [...rawEvents].reverse().find((ev) => ev.failure);
    const firstSkippedTraversal = loopSteps.find((st) => ["skip-first", "skip-last", "index-one", "fixed"].includes(st.traversal))?.traversal || "";
    const mismatchDelivery = deliveries.find((item) => item.matched === false) || null;
    const undeliveredBoxes = finalMailboxes.filter((mb) => !mb.delivered);

    let failure = "";
    let errorCode = failEvent?.failure || finalTown.lastFailure?.code || "";

    if (execution?.error) {
      failure = execution.error;
      if (!errorCode) errorCode = "runtime-error";
    } else if (!collectedLetter) {
      errorCode = "missing-collect";
      failure = "还没有到待取信件处拾取信袋 collect()！请先在循环前前进并取信。";
    } else if (firstSkippedTraversal === "skip-first") {
      errorCode = "skip-first";
      failure = `切片 orders[1:] 漏掉了第 0 项「${orders[0]}」，导致 ${undeliveredBoxes.map((b) => b.address).join("、") || "首户"} 没有收到信！`;
    } else if (firstSkippedTraversal === "skip-last") {
      errorCode = "skip-last";
      failure = `切片 orders[:-1] 漏掉了最后一项「${orders[orders.length - 1]}」，还有邮箱没有投递！`;
    } else if (firstSkippedTraversal === "index-one") {
      errorCode = "index-one";
      failure = `索引从 1 开始会跳过 orders[0]（「${orders[0]}」），Python 列表索引必须从 0 开始！`;
    } else if (mismatchDelivery) {
      errorCode = "wrong-address-arg";
      failure = `投递到「${mismatchDelivery.address}」时传入了 "${mismatchDelivery.expected}"（matched=false），请将 deliver() 的参数改为循环变量 addr！`;
    } else if (firstSkippedTraversal === "fixed") {
      errorCode = "hardcoded-order";
      failure = rotatedFx?.error || "循环写死了固定列表而非变量 orders，换成新清单顺序后送达顺序出错！";
    } else if (!allMailboxesDelivered || !deliveriesInOrder) {
      errorCode = undeliveredBoxes.length ? "missed-mailbox" : "wrong-order";
      failure = undeliveredBoxes.length
        ? `还有邮箱未投递：${undeliveredBoxes.map((b) => b.address).join("、")}。`
        : `投递顺序 ${deliveredAddresses.join(" → ") || "无"} 与订单 ${orders.join(" → ")} 不一致。`;
    } else if (!atReturnPad) {
      errorCode = "not-returned";
      failure = `全部信件已按序送达，请最后回到邮局回执台 R (${s.returnAt.x}, ${s.returnAt.y}) 完成任务。`;
    } else if (rotatedFx && !rotatedFx.ok) {
      errorCode = "hardcoded-order";
      failure = rotatedFx.error || "循环未随变量 orders 变化而调整，换成新清单顺序后送达出错！";
    } else if (emptyFx && !emptyFx.ok) {
      errorCode = "empty-boundary-fail";
      failure = emptyFx.error || "空清单边界测试未通过。";
    } else if (!conceptSuccess) {
      errorCode = "missing-list-traversal";
      failure = "需要通过 for 循环遍历变量 orders 并使用变量 addr 调用 deliver(addr)。";
    }

    const deliveryRows = buildDeliveryRows(orders, rawEvents);
    const model = programModel(d);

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
      fixtureResults,
      fixturesOk,
      deliveryRows,
      listEvidence: {
        orders: orders.slice(),
        deliveredAddresses,
        addrVars,
        collectedLetter,
        atReturnPad,
        allMailboxesDelivered,
        deliveriesInOrder,
        allArgsMatched,
        traversals: loopSteps.map((st) => st.traversal)
      },
      town: {
        collectibleKind: "letter",
        remainingLetters: Number(finalTown.inventory?.letter ?? 0),
        deliveries: copy(deliveries),
        mailboxes: copy(finalMailboxes)
      },
      program: [],
      routeProgram: [],
      path: [],
      trace: [],
      programModel: model,
      programVersion: E().canonical(model),
      ruleVersion: E().canonical({ capability: "list-traversal-deliver", collectibleKind: "letter" }),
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
      commands: copy(d.commands),
      selected: d.selected,
      nextId: d.nextId
    };
  }

  function parseCompoundId(rawValue) {
    const str = String(rawValue ?? "");
    const parts = str.split(":");
    return {
      first: Number(parts[0]),
      second: parts[1] ?? ""
    };
  }

  function createMainStep(action, id) {
    if (action === "for_orders") {
      return { id, action: "for_orders", traversal: "", body: [], nextBodyId: 1 };
    }
    if (action === "deliver") {
      return { id, action: "deliver", arg: "" };
    }
    return { id, action };
  }

  function edit(m, p, { action, field, value, limitOverride } = {}) {
    const d = draft(p);
    const s = resolveScenarioForMission(m);
    const limit = Number.isInteger(limitOverride) && limitOverride > 0
      ? limitOverride
      : (Number.isInteger(m?.limit) && m.limit > 0 ? m.limit : DEFAULT_LIMIT);

    if (typeof field === "string" && field.startsWith("traversal-")) {
      const cmdId = Number(field.slice("traversal-".length));
      const cmd = d.commands.find((c) => c.id === cmdId && c.action === "for_orders");
      if (!cmd) return { reset: false, notice: "" };
      const nextMode = value === "" || TRAVERSAL_MODES.includes(value) ? String(value) : null;
      if (nextMode === null) return { reset: false, notice: "无效的列表遍历方式。" };
      if (cmd.traversal === nextMode) return { reset: false, notice: "" };
      remember(d);
      cmd.traversal = nextMode;
      return { reset: true, notice: "" };
    }

    if (typeof field === "string" && field.startsWith("deliverArg-")) {
      const rest = field.slice("deliverArg-".length);
      const [cmdRaw, bodyRaw] = rest.split("-");
      const cmdId = Number(cmdRaw);
      const allowedArgs = new Set(["", "addr", ...s.mailboxes.map((mb) => mb.address), ...FIXED_LITERAL_ORDERS]);
      const nextArg = String(value ?? "").trim();
      if (!allowedArgs.has(nextArg)) return { reset: false, notice: "无效的投递地址参数。" };

      if (bodyRaw !== undefined) {
        const bodyId = Number(bodyRaw);
        const cmd = d.commands.find((c) => c.id === cmdId && c.action === "for_orders");
        const step = cmd?.body?.find((b) => b.id === bodyId && b.action === "deliver");
        if (!step) return { reset: false, notice: "" };
        if (step.arg === nextArg) return { reset: false, notice: "" };
        remember(d);
        step.arg = nextArg;
        return { reset: true, notice: "" };
      }

      const cmd = d.commands.find((c) => c.id === cmdId && c.action === "deliver");
      if (!cmd) return { reset: false, notice: "" };
      if (cmd.arg === nextArg) return { reset: false, notice: "" };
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
      const norm = normalizeAction(value, true);
      if (!norm) return { reset: false, notice: "不支持的指令卡片。" };
      const idx = d.commands.findIndex((c) => c.id === d.selected);
      if (idx < 0 && d.commands.length >= limit) {
        return { reset: false, notice: `最多放 ${limit} 张指令卡。` };
      }
      remember(d);
      const id = idx >= 0 ? d.commands[idx].id : d.nextId++;
      const step = createMainStep(norm, id);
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

    if (action === "add-loop-cmd") {
      const { first: cmdId, second: rawBodyAction } = parseCompoundId(value);
      const cmd = d.commands.find((c) => c.id === cmdId && c.action === "for_orders");
      const bodyAction = normalizeAction(rawBodyAction, false);
      if (!cmd || !bodyAction) return { reset: false, notice: "" };
      if (cmd.body.length >= MAX_LOOP_BODY) {
        return { reset: false, notice: `循环体内最多放 ${MAX_LOOP_BODY} 个动作。` };
      }
      remember(d);
      const bodyId = cmd.nextBodyId++;
      const bodyItem = bodyAction === "deliver"
        ? { id: bodyId, action: "deliver", arg: "" }
        : { id: bodyId, action: bodyAction };
      cmd.body.push(bodyItem);
      return { reset: true, notice: "" };
    }

    if (action === "remove-loop-cmd") {
      const { first: cmdId, second: rawBodyId } = parseCompoundId(value);
      const cmd = d.commands.find((c) => c.id === cmdId && c.action === "for_orders");
      if (!cmd) return { reset: false, notice: "" };
      const bIdx = cmd.body.findIndex((b) => b.id === Number(rawBodyId));
      if (bIdx >= 0) {
        remember(d);
        cmd.body.splice(bIdx, 1);
      }
      return { reset: true, notice: "" };
    }

    return { reset: false, notice: "" };
  }

  function feedback(m, p, attempt) {
    if (!attempt) {
      return "提示：先走到待取信件处取信 collect()，再用「遍历订单」卡片按 orders 逐家投递，最后回邮局 R。";
    }
    if (!attempt.success) {
      return attempt.failure || "投递尚未通过列表遍历验证，请检查循环遍历方式与 deliver(addr) 参数。";
    }
    if (p.mastered) {
      return "第 21 课已掌握！无论订单清单重排还是扩充，同一个列表遍历程序都能按序准确送达。";
    }
    if (m.early?.independent) {
      return attempt.assisted
        ? "本巷已完成，但之前看过强提示。请点「换一个等价巷道」独立完成一次以获得掌握。"
        : "独立迁移完成！";
    }
    return attempt.assisted
      ? "引导巷完成（已记帮助），点击「下一步：巷道重排迁移」独立完成即可掌握。"
      : "所有订单按序送达！点击「下一步：巷道重排迁移」挑战重排与扩容清单。";
  }

  function reference(m, p) {
    const s = resolveScenarioForMission(m);
    const d = draft(p);
    remember(d);
    let nextId = Math.max(1, Number(d.nextId) || 1);
    d.commands = (s.referenceCommands || []).map((spec) => {
      const id = nextId++;
      if (spec.action === "for_orders") {
        let bodyId = 1;
        const body = (spec.body || []).map((b) => (
          b.action === "deliver"
            ? { id: bodyId++, action: "deliver", arg: b.arg || "addr" }
            : { id: bodyId++, action: b.action }
        ));
        return { id, action: "for_orders", traversal: spec.traversal || "each", body, nextBodyId: bodyId };
      }
      if (spec.action === "deliver") {
        return { id, action: "deliver", arg: spec.arg || "" };
      }
      return { id, action: spec.action };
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
    MAX_LOOP_BODY,
    TRAVERSAL_MODES,
    TRAVERSAL_LABELS,
    ACTIONS,
    BODY_ACTIONS,
    MAIN_ALLOWED,
    LOOP_BODY_ALLOWED,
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
    render: (m, p, context = {}) => root.CodeQuestTownLesson21UI.render(m, p, context),
    builder: (m, p, context = {}) => root.CodeQuestTownLesson21UI.builder(m, p, context),
    map: (m, state, context = {}) => root.CodeQuestTownLesson21UI.map(m, state, context)
  };

  root.CodeQuestTownLesson21 = adapter;
  root.CodeQuestStructuredLessons.supersede(LESSON_NO, adapter);
  root.CodeQuestStructuredLessons.registerVariant("2.2", LESSON_NO, adapter);
})(typeof globalThis !== "undefined" ? globalThis : window);
