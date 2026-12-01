// 归属工单：11 · 阶段 3（集市经济）（第 17 课 · 变量计数 · 卖面包 · 课程适配器）
// PRD 第 5 节对应行：| 17 | 变量计数 | **卖面包**：真的卖出去才让 `sold += 1`；有空货架实验点 | `sell` | 变量只在 `sell` 成功后增加；变量值 = 实际卖出数 | 每次尝试都加 1；变量初值错 |
(function (root) {
  "use strict";

  const LESSON_NO = 17;
  const revision = "2.2-17.1";
  const LIMIT = 48;
  const MAX_LIMIT = 64;

  const ACTIONS = {
    move: { label: "前进", code: "move()", kind: "motion" },
    left: { label: "左转", code: "turn_left()", kind: "motion" },
    right: { label: "右转", code: "turn_right()", kind: "motion" },
    sell: { label: "卖出面包", code: 'sell("bread")', kind: "logic" },
    report: { label: "报告账本", code: "report(sold)", kind: "logic" }
  };

  const MAIN_ALLOWED = ["move", "left", "right", "sell", "report"];
  const ALLOWED_FUNCTIONS = new Set(["move", "turn_left", "turn_right", "sell", "report"]);
  const VALID_INITIAL_COUNTS = [0, 1, 2, 3];
  const VALID_DELTAS = [0, 1, 2];
  const VALID_UPDATE_ON = ["success", "always"];

  const E = () => root.CodeQuestEvidence;
  const copy = (value) => (E() ? E().clone(value) : JSON.parse(JSON.stringify(value)));

  const validInitial = (value) => Number.isInteger(value) && value >= 0 && value <= 3;
  const validDelta = (value) => Number.isInteger(value) && value >= 0 && value <= 2;

  function normalizeUpdateOn(value) {
    if (value === "success") return "success";
    if (value === "always" || value === "attempt") return "always";
    return null;
  }

  function buildMarketTerrain(grid, streetCoords, guildAt, stairs, extraH2Coords = []) {
    const streetSet = new Set(streetCoords.map(([x, y]) => `${x},${y}`));
    const extraH2Set = new Set(extraH2Coords.map(([x, y]) => `${x},${y}`));
    const guildKey = `${guildAt.x},${guildAt.y}`;
    const heights = {};

    for (let y = 0; y < grid.length; y += 1) {
      const row = grid[y] || "";
      for (let x = 0; x < row.length; x += 1) {
        const tile = row[x];
        if (tile === "_" || tile === " " || tile === "~" || tile === "#") continue;
        const key = `${x},${y}`;
        if (key === guildKey) {
          heights[key] = 1;
          continue;
        }
        if (streetSet.has(key)) continue;
        const nearGuild = Math.abs(x - guildAt.x) + Math.abs(y - guildAt.y) === 1;
        heights[key] = extraH2Set.has(key) || nearGuild ? 2 : 1;
      }
    }

    return {
      version: "1.8",
      heights,
      stairs: copy(stairs),
      portals: [],
      switches: [],
      gates: []
    };
  }

  function makeShop(id, x, y, breadDemand, price = 2) {
    return {
      id,
      at: { x, y },
      prices: { bread: price },
      stock: { bread: breadDemand },
      softFail: true
    };
  }

  function extractLandmarks(props) {
    return (props || [])
      .filter((item) => item?.at && item.kind && item.kind !== "plank-bridge")
      .map((item) => ({
        kind: item.kind,
        at: { x: item.at.x, y: item.at.y },
        ...(item.facing ? { facing: item.facing } : {})
      }));
  }

  function buildMarketScenario({
    key,
    title,
    variantTitle,
    goal,
    grid,
    start,
    startDir,
    guildAt,
    streetCoords,
    stairs,
    extraH2Coords,
    shops,
    startingBread,
    bridges,
    canals,
    landmarks,
    trees,
    refCommands,
    hints
  }) {
    const props = [
      ...bridges.map((b) => ({ kind: "plank-bridge", at: copy(b.at), axis: b.axis, variant: "oak" })),
      ...canals.map((c) => ({ kind: "canal", at: copy(c.at), flowing: true, flowDir: c.flowDir })),
      ...landmarks.map((lm) => ({ ...copy(lm), facing: lm.facing || "E" })),
      ...trees.map((tr) => ({ kind: "pines", at: { x: tr[0], y: tr[1] }, facing: "E" }))
    ];

    const terrain = buildMarketTerrain(grid, streetCoords, guildAt, stairs, extraH2Coords);
    const town = {
      version: "2.2",
      diorama: false,
      shops: copy(shops),
      inventory: { wood: 0, seed: 0, wheat: 0, bread: startingBread, letter: 0 },
      wallet: 0
    };

    const demandedShopIds = shops.filter((sh) => Number(sh.stock?.bread || 0) > 0).map((sh) => sh.id);
    const emptyShopIds = shops.filter((sh) => Number(sh.stock?.bread || 0) <= 0).map((sh) => sh.id);
    const expectedSold = shops.reduce((sum, sh) => sum + Math.max(0, Number(sh.stock?.bread || 0)), 0);

    const worldLabels = [
      { at: copy(start), text: "起点 · 面包篮" },
      ...shops.map((sh) => ({
        at: copy(sh.at),
        text: Number(sh.stock?.bread || 0) > 0
          ? `${sh.id} 需${sh.stock.bread}面包`
          : `${sh.id} 空货架(0)`
      })),
      { at: copy(guildAt), text: "R 公会柜台" }
    ];

    return {
      key,
      title,
      variantTitle,
      goal,
      grid,
      start,
      startDir,
      guildAt,
      energy: 64,
      limit: LIMIT,
      terrain,
      town,
      props,
      bridges: copy(bridges),
      landmarks: extractLandmarks(props),
      expectedSold,
      demandedShopIds,
      emptyShopIds,
      worldLabels,
      refCommands,
      hints
    };
  }

  function scenario(phase, variant = 0) {
    if (phase !== "challenge") {
      // Guided: 12x8 面包早市 · 黄金街 (S1=1, S2=0空货架, S3=1, 总需求=2)
      const grid = [
        "_ggggg~gggg_",
        "gggggg~ggggg",
        "gggggg~ggggg",
        "#ggggg~gggg#",
        "gSssssssssRg",
        "#ggggg~gggg#",
        "gggggg~ggggg",
        "_ggggg~gggg_"
      ];
      return buildMarketScenario({
        key: "guided-0",
        title: "变量计数 · 卖面包",
        variantTitle: "引导街 · 面包早市黄金街（2 需 + 1 空摊）",
        goal: "沿黄金街逐摊尝试卖面包（包括空货架 S2），只有在 sell(\"bread\") 真正卖出时才让 sold += 1，最后登台阶到公会柜台 R 执行 report(sold)。",
        grid,
        start: { x: 1, y: 4 },
        startDir: "E",
        guildAt: { x: 10, y: 4 },
        streetCoords: [[1, 4], [2, 4], [3, 4], [4, 4], [5, 4], [6, 4], [7, 4], [8, 4], [9, 4]],
        stairs: [{ from: { x: 9, y: 4 }, to: { x: 10, y: 4 } }],
        extraH2Coords: [[2, 1], [4, 1], [10, 1]],
        shops: [
          makeShop("S1", 2, 3, 1, 2),
          makeShop("S2", 5, 3, 0, 2),
          makeShop("S3", 8, 3, 1, 2)
        ],
        startingBread: 4,
        bridges: [{ at: { x: 6, y: 4 }, axis: "x" }],
        canals: [
          { at: { x: 6, y: 1 }, flowDir: "S" },
          { at: { x: 6, y: 2 }, flowDir: "S" },
          { at: { x: 6, y: 3 }, flowDir: "S" },
          { at: { x: 6, y: 5 }, flowDir: "S" },
          { at: { x: 6, y: 6 }, flowDir: "S" }
        ],
        landmarks: [
          { kind: "bakery", at: { x: 2, y: 1 }, facing: "E" },
          { kind: "windmill", at: { x: 4, y: 1 }, facing: "E" },
          { kind: "house", at: { x: 1, y: 6 }, facing: "E" },
          { kind: "house-blue", at: { x: 10, y: 1 }, facing: "E" },
          { kind: "stall", at: { x: 4, y: 6 }, facing: "E" },
          { kind: "stall", at: { x: 8, y: 1 }, facing: "E" },
          { kind: "crates", at: { x: 3, y: 1 }, facing: "E" },
          { kind: "crates", at: { x: 9, y: 6 }, facing: "E" }
        ],
        trees: [[0, 1], [11, 1], [1, 0], [10, 6], [0, 6], [11, 6]],
        refCommands: [
          "move", "sell",
          "move", "move", "move", "sell",
          "move", "move", "move", "sell",
          "move", "move", "report"
        ],
        hints: [
          "S2 是空货架试验点，调用 sell(\"bread\") 会返回 False 且宝石不变；只有真正卖出时变量 sold 才能加 1。",
          "先点开上方【计数工具】页签，把 sold 初值设为 0、更新时间选「卖出成功后」、每次增加设为 1。",
          "回到【主程序】，依次走到 S1(2,4)、S2(5,4)、S3(8,4) 各点一次「卖出面包」，再走上台阶到 R(10,4) 点「报告账本」。"
        ]
      });
    }

    const idx = ((Number(variant) % 3) + 3) % 3;
    if (idx === 0) {
      // Challenge 0: 12x8 西行转北集市街 (S1=0空货架前置, S2=1, S3=1, S4=1, 总需求=3)
      const grid = [
        "_gggg~ggggg_",
        "g#g#g~gggggg",
        "ggRgg~gggggg",
        "ggsgg~gggggg",
        "ggsgg~gggggg",
        "ggsgg~ggggg#",
        "ggsssssssS#g",
        "_gggg~ggggg_"
      ];
      return buildMarketScenario({
        key: "challenge-0",
        title: "变量计数 · 卖面包",
        variantTitle: "挑战街 1 · 西行北转早市（1 空摊 + 3 需）",
        goal: "Nova 从东端朝西出发，第一个遇到的 S1 就是空货架！用正确计数规则挨个试卖所有摊位，最后北上台阶到 R 汇报 sold。",
        grid,
        start: { x: 9, y: 6 },
        startDir: "W",
        guildAt: { x: 2, y: 2 },
        streetCoords: [
          [9, 6], [8, 6], [7, 6], [6, 6], [5, 6], [4, 6], [3, 6], [2, 6],
          [2, 5], [2, 4], [2, 3]
        ],
        stairs: [{ from: { x: 2, y: 3 }, to: { x: 2, y: 2 } }],
        extraH2Coords: [[2, 1], [7, 1], [8, 2]],
        shops: [
          makeShop("S1", 8, 5, 0, 2),
          makeShop("S2", 6, 5, 1, 2),
          makeShop("S3", 3, 5, 1, 2),
          makeShop("S4", 1, 4, 1, 2)
        ],
        startingBread: 5,
        bridges: [{ at: { x: 5, y: 6 }, axis: "x" }],
        canals: [
          { at: { x: 5, y: 1 }, flowDir: "S" },
          { at: { x: 5, y: 2 }, flowDir: "S" },
          { at: { x: 5, y: 3 }, flowDir: "S" },
          { at: { x: 5, y: 4 }, flowDir: "S" },
          { at: { x: 5, y: 5 }, flowDir: "S" }
        ],
        landmarks: [
          { kind: "bakery", at: { x: 7, y: 1 }, facing: "E" },
          { kind: "windmill", at: { x: 2, y: 1 }, facing: "E" },
          { kind: "house", at: { x: 10, y: 2 }, facing: "E" },
          { kind: "house-blue", at: { x: 8, y: 2 }, facing: "E" },
          { kind: "stall", at: { x: 4, y: 2 }, facing: "E" },
          { kind: "stall", at: { x: 9, y: 4 }, facing: "E" },
          { kind: "crates", at: { x: 1, y: 6 }, facing: "E" },
          { kind: "crates", at: { x: 6, y: 2 }, facing: "E" }
        ],
        trees: [[0, 2], [11, 2], [0, 5], [11, 6], [1, 0], [10, 0]],
        refCommands: [
          "move", "sell",
          "move", "move", "sell",
          "move", "move", "move", "sell",
          "move", "right",
          "move", "move", "sell",
          "move", "move", "report"
        ],
        hints: [
          "起点在东侧 (9,6) 朝西走，先遇上空货架 S1，再过木桥去 S2、S3，转角向北还有 S4。",
          "如果把更新时间错设成「每次尝试后」，S1 的空尝试会让 sold 变成 4，和实际卖出的 3 份对不上。",
          "路线参考：西行 1 步卖 S1 → 2 步卖 S2 → 3 步卖 S3 → 1 步右转朝北 → 2 步卖 S4 → 2 步登台到 R 报告。"
        ]
      });
    }

    if (idx === 1) {
      // Challenge 1: 12x8 南北双巷跨河烤坊 (S1=1, S2=0, S3=1, S4=0, 2需+2空, 总需求=2)
      const grid = [
        "_gggggggggg_",
        "gggggggggg#g",
        "ggggsssssRgg",
        "ggggsggggg#g",
        "~~~~s~~~~~~~",
        "g#gggggggggg",
        "g#Sssggggggg",
        "_gggggggggg_"
      ];
      return buildMarketScenario({
        key: "challenge-1",
        title: "变量计数 · 卖面包",
        variantTitle: "挑战街 2 · 南北跨河双空摊（2 需 + 2 空摊）",
        goal: "南北街区共有 4 座摊位，其中 S2 与 S4 都是空货架。逐摊测试 sell(\"bread\") 并只统计成功次数，最后到 R 提交账本。",
        grid,
        start: { x: 2, y: 6 },
        startDir: "E",
        guildAt: { x: 9, y: 2 },
        streetCoords: [
          [2, 6], [3, 6], [4, 6],
          [4, 5], [4, 4], [4, 3], [4, 2],
          [5, 2], [6, 2], [7, 2], [8, 2]
        ],
        stairs: [{ from: { x: 8, y: 2 }, to: { x: 9, y: 2 } }],
        extraH2Coords: [[1, 1], [7, 0], [10, 2]],
        shops: [
          makeShop("S1", 3, 5, 1, 2),
          makeShop("S2", 3, 3, 0, 2),
          makeShop("S3", 6, 1, 1, 2),
          makeShop("S4", 8, 1, 0, 2)
        ],
        startingBread: 4,
        bridges: [{ at: { x: 4, y: 4 }, axis: "z" }],
        canals: [
          { at: { x: 1, y: 4 }, flowDir: "E" },
          { at: { x: 2, y: 4 }, flowDir: "E" },
          { at: { x: 3, y: 4 }, flowDir: "E" },
          { at: { x: 5, y: 4 }, flowDir: "E" },
          { at: { x: 6, y: 4 }, flowDir: "E" },
          { at: { x: 7, y: 4 }, flowDir: "E" },
          { at: { x: 8, y: 4 }, flowDir: "E" },
          { at: { x: 9, y: 4 }, flowDir: "E" },
          { at: { x: 10, y: 4 }, flowDir: "E" }
        ],
        landmarks: [
          { kind: "bakery", at: { x: 1, y: 1 }, facing: "E" },
          { kind: "windmill", at: { x: 7, y: 0 }, facing: "E" },
          { kind: "house", at: { x: 10, y: 6 }, facing: "E" },
          { kind: "house-blue", at: { x: 2, y: 1 }, facing: "E" },
          { kind: "stall", at: { x: 6, y: 6 }, facing: "E" },
          { kind: "stall", at: { x: 1, y: 2 }, facing: "E" },
          { kind: "crates", at: { x: 5, y: 6 }, facing: "E" },
          { kind: "crates", at: { x: 10, y: 2 }, facing: "E" }
        ],
        trees: [[0, 1], [11, 1], [0, 6], [11, 6], [5, 0], [9, 7]],
        refCommands: [
          "move", "sell",
          "move", "left",
          "move", "move", "move", "sell",
          "move", "right",
          "move", "move", "sell",
          "move", "move", "sell",
          "move", "report"
        ],
        hints: [
          "这条街有 S2 和 S4 两个空货架！只用「卖出成功后 +1」时，它们都不会让 sold 增加。",
          "跨过木桥后先在 (4,3) 试卖 S2，再到 (4,2) 右转去北巷卖 S3、试 S4。",
          "确认【计数工具】保持 sold = 0、卖出成功后、+1，走完 S1→S2→S3→S4 后登阶到 R 报告。"
        ]
      });
    }

    // Challenge 2: 12x8 高台集市 · 西行环廊 (S1=1, S2=1, S3=0空货架, S4=1, S5=1, 4需+1空, 总需求=4)
    const grid = [
      "_gggggggggg_",
      "gggggggggggg",
      "g#ssssssssS#",
      "ggsggggggggg",
      "~~s~~~~~~~~~",
      "ggsggggggggg",
      "g#sssssssR#g",
      "_gggggggggg_"
    ];
    return buildMarketScenario({
      key: "challenge-2",
      title: "变量计数 · 卖面包",
      variantTitle: "挑战街 3 · 西行环廊大集市（4 需 + 1 空摊）",
      goal: "环廊集市共有 5 座摊位（S3 为空货架），需按实际卖出的 4 份面包记录变量 sold，绕过河桥到达南巷柜台 R 汇报。",
      grid,
      start: { x: 10, y: 2 },
      startDir: "W",
      guildAt: { x: 9, y: 6 },
      streetCoords: [
        [10, 2], [9, 2], [8, 2], [7, 2], [6, 2], [5, 2], [4, 2], [3, 2], [2, 2],
        [2, 3], [2, 4], [2, 5], [2, 6],
        [3, 6], [4, 6], [5, 6], [6, 6], [7, 6], [8, 6]
      ],
      stairs: [{ from: { x: 8, y: 6 }, to: { x: 9, y: 6 } }],
      extraH2Coords: [[5, 1], [1, 1], [10, 5]],
      shops: [
        makeShop("S1", 8, 1, 1, 2),
        makeShop("S2", 6, 1, 1, 2),
        makeShop("S3", 4, 1, 0, 2),
        makeShop("S4", 5, 5, 1, 2),
        makeShop("S5", 7, 5, 1, 2)
      ],
      startingBread: 6,
      bridges: [{ at: { x: 2, y: 4 }, axis: "z" }],
      canals: [
        { at: { x: 0, y: 4 }, flowDir: "E" },
        { at: { x: 1, y: 4 }, flowDir: "E" },
        { at: { x: 3, y: 4 }, flowDir: "E" },
        { at: { x: 4, y: 4 }, flowDir: "E" },
        { at: { x: 5, y: 4 }, flowDir: "E" },
        { at: { x: 6, y: 4 }, flowDir: "E" },
        { at: { x: 7, y: 4 }, flowDir: "E" },
        { at: { x: 8, y: 4 }, flowDir: "E" },
        { at: { x: 9, y: 4 }, flowDir: "E" },
        { at: { x: 10, y: 4 }, flowDir: "E" }
      ],
      landmarks: [
        { kind: "bakery", at: { x: 5, y: 1 }, facing: "E" },
        { kind: "windmill", at: { x: 1, y: 1 }, facing: "E" },
        { kind: "house", at: { x: 10, y: 5 }, facing: "E" },
        { kind: "house-blue", at: { x: 1, y: 5 }, facing: "E" },
        { kind: "stall", at: { x: 3, y: 1 }, facing: "E" },
        { kind: "stall", at: { x: 4, y: 5 }, facing: "E" },
        { kind: "crates", at: { x: 10, y: 0 }, facing: "E" },
        { kind: "crates", at: { x: 6, y: 7 }, facing: "E" }
      ],
      trees: [[0, 1], [11, 1], [0, 6], [11, 6], [2, 0], [8, 7]],
      refCommands: [
        "move", "move", "sell",
        "move", "move", "sell",
        "move", "move", "sell",
        "move", "move", "left",
        "move", "move", "move", "move", "left",
        "move", "move", "move", "sell",
        "move", "move", "sell",
        "move", "move", "report"
      ],
      hints: [
        "先在北廊卖 S1、S2 并试探空货架 S3，到西端 (2,2) 左转朝南过桥，再到南廊卖 S4、S5。",
        "实际只有 4 个摊位要面包；如果 delta 错成 2 或初值不是 0，最终 report(sold) 就对不上。",
        "北廊走 2-sell-2-sell-2-sell-2-left，过桥 4 步 left，南廊走 3-sell-2-sell-2-report。"
      ]
    });
  }

  function resolveScenarioForMission(m) {
    const challenge = Boolean(m?.early?.independent);
    const key = String(m?.early?.key || "");
    const match = key.match(/-(\d+)$/);
    const variant = match ? Number(match[1]) : 0;
    return scenario(challenge ? "challenge" : "guided", variant);
  }

  function draft(p) {
    const phase = p?.phase === "challenge" ? "challenge" : "guided";
    const variant = Number.isInteger(Number(p?.variant)) ? ((Number(p.variant) % 3) + 3) % 3 : 0;
    const key = `${phase}-${variant}`;
    if (!p.townDrafts || typeof p.townDrafts !== "object") {
      p.townDrafts = {};
    }
    if (!p.townDrafts[key] || typeof p.townDrafts[key] !== "object") {
      p.townDrafts[key] = {
        initialCount: p.savedCountRule?.initialCount ?? null,
        updateOn: normalizeUpdateOn(p.savedCountRule?.updateOn),
        delta: p.savedCountRule?.delta ?? null,
        commands: [],
        selected: null,
        undo: null,
        nextId: 1
      };
    }
    const d = p.townDrafts[key];
    d.initialCount = validInitial(d.initialCount) ? d.initialCount : null;
    d.updateOn = normalizeUpdateOn(d.updateOn);
    d.delta = validDelta(d.delta) ? d.delta : null;
    const clean = [];
    let nextId = 1;
    for (const item of Array.isArray(d.commands) ? d.commands.slice(0, MAX_LIMIT) : []) {
      const action = String(item?.action || "").trim();
      if (!ACTIONS[action]) continue;
      const rawId = Number(item?.id);
      const id = Number.isInteger(rawId) && rawId > 0 ? rawId : nextId;
      clean.push({ id, action });
      nextId = Math.max(nextId, id + 1);
    }
    d.commands = clean;
    d.nextId = Math.max(Number(d.nextId) || 1, nextId);
    if (!d.commands.some((c) => c.id === d.selected)) d.selected = null;
    if (d.undo !== null && typeof d.undo !== "object") d.undo = null;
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
            townDrafts: copy(p.townDrafts || {}),
            stateDrafts: copy(p.stateDrafts || {}),
            savedCountRule: p.savedCountRule ? copy(p.savedCountRule) : null
          }
        };
      }
      p.contentRevision = revision;
      p.phase = "guided";
      p.variant = 0;
      p.townDrafts = {};
      p.stateDrafts = {};
      p.savedCountRule = null;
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
    const challenge = p.phase === "challenge";
    const variantIdx = challenge ? ((Number(p.variant) % 3) + 3) % 3 : 0;

    const m = {
      ...base,
      lessonNo: LESSON_NO,
      contentRevision: revision,
      lessonMode: "v22-town-variable-count",
      title: s.title,
      grid: copy(s.grid),
      startOverride: copy(s.start),
      startDir: s.startDir,
      targetPositions: [],
      required: 0,
      energy: s.energy,
      limit: s.limit,
      terrain: copy(s.terrain),
      town: copy(s.town),
      guildAt: copy(s.guildAt),
      worldLabels: copy(s.worldLabels),
      worldProps: copy(s.props),
      townVariantTitle: s.variantTitle,
      townLessonMeta: {
        variantTitle: s.variantTitle,
        guildAt: copy(s.guildAt),
        bridges: copy(s.bridges),
        landmarks: copy(s.landmarks),
        expectedSold: s.expectedSold,
        demandedShopIds: s.demandedShopIds.slice(),
        emptyShopIds: s.emptyShopIds.slice(),
        startingBread: s.town.inventory.bread
      },
      allowed: [],
      solution: [],
      solutionFn: [],
      pythonStudio: null,
      routeChoices: [],
      functionEnabled: false,
      semanticConstraints: {
        capability: "variable-count-sell-bread",
        variable: "sold",
        updateRule: "successful-sale",
        guildAt: copy(s.guildAt),
        expectedSold: s.expectedSold,
        demandedShopIds: s.demandedShopIds.slice(),
        emptyShopIds: s.emptyShopIds.slice()
      },
      faultDescriptor: null,
      early: {
        v18: true,
        independent: challenge,
        repairing: false,
        requiresUpload: false,
        key: `${revision}-${p.phase}-${variantIdx}`,
        title: s.title,
        goal: s.goal,
        rule: '只有 sell("bread") 真正卖出（返回 True）时，sold 才加 1；空货架返回 False 时 sold 保持不变。',
        mainStarter: [],
        functionStarter: [],
        faulty: [],
        phaseLabels: ["构造卖面包计数", "集市迁移验证"],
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
    const limit = Number.isInteger(m?.limit) && m.limit > 0 ? m.limit : LIMIT;
    if (!preview && !commands.length) throw new Error("先点一条指令，加入程序。");
    if (!preview && commands.length > limit) throw new Error(`最多放 ${limit} 条指令。`);
    if (!preview && !validInitial(d.initialCount)) throw new Error("先到“计数工具”选择 sold 初值。");
    if (!preview && !d.updateOn) throw new Error("先到“计数工具”选择 sold 在卖出成功后还是每次尝试后更新。");
    if (!preview && !validDelta(d.delta)) throw new Error("先到“计数工具”选择 sold 每次增加多少。");

    const initial = validInitial(d.initialCount) ? d.initialCount : "?";
    const delta = validDelta(d.delta) ? d.delta : "?";
    const lines = [`sold = ${initial}`];
    const steps = [];

    for (const [index, command] of commands.entries()) {
      const startLine = lines.length + 1;
      if (command.action === "sell") {
        lines.push('bread_sold = sell("bread")');
        if (d.updateOn === "success") {
          lines.push("if bread_sold:", `    sold = sold + ${delta}`);
        } else if (d.updateOn === "always") {
          lines.push(`sold = sold + ${delta}`);
        } else {
          lines.push("# 还未选择更新时间");
        }
      } else {
        const lineMap = {
          move: "move()",
          left: "turn_left()",
          right: "turn_right()",
          report: "report(sold)"
        };
        if (!lineMap[command.action]) throw new Error(`第 ${index + 1} 条指令无效。`);
        lines.push(lineMap[command.action]);
      }
      const code = command.action === "sell" ? 'sell("bread")' : lines[startLine - 1];
      steps.push({
        id: `command-${command.id}`,
        commandId: command.id,
        index,
        kind: command.action,
        label: ACTIONS[command.action].label,
        code,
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
      const result = await runtime.compile(code);
      execution = {
        source: code,
        events: result.events,
        finalState: result.finalState,
        error: null
      };
    } catch (error) {
      execution = {
        source: code,
        events: error.partialEvents || [],
        finalState: error.partialState || {},
        error: root.CodeQuestPythonRuntime.friendlyErrorMessage(error)
      };
    }

    const initialLine = 1;
    execution.events = (execution.events || []).map((event) => {
      const step = description.steps.find((st) => event.line >= st.line && event.line <= st.endLine);
      return {
        ...event,
        programStep: step?.id || (event.line === initialLine ? "count-rule" : null),
        stepLabel: step?.label || "设置 sold 初值"
      };
    });

    return execution;
  }

  function compactTown(t) {
    if (!t || typeof t !== "object") return null;
    return {
      wallet: Number(t.wallet || 0),
      inventory: { bread: Number(t.inventory?.bread || 0) },
      shops: (t.shops || []).map((sh) => ({
        id: sh.id,
        at: sh.at ? { x: sh.at.x, y: sh.at.y } : null,
        stock: copy(sh.stock || {}),
        prices: copy(sh.prices || {}),
        softFail: Boolean(sh.softFail)
      })),
      sales: Array.isArray(t.sales) ? copy(t.sales) : [],
      lastFailure: t.lastFailure ? copy(t.lastFailure) : null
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
      variables: s.variables ? copy(s.variables) : {},
      reports: Array.isArray(s.reports) ? copy(s.reports) : [],
      ticks: s.ticks,
      town: compactTown(s.town)
    };
  }

  function programModel(d) {
    return {
      initialCount: d?.initialCount ?? null,
      updateOn: d?.updateOn ?? null,
      delta: d?.delta ?? null,
      commands: (d?.commands || []).map((c) => ({ id: c.id, action: c.action }))
    };
  }

  function assess(m, d, execution, assisted = false) {
    const rawEvents = execution?.events || [];
    const events = rawEvents.map((event) => ({ ...event, state: compactState(event.state) }));

    const missionShops = Array.isArray(m.town?.shops) ? m.town.shops : [];
    const demandedShopIds = missionShops
      .filter((sh) => Number(sh.stock?.bread || 0) > 0)
      .map((sh) => sh.id);
    const emptyShopIds = new Set(
      missionShops
        .filter((sh) => Number(sh.stock?.bread || 0) <= 0)
        .map((sh) => sh.id)
    );
    const expectedSold = missionShops.reduce(
      (sum, sh) => sum + Math.max(0, Number(sh.stock?.bread || 0)),
      0
    );

    const sellIndices = rawEvents
      .map((ev, index) => (ev.type === "town-sell" ? index : -1))
      .filter((index) => index >= 0);

    const salesTrace = sellIndices.map((evIdx, idx) => {
      const ev = rawEvents[evIdx];
      const nextStop = sellIndices[idx + 1] ?? rawEvents.length;
      const ok = Boolean(ev.town?.ok);
      const shopId = ev.town?.shopId || null;
      const reason = ev.town?.reason || (ok ? "sold" : "failed");
      const actualAfter = (ev.state?.town?.sales || []).filter((entry) => entry && entry.ok === true).length;
      const actualBefore = actualAfter - (ok ? 1 : 0);
      const soldBefore = ev.state?.variables?.sold;
      const soldUpdates = rawEvents
        .slice(evIdx + 1, nextStop)
        .filter((item) => item.type === "variable" && item.variable?.name === "sold")
        .map((item) => item.variable);
      const soldAfter = soldUpdates.length ? soldUpdates.at(-1).value : soldBefore;
      return {
        eventId: `${evIdx}`,
        tick: ev.tick ?? ev.state?.ticks ?? null,
        shopId,
        ok,
        reason,
        walletAfter: Number(ev.town?.wallet ?? ev.state?.town?.wallet ?? 0),
        soldBefore,
        soldUpdates,
        soldAfter,
        actualBefore,
        actualAfter
      };
    });

    const initialSoldEvent = rawEvents.find(
      (ev) => ev.type === "variable" && ev.variable?.name === "sold"
    );

    const finalTown = execution?.finalState?.town || null;
    const finalShops = Array.isArray(finalTown?.shops) ? finalTown.shops : [];
    const finalSales = Array.isArray(finalTown?.sales) ? finalTown.sales : [];
    const actualSold = finalSales.filter((entry) => entry && entry.ok === true).length;

    const remainingDemanded = demandedShopIds.filter((id) => {
      const match = finalShops.find((sh) => sh.id === id);
      return Number(match?.stock?.bread ?? 1) > 0;
    });
    const allDemandedSold = remainingDemanded.length === 0 && actualSold === expectedSold;

    const emptyStallTested = emptyShopIds.size === 0 || salesTrace.some(
      (entry) => !entry.ok && entry.reason === "no-demand" && emptyShopIds.has(entry.shopId)
    );

    const guildAt = m.guildAt || m.townLessonMeta?.guildAt || { x: 0, y: 0 };
    const finalAtGuild = Number(execution?.finalState?.x) === Number(guildAt.x)
      && Number(execution?.finalState?.y) === Number(guildAt.y);

    const reportEvents = rawEvents.filter((ev) => ev.type === "report");
    const lastReport = reportEvents.at(-1) || null;
    const reportedSold = lastReport ? lastReport.report : null;
    const reportedAtGuild = reportEvents.some(
      (ev) => Number(ev.state?.x) === Number(guildAt.x) && Number(ev.state?.y) === Number(guildAt.y)
    );
    const reportMatchesActual = Boolean(
      reportedAtGuild
      && lastReport
      && Number.isFinite(Number(reportedSold))
      && Number(reportedSold) === actualSold
      && actualSold === expectedSold
    );

    const correctTransitions = salesTrace.every((entry) => (
      entry.ok
        ? entry.soldUpdates.length === 1
          && entry.soldUpdates[0].previousValue === entry.actualBefore
          && entry.soldUpdates[0].value === entry.actualAfter
        : entry.soldUpdates.length === 0 && entry.soldAfter === entry.actualAfter
    ));

    const worldSuccess = Boolean(
      !execution?.error
      && allDemandedSold
      && finalAtGuild
      && reportMatchesActual
    );

    const conceptSuccess = Boolean(
      worldSuccess
      && initialSoldEvent?.variable?.value === 0
      && correctTransitions
      && emptyStallTested
      && Number(execution?.finalState?.variables?.sold) === actualSold
    );

    let failure = execution?.error || "";
    if (!failure && !allDemandedSold) {
      failure = `还有需要面包的摊位没有卖完（${remainingDemanded.join("、") || "请走近有需求的摊位"}），当前实际卖出 ${actualSold}/${expectedSold} 份。`;
    } else if (!failure && !emptyStallTested) {
      failure = `还需要到空货架摊位（${[...emptyShopIds].join("、")}）试一次 sell("bread")，验证没需求时 sold 不会增加。`;
    } else if (!failure && !finalAtGuild) {
      failure = "摊位已经走完，还要继续走到公会柜台 R 格上。";
    } else if (!failure && (reportEvents.length === 0 || !reportedAtGuild)) {
      failure = "到达公会柜台 R 后，还需要加上「报告账本 report(sold)」卡片提交计数。";
    } else if (!failure && !reportMatchesActual) {
      if (d.updateOn === "always") {
        failure = `账本对账失败：你提交的 sold = ${reportedSold}，但集市实际只卖出 ${actualSold} 份！因为选了「每次尝试后」，空货架失败那次也被算进去了。`;
      } else if (d.initialCount !== 0) {
        failure = `账本对账失败：你提交的 sold = ${reportedSold}，但集市实际卖出 ${actualSold} 份！请把「计数工具」里的 sold 初值改回 0。`;
      } else if (d.delta !== 1) {
        failure = `账本对账失败：你提交的 sold = ${reportedSold}，但集市实际卖出 ${actualSold} 份！每成功卖出一份面包，sold 应加 1。`;
      } else {
        failure = `账本对账失败：report(sold) 提交了 ${reportedSold}，但集市实际卖出 ${actualSold} 份。`;
      }
    } else if (!failure && !conceptSuccess) {
      failure = "虽然数字看似一致，但变量 sold 必须从 0 开始，并且每次仅在卖出成功后 +1。";
    }

    const finalSold = Object.prototype.hasOwnProperty.call(execution?.finalState?.variables || {}, "sold")
      ? execution.finalState.variables.sold
      : null;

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
      ruleVersion: E().canonical({
        initialCount: d.initialCount,
        updateOn: d.updateOn,
        delta: d.delta
      }),
      practiceOnly: false,
      targetOrderCorrect: true,
      predictionCorrect: true,
      town: {
        expectedSold,
        actualSold,
        finalSold,
        reportedSold,
        reportedAtGuild,
        emptyStallTested,
        allDemandedSold,
        wallet: Number(finalTown?.wallet ?? 0),
        breadRemaining: Number(finalTown?.inventory?.bread ?? 0),
        demandedShopIds,
        emptyShopIds: [...emptyShopIds],
        salesTrace
      }
    };
  }

  function record(p, attempt) {
    p.attempts = [...(p.attempts || []), copy(attempt)].slice(-12);
    if (attempt.worldSuccess) p.completed = true;
    if (attempt.success) {
      p.savedCountRule = {
        initialCount: attempt.programModel.initialCount,
        updateOn: attempt.programModel.updateOn,
        delta: attempt.programModel.delta
      };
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
      initialCount: d.initialCount,
      updateOn: d.updateOn,
      delta: d.delta,
      commands: copy(d.commands),
      selected: d.selected,
      nextId: d.nextId
    };
  }

  function edit(m, p, { action, field, value } = {}) {
    const d = draft(p);
    const limit = Number.isInteger(m?.limit) && m.limit > 0 ? m.limit : LIMIT;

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
        d.initialCount = validInitial(d.undo.initialCount) ? d.undo.initialCount : null;
        d.updateOn = normalizeUpdateOn(d.undo.updateOn);
        d.delta = validDelta(d.undo.delta) ? d.undo.delta : null;
        d.commands = copy(d.undo.commands || []);
        d.selected = null;
        d.nextId = Number(d.undo.nextId) || d.nextId;
        d.undo = null;
      } else if (d.commands.length) {
        d.commands.pop();
        d.selected = null;
      }
      return { reset: true, notice: "" };
    }
    if (action === "add" && ACTIONS[value]) {
      const index = d.commands.findIndex((c) => c.id === d.selected);
      if (index < 0 && d.commands.length >= limit) {
        return { reset: false, notice: `最多放 ${limit} 条指令。` };
      }
      remember(d);
      const command = { id: index >= 0 ? d.commands[index].id : d.nextId++, action: value };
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
    if (action === "clear") {
      remember(d);
      d.commands = [];
      d.selected = null;
      return { reset: true, notice: "" };
    }
    if (action === "update-on") {
      remember(d);
      d.updateOn = normalizeUpdateOn(value);
      return { reset: true, notice: "" };
    }
    if (field) {
      remember(d);
      if (field === "initialCount") {
        const n = value === "" || value === null || value === undefined ? null : Number(value);
        d.initialCount = validInitial(n) ? n : null;
      } else if (field === "delta") {
        const n = value === "" || value === null || value === undefined ? null : Number(value);
        d.delta = validDelta(n) ? n : null;
      } else if (field === "updateOn") {
        d.updateOn = normalizeUpdateOn(value);
      }
      return { reset: true, notice: "" };
    }
    return { reset: false, notice: "" };
  }

  function feedback(m, p, attempt) {
    if (!attempt) {
      return "先在「计数工具」设好 sold 初值、更新时机与增量，再编排卖面包与到 R 报告账本的路线。";
    }
    if (!attempt.success) return attempt.failure || "查看两个计数器是否对得上，再调整路线或计数规则。";
    if (p.mastered) {
      return "第 17 课已掌握！无论面包摊怎么变，sold 都只在真正卖出时 +1。";
    }
    if (m.early?.independent) {
      return attempt.assisted
        ? "本图已完成，但之前看过了强提示。点“换一个等价版本”独立完成即可掌握。"
        : "集市迁移完成！";
    }
    return attempt.assisted
      ? "引导集市已完成，请独立完成“下一步：集市迁移验证”以获得掌握认证。"
      : "面包账本对账成功！接着到新集市独立编排一次。";
  }

  function reference(m, p) {
    const s = resolveScenarioForMission(m);
    const d = draft(p);
    remember(d);
    let nextId = Math.max(1, Number(d.nextId) || 1);
    d.initialCount = 0;
    d.updateOn = "success";
    d.delta = 1;
    d.commands = (s.refCommands || []).map((action) => ({ id: nextId++, action }));
    d.nextId = nextId;
    d.selected = null;
    return d;
  }

  const adapter = {
    revision,
    LESSON_NO,
    LIMIT,
    ACTIONS,
    MAIN_ALLOWED,
    VALID_INITIAL_COUNTS,
    VALID_DELTAS,
    VALID_UPDATE_ON,
    scenario,
    mission,
    draft,
    program,
    source,
    compile,
    assess,
    record,
    reconcile,
    edit,
    feedback,
    reference,
    render: (m, p, context) => root.CodeQuestTownLesson17UI.render(m, p, context),
    builder: (m, p, context) => root.CodeQuestTownLesson17UI.builder(m, p, context)
  };

  root.CodeQuestTownLesson17 = adapter;
  root.CodeQuestStructuredLessons.registerVariant("2.2", LESSON_NO, adapter);
  root.CodeQuestStructuredLessons.supersede(LESSON_NO, adapter);
})(typeof globalThis !== "undefined" ? globalThis : window);
