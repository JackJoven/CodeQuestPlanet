// 归属工单：11 · 阶段 3（集市经济）（第 19 课 · 参数：炮塔力度 shoot(power) · 课程适配器）
// PRD 第 5 节对应行：| 19 | 参数 | **炮塔参数**：写 `shoot(power)` 函数（装弹 + `fire(power)`），在不同距离的泡泡前各调用一次 | `fire(power)` | 同一函数以不同实参被调用，每次落点 = 实参距离；0 距离正确 | 函数里写死常数；所有调用实参相同 |
(function (root) {
  "use strict";

  const LESSON_NO = 19;
  const revision = "2.2-19.1";
  const FUNCTION_NAME = "shoot";
  const PARAM_NAME = "power";
  const DEFAULT_LIMIT = 18;
  const MAX_LIMIT = 40;
  const MIN_POWER = 0;
  const MAX_POWER = 8;

  const ALLOWED_ACTIONS = ["move", "left", "right", "shoot"];
  const ALLOWED_FUNCTIONS = new Set(["move", "turn_left", "turn_right", "fire"]);
  const LANGUAGE_FEATURES = ["functions"];

  const ACTIONS = {
    move: { label: "前进", code: "move()", kind: "move" },
    left: { label: "左转", code: "turn_left()", kind: "turn" },
    right: { label: "右转", code: "turn_right()", kind: "turn" },
    shoot: { label: "炮塔发射", code: `${FUNCTION_NAME}(${PARAM_NAME})`, kind: "logic" }
  };

  const FACING_VECTORS = {
    N: { x: 0, y: -1 },
    E: { x: 1, y: 0 },
    S: { x: 0, y: 1 },
    W: { x: -1, y: 0 }
  };

  const DIR_LABELS = { N: "北", E: "东", S: "南", W: "西" };

  const E = () => root.CodeQuestEvidence;
  const copy = (value) => E().clone(value);

  function parsePower(value) {
    if (value === "" || value === null || value === undefined || typeof value === "boolean") {
      return null;
    }
    const n = Number(value);
    return Number.isInteger(n) && n >= MIN_POWER && n <= MAX_POWER ? n : null;
  }

  function manhattan(a, b) {
    return Math.abs(Number(a.x) - Number(b.x)) + Math.abs(Number(a.y) - Number(b.y));
  }

  function compareIds(a, b) {
    return a < b ? -1 : a > b ? 1 : 0;
  }

  function findActiveCannon(town, novaPos) {
    const cannons = Array.isArray(town?.cannons) ? town.cannons : [];
    const nova = novaPos || { x: 0, y: 0 };
    let best = null;
    let bestDist = Infinity;
    for (const c of cannons) {
      if (!c || !c.at) continue;
      const dist = manhattan(c.at, nova);
      if (!best || dist < bestDist || (dist === bestDist && compareIds(c.id, best.id) < 0)) {
        best = c;
        bestDist = dist;
      }
    }
    return best;
  }

  function applyTiles(width, height, stoneCoords, waterCoords, voids = []) {
    const stone = new Set(stoneCoords.map(([x, y]) => `${x},${y}`));
    const water = new Set(waterCoords.map(([x, y]) => `${x},${y}`));
    const voidSet = new Set(voids.map(([x, y]) => `${x},${y}`));
    const rows = [];
    for (let y = 0; y < height; y += 1) {
      let row = "";
      for (let x = 0; x < width; x += 1) {
        const key = `${x},${y}`;
        if (voidSet.has(key)) row += "_";
        else if (water.has(key)) row += "~";
        else if (stone.has(key)) row += "s";
        else row += "g";
      }
      rows.push(row);
    }
    return rows;
  }

  function buildIslandTerrain(grid, walkableCoords, highHills = []) {
    const walkableSet = new Set(walkableCoords.map(([x, y]) => `${x},${y}`));
    const hillSet = new Set(highHills.map(([x, y]) => `${x},${y}`));
    const heights = {};
    for (let y = 0; y < grid.length; y += 1) {
      const row = grid[y] || "";
      for (let x = 0; x < row.length; x += 1) {
        const ch = row[x];
        if (ch === "_" || ch === " " || ch === "~" || ch === "#") continue;
        const key = `${x},${y}`;
        if (walkableSet.has(key)) continue;
        heights[key] = hillSet.has(key) ? 2 : 1;
      }
    }
    return {
      version: "1.8",
      heights,
      stairs: [],
      portals: [],
      switches: [],
      gates: []
    };
  }

  function makeRampartScenario({
    key,
    title,
    variantTitle,
    goal,
    width = 12,
    height = 9,
    start,
    startDir,
    limit = DEFAULT_LIMIT,
    stoneCoords,
    waterCoords,
    voids = [[0, 0], [11, 0], [0, 8], [11, 8]],
    highHills = [],
    cannons,
    balloons,
    bridges,
    canals = [],
    windmillAt,
    bakeryAt,
    houses,
    stalls,
    crates,
    pines,
    posts,
    refCommands,
    hints
  }) {
    const grid = applyTiles(width, height, stoneCoords, waterCoords, voids);
    const terrain = buildIslandTerrain(grid, stoneCoords, highHills);

    const cannonSpecs = cannons.map((c) => ({
      id: c.id,
      at: { x: c.at.x, y: c.at.y },
      facing: c.facing,
      range: 8,
      ammo: c.ammo ?? 2,
      aim: null
    }));

    const balloonSpecs = balloons.map((b) => ({
      id: b.id,
      spawnTick: 0,
      stationary: true,
      path: [{ x: b.at.x, y: b.at.y }],
      expectedCannonId: b.cannonId,
      expectedPower: b.distance
    }));

    const props = [
      ...bridges.map((b) => ({
        kind: "plank-bridge",
        at: { x: b.at.x, y: b.at.y },
        axis: b.axis,
        variant: "oak"
      })),
      ...canals.map((c) => ({
        kind: "canal",
        at: { x: c.at.x, y: c.at.y },
        flowing: true,
        flowDir: c.flowDir || "S"
      })),
      { kind: "windmill", at: { x: windmillAt.x, y: windmillAt.y }, facing: "E", spinOnComplete: true },
      { kind: "bakery", at: { x: bakeryAt.x, y: bakeryAt.y }, facing: "E" },
      ...houses.map((h) => ({ kind: h.kind || "house", at: { x: h.at.x, y: h.at.y }, facing: "E" })),
      ...stalls.map((st) => ({ kind: "stall", at: { x: st.at.x, y: st.at.y }, facing: "E" })),
      ...crates.map(([x, y]) => ({ kind: "crates", at: { x, y }, facing: "E" })),
      ...pines.map(([x, y]) => ({ kind: "pines", at: { x, y }, facing: "E" }))
    ];

    const landmarks = props
      .filter((item) => item.kind !== "plank-bridge" && item.kind !== "canal")
      .map((item) => ({ kind: item.kind, at: copy(item.at) }));

    const worldLabels = [
      { at: { x: start.x, y: start.y }, text: "城防起点" },
      ...cannonSpecs.map((c) => ({
        at: { x: c.at.x, y: c.at.y },
        text: `${c.id}·朝${DIR_LABELS[c.facing]}`
      })),
      ...balloonSpecs.map((b) => ({
        at: { x: b.path[0].x, y: b.path[0].y },
        text: b.id
      }))
    ];

    const distances = balloonSpecs.map((b) => b.expectedPower);

    return {
      key,
      title,
      variantTitle,
      goal,
      grid,
      start,
      startDir,
      limit,
      energy: 60,
      terrain,
      town: {
        version: "2.2",
        diorama: false,
        cannons: cannonSpecs,
        balloons: balloonSpecs.map(({ id, spawnTick, stationary, path }) => ({
          id,
          spawnTick,
          stationary,
          path
        }))
      },
      props,
      landmarks,
      bridges: copy(bridges),
      canals: copy(canals),
      posts: copy(posts),
      targetDetails: balloonSpecs.map((b) => ({
        id: b.id,
        cannonId: b.expectedCannonId,
        distance: b.expectedPower,
        at: copy(b.path[0])
      })),
      distances,
      worldLabels,
      refCommands,
      hints
    };
  }

  function makeGuidedScenario() {
    // 12x9 西港海防垛口：C1(2,2) 朝东打 B1(4,2)[2格]，过木桥 (6,3) 到 C2(9,2) 朝南打 B2(9,6)[4格]
    const stoneCoords = [
      [1, 3], [2, 3], [3, 3], [4, 3], [5, 3], [6, 3], [7, 3], [8, 3], [9, 3]
    ];
    const waterCoords = [
      [3, 2],
      [6, 0], [6, 1], [6, 2], [6, 4], [6, 5], [6, 6], [6, 7], [6, 8],
      [7, 4], [8, 4], [9, 4], [10, 4],
      [7, 5], [8, 5], [9, 5], [10, 5]
    ];
    return makeRampartScenario({
      key: "guided-0",
      title: "海防炮塔：参数 shoot(power)",
      variantTitle: "西港海防垛口（射距 2 格与 4 格）",
      goal: "先在「炮塔函数」页签把 def shoot(power): 的开炮力度绑定到参数 power（fire(power)），再到两座海防炮台旁按各自距离调用 shoot(power)，击破全部泡泡怪。",
      start: { x: 1, y: 3 },
      startDir: "E",
      limit: 16,
      stoneCoords,
      waterCoords,
      highHills: [[0, 2], [11, 2], [1, 7], [10, 7]],
      cannons: [
        { id: "C1", at: { x: 2, y: 2 }, facing: "E", ammo: 2 },
        { id: "C2", at: { x: 9, y: 2 }, facing: "S", ammo: 2 }
      ],
      balloons: [
        { id: "B1", at: { x: 4, y: 2 }, cannonId: "C1", distance: 2 },
        { id: "B2", at: { x: 9, y: 6 }, cannonId: "C2", distance: 4 }
      ],
      bridges: [{ at: { x: 6, y: 3 }, axis: "x" }],
      canals: [
        { at: { x: 6, y: 1 }, flowDir: "S" },
        { at: { x: 6, y: 5 }, flowDir: "S" }
      ],
      windmillAt: { x: 1, y: 1 },
      bakeryAt: { x: 1, y: 5 },
      houses: [
        { kind: "house", at: { x: 10, y: 1 } },
        { kind: "house-blue", at: { x: 4, y: 6 } }
      ],
      stalls: [{ at: { x: 2, y: 6 } }],
      crates: [[3, 5], [10, 3]],
      pines: [[0, 2], [11, 2], [1, 7]],
      posts: [
        { cannonId: "C1", at: { x: 2, y: 3 }, distance: 2 },
        { cannonId: "C2", at: { x: 9, y: 3 }, distance: 4 }
      ],
      refCommands: [
        { action: "move" },
        { action: "shoot", argument: 2 },
        { action: "move" }, { action: "move" }, { action: "move" },
        { action: "move" }, { action: "move" }, { action: "move" }, { action: "move" },
        { action: "shoot", argument: 4 }
      ],
      hints: [
        "点开上方「炮塔函数」页签，把 fire() 的力度选为「传入参数 power」；如果写死 fire(2)，第一门 C1 能打中，但第二门 C2 会落进水里打空！",
        "先向东走 1 格站到 C1(2,2) 南侧 (2,3)，C1 朝东面对 2 格外的 B1(4,2)；再往东过木桥走 7 格到 C2(9,2) 南侧 (9,3)，C2 朝南面对 4 格外的 B2(9,6)。",
        "局部示例：炮塔函数选「传入参数 power」；主程序放 move() → shoot(2) → 7 个 move() → shoot(4)。"
      ]
    });
  }

  function makeChallengeScenario0() {
    // 12x9 挑战 0：C1(1,3) 朝南打 B1(1,6)[3格]，过桥 (5,3) 到 C2(9,5) 朝西打 B2(4,5)[5格]
    const stoneCoords = [
      [2, 1], [2, 2], [2, 3], [3, 3], [4, 3], [5, 3], [6, 3], [7, 3], [8, 3],
      [8, 4], [8, 5]
    ];
    const waterCoords = [
      [1, 4], [1, 5],
      [5, 0], [5, 1], [5, 2], [5, 4], [5, 5], [5, 6], [5, 7], [5, 8],
      [6, 5], [7, 5]
    ];
    return makeRampartScenario({
      key: "challenge-0",
      title: "独立海防 · 南岸栈桥双炮台",
      variantTitle: "南岸栈桥防线（射距 3 格与 5 格）",
      goal: "换到南岸防线！起点朝南，先走到 C1(1,3) 旁打掉南边 3 格外的 B1，再跨过港湾木桥走到 C2(9,5) 旁打掉西边 5 格外的 B2。",
      start: { x: 2, y: 1 },
      startDir: "S",
      limit: 20,
      stoneCoords,
      waterCoords,
      highHills: [[0, 2], [10, 1], [11, 4], [6, 7]],
      cannons: [
        { id: "C1", at: { x: 1, y: 3 }, facing: "S", ammo: 2 },
        { id: "C2", at: { x: 9, y: 5 }, facing: "W", ammo: 2 }
      ],
      balloons: [
        { id: "B1", at: { x: 1, y: 6 }, cannonId: "C1", distance: 3 },
        { id: "B2", at: { x: 4, y: 5 }, cannonId: "C2", distance: 5 }
      ],
      bridges: [{ at: { x: 5, y: 3 }, axis: "x" }],
      canals: [
        { at: { x: 5, y: 1 }, flowDir: "S" },
        { at: { x: 5, y: 6 }, flowDir: "S" }
      ],
      windmillAt: { x: 10, y: 1 },
      bakeryAt: { x: 1, y: 1 },
      houses: [
        { kind: "house", at: { x: 7, y: 1 } },
        { kind: "house-blue", at: { x: 10, y: 7 } }
      ],
      stalls: [{ at: { x: 2, y: 7 } }],
      crates: [[3, 1], [9, 3]],
      pines: [[0, 2], [11, 4], [6, 7]],
      posts: [
        { cannonId: "C1", at: { x: 2, y: 3 }, distance: 3 },
        { cannonId: "C2", at: { x: 8, y: 5 }, distance: 5 }
      ],
      refCommands: [
        { action: "move" }, { action: "move" },
        { action: "shoot", argument: 3 },
        { action: "left" },
        { action: "move" }, { action: "move" }, { action: "move" },
        { action: "move" }, { action: "move" }, { action: "move" },
        { action: "right" },
        { action: "move" }, { action: "move" },
        { action: "shoot", argument: 5 }
      ],
      hints: [
        "确认「炮塔函数」仍选「传入参数 power」（支持 0 格及任意 1–8 格距离）。",
        "起点 (2,1) 朝南：先走 2 格到 (2,3) 调用 shoot(3)；再左转朝东走 6 格过木桥到 (8,3)，右转朝南走 2 格到 (8,5) 调用 shoot(5)。",
        "局部示例：move×2 → shoot(3) → left → move×6 → right → move×2 → shoot(5)。"
      ]
    });
  }

  function makeChallengeScenario1() {
    // 12x9 挑战 1：三联炮台（N 2格 / W 1格 / E 6格），横向港渠 y=4 经 z 向木桥 (5,4) 连通
    const stoneCoords = [
      [2, 7], [2, 6], [3, 6], [4, 6], [5, 6], [5, 5], [5, 4], [5, 3], [4, 3]
    ];
    const waterCoords = [
      [1, 5],
      [2, 4], [3, 4], [4, 4], [6, 4], [7, 4], [8, 4], [9, 4], [10, 4], [11, 4],
      [5, 2], [6, 2], [7, 2], [8, 2], [9, 2]
    ];
    return makeRampartScenario({
      key: "challenge-1",
      title: "独立海防 · 三联灯塔防线",
      variantTitle: "三联灯塔炮阵（射距 2、1、6 格）",
      goal: "三座海湾炮台各自面对不同距离（2 格、1 格、6 格）！保持同一份 shoot(power) 函数，依次走到三座炮台旁输入对应实参。",
      start: { x: 2, y: 7 },
      startDir: "N",
      limit: 20,
      stoneCoords,
      waterCoords,
      highHills: [[0, 2], [1, 1], [11, 1], [11, 7]],
      cannons: [
        { id: "C1", at: { x: 1, y: 6 }, facing: "N", ammo: 2 },
        { id: "C2", at: { x: 4, y: 2 }, facing: "E", ammo: 2 },
        { id: "C3", at: { x: 5, y: 7 }, facing: "W", ammo: 2 }
      ],
      balloons: [
        { id: "B1", at: { x: 1, y: 4 }, cannonId: "C1", distance: 2 },
        { id: "B2", at: { x: 10, y: 2 }, cannonId: "C2", distance: 6 },
        { id: "B3", at: { x: 4, y: 7 }, cannonId: "C3", distance: 1 }
      ],
      bridges: [{ at: { x: 5, y: 4 }, axis: "z" }],
      canals: [
        { at: { x: 3, y: 4 }, flowDir: "E" },
        { at: { x: 8, y: 4 }, flowDir: "E" }
      ],
      windmillAt: { x: 1, y: 1 },
      bakeryAt: { x: 8, y: 1 },
      houses: [
        { kind: "house", at: { x: 10, y: 6 } },
        { kind: "house-blue", at: { x: 3, y: 1 } }
      ],
      stalls: [{ at: { x: 9, y: 7 } }],
      crates: [[6, 6], [3, 3]],
      pines: [[0, 2], [11, 1], [0, 7], [11, 7]],
      posts: [
        { cannonId: "C1", at: { x: 2, y: 6 }, distance: 2 },
        { cannonId: "C3", at: { x: 5, y: 6 }, distance: 1 },
        { cannonId: "C2", at: { x: 4, y: 3 }, distance: 6 }
      ],
      refCommands: [
        { action: "move" },
        { action: "shoot", argument: 2 },
        { action: "right" },
        { action: "move" }, { action: "move" }, { action: "move" },
        { action: "shoot", argument: 1 },
        { action: "left" },
        { action: "move" }, { action: "move" }, { action: "move" },
        { action: "left" },
        { action: "move" },
        { action: "shoot", argument: 6 }
      ],
      hints: [
        "南岸有两座炮台：C1(1,6) 朝北距 B1(1,4) 仅 2 格；C3(5,7) 朝西贴脸距 B3(4,7) 只有 1 格。",
        "北岸 C2(4,2) 朝东跨越 5 格海面射向 B2(10,2)，需要传入力度 6。不要用固定数字或重复同一个参数。",
        "局部示例：move → shoot(2) → right → move×3 → shoot(1) → left → move×3 → left → move → shoot(6)。"
      ]
    });
  }

  function makeChallengeScenario2() {
    // 12x9 挑战 2：C1(8,7) 朝西近距 B1(7,7)[1格]，过木桥 (6,5) 到 C2(2,5) 朝北远射 B2(2,1)[4格]
    const stoneCoords = [
      [9, 6], [8, 6], [8, 5], [7, 5], [6, 5], [5, 5], [4, 5], [3, 5]
    ];
    const waterCoords = [
      [6, 0], [6, 1], [6, 2], [6, 3], [6, 4], [6, 6], [6, 7], [6, 8],
      [7, 6], [2, 4], [2, 3], [2, 2]
    ];
    return makeRampartScenario({
      key: "challenge-2",
      title: "独立海防 · 西湾哨塔远射",
      variantTitle: "西湾回廊（射距 1 格与 4 格）",
      goal: "起点朝西出发！先在东侧哨台调用 shoot(1) 清除贴近城墙的 B1，再跨过港湾木桥走到 C2(2,5) 旁调用 shoot(4) 远射海湾对岸的 B2。",
      start: { x: 9, y: 6 },
      startDir: "W",
      limit: 16,
      stoneCoords,
      waterCoords,
      highHills: [[0, 1], [1, 2], [10, 1], [11, 2], [0, 7]],
      cannons: [
        { id: "C1", at: { x: 8, y: 7 }, facing: "W", ammo: 2 },
        { id: "C2", at: { x: 2, y: 5 }, facing: "N", ammo: 2 }
      ],
      balloons: [
        { id: "B1", at: { x: 7, y: 7 }, cannonId: "C1", distance: 1 },
        { id: "B2", at: { x: 2, y: 1 }, cannonId: "C2", distance: 4 }
      ],
      bridges: [{ at: { x: 6, y: 5 }, axis: "x" }],
      canals: [
        { at: { x: 6, y: 2 }, flowDir: "S" },
        { at: { x: 6, y: 7 }, flowDir: "S" }
      ],
      windmillAt: { x: 10, y: 1 },
      bakeryAt: { x: 10, y: 4 },
      houses: [
        { kind: "house", at: { x: 4, y: 1 } },
        { kind: "house-blue", at: { x: 10, y: 7 } }
      ],
      stalls: [{ at: { x: 4, y: 7 } }],
      crates: [[9, 4], [1, 6]],
      pines: [[0, 1], [1, 2], [11, 2], [0, 7]],
      posts: [
        { cannonId: "C1", at: { x: 8, y: 6 }, distance: 1 },
        { cannonId: "C2", at: { x: 3, y: 5 }, distance: 4 }
      ],
      refCommands: [
        { action: "move" },
        { action: "shoot", argument: 1 },
        { action: "right" },
        { action: "move" },
        { action: "left" },
        { action: "move" }, { action: "move" }, { action: "move" }, { action: "move" }, { action: "move" },
        { action: "shoot", argument: 4 }
      ],
      hints: [
        "C1(8,7) 朝西紧邻 B1(7,7)，距离只有 1 格；C2(2,5) 朝北跨越 3 格水面射向 B2(2,1)，距离是 4 格。",
        "起点 (9,6) 朝西走 1 步到 (8,6) 调用 shoot(1)，右转北上 1 格到 (8,5)，再左转朝西走 5 格过木桥到达 (3,5) 调用 shoot(4)。",
        "局部示例：move → shoot(1) → right → move → left → move×5 → shoot(4)。"
      ]
    });
  }

  function scenario(phase = "guided", variant = 0) {
    if (phase === "challenge") {
      const idx = ((Number(variant) || 0) % 3 + 3) % 3;
      if (idx === 0) return makeChallengeScenario0();
      if (idx === 1) return makeChallengeScenario1();
      return makeChallengeScenario2();
    }
    return makeGuidedScenario();
  }

  function sanitizeCommand(item, fallbackId) {
    const rawAction = String(item?.action || "").trim();
    const action = rawAction === "turn_left"
      ? "left"
      : rawAction === "turn_right"
        ? "right"
        : rawAction === "call"
          ? "shoot"
          : rawAction;
    if (!ALLOWED_ACTIONS.includes(action)) return null;
    const rawId = Number(item?.id);
    const id = Number.isInteger(rawId) && rawId > 0 ? rawId : fallbackId;
    if (action === "shoot") {
      return {
        id,
        action: "shoot",
        argument: parsePower(item?.argument)
      };
    }
    return { id, action };
  }

  function draft(p) {
    const phase = p?.phase === "challenge" ? "challenge" : "guided";
    const variant = Number.isInteger(Number(p?.variant)) ? Number(p.variant) : 0;
    const taskKey = `${phase}-${variant}`;
    p.townDrafts ||= {};
    if (!p.townDrafts[taskKey] || typeof p.townDrafts[taskKey] !== "object") {
      p.townDrafts[taskKey] = {
        binding: null,
        constant: 2,
        commands: [],
        selected: null,
        nextId: 1,
        undo: null
      };
    }
    const d = p.townDrafts[taskKey];
    d.binding = d.binding === "power" || d.binding === "constant" ? d.binding : null;
    const parsedConstant = parsePower(d.constant);
    d.constant = parsedConstant !== null ? parsedConstant : 2;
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
            explanationEvidence: p.explanationEvidence ? copy(p.explanationEvidence) : null,
            debugObservation: p.debugObservation ? copy(p.debugObservation) : null,
            townDrafts: copy(p.townDrafts || {}),
            parameterDrafts: copy(p.parameterDrafts || {}),
            parameterIntroEvidence: copy(p.parameterIntroEvidence || {}),
            savedParameterDefinition: p.savedParameterDefinition ? copy(p.savedParameterDefinition) : null
          }
        };
      }
      p.contentRevision = revision;
      p.phase = "guided";
      p.variant = 0;
      p.townDrafts = {};
      p.parameterDrafts = {};
      p.parameterIntroEvidence = {};
      p.savedParameterDefinition = null;
      p.mastered = false;
      p.completed = false;
      p.guidedComplete = false;
      p.guidedEvidence = null;
      p.repairEvidence = null;
      p.debugObservation = null;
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
      lessonMode: "v22-town-cannon-power-parameter",
      title: s.title,
      grid: s.grid,
      startOverride: copy(s.start),
      startDir: s.startDir,
      targetPositions: [],
      required: 0,
      energy: s.energy,
      terrain: copy(s.terrain),
      town: copy(s.town),
      worldProps: copy(s.props),
      worldLabels: copy(s.worldLabels),
      allowed: ALLOWED_ACTIONS.slice(),
      limit,
      solution: [],
      solutionFn: [],
      routeChoices: [],
      pythonStudio: null,
      functionEnabled: true,
      townVariantTitle: s.variantTitle,
      lessonInputs: s.distances.slice(),
      townLessonMeta: {
        title: s.title,
        variantTitle: s.variantTitle,
        distances: s.distances.slice(),
        bridges: copy(s.bridges),
        canals: copy(s.canals),
        landmarks: copy(s.landmarks),
        posts: copy(s.posts),
        targetDetails: copy(s.targetDetails),
        refCommands: copy(s.refCommands)
      },
      semanticConstraints: {
        capability: "cannon-power-parameter",
        functionName: FUNCTION_NAME,
        paramName: PARAM_NAME,
        distances: s.distances.slice(),
        cannonPositions: s.town.cannons.map((c) => ({ id: c.id, x: c.at.x, y: c.at.y, facing: c.facing })),
        targets: s.targetDetails.map((t) => ({ id: t.id, x: t.at.x, y: t.at.y, distance: t.distance })),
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
        rule: "同一个 def shoot(power): 函数用参数 power 决定 fire(power) 的飞行格数（0–8 格），调用时分别传入目标距离。",
        mainStarter: [],
        functionStarter: [],
        faulty: [],
        phaseLabels: ["构造炮塔参数函数", "海港换位迁移"],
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

  function program(m, d, preview = false) {
    const commands = Array.isArray(d?.commands) ? d.commands : [];
    const limit = Number.isInteger(m?.limit) && m.limit > 0 ? m.limit : DEFAULT_LIMIT;
    if (!preview && commands.length === 0) {
      throw new Error("请先从左侧“选择指令”加入前进、转向或 shoot(power) 卡片。");
    }
    if (!preview && commands.length > limit) {
      throw new Error(`最多放 ${limit} 张指令卡。`);
    }

    const hasCalls = commands.some((c) => c.action === "shoot");
    const binding = d?.binding === "power" || d?.binding === "constant" ? d.binding : null;
    const constVal = parsePower(d?.constant);

    if (!preview && hasCalls && !binding) {
      throw new Error("请先打开“炮塔函数”页签，为 def shoot(power): 选择开炮力度来源。");
    }
    if (!preview && hasCalls && binding === "constant" && constVal === null) {
      throw new Error("请先在“炮塔函数”页签选好固定力度（0–8）。");
    }

    const lines = [];
    const defLines = [];
    const showDef = hasCalls || (preview && binding !== null);
    if (showDef) {
      const argExpr = binding === "power"
        ? PARAM_NAME
        : binding === "constant"
          ? (constVal !== null ? String(constVal) : "?")
          : "?";
      defLines.push(`def ${FUNCTION_NAME}(${PARAM_NAME}):`);
      defLines.push(`    fire(${argExpr})`);
      lines.push(...defLines, "");
    }

    const steps = [];
    for (let index = 0; index < commands.length; index += 1) {
      const cmd = commands[index];
      const info = ACTIONS[cmd.action];
      if (!info) {
        throw new Error(`第 ${index + 1} 条指令无效。`);
      }
      const lineNo = lines.length + 1;
      if (cmd.action === "shoot") {
        const arg = parsePower(cmd.argument);
        if (!preview && arg === null) {
          throw new Error(`请先为第 ${index + 1} 条 shoot() 选择发射力度（0–8 格）。`);
        }
        const argText = arg !== null ? String(arg) : "?";
        const code = `${FUNCTION_NAME}(${argText})`;
        const label = arg !== null ? `炮塔发射 ${FUNCTION_NAME}(${argText})` : `炮塔发射 ${FUNCTION_NAME}(?)`;
        lines.push(code);
        steps.push({
          id: `command-${cmd.id}`,
          commandId: cmd.id,
          index,
          kind: "shoot",
          argument: arg,
          label,
          code,
          line: lineNo,
          endLine: lineNo
        });
      } else {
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

    return {
      source: lines.join("\n"),
      defLines,
      steps,
      hasCalls,
      binding,
      constant: constVal
    };
  }

  function source(m, d, preview = false) {
    return program(m, d, preview).source;
  }

  async function runSingleWorld(worldSpec, townSpec, initialEnergy, sourceCode, Sk) {
    const runtime = root.CodeQuestPythonRuntime.create({
      Sk,
      initialEnergy,
      apiCallLimit: 180,
      allowedFunctions: ALLOWED_FUNCTIONS,
      languageFeatures: LANGUAGE_FEATURES,
      town: copy(townSpec),
      world: copy(worldSpec)
    });
    try {
      const result = await runtime.compile(sourceCode);
      return {
        events: result.events || [],
        finalState: result.finalState || {},
        error: null
      };
    } catch (error) {
      return {
        events: error.partialEvents || [],
        finalState: error.partialState || {},
        error: root.CodeQuestPythonRuntime.friendlyErrorMessage(error)
      };
    }
  }

  async function runZeroBoundaryProbe(description, Sk) {
    if (!description.hasCalls || !description.defLines.length) {
      return {
        tested: false,
        passed: false,
        reason: "missing-shoot-def",
        power: null,
        hit: false,
        ammoRemaining: null,
        error: null
      };
    }

    const probeCode = `${description.defLines.join("\n")}\n\n${FUNCTION_NAME}(0)`;
    const probeWorld = {
      grid: ["ggggg", "gSggg", "ggggg"],
      start: { x: 1, y: 1 },
      startDir: "E",
      required: 0,
      targetPositions: [],
      terrain: { version: "1.8", heights: {}, stairs: [], portals: [], switches: [], gates: [] }
    };
    const probeTown = {
      version: "2.2",
      cannons: [{ id: "C1", at: { x: 2, y: 1 }, facing: "E", range: 8, ammo: 1, aim: null }],
      balloons: [{ id: "B0", spawnTick: 0, stationary: true, path: [{ x: 2, y: 1 }] }]
    };

    const exec = await runSingleWorld(probeWorld, probeTown, 20, probeCode, Sk);
    const fireEvents = (exec.events || []).filter((e) => e.type === "town-fire");
    const shotEvt = fireEvents[0] || null;
    const target = shotEvt?.shot?.to || shotEvt?.town?.target || null;
    const ammoRemaining = exec.finalState?.town?.cannons?.[0]?.ammo ?? null;
    const poppedCount = Number(exec.finalState?.town?.poppedCount ?? 0);
    const passed = Boolean(
      !exec.error
      && fireEvents.length === 1
      && !shotEvt.failure
      && shotEvt.shot?.power === 0
      && target?.x === 2
      && target?.y === 1
      && shotEvt.hit === true
      && poppedCount === 1
      && ammoRemaining === 0
    );

    return {
      tested: true,
      passed,
      reason: passed ? "ok" : (exec.error ? "runtime-error" : "wrong-distance"),
      power: shotEvt?.shot?.power ?? null,
      target: target ? { x: target.x, y: target.y } : null,
      hit: Boolean(shotEvt?.hit),
      poppedCount,
      ammoRemaining,
      error: exec.error || null
    };
  }

  async function compile(m, d, Sk = root.Sk) {
    const description = program(m, d, false);
    const primary = await runSingleWorld(
      {
        grid: m.grid,
        start: m.startOverride,
        startDir: m.startDir,
        required: m.required,
        targetPositions: m.targetPositions,
        terrain: m.terrain
      },
      m.town,
      m.energy,
      description.source,
      Sk
    );

    const callSteps = new Map();
    const callItems = description.steps.filter((s) => s.kind === "shoot");
    let callIdx = 0;

    const events = (primary.events || []).map((event) => {
      if (event.type === "function-call" && event.functionCall?.name === FUNCTION_NAME && event.callId != null) {
        callSteps.set(event.callId, callItems[callIdx] || null);
        callIdx += 1;
      }
      const mapped = event.callId != null
        ? callSteps.get(event.callId)
        : description.steps.find((s) => event.line >= s.line && event.line <= s.endLine);
      return {
        ...event,
        programStep: mapped?.id || null,
        stepLabel: mapped?.label || (event.callId != null ? `${FUNCTION_NAME}(${PARAM_NAME})` : "海防炮塔程序")
      };
    });

    const zeroBoundaryCheck = await runZeroBoundaryProbe(description, Sk);

    return {
      source: description.source,
      events,
      finalState: primary.finalState,
      error: primary.error,
      zeroBoundaryCheck
    };
  }

  function inspectShootDefinition(sourceCode) {
    const lines = String(sourceCode || "").split("\n");
    const defIdx = lines.findIndex((line) => /^\s*def\s+shoot\s*\(\s*([A-Za-z_]\w*)\s*\)\s*:/.test(line));
    if (defIdx < 0) {
      return { valid: false, paramName: null, fireArgs: [], usesParam: false, constantArg: null };
    }
    const defMatch = lines[defIdx].match(/^\s*def\s+shoot\s*\(\s*([A-Za-z_]\w*)\s*\)\s*:/);
    const paramName = defMatch[1];
    const bodyLines = [];
    for (let i = defIdx + 1; i < lines.length; i += 1) {
      const line = lines[i];
      if (!line.trim()) continue;
      if (!/^\s+/.test(line)) break;
      bodyLines.push(line.trim());
    }
    const fireArgs = [];
    for (const bodyLine of bodyLines) {
      const fireMatch = bodyLine.match(/^fire\s*\(\s*([^)]*)\s*\)$/);
      if (fireMatch) fireArgs.push(fireMatch[1].trim());
    }
    const usesParam = paramName === PARAM_NAME
      && fireArgs.length === 1
      && fireArgs[0] === paramName;
    const parsedConst = fireArgs.length === 1 && /^\d+$/.test(fireArgs[0]) ? Number(fireArgs[0]) : null;
    return {
      valid: fireArgs.length > 0,
      paramName,
      fireArgs,
      usesParam,
      constantArg: parsedConst
    };
  }

  function compactTown(t) {
    if (!t || typeof t !== "object") return null;
    return {
      poppedCount: Number(t.poppedCount || 0),
      lastFailure: t.lastFailure ? copy(t.lastFailure) : null,
      cannons: (t.cannons || []).map((c) => ({
        id: c.id,
        at: c.at ? { x: c.at.x, y: c.at.y } : null,
        facing: c.facing || "E",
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
      ticks: s.ticks,
      town: compactTown(s.town)
    };
  }

  function programModel(d) {
    return {
      binding: d?.binding || null,
      constant: d?.binding === "constant" ? parsePower(d?.constant) : null,
      commands: (d?.commands || []).map((c) => (
        c.action === "shoot"
          ? { id: c.id, action: "shoot", argument: parsePower(c.argument) }
          : { id: c.id, action: c.action }
      ))
    };
  }

  function assess(m, d, execution, assisted = false) {
    const rawEvents = execution?.events || [];
    const events = rawEvents.map((ev) => ({ ...ev, state: compactState(ev.state) }));
    const finalTown = execution?.finalState?.town || null;
    const expectedBalloons = m.town?.balloons || [];
    const requiredPop = expectedBalloons.length;
    const poppedCount = Number(finalTown?.poppedCount ?? 0);

    const cannonMap = new Map((m.town?.cannons || []).map((c) => [c.id, c]));
    const defInfo = inspectShootDefinition(execution?.source || "");

    const worldSuccess = Boolean(
      !execution?.error
      && requiredPop > 0
      && poppedCount === requiredPop
      && expectedBalloons.every((b) => {
        const fb = (finalTown?.balloons || []).find((item) => item.id === b.id);
        return fb?.status === "popped";
      })
    );

    const hasRawTopLevelFire = rawEvents.some((e) => e.type === "town-fire" && (e.callId === null || e.callId === undefined));

    const shootCalls = rawEvents
      .filter((e) => e.type === "function-call" && e.functionCall?.name === FUNCTION_NAME)
      .map((e) => {
        const sub = rawEvents.filter((item) => item.callId === e.callId);
        const fires = sub.filter((item) => item.type === "town-fire");
        const fireEvt = fires.find((item) => !item.failure) || fires[0] || null;
        const argPower = parsePower(e.functionCall?.arguments?.[PARAM_NAME]);
        const firedPower = fireEvt?.shot?.power ?? null;
        const cannonId = fireEvt?.shot?.cannonId || fireEvt?.town?.cannonId || null;
        const cannonSpec = cannonMap.get(cannonId) || null;
        const vec = cannonSpec ? (FACING_VECTORS[cannonSpec.facing || "E"] || FACING_VECTORS.E) : null;
        const target = fireEvt?.shot?.to || fireEvt?.town?.target || null;
        const landingMatchesPower = Boolean(
          cannonSpec
          && vec
          && target
          && argPower !== null
          && Number(target.x) === Number(cannonSpec.at.x) + vec.x * argPower
          && Number(target.y) === Number(cannonSpec.at.y) + vec.y * argPower
        );
        const matchesArg = argPower !== null && firedPower === argPower;
        const hit = Boolean(fireEvt && !fireEvt.failure && fireEvt.hit === true && fireEvt.town?.balloonId);
        const returned = sub.some((item) => item.type === "function-end");
        return {
          callId: e.callId,
          programStep: e.programStep || null,
          argument: argPower,
          firedPower,
          cannonId,
          target: target ? { x: target.x, y: target.y } : null,
          hit,
          balloonId: hit ? fireEvt.town.balloonId : null,
          matchesArg,
          landingMatchesPower,
          fireCount: fires.length,
          returned
        };
      });

    const poppedByValidShoot = new Set();
    for (const call of shootCalls) {
      if (call.hit && call.balloonId && call.matchesArg && call.landingMatchesPower && call.returned) {
        poppedByValidShoot.add(call.balloonId);
      }
    }

    const uniqueArgs = new Set(shootCalls.map((c) => c.argument).filter((v) => v !== null));
    const zeroCheck = execution?.zeroBoundaryCheck || null;
    const zeroBoundaryPassed = zeroCheck ? Boolean(zeroCheck.passed) : true;

    const conceptSuccess = Boolean(
      defInfo.valid
      && defInfo.usesParam
      && d?.binding === "power"
      && !hasRawTopLevelFire
      && shootCalls.length >= requiredPop
      && shootCalls.every((c) => c.returned && c.fireCount === 1 && c.matchesArg && c.landingMatchesPower)
      && poppedByValidShoot.size === requiredPop
      && uniqueArgs.size >= 2
      && zeroBoundaryPassed
    );

    const remainingBalloons = expectedBalloons.filter((b) => {
      const fb = (finalTown?.balloons || []).find((item) => item.id === b.id);
      return fb?.status !== "popped";
    });

    const fireEvents = rawEvents.filter((e) => e.type === "town-fire");
    const missedShots = fireEvents.filter((e) => !e.failure && e.hit === false);
    const isConstantBinding = Boolean(d?.binding === "constant" || (defInfo.valid && !defInfo.usesParam));

    let failure = execution?.error || "";
    if (!failure && !worldSuccess) {
      if (isConstantBinding && missedShots.length > 0) {
        const fixedNum = parsePower(defInfo.constantArg ?? d?.constant);
        failure = `def shoot(power): 里把力度写死成了 ${fixedNum ?? "固定数"}，面对不同距离的泡泡怪时会打偏（还剩 ${remainingBalloons.map((b) => b.id).join("、")}）！请切换为「传入参数 power」。`;
      } else if (missedShots.length > 0) {
        failure = `有炮弹打空了！请数清炮台到目标的格数，为每次 shoot() 传入对应的实参（还剩 ${remainingBalloons.map((b) => b.id).join("、")}）。`;
      } else {
        failure = `只击破了 ${poppedCount}/${requiredPop} 只泡泡怪，还差 ${remainingBalloons.map((b) => b.id).join("、")}。`;
      }
    } else if (!failure && !conceptSuccess) {
      if (isConstantBinding) {
        failure = "泡泡虽然击破，但 def shoot(power): 必须使用参数 power（fire(power)），不能写死常数。";
      } else if (hasRawTopLevelFire) {
        failure = "请通过定义并调用 shoot(power) 完成开炮，不要绕过函数直接调用 fire()。";
      } else if (uniqueArgs.size < 2) {
        failure = "必须用不同的实参多次调用同一个 shoot(power) 函数，不能所有调用传入相同的数字。";
      } else if (!zeroBoundaryPassed) {
        failure = "0 距离边界检查未通过：请确保 def shoot(power): 内部执行 fire(power) 以支持 shoot(0)。";
      } else {
        failure = "请用带参数 power 的 shoot(power) 以不同实参击破全部泡泡怪。";
      }
    }

    const model = programModel(d);
    const ruleSignature = conceptSuccess
      ? { capability: "cannon-power-parameter", fn: FUNCTION_NAME, param: PARAM_NAME, binding: "power", zeroBoundary: true }
      : { binding: d?.binding || "unset", constant: d?.binding === "constant" ? parsePower(d?.constant) : null };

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
      isFaulty: isConstantBinding,
      source: execution?.source || "",
      events: copy(events),
      program: [],
      routeProgram: [],
      path: [],
      trace: [],
      programModel: model,
      programVersion: E().canonical(model),
      ruleVersion: E().canonical(ruleSignature),
      practiceOnly: false,
      targetOrderCorrect: true,
      predictionCorrect: true,
      town: {
        requiredPop,
        poppedCount,
        binding: d?.binding || null,
        usesParam: defInfo.usesParam,
        calls: shootCalls,
        uniqueArguments: [...uniqueArgs],
        missedCount: missedShots.length,
        remainingIds: remainingBalloons.map((b) => b.id),
        zeroBoundaryCheck: zeroCheck ? copy(zeroCheck) : null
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
      binding: d.binding,
      constant: d.constant,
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

    if (action === "binding") {
      if (value !== "power" && value !== "constant") return { reset: false, notice: "" };
      if (d.binding === value) return { reset: false, notice: "" };
      remember(d);
      d.binding = value;
      return { reset: true, notice: "" };
    }

    if (field === "constant") {
      const nextConst = parsePower(value);
      if (nextConst === null || d.constant === nextConst) return { reset: false, notice: "" };
      remember(d);
      d.constant = nextConst;
      return { reset: true, notice: "" };
    }

    if (typeof field === "string" && field.startsWith("argument-")) {
      const cmdId = Number(field.slice(9));
      const cmd = d.commands.find((c) => c.id === cmdId && c.action === "shoot");
      if (!cmd) return { reset: false, notice: "" };
      const nextArg = parsePower(value);
      if (cmd.argument === nextArg) return { reset: false, notice: "" };
      remember(d);
      cmd.argument = nextArg;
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
        d.binding = d.undo.binding ?? null;
        d.constant = parsePower(d.undo.constant) ?? 2;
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
      const item = value === "shoot"
        ? {
            id,
            action: "shoot",
            argument: index >= 0 && d.commands[index].action === "shoot"
              ? d.commands[index].argument
              : null
          }
        : { id, action: value };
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
      return "先在「炮塔函数」设置 fire(power) 绑定参数 power，再回「主程序」走到炮台旁传入不同距离调用 shoot(power)。";
    }
    if (!attempt.success) {
      return attempt.failure || "对照海防图上的炮台朝向与泡泡距离，再调整参数后运行。";
    }
    if (p.mastered) {
      return "第 19 课已掌握！同一个 shoot(power) 通过不同参数适配了多座炮台与 0 距离边界。";
    }
    if (m.early?.independent) {
      return attempt.assisted
        ? "本图已完成，但之前看过了强提示。点“换一个等价海港”独立通过即可掌握。"
        : "海港换位迁移完成！";
    }
    return attempt.assisted
      ? "引导海防已完成！点“下一步：海港换位迁移”自己再独立完成一次即可掌握。"
      : "所有泡泡怪都用参数射距击破了！点“下一步：海港换位迁移”挑战新海港。";
  }

  function reference(m, p) {
    const s = scenario(p.phase, p.variant);
    const d = draft(p);
    remember(d);
    d.binding = "power";
    d.constant = 2;
    let nextId = 1;
    d.commands = s.refCommands.map((spec) => {
      const id = nextId++;
      return spec.action === "shoot"
        ? { id, action: "shoot", argument: spec.argument }
        : { id, action: spec.action };
    });
    d.nextId = nextId;
    d.selected = null;
    return d;
  }

  const adapter = {
    LESSON_NO,
    revision,
    FUNCTION_NAME,
    PARAM_NAME,
    DEFAULT_LIMIT,
    MAX_LIMIT,
    MIN_POWER,
    MAX_POWER,
    ALLOWED_ACTIONS,
    ACTIONS,
    scenario,
    draft,
    mission,
    program,
    source: (m, d, preview = false) => source(m, d, preview),
    compile,
    assess,
    record,
    reconcile,
    render: (m, p, context) => root.CodeQuestTownLesson19UI.render(m, p, context),
    builder: (m, p, context) => root.CodeQuestTownLesson19UI.builder(m, p, context),
    edit,
    feedback,
    reference,
    findActiveCannon,
    parsePower,
    inspectShootDefinition
  };

  root.CodeQuestTownLesson19 = adapter;
  root.CodeQuestStructuredLessons.supersede(LESSON_NO, adapter);
  root.CodeQuestStructuredLessons.registerVariant("2.2", LESSON_NO, adapter);
})(typeof globalThis !== "undefined" ? globalThis : window);
