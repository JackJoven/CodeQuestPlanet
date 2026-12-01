// 归属工单：09 · 阶段 2 其余课（第 13 课：if 条件 · 熟麦收割）
// PRD 第 5 节对应行：| 13 | if | **收割**：熟了才割，没熟跳过 | `is_ripe` `harvest` | 每块田执行一次 `is_ripe`，真时 `harvest`、假时不割 | 不判断全割（产生 `wasted`） |
(function (root) {
  "use strict";

  const LESSON_NO = 13;
  const revision = "2.2-13.1";
  const DEFAULT_LIMIT = 6;
  const MAX_LIMIT = 64;
  const MAX_LOOP_BODY = 6;
  const MIN_LOOP_COUNT = 1;
  const MAX_LOOP_COUNT = 12;

  const ALLOWED_FUNCTIONS = new Set(["move", "turn_left", "turn_right", "is_ripe", "harvest", "range"]);
  const LANGUAGE_FEATURES = ["for-loops", "if-else"];
  const CONDITION_CHOICES = ["is_ripe()", "not is_ripe()"];

  const BODY_ACTIONS = {
    move: "前进",
    left: "左转",
    right: "右转",
    if_harvest: "条件收割",
    harvest: "直接收割"
  };

  const ACTIONS = {
    ...BODY_ACTIONS,
    repeat: "重复"
  };

  const CODE_MAP = {
    move: "move()",
    left: "turn_left()",
    right: "turn_right()",
    harvest: "harvest()"
  };

  const E = () => root.CodeQuestEvidence;
  const copy = (value) => E().clone(value);

  function normalizeAction(value, allowRepeat = false) {
    const raw = String(value || "").trim();
    if (raw === "turn_left") return "left";
    if (raw === "turn_right") return "right";
    if (allowRepeat && raw === "repeat") return "repeat";
    return Object.prototype.hasOwnProperty.call(BODY_ACTIONS, raw) ? raw : null;
  }

  function makePlots(coords, ripeMask) {
    return coords.map(([x, y], index) => ({
      id: `F${index + 1}`,
      at: { x, y },
      state: "planted",
      ripe: Boolean(ripeMask[index])
    }));
  }

  function buildIslandTerrain(grid, hillCoords = [], highCoords = []) {
    const hillSet = new Set(hillCoords.map(([x, y]) => `${x},${y}`));
    const highSet = new Set(highCoords.map(([x, y]) => `${x},${y}`));
    const heights = {};
    for (let y = 0; y < grid.length; y += 1) {
      const row = grid[y] || "";
      for (let x = 0; x < row.length; x += 1) {
        if (row[x] !== "g") continue;
        const key = `${x},${y}`;
        if (highSet.has(key)) heights[key] = 2;
        else if (hillSet.has(key)) heights[key] = 1;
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

  function extractLandmarks(props) {
    return (props || [])
      .filter((item) => item?.at && item.kind)
      .map((item) => ({
        kind: item.kind,
        at: { x: item.at.x, y: item.at.y },
        ...(item.axis ? { axis: item.axis } : {})
      }));
  }

  function scenario(phase, variant = 0) {
    if (phase !== "challenge") {
      // 引导图（12×8 全岛，8 块麦田交替熟/青）
      const grid = [
        "_gggggggggg_",
        "gggggggggggg",
        "gggggggggggg",
        "g#~~~~~~~~#g",
        "#Ssssssssss#",
        "g#~~~~~~~~#g",
        "gggggggggggg",
        "_gggggggggg_"
      ];
      const plots = makePlots(
        Array.from({ length: 8 }, (_, i) => [2 + i, 4]),
        [true, false, true, false, true, false, true, false]
      );
      const props = [
        { kind: "plank-bridge", at: { x: 5, y: 3 }, axis: "z" },
        { kind: "plank-bridge", at: { x: 6, y: 5 }, axis: "z" },
        { kind: "windmill", at: { x: 4, y: 1 }, spinOnComplete: true },
        { kind: "bakery", at: { x: 7, y: 1 } },
        { kind: "house", at: { x: 2, y: 1 } },
        { kind: "house-blue", at: { x: 9, y: 6 }, facing: "W" },
        { kind: "stall", at: { x: 8, y: 2 } },
        { kind: "stall", at: { x: 4, y: 6 }, facing: "W" },
        { kind: "canal", at: { x: 3, y: 1 }, flowing: true, flowDir: "E" },
        { kind: "canal", at: { x: 5, y: 1 }, flowing: true, flowDir: "E" },
        { kind: "canal", at: { x: 6, y: 1 }, flowing: true, flowDir: "E" },
        { kind: "crates", at: { x: 6, y: 2 } },
        { kind: "crates", at: { x: 3, y: 6 } },
        { kind: "pines", at: { x: 1, y: 0 } },
        { kind: "pines", at: { x: 10, y: 0 } },
        { kind: "pines", at: { x: 0, y: 2 } },
        { kind: "pines", at: { x: 11, y: 6 } },
        { kind: "pines", at: { x: 1, y: 7 } },
        { kind: "pines", at: { x: 10, y: 7 } }
      ];
      const hillCoords = [];
      for (let y = 0; y <= 2; y += 1) {
        for (let x = 0; x < 12; x += 1) hillCoords.push([x, y]);
      }
      for (let y = 6; y <= 7; y += 1) {
        for (let x = 0; x < 12; x += 1) hillCoords.push([x, y]);
      }
      const highCoords = [[3, 0], [4, 0], [5, 0], [4, 1]];
      return {
        title: "风车麦田 · 熟麦才收割",
        goal: "麦田里混着成熟和未熟的麦子。俯视图不会标出哪块已熟，请用『重复』配合『条件收割』先检查 is_ripe()，熟了再收割！",
        grid,
        start: { x: 1, y: 4 },
        startDir: "E",
        energy: 50,
        terrain: buildIslandTerrain(grid, hillCoords, highCoords),
        town: {
          version: "2.2",
          diorama: false,
          plots,
          inventory: { wood: 0, seed: 0, wheat: 0, bread: 0, letter: 0 }
        },
        props,
        worldLabels: [{ at: { x: 4, y: 1 }, text: "风车麦田" }],
        refCommands: [
          {
            id: 1,
            action: "repeat",
            count: 8,
            body: [
              { id: 1, action: "move" },
              { id: 2, action: "if_harvest", cond: "is_ripe()" }
            ],
            nextBodyId: 3
          }
        ],
        hints: [
          "先观察 3D 麦田和脚下田垄数量（共 8 块田）：每块田不能直接割，否则青苗会变成枯草。",
          "在『重复』循环体里先放『+前进』走到下一块田，再放『+条件收割』并把判断条件设为 is_ripe()。",
          "局部示例：放一张『重复』卡片设次数 8，循环体依次加入『+前进』和『+条件收割（条件选 is_ripe()）』。"
        ]
      };
    }

    const v = ((Number(variant) || 0) % 3 + 3) % 3;
    if (v === 0) {
      // 迁移变体 0（13×8 全岛，2 格前置引路 + 7 块稀疏熟麦田）
      const grid = [
        "_ggggggggggg_",
        "ggggggggggggg",
        "ggggggggggggg",
        "g#~~~~~~~~~#g",
        "#Sssssssssss#",
        "g#~~~~~~~~~#g",
        "ggggggggggggg",
        "_ggggggggggg_"
      ];
      const plots = makePlots(
        Array.from({ length: 7 }, (_, i) => [4 + i, 4]),
        [false, true, false, false, false, true, false]
      );
      const props = [
        { kind: "plank-bridge", at: { x: 4, y: 3 }, axis: "z" },
        { kind: "plank-bridge", at: { x: 8, y: 5 }, axis: "z" },
        { kind: "windmill", at: { x: 6, y: 1 }, spinOnComplete: true },
        { kind: "bakery", at: { x: 10, y: 1 } },
        { kind: "house", at: { x: 3, y: 1 } },
        { kind: "house-blue", at: { x: 10, y: 6 }, facing: "W" },
        { kind: "stall", at: { x: 8, y: 2 } },
        { kind: "stall", at: { x: 5, y: 6 }, facing: "W" },
        { kind: "canal", at: { x: 5, y: 1 }, flowing: true, flowDir: "E" },
        { kind: "canal", at: { x: 7, y: 1 }, flowing: true, flowDir: "E" },
        { kind: "crates", at: { x: 2, y: 2 } },
        { kind: "crates", at: { x: 6, y: 6 } },
        { kind: "pines", at: { x: 1, y: 0 } },
        { kind: "pines", at: { x: 11, y: 0 } },
        { kind: "pines", at: { x: 0, y: 1 } },
        { kind: "pines", at: { x: 12, y: 6 } },
        { kind: "pines", at: { x: 1, y: 7 } },
        { kind: "pines", at: { x: 11, y: 7 } }
      ];
      const hillCoords = [];
      for (let y = 0; y <= 2; y += 1) {
        for (let x = 0; x < 13; x += 1) hillCoords.push([x, y]);
      }
      for (let y = 6; y <= 7; y += 1) {
        for (let x = 0; x < 13; x += 1) hillCoords.push([x, y]);
      }
      const highCoords = [[5, 0], [6, 0], [7, 0], [6, 1]];
      return {
        title: "远郊麦田 · 稀疏熟麦",
        goal: "第一块麦田前有 2 格空路，后面排着 7 块稀疏成熟的麦田。先走到田边，再用循环和条件判断检查每一块麦田。",
        grid,
        start: { x: 1, y: 4 },
        startDir: "E",
        energy: 50,
        terrain: buildIslandTerrain(grid, hillCoords, highCoords),
        town: {
          version: "2.2",
          diorama: false,
          plots,
          inventory: { wood: 0, seed: 0, wheat: 0, bread: 0, letter: 0 }
        },
        props,
        worldLabels: [{ at: { x: 6, y: 1 }, text: "远郊风车" }],
        refCommands: [
          { id: 1, action: "move" },
          { id: 2, action: "move" },
          {
            id: 3,
            action: "repeat",
            count: 7,
            body: [
              { id: 1, action: "move" },
              { id: 2, action: "if_harvest", cond: "is_ripe()" }
            ],
            nextBodyId: 3
          }
        ],
        hints: [
          "起点和第一块麦田之间有 2 格空路，直接把『直接收割』放循环里不仅会误割青苗，还会踩空报错『这里不是田』。",
          "把 2 步前置走路放在循环外，循环内对 7 块田逐块判断 is_ripe()，只有返回 True 时才收割。",
          "局部示例：循环外放 2 张『前进』，再接『重复(7)』，循环体放『+前进』和『+条件收割（is_ripe()）』。"
        ]
      };
    }

    if (v === 1) {
      // 迁移变体 1（12×8 全岛，L 形拐角 8 块混合麦田）
      const grid = [
        "_gggggggggg_",
        "g#~~~~~#gggg",
        "g#Sssss#gggg",
        "g#####s~gggg",
        "ggggg#s~gggg",
        "ggggg#s~gggg",
        "ggggg#s~gggg",
        "_gggg###ggg_"
      ];
      const plots = makePlots(
        [
          [3, 2], [4, 2], [5, 2], [6, 2],
          [6, 3], [6, 4], [6, 5], [6, 6]
        ],
        [true, false, false, true, false, true, false, true]
      );
      const props = [
        { kind: "plank-bridge", at: { x: 4, y: 1 }, axis: "z" },
        { kind: "plank-bridge", at: { x: 7, y: 4 }, axis: "x" },
        { kind: "windmill", at: { x: 9, y: 2 }, spinOnComplete: true },
        { kind: "bakery", at: { x: 2, y: 5 } },
        { kind: "house", at: { x: 9, y: 4 }, facing: "S" },
        { kind: "house-blue", at: { x: 3, y: 5 } },
        { kind: "stall", at: { x: 4, y: 0 } },
        { kind: "stall", at: { x: 9, y: 5 }, facing: "S" },
        { kind: "canal", at: { x: 2, y: 4 }, flowing: true, flowDir: "E" },
        { kind: "canal", at: { x: 3, y: 4 }, flowing: true, flowDir: "E" },
        { kind: "crates", at: { x: 8, y: 2 } },
        { kind: "crates", at: { x: 4, y: 6 } },
        { kind: "pines", at: { x: 1, y: 0 } },
        { kind: "pines", at: { x: 10, y: 0 } },
        { kind: "pines", at: { x: 0, y: 4 } },
        { kind: "pines", at: { x: 1, y: 6 } },
        { kind: "pines", at: { x: 10, y: 6 } },
        { kind: "pines", at: { x: 9, y: 7 } }
      ];
      const hillCoords = [
        [1, 0], [2, 0], [3, 0], [4, 0], [5, 0], [6, 0], [7, 0], [8, 0], [9, 0], [10, 0],
        [8, 1], [9, 1], [10, 1], [11, 1], [8, 2], [9, 2], [10, 2], [11, 2],
        [8, 3], [9, 3], [10, 3], [8, 4], [9, 4], [10, 4], [8, 5], [9, 5], [10, 5],
        [0, 4], [1, 4], [2, 4], [3, 4], [4, 4],
        [0, 5], [1, 5], [2, 5], [3, 5], [4, 5],
        [0, 6], [1, 6], [2, 6], [3, 6], [4, 6]
      ];
      const highCoords = [[9, 2], [10, 2], [9, 1]];
      return {
        title: "拐角风车田 · L 形收割",
        goal: "麦田沿风车水渠先向东 4 块、拐弯向南再排 4 块。用两段『重复』配合『条件收割』安全收完熟麦！",
        grid,
        start: { x: 2, y: 2 },
        startDir: "E",
        energy: 50,
        terrain: buildIslandTerrain(grid, hillCoords, highCoords),
        town: {
          version: "2.2",
          diorama: false,
          plots,
          inventory: { wood: 0, seed: 0, wheat: 0, bread: 0, letter: 0 }
        },
        props,
        worldLabels: [{ at: { x: 9, y: 2 }, text: "拐角风车" }],
        refCommands: [
          {
            id: 1,
            action: "repeat",
            count: 4,
            body: [
              { id: 1, action: "move" },
              { id: 2, action: "if_harvest", cond: "is_ripe()" }
            ],
            nextBodyId: 3
          },
          { id: 2, action: "right" },
          {
            id: 3,
            action: "repeat",
            count: 4,
            body: [
              { id: 1, action: "move" },
              { id: 2, action: "if_harvest", cond: "is_ripe()" }
            ],
            nextBodyId: 3
          }
        ],
        hints: [
          "把 L 形田垄分成向东 4 块和向南 4 块两段，转弯格是第 4 块田 (6, 2)。",
          "两段循环都要各自放入『+前进』和『+条件收割（is_ripe()）』，中间在循环外放一次『右转』。",
          "局部示例：『重复(4): 前进 + 条件收割(is_ripe())』 → 『右转』 → 『重复(4): 前进 + 条件收割(is_ripe())』。"
        ]
      };
    }

    // 迁移变体 2（11×8 全岛，1 格引路 + 6 块麦田 · 仅末株熟麦）
    const grid = [
      "_ggggggggg_",
      "ggggggggggg",
      "ggggggggggg",
      "g#~~~~~~~#g",
      "#Sssssssss#",
      "g#~~~~~~~#g",
      "ggggggggggg",
      "_ggggggggg_"
    ];
    const plots = makePlots(
      Array.from({ length: 6 }, (_, i) => [3 + i, 4]),
      [false, false, false, false, false, true]
    );
    const props = [
      { kind: "plank-bridge", at: { x: 5, y: 3 }, axis: "z" },
      { kind: "plank-bridge", at: { x: 4, y: 5 }, axis: "z" },
      { kind: "windmill", at: { x: 5, y: 1 }, spinOnComplete: true },
      { kind: "bakery", at: { x: 2, y: 1 } },
      { kind: "house", at: { x: 7, y: 1 } },
      { kind: "house-blue", at: { x: 2, y: 6 }, facing: "W" },
      { kind: "stall", at: { x: 8, y: 2 } },
      { kind: "stall", at: { x: 5, y: 6 }, facing: "W" },
      { kind: "canal", at: { x: 3, y: 1 }, flowing: true, flowDir: "E" },
      { kind: "canal", at: { x: 4, y: 1 }, flowing: true, flowDir: "E" },
      { kind: "crates", at: { x: 6, y: 2 } },
      { kind: "crates", at: { x: 4, y: 6 } },
      { kind: "pines", at: { x: 1, y: 0 } },
      { kind: "pines", at: { x: 9, y: 0 } },
      { kind: "pines", at: { x: 0, y: 2 } },
      { kind: "pines", at: { x: 10, y: 6 } },
      { kind: "pines", at: { x: 1, y: 7 } },
      { kind: "pines", at: { x: 9, y: 7 } }
    ];
    const hillCoords = [];
    for (let y = 0; y <= 2; y += 1) {
      for (let x = 0; x < 11; x += 1) hillCoords.push([x, y]);
    }
    for (let y = 6; y <= 7; y += 1) {
      for (let x = 0; x < 11; x += 1) hillCoords.push([x, y]);
    }
    const highCoords = [[4, 0], [5, 0], [6, 0], [5, 1]];
    return {
      title: "暮色麦田 · 耐心等熟麦",
      goal: "前面有 1 格空路和 6 块麦田，很多青苗还没熟。用『重复』和『条件收割』逐块检查，只割熟麦、跳过青苗。",
      grid,
      start: { x: 1, y: 4 },
      startDir: "E",
      energy: 50,
      terrain: buildIslandTerrain(grid, hillCoords, highCoords),
      town: {
        version: "2.2",
        diorama: false,
        plots,
        inventory: { wood: 0, seed: 0, wheat: 0, bread: 0, letter: 0 }
      },
      props,
      worldLabels: [{ at: { x: 5, y: 1 }, text: "暮色风车" }],
      refCommands: [
        { id: 1, action: "move" },
        {
          id: 2,
          action: "repeat",
          count: 6,
          body: [
            { id: 1, action: "move" },
            { id: 2, action: "if_harvest", cond: "is_ripe()" }
          ],
          nextBodyId: 3
        }
      ],
      hints: [
        "起点前先有 1 格空路，后面排着 6 块麦田；前面的田就算没熟也不能在循环中途少走步数。",
        "只有当 is_ripe() 为 True 时才执行 harvest()；青苗返回 False 时跳过收割就能完好保留。",
        "局部示例：循环外放 1 张『前进』，再接『重复(6)』，循环体放『+前进』和『+条件收割（is_ripe()）』。"
      ]
    };
  }

  function sanitizeBodyCommand(cmd, fallbackId) {
    const action = normalizeAction(cmd?.action, false);
    if (!action) return null;
    const rawId = Number(cmd?.id);
    const id = Number.isInteger(rawId) && rawId > 0 ? rawId : fallbackId;
    if (action === "if_harvest") {
      const cond = CONDITION_CHOICES.includes(cmd?.cond) ? cmd.cond : "";
      return { id, action: "if_harvest", cond };
    }
    return { id, action };
  }

  function sanitizeCommand(cmd, fallbackId) {
    const action = normalizeAction(cmd?.action, true);
    if (!action) return null;
    const rawId = Number(cmd?.id);
    const id = Number.isInteger(rawId) && rawId > 0 ? rawId : fallbackId;
    if (action === "if_harvest") {
      const cond = CONDITION_CHOICES.includes(cmd?.cond) ? cmd.cond : "";
      return { id, action: "if_harvest", cond };
    }
    if (action !== "repeat") return { id, action };

    const rawCount = cmd?.count;
    const parsedCount = rawCount === "" || rawCount === null || rawCount === undefined ? null : Number(rawCount);
    const count = Number.isInteger(parsedCount) && parsedCount >= MIN_LOOP_COUNT && parsedCount <= MAX_LOOP_COUNT
      ? parsedCount
      : null;

    const body = [];
    let nextBodyId = 1;
    for (const item of Array.isArray(cmd?.body) ? cmd.body.slice(0, MAX_LOOP_BODY) : []) {
      const clean = sanitizeBodyCommand(item, nextBodyId);
      if (clean) {
        body.push(clean);
        nextBodyId = Math.max(nextBodyId, clean.id + 1);
      }
    }

    return {
      id,
      action: "repeat",
      count,
      body,
      nextBodyId: Math.max(Number(cmd?.nextBodyId) || 1, nextBodyId)
    };
  }

  function draft(p) {
    const taskKey = `${p.phase}-${p.variant}`;
    p.townDrafts ||= {};
    if (!p.townDrafts[taskKey] || typeof p.townDrafts[taskKey] !== "object") {
      p.townDrafts[taskKey] = { commands: [], selected: null, nextId: 1, undo: null };
    }
    const d = p.townDrafts[taskKey];
    const cleanCommands = [];
    let nextId = 1;
    for (const item of Array.isArray(d.commands) ? d.commands.slice(0, MAX_LIMIT) : []) {
      const clean = sanitizeCommand(item, nextId);
      if (clean) {
        cleanCommands.push(clean);
        nextId = Math.max(nextId, clean.id + 1);
      }
    }
    d.commands = cleanCommands;
    d.nextId = Math.max(Number(d.nextId) || 1, nextId);
    if (!d.commands.some((c) => c.id === d.selected)) d.selected = null;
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
            progressiveDrafts: copy(p.progressiveDrafts || {})
          }
        };
      }
      p.contentRevision = revision;
      p.phase = "guided";
      p.variant = 0;
      p.hintLevel = 0;
      p.assisted = false;
      p.currentFingerprint = null;
      p.townDrafts = {};
      p.completed = false;
      p.mastered = false;
      p.guidedComplete = false;
      p.guidedEvidence = null;
      p.repairEvidence = null;
      p.transferEvidence = {};
      p.explanationEvidence = null;
      p.attempts = [];
    }
    p.attempts = (p.attempts || []).filter((a) => a.contentRevision === revision);

    const s = scenario(p.phase, p.variant);
    const override = options?.limitOverride ?? base?.limitOverride;
    const limit = Number.isInteger(override) && override > 0 ? override : DEFAULT_LIMIT;
    const ripeCount = s.town.plots.filter((plot) => plot.ripe === true).length;

    const m = {
      ...base,
      lessonNo: LESSON_NO,
      contentRevision: revision,
      lessonMode: "v22-town-if-harvest",
      grid: s.grid,
      startOverride: copy(s.start),
      startDir: s.startDir,
      targetPositions: [],
      required: 0,
      energy: s.energy,
      limit,
      allowed: [],
      solution: [],
      solutionFn: [],
      routeChoices: [],
      pythonStudio: null,
      functionEnabled: false,
      terrain: copy(s.terrain),
      town: copy(s.town),
      worldProps: copy(s.props),
      worldLabels: copy(s.worldLabels),
      townLessonMeta: {
        title: s.title,
        landmarks: extractLandmarks(s.props),
        refCommands: copy(s.refCommands)
      },
      semanticConstraints: {
        capability: "if-ripe-harvest",
        limit,
        plotCount: s.town.plots.length,
        ripeCount
      },
      faultDescriptor: null,
      early: {
        v18: true,
        independent: p.phase === "challenge",
        repairing: false,
        requiresUpload: false,
        key: `${revision}-${p.phase}-${p.variant}`,
        title: s.title,
        goal: s.goal,
        rule: "if is_ripe(): 只有脚下的麦子熟了才执行 harvest()，没熟就跳过保留青苗。",
        phaseLabels: ["构造条件收割", "独立迁移"],
        mainStarter: [],
        functionStarter: [],
        faulty: [],
        targets: [],
        prediction: { options: [] },
        hints: s.hints.slice()
      }
    };

    draft(p);
    const fp = E().fingerprint(m);
    if (fp !== p.currentFingerprint) {
      E().enter(p, m);
    } else if (p.assisted || (p.hintLevel || 0) > (p.semanticExposures?.[fp]?.hintLevel || 0)) {
      E().expose(p, m, p.hintLevel || 0, p.assisted);
    }
    p.mastered = E().stateGate(p, revision).mastered;
    return m;
  }

  function program(m, d, preview = false) {
    const commands = Array.isArray(d?.commands) ? d.commands : [];
    const limit = Number.isInteger(m?.limit) && m.limit > 0 ? m.limit : DEFAULT_LIMIT;
    if (!preview && commands.length === 0) {
      throw new Error("请先从左侧点击指令卡，加入程序。");
    }
    if (commands.length > limit) {
      throw new Error(`最多放 ${limit} 张指令卡。`);
    }

    const lines = [];
    const steps = [];

    commands.forEach((item, index) => {
      if (item.action === "repeat") {
        const countValid = Number.isInteger(item.count)
          && item.count >= MIN_LOOP_COUNT
          && item.count <= MAX_LOOP_COUNT;
        const body = Array.isArray(item.body) ? item.body : [];
        if (!preview && !countValid) {
          throw new Error(`请先为第 ${index + 1} 张重复卡片选择次数（1–12）。`);
        }
        if (!preview && body.length === 0) {
          throw new Error(`请先给第 ${index + 1} 张重复卡片加入循环体动作。`);
        }

        const startLine = lines.length + 1;
        const countText = countValid ? String(item.count) : "?";
        lines.push(`for _ in range(${countText}):`);
        const bodySteps = [];

        if (body.length === 0) {
          lines.push("    # 请添加循环体动作");
        } else {
          body.forEach((b) => {
            if (b.action === "if_harvest") {
              const condValid = CONDITION_CHOICES.includes(b.cond);
              if (!preview && !condValid) {
                throw new Error(`请先为第 ${index + 1} 张重复卡片里的『条件收割』选择判断条件。`);
              }
              const condText = condValid ? b.cond : "?";
              const condLine = lines.length + 1;
              lines.push(`    if ${condText}:`);
              const harvestLine = lines.length + 1;
              lines.push("        harvest()");
              bodySteps.push({
                id: `${item.id}:${b.id}`,
                bodyId: b.id,
                action: "if_harvest",
                cond: condValid ? b.cond : "",
                label: `条件收割（${condText}）`,
                code: `if ${condText}:\n    harvest()`,
                line: condLine,
                condLine,
                harvestLine,
                endLine: harvestLine
              });
            } else {
              const code = CODE_MAP[b.action];
              if (!code) {
                throw new Error(`循环体中存在不支持的动作 ${String(b.action)}。`);
              }
              const lineNo = lines.length + 1;
              lines.push(`    ${code}`);
              bodySteps.push({
                id: `${item.id}:${b.id}`,
                bodyId: b.id,
                action: b.action,
                label: BODY_ACTIONS[b.action],
                code,
                line: lineNo,
                endLine: lineNo
              });
            }
          });
        }

        steps.push({
          id: `command-${item.id}`,
          commandId: item.id,
          index,
          kind: "repeat",
          label: countValid ? `重复 ${item.count} 次` : "重复（未设次数）",
          count: countValid ? item.count : null,
          code: `for _ in range(${countText}):`,
          line: startLine,
          endLine: lines.length,
          bodySteps
        });
      } else if (item.action === "if_harvest") {
        const condValid = CONDITION_CHOICES.includes(item.cond);
        if (!preview && !condValid) {
          throw new Error(`请先为第 ${index + 1} 条『条件收割』卡片选择判断条件。`);
        }
        const condText = condValid ? item.cond : "?";
        const condLine = lines.length + 1;
        lines.push(`if ${condText}:`);
        const harvestLine = lines.length + 1;
        lines.push("    harvest()");
        steps.push({
          id: `command-${item.id}`,
          commandId: item.id,
          index,
          kind: "if_harvest",
          cond: condValid ? item.cond : "",
          label: `条件收割（${condText}）`,
          code: `if ${condText}:\n    harvest()`,
          line: condLine,
          condLine,
          harvestLine,
          endLine: harvestLine,
          bodySteps: []
        });
      } else {
        const code = CODE_MAP[item.action];
        if (!code) {
          throw new Error(`第 ${index + 1} 条指令无法识别。`);
        }
        const lineNo = lines.length + 1;
        lines.push(code);
        steps.push({
          id: `command-${item.id}`,
          commandId: item.id,
          index,
          kind: item.action,
          label: ACTIONS[item.action],
          code,
          line: lineNo,
          endLine: lineNo,
          bodySteps: []
        });
      }
    });

    return { source: lines.join("\n"), steps };
  }

  function source(m, d, preview = false) {
    return program(m, d, preview).source;
  }

  async function compile(m, d, Sk = root.Sk) {
    const desc = program(m, d, false);
    const runtime = root.CodeQuestPythonRuntime.create({
      Sk,
      initialEnergy: m.energy,
      apiCallLimit: 240,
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
      const result = await runtime.compile(desc.source);
      execution = {
        source: desc.source,
        events: result.events,
        finalState: result.finalState,
        error: null
      };
    } catch (error) {
      execution = {
        source: desc.source,
        events: error.partialEvents || [],
        finalState: error.partialState || {},
        error: root.CodeQuestPythonRuntime.friendlyErrorMessage(error)
      };
    }

    execution.events = execution.events.map((event) => {
      const step = desc.steps.find((s) => event.line >= s.line && event.line <= s.endLine);
      const bodyStep = step?.bodySteps?.find((b) => event.line >= b.line && event.line <= b.endLine) || null;
      return {
        ...event,
        programStep: step?.id || null,
        stepLabel: bodyStep ? `${step.label} → ${bodyStep.label}` : (step?.label || ""),
        loopBodyStep: bodyStep?.id || null
      };
    });

    return execution;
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
      gates: s.gates ? { ...s.gates } : {},
      town: s.town
        ? {
            inventory: s.town.inventory ? { wheat: Number(s.town.inventory.wheat || 0) } : { wheat: 0 },
            plots: (s.town.plots || []).map((plot) => ({
              id: plot.id,
              at: { x: plot.at.x, y: plot.at.y },
              state: plot.state,
              ripe: Boolean(plot.ripe)
            }))
          }
        : undefined
    };
  }

  function programModel(d) {
    return {
      commands: (d?.commands || []).map((c) => {
        if (c.action === "repeat") {
          return {
            id: c.id,
            action: "repeat",
            count: c.count ?? null,
            body: (c.body || []).map((b) => (
              b.action === "if_harvest"
                ? { id: b.id, action: "if_harvest", cond: b.cond || "" }
                : { id: b.id, action: b.action }
            ))
          };
        }
        if (c.action === "if_harvest") {
          return { id: c.id, action: "if_harvest", cond: c.cond || "" };
        }
        return { id: c.id, action: c.action };
      })
    };
  }

  function assess(m, d, execution, assisted = false) {
    const rawEvents = execution?.events || [];
    const events = rawEvents.map((event) => ({ ...event, state: compactState(event.state) }));
    const plots = m.town?.plots || [];
    const finalPlots = execution?.finalState?.town?.plots || [];
    const finalById = new Map(finalPlots.map((plot) => [plot.id, plot]));

    const initialRipeIds = plots
      .filter((plot) => plot.ripe === true && !["empty", "harvested", "wasted"].includes(plot.state))
      .map((plot) => plot.id);
    const initialUnripeIds = plots
      .filter((plot) => !initialRipeIds.includes(plot.id))
      .map((plot) => plot.id);

    const harvestedIds = finalPlots.filter((plot) => plot.state === "harvested").map((plot) => plot.id);
    const wastedIds = finalPlots.filter((plot) => plot.state === "wasted").map((plot) => plot.id);
    const missedRipeIds = initialRipeIds.filter((id) => finalById.get(id)?.state !== "harvested");

    const allRipeHarvested = plots.length > 0
      && finalPlots.length === plots.length
      && missedRipeIds.length === 0;
    const unripeHarvestEvents = events.filter((e) => e.type === "town-harvest" && e.failure === "unripe");
    const noWasted = wastedIds.length === 0 && unripeHarvestEvents.length === 0;
    const worldSuccess = Boolean(!execution?.error && allRipeHarvested && noWasted);

    const desc = program(m, d, true);
    const isRipeEvents = events.filter((e) => e.type === "town-is_ripe");
    const validPlotChecks = isRipeEvents.filter((e) => Boolean(e.town?.plotId));
    const checkedPlotIds = new Set(validPlotChecks.map((e) => e.town.plotId));
    const allPlotsChecked = plots.length > 0 && plots.every((plot) => checkedPlotIds.has(plot.id));

    const positiveIfSteps = [];
    for (const step of desc.steps) {
      if (step.kind === "if_harvest" && step.cond === "is_ripe()") positiveIfSteps.push(step);
      for (const b of step.bodySteps || []) {
        if (b.action === "if_harvest" && b.cond === "is_ripe()") positiveIfSteps.push(b);
      }
    }
    const positiveCondLines = new Set(positiveIfSteps.map((s) => s.condLine));
    const positiveHarvestLines = new Set(positiveIfSteps.map((s) => s.harvestLine));

    const harvestEvents = events.filter((e) => e.type === "town-harvest");
    const validHarvestEvents = harvestEvents.filter((e) => !e.failure);
    const allHarvestsGuardedByIsRipe = validHarvestEvents.every((e) => positiveHarvestLines.has(e.line));

    const checkTruePlots = new Set(
      validPlotChecks.filter((e) => e.value === true && positiveCondLines.has(e.line)).map((e) => e.town.plotId)
    );
    const checkFalsePlots = new Set(
      validPlotChecks.filter((e) => e.value === false && positiveCondLines.has(e.line)).map((e) => e.town.plotId)
    );
    const harvestedEventPlotIds = new Set(validHarvestEvents.map((e) => e.town?.plotId).filter(Boolean));
    const branchesConsistent = initialRipeIds.every((id) => checkTruePlots.has(id) && harvestedEventPlotIds.has(id))
      && initialUnripeIds.every((id) => checkFalsePlots.has(id) && !harvestedEventPlotIds.has(id));

    const loopSteps = desc.steps.filter((s) => s.kind === "repeat");
    const rangeEvents = events.filter((e) => e.type === "range-input");

    const loopSummaries = loopSteps.map((step) => {
      const stepRanges = rangeEvents.filter((e) => e.line === step.line);
      const iterations = stepRanges.reduce((sum, e) => sum + Math.max(0, Number(e.range?.value || 0)), 0);
      const bodyEvents = events.filter((e) => e.line > step.line && e.line <= step.endLine);
      const positiveIfBody = (step.bodySteps || []).filter((b) => b.action === "if_harvest" && b.cond === "is_ripe()");
      const positiveLinesInLoop = new Set(positiveIfBody.map((b) => b.condLine));
      const loopChecks = bodyEvents.filter(
        (e) => e.type === "town-is_ripe" && e.town?.plotId && positiveLinesInLoop.has(e.line)
      ).length;
      const loopHarvests = bodyEvents.filter((e) => e.type === "town-harvest" && !e.failure).length;
      const moves = bodyEvents.filter((e) => e.type === "move").length;
      return {
        stepId: step.id,
        iterations,
        checks: loopChecks,
        harvests: loopHarvests,
        moves,
        hasPositiveIf: positiveIfBody.length >= 1
      };
    });

    const checkingLoops = loopSummaries.filter((item) => item.checks > 0 && item.hasPositiveIf);
    const totalLoopChecks = checkingLoops.reduce((sum, item) => sum + item.checks, 0);
    const totalLoopMoves = checkingLoops.reduce((sum, item) => sum + item.moves, 0);
    const minRequiredLoopChecks = Math.max(1, plots.length - 1);

    const checkingLoopsValid = checkingLoops.length >= 1
      && checkingLoops.every((item) => (
        item.iterations >= 2
        && item.checks >= item.iterations
        && item.moves >= item.iterations
      ));

    const conceptSuccess = Boolean(
      rangeEvents.length >= 1
      && checkingLoopsValid
      && totalLoopChecks >= minRequiredLoopChecks
      && totalLoopMoves >= minRequiredLoopChecks
      && allPlotsChecked
      && allHarvestsGuardedByIsRipe
      && branchesConsistent
    );

    const failEvent = [...events].reverse().find((e) => e.failure);
    let errorCode = failEvent?.failure || "";
    if (!errorCode && wastedIds.length > 0) errorCode = "unripe";

    let failure = execution?.error || "";
    if (!failure && !noWasted) {
      failure = `麦子还没熟就被收割，${wastedIds.join("、")} 变成了枯草！必须先用 if is_ripe(): 判断熟了再 harvest()。`;
    } else if (!failure && !allRipeHarvested) {
      failure = missedRipeIds.length
        ? `还有熟麦没有收割（${missedRipeIds.join("、")}）。请检查循环次数与 if is_ripe(): harvest()。`
        : "还有熟麦没有收割。";
    } else if (!failure && !conceptSuccess) {
      if (!allPlotsChecked || !branchesConsistent || !allHarvestsGuardedByIsRipe) {
        failure = "需要用 if is_ripe(): 逐块检查每块麦田的成熟状态，熟了才收割、没熟就跳过。";
      } else {
        failure = "所有熟麦都收好了，但还需要用『for』循环（重复卡片）把前进和『if is_ripe(): harvest()』放进循环体执行。";
      }
    }

    const wheat = Number(execution?.finalState?.town?.inventory?.wheat || 0);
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
      harvestEvidence: {
        plotCount: plots.length,
        ripeCount: initialRipeIds.length,
        harvestedIds,
        wastedIds,
        missedRipeIds,
        allRipeHarvested,
        noWasted,
        wheat,
        checkedPlotCount: checkedPlotIds.size,
        totalIsRipeCalls: isRipeEvents.length,
        totalLoopChecks,
        totalLoopMoves,
        rangeEvents: rangeEvents.length,
        checkingLoops
      },
      source: execution?.source || "",
      events: copy(events),
      programModel: model,
      programVersion: E().canonical(model),
      ruleVersion: E().canonical({ capability: "if-ripe-harvest" }),
      practiceOnly: false,
      program: [],
      routeProgram: [],
      path: [],
      trace: []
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
      selected: d.selected,
      nextId: d.nextId
    };
  }

  function edit(m, p, { action, field, value } = {}) {
    const d = draft(p);
    const limit = Number.isInteger(m?.limit) && m.limit > 0 ? m.limit : DEFAULT_LIMIT;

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
      const normalized = normalizeAction(value, true);
      if (!normalized) return { reset: false, notice: "" };
      const index = d.commands.findIndex((c) => c.id === d.selected);
      if (index < 0 && d.commands.length >= limit) {
        return { reset: false, notice: `最多放 ${limit} 张指令卡。` };
      }
      remember(d);
      const id = index >= 0 ? d.commands[index].id : d.nextId++;
      const item = normalized === "repeat"
        ? { id, action: "repeat", count: null, body: [], nextBodyId: 1 }
        : normalized === "if_harvest"
          ? { id, action: "if_harvest", cond: "" }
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

    if (action === "add-loop-cmd") {
      const [rawCmdId, rawBodyAction] = String(value || "").split(":");
      const cmd = d.commands.find((c) => c.id === Number(rawCmdId) && c.action === "repeat");
      const bodyAction = normalizeAction(rawBodyAction, false);
      if (!cmd || !bodyAction) return { reset: false, notice: "" };
      if (cmd.body.length >= MAX_LOOP_BODY) {
        return { reset: false, notice: `单个循环体最多放 ${MAX_LOOP_BODY} 个动作。` };
      }
      remember(d);
      const bodyId = cmd.nextBodyId++;
      cmd.body.push(
        bodyAction === "if_harvest"
          ? { id: bodyId, action: "if_harvest", cond: "" }
          : { id: bodyId, action: bodyAction }
      );
      return { reset: true, notice: "" };
    }

    if (action === "remove-loop-cmd") {
      const [rawCmdId, rawBodyId] = String(value || "").split(":");
      const cmd = d.commands.find((c) => c.id === Number(rawCmdId) && c.action === "repeat");
      if (!cmd) return { reset: false, notice: "" };
      const bodyIdx = cmd.body.findIndex((b) => b.id === Number(rawBodyId));
      if (bodyIdx >= 0) {
        remember(d);
        cmd.body.splice(bodyIdx, 1);
      }
      return { reset: true, notice: "" };
    }

    if (typeof field === "string" && field.startsWith("loopCount-")) {
      const cmdId = Number(field.slice("loopCount-".length));
      const cmd = d.commands.find((c) => c.id === cmdId && c.action === "repeat");
      if (!cmd) return { reset: false, notice: "" };
      const parsed = value === "" || value === null || value === undefined ? null : Number(value);
      remember(d);
      cmd.count = Number.isInteger(parsed) && parsed >= MIN_LOOP_COUNT && parsed <= MAX_LOOP_COUNT
        ? parsed
        : null;
      return { reset: true, notice: "" };
    }

    if (typeof field === "string" && field.startsWith("ifCond-")) {
      const cmdId = Number(field.slice("ifCond-".length));
      const cmd = d.commands.find((c) => c.id === cmdId && c.action === "if_harvest");
      if (!cmd) return { reset: false, notice: "" };
      remember(d);
      cmd.cond = CONDITION_CHOICES.includes(value) ? value : "";
      return { reset: true, notice: "" };
    }

    if (typeof field === "string" && field.startsWith("loopCond-")) {
      const [rawCmdId, rawBodyId] = field.slice("loopCond-".length).split(":");
      const cmd = d.commands.find((c) => c.id === Number(rawCmdId) && c.action === "repeat");
      const bodyItem = cmd?.body?.find((b) => b.id === Number(rawBodyId) && b.action === "if_harvest");
      if (!bodyItem) return { reset: false, notice: "" };
      remember(d);
      bodyItem.cond = CONDITION_CHOICES.includes(value) ? value : "";
      return { reset: true, notice: "" };
    }

    return { reset: false, notice: "" };
  }

  function feedback(m, p, attempt) {
    if (!attempt) return "从左侧选择『重复』卡片并加入『条件收割（if is_ripe(): harvest()）』，再点击运行。";
    if (attempt.errorCode === "no-plot" || /这里不是田/.test(attempt.failure || "")) {
      return "Nova 在非田地上执行了收割。请检查重复次数是否多了，或把到达第一块麦田前的移动放到循环外。";
    }
    const ev = attempt.harvestEvidence || {};
    if (ev.wastedIds?.length || attempt.errorCode === "unripe") {
      return `麦子还没熟就收割，${(ev.wastedIds || [])[0] || "农田"} 变成了枯草！请把『直接收割』换成『条件收割』并选 is_ripe()（不要选 not is_ripe()）。`;
    }
    if (!attempt.worldSuccess) {
      if (ev.missedRipeIds?.length) {
        return `还有熟麦没有收割（例如 ${ev.missedRipeIds[0]}）。请确认循环次数覆盖全部麦田，且条件设为 is_ripe()。`;
      }
      return attempt.failure || "任务还没有完成，请查看巡田检查表与轨迹。";
    }
    if (!attempt.success) {
      return attempt.failure || "熟麦收完了，但还需要用『for』循环（重复卡片）配合『if is_ripe(): harvest()』完成检查。";
    }
    if (p.mastered) {
      return "本课已掌握！你用『for + if is_ripe(): harvest()』完成了引导和独立迁移。";
    }
    if (m.early?.independent) {
      if (attempt.assisted || p.assisted) {
        return "这张图完成了，但当前卡片组用过强提示。请点“换一个等价版本”独立完成一次。";
      }
      return "迁移完成！";
    }
    return "构造完成！点击“下一步：独立迁移”挑战新麦田。";
  }

  function reference(m, p) {
    const d = draft(p);
    const meta = m.townLessonMeta || scenario(p.phase, p.variant);
    d.commands = copy(meta.refCommands || []);
    d.selected = null;
    d.nextId = d.commands.length + 1;
    d.undo = null;
    E().expose(p, m, 3, true);
    return d;
  }

  const adapter = {
    revision,
    mission,
    draft,
    source: (m, d) => source(m, d, false),
    compile,
    assess,
    record,
    reconcile,
    render: (m, p, context) => root.CodeQuestTownLesson13UI.render(m, p, context),
    builder: (m, p, context) => root.CodeQuestTownLesson13UI.builder(m, p, context),
    edit,
    feedback,
    reference
  };

  root.CodeQuestTownLesson13 = {
    LESSON_NO,
    revision,
    DEFAULT_LIMIT,
    MAX_LIMIT,
    MAX_LOOP_BODY,
    MIN_LOOP_COUNT,
    MAX_LOOP_COUNT,
    ACTIONS,
    BODY_ACTIONS,
    CONDITION_CHOICES,
    CODE_MAP,
    scenario,
    program,
    ...adapter
  };

  root.CodeQuestStructuredLessons.supersede(LESSON_NO, adapter);
  root.CodeQuestStructuredLessons.registerVariant("2.2", LESSON_NO, adapter);
})(typeof globalThis !== "undefined" ? globalThis : window);
