// 归属工单：14 · v2.3 第 7 课（阶梯水渠网与风车农庄 · 水渠单向规则设计）
// 注册为 ?ver=2.3 变体，保持默认第 7 课路由完全不变。
(function (root) {
  "use strict";

  const LESSON_NO = 7;
  const VERSION_KEY = "2.3";
  const revision = "2.3-07.1";
  const DEFAULT_LIMIT = 32;
  const MAX_LIMIT = 56;
  const WATER_SWITCH_ID = "SW_WATER";
  const WATER_GATE_ID = "G_WATER";
  const SLUICE_KEYS = ["sluiceA", "sluiceB", "sluiceC"];
  const ALLOWED_COMMANDS = ["move", "left", "right", "switch", "plant"];
  const ALLOWED_FUNCTIONS = new Set(["move", "turn_left", "turn_right", "activate_switch", "plant"]);

  const ACTIONS = {
    move: { label: "前进", code: "move()", kind: "move" },
    left: { label: "左转", code: "turn_left()", kind: "turn" },
    right: { label: "右转", code: "turn_right()", kind: "turn" },
    switch: { label: "开水闸", code: "activate_switch()", kind: "switch" },
    plant: { label: "播种", code: "plant()", kind: "plant" }
  };

  const DIR_LABELS = { N: "北", E: "东", S: "南", W: "西" };

  const E = () => root.CodeQuestEvidence;
  const copy = (value) => E().clone(value);

  function normalizeAction(value) {
    const raw = String(value || "").trim();
    if (raw === "turn_left") return "left";
    if (raw === "turn_right") return "right";
    if (raw === "activate_switch") return "switch";
    return ALLOWED_COMMANDS.includes(raw) ? raw : null;
  }

  function makePlots(coords) {
    return coords.map(([x, y, fedBy], index) => ({
      id: `F${index + 1}`,
      at: { x, y },
      fedBy,
      state: "empty",
      ripe: false
    }));
  }

  function toTownPlots(plots) {
    return (plots || []).map((plot) => ({
      id: plot.id,
      at: { x: plot.at.x, y: plot.at.y },
      state: "empty",
      ripe: false
    }));
  }

  function fillZones(grid, defaultZone, overrides) {
    const zones = {};
    for (let y = 0; y < grid.length; y += 1) {
      const row = grid[y] || "";
      for (let x = 0; x < row.length; x += 1) {
        const ch = row[x];
        if (ch === "_" || ch === " " || ch === "~") continue;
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

  function makeEdgeChain(points) {
    const edges = [];
    for (let i = 0; i < points.length - 1; i += 1) {
      edges.push({
        from: { x: points[i][0], y: points[i][1] },
        to: { x: points[i + 1][0], y: points[i + 1][1] }
      });
    }
    return edges;
  }

  function makeSluiceDef(id, label, defaultAxis, canalPoints, opt1, opt2) {
    const makeChoice = (opt) => ({
      value: opt.dir,
      label: opt.label,
      flowDir: opt.dir,
      fromNode: opt.fromNode,
      toNode: opt.toNode,
      oneWays: makeEdgeChain(opt.walkPath)
    });
    return {
      id,
      label,
      defaultAxis,
      canalPoints: canalPoints.map(([x, y]) => ({ x, y })),
      options: [makeChoice(opt1), makeChoice(opt2)]
    };
  }

  function buildScenarioGuided() {
    const grid = [
      "_##~####_",
      "#Ss~####_",
      "#sssssg#_",
      "##~#g#g##",
      "_#~#g#g##",
      "_###gggg#",
      "_#######_",
      "___####__"
    ];
    const start = { x: 1, y: 1 };
    const startDir = "E";
    const switchAt = { x: 2, y: 1 };
    const gateAt = { x: 1, y: 2 };
    const heights = { "1,1": 1, "2,1": 1, "1,2": 1 };
    const stairs = [{ from: { x: 2, y: 1 }, to: { x: 2, y: 2 } }];
    const plotSpecs = makePlots([
      [6, 2, "J1"],
      [6, 5, "J2"],
      [4, 5, "J3"]
    ]);
    const zones = fillZones(grid, "farm", {
      "1,0": "workshop", "2,0": "workshop", "0,1": "workshop", "1,1": "workshop", "2,1": "workshop",
      "0,2": "workshop", "1,2": "workshop",
      "2,2": "plaza", "3,2": "plaza", "4,2": "plaza", "5,2": "plaza",
      "4,0": "plaza", "5,0": "plaza", "4,1": "plaza", "5,1": "plaza",
      "1,5": "fort", "2,5": "fort", "3,5": "fort", "1,6": "fort", "2,6": "fort", "3,6": "fort", "3,7": "fort"
    });
    const canalNetwork = {
      intakeAt: { x: 3, y: 1 },
      startNode: "J0",
      nodes: {
        J0: { at: { x: 4, y: 2 }, label: "枢纽 J0" },
        J1: { at: { x: 6, y: 2 }, label: "农田 F1" },
        J2: { at: { x: 6, y: 5 }, label: "农田 F2" },
        J3: { at: { x: 4, y: 5 }, label: "农田 F3" }
      },
      fixedSegments: [
        {
          id: "c0",
          fromNode: "J0",
          toNode: "J1",
          flowDir: "E",
          axis: "x",
          canalPoints: [{ x: 4, y: 1 }, { x: 5, y: 1 }, { x: 6, y: 1 }]
        }
      ],
      sluices: {
        sluiceA: makeSluiceDef(
          "sluiceA",
          "分水闸 A（东段水渠）",
          "z",
          [[7, 3], [7, 4]],
          { dir: "S", label: "↓ 向南流（F1 → F2）", fromNode: "J1", toNode: "J2", walkPath: [[6, 2], [6, 3], [6, 4], [6, 5]] },
          { dir: "N", label: "↑ 向北流（F2 → F1）", fromNode: "J2", toNode: "J1", walkPath: [[6, 5], [6, 4], [6, 3], [6, 2]] }
        ),
        sluiceB: makeSluiceDef(
          "sluiceB",
          "分水闸 B（南段水渠）",
          "x",
          [[6, 6], [5, 6], [4, 6]],
          { dir: "W", label: "← 向西流（F2 → F3）", fromNode: "J2", toNode: "J3", walkPath: [[6, 5], [5, 5], [4, 5]] },
          { dir: "E", label: "→ 向东流（F3 → F2）", fromNode: "J3", toNode: "J2", walkPath: [[4, 5], [5, 5], [6, 5]] }
        ),
        sluiceC: makeSluiceDef(
          "sluiceC",
          "分水闸 C（西段水渠）",
          "z",
          [[5, 3], [5, 4]],
          { dir: "S", label: "↓ 向南流（枢纽 → F3）", fromNode: "J0", toNode: "J3", walkPath: [[4, 2], [4, 3], [4, 4], [4, 5]] },
          { dir: "N", label: "↑ 向北流（F3 → 枢纽）", fromNode: "J3", toNode: "J0", walkPath: [[4, 5], [4, 4], [4, 3], [4, 2]] }
        )
      }
    };
    const props = [
      { kind: "plank-bridge", at: { x: 3, y: 2 }, axis: "x" },
      { kind: "windmill", at: { x: 7, y: 2 }, facing: "S" },
      { kind: "house-blue", at: { x: 1, y: 0 }, facing: "S" },
      { kind: "house", at: { x: 8, y: 3 }, facing: "W" },
      { kind: "castle", at: { x: 2, y: 5 }, facing: "N" },
      { kind: "cannon", at: { x: 1, y: 5 }, facing: "E" },
      { kind: "target", at: { x: 3, y: 5 }, facing: "N" },
      { kind: "crates", at: { x: 0, y: 1 } },
      { kind: "crates", at: { x: 2, y: 0 } },
      { kind: "crates", at: { x: 0, y: 2 } },
      { kind: "crates", at: { x: 2, y: 6 } },
      { kind: "crates", at: { x: 3, y: 6 } },
      { kind: "crates", at: { x: 5, y: 0 } },
      { kind: "crates", at: { x: 5, y: 7 } },
      { kind: "crates", at: { x: 6, y: 7 } },
      { kind: "pines", at: { x: 0, y: 3 } },
      { kind: "pines", at: { x: 1, y: 3 } },
      { kind: "pines", at: { x: 1, y: 4 } },
      { kind: "pines", at: { x: 4, y: 0 } },
      { kind: "pines", at: { x: 6, y: 0 } },
      { kind: "pines", at: { x: 7, y: 0 } },
      { kind: "pines", at: { x: 7, y: 1 } },
      { kind: "pines", at: { x: 8, y: 4 } },
      { kind: "pines", at: { x: 7, y: 6 } },
      { kind: "pines", at: { x: 4, y: 7 } }
    ];
    return {
      title: "阶梯水渠网与风车农庄",
      variantName: "引导示范 · 蓄水闸台与三段分水渠",
      goal: "先设定 A、B、C 三处分水闸流向（无回路且润透 F1–F3），再让 Nova 踩开 SW_WATER 总闸、下阶过木桥，顺着单向水渠箭头走遍并播完 3 块农田！",
      grid,
      start,
      startDir,
      switchAt,
      gateAt,
      energy: 42,
      limit: DEFAULT_LIMIT,
      terrain: {
        version: "1.8",
        heights,
        stairs,
        portals: [],
        switches: [{ id: WATER_SWITCH_ID, at: switchAt }],
        gates: [{ id: WATER_GATE_ID, switchId: WATER_SWITCH_ID, at: gateAt }],
        oneWays: []
      },
      town: {
        version: VERSION_KEY,
        diorama: true,
        requireWaterGate: WATER_GATE_ID,
        zones,
        plots: toTownPlots(plotSpecs)
      },
      plotSpecs,
      canalNetwork,
      props,
      worldLabels: [
        { at: switchAt, text: "总水闸 SW_WATER" },
        { at: { x: 3, y: 2 }, text: "跨渠木桥" },
        { at: { x: 4, y: 2 }, text: "分水枢纽" },
        { at: { x: 7, y: 2 }, text: "风车农庄" }
      ],
      refFields: { sluiceA: "S", sluiceB: "W", sluiceC: "S" },
      refCommands: [
        "move", "switch", "right", "move", "left",
        "move", "move", "move", "move", "plant",
        "right", "move", "move", "move", "plant",
        "right", "move", "move", "plant"
      ],
      hints: [
        "先看进水口从高台经固定北渠流向 F1：如果选成 F1→F2→F3→枢纽，就会绕成闭合回路！",
        "让分水闸 C 从枢纽向南直通 F3（↓），同时让东段 A 向南（↓）、南段 B 向西（←），三块田全润且无回路。",
        "参考设置：A=↓ 向南、B=← 向西、C=↓ 向南；Nova：前进 → 开水闸 → 右转 → 前进 → 左转 → 前进×4 → 播种 → 右转 → 前进×3 → 播种 → 右转 → 前进×2 → 播种。"
      ]
    };
  }

  function buildScenarioVariant0() {
    const grid = [
      "_###~###_",
      "_###~sSs#",
      "_ggssss#_",
      "#g#g~###_",
      "#g#g~###_",
      "_ggg####_",
      "_######__",
      "__####___"
    ];
    const start = { x: 6, y: 1 };
    const startDir = "S";
    const switchAt = { x: 6, y: 2 };
    const gateAt = { x: 7, y: 1 };
    const heights = { "5,1": 1, "6,1": 1, "7,1": 1, "6,2": 1 };
    const stairs = [{ from: { x: 6, y: 2 }, to: { x: 5, y: 2 } }];
    const plotSpecs = makePlots([
      [2, 2, "J1"],
      [1, 2, "J1"],
      [1, 5, "J2"],
      [3, 5, "J3"]
    ]);
    const zones = fillZones(grid, "farm", {
      "5,1": "workshop", "6,1": "workshop", "7,1": "workshop", "8,1": "workshop",
      "6,2": "workshop", "7,2": "workshop", "6,0": "workshop", "7,0": "workshop",
      "3,2": "plaza", "4,2": "plaza", "5,2": "plaza", "5,3": "plaza", "5,4": "plaza",
      "5,5": "fort", "6,5": "fort", "7,5": "fort", "5,6": "fort", "6,6": "fort", "4,6": "fort", "4,7": "fort", "5,7": "fort"
    });
    const canalNetwork = {
      intakeAt: { x: 4, y: 1 },
      startNode: "J0",
      nodes: {
        J0: { at: { x: 3, y: 2 }, label: "枢纽 J0" },
        J1: { at: { x: 1, y: 2 }, label: "西北双田 F1/F2" },
        J2: { at: { x: 1, y: 5 }, label: "西南田 F3" },
        J3: { at: { x: 3, y: 5 }, label: "东南田 F4" }
      },
      fixedSegments: [
        {
          id: "c0",
          fromNode: "J0",
          toNode: "J1",
          flowDir: "W",
          axis: "x",
          canalPoints: [{ x: 3, y: 1 }, { x: 2, y: 1 }, { x: 1, y: 1 }]
        }
      ],
      sluices: {
        sluiceA: makeSluiceDef(
          "sluiceA",
          "分水闸 A（西侧水渠）",
          "z",
          [[0, 3], [0, 4]],
          { dir: "S", label: "↓ 向南流（F2 → F3）", fromNode: "J1", toNode: "J2", walkPath: [[1, 2], [1, 3], [1, 4], [1, 5]] },
          { dir: "N", label: "↑ 向北流（F3 → F2）", fromNode: "J2", toNode: "J1", walkPath: [[1, 5], [1, 4], [1, 3], [1, 2]] }
        ),
        sluiceB: makeSluiceDef(
          "sluiceB",
          "分水闸 B（南缘水渠）",
          "x",
          [[1, 6], [2, 6], [3, 6]],
          { dir: "E", label: "→ 向东流（F3 → F4）", fromNode: "J2", toNode: "J3", walkPath: [[1, 5], [2, 5], [3, 5]] },
          { dir: "W", label: "← 向西流（F4 → F3）", fromNode: "J3", toNode: "J2", walkPath: [[3, 5], [2, 5], [1, 5]] }
        ),
        sluiceC: makeSluiceDef(
          "sluiceC",
          "分水闸 C（中庭水渠）",
          "z",
          [[2, 3], [2, 4]],
          { dir: "S", label: "↓ 向南流（枢纽 → F4）", fromNode: "J0", toNode: "J3", walkPath: [[3, 2], [3, 3], [3, 4], [3, 5]] },
          { dir: "N", label: "↑ 向北流（F4 → 枢纽）", fromNode: "J3", toNode: "J0", walkPath: [[3, 5], [3, 4], [3, 3], [3, 2]] }
        )
      }
    };
    const props = [
      { kind: "plank-bridge", at: { x: 4, y: 2 }, axis: "x" },
      { kind: "windmill", at: { x: 1, y: 0 }, facing: "S" },
      { kind: "house-blue", at: { x: 7, y: 0 }, facing: "S" },
      { kind: "house", at: { x: 5, y: 3 }, facing: "W" },
      { kind: "castle", at: { x: 5, y: 5 }, facing: "N" },
      { kind: "cannon", at: { x: 6, y: 5 }, facing: "W" },
      { kind: "target", at: { x: 7, y: 5 }, facing: "N" },
      { kind: "crates", at: { x: 6, y: 0 } },
      { kind: "crates", at: { x: 7, y: 2 } },
      { kind: "crates", at: { x: 8, y: 1 } },
      { kind: "crates", at: { x: 5, y: 6 } },
      { kind: "crates", at: { x: 4, y: 6 } },
      { kind: "crates", at: { x: 4, y: 7 } },
      { kind: "pines", at: { x: 2, y: 0 } },
      { kind: "pines", at: { x: 3, y: 0 } },
      { kind: "pines", at: { x: 5, y: 0 } },
      { kind: "pines", at: { x: 5, y: 4 } },
      { kind: "pines", at: { x: 6, y: 3 } },
      { kind: "pines", at: { x: 6, y: 4 } },
      { kind: "pines", at: { x: 7, y: 3 } },
      { kind: "pines", at: { x: 7, y: 4 } },
      { kind: "pines", at: { x: 2, y: 7 } },
      { kind: "pines", at: { x: 3, y: 7 } },
      { kind: "pines", at: { x: 5, y: 7 } }
    ];
    return {
      title: "迁移 1 · 东台西跨四田渠网",
      variantName: "变体 0 · 朝南开闸西渡 4 块田",
      goal: "Nova 从东北高台朝南出发！先设好三段分水闸（注意南段要向东还是向西），开闸下阶过木桥，顺单向箭头播完 F1–F4 共 4 块田。",
      grid,
      start,
      startDir,
      switchAt,
      gateAt,
      energy: 44,
      limit: DEFAULT_LIMIT,
      terrain: {
        version: "1.8",
        heights,
        stairs,
        portals: [],
        switches: [{ id: WATER_SWITCH_ID, at: switchAt }],
        gates: [{ id: WATER_GATE_ID, switchId: WATER_SWITCH_ID, at: gateAt }],
        oneWays: []
      },
      town: {
        version: VERSION_KEY,
        diorama: true,
        requireWaterGate: WATER_GATE_ID,
        zones,
        plots: toTownPlots(plotSpecs)
      },
      plotSpecs,
      canalNetwork,
      props,
      worldLabels: [
        { at: switchAt, text: "水闸 SW_WATER" },
        { at: { x: 4, y: 2 }, text: "跨溪木桥" },
        { at: { x: 3, y: 2 }, text: "西岸枢纽" },
        { at: { x: 1, y: 0 }, text: "风车磨坊" }
      ],
      refFields: { sluiceA: "S", sluiceB: "E", sluiceC: "S" },
      refCommands: [
        "move", "switch", "right", "move", "move", "move",
        "move", "plant", "move", "plant",
        "left", "move", "move", "move", "plant",
        "left", "move", "move", "plant"
      ],
      hints: [
        "起点朝南！先走 1 步站上 SW_WATER 开水闸，右转朝西下台阶并跨过木桥进入农庄。",
        "固定北渠往西润透 F1 和 F2；要让 A 向南、B 向东，且中庭 C 从枢纽向南流往 F4，才能避免回流成环。",
        "参考设置：A=↓ 向南、B=→ 向东、C=↓ 向南。"
      ]
    };
  }

  function buildScenarioVariant1() {
    const grid = [
      "_#######_",
      "_#######_",
      "##ssssg#_",
      "##s#g#g#_",
      "~~s~g#g#_",
      "#ss#ggg#_",
      "#Ss#####_",
      "_######__"
    ];
    const start = { x: 1, y: 6 };
    const startDir = "N";
    const switchAt = { x: 1, y: 5 };
    const gateAt = { x: 2, y: 6 };
    const heights = { "1,5": 1, "1,6": 1, "2,6": 1 };
    const stairs = [{ from: { x: 1, y: 5 }, to: { x: 2, y: 5 } }];
    const plotSpecs = makePlots([
      [4, 5, "J3"],
      [6, 5, "J2"],
      [6, 2, "J1"]
    ]);
    const zones = fillZones(grid, "farm", {
      "0,5": "workshop", "1,5": "workshop", "0,6": "workshop", "1,6": "workshop", "2,6": "workshop",
      "2,5": "plaza", "2,4": "plaza", "2,3": "plaza", "2,2": "plaza", "3,2": "plaza", "4,2": "plaza",
      "1,0": "fort", "2,0": "fort", "3,0": "fort", "1,1": "fort", "2,1": "fort", "3,1": "fort", "0,2": "fort", "1,2": "fort"
    });
    const canalNetwork = {
      intakeAt: { x: 5, y: 2 },
      startNode: "J0",
      nodes: {
        J0: { at: { x: 4, y: 2 }, label: "枢纽 J0" },
        J3: { at: { x: 4, y: 5 }, label: "南岸田 F1" },
        J2: { at: { x: 6, y: 5 }, label: "东南田 F2" },
        J1: { at: { x: 6, y: 2 }, label: "东北田 F3" }
      },
      fixedSegments: [
        {
          id: "c0",
          fromNode: "J0",
          toNode: "J3",
          flowDir: "S",
          axis: "z",
          canalPoints: [{ x: 5, y: 3 }, { x: 5, y: 4 }]
        }
      ],
      sluices: {
        sluiceA: makeSluiceDef(
          "sluiceA",
          "分水闸 A（东段水渠）",
          "z",
          [[7, 3], [7, 4]],
          { dir: "N", label: "↑ 向北流（F2 → F3）", fromNode: "J2", toNode: "J1", walkPath: [[6, 5], [6, 4], [6, 3], [6, 2]] },
          { dir: "S", label: "↓ 向南流（F3 → F2）", fromNode: "J1", toNode: "J2", walkPath: [[6, 2], [6, 3], [6, 4], [6, 5]] }
        ),
        sluiceB: makeSluiceDef(
          "sluiceB",
          "分水闸 B（南段水渠）",
          "x",
          [[4, 6], [5, 6], [6, 6]],
          { dir: "E", label: "→ 向东流（F1 → F2）", fromNode: "J3", toNode: "J2", walkPath: [[4, 5], [5, 5], [6, 5]] },
          { dir: "W", label: "← 向西流（F2 → F1）", fromNode: "J2", toNode: "J3", walkPath: [[6, 5], [5, 5], [4, 5]] }
        ),
        sluiceC: makeSluiceDef(
          "sluiceC",
          "分水闸 C（北段水渠）",
          "x",
          [[4, 1], [5, 1], [6, 1]],
          { dir: "E", label: "→ 向东流（枢纽 → F3）", fromNode: "J0", toNode: "J1", walkPath: [[4, 2], [5, 2], [6, 2]] },
          { dir: "W", label: "← 向西流（F3 → 枢纽）", fromNode: "J1", toNode: "J0", walkPath: [[6, 2], [5, 2], [4, 2]] }
        )
      }
    };
    const props = [
      { kind: "plank-bridge", at: { x: 2, y: 4 }, axis: "z" },
      { kind: "windmill", at: { x: 7, y: 2 }, facing: "W" },
      { kind: "house-blue", at: { x: 0, y: 5 }, facing: "E" },
      { kind: "house", at: { x: 7, y: 5 }, facing: "W" },
      { kind: "castle", at: { x: 1, y: 1 }, facing: "S" },
      { kind: "cannon", at: { x: 2, y: 1 }, facing: "S" },
      { kind: "target", at: { x: 3, y: 1 }, facing: "S" },
      { kind: "crates", at: { x: 0, y: 6 } },
      { kind: "crates", at: { x: 3, y: 5 } },
      { kind: "crates", at: { x: 3, y: 6 } },
      { kind: "crates", at: { x: 7, y: 6 } },
      { kind: "crates", at: { x: 1, y: 7 } },
      { kind: "crates", at: { x: 2, y: 7 } },
      { kind: "pines", at: { x: 0, y: 2 } },
      { kind: "pines", at: { x: 0, y: 3 } },
      { kind: "pines", at: { x: 1, y: 2 } },
      { kind: "pines", at: { x: 1, y: 3 } },
      { kind: "pines", at: { x: 3, y: 3 } },
      { kind: "pines", at: { x: 1, y: 0 } },
      { kind: "pines", at: { x: 2, y: 0 } },
      { kind: "pines", at: { x: 3, y: 0 } },
      { kind: "pines", at: { x: 4, y: 0 } },
      { kind: "pines", at: { x: 5, y: 0 } },
      { kind: "pines", at: { x: 6, y: 0 } },
      { kind: "pines", at: { x: 7, y: 0 } },
      { kind: "pines", at: { x: 7, y: 1 } },
      { kind: "pines", at: { x: 3, y: 7 } },
      { kind: "pines", at: { x: 4, y: 7 } },
      { kind: "pines", at: { x: 5, y: 7 } },
      { kind: "pines", at: { x: 6, y: 7 } }
    ];
    return {
      title: "迁移 2 · 南台纵桥顺流农庄",
      variantName: "变体 1 · 朝北纵桥逆时针水网",
      goal: "Nova 从西南高台朝北出发，过南北向木桥进入东侧农庄！配好全湿无回路的 3 段水渠流向，开闸后顺箭头播完 F1–F3。",
      grid,
      start,
      startDir,
      switchAt,
      gateAt,
      energy: 46,
      limit: DEFAULT_LIMIT,
      terrain: {
        version: "1.8",
        heights,
        stairs,
        portals: [],
        switches: [{ id: WATER_SWITCH_ID, at: switchAt }],
        gates: [{ id: WATER_GATE_ID, switchId: WATER_SWITCH_ID, at: gateAt }],
        oneWays: []
      },
      town: {
        version: VERSION_KEY,
        diorama: true,
        requireWaterGate: WATER_GATE_ID,
        zones,
        plots: toTownPlots(plotSpecs)
      },
      plotSpecs,
      canalNetwork,
      props,
      worldLabels: [
        { at: switchAt, text: "水闸 SW_WATER" },
        { at: { x: 2, y: 4 }, text: "南北木桥" },
        { at: { x: 4, y: 2 }, text: "北口枢纽" },
        { at: { x: 7, y: 2 }, text: "风车高田" }
      ],
      refFields: { sluiceA: "N", sluiceB: "E", sluiceC: "E" },
      refCommands: [
        "move", "switch", "right", "move", "left",
        "move", "move", "move", "right", "move", "move",
        "right", "move", "move", "move", "plant",
        "left", "move", "move", "plant",
        "left", "move", "move", "move", "plant"
      ],
      hints: [
        "中庭主渠由北向南先供水给 F1；之后可由南段向东流往 F2，再由东段向北流往 F3。",
        "北段分水闸 C 必须从枢纽向东流出（→），如果设为向西（←）就会形成闭合回路！",
        "参考设置：A=↑ 向北、B=→ 向东、C=→ 向东。"
      ]
    };
  }

  function buildScenarioVariant2() {
    const grid = [
      "_#######_",
      "#ggg####_",
      "#g#g~###_",
      "#g#g~###_",
      "#gggss##_",
      "####~ssS#",
      "_######s#",
      "__#####__"
    ];
    const start = { x: 7, y: 5 };
    const startDir = "W";
    const switchAt = { x: 6, y: 5 };
    const gateAt = { x: 7, y: 6 };
    const heights = {
      "7,5": 1, "6,5": 1, "7,6": 1,
      "2,1": 1, "1,1": 1, "1,2": 1
    };
    const stairs = [
      { from: { x: 6, y: 5 }, to: { x: 5, y: 5 } },
      { from: { x: 3, y: 1 }, to: { x: 2, y: 1 } },
      { from: { x: 1, y: 2 }, to: { x: 1, y: 3 } }
    ];
    const plotSpecs = makePlots([
      [3, 2, "J1"],
      [3, 1, "J1"],
      [1, 1, "J2"],
      [1, 4, "J3"]
    ]);
    const zones = fillZones(grid, "farm", {
      "5,5": "workshop", "6,5": "workshop", "7,5": "workshop", "8,5": "workshop",
      "5,6": "workshop", "6,6": "workshop", "7,6": "workshop", "8,6": "workshop",
      "5,7": "workshop", "6,7": "workshop",
      "5,4": "plaza", "4,4": "plaza", "3,4": "plaza", "3,5": "plaza", "5,3": "plaza",
      "5,0": "fort", "6,0": "fort", "7,0": "fort",
      "5,1": "fort", "6,1": "fort", "7,1": "fort",
      "5,2": "fort", "6,2": "fort", "7,2": "fort", "6,3": "fort", "7,3": "fort"
    });
    const canalNetwork = {
      intakeAt: { x: 2, y: 3 },
      startNode: "J0",
      nodes: {
        J0: { at: { x: 3, y: 4 }, label: "枢纽 J0" },
        J1: { at: { x: 3, y: 1 }, label: "北坡双田 F1/F2" },
        J2: { at: { x: 1, y: 1 }, label: "山顶田 F3" },
        J3: { at: { x: 1, y: 4 }, label: "西麓田 F4" }
      },
      fixedSegments: [
        {
          id: "c0",
          fromNode: "J0",
          toNode: "J1",
          flowDir: "N",
          axis: "z",
          canalPoints: [{ x: 2, y: 3 }, { x: 2, y: 2 }]
        }
      ],
      sluices: {
        sluiceA: makeSluiceDef(
          "sluiceA",
          "分水闸 A（北坡水渠）",
          "x",
          [[3, 0], [2, 0], [1, 0]],
          { dir: "W", label: "← 向西流（F2 → F3）", fromNode: "J1", toNode: "J2", walkPath: [[3, 1], [2, 1], [1, 1]] },
          { dir: "E", label: "→ 向东流（F3 → F2）", fromNode: "J2", toNode: "J1", walkPath: [[1, 1], [2, 1], [3, 1]] }
        ),
        sluiceB: makeSluiceDef(
          "sluiceB",
          "分水闸 B（西坡水渠）",
          "z",
          [[0, 2], [0, 3]],
          { dir: "S", label: "↓ 向南流（F3 → F4）", fromNode: "J2", toNode: "J3", walkPath: [[1, 1], [1, 2], [1, 3], [1, 4]] },
          { dir: "N", label: "↑ 向北流（F4 → F3）", fromNode: "J3", toNode: "J2", walkPath: [[1, 4], [1, 3], [1, 2], [1, 1]] }
        ),
        sluiceC: makeSluiceDef(
          "sluiceC",
          "分水闸 C（南麓水渠）",
          "x",
          [[3, 5], [2, 5], [1, 5]],
          { dir: "W", label: "← 向西流（枢纽 → F4）", fromNode: "J0", toNode: "J3", walkPath: [[3, 4], [2, 4], [1, 4]] },
          { dir: "E", label: "→ 向东流（F4 → 枢纽）", fromNode: "J3", toNode: "J0", walkPath: [[1, 4], [2, 4], [3, 4]] }
        )
      }
    };
    const props = [
      { kind: "plank-bridge", at: { x: 4, y: 4 }, axis: "x" },
      { kind: "windmill", at: { x: 0, y: 1 }, facing: "E" },
      { kind: "house-blue", at: { x: 6, y: 6 }, facing: "N" },
      { kind: "house", at: { x: 4, y: 1 }, facing: "W" },
      { kind: "castle", at: { x: 6, y: 1 }, facing: "S" },
      { kind: "cannon", at: { x: 5, y: 1 }, facing: "W" },
      { kind: "target", at: { x: 6, y: 2 }, facing: "W" },
      { kind: "crates", at: { x: 8, y: 5 } },
      { kind: "crates", at: { x: 8, y: 6 } },
      { kind: "crates", at: { x: 5, y: 6 } },
      { kind: "crates", at: { x: 5, y: 7 } },
      { kind: "crates", at: { x: 6, y: 7 } },
      { kind: "crates", at: { x: 0, y: 4 } },
      { kind: "pines", at: { x: 4, y: 0 } },
      { kind: "pines", at: { x: 5, y: 0 } },
      { kind: "pines", at: { x: 6, y: 0 } },
      { kind: "pines", at: { x: 7, y: 0 } },
      { kind: "pines", at: { x: 7, y: 1 } },
      { kind: "pines", at: { x: 5, y: 2 } },
      { kind: "pines", at: { x: 7, y: 2 } },
      { kind: "pines", at: { x: 5, y: 3 } },
      { kind: "pines", at: { x: 6, y: 3 } },
      { kind: "pines", at: { x: 7, y: 3 } },
      { kind: "pines", at: { x: 6, y: 4 } },
      { kind: "pines", at: { x: 7, y: 4 } },
      { kind: "pines", at: { x: 4, y: 6 } },
      { kind: "pines", at: { x: 2, y: 6 } },
      { kind: "pines", at: { x: 1, y: 6 } },
      { kind: "pines", at: { x: 2, y: 7 } },
      { kind: "pines", at: { x: 3, y: 7 } },
      { kind: "pines", at: { x: 4, y: 7 } }
    ];
    return {
      title: "迁移 3 · 双丘阶梯分水农庄",
      variantName: "变体 2 · 朝西登阶山顶 4 块田",
      goal: "山顶 F3 坐落在 1 层阶梯高台上！从东南高台朝西出发，设定无回路全湿流向，过桥后沿北坡播 F1/F2、登阶播 F3、下阶播 F4。",
      grid,
      start,
      startDir,
      switchAt,
      gateAt,
      energy: 46,
      limit: DEFAULT_LIMIT,
      terrain: {
        version: "1.8",
        heights,
        stairs,
        portals: [],
        switches: [{ id: WATER_SWITCH_ID, at: switchAt }],
        gates: [{ id: WATER_GATE_ID, switchId: WATER_SWITCH_ID, at: gateAt }],
        oneWays: []
      },
      town: {
        version: VERSION_KEY,
        diorama: true,
        requireWaterGate: WATER_GATE_ID,
        zones,
        plots: toTownPlots(plotSpecs)
      },
      plotSpecs,
      canalNetwork,
      props,
      worldLabels: [
        { at: switchAt, text: "水闸 SW_WATER" },
        { at: { x: 4, y: 4 }, text: "跨溪木桥" },
        { at: { x: 1, y: 1 }, text: "1层山顶田 F3" },
        { at: { x: 0, y: 1 }, text: "风车磨坊" }
      ],
      refFields: { sluiceA: "W", sluiceB: "S", sluiceC: "W" },
      refCommands: [
        "move", "switch", "move", "right", "move", "left", "move", "move",
        "right", "move", "move", "plant", "move", "plant",
        "left", "move", "move", "plant",
        "left", "move", "move", "move", "plant"
      ],
      hints: [
        "这局起点在东南高台朝西，F3 在西北 1 层高台上（有石阶连接东侧 F2 与南侧 F4）。",
        "固定主渠向北润透 F1/F2；设置北坡向西（←）上高台润 F3、西坡向南（↓）下阶润 F4，南麓向西（←）从枢纽分水可避免回路。",
        "参考设置：A=← 向西、B=↓ 向南、C=← 向西。"
      ]
    };
  }

  function normalizePhaseVariant(phase, variant = 0) {
    const cleanPhase = phase === "challenge" ? "challenge" : "guided";
    const cleanVariant = cleanPhase === "challenge" ? (((Number(variant) || 0) % 3) + 3) % 3 : 0;
    return { phase: cleanPhase, variant: cleanVariant };
  }

  function scenario(phase, variant = 0) {
    const norm = normalizePhaseVariant(phase, variant);
    if (norm.phase !== "challenge") {
      return buildScenarioGuided();
    }
    if (norm.variant === 1) return buildScenarioVariant1();
    if (norm.variant === 2) return buildScenarioVariant2();
    return buildScenarioVariant0();
  }

  function sanitizeFields(rawFields, net) {
    const clean = {};
    for (const key of SLUICE_KEYS) {
      const sluice = net?.sluices?.[key];
      const val = typeof rawFields?.[key] === "string" ? rawFields[key].trim() : "";
      const valid = sluice && sluice.options.some((opt) => opt.value === val);
      clean[key] = valid ? val : "";
    }
    return clean;
  }

  function detectDirectedCycle(nodeIds, adj) {
    const color = new Map();
    for (const id of nodeIds) color.set(id, 0);

    function dfs(u) {
      color.set(u, 1);
      for (const v of adj.get(u) || []) {
        const state = color.get(v) || 0;
        if (state === 1) return true;
        if (state === 0 && dfs(v)) return true;
      }
      color.set(u, 2);
      return false;
    }

    for (const id of nodeIds) {
      if ((color.get(id) || 0) === 0 && dfs(id)) return true;
    }
    return false;
  }

  function evaluateCanalNetwork(specOrMission, fieldsInput) {
    const net = specOrMission?.canalNetwork || specOrMission?.townLessonMeta?.canalNetwork;
    const plotSpecs = specOrMission?.plotSpecs || specOrMission?.townLessonMeta?.plotSpecs || [];
    const fields = sanitizeFields(fieldsInput, net);
    const configured = SLUICE_KEYS.every((key) => Boolean(fields[key]));

    const nodeIds = Object.keys(net?.nodes || {});
    const adj = new Map(nodeIds.map((id) => [id, []]));
    const activeEdges = [];

    for (const seg of net?.fixedSegments || []) {
      if (adj.has(seg.fromNode) && adj.has(seg.toNode)) {
        adj.get(seg.fromNode).push(seg.toNode);
        activeEdges.push({
          segmentId: seg.id,
          fromNode: seg.fromNode,
          toNode: seg.toNode,
          flowDir: seg.flowDir,
          axis: seg.axis || "x",
          canalPoints: seg.canalPoints || [],
          oneWays: []
        });
      }
    }

    for (const key of SLUICE_KEYS) {
      const sluice = net?.sluices?.[key];
      if (!sluice) continue;
      const chosen = sluice.options.find((opt) => opt.value === fields[key]) || null;
      if (chosen && adj.has(chosen.fromNode) && adj.has(chosen.toNode)) {
        adj.get(chosen.fromNode).push(chosen.toNode);
        activeEdges.push({
          segmentId: key,
          fromNode: chosen.fromNode,
          toNode: chosen.toNode,
          flowDir: chosen.flowDir,
          axis: sluice.defaultAxis || "x",
          canalPoints: sluice.canalPoints || [],
          oneWays: chosen.oneWays || []
        });
      }
    }

    // Deterministic BFS from intake startNode
    const visited = new Set();
    const startNode = net?.startNode || "J0";
    if (adj.has(startNode)) {
      const queue = [startNode];
      visited.add(startNode);
      while (queue.length > 0) {
        const u = queue.shift();
        for (const v of adj.get(u) || []) {
          if (!visited.has(v)) {
            visited.add(v);
            queue.push(v);
          }
        }
      }
    }

    // Reachable subgraph cycle detection
    const reachableNodes = nodeIds.filter((id) => visited.has(id));
    const reachableAdj = new Map(reachableNodes.map((id) => [
      id,
      (adj.get(id) || []).filter((v) => visited.has(v))
    ]));
    const hasCycle = detectDirectedCycle(reachableNodes, reachableAdj);

    const irrigatedPlots = [];
    const dryPlots = [];
    for (const plot of plotSpecs) {
      if (visited.has(plot.fedBy)) irrigatedPlots.push(plot.id);
      else dryPlots.push(plot.id);
    }

    const canals = [];
    for (const seg of net?.fixedSegments || []) {
      const reached = visited.has(seg.fromNode);
      for (const pt of seg.canalPoints || []) {
        canals.push({
          segmentId: seg.id,
          at: { x: pt.x, y: pt.y },
          flowDir: seg.flowDir,
          axis: seg.axis || "x",
          reached,
          gateId: WATER_GATE_ID
        });
      }
    }
    for (const key of SLUICE_KEYS) {
      const sluice = net?.sluices?.[key];
      if (!sluice) continue;
      const chosen = sluice.options.find((opt) => opt.value === fields[key]) || null;
      const reached = Boolean(chosen && visited.has(chosen.fromNode));
      for (const pt of sluice.canalPoints || []) {
        canals.push({
          segmentId: key,
          at: { x: pt.x, y: pt.y },
          flowDir: chosen ? chosen.flowDir : null,
          axis: sluice.defaultAxis || "x",
          reached,
          gateId: WATER_GATE_ID
        });
      }
    }

    const oneWays = [];
    for (const key of SLUICE_KEYS) {
      const sluice = net?.sluices?.[key];
      if (!sluice) continue;
      const chosen = sluice.options.find((opt) => opt.value === fields[key]) || null;
      if (!chosen) continue;
      for (const edge of chosen.oneWays || []) {
        oneWays.push({
          segmentId: key,
          from: { x: edge.from.x, y: edge.from.y },
          to: { x: edge.to.x, y: edge.to.y }
        });
      }
    }

    return {
      configured,
      fields,
      irrigatedNodes: reachableNodes,
      dryNodes: nodeIds.filter((id) => !visited.has(id)),
      irrigatedPlots,
      dryPlots,
      allIrrigated: dryPlots.length === 0 && irrigatedPlots.length === plotSpecs.length,
      hasCycle,
      canals,
      oneWays
    };
  }

  function buildWorldProps(s, sim) {
    const canalProps = (sim?.canals || []).map((c) => {
      const prop = {
        kind: "canal",
        gateId: WATER_GATE_ID,
        at: { x: c.at.x, y: c.at.y }
      };
      if (c.flowDir) {
        prop.flowDir = c.flowDir;
      } else {
        prop.axis = c.axis || "x";
      }
      if (!c.reached) {
        prop.flowing = false;
      }
      return prop;
    });
    return [...canalProps, ...copy(s.props || [])];
  }

  function buildDioramaMeta(s, sim) {
    const findAll = (kind) => (s.props || []).filter((item) => item.kind === kind).map((item) => ({
      kind: item.kind,
      at: copy(item.at),
      axis: item.axis || "x",
      facing: item.facing || null
    }));
    const decor = (s.props || [])
      .filter((item) => !["plank-bridge", "windmill", "canal"].includes(item.kind))
      .map((item) => ({ kind: item.kind, at: copy(item.at), facing: item.facing || null }));
    return {
      title: s.title,
      variantName: s.variantName,
      switchAt: copy(s.switchAt),
      gateAt: copy(s.gateAt),
      bridges: findAll("plank-bridge"),
      windmills: findAll("windmill"),
      decor,
      plotSpecs: copy(s.plotSpecs),
      canalNetwork: copy(s.canalNetwork),
      canalSim: copy(sim),
      refFields: copy(s.refFields),
      refCommands: copy(s.refCommands)
    };
  }

  function draft(p) {
    p.townDrafts ||= {};
    const norm = normalizePhaseVariant(p.phase, p.variant);
    const taskKey = `${norm.phase}-${norm.variant}`;
    const s = scenario(norm.phase, norm.variant);
    if (!p.townDrafts[taskKey] || typeof p.townDrafts[taskKey] !== "object") {
      p.townDrafts[taskKey] = {
        commands: [],
        selected: null,
        nextId: 1,
        undo: null,
        fields: { sluiceA: "", sluiceB: "", sluiceC: "" }
      };
    }
    const d = p.townDrafts[taskKey];
    const cleanCommands = [];
    let nextId = 1;
    for (const item of Array.isArray(d.commands) ? d.commands.slice(0, MAX_LIMIT) : []) {
      const action = normalizeAction(item?.action);
      if (!action) continue;
      const rawId = Number(item?.id);
      const id = Number.isInteger(rawId) && rawId > 0 ? rawId : nextId;
      cleanCommands.push({ id, action });
      nextId = Math.max(nextId, id + 1);
    }
    d.commands = cleanCommands;
    d.nextId = Math.max(Number(d.nextId) || 1, nextId);
    if (!d.commands.some((c) => c.id === d.selected)) d.selected = null;
    if (d.undo !== null && typeof d.undo !== "object") d.undo = null;
    d.fields = sanitizeFields(d.fields, s.canalNetwork);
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

    const norm = normalizePhaseVariant(p.phase, p.variant);
    const s = scenario(norm.phase, norm.variant);
    const d = draft(p);
    const canalSim = evaluateCanalNetwork(s, d.fields);
    const limit = Number.isInteger(options?.limitOverride) && options.limitOverride > 0
      ? options.limitOverride
      : (Number.isInteger(base?.limitOverride) && base.limitOverride > 0 ? base.limitOverride : (s.limit || DEFAULT_LIMIT));
    const worldProps = buildWorldProps(s, canalSim);
    const townLessonMeta = buildDioramaMeta(s, canalSim);

    // Fingerprint Invariance Iron Law:
    // m.grid, m.terrain, m.semanticConstraints, m.town MUST depend ONLY on (phase, variant), never on d.fields!
    const m = {
      ...base,
      lessonNo: LESSON_NO,
      contentRevision: revision,
      lessonMode: "v23-town-canal-oneway",
      grid: s.grid.slice(),
      startOverride: copy(s.start),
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
      terrain: copy(s.terrain),
      town: copy(s.town),
      worldProps: copy(worldProps),
      worldLabels: copy(s.worldLabels),
      semanticConstraints: {
        capability: "canal-oneway-rule-design",
        limit,
        plotCount: s.town.plots.length,
        requireWaterGate: s.town.requireWaterGate,
        sluiceKeys: SLUICE_KEYS.slice()
      },
      faultDescriptor: null,
      townLessonMeta,
      early: {
        v18: true,
        independent: norm.phase === "challenge",
        repairing: false,
        requiresUpload: false,
        key: `${revision}-${norm.phase}-${norm.variant}`,
        title: s.title,
        goal: s.goal,
        rule: "先配置 3 个分水闸（不能有回路、不能让农田干涸），再编排 Nova 踩下 SW_WATER 开水闸，过桥下阶并沿单向箭头播完所有田。",
        phaseLabels: ["设计水渠与播种", "独立规则迁移"],
        mainStarter: [],
        functionStarter: [],
        faulty: [],
        targets: [],
        prediction: { options: [] },
        hints: s.hints.slice()
      }
    };

    const fp = E().fingerprint(m);
    m.early.fingerprint = fp;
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
    const sim = evaluateCanalNetwork(m, d?.fields);

    if (!preview && !sim.configured) {
      throw new Error("请先设置分水闸 A、B、C 的水渠流向，再点击运行。");
    }
    if (!preview && commands.length === 0) {
      throw new Error("请先从左侧点击指令卡，加入程序。");
    }
    if (!preview && commands.length > limit) {
      throw new Error(`最多放 ${limit} 张指令卡。`);
    }

    const lines = [];
    const steps = [];
    commands.forEach((cmd, index) => {
      const action = normalizeAction(cmd?.action);
      const spec = ACTIONS[action];
      if (!spec) throw new Error(`第 ${index + 1} 条指令无法识别。`);
      lines.push(spec.code);
      steps.push({
        id: `command-${cmd.id}`,
        commandId: cmd.id,
        index,
        kind: spec.kind,
        action,
        label: spec.label,
        code: spec.code,
        line: index + 1,
        endLine: index + 1
      });
    });

    return { source: lines.join("\n"), steps, canalSim: sim };
  }

  function program(m, d, preview = false) {
    return describeProgram(m, d, preview);
  }

  function source(m, d, preview = false) {
    return describeProgram(m, d, preview).source;
  }

  async function compile(m, d, Sk = root.Sk) {
    const desc = describeProgram(m, d, false);
    const sim = desc.canalSim;
    const runtimeTerrain = {
      ...copy(m.terrain),
      oneWays: copy(sim.oneWays.map((edge) => ({ from: edge.from, to: edge.to })))
    };

    const runtime = root.CodeQuestPythonRuntime.create({
      Sk,
      initialEnergy: m.energy,
      apiCallLimit: 240,
      allowedFunctions: ALLOWED_FUNCTIONS,
      town: m.town,
      world: {
        grid: m.grid,
        start: m.startOverride,
        startDir: m.startDir,
        required: m.required,
        targetPositions: m.targetPositions,
        terrain: runtimeTerrain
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
    execution.canalSim = copy(sim);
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
      gates: s.gates && typeof s.gates === "object" ? { ...s.gates } : {},
      town: s.town
        ? {
            requireWaterGate: s.town.requireWaterGate,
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

  function programModel(d, fields) {
    return {
      commands: (d?.commands || []).map((c) => ({ id: c.id, action: c.action })),
      fields: copy(fields || {})
    };
  }

  function assess(m, d, execution, assisted = false) {
    const rawEvents = execution?.events || [];
    const events = rawEvents.map((event) => ({ ...event, state: compactState(event.state) }));
    const sim = evaluateCanalNetwork(m, d?.fields);
    const gateId = m.town?.requireWaterGate || WATER_GATE_ID;
    const gateOpened = Boolean(execution?.finalState?.gates?.[gateId]);
    const plots = m.town?.plots || [];
    const finalPlots = execution?.finalState?.town?.plots || [];
    const seededPlots = finalPlots.filter((plot) => plot.state === "seeded");
    const wastedIds = finalPlots.filter((plot) => plot.state === "wasted").map((plot) => plot.id);
    const unseededIds = finalPlots.filter((plot) => plot.state !== "seeded").map((plot) => plot.id);
    const allSeeded = plots.length > 0
      && finalPlots.length === plots.length
      && seededPlots.length === plots.length;

    const worldSuccess = Boolean(!execution?.error && gateOpened && allSeeded);

    const switchEvents = events.filter((e) => e.type === "switch" && !e.failure);
    const plantEvents = events.filter((e) => e.type === "town-plant" && !e.repeat && !e.failure);

    const conceptSuccess = Boolean(
      sim.configured
      && !sim.hasCycle
      && sim.dryPlots.length === 0
      && sim.allIrrigated
      && gateOpened
      && switchEvents.length >= 1
      && plantEvents.length === plots.length
      && allSeeded
    );

    const failEvent = [...events].reverse().find(
      (e) => e.failure || e.failureKind || e.type === "collision-fail" || e.type === "fall" || e.type === "action-fail"
    );
    const errorCode = failEvent?.failure || failEvent?.failureKind || (failEvent?.type === "collision-fail" ? "collision-fail" : "");

    let failure = execution?.error || "";
    if (!failure && !gateOpened) {
      failure = "还没有打开高台总水闸 SW_WATER 放水。";
    } else if (!failure && !worldSuccess) {
      failure = unseededIds.length
        ? `还有 ${unseededIds.length} 块田没有播种（${unseededIds.join("、")}）。`
        : "还没有把全部农田播上种子。";
    } else if (!failure && !conceptSuccess) {
      if (!sim.configured) {
        failure = "请先配置完 A、B、C 三个分水闸方向。";
      } else if (sim.hasCycle) {
        failure = "水渠分流形成了闭合回路，水流会在环路打转，无法作为合格的单向灌溉网。";
      } else if (sim.dryPlots.length > 0) {
        failure = `水渠未流经全部农田，以下田块仍然干涸：${sim.dryPlots.join("、")}。`;
      } else {
        failure = "请确认开水闸并完整播完所有农田。";
      }
    }

    const model = programModel(d, sim.fields);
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
      canalEvidence: {
        waterGateId: gateId,
        waterGateOpen: gateOpened,
        switchCount: switchEvents.length,
        configured: sim.configured,
        fields: copy(sim.fields),
        irrigatedPlots: copy(sim.irrigatedPlots),
        dryPlots: copy(sim.dryPlots),
        hasCycle: Boolean(sim.hasCycle),
        allIrrigated: Boolean(sim.allIrrigated),
        oneWayCount: sim.oneWays.length,
        plotCount: plots.length,
        seededCount: seededPlots.length,
        wastedIds,
        unseededIds,
        windmillFast: allSeeded && sim.allIrrigated && !sim.hasCycle && gateOpened
      },
      source: execution?.source || "",
      events: copy(events),
      programModel: model,
      programVersion: E().canonical(model),
      ruleVersion: E().canonical({
        capability: "canal-oneway-rule-design",
        requireWaterGate: gateId
      }),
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
      fields: copy(d.fields),
      selected: d.selected,
      nextId: d.nextId
    };
  }

  function edit(m, p, { action, field, value, limitOverride } = {}) {
    const d = draft(p);
    const norm = normalizePhaseVariant(p.phase, p.variant);
    const s = scenario(norm.phase, norm.variant);
    const limit = Number.isInteger(limitOverride) && limitOverride > 0
      ? limitOverride
      : (Number.isInteger(m?.limit) && m.limit > 0 ? m.limit : DEFAULT_LIMIT);

    if (typeof field === "string" && SLUICE_KEYS.includes(field)) {
      const sluice = s.canalNetwork.sluices[field];
      const raw = typeof value === "string" ? value.trim() : "";
      const nextVal = sluice && sluice.options.some((opt) => opt.value === raw) ? raw : "";
      if (d.fields[field] === nextVal) return { reset: false, notice: "" };
      remember(d);
      d.fields[field] = nextVal;
      return { reset: true, notice: "" };
    }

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
        d.fields = sanitizeFields(d.undo.fields || d.fields, s.canalNetwork);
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
      const id = index >= 0 ? d.commands[index].id : d.nextId++;
      const item = { id, action: normalized };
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
      return `Nova 当前朝${DIR_LABELS[m.startDir] || "东"}：先配置 A、B、C 三处分水闸流向（无回路、全灌溉），再踩 SW_WATER 开总闸、过桥下阶顺箭头种完所有田！`;
    }
    if (attempt.errorCode === "dry-plot" || /还没放水|土地太干/.test(attempt.failure || "")) {
      return "水闸还没打开放水，土地太干变成枯草了！请先走到高台开关 SW_WATER 上运行『开水闸 activate_switch()』，再去农田播种。";
    }
    if (/单向通道|只能沿箭头通过/.test(attempt.failure || "")) {
      return "Nova 逆着水渠单向箭头硬闯被拦截了（这是单向通道，只能沿箭头通过）。请顺着水流方向前进，或调整上方分水闸流向。";
    }
    if (attempt.errorCode === "no-plot" || /这里不是田/.test(attempt.failure || "")) {
      return "Nova 在非田地格执行了播种。请对照俯视图上的『田』标记走到农田再运行 plant()。";
    }
    if (/当前位置没有开关/.test(attempt.failure || "")) {
      return "Nova 还没有站上总水闸开关 SW_WATER 就执行了『开水闸』。请先走到开关位置再激活。";
    }
    if (/高差之间没有相连台阶/.test(attempt.failure || "")) {
      return "高低梯田之间只能从相连台阶上下，请检查转向或步数。";
    }
    if (!attempt.worldSuccess) {
      if (attempt.canalEvidence?.waterGateOpen === false && !attempt.failure) {
        return "还没有打开高台总水闸 SW_WATER 放水。";
      }
      const unseeded = attempt.canalEvidence?.unseededIds || [];
      if (unseeded.length && !/撞上|跌落|高差|开关|单向/.test(attempt.failure || "")) {
        return `还有 ${unseeded.length} 块田没有播种（${unseeded.join("、")}）。`;
      }
      return attempt.failure || "任务还没有完成，请检查分水闸配置和执行路线。";
    }
    if (!attempt.success) {
      if (attempt.canalEvidence?.hasCycle) {
        return "虽然每块田都种完了，但当前分水闸配置形成了水渠回路！水流会打转停滞，请修改分水闸方向消除回路。";
      }
      if ((attempt.canalEvidence?.dryPlots || []).length > 0) {
        return `虽然 Nova 走完了农田，但水渠未流到 ${attempt.canalEvidence.dryPlots.join("、")}（干涸漏田）！请调整分水闸让水渠润透所有农田。`;
      }
      return attempt.failure || "水渠单向规则尚未通过，请检查分水闸配置。";
    }
    if (p.mastered) {
      return "本课已掌握！你已在不同阶梯水渠网中独立设计出无回路、全灌溉的单向水渠规则并完成播种！";
    }
    if (m.early?.independent) {
      return attempt.assisted || p.assisted
        ? "本图已完成，但当前指纹曾使用强提示。请点“换一个等价版本”独立完成以解锁掌握。"
        : "迁移完成！所有农田全湿润且无水渠回路，风车正在加速旋转！";
    }
    return attempt.assisted
      ? "构造完成！本图曾使用强提示，点“下一步：独立规则迁移”独立完成即可掌握。"
      : "构造完成！风车已加速旋转，点“下一步：独立规则迁移”挑战新阶梯水渠网。";
  }

  function authorCommands(phase, variant = 0) {
    const s = scenario(phase, variant);
    return (s.refCommands || []).map((action, index) => ({
      id: index + 1,
      action
    }));
  }

  function reference(m, p) {
    const norm = normalizePhaseVariant(p.phase, p.variant);
    const s = scenario(norm.phase, norm.variant);
    const d = draft(p);
    d.fields = copy(s.refFields);
    d.commands = authorCommands(norm.phase, norm.variant);
    d.selected = null;
    d.nextId = d.commands.length + 1;
    d.undo = null;
    E().expose(p, m, 3, true);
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
    render: (m, p, context) => root.CodeQuestTownV23Lesson07UI.render(m, p, context),
    builder: (m, p, context) => root.CodeQuestTownV23Lesson07UI.builder(m, p, context),
    edit,
    feedback,
    reference
  };

  root.CodeQuestTownV23Lesson07 = {
    LESSON_NO,
    VERSION_KEY,
    revision,
    DEFAULT_LIMIT,
    MAX_LIMIT,
    WATER_SWITCH_ID,
    WATER_GATE_ID,
    SLUICE_KEYS,
    ALLOWED_COMMANDS,
    ACTIONS,
    DIR_LABELS,
    scenario,
    evaluateCanalNetwork,
    authorCommands,
    program,
    describeProgram,
    ...adapter
  };

  root.CodeQuestStructuredLessons.registerVariant(VERSION_KEY, LESSON_NO, adapter);
})(typeof globalThis !== "undefined" ? globalThis : window);
