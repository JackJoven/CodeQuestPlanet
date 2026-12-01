// 归属工单：12 · 阶段 4（规划与协作）（第 25 课 · 二维列表 · 田地规划图 · 课程适配器）
// PRD 第 5 节对应行：| 25 | 二维列表 | **田地规划图**：二维表格每格决定一块田种不种，表格一改田地就变 | — | 世界田块与表格逐格对应 | 行列互换 |
(function (root) {
  "use strict";

  const LESSON_NO = 25;
  const revision = "2.2-25.1";
  const DEFAULT_LIMIT = 8;
  const MAX_LIMIT = 14;

  const ACTIONS = {
    move: { label: "前进", code: "move()", kind: "motion" },
    left: { label: "左转", code: "turn_left()", kind: "turn" },
    right: { label: "右转", code: "turn_right()", kind: "turn" },
    plant: { label: "原地播种", code: "plant()", kind: "farm" },
    patch_loop: { label: "二维遍历播种", code: "for r in range(...): for c in range(...):", kind: "logic" },
    return_farm: { label: "回农舍验收", code: "return_farmhouse()", kind: "motion" },
    report: { label: "汇报验收表", code: "report(planted)", kind: "logic" }
  };

  const MAIN_ALLOWED = Object.keys(ACTIONS);
  const ALLOWED_FUNCTIONS = new Set([
    "move",
    "turn_left",
    "turn_right",
    "plant",
    "range",
    "len",
    "report",
    "append"
  ]);
  const LANGUAGE_FEATURES = ["for-loops", "while-loops", "if-else", "functions", "lists"];

  const INDEX_ORDERS = [
    { value: "row-col", label: "plan[r][c]（先行下标 r，再列下标 c）" },
    { value: "col-row", label: "plan[c][r]（行列互换：先写列 c 再写行 r）" }
  ];

  const BOUND_MODES = [
    { value: "len", label: "range(len(plan)) × range(len(plan[r]))（按真实行列数遍历）" },
    { value: "fixed3", label: "range(3) × range(3)（写死 3×3 正方形边界）" },
    { value: "swapped", label: "range(len(plan[0])) × range(len(plan))（宽高边界写反）" }
  ];

  const PLANT_RULES = [
    { value: "if_one", label: "if plan[...] == 1: 仅目标格播种，0 格保留休耕" },
    { value: "always", label: "跳过判断，所有格子都调用 plant()（休耕格也种）" }
  ];

  const E = () => root.CodeQuestEvidence;
  const copy = (value) => (E() ? E().clone(value) : JSON.parse(JSON.stringify(value)));

  function taskKeyFromProgress(p) {
    const phase = p?.phase === "challenge" ? "challenge" : "guided";
    const variant = Number.isInteger(p?.variant) ? Math.max(0, p.variant) % 3 : 0;
    return `${LESSON_NO}-${phase}-${variant}`;
  }

  function cleanCells(raw) {
    const out = {};
    if (!raw || typeof raw !== "object") return out;
    for (const [k, v] of Object.entries(raw)) {
      if (!/^\d+,\d+$/.test(k)) continue;
      if (v === 1 || v === 0) out[k] = v;
    }
    return out;
  }

  function sanitizeCommand(item, nextId) {
    const action = String(item?.action || "").trim();
    if (!MAIN_ALLOWED.includes(action)) return null;
    const idNum = Number.isInteger(item?.id) && item.id > 0 ? item.id : nextId;
    return { id: idNum, action };
  }

  function parseCompoundValue(rawValue) {
    const str = String(rawValue ?? "");
    const parts = str.split(":");
    return {
      r: Number(parts[0]),
      c: Number(parts[1]),
      val: parts.length > 2 ? Number(parts[2]) : NaN
    };
  }

  function buildScenarioSpec(phase = "guided", variant = 0) {
    const mode = phase === "challenge" ? `challenge-${Math.max(0, Number(variant) || 0) % 3}` : "guided-0";

    if (mode === "challenge-0") {
      // 12x9 北岭面包坊高田：4x3 (rows=4, cols=3) 田块，南向入田，双桥溪流
      return {
        key: "challenge-0",
        title: "北岭面包坊高田（4×3 梯田）",
        theme: "4 行 3 列窄长梯田 · 南向入场跨双桥",
        width: 12,
        height: 9,
        start: { x: 2, y: 1 },
        startDir: "S",
        returnAt: { x: 10, y: 7 },
        patchOrigin: { x: 4, y: 2 },
        rows: 4,
        cols: 3,
        targetPlan: [
          [1, 1, 0],
          [0, 1, 1],
          [1, 0, 0],
          [0, 1, 1]
        ],
        patchHeight: 1,
        enterSeq: [[2, 3], [4, 3]],
        exitAnchor: [6, 5],
        exitSeq: [[8, 5], [9, 5], [9, 7], [10, 7]],
        stairs: [
          { from: { x: 2, y: 3 }, to: { x: 3, y: 3 } },
          { from: { x: 7, y: 5 }, to: { x: 8, y: 5 } }
        ],
        pathTiles: [
          [2, 1], [2, 2], [2, 3], [3, 3],
          [7, 5], [8, 5], [9, 5], [9, 6], [9, 7], [10, 7]
        ],
        hillHeights: [
          [3, 3, 1], [7, 5, 1],
          [1, 2, 1], [8, 2, 1], [8, 1, 1], [1, 4, 1]
        ],
        creekTiles: [
          [0, 6], [1, 6], [3, 6], [4, 6], [5, 6], [6, 6], [7, 6], [8, 6], [10, 6], [11, 6]
        ],
        flowDir: "E",
        bridges: [
          { at: { x: 2, y: 6 }, axis: "z" },
          { at: { x: 9, y: 6 }, axis: "z" }
        ],
        extraSandTiles: [[2, 6]],
        rockTiles: [[0, 0], [11, 0], [0, 8], [11, 8]],
        landmarks: [
          { kind: "bakery", at: { x: 1, y: 2 }, facing: "E" },
          { kind: "windmill", at: { x: 8, y: 2 }, facing: "E", spinOnComplete: true },
          { kind: "stall", at: { x: 10, y: 3 }, facing: "E" },
          { kind: "crates", at: { x: 10, y: 2 }, facing: "E" },
          { kind: "house-blue", at: { x: 2, y: 7 }, facing: "E" },
          { kind: "house", at: { x: 5, y: 7 }, facing: "E" }
        ],
        trees: [
          { x: 1, y: 4 }, { x: 8, y: 1 }, { x: 7, y: 7 }, { x: 1, y: 7 }
        ],
        worldLabels: [
          { at: { x: 5, y: 2 }, text: "4×3 高台田块" },
          { at: { x: 9, y: 6 }, text: "木桥" },
          { at: { x: 10, y: 7 }, text: "农舍验收 R" }
        ],
        energy: 110,
        limit: 8,
        goal: "请先把「4×3 目标规划图」录入二维列表 plan[row][col]，再用正确的行-列双层循环（plan[r][c]）按图播种，最后过木桥回农舍验收。",
        rule: "核心规则：4 行 × 3 列的非正方形田块里，外层循环行下标 r（range(len(plan))）、内层循环列下标 c（range(len(plan[r]))），必须用 plan[r][c] 读取；0 为休耕格禁止下种。"
      };
    }

    if (mode === "challenge-1") {
      // 13x9 双桥溪畔长畦：3x5 (rows=3, cols=5) 田块，西向入田
      return {
        key: "challenge-1",
        title: "溪畔长畦农田（3×5 梯田）",
        theme: "3 行 5 列宽畦梯田 · 西向跨溪入田",
        width: 13,
        height: 9,
        start: { x: 11, y: 4 },
        startDir: "W",
        returnAt: { x: 1, y: 4 },
        patchOrigin: { x: 4, y: 3 },
        rows: 3,
        cols: 5,
        targetPlan: [
          [1, 0, 1, 1, 0],
          [1, 1, 0, 0, 1],
          [0, 1, 1, 0, 1]
        ],
        patchHeight: 1,
        enterSeq: [[8, 4]],
        exitAnchor: [4, 3],
        exitSeq: [[2, 3], [1, 3], [1, 4]],
        stairs: [
          { from: { x: 9, y: 4 }, to: { x: 8, y: 4 } },
          { from: { x: 3, y: 3 }, to: { x: 2, y: 3 } }
        ],
        pathTiles: [
          [11, 4], [10, 4], [9, 4],
          [3, 3], [2, 3], [1, 3], [1, 4]
        ],
        hillHeights: [
          [3, 3, 1],
          [6, 1, 1], [4, 1, 1], [8, 1, 1]
        ],
        creekTiles: [
          [10, 0], [10, 1], [10, 2], [10, 3], [10, 5], [10, 6], [10, 7], [10, 8]
        ],
        flowDir: "S",
        bridges: [
          { at: { x: 10, y: 4 }, axis: "x" }
        ],
        extraSandTiles: [],
        rockTiles: [[0, 0], [12, 0], [0, 8], [12, 8]],
        landmarks: [
          { kind: "windmill", at: { x: 6, y: 1 }, facing: "E", spinOnComplete: true },
          { kind: "house-blue", at: { x: 1, y: 1 }, facing: "E" },
          { kind: "bakery", at: { x: 2, y: 6 }, facing: "E" },
          { kind: "stall", at: { x: 5, y: 7 }, facing: "E" },
          { kind: "crates", at: { x: 6, y: 7 }, facing: "E" },
          { kind: "house", at: { x: 11, y: 2 }, facing: "E" }
        ],
        trees: [
          { x: 4, y: 1 }, { x: 8, y: 1 }, { x: 11, y: 6 }, { x: 1, y: 7 }
        ],
        worldLabels: [
          { at: { x: 6, y: 3 }, text: "3×5 宽畦田块" },
          { at: { x: 10, y: 4 }, text: "东溪木桥" },
          { at: { x: 1, y: 4 }, text: "农舍验收 R" }
        ],
        energy: 110,
        limit: 8,
        goal: "这一次是 3 行 5 列的宽畦！请更新二维列表 plan[row][col]，用 len(plan) 与 len(plan[r]) 自适应长宽并只种 1 格，最后回西岸农舍验收。",
        rule: "核心规则：列数从 3 变成 5，写死 range(3) 会漏掉右侧两列；行列写反则会在 c = 3 时触发下标越界。"
      };
    }

    if (mode === "challenge-2") {
      // 12x10 双阶高台农庄：4x3 (rows=4, cols=3) 田块位于 h=2 二层高台，北向过桥爬两级台阶入田
      return {
        key: "challenge-2",
        title: "双阶高台农庄（4×3 梯田）",
        theme: "两级高台 4×3 梯田 · 北向过桥登阶",
        width: 12,
        height: 10,
        start: { x: 2, y: 8 },
        startDir: "N",
        returnAt: { x: 10, y: 4 },
        patchOrigin: { x: 5, y: 2 },
        rows: 4,
        cols: 3,
        targetPlan: [
          [1, 0, 1],
          [1, 1, 0],
          [0, 1, 0],
          [0, 1, 1]
        ],
        patchHeight: 2,
        enterSeq: [[2, 7], [4, 7], [4, 5], [5, 5]],
        exitAnchor: [7, 3],
        exitSeq: [[9, 3], [9, 4], [10, 4]],
        stairs: [
          { from: { x: 4, y: 7 }, to: { x: 4, y: 6 } },
          { from: { x: 4, y: 5 }, to: { x: 5, y: 5 } },
          { from: { x: 7, y: 3 }, to: { x: 8, y: 3 } },
          { from: { x: 9, y: 3 }, to: { x: 9, y: 4 } }
        ],
        pathTiles: [
          [2, 8], [2, 7], [3, 7], [4, 7], [4, 6], [4, 5],
          [8, 3], [9, 3], [9, 4], [10, 4]
        ],
        hillHeights: [
          [4, 6, 1], [4, 5, 1],
          [8, 3, 1], [9, 3, 1],
          [6, 7, 1]
        ],
        creekTiles: [
          [3, 0], [3, 1], [3, 2], [3, 3], [3, 4], [3, 5], [3, 6], [3, 8], [3, 9]
        ],
        flowDir: "S",
        bridges: [
          { at: { x: 3, y: 7 }, axis: "x" }
        ],
        extraSandTiles: [],
        rockTiles: [[0, 0], [11, 0], [0, 9], [11, 9]],
        landmarks: [
          { kind: "windmill", at: { x: 9, y: 6 }, facing: "E", spinOnComplete: true },
          { kind: "house", at: { x: 1, y: 4 }, facing: "E" },
          { kind: "bakery", at: { x: 1, y: 2 }, facing: "E" },
          { kind: "stall", at: { x: 9, y: 7 }, facing: "E" },
          { kind: "crates", at: { x: 10, y: 7 }, facing: "E" },
          { kind: "house-blue", at: { x: 6, y: 7 }, facing: "E" }
        ],
        trees: [
          { x: 1, y: 6 }, { x: 5, y: 0 }, { x: 8, y: 1 }, { x: 10, y: 2 }
        ],
        worldLabels: [
          { at: { x: 6, y: 2 }, text: "二层高台 4×3 田" },
          { at: { x: 3, y: 7 }, text: "西溪木桥" },
          { at: { x: 10, y: 4 }, text: "农舍验收 R" }
        ],
        energy: 120,
        limit: 8,
        goal: "田块位于二层高台，需要跨过西溪木桥并攀登两级台阶。请对照 4×3 蓝图填写 plan[row][col]，用标准行-列循环播种并下阶回到农舍验收。",
        rule: "核心规则：外层 r 遍历每一行、内层 c 遍历每一列，plan[r][c] 与世界中的每一块田严格一一对应。"
      };
    }

    // Guided (guided-0): 12x9 风车东溪梯田，3x4 (rows=3, cols=4) 非对称田块，E 向入田
    return {
      key: "guided-0",
      title: "风车东溪梯田（3×4 演示田）",
      theme: "3 行 4 列交错田块 · 表格一改田地就变",
      width: 12,
      height: 9,
      start: { x: 1, y: 3 },
      startDir: "E",
      returnAt: { x: 10, y: 4 },
      patchOrigin: { x: 3, y: 2 },
      rows: 3,
      cols: 4,
      targetPlan: [
        [1, 1, 0, 1],
        [0, 0, 1, 0],
        [1, 0, 1, 0]
      ],
      patchHeight: 1,
      enterSeq: [[3, 3]],
      exitAnchor: [6, 3],
      exitSeq: [[7, 3], [7, 4], [10, 4]],
      stairs: [
        { from: { x: 2, y: 3 }, to: { x: 3, y: 3 } },
        { from: { x: 7, y: 3 }, to: { x: 7, y: 4 } }
      ],
      pathTiles: [
        [1, 3], [2, 3],
        [7, 3], [7, 4], [8, 4], [9, 4], [10, 4]
      ],
      hillHeights: [
        [7, 3, 1],
        [1, 1, 1], [2, 1, 1], [1, 6, 1]
      ],
      creekTiles: [
        [8, 0], [8, 1], [8, 2], [8, 3], [8, 5], [8, 6], [8, 7], [8, 8]
      ],
      flowDir: "S",
      bridges: [
        { at: { x: 8, y: 4 }, axis: "x" }
      ],
      extraSandTiles: [],
      rockTiles: [[0, 0], [11, 0], [0, 8], [11, 8]],
      landmarks: [
        { kind: "windmill", at: { x: 1, y: 1 }, facing: "E", spinOnComplete: true },
        { kind: "crates", at: { x: 2, y: 1 }, facing: "E" },
        { kind: "house", at: { x: 10, y: 2 }, facing: "E" },
        { kind: "bakery", at: { x: 9, y: 6 }, facing: "E" },
        { kind: "stall", at: { x: 10, y: 6 }, facing: "E" }
      ],
      trees: [
        { x: 1, y: 6 }, { x: 2, y: 6 }, { x: 6, y: 7 }, { x: 10, y: 1 }, { x: 9, y: 7 }
      ],
      worldLabels: [
        { at: { x: 4, y: 2 }, text: "3×4 阶梯田块" },
        { at: { x: 8, y: 4 }, text: "木桥" },
        { at: { x: 10, y: 4 }, text: "农舍验收 R" }
      ],
      energy: 110,
      limit: 8,
      goal: "观察左侧 3×4「目标规划图」：先点击「我的二维列表 plan[row][col]」把需要播种的格子点成 1（0 留作休耕），再配置双层循环与程序卡片去播种，最后过木桥回农舍验收。",
      rule: "核心规则：plan[r][c] 第 1 个下标是行 r（南北向，共 3 行），第 2 个下标是列 c（东西向，共 4 列）；表格修改哪一格，3D 田地就会跟着改变对应那一块！"
    };
  }

  function materializeScenario(spec) {
    const rows = Array.from({ length: spec.height }, () => Array(spec.width).fill("g"));
    const heights = {};

    for (const [rx, ry] of spec.rockTiles || []) {
      rows[ry][rx] = "#";
    }
    for (const [cx, cy] of spec.creekTiles || []) {
      rows[cy][cx] = "~";
    }
    for (const [hx, hy, h] of spec.hillHeights || []) {
      heights[`${hx},${hy}`] = h;
    }

    const plots = [];
    const plotCoords = [];
    for (let r = 0; r < spec.rows; r += 1) {
      const rowCoords = [];
      for (let c = 0; c < spec.cols; c += 1) {
        const x = spec.patchOrigin.x + c;
        const y = spec.patchOrigin.y + r;
        rows[y][x] = "s";
        heights[`${x},${y}`] = spec.patchHeight;
        const id = `F${r}_${c}`;
        plots.push({
          id,
          row: r,
          col: c,
          at: { x, y },
          state: "empty",
          ripe: false,
          expected: spec.targetPlan[r][c]
        });
        rowCoords.push([x, y]);
      }
      plotCoords.push(rowCoords);
    }

    for (const [px, py] of spec.pathTiles || []) {
      rows[py][px] = "s";
    }
    for (const [sx, sy] of spec.extraSandTiles || []) {
      rows[sy][sx] = "s";
    }
    rows[spec.start.y][spec.start.x] = "S";
    rows[spec.returnAt.y][spec.returnAt.x] = "R";

    const props = [
      ...(spec.bridges || []).map((b) => ({ kind: "plank-bridge", at: copy(b.at), axis: b.axis, variant: "oak" })),
      ...(spec.creekTiles || []).map(([cx, cy]) => ({ kind: "canal", at: { x: cx, y: cy }, flowing: true, flowDir: spec.flowDir })),
      ...(spec.landmarks || []).map((lm) => copy(lm)),
      ...(spec.trees || []).map((t) => ({ kind: "pines", at: { x: t.x, y: t.y }, facing: "E" }))
    ];

    const expectedCoords = [];
    const expectedIds = [];
    for (let r = 0; r < spec.rows; r += 1) {
      for (let c = 0; c < spec.cols; c += 1) {
        if (spec.targetPlan[r][c] === 1) {
          expectedCoords.push(plotCoords[r][c]);
          expectedIds.push(`F${r}_${c}`);
        }
      }
    }

    return {
      ...spec,
      grid: rows.map((row) => row.join("")),
      terrain: {
        version: "1.8",
        heights,
        stairs: copy(spec.stairs || []),
        portals: [],
        switches: [],
        gates: [],
        oneWays: [],
        rotators: [],
        conveyors: [],
        supplies: []
      },
      plots,
      plotCoords,
      expectedCoords,
      expectedIds,
      expectedCount: expectedIds.length,
      props
    };
  }

  function scenario(phase = "guided", variant = 0) {
    return materializeScenario(buildScenarioSpec(phase, variant));
  }

  function resolveScenarioForMission(m) {
    const key = m?.townVariantKey || m?.early?.key || "";
    const match = String(key).match(/challenge-(\d+)/);
    if (match) {
      return scenario("challenge", Number(match[1]) || 0);
    }
    return scenario("guided", 0);
  }

  function resolveMatrix(s, d) {
    const cells = d?.cells && typeof d.cells === "object" ? d.cells : {};
    const out = [];
    for (let r = 0; r < s.rows; r += 1) {
      const row = [];
      for (let c = 0; c < s.cols; c += 1) {
        row.push(cells[`${r},${c}`] === 1 ? 1 : 0);
      }
      out.push(row);
    }
    return out;
  }

  function matrixMatchesTarget(s, matrix) {
    if (!Array.isArray(matrix) || matrix.length !== s.rows) return false;
    for (let r = 0; r < s.rows; r += 1) {
      if (!Array.isArray(matrix[r]) || matrix[r].length !== s.cols) return false;
      for (let c = 0; c < s.cols; c += 1) {
        if (Number(matrix[r][c]) !== Number(s.targetPlan[r][c])) return false;
      }
    }
    return true;
  }

  function findMismatchedCells(s, matrix) {
    const wrongOnes = [];
    const missedOnes = [];
    for (let r = 0; r < s.rows; r += 1) {
      for (let c = 0; c < s.cols; c += 1) {
        const want = s.targetPlan[r][c];
        const got = matrix[r][c];
        if (want === 0 && got === 1) wrongOnes.push(`[${r}][${c}]`);
        if (want === 1 && got === 0) missedOnes.push(`[${r}][${c}]`);
      }
    }
    return { wrongOnes, missedOnes };
  }

  function pyTuple(pt) {
    return `(${Number(pt[0])}, ${Number(pt[1])})`;
  }

  function pyMatrix(matrix) {
    const inner = matrix.map((row) => `    [${row.join(", ")}]`).join(",\n");
    return `[\n${inner}\n]`;
  }

  function pyPlotCoords(plotCoords) {
    const inner = plotCoords.map((row) => `    [${row.map(pyTuple).join(", ")}]`).join(",\n");
    return `[\n${inner}\n]`;
  }

  function dirIndex(dirName) {
    return Math.max(0, ["N", "E", "S", "W"].indexOf(dirName));
  }

  function buildNavigationHelpers(s) {
    const pxMin = s.patchOrigin.x;
    const pxMax = s.patchOrigin.x + s.cols - 1;
    const pyMin = s.patchOrigin.y;
    const pyMax = s.patchOrigin.y + s.rows - 1;
    const enterPts = `[${s.enterSeq.map(pyTuple).join(", ")}]`;
    const exitPts = `[${s.exitSeq.map(pyTuple).join(", ")}]`;

    return [
      `ENTER_PATH = ${enterPts}`,
      `EXIT_ANCHOR = ${pyTuple(s.exitAnchor)}`,
      `EXIT_PATH = ${exitPts}`,
      "",
      "def face_dir(cd, wd):",
      "    diff = (wd - cd) % 4",
      "    if diff == 1:",
      "        turn_right()",
      "    elif diff == 3:",
      "        turn_left()",
      "    elif diff == 2:",
      "        turn_right()",
      "        turn_right()",
      "    return wd",
      "",
      "def step_to(cx, cy, cd, nx, ny):",
      "    if nx > cx:",
      "        cd = face_dir(cd, 1)",
      "    elif nx < cx:",
      "        cd = face_dir(cd, 3)",
      "    elif ny > cy:",
      "        cd = face_dir(cd, 2)",
      "    elif ny < cy:",
      "        cd = face_dir(cd, 0)",
      "    move()",
      "    return nx, ny, cd",
      "",
      "def walk_seq(cx, cy, cd, pts):",
      "    for pt in pts:",
      "        while cx != pt[0] or cy != pt[1]:",
      "            if cx != pt[0]:",
      "                cx, cy, cd = step_to(cx, cy, cd, cx + (1 if pt[0] > cx else -1), cy)",
      "            else:",
      "                cx, cy, cd = step_to(cx, cy, cd, cx, cy + (1 if pt[1] > cy else -1))",
      "    return cx, cy, cd",
      "",
      "def go_plot(cx, cy, cd, tx, ty):",
      `    if cx < ${pxMin} or cx > ${pxMax} or cy < ${pyMin} or cy > ${pyMax}:`,
      "        cx, cy, cd = walk_seq(cx, cy, cd, ENTER_PATH)",
      "    return walk_seq(cx, cy, cd, [(tx, ty)])",
      "",
      "def return_farmhouse(cx, cy, cd):",
      `    if cx >= ${pxMin} and cx <= ${pxMax} and cy >= ${pyMin} and cy <= ${pyMax}:`,
      "        cx, cy, cd = walk_seq(cx, cy, cd, [EXIT_ANCHOR])",
      "    return walk_seq(cx, cy, cd, EXIT_PATH)"
    ];
  }

  function describeProgram(m, d, preview = false) {
    const s = resolveScenarioForMission(m);
    const commands = Array.isArray(d?.commands) ? d.commands : [];
    const limit = Number.isInteger(m?.limit) && m.limit > 0 ? m.limit : DEFAULT_LIMIT;
    const matrix = resolveMatrix(s, d);
    const hasLoop = commands.some((c) => c.action === "patch_loop");

    if (!preview && commands.length === 0) {
      throw new Error("请先从左侧「选择指令」加入程序卡片。");
    }
    if (!preview && commands.length > limit) {
      throw new Error(`最多放 ${limit} 张指令卡。`);
    }
    if (!preview && hasLoop && !d?.indexOrder) {
      throw new Error("请先在「二维下标与循环设置」选择矩阵下标顺序（plan[r][c] 或 plan[c][r]）。");
    }
    if (!preview && hasLoop && !d?.boundMode) {
      throw new Error("请先在「二维下标与循环设置」选择循环行列边界。");
    }
    if (!preview && hasLoop && !d?.plantRule) {
      throw new Error("请先在「二维下标与循环设置」选择播种判断条件。");
    }

    const indexOrder = d?.indexOrder || "row-col";
    const boundMode = d?.boundMode || "len";
    const plantRule = d?.plantRule || "if_one";
    const hasMotionHelpers = commands.some((c) => c.action === "patch_loop" || c.action === "return_farm");

    const lines = [
      `plan = ${pyMatrix(matrix)}`,
      `plots = ${pyPlotCoords(s.plotCoords)}`,
      "planted = []"
    ];

    if (hasMotionHelpers || preview) {
      lines.push("", ...buildNavigationHelpers(s), "");
      lines.push(`cx, cy, cdir = ${s.start.x}, ${s.start.y}, ${dirIndex(s.startDir)}`);
    } else {
      lines.push("");
    }

    const stepVects = {
      N: [0, -1],
      E: [1, 0],
      S: [0, 1],
      W: [-1, 0]
    };
    const dirs = ["N", "E", "S", "W"];
    let simX = s.start.x;
    let simY = s.start.y;
    let simD = dirs.indexOf(s.startDir);
    let hitLoop = false;

    const steps = [];
    for (let index = 0; index < commands.length; index += 1) {
      const cmd = commands[index];
      const info = ACTIONS[cmd.action];
      if (!info) throw new Error(`第 ${index + 1} 条指令无效。`);
      const startLine = lines.length + 1;
      let summary = info.code;

      if (cmd.action === "move") {
        lines.push("move()");
        if (!hitLoop) {
          const [dx, dy] = stepVects[dirs[simD]];
          simX += dx;
          simY += dy;
          lines.push(`cx, cy = ${simX}, ${simY}`);
        }
      } else if (cmd.action === "left") {
        lines.push("turn_left()");
        if (!hitLoop) {
          simD = (simD + 3) % 4;
          lines.push(`cdir = ${simD}`);
        }
      } else if (cmd.action === "right") {
        lines.push("turn_right()");
        if (!hitLoop) {
          simD = (simD + 1) % 4;
          lines.push(`cdir = ${simD}`);
        }
      } else if (cmd.action === "plant") {
        lines.push("plant()");
      } else if (cmd.action === "patch_loop") {
        hitLoop = true;
        const outerHeader = boundMode === "fixed3"
          ? "for r in range(3):"
          : boundMode === "swapped"
            ? "for r in range(len(plan[0])):"
            : "for r in range(len(plan)):";
        const innerHeader = boundMode === "fixed3"
          ? "    for c in range(3):"
          : boundMode === "swapped"
            ? "    for c in range(len(plan)):"
            : "    for c in range(len(plan[r])):";
        const cellExpr = indexOrder === "col-row" ? "plan[c][r]" : "plan[r][c]";
        lines.push(outerHeader);
        lines.push(innerHeader);
        if (plantRule === "always") {
          lines.push("        cx, cy, cdir = go_plot(cx, cy, cdir, plots[r][c][0], plots[r][c][1])");
          lines.push("        plant()");
          lines.push("        planted.append(plots[r][c])");
          summary = `${outerHeader.trim()} / ${innerHeader.trim()} (无条件 plant)`;
        } else {
          lines.push(`        if ${cellExpr} == 1:`);
          lines.push("            cx, cy, cdir = go_plot(cx, cy, cdir, plots[r][c][0], plots[r][c][1])");
          lines.push("            plant()");
          lines.push("            planted.append(plots[r][c])");
          summary = `${outerHeader.trim()} / ${innerHeader.trim()} if ${cellExpr} == 1`;
        }
      } else if (cmd.action === "return_farm") {
        lines.push("cx, cy, cdir = return_farmhouse(cx, cy, cdir)");
      } else if (cmd.action === "report") {
        lines.push("report(planted)");
      }

      const endLine = lines.length;
      steps.push({
        index,
        id: index + 1,
        stepId: cmd.id,
        action: cmd.action,
        label: info.label,
        code: summary,
        startLine,
        endLine
      });
    }

    return {
      source: lines.join("\n"),
      steps,
      matrix,
      indexOrder,
      boundMode,
      plantRule
    };
  }

  function source(m, d) {
    return describeProgram(m, d, false).source;
  }

  function bindProgramLines(events, steps) {
    return (events || []).map((ev) => {
      const line = Number(ev?.line);
      const step = steps.find((st) => Number.isInteger(line) && line >= st.startLine && line <= st.endLine);
      return step ? { ...ev, programStep: step.id, programAction: step.action } : ev;
    });
  }

  async function compile(m, d, Sk = root.Sk) {
    const s = resolveScenarioForMission(m);
    const desc = describeProgram(m, d, false);
    const runtime = root.CodeQuestPythonRuntime.create({
      Sk,
      initialEnergy: m.energy,
      apiCallLimit: 480,
      languageFeatures: LANGUAGE_FEATURES,
      allowedFunctions: ALLOWED_FUNCTIONS,
      courseInputs: {
        plan: copy(desc.matrix),
        targetPlan: copy(s.targetPlan),
        returnAt: [s.returnAt.x, s.returnAt.y]
      },
      town: copy(m.town),
      world: {
        grid: m.grid,
        start: copy(m.startOverride),
        startDir: m.startDir,
        required: 0,
        targetPositions: [],
        terrain: copy(m.terrain)
      }
    });

    let rawEvents = [];
    let finalState = {};
    let error = null;
    try {
      const result = await runtime.compile(desc.source);
      rawEvents = result.events || [];
      finalState = result.finalState || {};
    } catch (err) {
      error = root.CodeQuestPythonRuntime?.friendlyErrorMessage
        ? root.CodeQuestPythonRuntime.friendlyErrorMessage(err)
        : (err?.message || String(err));
      if (Array.isArray(err?.partialEvents)) rawEvents = err.partialEvents;
      else if (Array.isArray(err?.events)) rawEvents = err.events;
      if (err?.partialState) finalState = err.partialState;
      else if (err?.finalState) finalState = err.finalState;
    }

    const events = bindProgramLines(rawEvents, desc.steps);
    return {
      source: desc.source,
      steps: desc.steps,
      events,
      finalState,
      error,
      stepCount: events.filter((e) => ["move", "left", "right", "town-plant", "plant"].includes(e.type || e.kind)).length
    };
  }

  function compactState(state) {
    if (!state || typeof state !== "object") return state;
    return {
      x: state.x,
      y: state.y,
      dir: state.dir,
      energy: state.energy,
      town: state.town
        ? {
            plots: (state.town.plots || []).map((pl) => ({
              id: pl.id,
              at: pl.at ? { x: pl.at.x, y: pl.at.y } : undefined,
              state: pl.state
            }))
          }
        : undefined
    };
  }

  function evaluateAttempt(m, d, execution) {
    const s = resolveScenarioForMission(m);
    const matrix = resolveMatrix(s, d);
    const events = execution?.events || [];
    const error = execution?.error || "";
    const finalState = execution?.finalState || {};
    const finalPlots = finalState?.town?.plots || m?.town?.plots || [];

    const plotById = new Map(finalPlots.map((pl) => [pl.id, pl]));
    const plotResults = [];
    const plantedOnFallow = [];
    const missedRequired = [];
    const mismatchedPlots = [];

    for (let r = 0; r < s.rows; r += 1) {
      for (let c = 0; c < s.cols; c += 1) {
        const id = `F${r}_${c}`;
        const expected = s.targetPlan[r][c];
        const actualPlot = plotById.get(id);
        const actualState = actualPlot?.state || "empty";
        let status = "ok-fallow";
        if (expected === 1 && actualState === "seeded") status = "ok-seeded";
        else if (expected === 0 && actualState !== "empty") {
          status = "overplant";
          plantedOnFallow.push({ id, row: r, col: c, at: { x: s.patchOrigin.x + c, y: s.patchOrigin.y + r }, state: actualState });
          mismatchedPlots.push(id);
        } else if (expected === 1 && actualState === "empty") {
          status = "missed";
          missedRequired.push({ id, row: r, col: c, at: { x: s.patchOrigin.x + c, y: s.patchOrigin.y + r }, state: actualState });
          mismatchedPlots.push(id);
        }
        plotResults.push({
          id,
          row: r,
          col: c,
          expected,
          studentVal: matrix[r][c],
          actualState,
          status
        });
      }
    }

    const atReturn = Number(finalState.x) === s.returnAt.x && Number(finalState.y) === s.returnAt.y;
    const reportEvent = [...events].reverse().find((e) => (e.type || e.kind) === "report");
    const reportedCount = Array.isArray(reportEvent?.report) ? reportEvent.report.length : null;
    const hasReport = Boolean(reportEvent && reportedCount === s.expectedCount);

    const commands = Array.isArray(d?.commands) ? d.commands : [];
    const hasPatchLoop = commands.some((c) => c.action === "patch_loop");
    const hasReturnFarm = commands.some((c) => c.action === "return_farm");
    const hasReportCmd = commands.some((c) => c.action === "report");
    const failEvent = [...events].reverse().find((e) => e.failure);

    const indexOrder = d?.indexOrder || "";
    const boundMode = d?.boundMode || "";
    const plantRule = d?.plantRule || "";
    const matrixOk = matrixMatchesTarget(s, matrix);
    const matrixDiff = findMismatchedCells(s, matrix);

    const rangeEvents = events.filter((e) => (e.type || e.kind) === "range-input");
    const hasRowBound = rangeEvents.some((e) => Number(e.range?.value) === s.rows && /len\(plan\)/.test(String(e.range?.expression || "")));
    const hasColBound = rangeEvents.some((e) => Number(e.range?.value) === s.cols && /len\(plan\[r\]\)|len\(plan\[0\]\)/.test(String(e.range?.expression || "")));
    const plantEvents = events.filter((e) => (e.type || e.kind) === "town-plant");

    const worldSuccess = Boolean(
      !error
      && !failEvent
      && mismatchedPlots.length === 0
      && plantedOnFallow.length === 0
      && missedRequired.length === 0
      && atReturn
      && hasReport
    );

    const conceptSuccess = Boolean(
      !error
      && hasPatchLoop
      && hasReturnFarm
      && hasReportCmd
      && indexOrder === "row-col"
      && boundMode === "len"
      && plantRule === "if_one"
      && matrixOk
      && hasRowBound
      && hasColBound
      && plantEvents.length === s.expectedCount
    );

    return {
      s,
      matrix,
      matrixOk,
      matrixDiff,
      plotResults,
      plantedOnFallow,
      missedRequired,
      mismatchedPlots,
      atReturn,
      hasReport,
      reportedCount,
      hasPatchLoop,
      hasReturnFarm,
      hasReportCmd,
      indexOrder,
      boundMode,
      plantRule,
      hasRowBound,
      hasColBound,
      plantCount: plantEvents.length,
      failEvent,
      worldSuccess,
      conceptSuccess
    };
  }

  function buildFailureMessage(execution, ev) {
    const err = String(execution?.error || "");
    const isIndexErr = /超出范围|IndexError/i.test(err);

    if (isIndexErr) {
      const extraMismatch = ev.plantedOnFallow.length
        ? `（并且崩溃前已经把第 ${ev.plantedOnFallow.map((p) => `[${p.row}][${p.col}]`).join("、")} 块休耕地错种了！）`
        : "";
      if (ev.indexOrder === "col-row") {
        return `行列下标写反触发下标越界（IndexError）：当前田块是 ${ev.s.rows} 行 × ${ev.s.cols} 列，写成 plan[c][r] 会用列号去索引行导致越界。请改为 plan[r][c]。${extraMismatch}`;
      }
      if (ev.boundMode === "swapped") {
        return `循环边界宽高写反触发下标越界（IndexError）：外层必须用 len(plan)（行数 ${ev.s.rows}），内层必须用 len(plan[r])（列数 ${ev.s.cols}）。${extraMismatch}`;
      }
      return err;
    }

    if (err) return err;
    if (ev.failEvent?.message) return ev.failEvent.message;

    if (ev.indexOrder === "col-row" && (ev.plantedOnFallow.length || ev.missedRequired.length)) {
      return `下标行列互换导致田地错位：你在 3×3 范围内读取了 plan[c][r]（转置视角），结果错种了 ${ev.plantedOnFallow.length} 块休耕田（${ev.plantedOnFallow.map((p) => p.id).join("、") || "无"}），并漏掉了 ${ev.missedRequired.length} 块目标田。请改回 plan[r][c] 与 len(plan)！`;
    }

    if (ev.plantRule === "always" && ev.plantedOnFallow.length) {
      return `没有判断 == 1 条件：程序把全部休耕格也种上了（错种 ${ev.plantedOnFallow.map((p) => `[${p.row}][${p.col}]`).join("、")}）。请选择 if plan[r][c] == 1: 仅播种目标格。`;
    }

    if (!ev.matrixOk && (ev.plantedOnFallow.length || ev.missedRequired.length)) {
      const notes = [];
      if (ev.plantedOnFallow.length) {
        notes.push(`错种了休耕格 ${ev.plantedOnFallow.map((p) => `[${p.row}][${p.col}]`).join("、")}`);
      }
      if (ev.missedRequired.length) {
        notes.push(`漏种了目标格 ${ev.missedRequired.map((p) => `[${p.row}][${p.col}]`).join("、")}`);
      }
      return `二维列表 plan 与目标规划图不一致（表格一改，田地跟着改变）：${notes.join("，")}。请点击我的表格把每一格与上方蓝图核对一致。`;
    }

    if (ev.boundMode === "fixed3" && ev.missedRequired.length) {
      return `循环范围写死为 range(3) × range(3)，漏掉了第 4 行/列之后的目标田块（${ev.missedRequired.map((p) => `[${p.row}][${p.col}]`).join("、")}）。请改为 len(plan) 与 len(plan[r])。`;
    }

    if (ev.plantedOnFallow.length || ev.missedRequired.length) {
      return `实景田块与目标规划图不一致：错种 ${ev.plantedOnFallow.length} 块，漏种 ${ev.missedRequired.length} 块。请检查是否使用「二维遍历播种」并启用 plan[r][c] == 1。`;
    }

    if (!ev.hasPatchLoop || ev.indexOrder !== "row-col" || ev.boundMode !== "len" || ev.plantRule !== "if_one") {
      return "请通过「二维遍历播种」卡片完成本课：使用 range(len(plan)) × range(len(plan[r]))、下标 plan[r][c] 与 == 1 条件判断。";
    }

    if (!ev.atReturn) {
      return "播种后还没有回到农舍验收台 R：请添加「回农舍验收」指令卡。";
    }

    if (!ev.hasReport) {
      return `到达农舍后还要汇报验收结果：请添加「汇报验收表」卡片（应汇报 ${ev.s.expectedCount} 块已播种田）。`;
    }

    return "还有环节未通过验收，请核对二维列表、循环边界与收尾指令。";
  }

  function assess(m, d, execution, assisted = false) {
    const rawEvents = execution?.events || [];
    const events = rawEvents.map((ev) => ({ ...ev, state: compactState(ev.state) }));
    const ev = evaluateAttempt(m, d, execution);
    const success = Boolean(ev.worldSuccess && ev.conceptSuccess);
    const failure = success ? "" : buildFailureMessage(execution, ev);

    return {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
      at: new Date().toISOString(),
      lessonNo: LESSON_NO,
      contentRevision: revision,
      phase: m?.early?.independent ? "challenge" : "guided",
      challengeKey: m?.early?.key || `${revision}-guided-0`,
      fingerprint: E().fingerprint(m),
      ruleVersion: revision,
      assisted: Boolean(assisted),
      independent: Boolean(m?.early?.independent) && !assisted,
      success,
      worldSuccess: ev.worldSuccess,
      conceptSuccess: ev.conceptSuccess,
      failure,
      stepCount: execution?.stepCount ?? events.filter((e) => ["move", "left", "right", "town-plant", "plant"].includes(e.type || e.kind)).length,
      events,
      steps: execution?.steps || [],
      matrixSnapshot: copy(ev.matrix),
      plotResults: ev.plotResults,
      mismatchedPlots: ev.mismatchedPlots,
      plantedOnFallow: ev.plantedOnFallow.map((p) => p.id),
      missedRequired: ev.missedRequired.map((p) => p.id),
      plantedCount: ev.plantCount,
      expectedCount: ev.s.expectedCount,
      indexOrder: ev.indexOrder,
      boundMode: ev.boundMode,
      plantRule: ev.plantRule,
      atReturn: ev.atReturn,
      hasReport: ev.hasReport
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
      cells: cleanCells(d.cells),
      indexOrder: d.indexOrder,
      boundMode: d.boundMode,
      plantRule: d.plantRule,
      commands: copy(d.commands),
      selected: d.selected,
      nextId: d.nextId
    };
  }

  function draft(p) {
    const target = p && typeof p === "object" ? p : {};
    target.townDrafts = target.townDrafts && typeof target.townDrafts === "object" ? target.townDrafts : {};
    const key = taskKeyFromProgress(target);
    let d = target.townDrafts[key];
    if (!d || typeof d !== "object") {
      d = {
        cells: {},
        indexOrder: "",
        boundMode: "",
        plantRule: "",
        commands: [],
        selected: null,
        nextId: 1,
        undo: null
      };
      target.townDrafts[key] = d;
    }

    let nextId = Math.max(1, Number(d.nextId) || 1);
    const cleanCmds = [];
    for (const item of Array.isArray(d.commands) ? d.commands.slice(0, MAX_LIMIT) : []) {
      const norm = sanitizeCommand(item, nextId);
      if (norm) {
        cleanCmds.push(norm);
        nextId = Math.max(nextId, norm.id + 1);
      }
    }
    d.commands = cleanCmds;
    d.nextId = nextId;
    d.cells = cleanCells(d.cells);
    d.indexOrder = INDEX_ORDERS.some((opt) => opt.value === d.indexOrder) ? d.indexOrder : "";
    d.boundMode = BOUND_MODES.some((opt) => opt.value === d.boundMode) ? d.boundMode : "";
    d.plantRule = PLANT_RULES.some((opt) => opt.value === d.plantRule) ? d.plantRule : "";
    d.selected = cleanCmds.some((cmd) => cmd.id === d.selected) ? d.selected : null;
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
            dataDrafts: copy(p.dataDrafts || {})
          }
        };
      }
      p.contentRevision = revision;
      p.phase = "guided";
      p.variant = 0;
      p.townDrafts = {};
      p.dataDrafts = {};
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
      lessonMode: "v22-town-stage4-matrix-farm",
      grid: s.grid.slice(),
      startOverride: copy(s.start),
      startDir: s.startDir,
      targetPositions: [],
      required: 0,
      energy: s.energy,
      terrain: copy(s.terrain),
      town: {
        version: "2.2",
        diorama: false,
        plots: s.plots.map((pl) => ({
          id: pl.id,
          at: copy(pl.at),
          state: "empty",
          ripe: false
        }))
      },
      data: {
        rows: s.rows,
        cols: s.cols,
        targetPlan: copy(s.targetPlan),
        plotCoords: copy(s.plotCoords),
        expectedIds: copy(s.expectedIds),
        returnAt: copy(s.returnAt)
      },
      worldProps: copy(s.props),
      worldLabels: copy(s.worldLabels),
      allowed: MAIN_ALLOWED.slice(),
      limit,
      solution: [],
      routeChoices: [],
      pythonStudio: null,
      townVariantKey: s.key,
      townVariantTitle: s.title,
      townLessonMeta: {
        theme: s.theme,
        rows: s.rows,
        cols: s.cols,
        patchOrigin: copy(s.patchOrigin),
        returnAt: copy(s.returnAt),
        bridges: copy(s.bridges),
        stairs: copy(s.stairs),
        landmarks: copy(s.landmarks),
        trees: copy(s.trees),
        creekTiles: copy(s.creekTiles)
      },
      early: {
        v18: true,
        independent: p.phase === "challenge",
        repairing: false,
        requiresUpload: false,
        title: "二维列表 · 田地规划图",
        phase: p.phase === "challenge" ? "challenge" : "guided",
        variant: p.phase === "challenge" ? p.variant % 3 : 0,
        key: `${revision}-${p.phase === "challenge" ? "challenge" : "guided"}-${p.phase === "challenge" ? p.variant % 3 : 0}`,
        phaseLabels: ["演示：3×4 阶梯田", "挑战：独立跨图通关"],
        goal: s.goal,
        rule: s.rule,
        hints: [
          "先对照「目标规划图」，把「我的二维列表 plan[row][col]」里对应位置的 0 点成 1；休耕格保持 0。",
          "在「二维下标与循环设置」中选对：plan[r][c]、range(len(plan)) × range(len(plan[r]))、if plan[...] == 1。",
          "建议卡片顺序：「二维遍历播种」→「回农舍验收」→「汇报验收表」。写完即可点击运行观察 3D 田地变化！"
        ],
        explanationPrompt: "为什么把 plan[r][c] 写成 plan[c][r] 在 3×4 或 4×3 田块上会出错？",
        explanationChoices: [
          { value: "transpose-bounds", label: "第 1 个下标是行、第 2 个下标是列；行列互换会把不同位置的田错种或触发下标越界。" },
          { value: "auto-resize", label: "二维列表会自动把长方形补成正方形，不会影响结果。" }
        ],
        correctExplanation: "transpose-bounds"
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

  function edit(m, p, { action, field, value, limitOverride } = {}) {
    const s = resolveScenarioForMission(m);
    const d = draft(p);
    const limit = Number.isInteger(limitOverride) && limitOverride > 0
      ? limitOverride
      : (Number.isInteger(m?.limit) && m.limit > 0 ? m.limit : DEFAULT_LIMIT);

    if (field) {
      if (field === "indexOrder" && INDEX_ORDERS.some((opt) => opt.value === value)) {
        if (d.indexOrder === value) return { reset: false, notice: "" };
        remember(d);
        d.indexOrder = value;
        return { reset: true, notice: "" };
      }
      if (field === "boundMode" && BOUND_MODES.some((opt) => opt.value === value)) {
        if (d.boundMode === value) return { reset: false, notice: "" };
        remember(d);
        d.boundMode = value;
        return { reset: true, notice: "" };
      }
      if (field === "plantRule" && PLANT_RULES.some((opt) => opt.value === value)) {
        if (d.plantRule === value) return { reset: false, notice: "" };
        remember(d);
        d.plantRule = value;
        return { reset: true, notice: "" };
      }
      return { reset: false, notice: "没有对应的选项。" };
    }

    if (action === "toggle-cell") {
      const { r, c } = parseCompoundValue(value);
      if (!Number.isInteger(r) || !Number.isInteger(c) || r < 0 || r >= s.rows || c < 0 || c >= s.cols) {
        return { reset: false, notice: "田块行列下标无效。" };
      }
      remember(d);
      const cellKey = `${r},${c}`;
      const next = d.cells[cellKey] === 1 ? 0 : 1;
      d.cells[cellKey] = next;
      return { reset: true, notice: `已将 plan[${r}][${c}] 设为 ${next}（${next === 1 ? "播种" : "休耕"}）。` };
    }

    if (action === "set-cell") {
      const { r, c, val } = parseCompoundValue(value);
      if (!Number.isInteger(r) || !Number.isInteger(c) || r < 0 || r >= s.rows || c < 0 || c >= s.cols || (val !== 0 && val !== 1)) {
        return { reset: false, notice: "单元格参数无效。" };
      }
      remember(d);
      d.cells[`${r},${c}`] = val;
      return { reset: true, notice: `已更新 plan[${r}][${c}] = ${val}。` };
    }

    if (action === "clear-matrix") {
      remember(d);
      d.cells = {};
      return { reset: true, notice: "已把二维列表 plan 全部重置为 0（休耕）。" };
    }

    if (action === "fill-ones") {
      remember(d);
      const all = {};
      for (let r = 0; r < s.rows; r += 1) {
        for (let c = 0; c < s.cols; c += 1) all[`${r},${c}`] = 1;
      }
      d.cells = all;
      return { reset: true, notice: "已把二维列表 plan 全部设为 1。" };
    }

    if (action === "add") {
      const act = String(value || "").trim();
      if (!MAIN_ALLOWED.includes(act)) return { reset: false, notice: "这条指令未在本课开放。" };
      if (d.selected !== null) {
        const idx = d.commands.findIndex((cmd) => cmd.id === d.selected);
        if (idx >= 0) {
          remember(d);
          d.commands[idx] = { id: d.commands[idx].id, action: act };
          d.selected = null;
          return { reset: true, notice: `已替换为「${ACTIONS[act].label}」。` };
        }
        d.selected = null;
      }
      if (d.commands.length >= limit) {
        return { reset: false, notice: `最多只能放 ${limit} 张指令卡。` };
      }
      remember(d);
      d.commands.push({ id: d.nextId++, action: act });
      return { reset: true, notice: "" };
    }

    if (action === "select") {
      const stepId = Number(value);
      if (!d.commands.some((cmd) => cmd.id === stepId)) return { reset: false, notice: "" };
      d.selected = d.selected === stepId ? null : stepId;
      return { reset: false, notice: "" };
    }

    if (action === "remove") {
      const stepId = Number(value);
      const next = d.commands.filter((cmd) => cmd.id !== stepId);
      if (next.length === d.commands.length) return { reset: false, notice: "" };
      remember(d);
      d.commands = next;
      if (d.selected === stepId) d.selected = null;
      return { reset: true, notice: "" };
    }

    if (action === "clear") {
      if (!d.commands.length) return { reset: false, notice: "" };
      remember(d);
      d.commands = [];
      d.selected = null;
      return { reset: true, notice: "" };
    }

    if (action === "undo") {
      if (!d.undo) return { reset: false, notice: "当前没有可撤销的步骤。" };
      const snap = d.undo;
      d.undo = null;
      d.cells = cleanCells(snap.cells);
      d.indexOrder = snap.indexOrder || "";
      d.boundMode = snap.boundMode || "";
      d.plantRule = snap.plantRule || "";
      d.commands = copy(snap.commands || []);
      d.selected = snap.selected ?? null;
      d.nextId = Number(snap.nextId) || d.nextId;
      return { reset: true, notice: "已撤销上一步修改。" };
    }

    return { reset: false, notice: "没有对应的操作。" };
  }

  function feedback(m, p, attempt) {
    const recent = attempt || (p?.attempts || []).at(-1);
    if (!recent || recent.challengeKey !== m?.early?.key) return "";
    if (recent.success) {
      return `验收通过！${m.townVariantTitle}共 ${recent.expectedCount} 块目标田已按二维列表 plan[r][c] 精准播种，休耕格零误种！`;
    }
    return recent.failure || "请核对二维列表、下标顺序与循环边界后再试。";
  }

  function reference(m, p) {
    const s = resolveScenarioForMission(m);
    const d = draft(p);
    remember(d);
    const exactCells = {};
    for (let r = 0; r < s.rows; r += 1) {
      for (let c = 0; c < s.cols; c += 1) {
        exactCells[`${r},${c}`] = s.targetPlan[r][c];
      }
    }
    d.cells = exactCells;
    d.indexOrder = "row-col";
    d.boundMode = "len";
    d.plantRule = "if_one";
    d.commands = [
      { id: d.nextId++, action: "patch_loop" },
      { id: d.nextId++, action: "return_farm" },
      { id: d.nextId++, action: "report" }
    ];
    d.selected = null;
    return d;
  }

  const adapter = {
    revision,
    LESSON_NO,
    DEFAULT_LIMIT,
    MAX_LIMIT,
    ACTIONS,
    MAIN_ALLOWED,
    INDEX_ORDERS,
    BOUND_MODES,
    PLANT_RULES,
    scenario,
    resolveScenarioForMission,
    resolveMatrix,
    describeProgram,
    mission,
    draft,
    source,
    compile,
    assess,
    record,
    reconcile,
    render: (m, p, context = {}) => root.CodeQuestTownLesson25UI.render(m, p, context),
    builder: (m, p, context = {}) => root.CodeQuestTownLesson25UI.builder(m, p, context),
    edit,
    feedback,
    reference
  };

  root.CodeQuestTownLesson25 = adapter;
  root.CodeQuestStructuredLessons.supersede(LESSON_NO, adapter);
  root.CodeQuestStructuredLessons.registerVariant("2.2", LESSON_NO, adapter);
})(typeof globalThis !== "undefined" ? globalThis : window);
