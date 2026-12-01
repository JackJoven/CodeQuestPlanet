// 归属工单：02 · v2.3 第 9 课（领木建河畔街区 · 函数与蓝图课程适配器）
(function (root) {
  "use strict";

  const LESSON_NO = 9;
  const revision = "2.3-09.1";
  const FUNCTION_NAME = "build_house";
  const FUNCTION_LIMIT = 6;
  const REQUIRED_PARTS = ["wall", "roof", "door"];
  const MAIN_ALLOWED = ["move", "left", "right", "supply", "wall", "roof", "door", "call"];
  const FUNCTION_ALLOWED = ["wall", "roof", "door", "move", "left", "right"];

  const ACTIONS = {
    move: { label: "前进", code: "move()", kind: "move" },
    left: { label: "左转", code: "turn_left()", kind: "turn" },
    right: { label: "右转", code: "turn_right()", kind: "turn" },
    supply: { label: "领木材", code: "activate_supply()", kind: "supply" },
    wall: { label: "盖墙", code: 'build("wall")', kind: "build" },
    roof: { label: "盖屋顶", code: 'build("roof")', kind: "build" },
    door: { label: "装门", code: 'build("door")', kind: "build" },
    call: { label: "调用蓝图", code: `${FUNCTION_NAME}()`, kind: "logic" }
  };

  const THEME_NAMES = {
    bakery: "面包房",
    stall: "集市摊",
    cottage: "蓝顶屋"
  };

  const DIRECTION_VECTORS = {
    N: { x: 0, y: -1 },
    E: { x: 1, y: 0 },
    S: { x: 0, y: 1 },
    W: { x: -1, y: 0 }
  };

  const E = () => root.CodeQuestEvidence;
  const copy = (value) => E().clone(value);

  function makeSites(specs) {
    return specs.map((spec) => ({
      id: spec.id,
      at: { x: spec.x, y: spec.y },
      kind: "house",
      theme: spec.theme,
      parts: []
    }));
  }

  function makeZones(grid, resolver) {
    const zones = {};
    grid.forEach((row, y) => {
      [...row].forEach((tile, x) => {
        if (tile === "_" || tile === " " || tile === "~") return;
        const zone = resolver(x, y, tile);
        if (zone) zones[`${x},${y}`] = zone;
      });
    });
    return zones;
  }

  function siteLabels(sites, supplyAt) {
    return [
      { at: { x: supplyAt.x, y: supplyAt.y }, text: "领木材" },
      ...sites.map((site, idx) => ({
        at: { x: site.at.x, y: site.at.y },
        text: `${idx + 1}号${THEME_NAMES[site.theme] || "工地"}`
      }))
    ];
  }

  /**
   * Build deterministic guided and challenge diorama scenarios for v2.3 Lesson 9.
   */
  function scenario(phase, variant = 0) {
    if (phase === "challenge") {
      const idx = (((Number(variant) || 0) % 3) + 3) % 3;
      if (idx === 0) {
        // 变体 0：双桥河港街区（8×7，东西向与南北向双木桥 + Height=1 农场高台）
        const grid = [
          "##~###g_",
          "#g~ggg#_",
          "#sssssg#",
          "#S~~~s~~",
          "#g~ggssg",
          "#g~##ggg",
          "_#~###__"
        ];
        const sites = makeSites([
          { id: "H1", x: 3, y: 1, theme: "bakery" },
          { id: "H2", x: 5, y: 5, theme: "stall" },
          { id: "H3", x: 7, y: 4, theme: "cottage" }
        ]);
        const supplyAt = { x: 1, y: 2 };
        const bridges = [
          { at: { x: 2, y: 2 }, axis: "x" },
          { at: { x: 5, y: 3 }, axis: "z" }
        ];
        const props = [
          ...bridges.map((b) => ({ kind: "plank-bridge", at: b.at, axis: b.axis })),
          { kind: "pines", at: { x: 0, y: 0 } },
          { kind: "house-blue", at: { x: 1, y: 0 } },
          { kind: "crates", at: { x: 0, y: 1 } },
          { kind: "crates", at: { x: 0, y: 2 } },
          { kind: "pines", at: { x: 0, y: 4 } },
          { kind: "crates", at: { x: 0, y: 5 } },
          { kind: "pines", at: { x: 1, y: 6 } },
          { kind: "house", at: { x: 3, y: 0 } },
          { kind: "pines", at: { x: 4, y: 0 } },
          { kind: "crates", at: { x: 5, y: 0 } },
          { kind: "pines", at: { x: 6, y: 1 } },
          { kind: "crates", at: { x: 7, y: 2 } },
          { kind: "cannon", at: { x: 3, y: 5 } },
          { kind: "crates", at: { x: 4, y: 5 } },
          { kind: "pines", at: { x: 3, y: 6 } },
          { kind: "crates", at: { x: 4, y: 6 } },
          { kind: "crates", at: { x: 5, y: 6 } },
          { kind: "field", at: { x: 7, y: 5 } }
        ];
        const zones = makeZones(grid, (x, y) => {
          if (x <= 1) return "workshop";
          if (x >= 6 && y >= 4) return "farm";
          if (y >= 4 && x <= 5 && !(x === 5 && y === 4)) return "fort";
          return "plaza";
        });
        return {
          title: "双桥河港街区",
          goal: "河港被两条水道分成三片街区。先在工坊领木材，再跨过两座木桥并登上高台，用『蓝图』build_house() 盖好 3 座建筑。",
          grid,
          start: { x: 1, y: 3 },
          startDir: "N",
          energy: 40,
          limit: 19,
          terrain: {
            version: "1.8",
            heights: { "6,4": 1, "7,4": 1, "6,5": 1, "7,5": 1 },
            stairs: [{ from: { x: 5, y: 4 }, to: { x: 6, y: 4 } }],
            portals: [],
            switches: [],
            gates: [],
            supplies: [{ id: "SUP_WOOD", at: supplyAt, amount: 12 }]
          },
          town: {
            version: "2.3",
            diorama: true,
            requireSupplyId: "SUP_WOOD",
            zones,
            sites
          },
          bridges,
          props,
          worldLabels: siteLabels(sites, supplyAt),
          refMain: [
            "move", "supply", "right", "move", "move", "left", "call",
            "right", "move", "move", "right", "move", "move", "call",
            "left", "move", "call"
          ],
          refFn: ["wall", "roof", "door"]
        };
      }

      if (idx === 1) {
        // 变体 1：南北四店庭院（9×7，过木桥后在高低两层南北交错 4 块工地）
        const grid = [
          "###~####_",
          "#g#~ggggg",
          "#g#~gsggg",
          "#Sssssssg",
          "#g#~ggggg",
          "#g#~ggggg",
          "_##~###__"
        ];
        const sites = makeSites([
          { id: "H1", x: 4, y: 2, theme: "bakery" },
          { id: "H2", x: 5, y: 4, theme: "stall" },
          { id: "H3", x: 6, y: 2, theme: "cottage" },
          { id: "H4", x: 7, y: 4, theme: "bakery" }
        ]);
        const supplyAt = { x: 2, y: 3 };
        const bridges = [{ at: { x: 3, y: 3 }, axis: "x" }];
        const props = [
          { kind: "plank-bridge", at: { x: 3, y: 3 }, axis: "x" },
          { kind: "pines", at: { x: 0, y: 0 } },
          { kind: "house-blue", at: { x: 1, y: 0 } },
          { kind: "crates", at: { x: 2, y: 0 } },
          { kind: "crates", at: { x: 0, y: 1 } },
          { kind: "pines", at: { x: 2, y: 1 } },
          { kind: "crates", at: { x: 0, y: 3 } },
          { kind: "pines", at: { x: 0, y: 5 } },
          { kind: "crates", at: { x: 1, y: 6 } },
          { kind: "pines", at: { x: 2, y: 6 } },
          { kind: "house", at: { x: 4, y: 0 } },
          { kind: "pines", at: { x: 5, y: 0 } },
          { kind: "pines", at: { x: 6, y: 0 } },
          { kind: "crates", at: { x: 7, y: 0 } },
          { kind: "windmill", at: { x: 8, y: 1 } },
          { kind: "field", at: { x: 8, y: 2 } },
          { kind: "target", at: { x: 4, y: 5 } },
          { kind: "cannon", at: { x: 4, y: 6 } },
          { kind: "crates", at: { x: 5, y: 6 } },
          { kind: "pines", at: { x: 6, y: 6 } }
        ];
        const zones = makeZones(grid, (x, y) => {
          if (x <= 2) return "workshop";
          if (y >= 5 && x >= 4) return "fort";
          if (x >= 6 && y >= 1 && y <= 4) return "farm";
          return "plaza";
        });
        return {
          title: "南北四店庭院",
          goal: "庭院大道南北两侧共有 4 块工地（东侧两块在 1 层高台）。先领木材再过木桥，在 4 块工地分别调用『蓝图』build_house()。",
          grid,
          start: { x: 1, y: 3 },
          startDir: "E",
          energy: 50,
          limit: 20,
          terrain: {
            version: "1.8",
            heights: {
              "6,1": 1, "7,1": 1, "8,1": 1,
              "6,2": 1, "7,2": 1, "8,2": 1,
              "6,3": 1, "7,3": 1, "8,3": 1,
              "6,4": 1, "7,4": 1, "8,4": 1
            },
            stairs: [{ from: { x: 5, y: 3 }, to: { x: 6, y: 3 } }],
            portals: [],
            switches: [],
            gates: [],
            supplies: [{ id: "SUP_WOOD", at: supplyAt, amount: 12 }]
          },
          town: {
            version: "2.3",
            diorama: true,
            requireSupplyId: "SUP_WOOD",
            zones,
            sites
          },
          bridges,
          props,
          worldLabels: siteLabels(sites, supplyAt),
          refMain: [
            "move", "supply", "move", "move",
            "left", "call",
            "right", "move", "right", "call",
            "left", "move", "left", "call",
            "right", "move", "right", "call"
          ],
          refFn: ["wall", "roof", "door"]
        };
      }

      // 变体 2：双台阶山坡街区（8×7，过桥后连登 1 层与 2 层双台阶山坡）
      const grid = [
        "_##gggg_",
        "_##gsggg",
        "###ssgg#",
        "~~~s~~~~",
        "#g#sg#g#",
        "#Sssggg#",
        "_###g##_"
      ];
      const sites = makeSites([
        { id: "H1", x: 4, y: 4, theme: "stall" },
        { id: "H2", x: 5, y: 2, theme: "bakery" },
        { id: "H3", x: 3, y: 1, theme: "cottage" }
      ]);
      const supplyAt = { x: 2, y: 5 };
      const bridges = [{ at: { x: 3, y: 3 }, axis: "z" }];
      const props = [
        { kind: "plank-bridge", at: { x: 3, y: 3 }, axis: "z" },
        { kind: "crates", at: { x: 0, y: 4 } },
        { kind: "pines", at: { x: 2, y: 4 } },
        { kind: "house-blue", at: { x: 0, y: 5 } },
        { kind: "crates", at: { x: 1, y: 6 } },
        { kind: "pines", at: { x: 2, y: 6 } },
        { kind: "crates", at: { x: 7, y: 4 } },
        { kind: "target", at: { x: 6, y: 4 } },
        { kind: "cannon", at: { x: 7, y: 5 } },
        { kind: "pines", at: { x: 3, y: 6 } },
        { kind: "pines", at: { x: 5, y: 6 } },
        { kind: "crates", at: { x: 6, y: 6 } },
        { kind: "crates", at: { x: 0, y: 2 } },
        { kind: "house", at: { x: 1, y: 2 } },
        { kind: "pines", at: { x: 2, y: 2 } },
        { kind: "pines", at: { x: 1, y: 1 } },
        { kind: "crates", at: { x: 2, y: 1 } },
        { kind: "pines", at: { x: 1, y: 0 } },
        { kind: "crates", at: { x: 2, y: 0 } },
        { kind: "pines", at: { x: 7, y: 2 } },
        { kind: "windmill", at: { x: 6, y: 1 } },
        { kind: "field", at: { x: 5, y: 1 } },
        { kind: "pines", at: { x: 7, y: 1 } }
      ];
      const zones = makeZones(grid, (x, y) => {
        if (y >= 4 && x <= 2) return "workshop";
        if (y >= 4 && x >= 5) return "fort";
        if (y <= 1 && x >= 3) return "farm";
        return "plaza";
      });
      return {
        title: "双台阶山坡街区",
        goal: "河岸南北连着两级高台：桥北先上 1 层平台、再登 2 层山顶。先领木材再过桥登梯，用『蓝图』build_house() 建成 3 座建筑。",
        grid,
        start: { x: 1, y: 5 },
        startDir: "E",
        energy: 45,
        limit: 19,
        terrain: {
          version: "1.8",
          heights: {
            "4,2": 1, "5,2": 1, "6,2": 1,
            "3,0": 2, "4,0": 2, "5,0": 2, "6,0": 2,
            "3,1": 2, "4,1": 2, "5,1": 2, "6,1": 2, "7,1": 2
          },
          stairs: [
            { from: { x: 3, y: 2 }, to: { x: 4, y: 2 } },
            { from: { x: 4, y: 2 }, to: { x: 4, y: 1 } }
          ],
          portals: [],
          switches: [],
          gates: [],
          supplies: [{ id: "SUP_WOOD", at: supplyAt, amount: 12 }]
        },
        town: {
          version: "2.3",
          diorama: true,
          requireSupplyId: "SUP_WOOD",
          zones,
          sites
        },
        bridges,
        props,
        worldLabels: siteLabels(sites, supplyAt),
        refMain: [
          "move", "supply", "move", "left", "move", "right", "call",
          "left", "move", "move", "right", "move", "call",
          "left", "move", "left", "call"
        ],
        refFn: ["wall", "roof", "door"]
      };
    }

    // 构造阶段（guided）：8×7 四色河畔新街区
    const grid = [
      "###~###_",
      "#g#~gggg",
      "#g#~gsgg",
      "#ssssssg",
      "#g#~ggsg",
      "#S#~gggg",
      "_##~g##_"
    ];
    const sites = makeSites([
      { id: "H1", x: 4, y: 2, theme: "bakery" },
      { id: "H2", x: 5, y: 4, theme: "stall" },
      { id: "H3", x: 7, y: 3, theme: "cottage" }
    ]);
    const supplyAt = { x: 1, y: 3 };
    const bridges = [{ at: { x: 3, y: 3 }, axis: "x" }];
    const props = [
      { kind: "plank-bridge", at: { x: 3, y: 3 }, axis: "x" },
      { kind: "pines", at: { x: 0, y: 0 } },
      { kind: "house-blue", at: { x: 1, y: 0 } },
      { kind: "crates", at: { x: 2, y: 0 } },
      { kind: "crates", at: { x: 0, y: 1 } },
      { kind: "pines", at: { x: 2, y: 1 } },
      { kind: "crates", at: { x: 0, y: 3 } },
      { kind: "pines", at: { x: 0, y: 5 } },
      { kind: "crates", at: { x: 1, y: 6 } },
      { kind: "pines", at: { x: 2, y: 6 } },
      { kind: "house", at: { x: 4, y: 0 } },
      { kind: "pines", at: { x: 5, y: 0 } },
      { kind: "pines", at: { x: 6, y: 0 } },
      { kind: "field", at: { x: 7, y: 1 } },
      { kind: "target", at: { x: 7, y: 5 } },
      { kind: "crates", at: { x: 5, y: 6 } },
      { kind: "cannon", at: { x: 6, y: 6 } }
    ];
    const zones = makeZones(grid, (x, y) => {
      if (x <= 2) return "workshop";
      if (x >= 6 && y <= 3) return "farm";
      if (y >= 5 || (x >= 6 && y === 4)) return "fort";
      return "plaza";
    });
    return {
      title: "领木建河畔街区",
      goal: "西侧工坊放着木材，河东有面包房、集市摊和山坡民居 3 块工地。先去领木材，在『蓝图』写好盖房步骤，再跨木桥、上台阶依次调用 build_house()。",
      grid,
      start: { x: 1, y: 5 },
      startDir: "N",
      energy: 40,
      limit: 18,
      terrain: {
        version: "1.8",
        heights: {
          "6,1": 1, "7,1": 1,
          "6,2": 1, "7,2": 1,
          "6,3": 1, "7,3": 1
        },
        stairs: [{ from: { x: 5, y: 3 }, to: { x: 6, y: 3 } }],
        portals: [],
        switches: [],
        gates: [],
        supplies: [{ id: "SUP_WOOD", at: supplyAt, amount: 12 }]
      },
      town: {
        version: "2.3",
        diorama: true,
        requireSupplyId: "SUP_WOOD",
        zones,
        sites
      },
      bridges,
      props,
      worldLabels: siteLabels(sites, supplyAt),
      refMain: [
        "move", "move", "supply", "right",
        "move", "move", "move",
        "left", "call",
        "right", "move", "right", "call",
        "left", "move", "call"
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
      lessonMode: "v23-town-functions",
      grid: s.grid,
      startOverride: s.start,
      startDir: s.startDir,
      targetPositions: [],
      required: 0,
      energy: s.energy,
      terrain: s.terrain,
      town: s.town,
      worldProps: copy(s.props || []),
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
        requireSupplyId: s.town.requireSupplyId,
        limit,
        functionLimit: FUNCTION_LIMIT
      },
      faultDescriptor: null,
      townLessonMeta: {
        title: s.title,
        bridges: copy(s.bridges || []),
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
        rule: "先站上工坊木材台执行 activate_supply() 领木材，再跨木桥、走台阶，站在工地前一格按 墙 → 屋顶 → 门 顺序调用『蓝图』build_house()。",
        mainStarter: [],
        functionStarter: [],
        faulty: [],
        phaseLabels: ["领木建河畔街区", "独立沙盘迁移"],
        targets: [],
        prediction: { options: [] },
        hints: [
          "施工前必须先走到木材补给台执行 activate_supply() 领木材；空手直接施工会在工地失败报错。",
          "在『蓝图』页签把盖墙 build(\"wall\") → 盖屋顶 build(\"roof\") → 装门 build(\"door\") 放进 build_house()；主程序卡片上限设得很紧，不用函数放不下全部动作。",
          "参考步骤：主程序先走到木料台点「领木材」，再过木桥；每块工地前转向面向它点「调用蓝图 build_house()」，遇到高台记得沿台阶格走上去。"
        ]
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
    const fnCommands = d.functionCommands || [];
    const limit = Number.isInteger(m?.limit) && m.limit > 0 ? m.limit : 18;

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
      allowedFunctions: new Set(["move", "turn_left", "turn_right", "build", "activate_supply"]),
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
      suppliesUsed: Array.isArray(s.suppliesUsed) ? s.suppliesUsed.slice() : [],
      town: s.town ? {
        sites: (s.town.sites || []).map((site) => ({
          id: site.id,
          at: site.at ? { x: site.at.x, y: site.at.y } : null,
          theme: site.theme || undefined,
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
    const requiredSupplyId = m.town?.requireSupplyId || "";
    const supplyCollected = !requiredSupplyId || (
      Array.isArray(execution.finalState?.suppliesUsed)
      && execution.finalState.suppliesUsed.includes(requiredSupplyId)
    );

    const worldSuccess = !execution.error
      && supplyCollected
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
    const requiredSitesViaBlueprint = Math.max(2, sites.length);
    const conceptSuccess = validCalls.length >= requiredSitesViaBlueprint
      && completedSiteIds.size >= requiredSitesViaBlueprint;

    const failEvent = [...events].reverse().find((e) => e.failure);
    const errorCode = failEvent?.failure || "";

    let failure = execution.error || "";
    if (!failure && !supplyCollected) {
      failure = "还没有在木材补给台执行 activate_supply() 领取木材。";
    } else if (!failure && !worldSuccess) {
      failure = "还有工地没有按 墙 → 屋顶 → 门 的顺序盖完建筑。";
    } else if (!failure && !conceptSuccess) {
      if (validCalls.length === 0) {
        failure = "建筑都盖好了，但还没有通过 build_house() 蓝图跨工地盖房。请把盖房三步放进「蓝图」并在每块工地前调用它。";
      } else {
        const missingSites = sites.filter((s) => !completedSiteIds.has(s.id)).map((s) => s.id);
        failure = missingSites.length
          ? `并非所有工地都用 build_house() 蓝图建成（未通过蓝图完工：${missingSites.join("、")}），请在每块工地前调用 build_house()。`
          : "请在全部不同工地调用 build_house() 盖好建筑。";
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
      errorCode,
      supplyCollected: Boolean(supplyCollected),
      calls,
      completedSites: [...completedSiteIds],
      totalSites: sites.length,
      builtSites: finalSites.filter(isSiteComplete).map((s) => s.id),
      source: execution.source,
      events: copy(events),
      programModel: programModel(d),
      programVersion: E().canonical(programModel(d)),
      ruleVersion: E().canonical({
        capability: "function-blueprint",
        functionName: FUNCTION_NAME,
        requireSupplyId: requiredSupplyId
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
      : (Number.isInteger(m?.limit) && m.limit > 0 ? m.limit : 18);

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
      return "先在『蓝图』页签写好 build_house()，再回『主程序』让 Nova 先领木材、过木桥走到工地前调用它。";
    }
    if (!attempt.success) {
      if (attempt.errorCode === "no-wood" || /activate_supply/.test(attempt.failure || "")) {
        return "还没有领木材！先走到木材补给台执行 activate_supply() 领好木材，再跨桥去工地调用 build_house()。";
      }
      if (attempt.errorCode === "order" || /墙支撑|屋顶/.test(attempt.failure || "")) {
        return "蓝图里的盖房顺序不对：必须先盖墙 build(\"wall\")，再盖屋顶 build(\"roof\")，最后装门 build(\"door\")。";
      }
      if (attempt.errorCode === "no-site" || /前方没有工地/.test(attempt.failure || "")) {
        return "调用蓝图时 Nova 面前没有工地，请先走到工地前一格并转向面向它。";
      }
      return attempt.failure || "请检查木材领取、蓝图步骤与 Nova 在调用前的站位和朝向。";
    }
    if (p.mastered) {
      return "本课已掌握！你已在不同四色沙盘街区独立完成领木材、跨桥登台并用 build_house() 蓝图建起全部街区建筑。";
    }
    if (m.early.independent) {
      return attempt.assisted || p.assisted
        ? "借助参考程序或强提示完成了本图，点「换一个等价版本」独立完成即可掌握。"
        : "迁移完成！再试一张等价版本可继续巩固。";
    }
    return attempt.assisted
      ? "你借助参考程序盖好了 3 座街区建筑！点下方「下一步：独立沙盘迁移」独立完成即可掌握。"
      : "河畔街区 3 座特色建筑都用蓝图盖好了！点下方「下一步：独立沙盘迁移」挑战新沙盘布局。";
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
    render: (m, p, context) => root.CodeQuestTownV23Lesson09UI.render(m, p, context),
    builder: (m, p, context) => root.CodeQuestTownV23Lesson09UI.builder(m, p, context),
    edit,
    feedback,
    reference
  };

  root.CodeQuestTownV23Lesson09 = {
    revision,
    FUNCTION_NAME,
    FUNCTION_LIMIT,
    ACTIONS,
    THEME_NAMES,
    MAIN_ALLOWED,
    FUNCTION_ALLOWED,
    scenario,
    describeProgram,
    ...adapter
  };

  root.CodeQuestStructuredLessons.registerVariant("2.3", LESSON_NO, adapter);
})(typeof globalThis !== "undefined" ? globalThis : window);
