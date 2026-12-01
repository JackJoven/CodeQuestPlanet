// 归属工单：08 · v2.3 第 2 课（跨桥送种点亮风车谷 · 相对转向课程适配器）
(function (root) {
  "use strict";

  const LESSON_NO = 2;
  const VERSION_KEY = "2.3";
  const revision = "2.3-02.1";
  const DEFAULT_LIMIT = 24;
  const MAX_LIMIT = 40;
  const DIRS = ["N", "E", "S", "W"];
  const ALLOWED_COMMANDS = ["move", "left", "right", "collect"];

  const ACTIONS = {
    move: { label: "前进", code: "move()", kind: "move" },
    left: { label: "左转", code: "turn_left()", kind: "turn" },
    right: { label: "右转", code: "turn_right()", kind: "turn" },
    collect: { label: "拾取种子", code: "collect()", kind: "collect" }
  };

  const DIR_LABELS = { N: "北", E: "东", S: "南", W: "西" };

  const E = () => root.CodeQuestEvidence;
  const copy = (value) => E().clone(value);

  function normalizeAction(value) {
    const raw = String(value || "").trim();
    if (raw === "turn_left") return "left";
    if (raw === "turn_right") return "right";
    return ALLOWED_COMMANDS.includes(raw) ? raw : null;
  }

  function makeZones(grid, resolver) {
    const zones = {};
    grid.forEach((row, y) => {
      [...row].forEach((tile, x) => {
        if (tile === "_" || tile === " " || tile === "~") return;
        const zone = resolver(x, y, tile);
        if (zone) zones[`${x},${y}`] = zone;
      });
    });
    return zones;
  }

  function findTiles(grid, target) {
    const points = [];
    grid.forEach((row, y) => {
      [...row].forEach((tile, x) => {
        if (tile === target) points.push({ x, y });
      });
    });
    return points;
  }

  function buildScenarioGuided() {
    // 8×8 四色风车谷地（引导构造，起点朝东 E）：
    // 西侧深蓝 workshop 仓库 -> 拐进暖沙 plaza 集市摊取种子 #1 -> 过木桥取种子 #2 -> 转弯绕 fort 登台阶至 farm 风车高台终点 R
    const grid = [
      "_##~###_",
      "###~####",
      "##s~g###",
      "##BsBggg",
      "##s~ggRg",
      "#Ss~ssg#",
      "#gs~####",
      "_##~###_"
    ];
    const goalPad = { x: 6, y: 4 };
    const start = { x: 1, y: 5 };
    const startDir = "E";
    const seeds = [{ x: 2, y: 3 }, { x: 4, y: 3 }];
    const bridges = [{ at: { x: 3, y: 3 }, axis: "x" }];
    const props = [
      { kind: "plank-bridge", at: { x: 3, y: 3 }, axis: "x" },
      { kind: "house-blue", at: { x: 0, y: 4 }, facing: "E" },
      { kind: "crates", at: { x: 1, y: 4 } },
      { kind: "crates", at: { x: 0, y: 5 } },
      { kind: "pines", at: { x: 0, y: 6 } },
      { kind: "stall", at: { x: 1, y: 3 }, facing: "E" },
      { kind: "house", at: { x: 1, y: 2 }, facing: "S" },
      { kind: "pines", at: { x: 2, y: 1 } },
      { kind: "pines", at: { x: 4, y: 1 } },
      { kind: "crates", at: { x: 5, y: 2 } },
      { kind: "pines", at: { x: 5, y: 3 } },
      { kind: "windmill", at: { x: 6, y: 3 }, facing: "S", goalPad, requiredCollected: 2 },
      { kind: "pines", at: { x: 7, y: 3 } },
      { kind: "farm-plot", at: { x: 5, y: 4 }, unlockAt: 1 },
      { kind: "farm-plot", at: { x: 7, y: 4 }, unlockAt: 2, goalPad, requireArrival: true },
      { kind: "pines", at: { x: 7, y: 5 } },
      { kind: "cannon", at: { x: 4, y: 6 }, facing: "N" },
      { kind: "target", at: { x: 5, y: 6 }, facing: "W" },
      { kind: "pines", at: { x: 6, y: 6 } },
      { kind: "crates", at: { x: 4, y: 7 } },
      { kind: "pines", at: { x: 5, y: 7 } }
    ];
    const zones = makeZones(grid, (x, y) => {
      if (x <= 2 && (y >= 5 || (x <= 1 && y === 4))) return "workshop";
      if (x >= 5 && y <= 4) return "farm";
      if (x >= 6 && y === 5) return "farm";
      if (y >= 5 && x >= 4) return "fort";
      return "plaza";
    });
    return {
      title: "跨桥送种点亮风车谷",
      goal: "从深蓝仓库出发，拐进集市摊拾取第 1 袋种子，跨过木桥拿第 2 袋种子，再绕过炮塔登台阶站上风车高台终点。",
      grid,
      start,
      startDir,
      goalPad,
      seeds,
      bridges,
      energy: 36,
      limit: 22,
      terrain: {
        version: "1.8",
        heights: {
          "5,3": 1, "6,3": 1, "7,3": 1,
          "5,4": 1, "6,4": 1, "7,4": 1,
          "6,5": 1
        },
        stairs: [{ from: { x: 5, y: 5 }, to: { x: 6, y: 5 } }],
        portals: [],
        switches: [],
        gates: []
      },
      town: {
        version: "2.3",
        diorama: true,
        collectibleKind: "seed",
        zones
      },
      props,
      worldLabels: [
        { at: start, text: "仓库 · 朝东" },
        { at: seeds[0], text: "种子 #1" },
        { at: seeds[1], text: "种子 #2" },
        { at: goalPad, text: "风车高台" }
      ],
      refCommands: [
        "move", "left", "move", "move", "collect",
        "right", "move", "move", "collect",
        "right", "move", "move", "left", "move", "move", "left", "move"
      ],
      hints: [
        "左转和右转只看 Nova 自己面对的方向，转向后还留在原地，需要再点「前进」才会走过去。",
        "先向东走 1 格到岔口，面对岔口左转进暖沙集市取种子 #1；过桥拿到种子 #2 后向南走，到南端再左转上台阶。",
        "局部提示：前进 → 左转 → 前进 ×2 → 拾取种子 → 右转 → 前进 ×2（过木桥到种子 #2）→ 拾取种子 → 右转……"
      ]
    };
  }

  function buildScenarioVariant0() {
    // 变体 0（起点朝北 N）：高台仓库降阶 -> S 形过河木桥 -> 登台阶上风车高台
    const grid = [
      "_##~###_",
      "###~g###",
      "##ssBggg",
      "#ss~ggRg",
      "ssB~ssg#",
      "#s#~####",
      "#S#~####",
      "_##~###_"
    ];
    const goalPad = { x: 6, y: 3 };
    const start = { x: 1, y: 6 };
    const startDir = "N";
    const seeds = [{ x: 2, y: 4 }, { x: 4, y: 2 }];
    const bridges = [{ at: { x: 3, y: 2 }, axis: "x" }];
    const props = [
      { kind: "plank-bridge", at: { x: 3, y: 2 }, axis: "x" },
      { kind: "house-blue", at: { x: 0, y: 6 }, facing: "E" },
      { kind: "crates", at: { x: 0, y: 5 } },
      { kind: "crates", at: { x: 2, y: 6 } },
      { kind: "stall", at: { x: 2, y: 5 }, facing: "N" },
      { kind: "house", at: { x: 1, y: 2 }, facing: "S" },
      { kind: "pines", at: { x: 2, y: 1 } },
      { kind: "pines", at: { x: 5, y: 1 } },
      { kind: "pines", at: { x: 5, y: 2 } },
      { kind: "windmill", at: { x: 6, y: 2 }, facing: "S", goalPad, requiredCollected: 2 },
      { kind: "pines", at: { x: 7, y: 2 } },
      { kind: "farm-plot", at: { x: 5, y: 3 }, unlockAt: 1 },
      { kind: "farm-plot", at: { x: 7, y: 3 }, unlockAt: 2, goalPad, requireArrival: true },
      { kind: "pines", at: { x: 7, y: 4 } },
      { kind: "cannon", at: { x: 4, y: 5 }, facing: "N" },
      { kind: "target", at: { x: 5, y: 5 }, facing: "W" },
      { kind: "pines", at: { x: 6, y: 5 } },
      { kind: "pines", at: { x: 4, y: 6 } }
    ];
    const zones = makeZones(grid, (x, y) => {
      if (x <= 2 && y >= 5 && !(x === 2 && y === 5)) return "workshop";
      if (x >= 5 && y <= 3) return "farm";
      if (x >= 6 && y === 4) return "farm";
      if (y >= 5 && x >= 4) return "fort";
      return "plaza";
    });
    return {
      title: "旋转视角 · 高台降阶过桥",
      goal: "镜头已旋转 108°，Nova 从仓库高台朝北出发！先下台阶取种子 #1，再过木桥取种子 #2 并登台阶到达风车高台。",
      grid,
      start,
      startDir,
      goalPad,
      seeds,
      bridges,
      energy: 40,
      limit: 25,
      terrain: {
        version: "1.8",
        heights: {
          "1,6": 1, "1,5": 1,
          "5,2": 1, "6,2": 1, "7,2": 1,
          "5,3": 1, "6,3": 1, "7,3": 1,
          "6,4": 1
        },
        stairs: [
          { from: { x: 1, y: 5 }, to: { x: 1, y: 4 } },
          { from: { x: 5, y: 4 }, to: { x: 6, y: 4 } }
        ],
        portals: [],
        switches: [],
        gates: []
      },
      town: {
        version: "2.3",
        diorama: true,
        collectibleKind: "seed",
        zones
      },
      props,
      worldLabels: [
        { at: start, text: "高台 · 朝北" },
        { at: seeds[0], text: "种子 #1" },
        { at: seeds[1], text: "种子 #2" },
        { at: goalPad, text: "风车高台" }
      ],
      refCommands: [
        "move", "move", "right", "move", "collect",
        "left", "move", "move", "right", "move", "move", "collect",
        "right", "move", "move", "left", "move", "move", "left", "move"
      ],
      hints: [
        "镜头旋转了 108° 后不要看屏幕左右；先找 Nova 的朝向，从朝北向前走下台阶。",
        "下台阶后面对北边，右侧才是集市种子 #1；接着左转向北、再右转过木桥拿种子 #2。",
        "局部提示：前进 ×2（下台阶）→ 右转 → 前进 → 拾取种子 → 左转 → 前进 ×2 → 右转过桥……"
      ]
    };
  }

  function buildScenarioVariant1() {
    // 变体 1（起点朝西 W）：东南仓库高台降阶 -> 南岸集市 -> 南北木桥 -> 北岸城堡登台阶
    const grid = [
      "_####gg#",
      "###g#gRg",
      "#ggBggg#",
      "~~~s~~~~",
      "##ss####",
      "##ssssS#",
      "##ssB###",
      "_######_"
    ];
    const goalPad = { x: 6, y: 1 };
    const start = { x: 6, y: 5 };
    const startDir = "W";
    const seeds = [{ x: 4, y: 6 }, { x: 3, y: 2 }];
    const bridges = [{ at: { x: 3, y: 3 }, axis: "z" }];
    const props = [
      { kind: "plank-bridge", at: { x: 3, y: 3 }, axis: "z" },
      { kind: "house-blue", at: { x: 7, y: 5 }, facing: "W" },
      { kind: "crates", at: { x: 6, y: 4 } },
      { kind: "crates", at: { x: 6, y: 6 } },
      { kind: "stall", at: { x: 5, y: 6 }, facing: "W" },
      { kind: "house", at: { x: 1, y: 4 }, facing: "S" },
      { kind: "cannon", at: { x: 4, y: 1 }, facing: "S" },
      { kind: "target", at: { x: 4, y: 0 }, facing: "S" },
      { kind: "pines", at: { x: 3, y: 0 } },
      { kind: "pines", at: { x: 5, y: 0 } },
      { kind: "windmill", at: { x: 6, y: 0 }, facing: "S", goalPad, requiredCollected: 2 },
      { kind: "pines", at: { x: 7, y: 0 } },
      { kind: "farm-plot", at: { x: 5, y: 1 }, unlockAt: 1 },
      { kind: "farm-plot", at: { x: 7, y: 1 }, unlockAt: 2, goalPad, requireArrival: true },
      { kind: "pines", at: { x: 7, y: 2 } }
    ];
    const zones = makeZones(grid, (x, y) => {
      if (x >= 5 && y >= 4 && !(x === 5 && y === 6)) return "workshop";
      if (x >= 5 && y <= 2) return "farm";
      if (x <= 4 && y <= 2) return "fort";
      return "plaza";
    });
    return {
      title: "旋转视角 · 朝西跨南北木桥",
      goal: "镜头已旋转 108°，Nova 从东南高台朝西出发！下台阶向左拐入集市拾取种子 #1，再跨南北木桥拾取种子 #2，登上北岸风车高台。",
      grid,
      start,
      startDir,
      goalPad,
      seeds,
      bridges,
      energy: 40,
      limit: 24,
      terrain: {
        version: "1.8",
        heights: {
          "6,5": 1,
          "5,0": 1, "6,0": 1,
          "5,1": 1, "6,1": 1, "7,1": 1,
          "6,2": 1
        },
        stairs: [
          { from: { x: 6, y: 5 }, to: { x: 5, y: 5 } },
          { from: { x: 5, y: 2 }, to: { x: 6, y: 2 } }
        ],
        portals: [],
        switches: [],
        gates: []
      },
      town: {
        version: "2.3",
        diorama: true,
        collectibleKind: "seed",
        zones
      },
      props,
      worldLabels: [
        { at: start, text: "高台 · 朝西" },
        { at: seeds[0], text: "种子 #1" },
        { at: seeds[1], text: "种子 #2" },
        { at: goalPad, text: "风车高台" }
      ],
      refCommands: [
        "move", "move", "left", "move", "collect",
        "right", "move", "right", "move", "move", "move", "move", "collect",
        "right", "move", "move", "move", "left", "move"
      ],
      hints: [
        "Nova 朝西站立时，它的左边是南面，右边是北面，和旋转后的屏幕左右不同！",
        "从东南高台向西走下台阶两格，先左转（向南）取种子 #1，再连续向北跨过木桥到种子 #2。",
        "局部提示：前进 ×2 → 左转 → 前进 → 拾取种子 → 右转 → 前进 → 右转 → 前进 ×4……"
      ]
    };
  }

  function buildScenarioVariant2() {
    // 变体 2（起点朝南 S）：西北高台降阶 -> 连续左右折返 S 弯跨桥 -> 南坡风车高台
    const grid = [
      "_######_",
      "#S#g###_",
      "ssBs####",
      "~~s~~~~~",
      "#ssgB###",
      "#g##ssgg",
      "_####gRg",
      "_####gg_"
    ];
    const goalPad = { x: 6, y: 6 };
    const start = { x: 1, y: 1 };
    const startDir = "S";
    const seeds = [{ x: 2, y: 2 }, { x: 4, y: 4 }];
    const bridges = [{ at: { x: 2, y: 3 }, axis: "z" }];
    const props = [
      { kind: "plank-bridge", at: { x: 2, y: 3 }, axis: "z" },
      { kind: "house-blue", at: { x: 1, y: 0 }, facing: "S" },
      { kind: "crates", at: { x: 0, y: 1 } },
      { kind: "stall", at: { x: 2, y: 1 }, facing: "S" },
      { kind: "house", at: { x: 3, y: 0 }, facing: "S" },
      { kind: "pines", at: { x: 4, y: 1 } },
      { kind: "cannon", at: { x: 3, y: 5 }, facing: "N" },
      { kind: "target", at: { x: 5, y: 4 }, facing: "W" },
      { kind: "pines", at: { x: 6, y: 4 } },
      { kind: "pines", at: { x: 4, y: 6 } },
      { kind: "pines", at: { x: 7, y: 5 } },
      { kind: "farm-plot", at: { x: 5, y: 6 }, unlockAt: 1 },
      { kind: "farm-plot", at: { x: 7, y: 6 }, unlockAt: 2, goalPad, requireArrival: true },
      { kind: "pines", at: { x: 5, y: 7 } },
      { kind: "windmill", at: { x: 6, y: 7 }, facing: "N", goalPad, requiredCollected: 2 }
    ];
    const zones = makeZones(grid, (x, y) => {
      if (y <= 1 && x <= 1) return "workshop";
      if (x >= 5 && y >= 5 && !(x === 5 && y === 5)) return "farm";
      if (x >= 3 && y >= 4 && !(x === 4 && y === 4)) return "fort";
      return "plaza";
    });
    return {
      title: "旋转视角 · 朝南 S 弯登高台",
      goal: "镜头已旋转 108°，Nova 从西北仓库高台朝南出发！沿着 S 形弯道依次穿过集市、木桥、炮塔和台阶，送种到东南风车高台。",
      grid,
      start,
      startDir,
      goalPad,
      seeds,
      bridges,
      energy: 40,
      limit: 23,
      terrain: {
        version: "1.8",
        heights: {
          "1,1": 1,
          "6,5": 1, "7,5": 1,
          "5,6": 1, "6,6": 1, "7,6": 1,
          "5,7": 1, "6,7": 1
        },
        stairs: [
          { from: { x: 1, y: 1 }, to: { x: 1, y: 2 } },
          { from: { x: 5, y: 5 }, to: { x: 6, y: 5 } }
        ],
        portals: [],
        switches: [],
        gates: []
      },
      town: {
        version: "2.3",
        diorama: true,
        collectibleKind: "seed",
        zones
      },
      props,
      worldLabels: [
        { at: start, text: "高台 · 朝南" },
        { at: seeds[0], text: "种子 #1" },
        { at: seeds[1], text: "种子 #2" },
        { at: goalPad, text: "风车高台" }
      ],
      refCommands: [
        "move", "left", "move", "collect",
        "right", "move", "move",
        "left", "move", "move", "collect",
        "right", "move", "left", "move", "move", "right", "move"
      ],
      hints: [
        "Nova 朝南面对河道时，它的左边是东边，右边是西边！",
        "先下台阶向东进集市取种子 #1，再右转南下过木桥；过桥后沿左 → 右 → 左 → 右的 S 弯登台到终点。",
        "局部提示：前进（下台阶）→ 左转 → 前进 → 拾取种子 → 右转 → 前进 ×2（过桥）→ 左转……"
      ]
    };
  }

  function scenario(phase, variant = 0) {
    if (phase !== "challenge") {
      return buildScenarioGuided();
    }
    const idx = ((Number(variant) || 0) % 3 + 3) % 3;
    if (idx === 1) return buildScenarioVariant1();
    if (idx === 2) return buildScenarioVariant2();
    return buildScenarioVariant0();
  }

  function authorCommands(phase, variant = 0) {
    const s = scenario(phase, variant);
    return (s.refCommands || []).map((action, index) => ({
      id: index + 1,
      action
    }));
  }

  function draft(p) {
    p.townDrafts ||= {};
    const taskKey = `${p.phase}-${p.variant}`;
    if (!p.townDrafts[taskKey] || typeof p.townDrafts[taskKey] !== "object") {
      p.townDrafts[taskKey] = { commands: [], selected: null, undo: null, nextId: 1 };
    }
    const d = p.townDrafts[taskKey];
    const clean = [];
    let nextId = 1;
    for (const item of Array.isArray(d.commands) ? d.commands.slice(0, MAX_LIMIT) : []) {
      const action = normalizeAction(item?.action);
      if (!action) continue;
      const rawId = Number(item?.id);
      const id = Number.isInteger(rawId) && rawId > 0 ? rawId : nextId;
      clean.push({ id, action });
      nextId = Math.max(nextId, id + 1);
    }
    d.commands = clean;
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
            foundationDrafts: copy(p.foundationDrafts || {})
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
    }
    p.attempts = (p.attempts || []).filter((a) => a.contentRevision === revision);

    const s = scenario(p.phase, p.variant);
    const independent = p.phase === "challenge";
    const limit = Number.isInteger(options?.limitOverride) && options.limitOverride > 0
      ? options.limitOverride
      : (s.limit || DEFAULT_LIMIT);
    const seedPositions = s.seeds || findTiles(s.grid, "B");
    const required = seedPositions.length;

    const m = {
      ...base,
      lessonNo: LESSON_NO,
      contentRevision: revision,
      lessonMode: "v23-town-relative-turn",
      grid: s.grid,
      startOverride: s.start,
      startDir: s.startDir,
      targetPositions: copy(seedPositions),
      required,
      energy: s.energy,
      limit,
      allowed: [],
      solution: [],
      solutionFn: [],
      routeChoices: [],
      pythonStudio: null,
      functionEnabled: false,
      terrain: s.terrain,
      town: s.town,
      worldProps: copy(s.props),
      worldLabels: copy(s.worldLabels || []),
      semanticConstraints: {
        capability: "relative-turn-diorama",
        initialDirection: s.startDir,
        goalPad: copy(s.goalPad),
        requiredCollected: required,
        requireBothTurns: true,
        cameraIndependent: true,
        limit
      },
      faultDescriptor: null,
      townLessonMeta: {
        title: s.title,
        goalPad: copy(s.goalPad),
        seeds: copy(seedPositions),
        bridges: copy(s.bridges || []),
        windmillAt: copy((s.props || []).find((prop) => prop.kind === "windmill")?.at || null),
        farmPlots: copy((s.props || []).filter((prop) => prop.kind === "farm-plot").map((prop) => ({
          at: prop.at,
          unlockAt: prop.unlockAt,
          requireArrival: Boolean(prop.requireArrival)
        }))),
        decor: copy((s.props || []).filter((prop) => !["plank-bridge", "windmill", "farm-plot"].includes(prop.kind)).map((prop) => ({
          kind: prop.kind,
          at: prop.at
        })))
      },
      early: {
        v18: true,
        independent,
        repairing: false,
        requiresUpload: false,
        key: `${revision}-${p.phase}-${p.variant}`,
        title: s.title,
        goal: s.goal,
        rule: "左转和右转只按 Nova 当前面对的方向决定，转向时原地不动；拾齐 2 袋种子后沿台阶登上风车高台终点，花田就会开花、风车也会加速转动！",
        phaseLabels: ["读懂角色左右", "朝向与 108° 镜头迁移"],
        mainStarter: [],
        functionStarter: [],
        faulty: [],
        targets: copy(seedPositions),
        prediction: { options: [] },
        hints: s.hints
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
      throw new Error("请先从左侧点一条指令卡，加入程序。");
    }
    if (!preview && commands.length > limit) {
      throw new Error(`最多放 ${limit} 张指令卡。`);
    }
    const lines = [];
    const steps = [];
    commands.forEach((command, index) => {
      const action = normalizeAction(command?.action);
      const info = ACTIONS[action];
      if (!info) throw new Error(`第 ${index + 1} 条指令无法识别。`);
      lines.push(info.code);
      steps.push({
        id: `command-${command.id}`,
        commandId: command.id,
        index,
        kind: info.kind,
        action,
        label: info.label,
        code: info.code,
        line: index + 1,
        endLine: index + 1
      });
    });
    return { source: lines.join("\n"), steps };
  }

  function source(m, d) {
    return program(m, d, false).source;
  }

  async function compile(m, d, Sk = root.Sk) {
    const desc = program(m, d, false);
    const runtime = root.CodeQuestPythonRuntime.create({
      Sk,
      initialEnergy: m.energy,
      apiCallLimit: 120,
      allowedFunctions: new Set(["move", "turn_left", "turn_right", "collect"]),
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
      const res = await runtime.compile(desc.source);
      execution = {
        source: desc.source,
        events: res.events,
        finalState: res.finalState,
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

    execution.events = (execution.events || []).map((event) => {
      const step = desc.steps.find((s) => event.line >= s.line && event.line <= s.endLine) || null;
      return {
        ...event,
        programStep: step?.id || null,
        stepLabel: step?.label || ""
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
      collectedKeys: Array.isArray(s.collectedKeys) ? s.collectedKeys.slice() : [],
      ticks: s.ticks
    };
  }

  function directionIndexOf(state, fallbackDir) {
    if (Number.isInteger(state?.direction)) {
      return ((state.direction % 4) + 4) % 4;
    }
    const idx = DIRS.indexOf(state?.directionName || fallbackDir);
    return idx >= 0 ? idx : 1;
  }

  function hasRedundantInPlaceTurns(turnDeltas) {
    if (turnDeltas.length >= 3) return true;
    for (let i = 0; i < turnDeltas.length; i += 1) {
      let net = 0;
      for (let j = i; j < turnDeltas.length; j += 1) {
        net += turnDeltas[j];
        if (j - i + 1 >= 2 && ((net % 4) + 4) % 4 === 0) {
          return true;
        }
      }
    }
    return false;
  }

  function analyzeTurnEvents(events, m) {
    const turns = [];
    let inPlaceGroup = [];
    let hasRedundantSpin = false;

    const flushGroup = () => {
      if (inPlaceGroup.length && hasRedundantInPlaceTurns(inPlaceGroup)) {
        hasRedundantSpin = true;
      }
      inPlaceGroup = [];
    };

    events.forEach((event, index) => {
      if (event.type === "move" || event.type === "teleport") {
        flushGroup();
        return;
      }
      if (event.type !== "turn") return;

      const prevState = index > 0
        ? events[index - 1].state
        : {
            x: m.startOverride.x,
            y: m.startOverride.y,
            directionName: m.startDir,
            direction: DIRS.indexOf(m.startDir)
          };
      const afterState = event.state || {};
      const fromDir = event.transition?.from?.direction || prevState.directionName || DIRS[directionIndexOf(prevState, m.startDir)];
      const toDir = event.transition?.to?.direction || afterState.directionName || DIRS[directionIndexOf(afterState, m.startDir)];
      const fromIdx = DIRS.indexOf(fromDir);
      const toIdx = DIRS.indexOf(toDir);
      const stepDelta = fromIdx >= 0 && toIdx >= 0 ? (((toIdx - fromIdx) % 4) + 4) % 4 : 0;
      const turnKind = stepDelta === 3 ? "left" : stepDelta === 1 ? "right" : null;
      const stayed = Boolean(
        Number.isFinite(Number(afterState.x))
        && Number.isFinite(Number(afterState.y))
        && Number(afterState.x) === Number(prevState.x)
        && Number(afterState.y) === Number(prevState.y)
        && (!event.transition || (
          Number(event.transition.from?.x) === Number(event.transition.to?.x)
          && Number(event.transition.from?.y) === Number(event.transition.to?.y)
        ))
      );

      if (turnKind === "left") inPlaceGroup.push(-1);
      else if (turnKind === "right") inPlaceGroup.push(1);

      turns.push({
        line: event.line,
        kind: turnKind,
        fromDir,
        toDir,
        x: afterState.x,
        y: afterState.y,
        stayed
      });
    });
    flushGroup();

    const leftTurnCount = turns.filter((t) => t.kind === "left").length;
    const rightTurnCount = turns.filter((t) => t.kind === "right").length;
    const allTurnsStayedInPlace = turns.length > 0 && turns.every((t) => t.stayed);

    return {
      turns,
      turnCount: turns.length,
      leftTurnCount,
      rightTurnCount,
      firstTurn: turns[0]?.kind || null,
      turnStayed: allTurnsStayedInPlace,
      hasRedundantSpin
    };
  }

  function assess(m, d, execution, assisted = false) {
    const rawEvents = execution?.events || [];
    const events = rawEvents.map((event) => ({ ...event, state: compactState(event.state) }));
    const finalState = execution?.finalState || {};
    const collectedKeys = Array.isArray(finalState.collectedKeys) ? finalState.collectedKeys : [];
    const targets = m.targetPositions || [];
    const goalPad = m.townLessonMeta?.goalPad || m.semanticConstraints?.goalPad;

    const collectedAll = targets.length > 0
      && collectedKeys.length >= Number(m.required || targets.length)
      && targets.every((pt) => collectedKeys.includes(`${pt.x},${pt.y}`));
    const atGoal = Boolean(
      goalPad
      && Number.isFinite(Number(finalState.x))
      && Number.isFinite(Number(finalState.y))
      && Number(finalState.x) === Number(goalPad.x)
      && Number(finalState.y) === Number(goalPad.y)
    );
    const worldSuccess = !execution?.error && collectedAll && atGoal;

    const turnAnalysis = analyzeTurnEvents(events, m);
    const conceptSuccess = turnAnalysis.leftTurnCount >= 1
      && turnAnalysis.rightTurnCount >= 1
      && turnAnalysis.turnStayed
      && !turnAnalysis.hasRedundantSpin;

    const failEvent = [...events].reverse().find(
      (e) => e.failure || e.failureKind || e.type === "collision-fail" || e.type === "fall" || e.type === "action-fail"
    );
    const errorCode = failEvent?.failureKind || failEvent?.failure || (failEvent?.type === "collision-fail" ? "collision-fail" : "");

    let failure = execution?.error || "";
    if (!failure && !collectedAll) {
      failure = `还有种子没有拾取（已拾取 ${collectedKeys.length} / ${targets.length} 袋），请检查路线是否漏了种子袋。`;
    } else if (!failure && !atGoal) {
      failure = "种子都拾取了，但 Nova 还没有停在风车高台终点。";
    } else if (!failure && !conceptSuccess) {
      if (turnAnalysis.hasRedundantSpin) {
        failure = "到达终点了，但途中包含多余的原地整圈或抵消空转，请去掉多余转向。";
      } else {
        failure = "终点已到达，但还没有在有效转向中同时留下至少 1 次左转与 1 次右转的原地转身证据。";
      }
    }

    const model = { commands: copy((d.commands || []).map((c) => ({ action: normalizeAction(c.action) }))) };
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
      initialDirection: m.startDir,
      firstTurn: turnAnalysis.firstTurn,
      turnStayed: turnAnalysis.turnStayed,
      turnEvidence: {
        collectedCount: collectedKeys.length,
        requiredCount: targets.length,
        collectedAll,
        atGoal,
        leftTurnCount: turnAnalysis.leftTurnCount,
        rightTurnCount: turnAnalysis.rightTurnCount,
        turnCount: turnAnalysis.turnCount,
        turnStayed: turnAnalysis.turnStayed,
        hasRedundantSpin: turnAnalysis.hasRedundantSpin,
        bloomedPlots: (collectedKeys.length >= 1 ? 1 : 0) + (collectedKeys.length >= 2 && atGoal ? 1 : 0),
        windmillFast: collectedAll && atGoal
      },
      source: execution?.source || "",
      events: copy(events),
      program: [],
      routeProgram: [],
      path: [],
      trace: [],
      programModel: model,
      programVersion: E().canonical(model),
      ruleVersion: E().canonical({
        capability: "relative-turn-diorama",
        requireBothTurns: true,
        requiredCollected: requiredOrDefault(m)
      }),
      practiceOnly: false,
      targetOrderCorrect: true,
      predictionCorrect: true
    };
  }

  function requiredOrDefault(m) {
    return Number(m?.required || m?.targetPositions?.length || 2);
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

  function edit(m, p, { action, field, value, limitOverride } = {}) {
    void field;
    const d = draft(p);
    const limit = Number.isInteger(limitOverride) && limitOverride > 0
      ? limitOverride
      : (Number.isInteger(m?.limit) && m.limit > 0 ? m.limit : DEFAULT_LIMIT);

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
      const normalized = normalizeAction(value);
      if (!normalized) return { reset: false, notice: "" };
      const index = d.commands.findIndex((c) => c.id === d.selected);
      if (index < 0 && d.commands.length >= limit) {
        return { reset: false, notice: `最多放 ${limit} 张指令卡。` };
      }
      remember(d);
      const command = { id: index >= 0 ? d.commands[index].id : d.nextId++, action: normalized };
      if (index >= 0) d.commands.splice(index, 1, command);
      else d.commands.push(command);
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
      return `Nova 当前朝${DIR_LABELS[m.startDir] || "东"}：用 前进、左转、右转、拾取种子 集齐 2 袋种子后登上风车高台。`;
    }
    if (!attempt.success) {
      if (attempt.errorCode === "empty-collect") {
        return "这里没有种子袋！先数清到种子格前的步数，确认转向方向再拾取。";
      }
      if (attempt.errorCode === "duplicate-collect") {
        return "这袋种子已经拾取过了，每个种子格只需要拾取一次。";
      }
      if (/台阶/.test(attempt.failure || "")) {
        return "高台和地面之间必须沿台阶上下，请检查转弯位置和步数。";
      }
      if (["terrain", "collision-fail", "wall", "side-edge"].includes(attempt.errorCode) || /没有可通行的地面/.test(attempt.failure || "")) {
        return "Nova 走到了不可通行的河边或木箱，请检查上次左转/右转是否以 Nova 的朝向为准。";
      }
      return attempt.failure || "再检查转向与路线，确保拾齐 2 袋种子并到达风车高台终点。";
    }
    if (p.mastered) {
      return "本课已掌握！你已经在 108° 旋转视角与不同初始朝向下，准确运用相对左转与右转点亮风车谷。";
    }
    if (m.early?.independent) {
      return attempt.assisted || p.assisted
        ? "借助参考程序或强提示完成了本图，点「换一个等价版本」独立完成即可掌握。"
        : "迁移完成！你没有被 108° 旋转后的屏幕方向误导。";
    }
    return attempt.assisted
      ? "风车谷花田已开、风车转起来了！但本图用过提示，点「下一步：朝向与 108° 镜头迁移」独立完成即可掌握。"
      : "花田开出黄花、风车也加速转起来了！接着进入「朝向与 108° 镜头迁移」挑战新方向。";
  }

  function reference(m, p) {
    const d = draft(p);
    d.commands = authorCommands(p.phase, p.variant);
    d.nextId = d.commands.length + 1;
    d.selected = null;
    d.undo = null;
    E().expose(p, m, 3, true);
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
    render: (m, p, context) => root.CodeQuestTownV23Lesson02UI.render(m, p, context),
    builder: (m, p, context) => root.CodeQuestTownV23Lesson02UI.builder(m, p, context),
    edit,
    feedback,
    reference
  };

  root.CodeQuestTownV23Lesson02 = {
    LESSON_NO,
    VERSION_KEY,
    revision,
    DEFAULT_LIMIT,
    MAX_LIMIT,
    ALLOWED_COMMANDS,
    ACTIONS,
    DIR_LABELS,
    scenario,
    authorCommands,
    program,
    ...adapter
  };

  root.CodeQuestStructuredLessons.registerVariant(VERSION_KEY, LESSON_NO, adapter);
})(typeof globalThis !== "undefined" ? globalThis : window);
