// 归属工单：10b · v2.2 第 2 课：相对转向送种子给农夫（课程适配器）
// PRD 第 5 节对应行：| 2 | 转向 | 绕过树林给农夫送种子 | — | 至少一次左转与一次右转产生正确朝向 | 镜头旋转当成角色转向 |
(function (root) {
  "use strict";

  const LESSON_NO = 2;
  const revision = "2.2-02.1";
  const DEFAULT_LIMIT = 12;
  const MAX_LIMIT = 64;
  const ALLOWED_ACTIONS = ["move", "left", "right", "collect"];

  const ACTIONS = {
    move: { label: "前进", code: "move()" },
    left: { label: "左转", code: "turn_left()" },
    right: { label: "右转", code: "turn_right()" },
    collect: { label: "拾取种子", code: "collect()" }
  };

  const DIR_INDEX = { N: 0, E: 1, S: 2, W: 3 };
  const DIR_LABELS = { N: "北", E: "东", S: "南", W: "西" };

  const E = () => root.CodeQuestEvidence;
  const copy = (value) => E().clone(value);

  function emptyTerrain() {
    return {
      version: "1.8",
      heights: {},
      stairs: [],
      portals: [],
      switches: [],
      gates: []
    };
  }

  function normalizeAction(value) {
    const raw = String(value || "").trim();
    if (raw === "turn_left") return "left";
    if (raw === "turn_right") return "right";
    return ALLOWED_ACTIONS.includes(raw) ? raw : null;
  }

  function makeSceneProps(grid, houseAt, plotAt, goalPad) {
    const props = [];
    grid.forEach((row, y) => {
      [...row].forEach((tile, x) => {
        if (tile === "#") {
          props.push({ kind: "pines", at: { x, y } });
        }
      });
    });
    props.push({ kind: "house", at: { x: houseAt.x, y: houseAt.y } });
    props.push({
      kind: "farm-plot",
      at: { x: plotAt.x, y: plotAt.y },
      goalPad: { x: goalPad.x, y: goalPad.y },
      requiredCollected: 1,
      requireArrival: true
    });
    return props;
  }

  function scenario(phase, variant = 0) {
    if (phase === "challenge") {
      const idx = ((Number(variant) || 0) % 3 + 3) % 3;
      if (idx === 0) {
        const grid = [
          "_________",
          "_gg#gRgg_",
          "_g###sgg_",
          "_gsssB#g_",
          "_gs##g#g_",
          "_gS##ggg_",
          "_________"
        ];
        const start = { x: 2, y: 5 };
        const seed = { x: 5, y: 3 };
        const goalPad = { x: 5, y: 1 };
        const houseAt = { x: 4, y: 1 };
        const plotAt = { x: 6, y: 1 };
        return {
          title: "北向小径绕松林",
          goal: "观察镜头旋转了，Nova 从南面出发朝北走。仍按 Nova 自己的朝向左右转弯，拾取种子后送到农夫那。",
          grid,
          start,
          startDir: "N",
          seed,
          goalPad,
          houseAt,
          plotAt,
          energy: 24,
          limit: DEFAULT_LIMIT,
          props: makeSceneProps(grid, houseAt, plotAt, goalPad),
          refCommands: ["move", "move", "right", "move", "move", "move", "collect", "left", "move", "move"],
          hints: [
            "观察画面旋转后，先看 Nova 的朝向箭头（初始朝北）。",
            "转向只改变 Nova 面对的方向，位置不变；先右转穿过林间道拾取种子，再左转朝北。",
            "参考开局：先连续 2 次前进到路口，再右转朝东走向种子。"
          ]
        };
      }
      if (idx === 1) {
        const grid = [
          "_________",
          "_gg###gg_",
          "_g###ssS_",
          "_gg##s#g_",
          "_gRssB#g_",
          "_gggg#gg_",
          "_________"
        ];
        const start = { x: 7, y: 2 };
        const seed = { x: 5, y: 4 };
        const goalPad = { x: 2, y: 4 };
        const houseAt = { x: 2, y: 3 };
        const plotAt = { x: 1, y: 4 };
        return {
          title: "西行松坡拐角路",
          goal: "Nova 从东侧出发朝西走。别被旋转后的画面带偏，按 Nova 的左手边、右手边绕过松林送种子。",
          grid,
          start,
          startDir: "W",
          seed,
          goalPad,
          houseAt,
          plotAt,
          energy: 24,
          limit: DEFAULT_LIMIT,
          props: makeSceneProps(grid, houseAt, plotAt, goalPad),
          refCommands: ["move", "move", "left", "move", "move", "collect", "right", "move", "move", "move"],
          hints: [
            "Nova 面向西时，它的左边是南、右边是北，和屏幕上的上下左右不同。",
            "先朝西走 2 格到路口，想清楚哪边能绕过松林去种子袋。",
            "参考开局：先 2 次前进，再左转朝南去拾取种子。"
          ]
        };
      }
      const grid = [
        "_________",
        "_gS#gggg_",
        "_gs###gg_",
        "_gsssB#g_",
        "_g###sgg_",
        "_gg##Rgg_",
        "_________"
      ];
      const start = { x: 2, y: 1 };
      const seed = { x: 5, y: 3 };
      const goalPad = { x: 5, y: 5 };
      const houseAt = { x: 6, y: 4 };
      const plotAt = { x: 6, y: 5 };
      return {
        title: "南行村口回环道",
        goal: "Nova 初始朝南站在北口。顺着 Nova 自己的左右拐过两处松林，拾取种子再送给南边的农夫。",
        grid,
        start,
        startDir: "S",
        seed,
        goalPad,
        houseAt,
        plotAt,
        energy: 24,
        limit: DEFAULT_LIMIT,
        props: makeSceneProps(grid, houseAt, plotAt, goalPad),
        refCommands: ["move", "move", "left", "move", "move", "move", "collect", "right", "move", "move"],
        hints: [
          "Nova 朝南时，它的左手边才是东边（和你在屏幕上看相反）。",
          "走到路口先向左转朝东取种子，拿到后再向右转朝南去农夫那。",
          "参考开局：先 2 次前进，再左转朝东。"
        ]
      };
    }

    const grid = [
      "_________",
      "_gg###gg_",
      "_Sss##gg_",
      "_ggs##gg_",
      "_ggBssRg_",
      "_ggggggg_",
      "_________"
    ];
    const start = { x: 1, y: 2 };
    const seed = { x: 3, y: 4 };
    const goalPad = { x: 6, y: 4 };
    const houseAt = { x: 6, y: 3 };
    const plotAt = { x: 6, y: 5 };
    return {
      title: "绕过松林送种子",
      goal: "松林挡在正前方。让 Nova 走至路口右转拾取种子袋，再左转把种子送给农夫。",
      grid,
      start,
      startDir: "E",
      seed,
      goalPad,
      houseAt,
      plotAt,
      energy: 24,
      limit: DEFAULT_LIMIT,
      props: makeSceneProps(grid, houseAt, plotAt, goalPad),
      refCommands: ["move", "move", "right", "move", "move", "collect", "left", "move", "move", "move"],
      hints: [
        "先看 Nova 的朝向箭头：面向东时，它的右手边是南，左手边是北。",
        "转向只改朝向，不会前进；到种子袋后要放「拾取种子」，再去农夫格。",
        "参考步骤：前进 2 格到路口，右转朝南走 2 格拾取种子，再左转朝东走 3 格到农夫。"
      ]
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
            foundationDrafts: copy(p.foundationDrafts || {}),
            townDrafts: copy(p.townDrafts || {})
          }
        };
      }
      p.contentRevision = revision;
      p.phase = "guided";
      p.variant = 0;
      p.foundationDrafts = {};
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
    const independent = p.phase === "challenge";
    const override = options?.limitOverride ?? base?.limitOverride;
    const limit = Number.isInteger(override) && override > 0 ? override : s.limit;

    const m = {
      ...base,
      lessonNo: LESSON_NO,
      contentRevision: revision,
      lessonMode: "v22-town-direction",
      grid: s.grid,
      startOverride: s.start,
      startDir: s.startDir,
      targetPositions: [s.seed],
      required: 1,
      energy: s.energy,
      terrain: emptyTerrain(),
      town: {
        version: "2.2",
        collectibleKind: "seed"
      },
      worldProps: copy(s.props),
      worldLabels: [
        { at: s.start, text: `起点 · 朝${DIR_LABELS[s.startDir]}` },
        { at: s.seed, text: "种子" },
        { at: s.goalPad, text: "农夫" }
      ],
      allowed: [],
      limit,
      solution: [],
      solutionFn: [],
      routeChoices: [],
      pythonStudio: null,
      functionEnabled: false,
      semanticConstraints: {
        capability: "relative-direction",
        initialDirection: s.startDir,
        seed: s.seed,
        goalPad: s.goalPad,
        limit
      },
      faultDescriptor: null,
      foundation: {
        title: s.title,
        start: s.start,
        startDir: s.startDir,
        seed: s.seed,
        goalPad: s.goalPad,
        houseAt: s.houseAt,
        plotAt: s.plotAt,
        refCommands: s.refCommands.slice()
      },
      early: {
        v18: true,
        independent,
        repairing: false,
        requiresUpload: false,
        key: `${revision}-${p.phase}-${p.variant}`,
        title: s.title,
        goal: s.goal,
        rule: "左转、右转以 Nova 当前朝向为准，转向只改变朝向，不改变位置。",
        mainStarter: [],
        functionStarter: [],
        faulty: [],
        phaseLabels: ["绕松林送种子", "视角旋转迁移"],
        targets: [{ ...s.seed, label: "种子" }],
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
    if (!preview && !commands.length) {
      throw new Error("先从左侧点一张指令卡，加入程序。");
    }
    if (!preview && commands.length > limit) {
      throw new Error(`最多放 ${limit} 条指令。`);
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
    return program(m, d, preview).source;
  }

  async function compile(m, d, Sk = root.Sk) {
    const desc = program(m, d, false);
    const runtime = root.CodeQuestPythonRuntime.create({
      Sk,
      initialEnergy: m.energy,
      apiCallLimit: 80,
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

  function analyzeTurnEvents(m, events) {
    let prevX = Number(m.startOverride?.x ?? 0);
    let prevY = Number(m.startOverride?.y ?? 0);
    let prevDir = DIR_INDEX[m.startDir] ?? 1;
    let stayDirs = [prevDir];
    let stayTurns = 0;
    let leftTurns = 0;
    let rightTurns = 0;
    let allTurnsStayed = true;
    let redundantSpin = false;

    for (const event of events) {
      const s = event?.state;
      const curX = Number.isInteger(s?.x) ? s.x : prevX;
      const curY = Number.isInteger(s?.y) ? s.y : prevY;
      const curDir = Number.isInteger(s?.direction)
        ? s.direction
        : (DIR_INDEX[s?.directionName] ?? prevDir);

      if (event?.type === "turn") {
        const stateUnchanged = curX === prevX && curY === prevY;
        const transitionUnchanged = !event.transition
          || (event.transition.from?.x === event.transition.to?.x
            && event.transition.from?.y === event.transition.to?.y);
        if (!stateUnchanged || !transitionUnchanged) {
          allTurnsStayed = false;
        }

        const delta = (curDir - prevDir + 4) % 4;
        if (delta === 3) {
          leftTurns += 1;
        } else if (delta === 1) {
          rightTurns += 1;
        }

        stayTurns += 1;
        if (stayDirs.includes(curDir) || stayTurns >= 3) {
          redundantSpin = true;
        }
        stayDirs.push(curDir);
      } else if (curX !== prevX || curY !== prevY) {
        stayDirs = [curDir];
        stayTurns = 0;
      }

      prevX = curX;
      prevY = curY;
      prevDir = curDir;
    }

    return {
      leftTurns,
      rightTurns,
      turnCount: leftTurns + rightTurns,
      allTurnsStayed,
      redundantSpin
    };
  }

  function assess(m, d, execution, assisted = false) {
    const rawEvents = execution?.events || [];
    const events = rawEvents.map((event) => ({ ...event, state: compactState(event.state) }));
    const final = execution?.finalState || {};
    const goalPad = m.foundation?.goalPad || m.targetPositions[0];
    const collectedCount = Array.isArray(final.collectedKeys) ? final.collectedKeys.length : 0;
    const collected = collectedCount >= Number(m.required || 1);
    const atGoalPad = Number(final.x) === Number(goalPad.x) && Number(final.y) === Number(goalPad.y);
    const worldSuccess = !execution?.error && collected && atGoalPad;

    const turnSummary = analyzeTurnEvents(m, events);
    const conceptSuccess = turnSummary.leftTurns >= 1
      && turnSummary.rightTurns >= 1
      && turnSummary.allTurnsStayed
      && !turnSummary.redundantSpin;

    let failure = execution?.error || "";
    if (!failure && !collected) {
      failure = "程序结束时还没有拾取种子袋。请先走到种子格执行 collect()，再送到农夫格。";
    } else if (!failure && !atGoalPad) {
      failure = "种子已经拾取，但 Nova 最后没有停在农夫所在的终点格。";
    } else if (!failure && !conceptSuccess) {
      if (turnSummary.redundantSpin) {
        failure = "已经送到种子了，但同一格内有多余的来回转向或整圈空转，请精简转向步骤。";
      } else if (!turnSummary.allTurnsStayed) {
        failure = "转向事件前后坐标发生了改变。";
      } else {
        failure = "已经送到种子了，但本课需要同时发生至少 1 次左转和 1 次右转来绕过松林。";
      }
    }

    const model = { commands: copy((d?.commands || []).map((c) => ({ action: c.action }))) };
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
      initialDirection: m.startDir,
      leftTurns: turnSummary.leftTurns,
      rightTurns: turnSummary.rightTurns,
      turnCount: turnSummary.turnCount,
      turnStayed: turnSummary.allTurnsStayed,
      redundantSpin: turnSummary.redundantSpin,
      collectedCount,
      atGoalPad,
      source: execution?.source || "",
      events: copy(events),
      program: [],
      routeProgram: [],
      path: [],
      trace: [],
      programModel: model,
      programVersion: E().canonical(model),
      ruleVersion: E().canonical({ capability: "relative-direction" }),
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
        return { reset: false, notice: `最多放 ${limit} 条指令。` };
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
      return "按 Nova 当前的朝向安排前进、左转、右转和拾取种子，再点运行。";
    }
    if (!attempt.success) return attempt.failure || "请对照 Nova 的朝向箭头再检查一次路线。";
    if (p.mastered) {
      return "本课已掌握！即使观察视角旋转，你也能按 Nova 自己的朝向判断左右。";
    }
    if (m.early?.independent) {
      if (attempt.assisted || p.assisted) {
        return "这张图送达了，但当前方案用过强提示。点「换一个等价版本」独立完成即可掌握。";
      }
      return "迁移完成！";
    }
    return attempt.assisted
      ? "引导路线已完成！点下方「下一步：视角旋转迁移」独立完成即可掌握。"
      : "种子已经送到农田冒出绿苗！接着点「下一步：视角旋转迁移」试试旋转后的视角。";
  }

  function reference(m, p) {
    const d = draft(p);
    const refCommands = m.foundation?.refCommands || scenario(p.phase, p.variant).refCommands;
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
    render: (m, p, context) => root.CodeQuestTownLesson02UI.render(m, p, context),
    builder: (m, p, context) => root.CodeQuestTownLesson02UI.builder(m, p, context),
    edit,
    feedback,
    reference
  };

  root.CodeQuestTownLesson02 = {
    LESSON_NO,
    revision,
    DEFAULT_LIMIT,
    ALLOWED_ACTIONS,
    ACTIONS,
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

  root.CodeQuestStructuredLessons.supersede(LESSON_NO, adapter);
})(typeof globalThis !== "undefined" ? globalThis : window);
