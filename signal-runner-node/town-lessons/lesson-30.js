// 归属工单：12 · 阶段 4（规划与协作）（第 30 课：离散时间 · 小镇渡口 · 课程适配器）
// PRD 第 5 节对应行：| 30 | 离散时间 | **渡口**：渡船按公开时刻表到站，等它来了再上（`while not ferry_docked(): wait()`） | `ferry_docked`（条件读取，复用第 30 课既有停靠机制） | 每拍重新检查条件，船到当拍上船 | 固定等待拍数；船永远不来时不安全停止 |
(function (root) {
  "use strict";

  const LESSON_NO = 30;
  const revision = "2.2-30.1";
  const LIMIT = 14;
  const MAX_BOARD_BODY = 10;
  const ALLOWED_FUNCTIONS = new Set([
    "move",
    "turn_left",
    "turn_right",
    "wait",
    "ferry_docked",
    "finish_mission",
    "range"
  ]);
  const LANGUAGE_FEATURES = ["for-loops", "if-else"];

  const SIMPLE_ACTIONS = {
    move: { label: "前进", code: "move()", kind: "motion" },
    left: { label: "左转", code: "turn_left()", kind: "motion" },
    right: { label: "右转", code: "turn_right()", kind: "motion" },
    wait: { label: "等一拍", code: "wait()", kind: "wait" },
    finish: { label: "完成送达", code: "finish_mission()", kind: "logic" }
  };

  const BOARD_BODY_ALLOWED = ["move", "left", "right", "finish"];

  const ACTIONS = {
    ...SIMPLE_ACTIONS,
    while_wait: { label: "条件等船", code: "while 条件: wait()", kind: "logic" },
    if_docked: { label: "靠岸才上船", code: "if ferry_docked(): ...", kind: "logic" },
    fixed_wait: { label: "固定等 N 拍", code: "for _ in range(n): wait()", kind: "logic" }
  };

  const WAIT_CONDITIONS = {
    not_docked_guarded: {
      expr: "not ferry_docked() and steps < max_wait",
      label: "not ferry_docked() and steps < max_wait（带上限安全等船）",
      safe: true
    },
    not_docked_break: {
      expr: "not ferry_docked()",
      useBreak: true,
      label: "not ferry_docked() + if steps >= max_wait: break（安全跳出）",
      safe: true
    },
    not_docked_unguarded: {
      expr: "not ferry_docked()",
      label: "not ferry_docked()（无上限保护 · 停运死循环反例）",
      safe: false
    },
    docked_only: {
      expr: "ferry_docked()",
      label: "ferry_docked()（条件写反 · 靠岸才等反例）",
      safe: false
    },
    always: {
      expr: "True",
      label: "True（无条件死等反例）",
      safe: false
    }
  };

  const MAX_WAIT_CHOICES = ["2", "6", "8"];

  const WHILE_BODIES = {
    wait: "wait()",
    sense_only: "ferry_docked()"
  };

  const HIDDEN_SCHEDULES = [
    { key: "tick-0", label: "第 0 拍已靠岸", schedule: [0, 4], expectedWaits: 0, shouldBoard: true },
    { key: "tick-1", label: "第 1 拍靠岸", schedule: [1, 5], expectedWaits: 1, shouldBoard: true },
    { key: "tick-3", label: "第 3 拍靠岸", schedule: [3, 7], expectedWaits: 3, shouldBoard: true },
    { key: "never-arriving", label: "渡船停运（空时刻表）", schedule: [], expectedWaits: null, shouldBoard: false }
  ];

  const E = () => root.CodeQuestEvidence;
  const copy = (value) => (value === undefined ? undefined : JSON.parse(JSON.stringify(value)));

  function isValidMaxWait(value) {
    return MAX_WAIT_CHOICES.includes(String(value || "").trim());
  }

  function isValidFixedCount(value) {
    if (value === "" || value === null || value === undefined) return false;
    const n = Number(value);
    return Number.isInteger(n) && n >= 1 && n <= 6;
  }

  function normalizeAction(value) {
    const raw = String(value || "").trim();
    if (raw === "turn_left") return "left";
    if (raw === "turn_right") return "right";
    if (raw === "finish_mission") return "finish";
    return Object.prototype.hasOwnProperty.call(ACTIONS, raw) ? raw : null;
  }

  function buildHarborGrid({ width, height, roadCoords, waterCoords, rockCoords, start, goal }) {
    const road = new Set((roadCoords || []).map(([x, y]) => `${x},${y}`));
    const water = new Set((waterCoords || []).map(([x, y]) => `${x},${y}`));
    const rock = new Set((rockCoords || []).map(([x, y]) => `${x},${y}`));
    const startKey = `${start.x},${start.y}`;
    const goalKey = `${goal.x},${goal.y}`;
    const rows = [];
    for (let y = 0; y < height; y += 1) {
      let row = "";
      for (let x = 0; x < width; x += 1) {
        const key = `${x},${y}`;
        if (key === startKey) row += "S";
        else if (key === goalKey) row += "R";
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
        heights[key] = hillSet.has(key) ? 2 : 1;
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
      rockCoords: spec.rockCoords || [],
      start: spec.start,
      goal: spec.goalAt
    });
    const terrain = buildHarborTerrain(grid, spec.hills || []);
    const props = [
      ...spec.bridges.map((b) => ({ kind: "plank-bridge", at: copy(b.at), axis: b.axis, variant: "oak" })),
      ...spec.landmarks.map((lm) => ({ ...copy(lm), facing: "E" }))
    ];
    const landmarks = spec.landmarks.map((lm) => ({ kind: lm.kind, at: copy(lm.at), label: lm.label || "" }));
    const worldLabels = [
      { at: copy(spec.start), text: spec.startLabel || "渡口等候位" },
      { at: copy(spec.dock), text: "渡船码头", waypoint: true },
      { at: copy(spec.goalAt), text: "海港面包坊" }
    ];

    return {
      key: spec.key,
      phase: spec.phase,
      variant: spec.variant,
      title: "第 30 课 · 离散时间 · 小镇渡口",
      variantTitle: spec.variantTitle,
      goal: spec.goal,
      grid,
      terrain,
      start: copy(spec.start),
      startDir: spec.startDir,
      dock: copy(spec.dock),
      goalAt: copy(spec.goalAt),
      schedule: spec.schedule.slice(),
      energy: 64,
      limit: spec.limit || LIMIT,
      bridges: copy(spec.bridges),
      landmarks,
      props,
      worldLabels,
      refBoardBody: spec.refBoardBody.slice(),
      hints: spec.hints.slice()
    };
  }

  const SCENARIO_SPECS = {
    guided: makeHarborVariant({
      key: "guided-0",
      phase: "guided",
      variant: 0,
      variantTitle: "引导渡口 · 西湾木栈道渡口（13×9 · 时刻 [3, 7]）",
      goal: "渡船只按公开时刻表 [3, 7] 靠岸。用 while not ferry_docked() and steps < max_wait: 等船靠岸并加上上限保护，确认 ferry_docked() 为 True 后再从码头走去海港面包坊 R！",
      width: 13,
      height: 9,
      roadCoords: [
        [1, 3], [2, 3], [3, 3], [4, 3], [5, 3], [6, 3], [7, 3], [8, 3]
      ],
      waterCoords: [
        [3, 0], [3, 1], [3, 2], [3, 4],
        [4, 4], [5, 4], [6, 4], [7, 4], [8, 4],
        [4, 5], [5, 5], [6, 5], [7, 5], [8, 5],
        [4, 6], [5, 6], [6, 6], [7, 6]
      ],
      start: { x: 5, y: 3 },
      startDir: "E",
      startLabel: "西栈道等候位",
      dock: { x: 6, y: 3 },
      goalAt: { x: 8, y: 3 },
      schedule: [3, 7],
      bridges: [{ at: { x: 3, y: 3 }, axis: "x" }],
      hills: [[0, 1], [5, 1], [11, 1]],
      landmarks: [
        { kind: "windmill", at: { x: 1, y: 1 }, spinOnComplete: true, label: "西湾风车" },
        { kind: "house-blue", at: { x: 1, y: 2 }, label: "栈道驿站" },
        { kind: "bakery", at: { x: 8, y: 2 }, label: "海港面包坊" },
        { kind: "house", at: { x: 10, y: 2 }, label: "船长小屋" },
        { kind: "stall", at: { x: 10, y: 4 }, label: "渔市货摊" },
        { kind: "crates", at: { x: 2, y: 4 } },
        { kind: "crates", at: { x: 9, y: 3 } },
        { kind: "pines", at: { x: 0, y: 1 } },
        { kind: "pines", at: { x: 5, y: 1 } },
        { kind: "pines", at: { x: 11, y: 1 } },
        { kind: "pines", at: { x: 1, y: 7 } },
        { kind: "pines", at: { x: 10, y: 6 } }
      ],
      refBoardBody: ["move", "move", "move", "finish"],
      hints: [
        "条件读取 ferry_docked() 不会推进拍数；必须把 wait() 放进 while 循环，每次等待 1 拍后重新检查渡船是否靠岸。",
        "如果只写固定 3 次 wait() 或不加 max_wait 上限，分别会在「第 0 / 1 拍靠岸」或「渡船停运 []」隐藏测试中失败。",
        "推荐组合：条件选 not ferry_docked() and steps < max_wait，上限选 6 拍，动作选 wait()；程序放「条件等船」+「靠岸才上船（内含 前进×3 → 完成送达）」。"
      ]
    }),
    challenges: [
      makeHarborVariant({
        key: "challenge-0",
        phase: "challenge",
        variant: 0,
        variantTitle: "独立迁移 1 · 北堤转角渡口（13×9 · 时刻 [4, 8]）",
        goal: "换到北堤渡口：时刻表变为 [4, 8]，且上船后需左转朝东前往海港面包坊 R。沿用安全的有上限等船循环，同时通过第 0 / 1 / 3 拍与停运验证！",
        width: 13,
        height: 9,
        roadCoords: [
          [2, 1], [3, 1], [4, 1], [5, 1], [5, 2], [5, 3], [6, 3], [7, 3], [8, 3]
        ],
        waterCoords: [
          [4, 0], [4, 2],
          [4, 4], [5, 4], [6, 4], [7, 4], [8, 4],
          [4, 5], [5, 5], [6, 5], [7, 5], [8, 5],
          [4, 6], [5, 6], [6, 6]
        ],
        start: { x: 5, y: 2 },
        startDir: "S",
        startLabel: "北堤等候位",
        dock: { x: 5, y: 3 },
        goalAt: { x: 8, y: 3 },
        schedule: [4, 8],
        bridges: [{ at: { x: 4, y: 1 }, axis: "x" }],
        hills: [[0, 1], [7, 1], [11, 1]],
        landmarks: [
          { kind: "windmill", at: { x: 1, y: 2 }, spinOnComplete: true, label: "北堤风车" },
          { kind: "house", at: { x: 2, y: 5 }, label: "渔村木屋" },
          { kind: "bakery", at: { x: 8, y: 2 }, label: "海港面包坊" },
          { kind: "house-blue", at: { x: 10, y: 2 }, label: "港务蓝屋" },
          { kind: "stall", at: { x: 10, y: 5 }, label: "码头市集" },
          { kind: "crates", at: { x: 2, y: 3 } },
          { kind: "crates", at: { x: 9, y: 3 } },
          { kind: "pines", at: { x: 0, y: 1 } },
          { kind: "pines", at: { x: 7, y: 1 } },
          { kind: "pines", at: { x: 11, y: 1 } },
          { kind: "pines", at: { x: 1, y: 7 } },
          { kind: "pines", at: { x: 11, y: 7 } }
        ],
        refBoardBody: ["move", "left", "move", "move", "move", "finish"],
        hints: [
          "Nova 在 (5,2) 朝南面对码头 (5,3)；等渡船靠岸后走 1 步上船，再左转朝东走 3 步到海港面包坊 (8,3)。",
          "这次时刻表是 [4, 8]，但同一套程序也要兼容第 0、1、3 拍及停运 []；千万不要写死等待拍数。",
          "选 not ferry_docked() and steps < max_wait（上限 6 拍、动作 wait()），再在「靠岸才上船」里放入 前进 → 左转 → 前进×3 → 完成送达。"
        ]
      }),
      makeHarborVariant({
        key: "challenge-1",
        phase: "challenge",
        variant: 1,
        variantTitle: "独立迁移 2 · 东岬西渡长桥（14×9 · 时刻 [2, 6]）",
        goal: "东岬渡口在时刻 [2, 6] 靠岸，Nova 从东岸朝西登船后沿西堤直行 3 步抵达面包坊 R。用同一套安全离散等待机制完成跨岸送达！",
        width: 14,
        height: 9,
        roadCoords: [
          [4, 2], [5, 2], [6, 2], [7, 2], [8, 2], [9, 2], [10, 2], [11, 2]
        ],
        waterCoords: [
          [10, 0], [10, 1], [10, 3], [10, 4],
          [5, 3], [6, 3], [7, 3], [8, 3], [9, 3],
          [5, 4], [6, 4], [7, 4], [8, 4], [9, 4],
          [6, 5], [7, 5], [8, 5], [9, 5]
        ],
        start: { x: 8, y: 2 },
        startDir: "W",
        startLabel: "东岬等候位",
        dock: { x: 7, y: 2 },
        goalAt: { x: 4, y: 2 },
        schedule: [2, 6],
        bridges: [{ at: { x: 10, y: 2 }, axis: "x" }],
        hills: [[0, 1], [6, 0], [11, 7]],
        landmarks: [
          { kind: "windmill", at: { x: 2, y: 1 }, spinOnComplete: true, label: "西崖风车" },
          { kind: "bakery", at: { x: 4, y: 1 }, label: "海港面包坊" },
          { kind: "house", at: { x: 2, y: 4 }, label: "海岸木屋" },
          { kind: "house-blue", at: { x: 12, y: 1 }, label: "东岬驿站" },
          { kind: "stall", at: { x: 12, y: 5 }, label: "东岸早市" },
          { kind: "crates", at: { x: 3, y: 3 } },
          { kind: "crates", at: { x: 11, y: 4 } },
          { kind: "pines", at: { x: 0, y: 1 } },
          { kind: "pines", at: { x: 6, y: 0 } },
          { kind: "pines", at: { x: 1, y: 6 } },
          { kind: "pines", at: { x: 5, y: 7 } },
          { kind: "pines", at: { x: 11, y: 7 } }
        ],
        refBoardBody: ["move", "move", "move", "move", "finish"],
        hints: [
          "起点在 (8,2) 朝西，码头在 (7,2)，海港面包坊 R 在 (4,2)，上船后一共要朝西走 4 步。",
          "渡船在第 2 拍靠岸，但隐藏测试仍会测第 0 / 1 / 3 拍以及空时刻表 []，必须同时保留上限保护与上船前 if ferry_docked() 检查。",
          "「条件等船（安全上限 6）」接「靠岸才上船（前进×4 → 完成送达）」。"
        ]
      }),
      makeHarborVariant({
        key: "challenge-2",
        phase: "challenge",
        variant: 2,
        variantTitle: "独立迁移 3 · 南湾纵桥右拐渡口（14×10 · 时刻 [3, 8]）",
        goal: "南湾纵桥后的渡口在时刻 [3, 8] 靠岸！从南向码头登船后右转朝西穿过长堤到达海港面包坊 R，并确保停运 [] 时安全停在岸边。",
        width: 14,
        height: 10,
        roadCoords: [
          [9, 1], [9, 2], [9, 3], [9, 4], [9, 5], [8, 5], [7, 5], [6, 5]
        ],
        waterCoords: [
          [8, 2], [10, 2],
          [6, 6], [7, 6], [8, 6], [9, 6], [10, 6], [11, 6],
          [6, 7], [7, 7], [8, 7], [9, 7], [10, 7], [11, 7],
          [7, 8], [8, 8], [9, 8], [10, 8], [11, 8]
        ],
        start: { x: 9, y: 4 },
        startDir: "S",
        startLabel: "南湾等候位",
        dock: { x: 9, y: 5 },
        goalAt: { x: 6, y: 5 },
        schedule: [3, 8],
        bridges: [{ at: { x: 9, y: 2 }, axis: "z" }],
        hills: [[0, 1], [5, 1], [12, 1]],
        landmarks: [
          { kind: "windmill", at: { x: 2, y: 2 }, spinOnComplete: true, label: "南湾风车" },
          { kind: "house", at: { x: 2, y: 5 }, label: "港口民居" },
          { kind: "bakery", at: { x: 6, y: 4 }, label: "海港面包坊" },
          { kind: "house-blue", at: { x: 11, y: 2 }, label: "灯塔值班屋" },
          { kind: "stall", at: { x: 12, y: 5 }, label: "鲜鱼摊" },
          { kind: "crates", at: { x: 4, y: 4 } },
          { kind: "crates", at: { x: 11, y: 4 } },
          { kind: "pines", at: { x: 0, y: 1 } },
          { kind: "pines", at: { x: 5, y: 1 } },
          { kind: "pines", at: { x: 12, y: 1 } },
          { kind: "pines", at: { x: 1, y: 8 } },
          { kind: "pines", at: { x: 12, y: 8 } }
        ],
        refBoardBody: ["move", "right", "move", "move", "move", "finish"],
        hints: [
          "Nova 在 (9,4) 朝南面对码头 (9,5)，上船后右转朝西走 3 步到达海港面包坊 (6,5)。",
          "检查你是否在等船后使用了 if ferry_docked(): 保护上船动作——如果没有，船停运时 Nova 会直接踩空进水。",
          "「条件等船（安全上限 6、动作 wait()）」+「靠岸才上船（前进 → 右转 → 前进×3 → 完成送达）」。"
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

  function sanitizeBodyList(rawList) {
    const out = [];
    for (const act of Array.isArray(rawList) ? rawList.slice(0, MAX_BOARD_BODY) : []) {
      const norm = normalizeAction(act);
      if (norm && BOARD_BODY_ALLOWED.includes(norm)) {
        out.push(norm);
      }
    }
    return out;
  }

  // Strictly 1 declared parameter: draft(p).length === 1.
  function draft(p) {
    p.townDrafts = p.townDrafts && typeof p.townDrafts === "object" ? p.townDrafts : {};
    const taskKey = taskKeyFromProgress(p);
    if (!p.townDrafts[taskKey] || typeof p.townDrafts[taskKey] !== "object") {
      p.townDrafts[taskKey] = {
        commands: [],
        selected: null,
        nextId: 1,
        undo: null,
        fields: {
          waitCondition: "",
          maxWait: "",
          whileBody: "",
          fixedWaitCount: ""
        }
      };
    }
    const d = p.townDrafts[taskKey];
    const cleanCommands = [];
    let nextId = 1;
    for (const item of Array.isArray(d.commands) ? d.commands.slice(0, LIMIT) : []) {
      const action = normalizeAction(item?.action);
      if (!action) continue;
      const rawId = Number(item?.id);
      const id = Number.isInteger(rawId) && rawId > 0 ? rawId : nextId;
      if (action === "if_docked") {
        cleanCommands.push({ id, action: "if_docked", body: sanitizeBodyList(item?.body) });
      } else {
        cleanCommands.push({ id, action });
      }
      nextId = Math.max(nextId, id + 1);
    }
    d.commands = cleanCommands;
    d.nextId = Math.max(Number(d.nextId) || 1, nextId);
    if (!d.commands.some((c) => c.id === d.selected)) d.selected = null;
    if (d.undo !== null && typeof d.undo !== "object") d.undo = null;
    const rawFields = d.fields || {};
    d.fields = {
      waitCondition: Object.prototype.hasOwnProperty.call(WAIT_CONDITIONS, rawFields.waitCondition)
        ? rawFields.waitCondition
        : "",
      maxWait: isValidMaxWait(rawFields.maxWait) ? String(rawFields.maxWait).trim() : "",
      whileBody: Object.prototype.hasOwnProperty.call(WHILE_BODIES, rawFields.whileBody)
        ? rawFields.whileBody
        : "",
      fixedWaitCount: isValidFixedCount(rawFields.fixedWaitCount) ? Number(rawFields.fixedWaitCount) : ""
    };
    return d;
  }

  function archiveRevisionIfNeeded(p) {
    if (p.contentRevision === revision) return;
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
          townDrafts: copy(p.townDrafts || {}),
          progressiveDrafts: copy(p.progressiveDrafts || {})
        }
      };
    }
    p.contentRevision = revision;
    p.phase = "guided";
    p.variant = 0;
    p.collaborationDrafts = {};
    p.systemDrafts = {};
    p.townDrafts = {};
    p.progressiveDrafts = {};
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
    p.attempts = (p.attempts || []).filter((a) => a.contentRevision === revision);

    const s = scenario(p.phase, p.variant);
    const override = options?.limitOverride ?? base?.limitOverride;
    const limit = Number.isInteger(override) && override > 0 ? override : s.limit;
    const challenge = p.phase === "challenge";

    const m = {
      ...base,
      lessonNo: LESSON_NO,
      contentRevision: revision,
      lessonMode: "v22-town-ferry-time",
      title: s.title,
      grid: s.grid.slice(),
      startOverride: copy(s.start),
      startDir: s.startDir,
      targetPositions: [],
      required: 0,
      limit,
      energy: s.energy,
      terrain: copy(s.terrain),
      town: {
        version: "2.2",
        diorama: false,
        ferry: {
          dock: copy(s.dock),
          schedule: s.schedule.slice()
        }
      },
      worldProps: copy(s.props),
      worldLabels: copy(s.worldLabels),
      allowed: Object.keys(ACTIONS),
      solution: [],
      solutionFn: [],
      routeChoices: [],
      pythonStudio: null,
      functionEnabled: false,
      townVariantTitle: s.variantTitle,
      semanticConstraints: {
        capability: "discrete-time-ferry",
        sensor: "ferry_docked",
        dock: copy(s.dock),
        goalAt: copy(s.goalAt),
        schedule: s.schedule.slice(),
        verificationSchedules: HIDDEN_SCHEDULES.map((fx) => fx.schedule.slice()),
        limit
      },
      townLessonMeta: {
        title: s.title,
        variantTitle: s.variantTitle,
        start: copy(s.start),
        startDir: s.startDir,
        dock: copy(s.dock),
        goalAt: copy(s.goalAt),
        schedule: s.schedule.slice(),
        bridges: copy(s.bridges),
        landmarks: copy(s.landmarks),
        refBoardBody: s.refBoardBody.slice()
      },
      faultDescriptor: null,
      early: {
        v18: true,
        independent: challenge,
        repairing: false,
        requiresUpload: false,
        key: `${revision}-${p.phase}-${p.variant}`,
        title: s.title,
        goal: s.goal,
        rule: "ferry_docked() 读取当前拍渡船是否靠岸且不推进时间；wait() 推进 1 拍并更新时刻表。安全等待必须带 max_wait 上限，且上船前再次确认 ferry_docked()。",
        mainStarter: [],
        functionStarter: [],
        faulty: [],
        phaseLabels: ["渡口条件等船", "异岸渡口迁移"],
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
    p.mastered = E().stateGate(p, revision).mastered;
    return m;
  }

  function program(m, d, preview = false) {
    const commands = Array.isArray(d?.commands) ? d.commands : [];
    const limit = Number.isInteger(m?.limit) && m.limit > 0 ? m.limit : LIMIT;
    if (!preview && !commands.length) {
      throw new Error("请先从左侧“选择指令”加入等船和上船指令卡。");
    }
    if (!preview && commands.length > limit) {
      throw new Error(`最多放 ${limit} 张指令卡。`);
    }

    const fields = d?.fields || {};
    const usesWhile = commands.some((c) => c.action === "while_wait");
    const usesFixed = commands.some((c) => c.action === "fixed_wait");
    const condSpec = WAIT_CONDITIONS[fields.waitCondition] || null;
    const needsMaxWait = Boolean(condSpec && (fields.waitCondition === "not_docked_guarded" || fields.waitCondition === "not_docked_break"));

    if (!preview && usesWhile && !condSpec) {
      throw new Error("请先在上方选择 while 等船循环条件（如 not ferry_docked() and steps < max_wait）。");
    }
    if (!preview && usesWhile && needsMaxWait && !isValidMaxWait(fields.maxWait)) {
      throw new Error("请先在上方选择最大等待拍数 max_wait（如 6 拍）。");
    }
    if (!preview && usesWhile && !WHILE_BODIES[fields.whileBody]) {
      throw new Error("请先在上方选择等船循环体里的动作（如 wait()）。");
    }
    if (!preview && usesFixed && !isValidFixedCount(fields.fixedWaitCount)) {
      throw new Error("请先在上方选择“固定等待次数”（1–6）。");
    }

    const bodyCode = WHILE_BODIES[fields.whileBody] || "?";
    const maxWaitText = isValidMaxWait(fields.maxWait) ? String(fields.maxWait) : "?";
    const fixedText = isValidFixedCount(fields.fixedWaitCount) ? String(fields.fixedWaitCount) : "?";

    const lines = [];
    const steps = [];

    commands.forEach((cmd, index) => {
      const startLine = lines.length + 1;
      let blockLines;
      let label;

      if (cmd.action === "while_wait") {
        if (fields.waitCondition === "not_docked_guarded") {
          blockLines = [
            "steps = 0",
            `max_wait = ${maxWaitText}`,
            "while not ferry_docked() and steps < max_wait:",
            `    ${bodyCode}`,
            "    steps = steps + 1"
          ];
          label = `安全等船 while（上限 ${maxWaitText} 拍）`;
        } else if (fields.waitCondition === "not_docked_break") {
          blockLines = [
            "steps = 0",
            `max_wait = ${maxWaitText}`,
            "while not ferry_docked():",
            "    if steps >= max_wait:",
            "        break",
            `    ${bodyCode}`,
            "    steps = steps + 1"
          ];
          label = `安全跳出等船 while（上限 ${maxWaitText} 拍）`;
        } else if (condSpec) {
          blockLines = [
            `while ${condSpec.expr}:`,
            `    ${bodyCode}`
          ];
          label = `条件循环 while ${condSpec.expr}`;
        } else {
          blockLines = [
            "while ?:",
            `    ${bodyCode}`
          ];
          label = "条件等船 while ?";
        }
      } else if (cmd.action === "if_docked") {
        const body = sanitizeBodyList(cmd.body);
        if (!preview && body.length === 0) {
          throw new Error("请先在「靠岸才上船」卡片内添加上船并前往海港面包坊的动作。");
        }
        blockLines = ["if ferry_docked():"];
        if (body.length === 0) {
          blockLines.push("    # 请添加前进、转向与完成送达");
        } else {
          for (const act of body) {
            blockLines.push(`    ${SIMPLE_ACTIONS[act].code}`);
          }
        }
        label = "确认靠岸后上船 if ferry_docked()";
      } else if (cmd.action === "fixed_wait") {
        blockLines = [
          `for _ in range(${fixedText}):`,
          "    wait()"
        ];
        label = `固定等待 ${fixedText} 拍`;
      } else {
        const info = SIMPLE_ACTIONS[cmd.action];
        if (!info) {
          throw new Error(`第 ${index + 1} 条指令无法识别。`);
        }
        blockLines = [info.code];
        label = info.label;
      }

      for (const line of blockLines) lines.push(line);
      steps.push({
        id: `command-${cmd.id}`,
        commandId: cmd.id,
        index,
        kind: cmd.action,
        label,
        body: cmd.action === "if_docked" ? sanitizeBodyList(cmd.body) : undefined,
        code: blockLines.join("\n"),
        line: startLine,
        endLine: lines.length
      });
    });

    return { source: lines.join("\n"), steps };
  }

  function source(m, d, preview = false) {
    return program(m, d, preview).source;
  }

  function applyFerryDockCheck(m, townSpec, runResult) {
    const dock = townSpec?.ferry?.dock || m.townLessonMeta?.dock || null;
    const schedule = Array.isArray(townSpec?.ferry?.schedule) ? townSpec.ferry.schedule : [];
    const events = copy(runResult.events || []);

    if (!dock || runResult.error) {
      return {
        events,
        finalState: runResult.finalState || {},
        error: runResult.error || null,
        failureCode: runResult.failureCode || null,
        durationMs: runResult.durationMs || 0
      };
    }

    const badStepIdx = events.findIndex((ev) => {
      if (ev.type !== "move") return false;
      const sx = Number(ev.state?.x);
      const sy = Number(ev.state?.y);
      if (sx !== Number(dock.x) || sy !== Number(dock.y)) return false;
      const boardTick = Math.max(0, Number(ev.state?.ticks || 0) - 1);
      return !schedule.includes(boardTick);
    });

    if (badStepIdx < 0) {
      return {
        events,
        finalState: runResult.finalState || {},
        error: null,
        failureCode: null,
        durationMs: runResult.durationMs || 0
      };
    }

    const truncated = events.slice(0, badStepIdx + 1);
    const badEv = truncated[badStepIdx];
    const prevState = badStepIdx > 0
      ? truncated[badStepIdx - 1].state
      : {
          x: m.startOverride.x,
          y: m.startOverride.y,
          direction: ["N", "E", "S", "W"].indexOf(m.startDir || "E"),
          directionName: m.startDir || "E",
          energy: m.energy,
          ticks: 0,
          town: root.CodeQuestTownRules.initialState(townSpec)
        };
    const boardTick = Math.max(0, Number(badEv.state?.ticks || 1) - 1);
    const msg = `第 ${badEv.line || 1} 行 move()：第 ${boardTick} 拍渡船未靠岸（ferry_docked() 为 False），不能直接踩上空码头！`;

    badEv.type = "collision-fail";
    badEv.failure = "ferry-not-docked";
    badEv.failureKind = "ferry-not-docked";
    badEv.message = msg;
    badEv.state = {
      ...copy(prevState),
      ticks: Number(prevState.ticks || 0),
      town: {
        ...(copy(prevState.town) || {}),
        lastFailure: {
          action: "move",
          code: "ferry-not-docked",
          at: copy(dock),
          tick: boardTick
        }
      }
    };
    if (badEv.transition) {
      badEv.transition = {
        ...badEv.transition,
        to: {
          x: prevState.x,
          y: prevState.y,
          height: badEv.transition.to?.height || 0,
          direction: prevState.directionName || badEv.transition.from?.direction || m.startDir
        },
        trigger: "collision-fail"
      };
    }

    return {
      events: truncated,
      finalState: copy(badEv.state),
      error: `${msg}（ferry-not-docked）`,
      failureCode: "ferry-not-docked",
      durationMs: runResult.durationMs || 0
    };
  }

  async function runScenarioWithSkulpt(m, townSpec, code, Sk) {
    const runtime = root.CodeQuestPythonRuntime.create({
      Sk,
      initialEnergy: m.energy,
      apiCallLimit: 120,
      allowedFunctions: ALLOWED_FUNCTIONS,
      languageFeatures: LANGUAGE_FEATURES,
      town: townSpec,
      world: {
        grid: m.grid,
        start: copy(m.startOverride),
        startDir: m.startDir,
        required: m.required,
        targetPositions: m.targetPositions,
        terrain: copy(m.terrain)
      }
    });

    const startedAt = typeof performance !== "undefined" && typeof performance.now === "function"
      ? performance.now()
      : Date.now();
    let rawRun;
    try {
      const result = await runtime.compile(code);
      rawRun = {
        events: result.events || [],
        finalState: result.finalState || {},
        error: null,
        failureCode: null
      };
    } catch (error) {
      const friendly = root.CodeQuestPythonRuntime.friendlyErrorMessage(error);
      const isTimeout = /循环已经执行太多次|循环运行时间过长|TimeLimit|exec limit/i.test(friendly);
      rawRun = {
        events: error.partialEvents || [],
        finalState: error.partialState || {},
        error: friendly,
        failureCode: isTimeout ? "infinite-loop" : "runtime"
      };
    }
    const endedAt = typeof performance !== "undefined" && typeof performance.now === "function"
      ? performance.now()
      : Date.now();
    rawRun.durationMs = Math.max(0, Number((endedAt - startedAt).toFixed(2)));

    return applyFerryDockCheck(m, townSpec, rawRun);
  }

  function summarizeFerryExecution(m, townSpec, runResult, expectedSpec = null) {
    const events = runResult.events || [];
    const finalState = runResult.finalState || {};
    const schedule = Array.isArray(townSpec?.ferry?.schedule) ? townSpec.ferry.schedule : [];
    const dock = townSpec?.ferry?.dock || m.townLessonMeta?.dock || { x: 0, y: 0 };
    const goalAt = m.townLessonMeta?.goalAt || resolveScenarioForMission(m).goalAt;
    const startAt = m.startOverride || { x: 0, y: 0 };

    const waitEvents = events.filter((e) => e.type === "wait");
    const ferryChecks = events.filter((e) => e.type === "town-ferry_docked");
    const dockMove = events.find((e) => (
      e.type === "move"
      && Number(e.state?.x) === Number(dock.x)
      && Number(e.state?.y) === Number(dock.y)
    )) || null;
    const boardTick = dockMove ? Math.max(0, Number(dockMove.state?.ticks || 0) - 1) : null;
    const boardedWhileDocked = Boolean(dockMove && schedule.includes(boardTick));
    const reachedGoal = Boolean(
      !runResult.error
      && Number(finalState.x) === Number(goalAt.x)
      && Number(finalState.y) === Number(goalAt.y)
    );
    const finishedMission = Boolean(!runResult.error && finalState.dataComplete === true);
    const ferryNotDocked = Boolean(
      runResult.failureCode === "ferry-not-docked"
      || finalState.town?.lastFailure?.code === "ferry-not-docked"
      || events.some((e) => e.failure === "ferry-not-docked" || e.failureKind === "ferry-not-docked")
    );
    const infiniteLoop = Boolean(
      runResult.failureCode === "infinite-loop"
      || (runResult.error && /循环已经执行太多次|循环运行时间过长|TimeLimit|exec limit/i.test(runResult.error))
    );

    const firstDockTick = schedule.length ? Number(schedule[0]) : null;
    const shouldBoard = expectedSpec ? Boolean(expectedSpec.shouldBoard) : Boolean(schedule.length > 0);
    const expectedWaits = expectedSpec ? expectedSpec.expectedWaits : firstDockTick;

    let errorCode = null;
    if (ferryNotDocked) errorCode = "ferry-not-docked";
    else if (infiniteLoop) errorCode = "infinite-loop";
    else if (runResult.error) errorCode = runResult.failureCode || "runtime";
    else if (shouldBoard && !boardedWhileDocked) errorCode = "missed-ferry";
    else if (shouldBoard && !reachedGoal) errorCode = "not-at-bakery";
    else if (shouldBoard && !finishedMission) errorCode = "missing-finish";
    else if (shouldBoard && expectedWaits !== null && waitEvents.length !== expectedWaits) errorCode = "wrong-wait-count";
    else if (!shouldBoard && (dockMove || reachedGoal || finishedMission || Number(finalState.x) !== Number(startAt.x) || Number(finalState.y) !== Number(startAt.y))) {
      errorCode = "boarded-when-empty";
    } else if (!shouldBoard && (waitEvents.length < 1 || ferryChecks.length < 1)) {
      errorCode = "skipped-wait";
    }

    const passed = shouldBoard
      ? Boolean(
          !runResult.error
          && !ferryNotDocked
          && boardedWhileDocked
          && reachedGoal
          && finishedMission
          && ferryChecks.length >= 1
          && (expectedWaits === null || waitEvents.length === expectedWaits)
        )
      : Boolean(
          !runResult.error
          && !infiniteLoop
          && !ferryNotDocked
          && !dockMove
          && !reachedGoal
          && !finishedMission
          && waitEvents.length >= 1
          && ferryChecks.length >= 1
          && Number(finalState.x) === Number(startAt.x)
          && Number(finalState.y) === Number(startAt.y)
        );

    return {
      schedule: schedule.slice(),
      shouldBoard,
      expectedWaits,
      actualWaits: waitEvents.length,
      ferryChecks: ferryChecks.length,
      boardTick,
      boardedWhileDocked,
      reachedGoal,
      finishedMission,
      ferryNotDocked,
      infiniteLoop,
      durationMs: runResult.durationMs || 0,
      errorCode,
      error: runResult.error || null,
      passed
    };
  }

  // Strictly 2 declared parameters: compile(m, d, Sk = root.Sk).length === 2.
  async function compile(m, d, Sk = root.Sk) {
    const description = program(m, d, false);
    const code = description.source;

    const primaryRun = await runScenarioWithSkulpt(m, m.town, code, Sk);
    const mappedEvents = primaryRun.events.map((event) => {
      const step = description.steps.find((s) => event.line >= s.line && event.line <= s.endLine);
      return {
        ...event,
        programStep: step?.id || null,
        stepLabel: step?.label || "渡口调度"
      };
    });

    const primaryDock = m.town?.ferry?.dock || m.townLessonMeta?.dock || { x: 0, y: 0 };
    const fixtureResults = [];
    for (const fx of HIDDEN_SCHEDULES) {
      const fxTown = {
        version: m.town?.version || "2.2",
        diorama: false,
        ferry: {
          dock: copy(primaryDock),
          schedule: fx.schedule.slice()
        }
      };
      const fxRun = await runScenarioWithSkulpt(m, fxTown, code, Sk);
      const summary = summarizeFerryExecution(m, fxTown, fxRun, fx);
      fixtureResults.push({
        key: fx.key,
        label: fx.label,
        ...summary
      });
    }

    return {
      source: code,
      events: mappedEvents,
      finalState: primaryRun.finalState,
      error: primaryRun.error,
      failureCode: primaryRun.failureCode,
      durationMs: primaryRun.durationMs,
      fixtureResults
    };
  }

  function compactTown(t) {
    if (!t) return null;
    return {
      ferry: t.ferry
        ? {
            dock: t.ferry.dock ? { x: t.ferry.dock.x, y: t.ferry.dock.y } : null,
            schedule: Array.isArray(t.ferry.schedule) ? t.ferry.schedule.slice() : [],
            docked: Boolean(t.ferry.docked)
          }
        : null,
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
      town: compactTown(s.town)
    };
  }

  function assess(m, d, execution, assisted = false) {
    const rawEvents = execution?.events || [];
    const events = rawEvents.map((event) => ({
      ...event,
      state: compactState(event.state)
    }));
    const primarySummary = summarizeFerryExecution(m, m.town, {
      events: rawEvents,
      finalState: execution?.finalState || {},
      error: execution?.error || null,
      failureCode: execution?.failureCode || null,
      durationMs: execution?.durationMs || 0
    });

    const fixtureResults = Array.isArray(execution?.fixtureResults)
      ? copy(execution.fixtureResults)
      : [];
    const requiredKeys = HIDDEN_SCHEDULES.map((fx) => fx.key);
    const fixturesComplete = requiredKeys.every((key) => fixtureResults.some((item) => item.key === key));
    const fixturesOk = Boolean(
      fixturesComplete
      && fixtureResults.every((item) => item.passed === true)
    );

    const worldSuccess = Boolean(
      !execution?.error
      && !primarySummary.ferryNotDocked
      && primarySummary.boardedWhileDocked
      && primarySummary.reachedGoal
      && primarySummary.finishedMission
    );

    const commands = Array.isArray(d?.commands) ? d.commands : [];
    const usesWhile = commands.some((c) => c.action === "while_wait");
    const usesFixed = commands.some((c) => c.action === "fixed_wait");
    const usesIfDocked = commands.some((c) => c.action === "if_docked");
    const rangeEvents = rawEvents.filter((e) => e.type === "range-input");
    const ferryChecks = rawEvents.filter((e) => e.type === "town-ferry_docked");
    const dockMoveIdx = rawEvents.findIndex((e) => (
      e.type === "move"
      && Number(e.state?.x) === Number(m.town?.ferry?.dock?.x)
      && Number(e.state?.y) === Number(m.town?.ferry?.dock?.y)
    ));
    const lastCheckBeforeBoard = dockMoveIdx > 0
      ? [...rawEvents.slice(0, dockMoveIdx)].reverse().find((e) => e.type === "town-ferry_docked")
      : null;
    const condSpec = WAIT_CONDITIONS[d?.fields?.waitCondition] || null;
    const safeGuard = Boolean(
      condSpec?.safe
      && isValidMaxWait(d?.fields?.maxWait)
      && d?.fields?.whileBody === "wait"
    );

    const discreteTimeEvidence = Boolean(
      usesWhile
      && !usesFixed
      && usesIfDocked
      && safeGuard
      && rangeEvents.length === 0
      && ferryChecks.length >= (primarySummary.expectedWaits ?? 0) + 1
      && ferryChecks[0]?.value === false
      && lastCheckBeforeBoard?.value === true
      && primarySummary.boardTick === primarySummary.expectedWaits
    );

    const conceptSuccess = Boolean(worldSuccess && fixturesOk && discreteTimeEvidence);

    const neverFx = fixtureResults.find((f) => f.key === "never-arriving") || null;
    const timingFxs = fixtureResults.filter((f) => f.key !== "never-arriving");
    let errorCode = "";
    let failure = "";

    if (primarySummary.ferryNotDocked) {
      errorCode = "ferry-not-docked";
      failure = execution?.error || "渡船还没有靠岸（ferry_docked() 为 False），Nova 不能直接踩上空码头！";
    } else if (primarySummary.infiniteLoop) {
      errorCode = "infinite-loop";
      failure = execution?.error || "等船循环陷入死循环，运行已被安全拦截。";
    } else if (execution?.error) {
      errorCode = primarySummary.errorCode || "runtime";
      failure = execution.error;
    } else if (!worldSuccess) {
      if (!primarySummary.boardedWhileDocked) {
        errorCode = "missed-ferry";
        failure = "等待结束后渡船尚未靠岸（或已错过靠岸拍），请用 while 条件循环每拍重查 ferry_docked() 并保证 max_wait 足够。";
      } else if (!primarySummary.reachedGoal) {
        errorCode = "not-at-bakery";
        failure = "已经上船但还没走到海港面包坊 R！请核对「靠岸才上船」里的转向和步数。";
      } else {
        errorCode = "missing-finish";
        failure = "已经抵达海港面包坊 R，请在「靠岸才上船」末尾加入「完成送达 finish_mission()」。";
      }
    } else if (!fixturesOk) {
      if (neverFx && !neverFx.passed) {
        if (neverFx.infiniteLoop) {
          errorCode = "infinite-loop";
          failure = "当前时刻表靠岸了，但隐藏测试「渡船停运（时刻表 []）」时，没有 max_wait 上限保护的 while 循环陷入了死循环！请改用带 steps < max_wait 的安全条件。";
        } else if (neverFx.ferryNotDocked || neverFx.errorCode === "boarded-when-empty") {
          errorCode = "ferry-not-docked";
          failure = "等待到达 max_wait 停下后，上船前没有用 if ferry_docked(): 再次确认！渡船停运时 Nova 仍直接踩进了空码头。";
        } else {
          errorCode = neverFx.errorCode || "never-arriving-failed";
          failure = "隐藏测试「渡船停运（时刻表 []）」尚未安全通过，请检查 max_wait 上限与 if ferry_docked(): 保护。";
        }
      } else {
        errorCode = timingFxs.find((f) => !f.passed)?.errorCode || "schedule-mismatch";
        const detail = timingFxs
          .filter((f) => !f.passed)
          .map((f) => `${f.label}(${f.errorCode || "失败"})`)
          .join("、");
        failure = `眼前时刻表凑巧搭上了渡船，但隐藏时刻表验证未通过（${detail}）。不能写死等待次数！`;
      }
    } else if (!discreteTimeEvidence) {
      errorCode = "missing-discrete-evidence";
      failure = "请使用带 max_wait 上限的 while not ferry_docked() 逐拍检查并配合 if ferry_docked(): 安全上船。";
    }

    const model = {
      commands: commands.map((c) => (c.action === "if_docked"
        ? { id: c.id, action: c.action, body: sanitizeBodyList(c.body) }
        : { id: c.id, action: c.action })),
      fields: copy(d?.fields || {})
    };
    const ruleSignature = conceptSuccess
      ? { capability: "discrete-time-ferry", sensor: "ferry_docked", guarded: true }
      : {
          waitCondition: model.fields.waitCondition || "",
          maxWait: model.fields.maxWait || "",
          whileBody: model.fields.whileBody || "",
          fixedWaitCount: model.fields.fixedWaitCount || "",
          usesWhile,
          usesIfDocked,
          hasRange: rangeEvents.length > 0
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
      worldSuccess: Boolean(worldSuccess),
      conceptSuccess: Boolean(conceptSuccess),
      success: Boolean(worldSuccess && conceptSuccess),
      errorCode,
      failure,
      source: execution?.source || "",
      events: copy(events),
      fixtureResults,
      fixturesOk,
      programModel: model,
      programVersion: E().canonical(model),
      ruleVersion: E().canonical(ruleSignature),
      practiceOnly: false,
      trace: [],
      town: {
        schedule: (m.town?.ferry?.schedule || []).slice(),
        expectedWaits: primarySummary.expectedWaits,
        actualWaits: primarySummary.actualWaits,
        boardTick: primarySummary.boardTick,
        ferryChecks: primarySummary.ferryChecks,
        ferryNotDocked: primarySummary.ferryNotDocked,
        fixturesOk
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
      fields: copy(d.fields),
      selected: d.selected,
      nextId: d.nextId
    };
  }

  function edit(m, p, { action, field, value, limitOverride } = {}) {
    const d = draft(p);
    const limit = Number.isInteger(limitOverride) && limitOverride > 0
      ? limitOverride
      : (Number.isInteger(m?.limit) && m.limit > 0 ? m.limit : LIMIT);

    if (field) {
      remember(d);
      if (field === "waitCondition") {
        d.fields.waitCondition = Object.prototype.hasOwnProperty.call(WAIT_CONDITIONS, value) ? value : "";
      } else if (field === "maxWait") {
        d.fields.maxWait = isValidMaxWait(value) ? String(value).trim() : "";
      } else if (field === "whileBody") {
        d.fields.whileBody = Object.prototype.hasOwnProperty.call(WHILE_BODIES, value) ? value : "";
      } else if (field === "fixedWaitCount") {
        d.fields.fixedWaitCount = isValidFixedCount(value) ? Number(value) : "";
      }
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
        Object.assign(d, d.undo);
        d.undo = null;
      } else {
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

    if (action === "board-body-add") {
      const [idStr, actRaw] = String(value || "").split(":");
      const cmd = d.commands.find((c) => c.id === Number(idStr) && c.action === "if_docked");
      const act = normalizeAction(actRaw);
      if (!cmd || !act || !BOARD_BODY_ALLOWED.includes(act)) return { reset: false, notice: "" };
      if ((cmd.body || []).length >= MAX_BOARD_BODY) {
        return { reset: false, notice: `上船分支内最多放 ${MAX_BOARD_BODY} 步。` };
      }
      remember(d);
      cmd.body = [...(cmd.body || []), act];
      return { reset: true, notice: "" };
    }

    if (action === "board-body-pop") {
      const [idStr, idxStr] = String(value || "").split(":");
      const cmd = d.commands.find((c) => c.id === Number(idStr) && c.action === "if_docked");
      const idx = Number(idxStr);
      if (!cmd || !Number.isInteger(idx) || idx < 0 || idx >= (cmd.body || []).length) {
        return { reset: false, notice: "" };
      }
      remember(d);
      cmd.body = cmd.body.filter((_, i) => i !== idx);
      return { reset: true, notice: "" };
    }

    if (action === "add") {
      const normalized = normalizeAction(value);
      if (!normalized) return { reset: false, notice: "" };
      const index = d.commands.findIndex((c) => c.id === d.selected);
      if (index < 0 && d.commands.length >= limit) {
        return { reset: false, notice: `最多放 ${limit} 张指令卡。` };
      }
      remember(d);
      const id = index >= 0 ? d.commands[index].id : d.nextId++;
      const item = normalized === "if_docked"
        ? { id, action: "if_docked", body: [] }
        : { id, action: normalized };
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
      return "先选好 while 等船条件、max_wait 上限与循环动作，并加入「条件等船」和「靠岸才上船」卡片，点“运行”查看主渡口与 0 / 1 / 3 / [] 隐藏时刻表验证结果。";
    }
    if (!attempt.success) {
      return attempt.failure || "请用带 max_wait 上限的 while not ferry_docked() 逐拍等船，并在 if ferry_docked(): 内上船前往海港面包坊。";
    }
    if (p.mastered) {
      return "第 30 课已掌握！无论渡船第 0 / 1 / 3 拍靠岸还是临时停运（[]），你的离散时间控制器都能准确应对并安全停止。";
    }
    if (m.early.independent) {
      return attempt.assisted
        ? "本渡口已完成，但之前看过强提示。请点“换一个等价渡口”独立通过一次。"
        : "独立迁移完成！全部时刻表与停运安全边界验证均已通过。";
    }
    return attempt.assisted
      ? "你借助参考程序通过了主渡口与全部时刻表验证！点“下一步：异岸渡口迁移”独立完成即可掌握。"
      : "太棒了！渡船到站当拍准时上船，停运边界也安全止步。点“下一步：异岸渡口迁移”挑战新渡口！";
  }

  function reference(m, p) {
    const d = draft(p);
    remember(d);
    const meta = m.townLessonMeta || scenario(p.phase, p.variant);
    d.fields = {
      waitCondition: "not_docked_guarded",
      maxWait: "6",
      whileBody: "wait",
      fixedWaitCount: ""
    };
    d.commands = [
      { id: 1, action: "while_wait" },
      { id: 2, action: "if_docked", body: (meta.refBoardBody || ["move", "move", "move", "finish"]).slice() }
    ];
    d.nextId = 3;
    d.selected = null;
    return d;
  }

  const adapter = {
    revision,
    mission,
    draft,
    source,
    compile,
    assess,
    record,
    reconcile,
    render: (m, p, context) => root.CodeQuestTownLesson30UI.render(m, p, context),
    builder: (m, p, context) => root.CodeQuestTownLesson30UI.builder(m, p, context),
    map: (m, state, context) => root.CodeQuestTownLesson30UI.map(m, state, context),
    edit,
    feedback,
    reference
  };

  root.CodeQuestTownLesson30 = {
    LESSON_NO,
    revision,
    LIMIT,
    MAX_BOARD_BODY,
    ACTIONS,
    SIMPLE_ACTIONS,
    BOARD_BODY_ALLOWED,
    WAIT_CONDITIONS,
    MAX_WAIT_CHOICES,
    WHILE_BODIES,
    HIDDEN_SCHEDULES,
    scenario,
    program,
    ...adapter
  };

  root.CodeQuestStructuredLessons.supersede(LESSON_NO, adapter);
  root.CodeQuestStructuredLessons.registerVariant("2.2", LESSON_NO, adapter);
})(typeof globalThis !== "undefined" ? globalThis : window);
