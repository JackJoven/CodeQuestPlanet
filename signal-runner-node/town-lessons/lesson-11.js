// 归属工单：06 · 试点第 11 课（循环播种）（第 11 课 · 课程适配器）
// PRD 第 5 节对应行：| 11 | 循环 | **一排 8 块田逐块播种** | `plant` | `for` 循环体包含移动 + 播种，迭代次数 = 田数，所有田 `seeded` | 循环次数差一；循环体漏播种 |
(function (root) {
  "use strict";

  const LESSON_NO = 11;
  const revision = "2.2-11.1";
  const DEFAULT_LIMIT = 6;
  const MAX_LIMIT = 64;
  const MAX_LOOP_BODY = 6;
  const MIN_LOOP_COUNT = 1;
  const MAX_LOOP_COUNT = 12;

  const BODY_ACTIONS = {
    move: "前进",
    left: "左转",
    right: "右转",
    plant: "播种"
  };

  const ACTIONS = {
    ...BODY_ACTIONS,
    repeat: "重复"
  };

  const CODE_MAP = {
    move: "move()",
    left: "turn_left()",
    right: "turn_right()",
    plant: "plant()"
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

  function scenario(phase, variant = 0) {
    if (phase !== "challenge") {
      const plots = makePlots(Array.from({ length: 8 }, (_, i) => [2 + i, 2]));
      return {
        title: "一排 8 块田逐块播种",
        goal: "一排田等着播种。用『重复』卡片让 Nova 每走一步就播一次种。",
        grid: [
          "____________",
          "_gggggggggg_",
          "_Sssssssssg_",
          "_gggggggggg_",
          "____________"
        ],
        start: { x: 1, y: 2 },
        startDir: "E",
        energy: 40,
        terrain: emptyTerrain(),
        town: { version: "2.2", plots },
        hints: [
          "先数一数前面有几块空田，Nova 站在第一块田前一格。",
          "点开下方『俯视图与农田状态』或『运行记录』，对照每块田是否变成『苗』，以及是否走出了田垄。",
          "局部示例：放一张『重复』卡片，次数选 8，在循环体里依次加入『+前进』和『+播种』。"
        ]
      };
    }

    const v = ((Number(variant) || 0) % 3 + 3) % 3;
    if (v === 1) {
      const plots = makePlots([
        [2, 1], [3, 1], [4, 1], [5, 1],
        [5, 2], [5, 3], [5, 4], [5, 5]
      ]);
      return {
        title: "拐角田垄 · 8 块田",
        goal: "田垄先向东 4 块、再向南 4 块。用两段『重复』卡片和一次转向种完 8 块田。",
        grid: [
          "__________",
          "_Sssssggg_",
          "_ggggsggg_",
          "___ggsggg_",
          "___ggsggg_",
          "___ggsggg_",
          "___gggggg_",
          "__________"
        ],
        start: { x: 1, y: 1 },
        startDir: "E",
        energy: 40,
        terrain: emptyTerrain(),
        town: { version: "2.2", plots },
        hints: [
          "把田垄拆成东向和南向两段直排，先数清每一段各有几块田。",
          "第 4 块田在拐角位置 (5, 1)，播完它再转向就能对齐向南的 4 块田。",
          "局部示例：先『重复(4): 前进 + 播种』，循环外接『右转』，再接『重复(4): 前进 + 播种』。"
        ]
      };
    }

    if (v === 2) {
      const plots = makePlots(Array.from({ length: 10 }, (_, i) => [4 + i, 2]));
      return {
        title: "长田垄 · 10 块田",
        goal: "第一块田前有 2 格空路，后面排着 10 块田。先走到田边，再用『重复』卡片逐块播种。",
        grid: [
          "________________",
          "_gggggggggggggg_",
          "_Sssssssssssssg_",
          "_gggggggggggggg_",
          "________________"
        ],
        start: { x: 1, y: 2 },
        startDir: "E",
        energy: 40,
        terrain: emptyTerrain(),
        town: { version: "2.2", plots },
        hints: [
          "起点和第一块田之间有 2 格普通草地，直接播种会报错『这里不是田』。",
          "把到达第一块田前的走路动作放在『重复』卡片外面，再数一数共有几块田。",
          "局部示例：先放 2 张『前进』在循环外，再放一张次数为 10 的『重复』卡片（循环体：『+前进』『+播种』）。"
        ]
      };
    }

    const plots = makePlots(Array.from({ length: 5 }, (_, i) => [4 + i, 2]));
    return {
      title: "前置直道 · 5 块田",
      goal: "第一块田前有一段空路，前面还有 5 块田。先走到田边，再用『重复』卡片播种。",
      grid: [
        "___________",
        "_ggggggggg_",
        "_Ssssssssg_",
        "_ggggggggg_",
        "___________"
      ],
      start: { x: 1, y: 2 },
      startDir: "E",
      energy: 40,
      terrain: emptyTerrain(),
      town: { version: "2.2", plots },
      hints: [
        "先数一数 Nova 站在起点时，离第一块田隔了几格草地。",
        "到达第一块田前只需要走一次的那段路，应该放在『重复』卡片外面。",
        "局部示例：在循环外放 2 张『前进』，再接一张次数选 5、循环体为『+前进』『+播种』的『重复』卡片。"
      ]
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

    const m = {
      ...base,
      lessonNo: LESSON_NO,
      contentRevision: revision,
      lessonMode: "v22-town-loop-plant",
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
      worldLabels: [],
      semanticConstraints: {
        capability: "for-loop-plant",
        limit,
        plotCount: s.town.plots.length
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
        rule: "『重复』卡片会把循环体里的动作连续执行指定次数；不在循环里的动作只执行一次。",
        phaseLabels: ["构造播种程序", "独立迁移"],
        mainStarter: [],
        functionStarter: [],
        faulty: [],
        targets: [],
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
      allowedFunctions: new Set(["move", "turn_left", "turn_right", "plant", "range"]),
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
    const unseededIds = finalPlots.filter((plot) => plot.state !== "seeded").map((plot) => plot.id);
    const allSeeded = plots.length > 0
      && finalPlots.length === plots.length
      && seededPlots.length === plots.length;
    const worldSuccess = !execution?.error && allSeeded;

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
    const minRequiredLoopPlants = Math.max(1, plots.length - 1);

    const plantingLoopsValid = plantingLoops.length >= 1
      && plantingLoops.every((item) => (
        item.iterations >= 2
        && item.validPlants >= item.iterations
        && item.moves >= item.iterations
      ));

    const conceptSuccess = rangeEvents.length >= 1
      && plantingLoopsValid
      && totalLoopPlants >= minRequiredLoopPlants
      && totalLoopMoves >= minRequiredLoopPlants;

    const failEvent = [...events].reverse().find((e) => e.failure);
    const errorCode = failEvent?.failure || "";

    let failure = execution?.error || "";
    if (!failure && !worldSuccess) {
      failure = unseededIds.length
        ? `还有 ${unseededIds.length} 块田没有播种（${unseededIds.join("、")}）。`
        : "还没有把全部农田播上种子。";
    } else if (!failure && !conceptSuccess) {
      failure = "所有田都播种了，但还需要用『for』循环（重复卡片）把移动和播种放进循环体执行。";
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
        unseededIds
      },
      source: execution?.source || "",
      events: copy(events),
      programModel: model,
      programVersion: E().canonical(model),
      ruleVersion: E().canonical({ capability: "for-loop-plant" }),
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
    if (!attempt) return "从左侧点击指令卡编排程序，再点击运行。";
    if (attempt.errorCode === "no-plot" || /这里不是田/.test(attempt.failure || "")) {
      return "Nova 在非田地上执行了播种。请检查重复次数是否多了，或把到达第一块田前的移动放在循环外。";
    }
    if (!attempt.worldSuccess) {
      const remaining = attempt.loopEvidence?.unseededIds || [];
      if (remaining.length) {
        return `还有 ${remaining.length} 块田没有播种（例如 ${remaining[0]}）。请检查重复次数和循环体里的『播种』。`;
      }
      return attempt.failure || "任务还没有完成，请检查执行轨迹。";
    }
    if (!attempt.success) {
      return "所有田都种上了，但还没有证明用『for』循环（重复卡片）完成逐块播种。";
    }
    if (p.mastered) {
      return "本课已掌握！你用『for』循环完成了构造和独立迁移。";
    }
    if (m.early?.independent) {
      if (attempt.assisted || p.assisted) {
        return "这张图完成了，但当前卡片组用过强提示。请点“换一个等价版本”独立完成一次。";
      }
      return "迁移完成！";
    }
    return "构造完成！点击“下一步：独立迁移”挑战新地形。";
  }

  function reference(m, p) {
    const d = draft(p);
    const variant = ((Number(p.variant) || 0) % 3 + 3) % 3;
    if (m.early?.independent) {
      if (variant === 1) {
        d.commands = [
          {
            id: 1,
            action: "repeat",
            count: 4,
            body: [{ id: 1, action: "move" }, { id: 2, action: "plant" }],
            nextBodyId: 3
          },
          { id: 2, action: "right" },
          {
            id: 3,
            action: "repeat",
            count: 4,
            body: [{ id: 1, action: "move" }, { id: 2, action: "plant" }],
            nextBodyId: 3
          }
        ];
      } else {
        const count = (m.town?.plots || []).length || (variant === 2 ? 10 : 5);
        d.commands = [
          { id: 1, action: "move" },
          { id: 2, action: "move" },
          {
            id: 3,
            action: "repeat",
            count,
            body: [{ id: 1, action: "move" }, { id: 2, action: "plant" }],
            nextBodyId: 3
          }
        ];
      }
    } else {
      d.commands = [
        {
          id: 1,
          action: "repeat",
          count: (m.town?.plots || []).length || 8,
          body: [{ id: 1, action: "move" }, { id: 2, action: "plant" }],
          nextBodyId: 3
        }
      ];
    }
    d.selected = null;
    d.nextId = d.commands.length + 1;
    d.undo = null;
    E().expose(p, m, 3, true);
    return d;
  }

  root.CodeQuestTownLesson11 = {
    LESSON_NO,
    revision,
    DEFAULT_LIMIT,
    MAX_LOOP_BODY,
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

  root.CodeQuestStructuredLessons.supersede(LESSON_NO, {
    revision,
    mission,
    draft,
    source: (m, d) => source(m, d, false),
    compile,
    assess,
    record,
    reconcile,
    render: (m, p, context) => root.CodeQuestTownLesson11UI.render(m, p, context),
    builder: (m, p, context) => root.CodeQuestTownLesson11UI.builder(m, p, context),
    edit,
    feedback,
    reference
  });
})(typeof globalThis !== "undefined" ? globalThis : window);
