// 归属工单：05 · 试点第 9 课（函数盖房）（第 9 课 · 课程适配器）
// PRD 第 5 节对应行：| 9 | 函数 | **盖 3 座一样的小屋**：在函数页签写 `build_house()` 蓝图，主程序走到每块工地调用它 | `build` | 函数定义含完整三部件；在 ≥2 块不同工地被调用且每次都盖成 | 不用函数逐张排卡（卡片上限让它放不下）；函数里部件顺序错 |
(function (root) {
  "use strict";

  const LESSON_NO = 9;
  const revision = "2.2-09.1";
  const FUNCTION_NAME = "build_house";
  const FUNCTION_LIMIT = 6;
  const REQUIRED_PARTS = ["wall", "roof", "door"];
  const MAIN_ALLOWED = ["move", "left", "right", "wall", "roof", "door", "call"];
  const FUNCTION_ALLOWED = ["wall", "roof", "door", "move", "left", "right"];

  const ACTIONS = {
    move: { label: "前进", code: "move()", kind: "move" },
    left: { label: "左转", code: "turn_left()", kind: "turn" },
    right: { label: "右转", code: "turn_right()", kind: "turn" },
    wall: { label: "盖墙", code: 'build("wall")', kind: "build" },
    roof: { label: "盖屋顶", code: 'build("roof")', kind: "build" },
    door: { label: "装门", code: 'build("door")', kind: "build" },
    call: { label: "调用蓝图", code: `${FUNCTION_NAME}()`, kind: "logic" }
  };

  const DIRECTION_VECTORS = {
    N: { x: 0, y: -1 },
    E: { x: 1, y: 0 },
    S: { x: 0, y: 1 },
    W: { x: -1, y: 0 }
  };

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

  function makeSites(specs) {
    return specs.map((spec) => ({
      id: spec.id,
      at: { x: spec.x, y: spec.y },
      kind: "house",
      parts: []
    }));
  }

  function scenario(phase, variant = 0) {
    if (phase === "challenge") {
      const idx = ((Number(variant) % 3) + 3) % 3;
      if (idx === 0) {
        // 迁移变体 0：2 块工地、间距 4 格，H1 在路北侧、H2 在路南侧（需不同方向转身）
        const sites = makeSites([
          { id: "H1", x: 2, y: 1 },
          { id: "H2", x: 6, y: 3 }
        ]);
        return {
          title: "对街两座小屋",
          goal: "新街区有 2 块工地分别在道路北侧和南侧。用『蓝图』build_house() 在两侧分别盖好小屋。",
          grid: [
            "___________",
            "__g____gg__",
            "_Sssssssss_",
            "_gg___g_g__",
            "___________"
          ],
          start: { x: 1, y: 2 },
          startDir: "E",
          energy: 40,
          limit: 12,
          terrain: emptyTerrain(),
          town: { version: "2.2", sites },
          worldLabels: sites.map((site, i) => ({ at: site.at, text: `${i + 1}号工地` })),
          refMain: ["move", "left", "call", "right", "move", "move", "move", "move", "right", "call"],
          refFn: ["wall", "roof", "door"]
        };
      }
      if (idx === 1) {
        // 迁移变体 1：4 块工地交错分布于街道南北两侧
        const sites = makeSites([
          { id: "H1", x: 2, y: 1 },
          { id: "H2", x: 4, y: 3 },
          { id: "H3", x: 6, y: 1 },
          { id: "H4", x: 8, y: 3 }
        ]);
        return {
          title: "交错四座小屋",
          goal: "街道南北交错有 4 块工地。编写『蓝图』build_house()，走过街道并在每块工地前转身调用它。",
          grid: [
            "____________",
            "__g___g___g_",
            "_Ssssssssss_",
            "_g__g___g___",
            "____________"
          ],
          start: { x: 1, y: 2 },
          startDir: "E",
          energy: 50,
          limit: 20,
          terrain: emptyTerrain(),
          town: { version: "2.2", sites },
          worldLabels: sites.map((site, i) => ({ at: site.at, text: `${i + 1}号工地` })),
          refMain: [
            "move", "left", "call", "right",
            "move", "move", "right", "call", "left",
            "move", "move", "left", "call", "right",
            "move", "move", "right", "call"
          ],
          refFn: ["wall", "roof", "door"]
        };
      }
      // 迁移变体 2：3 块工地、起点朝西出发，南侧 2 块 + 北侧 1 块，不等间距
      const sites = makeSites([
        { id: "H1", x: 8, y: 3 },
        { id: "H2", x: 5, y: 3 },
        { id: "H3", x: 2, y: 1 }
      ]);
      return {
        title: "西行大街小屋",
        goal: "Nova 从东端出发向西走，南北两侧各有工地。编写『蓝图』build_house()，依次盖好 3 座小屋。",
        grid: [
          "___________",
          "__g_____gg_",
          "_ssssssssS_",
          "_gg__g__g__",
          "___________"
        ],
        start: { x: 9, y: 2 },
        startDir: "W",
        energy: 40,
        limit: 16,
        terrain: emptyTerrain(),
        town: { version: "2.2", sites },
        worldLabels: sites.map((site, i) => ({ at: site.at, text: `${i + 1}号工地` })),
        refMain: [
          "move", "left", "call", "right",
          "move", "move", "move", "left", "call", "right",
          "move", "move", "move", "right", "call"
        ],
        refFn: ["wall", "roof", "door"]
      };
    }

    // 构造阶段（guided）：沿东西向街道同侧 3 块工地，间距不等（1、2、3 格推进）
    const sites = makeSites([
      { id: "H1", x: 2, y: 1 },
      { id: "H2", x: 4, y: 1 },
      { id: "H3", x: 7, y: 1 }
    ]);
    return {
      title: "盖 3 座一样的小屋",
      goal: "小镇要 3 座一样的小屋。在『蓝图』页签写一次盖房步骤，再让 Nova 走到每块工地调用它。",
      grid: [
        "___________",
        "__g_g__g___",
        "_Sssssssss_",
        "_ggggggggg_",
        "___________"
      ],
      start: { x: 1, y: 2 },
      startDir: "E",
      energy: 40,
      limit: 15,
      terrain: emptyTerrain(),
      town: { version: "2.2", sites },
      worldLabels: sites.map((site, i) => ({ at: site.at, text: `${i + 1}号工地` })),
      refMain: [
        "move", "left", "call", "right",
        "move", "move", "left", "call", "right",
        "move", "move", "move", "left", "call"
      ],
      refFn: ["wall", "roof", "door"]
    };
  }

  function programModel(d) {
    return {
      commands: (d.commands || []).map((c) => ({ id: c.id, action: c.action })),
      functionCommands: (d.functionCommands || []).map((c) => ({ id: c.id, action: c.action }))
    };
  }

  function draft(p) {
    const taskKey = `${p.phase}-${p.variant}`;
    p.townDrafts ||= {};
    if (!p.townDrafts[taskKey]) {
      p.townDrafts[taskKey] = {
        commands: [],
        functionCommands: [],
        selected: null,
        selectedFunction: null,
        nextId: 1,
        nextFunctionId: 101,
        undo: null
      };
    }
    const d = p.townDrafts[taskKey];
    d.commands = Array.isArray(d.commands)
      ? d.commands.filter((c) => MAIN_ALLOWED.includes(c?.action))
      : [];
    d.functionCommands = Array.isArray(d.functionCommands)
      ? d.functionCommands.filter((c) => FUNCTION_ALLOWED.includes(c?.action)).slice(0, FUNCTION_LIMIT)
      : [];
    d.nextId = Math.max(Number(d.nextId) || 1, 1, ...d.commands.map((c) => Number(c.id) + 1));
    d.nextFunctionId = Math.max(Number(d.nextFunctionId) || 101, 101, ...d.functionCommands.map((c) => Number(c.id) + 1));
    if (!d.commands.some((c) => c.id === d.selected)) d.selected = null;
    if (!d.functionCommands.some((c) => c.id === d.selectedFunction)) d.selectedFunction = null;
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
      lessonMode: "v22-town-functions",
      grid: s.grid,
      startOverride: s.start,
      startDir: s.startDir,
      targetPositions: [],
      required: 0,
      energy: s.energy,
      terrain: s.terrain,
      town: s.town,
      worldLabels: s.worldLabels,
      allowed: [],
      limit,
      functionLimit: FUNCTION_LIMIT,
      functionEnabled: true,
      solution: [],
      solutionFn: [],
      pythonStudio: null,
      routeChoices: [],
      semanticConstraints: {
        capability: "function-blueprint",
        functionName: FUNCTION_NAME,
        limit,
        functionLimit: FUNCTION_LIMIT
      },
      faultDescriptor: null,
      townLessonMeta: {
        title: s.title,
        refMain: s.refMain,
        refFn: s.refFn
      },
      early: {
        v18: true,
        independent: p.phase === "challenge",
        repairing: false,
        key: `${revision}-${p.phase}-${p.variant}`,
        requiresUpload: false,
        title: s.title,
        goal: s.goal,
        rule: "站在工地前一格面向工地，按 墙 → 屋顶 → 门 顺序施工；先在『蓝图』写一次，再在『主程序』调用 build_house()。",
        mainStarter: [],
        functionStarter: [],
        faulty: [],
        phaseLabels: ["编写并调用蓝图", "跨侧街区迁移"],
        targets: [],
        prediction: { options: [] },
        hints: [
          "盖一座小屋需要 3 步：先 build(\"wall\")，再 build(\"roof\")，最后 build(\"door\")。",
          "在『蓝图』页签把这 3 步放进 build_house()；主程序卡片上限故意设得很紧，不用函数放不下全部动作。",
          "参考写法：蓝图放 盖墙 → 盖屋顶 → 装门；主程序走到工地前左转（或右转）面向工地，点「调用蓝图 build_house()」，再转回沿街道走到下一块工地。"
        ]
      }
    };
    draft(p);
    if (E().fingerprint(m) !== p.currentFingerprint) E().enter(p, m);
    p.mastered = E().stateGate(p, revision).mastered;
    return m;
  }

  function describeProgram(m, d, preview = false) {
    const commands = d.commands || [];
    const fnCommands = d.functionCommands || [];
    const limit = Number.isInteger(m?.limit) && m.limit > 0 ? m.limit : 15;

    if (!preview && !commands.length) {
      throw new Error("先在『主程序』点一张指令卡，再运行。");
    }
    if (!preview && commands.length > limit) {
      throw new Error(`主程序最多放 ${limit} 张指令卡。`);
    }
    if (fnCommands.length > FUNCTION_LIMIT) {
      throw new Error(`蓝图最多放 ${FUNCTION_LIMIT} 张指令卡。`);
    }
    if (!preview && commands.some((c) => c.action === "call") && !fnCommands.length) {
      throw new Error("主程序调用了 build_house()，请先切到「蓝图」页签加入盖房步骤。");
    }

    const lines = [];
    const steps = [];
    const hasCall = commands.some((c) => c.action === "call");
    if (fnCommands.length || hasCall) {
      lines.push(`def ${FUNCTION_NAME}():`);
      if (!fnCommands.length) {
        lines.push("    # 请在「蓝图」页签加入指令");
      } else {
        fnCommands.forEach((item, index) => {
          const info = ACTIONS[item.action];
          if (!info) throw new Error(`蓝图第 ${index + 1} 条指令无效。`);
          lines.push(`    ${info.code}`);
          steps.push({
            id: `function-${item.id}`,
            commandId: item.id,
            scope: "function",
            index,
            kind: info.kind,
            action: item.action,
            label: `蓝图 · ${info.label}`,
            code: info.code,
            line: lines.length,
            endLine: lines.length
          });
        });
      }
      lines.push("");
    }

    commands.forEach((item, index) => {
      const info = ACTIONS[item.action];
      if (!info) throw new Error(`主程序第 ${index + 1} 条指令无效。`);
      lines.push(info.code);
      steps.push({
        id: `command-${item.id}`,
        commandId: item.id,
        scope: "main",
        index,
        kind: info.kind,
        action: item.action,
        label: info.label,
        code: info.code,
        line: lines.length,
        endLine: lines.length
      });
    });

    return { source: lines.join("\n"), steps };
  }

  function source(m, d) {
    return describeProgram(m, d, false).source;
  }

  async function compile(m, d, Sk = root.Sk) {
    const desc = describeProgram(m, d, false);
    const runtime = root.CodeQuestPythonRuntime.create({
      Sk,
      initialEnergy: m.energy,
      apiCallLimit: 240,
      allowedFunctions: new Set(["move", "turn_left", "turn_right", "build"]),
      languageFeatures: ["functions"],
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
      execution = { source: desc.source, events: result.events, finalState: result.finalState, error: null };
    } catch (error) {
      execution = {
        source: desc.source,
        events: error.partialEvents || [],
        finalState: error.partialState || {},
        error: root.CodeQuestPythonRuntime.friendlyErrorMessage(error)
      };
    }

    const callSteps = new Map();
    execution.events = (execution.events || []).map((event) => {
      const lineStep = desc.steps.find((s) => event.line >= s.line && event.line <= s.endLine) || null;
      if (event.type === "function-call" && lineStep) {
        callSteps.set(event.callId, lineStep);
      }
      const callStep = event.callId ? callSteps.get(event.callId) || null : null;
      const programStep = event.type === "function-end"
        ? (callStep?.id || lineStep?.id || null)
        : (lineStep?.id || callStep?.id || null);
      const stepLabel = event.type === "function-end"
        ? "蓝图调用结束"
        : (lineStep?.label || callStep?.label || "蓝图定义");
      return {
        ...event,
        programStep,
        callProgramStep: callStep?.id || null,
        stepLabel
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
      town: s.town ? {
        sites: (s.town.sites || []).map((site) => ({
          id: site.id,
          at: site.at ? { x: site.at.x, y: site.at.y } : null,
          parts: Array.isArray(site.parts) ? site.parts.slice() : []
        })),
        lastFailure: s.town.lastFailure ? copy(s.town.lastFailure) : null
      } : undefined
    };
  }

  function isSiteComplete(site) {
    return Array.isArray(site?.parts)
      && site.parts.length === REQUIRED_PARTS.length
      && REQUIRED_PARTS.every((part, idx) => site.parts[idx] === part);
  }

  function aheadPosition(state) {
    const vec = DIRECTION_VECTORS[state?.directionName];
    if (!vec || !Number.isFinite(Number(state?.x)) || !Number.isFinite(Number(state?.y))) return null;
    return { x: Number(state.x) + vec.x, y: Number(state.y) + vec.y };
  }

  function assess(m, d, execution, assisted = false) {
    const rawEvents = execution.events || [];
    const events = rawEvents.map((event) => ({ ...event, state: compactState(event.state) }));
    const sites = m.town?.sites || [];
    const finalSites = execution.finalState?.town?.sites || [];

    const worldSuccess = !execution.error
      && sites.length > 0
      && finalSites.length === sites.length
      && finalSites.every(isSiteComplete);

    const callEvents = events.filter(
      (e) => e.type === "function-call" && e.functionCall?.name === FUNCTION_NAME
    );

    const calls = callEvents.map((callEvent) => {
      const endEvent = events.find(
        (e) => e.type === "function-end" && e.callId === callEvent.callId && e.functionEnd?.name === FUNCTION_NAME
      ) || null;
      const ahead = aheadPosition(callEvent.state);
      const targetSite = ahead
        ? sites.find((site) => site.at.x === ahead.x && site.at.y === ahead.y) || null
        : null;
      const buildEvents = events.filter(
        (e) => e.callId === callEvent.callId && e.type === "town-build"
      );
      const partsBuilt = buildEvents.map((e) => e.town?.part || null);
      const allOnTargetSite = Boolean(targetSite) && buildEvents.every(
        (e) => !e.failure
          && e.town?.siteId === targetSite.id
          && e.town?.at?.x === targetSite.at.x
          && e.town?.at?.y === targetSite.at.y
      );
      const orderedParts = partsBuilt.length === REQUIRED_PARTS.length
        && REQUIRED_PARTS.every((part, idx) => partsBuilt[idx] === part);
      const completedLast = Boolean(
        buildEvents.length === REQUIRED_PARTS.length
        && (buildEvents[2]?.town?.completed === true || buildEvents[2]?.completed === true)
      );
      const valid = Boolean(endEvent && targetSite && allOnTargetSite && orderedParts && completedLast);

      return {
        callId: callEvent.callId,
        programStep: callEvent.programStep || null,
        targetSiteId: targetSite?.id || null,
        aheadAtStart: ahead,
        returned: Boolean(endEvent),
        parts: partsBuilt,
        valid
      };
    });

    const validCalls = calls.filter((c) => c.valid);
    const completedSiteIds = new Set(validCalls.map((c) => c.targetSiteId));
    const conceptSuccess = validCalls.length >= 2 && completedSiteIds.size >= 2;

    let failure = execution.error || "";
    if (!failure && !worldSuccess) {
      failure = "还有工地没有按 墙 → 屋顶 → 门 的顺序盖完小屋。";
    } else if (!failure && !conceptSuccess) {
      if (validCalls.length === 0) {
        failure = "小屋盖好了，但还没有通过 build_house() 蓝图跨工地盖房。请把盖房三步放进「蓝图」并调用它。";
      } else {
        failure = "只在 1 块工地用蓝图还不够，请在至少 2 块不同工地调用 build_house() 盖好小屋。";
      }
    }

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
      calls,
      completedSites: [...completedSiteIds],
      totalSites: sites.length,
      builtSites: finalSites.filter(isSiteComplete).map((s) => s.id),
      source: execution.source,
      events: copy(events),
      programModel: programModel(d),
      programVersion: E().canonical(programModel(d)),
      ruleVersion: E().canonical({ capability: "function-blueprint", functionName: FUNCTION_NAME }),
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
      functionCommands: copy(d.functionCommands),
      selected: d.selected,
      selectedFunction: d.selectedFunction,
      nextId: d.nextId,
      nextFunctionId: d.nextFunctionId
    };
  }

  function edit(m, p, { action, field, value, limitOverride } = {}) {
    void field;
    const d = draft(p);
    const limit = Number.isInteger(limitOverride) && limitOverride > 0
      ? limitOverride
      : (Number.isInteger(m?.limit) && m.limit > 0 ? m.limit : 15);

    if (action === "select") {
      const targetId = Number(value);
      d.selected = d.selected === targetId ? null : targetId;
      return { reset: false, notice: "" };
    }
    if (action === "select-function") {
      const targetId = Number(value);
      d.selectedFunction = d.selectedFunction === targetId ? null : targetId;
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
    if (action === "clear-function") {
      remember(d);
      d.functionCommands = [];
      d.selectedFunction = null;
      return { reset: true, notice: "" };
    }
    if (action === "add" && MAIN_ALLOWED.includes(value)) {
      const index = d.commands.findIndex((c) => c.id === d.selected);
      if (index < 0 && d.commands.length >= limit) {
        return { reset: false, notice: `主程序最多放 ${limit} 张指令卡。` };
      }
      remember(d);
      const item = { id: index >= 0 ? d.commands[index].id : d.nextId++, action: value };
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
    if (action === "add-function" && FUNCTION_ALLOWED.includes(value)) {
      const index = d.functionCommands.findIndex((c) => c.id === d.selectedFunction);
      if (index < 0 && d.functionCommands.length >= FUNCTION_LIMIT) {
        return { reset: false, notice: `蓝图最多放 ${FUNCTION_LIMIT} 张指令卡。` };
      }
      remember(d);
      const item = { id: index >= 0 ? d.functionCommands[index].id : d.nextFunctionId++, action: value };
      if (index >= 0) d.functionCommands.splice(index, 1, item);
      else d.functionCommands.push(item);
      d.selectedFunction = null;
      return { reset: true, notice: "" };
    }
    if (action === "remove-function") {
      const index = d.functionCommands.findIndex((c) => c.id === Number(value));
      if (index >= 0) {
        remember(d);
        d.functionCommands.splice(index, 1);
        if (d.selectedFunction === Number(value)) d.selectedFunction = null;
      }
      return { reset: true, notice: "" };
    }
    return { reset: false, notice: "" };
  }

  function feedback(m, p, attempt) {
    if (!attempt) {
      return "先在『蓝图』页签写好 build_house()，再回『主程序』走到工地前调用它。";
    }
    if (!attempt.success) return attempt.failure || "请检查蓝图步骤与 Nova 在调用前的站位和朝向。";
    if (p.mastered) return "本课已掌握！你用 build_house() 蓝图在多块工地与不同街区独立盖好了所有小屋。";
    if (m.early.independent) {
      return attempt.assisted
        ? "借助参考程序完成了本图，点「换一个等价版本」独立完成即可掌握。"
        : "迁移完成！再试一张等价版本可继续巩固。";
    }
    return attempt.assisted
      ? "你借助参考程序盖好了 3 座小屋！点下方「下一步：跨侧街区迁移」独立完成即可掌握。"
      : "3 座小屋都用蓝图盖好了！点下方「下一步：跨侧街区迁移」挑战对街布局。";
  }

  function reference(m, p) {
    const d = draft(p);
    const meta = m.townLessonMeta || scenario(p.phase, p.variant);
    d.functionCommands = (meta.refFn || ["wall", "roof", "door"]).map((action, index) => ({
      id: 101 + index,
      action
    }));
    d.nextFunctionId = 101 + d.functionCommands.length;
    d.selectedFunction = null;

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
    render: (m, p, context) => root.CodeQuestTownLesson09UI.render(m, p, context),
    builder: (m, p, context) => root.CodeQuestTownLesson09UI.builder(m, p, context),
    edit,
    feedback,
    reference
  };

  root.CodeQuestTownLesson09 = {
    revision,
    FUNCTION_NAME,
    FUNCTION_LIMIT,
    ACTIONS,
    MAIN_ALLOWED,
    FUNCTION_ALLOWED,
    scenario,
    describeProgram,
    ...adapter
  };

  root.CodeQuestStructuredLessons.supersede(LESSON_NO, adapter);
})(typeof globalThis !== "undefined" ? globalThis : window);
