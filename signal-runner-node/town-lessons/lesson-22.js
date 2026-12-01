// 归属工单：11 · 阶段 3（集市经济）（第 22 课 · 列表追加与长度 · 新住户搬来 · 课程适配器）
// PRD 第 5 节对应行：| 22 | 追加 / 长度 | 新住户搬来，订单清单要先追加再遍历 | — | `append` 发生在遍历前，遍历次数 = 新长度 | 用旧长度漏送新住户 |
(function (root) {
  "use strict";

  const LESSON_NO = 22;
  const revision = "2.2-22.1";
  const DEFAULT_LIMIT = 10;
  const MAX_LIMIT = 32;
  const MAX_LOOP_BODY = 8;

  const BODY_ACTIONS = {
    move: { label: "前进", code: "move()" },
    left: { label: "左转", code: "turn_left()" },
    right: { label: "右转", code: "turn_right()" },
    deliver: { label: "投递信件", code: "deliver(addr)" }
  };

  const ACTIONS = {
    move: { label: "前进", code: "move()", kind: "motion" },
    left: { label: "左转", code: "turn_left()", kind: "motion" },
    right: { label: "右转", code: "turn_right()", kind: "motion" },
    collect: { label: "拾取信件", code: "collect()", kind: "collect" },
    append: { label: "追加新住户", code: "orders.append(new_home)", kind: "logic" },
    deliver_loop: { label: "按长度循环投递", code: "for i in range(...):", kind: "logic" }
  };

  const ALLOWED_ACTIONS = Object.keys(ACTIONS);
  const BODY_ALLOWED = Object.keys(BODY_ACTIONS);
  const ALLOWED_FUNCTIONS = new Set([
    "move",
    "turn_left",
    "turn_right",
    "collect",
    "deliver",
    "range",
    "len",
    "append"
  ]);
  const LANGUAGE_FEATURES = ["for-loops"];

  const APPEND_MODES = ["before-loop", "after-loop", "none"];
  const BOUND_MODES = ["len", "old-len", "out-of-range", "skip-first"];

  const E = () => root.CodeQuestEvidence;
  const copy = (value) => (E() ? E().clone(value) : JSON.parse(JSON.stringify(value)));

  function applyTiles(width, height, roadCoords, waterCoords, start, letterAt, voids = []) {
    const road = new Set(roadCoords.map(([x, y]) => `${x},${y}`));
    const water = new Set(waterCoords.map(([x, y]) => `${x},${y}`));
    const voidSet = new Set(voids.map(([x, y]) => `${x},${y}`));
    const startKey = `${start.x},${start.y}`;
    const letterKey = `${letterAt.x},${letterAt.y}`;
    const rows = [];
    for (let y = 0; y < height; y += 1) {
      let row = "";
      for (let x = 0; x < width; x += 1) {
        const key = `${x},${y}`;
        if (voidSet.has(key)) row += "_";
        else if (key === startKey) row += "S";
        else if (key === letterKey) row += "B";
        else if (water.has(key)) row += "~";
        else if (road.has(key)) row += "s";
        else row += "g";
      }
      rows.push(row);
    }
    return rows;
  }

  function buildTerraceTerrain(grid, roadCoords, extraHills = []) {
    const roadSet = new Set(roadCoords.map(([x, y]) => `${x},${y}`));
    const hillSet = new Set(extraHills.map(([x, y]) => `${x},${y}`));
    const heights = {};
    for (let y = 0; y < grid.length; y += 1) {
      const row = grid[y] || "";
      for (let x = 0; x < row.length; x += 1) {
        const ch = row[x];
        if (ch === "_" || ch === " " || ch === "~" || ch === "#") continue;
        const key = `${x},${y}`;
        if (roadSet.has(key) || ch === "S" || ch === "B") continue;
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

  function makeTerraceScenario({
    key,
    title,
    variantTitle,
    goal,
    width,
    height,
    start,
    startDir,
    letterAt,
    roadCoords,
    waterCoords,
    voids,
    extraHills = [],
    baseOrders,
    newHome,
    mailboxes,
    siteAt,
    bridge,
    canals,
    buildings,
    crates,
    pines,
    hints
  }) {
    const grid = applyTiles(width, height, roadCoords, waterCoords, start, letterAt, voids);
    const terrain = buildTerraceTerrain(grid, roadCoords, extraHills);
    const allOrders = [...baseOrders, newHome];
    const newMailboxId = mailboxes[mailboxes.length - 1].id;

    const sites = [
      {
        id: "H_NEW",
        at: copy(siteAt),
        kind: "house",
        theme: "cottage",
        facing: "E",
        parts: ["wall", "roof"]
      }
    ];

    const props = [
      { kind: "plank-bridge", at: copy(bridge.at), axis: bridge.axis, variant: "oak" },
      ...canals.map((c) => ({ kind: "canal", at: copy(c.at), flowing: true, flowDir: c.flowDir })),
      ...buildings.map((b) => ({ ...copy(b), facing: "E" })),
      ...crates.map(([x, y]) => ({ kind: "crates", at: { x, y }, facing: "E" })),
      ...pines.map(([x, y]) => ({ kind: "pines", at: { x, y }, facing: "E" }))
    ];

    const landmarks = props
      .filter((p) => p.kind !== "plank-bridge" && p.kind !== "canal")
      .map((p) => ({ kind: p.kind, at: copy(p.at) }));

    const worldLabels = [
      { at: copy(start), text: "邮局起点" },
      { at: copy(letterAt), text: "邮袋 B" },
      ...mailboxes.map((mb, idx) => ({
        at: copy(mb.at),
        text: idx === mailboxes.length - 1 ? `新住户：${mb.address}` : `${idx}·${mb.address}`
      })),
      { at: copy(siteAt), text: `待建：${newHome}` }
    ];

    return {
      key,
      title,
      variantTitle,
      goal,
      grid,
      start,
      startDir,
      letterAt,
      targetPositions: [copy(letterAt)],
      required: 1,
      energy: 48,
      limit: DEFAULT_LIMIT,
      terrain,
      town: {
        version: "2.2",
        diorama: false,
        collectibleKind: "letter",
        mailboxes: copy(mailboxes),
        sites: copy(sites),
        inventory: { wood: 0, seed: 0, wheat: 0, bread: 0, letter: allOrders.length },
        wallet: 0
      },
      baseOrders: baseOrders.slice(),
      newHome,
      allOrders,
      newMailboxId,
      siteAt: copy(siteAt),
      bridges: [copy(bridge)],
      canals: copy(canals),
      landmarks,
      props,
      worldLabels,
      refCommands: [
        { action: "move" },
        { action: "collect" },
        { action: "append" },
        { action: "deliver_loop", body: ["move", "move", "deliver"] }
      ],
      refBoundMode: "len",
      hints
    };
  }

  function makeGuidedScenario() {
    // 13x9 东向露台街（旧清单 3 户 + 新木屋 1 户 = 4 户；跨东河木桥 9,5）
    const roadCoords = [
      [1, 5], [2, 5], [3, 5], [4, 5], [5, 5], [6, 5], [7, 5], [8, 5], [9, 5], [10, 5], [11, 5]
    ];
    const waterCoords = [
      [9, 0], [9, 1], [9, 2], [9, 3], [9, 4], [9, 6], [9, 7], [9, 8]
    ];
    const baseOrders = ["面包店", "风车坊", "农庄"];
    const newHome = "新木屋";
    const mailboxes = [
      { id: "M1", at: { x: 4, y: 4 }, address: "面包店", facing: "E" },
      { id: "M2", at: { x: 6, y: 4 }, address: "风车坊", facing: "E" },
      { id: "M3", at: { x: 8, y: 4 }, address: "农庄", facing: "E" },
      { id: "M4", at: { x: 10, y: 4 }, address: "新木屋", facing: "E" }
    ];
    return makeTerraceScenario({
      key: "guided-0",
      title: "列表追加与长度 · 新住户搬来",
      variantTitle: "引导露台 · 东向河桥街（3 户 + 新木屋）",
      goal: "新住户「新木屋」搬进东岸露台！先拾取邮袋（collect），在循环前执行 orders.append(new_home) 追加清单，再用 range(len(orders)) 逐户投递到所有邮箱（含桥东新住户）。",
      width: 13,
      height: 9,
      start: { x: 1, y: 5 },
      startDir: "E",
      letterAt: { x: 2, y: 5 },
      roadCoords,
      waterCoords,
      voids: [[0, 0], [12, 0], [0, 8], [12, 8]],
      extraHills: [[1, 1], [4, 1], [6, 1], [8, 1], [11, 1], [2, 7], [10, 7]],
      baseOrders,
      newHome,
      mailboxes,
      siteAt: { x: 10, y: 3 },
      bridge: { at: { x: 9, y: 5 }, axis: "x" },
      canals: [1, 2, 3, 4, 6, 7].map((y) => ({ at: { x: 9, y }, flowDir: "S" })),
      buildings: [
        { kind: "bakery", at: { x: 4, y: 2 } },
        { kind: "windmill", at: { x: 6, y: 2 }, spinOnComplete: true },
        { kind: "house", at: { x: 8, y: 2 } },
        { kind: "house-blue", at: { x: 1, y: 2 } },
        { kind: "stall", at: { x: 2, y: 7 } }
      ],
      crates: [[1, 6], [11, 6]],
      pines: [[0, 1], [11, 1], [5, 7], [10, 7]],
      hints: [
        "先把「追加新住户 orders.append(new_home)」放在「按长度循环投递」前面；如果跳过或放到循环后面，桥东的新木屋收不到信，工地也会一直是脚手架。",
        "循环上限必须选 range(len(orders))，不能写死旧长度 range(3)，否则追加了第 4 户还是只投递前 3 家！",
        "局部示例：前进 → 拾取信件 → 追加新住户 → 按长度循环投递 [range(len(orders))：前进、前进、投递]。"
      ]
    });
  }

  function makeChallenge0() {
    // 12x9 西向河岸露台（旧清单 2 户 + 河畔小屋 1 户 = 3 户）
    const roadCoords = [
      [1, 5], [2, 5], [3, 5], [4, 5], [5, 5], [6, 5], [7, 5], [8, 5], [9, 5]
    ];
    const waterCoords = [
      [3, 0], [3, 1], [3, 2], [3, 3], [3, 4], [3, 6], [3, 7], [3, 8]
    ];
    const baseOrders = ["集市摊", "蓝顶工坊"];
    const newHome = "河畔小屋";
    const mailboxes = [
      { id: "M1", at: { x: 6, y: 4 }, address: "集市摊", facing: "E" },
      { id: "M2", at: { x: 4, y: 4 }, address: "蓝顶工坊", facing: "E" },
      { id: "M3", at: { x: 2, y: 4 }, address: "河畔小屋", facing: "E" }
    ];
    return makeTerraceScenario({
      key: "challenge-0",
      title: "列表追加与长度 · 新住户搬来",
      variantTitle: "独立迁移 1 · 西向河畔露台（2 户 + 河畔小屋）",
      goal: "这次旧订单只有 2 户（len=2），Nova 从东向西出发，西岸迎来了「河畔小屋」。把新住户追加到清单并在循环中使用动态 len(orders)，安全跨桥完成全部 3 户投递。",
      width: 12,
      height: 9,
      start: { x: 9, y: 5 },
      startDir: "W",
      letterAt: { x: 8, y: 5 },
      roadCoords,
      waterCoords,
      voids: [[0, 0], [11, 0], [0, 8], [11, 8]],
      extraHills: [[1, 1], [4, 1], [6, 1], [8, 1], [10, 1], [9, 7]],
      baseOrders,
      newHome,
      mailboxes,
      siteAt: { x: 2, y: 3 },
      bridge: { at: { x: 3, y: 5 }, axis: "x" },
      canals: [1, 2, 3, 4, 6, 7].map((y) => ({ at: { x: 3, y }, flowDir: "S" })),
      buildings: [
        { kind: "stall", at: { x: 6, y: 2 } },
        { kind: "house-blue", at: { x: 4, y: 2 } },
        { kind: "bakery", at: { x: 8, y: 2 } },
        { kind: "windmill", at: { x: 10, y: 2 }, spinOnComplete: true },
        { kind: "house", at: { x: 9, y: 7 } }
      ],
      crates: [[1, 6], [6, 7]],
      pines: [[0, 1], [11, 1], [0, 7], [10, 7]],
      hints: [
        "这轮旧清单长度只有 2，从 (9,5) 朝西走 1 步到 (8,5) 拾取邮袋后，先 append(\"河畔小屋\") 再进入循环。",
        "别用写死旧长度 range(2)，也别用 range(len(orders) + 1) 造成越界；选择 range(len(orders)) 会自动迭代 3 次。",
        "局部示例：前进 → 拾取信件 → 追加新住户 → 按长度循环投递 [range(len(orders))：前进、前进、投递]。"
      ]
    });
  }

  function makeChallenge1() {
    // 14x9 长露台街（旧清单 4 户 + 向阳新居 1 户 = 5 户）
    const roadCoords = [
      [1, 5], [2, 5], [3, 5], [4, 5], [5, 5], [6, 5], [7, 5],
      [8, 5], [9, 5], [10, 5], [11, 5], [12, 5]
    ];
    const waterCoords = [
      [11, 0], [11, 1], [11, 2], [11, 3], [11, 4], [11, 6], [11, 7], [11, 8]
    ];
    const baseOrders = ["面包店", "风车坊", "农庄", "货摊广场"];
    const newHome = "向阳新居";
    const mailboxes = [
      { id: "M1", at: { x: 4, y: 4 }, address: "面包店", facing: "E" },
      { id: "M2", at: { x: 6, y: 4 }, address: "风车坊", facing: "E" },
      { id: "M3", at: { x: 8, y: 4 }, address: "农庄", facing: "E" },
      { id: "M4", at: { x: 10, y: 4 }, address: "货摊广场", facing: "E" },
      { id: "M5", at: { x: 12, y: 4 }, address: "向阳新居", facing: "E" }
    ];
    return makeTerraceScenario({
      key: "challenge-1",
      title: "列表追加与长度 · 新住户搬来",
      variantTitle: "独立迁移 2 · 长露台五户街（4 户 + 向阳新居）",
      goal: "露台加长到 4 座旧屋 + 桥东「向阳新居」共 5 户！先追加再遍历 range(len(orders))，确保第 4 号索引（新住户）也被完整投递。",
      width: 14,
      height: 9,
      start: { x: 1, y: 5 },
      startDir: "E",
      letterAt: { x: 2, y: 5 },
      roadCoords,
      waterCoords,
      voids: [[0, 0], [13, 0], [0, 8], [13, 8]],
      extraHills: [[4, 1], [6, 1], [8, 1], [10, 1], [2, 7], [12, 1]],
      baseOrders,
      newHome,
      mailboxes,
      siteAt: { x: 12, y: 3 },
      bridge: { at: { x: 11, y: 5 }, axis: "x" },
      canals: [1, 2, 3, 4, 6, 7].map((y) => ({ at: { x: 11, y }, flowDir: "S" })),
      buildings: [
        { kind: "bakery", at: { x: 4, y: 2 } },
        { kind: "windmill", at: { x: 6, y: 2 }, spinOnComplete: true },
        { kind: "house", at: { x: 8, y: 2 } },
        { kind: "stall", at: { x: 10, y: 2 } },
        { kind: "house-blue", at: { x: 2, y: 7 } }
      ],
      crates: [[1, 6], [9, 7]],
      pines: [[0, 1], [12, 1], [5, 7], [12, 7]],
      hints: [
        "旧清单有 4 个名字，追加「向阳新居」后 len(orders) 变成 5，最后一个有效索引是 4。",
        "写死 range(4) 会停在货摊广场，漏掉桥东的向阳新居；跳过索引 0 则会从第 1 个地址开始错位。",
        "局部示例：前进 → 拾取信件 → 追加新住户 → 按长度循环投递 [range(len(orders))：前进、前进、投递]。"
      ]
    });
  }

  function makeChallenge2() {
    // 12x12 北向溪桥露台（旧清单 3 户 + 桥北新屋 1 户 = 4 户）
    const roadCoords = [
      [5, 10], [5, 9], [5, 8], [5, 7], [5, 6], [5, 5], [5, 4], [5, 3], [5, 2], [5, 1]
    ];
    const waterCoords = [
      [0, 2], [1, 2], [2, 2], [3, 2], [4, 2], [6, 2], [7, 2], [8, 2], [9, 2], [10, 2], [11, 2]
    ];
    const baseOrders = ["烘焙坊", "风车坊", "木屋巷"];
    const newHome = "桥北新屋";
    const mailboxes = [
      { id: "M1", at: { x: 6, y: 7 }, address: "烘焙坊", facing: "E" },
      { id: "M2", at: { x: 6, y: 5 }, address: "风车坊", facing: "E" },
      { id: "M3", at: { x: 6, y: 3 }, address: "木屋巷", facing: "E" },
      { id: "M4", at: { x: 6, y: 1 }, address: "桥北新屋", facing: "E" }
    ];
    return makeTerraceScenario({
      key: "challenge-2",
      title: "列表追加与长度 · 新住户搬来",
      variantTitle: "独立迁移 3 · 北向石阶露台（3 户 + 桥北新屋）",
      goal: "Nova 从南岸朝北出发，沿途每 2 步右侧就是一户邮箱，跨过北溪木桥是「桥北新屋」。先 append 再按 range(len(orders)) 投递全部 4 户。",
      width: 12,
      height: 12,
      start: { x: 5, y: 10 },
      startDir: "N",
      letterAt: { x: 5, y: 9 },
      roadCoords,
      waterCoords,
      voids: [[0, 0], [11, 0], [0, 11], [11, 11]],
      extraHills: [[8, 7], [8, 5], [8, 3], [2, 4], [2, 6], [1, 1], [10, 10]],
      baseOrders,
      newHome,
      mailboxes,
      siteAt: { x: 7, y: 1 },
      bridge: { at: { x: 5, y: 2 }, axis: "z" },
      canals: [2, 4, 7, 9].map((x) => ({ at: { x, y: 2 }, flowDir: "E" })),
      buildings: [
        { kind: "bakery", at: { x: 8, y: 7 } },
        { kind: "windmill", at: { x: 8, y: 5 }, spinOnComplete: true },
        { kind: "house", at: { x: 8, y: 3 } },
        { kind: "house-blue", at: { x: 2, y: 4 } },
        { kind: "stall", at: { x: 2, y: 6 } }
      ],
      crates: [[1, 5], [9, 6]],
      pines: [[1, 1], [10, 1], [1, 10], [10, 10]],
      hints: [
        "朝北出发一样先把「桥北新屋」追加进 orders，再进入 range(len(orders)) 循环。",
        "每轮前进 2 步就会停在对应邮箱西侧相邻格，直接执行 deliver(addr) 即可向东投递进邮箱。",
        "局部示例：前进 → 拾取信件 → 追加新住户 → 按长度循环投递 [range(len(orders))：前进、前进、投递]。"
      ]
    });
  }

  const SCENARIOS = {
    guided: makeGuidedScenario(),
    challenges: [makeChallenge0(), makeChallenge1(), makeChallenge2()]
  };

  function scenario(phase = "guided", variant = 0) {
    if (phase === "challenge") {
      const idx = (((Number(variant) || 0) % SCENARIOS.challenges.length) + SCENARIOS.challenges.length) % SCENARIOS.challenges.length;
      return SCENARIOS.challenges[idx];
    }
    return SCENARIOS.guided;
  }

  function resolveScenario(m) {
    const key = String(m?.early?.key || "");
    const match = key.match(/challenge-(\d+)$/);
    if (match) return scenario("challenge", Number(match[1]));
    return scenario("guided", 0);
  }

  function taskKeyFromProgress(p) {
    const phase = p && p.phase === "challenge" ? "challenge" : "guided";
    const raw = p && p.variant !== undefined ? Number(p.variant) : 0;
    const variant = Number.isInteger(raw) && raw >= 0 ? raw % SCENARIOS.challenges.length : 0;
    return `${phase}-${variant}`;
  }

  function normalizeAction(value, allowCompound = true) {
    const raw = String(value || "").trim();
    if (raw === "turn_left") return "left";
    if (raw === "turn_right") return "right";
    if (allowCompound && ALLOWED_ACTIONS.includes(raw)) return raw;
    if (!allowCompound && BODY_ALLOWED.includes(raw)) return raw;
    return null;
  }

  function sanitizeLoopBody(rawBody) {
    const out = [];
    for (const item of Array.isArray(rawBody) ? rawBody : []) {
      const rawAct = typeof item === "string" ? item : item?.action;
      const act = normalizeAction(rawAct, false);
      if (act) out.push(act);
      if (out.length >= MAX_LOOP_BODY) break;
    }
    return out;
  }

  function deriveAppendMode(commands) {
    const list = Array.isArray(commands) ? commands : [];
    const appendIdx = list.findIndex((c) => c.action === "append");
    const loopIdx = list.findIndex((c) => c.action === "deliver_loop");
    if (loopIdx < 0 && appendIdx < 0) return "";
    if (appendIdx < 0) return "none";
    if (loopIdx < 0) return "before-loop";
    if (appendIdx < loopIdx) return "before-loop";
    const lastLoopIdx = list.map((c) => c.action).lastIndexOf("deliver_loop");
    return appendIdx > lastLoopIdx ? "after-loop" : "before-loop";
  }

  function sanitizeCommands(rawList, nextIdRef) {
    const out = [];
    for (const item of Array.isArray(rawList) ? rawList.slice(0, MAX_LIMIT) : []) {
      const action = normalizeAction(item?.action, true);
      if (!action) continue;
      const rawId = Number(item?.id);
      const id = Number.isInteger(rawId) && rawId > 0 ? rawId : nextIdRef.value++;
      if (id >= nextIdRef.value) nextIdRef.value = id + 1;
      if (action === "deliver_loop") {
        out.push({
          id,
          action: "deliver_loop",
          body: sanitizeLoopBody(item?.body)
        });
      } else {
        out.push({ id, action });
      }
    }
    return out;
  }

  // Strictly 1 parameter: draft(p). Never reads or mutates mission m.
  function draft(p) {
    p.townDrafts = p.townDrafts && typeof p.townDrafts === "object" ? p.townDrafts : {};
    const key = taskKeyFromProgress(p);
    let d = p.townDrafts[key];
    if (!d || typeof d !== "object") {
      d = {
        commands: [],
        boundMode: "",
        appendMode: "",
        selected: null,
        nextId: 1,
        undo: null
      };
      p.townDrafts[key] = d;
    }

    const nextIdRef = { value: Math.max(1, Number(d.nextId) || 1) };
    d.commands = sanitizeCommands(d.commands, nextIdRef);
    d.nextId = nextIdRef.value;
    d.boundMode = BOUND_MODES.includes(d.boundMode) ? d.boundMode : "";
    const derived = deriveAppendMode(d.commands);
    d.appendMode = derived || (APPEND_MODES.includes(d.appendMode) ? d.appendMode : "");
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
      lessonMode: "v22-town-list-append-len",
      title: s.title,
      grid: s.grid.slice(),
      startOverride: copy(s.start),
      startDir: s.startDir,
      targetPositions: copy(s.targetPositions),
      required: s.required,
      energy: s.energy,
      terrain: copy(s.terrain),
      town: copy(s.town),
      worldProps: copy(s.props),
      worldLabels: copy(s.worldLabels),
      allowed: ALLOWED_ACTIONS.slice(),
      limit,
      functionEnabled: false,
      solution: [],
      solutionFn: [],
      routeChoices: [],
      pythonStudio: null,
      townVariantTitle: s.variantTitle,
      // Static scenario contract only: never store draft fields here so fingerprint stays invariant on edits.
      semanticConstraints: {
        capability: "list-append-before-len",
        baseOrders: s.baseOrders.slice(),
        newHome: s.newHome,
        allOrders: s.allOrders.slice(),
        newMailboxId: s.newMailboxId,
        siteAt: copy(s.siteAt),
        limit
      },
      faultDescriptor: null,
      townLessonMeta: {
        title: s.title,
        variantTitle: s.variantTitle,
        start: copy(s.start),
        startDir: s.startDir,
        letterAt: copy(s.letterAt),
        baseOrders: s.baseOrders.slice(),
        newHome: s.newHome,
        allOrders: s.allOrders.slice(),
        newMailboxId: s.newMailboxId,
        siteAt: copy(s.siteAt),
        bridges: copy(s.bridges),
        canals: copy(s.canals),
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
        rule: "先用 orders.append(new_home) 追加新住户，再执行 for i in range(len(orders)): 才能读取最新长度，不漏掉新搬来的住户，也不会索引越界。",
        mainStarter: [],
        functionStarter: [],
        faulty: [],
        phaseLabels: ["露台追加引导岛", "新街区独立迁移"],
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

  function pyStr(text) {
    return JSON.stringify(String(text ?? ""));
  }

  function pyList(items) {
    return `[${(items || []).map(pyStr).join(", ")}]`;
  }

  function rangeExpression(boundMode, baseLen) {
    if (boundMode === "len") return "range(len(orders))";
    if (boundMode === "old-len") return `range(${baseLen})`;
    if (boundMode === "out-of-range") return "range(len(orders) + 1)";
    if (boundMode === "skip-first") return "range(1, len(orders))";
    return "range(?)";
  }

  function stepLabel(action) {
    if (action === "move") return "前进";
    if (action === "left") return "左转";
    if (action === "right") return "右转";
    if (action === "collect") return "拾取信件";
    if (action === "append") return "追加新住户";
    if (action === "deliver_loop") return "按长度循环投递";
    return String(action || "");
  }

  function bodyCodeLine(act) {
    if (act === "move") return "    move()";
    if (act === "left") return "    turn_left()";
    if (act === "right") return "    turn_right()";
    if (act === "deliver") return "    deliver(addr)";
    return `    ${act}()`;
  }

  function program(m, d, preview = false) {
    const s = resolveScenario(m);
    const commands = Array.isArray(d?.commands) ? d.commands : [];
    const limit = Number.isInteger(m?.limit) && m.limit > 0 ? m.limit : DEFAULT_LIMIT;
    const boundMode = BOUND_MODES.includes(d?.boundMode) ? d.boundMode : "";
    const baseLen = s.baseOrders.length;

    if (!preview && commands.length === 0) {
      throw new Error("请先从左侧「选择指令」添加拾取、追加或循环投递卡片。");
    }
    if (!preview && commands.length > limit) {
      throw new Error(`最多放 ${limit} 张指令卡。`);
    }

    const lines = [
      `orders = ${pyList(s.baseOrders)}`,
      `new_home = ${pyStr(s.newHome)}`,
      ""
    ];
    const steps = [];

    if (commands.length === 0) {
      lines.push("# 点击左侧卡片组装邮差投递程序");
    }

    for (let idx = 0; idx < commands.length; idx += 1) {
      const cmd = commands[idx];
      const startLine = lines.length + 1;
      let codeSummary = ACTIONS[cmd.action]?.code || `${cmd.action}()`;

      if (cmd.action === "move") {
        lines.push("move()");
      } else if (cmd.action === "left") {
        lines.push("turn_left()");
      } else if (cmd.action === "right") {
        lines.push("turn_right()");
      } else if (cmd.action === "collect") {
        lines.push("collect()");
      } else if (cmd.action === "append") {
        lines.push("orders.append(new_home)");
      } else if (cmd.action === "deliver_loop") {
        if (!preview && !boundMode) {
          throw new Error("请先为循环选择索引范围（例如 range(len(orders))）。");
        }
        const body = Array.isArray(cmd.body) ? cmd.body : [];
        if (!preview && body.length === 0) {
          throw new Error("请先在「按长度循环投递」循环体内添加移动与投递动作（+前进、+投递）。");
        }
        const rangeExpr = rangeExpression(boundMode, baseLen);
        codeSummary = `for i in ${rangeExpr}:`;
        lines.push(`for i in ${rangeExpr}:`);
        if (body.length === 0) {
          lines.push("    pass");
        } else {
          lines.push("    addr = orders[i]");
          for (const act of body) {
            lines.push(bodyCodeLine(act));
          }
        }
      }

      steps.push({
        id: `command-${cmd.id}`,
        commandId: cmd.id,
        index: idx,
        kind: cmd.action,
        label: stepLabel(cmd.action),
        code: codeSummary,
        line: startLine,
        endLine: lines.length
      });
    }

    return {
      source: lines.join("\n"),
      lines,
      steps,
      appendMode: deriveAppendMode(commands),
      boundMode,
      rangeExpr: rangeExpression(boundMode, baseLen)
    };
  }

  function source(m, d, preview = false) {
    return program(m, d, preview).source;
  }

  function updateSiteCompletion(events, finalState, newMailboxId, hasError) {
    const outEvents = copy(events || []);
    const outFinal = copy(finalState || {});

    const deliveredIdx = hasError
      ? -1
      : outEvents.findIndex(
          (ev) => ev.type === "town-deliver" && !ev.failure && ev.town?.mailboxId === newMailboxId
        );

    if (deliveredIdx >= 0) {
      for (let i = deliveredIdx; i < outEvents.length; i += 1) {
        const sites = outEvents[i]?.state?.town?.sites;
        if (Array.isArray(sites) && sites[0]) {
          sites[0].parts = ["wall", "roof", "door"];
        }
      }
      if (Array.isArray(outFinal?.town?.sites) && outFinal.town.sites[0]) {
        outFinal.town.sites[0].parts = ["wall", "roof", "door"];
      }
    }

    return { events: outEvents, finalState: outFinal };
  }

  // Strictly 2 declared parameters: compile(m, d, Sk = root.Sk) has .length === 2.
  async function compile(m, d, Sk = root.Sk) {
    const s = resolveScenario(m);
    const desc = describeAndCompilePrep(m, d);

    const runtime = root.CodeQuestPythonRuntime.create({
      Sk,
      initialEnergy: m.energy,
      apiCallLimit: 240,
      allowedFunctions: ALLOWED_FUNCTIONS,
      languageFeatures: LANGUAGE_FEATURES,
      town: copy(m.town),
      world: {
        grid: m.grid.slice(),
        start: copy(m.startOverride),
        startDir: m.startDir,
        required: m.required,
        targetPositions: copy(m.targetPositions),
        terrain: copy(m.terrain)
      }
    });

    let rawEvents = [];
    let rawFinal = {};
    let runtimeError = null;
    try {
      const res = await runtime.compile(desc.source);
      rawEvents = res.events || [];
      rawFinal = res.finalState || {};
    } catch (error) {
      rawEvents = error.partialEvents || [];
      rawFinal = error.partialState || {};
      runtimeError = root.CodeQuestPythonRuntime.friendlyErrorMessage(error);
    }

    const mappedEvents = rawEvents.map((ev) => {
      const step = desc.steps.find((st) => ev.line >= st.line && ev.line <= st.endLine) || null;
      return {
        ...ev,
        programStep: step?.id || null,
        stepLabel: step?.label || "清单设置"
      };
    });

    const synced = updateSiteCompletion(mappedEvents, rawFinal, s.newMailboxId, Boolean(runtimeError));

    return {
      source: desc.source,
      events: synced.events,
      finalState: synced.finalState,
      error: runtimeError
    };
  }

  function describeAndCompilePrep(m, d) {
    return program(m, d, false);
  }

  function sameStringArray(a, b) {
    return Array.isArray(a)
      && Array.isArray(b)
      && a.length === b.length
      && a.every((item, idx) => item === b[idx]);
  }

  function compactTown(t) {
    if (!t || typeof t !== "object") return null;
    return {
      collectibleKind: t.collectibleKind,
      inventory: t.inventory ? { ...t.inventory } : undefined,
      mailboxes: (t.mailboxes || []).map((mb) => ({
        id: mb.id,
        address: mb.address,
        at: mb.at ? { x: mb.at.x, y: mb.at.y } : undefined,
        delivered: Boolean(mb.delivered)
      })),
      sites: (t.sites || []).map((site) => ({
        id: site.id,
        at: site.at ? { x: site.at.x, y: site.at.y } : undefined,
        parts: Array.isArray(site.parts) ? site.parts.slice() : []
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
      ticks: s.ticks,
      collectedKeys: Array.isArray(s.collectedKeys) ? s.collectedKeys.slice() : [],
      variables: s.variables ? copy(s.variables) : {},
      town: compactTown(s.town)
    };
  }

  function buildProgramModel(d) {
    return {
      appendMode: deriveAppendMode(d?.commands || []),
      boundMode: d?.boundMode || "",
      commands: (d?.commands || []).map((c) => (
        c.action === "deliver_loop"
          ? { action: "deliver_loop", body: (c.body || []).slice() }
          : { action: c.action }
      ))
    };
  }

  function assess(m, d, execution, assisted = false) {
    const s = resolveScenario(m);
    const rawEvents = execution?.events || [];
    const events = rawEvents.map((ev) => ({ ...ev, state: compactState(ev.state) }));
    const finalState = execution?.finalState || {};
    const finalTown = finalState.town || {};

    const finalOrders = Array.isArray(finalState.variables?.orders)
      ? finalState.variables.orders.slice()
      : s.baseOrders.slice();
    const collectedCount = Array.isArray(finalState.collectedKeys) ? finalState.collectedKeys.length : 0;
    const mailboxes = Array.isArray(finalTown.mailboxes) ? finalTown.mailboxes : [];
    const deliveries = Array.isArray(finalTown.deliveries) ? finalTown.deliveries : [];
    const newMailbox = mailboxes.find((mb) => mb.id === s.newMailboxId) || null;
    const newSite = Array.isArray(finalTown.sites) ? finalTown.sites[0] : null;
    const newSiteComplete = Boolean(
      newSite
      && Array.isArray(newSite.parts)
      && ["wall", "roof", "door"].every((part) => newSite.parts.includes(part))
    );

    const allMailboxesDelivered = mailboxes.length === s.allOrders.length
      && mailboxes.every((mb) => Boolean(mb.delivered));
    const deliveriesExact = deliveries.length === s.allOrders.length
      && sameStringArray(deliveries.map((item) => item.address), s.allOrders)
      && deliveries.every((item) => item.matched === true);

    const worldSuccess = Boolean(
      !execution?.error
      && collectedCount >= Number(m.required || 1)
      && allMailboxesDelivered
      && deliveriesExact
      && Boolean(newMailbox?.delivered)
      && newSiteComplete
    );

    const appendEventIdx = rawEvents.findIndex(
      (ev) => ev.type === "variable"
        && ev.variable?.name === "orders"
        && Array.isArray(ev.variable?.previousValue)
        && sameStringArray(ev.variable.previousValue, s.baseOrders)
        && sameStringArray(ev.variable.value, s.allOrders)
    );
    const rangeEvents = rawEvents.filter((ev) => ev.type === "range-input");
    const firstRangeIdx = rawEvents.findIndex((ev) => ev.type === "range-input");
    const lenRangeEvent = rangeEvents.find(
      (ev) => ev.range?.expression === "len(orders)" && Number(ev.range?.value) === s.allOrders.length
    ) || null;
    const appendBeforeLoop = appendEventIdx >= 0 && firstRangeIdx >= 0 && appendEventIdx < firstRangeIdx;
    const appendMode = deriveAppendMode(d?.commands || []);

    const conceptSuccess = Boolean(
      worldSuccess
      && appendBeforeLoop
      && Boolean(lenRangeEvent)
      && d?.boundMode === "len"
      && sameStringArray(finalOrders, s.allOrders)
    );

    let failure = execution?.error || "";
    if (!failure && !worldSuccess) {
      if (collectedCount < Number(m.required || 1)) {
        failure = "还没去邮袋 (B) 拾取待派信件，请先向前走 1 步调用 collect()。";
      } else if (appendMode === "none" && !newMailbox?.delivered) {
        failure = `没有调用 orders.append(new_home) 追加新住户「${s.newHome}」，循环只送达了旧清单的 ${s.baseOrders.length} 户，新住户邮箱仍未投递！`;
      } else if (appendMode === "after-loop" && !newMailbox?.delivered) {
        failure = `orders.append(new_home) 放在了循环后面！循环启动时 len(orders) 还是旧长度 ${s.baseOrders.length}，漏掉了新住户「${s.newHome}」。`;
      } else if (d?.boundMode === "old-len" && !newMailbox?.delivered) {
        failure = `虽然先追加了新住户，但循环写死了旧长度 range(${s.baseOrders.length})，只走到第 ${s.baseOrders.length} 家就停了，漏掉了新住户「${s.newHome}」（索引 ${s.baseOrders.length}）。请改用 range(len(orders))！`;
      } else if (d?.boundMode === "skip-first") {
        failure = `循环从索引 1 开始跳过了第 0 家，导致投递地址错位且漏掉了新住户「${s.newHome}」；range(len(orders)) 默认从索引 0 开始。`;
      } else if (deliveries.length === 0) {
        failure = "还没有在循环内投递到邮箱，请加入「按长度循环投递」并在循环体内放入前进×2 与投递。";
      } else if (!newMailbox?.delivered) {
        failure = `新住户「${s.newHome}」邮箱还没有收到信，小屋仍停在脚手架状态。`;
      } else {
        failure = "投递顺序或目标邮箱与 orders 清单不一致，请检查路线步数与列表索引。";
      }
    } else if (!failure && !conceptSuccess) {
      failure = "请确保 orders.append(new_home) 位于循环前，且循环边界使用动态 range(len(orders))。";
    }

    const success = Boolean(worldSuccess && conceptSuccess);
    const model = buildProgramModel(d);
    const ruleSignature = conceptSuccess
      ? { capability: "list-append-before-len", appendBeforeLoop: true, boundMode: "len" }
      : { appendMode: appendMode || "unset", boundMode: d?.boundMode || "unset" };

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
      town: {
        baseOrders: s.baseOrders.slice(),
        newHome: s.newHome,
        expectedOrders: s.allOrders.slice(),
        finalOrders,
        appendMode,
        boundMode: d?.boundMode || "",
        appendBeforeLoop,
        loopIterations: lenRangeEvent ? Number(lenRangeEvent.range.value) : (rangeEvents[0]?.range?.value ?? 0),
        rangeExpression: rangeEvents[0]?.range?.expression || (d?.boundMode === "skip-first" ? "1, len(orders)" : ""),
        deliveredAddresses: deliveries.map((item) => item.address),
        deliveries: copy(deliveries),
        mailboxes: copy(mailboxes),
        newMailboxDelivered: Boolean(newMailbox?.delivered),
        newSiteComplete,
        siteParts: Array.isArray(newSite?.parts) ? newSite.parts.slice() : ["wall", "roof"]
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
      boundMode: d.boundMode,
      appendMode: d.appendMode,
      selected: d.selected,
      nextId: d.nextId
    };
  }

  function applyAppendPlacement(d, mode, limit) {
    if (mode === "none") {
      d.commands = d.commands.filter((c) => c.action !== "append");
      d.appendMode = "none";
      d.selected = null;
      return { reset: true, notice: "" };
    }

    const withoutAppend = d.commands.filter((c) => c.action !== "append");
    if (withoutAppend.length >= limit) {
      return { reset: false, notice: `最多放 ${limit} 张指令卡，无法再插入追加卡片。` };
    }
    const existingAppend = d.commands.find((c) => c.action === "append");
    const appendCard = existingAppend ? copy(existingAppend) : { id: d.nextId++, action: "append" };

    if (mode === "before-loop") {
      const loopIdx = withoutAppend.findIndex((c) => c.action === "deliver_loop");
      if (loopIdx >= 0) withoutAppend.splice(loopIdx, 0, appendCard);
      else withoutAppend.push(appendCard);
      d.commands = withoutAppend;
      d.appendMode = "before-loop";
      d.selected = null;
      return { reset: true, notice: "" };
    }

    if (mode === "after-loop") {
      const lastLoopIdx = withoutAppend.map((c) => c.action).lastIndexOf("deliver_loop");
      if (lastLoopIdx >= 0) withoutAppend.splice(lastLoopIdx + 1, 0, appendCard);
      else withoutAppend.push(appendCard);
      d.commands = withoutAppend;
      d.appendMode = "after-loop";
      d.selected = null;
      return { reset: true, notice: "" };
    }

    return { reset: false, notice: "" };
  }

  function parseBodyActionTarget(value) {
    const raw = String(value || "");
    const colon = raw.indexOf(":");
    if (colon < 0) return { cmdId: Number(raw), action: "" };
    return { cmdId: Number(raw.slice(0, colon)), action: raw.slice(colon + 1) };
  }

  function edit(m, p, { action, field, value, limitOverride } = {}) {
    const d = draft(p);
    const limit = Number.isInteger(limitOverride) && limitOverride > 0
      ? limitOverride
      : (Number.isInteger(m?.limit) && m.limit > 0 ? m.limit : DEFAULT_LIMIT);

    if (field === "boundMode") {
      const next = BOUND_MODES.includes(value) ? value : "";
      if (d.boundMode === next) return { reset: false, notice: "" };
      remember(d);
      d.boundMode = next;
      return { reset: true, notice: "" };
    }

    if (field === "appendMode") {
      if (!APPEND_MODES.includes(value)) return { reset: false, notice: "" };
      remember(d);
      return applyAppendPlacement(d, value, limit);
    }

    if (action === "select") {
      const targetId = Number(value);
      d.selected = d.selected === targetId ? null : targetId;
      return { reset: false, notice: "" };
    }

    if (action === "undo") {
      if (d.undo) {
        d.commands = copy(d.undo.commands || []);
        d.boundMode = BOUND_MODES.includes(d.undo.boundMode) ? d.undo.boundMode : "";
        d.appendMode = deriveAppendMode(d.commands) || (d.undo.appendMode || "");
        d.selected = d.undo.selected ?? null;
        d.nextId = Number(d.undo.nextId) || d.nextId;
        d.undo = null;
      } else if (d.commands.length) {
        d.commands.pop();
        d.appendMode = deriveAppendMode(d.commands);
        d.selected = null;
      }
      return { reset: true, notice: "" };
    }

    if (action === "clear") {
      remember(d);
      d.commands = [];
      d.appendMode = "";
      d.selected = null;
      return { reset: true, notice: "" };
    }

    if (action === "add" && ALLOWED_ACTIONS.includes(value)) {
      const index = d.commands.findIndex((c) => c.id === d.selected);
      if (index < 0 && d.commands.length >= limit) {
        return { reset: false, notice: `最多放 ${limit} 张指令卡。` };
      }
      remember(d);
      const id = index >= 0 ? d.commands[index].id : d.nextId++;
      const prevBody = index >= 0 && d.commands[index].action === "deliver_loop"
        ? d.commands[index].body.slice()
        : [];
      const item = value === "deliver_loop"
        ? { id, action: "deliver_loop", body: prevBody }
        : { id, action: value };

      if (index >= 0) {
        d.commands.splice(index, 1, item);
      } else if (value === "deliver_loop" && d.appendMode === "after-loop" && d.commands.some((c) => c.action === "append")) {
        const appendIdx = d.commands.findIndex((c) => c.action === "append");
        d.commands.splice(appendIdx, 0, item);
      } else {
        d.commands.push(item);
      }
      d.selected = null;
      d.appendMode = deriveAppendMode(d.commands) || d.appendMode;
      return { reset: true, notice: "" };
    }

    if (action === "remove") {
      const index = d.commands.findIndex((c) => c.id === Number(value));
      if (index >= 0) {
        remember(d);
        d.commands.splice(index, 1);
        d.selected = null;
        d.appendMode = deriveAppendMode(d.commands);
      }
      return { reset: true, notice: "" };
    }

    if (action === "loop-body-add") {
      const { cmdId, action: bodyAct } = parseBodyActionTarget(value);
      const cmd = d.commands.find((c) => c.id === cmdId && c.action === "deliver_loop");
      const cleanAct = normalizeAction(bodyAct, false);
      if (!cmd || !cleanAct) return { reset: false, notice: "" };
      if (cmd.body.length >= MAX_LOOP_BODY) {
        return { reset: false, notice: `循环体内最多放 ${MAX_LOOP_BODY} 个动作。` };
      }
      remember(d);
      cmd.body.push(cleanAct);
      return { reset: true, notice: "" };
    }

    if (action === "loop-body-pop") {
      const cmd = d.commands.find((c) => c.id === Number(value) && c.action === "deliver_loop");
      if (!cmd || !cmd.body.length) return { reset: false, notice: "" };
      remember(d);
      cmd.body.pop();
      return { reset: true, notice: "" };
    }

    if (action === "loop-body-clear") {
      const cmd = d.commands.find((c) => c.id === Number(value) && c.action === "deliver_loop");
      if (!cmd || !cmd.body.length) return { reset: false, notice: "" };
      remember(d);
      cmd.body = [];
      return { reset: true, notice: "" };
    }

    return { reset: false, notice: "" };
  }

  function feedback(m, p, attempt) {
    if (!attempt) {
      return "先把新住户追加进 orders 清单，再让 range(len(orders)) 按最新长度逐家投递！";
    }
    if (!attempt.success) {
      return attempt.failure || "对照新住户邮箱与 orders 长度再试一次。";
    }
    if (p.mastered) {
      return "第 22 课已掌握！先 orders.append(new_home) 再用 range(len(orders)) 遍历，新住户一家都不会漏。";
    }
    if (m.early?.independent) {
      return attempt.assisted
        ? "本街区已完成，但之前看过了强提示。点“换一个等价新街区”独立通过即可掌握。"
        : "新街区独立迁移完成！";
    }
    return attempt.assisted
      ? "引导露台已完成！点“下一步：新街区独立迁移”自己独立再试一次即可掌握。"
      : "新住户已经收到欢迎信，小屋也顺利入住啦！点“下一步：新街区独立迁移”继续挑战。";
  }

  function reference(m, p) {
    const s = scenario(p.phase, p.variant);
    const d = draft(p);
    remember(d);
    let nextId = 1;
    d.commands = s.refCommands.map((spec) => {
      const id = nextId++;
      if (spec.action === "deliver_loop") {
        return { id, action: "deliver_loop", body: spec.body.slice() };
      }
      return { id, action: spec.action };
    });
    d.boundMode = s.refBoundMode;
    d.appendMode = "before-loop";
    d.nextId = nextId;
    d.selected = null;
    return d;
  }

  const adapter = {
    LESSON_NO,
    revision,
    DEFAULT_LIMIT,
    MAX_LIMIT,
    MAX_LOOP_BODY,
    ALLOWED_ACTIONS,
    BODY_ALLOWED,
    ACTIONS,
    BODY_ACTIONS,
    APPEND_MODES,
    BOUND_MODES,
    scenario,
    deriveAppendMode,
    draft,
    mission,
    program,
    source,
    compile,
    assess,
    record,
    reconcile,
    render: (m, p, context) => root.CodeQuestTownLesson22UI.render(m, p, context),
    builder: (m, p, context) => root.CodeQuestTownLesson22UI.builder(m, p, context),
    edit,
    feedback,
    reference
  };

  root.CodeQuestTownLesson22 = adapter;
  root.CodeQuestStructuredLessons.supersede(LESSON_NO, adapter);
  root.CodeQuestStructuredLessons.registerVariant("2.2", LESSON_NO, adapter);
})(typeof globalThis !== "undefined" ? globalThis : window);
