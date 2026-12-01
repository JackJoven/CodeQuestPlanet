// 归属工单：12 · 阶段 4（规划与协作）（第 31 课 · 作品测试：自制守城关 · 课程适配器）
// PRD 第 5 节对应行：| 31 | 作品测试 | **自己设计一关守城**：摆泡泡怪路线和炮塔，写作者解、反例和边界测试 | — | 三类测试真实执行并按预期通过 / 失败 | 反例因为别的原因失败 |
(function (root) {
  "use strict";

  const LESSON_NO = 31;
  const REVISION = "2.2-31.1";
  const DEFAULT_LIMIT = 8;
  const MAX_LIMIT = 12;

  const LANES = ["north", "south"];
  const CANNON_SLOTS = ["left", "right"];
  const MIN_SPAWN_TICK = 0;
  const MAX_SPAWN_TICK = 4;
  const MIN_AMMO = 1;
  const MAX_AMMO = 5;

  const NORMAL_SPECS = ["and_guard", "fixed_fire"];
  const COUNTER_SPECS = ["blind_no_ammo", "blind_no_range", "weak_wall", "weak_noop"];
  const BOUNDARY_SPECS = ["last_ammo_late_tick", "early_stop", "over_fire"];

  const VALID_COUNTER_SPECS = new Set(["blind_no_ammo", "blind_no_range"]);

  const ACTIONS = {
    test_normal: { label: "① 正常解测试", code: "run_normal_test()", kind: "logic" },
    test_counter: { label: "② 反例盲射测试", code: "run_counterexample_test()", kind: "logic" },
    test_boundary: { label: "③ 边界极限测试", code: "run_boundary_test()", kind: "logic" },
    save_pack: { label: "封装守城作品包", code: "finish_mission()", kind: "logic" }
  };

  const ALLOWED_ACTIONS = Object.keys(ACTIONS);
  const ALLOWED_FUNCTIONS = new Set([
    "aim",
    "fire",
    "wait",
    "balloon_in_range",
    "has_ammo",
    "move",
    "turn_left",
    "turn_right",
    "range",
    "finish_mission"
  ]);
  const LANGUAGE_FEATURES = ["for-loops", "if-else"];

  const E = () => root.CodeQuestEvidence;
  const copy = (value) => (value === undefined ? undefined : JSON.parse(JSON.stringify(value)));

  function parseBoundedInt(value, min, max) {
    if (value === "" || value === null || value === undefined || typeof value === "boolean") {
      return "";
    }
    const n = Number(value);
    return Number.isInteger(n) && n >= min && n <= max ? n : "";
  }

  function buildIslandGrid({ width, height, roadCoords, waterCoords, voids = [] }) {
    const road = new Set((roadCoords || []).map(([x, y]) => `${x},${y}`));
    const water = new Set((waterCoords || []).map(([x, y]) => `${x},${y}`));
    const voidSet = new Set((voids || []).map(([x, y]) => `${x},${y}`));
    const rows = [];
    for (let y = 0; y < height; y += 1) {
      let row = "";
      for (let x = 0; x < width; x += 1) {
        const key = `${x},${y}`;
        if (voidSet.has(key)) row += "_";
        else if (water.has(key)) row += "~";
        else if (road.has(key)) row += "s";
        else row += "g";
      }
      rows.push(row);
    }
    return rows;
  }

  function buildIslandTerrain(grid, highHills = []) {
    const hillSet = new Set((highHills || []).map(([x, y]) => `${x},${y}`));
    const heights = {};
    for (const key of hillSet) {
      const [x, y] = key.split(",").map(Number);
      const ch = grid[y]?.[x];
      if (ch === "g") heights[key] = 1;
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

  function makeScenarioSpec(cfg) {
    const grid = buildIslandGrid({
      width: cfg.width,
      height: cfg.height,
      roadCoords: cfg.roadCoords,
      waterCoords: cfg.waterCoords,
      voids: cfg.voids
    });
    const terrain = buildIslandTerrain(grid, cfg.hillCoords);

    const props = [
      ...cfg.bridges.map((b) => ({
        kind: "plank-bridge",
        at: copy(b.at),
        axis: b.axis,
        variant: "oak"
      })),
      ...cfg.canals.map((c) => ({
        kind: "canal",
        at: copy(c.at),
        flowing: true,
        flowDir: c.flowDir || "S"
      })),
      ...cfg.landmarks.map((lm) => ({ ...copy(lm), facing: "E" }))
    ];
    const landmarks = cfg.landmarks.map((lm) => ({ kind: lm.kind, at: copy(lm.at), label: lm.label || "" }));

    const defCfg = cfg.defaultConfig;
    const defSlot = cfg.slots[defCfg.cannonSlot];
    const defLane = cfg.lanes[defCfg.lane];
    const baselineTown = {
      version: "2.2",
      diorama: false,
      cannons: [
        {
          id: "C1",
          at: copy(defSlot.at),
          facing: defSlot.facingByLane[defCfg.lane],
          range: defSlot.range,
          ammo: defCfg.ammo,
          aim: null
        }
      ],
      balloons: defLane.waves.map((w, idx) => ({
        id: `B${idx + 1}`,
        spawnTick: defCfg.spawnTick + w.offset,
        path: copy(w.path)
      })),
      ammoDrops: [],
      gate: copy(cfg.gate)
    };

    const worldLabels = [
      { at: copy(cfg.gate.at), text: `城门 HP${cfg.gate.maxHp}` },
      { at: copy(cfg.slots.left.at), text: "左碉堡" },
      { at: copy(cfg.slots.right.at), text: "右碉堡" },
      { at: copy(cfg.lanes.north.waves[0].path[0]), text: cfg.lanes.north.shortLabel },
      { at: copy(cfg.lanes.south.waves[0].path[0]), text: cfg.lanes.south.shortLabel }
    ];

    return {
      key: cfg.key,
      phase: cfg.phase,
      variant: cfg.variant,
      title: cfg.title,
      variantTitle: cfg.variantTitle,
      goal: cfg.goal,
      grid,
      terrain,
      start: copy(cfg.start),
      startDir: cfg.startDir,
      limit: cfg.limit || DEFAULT_LIMIT,
      energy: 80,
      gate: copy(cfg.gate),
      slots: copy(cfg.slots),
      lanes: copy(cfg.lanes),
      balloonCount: cfg.lanes.north.waves.length,
      loopTicks: cfg.loopTicks,
      earlyStopTicks: cfg.earlyStopTicks || 5,
      defaultConfig: copy(defCfg),
      town: baselineTown,
      props,
      bridges: copy(cfg.bridges),
      canals: copy(cfg.canals),
      landmarks,
      worldLabels,
      hints: cfg.hints.slice(),
      refFields: copy(cfg.refFields),
      refCommands: ["test_normal", "test_counter", "test_boundary", "save_pack"]
    };
  }

  function makeLinearWave(xs, y, turnTail) {
    return [
      ...xs.map((x) => ({ x, y })),
      ...turnTail.map(([x, ty]) => ({ x, y: ty }))
    ];
  }

  const SCENARIO_SPECS = {
    guided: makeScenarioSpec({
      key: "guided-0",
      phase: "guided",
      variant: 0,
      title: "作品测试 · 自制守城关",
      variantTitle: "引导城关 · 西门护城双道（12×9 · 2 波）",
      goal: "先设定你的守城关卡（泡泡怪路线、出发拍数、炮塔位置、弹药数），再为它挑选并运行「正常解、盲射反例、边界极限」三类真实测试，证明你的关卡既可玩又能挡住错误做法。",
      width: 12,
      height: 9,
      voids: [[0, 0], [11, 0], [0, 8], [11, 8]],
      roadCoords: [
        [1, 4], [2, 4], [3, 4], [5, 4], [6, 4], [7, 4], [9, 4],
        [1, 3], [1, 5], [4, 3],
        ...[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((x) => [x, 2]),
        [10, 1],
        ...[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((x) => [x, 6]),
        [10, 7]
      ],
      waterCoords: [
        [6, 0], [6, 1], [6, 3], [6, 5], [6, 7], [6, 8]
      ],
      hillCoords: [
        [4, 4], [8, 4],
        [9, 1], [3, 7], [2, 8], [10, 8],
        [1, 1], [3, 1], [7, 1], [8, 7], [4, 7], [0, 3], [11, 4], [1, 7]
      ],
      start: { x: 2, y: 4 },
      startDir: "E",
      gate: { at: { x: 1, y: 4 }, hp: 2, maxHp: 2, facing: "E" },
      slots: {
        left: { id: "left", label: "左碉堡 (4,4)", at: { x: 4, y: 4 }, range: 3, facingByLane: { north: "N", south: "S" } },
        right: { id: "right", label: "右碉堡 (8,4)", at: { x: 8, y: 4 }, range: 3, facingByLane: { north: "N", south: "S" } }
      },
      lanes: {
        north: {
          id: "north",
          label: "北路城墙通道（y=2 · 2 只泡泡怪）",
          shortLabel: "北路起点",
          waves: [
            { offset: 0, path: makeLinearWave([10, 9, 8, 7, 6, 5, 4, 3, 2, 1], 2, [[1, 3], [1, 4]]) },
            { offset: 2, path: [{ x: 10, y: 1 }, ...makeLinearWave([10, 9, 8, 7, 6, 5, 4, 3, 2, 1], 2, [[1, 3], [1, 4]])] }
          ]
        },
        south: {
          id: "south",
          label: "南路城墙通道（y=6 · 2 只泡泡怪）",
          shortLabel: "南路起点",
          waves: [
            { offset: 0, path: makeLinearWave([10, 9, 8, 7, 6, 5, 4, 3, 2, 1], 6, [[1, 5], [1, 4]]) },
            { offset: 2, path: [{ x: 10, y: 7 }, ...makeLinearWave([10, 9, 8, 7, 6, 5, 4, 3, 2, 1], 6, [[1, 5], [1, 4]])] }
          ]
        }
      },
      loopTicks: 18,
      earlyStopTicks: 5,
      defaultConfig: { lane: "north", spawnTick: 1, cannonSlot: "left", ammo: 3 },
      bridges: [
        { at: { x: 6, y: 2 }, axis: "x" },
        { at: { x: 6, y: 4 }, axis: "x" },
        { at: { x: 6, y: 6 }, axis: "x" }
      ],
      canals: [
        { at: { x: 6, y: 1 }, flowDir: "S" },
        { at: { x: 6, y: 7 }, flowDir: "S" }
      ],
      landmarks: [
        { kind: "windmill", at: { x: 1, y: 1 }, spinOnComplete: true, label: "西城风车" },
        { kind: "bakery", at: { x: 3, y: 1 }, label: "城内烘焙坊" },
        { kind: "house", at: { x: 7, y: 1 }, label: "哨兵小屋" },
        { kind: "house-blue", at: { x: 8, y: 7 }, label: "东岸工坊" },
        { kind: "stall", at: { x: 4, y: 7 }, label: "补给摊位" },
        { kind: "crates", at: { x: 2, y: 5 } },
        { kind: "crates", at: { x: 9, y: 3 } },
        { kind: "pines", at: { x: 0, y: 3 } },
        { kind: "pines", at: { x: 11, y: 4 } },
        { kind: "pines", at: { x: 1, y: 7 } }
      ],
      hints: [
        "本关有 2 只泡泡怪：如果把弹药数设成 1 发，连「① 正常解」都会因为弹药不够（no-ammo）而被泡泡怪突破城门！",
        "「② 反例」必须测『没检查 balloon_in_range() 或 has_ammo() 就盲目开炮』；不要选去撞墙或完全不开炮的弱反例。",
        "参考配置：路线选北路/南路，弹药至少 2 发；正常解选『if balloon_in_range() and has_ammo(): fire()』，反例选『不检查 has_ammo() 连续盲射』，边界选『最晚出发 T4 + 最后一发刚好守住』，最后按①→②→③→封装加入卡片。"
      ],
      refFields: {
        lane: "north",
        spawnTick: 1,
        cannonSlot: "left",
        ammo: 2,
        normalSpec: "and_guard",
        counterSpec: "blind_no_ammo",
        boundarySpec: "last_ammo_late_tick"
      }
    }),
    challenges: [
      makeScenarioSpec({
        key: "challenge-0",
        phase: "challenge",
        variant: 0,
        title: "作品测试 · 东门反向守城关",
        variantTitle: "迁移 1 · 东门护城河（12×10 · 2 波反向）",
        goal: "大门改到东侧 (10,5)，泡泡怪改从西岸出发！重新设计你的关卡参数并跑通正常解、盲射反例与边界极限三类真实测试。",
        width: 12,
        height: 10,
        voids: [[0, 0], [11, 0], [0, 9], [11, 9], [0, 1], [11, 8]],
        roadCoords: [
          [3, 5], [5, 5], [6, 5], [7, 5], [9, 5], [10, 5],
          [10, 4], [10, 6],
          ...[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((x) => [x, 3]),
          [1, 2],
          ...[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((x) => [x, 7]),
          [1, 8]
        ],
        waterCoords: [
          [6, 0], [6, 1], [6, 2], [6, 4], [6, 6], [6, 8], [6, 9]
        ],
        hillCoords: [
          [4, 5], [8, 5],
          [3, 2], [9, 1], [5, 4], [7, 4], [7, 6], [8, 6], [2, 8], [10, 8], [2, 9], [7, 9], [9, 9],
          [3, 1], [8, 1], [1, 1], [9, 8], [4, 8], [0, 4], [11, 2], [1, 9]
        ],
        start: { x: 9, y: 5 },
        startDir: "W",
        gate: { at: { x: 10, y: 5 }, hp: 2, maxHp: 2, facing: "W" },
        slots: {
          left: { id: "left", label: "左碉堡 (4,5)", at: { x: 4, y: 5 }, range: 3, facingByLane: { north: "N", south: "S" } },
          right: { id: "right", label: "右碉堡 (8,5)", at: { x: 8, y: 5 }, range: 3, facingByLane: { north: "N", south: "S" } }
        },
        lanes: {
          north: {
            id: "north",
            label: "北路通道（y=3 · 2 只泡泡怪）",
            shortLabel: "北路起点",
            waves: [
              { offset: 0, path: makeLinearWave([1, 2, 3, 4, 5, 6, 7, 8, 9, 10], 3, [[10, 4], [10, 5]]) },
              { offset: 2, path: [{ x: 1, y: 2 }, ...makeLinearWave([1, 2, 3, 4, 5, 6, 7, 8, 9, 10], 3, [[10, 4], [10, 5]])] }
            ]
          },
          south: {
            id: "south",
            label: "南路通道（y=7 · 2 只泡泡怪）",
            shortLabel: "南路起点",
            waves: [
              { offset: 0, path: makeLinearWave([1, 2, 3, 4, 5, 6, 7, 8, 9, 10], 7, [[10, 6], [10, 5]]) },
              { offset: 2, path: [{ x: 1, y: 8 }, ...makeLinearWave([1, 2, 3, 4, 5, 6, 7, 8, 9, 10], 7, [[10, 6], [10, 5]])] }
            ]
          }
        },
        loopTicks: 18,
        earlyStopTicks: 5,
        defaultConfig: { lane: "south", spawnTick: 2, cannonSlot: "right", ammo: 3 },
        bridges: [
          { at: { x: 6, y: 3 }, axis: "x" },
          { at: { x: 6, y: 5 }, axis: "x" },
          { at: { x: 6, y: 7 }, axis: "x" }
        ],
        canals: [
          { at: { x: 6, y: 1 }, flowDir: "S" },
          { at: { x: 6, y: 8 }, flowDir: "S" }
        ],
        landmarks: [
          { kind: "windmill", at: { x: 3, y: 1 }, spinOnComplete: true, label: "北崖风车" },
          { kind: "bakery", at: { x: 8, y: 1 }, label: "东门面包房" },
          { kind: "house", at: { x: 1, y: 1 }, label: "西岸民居" },
          { kind: "house-blue", at: { x: 9, y: 8 }, label: "城防蓝屋" },
          { kind: "stall", at: { x: 4, y: 8 }, label: "南市货摊" },
          { kind: "crates", at: { x: 2, y: 5 } },
          { kind: "crates", at: { x: 11, y: 4 } },
          { kind: "pines", at: { x: 0, y: 4 } },
          { kind: "pines", at: { x: 11, y: 2 } },
          { kind: "pines", at: { x: 1, y: 9 } }
        ],
        hints: [
          "东门关卡朝向反转了，但「正常解、盲射反例、边界极限」测试包结构不变。",
          "确认你的弹药数足够击破 2 只泡泡怪，且反例测试针对盲射条件失效（不要用撞墙/跌落）。",
          "任选南/北路、T0–T4 与左/右碉堡（弹药 >= 2），搭配正确三类测试规格并放入 4 张卡片。"
        ],
        refFields: {
          lane: "south",
          spawnTick: 2,
          cannonSlot: "right",
          ammo: 3,
          normalSpec: "and_guard",
          counterSpec: "blind_no_ammo",
          boundarySpec: "last_ammo_late_tick"
        }
      }),
      makeScenarioSpec({
        key: "challenge-1",
        phase: "challenge",
        variant: 1,
        title: "作品测试 · 横渠三波守城关",
        variantTitle: "迁移 2 · 横渠纵桥三波（13×9 · 3 只泡泡怪）",
        goal: "泡泡怪升级为 3 波进攻，护城渠横贯东西并架起纵桥！只有弹药 >= 3 的关卡配置才能通过正常解与边界测试。",
        width: 13,
        height: 9,
        voids: [[0, 0], [12, 0], [0, 8], [12, 8], [0, 7], [12, 1]],
        roadCoords: [
          [1, 4], [2, 4], [3, 4], [4, 3],
          [6, 2], [6, 3], [6, 4], [6, 5], [6, 6],
          [1, 3], [1, 5],
          ...[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map((x) => [x, 2]),
          [11, 1], [11, 3],
          ...[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map((x) => [x, 6]),
          [11, 5], [11, 7]
        ],
        waterCoords: [
          [5, 4], [7, 4], [8, 4], [10, 4], [11, 4], [12, 4]
        ],
        hillCoords: [
          [4, 4], [9, 4],
          [9, 1], [3, 7], [2, 8], [10, 8],
          [2, 1], [5, 1], [8, 1], [9, 7], [5, 7], [1, 0], [11, 0], [1, 7]
        ],
        start: { x: 2, y: 4 },
        startDir: "E",
        gate: { at: { x: 1, y: 4 }, hp: 2, maxHp: 2, facing: "E" },
        slots: {
          left: { id: "left", label: "左碉堡 (4,4)", at: { x: 4, y: 4 }, range: 3, facingByLane: { north: "N", south: "S" } },
          right: { id: "right", label: "右碉堡 (9,4)", at: { x: 9, y: 4 }, range: 3, facingByLane: { north: "N", south: "S" } }
        },
        lanes: {
          north: {
            id: "north",
            label: "北路通道（y=2 · 3 只泡泡怪）",
            shortLabel: "北路起点",
            waves: [
              { offset: 0, path: makeLinearWave([11, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1], 2, [[1, 3], [1, 4]]) },
              { offset: 2, path: [{ x: 11, y: 1 }, ...makeLinearWave([11, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1], 2, [[1, 3], [1, 4]])] },
              { offset: 4, path: [{ x: 11, y: 3 }, ...makeLinearWave([11, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1], 2, [[1, 3], [1, 4]])] }
            ]
          },
          south: {
            id: "south",
            label: "南路通道（y=6 · 3 只泡泡怪）",
            shortLabel: "南路起点",
            waves: [
              { offset: 0, path: makeLinearWave([11, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1], 6, [[1, 5], [1, 4]]) },
              { offset: 2, path: [{ x: 11, y: 7 }, ...makeLinearWave([11, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1], 6, [[1, 5], [1, 4]])] },
              { offset: 4, path: [{ x: 11, y: 5 }, ...makeLinearWave([11, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1], 6, [[1, 5], [1, 4]])] }
            ]
          }
        },
        loopTicks: 20,
        earlyStopTicks: 5,
        defaultConfig: { lane: "north", spawnTick: 1, cannonSlot: "left", ammo: 3 },
        bridges: [
          { at: { x: 6, y: 4 }, axis: "z" }
        ],
        canals: [
          { at: { x: 8, y: 4 }, flowDir: "E" },
          { at: { x: 11, y: 4 }, flowDir: "E" }
        ],
        landmarks: [
          { kind: "windmill", at: { x: 2, y: 1 }, spinOnComplete: true, label: "西渠风车" },
          { kind: "bakery", at: { x: 5, y: 1 }, label: "北岸面包屋" },
          { kind: "house", at: { x: 8, y: 1 }, label: "守望木屋" },
          { kind: "house-blue", at: { x: 9, y: 7 }, label: "南岸工坊" },
          { kind: "stall", at: { x: 5, y: 7 }, label: "南市小摊" },
          { kind: "crates", at: { x: 3, y: 5 } },
          { kind: "crates", at: { x: 10, y: 3 } },
          { kind: "pines", at: { x: 1, y: 0 } },
          { kind: "pines", at: { x: 11, y: 0 } },
          { kind: "pines", at: { x: 1, y: 7 } }
        ],
        hints: [
          "注意！这关有 3 只泡泡怪（B1、B2、B3），把弹药设成 1 或 2 发都会导致正常解弹尽失败。",
          "边界测试会在最晚出发 T4 下把弹药压到恰好 3 发，验证最后一发炮弹能否击破 B3。",
          "把弹药数设为 3–5 发，配置正常解 + 盲射反例 + 边界极限并封装提交。"
        ],
        refFields: {
          lane: "south",
          spawnTick: 3,
          cannonSlot: "right",
          ammo: 4,
          normalSpec: "and_guard",
          counterSpec: "blind_no_range",
          boundarySpec: "last_ammo_late_tick"
        }
      }),
      makeScenarioSpec({
        key: "challenge-2",
        phase: "challenge",
        variant: 2,
        title: "作品测试 · 东堡双桥三波关",
        variantTitle: "迁移 3 · 东堡三桥防线（13×10 · 3 只泡泡怪）",
        goal: "东堡防线迎战 3 只泡泡怪！自行配置路线、T0–T4、左/右碉堡与足够弹药（>= 3），完成三类测试包验收。",
        width: 13,
        height: 10,
        voids: [[0, 0], [12, 0], [0, 9], [12, 9], [1, 0], [11, 9]],
        roadCoords: [
          [3, 5], [5, 5], [6, 5], [7, 5], [9, 5], [10, 5], [11, 5],
          [11, 4], [11, 6],
          ...[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map((x) => [x, 3]),
          [1, 2], [1, 4],
          ...[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map((x) => [x, 7]),
          [1, 6], [1, 8]
        ],
        waterCoords: [
          [6, 0], [6, 1], [6, 2], [6, 4], [6, 6], [6, 8], [6, 9]
        ],
        hillCoords: [
          [4, 5], [8, 5],
          [3, 2], [9, 1], [5, 4], [7, 4], [7, 6], [8, 6], [2, 8], [10, 8], [2, 9], [7, 9], [9, 9],
          [3, 1], [8, 1], [5, 1], [8, 8], [4, 8], [0, 3], [12, 2], [1, 9]
        ],
        start: { x: 10, y: 5 },
        startDir: "W",
        gate: { at: { x: 11, y: 5 }, hp: 2, maxHp: 2, facing: "W" },
        slots: {
          left: { id: "left", label: "左碉堡 (4,5)", at: { x: 4, y: 5 }, range: 3, facingByLane: { north: "N", south: "S" } },
          right: { id: "right", label: "右碉堡 (8,5)", at: { x: 8, y: 5 }, range: 3, facingByLane: { north: "N", south: "S" } }
        },
        lanes: {
          north: {
            id: "north",
            label: "北路通道（y=3 · 3 只泡泡怪）",
            shortLabel: "北路起点",
            waves: [
              { offset: 0, path: makeLinearWave([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11], 3, [[11, 4], [11, 5]]) },
              { offset: 2, path: [{ x: 1, y: 2 }, ...makeLinearWave([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11], 3, [[11, 4], [11, 5]])] },
              { offset: 4, path: [{ x: 1, y: 4 }, ...makeLinearWave([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11], 3, [[11, 4], [11, 5]])] }
            ]
          },
          south: {
            id: "south",
            label: "南路通道（y=7 · 3 只泡泡怪）",
            shortLabel: "南路起点",
            waves: [
              { offset: 0, path: makeLinearWave([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11], 7, [[11, 6], [11, 5]]) },
              { offset: 2, path: [{ x: 1, y: 8 }, ...makeLinearWave([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11], 7, [[11, 6], [11, 5]])] },
              { offset: 4, path: [{ x: 1, y: 6 }, ...makeLinearWave([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11], 7, [[11, 6], [11, 5]])] }
            ]
          }
        },
        loopTicks: 20,
        earlyStopTicks: 5,
        defaultConfig: { lane: "north", spawnTick: 1, cannonSlot: "left", ammo: 3 },
        bridges: [
          { at: { x: 6, y: 3 }, axis: "x" },
          { at: { x: 6, y: 5 }, axis: "x" },
          { at: { x: 6, y: 7 }, axis: "x" }
        ],
        canals: [
          { at: { x: 6, y: 1 }, flowDir: "S" },
          { at: { x: 6, y: 8 }, flowDir: "S" }
        ],
        landmarks: [
          { kind: "windmill", at: { x: 3, y: 1 }, spinOnComplete: true, label: "西堡风车" },
          { kind: "bakery", at: { x: 8, y: 1 }, label: "东堡面包坊" },
          { kind: "house", at: { x: 5, y: 1 }, label: "城墙民居" },
          { kind: "house-blue", at: { x: 8, y: 8 }, label: "南岸蓝屋" },
          { kind: "stall", at: { x: 4, y: 8 }, label: "军需摊位" },
          { kind: "crates", at: { x: 2, y: 5 } },
          { kind: "crates", at: { x: 9, y: 4 } },
          { kind: "pines", at: { x: 0, y: 3 } },
          { kind: "pines", at: { x: 12, y: 2 } },
          { kind: "pines", at: { x: 1, y: 9 } }
        ],
        hints: [
          "东堡有 3 只泡泡怪：弹药至少设 3 发，左/右碉堡都能覆盖南北通道。",
          "检查三类测试：正常解用 and 组合、反例测试盲射缺少检查导致失败、边界测试验证 T4 与最后一发。",
          "完成配置并把 4 张测试包卡片加入程序运行即可。"
        ],
        refFields: {
          lane: "north",
          spawnTick: 0,
          cannonSlot: "left",
          ammo: 3,
          normalSpec: "and_guard",
          counterSpec: "blind_no_ammo",
          boundarySpec: "last_ammo_late_tick"
        }
      })
    ]
  };

  function scenario(phase = "guided", variant = 0) {
    if (phase === "challenge") {
      const len = SCENARIO_SPECS.challenges.length;
      const idx = ((Number(variant) || 0) % len + len) % len;
      return SCENARIO_SPECS.challenges[idx];
    }
    return SCENARIO_SPECS.guided;
  }

  function resolveScenario(m) {
    const key = String(m?.early?.key || m?.townLessonMeta?.key || "");
    const match = key.match(/challenge-(\d+)$/);
    if (match) return scenario("challenge", Number(match[1]));
    return scenario("guided", 0);
  }

  function sanitizeCommand(item, fallbackId) {
    const action = typeof item?.action === "string" ? item.action.trim() : "";
    if (!ALLOWED_ACTIONS.includes(action)) return null;
    const rawId = Number(item?.id);
    const id = Number.isInteger(rawId) && rawId > 0 ? rawId : fallbackId;
    return { id, action };
  }

  function emptyFields() {
    return {
      lane: "",
      spawnTick: "",
      cannonSlot: "",
      ammo: "",
      normalSpec: "",
      counterSpec: "",
      boundarySpec: ""
    };
  }

  function taskKey(p) {
    const phase = p && p.phase === "challenge" ? "challenge" : "guided";
    const len = SCENARIO_SPECS.challenges.length;
    const rawVar = p && p.variant !== undefined ? Number(p.variant) : 0;
    const variant = Number.isInteger(rawVar) ? ((rawVar % len) + len) % len : 0;
    return `${phase}-${variant}`;
  }

  // Strictly 1 declared parameter: draft(p).length === 1.
  function draft(p) {
    const target = p && typeof p === "object" ? p : {};
    target.townDrafts = target.townDrafts && typeof target.townDrafts === "object" ? target.townDrafts : {};
    const key = taskKey(target);
    if (!target.townDrafts[key] || typeof target.townDrafts[key] !== "object") {
      target.townDrafts[key] = {
        fields: emptyFields(),
        commands: [],
        selected: null,
        nextId: 1,
        undo: null
      };
    }
    const d = target.townDrafts[key];
    const raw = d.fields && typeof d.fields === "object" ? d.fields : {};
    d.fields = {
      lane: LANES.includes(raw.lane) ? raw.lane : "",
      spawnTick: parseBoundedInt(raw.spawnTick, MIN_SPAWN_TICK, MAX_SPAWN_TICK),
      cannonSlot: CANNON_SLOTS.includes(raw.cannonSlot) ? raw.cannonSlot : "",
      ammo: parseBoundedInt(raw.ammo, MIN_AMMO, MAX_AMMO),
      normalSpec: NORMAL_SPECS.includes(raw.normalSpec) ? raw.normalSpec : "",
      counterSpec: COUNTER_SPECS.includes(raw.counterSpec) ? raw.counterSpec : "",
      boundarySpec: BOUNDARY_SPECS.includes(raw.boundarySpec) ? raw.boundarySpec : ""
    };

    const clean = [];
    let nextId = 1;
    for (const item of Array.isArray(d.commands) ? d.commands.slice(0, MAX_LIMIT) : []) {
      const norm = sanitizeCommand(item, nextId);
      if (norm) {
        clean.push(norm);
        nextId = Math.max(nextId, norm.id + 1);
      }
    }
    d.commands = clean;
    d.nextId = Math.max(Number(d.nextId) || 1, nextId);
    if (!d.commands.some((c) => c.id === d.selected)) d.selected = null;
    if (d.undo !== null && typeof d.undo !== "object") d.undo = null;
    return d;
  }

  function archiveRevisionIfNeeded(p) {
    if (p.contentRevision === REVISION) return;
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
          collaborationDrafts: copy(p.collaborationDrafts || {}),
          townDrafts: copy(p.townDrafts || {})
        }
      };
    }
    p.contentRevision = REVISION;
    p.phase = "guided";
    p.variant = 0;
    p.collaborationDrafts = {};
    p.townDrafts = {};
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

  function mission(base, p, options = {}) {
    archiveRevisionIfNeeded(p);
    p.attempts = (p.attempts || []).filter((a) => a.contentRevision === REVISION);

    const s = scenario(p.phase, p.variant);
    const override = options?.limitOverride ?? base?.limitOverride;
    const limit = Number.isInteger(override) && override > 0 ? override : s.limit;

    // IMPORTANT: Keep grid, terrain, town, lessonInputs, and semanticConstraints invariant across all draft edits!
    const m = {
      ...base,
      lessonNo: LESSON_NO,
      contentRevision: REVISION,
      lessonMode: "v22-town-defense-test-pack",
      title: s.title,
      grid: s.grid.slice(),
      startOverride: copy(s.start),
      startDir: s.startDir,
      targetPositions: [],
      required: 0,
      energy: s.energy,
      limit,
      terrain: copy(s.terrain),
      town: copy(s.town),
      worldProps: copy(s.props),
      worldLabels: copy(s.worldLabels),
      allowed: ALLOWED_ACTIONS.slice(),
      solution: [],
      solutionFn: [],
      routeChoices: [],
      pythonStudio: null,
      functionEnabled: false,
      townVariantTitle: s.variantTitle,
      lessonInputs: {
        balloonCount: s.balloonCount,
        loopTicks: s.loopTicks,
        earlyStopTicks: s.earlyStopTicks,
        gateAt: copy(s.gate.at),
        slotKeys: CANNON_SLOTS.slice(),
        laneKeys: LANES.slice()
      },
      townLessonMeta: {
        key: s.key,
        title: s.title,
        variantTitle: s.variantTitle,
        gate: copy(s.gate),
        slots: copy(s.slots),
        lanes: copy(s.lanes),
        balloonCount: s.balloonCount,
        loopTicks: s.loopTicks,
        earlyStopTicks: s.earlyStopTicks,
        defaultConfig: copy(s.defaultConfig),
        bridges: copy(s.bridges),
        canals: copy(s.canals),
        landmarks: copy(s.landmarks)
      },
      semanticConstraints: {
        capability: "defense-test-pack",
        balloonCount: s.balloonCount,
        requiredTests: ["normal", "counterexample", "boundary"],
        limit
      },
      faultDescriptor: null,
      early: {
        v18: true,
        independent: p.phase === "challenge",
        repairing: false,
        requiresUpload: false,
        key: `${REVISION}-${p.phase}-${p.variant}`,
        title: s.title,
        goal: s.goal,
        rule: "只有『正常解通过』、『盲射反例因未检射程或弹药而失败』且『边界极限安全守住』三类测试全部成立，自制守城关才能封装发布。",
        mainStarter: [],
        functionStarter: [],
        faulty: [],
        phaseLabels: ["设计守城与测试包", "新防线测试迁移"],
        targets: [],
        prediction: { options: [] },
        hints: s.hints.slice()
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
    p.mastered = E().stateGate(p, REVISION).mastered;
    return m;
  }

  function resolveConfig(m, fields = {}, allowFallback = false) {
    const s = resolveScenario(m);
    const def = s.defaultConfig;
    const lane = LANES.includes(fields.lane) ? fields.lane : (allowFallback ? def.lane : "");
    const spawnTick = parseBoundedInt(fields.spawnTick, MIN_SPAWN_TICK, MAX_SPAWN_TICK);
    const resolvedSpawnTick = spawnTick !== "" ? spawnTick : (allowFallback ? def.spawnTick : "");
    const cannonSlot = CANNON_SLOTS.includes(fields.cannonSlot) ? fields.cannonSlot : (allowFallback ? def.cannonSlot : "");
    const ammo = parseBoundedInt(fields.ammo, MIN_AMMO, MAX_AMMO);
    const resolvedAmmo = ammo !== "" ? ammo : (allowFallback ? def.ammo : "");
    return {
      lane,
      spawnTick: resolvedSpawnTick,
      cannonSlot,
      ammo: resolvedAmmo,
      isComplete: Boolean(
        lane !== ""
        && resolvedSpawnTick !== ""
        && cannonSlot !== ""
        && resolvedAmmo !== ""
      )
    };
  }

  function buildConfiguredTown(m, fields = {}, overrides = {}) {
    const s = resolveScenario(m);
    const cfg = resolveConfig(m, fields, true);
    const laneKey = cfg.lane || s.defaultConfig.lane;
    const slotKey = cfg.cannonSlot || s.defaultConfig.cannonSlot;
    const baseSpawnTick = overrides.forceSpawnTick !== undefined ? overrides.forceSpawnTick : Number(cfg.spawnTick);
    const baseAmmo = overrides.forceAmmo !== undefined ? overrides.forceAmmo : Number(cfg.ammo);

    const slot = s.slots[slotKey];
    const laneSpec = s.lanes[laneKey];
    const town = {
      version: "2.2",
      diorama: false,
      cannons: [
        {
          id: "C1",
          at: copy(slot.at),
          facing: slot.facingByLane[laneKey] || "E",
          range: slot.range,
          ammo: Math.max(0, Number(baseAmmo)),
          aim: null
        }
      ],
      balloons: laneSpec.waves.map((wave, idx) => ({
        id: `B${idx + 1}`,
        spawnTick: baseSpawnTick + wave.offset,
        path: copy(wave.path)
      })),
      ammoDrops: [],
      gate: copy(s.gate)
    };

    if (root.CodeQuestTownRules) {
      root.CodeQuestTownRules.validate(town, m?.grid || s.grid);
    }
    return town;
  }

  function buildBoundaryTown(m, fields = {}) {
    const s = resolveScenario(m);
    const cfg = resolveConfig(m, fields, true);
    const studentAmmo = Number(cfg.ammo);
    const exactLastAmmo = Math.min(studentAmmo, s.balloonCount);
    return buildConfiguredTown(m, fields, {
      forceSpawnTick: MAX_SPAWN_TICK,
      forceAmmo: exactLastAmmo
    });
  }

  function buildTestScripts(m, d, preview = false) {
    const s = resolveScenario(m);
    const fields = d?.fields || emptyFields();
    const commands = Array.isArray(d?.commands) ? d.commands : [];
    const limit = Number.isInteger(m?.limit) && m.limit > 0 ? m.limit : s.limit;

    const cfg = resolveConfig(m, fields, preview);

    if (!preview) {
      if (!LANES.includes(fields.lane)) {
        throw new Error("请先在上方「关卡编辑器」选择泡泡怪路线（北路或南路）。");
      }
      if (parseBoundedInt(fields.spawnTick, MIN_SPAWN_TICK, MAX_SPAWN_TICK) === "") {
        throw new Error("请先在上方「关卡编辑器」选择泡泡怪出发拍数（T0–T4）。");
      }
      if (!CANNON_SLOTS.includes(fields.cannonSlot)) {
        throw new Error("请先在上方「关卡编辑器」选择炮塔位置（左碉堡或右碉堡）。");
      }
      if (parseBoundedInt(fields.ammo, MIN_AMMO, MAX_AMMO) === "") {
        throw new Error("请先在上方「关卡编辑器」选择炮塔弹药数（1–5 发）。");
      }
      if (!NORMAL_SPECS.includes(fields.normalSpec)) {
        throw new Error("请先在「三类测试规格」中选择 ① 正常解测试。");
      }
      if (!COUNTER_SPECS.includes(fields.counterSpec)) {
        throw new Error("请先在「三类测试规格」中选择 ② 反例测试。");
      }
      if (!BOUNDARY_SPECS.includes(fields.boundarySpec)) {
        throw new Error("请先在「三类测试规格」中选择 ③ 边界测试。");
      }
      if (!commands.length) {
        throw new Error("请先从左侧“选择指令”加入测试包卡片。");
      }
      if (commands.length > limit) {
        throw new Error(`最多放 ${limit} 张指令卡。`);
      }
    }

    const slot = s.slots[cfg.cannonSlot || s.defaultConfig.cannonSlot];
    const loopTicks = s.loopTicks;
    const earlyTicks = s.earlyStopTicks;

    const normalLines = fields.normalSpec === "fixed_fire"
      ? ["wait()", "wait()", "fire()"]
      : fields.normalSpec === "and_guard"
        ? [
            `for _ in range(${loopTicks}):`,
            "    if balloon_in_range() and has_ammo():",
            "        fire()",
            "    else:",
            "        wait()"
          ]
        : ["# ? 请选择 ① 正常解测试规格"];

    const counterLines = fields.counterSpec === "blind_no_ammo"
      ? [
          `aim(${slot.at.x}, ${slot.at.y})`,
          "for _ in range(6):",
          "    fire()"
        ]
      : fields.counterSpec === "blind_no_range"
        ? [
            "for _ in range(6):",
            "    fire()"
          ]
        : fields.counterSpec === "weak_wall"
          ? [
              "for _ in range(6):",
              "    move()"
            ]
          : fields.counterSpec === "weak_noop"
            ? [
                "for _ in range(2):",
                "    wait()"
              ]
            : ["# ? 请选择 ② 反例测试规格"];

    const boundaryLines = fields.boundarySpec === "last_ammo_late_tick"
      ? [
          `for _ in range(${loopTicks}):`,
          "    if balloon_in_range() and has_ammo():",
          "        fire()",
          "    else:",
          "        wait()"
        ]
      : fields.boundarySpec === "early_stop"
        ? [
            `for _ in range(${earlyTicks}):`,
            "    if balloon_in_range() and has_ammo():",
            "        fire()",
            "    else:",
            "        wait()"
          ]
        : fields.boundarySpec === "over_fire"
          ? [
              `for _ in range(${loopTicks}):`,
              "    if balloon_in_range() and has_ammo():",
              "        fire()",
              "    else:",
              "        wait()",
              "fire()"
            ]
          : ["# ? 请选择 ③ 边界测试规格"];

    const packLines = ["finish_mission()"];

    const laneText = cfg.lane ? (cfg.lane === "north" ? "北路" : "南路") : "?";
    const tickText = cfg.spawnTick !== "" ? `T${cfg.spawnTick}` : "?";
    const slotText = cfg.cannonSlot ? (cfg.cannonSlot === "left" ? "左碉堡" : "右碉堡") : "?";
    const ammoText = cfg.ammo !== "" ? `${cfg.ammo}发` : "?";

    const lines = [
      `# 关卡配置：路线=${laneText} 出发=${tickText} 炮塔=${slotText} 弹药=${ammoText}`
    ];
    const steps = [];
    const blockMap = {
      test_normal: { header: "# ① 正常解测试", codeLines: normalLines },
      test_counter: { header: "# ② 反例盲射测试", codeLines: counterLines },
      test_boundary: { header: "# ③ 边界极限测试 (T4 + 最后一发)", codeLines: boundaryLines },
      save_pack: { header: "# ④ 封装守城作品包", codeLines: packLines }
    };

    const usedLines = {};
    for (let index = 0; index < commands.length; index += 1) {
      const cmd = commands[index];
      const info = ACTIONS[cmd.action];
      const block = blockMap[cmd.action];
      lines.push(block.header);
      const startLine = lines.length + 1;
      for (const line of block.codeLines) {
        lines.push(line);
      }
      const endLine = lines.length;
      usedLines[cmd.action] = { startLine, endLine };
      steps.push({
        id: `command-${cmd.id}`,
        commandId: cmd.id,
        index,
        kind: cmd.action,
        label: info.label,
        code: block.codeLines.join("\n"),
        line: startLine,
        endLine
      });
    }

    if (!commands.length && preview) {
      lines.push("# ① 正常解预览", ...normalLines, "", "# ② 反例预览", ...counterLines, "", "# ③ 边界预览", ...boundaryLines);
    }

    return {
      source: lines.join("\n"),
      steps,
      normalCode: normalLines.join("\n"),
      counterCode: counterLines.join("\n"),
      boundaryCode: boundaryLines.join("\n"),
      packCode: packLines.join("\n"),
      usedLines
    };
  }

  function source(m, d, preview = false) {
    return buildTestScripts(m, d, preview).source;
  }

  async function runTownScript(worldSpec, townSpec, initialEnergy, code, Sk) {
    const runtime = root.CodeQuestPythonRuntime.create({
      Sk,
      initialEnergy,
      apiCallLimit: 240,
      allowedFunctions: ALLOWED_FUNCTIONS,
      languageFeatures: LANGUAGE_FEATURES,
      town: copy(townSpec),
      world: copy(worldSpec)
    });
    try {
      const res = await runtime.compile(code);
      return {
        source: code,
        events: res.events || [],
        finalState: res.finalState || {},
        error: null
      };
    } catch (error) {
      return {
        source: code,
        events: error.partialEvents || [],
        finalState: error.partialState || {},
        error: root.CodeQuestPythonRuntime.friendlyErrorMessage(error)
      };
    }
  }

  function tagEvents(events, testKind, step, labelFallback) {
    const startLine = step?.line || 1;
    const endLine = step?.endLine || startLine;
    return (events || []).map((ev) => {
      const offset = Math.max(0, Number(ev.line || 1) - 1);
      const mappedLine = Math.min(endLine, startLine + offset);
      return {
        ...ev,
        line: mappedLine,
        testKind,
        programStep: step?.id || null,
        stepLabel: step?.label || labelFallback
      };
    });
  }

  // Strictly 2 declared parameters: compile(m, d, Sk = root.Sk).length === 2.
  async function compile(m, d, Sk = root.Sk) {
    const s = resolveScenario(m);
    const scripts = buildTestScripts(m, d, false);
    const worldSpec = {
      grid: m.grid,
      start: copy(m.startOverride || s.start),
      startDir: m.startDir || s.startDir,
      required: 0,
      targetPositions: [],
      terrain: copy(m.terrain || s.terrain)
    };

    const normalTown = buildConfiguredTown(m, d.fields);
    const boundaryTown = buildBoundaryTown(m, d.fields);

    // Execute all 3 test scripts + optional pack commit sequentially against Skulpt.
    const normalRun = await runTownScript(worldSpec, normalTown, m.energy || s.energy, scripts.normalCode, Sk);
    const counterRun = await runTownScript(worldSpec, normalTown, m.energy || s.energy, scripts.counterCode, Sk);
    const boundaryRun = await runTownScript(worldSpec, boundaryTown, m.energy || s.energy, scripts.boundaryCode, Sk);

    const hasSavePack = (d.commands || []).some((c) => c.action === "save_pack");
    const packRun = hasSavePack
      ? await runTownScript(worldSpec, normalTown, m.energy || s.energy, scripts.packCode, Sk)
      : { source: scripts.packCode, events: [], finalState: { ...copy(normalRun.finalState), dataComplete: false }, error: null };

    const findStep = (kind) => scripts.steps.find((st) => st.kind === kind) || null;
    const taggedEvents = [];
    for (const step of scripts.steps) {
      if (step.kind === "test_normal") {
        taggedEvents.push(...tagEvents(normalRun.events, "normal", step, "① 正常解测试"));
      } else if (step.kind === "test_counter") {
        taggedEvents.push(...tagEvents(counterRun.events, "counterexample", step, "② 反例盲射测试"));
      } else if (step.kind === "test_boundary") {
        taggedEvents.push(...tagEvents(boundaryRun.events, "boundary", step, "③ 边界极限测试"));
      } else if (step.kind === "save_pack") {
        taggedEvents.push(...tagEvents(packRun.events, "pack", step, "封装守城作品包"));
      }
    }

    if (!findStep("test_normal") && normalRun.events.length) {
      taggedEvents.push(...tagEvents(normalRun.events, "normal", null, "① 正常解测试"));
    }

    const finalState = {
      ...copy(normalRun.finalState || {}),
      dataComplete: Boolean(packRun.finalState?.dataComplete && !packRun.error)
    };

    return {
      source: scripts.source,
      events: taggedEvents,
      finalState,
      error: packRun.error || null,
      configuredTown: normalTown,
      boundaryTown,
      testRuns: {
        normal: normalRun,
        counter: counterRun,
        boundary: boundaryRun,
        pack: packRun
      }
    };
  }

  function compactTown(t) {
    if (!t || typeof t !== "object") return null;
    return {
      poppedCount: Number(t.poppedCount || 0),
      gate: t.gate ? { hp: Number(t.gate.hp ?? 0), maxHp: Number(t.gate.maxHp ?? 2) } : null,
      cannons: (t.cannons || []).map((c) => ({
        id: c.id,
        at: c.at ? { x: c.at.x, y: c.at.y } : null,
        ammo: Number(c.ammo ?? 0)
      })),
      balloons: (t.balloons || []).map((b) => ({
        id: b.id,
        status: b.status,
        spawnTick: Number(b.spawnTick ?? 0),
        at: b.at ? { x: b.at.x, y: b.at.y } : null
      }))
    };
  }

  function compactState(st) {
    if (!st || typeof st !== "object") return {};
    return {
      x: st.x,
      y: st.y,
      direction: st.direction,
      directionName: st.directionName,
      energy: st.energy,
      ticks: st.ticks,
      dataComplete: Boolean(st.dataComplete),
      town: compactTown(st.town)
    };
  }

  function evaluateDefenseRun(run, expectedBalloons, { requireZeroAmmo = false } = {}) {
    const finalTown = run?.finalState?.town || null;
    const gateHp = Number(finalTown?.gate?.hp ?? 0);
    const gateMaxHp = Number(finalTown?.gate?.maxHp ?? 2);
    const poppedCount = Number(finalTown?.poppedCount ?? 0);
    const finalCannon = finalTown?.cannons?.[0] || null;
    const ammoRemaining = Number(finalCannon?.ammo ?? 0);
    const events = run?.events || [];
    const rangeReads = events.filter((e) => e.type === "town-balloon_in_range").length;
    const ammoReads = events.filter((e) => e.type === "town-has_ammo").length;
    const fireEvents = events.filter((e) => e.type === "town-fire");
    const hitCount = fireEvents.filter((e) => !e.failure && e.hit === true).length;
    const fireFailure = fireEvents.find((e) => e.failure)?.failure || null;
    const allPopped = poppedCount === expectedBalloons.length
      && expectedBalloons.every((b) => {
        const fb = (finalTown?.balloons || []).find((item) => item.id === b.id);
        return fb?.status === "popped";
      });
    const gateSafe = gateHp === gateMaxHp && gateHp > 0;
    const hasConditionReads = rangeReads >= 1 && ammoReads >= 1;
    const zeroAmmoSatisfied = !requireZeroAmmo || ammoRemaining === 0;

    const passed = Boolean(
      !run?.error
      && allPopped
      && gateSafe
      && hasConditionReads
      && hitCount === expectedBalloons.length
      && zeroAmmoSatisfied
    );

    let failureReason = "";
    if (!passed) {
      if (fireFailure === "no-ammo" || (ammoRemaining <= 0 && !allPopped)) {
        failureReason = "no-ammo";
      } else if (fireFailure === "no-aim") {
        failureReason = "no-aim";
      } else if (run?.error) {
        failureReason = "runtime-error";
      } else if (!allPopped || !gateSafe) {
        failureReason = "unpopped-balloons";
      } else if (!hasConditionReads) {
        failureReason = "missing-condition-reads";
      } else if (!zeroAmmoSatisfied) {
        failureReason = "ammo-not-boundary";
      } else {
        failureReason = "defense-mismatch";
      }
    }

    return {
      passed,
      error: run?.error || null,
      failureReason,
      poppedCount,
      requiredPop: expectedBalloons.length,
      gateHp,
      gateMaxHp,
      ammoRemaining,
      rangeReads,
      ammoReads,
      shotsFired: fireEvents.length,
      hits: hitCount
    };
  }

  function evaluateCounterRun(counterRun, counterSpec) {
    const events = counterRun?.events || [];
    const fireFailEvt = events.find((e) => e.type === "town-fire" && (e.failure === "no-ammo" || e.failure === "no-aim")) || null;
    const moveFailEvt = events.find((e) => e.type === "fall" || e.type === "collision-fail") || null;
    const targetedSpec = VALID_COUNTER_SPECS.has(counterSpec);
    const hasExpectedFireFail = Boolean(counterRun?.error && fireFailEvt);
    const passed = Boolean(targetedSpec && hasExpectedFireFail);

    let failureReason = "";
    if (!passed) {
      if (!counterRun?.error) {
        failureReason = "counter-did-not-fail";
      } else if (moveFailEvt || !fireFailEvt) {
        failureReason = "unrelated-failure";
      } else {
        failureReason = "weak-counter-spec";
      }
    }

    return {
      passed,
      spec: counterSpec || "",
      error: counterRun?.error || null,
      failureCode: fireFailEvt?.failure || moveFailEvt?.type || null,
      failureReason,
      shotsFired: events.filter((e) => e.type === "town-fire").length
    };
  }

  function programModel(d) {
    return {
      fields: copy(d?.fields || emptyFields()),
      commands: (d?.commands || []).map((c) => ({ id: c.id, action: c.action }))
    };
  }

  function assess(m, d, execution, assisted = false) {
    const s = resolveScenario(m);
    const fields = d?.fields || emptyFields();
    const rawEvents = execution?.events || [];
    const events = rawEvents.map((ev) => ({ ...ev, state: compactState(ev.state) }));
    const configuredTown = execution?.configuredTown || buildConfiguredTown(m, fields);
    const boundaryTown = execution?.boundaryTown || buildBoundaryTown(m, fields);
    const expectedBalloons = configuredTown.balloons || [];
    const boundaryBalloons = boundaryTown.balloons || [];

    const testRuns = execution?.testRuns || {};
    const normalEval = evaluateDefenseRun(testRuns.normal, expectedBalloons, { requireZeroAmmo: false });
    const counterEval = evaluateCounterRun(testRuns.counter, fields.counterSpec);
    const boundaryEval = evaluateDefenseRun(testRuns.boundary, boundaryBalloons, { requireZeroAmmo: true });

    const normalSpecOk = fields.normalSpec === "and_guard";
    const boundarySpecOk = fields.boundarySpec === "last_ammo_late_tick";
    const normalOk = Boolean(normalSpecOk && normalEval.passed);
    const counterOk = Boolean(counterEval.passed);
    const boundaryOk = Boolean(boundarySpecOk && boundaryEval.passed);

    const commands = Array.isArray(d?.commands) ? d.commands : [];
    const hasNormalCard = commands.some((c) => c.action === "test_normal");
    const hasCounterCard = commands.some((c) => c.action === "test_counter");
    const hasBoundaryCard = commands.some((c) => c.action === "test_boundary");
    const saveIdx = commands.findIndex((c) => c.action === "save_pack");
    const lastTestIdx = Math.max(
      commands.findLastIndex((c) => c.action === "test_normal"),
      commands.findLastIndex((c) => c.action === "test_counter"),
      commands.findLastIndex((c) => c.action === "test_boundary")
    );
    const hasSavePack = saveIdx >= 0;
    const packOrderOk = hasSavePack && saveIdx > lastTestIdx;
    const dataComplete = Boolean(execution?.finalState?.dataComplete && packOrderOk);
    const hasAllTestCards = Boolean(hasNormalCard && hasCounterCard && hasBoundaryCard && packOrderOk);

    const cfg = resolveConfig(m, fields, false);
    const levelValid = Boolean(cfg.isComplete && Number(cfg.ammo) >= s.balloonCount);

    const worldSuccess = Boolean(
      !execution?.error
      && cfg.isComplete
      && normalOk
      && counterOk
      && boundaryOk
      && dataComplete
      && hasAllTestCards
    );
    const conceptSuccess = Boolean(worldSuccess && levelValid);

    let errorCode = "";
    let failure = execution?.error || "";

    if (!failure) {
      if (!cfg.isComplete) {
        errorCode = "incomplete-level";
        failure = "请先在关卡编辑器选齐泡泡怪路线、出发拍数、炮塔位置与弹药数。";
      } else if (!normalOk) {
        if (normalEval.failureReason === "no-ammo" || Number(cfg.ammo) < s.balloonCount) {
          errorCode = "no-ammo";
          failure = `关卡不可解（no-ammo）：当前炮塔只有 ${cfg.ammo} 发炮弹，无法击破 ${s.balloonCount} 只泡泡怪，连 ① 正常解测试也无法守住大门！请增加弹药数。`;
        } else if (fields.normalSpec !== "and_guard") {
          errorCode = "weak-normal";
          failure = "① 正常解测试未能用 `if balloon_in_range() and has_ammo():` 完整拦截泡泡怪。";
        } else {
          errorCode = normalEval.failureReason || "normal-failed";
          failure = `① 正常解测试未通过：只击破 ${normalEval.poppedCount}/${normalEval.requiredPop} 只泡泡怪，大门血量 ${normalEval.gateHp}/${normalEval.gateMaxHp}。`;
        }
      } else if (!counterOk) {
        if (counterEval.failureReason === "unrelated-failure") {
          errorCode = "weak-counterexample";
          failure = "② 反例失败原因不对：测试跑去移动跌落/撞墙了，而不是因为『未检查射程或弹药就盲目开炮』失败！请改选针对盲射规则的反例。";
        } else if (counterEval.failureReason === "counter-did-not-fail") {
          errorCode = "counterexample-did-not-fail";
          failure = "② 反例测试没有触发任何守城失败，无法证明规则能拦截盲目开炮。";
        } else {
          errorCode = "weak-counterexample";
          failure = "② 反例测试没有按预期触发炮塔盲射（no-ammo / no-aim）失败。";
        }
      } else if (!boundaryOk) {
        errorCode = boundaryEval.failureReason || "boundary-failed";
        if (fields.boundarySpec === "early_stop") {
          failure = `③ 边界测试失败：只运行 ${s.earlyStopTicks} 拍提前结束，最晚 T4 出发的泡泡怪还没进入射程（击破 ${boundaryEval.poppedCount}/${boundaryEval.requiredPop}）。`;
        } else if (fields.boundarySpec === "over_fire" || boundaryEval.failureReason === "no-ammo") {
          failure = "③ 边界测试失败：在最后一发炮弹打完后继续开炮，触发了弹尽崩溃（no-ammo）。";
        } else {
          failure = `③ 边界测试未通过：在 T4 最晚出发与最后一发极限下击破 ${boundaryEval.poppedCount}/${boundaryEval.requiredPop}。`;
        }
      } else if (!hasNormalCard || !hasCounterCard || !hasBoundaryCard) {
        errorCode = "missing-test-cards";
        failure = "测试包不完整：请在「我的程序」同时加入 ① 正常解、② 反例与 ③ 边界三张测试卡片。";
      } else if (!hasSavePack || !packOrderOk || !dataComplete) {
        errorCode = "missing-save-pack";
        failure = "三类测试全部达标！请在程序末尾加入「封装守城作品包」卡片完成提交。";
      }
    }

    const model = programModel(d);
    const ruleSignature = conceptSuccess
      ? {
          capability: "defense-test-pack",
          normal: "and_guard",
          counter: "blind-fire-guard",
          boundary: "last_ammo_late_tick"
        }
      : {
          normalSpec: fields.normalSpec || "",
          counterSpec: fields.counterSpec || "",
          boundarySpec: fields.boundarySpec || "",
          cards: commands.map((c) => c.action)
        };

    const evidence = {
      config: {
        lane: cfg.lane,
        spawnTick: cfg.spawnTick,
        cannonSlot: cfg.cannonSlot,
        ammo: cfg.ammo,
        balloonCount: s.balloonCount
      },
      normal: normalEval,
      counterexample: counterEval,
      boundary: boundaryEval
    };

    return {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
      at: new Date().toISOString(),
      lessonNo: LESSON_NO,
      contentRevision: REVISION,
      fingerprint: E().fingerprint(m),
      challengeKey: m.early.key,
      phase: m.early.independent ? "challenge" : "guided",
      independent: Boolean(m.early.independent),
      assisted: Boolean(assisted),
      worldSuccess: Boolean(worldSuccess),
      conceptSuccess: Boolean(conceptSuccess),
      success: Boolean(worldSuccess && conceptSuccess),
      failure,
      errorCode,
      source: execution?.source || "",
      events: copy(events),
      evidence,
      town: {
        lane: cfg.lane,
        spawnTick: cfg.spawnTick,
        cannonSlot: cfg.cannonSlot,
        ammo: cfg.ammo,
        balloonCount: s.balloonCount,
        poppedCount: normalEval.poppedCount,
        gateHp: normalEval.gateHp,
        gateMaxHp: normalEval.gateMaxHp
      },
      program: [],
      routeProgram: [],
      path: [],
      trace: [],
      programModel: model,
      programVersion: E().canonical(model),
      ruleVersion: E().canonical(ruleSignature),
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
    p.mastered = E().stateGate(p, REVISION).mastered;
  }

  function reconcile(p) {
    p.mastered = E().stateGate(p, REVISION).mastered;
  }

  function remember(d) {
    d.undo = {
      fields: copy(d.fields),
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

    if (field) {
      if (field === "lane") {
        const next = value === "" || LANES.includes(value) ? String(value) : null;
        if (next === null) return { reset: false, notice: "无效的泡泡怪路线。" };
        if (d.fields.lane === next) return { reset: false, notice: "" };
        remember(d);
        d.fields.lane = next;
        return { reset: true, notice: "" };
      }
      if (field === "spawnTick") {
        const next = value === "" ? "" : parseBoundedInt(value, MIN_SPAWN_TICK, MAX_SPAWN_TICK);
        if (value !== "" && next === "") return { reset: false, notice: "出发拍数只能选择 0–4。" };
        if (d.fields.spawnTick === next) return { reset: false, notice: "" };
        remember(d);
        d.fields.spawnTick = next;
        return { reset: true, notice: "" };
      }
      if (field === "cannonSlot") {
        const next = value === "" || CANNON_SLOTS.includes(value) ? String(value) : null;
        if (next === null) return { reset: false, notice: "无效的炮塔位置。" };
        if (d.fields.cannonSlot === next) return { reset: false, notice: "" };
        remember(d);
        d.fields.cannonSlot = next;
        return { reset: true, notice: "" };
      }
      if (field === "ammo") {
        const next = value === "" ? "" : parseBoundedInt(value, MIN_AMMO, MAX_AMMO);
        if (value !== "" && next === "") return { reset: false, notice: "弹药数只能选择 1–5 发。" };
        if (d.fields.ammo === next) return { reset: false, notice: "" };
        remember(d);
        d.fields.ammo = next;
        return { reset: true, notice: "" };
      }
      if (field === "normalSpec") {
        const next = value === "" || NORMAL_SPECS.includes(value) ? String(value) : null;
        if (next === null) return { reset: false, notice: "无效的正常解测试规格。" };
        if (d.fields.normalSpec === next) return { reset: false, notice: "" };
        remember(d);
        d.fields.normalSpec = next;
        return { reset: true, notice: "" };
      }
      if (field === "counterSpec") {
        const next = value === "" || COUNTER_SPECS.includes(value) ? String(value) : null;
        if (next === null) return { reset: false, notice: "无效的反例测试规格。" };
        if (d.fields.counterSpec === next) return { reset: false, notice: "" };
        remember(d);
        d.fields.counterSpec = next;
        return { reset: true, notice: "" };
      }
      if (field === "boundarySpec") {
        const next = value === "" || BOUNDARY_SPECS.includes(value) ? String(value) : null;
        if (next === null) return { reset: false, notice: "无效的边界测试规格。" };
        if (d.fields.boundarySpec === next) return { reset: false, notice: "" };
        remember(d);
        d.fields.boundarySpec = next;
        return { reset: true, notice: "" };
      }
      return { reset: false, notice: "" };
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
        d.fields = copy(d.undo.fields || emptyFields());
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
      const item = {
        id: index >= 0 ? d.commands[index].id : d.nextId++,
        action: value
      };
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
      return "先在上方设定路线、出发拍数、炮塔位置与弹药数，再选好三类测试规格并加入测试卡运行。";
    }
    if (!attempt.success) {
      return attempt.failure || "三类测试尚未全部按预期执行，请对照运行记录调整关卡或测试规格。";
    }
    if (p.mastered) {
      return "第 31 课已掌握！你的守城关在引导城关与新防线上都通过了正常解、盲射反例与边界极限检验。";
    }
    if (m.early?.independent) {
      return attempt.assisted
        ? "本图测试包通过，但之前查看过强提示。点「换一张守城地形」独立通过即可掌握。"
        : "独立守城测试包验收完成！";
    }
    return attempt.assisted
      ? "引导守城测试包通过（已记帮助），点「下一步：新防线测试迁移」自己再独立完成一次即可掌握。"
      : "太棒了！你的自制守城关通过了正常解、盲射反例和边界极限测试。点「下一步：新防线测试迁移」继续挑战！";
  }

  function reference(m, p) {
    const s = resolveScenario(m);
    const d = draft(p);
    remember(d);
    d.fields = copy(s.refFields);
    let nextId = 1;
    d.commands = (s.refCommands || []).map((action) => ({
      id: nextId++,
      action
    }));
    d.nextId = nextId;
    d.selected = null;
    return d;
  }

  const adapter = {
    LESSON_NO,
    revision: REVISION,
    DEFAULT_LIMIT,
    MAX_LIMIT,
    LANES,
    CANNON_SLOTS,
    MIN_SPAWN_TICK,
    MAX_SPAWN_TICK,
    MIN_AMMO,
    MAX_AMMO,
    NORMAL_SPECS,
    COUNTER_SPECS,
    BOUNDARY_SPECS,
    ACTIONS,
    ALLOWED_ACTIONS,
    scenario,
    draft,
    mission,
    buildConfiguredTown,
    buildBoundaryTown,
    buildTestScripts,
    source: (m, d, preview = false) => source(m, d, preview),
    compile,
    assess,
    record,
    reconcile,
    render: (m, p, context) => root.CodeQuestTownLesson31UI.render(m, p, context),
    builder: (m, p, context) => root.CodeQuestTownLesson31UI.builder(m, p, context),
    map: (m, state, context) => root.CodeQuestTownLesson31UI.map(m, state, context),
    edit,
    feedback,
    reference
  };

  root.CodeQuestTownLesson31 = adapter;
  root.CodeQuestStructuredLessons.supersede(LESSON_NO, adapter);
  root.CodeQuestStructuredLessons.registerVariant("2.2", LESSON_NO, adapter);
})(typeof globalThis !== "undefined" ? globalThis : window);
