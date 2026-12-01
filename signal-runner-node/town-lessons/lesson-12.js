// 归属工单：09 · 阶段 2 其余课（第 12 课 · 循环内外 · 播种与装车 · 课程适配器）
// PRD 第 5 节对应行：| 12 | 循环内外 | 每块田播种（循环内），最后统一装车（循环外，`upload`） | — | 播种事件在每次迭代内，装车只发生一次且在循环后 | 装车放进循环里 |
(function (root) {
  "use strict";

  const LESSON_NO = 12;
  const revision = "2.2-12.1";
  const DEFAULT_LIMIT = 8;
  const MAX_LIMIT = 64;
  const MAX_LOOP_BODY = 6;
  const MIN_LOOP_COUNT = 1;
  const MAX_LOOP_COUNT = 12;

  const BODY_ACTIONS = {
    move: "前进",
    left: "左转",
    right: "右转",
    collect: "拾取种子",
    plant: "播种",
    upload: "装车"
  };

  const ACTIONS = {
    ...BODY_ACTIONS,
    repeat: "重复"
  };

  const CODE_MAP = {
    move: "move()",
    left: "turn_left()",
    right: "turn_right()",
    collect: "collect()",
    plant: "plant()",
    upload: "upload()"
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

  function makePlots(coords) {
    return coords.map(([x, y], index) => ({
      id: `F${index + 1}`,
      at: { x, y },
      state: "empty",
      ripe: false
    }));
  }

  function buildTerraceTerrain(grid, highHillsH2 = []) {
    const h2Set = new Set(highHillsH2.map(([x, y]) => `${x},${y}`));
    const heights = {};
    for (let y = 0; y < grid.length; y += 1) {
      const row = grid[y] || "";
      for (let x = 0; x < row.length; x += 1) {
        if (row[x] !== "g") continue;
        const key = `${x},${y}`;
        heights[key] = h2Set.has(key) ? 2 : 1;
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
      .filter((item) => item?.at && item.kind && item.kind !== "plank-bridge")
      .map((item) => ({ kind: item.kind, at: { x: item.at.x, y: item.at.y } }));
  }

  function buildGuidedScenario() {
    // 引导阶段（11×7 金色梯田全岛）：东行 3 块田 F1..F3 + 种子袋 B(2,3) + 运粮货车 R(6,3)
    const grid = [
      "_ggggggggg_",
      "ggggggggggg",
      "gg#######gg",
      "gSBsssR#ggg",
      "gg~~~~~#ggg",
      "ggggggggggg",
      "_ggggggggg_"
    ];
    const start = { x: 1, y: 3 };
    const seedAt = { x: 2, y: 3 };
    const relayAt = { x: 6, y: 3 };
    const plots = makePlots([[3, 3], [4, 3], [5, 3]]);
    const terrain = buildTerraceTerrain(grid, [[4, 0], [5, 0], [6, 0], [4, 1], [5, 1], [6, 1]]);
    const props = [
      { kind: "windmill", at: { x: 5, y: 1 }, facing: "E", spinOnComplete: true },
      { kind: "house", at: { x: 2, y: 1 }, facing: "E" },
      { kind: "bakery", at: { x: 8, y: 1 }, facing: "E" },
      { kind: "canal", at: { x: 4, y: 1 }, facing: "E", flowing: true, flowDir: "E" },
      { kind: "canal", at: { x: 6, y: 1 }, facing: "E", flowing: true, flowDir: "E" },
      { kind: "stall", at: { x: 8, y: 3 }, facing: "N" },
      { kind: "house-blue", at: { x: 9, y: 5 }, facing: "W" },
      { kind: "crates", at: { x: 9, y: 3 } },
      { kind: "crates", at: { x: 2, y: 5 } },
      { kind: "pines", at: { x: 1, y: 1 } },
      { kind: "pines", at: { x: 9, y: 2 } },
      { kind: "pines", at: { x: 1, y: 5 } },
      { kind: "pines", at: { x: 6, y: 5 } }
    ];
    const refCommands = [
      { id: 1, action: "move" },
      { id: 2, action: "collect" },
      {
        id: 3,
        action: "repeat",
        count: 3,
        body: [{ id: 1, action: "move" }, { id: 2, action: "plant" }],
        nextBodyId: 3
      },
      { id: 4, action: "move" },
      { id: 5, action: "upload" }
    ];
    return {
      title: "金色梯田 · 播种与装车",
      goal: "先走到种子袋（B）拾取种子，再用『重复』卡片在循环内逐块完成 3 块田的『前进 + 播种』；等循环结束后，再在循环外走到货车（R）执行一次『装车 upload()』。",
      grid,
      start,
      startDir: "E",
      seedAt,
      relayAt,
      plots,
      bridges: [],
      energy: 36,
      limit: 8,
      terrain,
      props,
      worldLabels: [
        { at: seedAt, text: "种子袋" },
        { at: relayAt, text: "装车货车" }
      ],
      refCommands,
      hints: [
        "先分清哪些动作只做一次、哪些动作每块田都要做：拾取种子在循环前，『前进 + 播种』放进重复卡片，走到货车并装车放在循环外面。",
        "不要把『装车 upload()』放进『重复』循环体里，否则在第 1 块田就会报错停下。",
        "局部参考：前进 → 拾取种子 → 重复 3 次（+前进、+播种）→ 前进 → 装车。"
      ]
    };
  }

  function buildChallenge0() {
    // 变体 0（12×7 溪桥梯田）：东行 4 块田 F1..F4 + 跨溪木桥 (7,3) + 东岸货车 R(8,3)
    const grid = [
      "_gggggg~ggg_",
      "ggggggg~gggg",
      "gg#####~#ggg",
      "gSBsssssR#gg",
      "gg~~~~~~#ggg",
      "ggggggg~gggg",
      "_gggggg~ggg_"
    ];
    const start = { x: 1, y: 3 };
    const seedAt = { x: 2, y: 3 };
    const relayAt = { x: 8, y: 3 };
    const plots = makePlots([[3, 3], [4, 3], [5, 3], [6, 3]]);
    const bridges = [{ at: { x: 7, y: 3 }, axis: "x" }];
    const terrain = buildTerraceTerrain(grid, [[3, 0], [4, 0], [5, 0], [4, 1], [5, 1]]);
    const props = [
      { kind: "plank-bridge", at: { x: 7, y: 3 }, axis: "x" },
      { kind: "windmill", at: { x: 4, y: 1 }, facing: "E", spinOnComplete: true },
      { kind: "house", at: { x: 2, y: 1 }, facing: "E" },
      { kind: "canal", at: { x: 5, y: 1 }, facing: "E", flowing: true, flowDir: "E" },
      { kind: "canal", at: { x: 6, y: 1 }, facing: "E", flowing: true, flowDir: "E" },
      { kind: "bakery", at: { x: 9, y: 2 }, facing: "E" },
      { kind: "stall", at: { x: 9, y: 4 }, facing: "W" },
      { kind: "stall", at: { x: 3, y: 5 }, facing: "W" },
      { kind: "house-blue", at: { x: 10, y: 5 }, facing: "W" },
      { kind: "crates", at: { x: 1, y: 5 } },
      { kind: "crates", at: { x: 10, y: 3 } },
      { kind: "pines", at: { x: 1, y: 1 } },
      { kind: "pines", at: { x: 10, y: 1 } },
      { kind: "pines", at: { x: 5, y: 5 } },
      { kind: "pines", at: { x: 8, y: 5 } }
    ];
    const refCommands = [
      { id: 1, action: "move" },
      { id: 2, action: "collect" },
      {
        id: 3,
        action: "repeat",
        count: 4,
        body: [{ id: 1, action: "move" }, { id: 2, action: "plant" }],
        nextBodyId: 3
      },
      { id: 4, action: "move" },
      { id: 5, action: "move" },
      { id: 6, action: "upload" }
    ];
    return {
      title: "溪桥梯田 · 4 块田与跨溪装车",
      goal: "前面变成 4 块田，播完后还要跨过小溪木桥才能站到东岸运粮货车（R）。在循环内完成 4 块田播种，循环外跨桥并执行一次『装车 upload()』。",
      grid,
      start,
      startDir: "E",
      seedAt,
      relayAt,
      plots,
      bridges,
      energy: 40,
      limit: 9,
      terrain,
      props,
      worldLabels: [
        { at: seedAt, text: "种子袋" },
        { at: { x: 7, y: 3 }, text: "跨溪木桥" },
        { at: relayAt, text: "装车货车" }
      ],
      refCommands,
      hints: [
        "先数清农田共有 4 块（F1..F4），播完最后一块后离货车（R）隔着 1 格跨溪木桥，需要走 2 步才到货车。",
        "跨桥走到货车以及最后『装车 upload()』都只需要执行一次，不能放进循环体。",
        "局部参考：前进 → 拾取种子 → 重复 4 次（+前进、+播种）→ 前进 → 前进 → 装车。"
      ]
    };
  }

  function buildChallenge1() {
    // 变体 1（11×8 转角梯田）：L 形 2+2 块田（东 2 + 南 2）+ 跨溪木桥 (4,5) + 南岸货车 R(4,6)
    const grid = [
      "_ggggggggg_",
      "gg####ggggg",
      "gSBss#ggggg",
      "gg#gs#ggggg",
      "gg#gs#ggggg",
      "g~~~s~~~~~g",
      "ggggRgggggg",
      "_ggggggggg_"
    ];
    const start = { x: 1, y: 2 };
    const seedAt = { x: 2, y: 2 };
    const relayAt = { x: 4, y: 6 };
    const plots = makePlots([[3, 2], [4, 2], [4, 3], [4, 4]]);
    const bridges = [{ at: { x: 4, y: 5 }, axis: "z" }];
    const terrain = buildTerraceTerrain(grid, [[6, 0], [7, 0], [8, 0], [7, 1], [8, 1]]);
    const props = [
      { kind: "plank-bridge", at: { x: 4, y: 5 }, axis: "z" },
      { kind: "windmill", at: { x: 7, y: 1 }, facing: "E", spinOnComplete: true },
      { kind: "house", at: { x: 2, y: 0 }, facing: "E" },
      { kind: "bakery", at: { x: 8, y: 2 }, facing: "E" },
      { kind: "canal", at: { x: 6, y: 2 }, facing: "E", flowing: true, flowDir: "E" },
      { kind: "canal", at: { x: 7, y: 2 }, facing: "E", flowing: true, flowDir: "E" },
      { kind: "house-blue", at: { x: 8, y: 4 }, facing: "W" },
      { kind: "stall", at: { x: 6, y: 6 }, facing: "W" },
      { kind: "stall", at: { x: 2, y: 6 }, facing: "W" },
      { kind: "crates", at: { x: 5, y: 6 } },
      { kind: "crates", at: { x: 1, y: 4 } },
      { kind: "pines", at: { x: 1, y: 1 } },
      { kind: "pines", at: { x: 9, y: 3 } },
      { kind: "pines", at: { x: 1, y: 6 } },
      { kind: "pines", at: { x: 9, y: 6 } }
    ];
    const refCommands = [
      { id: 1, action: "move" },
      { id: 2, action: "collect" },
      {
        id: 3,
        action: "repeat",
        count: 2,
        body: [{ id: 1, action: "move" }, { id: 2, action: "plant" }],
        nextBodyId: 3
      },
      { id: 4, action: "right" },
      {
        id: 5,
        action: "repeat",
        count: 2,
        body: [{ id: 1, action: "move" }, { id: 2, action: "plant" }],
        nextBodyId: 3
      },
      { id: 6, action: "move" },
      { id: 7, action: "move" },
      { id: 8, action: "upload" }
    ];
    return {
      title: "转角梯田 · L 形 2+2 播种装车",
      goal: "田垄先向东 2 块、再向南 2 块。用两段循环加中间一次右转种完 4 块田，等两段循环都结束后，跨过南岸木桥到货车（R）装车一次。",
      grid,
      start,
      startDir: "E",
      seedAt,
      relayAt,
      plots,
      bridges,
      energy: 44,
      limit: 11,
      terrain,
      props,
      worldLabels: [
        { at: seedAt, text: "种子袋" },
        { at: { x: 4, y: 5 }, text: "跨溪木桥" },
        { at: relayAt, text: "装车货车" }
      ],
      refCommands,
      hints: [
        "先把 L 形田垄分成东段 2 块、南段 2 块；第 2 块田在拐角 (4, 2)，播完在循环外右转朝南。",
        "不要在第 1 段循环或第 2 段循环里面执行装车，等南段 2 块田全部播完再过桥到 R 装车。",
        "局部参考：前进 → 拾取种子 → 重复 2 次（+前进、+播种）→ 右转 → 重复 2 次（+前进、+播种）→ 前进 → 前进 → 装车。"
      ]
    };
  }

  function buildChallenge2() {
    // 变体 2（12×7 西坡长垄）：初始朝西 W，5 块田 F1..F5 向西排开，播完后右转朝北跨桥 (3,3) 到货车 R(3,2)
    const grid = [
      "_gggggggggg_",
      "gggggggggggg",
      "gg#R#ggggggg",
      "g~~s~~~~~~~g",
      "gg#sssssBSgg",
      "gggggggggggg",
      "_gggggggggg_"
    ];
    const start = { x: 9, y: 4 };
    const seedAt = { x: 8, y: 4 };
    const relayAt = { x: 3, y: 2 };
    const plots = makePlots([[7, 4], [6, 4], [5, 4], [4, 4], [3, 4]]);
    const bridges = [{ at: { x: 3, y: 3 }, axis: "z" }];
    const terrain = buildTerraceTerrain(grid, [[6, 0], [7, 0], [8, 0], [7, 1], [8, 1]]);
    const props = [
      { kind: "plank-bridge", at: { x: 3, y: 3 }, axis: "z" },
      { kind: "windmill", at: { x: 7, y: 1 }, facing: "E", spinOnComplete: true },
      { kind: "bakery", at: { x: 5, y: 1 }, facing: "E" },
      { kind: "house", at: { x: 1, y: 1 }, facing: "E" },
      { kind: "canal", at: { x: 6, y: 1 }, facing: "E", flowing: true, flowDir: "E" },
      { kind: "canal", at: { x: 8, y: 1 }, facing: "E", flowing: true, flowDir: "E" },
      { kind: "house-blue", at: { x: 9, y: 5 }, facing: "W" },
      { kind: "stall", at: { x: 1, y: 5 }, facing: "E" },
      { kind: "stall", at: { x: 6, y: 5 }, facing: "W" },
      { kind: "crates", at: { x: 4, y: 1 } },
      { kind: "crates", at: { x: 4, y: 5 } },
      { kind: "pines", at: { x: 2, y: 0 } },
      { kind: "pines", at: { x: 10, y: 1 } },
      { kind: "pines", at: { x: 2, y: 6 } },
      { kind: "pines", at: { x: 10, y: 5 } }
    ];
    const refCommands = [
      { id: 1, action: "move" },
      { id: 2, action: "collect" },
      {
        id: 3,
        action: "repeat",
        count: 5,
        body: [{ id: 1, action: "move" }, { id: 2, action: "plant" }],
        nextBodyId: 3
      },
      { id: 4, action: "right" },
      { id: 5, action: "move" },
      { id: 6, action: "move" },
      { id: 7, action: "upload" }
    ];
    return {
      title: "西坡长垄 · 5 块田向北装车",
      goal: "Nova 在东侧村口朝西（W）出发！先取种子袋，再用循环完成向西 5 块田的播种，最后在循环外右转朝北跨桥到货车（R）装车一次。",
      grid,
      start,
      startDir: "W",
      seedAt,
      relayAt,
      plots,
      bridges,
      energy: 44,
      limit: 10,
      terrain,
      props,
      worldLabels: [
        { at: seedAt, text: "种子袋" },
        { at: { x: 3, y: 3 }, text: "北岸木桥" },
        { at: relayAt, text: "装车货车" }
      ],
      refCommands,
      hints: [
        "注意 Nova 初始朝西（W）：向西前进拾取种子后，前面排着 5 块田；播完第 5 块田后向北要右转。",
        "右转和向北跨桥走 2 步到达货车（R），以及最后的『装车 upload()』都必须放在循环外。",
        "局部参考：前进 → 拾取种子 → 重复 5 次（+前进、+播种）→ 右转 → 前进 → 前进 → 装车。"
      ]
    };
  }

  function scenario(phase, variant = 0) {
    if (phase !== "challenge") return buildGuidedScenario();
    const idx = ((Number(variant) || 0) % 3 + 3) % 3;
    if (idx === 0) return buildChallenge0();
    if (idx === 1) return buildChallenge1();
    return buildChallenge2();
  }

  function sanitizeBodyCommand(cmd, fallbackId) {
    const action = normalizeAction(cmd?.action, false);
    if (!action) return null;
    const rawId = Number(cmd?.id);
    const id = Number.isInteger(rawId) && rawId > 0 ? rawId : fallbackId;
    return { id, action };
  }

  function sanitizeCommand(cmd, fallbackId) {
    const action = normalizeAction(cmd?.action, true);
    if (!action) return null;
    const rawId = Number(cmd?.id);
    const id = Number.isInteger(rawId) && rawId > 0 ? rawId : fallbackId;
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
    const phase = p?.phase === "challenge" ? "challenge" : "guided";
    const variant = Number.isInteger(Number(p?.variant)) ? Number(p.variant) : 0;
    const taskKey = `${phase}-${variant}`;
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
      p.townDrafts = {};
      p.completed = false;
      p.mastered = false;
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
      lessonMode: "v22-town-loop-scope",
      grid: s.grid,
      startOverride: copy(s.start),
      startDir: s.startDir,
      targetPositions: [copy(s.seedAt)],
      required: 1,
      energy: s.energy,
      limit,
      allowed: [],
      solution: [],
      solutionFn: [],
      routeChoices: [],
      pythonStudio: null,
      functionEnabled: false,
      terrain: copy(s.terrain),
      town: {
        version: "2.2",
        collectibleKind: "seed",
        plots: copy(s.plots)
      },
      worldProps: copy(s.props),
      worldLabels: copy(s.worldLabels),
      townLessonMeta: {
        title: s.title,
        seedAt: copy(s.seedAt),
        relayAt: copy(s.relayAt),
        bridges: copy(s.bridges),
        landmarks: extractLandmarks(s.props),
        refCommands: copy(s.refCommands)
      },
      semanticConstraints: {
        capability: "loop-scope-plant-upload",
        limit,
        plotCount: s.plots.length,
        required: 1
      },
      faultDescriptor: null,
      early: {
        v18: true,
        independent: p.phase === "challenge",
        repairing: false,
        requiresUpload: true,
        key: `${revision}-${p.phase}-${p.variant}`,
        title: s.title,
        goal: s.goal,
        rule: "『重复』卡片里的动作每轮都会执行；像拾取种子或全部播完后再跨桥『装车 upload()』这类只做一次的动作，必须放在循环外面。",
        phaseLabels: ["分清循环内外", "梯田变奏迁移"],
        mainStarter: [],
        functionStarter: [],
        faulty: [],
        targets: [{ ...copy(s.seedAt), label: "种子袋" }],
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
    const limit = Number.isInteger(m?.limit) && m.limit > 0 ? m.limit : DEFAULT_LIMIT;
    if (!preview && commands.length === 0) {
      throw new Error("请先从左侧点击指令卡，加入我的程序。");
    }
    if (!preview && commands.length > limit) {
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
            const code = CODE_MAP[b.action];
            if (!code) {
              throw new Error(`循环体中存在不支持的动作 ${String(b.action)}。`);
            }
            lines.push(`    ${code}`);
            bodySteps.push({
              id: `${item.id}:${b.id}`,
              bodyId: b.id,
              action: b.action,
              label: BODY_ACTIONS[b.action],
              code,
              line: lines.length
            });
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
      allowedFunctions: new Set(["move", "turn_left", "turn_right", "collect", "plant", "upload", "range"]),
      languageFeatures: ["for-loops"],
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
      const step = desc.steps.find((s) => event.line >= s.line && event.line <= s.endLine);
      const bodyStep = step?.bodySteps?.find((b) => b.line === event.line) || null;
      return {
        ...event,
        programStep: step?.id || null,
        stepLabel: bodyStep ? `${step.label} → ${bodyStep.label}` : (step?.label || ""),
        loopBodyStep: bodyStep?.id || null,
        inLoop: Boolean(bodyStep)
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
      uploaded: Boolean(s.uploaded),
      gates: s.gates ? { ...s.gates } : {},
      town: s.town
        ? {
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
      commands: (d?.commands || []).map((c) => c.action === "repeat"
        ? {
            id: c.id,
            action: "repeat",
            count: c.count ?? null,
            body: (c.body || []).map((b) => ({ id: b.id, action: b.action }))
          }
        : { id: c.id, action: c.action })
    };
  }

  function assess(m, d, execution, assisted = false) {
    const rawEvents = execution?.events || [];
    const events = rawEvents.map((event) => ({ ...event, state: compactState(event.state) }));
    const plots = m.town?.plots || [];
    const finalState = execution?.finalState || {};
    const finalPlots = finalState?.town?.plots || [];
    const seededPlots = finalPlots.filter((plot) => plot.state === "seeded");
    const unseededIds = finalPlots.filter((plot) => plot.state !== "seeded").map((plot) => plot.id);
    const allSeeded = plots.length > 0
      && finalPlots.length === plots.length
      && seededPlots.length === plots.length;
    const collectedSeed = Array.isArray(finalState.collectedKeys)
      && finalState.collectedKeys.length >= Number(m.required || 1);
    const uploadedDone = finalState.uploaded === true;
    const worldSuccess = Boolean(!execution?.error && allSeeded && collectedSeed && uploadedDone);

    const desc = program(m, d, true);
    const loopSteps = desc.steps.filter((s) => s.kind === "repeat");
    const rangeEvents = events.filter((e) => e.type === "range-input");

    const isInsideAnyLoop = (event) => loopSteps.some((step) => event.line > step.line && event.line <= step.endLine);
    const isUploadFailureEvent = (event) => (
      event.type === "action-fail"
      && (event.failureKind === "upload-away-from-relay" || /还差\s*\d+\s*袋种子/.test(event.message || ""))
    );

    const loopSummaries = loopSteps.map((step) => {
      const stepRanges = rangeEvents.filter((e) => e.line === step.line);
      const iterations = stepRanges.reduce((sum, e) => sum + Math.max(0, Number(e.range?.value || 0)), 0);
      const bodyEvents = events.filter((e) => e.line > step.line && e.line <= step.endLine);
      const validPlants = bodyEvents.filter((e) => e.type === "town-plant" && !e.repeat && !e.failure).length;
      const moves = bodyEvents.filter((e) => e.type === "move").length;
      const uploadsInLoop = bodyEvents.filter((e) => e.type === "upload" || isUploadFailureEvent(e)).length;
      return {
        stepId: step.id,
        iterations,
        validPlants,
        moves,
        uploadsInLoop
      };
    });

    const plantingLoops = loopSummaries.filter((item) => item.validPlants > 0);
    const totalLoopPlants = plantingLoops.reduce((sum, item) => sum + item.validPlants, 0);
    const totalLoopMoves = plantingLoops.reduce((sum, item) => sum + item.moves, 0);
    const minRequiredLoopPlants = Math.max(2, plots.length - 1);

    const plantingLoopsValid = plantingLoops.length >= 1
      && plantingLoops.every((item) => (
        item.iterations >= 2
        && item.validPlants >= item.iterations
        && item.moves >= item.iterations
      ));

    const uploadEvents = events.filter((e) => e.type === "upload");
    const uploadAttemptInLoop = events.some((e) => (e.type === "upload" || isUploadFailureEvent(e)) && isInsideAnyLoop(e));
    const uploadIndex = events.findIndex((e) => e.type === "upload");
    const validPlantIndices = [];
    const rangeIndices = [];
    events.forEach((e, idx) => {
      if (e.type === "town-plant" && !e.repeat && !e.failure) validPlantIndices.push(idx);
      if (e.type === "range-input") rangeIndices.push(idx);
    });
    const lastPlantIndex = validPlantIndices.length ? validPlantIndices[validPlantIndices.length - 1] : -1;
    const lastRangeIndex = rangeIndices.length ? rangeIndices[rangeIndices.length - 1] : -1;
    const uploadAfterLoop = uploadIndex >= 0
      && uploadIndex > lastPlantIndex
      && uploadIndex > lastRangeIndex;
    const uploadOutsideOnce = uploadEvents.length === 1 && !uploadAttemptInLoop && uploadAfterLoop;

    const conceptSuccess = Boolean(
      rangeEvents.length >= 1
      && plantingLoopsValid
      && totalLoopPlants >= minRequiredLoopPlants
      && totalLoopMoves >= minRequiredLoopPlants
      && uploadOutsideOnce
    );

    const failEvent = [...events].reverse().find((e) => e.failure || e.failureKind);
    const missingSeedFail = Boolean(
      failEvent
      && failEvent.type === "action-fail"
      && /还差\s*\d+\s*袋种子/.test(failEvent.message || "")
    );
    const rawErrorCode = failEvent?.failure || (missingSeedFail ? "missing-seed" : (failEvent?.failureKind || ""));
    const errorCode = uploadAttemptInLoop
      ? "upload-in-loop"
      : (rawErrorCode
        || (uploadEvents.length > 1 ? "multiple-upload"
          : (uploadEvents.length === 1 && !uploadAfterLoop ? "upload-before-plant" : "")));

    let failure = "";
    if (uploadAttemptInLoop) {
      failure = "装车 upload() 放进了『重复』循环里！循环里只重复前进和播种，等所有田播完后再在循环外走到货车（R）处执行一次 upload()。";
    } else if (missingSeedFail) {
      failure = "还没有拾取种子袋（B），请先在循环前走到种子袋处执行拾取种子 collect()。";
    } else if (rawErrorCode === "upload-away-from-relay") {
      failure = "Nova 还没有走到运粮货车（R）就执行了装车 upload()，请在全部播种后走到货车处再装车。";
    } else if (execution?.error) {
      failure = execution.error;
    } else if (!allSeeded) {
      failure = unseededIds.length
        ? `还有 ${unseededIds.length} 块田没有播种（${unseededIds.join("、")}）。`
        : "还没有把全部农田播上种子。";
    } else if (!collectedSeed) {
      failure = "还没有拾取种子袋（B）处的种子。";
    } else if (!uploadedDone) {
      failure = "所有田已播种，还需要在循环外走到运粮货车（R）执行一次装车 upload()。";
    } else if (!conceptSuccess) {
      if (uploadEvents.length > 1) {
        failure = `装车 upload() 执行了 ${uploadEvents.length} 次，全部播种结束后只需在循环外装车 1 次。`;
      } else if (uploadEvents.length === 1 && !uploadAfterLoop) {
        failure = "装车 upload() 必须放在播种循环结束之后再执行。";
      } else {
        failure = "任务完成了，但还需要用『for』循环（重复卡片）在循环内逐块播种，并在循环外执行一次装车 upload()。";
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
      loopEvidence: {
        loopCardCount: loopSteps.length,
        rangeEvents: rangeEvents.length,
        plantingLoops,
        totalLoopPlants,
        totalLoopMoves,
        plotCount: plots.length,
        seededCount: seededPlots.length,
        unseededIds,
        collectedSeed,
        uploadedDone,
        uploadCount: uploadEvents.length,
        uploadInLoop: Boolean(uploadAttemptInLoop),
        uploadAfterLoop: Boolean(uploadAfterLoop),
        uploadOutsideOnce: Boolean(uploadOutsideOnce)
      },
      source: execution?.source || "",
      events: copy(events),
      programModel: model,
      programVersion: E().canonical(model),
      ruleVersion: E().canonical({ capability: "loop-scope-plant-upload" }),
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

  function edit(m, p, { action, field, value, limitOverride } = {}) {
    const d = draft(p);
    const override = Number.isInteger(limitOverride) && limitOverride > 0 ? limitOverride : null;
    const limit = override || (Number.isInteger(m?.limit) && m.limit > 0 ? m.limit : DEFAULT_LIMIT);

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
      cmd.body.push({ id: bodyId, action: bodyAction });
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

    return { reset: false, notice: "" };
  }

  function feedback(m, p, attempt) {
    if (!attempt) return "从左侧点击指令卡编排程序，再点击运行。";
    if (attempt.errorCode === "upload-in-loop" || attempt.loopEvidence?.uploadInLoop) {
      return "装车 upload() 被放进了『重复』循环内！每块田只需在循环里『前进 + 播种』，循环外再走去货车（R）执行一次『装车』。";
    }
    if (attempt.errorCode === "missing-seed") {
      return "还没拾取种子袋（B）！请在循环前加上『前进 + 拾取种子 collect()』。";
    }
    if (attempt.errorCode === "upload-away-from-relay") {
      return "Nova 还没走到运粮货车（R）就执行了装车 upload()。请把走到货车和装车放在循环外面最后执行。";
    }
    if (attempt.errorCode === "no-plot" || /这里不是田/.test(attempt.failure || "")) {
      return "Nova 在非田地上执行了播种。请检查重复次数是否多了，以及循环外是否已先走过种子袋（B）。";
    }
    if (!attempt.worldSuccess) {
      const remaining = attempt.loopEvidence?.unseededIds || [];
      if (remaining.length) {
        return `还有 ${remaining.length} 块田没有播种（例如 ${remaining[0]}）。请检查重复次数和循环体里的『播种』。`;
      }
      return attempt.failure || "任务还没有完成，请检查执行轨迹。";
    }
    if (!attempt.success) {
      return attempt.failure || "需要用『重复』循环在循环内播种，并在循环外只装车 1 次。";
    }
    if (p.mastered) {
      return "本课已掌握！你已能准确区分循环内播种与循环外统一装车。";
    }
    if (m.early?.independent) {
      if (attempt.assisted || p.assisted) {
        return "这张图完成了，但当前版本用过强提示。请点“换一个等价版本”独立完成一次。";
      }
      return "迁移完成！";
    }
    return attempt.assisted
      ? "构造阶段已完成（借助参考提示），点击“下一步：梯田变奏迁移”独立完成即可掌握。"
      : "构造完成！点击“下一步：梯田变奏迁移”挑战溪桥与转角梯田。";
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
    render: (m, p, context) => root.CodeQuestTownLesson12UI.render(m, p, context),
    builder: (m, p, context) => root.CodeQuestTownLesson12UI.builder(m, p, context),
    edit,
    feedback,
    reference
  };

  root.CodeQuestTownLesson12 = {
    LESSON_NO,
    revision,
    DEFAULT_LIMIT,
    MAX_LOOP_BODY,
    ACTIONS,
    BODY_ACTIONS,
    CODE_MAP,
    scenario,
    program,
    ...adapter,
    source
  };

  root.CodeQuestStructuredLessons.supersede(LESSON_NO, adapter);
  if (typeof root.CodeQuestStructuredLessons.registerVariant === "function") {
    root.CodeQuestStructuredLessons.registerVariant("2.2", LESSON_NO, adapter);
  }
})(typeof globalThis !== "undefined" ? globalThis : window);
