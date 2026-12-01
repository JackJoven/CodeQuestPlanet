// 归属工单：10f · v2.2 第 6 课：集市开张（任务分段与先决条件 · 课程适配器）
// PRD 第 5 节对应行：| 6 | 任务分段 | 集市开张：取货 → 按按钮开店门 → 上架 | — | 三段依赖按序发生 | 先上架后开门 |
(function (root) {
  "use strict";

  const LESSON_NO = 6;
  const revision = "2.2-06.1";
  const DEFAULT_LIMIT = 36;
  const MAX_LIMIT = 64;
  const ALLOWED = ["move", "left", "right", "collect", "switch", "upload"];

  const ACTIONS = {
    move: { label: "前进", code: "move()", kind: "move" },
    left: { label: "左转", code: "turn_left()", kind: "turn" },
    right: { label: "右转", code: "turn_right()", kind: "turn" },
    collect: { label: "拾取面包", code: "collect()", kind: "collect" },
    switch: { label: "按开关开店门", code: "activate_switch()", kind: "logic" },
    upload: { label: "货台上架", code: "upload()", kind: "logic" }
  };

  const DIR_LABELS = { N: "北", E: "东", S: "南", W: "西" };

  const E = () => root.CodeQuestEvidence;
  const copy = (value) => E().clone(value);

  function normalizeAction(value) {
    const raw = String(value || "").trim();
    if (raw === "turn_left") return "left";
    if (raw === "turn_right") return "right";
    if (raw === "activate_switch") return "switch";
    return ALLOWED.includes(raw) ? raw : null;
  }

  function makeHeights(points, level = 1) {
    const heights = {};
    for (const pt of points) {
      heights[`${pt.x},${pt.y}`] = level;
    }
    return heights;
  }

  function makeTerrain(switchAt, gateAt, propPoints) {
    return {
      version: "1.8",
      heights: makeHeights(propPoints, 1),
      stairs: [],
      portals: [],
      switches: [{ id: "SW1", at: { x: switchAt.x, y: switchAt.y } }],
      gates: [{ id: "G1", at: { x: gateAt.x, y: gateAt.y }, switchId: "SW1" }]
    };
  }

  function makeProps({ shopLiveAt, bakeryAt, stalls }) {
    const props = [
      { kind: "shop-live", at: { x: shopLiveAt.x, y: shopLiveAt.y } },
      { kind: "bakery", at: { x: bakeryAt.x, y: bakeryAt.y } }
    ];
    for (const pt of stalls) {
      props.push({ kind: "stall", at: { x: pt.x, y: pt.y } });
    }
    return props;
  }

  function buildRefCommands({ dW, dE, startDir, toSwitch, toRelay, order }) {
    const go = (n) => Array(Math.max(0, n)).fill("move");
    const turnMap = {
      N: { W: ["left"], E: ["right"] },
      E: { W: ["left", "left"], E: [] },
      S: { W: ["right"], E: ["left"] },
      W: { W: [], E: ["left", "left"] }
    };
    const firstSide = order === "west" ? "W" : "E";
    const secondSide = firstSide === "W" ? "E" : "W";
    const firstDist = firstSide === "W" ? dW : dE;
    const secondDist = secondSide === "W" ? dW : dE;

    const cmds = [];
    // 1. Go from S to first bread stall
    cmds.push(...turnMap[startDir][firstSide], ...go(firstDist), "collect");
    // 2. Turn around and cross to opposite bread stall
    if (firstSide === "W") {
      cmds.push("right", "right");
    } else {
      cmds.push("left", "left");
    }
    cmds.push(...go(firstDist + secondDist), "collect");
    // 3. Return to center junction S and face South
    if (secondSide === "W") {
      cmds.push("right", "right", ...go(secondDist), "right");
    } else {
      cmds.push("left", "left", ...go(secondDist), "left");
    }
    // 4. South shop corridor: switch -> gate -> counter -> upload
    cmds.push(...go(toSwitch), "switch", ...go(toRelay - toSwitch), "upload");
    return cmds;
  }

  function scenario(phase, variant = 0) {
    if (phase === "challenge") {
      const idx = ((Number(variant) || 0) % 3 + 3) % 3;
      if (idx === 0) {
        // 变体 0：非对称支路（西 3 东 4），起点朝北，浅门廊（SW1=+1, G1=+2, R=+3）
        const start = { x: 4, y: 2 };
        const startDir = "N";
        const westBread = { x: 1, y: 2 };
        const eastBread = { x: 8, y: 2 };
        const switchAt = { x: 4, y: 3 };
        const gateAt = { x: 4, y: 4 };
        const relayAt = { x: 4, y: 5 };
        const shopLiveAt = { x: 3, y: 5 };
        const bakeryAt = { x: 4, y: 1 };
        const stalls = [{ x: 1, y: 1 }, { x: 8, y: 1 }, { x: 5, y: 5 }];
        const grid = [
          "__________",
          "_gggggggg_",
          "_BssSsssB_",
          "____s_____",
          "____s_____",
          "___gRg____",
          "__________"
        ];
        const refWest = buildRefCommands({ dW: 3, dE: 4, startDir, toSwitch: 1, toRelay: 3, order: "west" });
        const refEast = buildRefCommands({ dW: 3, dE: 4, startDir, toSwitch: 1, toRelay: 3, order: "east" });
        return {
          title: "集市变奏 · 东长西短广场",
          goal: "广场改成西短（3 步）东长（4 步），Nova 初始朝北，店门就在前面。收齐 2 份面包后按开关开门并上架。",
          grid,
          start,
          startDir,
          westBread,
          eastBread,
          switchAt,
          gateAt,
          relayAt,
          shopLiveAt,
          bakeryAt,
          stalls,
          limit: DEFAULT_LIMIT,
          energy: 56,
          terrain: makeTerrain(switchAt, gateAt, [shopLiveAt, bakeryAt, ...stalls]),
          props: makeProps({ shopLiveAt, bakeryAt, stalls }),
          refWest,
          refEast,
          hints: [
            "先看 Nova 的朝向：初始朝北，往西需要左转，往东需要右转；东西两摊先后顺序可以自己决定。",
            "向南走 1 步就是门开关，按开关后再向南走 2 步穿过店门到货台执行货台上架。",
            "参考开局（先西后东）：左转走 3 步拾取，掉头走 7 步拾取，再回中央左转朝南进门廊。"
          ]
        };
      }

      if (idx === 1) {
        // 变体 1：非对称支路（西 4 东 2），起点朝西，深门廊（SW1=+2, G1=+4, R=+5）
        const start = { x: 5, y: 2 };
        const startDir = "W";
        const westBread = { x: 1, y: 2 };
        const eastBread = { x: 7, y: 2 };
        const switchAt = { x: 5, y: 4 };
        const gateAt = { x: 5, y: 6 };
        const relayAt = { x: 5, y: 7 };
        const shopLiveAt = { x: 4, y: 7 };
        const bakeryAt = { x: 5, y: 1 };
        const stalls = [{ x: 1, y: 1 }, { x: 7, y: 1 }, { x: 6, y: 7 }];
        const grid = [
          "_________",
          "_ggggggg_",
          "_BsssSsB_",
          "_____s___",
          "_____s___",
          "_____s___",
          "_____s___",
          "____gRg__",
          "_________"
        ];
        const refWest = buildRefCommands({ dW: 4, dE: 2, startDir, toSwitch: 2, toRelay: 5, order: "west" });
        const refEast = buildRefCommands({ dW: 4, dE: 2, startDir, toSwitch: 2, toRelay: 5, order: "east" });
        return {
          title: "集市变奏 · 西行深门廊",
          goal: "这次西路更长（4 步）、东路更短（2 步），Nova 朝西出发且南侧走廊更深。先取齐 2 份面包，再按开关进深廊上架。",
          grid,
          start,
          startDir,
          westBread,
          eastBread,
          switchAt,
          gateAt,
          relayAt,
          shopLiveAt,
          bakeryAt,
          stalls,
          limit: DEFAULT_LIMIT,
          energy: 56,
          terrain: makeTerrain(switchAt, gateAt, [shopLiveAt, bakeryAt, ...stalls]),
          props: makeProps({ shopLiveAt, bakeryAt, stalls }),
          refWest,
          refEast,
          hints: [
            "Nova 初始朝西，正前方 4 步是西摊面包；也可以先掉头 2 步拿东摊面包。",
            "注意深门廊的步数：从中央岔路口向南走 2 步到开关，按完开关还要再走 3 步才到货台。",
            "参考开局（先西后东）：前进 4 步拾取，掉头前进 6 步拾取，再回中央左转朝南进门廊。"
          ]
        };
      }

      // 变体 2：对称支路（西 3 东 3），起点朝南，长走廊（SW1=+3, G1=+4, R=+5）
      const start = { x: 4, y: 2 };
      const startDir = "S";
      const westBread = { x: 1, y: 2 };
      const eastBread = { x: 7, y: 2 };
      const switchAt = { x: 4, y: 5 };
      const gateAt = { x: 4, y: 6 };
      const relayAt = { x: 4, y: 7 };
      const shopLiveAt = { x: 3, y: 7 };
      const bakeryAt = { x: 5, y: 7 };
      const stalls = [{ x: 1, y: 1 }, { x: 4, y: 1 }, { x: 7, y: 1 }];
      const grid = [
        "_________",
        "_ggggggg_",
        "_BssSssB_",
        "____s____",
        "____s____",
        "____s____",
        "____s____",
        "___gRg___",
        "_________"
      ];
      const refWest = buildRefCommands({ dW: 3, dE: 3, startDir, toSwitch: 3, toRelay: 5, order: "west" });
      const refEast = buildRefCommands({ dW: 3, dE: 3, startDir, toSwitch: 3, toRelay: 5, order: "east" });
      return {
        title: "集市变奏 · 朝南长街店铺",
        goal: "Nova 初始直接面向南侧店门！别急着直接往南走，先去东西两摊取齐 2 份面包，再进走廊按开关、进门上架。",
        grid,
        start,
        startDir,
        westBread,
        eastBread,
        switchAt,
        gateAt,
        relayAt,
        shopLiveAt,
        bakeryAt,
        stalls,
        limit: DEFAULT_LIMIT,
        energy: 56,
        terrain: makeTerrain(switchAt, gateAt, [shopLiveAt, bakeryAt, ...stalls]),
        props: makeProps({ shopLiveAt, bakeryAt, stalls }),
        refWest,
        refEast,
        hints: [
          "虽然 Nova 正对着南边店门，但货品在西、东两侧各 3 步外，只按开关不取货无法上架。",
          "从岔路口向南走 3 步才到门开关，按开关后再走 2 步经过店门到达货台。",
          "参考开局（先东后西）：左转走 3 步拾取东摊，掉头走 6 步拾取西摊，再回中央右转朝南进门廊。"
        ]
      };
    }

    // 引导阶段（guided）：对称 T 字广场（西 3 东 3，起点朝东，门廊深度 4：SW1=+2, G1=+3, R=+4）
    const start = { x: 4, y: 2 };
    const startDir = "E";
    const westBread = { x: 1, y: 2 };
    const eastBread = { x: 7, y: 2 };
    const switchAt = { x: 4, y: 4 };
    const gateAt = { x: 4, y: 5 };
    const relayAt = { x: 4, y: 6 };
    const shopLiveAt = { x: 3, y: 6 };
    const bakeryAt = { x: 4, y: 1 };
    const stalls = [{ x: 1, y: 1 }, { x: 7, y: 1 }, { x: 5, y: 6 }];
    const grid = [
      "_________",
      "_ggggggg_",
      "_BssSssB_",
      "____s____",
      "____s____",
      "____s____",
      "___gRg___",
      "_________"
    ];
    const refEast = buildRefCommands({ dW: 3, dE: 3, startDir, toSwitch: 2, toRelay: 4, order: "east" });
    const refWest = buildRefCommands({ dW: 3, dE: 3, startDir, toSwitch: 2, toRelay: 4, order: "west" });
    return {
      title: "集市开张",
      goal: "集市开张啦！先去东、西两支路取齐 2 份面包（顺序可自选），再进南侧走廊按开关打开店门，到货台上架开张。",
      grid,
      start,
      startDir,
      westBread,
      eastBread,
      switchAt,
      gateAt,
      relayAt,
      shopLiveAt,
      bakeryAt,
      stalls,
      limit: DEFAULT_LIMIT,
      energy: 56,
      terrain: makeTerrain(switchAt, gateAt, [shopLiveAt, bakeryAt, ...stalls]),
      props: makeProps({ shopLiveAt, bakeryAt, stalls }),
      refEast,
      refWest,
      hints: [
        "先把大任务拆成三段：1. 拿齐西东两份面包；2. 走到南走廊开关处按开关；3. 进门到货台上架。",
        "先去东摊还是先去西摊都可以，但未按开关不能过门，少拿 1 份面包也不能上架。",
        "参考路线（先东后西）：前进 3 步拾取东摊，掉头前进 6 步拾取西摊，回中央右转走 2 步按开关，再走 2 步上货台执行上架。"
      ]
    };
  }

  function programModel(d) {
    return {
      commands: (d.commands || []).map((c) => ({ action: c.action }))
    };
  }

  function draft(p) {
    const taskKey = `${p.phase}-${p.variant}`;
    p.townDrafts ||= {};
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
            progressiveDrafts: copy(p.progressiveDrafts || {})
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
    const limit = Number.isInteger(options?.limitOverride) && options.limitOverride > 0
      ? options.limitOverride
      : s.limit;

    const m = {
      ...base,
      lessonNo: LESSON_NO,
      contentRevision: revision,
      lessonMode: "v22-town-subtask-dependency",
      grid: s.grid,
      startOverride: copy(s.start),
      startDir: s.startDir,
      targetPositions: [copy(s.westBread), copy(s.eastBread)],
      required: 2,
      energy: s.energy,
      terrain: copy(s.terrain),
      town: {
        version: "2.2",
        collectibleKind: "bread"
      },
      worldProps: copy(s.props),
      worldLabels: [
        { at: copy(s.westBread), text: "西摊面包" },
        { at: copy(s.eastBread), text: "东摊面包" },
        { at: copy(s.switchAt), text: "门开关" },
        { at: copy(s.relayAt), text: "商铺货台" }
      ],
      allowed: [],
      limit,
      functionEnabled: false,
      solution: [],
      solutionFn: [],
      pythonStudio: null,
      routeChoices: [],
      semanticConstraints: {
        capability: "subtask-dependency",
        collectibleKind: "bread",
        required: 2,
        limit
      },
      faultDescriptor: null,
      townLessonMeta: {
        title: s.title,
        start: copy(s.start),
        startDir: s.startDir,
        westBread: copy(s.westBread),
        eastBread: copy(s.eastBread),
        switchAt: copy(s.switchAt),
        gateAt: copy(s.gateAt),
        relayAt: copy(s.relayAt),
        shopLiveAt: copy(s.shopLiveAt),
        bakeryAt: copy(s.bakeryAt),
        stalls: copy(s.stalls),
        refEast: s.refEast.slice(),
        refWest: s.refWest.slice()
      },
      early: {
        v18: true,
        independent: p.phase === "challenge",
        repairing: false,
        requiresUpload: true,
        key: `${revision}-${p.phase}-${p.variant}`,
        title: s.title,
        goal: s.goal,
        rule: "取货（先西先东皆可）→ 按开关开店门 → 到商铺货台上架；每项先决条件都会在运行中真实检查。",
        mainStarter: [],
        functionStarter: [],
        faulty: [],
        phaseLabels: ["拆分三段任务", "集市布局迁移"],
        targets: [
          { ...copy(s.westBread), label: "西摊面包" },
          { ...copy(s.eastBread), label: "东摊面包" }
        ],
        prediction: { options: [] },
        hints: copy(s.hints)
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

  function describeProgram(m, d, preview = false) {
    const commands = Array.isArray(d?.commands) ? d.commands : [];
    const limit = Number.isInteger(m?.limit) && m.limit > 0 ? m.limit : DEFAULT_LIMIT;
    if (!preview && !commands.length) {
      throw new Error("先从左侧点击一张指令卡，加入我的程序。");
    }
    if (!preview && commands.length > limit) {
      throw new Error(`最多放 ${limit} 张指令卡。`);
    }

    const lines = [];
    const steps = [];
    commands.forEach((command, index) => {
      const info = ACTIONS[command.action];
      if (!info) {
        throw new Error(`第 ${index + 1} 条指令无法识别。`);
      }
      lines.push(info.code);
      steps.push({
        id: `command-${command.id}`,
        commandId: command.id,
        index,
        kind: command.action,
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
      apiCallLimit: 180,
      allowedFunctions: new Set(["move", "turn_left", "turn_right", "collect", "activate_switch", "upload"]),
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
      uploaded: Boolean(s.uploaded),
      ticks: s.ticks,
      gates: s.gates ? { ...s.gates } : {}
    };
  }

  function assess(m, d, execution, assisted = false) {
    const rawEvents = execution?.events || [];
    const events = rawEvents.map((event) => ({ ...event, state: compactState(event.state) }));
    const finalState = execution?.finalState || {};
    const collectedKeys = Array.isArray(finalState.collectedKeys) ? finalState.collectedKeys : [];
    const requiredCount = Number(m.required || 2);
    const worldSuccess = Boolean(
      !execution?.error
      && collectedKeys.length === requiredCount
      && finalState.uploaded === true
    );

    const collectIndices = [];
    events.forEach((event, index) => {
      if (event.type === "collect") collectIndices.push(index);
    });
    const uploadIndex = events.findIndex((event) => event.type === "upload");
    const switchLatched = events.some((event) => event.type === "switch");
    const collectedBeforeUpload = uploadIndex >= 0
      && collectIndices.length === requiredCount
      && collectIndices.every((index) => index < uploadIndex);

    const conceptSuccess = Boolean(
      worldSuccess
      && collectedBeforeUpload
      && switchLatched
    );

    const relayAt = m.townLessonMeta?.relayAt;
    let failure = execution?.error || "";
    if (!failure && !worldSuccess) {
      if (collectedKeys.length < requiredCount) {
        failure = `程序结束时还没有收齐 ${requiredCount} 份面包（当前已取 ${collectedKeys.length}/${requiredCount} 份）。`;
      } else if (!switchLatched) {
        failure = "2 份面包已经收齐，但还没有到南侧走廊按开关打开店门并上架。";
      } else if (relayAt && Number(finalState.x) === Number(relayAt.x) && Number(finalState.y) === Number(relayAt.y)) {
        failure = "已经站到商铺货台了，还差最后执行 upload() 完成货台上架。";
      } else {
        failure = "2 份面包已收齐且店门已打开，但还没有走进店门到商铺货台执行 upload() 上架。";
      }
    } else if (!failure && !conceptSuccess) {
      failure = "请确认 2 份面包都在上架前拾取，并且按下了门开关打开店门。";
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
      collectedCount: collectedKeys.length,
      requiredCount,
      switchLatched,
      gateOpen: Boolean(finalState.gates?.G1),
      uploaded: Boolean(finalState.uploaded),
      collectedBeforeUpload,
      collectOrder: collectIndices.map((idx) => {
        const st = events[idx]?.state;
        return st ? `${st.x},${st.y}` : "";
      }),
      source: execution?.source || "",
      events: copy(events),
      program: [],
      routeProgram: [],
      path: [],
      trace: [],
      programModel: model,
      programVersion: E().canonical(model),
      ruleVersion: E().canonical({ capability: "subtask-dependency" }),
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
      nextId: d.nextId
    };
  }

  function edit(m, p, { action, field, value } = {}) {
    void field;
    const d = draft(p);
    const limit = Number.isInteger(m?.limit) && m.limit > 0 ? m.limit : DEFAULT_LIMIT;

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
      return "先取齐西、东两摊面包（顺序不限），再按开关打开店门，最后到货台上架开张。";
    }
    if (!attempt.success) {
      return attempt.failure || "请对照分段进度检查取货、按开关与上架的顺序。";
    }
    if (p.mastered) {
      return "本课已掌握！你已能在不同集市广场布局下按先决条件完成分段开张。";
    }
    if (m.early?.independent) {
      if (attempt.assisted || p.assisted) {
        return "这家集市已经开张，但本次用过强提示。点「换一个等价版本」独立完成即可掌握。";
      }
      return "迁移完成！";
    }
    return attempt.assisted
      ? "引导集市已开张！点下方「下一步：集市布局迁移」独立完成即可掌握。"
      : "面包已经全部上架，集市商铺点亮开张啦！点下方「下一步：集市布局迁移」试试新布局。";
  }

  function reference(m, p) {
    const d = draft(p);
    const refCommands = m.townLessonMeta?.refEast || scenario(p.phase, p.variant).refEast;
    d.commands = refCommands.map((action, index) => ({ id: index + 1, action }));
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
    source: (m, d) => source(m, d, false),
    compile,
    assess,
    record,
    reconcile,
    render: (m, p, context) => root.CodeQuestTownLesson06UI.render(m, p, context),
    builder: (m, p, context) => root.CodeQuestTownLesson06UI.builder(m, p, context),
    edit,
    feedback,
    reference
  };

  root.CodeQuestTownLesson06 = {
    LESSON_NO,
    revision,
    DEFAULT_LIMIT,
    MAX_LIMIT,
    ALLOWED,
    ACTIONS,
    scenario,
    draft,
    mission,
    describeProgram,
    program: describeProgram,
    source,
    compile,
    assess,
    record,
    reconcile,
    edit,
    feedback,
    reference
  };

  root.CodeQuestStructuredLessons.supersede(LESSON_NO, adapter);
})(typeof globalThis !== "undefined" ? globalThis : window);
