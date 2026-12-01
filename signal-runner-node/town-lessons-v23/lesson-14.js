// 归属工单：04 · v2.3 第 14 课（铁匠供弹双塔守城 · 课程适配器）
// 知识点：if/else 与 and 布尔组合（短路径守城巡防 · 双塔主动换防 · 短路求值兼容）
(function (root) {
  "use strict";

  const LESSON_NO = 14;
  const revision = "2.3-14.1";
  const LIMIT = 24;
  const MIN_LOOP_COUNT = 1;
  const MAX_LOOP_COUNT = 8;
  const ALLOWED_FUNCTIONS = new Set([
    "move",
    "turn_left",
    "turn_right",
    "fire",
    "wait",
    "balloon_in_range",
    "has_ammo",
    "range"
  ]);
  const LANGUAGE_FEATURES = ["for-loops", "if-else"];

  const E = () => root.CodeQuestEvidence;
  const copy = (value) => E().clone(value);

  const ACTIONS = {
    move: "前进",
    left: "左转",
    right: "右转",
    wait: "等待",
    if_fire: "单拍条件",
    guard_loop: "巡防循环"
  };

  const SIMPLE_CODE = {
    move: "move()",
    left: "turn_left()",
    right: "turn_right()",
    wait: "wait()"
  };

  const CONDITION_CHOICES = [
    "balloon_in_range()",
    "not balloon_in_range()",
    "has_ammo()",
    "not has_ammo()"
  ];
  const RULE_MODES = ["cond", "always"];
  const CONNECTORS = ["none", "and", "or"];

  function normalizeAction(value) {
    const raw = String(value || "").trim();
    if (raw === "turn_left") return "left";
    if (raw === "turn_right") return "right";
    return Object.prototype.hasOwnProperty.call(ACTIONS, raw) ? raw : null;
  }

  function isValidLoopCount(value) {
    if (value === "" || value === null || value === undefined) return false;
    const n = Number(value);
    return Number.isInteger(n) && n >= MIN_LOOP_COUNT && n <= MAX_LOOP_COUNT;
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

  function assignRemainingZones(grid, zones) {
    const out = { ...zones };
    for (let y = 0; y < grid.length; y += 1) {
      const row = grid[y] || "";
      for (let x = 0; x < row.length; x += 1) {
        const ch = row[x];
        if (ch === "_" || ch === " " || ch === "~") continue;
        const key = `${x},${y}`;
        if (!out[key]) {
          out[key] = ch === "s" ? "plaza" : "farm";
        }
      }
    }
    return out;
  }

  function buildZones(grid, ranges) {
    const zones = {};
    for (const [x0, y0, x1, y1, kind] of ranges) {
      for (let y = y0; y <= y1; y += 1) {
        for (let x = x0; x <= x1; x += 1) {
          const ch = grid[y]?.[x];
          if (!ch || ch === "_" || ch === " " || ch === "~") continue;
          zones[`${x},${y}`] = kind;
        }
      }
    }
    return assignRemainingZones(grid, zones);
  }

  function scenario(phase, variant = 0) {
    const challenge = phase === "challenge";
    if (!challenge) {
      const grid = [
        "__~~~~~~~",
        "g#gggssss",
        "#ggsgsggg",
        "#gSsgss#g",
        "gggsggsgg",
        "#ggsgsggg",
        "gggsgssss",
        "g#gggg#gg"
      ];
      const zones = buildZones(grid, [
        [0, 1, 2, 6, "workshop"],
        [3, 2, 4, 6, "fort"],
        [5, 1, 8, 1, "plaza"],
        [5, 2, 5, 6, "plaza"],
        [6, 3, 7, 3, "plaza"],
        [5, 6, 8, 6, "plaza"]
      ]);
      const heights = {};
      for (let y = 2; y <= 6; y += 1) {
        heights[`3,${y}`] = 1;
        heights[`4,${y}`] = 1;
      }
      const start = { x: 2, y: 3 };
      const terrain = {
        version: "1.8",
        heights,
        stairs: [{ from: { x: 2, y: 3 }, to: { x: 3, y: 3 } }],
        portals: [],
        switches: [],
        gates: [],
        conveyors: [
          { at: { x: 1, y: 3 }, direction: "E" },
          { at: { x: 1, y: 5 }, direction: "E" }
        ]
      };
      const props = [
        { kind: "blacksmith", at: { x: 0, y: 3 }, facing: "E" },
        { kind: "crates", at: { x: 0, y: 2 } },
        { kind: "crates", at: { x: 0, y: 5 } },
        { kind: "target", at: { x: 4, y: 3 }, facing: "E" },
        { kind: "castle", at: { x: 4, y: 4 }, facing: "E" },
        { kind: "crates", at: { x: 4, y: 5 } },
        { kind: "house-blue", at: { x: 7, y: 3 }, facing: "S" },
        { kind: "pines", at: { x: 1, y: 1 } },
        { kind: "pines", at: { x: 1, y: 7 } },
        { kind: "pines", at: { x: 6, y: 7 } }
      ];
      const town = {
        version: "2.3",
        diorama: true,
        zones,
        cannons: [
          { id: "C1", at: { x: 4, y: 2 }, facing: "E", range: 3, ammo: 1, aim: { x: 6, y: 1 } },
          { id: "C2", at: { x: 4, y: 6 }, facing: "E", range: 3, ammo: 1, aim: { x: 6, y: 6 } }
        ],
        balloons: [
          { id: "B1", spawnTick: 2, path: [{ x: 8, y: 1 }, { x: 7, y: 1 }, { x: 6, y: 1 }, { x: 5, y: 1 }, { x: 5, y: 2 }, { x: 5, y: 3 }, { x: 5, y: 4 }] },
          { id: "B2", spawnTick: 2, path: [{ x: 8, y: 2 }, { x: 8, y: 1 }, { x: 7, y: 1 }, { x: 6, y: 1 }, { x: 5, y: 1 }, { x: 5, y: 2 }, { x: 5, y: 3 }, { x: 5, y: 4 }] },
          { id: "B3", spawnTick: 14, path: [{ x: 8, y: 6 }, { x: 7, y: 6 }, { x: 6, y: 6 }, { x: 5, y: 6 }, { x: 5, y: 5 }, { x: 5, y: 4 }] },
          { id: "B4", spawnTick: 15, path: [{ x: 8, y: 7 }, { x: 8, y: 6 }, { x: 7, y: 6 }, { x: 6, y: 6 }, { x: 5, y: 6 }, { x: 5, y: 5 }, { x: 5, y: 4 }] }
        ],
        ammoDrops: [
          { tick: 6, cannon: "C1", amount: 1 },
          { tick: 7, cannon: "C1", amount: 1 },
          { tick: 18, cannon: "C2", amount: 1 }
        ],
        gate: { at: { x: 5, y: 4 }, hp: 2, maxHp: 2, facing: "E" }
      };
      return {
        key: "guided-0",
        title: "铁匠供弹 · 双塔城防巡逻",
        variantTitle: "铁匠铺与双塔城防要塞",
        grid,
        start,
        startDir: "E",
        energy: 60,
        terrain,
        props,
        town,
        requiredPop: 4,
        patrolNote: "先上高台走到北塔 C1 旁 (3, 2) 巡防第 1 波（T2–T7），再沿城墙南下到南塔 C2 旁 (3, 6) 迎击第 2 波（T14–T18）。",
        worldLabels: [
          { at: { x: 0, y: 3 }, text: "铁匠 T6/T7/T18" },
          { at: { x: 4, y: 2 }, text: "C1 北炮塔" },
          { at: { x: 4, y: 6 }, text: "C2 南炮塔" },
          { at: { x: 5, y: 4 }, text: "城门 HP2" }
        ],
        hints: [
          "先用『前进』『左转』爬上青蓝城墙高台站在北塔 C1 旁 (3, 2)，不要原地站着不动；等第 1 波结束后再沿城墙走到南塔 C2 旁 (3, 6)。",
          "在每座炮塔旁都放一段『巡防循环』：条件把『泡泡在射程内』和『还有炮弹』用 and 连起来，缺一就 wait() 等泡泡进圈或等铁匠铺送弹。",
          "局部示例：先『前进 → 左转 → 前进』到 C1，放 1 张 5 拍『巡防循环』（balloon_in_range() and has_ammo()），再『左转 → 左转 → 前进×4』到 C2，再放 1 张 5 拍『巡防循环』。"
        ],
        refCommands: [
          { action: "move" },
          { action: "left" },
          { action: "move" },
          { action: "guard_loop", count: 5 },
          { action: "left" },
          { action: "left" },
          { action: "move" },
          { action: "move" },
          { action: "move" },
          { action: "move" },
          { action: "guard_loop", count: 5 }
        ]
      };
    }

    const v = ((Number(variant) || 0) % 3 + 3) % 3;
    if (v === 0) {
      // 变体 0：先南后北双堡换防（C2 南堡优先，再沿高台墙北上 C1）
      const grid = [
        "__~~~~~~~",
        "g#gsgssss",
        "#ggsgsg#g",
        "#ggsgsggg",
        "g#gsgsggg",
        "ggSsgssss",
        "g#gggg#gg",
        "gggg#gg#g"
      ];
      const zones = buildZones(grid, [
        [0, 1, 2, 6, "workshop"],
        [3, 1, 4, 5, "fort"],
        [5, 1, 8, 1, "plaza"],
        [5, 2, 5, 5, "plaza"],
        [5, 5, 8, 5, "plaza"]
      ]);
      const heights = {};
      for (let y = 1; y <= 5; y += 1) {
        heights[`3,${y}`] = 1;
        heights[`4,${y}`] = 1;
      }
      const start = { x: 2, y: 5 };
      const terrain = {
        version: "1.8",
        heights,
        stairs: [{ from: { x: 2, y: 5 }, to: { x: 3, y: 5 } }],
        portals: [],
        switches: [],
        gates: [],
        conveyors: [
          { at: { x: 1, y: 2 }, direction: "E" },
          { at: { x: 1, y: 3 }, direction: "E" }
        ]
      };
      const props = [
        { kind: "blacksmith", at: { x: 0, y: 3 }, facing: "E" },
        { kind: "crates", at: { x: 0, y: 2 } },
        { kind: "crates", at: { x: 1, y: 4 } },
        { kind: "target", at: { x: 4, y: 2 }, facing: "E" },
        { kind: "castle", at: { x: 4, y: 3 }, facing: "E" },
        { kind: "crates", at: { x: 4, y: 4 } },
        { kind: "house-blue", at: { x: 7, y: 2 }, facing: "S" },
        { kind: "pines", at: { x: 1, y: 1 } },
        { kind: "pines", at: { x: 1, y: 6 } },
        { kind: "pines", at: { x: 6, y: 6 } },
        { kind: "pines", at: { x: 4, y: 7 } },
        { kind: "pines", at: { x: 7, y: 7 } }
      ];
      const town = {
        version: "2.3",
        diorama: true,
        zones,
        cannons: [
          { id: "C1", at: { x: 4, y: 1 }, facing: "E", range: 3, ammo: 1, aim: { x: 6, y: 1 } },
          { id: "C2", at: { x: 4, y: 5 }, facing: "E", range: 3, ammo: 1, aim: { x: 7, y: 5 } }
        ],
        balloons: [
          { id: "B1", spawnTick: 1, path: [{ x: 8, y: 5 }, { x: 7, y: 5 }, { x: 6, y: 5 }, { x: 5, y: 5 }, { x: 5, y: 4 }, { x: 5, y: 3 }] },
          { id: "B2", spawnTick: 1, path: [{ x: 8, y: 6 }, { x: 8, y: 5 }, { x: 7, y: 5 }, { x: 6, y: 5 }, { x: 5, y: 5 }, { x: 5, y: 4 }, { x: 5, y: 3 }] },
          { id: "B3", spawnTick: 10, path: [{ x: 8, y: 1 }, { x: 7, y: 1 }, { x: 6, y: 1 }, { x: 5, y: 1 }, { x: 5, y: 2 }, { x: 5, y: 3 }] },
          { id: "B4", spawnTick: 11, path: [{ x: 8, y: 2 }, { x: 8, y: 1 }, { x: 7, y: 1 }, { x: 6, y: 1 }, { x: 5, y: 1 }, { x: 5, y: 2 }, { x: 5, y: 3 }] }
        ],
        ammoDrops: [
          { tick: 4, cannon: "C2", amount: 1 },
          { tick: 14, cannon: "C1", amount: 1 }
        ],
        gate: { at: { x: 5, y: 3 }, hp: 2, maxHp: 2, facing: "E" }
      };
      return {
        key: "challenge-0",
        title: "独立换防 · 先南后北双堡",
        variantTitle: "先南后北双堡换防",
        grid,
        start,
        startDir: "E",
        energy: 60,
        terrain,
        props,
        town,
        requiredPop: 4,
        patrolNote: "第 1 波先攻南路！先上台阶守南塔 C2 (3, 5)，再北上城墙守北塔 C1 (3, 1)。",
        worldLabels: [
          { at: { x: 0, y: 3 }, text: "铁匠供弹 T4/T14" },
          { at: { x: 4, y: 5 }, text: "C2 南塔先守" },
          { at: { x: 4, y: 1 }, text: "C1 北塔换防" },
          { at: { x: 5, y: 3 }, text: "城门 HP2" }
        ],
        hints: [
          "观察南路第 1 波 T1 就出发了，Nova 就在南塔 C2 台阶旁！先守 C2，再左转沿高台一路向北走到 C1。",
          "两段巡防都要用『泡泡在射程内 and 还有炮弹』：少一个条件都会在等弹或等怪时出错。",
          "局部示例：前进上到 C2 旁，巡防 4–5 拍清完 B1/B2，再左转朝北走 4 格到 C1 旁继续巡防 5 拍。"
        ],
        refCommands: [
          { action: "move" },
          { action: "guard_loop", count: 5 },
          { action: "left" },
          { action: "move" },
          { action: "move" },
          { action: "move" },
          { action: "move" },
          { action: "guard_loop", count: 5 }
        ]
      };
    }

    if (v === 1) {
      // 变体 1：跨木桥连通双塔防线（南北双岛由河心木桥 plank-bridge 连通）
      const grid = [
        "_~~~~~~~~_",
        "g#gSsgssss",
        "#gggsgsg#g",
        "~~~~s~~~~~",
        "g#ggsgsggg",
        "ggggsgsggg",
        "g#ggsgssss",
        "_g#gggg#gg"
      ];
      const zones = buildZones(grid, [
        [0, 1, 3, 2, "workshop"],
        [0, 4, 3, 6, "workshop"],
        [4, 1, 5, 2, "fort"],
        [4, 4, 5, 6, "fort"],
        [4, 3, 4, 3, "fort"],
        [6, 1, 9, 1, "plaza"],
        [6, 2, 6, 2, "plaza"],
        [6, 4, 6, 6, "plaza"],
        [7, 6, 9, 6, "plaza"]
      ]);
      const heights = {};
      for (const y of [1, 2, 4, 5, 6]) {
        heights[`4,${y}`] = 1;
        heights[`5,${y}`] = 1;
      }
      const start = { x: 3, y: 1 };
      const terrain = {
        version: "1.8",
        heights,
        stairs: [
          { from: { x: 3, y: 1 }, to: { x: 4, y: 1 } },
          { from: { x: 4, y: 2 }, to: { x: 4, y: 3 } },
          { from: { x: 4, y: 3 }, to: { x: 4, y: 4 } }
        ],
        portals: [],
        switches: [],
        gates: [],
        conveyors: [{ at: { x: 1, y: 2 }, direction: "E" }]
      };
      const props = [
        { kind: "blacksmith", at: { x: 0, y: 2 }, facing: "E" },
        { kind: "crates", at: { x: 1, y: 4 } },
        { kind: "plank-bridge", at: { x: 4, y: 3 }, axis: "z" },
        { kind: "target", at: { x: 5, y: 2 }, facing: "E" },
        { kind: "crates", at: { x: 5, y: 4 } },
        { kind: "castle", at: { x: 5, y: 5 }, facing: "E" },
        { kind: "house-blue", at: { x: 8, y: 2 }, facing: "S" },
        { kind: "pines", at: { x: 1, y: 1 } },
        { kind: "pines", at: { x: 1, y: 6 } },
        { kind: "pines", at: { x: 2, y: 7 } },
        { kind: "pines", at: { x: 7, y: 7 } }
      ];
      const town = {
        version: "2.3",
        diorama: true,
        zones,
        cannons: [
          { id: "C1", at: { x: 5, y: 1 }, facing: "E", range: 3, ammo: 1, aim: { x: 8, y: 1 } },
          { id: "C2", at: { x: 5, y: 6 }, facing: "E", range: 3, ammo: 1, aim: { x: 8, y: 6 } }
        ],
        balloons: [
          { id: "B1", spawnTick: 1, path: [{ x: 9, y: 1 }, { x: 8, y: 1 }, { x: 7, y: 1 }, { x: 6, y: 1 }, { x: 6, y: 2 }, { x: 6, y: 3 }, { x: 6, y: 4 }] },
          { id: "B2", spawnTick: 1, path: [{ x: 9, y: 2 }, { x: 9, y: 1 }, { x: 8, y: 1 }, { x: 7, y: 1 }, { x: 6, y: 1 }, { x: 6, y: 2 }, { x: 6, y: 3 }, { x: 6, y: 4 }] },
          { id: "B3", spawnTick: 11, path: [{ x: 9, y: 6 }, { x: 8, y: 6 }, { x: 7, y: 6 }, { x: 6, y: 6 }, { x: 6, y: 5 }, { x: 6, y: 4 }] },
          { id: "B4", spawnTick: 12, path: [{ x: 9, y: 7 }, { x: 9, y: 6 }, { x: 8, y: 6 }, { x: 7, y: 6 }, { x: 6, y: 6 }, { x: 6, y: 5 }, { x: 6, y: 4 }] },
          { id: "B5", spawnTick: 15, path: [{ x: 8, y: 7 }, { x: 8, y: 6 }, { x: 7, y: 6 }, { x: 6, y: 6 }, { x: 6, y: 5 }, { x: 6, y: 4 }] }
        ],
        ammoDrops: [
          { tick: 4, cannon: "C1", amount: 1 },
          { tick: 15, cannon: "C2", amount: 1 },
          { tick: 17, cannon: "C2", amount: 1 }
        ],
        gate: { at: { x: 6, y: 4 }, hp: 2, maxHp: 2, facing: "E" }
      };
      return {
        key: "challenge-1",
        title: "独立换防 · 跨木桥双岛防线",
        variantTitle: "跨木桥连通双塔防线",
        grid,
        start,
        startDir: "E",
        energy: 60,
        terrain,
        props,
        town,
        requiredPop: 5,
        patrolNote: "南北高台隔河相望！先上北塔 C1 (4, 1) 清光北岸 2 只泡泡，再右转跨木桥 (4, 3) 去南塔 C2 (4, 6) 击破 3 只南路泡泡。",
        worldLabels: [
          { at: { x: 0, y: 2 }, text: "铁匠 T4/15/17" },
          { at: { x: 5, y: 1 }, text: "C1 北岛炮塔" },
          { at: { x: 4, y: 3 }, text: "跨河木桥" },
          { at: { x: 5, y: 6 }, text: "C2 南岛炮塔" }
        ],
        hints: [
          "先往前 1 步登上北塔 C1 旁 (4, 1) 守好第 1 波，再右转朝南走 5 步跨过中央木桥抵达南塔 C2 旁 (4, 6)。",
          "南路有 3 只泡泡怪，铁匠铺会在 T15、T17 两次送弹，巡防循环需要足够拍数并使用 and 条件。",
          "局部示例：前进到 C1 巡防 5 拍，右转再前进 5 步过桥到 C2，巡防 7 拍。"
        ],
        refCommands: [
          { action: "move" },
          { action: "guard_loop", count: 5 },
          { action: "right" },
          { action: "move" },
          { action: "move" },
          { action: "move" },
          { action: "move" },
          { action: "move" },
          { action: "guard_loop", count: 7 }
        ]
      };
    }

    // 变体 2：两级台阶双高台堡垒（1层北台 C1 -> 石阶爬上 2层南堡 C2）
    const grid = [
      "__~~~~~~~",
      "g#gggssss",
      "gSgsgsg#g",
      "#ggsgsggg",
      "#ggsgsggg",
      "gggsgsggg",
      "g#gsgssss",
      "_g#ggg#gg"
    ];
    const zones = buildZones(grid, [
      [0, 1, 2, 6, "workshop"],
      [3, 2, 4, 6, "fort"],
      [5, 1, 8, 1, "plaza"],
      [5, 2, 5, 6, "plaza"],
      [5, 6, 8, 6, "plaza"]
    ]);
    const heights = {
      "3,2": 1, "4,2": 1, "3,3": 1, "4,3": 1,
      "3,4": 2, "4,4": 2, "3,5": 2, "4,5": 2, "3,6": 2, "4,6": 2
    };
    const start = { x: 1, y: 2 };
    const terrain = {
      version: "1.8",
      heights,
      stairs: [
        { from: { x: 2, y: 2 }, to: { x: 3, y: 2 } },
        { from: { x: 3, y: 3 }, to: { x: 3, y: 4 } }
      ],
      portals: [],
      switches: [],
      gates: [],
      conveyors: [
        { at: { x: 1, y: 3 }, direction: "E" },
        { at: { x: 1, y: 5 }, direction: "E" }
      ]
    };
    const props = [
      { kind: "blacksmith", at: { x: 0, y: 3 }, facing: "E" },
      { kind: "crates", at: { x: 0, y: 4 } },
      { kind: "target", at: { x: 4, y: 3 }, facing: "E" },
      { kind: "castle", at: { x: 4, y: 4 }, facing: "E" },
      { kind: "crates", at: { x: 4, y: 5 } },
      { kind: "house-blue", at: { x: 7, y: 2 }, facing: "S" },
      { kind: "pines", at: { x: 1, y: 1 } },
      { kind: "pines", at: { x: 1, y: 6 } },
      { kind: "pines", at: { x: 2, y: 7 } },
      { kind: "pines", at: { x: 6, y: 7 } }
    ];
    const town = {
      version: "2.3",
      diorama: true,
      zones,
      cannons: [
        { id: "C1", at: { x: 4, y: 2 }, facing: "E", range: 3, ammo: 1, aim: { x: 6, y: 1 } },
        { id: "C2", at: { x: 4, y: 6 }, facing: "E", range: 3, ammo: 1, aim: { x: 5, y: 6 } }
      ],
      balloons: [
        { id: "B1", spawnTick: 1, path: [{ x: 8, y: 1 }, { x: 7, y: 1 }, { x: 6, y: 1 }, { x: 5, y: 1 }, { x: 5, y: 2 }, { x: 5, y: 3 }, { x: 5, y: 4 }] },
        { id: "B2", spawnTick: 1, path: [{ x: 8, y: 2 }, { x: 8, y: 1 }, { x: 7, y: 1 }, { x: 6, y: 1 }, { x: 5, y: 1 }, { x: 5, y: 2 }, { x: 5, y: 3 }, { x: 5, y: 4 }] },
        { id: "B3", spawnTick: 11, path: [{ x: 8, y: 6 }, { x: 7, y: 6 }, { x: 6, y: 6 }, { x: 5, y: 6 }, { x: 5, y: 5 }, { x: 5, y: 4 }] },
        { id: "B4", spawnTick: 12, path: [{ x: 8, y: 7 }, { x: 8, y: 6 }, { x: 7, y: 6 }, { x: 6, y: 6 }, { x: 5, y: 6 }, { x: 5, y: 5 }, { x: 5, y: 4 }] }
      ],
      ammoDrops: [
        { tick: 5, cannon: "C1", amount: 1 },
        { tick: 15, cannon: "C2", amount: 1 }
      ],
      gate: { at: { x: 5, y: 4 }, hp: 2, maxHp: 2, facing: "E" }
    };
    return {
      key: "challenge-2",
      title: "独立换防 · 两级高台堡垒",
      variantTitle: "两级台阶双高台堡垒",
      grid,
      start,
      startDir: "E",
      energy: 60,
      terrain,
      props,
      town,
      requiredPop: 4,
      patrolNote: "从地面 (1, 2) 前进 2 格登上 1 层北台 C1 (3, 2)，再右转登第二级石阶上 2 层高堡 C2 (3, 6)！",
      worldLabels: [
        { at: { x: 0, y: 3 }, text: "铁匠供弹 T5/T15" },
        { at: { x: 4, y: 2 }, text: "C1 (1层北台)" },
        { at: { x: 4, y: 6 }, text: "C2 (2层高堡)" },
        { at: { x: 5, y: 4 }, text: "城门 HP2" }
      ],
      hints: [
        "起点在 (1, 2)，先往前 2 步爬上 1 层北台 C1 旁 (3, 2)；第 1 波后右转往南爬上 2 层南堡 C2 旁 (3, 6)。",
        "每座炮塔都要先等外圈泡泡进射程、再等 T5 / T15 铁匠铺补弹，用 and 组合两个条件才能既不爆弹也不打空。",
        "局部示例：前进×2 到 C1，巡防 5 拍；再右转 + 前进×4 到 2 层 C2，巡防 5 拍。"
      ],
      refCommands: [
        { action: "move" },
        { action: "move" },
        { action: "guard_loop", count: 5 },
        { action: "right" },
        { action: "move" },
        { action: "move" },
        { action: "move" },
        { action: "move" },
        { action: "guard_loop", count: 5 }
      ]
    };
  }

  function sanitizeCommand(raw, fallbackId) {
    const action = normalizeAction(raw?.action);
    if (!action) return null;
    const rawId = Number(raw?.id);
    const id = Number.isInteger(rawId) && rawId > 0 ? rawId : fallbackId;
    if (action !== "guard_loop") return { id, action };
    return {
      id,
      action: "guard_loop",
      count: isValidLoopCount(raw?.count) ? Number(raw.count) : null
    };
  }

  function draft(p) {
    const taskKey = `${p.phase}-${p.variant}`;
    p.townDrafts ||= {};
    if (!p.townDrafts[taskKey] || typeof p.townDrafts[taskKey] !== "object") {
      p.townDrafts[taskKey] = {
        commands: [],
        selected: null,
        nextId: 1,
        undo: null,
        fields: {
          ruleMode: "cond",
          leftCond: "",
          connector: "",
          rightCond: ""
        }
      };
    }
    const d = p.townDrafts[taskKey];
    const cleaned = [];
    let nextId = 1;
    for (const raw of Array.isArray(d.commands) ? d.commands.slice(0, LIMIT) : []) {
      const cmd = sanitizeCommand(raw, nextId);
      if (cmd) {
        cleaned.push(cmd);
        nextId = Math.max(nextId, cmd.id + 1);
      }
    }
    d.commands = cleaned;
    d.nextId = Math.max(Number(d.nextId) || 1, nextId);
    if (!d.commands.some((c) => c.id === d.selected)) d.selected = null;
    const rawFields = d.fields || {};
    d.fields = {
      ruleMode: RULE_MODES.includes(rawFields.ruleMode) ? rawFields.ruleMode : "cond",
      leftCond: CONDITION_CHOICES.includes(rawFields.leftCond) ? rawFields.leftCond : "",
      connector: CONNECTORS.includes(rawFields.connector) ? rawFields.connector : "",
      rightCond: CONDITION_CHOICES.includes(rawFields.rightCond) ? rawFields.rightCond : ""
    };
    return d;
  }

  function mission(base, p) {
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
    const challenge = p.phase === "challenge";
    const m = {
      ...base,
      lessonNo: LESSON_NO,
      contentRevision: revision,
      lessonMode: "v23-town-diorama-defense",
      title: s.title,
      grid: s.grid,
      startOverride: s.start,
      startDir: s.startDir,
      targetPositions: [],
      required: 0,
      limit: LIMIT,
      energy: s.energy,
      terrain: copy(s.terrain),
      town: copy(s.town),
      worldProps: copy(s.props),
      townRequiredPop: s.requiredPop,
      townVariantTitle: s.variantTitle,
      townPatrolNote: s.patrolNote,
      worldLabels: copy(s.worldLabels),
      allowed: [],
      solution: [],
      solutionFn: [],
      functionEnabled: false,
      semanticConstraints: {
        capability: "boolean-and-dual-tower-defense",
        requiredPop: s.requiredPop,
        gateHp: s.town.gate.hp,
        limit: LIMIT,
        cannons: s.town.cannons.map((c) => c.id)
      },
      faultDescriptor: null,
      early: {
        v18: true,
        independent: challenge,
        repairing: false,
        key: `${revision}-${p.phase}-${p.variant}`,
        requiresUpload: false,
        title: s.title,
        goal: challenge
          ? `新防线（${s.variantTitle}）：走上双塔炮位主动换防，只有『泡泡在射程内』并且『还有炮弹』时才开炮！`
          : "双路泡泡来袭！请先走到北塔 C1 巡防，再沿城墙换防到南塔 C2，且只有『泡泡在射程内』并且『还有炮弹』时才开炮。",
        rule: "move() / turn_*() 都会推进 1 拍并让铁匠铺送弹与泡泡移动；两座炮塔都要在巡防循环里检查 balloon_in_range() and has_ammo()。",
        mainStarter: [],
        functionStarter: [],
        faulty: [],
        phaseLabels: ["构造双塔守城", "独立换防迁移"],
        targets: [],
        prediction: { options: [] },
        hints: s.hints
      }
    };
    draft(p);
    const fp = E().fingerprint(m);
    if (fp !== p.currentFingerprint) {
      E().enter(p, m);
    } else {
      if (p.assisted || (p.hintLevel || 0) > (p.semanticExposures?.[fp]?.hintLevel || 0)) {
        E().expose(p, m, p.hintLevel || 0, p.assisted);
      }
      if (p.semanticExposures?.[fp]?.assisted) {
        p.assisted = true;
        p.hintLevel = Math.max(p.hintLevel || 0, p.semanticExposures[fp].hintLevel || 0);
      }
    }
    p.mastered = E().stateGate(p, revision).mastered;
    return m;
  }

  function conditionExpression(fields, preview = false) {
    const left = fields.leftCond;
    const conn = fields.connector;
    const right = fields.rightCond;
    if (!preview && !left) throw new Error("请先在上方选择条件 1（如 balloon_in_range() 或 has_ammo()）。");
    if (!preview && !conn) throw new Error("请先在上方选择连接方式（单条件 / and / or）。");
    if (conn === "none") return left || "?";
    if (!preview && (conn === "and" || conn === "or") && !right) {
      throw new Error("选了组合连接符后，请再选择条件 2。");
    }
    return `${left || "?"} ${conn || "?"} ${right || "?"}`;
  }

  function program(m, d, preview = false) {
    const commands = d.commands || [];
    if (!preview && !commands.length) {
      throw new Error("请先从左侧“选择指令”加入巡防指令卡。");
    }
    if (commands.length > LIMIT) {
      throw new Error(`最多放 ${LIMIT} 张指令卡。`);
    }

    const fields = d.fields || {};
    const hasLoop = commands.some((c) => c.action === "guard_loop");
    const hasBranch = commands.some((c) => c.action === "if_fire");
    const usesCondition = (hasLoop && fields.ruleMode !== "always") || hasBranch;
    const condExpr = usesCondition ? conditionExpression(fields, preview) : "";

    const lines = [];
    const steps = [];
    for (let index = 0; index < commands.length; index += 1) {
      const cmd = commands[index];
      const startLine = lines.length + 1;
      let blockLines;
      let label;

      if (cmd.action === "guard_loop") {
        const countValid = isValidLoopCount(cmd.count);
        if (!preview && !countValid) {
          throw new Error(`请先为第 ${index + 1} 张“巡防循环”卡片选择循环拍数（1–8）。`);
        }
        const countText = countValid ? String(cmd.count) : "?";
        if (fields.ruleMode === "always") {
          blockLines = [
            `for _ in range(${countText}):`,
            "    fire()"
          ];
          label = `巡防循环（${countText} 拍 · 每拍直接开炮）`;
        } else {
          blockLines = [
            `for _ in range(${countText}):`,
            `    if ${condExpr}:`,
            "        fire()",
            "    else:",
            "        wait()"
          ];
          label = `巡防循环（${countText} 拍 · 按条件）`;
        }
      } else if (cmd.action === "if_fire") {
        blockLines = [
          `if ${condExpr}:`,
          "    fire()",
          "else:",
          "    wait()"
        ];
        label = "单拍条件开炮";
      } else if (SIMPLE_CODE[cmd.action]) {
        blockLines = [SIMPLE_CODE[cmd.action]];
        label = ACTIONS[cmd.action];
      } else {
        throw new Error(`第 ${index + 1} 条指令无法识别。`);
      }

      for (const line of blockLines) lines.push(line);
      steps.push({
        id: `command-${cmd.id}`,
        commandId: cmd.id,
        index,
        kind: cmd.action,
        count: cmd.action === "guard_loop" && isValidLoopCount(cmd.count) ? Number(cmd.count) : null,
        label,
        code: blockLines.join("\n"),
        line: startLine,
        endLine: lines.length
      });
    }

    return { source: lines.join("\n"), steps };
  }

  function source(m, d, preview = false) {
    return program(m, d, preview).source;
  }

  async function compile(m, d, Sk = root.Sk) {
    const description = program(m, d, false);
    const code = description.source;
    const runtime = root.CodeQuestPythonRuntime.create({
      Sk,
      initialEnergy: m.energy,
      apiCallLimit: 240,
      allowedFunctions: ALLOWED_FUNCTIONS,
      languageFeatures: LANGUAGE_FEATURES,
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
      const result = await runtime.compile(code);
      execution = { source: code, events: result.events, finalState: result.finalState, error: null };
    } catch (error) {
      execution = {
        source: code,
        events: error.partialEvents || [],
        finalState: error.partialState || {},
        error: root.CodeQuestPythonRuntime.friendlyErrorMessage(error)
      };
    }
    execution.events = execution.events.map((event) => {
      const step = description.steps.find((s) => event.line >= s.line && event.line <= s.endLine);
      return {
        ...event,
        programStep: step?.id || null,
        stepLabel: step?.label || "守城程序"
      };
    });
    return execution;
  }

  function truthAtState(state, fallbackTown, startPos) {
    const town = state?.town || fallbackTown;
    const novaPos = state && Number.isFinite(Number(state.x))
      ? { x: Number(state.x), y: Number(state.y) }
      : startPos;
    const cannon = findActiveCannon(town, novaPos);
    if (!cannon) return { cannonId: null, worldInRange: false, worldHasAmmo: false };
    const range = Number(cannon.range ?? 3);
    const worldInRange = (town.balloons || []).some((b) => (
      b && b.status === "active" && b.at && manhattan(b.at, cannon.at) <= range
    ));
    const worldHasAmmo = Number(cannon.ammo || 0) > 0;
    return { cannonId: cannon.id, worldInRange, worldHasAmmo };
  }

  function sliceEventsByTick(events, m, desc) {
    const guardSteps = (desc?.steps || []).filter((s) => s.kind === "guard_loop");
    const slices = [];
    let current = {
      tick: 0,
      senses: [],
      action: null,
      preState: null,
      line: null
    };

    for (const event of events) {
      if (event.type === "town-balloon_in_range" || event.type === "town-has_ammo") {
        if (!current.preState) current.preState = event.state;
        current.tick = Number(event.tick ?? event.state?.ticks ?? current.tick);
        current.senses.push(event);
      } else if (
        event.type === "town-fire"
        || event.type === "wait"
        || event.type === "move"
        || event.type === "turn"
      ) {
        if (!current.preState) {
          const prevActionState = slices.length ? slices[slices.length - 1].action?.state : null;
          current.preState = prevActionState || {
            x: m.startOverride.x,
            y: m.startOverride.y,
            town: root.CodeQuestTownRules.initialState(m.town)
          };
        }
        current.action = event;
        current.line = event.line;
        const loopStep = guardSteps.find((s) => event.line > s.line && event.line <= s.endLine) || null;
        current.loopStepId = loopStep?.id || null;
        current.inLoop = Boolean(loopStep);
        slices.push(current);
        current = {
          tick: Number(event.state?.ticks ?? current.tick + 1),
          senses: [],
          action: null,
          preState: null,
          line: null
        };
      }
    }

    return slices.map((slice) => ({
      ...slice,
      ...truthAtState(slice.preState, m.town, m.startOverride)
    }));
  }

  function compactTown(t) {
    if (!t) return null;
    return {
      poppedCount: Number(t.poppedCount || 0),
      gate: t.gate ? { hp: t.gate.hp, maxHp: t.gate.maxHp } : null,
      cannons: (t.cannons || []).map((c) => ({
        id: c.id,
        ammo: c.ammo,
        aim: c.aim ? { x: c.aim.x, y: c.aim.y } : null
      })),
      balloons: (t.balloons || []).map((b) => ({
        id: b.id,
        status: b.status,
        at: b.at ? { x: b.at.x, y: b.at.y } : null
      })),
      ammoDrops: (t.ammoDrops || []).map((drop) => ({
        tick: drop.tick,
        cannon: drop.cannon,
        amount: drop.amount,
        delivered: Boolean(drop.delivered)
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
      commands: (d.commands || []).map((c) => c.action === "guard_loop"
        ? { id: c.id, action: "guard_loop", count: c.count ?? null }
        : { id: c.id, action: c.action }),
      fields: copy(d.fields || {})
    };
  }

  function assess(m, d, execution, assisted = false) {
    const rawEvents = execution?.events || [];
    const events = rawEvents.map((event) => ({
      ...event,
      state: compactState(event.state)
    }));
    const finalTown = execution?.finalState?.town || null;
    const gateMaxHp = Number(finalTown?.gate?.maxHp ?? m.town.gate.maxHp ?? 2);
    const gateHp = Number(finalTown?.gate?.hp ?? 0);
    const poppedCount = Number(finalTown?.poppedCount ?? 0);
    const requiredPop = Number(m.townRequiredPop ?? m.town.balloons.length);

    const worldSuccess = Boolean(!execution?.error && gateHp === gateMaxHp && poppedCount >= requiredPop);

    const desc = program(m, d, true);
    const guardSteps = desc.steps.filter((s) => s.kind === "guard_loop");
    const rangeEvents = rawEvents.filter((e) => e.type === "range-input");
    const slices = sliceEventsByTick(rawEvents, m, desc);
    const loopSlices = slices.filter((s) => s.inLoop);

    const shots = rawEvents.filter((e) => e.type === "town-fire");
    const c1Hits = shots.filter((e) => !e.failure && e.hit && (e.town?.cannonId || e.shot?.cannonId) === "C1");
    const c2Hits = shots.filter((e) => !e.failure && e.hit && (e.town?.cannonId || e.shot?.cannonId) === "C2");
    const bothTowersUsed = c1Hits.length >= 1 && c2Hits.length >= 1;

    const allShotsInLoop = shots.length >= 2 && shots.every((e) => (
      guardSteps.some((s) => e.line > s.line && e.line <= s.endLine)
    ));
    const hasBothLoops = rangeEvents.length >= 2 && guardSteps.length >= 2;

    const rangeReads = rawEvents.filter((e) => e.type === "town-balloon_in_range");
    const ammoReads = rawEvents.filter((e) => e.type === "town-has_ammo");
    const bothConditionsRead = rangeReads.length >= 1 && ammoReads.length >= 1;

    // Truth-table checks inside guard loops (compatible with Python `and` short-circuiting).
    const momentASlices = loopSlices.filter((s) => s.worldInRange && s.worldHasAmmo);
    const momentBSlices = loopSlices.filter((s) => s.worldInRange && !s.worldHasAmmo);
    const momentCSlices = loopSlices.filter((s) => !s.worldInRange && s.worldHasAmmo);
    const momentDSlices = loopSlices.filter((s) => !s.worldInRange && !s.worldHasAmmo);

    const validA = momentASlices.length >= 1 && momentASlices.every((s) => (
      s.senses.some((ev) => ev.type === "town-balloon_in_range" && ev.value === true)
      && s.senses.some((ev) => ev.type === "town-has_ammo" && ev.value === true)
      && s.action?.type === "town-fire"
      && !s.action?.failure
    ));
    const validB = momentBSlices.length >= 1 && momentBSlices.every((s) => {
      const hasFalseSense = s.senses.some((ev) => ev.value === false);
      const readRangeTrue = s.senses.some((ev) => ev.type === "town-balloon_in_range" && ev.value === true);
      const readAmmoFalse = s.senses.some((ev) => ev.type === "town-has_ammo" && ev.value === false);
      const orderOk = !readRangeTrue || readAmmoFalse;
      return hasFalseSense && orderOk && s.action?.type === "wait";
    });
    const validC = momentCSlices.length >= 1 && momentCSlices.every((s) => {
      const hasFalseSense = s.senses.some((ev) => ev.value === false);
      const readAmmoTrue = s.senses.some((ev) => ev.type === "town-has_ammo" && ev.value === true);
      const readRangeFalse = s.senses.some((ev) => ev.type === "town-balloon_in_range" && ev.value === false);
      const orderOk = !readAmmoTrue || readRangeFalse;
      return hasFalseSense && orderOk && s.action?.type === "wait";
    });
    const validD = momentDSlices.every((s) => (
      s.senses.some((ev) => ev.value === false) && s.action?.type === "wait"
    ));

    const conceptSuccess = Boolean(
      hasBothLoops
      && allShotsInLoop
      && bothTowersUsed
      && bothConditionsRead
      && validA
      && validB
      && validC
      && validD
    );

    let failure = execution?.error || "";
    if (!failure && !worldSuccess) {
      if (gateHp <= 0) {
        failure = "大门血量归零，守城失败！检查是否未及时换塔巡防，或朝空地瞎打耗光了炮弹。";
      } else if (gateHp < gateMaxHp) {
        failure = `大门受损（剩余 ${gateHp}/${gateMaxHp}），还有泡泡怪撞上了城门。请检查两座炮塔换防时机与巡防拍数。`;
      } else {
        failure = `只击破了 ${poppedCount}/${requiredPop} 只泡泡怪，请走到另一座炮塔旁继续巡防清光全部波次。`;
      }
    } else if (!failure && !conceptSuccess) {
      if (!hasBothLoops || !allShotsInLoop) {
        failure = "请在 C1 与 C2 两座炮塔处分别用“巡防循环”完成守城，不要只靠单拍动作。";
      } else if (!bothTowersUsed) {
        failure = "需要主动沿城墙换防，让 C1 和 C2 两座炮塔都实际开炮命中泡泡怪。";
      } else if (!bothConditionsRead) {
        failure = "需要同时检查『泡泡在射程内』和『还有炮弹』两个条件。";
      } else if (!validB || !validC) {
        failure = "在“射程内但没炮弹（等待供弹）”和“有炮弹但泡泡在射程外”时都必须 wait()，不能开炮。";
      } else {
        failure = "守城完成，但还需满足双塔巡防与 and 布尔组合的完整执行证据。";
      }
    }

    const model = programModel(d);
    const effectiveRight = d.fields?.connector === "none" ? "" : (d.fields?.rightCond || "");
    const ruleSignature = conceptSuccess
      ? { capability: "boolean-and-dual-tower-defense", connector: "and", operands: ["balloon_in_range()", "has_ammo()"] }
      : {
          ruleMode: d.fields?.ruleMode || "cond",
          leftCond: d.fields?.leftCond || "",
          connector: d.fields?.connector || "",
          rightCond: effectiveRight
        };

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
      programModel: model,
      programVersion: E().canonical(model),
      ruleVersion: E().canonical(ruleSignature),
      practiceOnly: false,
      program: [],
      routeProgram: [],
      path: [],
      trace: [],
      town: {
        requiredPop,
        poppedCount,
        gateHp,
        gateMaxHp,
        c1Hits: c1Hits.length,
        c2Hits: c2Hits.length,
        shots: events.filter((e) => e.type === "town-fire").map((e) => ({
          tick: e.tick,
          cannonId: e.town?.cannonId || e.shot?.cannonId || null,
          hit: Boolean(e.hit),
          failure: e.failure || null,
          ammoAfter: e.town?.ammo ?? null
        })),
        truthMoments: {
          A: momentASlices.length,
          B: momentBSlices.length,
          C: momentCSlices.length,
          D: momentDSlices.length
        },
        rangeReads: rangeReads.length,
        ammoReads: ammoReads.length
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

  function edit(m, p, { action, field, value }) {
    const d = draft(p);

    if (typeof field === "string") {
      if (field.startsWith("loopCount-")) {
        const cmdId = Number(field.slice("loopCount-".length));
        const cmd = d.commands.find((c) => c.id === cmdId && c.action === "guard_loop");
        if (!cmd) return { reset: false, notice: "" };
        remember(d);
        cmd.count = isValidLoopCount(value) ? Number(value) : null;
        return { reset: true, notice: "" };
      }
      if (field === "loopCount") {
        const target = d.commands.find((c) => c.id === d.selected && c.action === "guard_loop")
          || d.commands.find((c) => c.action === "guard_loop");
        if (!target) return { reset: false, notice: "" };
        remember(d);
        target.count = isValidLoopCount(value) ? Number(value) : null;
        return { reset: true, notice: "" };
      }
      if (["ruleMode", "leftCond", "connector", "rightCond"].includes(field)) {
        remember(d);
        if (field === "ruleMode") {
          d.fields.ruleMode = RULE_MODES.includes(value) ? value : "cond";
        } else if (field === "leftCond") {
          d.fields.leftCond = CONDITION_CHOICES.includes(value) ? value : "";
        } else if (field === "connector") {
          d.fields.connector = CONNECTORS.includes(value) ? value : "";
        } else if (field === "rightCond") {
          d.fields.rightCond = CONDITION_CHOICES.includes(value) ? value : "";
        }
        return { reset: true, notice: "" };
      }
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
        d.fields = copy(d.undo.fields || d.fields);
        d.selected = d.undo.selected ?? null;
        d.nextId = Number(d.undo.nextId) || d.nextId;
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

    if (action === "add") {
      const normalized = normalizeAction(value);
      if (!normalized) return { reset: false, notice: "" };
      const index = d.commands.findIndex((c) => c.id === d.selected);
      if (index < 0 && d.commands.length >= LIMIT) {
        return { reset: false, notice: `最多放 ${LIMIT} 张指令卡。` };
      }
      remember(d);
      const id = index >= 0 ? d.commands[index].id : d.nextId++;
      const item = normalized === "guard_loop"
        ? { id, action: "guard_loop", count: null }
        : { id, action: normalized };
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
    if (!attempt) return "用“前进/转向”走到炮塔旁，再放入“巡防循环”并设好规则后点击运行。";
    if (!attempt.success) return attempt.failure || "请按时间线检查双塔换防时机、弹药补给与真值表条件。";
    if (p.mastered) return "第 14 课立体沙盘版已掌握！双塔主动巡防与 and 纪律完美守住了城门。";
    if (m.early.independent) {
      return attempt.assisted
        ? "本图已完成，但之前看过了强提示。请点“换一个等价版本”不看提示自己再守一次。"
        : "独立换防通过！";
    }
    return "太棒了！C1 和 C2 协同守住了全部波次。点击“下一步：独立换防迁移”挑战新防线。";
  }

  function reference(m, p) {
    const s = scenario(m.early?.independent ? "challenge" : "guided", p.variant);
    const d = draft(p);
    remember(d);
    let nextId = 1;
    d.commands = s.refCommands.map((spec) => (
      spec.action === "guard_loop"
        ? { id: nextId++, action: "guard_loop", count: spec.count }
        : { id: nextId++, action: spec.action }
    ));
    d.nextId = nextId;
    d.selected = null;
    d.fields = {
      ruleMode: "cond",
      leftCond: "balloon_in_range()",
      connector: "and",
      rightCond: "has_ammo()"
    };
    E().expose(p, m, Math.max(Number(p.hintLevel || 0), 3), true);
    return d;
  }

  const exported = {
    LESSON_NO,
    revision,
    ACTIONS,
    SIMPLE_CODE,
    LIMIT,
    MIN_LOOP_COUNT,
    MAX_LOOP_COUNT,
    CONDITION_CHOICES,
    RULE_MODES,
    CONNECTORS,
    scenario,
    draft,
    mission,
    program,
    source: (m, d, preview = false) => source(m, d, preview),
    compile,
    assess,
    record,
    reconcile,
    edit,
    feedback,
    reference,
    findActiveCannon
  };

  root.CodeQuestTownV23Lesson14 = exported;

  root.CodeQuestStructuredLessons.registerVariant("2.3", LESSON_NO, {
    revision,
    mission,
    draft,
    source: (m, d) => source(m, d, false),
    compile,
    assess,
    record,
    reconcile,
    render: (m, p, context) => root.CodeQuestTownV23Lesson14UI.render(m, p, context),
    builder: (m, p, context) => root.CodeQuestTownV23Lesson14UI.builder(m, p, context),
    edit,
    feedback,
    reference
  });
})(typeof globalThis !== "undefined" ? globalThis : window);
