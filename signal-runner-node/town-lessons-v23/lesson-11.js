// 归属工单：03 · v2.3 第 11 课（开闸风车梯田播种 · 课程适配器）
// 注册为 ?ver=2.3 变体，保持默认路由 2.2-11.1 完全不变。
(function (root) {
  "use strict";

  const LESSON_NO = 11;
  const VERSION_KEY = "2.3";
  const revision = "2.3-11.1";
  const DEFAULT_LIMIT = 10;
  const MAX_LIMIT = 64;
  const MAX_LOOP_BODY = 6;
  const MIN_LOOP_COUNT = 1;
  const MAX_LOOP_COUNT = 12;
  const WATER_SWITCH_ID = "SW_WATER";
  const WATER_GATE_ID = "G_WATER";

  const BODY_ACTIONS = {
    move: "前进",
    left: "左转",
    right: "右转",
    plant: "播种"
  };

  const ACTIONS = {
    ...BODY_ACTIONS,
    switch: "开水闸",
    repeat: "重复"
  };

  const CODE_MAP = {
    move: "move()",
    left: "turn_left()",
    right: "turn_right()",
    plant: "plant()",
    switch: "activate_switch()"
  };

  const E = () => root.CodeQuestEvidence;
  const copy = (value) => E().clone(value);

  function normalizeAction(value, allowTopLevel = false) {
    const raw = String(value || "").trim();
    if (raw === "turn_left") return "left";
    if (raw === "turn_right") return "right";
    if (allowTopLevel && raw === "activate_switch") return "switch";
    if (allowTopLevel && raw === "switch") return "switch";
    if (allowTopLevel && raw === "repeat") return "repeat";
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

  function fillZones(grid, defaultZone, overrides) {
    const zones = {};
    for (let y = 0; y < grid.length; y += 1) {
      const row = grid[y];
      for (let x = 0; x < row.length; x += 1) {
        if (row[x] === "_" || row[x] === " " || row[x] === "~") continue;
        zones[`${x},${y}`] = defaultZone;
      }
    }
    for (const [cellKey, zone] of Object.entries(overrides || {})) {
      if (Object.prototype.hasOwnProperty.call(zones, cellKey)) {
        zones[cellKey] = zone;
      }
    }
    return zones;
  }

  function makeCanalLine(coords, axis = "x") {
    return coords.map(([x, y]) => ({
      kind: "canal",
      gateId: WATER_GATE_ID,
      axis,
      at: { x, y }
    }));
  }

  function buildScenarioGuided() {
    const grid = [
      "_________",
      "_Sssssss_",
      "_s#####s_",
      "_#gsssss_",
      "_#ggggg#_",
      "_#gggggg_",
      "__g#ggg__",
      "_________"
    ];
    const heights = {
      "1,1": 1, "2,1": 1, "3,1": 1, "4,1": 1, "5,1": 1, "6,1": 1, "7,1": 1
    };
    const plots = makePlots([
      [3, 1], [4, 1], [5, 1], [6, 1],
      [6, 3], [5, 3], [4, 3], [3, 3]
    ]);
    const zones = fillZones(grid, "farm", {
      "1,1": "workshop", "2,1": "workshop", "1,2": "workshop", "2,2": "workshop", "3,6": "workshop",
      "7,1": "plaza", "7,2": "plaza", "7,3": "plaza", "5,4": "plaza", "6,4": "plaza",
      "1,5": "plaza", "5,5": "plaza", "6,5": "plaza", "7,5": "plaza", "5,6": "plaza", "6,6": "plaza",
      "6,2": "fort", "7,4": "fort"
    });
    const props = [
      ...makeCanalLine([[2, 2], [3, 2], [4, 2], [5, 2], [6, 2]], "x"),
      { kind: "windmill", at: { x: 1, y: 3 } },
      { kind: "pines", at: { x: 1, y: 4 } },
      { kind: "house", at: { x: 1, y: 5 } },
      { kind: "crates", at: { x: 7, y: 4 } },
      { kind: "crates", at: { x: 3, y: 6 } }
    ];
    return {
      title: "开闸风车双层梯田（9×8）",
      goal: "先走上西侧高台运行『开水闸』让水渠通水，再通过两段『重复』卡片和东侧台阶播完上下共 8 块梯田，让风车欢快旋转。",
      grid,
      start: { x: 1, y: 1 },
      startDir: "E",
      energy: 48,
      terrain: {
        version: "1.8",
        heights,
        stairs: [{ from: { x: 7, y: 1 }, to: { x: 7, y: 2 } }],
        portals: [],
        switches: [{ id: WATER_SWITCH_ID, at: { x: 2, y: 1 } }],
        gates: [{ id: WATER_GATE_ID, switchId: WATER_SWITCH_ID, at: { x: 1, y: 2 } }]
      },
      town: {
        version: "2.3",
        diorama: true,
        requireWaterGate: WATER_GATE_ID,
        zones,
        plots
      },
      props,
      hints: [
        "水渠还没放水时土地是干的，直接播种会枯萎；先看高台第 2 格上的蓝色水闸开关。",
        "上层高台有 4 块田向东排列，走到东端石阶下到草地再向西对齐下层 4 块田；上下两段各有几块田就循环几次。",
        "局部示例：前进 → 开水闸 → 重复(4){+前进,+播种} → 前进 → 右转 → 前进 → 前进 → 右转 → 重复(4){+前进,+播种}。"
      ]
    };
  }

  function buildScenarioVariant0() {
    const grid = [
      "__________",
      "_Ssssssss_",
      "_s######s_",
      "_#ggggg#s_",
      "_#g#ggg#s_",
      "_gggggg#s_",
      "_#ggggg#s_",
      "_g#gggg#s_",
      "_gggggggg_",
      "__________"
    ];
    const heights = {
      "1,1": 1, "2,1": 1, "3,1": 1, "4,1": 1, "5,1": 1, "6,1": 1, "7,1": 1, "8,1": 1
    };
    const plots = makePlots([
      [3, 1], [4, 1], [5, 1], [6, 1], [7, 1],
      [8, 3], [8, 4], [8, 5], [8, 6], [8, 7]
    ]);
    const zones = fillZones(grid, "farm", {
      "1,1": "workshop", "2,1": "workshop", "1,2": "workshop", "2,2": "workshop", "2,7": "workshop",
      "8,1": "plaza", "8,2": "plaza", "3,4": "plaza", "4,4": "plaza", "5,4": "plaza", "6,4": "plaza",
      "1,6": "plaza", "4,5": "plaza", "5,5": "plaza", "6,5": "plaza", "4,6": "plaza", "5,6": "plaza", "6,6": "plaza",
      "7,2": "fort", "6,2": "fort", "1,7": "fort", "2,8": "fort", "8,8": "plaza"
    });
    const props = [
      ...makeCanalLine([[2, 2], [3, 2], [4, 2], [5, 2], [6, 2], [7, 2]], "x"),
      ...makeCanalLine([[7, 3], [7, 4], [7, 5], [7, 6], [7, 7]], "z"),
      { kind: "windmill", at: { x: 1, y: 3 } },
      { kind: "pines", at: { x: 1, y: 4 } },
      { kind: "house-blue", at: { x: 3, y: 4 } },
      { kind: "house", at: { x: 1, y: 6 } },
      { kind: "crates", at: { x: 2, y: 7 } }
    ];
    return {
      title: "L 型果园水渠 · 10 块田",
      goal: "先开水闸让 L 型水渠通水，再用两段『重复』卡片依次播完上层东向 5 块田与下层南向 5 块田。",
      grid,
      start: { x: 1, y: 1 },
      startDir: "E",
      energy: 54,
      terrain: {
        version: "1.8",
        heights,
        stairs: [{ from: { x: 8, y: 1 }, to: { x: 8, y: 2 } }],
        portals: [],
        switches: [{ id: WATER_SWITCH_ID, at: { x: 2, y: 1 } }],
        gates: [{ id: WATER_GATE_ID, switchId: WATER_SWITCH_ID, at: { x: 1, y: 2 } }]
      },
      town: {
        version: "2.3",
        diorama: true,
        requireWaterGate: WATER_GATE_ID,
        zones,
        plots
      },
      props,
      hints: [
        "L 型水渠沿着两段田垄延伸；在起点前进一格即可先开水闸。",
        "上排有 5 块田，东端下台阶到达 (8, 2) 后，南边正对着 5 块田。",
        "局部示例：前进 → 开水闸 → 重复(5){+前进,+播种} → 前进 → 右转 → 前进 → 重复(5){+前进,+播种}。"
      ]
    };
  }

  function buildScenarioVariant1() {
    const grid = [
      "_________",
      "_#g#gs##_",
      "_Sssssss_",
      "_#gggg#s_",
      "_#g#gg#s_",
      "_ggggg#s_",
      "_#gggg#g_",
      "_________"
    ];
    const heights = {
      "1,2": 1, "2,2": 1
    };
    const plots = makePlots([
      [3, 2], [4, 2], [5, 2],
      [7, 3], [7, 4], [7, 5]
    ]);
    const zones = fillZones(grid, "farm", {
      "1,1": "workshop", "2,1": "workshop", "5,1": "workshop", "1,2": "workshop", "2,2": "workshop", "1,6": "workshop",
      "6,2": "plaza", "7,2": "plaza", "7,1": "plaza", "3,4": "plaza", "4,4": "plaza", "5,4": "plaza",
      "6,1": "fort", "6,6": "fort", "7,6": "plaza"
    });
    const props = [
      ...makeCanalLine([[6, 1], [6, 3], [6, 4], [6, 5], [6, 6]], "z"),
      { kind: "plank-bridge", axis: "x", at: { x: 6, y: 2 } },
      { kind: "windmill", at: { x: 1, y: 3 } },
      { kind: "pines", at: { x: 3, y: 1 } },
      { kind: "pines", at: { x: 1, y: 4 } },
      { kind: "house-blue", at: { x: 7, y: 1 } },
      { kind: "house", at: { x: 3, y: 4 } },
      { kind: "crates", at: { x: 1, y: 1 } },
      { kind: "crates", at: { x: 1, y: 6 } }
    ];
    return {
      title: "跨河木桥两岸双田垄 · 6 块田",
      goal: "在西侧工坊高台打开水闸后下台阶种西岸 3 块田，再走过木桥到东岸转弯种完南向 3 块田。",
      grid,
      start: { x: 1, y: 2 },
      startDir: "E",
      energy: 44,
      terrain: {
        version: "1.8",
        heights,
        stairs: [{ from: { x: 2, y: 2 }, to: { x: 3, y: 2 } }],
        portals: [],
        switches: [{ id: WATER_SWITCH_ID, at: { x: 2, y: 2 } }],
        gates: [{ id: WATER_GATE_ID, switchId: WATER_SWITCH_ID, at: { x: 5, y: 1 } }]
      },
      town: {
        version: "2.3",
        diorama: true,
        requireWaterGate: WATER_GATE_ID,
        zones,
        plots
      },
      props,
      hints: [
        "南北水渠把农田分成东西两岸，中间由一座暖木跳板桥连通。",
        "离开水闸高台时经过东侧台阶直接踏上西岸第 1 块田；播完 3 块田后跨过木桥到 (7, 2) 再右转。",
        "局部示例：前进 → 开水闸 → 重复(3){+前进,+播种} → 前进 → 前进 → 右转 → 重复(3){+前进,+播种}。"
      ]
    };
  }

  function buildScenarioVariant2() {
    const grid = [
      "_________",
      "_Ssssss#_",
      "_s####sg_",
      "_#gssss#_",
      "_#gggggg_",
      "_#gg#gg#_",
      "__ggggg__",
      "_________"
    ];
    const heights = {
      "1,1": 1, "2,1": 1, "3,1": 1, "4,1": 1, "5,1": 1, "6,1": 1,
      "2,3": 1, "3,3": 1, "4,3": 1, "5,3": 1, "6,3": 1
    };
    const plots = makePlots([
      [3, 1], [4, 1], [5, 1],
      [5, 3], [4, 3], [3, 3]
    ]);
    const zones = fillZones(grid, "farm", {
      "1,1": "workshop", "2,1": "workshop", "1,2": "workshop", "2,2": "workshop",
      "6,1": "plaza", "6,2": "plaza", "6,3": "plaza", "1,4": "plaza", "5,4": "plaza", "6,4": "plaza",
      "6,5": "plaza", "7,5": "plaza", "5,6": "plaza", "6,6": "plaza",
      "7,1": "fort", "7,2": "fort", "4,5": "fort"
    });
    const props = [
      ...makeCanalLine([[2, 2], [3, 2], [4, 2], [5, 2]], "x"),
      { kind: "windmill", at: { x: 1, y: 3 } },
      { kind: "house-blue", at: { x: 1, y: 4 } },
      { kind: "pines", at: { x: 1, y: 5 } },
      { kind: "pines", at: { x: 7, y: 3 } },
      { kind: "crates", at: { x: 7, y: 1 } },
      { kind: "crates", at: { x: 4, y: 5 } },
      { kind: "house", at: { x: 7, y: 5 } }
    ];
    return {
      title: "双台阶高低双丘田 · 6 块田",
      goal: "打开水闸放水后，沿北丘播完 3 块田，经两段台阶先下水渠谷地再登上南丘播完另外 3 块田。",
      grid,
      start: { x: 1, y: 1 },
      startDir: "E",
      energy: 44,
      terrain: {
        version: "1.8",
        heights,
        stairs: [
          { from: { x: 6, y: 1 }, to: { x: 6, y: 2 } },
          { from: { x: 6, y: 2 }, to: { x: 6, y: 3 } }
        ],
        portals: [],
        switches: [{ id: WATER_SWITCH_ID, at: { x: 2, y: 1 } }],
        gates: [{ id: WATER_GATE_ID, switchId: WATER_SWITCH_ID, at: { x: 1, y: 2 } }]
      },
      town: {
        version: "2.3",
        diorama: true,
        requireWaterGate: WATER_GATE_ID,
        zones,
        plots
      },
      props,
      hints: [
        "南北两座丘田高度都是 1，中间 (6, 2) 谷地高度为 0，由两级台阶相连。",
        "播完北丘 3 块田后前进到 (6, 1)，右转直走两步即可下谷再登上南丘 (6, 3)，再右转面向西侧 3 块田。",
        "局部示例：前进 → 开水闸 → 重复(3){+前进,+播种} → 前进 → 右转 → 前进 → 前进 → 右转 → 重复(3){+前进,+播种}。"
      ]
    };
  }

  function scenario(phase, variant = 0) {
    if (phase !== "challenge") {
      return buildScenarioGuided();
    }
    const v = ((Number(variant) || 0) % 3 + 3) % 3;
    if (v === 1) return buildScenarioVariant1();
    if (v === 2) return buildScenarioVariant2();
    return buildScenarioVariant0();
  }

  function buildDioramaMeta(props) {
    return {
      canals: props.filter((item) => item.kind === "canal").map((item) => ({
        at: copy(item.at),
        axis: item.axis || "x",
        gateId: item.gateId || WATER_GATE_ID
      })),
      bridges: props.filter((item) => item.kind === "plank-bridge").map((item) => ({
        at: copy(item.at),
        axis: item.axis || "x"
      })),
      windmills: props.filter((item) => item.kind === "windmill").map((item) => copy(item.at)),
      houses: props.filter((item) => item.kind === "house" || item.kind === "house-blue").map((item) => copy(item.at)),
      decor: props.filter((item) => item.kind === "pines" || item.kind === "crates").map((item) => ({
        kind: item.kind,
        at: copy(item.at)
      }))
    };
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

  function mission(base, p) {
    if (p.contentRevision !== revision) {
      if (p.contentRevision) {
        p.contentArchives = {
          ...p.contentArchives,
          [p.contentRevision]: {
            attempts: copy(p.attempts || []),
            guidedEvidence: p.guidedEvidence ? copy(p.guidedEvidence) : null,
            repairEvidence: p.repairEvidence ? copy(p.repairEvidence) : null,
            transferEvidence: copy(p.transferEvidence || {}),
            townDrafts: copy(p.townDrafts || {})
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
      p.attempts = [];
    }
    p.attempts = (p.attempts || []).filter((a) => a.contentRevision === revision);

    const s = scenario(p.phase, p.variant);
    const limit = Number.isInteger(base?.limitOverride) && base.limitOverride > 0
      ? base.limitOverride
      : DEFAULT_LIMIT;
    const dioramaMeta = buildDioramaMeta(s.props);

    const m = {
      ...base,
      lessonNo: LESSON_NO,
      contentRevision: revision,
      lessonMode: "v23-town-loop-terrace",
      grid: s.grid,
      startOverride: s.start,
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
      terrain: s.terrain,
      town: s.town,
      worldProps: copy(s.props),
      worldLabels: [],
      semanticConstraints: {
        capability: "for-loop-terrace-plant",
        limit,
        plotCount: s.town.plots.length,
        requireWaterGate: s.town.requireWaterGate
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
        rule: "先走上高台激活『开水闸 activate_switch()』让水渠通水，再用『重复』卡片把移动与播种放进循环体；转弯与跨台阶衔接放在循环外。",
        phaseLabels: ["构造播种程序", "独立迁移"],
        mainStarter: [],
        functionStarter: [],
        faulty: [],
        targets: [],
        prediction: { options: [] },
        hints: s.hints,
        dioramaMeta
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
            const code = CODE_MAP[b.action];
            if (!code || !Object.prototype.hasOwnProperty.call(BODY_ACTIONS, b.action)) {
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
      allowedFunctions: new Set(["move", "turn_left", "turn_right", "plant", "activate_switch", "range"]),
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

    execution.events = execution.events.map((event) => {
      const step = desc.steps.find((s) => event.line >= s.line && event.line <= s.endLine);
      const bodyStep = step?.bodySteps?.find((b) => b.line === event.line) || null;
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
            requireWaterGate: s.town.requireWaterGate,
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
    const finalPlots = execution?.finalState?.town?.plots || [];
    const seededPlots = finalPlots.filter((plot) => plot.state === "seeded");
    const wastedIds = finalPlots.filter((plot) => plot.state === "wasted").map((plot) => plot.id);
    const unseededIds = finalPlots.filter((plot) => plot.state !== "seeded").map((plot) => plot.id);
    const gateId = m.town?.requireWaterGate || WATER_GATE_ID;
    const gateOpened = Boolean(execution?.finalState?.gates?.[gateId]);
    const allSeeded = plots.length > 0
      && finalPlots.length === plots.length
      && seededPlots.length === plots.length;
    const worldSuccess = !execution?.error && gateOpened && allSeeded;

    const desc = program(m, d, true);
    const loopSteps = desc.steps.filter((s) => s.kind === "repeat");
    const rangeEvents = events.filter((e) => e.type === "range-input");

    const loopSummaries = loopSteps.map((step) => {
      const stepRanges = rangeEvents.filter((e) => e.line === step.line);
      const iterations = stepRanges.reduce((sum, e) => sum + Math.max(0, Number(e.range?.value || 0)), 0);
      const bodyEvents = events.filter((e) => e.line > step.line && e.line <= step.endLine);
      const validPlants = bodyEvents.filter((e) => e.type === "town-plant" && !e.repeat && !e.failure).length;
      const moves = bodyEvents.filter((e) => e.type === "move").length;
      return {
        stepId: step.id,
        iterations,
        validPlants,
        moves
      };
    });

    const plantingLoops = loopSummaries.filter((item) => item.validPlants > 0);
    const totalLoopPlants = plantingLoops.reduce((sum, item) => sum + item.validPlants, 0);
    const totalLoopMoves = plantingLoops.reduce((sum, item) => sum + item.moves, 0);
    const minRequiredLoopPlants = Math.max(2, plots.length - Math.min(2, plantingLoops.length));

    const plantingLoopsValid = plantingLoops.length >= 1
      && plantingLoops.every((item) => (
        item.iterations >= 2
        && item.validPlants >= item.iterations
        && item.moves >= item.iterations
      ));

    const switchEvents = events.filter((e) => e.type === "switch");

    const conceptSuccess = gateOpened
      && switchEvents.length >= 1
      && rangeEvents.length >= 1
      && plantingLoopsValid
      && totalLoopPlants >= minRequiredLoopPlants
      && totalLoopMoves >= minRequiredLoopPlants;

    const failEvent = [...events].reverse().find((e) => e.failure || e.type === "collision-fail" || e.type === "fall" || e.type === "action-fail");
    const errorCode = failEvent?.failure || failEvent?.failureKind || "";

    let failure = execution?.error || "";
    if (!failure && !gateOpened) {
      failure = "还没有打开水闸开关放水，水渠依然干涸。";
    } else if (!failure && !worldSuccess) {
      failure = unseededIds.length
        ? `还有 ${unseededIds.length} 块田没有播种（${unseededIds.join("、")}）。`
        : "还没有把全部农田播上种子。";
    } else if (!failure && !conceptSuccess) {
      failure = "水渠通水且所有田都种上了，但还需要用『for』循环（重复卡片）把移动和播种放进循环体执行。";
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
        waterGateId: gateId,
        waterGateOpen: gateOpened,
        switchCount: switchEvents.length,
        loopCardCount: loopSteps.length,
        rangeEvents: rangeEvents.length,
        plantingLoops,
        totalLoopPlants,
        totalLoopMoves,
        plotCount: plots.length,
        seededCount: seededPlots.length,
        wastedIds,
        unseededIds
      },
      source: execution?.source || "",
      events: copy(events),
      programModel: model,
      programVersion: E().canonical(model),
      ruleVersion: E().canonical({ capability: "for-loop-terrace-plant" }),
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

  function edit(m, p, { action, field, value }) {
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
    if (!attempt) return "先走上高台执行『开水闸』放水，再用『重复』卡片完成梯田播种。";
    if (attempt.errorCode === "dry-plot" || /还没放水|土地太干/.test(attempt.failure || "")) {
      return "水渠还没放水，土地太干变成枯草了！请先走到西侧水闸开关上运行『开水闸 activate_switch()』，再循环播种。";
    }
    if (attempt.errorCode === "no-plot" || /这里不是田/.test(attempt.failure || "")) {
      return "Nova 在非田地上执行了播种。请检查『重复』次数是否多了，或把上下台阶与转向放在循环外。";
    }
    if (/当前位置没有开关/.test(attempt.failure || "")) {
      return "Nova 还没有站到水闸开关上就执行了『开水闸』。请先向前走到开关格子再激活。";
    }
    if (/高差之间没有相连台阶/.test(attempt.failure || "")) {
      return "高低梯田之间只能从相连台阶上下，请检查转弯方向或步数。";
    }
    if (!attempt.worldSuccess) {
      if (attempt.loopEvidence?.waterGateOpen === false && !attempt.failure) {
        return "水闸还没打开，水渠依然干涸。请先运行『开水闸』放水。";
      }
      const remaining = attempt.loopEvidence?.unseededIds || [];
      if (remaining.length && !/撞上|跌落|高差|开关/.test(attempt.failure || "")) {
        return `还有 ${remaining.length} 块田没有播种（例如 ${remaining[0]}）。请检查两段『重复』次数和循环体里的『播种』。`;
      }
      return attempt.failure || "任务还没有完成，请检查执行轨迹。";
    }
    if (!attempt.success) {
      return "水渠通水且所有田都种上了，但还没有证明用『for』循环（重复卡片）完成逐块播种。";
    }
    if (p.mastered) {
      return "本课已掌握！你用开水闸与『for』循环完成了双层梯田构造和独立迁移。";
    }
    if (m.early?.independent) {
      if (attempt.assisted || p.assisted) {
        return "这张图完成了，但当前卡片组用过强提示。请点“换一个等价版本”独立完成一次。";
      }
      return "迁移完成！";
    }
    return "构造完成！点击“下一步：独立迁移”挑战新立体沙盘。";
  }

  function makeRepeatCmd(id, count, actions) {
    return {
      id,
      action: "repeat",
      count,
      body: actions.map((action, idx) => ({ id: idx + 1, action })),
      nextBodyId: actions.length + 1
    };
  }

  function reference(m, p) {
    const d = draft(p);
    const variant = ((Number(p.variant) || 0) % 3 + 3) % 3;
    if (m.early?.independent) {
      if (variant === 0) {
        d.commands = [
          { id: 1, action: "move" },
          { id: 2, action: "switch" },
          makeRepeatCmd(3, 5, ["move", "plant"]),
          { id: 4, action: "move" },
          { id: 5, action: "right" },
          { id: 6, action: "move" },
          makeRepeatCmd(7, 5, ["move", "plant"])
        ];
      } else if (variant === 1) {
        d.commands = [
          { id: 1, action: "move" },
          { id: 2, action: "switch" },
          makeRepeatCmd(3, 3, ["move", "plant"]),
          { id: 4, action: "move" },
          { id: 5, action: "move" },
          { id: 6, action: "right" },
          makeRepeatCmd(7, 3, ["move", "plant"])
        ];
      } else {
        d.commands = [
          { id: 1, action: "move" },
          { id: 2, action: "switch" },
          makeRepeatCmd(3, 3, ["move", "plant"]),
          { id: 4, action: "move" },
          { id: 5, action: "right" },
          { id: 6, action: "move" },
          { id: 7, action: "move" },
          { id: 8, action: "right" },
          makeRepeatCmd(9, 3, ["move", "plant"])
        ];
      }
    } else {
      d.commands = [
        { id: 1, action: "move" },
        { id: 2, action: "switch" },
        makeRepeatCmd(3, 4, ["move", "plant"]),
        { id: 4, action: "move" },
        { id: 5, action: "right" },
        { id: 6, action: "move" },
        { id: 7, action: "move" },
        { id: 8, action: "right" },
        makeRepeatCmd(9, 4, ["move", "plant"])
      ];
    }
    d.selected = null;
    d.nextId = d.commands.length + 1;
    d.undo = null;
    E().expose(p, m, 3, true);
    return d;
  }

  root.CodeQuestTownV23Lesson11 = {
    LESSON_NO,
    VERSION_KEY,
    revision,
    DEFAULT_LIMIT,
    MAX_LOOP_BODY,
    MIN_LOOP_COUNT,
    MAX_LOOP_COUNT,
    WATER_SWITCH_ID,
    WATER_GATE_ID,
    ACTIONS,
    BODY_ACTIONS,
    CODE_MAP,
    scenario,
    draft,
    mission,
    program,
    source,
    compile,
    assess,
    record,
    reconcile,
    edit,
    feedback,
    reference
  };

  root.CodeQuestStructuredLessons.registerVariant(VERSION_KEY, LESSON_NO, {
    revision,
    mission,
    draft,
    source: (m, d) => source(m, d, false),
    compile,
    assess,
    record,
    reconcile,
    render: (m, p, context) => root.CodeQuestTownV23Lesson11UI.render(m, p, context),
    builder: (m, p, context) => root.CodeQuestTownV23Lesson11UI.builder(m, p, context),
    edit,
    feedback,
    reference
  });
})(typeof globalThis !== "undefined" ? globalThis : window);
