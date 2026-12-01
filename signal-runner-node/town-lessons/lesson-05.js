// 归属工单：10e · v2.2 第 5 课：坐标炮塔初体验（aim(x, y) + fire()）（课程适配器）
// PRD 第 5 节对应行：| 5 | 坐标 | **炮塔初体验**：按坐标瞄准，打掉 3 只停在格子上的泡泡怪 | `aim` `fire` | 每次 `aim` 的坐标与泡泡所在格一致且击破 | 行列（x/y）写反 |
(function (root) {
  "use strict";

  const LESSON_NO = 5;
  const revision = "2.2-05.1";
  const DEFAULT_LIMIT = 10;
  const MAX_LIMIT = 64;
  const ALLOWED_ACTIONS = ["aim", "fire"];
  const ALLOWED_FUNCTIONS = new Set(["aim", "fire"]);

  const ACTIONS = {
    aim: { label: "瞄准坐标", code: "aim(x, y)" },
    fire: { label: "开炮", code: "fire()" }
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

  function makeBalloons(specs) {
    return specs.map(([id, x, y]) => ({
      id,
      spawnTick: 0,
      stationary: true,
      path: [{ x, y }]
    }));
  }

  function buildScenario({
    key,
    title,
    variantTitle,
    goal,
    grid,
    start,
    startDir,
    cannonAt,
    cannonFacing,
    balloonSpecs,
    hints
  }) {
    const balloons = makeBalloons(balloonSpecs);
    return {
      key,
      title,
      variantTitle,
      goal,
      grid,
      start,
      startDir,
      cannonAt,
      cannonFacing,
      energy: 40,
      limit: DEFAULT_LIMIT,
      terrain: emptyTerrain(),
      town: {
        version: "2.2",
        cannons: [
          {
            id: "C1",
            at: { x: cannonAt.x, y: cannonAt.y },
            facing: cannonFacing,
            range: 10,
            ammo: 6,
            aim: null
          }
        ],
        balloons
      },
      worldLabels: [
        { at: { x: 0, y: 0 }, text: "原点(0,0)" },
        { at: { x: cannonAt.x, y: cannonAt.y }, text: "C1 炮塔" }
      ],
      hints
    };
  }

  function scenario(phase, variant = 0) {
    if (phase === "challenge") {
      const idx = ((Number(variant) || 0) % 3 + 3) % 3;
      if (idx === 0) {
        return buildScenario({
          key: "challenge-0",
          title: "坐标换位 · 广场靶场",
          variantTitle: "广场靶场（C1 位于 4,3）",
          goal: "炮塔和 3 只静止泡泡怪都换了新位置！先读出横坐标 x（列）和纵坐标 y（行），再瞄准开炮打掉它们。",
          grid: [
            "gggggggg",
            "ggggsggg",
            "gssssssg",
            "gssSgssg",
            "gssggssg",
            "gssssssg",
            "ggggsggg",
            "gggggggg"
          ],
          start: { x: 3, y: 3 },
          startDir: "E",
          cannonAt: { x: 4, y: 3 },
          cannonFacing: "E",
          balloonSpecs: [
            ["B1", 2, 0],
            ["B2", 7, 2],
            ["B3", 1, 5]
          ],
          hints: [
            "记住规则：第一个数字 x 是横轴（从左往右 0..7），第二个数字 y 是纵轴（从上往下 0..7）。",
            "注意 B1 站在最上面第 0 行（y = 0），B2 站在最右边第 7 列（x = 7），不要把 x 和 y 写反。",
            "参考开局：先放瞄准坐标 aim(2, 0) 再接开炮 fire() 打掉 B1，再分别瞄准 B2 和 B3 开炮。"
          ]
        });
      }

      if (idx === 1) {
        return buildScenario({
          key: "challenge-1",
          title: "坐标换位 · 东南哨台",
          variantTitle: "东南哨台（C1 位于 5,4）",
          goal: "来到东南哨台靶场！看清每只静止泡泡怪的 (x, y) 坐标，用 aim(x, y) 和 fire() 逐一击破。",
          grid: [
            "gggggggg",
            "ggssssgg",
            "gsggggsg",
            "gsggggsg",
            "gsgssssg",
            "gsggsSsg",
            "ggssssgg",
            "gggggggg"
          ],
          start: { x: 5, y: 5 },
          startDir: "N",
          cannonAt: { x: 5, y: 4 },
          cannonFacing: "W",
          balloonSpecs: [
            ["B1", 0, 3],
            ["B2", 2, 6],
            ["B3", 6, 1]
          ],
          hints: [
            "B1 紧贴左边缘（x = 0），向下数到第 3 行（y = 3）；写反成 (3, 0) 会打到空地板。",
            "点开“俯视图与坐标刻度”，顺着横轴和纵轴交叉点确认 B1、B2、B3 的坐标。",
            "参考开局：aim(0, 3) 接 fire() 打掉 B1，再依次瞄准 B2 和 B3 并开炮。"
          ]
        });
      }

      return buildScenario({
        key: "challenge-2",
        title: "坐标换位 · 西北靶场",
        variantTitle: "西北高地（C1 位于 2,2）",
        goal: "这次炮塔在西北角 (2, 2)，3 只静止泡泡怪分散在远处角落，按 (x, y) 依次瞄准并全部击破。",
        grid: [
          "gggggggg",
          "gssssssg",
          "gSssggsg",
          "gsggggsg",
          "gsggggsg",
          "gsggsssg",
          "gssssssg",
          "gggggggg"
        ],
        start: { x: 1, y: 2 },
        startDir: "E",
        cannonAt: { x: 2, y: 2 },
        cannonFacing: "S",
        balloonSpecs: [
          ["B1", 4, 0],
          ["B2", 7, 3],
          ["B3", 5, 7]
        ],
        hints: [
          "炮塔换到了左上区域，但整个 8×8 靶场的原点 (0, 0) 仍在左上角，横轴 x 向右，纵轴 y 向下。",
          "每打完 1 只泡泡怪，记得重新用 aim(x, y) 瞄准下一只，再接 fire()。",
          "参考开局：先瞄准 B1 的坐标 (4, 0) 并开炮，再分别打向 B2 和 B3。"
        ]
      });
    }

    return buildScenario({
      key: "guided-0",
      title: "坐标炮塔 · 击破 3 只泡泡怪",
      variantTitle: "中心靶场（C1 位于 3,4）",
      goal: "3 只静止泡泡怪停在靶场上！在每张 aim(x, y) 卡片里选好横坐标 x 和纵坐标 y，再接 fire() 全部击破。",
      grid: [
        "gggggggg",
        "gssssssg",
        "gsggggsg",
        "gsgssgsg",
        "gsgsSgsg",
        "gsggggsg",
        "gssssssg",
        "gggggggg"
      ],
      start: { x: 4, y: 4 },
      startDir: "W",
      cannonAt: { x: 3, y: 4 },
      cannonFacing: "N",
      balloonSpecs: [
        ["B1", 1, 2],
        ["B2", 6, 1],
        ["B3", 5, 6]
      ],
      hints: [
        "坐标写作 (x, y)：x 是横向第几列（0 在最左，向右增大），y 是纵向第几行（0 在最上，向下增大）。",
        "每次开炮前都必须先用 aim(x, y) 瞄准对应泡泡怪的坐标；如果把 (x, y) 写反成 (y, x)，炮弹会打在空地上。",
        "局部示例：先放「瞄准坐标 aim(1, 2)」和「开炮 fire()」击破 B1，再用同样的方法依次瞄准 B2(6, 1) 与 B3(5, 6) 开炮。"
      ]
    });
  }

  function parseCoord(value, maxBound = 31) {
    if (value === "" || value === null || value === undefined) return null;
    const n = Number(value);
    return Number.isInteger(n) && n >= 0 && n <= maxBound ? n : null;
  }

  function sanitizeCommand(item, fallbackId) {
    const rawAction = String(item?.action || "").trim();
    if (!ALLOWED_ACTIONS.includes(rawAction)) return null;
    const rawId = Number(item?.id);
    const id = Number.isInteger(rawId) && rawId > 0 ? rawId : fallbackId;
    if (rawAction === "aim") {
      return {
        id,
        action: "aim",
        x: parseCoord(item?.x),
        y: parseCoord(item?.y)
      };
    }
    return { id, action: "fire" };
  }

  function draft(p) {
    const taskKey = `${p.phase}-${p.variant}`;
    p.townDrafts ||= {};
    if (!p.townDrafts[taskKey] || typeof p.townDrafts[taskKey] !== "object") {
      p.townDrafts[taskKey] = { commands: [], selected: null, nextId: 1, undo: null };
    }
    const d = p.townDrafts[taskKey];
    const clean = [];
    let nextId = 1;
    for (const item of Array.isArray(d.commands) ? d.commands.slice(0, MAX_LIMIT) : []) {
      const normalized = sanitizeCommand(item, nextId);
      if (!normalized) continue;
      clean.push(normalized);
      nextId = Math.max(nextId, normalized.id + 1);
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
    const limit = Number.isInteger(override) && override > 0 ? override : s.limit;

    const m = {
      ...base,
      lessonNo: LESSON_NO,
      contentRevision: revision,
      lessonMode: "v22-town-coordinate-aim",
      grid: s.grid,
      startOverride: copy(s.start),
      startDir: s.startDir,
      targetPositions: [],
      required: 0,
      energy: s.energy,
      terrain: copy(s.terrain),
      town: copy(s.town),
      worldLabels: copy(s.worldLabels),
      allowed: [],
      limit,
      solution: [],
      solutionFn: [],
      routeChoices: [],
      pythonStudio: null,
      functionEnabled: false,
      coordinateTargets: undefined,
      starterProgram: undefined,
      townVariantTitle: s.variantTitle,
      semanticConstraints: {
        capability: "coordinate-aim-fire",
        cannonAt: copy(s.cannonAt),
        targets: s.town.balloons.map((b) => ({ id: b.id, x: b.path[0].x, y: b.path[0].y })),
        limit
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
        rule: "坐标写作 (x, y)：x 是横向列号（向右增大），y 是纵向行号（向下增大）。先 aim(x, y) 瞄准，再 fire() 开炮。",
        mainStarter: [],
        functionStarter: [],
        faulty: [],
        phaseLabels: ["瞄准击破目标", "坐标换位迁移"],
        targets: [],
        prediction: { options: [] },
        hints: copy(s.hints)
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

  function gridDimensions(m) {
    const height = Array.isArray(m?.grid) && m.grid.length > 0 ? m.grid.length : 8;
    const width = Array.isArray(m?.grid) && m.grid[0] ? String(m.grid[0]).length : 8;
    return { width, height };
  }

  function program(m, d, preview = false) {
    const commands = Array.isArray(d?.commands) ? d.commands : [];
    const limit = Number.isInteger(m?.limit) && m.limit > 0 ? m.limit : DEFAULT_LIMIT;
    const { width, height } = gridDimensions(m);

    if (!preview && commands.length === 0) {
      throw new Error("请先从左侧“选择指令”加入 aim(x, y) 和 fire() 卡片。");
    }
    if (!preview && commands.length > limit) {
      throw new Error(`最多放 ${limit} 张指令卡。`);
    }

    const lines = [];
    const steps = [];
    for (let index = 0; index < commands.length; index += 1) {
      const cmd = commands[index];
      const lineNo = lines.length + 1;
      if (cmd.action === "aim") {
        const hasX = Number.isInteger(cmd.x) && cmd.x >= 0 && cmd.x < width;
        const hasY = Number.isInteger(cmd.y) && cmd.y >= 0 && cmd.y < height;
        if (!preview && (!hasX || !hasY)) {
          throw new Error(`请先为第 ${index + 1} 条 aim() 设置 x 和 y 坐标。`);
        }
        const xText = hasX ? String(cmd.x) : "?";
        const yText = hasY ? String(cmd.y) : "?";
        const code = `aim(${xText}, ${yText})`;
        const label = hasX && hasY ? `瞄准 (${xText}, ${yText})` : "瞄准坐标（未设）";
        lines.push(code);
        steps.push({
          id: `command-${cmd.id}`,
          commandId: cmd.id,
          index,
          kind: "aim",
          x: hasX ? cmd.x : null,
          y: hasY ? cmd.y : null,
          label,
          code,
          line: lineNo,
          endLine: lineNo
        });
      } else if (cmd.action === "fire") {
        const code = "fire()";
        lines.push(code);
        steps.push({
          id: `command-${cmd.id}`,
          commandId: cmd.id,
          index,
          kind: "fire",
          label: "开炮",
          code,
          line: lineNo,
          endLine: lineNo
        });
      } else {
        throw new Error(`第 ${index + 1} 条指令无效。`);
      }
    }

    return { source: lines.join("\n"), steps };
  }

  function source(m, d, preview = false) {
    return program(m, d, preview).source;
  }

  async function compile(m, d, Sk = root.Sk) {
    const description = program(m, d, false);
    const runtime = root.CodeQuestPythonRuntime.create({
      Sk,
      initialEnergy: m.energy,
      apiCallLimit: 120,
      allowedFunctions: ALLOWED_FUNCTIONS,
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
      const result = await runtime.compile(description.source);
      execution = {
        source: description.source,
        events: result.events,
        finalState: result.finalState,
        error: null
      };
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
        stepLabel: step?.label || "炮塔程序"
      };
    });
    return execution;
  }

  function compactTown(t) {
    if (!t) return null;
    return {
      poppedCount: Number(t.poppedCount || 0),
      lastFailure: t.lastFailure ? copy(t.lastFailure) : null,
      cannons: (t.cannons || []).map((c) => ({
        id: c.id,
        at: c.at ? { x: c.at.x, y: c.at.y } : null,
        facing: c.facing || "E",
        range: c.range,
        ammo: c.ammo,
        aim: c.aim ? { x: c.aim.x, y: c.aim.y } : null
      })),
      balloons: (t.balloons || []).map((b) => ({
        id: b.id,
        status: b.status,
        poppedAtTick: b.poppedAtTick ?? null,
        at: b.at ? { x: b.at.x, y: b.at.y } : null
      }))
    };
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
      town: compactTown(s.town)
    };
  }

  function programModel(d) {
    return {
      commands: (d?.commands || []).map((c) => (
        c.action === "aim"
          ? { id: c.id, action: "aim", x: c.x ?? null, y: c.y ?? null }
          : { id: c.id, action: c.action }
      ))
    };
  }

  function assess(m, d, execution, assisted = false) {
    const rawEvents = execution?.events || [];
    const events = rawEvents.map((event) => ({ ...event, state: compactState(event.state) }));
    const finalTown = execution?.finalState?.town || null;
    const expectedBalloons = m.town?.balloons || [];
    const requiredPop = expectedBalloons.length;
    const poppedCount = Number(finalTown?.poppedCount ?? 0);

    const worldSuccess = Boolean(!execution?.error && poppedCount === requiredPop);

    const aimEvents = rawEvents.filter((e) => e.type === "town-aim" && !e.failure);
    const fireEvents = rawEvents.filter((e) => e.type === "town-fire");
    const hitEvents = fireEvents.filter((e) => !e.failure && e.hit === true && e.town?.hit === true && e.town?.balloonId);
    const missedShots = fireEvents.filter((e) => !e.failure && e.hit === false);

    const verifiedBalloons = expectedBalloons.filter((b) => {
      const target = b.path[0];
      const finalMatch = (finalTown?.balloons || []).find((fb) => fb.id === b.id);
      if (finalMatch?.status !== "popped") return false;
      const hitIdx = rawEvents.findIndex((e) => (
        e.type === "town-fire"
        && !e.failure
        && e.hit === true
        && e.town?.hit === true
        && e.town?.balloonId === b.id
        && Number(e.town?.target?.x) === Number(target.x)
        && Number(e.town?.target?.y) === Number(target.y)
      ));
      if (hitIdx < 0) return false;
      return rawEvents.slice(0, hitIdx).some((e) => (
        e.type === "town-aim"
        && !e.failure
        && Number(e.town?.aim?.x) === Number(target.x)
        && Number(e.town?.aim?.y) === Number(target.y)
      ));
    });

    const conceptSuccess = Boolean(
      worldSuccess
      && requiredPop > 0
      && verifiedBalloons.length === requiredPop
    );

    const failEvent = [...rawEvents].reverse().find((e) => e.failure);
    const errorCode = failEvent?.failure || finalTown?.lastFailure?.code || "";

    const remainingBalloons = expectedBalloons.filter((b) => {
      const fb = (finalTown?.balloons || []).find((item) => item.id === b.id);
      return fb?.status !== "popped";
    });
    const swappedMissed = missedShots.some((shot) => {
      const t = shot.town?.target || shot.shot?.to;
      return t && remainingBalloons.some((b) => Number(t.x) === b.path[0].y && Number(t.y) === b.path[0].x);
    });

    let failure = execution?.error || "";
    if (errorCode === "no-aim") {
      failure = "还没瞄准目标！请先加入 aim(x, y) 瞄准坐标，再执行 fire() 开炮。";
    } else if (!failure && !worldSuccess) {
      if (swappedMissed) {
        failure = `炮弹打空了！先写横坐标 x（列），再写纵坐标 y（行），别把 (x, y) 写反了（当前击破 ${poppedCount}/${requiredPop}）。`;
      } else if (missedShots.length > 0) {
        failure = `只击破了 ${poppedCount}/${requiredPop} 只泡泡怪，有炮弹打在空地上（还剩 ${remainingBalloons.map((b) => b.id).join("、")}）。`;
      } else {
        failure = `只击破了 ${poppedCount}/${requiredPop} 只泡泡怪，还差 ${remainingBalloons.map((b) => b.id).join("、")} 没有击破。`;
      }
    } else if (!failure && !conceptSuccess) {
      failure = "需要用 aim(x, y) 和 fire() 真实命中并击破全部 3 只泡泡怪。";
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
      swappedMissed,
      town: {
        requiredPop,
        poppedCount,
        aimCount: aimEvents.length,
        shotCount: fireEvents.filter((e) => !e.failure).length,
        hitCount: hitEvents.length,
        missCount: missedShots.length,
        verifiedIds: verifiedBalloons.map((b) => b.id),
        remainingIds: remainingBalloons.map((b) => b.id),
        shots: fireEvents.map((e) => ({
          tick: e.tick,
          cannonId: e.town?.cannonId || e.shot?.cannonId || null,
          target: e.town?.target || e.shot?.to || null,
          hit: Boolean(e.hit),
          failure: e.failure || null,
          balloonId: e.town?.balloonId || null
        }))
      },
      source: execution?.source || "",
      events: copy(events),
      programModel: model,
      programVersion: E().canonical(model),
      ruleVersion: E().canonical({ capability: "coordinate-aim-fire" }),
      practiceOnly: false,
      program: [],
      routeProgram: [],
      path: [],
      trace: [],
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
    const d = draft(p);
    const limit = Number.isInteger(limitOverride) && limitOverride > 0
      ? limitOverride
      : (Number.isInteger(m?.limit) && m.limit > 0 ? m.limit : DEFAULT_LIMIT);

    if (typeof field === "string" && (field.startsWith("aim-x:") || field.startsWith("aim-y:"))) {
      const axis = field.startsWith("aim-x:") ? "x" : "y";
      const cmdId = Number(field.slice(6));
      const cmd = d.commands.find((c) => c.id === cmdId && c.action === "aim");
      if (!cmd) return { reset: false, notice: "" };
      const { width, height } = gridDimensions(m);
      const maxVal = axis === "x" ? width - 1 : height - 1;
      const nextVal = parseCoord(value, maxVal);
      if (cmd[axis] === nextVal) return { reset: false, notice: "" };
      remember(d);
      cmd[axis] = nextVal;
      return { reset: true, notice: "" };
    }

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

    if (action === "add" && ALLOWED_ACTIONS.includes(value)) {
      const index = d.commands.findIndex((c) => c.id === d.selected);
      if (index < 0 && d.commands.length >= limit) {
        return { reset: false, notice: `最多放 ${limit} 张指令卡。` };
      }
      remember(d);
      const id = index >= 0 ? d.commands[index].id : d.nextId++;
      const item = value === "aim"
        ? { id, action: "aim", x: null, y: null }
        : { id, action: "fire" };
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

    return { reset: false, notice: "" };
  }

  function feedback(m, p, attempt) {
    if (!attempt) return "先放「瞄准坐标 aim(x, y)」并选好 x、y，再放「开炮 fire()」，击破全部 3 只泡泡怪。";
    if (!attempt.success) return attempt.failure || "对照俯视图上的 x、y 刻度检查瞄准坐标，再试一次。";
    if (p.mastered) return "第 5 课已掌握！炮塔与泡泡怪换位后，你也能准确读出 (x, y) 并命中目标。";
    if (m.early?.independent) {
      return attempt.assisted
        ? "本图已完成，但之前看过了强提示。点“换一个等价版本”独立瞄准通过即可掌握。"
        : "坐标换位迁移完成！";
    }
    return attempt.assisted
      ? "引导靶场已完成！点下方“下一步：坐标换位迁移”自己再瞄准一次即可掌握。"
      : "3 只泡泡怪全部击破！点“下一步：坐标换位迁移”挑战新靶场。";
  }

  function reference(m, p) {
    const d = draft(p);
    remember(d);
    const balloons = m.town?.balloons || scenario(p.phase, p.variant).town.balloons;
    const commands = [];
    let nextId = 1;
    for (const b of balloons) {
      const pt = b.path[0];
      commands.push({ id: nextId++, action: "aim", x: pt.x, y: pt.y });
      commands.push({ id: nextId++, action: "fire" });
    }
    d.commands = commands;
    d.nextId = nextId;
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
    render: (m, p, context) => root.CodeQuestTownLesson05UI.render(m, p, context),
    builder: (m, p, context) => root.CodeQuestTownLesson05UI.builder(m, p, context),
    edit,
    feedback,
    reference
  };

  root.CodeQuestTownLesson05 = {
    LESSON_NO,
    revision,
    DEFAULT_LIMIT,
    ALLOWED_ACTIONS,
    ACTIONS,
    scenario,
    program,
    source,
    ...adapter
  };

  root.CodeQuestStructuredLessons.supersede(LESSON_NO, adapter);
})(typeof globalThis !== "undefined" ? globalThis : window);
