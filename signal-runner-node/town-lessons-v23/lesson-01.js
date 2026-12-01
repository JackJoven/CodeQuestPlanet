// 归属工单：07 · v2.3 第 1 课（运木跨桥建山坡小屋 · 课程适配器）
// 注册为 ?ver=2.3 变体，保持默认路由 1.8-01.1 完全不变。
(function (root) {
  "use strict";

  const LESSON_NO = 1;
  const VERSION_KEY = "2.3";
  const revision = "2.3-01.1";
  const ALLOWED = ["move", "collect"];
  const MAX_CARDS = 64;

  const ACTIONS = {
    move: { label: "前进", code: "move()", kind: "move" },
    collect: { label: "拾取木材", code: "collect()", kind: "collect" }
  };

  const E = () => root.CodeQuestEvidence;
  const copy = (value) => E().clone(value);

  function fillZones(grid, defaultZone, overrides) {
    const zones = {};
    for (let y = 0; y < grid.length; y += 1) {
      const row = grid[y] || "";
      for (let x = 0; x < row.length; x += 1) {
        const tile = row[x];
        if (tile === "_" || tile === " " || tile === "~") continue;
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

  function assignZones(grid, resolver) {
    const zones = {};
    for (let y = 0; y < grid.length; y += 1) {
      const row = grid[y] || "";
      for (let x = 0; x < row.length; x += 1) {
        const tile = row[x];
        if (tile === "_" || tile === " " || tile === "~") continue;
        zones[`${x},${y}`] = resolver(x, y, tile);
      }
    }
    return zones;
  }

  function makeScenarioGuided() {
    // 8×7 河畔森林到蓝顶工坊高台：西侧松林 -> 拾木1 -> 木桥跨河 -> 拾木2 -> 上台阶登高台 -> 拾木3 -> 终点 R 旁立蓝顶小屋
    const grid = [
      "###~#gg_",
      "#gg~#sg_",
      "#gg~sgsg",
      "#SBsBBRs",
      "#gg~sggg",
      "#g#~g#g_",
      "_##~###_"
    ];
    const woodSpots = [
      { x: 2, y: 3 },
      { x: 4, y: 3 },
      { x: 5, y: 3 }
    ];
    const start = { x: 1, y: 3 };
    const goalPad = { x: 6, y: 3 };
    const houseAt = { x: 6, y: 2 };
    const bridges = [{ at: { x: 3, y: 3 }, axis: "x" }];
    const heights = {
      "5,2": 1, "6,2": 1, "7,2": 1,
      "5,3": 1, "6,3": 1, "7,3": 1,
      "5,4": 1, "6,4": 1, "7,4": 1
    };
    const zones = assignZones(grid, (x, y) => {
      if (x <= 2) return "farm";
      if (x >= 5 && y >= 2 && y <= 4) return "workshop";
      if (y <= 3) return "plaza";
      return "fort";
    });
    const props = [
      { kind: "plank-bridge", at: { x: 3, y: 3 }, axis: "x" },
      {
        kind: "delivery-house",
        at: houseAt,
        goalPad,
        requiredWood: 3,
        progressive: true,
        roofColor: "blue"
      },
      { kind: "pines", at: { x: 0, y: 0 } },
      { kind: "pines", at: { x: 1, y: 0 } },
      { kind: "crates", at: { x: 2, y: 0 } },
      { kind: "pines", at: { x: 0, y: 1 } },
      { kind: "pines", at: { x: 0, y: 2 } },
      { kind: "pines", at: { x: 0, y: 3 } },
      { kind: "crates", at: { x: 0, y: 4 } },
      { kind: "pines", at: { x: 0, y: 5 } },
      { kind: "pines", at: { x: 2, y: 5 } },
      { kind: "crates", at: { x: 1, y: 6 } },
      { kind: "pines", at: { x: 2, y: 6 } },
      { kind: "house", at: { x: 4, y: 0 } },
      { kind: "stall", at: { x: 4, y: 1 } },
      { kind: "crates", at: { x: 5, y: 2 } },
      { kind: "crates", at: { x: 6, y: 4 } },
      { kind: "target", at: { x: 5, y: 5 } },
      { kind: "cannon", at: { x: 4, y: 6 } },
      { kind: "cannon", at: { x: 5, y: 6 } },
      { kind: "crates", at: { x: 6, y: 6 } }
    ];
    return {
      title: "运木跨桥建山坡小屋",
      goal: "按顺序拾取沿途 3 块木材，最后停在山坡终点垫前，帮蓝顶小屋拔地而起。",
      grid,
      start,
      startDir: "E",
      woodSpots,
      goalPad,
      houseAt,
      bridges,
      energy: 24,
      limit: 12,
      terrain: {
        version: "1.8",
        heights,
        stairs: [{ from: { x: 4, y: 3 }, to: { x: 5, y: 3 } }],
        portals: [],
        switches: [],
        gates: []
      },
      zones,
      props,
      worldLabels: [
        { at: start, text: "松林起点" },
        { at: { x: 3, y: 3 }, text: "木桥" },
        { at: goalPad, text: "蓝顶工地" }
      ],
      refCommands: ["move", "collect", "move", "move", "collect", "move", "collect", "move"],
      hints: [
        "起点不在木材上。每块木材都要先走到那一格，再放一张『拾取木材 collect()』。",
        "过木桥走 2 步拿到第 2 块木材，再走 1 步上台阶拾取第 3 块，最后再走 1 步停在终点垫。",
        "局部示例：前进 → 拾取木材 → 前进 → 前进 → 拾取木材……再补上山坡后的拾取和终点前一步。"
      ]
    };
  }

  function makeScenarioChallenge(variant) {
    const idx = (((Number(variant) || 0) % 3) + 3) % 3;

    if (idx === 0) {
      // 变体 0：西行双桥码头下台阶（9×7，东侧松林高台朝西下台阶 -> 双木桥 -> 西侧蓝顶工坊）
      const grid = [
        "_#g~#~g#_",
        "_gg~#~gg_",
        "ggg~s~ggg",
        "sRBsBssBS",
        "ggg~g~ggg",
        "#g#~g~##_",
        "_##~#~#__"
      ];
      const woodSpots = [
        { x: 7, y: 3 },
        { x: 4, y: 3 },
        { x: 2, y: 3 }
      ];
      const start = { x: 8, y: 3 };
      const goalPad = { x: 1, y: 3 };
      const houseAt = { x: 1, y: 2 };
      const bridges = [
        { at: { x: 5, y: 3 }, axis: "x" },
        { at: { x: 3, y: 3 }, axis: "x" }
      ];
      const heights = {
        "7,2": 1, "8,2": 1,
        "7,3": 1, "8,3": 1,
        "7,4": 1, "8,4": 1
      };
      const zones = assignZones(grid, (x, y) => {
        if (x >= 7) return "farm";
        if (x <= 2) return "workshop";
        if (y <= 3) return "plaza";
        return "fort";
      });
      const props = [
        { kind: "plank-bridge", at: { x: 5, y: 3 }, axis: "x" },
        { kind: "plank-bridge", at: { x: 3, y: 3 }, axis: "x" },
        {
          kind: "delivery-house",
          at: houseAt,
          goalPad,
          requiredWood: 3,
          progressive: true,
          roofColor: "blue"
        },
        { kind: "pines", at: { x: 7, y: 0 } },
        { kind: "pines", at: { x: 8, y: 2 } },
        { kind: "pines", at: { x: 8, y: 4 } },
        { kind: "crates", at: { x: 7, y: 5 } },
        { kind: "house", at: { x: 4, y: 0 } },
        { kind: "stall", at: { x: 4, y: 1 } },
        { kind: "cannon", at: { x: 4, y: 6 } },
        { kind: "crates", at: { x: 6, y: 5 } },
        { kind: "crates", at: { x: 6, y: 6 } },
        { kind: "crates", at: { x: 1, y: 0 } },
        { kind: "pines", at: { x: 0, y: 5 } },
        { kind: "crates", at: { x: 2, y: 5 } },
        { kind: "crates", at: { x: 1, y: 6 } },
        { kind: "pines", at: { x: 2, y: 6 } }
      ];
      return {
        title: "西行双桥码头下台阶",
        goal: "从东侧松林高台朝西出发，下台阶跨过两座木桥拾齐 3 块木材，停在码头蓝顶工地。",
        grid,
        start,
        startDir: "W",
        woodSpots,
        goalPad,
        houseAt,
        bridges,
        energy: 28,
        limit: 14,
        terrain: {
          version: "1.8",
          heights,
          stairs: [{ from: { x: 7, y: 3 }, to: { x: 6, y: 3 } }],
          portals: [],
          switches: [],
          gates: []
        },
        zones,
        props,
        worldLabels: [
          { at: start, text: "东台起点" },
          { at: { x: 3, y: 3 }, text: "西木桥" },
          { at: goalPad, text: "蓝顶工地" }
        ],
        refCommands: ["move", "collect", "move", "move", "move", "collect", "move", "move", "collect", "move"],
        hints: [
          "先数第 1 块木材和下台阶跨第 1 座桥到第 2 块木材之间的格数。",
          "跨第 1 座桥段要连走 3 格，第 2 座桥段走 2 格，最后再走 1 格到终点垫。",
          "局部示例：前进 → 拾取木材 → 前进 × 3 → 拾取木材……再跨第 2 座桥收齐木头。"
        ]
      };
    }

    if (idx === 1) {
      // 变体 1：双水渠双木桥大道（8×8，北岸松林朝南跨两道东西向水渠，登南侧蓝顶高台）
      const grid = [
        "_#g#S#g_",
        "~~~~s~~~",
        "#gssBs##",
        "~~~~s~~~",
        "#g#gBg#_",
        "ggsgBgg_",
        "#gggRgs_",
        "_##gsg#_"
      ];
      const woodSpots = [
        { x: 4, y: 2 },
        { x: 4, y: 4 },
        { x: 4, y: 5 }
      ];
      const start = { x: 4, y: 0 };
      const goalPad = { x: 4, y: 6 };
      const houseAt = { x: 3, y: 6 };
      const bridges = [
        { at: { x: 4, y: 1 }, axis: "z" },
        { at: { x: 4, y: 3 }, axis: "z" }
      ];
      const heights = {
        "3,5": 1, "4,5": 1, "5,5": 1,
        "3,6": 1, "4,6": 1, "5,6": 1,
        "3,7": 1, "4,7": 1, "5,7": 1
      };
      const zones = fillZones(grid, "plaza", {
        "1,0": "farm", "2,0": "farm", "3,0": "farm", "4,0": "farm", "5,0": "farm", "6,0": "farm",
        "4,1": "farm",
        "0,2": "fort", "1,2": "fort", "2,2": "fort",
        "0,4": "fort", "1,4": "fort", "2,4": "fort",
        "0,5": "fort", "1,5": "fort", "2,5": "fort",
        "0,6": "fort", "1,6": "fort", "2,6": "fort",
        "1,7": "fort", "2,7": "fort",
        "3,5": "workshop", "4,5": "workshop", "5,5": "workshop",
        "3,6": "workshop", "4,6": "workshop", "5,6": "workshop",
        "3,7": "workshop", "4,7": "workshop", "5,7": "workshop"
      });
      const props = [
        { kind: "plank-bridge", at: { x: 4, y: 1 }, axis: "z" },
        { kind: "plank-bridge", at: { x: 4, y: 3 }, axis: "z" },
        {
          kind: "delivery-house",
          at: houseAt,
          goalPad,
          requiredWood: 3,
          progressive: true,
          roofColor: "blue"
        },
        { kind: "crates", at: { x: 1, y: 0 } },
        { kind: "pines", at: { x: 3, y: 0 } },
        { kind: "pines", at: { x: 5, y: 0 } },
        { kind: "cannon", at: { x: 0, y: 2 } },
        { kind: "stall", at: { x: 6, y: 2 } },
        { kind: "house", at: { x: 7, y: 2 } },
        { kind: "cannon", at: { x: 0, y: 4 } },
        { kind: "target", at: { x: 2, y: 4 } },
        { kind: "crates", at: { x: 6, y: 4 } },
        { kind: "crates", at: { x: 5, y: 6 } },
        { kind: "pines", at: { x: 0, y: 6 } },
        { kind: "crates", at: { x: 1, y: 7 } },
        { kind: "crates", at: { x: 2, y: 7 } },
        { kind: "crates", at: { x: 6, y: 7 } }
      ];
      return {
        title: "双水渠双木桥大道",
        goal: "朝南依次走过两座跨渠木桥并拾取木材，最后上台阶停在高台蓝顶工地垫。",
        grid,
        start,
        startDir: "S",
        woodSpots,
        goalPad,
        houseAt,
        bridges,
        energy: 28,
        limit: 14,
        terrain: {
          version: "1.8",
          heights,
          stairs: [{ from: { x: 4, y: 4 }, to: { x: 4, y: 5 } }],
          portals: [],
          switches: [],
          gates: []
        },
        zones,
        props,
        worldLabels: [
          { at: start, text: "北林起点" },
          { at: { x: 4, y: 3 }, text: "南木桥" },
          { at: goalPad, text: "蓝顶工地" }
        ],
        refCommands: ["move", "move", "collect", "move", "move", "collect", "move", "collect", "move"],
        hints: [
          "过第 1 座木桥刚好是 2 步，过第 2 座木桥也是 2 步，每过桥就有一块木材。",
          "拿齐前两块木材后，走 1 步上台阶拿到第 3 块，再走 1 步停在终点垫。",
          "局部示例：前进 → 前进 → 拾取木材 → 前进 → 前进 → 拾取木材……再上高台收尾。"
        ]
      };
    }

    // 变体 2：两级石阶登顶工坊（8×8，南岸朝北跨木桥，连登 Height 0 -> 1 -> 2 两级石阶到达山顶）
    const grid = [
      "_#gsgg#_",
      "_ggRgg#_",
      "#ggBgsg_",
      "#gsssg#_",
      "#ssBss#_",
      "#ggBss##",
      "~~~s~~~~",
      "_#gSg##_"
    ];
    const woodSpots = [
      { x: 3, y: 5 },
      { x: 3, y: 4 },
      { x: 3, y: 2 }
    ];
    const start = { x: 3, y: 7 };
    const goalPad = { x: 3, y: 1 };
    const houseAt = { x: 2, y: 1 };
    const bridges = [{ at: { x: 3, y: 6 }, axis: "z" }];
    const heights = {
      "1,4": 1, "2,4": 1, "3,4": 1, "4,4": 1, "5,4": 1,
      "1,3": 1, "2,3": 1, "3,3": 1, "4,3": 1, "5,3": 1,
      "1,2": 2, "2,2": 2, "3,2": 2, "4,2": 2, "5,2": 2,
      "1,1": 2, "2,1": 2, "3,1": 2, "4,1": 2, "5,1": 2,
      "2,0": 2, "3,0": 2, "4,0": 2, "5,0": 2
    };
    const zones = assignZones(grid, (_x, y) => {
      if (y >= 6) return "farm";
      if (y === 5 || y === 4) return "plaza";
      if (y === 3) return "fort";
      return "workshop";
    });
    const props = [
      { kind: "plank-bridge", at: { x: 3, y: 6 }, axis: "z" },
      {
        kind: "delivery-house",
        at: houseAt,
        goalPad,
        requiredWood: 3,
        progressive: true,
        roofColor: "blue"
      },
      { kind: "pines", at: { x: 1, y: 7 } },
      { kind: "pines", at: { x: 5, y: 7 } },
      { kind: "crates", at: { x: 6, y: 7 } },
      { kind: "stall", at: { x: 0, y: 5 } },
      { kind: "house", at: { x: 6, y: 5 } },
      { kind: "crates", at: { x: 7, y: 5 } },
      { kind: "crates", at: { x: 0, y: 4 } },
      { kind: "crates", at: { x: 6, y: 4 } },
      { kind: "cannon", at: { x: 0, y: 3 } },
      { kind: "target", at: { x: 6, y: 3 } },
      { kind: "crates", at: { x: 1, y: 3 } },
      { kind: "crates", at: { x: 0, y: 2 } },
      { kind: "crates", at: { x: 4, y: 1 } },
      { kind: "pines", at: { x: 6, y: 1 } },
      { kind: "crates", at: { x: 1, y: 0 } },
      { kind: "pines", at: { x: 6, y: 0 } }
    ];
    return {
      title: "两级石阶登顶工坊",
      goal: "朝北跨过木桥后沿两级石阶登上山顶，收齐沿路 3 块木材停在山顶蓝顶工地。",
      grid,
      start,
      startDir: "N",
      woodSpots,
      goalPad,
      houseAt,
      bridges,
      energy: 28,
      limit: 14,
      terrain: {
        version: "1.8",
        heights,
        stairs: [
          { from: { x: 3, y: 5 }, to: { x: 3, y: 4 } },
          { from: { x: 3, y: 3 }, to: { x: 3, y: 2 } }
        ],
        portals: [],
        switches: [],
        gates: []
      },
      zones,
      props,
      worldLabels: [
        { at: start, text: "南岸起点" },
        { at: { x: 3, y: 6 }, text: "跨河木桥" },
        { at: goalPad, text: "山顶工地" }
      ],
      refCommands: ["move", "move", "collect", "move", "collect", "move", "move", "collect", "move"],
      hints: [
        "先过木桥走 2 步拿第 1 块木材，再走 1 步上第一级台阶拿第 2 块木材。",
        "第 2 块木材和山顶第 3 块木材之间隔了 2 步（含第二级台阶），拿完再走 1 步到终点。",
        "局部示例：前进 × 2 → 拾取木材 → 前进 → 拾取木材 → 前进 × 2 → 拾取木材 → 前进。"
      ]
    };
  }

  /**
   * Build deterministic guided and 3 challenge scenarios for v2.3 Lesson 1.
   */
  function scenario(phase, variant = 0) {
    return phase === "challenge" ? makeScenarioChallenge(variant) : makeScenarioGuided();
  }

  function draft(p) {
    const taskKey = `${p.phase}-${p.variant}`;
    p.townDrafts ||= {};
    if (!p.townDrafts[taskKey]) {
      p.townDrafts[taskKey] = {
        commands: [],
        selected: null,
        nextId: 1,
        undo: null
      };
    }
    const d = p.townDrafts[taskKey];
    d.commands = Array.isArray(d.commands)
      ? d.commands.filter((c) => ALLOWED.includes(c?.action)).slice(0, MAX_CARDS)
      : [];
    d.nextId = Math.max(Number(d.nextId) || 1, 1, ...d.commands.map((c) => Number(c.id) + 1));
    if (!d.commands.some((c) => c.id === d.selected)) d.selected = null;
    return d;
  }

  function programModel(d) {
    return {
      commands: (d?.commands || []).map((c) => ({ id: c.id, action: c.action }))
    };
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
      lessonMode: "v23-town-sequence",
      grid: s.grid.slice(),
      startOverride: copy(s.start),
      startDir: s.startDir,
      targetPositions: copy(s.woodSpots),
      required: s.woodSpots.length,
      energy: s.energy,
      terrain: copy(s.terrain),
      town: {
        version: VERSION_KEY,
        diorama: true,
        collectibleKind: "wood",
        zones: copy(s.zones)
      },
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
        capability: "ordered-wood-delivery",
        requiredWood: s.woodSpots.length,
        goalPad: copy(s.goalPad),
        woodSpots: copy(s.woodSpots),
        limit
      },
      faultDescriptor: null,
      townLessonMeta: {
        title: s.title,
        goalPad: copy(s.goalPad),
        houseAt: copy(s.houseAt),
        woodSpots: copy(s.woodSpots),
        bridges: copy(s.bridges || []),
        refCommands: copy(s.refCommands)
      },
      early: {
        v18: true,
        independent: p.phase === "challenge",
        repairing: false,
        key: `${revision}-${p.phase}-${p.variant}`,
        requiresUpload: false,
        title: s.title,
        goal: s.goal,
        rule: "程序从上到下顺序执行；每次前进走一格，站上木材格才能拾取，收齐后停在终点工地垫。",
        mainStarter: [],
        functionStarter: [],
        faulty: [],
        phaseLabels: ["运木建山坡小屋", "独立沙盘迁移"],
        targets: s.woodSpots.map((pt, i) => ({ ...pt, label: `木材 ${i + 1}` })),
        prediction: { options: [] },
        hints: s.hints.slice()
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
    const commands = d?.commands || [];
    const limit = Number.isInteger(m?.limit) && m.limit > 0 ? m.limit : 12;

    if (!preview && !commands.length) {
      throw new Error("先点击左侧指令卡加入程序，再运行。");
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
      apiCallLimit: 120,
      allowedFunctions: new Set(["move", "collect"]),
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
      ticks: s.ticks,
      collectedKeys: Array.isArray(s.collectedKeys) ? s.collectedKeys.slice() : []
    };
  }

  function assess(m, d, execution, assisted = false) {
    const rawEvents = execution?.events || [];
    const events = rawEvents.map((event) => ({ ...event, state: compactState(event.state) }));
    const goalPad = m.townLessonMeta?.goalPad || m.semanticConstraints?.goalPad;
    const required = Number(m.required || 3);
    const final = execution?.finalState || {};
    const finalCollectedKeys = Array.isArray(final.collectedKeys) ? final.collectedKeys : [];
    const collectedCount = finalCollectedKeys.length;
    const atGoal = Boolean(
      goalPad
      && Number.isFinite(Number(final.x))
      && Number.isFinite(Number(final.y))
      && Number(final.x) === Number(goalPad.x)
      && Number(final.y) === Number(goalPad.y)
    );

    const worldSuccess = !execution?.error && collectedCount >= required && atGoal;

    const firstGoalIdx = goalPad
      ? events.findIndex(
          (e) => e.type === "move"
            && Number(e.state?.x) === Number(goalPad.x)
            && Number(e.state?.y) === Number(goalPad.y)
        )
      : -1;
    const collectEvents = events.filter((e) => e.type === "collect" && !e.failure);
    const orderedCollects = collectEvents.length === required
      && collectEvents.every(
        (evt, idx) => (evt.state?.collectedKeys?.length || 0) === idx + 1
          && (firstGoalIdx < 0 || events.indexOf(evt) < firstGoalIdx)
      );
    const noStepPastGoal = firstGoalIdx >= 0
      && events.slice(firstGoalIdx + 1).every((evt) => evt.type !== "move");

    const conceptSuccess = Boolean(
      collectedCount === required
      && orderedCollects
      && firstGoalIdx >= 0
      && noStepPastGoal
    );

    const failEvent = [...events].reverse().find((e) => e.failure || e.failureKind);
    const errorCode = failEvent?.failureKind || failEvent?.failure || "";

    let failure = execution?.error || "";
    if (!failure && collectedCount < required) {
      failure = `还差 ${required - collectedCount} 块木材没有拾取！站到木材上记得放「拾取木材 collect()」。`;
    } else if (!failure && !atGoal) {
      failure = firstGoalIdx >= 0
        ? "3 块木材都收齐了，但后面多放了前进卡片，Nova 走过了终点工地垫。"
        : "3 块木材都收齐了，但还没走到终点工地垫，蓝顶小屋还差最后一步完工。";
    } else if (!failure && !conceptSuccess) {
      failure = "请按路线顺序拾齐全部木材，再停在终点工地垫上。";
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
      collectedCount,
      requiredWood: required,
      atGoal,
      visitedGoal: firstGoalIdx >= 0,
      movesCount: events.filter((e) => e.type === "move").length,
      source: execution?.source || "",
      events: copy(events),
      programModel: model,
      programVersion: E().canonical(model),
      ruleVersion: E().canonical({
        capability: "ordered-wood-delivery",
        requiredWood: required
      }),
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
      : (Number.isInteger(m?.limit) && m.limit > 0 ? m.limit : 12);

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
        d.commands = copy(d.undo.commands);
        d.selected = d.undo.selected;
        d.nextId = d.undo.nextId;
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
    if (action === "add" && ALLOWED.includes(value)) {
      const index = d.commands.findIndex((c) => c.id === d.selected);
      if (index < 0 && d.commands.length >= limit) {
        return { reset: false, notice: `最多放 ${limit} 张指令卡。` };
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
    return { reset: false, notice: "" };
  }

  function feedback(m, p, attempt) {
    if (!attempt) {
      return "用「前进」和「拾取木材」按顺序排好路线，收齐 3 块木材停到终点垫。";
    }
    if (!attempt.success) {
      if (attempt.errorCode === "empty-collect") {
        return "脚下没有木材时执行了拾取木材！先数清要前进几格，站到木材上再 collect()。";
      }
      if (attempt.errorCode === "duplicate-collect") {
        return "同一块木材只能拾取一次，请把多余的拾取木材卡片删掉。";
      }
      if (attempt.errorCode === "side-edge" || attempt.errorCode === "terrain" || attempt.errorCode === "wall") {
        return attempt.failure || "Nova 走出了可通行路线或遇到阻挡，检查每段的前进格数。";
      }
      return attempt.failure || "再对照俯视图和木材格数，调整前进与拾取木材的顺序。";
    }
    if (p.mastered) {
      return "本课已掌握！你已经在不同方向与间距的沙盘中独立运木建成蓝顶小屋。";
    }
    if (m.early.independent) {
      return attempt.assisted || p.assisted
        ? "借助参考程序或强提示完成了本图，点「换一个等价版本」独立完成即可掌握。"
        : "迁移完成！再试一张等价版本可继续巩固。";
    }
    return attempt.assisted
      ? "你借助参考程序建好了蓝顶小屋！点下方「下一步：独立沙盘迁移」独立完成即可掌握。"
      : "3 块木材收齐，蓝顶小屋冒烟完工啦！点下方「下一步：独立沙盘迁移」挑战新方向路线。";
  }

  function reference(m, p) {
    const d = draft(p);
    const meta = m.townLessonMeta || scenario(p.phase, p.variant);
    d.commands = (meta.refCommands || []).map((action, index) => ({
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
    render: (m, p, context) => root.CodeQuestTownV23Lesson01UI.render(m, p, context),
    builder: (m, p, context) => root.CodeQuestTownV23Lesson01UI.builder(m, p, context),
    edit,
    feedback,
    reference
  };

  root.CodeQuestTownV23Lesson01 = {
    revision,
    ALLOWED,
    ACTIONS,
    scenario,
    describeProgram,
    ...adapter
  };

  root.CodeQuestStructuredLessons.registerVariant(VERSION_KEY, LESSON_NO, adapter);
})(typeof globalThis !== "undefined" ? globalThis : window);
