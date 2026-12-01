// 归属工单：16 · v2.3 第 10 课（转向圆盘商街建造 · 函数调用约定课程适配器）
// 注册为 ?ver=2.3 变体，保持默认第 10 课路由完全不变。
(function (root) {
  "use strict";

  const LESSON_NO = 10;
  const revision = "2.3-10.1";
  const FUNCTION_NAME = "build_house";
  const FUNCTION_LIMIT = 12;
  const SUPPLY_ID = "S1";
  const REQUIRED_PARTS = ["wall", "roof", "door"];
  const MAIN_ALLOWED = ["move", "supply", "call"];
  const FUNCTION_ALLOWED = ["move", "left", "right", "wall", "roof", "door"];
  const REF_FN = ["left", "move", "left", "wall", "roof", "door", "left", "left", "move", "left"];

  const ACTIONS = {
    move: { label: "前进", code: "move()", kind: "move" },
    left: { label: "左转", code: "turn_left()", kind: "turn" },
    right: { label: "右转", code: "turn_right()", kind: "turn" },
    supply: { label: "领木材", code: "activate_supply()", kind: "supply" },
    wall: { label: "盖墙", code: 'build("wall")', kind: "build" },
    roof: { label: "盖屋顶", code: 'build("roof")', kind: "build" },
    door: { label: "装门", code: 'build("door")', kind: "build" },
    call: { label: "调用函数", code: `${FUNCTION_NAME}()`, kind: "logic" }
  };

  const THEME_NAMES = {
    bakery: "面包房",
    stall: "集市摊",
    cottage: "蓝顶屋"
  };

  const DIR_LABELS = {
    N: "北",
    E: "东",
    S: "南",
    W: "西"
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

  function makeJunctions(sites) {
    return sites.map((site) => ({
      siteId: site.id,
      at: { x: site.at.x, y: site.at.y + 2 },
      rotatorAt: { x: site.at.x, y: site.at.y + 1 },
      siteAt: { x: site.at.x, y: site.at.y },
      entryDir: "E"
    }));
  }

  /**
   * Build deterministic guided and challenge diorama scenarios for v2.3 Lesson 10.
   */
  function scenario(phase, variant = 0) {
    if (phase === "challenge") {
      const idx = (((Number(variant) || 0) % 3) + 3) % 3;
      if (idx === 0) {
        // 迁移变体 0：高台转盘三连商街（11×8，不等距路口 + 0->1 台阶登高）
        const grid = [
          "_##~######_",
          "#g#~#g#ggg_",
          "#g#~g#g#gg#",
          "#g#~s#s#gs#",
          "#Sssssssss#",
          "#g#~~~~ggg#",
          "#g#~###ggg#",
          "_##~######_"
        ];
        const sites = makeSites([
          { id: "H1", x: 4, y: 2, theme: "bakery" },
          { id: "H2", x: 6, y: 2, theme: "stall" },
          { id: "H3", x: 9, y: 2, theme: "cottage" }
        ]);
        const supplyAt = { x: 2, y: 4 };
        const bridges = [{ at: { x: 3, y: 4 }, axis: "x" }];
        const rotators = sites.map((s) => ({ at: { x: s.at.x, y: s.at.y + 1 } }));
        const props = [
          ...bridges.map((b) => ({ kind: "plank-bridge", at: b.at, axis: b.axis })),
          { kind: "blacksmith", at: { x: 1, y: 2 }, facing: "S" },
          { kind: "pines", at: { x: 1, y: 0 } },
          { kind: "crates", at: { x: 0, y: 2 } },
          { kind: "crates", at: { x: 0, y: 5 } },
          { kind: "pines", at: { x: 1, y: 6 } },
          { kind: "pines", at: { x: 4, y: 0 } },
          { kind: "house", at: { x: 5, y: 1 }, facing: "S" },
          { kind: "pines", at: { x: 6, y: 0 } },
          { kind: "windmill", at: { x: 8, y: 1 }, facing: "S" },
          { kind: "field", at: { x: 8, y: 2 } },
          { kind: "cannon", at: { x: 8, y: 6 }, facing: "W" },
          { kind: "target", at: { x: 7, y: 5 }, facing: "W" },
          { kind: "crates", at: { x: 9, y: 6 } }
        ];
        const zones = makeZones(grid, (x, y) => {
          if (x <= 2) return "workshop";
          if (x >= 7 && y >= 5) return "fort";
          if (x >= 8 && y <= 4) return "farm";
          return "plaza";
        });
        return {
          title: "高台转盘三连商街",
          goal: "主街东段通过台阶升到 1 层农场高台，沿途共有 3 座主题工地。先到工坊领木材再过木桥，保持同一个满足路口朝东约定的 build_house() 建成 3 座建筑。",
          grid,
          start: { x: 1, y: 4 },
          startDir: "E",
          energy: 64,
          limit: 14,
          terrain: {
            version: "1.8",
            heights: {
              "8,1": 1, "9,1": 1,
              "8,2": 1, "9,2": 1,
              "8,3": 1, "9,3": 1,
              "8,4": 1, "9,4": 1
            },
            stairs: [{ from: { x: 7, y: 4 }, to: { x: 8, y: 4 } }],
            rotators,
            portals: [],
            switches: [],
            gates: [],
            supplies: [{ id: SUPPLY_ID, at: supplyAt, amount: 12 }]
          },
          town: {
            version: "2.3",
            diorama: true,
            requireSupplyId: SUPPLY_ID,
            zones,
            sites
          },
          bridges,
          junctions: makeJunctions(sites),
          blacksmithAt: { x: 1, y: 2 },
          props,
          worldLabels: siteLabels(sites, supplyAt),
          refMain: [
            "move", "supply", "move",
            "move", "call",
            "move", "move", "call",
            "move", "move", "move", "call"
          ],
          refFn: REF_FN.slice()
        };
      }

      if (idx === 1) {
        // 迁移变体 1：双阶山顶商街（11×8，y=5 主街 + 0->1->2 两级台阶攀登）
        const grid = [
          "_##~######_",
          "##g~#ggggg_",
          "#g#~#ggggg_",
          "#g#~#ggggg_",
          "#g#~#sgsgs_",
          "#Sssssssss#",
          "#g#~~~gggg_",
          "_##~######_"
        ];
        const sites = makeSites([
          { id: "H1", x: 5, y: 3, theme: "stall" },
          { id: "H2", x: 7, y: 3, theme: "cottage" },
          { id: "H3", x: 9, y: 3, theme: "bakery" }
        ]);
        const supplyAt = { x: 2, y: 5 };
        const bridges = [{ at: { x: 3, y: 5 }, axis: "x" }];
        const rotators = sites.map((s) => ({ at: { x: s.at.x, y: s.at.y + 1 } }));
        const props = [
          ...bridges.map((b) => ({ kind: "plank-bridge", at: b.at, axis: b.axis })),
          { kind: "blacksmith", at: { x: 1, y: 3 }, facing: "S" },
          { kind: "pines", at: { x: 1, y: 1 } },
          { kind: "crates", at: { x: 0, y: 3 } },
          { kind: "crates", at: { x: 0, y: 5 } },
          { kind: "pines", at: { x: 1, y: 6 } },
          { kind: "field", at: { x: 6, y: 3 } },
          { kind: "pines", at: { x: 6, y: 4 } },
          { kind: "pines", at: { x: 8, y: 3 } },
          { kind: "crates", at: { x: 8, y: 4 } },
          { kind: "windmill", at: { x: 9, y: 1 }, facing: "S" },
          { kind: "cannon", at: { x: 8, y: 6 }, facing: "W" },
          { kind: "target", at: { x: 7, y: 6 }, facing: "W" },
          { kind: "crates", at: { x: 9, y: 6 } }
        ];
        const zones = makeZones(grid, (x, y) => {
          if (x <= 2) return "workshop";
          if (x >= 6 && y >= 6) return "fort";
          if (x >= 7 && y <= 5) return "farm";
          return "plaza";
        });
        const heights = {};
        for (let y = 1; y <= 5; y += 1) {
          for (let x = 5; x <= 8; x += 1) heights[`${x},${y}`] = 1;
          heights[`9,${y}`] = 2;
        }
        return {
          title: "双阶山顶商街",
          goal: "主街整体南移并连跨 1 层、2 层两级台阶。先在工坊领木材，跨桥登梯并在 3 处转盘路口调用严格守约的 build_house()。",
          grid,
          start: { x: 1, y: 5 },
          startDir: "E",
          energy: 64,
          limit: 14,
          terrain: {
            version: "1.8",
            heights,
            stairs: [
              { from: { x: 4, y: 5 }, to: { x: 5, y: 5 } },
              { from: { x: 8, y: 5 }, to: { x: 9, y: 5 } }
            ],
            rotators,
            portals: [],
            switches: [],
            gates: [],
            supplies: [{ id: SUPPLY_ID, at: supplyAt, amount: 12 }]
          },
          town: {
            version: "2.3",
            diorama: true,
            requireSupplyId: SUPPLY_ID,
            zones,
            sites
          },
          bridges,
          junctions: makeJunctions(sites),
          blacksmithAt: { x: 1, y: 3 },
          props,
          worldLabels: siteLabels(sites, supplyAt),
          refMain: [
            "move", "supply", "move", "move",
            "move", "call",
            "move", "move", "call",
            "move", "move", "call"
          ],
          refFn: REF_FN.slice()
        };
      }

      // 迁移变体 2：上下坡河湾商街（11×8，补给与木桥东移 + 中段 0->1->0 坡道）
      const grid = [
        "_###~#####_",
        "#gg#~ggggg_",
        "#gg#~ggggg_",
        "#gg#~sgsgs_",
        "#Sssssssss#",
        "#gg#~~gggg#",
        "#gg#~#gggg#",
        "_###~#####_"
      ];
      const sites = makeSites([
        { id: "H1", x: 5, y: 2, theme: "cottage" },
        { id: "H2", x: 7, y: 2, theme: "bakery" },
        { id: "H3", x: 9, y: 2, theme: "stall" }
      ]);
      const supplyAt = { x: 3, y: 4 };
      const bridges = [{ at: { x: 4, y: 4 }, axis: "x" }];
      const rotators = sites.map((s) => ({ at: { x: s.at.x, y: s.at.y + 1 } }));
      const props = [
        ...bridges.map((b) => ({ kind: "plank-bridge", at: b.at, axis: b.axis })),
        { kind: "blacksmith", at: { x: 2, y: 2 }, facing: "S" },
        { kind: "house-blue", at: { x: 1, y: 2 }, facing: "S" },
        { kind: "crates", at: { x: 1, y: 5 } },
        { kind: "pines", at: { x: 2, y: 6 } },
        { kind: "windmill", at: { x: 6, y: 1 }, facing: "S" },
        { kind: "field", at: { x: 6, y: 2 } },
        { kind: "pines", at: { x: 8, y: 2 } },
        { kind: "cannon", at: { x: 8, y: 6 }, facing: "W" },
        { kind: "target", at: { x: 7, y: 6 }, facing: "W" },
        { kind: "crates", at: { x: 9, y: 6 } }
      ];
      const zones = makeZones(grid, (x, y) => {
        if (x <= 3) return "workshop";
        if (y >= 6 && x >= 6) return "fort";
        if ((x === 6 || x === 7) && y <= 5) return "farm";
        return "plaza";
      });
      const heights = {};
      for (let y = 1; y <= 5; y += 1) {
        heights[`6,${y}`] = 1;
        heights[`7,${y}`] = 1;
      }
      return {
        title: "上下坡河湾商街",
        goal: "工坊与木桥整体东移，中段街区先上 1 层农场丘陵再下坡回东广场。先领木材，再在 3 座主题工地前调用遵守路口约定的 build_house()。",
        grid,
        start: { x: 1, y: 4 },
        startDir: "E",
        energy: 64,
        limit: 14,
        terrain: {
          version: "1.8",
          heights,
          stairs: [
            { from: { x: 5, y: 4 }, to: { x: 6, y: 4 } },
            { from: { x: 7, y: 4 }, to: { x: 8, y: 4 } }
          ],
          rotators,
          portals: [],
          switches: [],
          gates: [],
          supplies: [{ id: SUPPLY_ID, at: supplyAt, amount: 12 }]
        },
        town: {
          version: "2.3",
          diorama: true,
          requireSupplyId: SUPPLY_ID,
          zones,
          sites
        },
        bridges,
        junctions: makeJunctions(sites),
        blacksmithAt: { x: 2, y: 2 },
        props,
        worldLabels: siteLabels(sites, supplyAt),
        refMain: [
          "move", "move", "supply", "move",
          "move", "call",
          "move", "move", "call",
          "move", "move", "call"
        ],
        refFn: REF_FN.slice()
      };
    }

    // 构造阶段（guided）：10×8 转向圆盘河岸商街（2 座主题工地 + 0->1 台阶）
    const grid = [
      "_##~#####_",
      "#g#~#gggg_",
      "#g#~#g#gg_",
      "#g#~#s#gs#",
      "#Ssssssss#",
      "#g#~~~ggg#",
      "#g#~##ggg#",
      "_##~#####_"
    ];
    const sites = makeSites([
      { id: "H1", x: 5, y: 2, theme: "bakery" },
      { id: "H2", x: 8, y: 2, theme: "stall" }
    ]);
    const supplyAt = { x: 2, y: 4 };
    const bridges = [{ at: { x: 3, y: 4 }, axis: "x" }];
    const rotators = sites.map((s) => ({ at: { x: s.at.x, y: s.at.y + 1 } }));
    const props = [
      ...bridges.map((b) => ({ kind: "plank-bridge", at: b.at, axis: b.axis })),
      { kind: "blacksmith", at: { x: 1, y: 2 }, facing: "S" },
      { kind: "pines", at: { x: 1, y: 1 } },
      { kind: "crates", at: { x: 0, y: 2 } },
      { kind: "crates", at: { x: 0, y: 5 } },
      { kind: "pines", at: { x: 1, y: 6 } },
      { kind: "house", at: { x: 5, y: 1 }, facing: "S" },
      { kind: "windmill", at: { x: 7, y: 1 }, facing: "S" },
      { kind: "field", at: { x: 7, y: 3 } },
      { kind: "pines", at: { x: 7, y: 2 } },
      { kind: "cannon", at: { x: 7, y: 6 }, facing: "W" },
      { kind: "target", at: { x: 6, y: 5 }, facing: "W" },
      { kind: "crates", at: { x: 8, y: 6 } }
    ];
    const zones = makeZones(grid, (x, y) => {
      if (x <= 2) return "workshop";
      if (y >= 5 && x >= 4) return "fort";
      if (x >= 7 && y <= 4) return "farm";
      return "plaza";
    });
    return {
      title: "转向圆盘商街建造",
      goal: "先到西侧工坊木材台领木材，再跨木桥沿商街东行。每处路口北侧都有一块踩上就会顺时针右转 90° 的紫色圆盘：在 build_house() 里修正转向、盖好工地，并退回原路口恢复朝东！",
      grid,
      start: { x: 1, y: 4 },
      startDir: "E",
      energy: 54,
      limit: 12,
      terrain: {
        version: "1.8",
        heights: {
          "7,1": 1, "8,1": 1,
          "7,2": 1, "8,2": 1,
          "7,3": 1, "8,3": 1,
          "7,4": 1, "8,4": 1
        },
        stairs: [{ from: { x: 6, y: 4 }, to: { x: 7, y: 4 } }],
        rotators,
        portals: [],
        switches: [],
        gates: [],
        supplies: [{ id: SUPPLY_ID, at: supplyAt, amount: 12 }]
      },
      town: {
        version: "2.3",
        diorama: true,
        requireSupplyId: SUPPLY_ID,
        zones,
        sites
      },
      bridges,
      junctions: makeJunctions(sites),
      blacksmithAt: { x: 1, y: 2 },
      props,
      worldLabels: siteLabels(sites, supplyAt),
      refMain: [
        "move", "supply", "move",
        "move", "move", "call",
        "move", "move", "move", "call"
      ],
      refFn: REF_FN.slice()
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
      lessonMode: "v23-town-contract",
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
        capability: "function-contract-rotator",
        functionName: FUNCTION_NAME,
        requireSupplyId: s.town.requireSupplyId,
        limit,
        functionLimit: FUNCTION_LIMIT
      },
      faultDescriptor: null,
      townLessonMeta: {
        title: s.title,
        bridges: copy(s.bridges || []),
        junctions: copy(s.junctions || []),
        blacksmithAt: copy(s.blacksmithAt || null),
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
        rule: "主程序只有前进、领木材和调用 build_house()。踩上紫色转向盘会顺时针右转 90°；函数结尾必须退回原路口并恢复朝东，否则下一步就会走偏！",
        mainStarter: [],
        functionStarter: [],
        faulty: [],
        phaseLabels: ["转向圆盘契约构造", "独立高差商街迁移"],
        targets: [],
        prediction: { options: [] },
        hints: [
          "施工前必须在木材补给台执行 activate_supply() 领木材；走进北侧紫色转向盘那一格时，Nova 会自动顺时针右转 90°（从朝北转成朝东）！",
          "进入圆盘被自动右转成朝东后，要先补一次 turn_left() 才真正面向北侧工地；按 墙 → 屋顶 → 门 盖完后，再转身往南走回主街路口，别忘了最后左转恢复朝东！",
          "10 步契约参考写法（函数页签）：左转 → 前进（踩上转盘自动朝东）→ 左转（面向北工地）→ 盖墙 → 盖屋顶 → 装门 → 左转 → 左转 → 前进（回主街）→ 左转（恢复朝东）。"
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
    const limit = Number.isInteger(m?.limit) && m.limit > 0 ? m.limit : 12;

    if (!preview && !commands.length) {
      throw new Error("先在『主程序』点一张指令卡，再运行。");
    }
    if (!preview && commands.length > limit) {
      throw new Error(`主程序最多放 ${limit} 张指令卡。`);
    }
    if (fnCommands.length > FUNCTION_LIMIT) {
      throw new Error(`函数最多放 ${FUNCTION_LIMIT} 张指令卡。`);
    }
    if (!preview && commands.some((c) => c.action === "call") && !fnCommands.length) {
      throw new Error("主程序调用了 build_house()，请先切到「函数」页签加入动作。");
    }

    const lines = [];
    const steps = [];
    const hasCall = commands.some((c) => c.action === "call");
    if (fnCommands.length || hasCall) {
      lines.push(`def ${FUNCTION_NAME}():`);
      if (!fnCommands.length) {
        lines.push("    # 请在「函数」页签写入进出路口与盖房步骤");
      } else {
        fnCommands.forEach((item, index) => {
          const info = ACTIONS[item.action];
          if (!info) throw new Error(`函数第 ${index + 1} 条指令无效。`);
          lines.push(`    ${info.code}`);
          steps.push({
            id: `function-${item.id}`,
            commandId: item.id,
            scope: "function",
            index,
            kind: info.kind,
            action: item.action,
            label: `函数 · ${info.label}`,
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
        ? "函数调用结束"
        : event.type === "rotator"
          ? "紫色转向盘"
          : (lineStep?.label || callStep?.label || "函数定义");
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
      triggeredDevices: Array.isArray(s.triggeredDevices) ? s.triggeredDevices.slice() : [],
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

  function functionPairs(events) {
    const calls = events.filter((e) => e.type === "function-call" && e.functionCall?.name === FUNCTION_NAME);
    const ends = events.filter((e) => e.type === "function-end" && e.functionEnd?.name === FUNCTION_NAME);
    return calls.map((call) => ({
      call,
      end: ends.find((end) => end.callId === call.callId) || null
    }));
  }

  function assess(m, d, execution, assisted = false) {
    const rawEvents = execution.events || [];
    const events = rawEvents.map((event) => ({ ...event, state: compactState(event.state) }));
    const sites = m.town?.sites || [];
    const finalSites = execution.finalState?.town?.sites || [];
    const requiredSupplyId = m.town?.requireSupplyId || SUPPLY_ID;
    const supplyCollected = !requiredSupplyId || (
      Array.isArray(execution.finalState?.suppliesUsed)
      && execution.finalState.suppliesUsed.includes(requiredSupplyId)
    );

    const worldSuccess = !execution.error
      && supplyCollected
      && sites.length > 0
      && finalSites.length === sites.length
      && finalSites.every(isSiteComplete);

    const pairs = functionPairs(events);
    const rotatorEvents = events.filter((e) => e.type === "rotator");

    const calls = pairs.map(({ call: callEvent, end: endEvent }) => {
      const startState = {
        x: callEvent.state.x,
        y: callEvent.state.y,
        directionName: callEvent.state.directionName
      };
      const endState = endEvent ? {
        x: endEvent.state.x,
        y: endEvent.state.y,
        directionName: endEvent.state.directionName
      } : null;
      const contractKept = Boolean(
        endState
        && endState.x === startState.x
        && endState.y === startState.y
        && endState.directionName === startState.directionName
      );
      const callRotators = events.filter((e) => e.callId === callEvent.callId && e.type === "rotator");
      const buildEvents = events.filter((e) => e.callId === callEvent.callId && e.type === "town-build");
      const partsBuilt = buildEvents.map((e) => e.town?.part || null);
      const builtSiteIds = [...new Set(
        buildEvents.filter((e) => !e.failure && e.town?.siteId).map((e) => e.town.siteId)
      )];
      const targetSite = builtSiteIds.length === 1
        ? sites.find((s) => s.id === builtSiteIds[0]) || null
        : null;
      const onNorthSite = Boolean(
        targetSite
        && targetSite.at.x === startState.x
        && targetSite.at.y === startState.y - 2
      );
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
      const valid = Boolean(
        endEvent
        && contractKept
        && callRotators.length >= 1
        && onNorthSite
        && allOnTargetSite
        && orderedParts
        && completedLast
      );

      return {
        callId: callEvent.callId,
        programStep: callEvent.programStep || null,
        targetSiteId: targetSite?.id || null,
        startState,
        endState,
        returned: Boolean(endEvent),
        contractKept,
        rotatorCount: callRotators.length,
        parts: partsBuilt,
        valid
      };
    });

    const contractsAllKept = pairs.length > 0 && calls.every((c) => c.contractKept);
    const completedSiteIds = new Set(calls.filter((c) => c.valid).map((c) => c.targetSiteId));
    const conceptSuccess = Boolean(
      worldSuccess
      && pairs.length === sites.length
      && contractsAllKept
      && rotatorEvents.length >= sites.length
      && completedSiteIds.size === sites.length
      && calls.every((c) => c.valid)
    );

    const failEvent = [...events].reverse().find((e) => e.failure);
    const collisionEvent = [...events].reverse().find((e) => e.type === "collision-fail" || e.type === "fall");
    const errorCode = failEvent?.failure || (collisionEvent ? collisionEvent.type : "");
    const brokenIdx = calls.findIndex((c) => c.returned && !c.contractKept);
    const brokenCall = brokenIdx >= 0 ? calls[brokenIdx] : null;

    let failure = execution.error || "";
    if (brokenCall && execution.error) {
      const endDir = DIR_LABELS[brokenCall.endState?.directionName] || brokenCall.endState?.directionName || "未知方向";
      failure = `第 ${brokenIdx + 1} 次调用 build_house() 结束在 (${brokenCall.endState.x}, ${brokenCall.endState.y}) 朝${endDir}，没有恢复「原路口朝东」约定，导致后续走偏：${execution.error}`;
    } else if (!failure && !supplyCollected) {
      failure = "还没有在木材补给台执行 activate_supply() 领取木材。";
    } else if (!failure && !worldSuccess) {
      failure = "还有工地没有按 墙 → 屋顶 → 门 的顺序盖完建筑。";
    } else if (!failure && !conceptSuccess) {
      if (brokenCall) {
        const endDir = DIR_LABELS[brokenCall.endState?.directionName] || brokenCall.endState?.directionName || "未知方向";
        failure = `第 ${brokenIdx + 1} 次调用 build_house() 结束时停在 (${brokenCall.endState.x}, ${brokenCall.endState.y}) 朝${endDir}，未遵守「退回原路口且恢复朝东」的调用约定。`;
      } else if (pairs.length !== sites.length) {
        failure = `每座工地都要在对应路口调用一次 build_house()（当前调用 ${pairs.length} 次，工地共 ${sites.length} 座）。`;
      } else if (rotatorEvents.length < sites.length) {
        failure = "必须经过每处路口北侧的紫色转向盘再建造对应工地。";
      } else {
        failure = "每次调用 build_house() 都必须通过转向盘盖成完整建筑，并在结束时准确回到路口朝东。";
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
      rotatorCount: rotatorEvents.length,
      rotatorTriggered: rotatorEvents.length >= sites.length,
      callCount: pairs.length,
      expectedCalls: sites.length,
      contracts: contractsAllKept,
      calls,
      completedSites: [...completedSiteIds],
      totalSites: sites.length,
      builtSites: finalSites.filter(isSiteComplete).map((s) => s.id),
      source: execution.source,
      events: copy(events),
      programModel: programModel(d),
      programVersion: E().canonical(programModel(d)),
      ruleVersion: E().canonical({
        capability: "function-contract-rotator",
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
      : (Number.isInteger(m?.limit) && m.limit > 0 ? m.limit : 12);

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
        return { reset: false, notice: `函数最多放 ${FUNCTION_LIMIT} 张指令卡。` };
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
      return "先到「函数」页签写好进转盘、补正转向、盖房、退回主街并恢复朝东的 build_house()，再回「主程序」领木材后依次在路口调用。";
    }
    if (!attempt.success) {
      if (attempt.errorCode === "no-wood" || /activate_supply/.test(attempt.failure || "")) {
        return "还没有领木材！先让 Nova 走上木材补给台执行 activate_supply()，再过桥去路口调用 build_house()。";
      }
      if (attempt.errorCode === "no-site" || /前方没有工地/.test(attempt.failure || "")) {
        return "踩上紫色转向盘时 Nova 会自动顺时针右转 90°（面向东）！在圆盘上直接盖墙会打偏到空地报「前方没有工地」，进圆盘后要先左转面向北侧工地再施工。";
      }
      if (attempt.errorCode === "order" || /墙支撑|屋顶/.test(attempt.failure || "")) {
        return "函数里的盖房顺序不对：必须先盖墙 build(\"wall\")，再盖屋顶 build(\"roof\")，最后装门 build(\"door\")。";
      }
      if (!attempt.contracts) {
        return attempt.failure || "函数结束时没有同时回到原路口并恢复朝东（→），导致后续前进走偏！请把退回与恢复朝东的动作写进函数末尾。";
      }
      return attempt.failure || "请检查木材领取、紫色转向盘补正转向，以及函数出口是否回到原路口朝东。";
    }
    if (p.mastered) {
      return "本课已掌握！你已在不同高差与路口间距的转向圆盘商街中独立完成契约建房。";
    }
    if (m.early.independent) {
      return attempt.assisted || p.assisted
        ? "借助参考程序或强提示完成了本图，点「换一个等价版本」独立完成即可掌握。"
        : "迁移完成！再试一张等价版本可继续巩固。";
    }
    return attempt.assisted
      ? "你借助参考程序完成了转向圆盘商街建造！点下方「下一步：独立高差商街迁移」独立完成即可掌握。"
      : "2 座商街建筑都通过严格守约的 build_house() 建成啦！点下方「下一步：独立高差商街迁移」挑战新地形。";
  }

  function reference(m, p) {
    const d = draft(p);
    const meta = m.townLessonMeta || scenario(p.phase, p.variant);
    d.functionCommands = (meta.refFn || REF_FN).map((action, index) => ({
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
    render: (m, p, context) => root.CodeQuestTownV23Lesson10UI.render(m, p, context),
    builder: (m, p, context) => root.CodeQuestTownV23Lesson10UI.builder(m, p, context),
    edit,
    feedback,
    reference
  };

  root.CodeQuestTownV23Lesson10 = {
    revision,
    FUNCTION_NAME,
    FUNCTION_LIMIT,
    SUPPLY_ID,
    ACTIONS,
    THEME_NAMES,
    MAIN_ALLOWED,
    FUNCTION_ALLOWED,
    REF_FN,
    scenario,
    describeProgram,
    functionPairs,
    ...adapter
  };

  root.CodeQuestStructuredLessons.registerVariant("2.3", LESSON_NO, adapter);
})(typeof globalThis !== "undefined" ? globalThis : window);
