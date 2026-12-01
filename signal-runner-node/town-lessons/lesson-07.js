// 归属工单：10g · v2.2 第 7 课：挖水渠（单向规则与可行流向设计 · 课程适配器）
// PRD 第 5 节对应行：| 7 | 单向规则 | **挖水渠**：设定每段水渠流向，让水流到每块田 | — | 水实际流经所有田 | 流向形成回路 / 漏一块 |
(function (root) {
  "use strict";

  const LESSON_NO = 7;
  const revision = "2.2-07.1";
  const DEFAULT_LIMIT = 36;
  const MAX_LIMIT = 64;
  const WATER_SWITCH_ID = "SW_WATER";
  const WATER_GATE_ID = "G_WATER";
  const SLUICE_KEYS = ["sluiceA", "sluiceB", "sluiceC"];
  const ALLOWED = ["move", "left", "right", "switch", "plant"];

  const ACTIONS = {
    move: { label: "前进", code: "move()", kind: "move" },
    left: { label: "左转", code: "turn_left()", kind: "turn" },
    right: { label: "右转", code: "turn_right()", kind: "turn" },
    switch: { label: "开总水闸", code: "activate_switch()", kind: "logic" },
    plant: { label: "播种", code: "plant()", kind: "logic" }
  };

  const DIR_LABELS = { N: "北", E: "东", S: "南", W: "西" };
  const DIR_ARROWS = { N: "↑", E: "→", S: "↓", W: "←" };

  const E = () => root.CodeQuestEvidence;
  const copy = (value) => E().clone(value);

  function normalizeAction(value) {
    const raw = String(value || "").trim();
    if (raw === "turn_left") return "left";
    if (raw === "turn_right") return "right";
    if (raw === "activate_switch") return "switch";
    return ALLOWED.includes(raw) ? raw : null;
  }

  function makePlots(specs) {
    return specs.map(([id, x, y, canalNode]) => ({
      id,
      at: { x, y },
      state: "empty",
      ripe: false,
      canalNode
    }));
  }

  function makeGrid(width, height, { start, sandPoints = [], grassPoints = [] }) {
    const rows = Array.from({ length: height }, () => Array(width).fill("_"));
    for (let y = 1; y < height - 1; y += 1) {
      for (let x = 1; x < width - 1; x += 1) {
        rows[y][x] = "g";
      }
    }
    for (const [x, y] of grassPoints) {
      if (rows[y]?.[x] !== undefined) rows[y][x] = "g";
    }
    for (const [x, y] of sandPoints) {
      if (rows[y]?.[x] !== undefined) rows[y][x] = "s";
    }
    rows[start.y][start.x] = "S";
    return rows.map((row) => row.join(""));
  }

  function ringSandPoints(width, height, extras = []) {
    const pts = [];
    for (let x = 1; x <= width - 2; x += 1) {
      pts.push([x, 1], [x, height - 2]);
    }
    for (let y = 1; y <= height - 2; y += 1) {
      pts.push([1, y], [width - 2, y]);
    }
    for (const pt of extras) pts.push(pt);
    return pts;
  }

  function makeHeights(entries) {
    const out = {};
    for (const [x, y, h] of entries) {
      out[`${x},${y}`] = h;
    }
    return out;
  }

  function buildScenario({
    key,
    title,
    variantTitle,
    goal,
    width,
    height,
    start,
    startDir,
    switchAt,
    gateAt,
    highPoints,
    stairs,
    patrolSand,
    plotSpecs,
    canalNodes,
    sluices,
    sourceNodeId,
    outletNodeId,
    decor,
    refFields,
    refCommands,
    hints
  }) {
    const plots = makePlots(plotSpecs);
    const plotGrass = plotSpecs.map(([, x, y]) => [x, y]);
    const sandPoints = ringSandPoints(width, height, [
      [switchAt.x, switchAt.y],
      [gateAt.x, gateAt.y],
      ...patrolSand
    ]);
    const grid = makeGrid(width, height, {
      start,
      sandPoints,
      grassPoints: plotGrass
    });
    const heights = makeHeights([
      [start.x, start.y, 1],
      [switchAt.x, switchAt.y, 1],
      ...highPoints.map(([x, y]) => [x, y, 1])
    ]);
    const terrain = {
      version: "1.8",
      heights,
      stairs,
      portals: [],
      switches: [{ id: WATER_SWITCH_ID, at: { x: switchAt.x, y: switchAt.y } }],
      gates: [{ id: WATER_GATE_ID, switchId: WATER_SWITCH_ID, at: { x: gateAt.x, y: gateAt.y } }],
      oneWays: []
    };
    const sourceNode = canalNodes.find((n) => n.id === sourceNodeId);
    const worldLabels = [
      { at: { x: switchAt.x, y: switchAt.y }, text: "总水闸开关" },
      { at: { x: gateAt.x, y: gateAt.y }, text: "放水总闸" },
      ...(sourceNode ? [{ at: { x: sourceNode.at.x, y: sourceNode.at.y }, text: "水源进水口" }] : [])
    ];
    return {
      key,
      title,
      variantTitle,
      goal,
      grid,
      start,
      startDir,
      switchAt,
      gateAt,
      energy: 64,
      limit: DEFAULT_LIMIT,
      terrain,
      plots,
      canalNodes,
      sluices,
      sourceNodeId,
      outletNodeId,
      decor,
      worldLabels,
      refFields,
      refCommands,
      hints
    };
  }

  function scenario(phase, variant = 0) {
    if (phase === "challenge") {
      const idx = ((Number(variant) || 0) % 3 + 3) % 3;
      if (idx === 0) {
        // 变体 0：13x9 东来西灌三田网，起点 (11,1) 朝西 W，正确组合 W/W/S
        const patrolSand = [];
        for (let x = 2; x <= 9; x += 1) patrolSand.push([x, 2]);
        for (let y = 2; y <= 6; y += 1) patrolSand.push([2, y]);
        return buildScenario({
          key: "challenge-0",
          title: "挖水渠 · 东来西灌网",
          variantTitle: "东高台西灌水网（3 块田）",
          goal: "进水口移到了东侧！设定 3 个分水闸的流向，让水流经 F1、F2、F3 全部农田且不形成回路，再用 Nova 开总水闸并沿堤岸单向箭头播种。",
          width: 13,
          height: 9,
          start: { x: 11, y: 1 },
          startDir: "W",
          switchAt: { x: 10, y: 1 },
          gateAt: { x: 11, y: 2 },
          highPoints: [[10, 4], [10, 5], [10, 6]],
          stairs: [
            { from: { x: 10, y: 1 }, to: { x: 9, y: 1 } },
            { from: { x: 11, y: 1 }, to: { x: 11, y: 2 } }
          ],
          patrolSand,
          plotSpecs: [
            ["F1", 7, 2, "P1"],
            ["F2", 4, 2, "P2"],
            ["F3", 2, 4, "P3"]
          ],
          sourceNodeId: "SRC",
          outletNodeId: "OUT",
          canalNodes: [
            { id: "SRC", at: { x: 10, y: 3 }, kind: "source", flowDir: "W", to: "C0" },
            { id: "C0", at: { x: 9, y: 3 }, kind: "pipe", flowDir: "W", to: "A" },
            { id: "A", at: { x: 8, y: 3 }, kind: "sluice", sluiceId: "sluiceA" },
            { id: "P1", at: { x: 7, y: 3 }, kind: "pipe", flowDir: "W", to: "C1", irrigates: "F1" },
            { id: "C1", at: { x: 6, y: 3 }, kind: "pipe", flowDir: "W", to: "B" },
            { id: "B", at: { x: 5, y: 3 }, kind: "sluice", sluiceId: "sluiceB" },
            { id: "P2", at: { x: 4, y: 3 }, kind: "pipe", flowDir: "W", to: "C2", irrigates: "F2" },
            { id: "C2", at: { x: 3, y: 3 }, kind: "pipe", flowDir: "S", to: "P3" },
            { id: "P3", at: { x: 3, y: 4 }, kind: "pipe", flowDir: "S", to: "C", irrigates: "F3" },
            { id: "C", at: { x: 3, y: 5 }, kind: "sluice", sluiceId: "sluiceC" },
            { id: "OUT", at: { x: 3, y: 6 }, kind: "outlet", flowDir: "S", to: null },
            { id: "AB1", at: { x: 8, y: 4 }, kind: "pipe", flowDir: "W", to: "AB2" },
            { id: "AB2", at: { x: 7, y: 4 }, kind: "pipe", flowDir: "W", to: "AB3" },
            { id: "AB3", at: { x: 6, y: 4 }, kind: "pipe", flowDir: "W", to: "BB1" },
            { id: "BB1", at: { x: 5, y: 4 }, kind: "pipe", flowDir: "W", to: "BB2" },
            { id: "BB2", at: { x: 4, y: 4 }, kind: "pipe", flowDir: "W", to: "P3" },
            { id: "R1", at: { x: 4, y: 5 }, kind: "pipe", flowDir: "E", to: "R2" },
            { id: "R2", at: { x: 5, y: 5 }, kind: "pipe", flowDir: "E", to: "R3" },
            { id: "R3", at: { x: 6, y: 5 }, kind: "pipe", flowDir: "E", to: "R4" },
            { id: "R4", at: { x: 7, y: 5 }, kind: "pipe", flowDir: "E", to: "R5" },
            { id: "R5", at: { x: 8, y: 5 }, kind: "pipe", flowDir: "E", to: "R6" },
            { id: "R6", at: { x: 9, y: 5 }, kind: "pipe", flowDir: "N", to: "R7" },
            { id: "R7", at: { x: 9, y: 4 }, kind: "pipe", flowDir: "N", to: "C0" }
          ],
          sluices: {
            sluiceA: {
              label: "水闸 A（东分水口）",
              nodeId: "A",
              options: [
                {
                  value: "S",
                  label: "S · 向南直插旁路（跳过 F1、F2）",
                  flowDir: "S",
                  to: "AB1",
                  oneWay: { from: { x: 7, y: 2 }, to: { x: 8, y: 2 } }
                },
                {
                  value: "W",
                  label: "W · 向西流经 F1 农田",
                  flowDir: "W",
                  to: "P1",
                  oneWay: { from: { x: 8, y: 2 }, to: { x: 7, y: 2 } }
                }
              ]
            },
            sluiceB: {
              label: "水闸 B（中段分水口）",
              nodeId: "B",
              options: [
                {
                  value: "S",
                  label: "S · 向南切直（绕开 F2）",
                  flowDir: "S",
                  to: "BB1",
                  oneWay: { from: { x: 4, y: 2 }, to: { x: 5, y: 2 } }
                },
                {
                  value: "W",
                  label: "W · 向西流经 F2 再南下 F3",
                  flowDir: "W",
                  to: "P2",
                  oneWay: { from: { x: 5, y: 2 }, to: { x: 4, y: 2 } }
                }
              ]
            },
            sluiceC: {
              label: "水闸 C（西南尾闸）",
              nodeId: "C",
              options: [
                {
                  value: "E",
                  label: "E · 向东折返进水总渠",
                  flowDir: "E",
                  to: "R1",
                  oneWay: { from: { x: 2, y: 4 }, to: { x: 2, y: 3 } }
                },
                {
                  value: "S",
                  label: "S · 向南排入下游排水口",
                  flowDir: "S",
                  to: "OUT",
                  oneWay: { from: { x: 2, y: 3 }, to: { x: 2, y: 4 } }
                }
              ]
            }
          },
          decor: [
            { kind: "windmill", at: { x: 10, y: 4 }, facing: "W" },
            { kind: "house-blue", at: { x: 10, y: 5 }, facing: "W" },
            { kind: "pines", at: { x: 10, y: 6 } }
          ],
          refFields: { sluiceA: "W", sluiceB: "W", sluiceC: "S" },
          refCommands: [
            "move", "switch", "move",
            "left", "move", "right",
            "move", "move", "plant",
            "move", "move", "move", "plant",
            "move", "move", "left",
            "move", "move", "plant"
          ],
          hints: [
            "这次水源在东侧：水流需要先经过最东边的 F1，再往西经过 F2，最后南下经过 F3。",
            "如果水闸 C 选向东，水流会绕回进水总渠形成闭环；选向南才能安全排水且不漏田。",
            "局部参考：水闸设 A=向西(W)、B=向西(W)、C=向南(S)；Nova 先向前开总水闸，下台阶沿北堤向西播 F1、F2 再向南播 F3。"
          ]
        });
      }

      if (idx === 1) {
        // 变体 1：12x12 南北纵贯四田网，起点 (1,1) 朝南 S，正确组合 S/S/E
        const patrolSand = [];
        for (let y = 3; y <= 9; y += 1) patrolSand.push([2, y]);
        for (let x = 2; x <= 9; x += 1) patrolSand.push([x, 9]);
        return buildScenario({
          key: "challenge-1",
          title: "挖水渠 · 纵贯四田网",
          variantTitle: "南北纵贯水网（4 块田）",
          goal: "农田扩展到 4 块（F1–F4）！设定 3 个分水闸让水流经西岸 F1、F2 并东折灌溉 F3、F4，无回路后用 Nova 开总水闸并逐块播种。",
          width: 12,
          height: 12,
          start: { x: 1, y: 1 },
          startDir: "S",
          switchAt: { x: 1, y: 2 },
          gateAt: { x: 2, y: 1 },
          highPoints: [[5, 5], [6, 5], [7, 5]],
          stairs: [
            { from: { x: 1, y: 2 }, to: { x: 1, y: 3 } },
            { from: { x: 1, y: 1 }, to: { x: 2, y: 1 } }
          ],
          patrolSand,
          plotSpecs: [
            ["F1", 2, 5, "P1"],
            ["F2", 2, 8, "P2"],
            ["F3", 5, 9, "P3"],
            ["F4", 7, 9, "P4"]
          ],
          sourceNodeId: "SRC",
          outletNodeId: "OUT",
          canalNodes: [
            { id: "SRC", at: { x: 3, y: 2 }, kind: "source", flowDir: "S", to: "C0" },
            { id: "C0", at: { x: 3, y: 3 }, kind: "pipe", flowDir: "S", to: "A" },
            { id: "A", at: { x: 3, y: 4 }, kind: "sluice", sluiceId: "sluiceA" },
            { id: "P1", at: { x: 3, y: 5 }, kind: "pipe", flowDir: "S", to: "C1", irrigates: "F1" },
            { id: "C1", at: { x: 3, y: 6 }, kind: "pipe", flowDir: "S", to: "B" },
            { id: "B", at: { x: 3, y: 7 }, kind: "sluice", sluiceId: "sluiceB" },
            { id: "P2", at: { x: 3, y: 8 }, kind: "pipe", flowDir: "E", to: "C2", irrigates: "F2" },
            { id: "C2", at: { x: 4, y: 8 }, kind: "pipe", flowDir: "E", to: "P3" },
            { id: "P3", at: { x: 5, y: 8 }, kind: "pipe", flowDir: "E", to: "C3", irrigates: "F3" },
            { id: "C3", at: { x: 6, y: 8 }, kind: "pipe", flowDir: "E", to: "P4" },
            { id: "P4", at: { x: 7, y: 8 }, kind: "pipe", flowDir: "E", to: "C", irrigates: "F4" },
            { id: "C", at: { x: 8, y: 8 }, kind: "sluice", sluiceId: "sluiceC" },
            { id: "OUT", at: { x: 9, y: 8 }, kind: "outlet", flowDir: "E", to: null },
            { id: "AB1", at: { x: 4, y: 4 }, kind: "pipe", flowDir: "S", to: "AB2" },
            { id: "AB2", at: { x: 4, y: 5 }, kind: "pipe", flowDir: "S", to: "AB3" },
            { id: "AB3", at: { x: 4, y: 6 }, kind: "pipe", flowDir: "S", to: "BB1" },
            { id: "BB1", at: { x: 4, y: 7 }, kind: "pipe", flowDir: "S", to: "C2" },
            { id: "R1", at: { x: 8, y: 7 }, kind: "pipe", flowDir: "N", to: "R2" },
            { id: "R2", at: { x: 8, y: 6 }, kind: "pipe", flowDir: "N", to: "R3" },
            { id: "R3", at: { x: 8, y: 5 }, kind: "pipe", flowDir: "N", to: "R4" },
            { id: "R4", at: { x: 8, y: 4 }, kind: "pipe", flowDir: "N", to: "R5" },
            { id: "R5", at: { x: 8, y: 3 }, kind: "pipe", flowDir: "W", to: "R6" },
            { id: "R6", at: { x: 7, y: 3 }, kind: "pipe", flowDir: "W", to: "R7" },
            { id: "R7", at: { x: 6, y: 3 }, kind: "pipe", flowDir: "W", to: "R8" },
            { id: "R8", at: { x: 5, y: 3 }, kind: "pipe", flowDir: "W", to: "R9" },
            { id: "R9", at: { x: 4, y: 3 }, kind: "pipe", flowDir: "W", to: "C0" }
          ],
          sluices: {
            sluiceA: {
              label: "水闸 A（北侧分水口）",
              nodeId: "A",
              options: [
                {
                  value: "E",
                  label: "E · 向东跨入中支渠（跳过 F1、F2）",
                  flowDir: "E",
                  to: "AB1",
                  oneWay: { from: { x: 2, y: 5 }, to: { x: 2, y: 4 } }
                },
                {
                  value: "S",
                  label: "S · 向南流经 F1 农田",
                  flowDir: "S",
                  to: "P1",
                  oneWay: { from: { x: 2, y: 4 }, to: { x: 2, y: 5 } }
                }
              ]
            },
            sluiceB: {
              label: "水闸 B（西南分水口）",
              nodeId: "B",
              options: [
                {
                  value: "S",
                  label: "S · 向南浇灌 F2 并东转 F3、F4",
                  flowDir: "S",
                  to: "P2",
                  oneWay: { from: { x: 2, y: 7 }, to: { x: 2, y: 8 } }
                },
                {
                  value: "E",
                  label: "E · 向东切入南支渠（漏掉 F2）",
                  flowDir: "E",
                  to: "BB1",
                  oneWay: { from: { x: 2, y: 8 }, to: { x: 2, y: 7 } }
                }
              ]
            },
            sluiceC: {
              label: "水闸 C（东南尾闸）",
              nodeId: "C",
              options: [
                {
                  value: "N",
                  label: "N · 向北回流进上游总渠",
                  flowDir: "N",
                  to: "R1",
                  oneWay: { from: { x: 7, y: 9 }, to: { x: 6, y: 9 } }
                },
                {
                  value: "E",
                  label: "E · 向东排入外河排水口",
                  flowDir: "E",
                  to: "OUT",
                  oneWay: { from: { x: 6, y: 9 }, to: { x: 7, y: 9 } }
                }
              ]
            }
          },
          decor: [
            { kind: "windmill", at: { x: 5, y: 5 }, facing: "S" },
            { kind: "house", at: { x: 6, y: 5 }, facing: "S" },
            { kind: "pines", at: { x: 7, y: 5 } }
          ],
          refFields: { sluiceA: "S", sluiceB: "S", sluiceC: "E" },
          refCommands: [
            "move", "switch", "move",
            "left", "move", "right",
            "move", "move", "plant",
            "move", "move", "move", "plant",
            "move", "left",
            "move", "move", "move", "plant",
            "move", "move", "plant"
          ],
          hints: [
            "顺着西侧纵向主渠看：水闸 A、B 都要朝南才能依次流过 F1 和 F2，再拐向东边的 F3 与 F4。",
            "若水闸 C 选向北，水会顺着东侧回流渠回到水闸 A 上方形成回路。",
            "局部参考：水闸设 A=向南(S)、B=向南(S)、C=向东(E)；Nova 开总水闸后先向南种完 F1、F2，再向东种完 F3、F4。"
          ]
        });
      }

      // 变体 2：12x12 南水北调四田网，起点 (1,10) 朝北 N，正确组合 N/N/S
      const patrolSand = [];
      for (let y = 2; y <= 9; y += 1) patrolSand.push([2, y], [9, y]);
      for (let x = 2; x <= 9; x += 1) patrolSand.push([x, 2]);
      return buildScenario({
        key: "challenge-2",
        title: "挖水渠 · 南水北调网",
        variantTitle: "南起北转四田水网（4 块田）",
        goal: "水源在西南角！设定 3 个分水闸，让水流北上经 F1、F2，再向东经 F3、南下 F4 且不形成回路，随后用 Nova 开总水闸并种满 4 块田。",
        width: 12,
        height: 12,
        start: { x: 1, y: 10 },
        startDir: "N",
        switchAt: { x: 1, y: 9 },
        gateAt: { x: 2, y: 10 },
        highPoints: [[5, 5], [6, 5], [7, 5]],
        stairs: [
          { from: { x: 1, y: 9 }, to: { x: 1, y: 8 } },
          { from: { x: 1, y: 10 }, to: { x: 2, y: 10 } }
        ],
        patrolSand,
        plotSpecs: [
          ["F1", 2, 6, "P1"],
          ["F2", 2, 3, "P2"],
          ["F3", 6, 2, "P3"],
          ["F4", 9, 6, "P4"]
        ],
        sourceNodeId: "SRC",
        outletNodeId: "OUT",
        canalNodes: [
          { id: "SRC", at: { x: 3, y: 9 }, kind: "source", flowDir: "N", to: "C0" },
          { id: "C0", at: { x: 3, y: 8 }, kind: "pipe", flowDir: "N", to: "A" },
          { id: "A", at: { x: 3, y: 7 }, kind: "sluice", sluiceId: "sluiceA" },
          { id: "P1", at: { x: 3, y: 6 }, kind: "pipe", flowDir: "N", to: "C1", irrigates: "F1" },
          { id: "C1", at: { x: 3, y: 5 }, kind: "pipe", flowDir: "N", to: "B" },
          { id: "B", at: { x: 3, y: 4 }, kind: "sluice", sluiceId: "sluiceB" },
          { id: "P2", at: { x: 3, y: 3 }, kind: "pipe", flowDir: "E", to: "C2", irrigates: "F2" },
          { id: "C2", at: { x: 4, y: 3 }, kind: "pipe", flowDir: "E", to: "C3" },
          { id: "C3", at: { x: 5, y: 3 }, kind: "pipe", flowDir: "E", to: "P3" },
          { id: "P3", at: { x: 6, y: 3 }, kind: "pipe", flowDir: "E", to: "C4", irrigates: "F3" },
          { id: "C4", at: { x: 7, y: 3 }, kind: "pipe", flowDir: "E", to: "C5" },
          { id: "C5", at: { x: 8, y: 3 }, kind: "pipe", flowDir: "S", to: "C6" },
          { id: "C6", at: { x: 8, y: 4 }, kind: "pipe", flowDir: "S", to: "C7" },
          { id: "C7", at: { x: 8, y: 5 }, kind: "pipe", flowDir: "S", to: "P4" },
          { id: "P4", at: { x: 8, y: 6 }, kind: "pipe", flowDir: "S", to: "C", irrigates: "F4" },
          { id: "C", at: { x: 8, y: 7 }, kind: "sluice", sluiceId: "sluiceC" },
          { id: "OUT", at: { x: 8, y: 8 }, kind: "outlet", flowDir: "S", to: null },
          { id: "AB1", at: { x: 4, y: 7 }, kind: "pipe", flowDir: "N", to: "AB2" },
          { id: "AB2", at: { x: 4, y: 6 }, kind: "pipe", flowDir: "N", to: "AB3" },
          { id: "AB3", at: { x: 4, y: 5 }, kind: "pipe", flowDir: "N", to: "BB1" },
          { id: "BB1", at: { x: 4, y: 4 }, kind: "pipe", flowDir: "N", to: "C2" },
          { id: "R1", at: { x: 7, y: 7 }, kind: "pipe", flowDir: "S", to: "R2" },
          { id: "R2", at: { x: 7, y: 8 }, kind: "pipe", flowDir: "W", to: "R3" },
          { id: "R3", at: { x: 6, y: 8 }, kind: "pipe", flowDir: "W", to: "R4" },
          { id: "R4", at: { x: 5, y: 8 }, kind: "pipe", flowDir: "W", to: "R5" },
          { id: "R5", at: { x: 4, y: 8 }, kind: "pipe", flowDir: "W", to: "C0" }
        ],
        sluices: {
          sluiceA: {
            label: "水闸 A（西南分水口）",
            nodeId: "A",
            options: [
              {
                value: "N",
                label: "N · 向北直上流经 F1",
                flowDir: "N",
                to: "P1",
                oneWay: { from: { x: 2, y: 7 }, to: { x: 2, y: 6 } }
              },
              {
                value: "E",
                label: "E · 向东切入内渠（跳过 F1、F2）",
                flowDir: "E",
                to: "AB1",
                oneWay: { from: { x: 2, y: 6 }, to: { x: 2, y: 7 } }
              }
            ]
          },
          sluiceB: {
            label: "水闸 B（西北分水口）",
            nodeId: "B",
            options: [
              {
                value: "E",
                label: "E · 提前向东折返（漏掉 F2）",
                flowDir: "E",
                to: "BB1",
                oneWay: { from: { x: 2, y: 3 }, to: { x: 2, y: 4 } }
              },
              {
                value: "N",
                label: "N · 向北流经 F2 再向东到 F3",
                flowDir: "N",
                to: "P2",
                oneWay: { from: { x: 2, y: 4 }, to: { x: 2, y: 3 } }
              }
            ]
          },
          sluiceC: {
            label: "水闸 C（东南尾闸）",
            nodeId: "C",
            options: [
              {
                value: "W",
                label: "W · 向西倒灌回西南进水口",
                flowDir: "W",
                to: "R1",
                oneWay: { from: { x: 9, y: 6 }, to: { x: 9, y: 5 } }
              },
              {
                value: "S",
                label: "S · 向南排入南侧排水渠",
                flowDir: "S",
                to: "OUT",
                oneWay: { from: { x: 9, y: 5 }, to: { x: 9, y: 6 } }
              }
            ]
          }
        },
        decor: [
          { kind: "windmill", at: { x: 5, y: 5 }, facing: "S" },
          { kind: "house-blue", at: { x: 6, y: 5 }, facing: "N" },
          { kind: "crates", at: { x: 7, y: 5 } }
        ],
        refFields: { sluiceA: "N", sluiceB: "N", sluiceC: "S" },
        refCommands: [
          "move", "switch", "move",
          "right", "move", "left",
          "move", "move", "plant",
          "move", "move", "move", "plant",
          "move", "right",
          "move", "move", "move", "move", "plant",
          "move", "move", "move", "right",
          "move", "move", "move", "move", "plant"
        ],
        hints: [
          "水流从西南往上走，需要连续经过 F1、F2 两块西岸田再向东到达 F3 与 F4。",
          "如果水闸 C 选向西，水流会穿过南端暗渠回到起点上方形成闭环；选向南排水才能通过。",
          "局部参考：水闸设 A=向北(N)、B=向北(N)、C=向南(S)；Nova 开总水闸后先北上种 F1、F2，再东行种 F3、南下种 F4。"
        ]
      });
    }

    // 引导阶段（guided）：13x9 西来东灌三田网，起点 (1,1) 朝东 E，正确组合 E/E/S
    const patrolSand = [];
    for (let x = 3; x <= 10; x += 1) patrolSand.push([x, 2]);
    for (let y = 2; y <= 6; y += 1) patrolSand.push([10, y]);
    return buildScenario({
      key: "guided-0",
      title: "挖水渠 · 单向流向设计",
      variantTitle: "西来东灌三田水网（3 块田）",
      goal: "先在上方设定 3 个分水闸的水流方向，让水从进水口顺流流经 F1、F2、F3 全部农田且不形成回路；再编程让 Nova 开总水闸并顺着单向箭头播种！",
      width: 13,
      height: 9,
      start: { x: 1, y: 1 },
      startDir: "E",
      switchAt: { x: 2, y: 1 },
      gateAt: { x: 1, y: 2 },
      highPoints: [[2, 4], [2, 5], [2, 6]],
      stairs: [
        { from: { x: 2, y: 1 }, to: { x: 3, y: 1 } },
        { from: { x: 1, y: 1 }, to: { x: 1, y: 2 } }
      ],
      patrolSand,
      plotSpecs: [
        ["F1", 5, 2, "P1"],
        ["F2", 8, 2, "P2"],
        ["F3", 10, 4, "P3"]
      ],
      sourceNodeId: "SRC",
      outletNodeId: "OUT",
      canalNodes: [
        { id: "SRC", at: { x: 2, y: 3 }, kind: "source", flowDir: "E", to: "C0" },
        { id: "C0", at: { x: 3, y: 3 }, kind: "pipe", flowDir: "E", to: "A" },
        { id: "A", at: { x: 4, y: 3 }, kind: "sluice", sluiceId: "sluiceA" },
        { id: "P1", at: { x: 5, y: 3 }, kind: "pipe", flowDir: "E", to: "C1", irrigates: "F1" },
        { id: "C1", at: { x: 6, y: 3 }, kind: "pipe", flowDir: "E", to: "B" },
        { id: "B", at: { x: 7, y: 3 }, kind: "sluice", sluiceId: "sluiceB" },
        { id: "P2", at: { x: 8, y: 3 }, kind: "pipe", flowDir: "E", to: "C2", irrigates: "F2" },
        { id: "C2", at: { x: 9, y: 3 }, kind: "pipe", flowDir: "S", to: "P3" },
        { id: "P3", at: { x: 9, y: 4 }, kind: "pipe", flowDir: "S", to: "C", irrigates: "F3" },
        { id: "C", at: { x: 9, y: 5 }, kind: "sluice", sluiceId: "sluiceC" },
        { id: "OUT", at: { x: 9, y: 6 }, kind: "outlet", flowDir: "S", to: null },
        { id: "AB1", at: { x: 4, y: 4 }, kind: "pipe", flowDir: "E", to: "AB2" },
        { id: "AB2", at: { x: 5, y: 4 }, kind: "pipe", flowDir: "E", to: "AB3" },
        { id: "AB3", at: { x: 6, y: 4 }, kind: "pipe", flowDir: "E", to: "BB1" },
        { id: "BB1", at: { x: 7, y: 4 }, kind: "pipe", flowDir: "E", to: "BB2" },
        { id: "BB2", at: { x: 8, y: 4 }, kind: "pipe", flowDir: "E", to: "P3" },
        { id: "R1", at: { x: 8, y: 5 }, kind: "pipe", flowDir: "W", to: "R2" },
        { id: "R2", at: { x: 7, y: 5 }, kind: "pipe", flowDir: "W", to: "R3" },
        { id: "R3", at: { x: 6, y: 5 }, kind: "pipe", flowDir: "W", to: "R4" },
        { id: "R4", at: { x: 5, y: 5 }, kind: "pipe", flowDir: "W", to: "R5" },
        { id: "R5", at: { x: 4, y: 5 }, kind: "pipe", flowDir: "W", to: "R6" },
        { id: "R6", at: { x: 3, y: 5 }, kind: "pipe", flowDir: "N", to: "R7" },
        { id: "R7", at: { x: 3, y: 4 }, kind: "pipe", flowDir: "N", to: "C0" }
      ],
      sluices: {
        sluiceA: {
          label: "水闸 A（西分水口）",
          nodeId: "A",
          options: [
            {
              value: "E",
              label: "E · 向东流经 F1 农田",
              flowDir: "E",
              to: "P1",
              oneWay: { from: { x: 4, y: 2 }, to: { x: 5, y: 2 } }
            },
            {
              value: "S",
              label: "S · 向南切入旁路（跳过 F1、F2）",
              flowDir: "S",
              to: "AB1",
              oneWay: { from: { x: 5, y: 2 }, to: { x: 4, y: 2 } }
            }
          ]
        },
        sluiceB: {
          label: "水闸 B（中段分水口）",
          nodeId: "B",
          options: [
            {
              value: "S",
              label: "S · 向南绕开 F2 农田",
              flowDir: "S",
              to: "BB1",
              oneWay: { from: { x: 8, y: 2 }, to: { x: 7, y: 2 } }
            },
            {
              value: "E",
              label: "E · 向东流经 F2 再南下 F3",
              flowDir: "E",
              to: "P2",
              oneWay: { from: { x: 7, y: 2 }, to: { x: 8, y: 2 } }
            }
          ]
        },
        sluiceC: {
          label: "水闸 C（东南尾闸）",
          nodeId: "C",
          options: [
            {
              value: "W",
              label: "W · 向西倒流回进水总渠",
              flowDir: "W",
              to: "R1",
              oneWay: { from: { x: 10, y: 4 }, to: { x: 10, y: 3 } }
            },
            {
              value: "S",
              label: "S · 向南排入下游排水口",
              flowDir: "S",
              to: "OUT",
              oneWay: { from: { x: 10, y: 3 }, to: { x: 10, y: 4 } }
            }
          ]
        }
      },
      decor: [
        { kind: "windmill", at: { x: 2, y: 4 }, facing: "E" },
        { kind: "house", at: { x: 2, y: 5 }, facing: "E" },
        { kind: "pines", at: { x: 2, y: 6 } }
      ],
      refFields: { sluiceA: "E", sluiceB: "E", sluiceC: "S" },
      refCommands: [
        "move", "switch", "move",
        "right", "move", "left",
        "move", "move", "plant",
        "move", "move", "move", "plant",
        "move", "move", "right",
        "move", "move", "plant"
      ],
      hints: [
        "先看水闸选框：水从西边进水口出发，必须依次经过 F1、F2、F3；若某段水渠显示棕色干涸卵石底，说明水流没有到达那里。",
        "水闸不仅决定水流能否到齐所有农田（且不能形成回路），还会把堤岸变成对应方向的单向通道；Nova 必须先踩开关放水再播种。",
        "局部示例：水闸设 A=向东(E)、B=向东(E)、C=向南(S)；Nova 前进到开关执行 activate_switch()，下台阶顺着北岸与东岸箭头依次对 F1、F2、F3 执行 plant()。"
      ]
    });
  }

  function simulateCanalNetwork(s, rawFields = {}) {
    const fields = {
      sluiceA: rawFields?.sluiceA || "",
      sluiceB: rawFields?.sluiceB || "",
      sluiceC: rawFields?.sluiceC || ""
    };
    const nodesById = new Map();
    for (const node of s.canalNodes || []) {
      nodesById.set(node.id, node);
    }

    const activeOut = new Map();
    const activeOneWays = [];
    const chosenFlowDirs = new Map();

    for (const node of s.canalNodes || []) {
      if (node.kind === "sluice") {
        const spec = s.sluices?.[node.sluiceId];
        const selected = spec?.options?.find((opt) => opt.value === fields[node.sluiceId]) || null;
        if (selected) {
          activeOut.set(node.id, selected.to || null);
          chosenFlowDirs.set(node.id, selected.flowDir);
          if (selected.oneWay) {
            activeOneWays.push({
              sluiceId: node.sluiceId,
              dir: selected.flowDir,
              from: { x: selected.oneWay.from.x, y: selected.oneWay.from.y },
              to: { x: selected.oneWay.to.x, y: selected.oneWay.to.y }
            });
          }
        } else {
          activeOut.set(node.id, null);
          chosenFlowDirs.set(node.id, null);
        }
      } else {
        activeOut.set(node.id, node.to || null);
        chosenFlowDirs.set(node.id, node.flowDir || null);
      }
    }

    // 确定性 BFS：从水源进水口沿所选有向边计算可达水渠节点
    const reachableSet = new Set();
    const bfsOrder = [];
    if (s.sourceNodeId && nodesById.has(s.sourceNodeId)) {
      const queue = [s.sourceNodeId];
      reachableSet.add(s.sourceNodeId);
      while (queue.length > 0) {
        const cur = queue.shift();
        bfsOrder.push(cur);
        const nxt = activeOut.get(cur);
        if (nxt && nodesById.has(nxt) && !reachableSet.has(nxt)) {
          reachableSet.add(nxt);
          queue.push(nxt);
        }
      }
    }

    // 3 色 DFS 从水源出发精准检测是否存在有向回路
    const color = new Map();
    const stack = [];
    let hasCycle = false;
    let cycleNodes = [];
    const dfs = (u) => {
      color.set(u, 1);
      stack.push(u);
      const v = activeOut.get(u);
      if (v && nodesById.has(v)) {
        const c = color.get(v) || 0;
        if (c === 1) {
          hasCycle = true;
          const idx = stack.indexOf(v);
          cycleNodes = idx >= 0 ? [...stack.slice(idx), v] : [u, v];
        } else if (c === 0) {
          dfs(v);
        }
      }
      stack.pop();
      color.set(u, 2);
    };
    if (s.sourceNodeId && nodesById.has(s.sourceNodeId)) {
      dfs(s.sourceNodeId);
    }

    const irrigatedPlots = [];
    const dryPlots = [];
    for (const plot of s.plots || []) {
      if (reachableSet.has(plot.canalNode)) {
        irrigatedPlots.push(plot.id);
      } else {
        dryPlots.push(plot.id);
      }
    }

    const canals = (s.canalNodes || []).map((node) => {
      const flowing = reachableSet.has(node.id);
      const flowDir = chosenFlowDirs.get(node.id) || null;
      return {
        id: node.id,
        kind: node.kind,
        sluiceId: node.sluiceId || null,
        irrigates: node.irrigates || null,
        at: { x: node.at.x, y: node.at.y },
        gateId: WATER_GATE_ID,
        flowDir,
        flowing
      };
    });

    const cycleLabel = cycleNodes.length
      ? cycleNodes.map((id) => {
          const n = nodesById.get(id);
          return n?.sluiceId ? n.sluiceId.replace("sluice", "闸") : id;
        }).join("→")
      : "";

    return {
      fields,
      allSelected: SLUICE_KEYS.every((k) => Boolean(fields[k])),
      reachableNodes: bfsOrder,
      irrigatedPlots,
      dryPlots,
      hasCycle,
      cycleNodes,
      cycleLabel,
      oneWays: activeOneWays.map(({ from, to }) => ({ from, to })),
      sluiceOneWays: activeOneWays,
      canals
    };
  }

  function resolveScenarioForMission(m) {
    const key = String(m?.early?.key || "");
    const match = key.match(/challenge-(\d+)$/);
    if (match) return scenario("challenge", Number(match[1]));
    return scenario("guided", 0);
  }

  function buildSceneProps(s, canalSim) {
    const props = [];
    for (const c of canalSim.canals) {
      props.push({
        kind: "canal",
        gateId: WATER_GATE_ID,
        at: { x: c.at.x, y: c.at.y },
        ...(c.flowDir ? { flowDir: c.flowDir } : {}),
        flowing: Boolean(c.flowing)
      });
    }
    for (const item of s.decor || []) {
      props.push(copy(item));
    }
    return props;
  }

  function sluiceOptionValues(s, field) {
    return (s?.sluices?.[field]?.options || []).map((opt) => opt.value);
  }

  function programModel(d) {
    return {
      commands: (d?.commands || []).map((c) => ({ action: c.action })),
      fields: {
        sluiceA: d?.fields?.sluiceA || "",
        sluiceB: d?.fields?.sluiceB || "",
        sluiceC: d?.fields?.sluiceC || ""
      }
    };
  }

  function draft(p) {
    const taskKey = `${p.phase}-${p.variant}`;
    p.townDrafts ||= {};
    if (!p.townDrafts[taskKey] || typeof p.townDrafts[taskKey] !== "object") {
      p.townDrafts[taskKey] = {
        commands: [],
        selected: null,
        undo: null,
        nextId: 1,
        fields: { sluiceA: "", sluiceB: "", sluiceC: "" }
      };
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

    const s = scenario(p.phase, p.variant);
    const rawFields = d.fields || {};
    const sanitizedFields = {};
    for (const key of SLUICE_KEYS) {
      const allowed = sluiceOptionValues(s, key);
      const val = typeof rawFields[key] === "string" ? rawFields[key] : "";
      sanitizedFields[key] = allowed.includes(val) ? val : "";
    }
    d.fields = sanitizedFields;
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
      p.hintLevel = 0;
      p.assisted = false;
      p.currentFingerprint = "";
    }
    p.attempts = (p.attempts || []).filter((a) => a.contentRevision === revision);

    const s = scenario(p.phase, p.variant);
    const d = draft(p);
    const canalSim = simulateCanalNetwork(s, d.fields);
    const localProps = buildSceneProps(s, canalSim);
    const override = options?.limitOverride ?? base?.limitOverride;
    const limit = Number.isInteger(override) && override > 0 ? override : s.limit;

    // 指纹不变性铁律：grid / terrain / semanticConstraints / town 只由 (phase, variant) 决定，绝不依赖 d.fields
    const m = {
      ...base,
      lessonNo: LESSON_NO,
      contentRevision: revision,
      lessonMode: "v22-town-canal-oneway",
      grid: s.grid,
      startOverride: copy(s.start),
      startDir: s.startDir,
      targetPositions: [],
      required: 0,
      energy: s.energy,
      terrain: copy(s.terrain),
      town: {
        version: "2.2",
        requireWaterGate: WATER_GATE_ID,
        plots: s.plots.map((pl) => ({
          id: pl.id,
          at: { x: pl.at.x, y: pl.at.y },
          state: pl.state,
          ripe: pl.ripe
        }))
      },
      worldProps: copy(localProps),
      worldLabels: copy(s.worldLabels),
      allowed: [],
      limit,
      solution: [],
      solutionFn: [],
      routeChoices: [],
      pythonStudio: null,
      functionEnabled: false,
      townVariantTitle: s.variantTitle,
      semanticConstraints: {
        capability: "canal-oneway-solvability",
        plotCount: s.plots.length,
        sluiceKeys: SLUICE_KEYS.slice(),
        limit
      },
      faultDescriptor: null,
      townLessonMeta: {
        title: s.title,
        variantTitle: s.variantTitle,
        start: copy(s.start),
        startDir: s.startDir,
        switchAt: copy(s.switchAt),
        gateAt: copy(s.gateAt),
        plots: copy(s.plots),
        sluices: copy(s.sluices),
        sourceNodeId: s.sourceNodeId,
        outletNodeId: s.outletNodeId,
        canalSim: copy(canalSim),
        decor: copy(s.decor),
        refFields: { ...s.refFields },
        refCommands: s.refCommands.slice()
      },
      early: {
        v18: true,
        independent: p.phase === "challenge",
        repairing: false,
        requiresUpload: false,
        key: `${revision}-${p.phase}-${p.variant}`,
        title: s.title,
        goal: s.goal,
        rule: "水渠流向必须从进水口顺流覆盖全部农田且无回路；堤岸单向箭头只能顺行，且播种前必须先执行 activate_switch() 开总水闸。",
        mainStarter: [],
        functionStarter: [],
        faulty: [],
        phaseLabels: ["设计水渠与巡检播种", "水网流向迁移"],
        targets: [],
        prediction: { options: [] },
        hints: copy(s.hints)
      }
    };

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

  function describeProgram(m, d, preview = false) {
    const commands = Array.isArray(d?.commands) ? d.commands : [];
    const fields = d?.fields || {};
    const limit = Number.isInteger(m?.limit) && m.limit > 0 ? m.limit : DEFAULT_LIMIT;

    if (!preview && SLUICE_KEYS.some((k) => !fields[k])) {
      throw new Error("请先在上方设定 3 个水闸的水流方向。");
    }
    if (!preview && !commands.length) {
      throw new Error("请先加入指令卡片，让 Nova 开水闸并巡检播种。");
    }
    if (!preview && commands.length > limit) {
      throw new Error(`最多放 ${limit} 张指令卡。`);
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
    return describeProgram(m, d, preview).source;
  }

  async function compile(m, d, Sk = root.Sk) {
    const desc = describeProgram(m, d, false);
    const s = resolveScenarioForMission(m);
    const canalSim = simulateCanalNetwork(s, d?.fields);
    const runtimeTerrain = {
      ...copy(m.terrain),
      oneWays: copy(canalSim.oneWays || [])
    };

    const runtime = root.CodeQuestPythonRuntime.create({
      Sk,
      initialEnergy: m.energy,
      apiCallLimit: 220,
      allowedFunctions: new Set(["move", "turn_left", "turn_right", "activate_switch", "plant"]),
      town: m.town,
      world: {
        grid: m.grid,
        start: m.startOverride,
        startDir: m.startDir,
        required: 0,
        targetPositions: [],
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
      const step = desc.steps.find((st) => event.line >= st.line && event.line <= st.endLine) || null;
      return {
        ...event,
        programStep: step?.id || null,
        stepLabel: step?.label || ""
      };
    });

    return execution;
  }

  function compactTown(t) {
    if (!t || typeof t !== "object") return null;
    return {
      requireWaterGate: t.requireWaterGate || null,
      plots: (t.plots || []).map((pl) => ({
        id: pl.id,
        at: pl.at ? { x: pl.at.x, y: pl.at.y } : null,
        state: pl.state || "empty",
        ripe: Boolean(pl.ripe)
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
    const plots = Array.isArray(finalTown?.plots) ? finalTown.plots : (m.town?.plots || []);
    const seededPlots = plots.filter((pl) => pl?.state === "seeded" || pl?.state === "harvested");
    const wastedPlots = plots.filter((pl) => pl?.state === "wasted");
    const allPlotsSeeded = plots.length > 0 && seededPlots.length === plots.length;

    const s = resolveScenarioForMission(m);
    const canalSim = simulateCanalNetwork(s, d?.fields);

    const worldSuccess = Boolean(!execution?.error && allPlotsSeeded);
    const conceptSuccess = Boolean(
      worldSuccess
      && !canalSim.hasCycle
      && canalSim.dryPlots.length === 0
    );

    let failure = execution?.error || "";
    if (!failure && !worldSuccess) {
      if (wastedPlots.length > 0) {
        failure = "水渠还没放水就播种，农田枯萎了！请先踩总水闸开关执行 activate_switch()。";
      } else if (!finalState.gates?.[WATER_GATE_ID]) {
        failure = "还没有打开总水闸开关 SW_WATER！请先站到开关格执行 activate_switch()。";
      } else {
        const missing = plots
          .filter((pl) => pl?.state !== "seeded" && pl?.state !== "harvested")
          .map((pl) => pl.id);
        failure = `还有农田没有完成播种（未播种：${missing.join("、")}；当前 ${seededPlots.length}/${plots.length}）。`;
      }
    } else if (!failure && !conceptSuccess) {
      if (canalSim.hasCycle && canalSim.dryPlots.length > 0) {
        failure = `虽然走完了农田，但水渠流向形成了回路（${canalSim.cycleLabel}），且缺水农田为 ${canalSim.dryPlots.join("、")}（对应水渠仍是干涸卵石底）。请调整 3 个水闸方向。`;
      } else if (canalSim.hasCycle) {
        failure = `虽然完成了播种，但水渠流向形成了回路（${canalSim.cycleLabel}），水流在闭环里打转无法正常流灌！请改选分水闸消除回路。`;
      } else {
        failure = `虽然完成了播种，但仍有农田没通到水（缺水农田：${canalSim.dryPlots.join("、")}），对应支段水渠仍是干涸卵石底！请调整分水闸方向让水流到每块田。`;
      }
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
      source: execution?.source || "",
      events: copy(events),
      program: [],
      routeProgram: [],
      path: [],
      trace: [],
      programModel: model,
      programVersion: E().canonical(model),
      ruleVersion: E().canonical({ capability: "canal-oneway-solvability" }),
      practiceOnly: false,
      targetOrderCorrect: true,
      predictionCorrect: true,
      canal: {
        sluices: copy(canalSim.fields),
        hasCycle: canalSim.hasCycle,
        cycleNodes: canalSim.cycleNodes.slice(),
        irrigatedPlots: canalSim.irrigatedPlots.slice(),
        dryPlots: canalSim.dryPlots.slice(),
        oneWays: copy(canalSim.oneWays),
        seededPlots: seededPlots.map((pl) => pl.id),
        wastedPlots: wastedPlots.map((pl) => pl.id),
        waterGateOpen: Boolean(finalState.gates?.[WATER_GATE_ID])
      }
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

  function edit(m, p, { action, field, value } = {}) {
    const d = draft(p);
    const limit = Number.isInteger(m?.limit) && m.limit > 0 ? m.limit : DEFAULT_LIMIT;

    if (field && SLUICE_KEYS.includes(field)) {
      remember(d);
      const s = scenario(p.phase, p.variant);
      const allowed = sluiceOptionValues(s, field);
      d.fields[field] = allowed.includes(value) ? value : "";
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
        if (d.undo.fields) d.fields = copy(d.undo.fields);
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
      return "先在上方设定 3 个水闸方向让水渠流经全部农田，再加入指令卡开总水闸并巡检播种。";
    }
    if (!attempt.success) {
      return attempt.failure || "请检查水闸流向是否出现回路或干涸农田，并核对 Nova 的行走方向。";
    }
    if (p.mastered) {
      return "本课已掌握！你已能在不同灌溉水网布局下设计无回路全通流向，并沿单向堤岸完成播种。";
    }
    if (m.early?.independent) {
      if (attempt.assisted || p.assisted) {
        return "本图水网已全通，但本次用过强提示。点「换一个等价版本」独立完成即可掌握。";
      }
      return "水网流向迁移完成！";
    }
    return attempt.assisted
      ? "引导水网已完成！点下方「下一步：水网流向迁移」独立完成即可掌握。"
      : "所有水渠顺流灌满、全部农田播种完成！点下方「下一步：水网流向迁移」挑战新水网。";
  }

  function reference(m, p) {
    const d = draft(p);
    const meta = m.townLessonMeta || scenario(p.phase, p.variant);
    const refFields = meta.refFields || {};
    const refCommands = meta.refCommands || [];
    d.fields = {
      sluiceA: refFields.sluiceA || "",
      sluiceB: refFields.sluiceB || "",
      sluiceC: refFields.sluiceC || ""
    };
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
    render: (m, p, context) => root.CodeQuestTownLesson07UI.render(m, p, context),
    builder: (m, p, context) => root.CodeQuestTownLesson07UI.builder(m, p, context),
    edit,
    feedback,
    reference
  };

  root.CodeQuestTownLesson07 = {
    LESSON_NO,
    revision,
    DEFAULT_LIMIT,
    MAX_LIMIT,
    WATER_SWITCH_ID,
    WATER_GATE_ID,
    SLUICE_KEYS,
    ALLOWED,
    ACTIONS,
    DIR_LABELS,
    DIR_ARROWS,
    scenario,
    simulateCanalNetwork,
    draft,
    mission,
    describeProgram,
    program: describeProgram,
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
