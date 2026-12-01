// 归属工单：10h · v2.2 第 8 课：小镇开业日（阶段 1 综合 · 课程适配器）
// PRD 第 5 节对应行：| 8 | 阶段综合 | 小镇开业日：搬物资、开店、按坐标清泡泡组合 | — | 各子任务的证据分别成立 | 总分抵消 |
(function (root) {
  "use strict";

  const LESSON_NO = 8;
  const revision = "2.2-08.1";
  const DEFAULT_LIMIT = 40;
  const MAX_LIMIT = 64;
  const ALLOWED = ["move", "left", "right", "collect", "switch", "upload", "aim", "fire"];
  const ALLOWED_FUNCTIONS = new Set([
    "move",
    "turn_left",
    "turn_right",
    "collect",
    "activate_switch",
    "upload",
    "aim",
    "fire"
  ]);

  const ACTIONS = {
    move: { label: "前进", code: "move()", kind: "move" },
    left: { label: "左转", code: "turn_left()", kind: "turn" },
    right: { label: "右转", code: "turn_right()", kind: "turn" },
    collect: { label: "拾取面包", code: "collect()", kind: "collect" },
    switch: { label: "按开关开店门", code: "activate_switch()", kind: "logic" },
    upload: { label: "货台上架", code: "upload()", kind: "logic" },
    aim: { label: "瞄准坐标", code: "aim(x, y)", kind: "cannon" },
    fire: { label: "开炮", code: "fire()", kind: "cannon" }
  };

  const DIR_LABELS = { N: "北", E: "东", S: "南", W: "西" };

  const E = () => root.CodeQuestEvidence;
  const copy = (value) => E().clone(value);

  function manhattan(a, b) {
    return Math.abs(Number(a.x) - Number(b.x)) + Math.abs(Number(a.y) - Number(b.y));
  }

  function parseCoord(value, maxBound = 31) {
    if (value === "" || value === null || value === undefined) return null;
    const n = Number(value);
    return Number.isInteger(n) && n >= 0 && n <= maxBound ? n : null;
  }

  function normalizeActionName(value) {
    const raw = String(value || "").trim();
    if (raw === "turn_left") return "left";
    if (raw === "turn_right") return "right";
    if (raw === "activate_switch") return "switch";
    return ALLOWED.includes(raw) ? raw : null;
  }

  function sanitizeCommand(item, fallbackId) {
    if (typeof item === "string") {
      const action = normalizeActionName(item);
      if (!action) return null;
      return action === "aim"
        ? { id: fallbackId, action: "aim", x: null, y: null }
        : { id: fallbackId, action };
    }
    const action = normalizeActionName(item?.action);
    if (!action) return null;
    const rawId = Number(item?.id);
    const id = Number.isInteger(rawId) && rawId > 0 ? rawId : fallbackId;
    if (action === "aim") {
      return {
        id,
        action: "aim",
        x: parseCoord(item?.x),
        y: parseCoord(item?.y)
      };
    }
    return { id, action };
  }

  function makeHeights(points, level = 1) {
    const heights = {};
    for (const pt of points) {
      heights[`${pt.x},${pt.y}`] = level;
    }
    return heights;
  }

  function makeTerrain(switchAt, gateAt, blockedPoints) {
    return {
      version: "1.8",
      heights: makeHeights(blockedPoints, 1),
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

  function makeTown(cannonAt, cannonFacing, balloonAt) {
    return {
      version: "2.2",
      collectibleKind: "bread",
      cannons: [
        {
          id: "C1",
          at: { x: cannonAt.x, y: cannonAt.y },
          facing: cannonFacing,
          range: 10,
          ammo: 4,
          aim: null
        }
      ],
      balloons: [
        {
          id: "B1",
          spawnTick: 0,
          stationary: true,
          path: [{ x: balloonAt.x, y: balloonAt.y }]
        }
      ]
    };
  }

  function cmdAim(x, y) {
    return { action: "aim", x, y };
  }

  function scenario(phase, variant = 0) {
    if (phase === "challenge") {
      const idx = ((Number(variant) || 0) % 3 + 3) % 3;
      if (idx === 0) {
        // 变体 0：10×7，东长西短广场，起点朝北 N，浅门廊，C1(2,3) / B1(3,1)
        const start = { x: 4, y: 2 };
        const startDir = "N";
        const breads = [{ x: 1, y: 2 }, { x: 8, y: 2 }];
        const cannonAt = { x: 2, y: 3 };
        const cannonFacing = "N";
        const balloonAt = { x: 3, y: 1 };
        const switchAt = { x: 4, y: 3 };
        const gateAt = { x: 4, y: 4 };
        const relayAt = { x: 4, y: 5 };
        const shopLiveAt = { x: 3, y: 5 };
        const bakeryAt = { x: 4, y: 0 };
        const stalls = [{ x: 1, y: 0 }, { x: 8, y: 0 }, { x: 5, y: 5 }];
        const grid = [
          "_gggggggg_",
          "_gggggggg_",
          "_BssSsssB_",
          "_gggsgggg_",
          "_gg_s_ggg_",
          "___gRg____",
          "__________"
        ];
        const ref = [
          "left", "move", "move", cmdAim(3, 1), "fire",
          "move", "collect",
          "right", "right", "move", "move", "move", "move", "move", "move", "move", "collect",
          "left", "left", "move", "move", "move", "move", "left",
          "move", "switch", "move", "move", "upload"
        ];
        return {
          title: "开业广场变奏 · 东长西短炮台",
          variantTitle: "东长西短广场（C1 位于 2,3 · B1 位于 3,1）",
          goal: "新广场变成西短东长！从零构建完整开业流程：集齐 2 份面包、走近 C1 按坐标 (x, y) 击破 B1，再按开关开店门上架。",
          grid,
          start,
          startDir,
          breads,
          cannonAt,
          cannonFacing,
          balloonAt,
          switchAt,
          gateAt,
          relayAt,
          shopLiveAt,
          bakeryAt,
          stalls,
          limit: DEFAULT_LIMIT,
          energy: 64,
          terrain: makeTerrain(switchAt, gateAt, [cannonAt, shopLiveAt, bakeryAt, ...stalls]),
          town: makeTown(cannonAt, cannonFacing, balloonAt),
          props: makeProps({ shopLiveAt, bakeryAt, stalls }),
          ref,
          hints: [
            "三项任务一个都不能漏：2 份面包（1,2 和 8,2）、贴近 C1(2,3) 瞄准击破 B1(3,1)、到 SW1(4,3) 开门去 R(4,5) 上架。",
            "Nova 初始朝北：往西左转 2 步正好经过 C1(2,3) 旁边的 (2,2)，可顺路瞄准 (3,1) 开炮再去 (1,2) 取第 1 份面包。",
            "参考开局：左转前进 2 步后 aim(3, 1) + fire()，再前进 1 步 collect()，掉头走 7 步拿东摊面包，最后回 (4,2) 向南开闸上架。"
          ]
        };
      }

      if (idx === 1) {
        // 变体 1：9×9，西长东短深门廊，起点朝西 W，C1(6,3) / B1(4,1)
        const start = { x: 5, y: 2 };
        const startDir = "W";
        const breads = [{ x: 1, y: 2 }, { x: 7, y: 2 }];
        const cannonAt = { x: 6, y: 3 };
        const cannonFacing = "N";
        const balloonAt = { x: 4, y: 1 };
        const switchAt = { x: 5, y: 4 };
        const gateAt = { x: 5, y: 6 };
        const relayAt = { x: 5, y: 7 };
        const shopLiveAt = { x: 4, y: 7 };
        const bakeryAt = { x: 5, y: 0 };
        const stalls = [{ x: 1, y: 0 }, { x: 7, y: 0 }, { x: 6, y: 7 }];
        const grid = [
          "_ggggggg_",
          "_ggggggg_",
          "_BsssSsB_",
          "_ggggsgg_",
          "_ggggsgg_",
          "_gg__s_g_",
          "_____s___",
          "____gRg__",
          "_________"
        ];
        const ref = [
          "move", "move", "move", "move", "collect",
          "right", "right", "move", "move", "move", "move", "move", "move", "collect",
          "left", "left", "move", cmdAim(4, 1), "fire",
          "move", "left", "move", "move", "switch", "move", "move", "move", "upload"
        ];
        return {
          title: "开业广场变奏 · 西行深街炮台",
          variantTitle: "西长东短深廊（C1 位于 6,3 · B1 位于 4,1）",
          goal: "这次西街更长、炮塔移到了东侧 (6, 3)，南边店门也更深！从零搭出取 2 份面包、清泡泡 B1 与开闸上架的完整程序。",
          grid,
          start,
          startDir,
          breads,
          cannonAt,
          cannonFacing,
          balloonAt,
          switchAt,
          gateAt,
          relayAt,
          shopLiveAt,
          bakeryAt,
          stalls,
          limit: DEFAULT_LIMIT,
          energy: 64,
          terrain: makeTerrain(switchAt, gateAt, [cannonAt, shopLiveAt, bakeryAt, ...stalls]),
          town: makeTown(cannonAt, cannonFacing, balloonAt),
          props: makeProps({ shopLiveAt, bakeryAt, stalls }),
          ref,
          hints: [
            "先读清楚：B1 停在 (4, 1)（x=4 列, y=1 行），若把坐标写反成 (1, 4) 会打到左下空草地。",
            "Nova 初始朝西，拿完东西两摊面包回中央时，会在 (6, 2) 经过 C1(6, 3) 正北紧邻格，正好执行 aim(4, 1) + fire()。",
            "进南侧走廊后走 2 步到 SW1(5, 4) 按开关，再走 3 步穿过 G1(5, 6) 到达货台 (5, 7) 执行 upload()。"
          ]
        };
      }

      // 变体 2：9×9，北西折角广场，起点朝南 S，C1(5,4) / B1(5,2)
      const start = { x: 4, y: 3 };
      const startDir = "S";
      const breads = [{ x: 4, y: 1 }, { x: 1, y: 3 }];
      const cannonAt = { x: 5, y: 4 };
      const cannonFacing = "N";
      const balloonAt = { x: 5, y: 2 };
      const switchAt = { x: 4, y: 5 };
      const gateAt = { x: 4, y: 6 };
      const relayAt = { x: 4, y: 7 };
      const shopLiveAt = { x: 3, y: 7 };
      const bakeryAt = { x: 5, y: 7 };
      const stalls = [{ x: 1, y: 0 }, { x: 7, y: 0 }, { x: 7, y: 3 }];
      const grid = [
        "_ggggggg_",
        "_gggBggg_",
        "_gggsggg_",
        "_BssSssg_",
        "_gggsggg_",
        "_gg_s_gg_",
        "____s____",
        "___gRg___",
        "_________"
      ];
      const ref = [
        "left", "left", "move", "move", "collect",
        "left", "left", "move", "move", "right", "move", "move", "move", "collect",
        "right", "right", "move", "move", "move", "right", "move", cmdAim(5, 2), "fire",
        "move", "switch", "move", "move", "upload"
      ];
      return {
        title: "开业广场变奏 · 折角街区开店",
        variantTitle: "北西折角广场（C1 位于 5,4 · B1 位于 5,2）",
        goal: "两份面包分散在北街 (4, 1) 和西街 (1, 3)，Nova 初始面朝南！先去取齐面包、到 C1(5, 4) 旁击破 B1(5, 2)，再开闸上架。",
        grid,
        start,
        startDir,
        breads,
        cannonAt,
        cannonFacing,
        balloonAt,
        switchAt,
        gateAt,
        relayAt,
        shopLiveAt,
        bakeryAt,
        stalls,
        limit: DEFAULT_LIMIT,
        energy: 64,
        terrain: makeTerrain(switchAt, gateAt, [cannonAt, shopLiveAt, bakeryAt, ...stalls]),
        town: makeTown(cannonAt, cannonFacing, balloonAt),
        props: makeProps({ shopLiveAt, bakeryAt, stalls }),
        ref,
        hints: [
          "虽然 Nova 面向南侧店门，但一定要先去北摊 (4, 1) 与西摊 (1, 3) 取齐 2 份面包，否则到货台也无法上架。",
          "从起点向南走 1 步到 (4, 4) 时，东边紧邻就是 C1(5, 4)，可以在此 aim(5, 2) + fire() 打掉 B1。",
          "清完泡泡后再向南走 1 步到 SW1(4, 5) 按开关，最后前进 2 步到达货台 (4, 7) 执行 upload()。"
        ]
      };
    }

    // 引导阶段（guided）：9×8 中心集市广场，起点 (4,2) 朝东 E，面包在 (1,2)/(7,2)，C1(5,3) / B1(5,1)
    const start = { x: 4, y: 2 };
    const startDir = "E";
    const breads = [{ x: 1, y: 2 }, { x: 7, y: 2 }];
    const cannonAt = { x: 5, y: 3 };
    const cannonFacing = "N";
    const balloonAt = { x: 5, y: 1 };
    const switchAt = { x: 4, y: 4 };
    const gateAt = { x: 4, y: 5 };
    const relayAt = { x: 4, y: 6 };
    const shopLiveAt = { x: 3, y: 6 };
    const bakeryAt = { x: 4, y: 0 };
    const stalls = [{ x: 1, y: 0 }, { x: 7, y: 0 }, { x: 5, y: 6 }];
    const grid = [
      "_ggggggg_",
      "_ggggggg_",
      "_BssSssB_",
      "_ggsssgg_",
      "_gggsggg_",
      "_gg_s_gg_",
      "___gRg___",
      "_________"
    ];
    const ref = [
      "move", "move", "move", "collect",
      "left", "left", "move", "move", cmdAim(5, 1), "fire",
      "move", "move", "move", "move", "collect",
      "right", "right", "move", "move", "move", "right",
      "move", "move", "switch", "move", "move", "upload"
    ];
    // 故障起点方案：1) aim 坐标把 (5, 1) 写反成 (1, 5) 导致打空；2) 走到西摊 (1, 2) 时漏掉第 2 次 collect() 导致上架缺少面包
    const faulty = ref
      .map((cmd) => (typeof cmd === "object" && cmd.action === "aim" ? cmdAim(1, 5) : cmd))
      .filter((_, idx) => idx !== 14);

    return {
      title: "小镇开业日 · 阶段 1 综合",
      variantTitle: "中心开业广场（C1 位于 5,3 · B1 位于 5,1）",
      goal: "今天小镇开业！先运行预置的故障开业方案观察它哪里出了问题，再核对 3 项子任务逐一修复：取齐 2 份面包、走到 C1 旁击破 B1、按开关进店上架。",
      grid,
      start,
      startDir,
      breads,
      cannonAt,
      cannonFacing,
      balloonAt,
      switchAt,
      gateAt,
      relayAt,
      shopLiveAt,
      bakeryAt,
      stalls,
      limit: DEFAULT_LIMIT,
      energy: 64,
      terrain: makeTerrain(switchAt, gateAt, [cannonAt, shopLiveAt, bakeryAt, ...stalls]),
      town: makeTown(cannonAt, cannonFacing, balloonAt),
      props: makeProps({ shopLiveAt, bakeryAt, stalls }),
      ref,
      faulty,
      hints: [
        "第一步先不要急着改代码，直接点「运行」跑一遍初始故障方案，看清每项子任务在哪里失败。",
        "故障方案有两处问题：第 9 条 aim(1, 5) 把 B1 的 (5, 1) 写反导致打空；走到西摊 (1, 2) 后漏了第 2 张 collect()，所以货台上架报错还差 1 份面包。",
        "修复方法：把第 9 条 aim 的坐标改回 x=5, y=1；并在西摊走完 4 步到 (1, 2) 处补插一张「拾取面包 collect()」。"
      ]
    };
  }

  function programModel(d) {
    return {
      commands: (d?.commands || []).map((c, idx) => {
        const item = typeof c === "string" ? sanitizeCommand(c, idx + 1) : c;
        return item?.action === "aim"
          ? { action: "aim", x: item.x ?? null, y: item.y ?? null }
          : { action: item?.action || null };
      })
    };
  }

  function draft(p) {
    const taskKey = `${p.phase}-${p.variant}`;
    p.townDrafts ||= {};
    if (!p.townDrafts[taskKey] || typeof p.townDrafts[taskKey] !== "object") {
      const s = scenario(p.phase, p.variant);
      const initialCommands = p.phase === "guided" && Array.isArray(s.faulty)
        ? s.faulty.map((item, idx) => sanitizeCommand(item, idx + 1)).filter(Boolean)
        : [];
      p.townDrafts[taskKey] = {
        commands: initialCommands,
        selected: null,
        undo: null,
        nextId: initialCommands.length + 1
      };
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
            progressiveDrafts: copy(p.progressiveDrafts || {}),
            navigationDrafts: copy(p.navigationDrafts || {}),
            debugRuns: copy(p.debugRuns || {})
          }
        };
      }
      p.contentRevision = revision;
      p.phase = "guided";
      p.variant = 0;
      p.townDrafts = {};
      p.debugRuns = {};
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
    const independent = p.phase === "challenge";
    const override = options?.limitOverride ?? base?.limitOverride;
    const limit = Number.isInteger(override) && override > 0 ? override : s.limit;
    const challengeKey = `${revision}-${p.phase}-${p.variant}`;
    const debugObserved = Boolean(p.debugRuns?.[challengeKey]);

    const m = {
      ...base,
      lessonNo: LESSON_NO,
      contentRevision: revision,
      lessonMode: "v22-town-stage1-capstone",
      grid: s.grid,
      startOverride: copy(s.start),
      startDir: s.startDir,
      targetPositions: copy(s.breads),
      required: 2,
      energy: s.energy,
      terrain: copy(s.terrain),
      town: copy(s.town),
      worldProps: copy(s.props),
      worldLabels: [
        { at: copy(s.breads[0]), text: "面包 1" },
        { at: copy(s.breads[1]), text: "面包 2" },
        { at: copy(s.cannonAt), text: "C1 炮塔" },
        { at: copy(s.switchAt), text: "门开关" },
        { at: copy(s.relayAt), text: "商铺货台" }
      ],
      allowed: [],
      limit,
      functionEnabled: false,
      solution: [],
      solutionFn: [],
      routeChoices: [],
      pythonStudio: null,
      coordinateTargets: undefined,
      starterProgram: undefined,
      townVariantTitle: s.variantTitle,
      semanticConstraints: {
        capability: "stage1-opening-day",
        collectibleKind: "bread",
        required: 2,
        cannonAt: copy(s.cannonAt),
        target: copy(s.balloonAt),
        limit
      },
      faultDescriptor: independent ? null : { kind: "swapped-aim-and-missing-collect" },
      townLessonMeta: {
        title: s.title,
        variantTitle: s.variantTitle,
        start: copy(s.start),
        startDir: s.startDir,
        breads: copy(s.breads),
        cannonAt: copy(s.cannonAt),
        balloonAt: copy(s.balloonAt),
        switchAt: copy(s.switchAt),
        gateAt: copy(s.gateAt),
        relayAt: copy(s.relayAt),
        shopLiveAt: copy(s.shopLiveAt),
        bakeryAt: copy(s.bakeryAt),
        stalls: copy(s.stalls),
        ref: copy(s.ref),
        ...(s.faulty ? { faulty: copy(s.faulty) } : {})
      },
      debugObserved,
      early: {
        v18: true,
        independent,
        repairing: !independent,
        requiresUpload: true,
        key: challengeKey,
        title: s.title,
        goal: s.goal,
        rule: "三项子任务缺一不可：取齐 2 份面包 → 走到 C1 紧邻炮位用 aim(x, y) + fire() 击破 B1 → 按开关开店门进货台 R 执行 upload()。",
        mainStarter: [],
        functionStarter: [],
        faulty: independent ? [] : copy(s.faulty),
        phaseLabels: ["诊断并修复开业方案", "广场布局迁移"],
        targets: s.breads.map((pt, i) => ({ ...copy(pt), label: `面包 ${i + 1}` })),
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
    const width = Array.isArray(m?.grid) && m.grid[0] ? String(m.grid[0]).length : 9;
    return { width, height };
  }

  function describeProgram(m, d, preview = false) {
    const commands = Array.isArray(d?.commands) ? d.commands : [];
    const limit = Number.isInteger(m?.limit) && m.limit > 0 ? m.limit : DEFAULT_LIMIT;
    const { width, height } = gridDimensions(m);

    if (!preview && commands.length === 0) {
      throw new Error("请先从左侧“选择指令”加入指令卡片。");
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
      } else {
        const info = ACTIONS[cmd.action];
        if (!info) {
          throw new Error(`第 ${index + 1} 条指令无效。`);
        }
        lines.push(info.code);
        steps.push({
          id: `command-${cmd.id}`,
          commandId: cmd.id,
          index,
          kind: cmd.action,
          label: info.label,
          code: info.code,
          line: lineNo,
          endLine: lineNo
        });
      }
    }

    return { source: lines.join("\n"), steps };
  }

  function source(m, d, preview = false) {
    return describeProgram(m, d, preview).source;
  }

  function findNearestCannon(state) {
    const cannons = Array.isArray(state?.town?.cannons) ? state.town.cannons : [];
    const nova = { x: Number(state?.x || 0), y: Number(state?.y || 0) };
    let best = null;
    let bestDist = Infinity;
    for (const c of cannons) {
      if (!c || !c.at) continue;
      const dist = manhattan(c.at, nova);
      if (!best || dist < bestDist || (dist === bestDist && String(c.id) < String(best.id))) {
        best = c;
        bestDist = dist;
      }
    }
    return { cannon: best, dist: bestDist, nova };
  }

  async function compile(m, d, Sk = root.Sk) {
    const desc = describeProgram(m, d, false);
    const origTownActions = root.CodeQuestTownActions;
    const baseFire = origTownActions?.get?.("fire");

    if (origTownActions && baseFire) {
      const adjacentFire = Object.freeze({
        ...baseFire,
        run(state, args, ctx) {
          const { cannon, dist, nova } = findNearestCannon(state);
          if (!cannon) {
            ctx.fail("no-cannon", "地图上没有可用炮塔。");
          }
          if (dist > 1) {
            const details = {
              cannonId: cannon.id,
              at: nova,
              cannonAt: { x: Number(cannon.at.x), y: Number(cannon.at.y) },
              dist
            };
            const msg = `必须先走到炮塔 ${cannon.id} 紧邻炮位才能开炮（当前距离 ${dist} 格）。`;
            state.town.lastFailure = {
              action: "fire",
              code: "no-adjacent-cannon",
              message: msg,
              ...details
            };
            ctx.fail("no-adjacent-cannon", msg, details);
          }
          return baseFire.run(state, args, ctx);
        }
      });

      root.CodeQuestTownActions = {
        ...origTownActions,
        get(name) {
          if (name === "fire") return adjacentFire;
          return origTownActions.get(name);
        }
      };
    }

    let execution;
    try {
      const runtime = root.CodeQuestPythonRuntime.create({
        Sk,
        initialEnergy: m.energy,
        apiCallLimit: 240,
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
    } finally {
      if (origTownActions) {
        root.CodeQuestTownActions = origTownActions;
      }
    }

    execution.events = (execution.events || []).map((event) => {
      const step = desc.steps.find((s) => event.line >= s.line && event.line <= s.endLine) || null;
      return {
        ...event,
        programStep: step?.id || null,
        stepLabel: step?.label || "开业程序"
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
        facing: c.facing || "N",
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
      uploaded: Boolean(s.uploaded),
      ticks: s.ticks,
      gates: s.gates ? { ...s.gates } : {},
      town: compactTown(s.town)
    };
  }

  function assess(m, d, execution, assisted = false) {
    const rawEvents = execution?.events || [];
    const events = rawEvents.map((event) => ({ ...event, state: compactState(event.state) }));
    const finalState = execution?.finalState || {};
    const finalTown = finalState.town || null;
    const collectedKeys = Array.isArray(finalState.collectedKeys) ? finalState.collectedKeys : [];
    const requiredCount = Number(m.required || 2);
    const expectedBalloons = m.town?.balloons || [];
    const expectedBalloon = expectedBalloons[0] || null;
    const requiredPop = expectedBalloons.length || 1;
    const poppedCount = Number(finalTown?.poppedCount ?? 0);

    // 1. 面包物资子任务证据
    const collectIndices = [];
    rawEvents.forEach((event, index) => {
      if (event.type === "collect") collectIndices.push(index);
    });
    const uploadIndex = rawEvents.findIndex((event) => event.type === "upload");
    const collectedBeforeUpload = uploadIndex >= 0
      && collectIndices.length === requiredCount
      && collectIndices.every((index) => index < uploadIndex);
    const breadCollected = Boolean(
      collectedKeys.length === requiredCount
      && collectIndices.length === requiredCount
    );

    // 2. 炮塔清泡泡子任务证据（须位于 C1 紧邻格、先 aim(bx, by) 后 fire() 命中击破 B1）
    const cannonAt = m.town?.cannons?.[0]?.at || m.townLessonMeta?.cannonAt || null;
    const aimEvents = rawEvents.filter((e) => e.type === "town-aim" && !e.failure);
    const fireEvents = rawEvents.filter((e) => e.type === "town-fire");
    const missedShots = fireEvents.filter((e) => !e.failure && e.hit === false);
    const hitEvents = fireEvents.filter((e) => !e.failure && e.hit === true && e.town?.hit === true && e.town?.balloonId);

    let verifiedHit = false;
    if (expectedBalloon) {
      const target = expectedBalloon.path[0];
      const finalMatch = (finalTown?.balloons || []).find((fb) => fb.id === expectedBalloon.id);
      if (finalMatch?.status === "popped") {
        const hitIdx = rawEvents.findIndex((e) => (
          e.type === "town-fire"
          && !e.failure
          && e.hit === true
          && e.town?.hit === true
          && e.town?.balloonId === expectedBalloon.id
          && Number(e.town?.target?.x) === Number(target.x)
          && Number(e.town?.target?.y) === Number(target.y)
          && cannonAt
          && e.state
          && manhattan(e.state, cannonAt) <= 1
        ));
        if (hitIdx >= 0) {
          verifiedHit = rawEvents.slice(0, hitIdx).some((e) => (
            e.type === "town-aim"
            && !e.failure
            && Number(e.town?.aim?.x) === Number(target.x)
            && Number(e.town?.aim?.y) === Number(target.y)
          ));
        }
      }
    }
    const balloonPopped = Boolean(poppedCount >= requiredPop && verifiedHit);

    // 3. 开闸进店上架子任务证据
    const switchLatched = rawEvents.some((e) => e.type === "switch");
    const gateOpen = Boolean(finalState.gates?.G1);
    const uploaded = Boolean(finalState.uploaded);
    const shopOpened = Boolean(switchLatched && gateOpen && uploaded && uploadIndex >= 0);

    // 引导阶段必须先运行一遍原始故障方案
    const observed = Boolean(m.early?.independent || m.debugObserved);
    const faultyCommands = m.townLessonMeta?.faulty || m.early?.faulty || [];
    const isFaulty = Boolean(
      !m.early?.independent
      && faultyCommands.length > 0
      && E().canonical(programModel(d)) === E().canonical(programModel({ commands: faultyCommands }))
    );

    const worldSuccess = Boolean(
      !execution?.error
      && collectedKeys.length === requiredCount
      && poppedCount >= requiredPop
      && uploaded
    );
    const conceptSuccess = Boolean(
      worldSuccess
      && breadCollected
      && collectedBeforeUpload
      && balloonPopped
      && shopOpened
      && observed
    );

    const failEvent = [...rawEvents].reverse().find((e) => (
      e.failure || e.type === "collision-fail" || e.type === "action-fail"
    ));
    const errorCode = failEvent?.failure || failEvent?.failureKind || finalTown?.lastFailure?.code || "";

    const swappedMissed = Boolean(
      !balloonPopped
      && expectedBalloon
      && missedShots.some((shot) => {
        const t = shot.town?.target || shot.shot?.to;
        return t
          && Number(t.x) === Number(expectedBalloon.path[0].y)
          && Number(t.y) === Number(expectedBalloon.path[0].x);
      })
    );

    const relayAt = m.townLessonMeta?.relayAt;
    let failure = execution?.error || "";
    if (errorCode === "no-aim") {
      failure = "还没瞄准目标！请先加入 aim(x, y) 瞄准泡泡怪，再执行 fire() 开炮。";
    } else if (!failure && !breadCollected) {
      failure = `开业面包还没有取齐（当前 ${collectedKeys.length}/${requiredCount} 份），请收齐 2 份后再上架。`;
    } else if (!failure && !balloonPopped) {
      if (swappedMissed) {
        const pt = expectedBalloon.path[0];
        failure = `炮弹打空了！先写横坐标 x（列），再写纵坐标 y（行），不要把 (${pt.x}, ${pt.y}) 写反成 (${pt.y}, ${pt.x})。`;
      } else if (missedShots.length > 0) {
        failure = "炮弹打空了，泡泡怪 B1 还没有被击破！请核对俯视图坐标 (x, y) 后重新瞄准开炮。";
      } else {
        failure = "还没有走到炮塔 C1 旁用 aim(x, y) + fire() 击破泡泡怪 B1，不能跳过护航清泡泡。";
      }
    } else if (!failure && !shopOpened) {
      if (!switchLatched) {
        failure = "还没到门开关处执行 activate_switch() 打开店门，请先开闸再进店上架。";
      } else if (relayAt && Number(finalState.x) === Number(relayAt.x) && Number(finalState.y) === Number(relayAt.y)) {
        failure = "已经站在商铺货台 R 了，还差执行 upload() 完成货台上架。";
      } else {
        failure = "店门已经打开，但还没有走进店门到货台 R 执行 upload() 上架。";
      }
    } else if (!failure && !collectedBeforeUpload) {
      failure = "请确认 2 份面包都在上架前拾取完毕，再执行 upload()。";
    } else if (!failure && !observed) {
      failure = "请先运行一遍原始故障开业方案，观察故障后再修复提交（可点「恢复/重跑故障方案」）。";
    } else if (!failure && !conceptSuccess) {
      failure = "三项开业子任务（2 份面包、C1 旁瞄准击破 B1、按开关开闸上架）必须全部独立成立。";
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
      errorCode,
      swappedMissed,
      isFaulty,
      observed,
      breadCollected,
      balloonPopped,
      shopOpened,
      collectedCount: collectedKeys.length,
      requiredCount,
      poppedCount,
      requiredPop,
      switchLatched,
      gateOpen,
      uploaded,
      collectedBeforeUpload,
      collectOrder: collectIndices.map((idx) => {
        const st = events[idx]?.state;
        return st ? `${st.x},${st.y}` : "";
      }),
      town: {
        requiredPop,
        poppedCount,
        aimCount: aimEvents.length,
        shotCount: fireEvents.filter((e) => !e.failure).length,
        hitCount: hitEvents.length,
        missCount: missedShots.length,
        balloonPopped
      },
      source: execution?.source || "",
      events: copy(events),
      program: [],
      routeProgram: [],
      path: [],
      trace: [],
      programModel: model,
      programVersion: E().canonical(model),
      ruleVersion: E().canonical({ capability: "stage1-opening-day", collectibleKind: "bread" }),
      practiceOnly: false,
      targetOrderCorrect: true,
      predictionCorrect: true
    };
  }

  function record(p, attempt) {
    p.attempts = [...(p.attempts || []), copy(attempt)].slice(-12);
    if (!attempt.independent && attempt.isFaulty && !attempt.worldSuccess) {
      p.debugRuns = { ...p.debugRuns, [attempt.challengeKey]: true };
    }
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

    if (action === "faulty") {
      if (p.phase !== "guided" || m?.early?.independent) {
        return { reset: false, notice: "迁移阶段请从零独立搭建，不提供故障起点。" };
      }
      remember(d);
      const s = m?.townLessonMeta || scenario("guided", 0);
      const faulty = Array.isArray(s.faulty) ? s.faulty : [];
      d.commands = faulty.map((item, idx) => sanitizeCommand(item, idx + 1)).filter(Boolean);
      d.nextId = d.commands.length + 1;
      d.selected = null;
      return {
        reset: true,
        notice: "已恢复原始故障开业方案；请先运行一遍，观察 3 项子任务的失败位置。"
      };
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
      const normalized = normalizeActionName(value);
      if (!normalized) return { reset: false, notice: "" };
      const index = d.commands.findIndex((c) => c.id === d.selected);
      if (index < 0 && d.commands.length >= limit) {
        return { reset: false, notice: `最多放 ${limit} 张指令卡。` };
      }
      remember(d);
      const id = index >= 0 ? d.commands[index].id : d.nextId++;
      const command = normalized === "aim"
        ? { id, action: "aim", x: null, y: null }
        : { id, action: normalized };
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
      return m?.early?.independent
        ? "从零组合 3 项任务：取齐 2 份面包、走到 C1 旁瞄准击破 B1、按开关进店到货台 R 上架。"
        : "程序区已装入故障开业方案；先点「运行」看清楚哪里出错，再逐项修复。";
    }
    if (!m?.early?.independent && attempt.isFaulty && !attempt.worldSuccess) {
      return `已记录故障开业运行轨迹（${attempt.failure || "开业未完成"}）。请对照 3 项子任务逐一修复！`;
    }
    if (!attempt.success) {
      return attempt.failure || "请核对物资、清泡泡与开闸上架三项证据后再运行。";
    }
    if (p.mastered) {
      return "阶段 1 综合（小镇开业日）已掌握！商铺灯笼点亮开张，广场安全畅通！";
    }
    if (m.early?.independent) {
      return attempt.assisted
        ? "本张开业广场已完成，但用过强提示。点「换一个等价版本」独立构建通过即可掌握。"
        : "广场布局迁移完成！";
    }
    return attempt.assisted
      ? "引导广场已顺利开张！点下方「下一步：广场布局迁移」独立建造一次即可掌握。"
      : "三项开业子任务全部过关，商铺正式开张！点下方「下一步：广场布局迁移」挑战新广场。";
  }

  function reference(m, p) {
    const d = draft(p);
    remember(d);
    const refList = m?.townLessonMeta?.ref || scenario(p.phase, p.variant).ref;
    d.commands = refList.map((item, idx) => sanitizeCommand(item, idx + 1)).filter(Boolean);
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
    render: (m, p, context) => root.CodeQuestTownLesson08UI.render(m, p, context),
    builder: (m, p, context) => root.CodeQuestTownLesson08UI.builder(m, p, context),
    edit,
    feedback,
    reference
  };

  root.CodeQuestTownLesson08 = {
    LESSON_NO,
    revision,
    DEFAULT_LIMIT,
    MAX_LIMIT,
    ALLOWED,
    ACTIONS,
    DIR_LABELS,
    scenario,
    describeProgram,
    program: describeProgram,
    findNearestCannon,
    ...adapter
  };

  root.CodeQuestStructuredLessons.supersede(LESSON_NO, adapter);
})(typeof globalThis !== "undefined" ? globalThis : window);
