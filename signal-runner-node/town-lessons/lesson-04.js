// 归属工单：10d · v2.2 第 4 课：修风车（首次偏离定位与最小修复）（课程适配器）
// PRD 第 5 节对应行：| 4 | 调试 | 修风车：给定程序在某一步开始走错，找出首次偏离并修好，风车转起来 | — | 原始失败 + 同图修复，修复改动位于首次偏离处 | 只改最后一步 |
(function (root) {
  "use strict";

  const LESSON_NO = 4;
  const revision = "2.2-04.2";
  const MAX_LIMIT = 64;
  const ALLOWED_ACTIONS = ["move", "left", "right", "collect"];

  const ACTIONS = {
    move: { label: "前进", code: "move()", kind: "move" },
    left: { label: "左转", code: "turn_left()", kind: "turn" },
    right: { label: "右转", code: "turn_right()", kind: "turn" },
    collect: { label: "拾取木材", code: "collect()", kind: "collect" }
  };

  const DIR_LABELS = { N: "北", E: "东", S: "南", W: "西" };

  const E = () => root.CodeQuestEvidence;
  const copy = (value) => E().clone(value);

  function normalizeAction(value) {
    const raw = String(value || "").trim();
    if (raw === "turn_left") return "left";
    if (raw === "turn_right") return "right";
    return ALLOWED_ACTIONS.includes(raw) ? raw : null;
  }

  function normalizePhaseVariant(phase, variant = 0) {
    const cleanPhase = phase === "challenge" ? "challenge" : "guided";
    const cleanVariant = cleanPhase === "challenge" ? (((Number(variant) || 0) % 3) + 3) % 3 : 0;
    return { phase: cleanPhase, variant: cleanVariant };
  }

  function makeHeights(entries) {
    const out = {};
    for (const [x, y, h] of entries) {
      out[`${x},${y}`] = h;
    }
    return out;
  }

  function makeSceneProps({
    houseAt,
    houseFacing,
    bakeryAt,
    bakeryFacing,
    stallsAt,
    windmillAt,
    windmillFacing,
    target,
    bridgesAt,
    canalsAt,
    plotsAt,
    cratesAt,
    pinesAt
  }) {
    const props = [
      { kind: "house", at: { x: houseAt.x, y: houseAt.y }, facing: houseFacing || "E" },
      {
        kind: "windmill",
        at: { x: windmillAt.x, y: windmillAt.y },
        facing: windmillFacing || "S",
        spinOnComplete: true,
        goalPad: { x: target.x, y: target.y },
        requiredCollected: 1
      }
    ];
    if (bakeryAt) {
      props.push({ kind: "bakery", at: { x: bakeryAt.x, y: bakeryAt.y }, facing: bakeryFacing || "S" });
    }
    for (const st of stallsAt || []) {
      props.push({ kind: "stall", at: { x: st.x, y: st.y }, facing: st.facing || "S" });
    }
    for (const br of bridgesAt || []) {
      props.push({ kind: "plank-bridge", at: { x: br.x, y: br.y }, axis: br.axis || "x" });
    }
    for (const cn of canalsAt || []) {
      props.push({ kind: "canal", at: { x: cn.x, y: cn.y }, flowing: true, flowDir: cn.flowDir || "S" });
    }
    for (const pl of plotsAt || []) {
      props.push({
        kind: "farm-plot",
        at: { x: pl.x, y: pl.y },
        goalPad: { x: target.x, y: target.y },
        requiredCollected: 1,
        requireArrival: true
      });
    }
    for (const pt of cratesAt || []) {
      props.push({ kind: "crates", at: { x: pt.x, y: pt.y } });
    }
    for (const pt of pinesAt || []) {
      props.push({ kind: "pines", at: { x: pt.x, y: pt.y } });
    }
    return props;
  }

  function buildScenarioChallenge0() {
    // 迁移变体 0：10×7 全岛北溪高台，起点 (3,5) 朝北 N，跨南北木桥 (3,4) + 两级石阶 (3,3)->(4,3) 与 (5,2)->(5,1)，第 6 步转向出错拐进东侧烘焙后院
    const grid = [
      "_gggggggg_",
      "gggBssgggg",
      "gggggsgggg",
      "gggsssgggg",
      "~~~s~sgggg",
      "gggS~sssgg",
      "_ggg~gggg_"
    ];
    const start = { x: 3, y: 5 };
    const target = { x: 3, y: 1 };
    const houseAt = { x: 2, y: 5 };
    const stallsAt = [{ x: 6, y: 4, facing: "S" }];
    const bakeryAt = { x: 8, y: 4 };
    const windmillAt = { x: 3, y: 0 };
    const bridgesAt = [{ x: 3, y: 4, axis: "z" }];
    const canalsAt = [
      { x: 2, y: 1, flowDir: "S" },
      { x: 2, y: 2, flowDir: "S" }
    ];
    const plotsAt = [{ x: 1, y: 1 }, { x: 1, y: 2 }];
    const cratesAt = [{ x: 1, y: 5 }, { x: 8, y: 5 }];
    const pinesAt = [{ x: 1, y: 3 }, { x: 7, y: 1 }, { x: 8, y: 2 }, { x: 2, y: 6 }];
    const detourLandmark = { at: { x: 7, y: 5 }, text: "烘焙后院" };
    const heights = makeHeights([
      // 南岸工具坊绿地台（h=1）
      [0, 5, 1], [1, 5, 1], [2, 5, 1], [1, 6, 1], [2, 6, 1], [3, 6, 1],
      // 西侧临溪草坡（h=1）
      [0, 3, 1], [1, 3, 1], [2, 3, 1],
      // 北岸高台风车、灌渠与花田（h=2，与 h=1 目标坡及 h=0 南坡隔离）
      [1, 0, 2], [2, 0, 2], [3, 0, 2],
      [0, 1, 2], [1, 1, 2], [2, 1, 2],
      [0, 2, 2], [1, 2, 2], [2, 2, 2],
      // 东北过渡草坡（h=1）
      [4, 0, 1], [5, 0, 1], [7, 1, 1], [8, 1, 1], [8, 2, 1],
      // 东侧货摊与烘焙屋台地（h=2）
      [6, 4, 2], [7, 4, 2], [8, 4, 2], [8, 5, 2],
      // 可通行村道与风车登台坡（h=1 / h=2）
      [3, 1, 1], [4, 1, 2], [5, 1, 2],
      [5, 2, 1],
      [4, 3, 1], [5, 3, 1],
      [5, 4, 1],
      [5, 5, 1], [6, 5, 1], [7, 5, 1]
    ]);
    const stairs = [
      { from: { x: 3, y: 3 }, to: { x: 4, y: 3 } },
      { from: { x: 5, y: 2 }, to: { x: 5, y: 1 } },
      { from: { x: 4, y: 1 }, to: { x: 3, y: 1 } }
    ];
    const correct = [
      "move", "move", "right", "move", "move", "left",
      "move", "move", "left", "move", "move", "collect"
    ];
    const faultStep = 6;
    const faulty = correct.slice();
    faulty[faultStep - 1] = "right";
    return {
      title: "北溪高台修风车",
      goal: "这次 Nova 从南岸工具坊朝北过木桥出发。先运行原始故障程序看清它从哪一步拐进了东侧烘焙后院，再定位首次偏离并只修那一步。",
      grid,
      start,
      startDir: "N",
      target,
      houseAt,
      bakeryAt,
      stallsAt,
      windmillAt,
      bridgesAt,
      canalsAt,
      plotsAt,
      cratesAt,
      pinesAt,
      detourLandmark,
      energy: 30,
      limit: correct.length + 2,
      terrain: {
        version: "1.8",
        heights,
        stairs,
        portals: [],
        switches: [],
        gates: []
      },
      props: makeSceneProps({
        houseAt,
        houseFacing: "E",
        bakeryAt,
        bakeryFacing: "S",
        stallsAt,
        windmillAt,
        windmillFacing: "S",
        target,
        bridgesAt,
        canalsAt,
        plotsAt,
        cratesAt,
        pinesAt
      }),
      correct,
      faulty,
      faultStep,
      faultKind: "北行高台岔路口把左转写成了右转，拐进了烘焙后院",
      hints: [
        "不要一上来就改指令，先点「运行」看完完整轨迹，留意 Nova 过桥上台阶到高台后在哪一步拐向了南侧烘焙后院。",
        "Nova 初始朝北过木桥并上台阶来到 (5, 3) 面向东；后面在烘焙后院踩空只是结果，第一次转向错才是根因。",
        "局部提示：第 6 步把 turn_right() 改成 turn_left()；先在排查区选 6，再选中第 6 条替换成「左转」。"
      ]
    };
  }

  function buildScenarioChallenge1() {
    // 迁移变体 1：10×7 全岛南风车坡，起点 (8,2) 朝西 W，跨东西木桥 (7,2) + 三段石阶 (6,2)->(6,3), (5,4)->(5,5), (6,5)->(7,5)，第 7 步转向出错拐进北坡烘焙巷
    const grid = [
      "_gggggg~g_",
      "gggssss~gg",
      "gggggsssSg",
      "gggggss~~~",
      "gggggsssgg",
      "gggggssBgg",
      "_gggggggg_"
    ];
    const start = { x: 8, y: 2 };
    const target = { x: 7, y: 5 };
    const houseAt = { x: 8, y: 1 };
    const bakeryAt = { x: 3, y: 0 };
    const stallsAt = [{ x: 4, y: 0, facing: "S" }];
    const windmillAt = { x: 7, y: 4 };
    const bridgesAt = [{ x: 7, y: 2, axis: "x" }];
    const canalsAt = [
      { x: 8, y: 4, flowDir: "S" },
      { x: 8, y: 5, flowDir: "S" }
    ];
    const plotsAt = [{ x: 5, y: 6 }, { x: 6, y: 6 }];
    const cratesAt = [{ x: 8, y: 0 }, { x: 2, y: 1 }];
    const pinesAt = [{ x: 9, y: 2 }, { x: 6, y: 1 }, { x: 1, y: 4 }, { x: 2, y: 5 }];
    const detourLandmark = { at: { x: 3, y: 1 }, text: "北坡烘焙巷" };
    const heights = makeHeights([
      // 东岸工具坊台地（h=1）
      [8, 0, 1], [8, 1, 1], [9, 1, 1], [9, 2, 1],
      // 西南草坡与林地（h=1）
      [1, 4, 1], [2, 4, 1], [1, 5, 1], [2, 5, 1],
      // 北坡烘焙屋与货摊高台（h=2）
      [3, 0, 2], [4, 0, 2], [5, 0, 2], [2, 1, 2],
      // 溪西过渡草坡（h=2，与 h=1 村道隔开）
      [6, 0, 2], [6, 1, 2],
      // 南岸风车与灌渠高台（h=2，与 h=1 目标格及 h=0 花田隔离）
      [7, 4, 2], [8, 4, 2], [8, 5, 2], [9, 4, 1], [9, 5, 1],
      // 可通行村道与风车登台坡（h=1 / h=2）
      [6, 3, 1], [5, 3, 1],
      [5, 2, 1], [5, 1, 1], [4, 1, 1], [3, 1, 1],
      [5, 4, 1], [5, 5, 2], [6, 5, 2],
      [7, 5, 1]
    ]);
    const stairs = [
      { from: { x: 6, y: 2 }, to: { x: 6, y: 3 } },
      { from: { x: 5, y: 4 }, to: { x: 5, y: 5 } },
      { from: { x: 6, y: 5 }, to: { x: 7, y: 5 } }
    ];
    const correct = [
      "move", "move", "left", "move", "right", "move",
      "left", "move", "move", "left", "move", "move", "collect"
    ];
    const faultStep = 7;
    const faulty = correct.slice();
    faulty[faultStep - 1] = "right";
    return {
      title: "南坡风车台修齿轮",
      goal: "Nova 从东岸工具坊朝西跨过木桥。先运行原始故障程序看清它从哪一步拐进了北坡烘焙巷，再定位首次偏离并只修那一步。",
      grid,
      start,
      startDir: "W",
      target,
      houseAt,
      bakeryAt,
      stallsAt,
      windmillAt,
      bridgesAt,
      canalsAt,
      plotsAt,
      cratesAt,
      pinesAt,
      detourLandmark,
      energy: 32,
      limit: correct.length + 2,
      terrain: {
        version: "1.8",
        heights,
        stairs,
        portals: [],
        switches: [],
        gates: []
      },
      props: makeSceneProps({
        houseAt,
        houseFacing: "S",
        bakeryAt,
        bakeryFacing: "S",
        stallsAt,
        windmillAt,
        windmillFacing: "S",
        target,
        bridgesAt,
        canalsAt,
        plotsAt,
        cratesAt,
        pinesAt
      }),
      correct,
      faulty,
      faultStep,
      faultKind: "西坡平台岔口把左转写成了右转，拐进了北坡烘焙巷",
      hints: [
        "先运行一遍故障程序，观察 Nova 过桥上石阶到达平台后，在哪一步拐进了北侧的烘焙巷。",
        "从第 1 步起核对 Nova 的朝向：到达 (5, 3) 面向西时，下一步本该左转朝南下坡去风车花田，而不是右转朝北。",
        "局部提示：第 7 步把 turn_right() 改成 turn_left()；先在排查区选 7，再仅替换第 7 条指令。"
      ]
    };
  }

  function buildScenarioChallenge2() {
    // 迁移变体 2：10×8 全岛南溪折返谷，起点 (2,1) 朝南 S，跨南北木桥 (2,2) + 三段石阶 (2,3)->(3,3), (4,4)->(5,4), (6,4)->(6,3)，第 8 步转向出错拐进南院面包巷
    const grid = [
      "_ggg~gggg_",
      "ggSg~ggggg",
      "~~s~~gBggg",
      "ggsssgsggg",
      "ggsssssggg",
      "ggsggggggg",
      "ggsggggggg",
      "_gggggggg_"
    ];
    const start = { x: 2, y: 1 };
    const target = { x: 6, y: 2 };
    const houseAt = { x: 1, y: 1 };
    const bakeryAt = { x: 1, y: 5 };
    const stallsAt = [{ x: 3, y: 5, facing: "W" }];
    const windmillAt = { x: 6, y: 1 };
    const bridgesAt = [{ x: 2, y: 2, axis: "z" }];
    const canalsAt = [
      { x: 7, y: 1, flowDir: "S" },
      { x: 7, y: 2, flowDir: "S" }
    ];
    const plotsAt = [{ x: 8, y: 1 }, { x: 8, y: 2 }];
    const cratesAt = [{ x: 1, y: 0 }, { x: 1, y: 6 }, { x: 3, y: 6 }];
    const pinesAt = [{ x: 0, y: 1 }, { x: 8, y: 0 }, { x: 8, y: 4 }, { x: 8, y: 5 }];
    const detourLandmark = { at: { x: 2, y: 6 }, text: "南院面包巷" };
    const heights = makeHeights([
      // 西北工具坊高台（h=1）
      [1, 0, 1], [2, 0, 1], [3, 0, 1],
      [0, 1, 1], [1, 1, 1], [3, 1, 1],
      // 中西临溪草坡（h=1）
      [0, 3, 1], [1, 3, 1],
      // 西南烘焙屋与货摊木箱巷（h=2）
      [0, 4, 2], [1, 4, 2],
      [0, 5, 2], [1, 5, 2], [3, 5, 2],
      [0, 6, 2], [1, 6, 2], [3, 6, 2],
      // 东北风车、灌渠与花田高台（h=2，与 h=1 目标格及 h=0 河谷隔离）
      [5, 0, 2], [6, 0, 2], [7, 0, 2], [8, 0, 2],
      [5, 1, 2], [6, 1, 2], [7, 1, 2], [8, 1, 2], [9, 1, 2],
      [5, 2, 2], [7, 2, 2], [8, 2, 2], [9, 2, 2],
      // 东南林地高丘（h=1，与谷地隔开）
      [8, 4, 1], [9, 4, 1], [8, 5, 1], [9, 5, 1],
      // 可通行村道与折返坡（h=1 / h=0）
      [3, 3, 1], [4, 3, 1],
      [2, 4, 1], [3, 4, 1], [4, 4, 1],
      [2, 5, 1], [2, 6, 1],
      [6, 3, 1], [6, 2, 1]
    ]);
    const stairs = [
      { from: { x: 2, y: 3 }, to: { x: 3, y: 3 } },
      { from: { x: 4, y: 4 }, to: { x: 5, y: 4 } },
      { from: { x: 6, y: 4 }, to: { x: 6, y: 3 } }
    ];
    const correct = [
      "move", "move", "left", "move", "move", "right", "move",
      "left", "move", "move", "left", "move", "move", "collect"
    ];
    const faultStep = 8;
    const faulty = correct.slice();
    faulty[faultStep - 1] = "right";
    return {
      title: "南溪风车台折返道",
      goal: "这一次山谷更宽、起伏更多。先完整运行故障程序找出 Nova 拐进南院面包巷的首次偏离步骤，再只改那一步拿回木材齿轮。",
      grid,
      start,
      startDir: "S",
      target,
      houseAt,
      bakeryAt,
      stallsAt,
      windmillAt,
      bridgesAt,
      canalsAt,
      plotsAt,
      cratesAt,
      pinesAt,
      detourLandmark,
      energy: 34,
      limit: correct.length + 2,
      terrain: {
        version: "1.8",
        heights,
        stairs,
        portals: [],
        switches: [],
        gates: []
      },
      props: makeSceneProps({
        houseAt,
        houseFacing: "E",
        bakeryAt,
        bakeryFacing: "E",
        stallsAt,
        windmillAt,
        windmillFacing: "S",
        target,
        bridgesAt,
        canalsAt,
        plotsAt,
        cratesAt,
        pinesAt
      }),
      correct,
      faulty,
      faultStep,
      faultKind: "南向岔口把左转写成了右转，拐进了南院面包巷",
      hints: [
        "先运行原始故障程序，观察 Nova 过木桥、上石阶穿过村口后，是在哪一步拐向西南面包巷的。",
        "到达 (4, 4) 时 Nova 面向南；要继续往东走下河谷台阶再北上风车台，此时应该左转而不是右转。",
        "局部提示：第 8 步把 turn_right() 改成 turn_left()；先在排查区选 8，再替换第 8 条指令。"
      ]
    };
  }

  function buildScenarioGuided() {
    // 引导阶段（guided）：10×7 全岛风车山谷，起点 (1,3) 朝东 E，跨东西木桥 (2,3) + 石阶 (4,3)->(5,3)，第 5 步转向出错拐进溪岸木箱院
    const grid = [
      "_g~gggggg_",
      "gg~ggssBgg",
      "gg~ggsgggg",
      "gSssssgggg",
      "gg~ggsgggg",
      "gg~sssgggg",
      "_g~gggggg_"
    ];
    const start = { x: 1, y: 3 };
    const target = { x: 7, y: 1 };
    const houseAt = { x: 1, y: 2 };
    const bakeryAt = { x: 1, y: 4 };
    const stallsAt = [{ x: 4, y: 4, facing: "S" }];
    const windmillAt = { x: 7, y: 0 };
    const bridgesAt = [{ x: 2, y: 3, axis: "x" }];
    const canalsAt = [
      { x: 8, y: 1, flowDir: "S" },
      { x: 8, y: 2, flowDir: "S" }
    ];
    const plotsAt = [{ x: 6, y: 2 }, { x: 7, y: 2 }];
    const cratesAt = [{ x: 0, y: 3 }, { x: 3, y: 4 }, { x: 9, y: 4 }];
    const pinesAt = [{ x: 0, y: 1 }, { x: 4, y: 1 }, { x: 8, y: 4 }, { x: 7, y: 5 }];
    const detourLandmark = { at: { x: 3, y: 5 }, text: "溪岸木箱院" };
    const heights = makeHeights([
      // 西岸工具坊与烘焙屋台地（h=1）
      [1, 0, 1], [0, 1, 1], [1, 1, 1], [0, 2, 1], [1, 2, 1],
      [0, 3, 1], [0, 4, 1], [1, 4, 1], [0, 5, 1], [1, 5, 1], [1, 6, 1],
      // 溪东中层草坡（h=1）
      [3, 0, 1], [4, 0, 1], [3, 1, 1], [3, 2, 1],
      // 东南角森林丘陵（h=1，与中层岔路隔离）
      [8, 4, 1], [9, 4, 1], [7, 5, 1], [8, 5, 1], [9, 5, 1],
      // 东北风车、灌渠与南侧货摊木箱高台（h=2）；花田在 (6,2),(7,2) h=0，确保木材齿轮无遮挡
      [5, 0, 2], [6, 0, 2], [7, 0, 2], [8, 0, 2],
      [4, 1, 2], [8, 1, 2],
      [4, 2, 2], [8, 2, 2],
      [3, 4, 2], [4, 4, 2],
      // 可通行村道与岔路（h=1）
      [5, 1, 1], [6, 1, 1], [7, 1, 1],
      [5, 2, 1],
      [5, 3, 1],
      [5, 4, 1],
      [3, 5, 1], [4, 5, 1], [5, 5, 1]
    ]);
    const stairs = [
      { from: { x: 4, y: 3 }, to: { x: 5, y: 3 } }
    ];
    const correct = [
      "move", "move", "move", "move", "left",
      "move", "move", "right", "move", "move", "collect"
    ];
    const faultStep = 5;
    const faulty = correct.slice();
    faulty[faultStep - 1] = "right";
    return {
      title: "修风车 · 找出首次偏离",
      goal: "风车山谷卡住了！先运行工具坊里的原始故障程序，看看 Nova 跨过木桥上台阶后在哪一步转反拐进了溪岸木箱院，再只改那一步拿回木材齿轮让风车欢转、花田盛开。",
      grid,
      start,
      startDir: "E",
      target,
      houseAt,
      bakeryAt,
      stallsAt,
      windmillAt,
      bridgesAt,
      canalsAt,
      plotsAt,
      cratesAt,
      pinesAt,
      detourLandmark,
      energy: 28,
      limit: correct.length + 2,
      terrain: {
        version: "1.8",
        heights,
        stairs,
        portals: [],
        switches: [],
        gates: []
      },
      props: makeSceneProps({
        houseAt,
        houseFacing: "S",
        bakeryAt,
        bakeryFacing: "N",
        stallsAt,
        windmillAt,
        windmillFacing: "S",
        target,
        bridgesAt,
        canalsAt,
        plotsAt,
        cratesAt,
        pinesAt
      }),
      correct,
      faulty,
      faultStep,
      faultKind: "过桥上石阶后的岔路口把左转写成了右转，拐进了溪岸木箱院",
      hints: [
        "别直接改代码，先点「运行」看 Nova 过木桥上台阶后，在第几步转向拐进了南面的溪岸木箱院。",
        "最后在木箱院踩空拾取木材只是结果；从第 1 步开始核对，上石阶走到 (5, 3) 面向东时，下一步本该往北拐去风车坡。",
        "局部提示：第 5 步把 turn_right() 改成 turn_left()；先在步骤排查区选 5，再替换第 5 条指令。"
      ]
    };
  }

  function scenario(phase, variant = 0) {
    const norm = normalizePhaseVariant(phase, variant);
    if (norm.phase === "challenge") {
      if (norm.variant === 0) return buildScenarioChallenge0();
      if (norm.variant === 1) return buildScenarioChallenge1();
      return buildScenarioChallenge2();
    }
    return buildScenarioGuided();
  }

  function programModel(d) {
    return {
      commands: (d?.commands || []).map((c) => normalizeAction(c?.action)).filter(Boolean),
      diagnosis: Number.isInteger(d?.diagnosis) ? d.diagnosis : null
    };
  }

  function draft(p) {
    const norm = normalizePhaseVariant(p?.phase, p?.variant);
    const taskKey = `${norm.phase}-${norm.variant}`;
    if (p && typeof p === "object") {
      p.townDrafts ||= {};
    }
    const store = p && typeof p === "object" ? p.townDrafts : {};
    const s = scenario(norm.phase, norm.variant);
    if (!store[taskKey] || typeof store[taskKey] !== "object") {
      store[taskKey] = {
        commands: s.faulty.map((action, index) => ({ id: index + 1, action })),
        selected: null,
        undo: null,
        nextId: s.faulty.length + 1,
        diagnosis: null
      };
    }
    const d = store[taskKey];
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
    const rawDiag = d.diagnosis === "" || d.diagnosis === null || d.diagnosis === undefined
      ? NaN
      : Number(d.diagnosis);
    d.diagnosis = Number.isInteger(rawDiag) && rawDiag >= 1 && rawDiag <= MAX_LIMIT ? rawDiag : null;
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
            navigationDrafts: copy(p.navigationDrafts || {}),
            debugRuns: copy(p.debugRuns || {}),
            debugObservation: p.debugObservation ? copy(p.debugObservation) : null
          }
        };
      }
      p.contentRevision = revision;
      p.phase = "guided";
      p.variant = 0;
      p.townDrafts = {};
      p.debugRuns = {};
      p.debugObservation = null;
      p.completed = false;
      p.mastered = false;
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

    const norm = normalizePhaseVariant(p.phase, p.variant);
    const s = scenario(norm.phase, norm.variant);
    const independent = norm.phase === "challenge";
    const override = options?.limitOverride ?? base?.limitOverride;
    const limit = Number.isInteger(override) && override > 0 ? override : s.limit;
    const challengeKey = `${revision}-${norm.phase}-${norm.variant}`;
    const debugObserved = Boolean(p.debugRuns?.[challengeKey]);

    const m = {
      ...base,
      lessonNo: LESSON_NO,
      contentRevision: revision,
      lessonMode: "v22-town-debug",
      grid: s.grid,
      startOverride: copy(s.start),
      startDir: s.startDir,
      targetPositions: [copy(s.target)],
      required: 1,
      energy: s.energy,
      terrain: copy(s.terrain),
      town: {
        version: "2.2",
        collectibleKind: "wood"
      },
      worldProps: copy(s.props),
      worldLabels: [
        { at: copy(s.start), text: `工具坊 · 朝${DIR_LABELS[s.startDir]}` },
        { at: copy(s.target), text: "木材齿轮" },
        { at: copy(s.windmillAt), text: "风车台" },
        ...(s.detourLandmark ? [{ at: copy(s.detourLandmark.at), text: s.detourLandmark.text }] : [])
      ],
      allowed: [],
      limit,
      solution: [],
      solutionFn: [],
      routeChoices: [],
      pythonStudio: null,
      functionEnabled: false,
      semanticConstraints: {
        capability: "first-divergence",
        collectibleKind: "wood",
        faultStep: s.faultStep,
        faultKind: s.faultKind,
        limit
      },
      faultDescriptor: {
        step: s.faultStep,
        kind: s.faultKind
      },
      townLessonMeta: {
        title: s.title,
        start: copy(s.start),
        startDir: s.startDir,
        target: copy(s.target),
        houseAt: copy(s.houseAt),
        bakeryAt: s.bakeryAt ? copy(s.bakeryAt) : null,
        stallsAt: copy(s.stallsAt || []),
        windmillAt: copy(s.windmillAt),
        bridgesAt: copy(s.bridgesAt || []),
        canalsAt: copy(s.canalsAt || []),
        plotsAt: copy(s.plotsAt || []),
        cratesAt: copy(s.cratesAt || []),
        pinesAt: copy(s.pinesAt || []),
        detourLandmark: s.detourLandmark ? copy(s.detourLandmark) : null,
        faultStep: s.faultStep,
        faultKind: s.faultKind,
        faulty: s.faulty.slice(),
        correct: s.correct.slice()
      },
      debugObserved,
      early: {
        v18: true,
        independent,
        repairing: true,
        requiresUpload: false,
        key: challengeKey,
        title: s.title,
        goal: s.goal,
        rule: "最终报错只是现象；先运行原始故障程序，再从第 1 步起对照找出第一次走偏的步骤并做最小修复。",
        mainStarter: [],
        functionStarter: [],
        faulty: s.faulty.slice(),
        phaseLabels: ["定位并修复首次偏离", "故障位置迁移"],
        targets: [{ ...copy(s.target), label: "木材齿轮" }],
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
    p.mastered = E().stateGate(p, revision).mastered;
    return m;
  }

  function program(m, d, preview = false) {
    const commands = Array.isArray(d?.commands) ? d.commands : [];
    const limit = Number.isInteger(m?.limit) && m.limit > 0 ? m.limit : MAX_LIMIT;
    if (!preview && !commands.length) {
      throw new Error("先从左侧点一张指令卡，加入程序。");
    }
    if (!preview && commands.length > limit) {
      throw new Error(`最多放 ${limit} 条指令。`);
    }

    const sequence = commands.map((c) => normalizeAction(c?.action));
    const faultySeq = m?.townLessonMeta?.faulty || m?.early?.faulty || [];
    const modifiedFromFaulty = sequence.join(",") !== faultySeq.join(",");
    if (!preview && modifiedFromFaulty && !Number.isInteger(d?.diagnosis)) {
      if (m?.debugObserved === false) {
        throw new Error("还没运行原始故障程序！请先点「恢复故障起点」运行一次，再选出第一次偏离步骤编号并修改那一步。");
      }
      throw new Error("请先选出第一次偏离步骤编号，再修改那一步。");
    }

    const lines = [];
    const steps = [];
    commands.forEach((command, index) => {
      const action = normalizeAction(command?.action);
      const info = ACTIONS[action];
      if (!info) {
        throw new Error(`第 ${index + 1} 条指令无法识别。`);
      }
      lines.push(info.code);
      steps.push({
        id: `command-${command.id}`,
        commandId: command.id,
        index,
        kind: action,
        label: info.label,
        code: info.code,
        line: index + 1,
        endLine: index + 1
      });
    });

    return { source: lines.join("\n"), steps };
  }

  function source(m, d, preview = false) {
    return program(m, d, preview).source;
  }

  async function compile(m, d, Sk = root.Sk) {
    const desc = program(m, d, false);
    const runtime = root.CodeQuestPythonRuntime.create({
      Sk,
      initialEnergy: m.energy,
      apiCallLimit: 100,
      allowedFunctions: new Set(["move", "turn_left", "turn_right", "collect"]),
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
      const step = desc.steps.find((s) => event.line >= s.line && event.line <= s.endLine);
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
      collectedKeys: Array.isArray(s.collectedKeys) ? s.collectedKeys.slice() : [],
      ticks: s.ticks,
      gates: s.gates ? { ...s.gates } : {}
    };
  }

  function isMinimalSingleStepFix(sequence, faultySeq, correctSeq, faultStep) {
    if (!Array.isArray(sequence) || !Array.isArray(faultySeq) || !Array.isArray(correctSeq)) {
      return false;
    }
    if (sequence.length !== faultySeq.length || sequence.length !== correctSeq.length) {
      return false;
    }
    if (sequence.join(",") !== correctSeq.join(",")) {
      return false;
    }
    const diffs = [];
    for (let i = 0; i < faultySeq.length; i += 1) {
      if (sequence[i] !== faultySeq[i]) diffs.push(i + 1);
    }
    return diffs.length === 1 && diffs[0] === faultStep;
  }

  function assess(m, d, execution, assisted = false) {
    const rawEvents = execution?.events || [];
    const events = rawEvents.map((event) => ({ ...event, state: compactState(event.state) }));
    const final = execution?.finalState || {};
    const target = m.townLessonMeta?.target || m.targetPositions?.[0];
    const collectedCount = Array.isArray(final.collectedKeys) ? final.collectedKeys.length : 0;
    const collected = collectedCount >= Number(m.required || 1);
    const atTarget = Boolean(target && Number(final.x) === Number(target.x) && Number(final.y) === Number(target.y));
    const worldSuccess = Boolean(!execution?.error && collected && atTarget);

    const sequence = (d?.commands || []).map((c) => normalizeAction(c?.action));
    const meta = m.townLessonMeta || {};
    const faultySeq = meta.faulty || m.early?.faulty || [];
    const correctSeq = meta.correct || [];
    const faultStep = Number(meta.faultStep || m.faultDescriptor?.step || 0);
    const observed = Boolean(m.debugObserved);
    const isFaulty = sequence.length === faultySeq.length && sequence.join(",") === faultySeq.join(",");
    const diagnosis = Number.isInteger(d?.diagnosis) ? d.diagnosis : null;
    const diagnosisCorrect = diagnosis === faultStep;
    const fixed = isMinimalSingleStepFix(sequence, faultySeq, correctSeq, faultStep);
    const conceptSuccess = Boolean(worldSuccess && observed && diagnosisCorrect && fixed);

    let failure = execution?.error || "";
    if (!failure && !collected) {
      failure = "程序结束时还没有拾取风车木材齿轮，请走到木材齿轮格再执行 collect()。";
    } else if (!failure && !atTarget) {
      failure = "已经执行了指令，但 Nova 最后没有停在风车木材齿轮所在的目标格。";
    } else if (!failure && !observed) {
      failure = "请先运行原始故障程序，观察 Nova 第一次从哪一步走偏。";
    } else if (!failure && !diagnosisCorrect) {
      failure = diagnosis
        ? `你选的第 ${diagnosis} 步不是 Nova 第一次走偏的位置，请从第 1 步起重新对照。`
        : "请先选出 Nova 第一次偏离的步骤编号。";
    } else if (!failure && !fixed) {
      failure = `已经定位到第 ${faultStep} 步的偏离，请仅对第 ${faultStep} 步做最小局部修复，不要推倒重改路线。`;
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
      worldSuccess,
      success: Boolean(worldSuccess && conceptSuccess),
      failure,
      faultStep,
      diagnosis,
      diagnosisCorrect,
      isFaulty,
      observed,
      fixed,
      collectedCount,
      atTarget,
      source: execution?.source || "",
      events: copy(events),
      program: [],
      routeProgram: [],
      path: [],
      trace: [],
      programModel: model,
      programVersion: E().canonical(model),
      ruleVersion: E().canonical({ capability: "first-divergence", collectibleKind: "wood" }),
      practiceOnly: false,
      targetOrderCorrect: true,
      predictionCorrect: true
    };
  }

  function record(p, attempt) {
    p.attempts = [...(p.attempts || []), copy(attempt)].slice(-12);
    if (attempt.isFaulty && !attempt.worldSuccess) {
      p.debugRuns = { ...p.debugRuns, [attempt.challengeKey]: true };
      p.debugObservation = copy(attempt);
    }
    if (attempt.worldSuccess) p.completed = true;
    if (attempt.success) {
      if (attempt.phase === "guided") {
        p.guidedComplete = true;
        p.guidedEvidence = copy(attempt);
      }
      if (p.debugObservation?.challengeKey === attempt.challengeKey && !attempt.assisted) {
        p.repairEvidence = {
          before: copy(p.debugObservation),
          after: copy(attempt),
          step: attempt.diagnosis
        };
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
      nextId: d.nextId,
      diagnosis: d.diagnosis ?? null
    };
  }

  function edit(m, p, { action, field, value, limitOverride } = {}) {
    const d = draft(p);
    const limit = Number.isInteger(limitOverride) && limitOverride > 0
      ? limitOverride
      : (Number.isInteger(m?.limit) && m.limit > 0 ? m.limit : MAX_LIMIT);

    if (action === "select") {
      const targetId = Number(value);
      d.selected = d.selected === targetId ? null : targetId;
      return { reset: false, notice: "" };
    }
    if (action === "append-end") {
      d.selected = null;
      return { reset: false, notice: "" };
    }
    if (action === "diagnosis" || field === "diagnosis") {
      if (m && m.debugObserved === false) {
        return { reset: false, notice: "请先点击「运行」跑一遍原始故障程序，观察后再选出首次偏离步骤。" };
      }
      const stepNo = Number(value);
      const totalSteps = (m?.townLessonMeta?.faulty || scenario(p.phase, p.variant).faulty).length;
      if (Number.isInteger(stepNo) && stepNo >= 1 && stepNo <= totalSteps) {
        d.diagnosis = stepNo;
        return { reset: false, notice: `已标记第 ${stepNo} 步为首次偏离步骤。` };
      }
      return { reset: false, notice: "" };
    }
    if (action === "faulty") {
      remember(d);
      const s = m?.townLessonMeta || scenario(p.phase, p.variant);
      const faulty = (s.faulty || []).slice();
      d.commands = faulty.map((act, index) => ({ id: index + 1, action: act }));
      d.nextId = d.commands.length + 1;
      d.selected = null;
      d.diagnosis = null;
      return {
        reset: true,
        notice: "已恢复原始故障程序；先运行一遍，观察 Nova 在哪一步第一次走偏。"
      };
    }
    if (action === "undo") {
      if (d.undo) {
        d.commands = copy(d.undo.commands || []);
        d.selected = d.undo.selected ?? null;
        d.nextId = Number(d.undo.nextId) || d.nextId;
        if ("diagnosis" in d.undo) d.diagnosis = d.undo.diagnosis ?? null;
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
        return { reset: false, notice: `最多放 ${limit} 条指令。` };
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
      return "程序里已经装入故障起点；先点「运行」看 Nova 在哪一步走偏。";
    }
    if (attempt.isFaulty && !attempt.worldSuccess) {
      return `已记录故障运行轨迹（${attempt.failure || "走偏失败"}）。请从第 1 步起找出第一次偏离的步骤编号，再只修那一步。`;
    }
    if (!attempt.success) {
      return attempt.failure || "请对照轨迹与朝向再检查一次首次偏离位置。";
    }
    if (p.mastered) {
      return "本课已掌握！风车重新高速转动起来，你已能在陌生故障地图上独立定位首次偏离并最小修复。";
    }
    if (m.early?.independent) {
      return attempt.assisted
        ? "当前风车已修好，但本图用过强提示。点「换一个等价版本」独立排查完成即可掌握。"
        : "迁移调试完成！";
    }
    return attempt.assisted
      ? "引导调试已完成！点下方「下一步：故障位置迁移」独立排查完成即可掌握。"
      : "拿回木材齿轮，风车加速转起来了！点下方「下一步：故障位置迁移」挑战新风车台。";
  }

  function reference(m, p) {
    const d = draft(p);
    const meta = m?.townLessonMeta || scenario(p.phase, p.variant);
    const correct = (meta.correct || []).slice();
    d.diagnosis = Number(meta.faultStep || m?.faultDescriptor?.step || 1);
    d.commands = correct.map((action, index) => ({ id: index + 1, action }));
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
    render: (m, p, context) => root.CodeQuestTownLesson04UI.render(m, p, context),
    builder: (m, p, context) => root.CodeQuestTownLesson04UI.builder(m, p, context),
    edit,
    feedback,
    reference
  };

  root.CodeQuestTownLesson04 = {
    LESSON_NO,
    revision,
    ALLOWED_ACTIONS,
    ACTIONS,
    scenario,
    draft,
    mission,
    program,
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
  if (typeof root.CodeQuestStructuredLessons.registerVariant === "function") {
    root.CodeQuestStructuredLessons.registerVariant("2.2", LESSON_NO, adapter);
  }
})(typeof globalThis !== "undefined" ? globalThis : window);
