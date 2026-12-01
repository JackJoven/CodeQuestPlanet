// 归属工单：10a · v2.2 第 1 课：顺序搬木材建小屋（对照基线）（课程适配器）
// PRD 第 5 节对应行：| 1 | 顺序 | 把 3 块木材（黄色方块）搬到工地，小屋立起来 | —（`collect`） | 3 次成功采集后到达工地 | 少走 / 多走一步；漏采一块 |
(function (root) {
  "use strict";

  const LESSON_NO = 1;
  const revision = "2.2-01.1";
  const MAX_LIMIT = 64;
  const MAIN_ALLOWED = ["move", "collect"];

  const ACTIONS = {
    move: { label: "前进", code: "move()", kind: "move" },
    collect: { label: "拾取木材", code: "collect()", kind: "collect" }
  };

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

  function makeProps(houseAt, goalPad, requiredWood) {
    return [
      {
        kind: "delivery-house",
        at: { x: houseAt.x, y: houseAt.y },
        goalPad: { x: goalPad.x, y: goalPad.y },
        requiredWood,
        progressive: false
      }
    ];
  }

  /**
   * Build deterministic guided and 3 linear challenge scenarios for v2.2 Lesson 1.
   */
  function scenario(phase, variant = 0) {
    if (phase === "challenge") {
      const idx = (((Number(variant) || 0) % 3) + 3) % 3;
      if (idx === 0) {
        // 变体 0：西行直路（E <- W，9x5，3 块木材不等间距）
        const start = { x: 7, y: 2 };
        const goalPad = { x: 1, y: 2 };
        const houseAt = { x: 1, y: 1 };
        const targetPositions = [{ x: 6, y: 2 }, { x: 5, y: 2 }, { x: 3, y: 2 }];
        return {
          title: "西行搬木材",
          goal: "Nova 改成朝西出发了，按顺序收齐 3 块木材再停在终点。",
          grid: [
            "_________",
            "_ggggggg_",
            "_RsssssS_",
            "_ggggggg_",
            "_________"
          ],
          start,
          startDir: "W",
          targetPositions,
          required: 3,
          goalPad,
          houseAt,
          energy: 24,
          limit: 11,
          firstDist: 1,
          terrain: emptyTerrain(),
          town: { version: "2.2", collectibleKind: "wood" },
          props: makeProps(houseAt, goalPad, 3),
          worldLabels: [
            { at: start, text: "起点 · 朝西" },
            { at: houseAt, text: "小屋工地" }
          ],
          refMain: ["move", "collect", "move", "collect", "move", "move", "collect", "move", "move"],
          hints: [
            "Nova 面向西边，每次前进会向左移动 1 格。",
            "先数清到每块木材的步数，拾取后再继续向西走到终点。",
            "局部提示：先走 1 步、1 步、2 步依次拾取 3 块木材，最后走 2 步停在终点。"
          ]
        };
      }

      if (idx === 1) {
        // 变体 1：稀疏 2 块木材直路（9x5，总木材数与间距变化）
        const start = { x: 1, y: 2 };
        const goalPad = { x: 7, y: 2 };
        const houseAt = { x: 7, y: 1 };
        const targetPositions = [{ x: 3, y: 2 }, { x: 6, y: 2 }];
        return {
          title: "稀疏木材直路",
          goal: "这次只有 2 块木材且间隔更远，收齐后再走到终点。",
          grid: [
            "_________",
            "_ggggggg_",
            "_SsssssR_",
            "_ggggggg_",
            "_________"
          ],
          start,
          startDir: "E",
          targetPositions,
          required: 2,
          goalPad,
          houseAt,
          energy: 24,
          limit: 10,
          firstDist: 2,
          terrain: emptyTerrain(),
          town: { version: "2.2", collectibleKind: "wood" },
          props: makeProps(houseAt, goalPad, 2),
          worldLabels: [
            { at: start, text: "起点" },
            { at: houseAt, text: "小屋工地" }
          ],
          refMain: ["move", "move", "collect", "move", "move", "move", "collect", "move"],
          hints: [
            "起点和第 1 块木材之间隔着 1 格空路，需要走 2 步才能踩上去。",
            "不要在空地上点拾取木材，走到木材格再执行 collect()。",
            "局部提示：前进 2 步拾取第 1 块，前进 3 步拾取第 2 块，再前进 1 步到终点。"
          ]
        };
      }

      // 变体 2：加长直路 4 块木材（10x5，路径长度与木材总数增加）
      const start = { x: 1, y: 2 };
      const goalPad = { x: 8, y: 2 };
      const houseAt = { x: 8, y: 1 };
      const targetPositions = [{ x: 2, y: 2 }, { x: 3, y: 2 }, { x: 5, y: 2 }, { x: 7, y: 2 }];
      return {
        title: "长街搬运 4 块木材",
        goal: "街道加长了，沿直路收齐 4 块木材再走到终点立起小屋。",
        grid: [
          "__________",
          "_gggggggg_",
          "_SssssssR_",
          "_gggggggg_",
          "__________"
        ],
        start,
        startDir: "E",
        targetPositions,
        required: 4,
        goalPad,
        houseAt,
        energy: 24,
        limit: 13,
        firstDist: 1,
        terrain: emptyTerrain(),
        town: { version: "2.2", collectibleKind: "wood" },
        props: makeProps(houseAt, goalPad, 4),
        worldLabels: [
          { at: start, text: "起点" },
          { at: houseAt, text: "小屋工地" }
        ],
        refMain: [
          "move", "collect", "move", "collect",
          "move", "move", "collect",
          "move", "move", "collect", "move"
        ],
        hints: [
          "前两块木材紧挨着起点，后两块中间各隔了 1 格空路。",
          "依次收齐 4 块木材后，还要再前进 1 步才会站上终点。",
          "局部提示：前两块各走 1 步拾取，后两块各走 2 步拾取，最后走 1 步到终点。"
        ]
      };
    }

    // 引导构造（guided）：9x5 直路，S=(1,2) 朝东，3 块木材，R=(7,2)，delivery-house=(7,1)
    const start = { x: 1, y: 2 };
    const goalPad = { x: 7, y: 2 };
    const houseAt = { x: 7, y: 1 };
    const targetPositions = [{ x: 2, y: 2 }, { x: 4, y: 2 }, { x: 5, y: 2 }];
    return {
      title: "搬木材建小屋",
      goal: "用「前进」和「拾取木材」收齐 3 块木材，走到终点就能立起小屋。",
      grid: [
        "_________",
        "_ggggggg_",
        "_SsssssR_",
        "_ggggggg_",
        "_________"
      ],
      start,
      startDir: "E",
      targetPositions,
      required: 3,
      goalPad,
      houseAt,
      energy: 24,
      limit: 11,
      firstDist: 1,
      terrain: emptyTerrain(),
      town: { version: "2.2", collectibleKind: "wood" },
      props: makeProps(houseAt, goalPad, 3),
      worldLabels: [
        { at: start, text: "起点" },
        { at: houseAt, text: "小屋工地" }
      ],
      refMain: ["move", "collect", "move", "move", "collect", "move", "collect", "move", "move"],
      hints: [
        "起点不算走一步，先数从起点到第 1 块木材要走几步。",
        "站到木材格后再执行拾取木材，收齐 3 块才能走到终点。",
        "局部提示：按顺序排好 前进→拾取→前进2→拾取→前进→拾取→前进2。"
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
      if (!item || !MAIN_ALLOWED.includes(item.action)) continue;
      const rawId = Number(item.id);
      const id = Number.isInteger(rawId) && rawId > 0 ? rawId : nextId;
      clean.push({ id, action: item.action });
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
      lessonMode: "v22-town-sequence",
      grid: s.grid,
      startOverride: copy(s.start),
      startDir: s.startDir,
      targetPositions: copy(s.targetPositions),
      required: s.required,
      energy: s.energy,
      terrain: copy(s.terrain),
      town: copy(s.town),
      worldProps: copy(s.props),
      worldLabels: copy(s.worldLabels),
      allowed: [],
      limit,
      functionEnabled: false,
      solution: [],
      solutionFn: [],
      pythonStudio: null,
      routeChoices: [],
      semanticConstraints: {
        capability: "ordered-move-then-collect",
        collectibleKind: "wood",
        goalPad: copy(s.goalPad),
        required: s.required,
        limit
      },
      faultDescriptor: null,
      townLessonMeta: {
        title: s.title,
        goalPad: copy(s.goalPad),
        houseAt: copy(s.houseAt),
        firstDist: s.firstDist,
        refMain: copy(s.refMain)
      },
      early: {
        v18: true,
        independent: p.phase === "challenge",
        repairing: false,
        key: `${revision}-${p.phase}-${p.variant}`,
        requiresUpload: false,
        title: s.title,
        goal: s.goal,
        rule: "程序从上到下依次执行；踩到木材后再拾取，收齐全部木材并停在终点。",
        mainStarter: [],
        functionStarter: [],
        faulty: [],
        phaseLabels: ["顺序搬木材", "直线变化迁移"],
        targets: s.targetPositions.map((pt, idx) => ({ ...pt, label: `木材 ${idx + 1}` })),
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
    const commands = d.commands || [];
    const limit = Number.isInteger(m?.limit) && m.limit > 0 ? m.limit : 11;

    if (!preview && !commands.length) {
      throw new Error("先点一条指令，加入程序。");
    }
    if (!preview && commands.length > limit) {
      throw new Error(`最多放 ${limit} 张指令卡。`);
    }

    const lines = [];
    const steps = [];
    commands.forEach((command, index) => {
      const info = ACTIONS[command.action];
      if (!info) throw new Error(`第 ${index + 1} 条指令无效。`);
      lines.push(info.code);
      steps.push({
        id: `command-${command.id}`,
        commandId: command.id,
        index,
        kind: info.kind,
        action: command.action,
        label: info.label,
        code: info.code,
        line: index + 1,
        endLine: index + 1
      });
    });
    return { source: lines.join("\n"), steps };
  }

  function source(m, d) {
    return describeProgram(m, d, false).source;
  }

  async function compile(m, d, Sk = root.Sk) {
    const description = describeProgram(m, d, false);
    const runtime = root.CodeQuestPythonRuntime.create({
      Sk,
      initialEnergy: m.energy,
      apiCallLimit: 80,
      allowedFunctions: new Set(["move", "collect"]),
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
      const result = await runtime.compile(description.source);
      execution = { source: description.source, events: result.events, finalState: result.finalState, error: null };
    } catch (error) {
      execution = {
        source: description.source,
        events: error.partialEvents || [],
        finalState: error.partialState || {},
        error: root.CodeQuestPythonRuntime.friendlyErrorMessage(error)
      };
    }

    execution.events = (execution.events || []).map((event) => {
      const step = description.steps.find((s) => event.line >= s.line && event.line <= s.endLine);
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
      gates: s.gates ? { ...s.gates } : {},
      town: s.town ? { collectibleKind: s.town.collectibleKind } : undefined
    };
  }

  function assess(m, d, execution, assisted = false) {
    const events = (execution.events || []).map((event) => ({ ...event, state: compactState(event.state) }));
    const final = execution.finalState || {};
    const goalPad = m.townLessonMeta?.goalPad || null;
    const required = Number(m.required || 0);
    const collectedKeys = Array.isArray(final.collectedKeys) ? final.collectedKeys : [];
    const targetSet = new Set((m.targetPositions || []).map((pt) => `${pt.x},${pt.y}`));

    const atGoalPad = Boolean(
      goalPad
      && Number(final.x) === Number(goalPad.x)
      && Number(final.y) === Number(goalPad.y)
    );
    const worldSuccess = Boolean(!execution.error && collectedKeys.length === required && atGoalPad);

    const collectEvents = events.filter((e) => e.type === "collect");
    const collectKeysFromEvents = collectEvents.map((e) => `${e.state?.x},${e.state?.y}`);
    const allTargetsCollectedByEvents = collectEvents.length === required
      && new Set(collectKeysFromEvents).size === required
      && collectKeysFromEvents.every((k) => targetSet.has(k))
      && collectedKeys.every((k) => targetSet.has(k));

    const firstGoalIdx = goalPad
      ? events.findIndex((e) => Number(e.state?.x) === Number(goalPad.x) && Number(e.state?.y) === Number(goalPad.y))
      : -1;
    const allCollectsBeforeGoal = firstGoalIdx >= 0
      && collectEvents.every((ce) => events.indexOf(ce) < firstGoalIdx);
    const stayedAtGoalAfterArrival = firstGoalIdx >= 0
      && events.slice(firstGoalIdx + 1).every(
        (e) => Number(e.state?.x) === Number(goalPad.x) && Number(e.state?.y) === Number(goalPad.y)
      );

    const conceptSuccess = Boolean(
      allTargetsCollectedByEvents
      && allCollectsBeforeGoal
      && stayedAtGoalAfterArrival
      && atGoalPad
    );

    let failure = execution.error || "";
    if (!failure && collectedKeys.length < required) {
      const remaining = required - collectedKeys.length;
      failure = atGoalPad
        ? `已经走到终点，但还差 ${remaining} 块木材没有拾取。`
        : `还差 ${remaining} 块木材没有拾取，需要收齐 ${required} 块并停在终点。`;
    } else if (!failure && !atGoalPad) {
      failure = "木材已经收齐，但还没有走到终点工地。";
    } else if (!failure && !conceptSuccess) {
      failure = "请先收齐全部木材，再从终点旁停下来完成建造。";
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
      worldSuccess,
      success: Boolean(worldSuccess && conceptSuccess),
      failure,
      collectedCount: collectedKeys.length,
      requiredCount: required,
      atGoalPad,
      allCollectsBeforeGoal,
      finalPos: Number.isFinite(Number(final.x)) && Number.isFinite(Number(final.y))
        ? { x: Number(final.x), y: Number(final.y) }
        : null,
      source: execution.source,
      events: copy(events),
      programModel: model,
      programVersion: E().canonical(model),
      ruleVersion: E().canonical({ capability: "ordered-move-then-collect", collectibleKind: "wood" }),
      program: [],
      routeProgram: [],
      path: [],
      trace: [],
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

  function edit(m, p, { action, field, value, limitOverride } = {}) {
    void field;
    const d = draft(p);
    const limit = Number.isInteger(limitOverride) && limitOverride > 0
      ? limitOverride
      : (Number.isInteger(m?.limit) && m.limit > 0 ? m.limit : 11);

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
        const prev = d.undo;
        d.undo = null;
        d.commands = prev.commands;
        d.selected = prev.selected;
        d.nextId = prev.nextId;
      } else {
        d.commands.pop();
        d.selected = null;
      }
      return { reset: true, notice: "" };
    }
    if (action === "add" && MAIN_ALLOWED.includes(value)) {
      const index = d.commands.findIndex((c) => c.id === d.selected);
      if (index < 0 && d.commands.length >= limit) {
        return { reset: false, notice: `最多放 ${limit} 张指令卡。` };
      }
      remember(d);
      const command = { id: index >= 0 ? d.commands[index].id : d.nextId++, action: value };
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
      return "按顺序放入「前进」和「拾取木材」，收齐木材并停在终点。";
    }
    if (!attempt.success) return attempt.failure || "检查步数和拾取位置，再试一次。";
    if (p.mastered) return "本课已掌握！你已经在变化后的直路任务中独立完成了顺序编程。";
    if (m.early.independent) {
      return attempt.assisted
        ? "借助参考程序完成了本图，点「换一个等价版本」独立完成即可掌握。"
        : "迁移完成！再试一张等价版本可继续巩固。";
    }
    return attempt.assisted
      ? "你借助参考程序建好了小屋！点下方「下一步：直线变化迁移」独立完成即可掌握。"
      : "小屋立起来了！点下方「下一步：直线变化迁移」挑战新路线。";
  }

  function reference(m, p) {
    const d = draft(p);
    const meta = m.townLessonMeta || scenario(p.phase, p.variant);
    d.commands = (meta.refMain || []).map((action, index) => ({
      id: index + 1,
      action
    }));
    d.nextId = d.commands.length + 1;
    d.selected = null;
    d.undo = null;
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
    render: (m, p, context) => root.CodeQuestTownLesson01UI.render(m, p, context),
    builder: (m, p, context) => root.CodeQuestTownLesson01UI.builder(m, p, context),
    edit,
    feedback,
    reference
  };

  root.CodeQuestTownLesson01 = {
    revision,
    DIR_LABELS,
    ACTIONS,
    MAIN_ALLOWED,
    scenario,
    describeProgram,
    ...adapter
  };

  root.CodeQuestStructuredLessons.supersede(LESSON_NO, adapter);
})(typeof globalThis !== "undefined" ? globalThis : window);
