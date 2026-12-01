// 归属工单：10c · v2.2 第 3 课：去集市取面包·路线成本规划（山谷全岛升级版）
// PRD 第 5 节对应行：| 3 | 路线成本 | 去集市：平路还是台阶捷径 | — | 预测的路线成本与实际一致 | 以为台阶要多算步数 |
(function (root) {
  "use strict";

  const LESSON_NO = 3;
  const revision = "2.2-03.2";
  const LIMIT = 20;
  const ALLOWED = ["move", "left", "right", "collect"];
  const PLAN_IDS = ["stair", "flat"];

  const ACTIONS = {
    move: { label: "前进", code: "move()", kind: "move" },
    left: { label: "左转", code: "turn_left()", kind: "turn" },
    right: { label: "右转", code: "turn_right()", kind: "turn" },
    collect: { label: "拾取面包", code: "collect()", kind: "collect" }
  };

  const E = () => root.CodeQuestEvidence;
  const copy = (value) => E().clone(value);

  function normalizeAction(value) {
    const raw = String(value || "").trim();
    if (raw === "turn_left") return "left";
    if (raw === "turn_right") return "right";
    return ALLOWED.includes(raw) ? raw : null;
  }

  function makeCoordSet(coords) {
    return coords.map(([x, y]) => `${x},${y}`);
  }

  function buildIslandHeights(grid, walkableH0, walkableH1, highHillH2) {
    const h0Set = new Set(makeCoordSet(walkableH0));
    const h1Set = new Set(makeCoordSet(walkableH1));
    const h2Set = new Set(makeCoordSet(highHillH2));
    const out = {};

    for (let y = 0; y < grid.length; y += 1) {
      const row = grid[y] || "";
      for (let x = 0; x < row.length; x += 1) {
        const tile = row[x];
        if (tile === "_" || tile === " " || tile === "~" || tile === "#") continue;
        const key = `${x},${y}`;
        if (h0Set.has(key)) continue;
        if (h1Set.has(key)) {
          out[key] = 1;
        } else if (h2Set.has(key)) {
          out[key] = 2;
        } else {
          out[key] = 1;
        }
      }
    }
    return out;
  }

  function extractLandmarks(props) {
    const list = [];
    for (const item of props || []) {
      if (!item?.at || item.kind === "plank-bridge") continue;
      list.push({ kind: item.kind, at: { x: item.at.x, y: item.at.y } });
    }
    return list;
  }

  /**
   * Build Map A (10x7 full valley island — guided moves=min, challenge V0 total=min):
   * - stair: hillside grass + stone stairs (4,3)->(5,3), 10 moves + 5 turns + 1 collect = 16
   * - flat: warm sand riverside street across 2 wooden bridges (5,5) & (8,3), 12 moves + 2 turns + 1 collect = 15
   */
  function buildMapA(objective) {
    const grid = [
      "_gggggggg_",
      "gggggggBsg",
      "ggggggggsg",
      "ggggsg~~s~",
      "gg#g#~~ssg",
      "gSsssssssg",
      "_gggg~ggg_"
    ];
    const start = { x: 1, y: 5 };
    const target = { x: 7, y: 1 };
    const houseAt = { x: 0, y: 5 };
    const stallAt = { x: 8, y: 0 };
    const bakeryAt = { x: 7, y: 0 };
    const shopAt = { x: 6, y: 1 };
    const windmillAt = { x: 3, y: 1 };
    const bridges = [
      { at: { x: 5, y: 5 }, axis: "x" },
      { at: { x: 8, y: 3 }, axis: "z" }
    ];

    const sharedCoords = [[1, 5], [2, 5], [3, 5]];
    const stairH0 = [[3, 4], [3, 3], [4, 3]];
    const stairH1 = [[5, 3], [5, 2], [6, 2], [7, 2]];
    const flatH0 = [[4, 5], [5, 5], [6, 5], [7, 5], [8, 5], [8, 4], [8, 3], [8, 2], [8, 1]];
    const highHillH2 = [[4, 2], [5, 1], [6, 1], [5, 0], [6, 0], [7, 0], [8, 0]];

    const heights = buildIslandHeights(
      grid,
      [...sharedCoords, ...stairH0, ...flatH0],
      [...stairH1, [target.x, target.y]],
      highHillH2
    );
    const stairs = [
      { from: { x: 4, y: 3 }, to: { x: 5, y: 3 } },
      { from: { x: 8, y: 1 }, to: { x: 7, y: 1 } }
    ];
    const stairExclusive = makeCoordSet([...stairH0, ...stairH1]);
    const flatExclusive = makeCoordSet(flatH0);

    const props = [
      ...bridges.map((b) => ({ kind: "plank-bridge", at: copy(b.at), axis: b.axis })),
      { kind: "house", at: copy(houseAt), facing: "N" },
      { kind: "house-blue", at: { x: 1, y: 3 } },
      { kind: "windmill", at: copy(windmillAt), goalPad: copy(target), requiredCollected: 1 },
      { kind: "pines", at: { x: 1, y: 1 } },
      { kind: "pines", at: { x: 4, y: 2 } },
      { kind: "pines", at: { x: 5, y: 0 } },
      { kind: "crates", at: { x: 2, y: 2 } },
      { kind: "farm-plot", at: { x: 3, y: 6 }, goalPad: copy(target), requiredCollected: 1, requireArrival: true },
      { kind: "farm-plot", at: { x: 6, y: 6 }, goalPad: copy(target), requiredCollected: 1, requireArrival: true },
      { kind: "stall", at: { x: 7, y: 4 }, facing: "N" },
      { kind: "bakery", at: copy(bakeryAt) },
      { kind: "shop-live", at: copy(shopAt), facing: "N", stocked: true },
      { kind: "stall", at: copy(stallAt) }
    ];

    const routes = {
      stair: {
        id: "stair",
        label: "石阶捷径",
        summary: "穿绿地风车坡、登石阶高台直达面包房广场。",
        commands: [
          "move", "move", "left", "move", "move", "right", "move", "move",
          "left", "move", "right", "move", "move", "left", "move", "collect"
        ],
        moves: 10,
        turns: 5,
        total: 16
      },
      flat: {
        id: "flat",
        label: "河岸平路",
        summary: "沿暖沙河岸街跨两座木桥绕进集市广场。",
        commands: [
          "move", "move", "move", "move", "move", "move", "move", "left",
          "move", "move", "move", "move", "left", "move", "collect"
        ],
        moves: 12,
        turns: 2,
        total: 15
      }
    };

    const isMoves = objective === "moves";
    return {
      title: isMoves ? "去集市取面包" : "集市路线：全部指令最少",
      goal: isMoves
        ? "小镇山谷通往面包房有两条路：先选出「前进次数最少」的路线，再编排程序到集市广场拾取面包。"
        : "新委托目标改为「全部指令最少」：把前进、转向和拾取全部算进去，比较石阶捷径与河岸双桥后重选并编程。",
      grid,
      start,
      startDir: "E",
      target,
      houseAt,
      stallAt,
      bakeryAt,
      shopAt,
      windmillAt,
      bridges,
      sharedCoords: makeCoordSet(sharedCoords),
      props,
      stairLabelAt: { x: 5, y: 3 },
      flatLabelAt: { x: 8, y: 3 },
      terrain: {
        version: "1.8",
        heights,
        stairs,
        portals: [],
        switches: [],
        gates: []
      },
      objective,
      expectedRoutes: isMoves ? ["stair"] : ["flat"],
      stairExclusive,
      flatExclusive,
      routes,
      hints: isMoves
        ? [
            "分别数一数绿地石阶捷径与暖沙河岸双桥各有几次「前进」；踏上石阶那一格只算 1 次前进。",
            "目标是「前进次数最少」时，不用把转向算进前进次数里；先在上方选中对应路线卡片。",
            "本图石阶捷径 10 次前进、5 次转向（共 16 条）；河岸平路 12 次前进、2 次转向（共 15 条）。应选「石阶捷径」。"
          ]
        : [
            "目标变成「全部指令最少」了：前进、左转、右转和拾取面包每一张卡都要算 1 条。",
            "算总卡数时，山坡石阶需要多次折返转向，河岸双桥虽然路更长但只转 2 次。",
            "本图河岸平路 12+2+1=15 条 < 石阶捷径 10+5+1=16 条。应选「河岸平路」。"
          ]
    };
  }

  /**
   * Build Map B (10x8 full valley island — challenge V1 tie: 16 = 16):
   * - stair: northern windmill slope + southbound stair (5,2)->(5,3), 10 moves + 5 turns + 1 collect = 16
   * - flat: riverside double bridge (5,5) & (7,4) + north market entry (6,1)->(6,2), 12 moves + 3 turns + 1 collect = 16
   */
  function buildMapB() {
    const grid = [
      "_gggggggg_",
      "ggggggssgg",
      "gggsggBsgg",
      "gggggggsgg",
      "gg#g#~~s~~",
      "gSssssssgg",
      "ggggg~gggg",
      "_gggg~ggg_"
    ];
    const start = { x: 1, y: 5 };
    const target = { x: 6, y: 2 };
    const houseAt = { x: 0, y: 5 };
    const stallAt = { x: 5, y: 1 };
    const bakeryAt = { x: 6, y: 0 };
    const shopAt = { x: 7, y: 0 };
    const windmillAt = { x: 2, y: 1 };
    const bridges = [
      { at: { x: 5, y: 5 }, axis: "x" },
      { at: { x: 7, y: 4 }, axis: "z" }
    ];

    const sharedCoords = [[1, 5], [2, 5], [3, 5]];
    const stairH0 = [[3, 4], [3, 3], [3, 2], [4, 2], [5, 2]];
    const stairH1 = [[5, 3], [6, 3]];
    const flatH0 = [[4, 5], [5, 5], [6, 5], [7, 5], [7, 4], [7, 3], [7, 2], [7, 1], [6, 1]];
    const highHillH2 = [[4, 3], [5, 1], [5, 0], [6, 0], [7, 0], [8, 0]];

    const heights = buildIslandHeights(
      grid,
      [...sharedCoords, ...stairH0, ...flatH0],
      [...stairH1, [target.x, target.y]],
      highHillH2
    );
    const stairs = [
      { from: { x: 5, y: 2 }, to: { x: 5, y: 3 } },
      { from: { x: 6, y: 1 }, to: { x: 6, y: 2 } }
    ];
    const stairExclusive = makeCoordSet([...stairH0, ...stairH1]);
    const flatExclusive = makeCoordSet(flatH0);

    const props = [
      ...bridges.map((b) => ({ kind: "plank-bridge", at: copy(b.at), axis: b.axis })),
      { kind: "house", at: copy(houseAt), facing: "N" },
      { kind: "house-blue", at: { x: 1, y: 3 } },
      { kind: "windmill", at: copy(windmillAt), goalPad: copy(target), requiredCollected: 1 },
      { kind: "pines", at: { x: 1, y: 1 } },
      { kind: "pines", at: { x: 4, y: 3 } },
      { kind: "pines", at: { x: 4, y: 0 } },
      { kind: "pines", at: { x: 8, y: 1 } },
      { kind: "crates", at: { x: 2, y: 2 } },
      { kind: "farm-plot", at: { x: 3, y: 6 }, goalPad: copy(target), requiredCollected: 1, requireArrival: true },
      { kind: "farm-plot", at: { x: 6, y: 6 }, goalPad: copy(target), requiredCollected: 1, requireArrival: true },
      { kind: "farm-plot", at: { x: 8, y: 2 }, goalPad: copy(target), requiredCollected: 1, requireArrival: true },
      { kind: "bakery", at: copy(bakeryAt) },
      { kind: "shop-live", at: copy(shopAt), stocked: true },
      { kind: "stall", at: copy(stallAt), facing: "N" },
      { kind: "stall", at: { x: 8, y: 0 } }
    ];

    const routes = {
      stair: {
        id: "stair",
        label: "石阶捷径",
        summary: "绕过风车绿坡南下登石阶进面包广场。",
        commands: [
          "move", "move", "left", "move", "move", "move", "right", "move",
          "move", "right", "move", "left", "move", "left", "move", "collect"
        ],
        moves: 10,
        turns: 5,
        total: 16
      },
      flat: {
        id: "flat",
        label: "河岸平路",
        summary: "沿暖沙河堤连过两座木桥从北侧入集市。",
        commands: [
          "move", "move", "move", "move", "move", "move", "left", "move",
          "move", "move", "move", "left", "move", "left", "move", "collect"
        ],
        moves: 12,
        turns: 3,
        total: 16
      }
    };

    return {
      title: "集市路线：等成本一致执行",
      goal: "风车坡石阶与河岸双桥现在都需要 16 条指令（10+5+1 与 12+3+1）。任选一条作为计划，实跑路线必须与计划一致且不浪费指令。",
      grid,
      start,
      startDir: "E",
      target,
      houseAt,
      stallAt,
      bakeryAt,
      shopAt,
      windmillAt,
      bridges,
      sharedCoords: makeCoordSet(sharedCoords),
      props,
      stairLabelAt: { x: 5, y: 3 },
      flatLabelAt: { x: 7, y: 4 },
      terrain: {
        version: "1.8",
        heights,
        stairs,
        portals: [],
        switches: [],
        gates: []
      },
      objective: "tie",
      expectedRoutes: ["stair", "flat"],
      stairExclusive,
      flatExclusive,
      routes,
      hints: [
        "本图两条路线的总指令数相等（都是 16 条），先决定走风车石阶还是河岸双桥，再写对应的程序。",
        "不要选「石阶捷径」却走去「河岸平路」，也不要在半途多加无效动作。",
        "石阶捷径 10 前进 + 5 转向 + 1 拾取 = 16 条；河岸平路 12 前进 + 3 转向 + 1 拾取 = 16 条，任选一侧按最优步数走即可。"
      ]
    };
  }

  /**
   * Build Map C (10x7 full valley island — challenge V2 moves=min, westbound mirrored creek & terrace):
   * - stair: east hillside + northbound stair (4,3)->(4,2), 8 moves + 5 turns + 1 collect = 14
   * - flat: westbound riverside street across 2 bridges (3,5) & (2,3), 10 moves + 2 turns + 1 collect = 13
   */
  function buildMapC() {
    const grid = [
      "_gggggggg_",
      "ggsBgggggg",
      "ggssgggggg",
      "~~s~sggggg",
      "ggs~#s#sgg",
      "ggsssssSgg",
      "_gg~ggggg_"
    ];
    const start = { x: 7, y: 5 };
    const target = { x: 3, y: 1 };
    const houseAt = { x: 7, y: 4 };
    const stallAt = { x: 2, y: 0 };
    const bakeryAt = { x: 3, y: 0 };
    const shopAt = { x: 4, y: 1 };
    const windmillAt = { x: 6, y: 2 };
    const bridges = [
      { at: { x: 3, y: 5 }, axis: "x" },
      { at: { x: 2, y: 3 }, axis: "z" }
    ];

    const sharedCoords = [[7, 5], [6, 5], [5, 5]];
    const stairH0 = [[5, 4], [5, 3], [4, 3]];
    const stairH1 = [[4, 2], [3, 2]];
    const flatH0 = [[4, 5], [3, 5], [2, 5], [2, 4], [2, 3], [2, 2], [2, 1]];
    const highHillH2 = [[5, 2], [4, 1], [2, 0], [3, 0], [4, 0]];

    const heights = buildIslandHeights(
      grid,
      [...sharedCoords, ...stairH0, ...flatH0],
      [...stairH1, [target.x, target.y]],
      highHillH2
    );
    const stairs = [
      { from: { x: 4, y: 3 }, to: { x: 4, y: 2 } },
      { from: { x: 2, y: 1 }, to: { x: 3, y: 1 } }
    ];
    const stairExclusive = makeCoordSet([...stairH0, ...stairH1]);
    const flatExclusive = makeCoordSet(flatH0);

    const props = [
      ...bridges.map((b) => ({ kind: "plank-bridge", at: copy(b.at), axis: b.axis })),
      { kind: "house", at: copy(houseAt) },
      { kind: "house-blue", at: { x: 8, y: 4 } },
      { kind: "windmill", at: copy(windmillAt), goalPad: copy(target), requiredCollected: 1 },
      { kind: "pines", at: { x: 5, y: 2 } },
      { kind: "pines", at: { x: 7, y: 1 } },
      { kind: "pines", at: { x: 8, y: 2 } },
      { kind: "pines", at: { x: 4, y: 0 } },
      { kind: "crates", at: { x: 6, y: 3 } },
      { kind: "farm-plot", at: { x: 1, y: 5 }, goalPad: copy(target), requiredCollected: 1, requireArrival: true },
      { kind: "farm-plot", at: { x: 5, y: 6 }, goalPad: copy(target), requiredCollected: 1, requireArrival: true },
      { kind: "stall", at: { x: 1, y: 4 }, facing: "N" },
      { kind: "bakery", at: copy(bakeryAt) },
      { kind: "shop-live", at: copy(shopAt), stocked: true },
      { kind: "stall", at: copy(stallAt) }
    ];

    const routes = {
      stair: {
        id: "stair",
        label: "石阶捷径",
        summary: "向北穿风车坡、登朝北石阶直切西集市。",
        commands: [
          "move", "move", "right", "move", "move", "left", "move",
          "right", "move", "left", "move", "right", "move", "collect"
        ],
        moves: 8,
        turns: 5,
        total: 14
      },
      flat: {
        id: "flat",
        label: "河岸平路",
        summary: "继续向西跨过溪流双桥绕进西侧面包广场。",
        commands: [
          "move", "move", "move", "move", "move", "right",
          "move", "move", "move", "move", "right", "move", "collect"
        ],
        moves: 10,
        turns: 2,
        total: 13
      }
    };

    return {
      title: "西行河谷：前进次数最少",
      goal: "换到西行新河谷了！高台石阶与木桥方向都已翻转，目标回到「前进次数最少」，先比较前进次数再编程。",
      grid,
      start,
      startDir: "W",
      target,
      houseAt,
      stallAt,
      bakeryAt,
      shopAt,
      windmillAt,
      bridges,
      sharedCoords: makeCoordSet(sharedCoords),
      props,
      stairLabelAt: { x: 4, y: 2 },
      flatLabelAt: { x: 2, y: 3 },
      terrain: {
        version: "1.8",
        heights,
        stairs,
        portals: [],
        switches: [],
        gates: []
      },
      objective: "moves",
      expectedRoutes: ["stair"],
      stairExclusive,
      flatExclusive,
      routes,
      hints: [
        "Nova 这一次从东侧村口朝西出发，先分别数清山坡石阶与西岸双桥各需要几次「前进」。",
        "高台上的石阶走上去仍只算 1 次前进，不额外加步数；目标是「前进次数最少」。",
        "本图石阶捷径 8 次前进、5 次转向（共 14 条）；河岸平路 10 次前进、2 次转向（共 13 条）。应选「石阶捷径」。"
      ]
    };
  }

  function scenario(phase, variant = 0) {
    if (phase !== "challenge") {
      return buildMapA("moves");
    }
    const idx = ((Number(variant) || 0) % 3 + 3) % 3;
    if (idx === 0) return buildMapA("total");
    if (idx === 1) return buildMapB();
    return buildMapC();
  }

  function programModel(d) {
    return {
      commands: (d.commands || []).map((c) => ({ id: c.id, action: c.action })),
      plan: d.plan || null
    };
  }

  function draft(p) {
    const phase = p?.phase || "guided";
    const variant = Number.isInteger(Number(p?.variant)) ? Number(p.variant) : 0;
    const taskKey = `${phase}-${variant}`;
    p.townDrafts ||= {};
    if (!p.townDrafts[taskKey] || typeof p.townDrafts[taskKey] !== "object") {
      p.townDrafts[taskKey] = {
        commands: [],
        selected: null,
        undo: null,
        nextId: 1,
        plan: null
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
      cleanCommands.push({ id, action });
      nextId = Math.max(nextId, id + 1);
    }
    d.commands = cleanCommands;
    d.nextId = Math.max(Number(d.nextId) || 1, nextId);
    if (!d.commands.some((c) => c.id === d.selected)) d.selected = null;
    if (!PLAN_IDS.includes(d.plan)) d.plan = null;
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
            guidedEvidence: copy(p.guidedEvidence || null),
            repairEvidence: copy(p.repairEvidence || null),
            transferEvidence: copy(p.transferEvidence || {}),
            townDrafts: copy(p.townDrafts || {}),
            navigationDrafts: copy(p.navigationDrafts || {})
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
    const limit = Number.isInteger(override) && override > 0 ? override : LIMIT;

    const m = {
      ...base,
      lessonNo: LESSON_NO,
      contentRevision: revision,
      lessonMode: "v22-town-navigation-03",
      grid: s.grid,
      startOverride: copy(s.start),
      startDir: s.startDir,
      targetPositions: [copy(s.target)],
      required: 1,
      energy: 48,
      terrain: copy(s.terrain),
      town: {
        version: "2.2",
        collectibleKind: "bread"
      },
      worldProps: copy(s.props),
      worldLabels: [
        { at: copy(s.start), text: s.startDir === "W" ? "村口 · 朝西" : "村口 · 朝东" },
        { at: copy(s.stairLabelAt), text: "石阶捷径" },
        { at: copy(s.flatLabelAt), text: "河岸双桥" },
        { at: copy(s.target), text: "集市面包" }
      ],
      allowed: [],
      limit,
      solution: [],
      solutionFn: [],
      routeChoices: [],
      pythonStudio: null,
      functionEnabled: false,
      semanticConstraints: {
        capability: "route-cost",
        objective: s.objective,
        expectedRoutes: copy(s.expectedRoutes),
        limit
      },
      faultDescriptor: null,
      navigation: {
        start: copy(s.start),
        startDir: s.startDir,
        target: copy(s.target),
        houseAt: copy(s.houseAt),
        stallAt: copy(s.stallAt),
        bakeryAt: copy(s.bakeryAt),
        shopAt: copy(s.shopAt),
        windmillAt: copy(s.windmillAt),
        bridges: copy(s.bridges),
        landmarks: extractLandmarks(s.props),
        sharedCoords: s.sharedCoords.slice(),
        objective: s.objective,
        expectedRoutes: copy(s.expectedRoutes),
        stairExclusive: s.stairExclusive.slice(),
        flatExclusive: s.flatExclusive.slice(),
        routes: copy(s.routes)
      },
      early: {
        v18: true,
        independent: p.phase === "challenge",
        repairing: false,
        requiresUpload: false,
        key: `${revision}-${p.phase}-${p.variant}`,
        title: s.title,
        goal: s.goal,
        rule: "成本按真实指令卡计数：前进、转向、拾取各算 1 条；走上石阶与跨过木桥都只算 1 次前进。",
        mainStarter: [],
        functionStarter: [],
        faulty: [],
        phaseLabels: ["比较路线成本", "优化目标迁移"],
        targets: [{ ...copy(s.target), label: "集市面包" }],
        prediction: { options: [] },
        hints: s.hints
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

  function describeProgram(m, d, preview = false) {
    const commands = Array.isArray(d?.commands) ? d.commands : [];
    const limit = Number.isInteger(m?.limit) && m.limit > 0 ? m.limit : LIMIT;
    if (!preview && !commands.length) {
      throw new Error("先从左侧点击一条指令卡，加入我的程序。");
    }
    if (!preview && !PLAN_IDS.includes(d?.plan)) {
      throw new Error("请先在上方选择你计划走的路线（石阶捷径或河岸平路）。");
    }
    if (!preview && commands.length > limit) {
      throw new Error(`最多放 ${limit} 张指令卡。`);
    }

    const lines = [];
    const steps = [];
    commands.forEach((item, index) => {
      const info = ACTIONS[item.action];
      if (!info) throw new Error(`第 ${index + 1} 条指令无效。`);
      lines.push(info.code);
      steps.push({
        id: `command-${item.id}`,
        commandId: item.id,
        index,
        kind: item.action,
        label: info.label,
        code: info.code,
        line: index + 1,
        endLine: index + 1
      });
    });
    return { source: lines.join("\n"), steps };
  }

  function source(m, d, preview = false) {
    return describeProgram(m, d, preview).source;
  }

  async function compile(m, d, Sk = root.Sk) {
    const desc = describeProgram(m, d, false);
    const runtime = root.CodeQuestPythonRuntime.create({
      Sk,
      initialEnergy: m.energy,
      apiCallLimit: 120,
      allowedFunctions: new Set(["move", "turn_left", "turn_right", "collect"]),
      languageFeatures: [],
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
      ticks: s.ticks,
      gates: s.gates ? { ...s.gates } : {}
    };
  }

  function detectIdleSpin(events, startDir) {
    let seenDirs = new Set([startDir]);
    let inBurst = false;
    let lastDir = startDir;

    for (const event of events) {
      if (event.type === "turn") {
        const nextDir = event.state?.directionName;
        if (!inBurst) {
          seenDirs = new Set([lastDir]);
          inBurst = true;
        }
        if (!nextDir || seenDirs.has(nextDir)) {
          return true;
        }
        seenDirs.add(nextDir);
        lastDir = nextDir;
      } else {
        inBurst = false;
        if (event.state?.directionName) {
          lastDir = event.state.directionName;
        }
        seenDirs = new Set([lastDir]);
      }
    }
    return false;
  }

  function classifyRoute(m, events, worldSuccess) {
    const visited = new Set([`${m.startOverride.x},${m.startOverride.y}`]);
    for (const event of events) {
      if (event.type === "move" && Number.isInteger(event.state?.x) && Number.isInteger(event.state?.y)) {
        visited.add(`${event.state.x},${event.state.y}`);
      }
    }
    const stairEx = m.navigation?.stairExclusive || [];
    const flatEx = m.navigation?.flatExclusive || [];
    const touchedStair = stairEx.some((k) => visited.has(k));
    const touchedFlat = flatEx.some((k) => visited.has(k));
    const allStair = stairEx.every((k) => visited.has(k));
    const allFlat = flatEx.every((k) => visited.has(k));

    if (touchedStair && !touchedFlat && (!worldSuccess || allStair)) {
      return { actualRoute: "stair", touchedStair, touchedFlat, visited: [...visited] };
    }
    if (touchedFlat && !touchedStair && (!worldSuccess || allFlat)) {
      return { actualRoute: "flat", touchedStair, touchedFlat, visited: [...visited] };
    }
    return { actualRoute: "custom", touchedStair, touchedFlat, visited: [...visited] };
  }

  function assess(m, d, execution, assisted = false) {
    const rawEvents = execution.events || [];
    const events = rawEvents.map((event) => ({ ...event, state: compactState(event.state) }));
    const final = execution.finalState || {};
    const target = m.targetPositions[0];
    const atTarget = final.x === target.x && final.y === target.y;
    const collected = Array.isArray(final.collectedKeys) && final.collectedKeys.length === 1;
    const worldSuccess = !execution.error && collected && atTarget;

    const moves = events.filter((e) => e.type === "move").length;
    const turns = events.filter((e) => e.type === "turn").length;
    const collects = events.filter((e) => e.type === "collect").length;
    const total = moves + turns + collects;

    const routeCheck = classifyRoute(m, events, worldSuccess);
    const actualRoute = routeCheck.actualRoute;
    const routes = m.navigation.routes;
    const selectedRoute = routes[actualRoute] || null;
    const objective = m.navigation.objective;
    const expectedRoutes = m.navigation.expectedRoutes;

    const hasIdleSpin = detectIdleSpin(events, m.startDir);
    const collectIdx = events.findIndex((e) => e.type === "collect");
    const hasPostCollectAction = collectIdx >= 0 && collectIdx < events.length - 1;

    const planMatched = Boolean(d.plan && actualRoute === d.plan);
    const objectiveMatched = Boolean(selectedRoute && expectedRoutes.includes(actualRoute));
    const costOptimal = Boolean(
      selectedRoute
      && !hasIdleSpin
      && !hasPostCollectAction
      && (objective === "moves" ? moves <= selectedRoute.moves : total <= selectedRoute.total)
    );
    const conceptSuccess = Boolean(worldSuccess && planMatched && objectiveMatched && costOptimal);

    let failure = execution.error || "";
    if (!failure && !worldSuccess) {
      failure = !collected
        ? "程序结束时还没有拾取集市面包。"
        : "面包已经拾取，但后面的移动让 Nova 离开了集市面包格。";
    } else if (!failure && hasPostCollectAction) {
      failure = "拾取面包后还有多余动作，浪费了指令。";
    } else if (!failure && hasIdleSpin) {
      failure = "途中存在原地空转或相互抵消的转向，浪费了指令。";
    } else if (!failure && !planMatched) {
      failure = actualRoute === "custom"
        ? "实际走过的路线超出了单一走廊，与行前计划不一致。"
        : `实际走的是「${routes[actualRoute].label}」，与你行前选择的计划「${routes[d.plan]?.label || "未选择"}」不一致。`;
    } else if (!failure && !objectiveMatched) {
      const best = routes[expectedRoutes[0]];
      failure = objective === "moves"
        ? `当前目标是「前进次数最少」，${best.label}只需 ${best.moves} 次前进（${selectedRoute.label}需要 ${selectedRoute.moves} 次）。`
        : `当前目标是「全部指令最少」，${best.label}共 ${best.total} 条更省（${selectedRoute.label}需要 ${selectedRoute.total} 条）。`;
    } else if (!failure && !costOptimal) {
      failure = objective === "moves"
        ? `走「${selectedRoute.label}」只需 ${selectedRoute.moves} 次前进，当前使用了 ${moves} 次（不能多绕弯）。`
        : `当前目标是「${objective === "tie" ? "等成本 16 条" : "全部指令最少"}」，走「${selectedRoute.label}」最优只需 ${selectedRoute.total} 条，当前用了 ${total} 条。`;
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
      plan: d.plan || null,
      actualRoute,
      objective,
      expectedRoutes: expectedRoutes.slice(),
      costs: { moves, turns, collects, total },
      hasIdleSpin,
      hasPostCollectAction,
      visitedCoords: routeCheck.visited,
      source: execution.source,
      events: copy(events),
      program: [],
      routeProgram: [],
      path: [],
      trace: [],
      programModel: model,
      programVersion: E().canonical(model),
      ruleVersion: E().canonical({ capability: "route-cost" }),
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
      commands: copy(d.commands),
      selected: d.selected,
      nextId: d.nextId,
      plan: d.plan
    };
  }

  function edit(m, p, { action, field, value, limitOverride } = {}) {
    void field;
    const d = draft(p);
    const override = Number.isInteger(limitOverride) && limitOverride > 0 ? limitOverride : null;
    const limit = override || (Number.isInteger(m?.limit) && m.limit > 0 ? m.limit : LIMIT);

    if (action === "select") {
      const targetId = Number(value);
      d.selected = d.selected === targetId ? null : targetId;
      return { reset: false, notice: "" };
    }
    if (action === "append-end") {
      d.selected = null;
      return { reset: false, notice: "" };
    }
    if (action === "plan" && PLAN_IDS.includes(value)) {
      if (d.plan === value) {
        return { reset: false, notice: "" };
      }
      remember(d);
      d.plan = value;
      return { reset: true, notice: "" };
    }
    if (action === "undo") {
      if (d.undo) {
        d.commands = copy(d.undo.commands || []);
        d.selected = d.undo.selected ?? null;
        d.nextId = Number(d.undo.nextId) || d.nextId;
        if ("plan" in d.undo) d.plan = PLAN_IDS.includes(d.undo.plan) ? d.undo.plan : null;
        d.undo = null;
        return { reset: true, notice: "" };
      }
      if (d.commands.length) {
        d.commands.pop();
        d.selected = null;
        return { reset: true, notice: "" };
      }
      return { reset: false, notice: "" };
    }
    if (action === "add") {
      const normalized = normalizeAction(value);
      if (!normalized) return { reset: false, notice: "" };
      const index = d.commands.findIndex((c) => c.id === d.selected);
      if (index < 0 && d.commands.length >= limit) {
        return { reset: false, notice: `最多放 ${limit} 张指令卡。` };
      }
      remember(d);
      const item = { id: index >= 0 ? d.commands[index].id : d.nextId++, action: normalized };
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
    if (action === "clear") {
      remember(d);
      d.commands = [];
      d.selected = null;
      return { reset: true, notice: "" };
    }
    return { reset: false, notice: "" };
  }

  function feedback(m, p, attempt) {
    if (!attempt) {
      return "先对比绿地石阶捷径与暖沙河岸平路的成本，选中计划路线后再编排指令。";
    }
    if (!attempt.success) return attempt.failure || "检查计划路线与实际走过的路线和成本。";
    if (p.mastered) return "本课已掌握！你已能根据不同优化目标选择最省路线并按计划执行。";
    if (m.early.independent) {
      return (attempt.assisted || p.assisted)
        ? "借助提示完成了本图，点「换一个等价版本」独立完成即可掌握。"
        : "这一张迁移验证通过！可以继续点「换一个等价版本」练习更多目标。";
    }
    return attempt.assisted
      ? "借助提示完成了构造！点「下一步：优化目标迁移」独立完成即可掌握。"
      : `构造完成！接着做「${m.early.phaseLabels[1]}」，注意优化目标的变化。`;
  }

  function reference(m, p) {
    const d = draft(p);
    remember(d);
    const chosenId = m.navigation.expectedRoutes[0] || "stair";
    const route = m.navigation.routes[chosenId];
    d.plan = chosenId;
    d.commands = route.commands.map((action, index) => ({ id: index + 1, action }));
    d.nextId = d.commands.length + 1;
    d.selected = null;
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
    render: (m, p, context) => root.CodeQuestTownLesson03UI.render(m, p, context),
    builder: (m, p, context) => root.CodeQuestTownLesson03UI.builder(m, p, context),
    edit,
    feedback,
    reference
  };

  root.CodeQuestTownLesson03 = {
    LESSON_NO,
    revision,
    LIMIT,
    ALLOWED,
    ACTIONS,
    scenario,
    describeProgram,
    program: describeProgram,
    ...adapter,
    source
  };

  root.CodeQuestStructuredLessons.supersede(LESSON_NO, adapter);
  if (typeof root.CodeQuestStructuredLessons.registerVariant === "function") {
    root.CodeQuestStructuredLessons.registerVariant("2.2", LESSON_NO, adapter);
  }
})(typeof globalThis !== "undefined" ? globalThis : window);
