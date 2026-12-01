// 归属工单：07 · 试点第 14 课（布尔组合守城）（第 14 课 · 课程适配器）
// PRD 第 5 节对应行：| 14 | 布尔组合 | **守城**：泡泡在射程内**并且**有炮弹才开炮；弹药补给车按时到达 | `balloon_in_range` `has_ammo` | `and` 条件两个分量都被读取；真值表中至少出现“在射程但没弹药”和“有弹药但不在射程”两种情况且都没开炮 | 只判断射程（没弹药也开炮 → 失败）；只判断弹药（浪费弹药 → 后面的泡泡冲进大门） |
(function (root) {
  "use strict";

  const LESSON_NO = 14;
  const revision = "2.2-14.1";
  const LIMIT = 16;
  const ALLOWED_FUNCTIONS = new Set(["fire", "wait", "balloon_in_range", "has_ammo", "range"]);
  const LANGUAGE_FEATURES = ["for-loops", "if-else"];

  const E = () => root.CodeQuestEvidence;
  const copy = (value) => E().clone(value);

  const ACTIONS = {
    guard_loop: "守城循环",
    if_fire: "单拍条件",
    fire: "开炮",
    wait: "等待"
  };

  const CONDITION_CHOICES = [
    "balloon_in_range()",
    "not balloon_in_range()",
    "has_ammo()",
    "not has_ammo()"
  ];
  const RULE_MODES = ["cond", "always"];
  const CONNECTORS = ["none", "and", "or"];

  function isValidLoopCount(value) {
    if (value === "" || value === null || value === undefined) return false;
    const n = Number(value);
    return Number.isInteger(n) && n >= 1 && n <= 14;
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

  function scenario(phase, variant = 0) {
    const challenge = phase === "challenge";
    if (!challenge) {
      const grid = [
        "___________",
        "__ggggggg__",
        "_ggSgggggg_",
        "_gssssssss_",
        "_ggggggggg_",
        "__ggggggg__",
        "___________"
      ];
      const start = { x: 2, y: 2 };
      const town = {
        version: "2.2",
        cannons: [
          { id: "C1", at: { x: 3, y: 2 }, facing: "E", range: 3, ammo: 1, aim: { x: 5, y: 3 } }
        ],
        balloons: [
          { id: "B1", spawnTick: 0, path: [{ x: 5, y: 3 }, { x: 4, y: 3 }, { x: 3, y: 3 }, { x: 2, y: 3 }] },
          { id: "B2", spawnTick: 1, path: [{ x: 6, y: 3 }, { x: 5, y: 3 }, { x: 4, y: 3 }, { x: 3, y: 3 }, { x: 2, y: 3 }] },
          { id: "B3", spawnTick: 4, path: [{ x: 7, y: 3 }, { x: 6, y: 3 }, { x: 5, y: 3 }, { x: 4, y: 3 }, { x: 3, y: 3 }, { x: 2, y: 3 }] },
          { id: "B4", spawnTick: 3, path: [{ x: 9, y: 3 }, { x: 8, y: 3 }, { x: 7, y: 3 }, { x: 6, y: 3 }, { x: 5, y: 3 }, { x: 4, y: 3 }, { x: 3, y: 3 }, { x: 2, y: 3 }] }
        ],
        ammoDrops: [
          { tick: 3, cannon: "C1", amount: 1 },
          { tick: 4, cannon: "C1", amount: 1 },
          { tick: 7, cannon: "C1", amount: 1 }
        ],
        gate: { at: { x: 2, y: 3 }, hp: 2, maxHp: 2, facing: "E" }
      };
      return {
        key: "guided-0",
        title: "守城：在射程内并且有炮弹才开炮",
        variantTitle: "城镇西门防线",
        grid,
        start,
        startDir: "S",
        energy: 60,
        terrain: { version: "1.8", heights: {}, stairs: [], portals: [], switches: [], gates: [] },
        town,
        requiredPop: 4,
        minLoopCount: 8,
        activeCannonId: "C1",
        dropLabelAt: { x: 5, y: 1 },
        worldLabels: [
          { at: { x: 3, y: 2 }, text: "C1 炮塔" },
          { at: { x: 5, y: 1 }, text: "补给 T3/T4/T7" },
          { at: { x: 1, y: 4 }, text: "大门 HP2" }
        ]
      };
    }

    const v = ((Number(variant) || 0) % 3 + 3) % 3;
    if (v === 0) {
      const grid = [
        "____________",
        "__ggggggggg_",
        "__ggssssssg_",
        "__gssssssss_",
        "__gggSggggg_",
        "___ggggggg__",
        "____________"
      ];
      const start = { x: 5, y: 4 };
      const town = {
        version: "2.2",
        cannons: [
          { id: "C1", at: { x: 5, y: 3 }, facing: "N", range: 3, ammo: 1, aim: { x: 7, y: 2 } },
          { id: "C2", at: { x: 2, y: 1 }, facing: "E", range: 2, ammo: 4, aim: { x: 3, y: 2 } }
        ],
        balloons: [
          { id: "B1", spawnTick: 0, path: [{ x: 7, y: 2 }, { x: 6, y: 2 }, { x: 5, y: 2 }, { x: 4, y: 2 }, { x: 3, y: 2 }, { x: 3, y: 3 }, { x: 2, y: 3 }] },
          { id: "B2", spawnTick: 2, path: [{ x: 9, y: 1 }, { x: 9, y: 2 }, { x: 8, y: 2 }, { x: 7, y: 2 }, { x: 6, y: 2 }, { x: 5, y: 2 }, { x: 4, y: 2 }, { x: 3, y: 2 }, { x: 3, y: 3 }, { x: 2, y: 3 }] },
          { id: "B3", spawnTick: 1, path: [{ x: 8, y: 2 }, { x: 7, y: 2 }, { x: 6, y: 2 }, { x: 5, y: 2 }, { x: 4, y: 2 }, { x: 3, y: 2 }, { x: 3, y: 3 }, { x: 2, y: 3 }] },
          { id: "B4", spawnTick: 4, path: [{ x: 9, y: 2 }, { x: 8, y: 2 }, { x: 7, y: 2 }, { x: 6, y: 2 }, { x: 5, y: 2 }, { x: 4, y: 2 }, { x: 3, y: 2 }, { x: 3, y: 3 }, { x: 2, y: 3 }] }
        ],
        ammoDrops: [
          { tick: 3, cannon: "C1", amount: 1 },
          { tick: 4, cannon: "C1", amount: 1 },
          { tick: 6, cannon: "C1", amount: 1 }
        ],
        gate: { at: { x: 2, y: 3 }, hp: 2, maxHp: 2, facing: "E" }
      };
      return {
        key: "challenge-0",
        title: "独立守城 · 双塔弯道",
        variantTitle: "双塔弯道防线（C1 主炮）",
        grid,
        start,
        startDir: "N",
        energy: 60,
        terrain: { version: "1.8", heights: {}, stairs: [], portals: [], switches: [], gates: [] },
        town,
        requiredPop: 4,
        minLoopCount: 7,
        activeCannonId: "C1",
        dropLabelAt: { x: 7, y: 4 },
        worldLabels: [
          { at: { x: 5, y: 3 }, text: "C1(当前)" },
          { at: { x: 2, y: 1 }, text: "C2 备用" },
          { at: { x: 7, y: 4 }, text: "补给 T3/T4/T6" },
          { at: { x: 2, y: 4 }, text: "大门 HP2" }
        ]
      };
    }

    if (v === 1) {
      const grid = [
        "___________",
        "_ggggggggg_",
        "_gsggggggg_",
        "_gsssssssg_",
        "_ggggggggg_",
        "_ggggggggg_",
        "_ggggggggg_",
        "___________"
      ];
      const start = { x: 6, y: 5 };
      const town = {
        version: "2.2",
        cannons: [
          { id: "C1", at: { x: 3, y: 1 }, facing: "S", range: 2, ammo: 5, aim: { x: 2, y: 2 } },
          { id: "C2", at: { x: 6, y: 4 }, facing: "N", range: 3, ammo: 1, aim: { x: 4, y: 3 } }
        ],
        balloons: [
          { id: "B1", spawnTick: 0, path: [{ x: 4, y: 3 }, { x: 5, y: 3 }, { x: 6, y: 3 }, { x: 7, y: 3 }, { x: 8, y: 3 }] },
          { id: "B2", spawnTick: 1, path: [{ x: 3, y: 3 }, { x: 4, y: 3 }, { x: 5, y: 3 }, { x: 6, y: 3 }, { x: 7, y: 3 }, { x: 8, y: 3 }] },
          { id: "B3", spawnTick: 2, path: [{ x: 2, y: 2 }, { x: 2, y: 3 }, { x: 3, y: 3 }, { x: 4, y: 3 }, { x: 5, y: 3 }, { x: 6, y: 3 }, { x: 7, y: 3 }, { x: 8, y: 3 }] },
          { id: "B4", spawnTick: 4, path: [{ x: 2, y: 3 }, { x: 3, y: 3 }, { x: 4, y: 3 }, { x: 5, y: 3 }, { x: 6, y: 3 }, { x: 7, y: 3 }, { x: 8, y: 3 }] },
          { id: "B5", spawnTick: 3, path: [{ x: 2, y: 1 }, { x: 2, y: 2 }, { x: 2, y: 3 }, { x: 3, y: 3 }, { x: 4, y: 3 }, { x: 5, y: 3 }, { x: 6, y: 3 }, { x: 7, y: 3 }, { x: 8, y: 3 }] }
        ],
        ammoDrops: [
          { tick: 3, cannon: "C2", amount: 1 },
          { tick: 4, cannon: "C2", amount: 1 },
          { tick: 7, cannon: "C2", amount: 1 },
          { tick: 8, cannon: "C2", amount: 1 }
        ],
        gate: { at: { x: 8, y: 3 }, hp: 2, maxHp: 2, facing: "W" }
      };
      return {
        key: "challenge-1",
        title: "独立守城 · 东门双塔",
        variantTitle: "东门双塔阻击（C2 主炮）",
        grid,
        start,
        startDir: "N",
        energy: 60,
        terrain: { version: "1.8", heights: {}, stairs: [], portals: [], switches: [], gates: [] },
        town,
        requiredPop: 5,
        minLoopCount: 9,
        activeCannonId: "C2",
        dropLabelAt: { x: 8, y: 1 },
        worldLabels: [
          { at: { x: 6, y: 4 }, text: "C2(当前)" },
          { at: { x: 3, y: 1 }, text: "C1 备用" },
          { at: { x: 8, y: 1 }, text: "补给 T3/4/7/8" },
          { at: { x: 8, y: 4 }, text: "大门 HP2" }
        ]
      };
    }

    const grid = [
      "__________",
      "__ggggggg_",
      "_ggssssss_",
      "_ggsggggg_",
      "_ssssSggg_",
      "_gggggggg_",
      "__________"
    ];
    const start = { x: 5, y: 4 };
    const town = {
      version: "2.2",
      cannons: [
        { id: "C1", at: { x: 5, y: 3 }, facing: "N", range: 3, ammo: 1, aim: { x: 4, y: 2 } }
      ],
      balloons: [
        { id: "B1", spawnTick: 0, path: [{ x: 4, y: 2 }, { x: 5, y: 2 }, { x: 6, y: 2 }, { x: 7, y: 2 }] },
        { id: "B2", spawnTick: 1, path: [{ x: 2, y: 4 }, { x: 3, y: 4 }, { x: 3, y: 3 }, { x: 3, y: 2 }, { x: 4, y: 2 }, { x: 5, y: 2 }, { x: 6, y: 2 }, { x: 7, y: 2 }] },
        { id: "B3", spawnTick: 4, path: [{ x: 1, y: 4 }, { x: 2, y: 4 }, { x: 3, y: 4 }, { x: 3, y: 3 }, { x: 3, y: 2 }, { x: 4, y: 2 }, { x: 5, y: 2 }, { x: 6, y: 2 }, { x: 7, y: 2 }] },
        { id: "B4", spawnTick: 4, path: [{ x: 1, y: 5 }, { x: 1, y: 4 }, { x: 2, y: 4 }, { x: 3, y: 4 }, { x: 3, y: 3 }, { x: 3, y: 2 }, { x: 4, y: 2 }, { x: 5, y: 2 }, { x: 6, y: 2 }, { x: 7, y: 2 }] }
      ],
      ammoDrops: [
        { tick: 4, cannon: "C1", amount: 1 },
        { tick: 5, cannon: "C1", amount: 1 },
        { tick: 8, cannon: "C1", amount: 1 }
      ],
      gate: { at: { x: 7, y: 2 }, hp: 2, maxHp: 2, facing: "W" }
    };
    return {
      key: "challenge-2",
      title: "独立守城 · 高台弯桥",
      variantTitle: "高台折线防线（1层高台）",
      grid,
      start,
      startDir: "N",
      energy: 60,
      terrain: { version: "1.8", heights: { "5,4": 1, "5,3": 1, "4,3": 1 }, stairs: [], portals: [], switches: [], gates: [] },
      town,
      requiredPop: 4,
      minLoopCount: 9,
      activeCannonId: "C1",
      dropLabelAt: { x: 7, y: 5 },
      worldLabels: [
        { at: { x: 5, y: 3 }, text: "C1(当前)" },
        { at: { x: 7, y: 5 }, text: "补给 T4/T5/T8" },
        { at: { x: 8, y: 3 }, text: "大门 HP2" }
      ]
    };
  }

  function draft(p) {
    const taskKey = `${p.phase}-${p.variant}`;
    p.townDrafts ||= {};
    if (!p.townDrafts[taskKey]) {
      p.townDrafts[taskKey] = {
        commands: [],
        selected: null,
        nextId: 1,
        undo: null,
        fields: {
          loopCount: "",
          ruleMode: "cond",
          leftCond: "",
          connector: "",
          rightCond: ""
        }
      };
    }
    const d = p.townDrafts[taskKey];
    d.commands = Array.isArray(d.commands)
      ? d.commands.filter((c) => ACTIONS[c?.action]).slice(0, LIMIT)
      : [];
    d.nextId = Math.max(Number(d.nextId) || 1, 1, ...d.commands.map((c) => Number(c.id) + 1));
    if (!d.commands.some((c) => c.id === d.selected)) d.selected = null;
    const rawFields = d.fields || {};
    d.fields = {
      loopCount: isValidLoopCount(rawFields.loopCount) ? Number(rawFields.loopCount) : "",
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
            attempts: copy(p.attempts),
            guidedEvidence: p.guidedEvidence,
            repairEvidence: p.repairEvidence,
            transferEvidence: p.transferEvidence,
            townDrafts: p.townDrafts
          }
        };
      }
      p.contentRevision = revision;
      p.phase = "guided";
      p.variant = 0;
      p.townDrafts = {};
      p.mastered = false;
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
      lessonMode: "v22-town-boolean-defense",
      title: s.title,
      grid: s.grid,
      startOverride: s.start,
      startDir: s.startDir,
      targetPositions: [],
      required: 0,
      limit: LIMIT,
      energy: s.energy,
      terrain: s.terrain,
      town: s.town,
      townRequiredPop: s.requiredPop,
      townMinLoopCount: s.minLoopCount,
      townActiveCannonId: s.activeCannonId,
      townVariantTitle: s.variantTitle,
      townDropLabelAt: s.dropLabelAt,
      worldLabels: s.worldLabels,
      allowed: [],
      solution: [],
      solutionFn: [],
      functionEnabled: false,
      semanticConstraints: {
        capability: "boolean-and-defense",
        requiredPop: s.requiredPop,
        minLoopCount: s.minLoopCount,
        activeCannonId: s.activeCannonId,
        gateHp: s.town.gate.hp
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
          ? `新防线（${s.variantTitle}）：只有『泡泡在射程内』并且『还有炮弹』时才开炮，守住大门！`
          : "泡泡怪要来了！只有『泡泡在射程内』并且『还有炮弹』时才开炮，否则先等一等。",
        rule: "balloon_in_range() 并且 has_ammo() 都为 True 才 fire()，否则 wait()。",
        mainStarter: [],
        functionStarter: [],
        faulty: [],
        phaseLabels: ["构造守城规则", "独立守城迁移"],
        targets: [],
        hints: [
          "先看每只泡泡怪的出发拍（T0/T1…）和补给到达拍：有时泡泡到了但炮弹还没到（该等），有时有炮弹但泡泡太远（也该等）。",
          "把『泡泡在射程内』和『还有炮弹』用 and（并且）连起来，再设定足够的循环拍数。",
          `局部示例：先选拍数（本图至少 ${s.minLoopCount} 拍），条件选 balloon_in_range() + and + has_ammo()，再把“守城循环”加入程序。`
        ]
      }
    };
    draft(p);
    const fp = E().fingerprint(m);
    if (fp !== p.currentFingerprint) {
      E().enter(p, m);
    } else if (p.semanticExposures?.[fp]?.assisted) {
      p.assisted = true;
      p.hintLevel = Math.max(p.hintLevel || 0, p.semanticExposures[fp].hintLevel || 0);
    }
    p.mastered = E().stateGate(p, revision).mastered;
    return m;
  }

  function conditionExpression(fields, preview = false) {
    const left = fields.leftCond;
    const conn = fields.connector;
    const right = fields.rightCond;
    if (!preview && !left) throw new Error("请先选择条件 1（如 balloon_in_range() 或 has_ammo()）。");
    if (!preview && !conn) throw new Error("请先选择连接方式（单条件 / and / or）。");
    if (conn === "none") return left || "?";
    if (!preview && (conn === "and" || conn === "or") && !right) {
      throw new Error("选了组合连接符后，请再选择条件 2。");
    }
    const leftText = left || "?";
    const connText = conn || "?";
    const rightText = right || "?";
    return `${leftText} ${connText} ${rightText}`;
  }

  function program(m, d, preview = false) {
    const commands = d.commands || [];
    if (!preview && !commands.length) {
      throw new Error("请先从左侧“选择指令”加入守城指令卡。");
    }
    const fields = d.fields || {};
    const hasLoop = commands.some((c) => c.action === "guard_loop");
    const hasBranch = commands.some((c) => c.action === "if_fire");

    if (!preview && hasLoop && !isValidLoopCount(fields.loopCount)) {
      throw new Error("请先在上方选择“重复拍数”。");
    }

    const usesCondition = (hasLoop && fields.ruleMode !== "always") || hasBranch;
    const condExpr = usesCondition ? conditionExpression(fields, preview) : "";
    const loopCountText = isValidLoopCount(fields.loopCount) ? String(fields.loopCount) : "?";

    const lines = [];
    const steps = [];
    for (let index = 0; index < commands.length; index += 1) {
      const cmd = commands[index];
      const startLine = lines.length + 1;
      let blockLines;
      let label;
      if (cmd.action === "guard_loop") {
        if (fields.ruleMode === "always") {
          blockLines = [
            `for _ in range(${loopCountText}):`,
            "    fire()"
          ];
          label = `守城循环（${loopCountText} 拍 · 每拍直接开炮）`;
        } else {
          blockLines = [
            `for _ in range(${loopCountText}):`,
            `    if ${condExpr}:`,
            "        fire()",
            "    else:",
            "        wait()"
          ];
          label = `守城循环（${loopCountText} 拍 · 按条件）`;
        }
      } else if (cmd.action === "if_fire") {
        blockLines = [
          `if ${condExpr}:`,
          "    fire()",
          "else:",
          "    wait()"
        ];
        label = "单拍条件开炮";
      } else if (cmd.action === "fire") {
        blockLines = ["fire()"];
        label = "开炮";
      } else {
        blockLines = ["wait()"];
        label = "等待";
      }
      for (const line of blockLines) lines.push(line);
      steps.push({
        id: `command-${cmd.id}`,
        commandId: cmd.id,
        index,
        kind: cmd.action,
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

  function sliceEventsByTick(events, m) {
    const slices = [];
    let current = {
      tick: 0,
      senses: [],
      action: null,
      preState: null
    };

    for (const event of events) {
      if (event.type === "town-balloon_in_range" || event.type === "town-has_ammo") {
        if (!current.preState) current.preState = event.state;
        current.tick = Number(event.tick ?? event.state?.ticks ?? current.tick);
        current.senses.push(event);
      } else if (event.type === "town-fire" || event.type === "wait") {
        if (!current.preState) {
          // If no sensing event ran before this action, reconstruct pre-tick truth from prior slice or initial mission.
          const prevActionState = slices.length ? slices[slices.length - 1].action?.state : null;
          current.preState = prevActionState || { x: m.startOverride.x, y: m.startOverride.y, town: root.CodeQuestTownRules.initialState(m.town) };
        }
        current.action = event;
        slices.push(current);
        current = {
          tick: Number(event.state?.ticks ?? current.tick + 1),
          senses: [],
          action: null,
          preState: null
        };
      }
    }

    return slices.map((slice) => {
      const truth = truthAtState(slice.preState, m.town, m.startOverride);
      return {
        ...slice,
        ...truth
      };
    });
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
      ticks: s.ticks,
      town: compactTown(s.town)
    };
  }

  function assess(m, d, execution, assisted = false) {
    const rawEvents = execution.events || [];
    const events = rawEvents.map((event) => ({
      ...event,
      state: compactState(event.state)
    }));
    const finalTown = execution.finalState?.town || null;
    const gateHp = Number(finalTown?.gate?.hp ?? 0);
    const gateMaxHp = Number(finalTown?.gate?.maxHp ?? m.town.gate.maxHp ?? 2);
    const poppedCount = Number(finalTown?.poppedCount ?? 0);
    const requiredPop = Number(m.townRequiredPop ?? m.town.balloons.length);

    const worldSuccess = Boolean(!execution.error && gateHp > 0 && poppedCount >= requiredPop);

    const rangeEvents = rawEvents.filter((e) => e.type === "range-input");
    const loopTotal = rangeEvents.reduce((sum, e) => sum + Math.max(0, Number(e.range?.value || 0)), 0);
    const slices = sliceEventsByTick(rawEvents, m);

    const hasLoop = rangeEvents.length >= 1 && loopTotal > 0 && slices.length > 0 && slices.length <= loopTotal;
    const rangeReads = rawEvents.filter((e) => e.type === "town-balloon_in_range");
    const ammoReads = rawEvents.filter((e) => e.type === "town-has_ammo");
    const bothConditionsRead = rangeReads.length >= 1 && ammoReads.length >= 1;

    const momentASlices = slices.filter((s) => s.worldInRange && s.worldHasAmmo);
    const momentBSlices = slices.filter((s) => s.worldInRange && !s.worldHasAmmo);
    const momentCSlices = slices.filter((s) => !s.worldInRange && s.worldHasAmmo);
    const momentDSlices = slices.filter((s) => !s.worldInRange && !s.worldHasAmmo);

    const validA = momentASlices.length >= 1 && momentASlices.every((s) => (
      s.senses.some((ev) => ev.type === "town-balloon_in_range" && ev.value === true)
      && s.senses.some((ev) => ev.type === "town-has_ammo" && ev.value === true)
      && s.action?.type === "town-fire"
      && !s.action?.failure
    ));
    const validB = momentBSlices.length >= 1 && momentBSlices.every((s) => (
      s.senses.length >= 1 && s.action?.type === "wait"
    ));
    const validC = momentCSlices.length >= 1 && momentCSlices.every((s) => (
      s.senses.length >= 1 && s.action?.type === "wait"
    ));
    const validD = momentDSlices.every((s) => (
      s.senses.length >= 1 && s.action?.type === "wait"
    ));

    const conceptSuccess = Boolean(hasLoop && bothConditionsRead && validA && validB && validC && validD);

    let failure = execution.error || "";
    if (!failure && !worldSuccess) {
      if (gateHp <= 0) {
        failure = "大门血量归零，守城失败！检查是否漏掉了泡泡怪或打空浪费了炮弹。";
      } else {
        failure = `只击破了 ${poppedCount}/${requiredPop} 只泡泡怪，还有泡泡没被拦住（试着增加循环拍数或用 and 组合两个条件）。`;
      }
    } else if (!failure && !conceptSuccess) {
      if (!hasLoop) {
        failure = "请用“守城循环”重复每一拍的判断，不要只靠单拍动作凑次数。";
      } else if (!bothConditionsRead) {
        failure = "需要同时检查『泡泡在射程内』和『还有炮弹』两个条件。";
      } else if (!validB || !validC) {
        failure = "在“在射程内但没炮弹（时刻 B）”或“有炮弹但不在射程（时刻 C）”时都必须等待，不能开炮。";
      } else {
        failure = "守城成功，但还需要通过完整的 for 循环与 and 布尔组合执行证据。";
      }
    }

    const model = {
      commands: copy(d.commands || []),
      fields: copy(d.fields || {})
    };
    const effectiveRight = d.fields?.connector === "none" ? "" : (d.fields?.rightCond || "");
    const ruleSignature = conceptSuccess
      ? { capability: "boolean-and-defense", connector: "and", operands: ["balloon_in_range()", "has_ammo()"] }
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
      independent: m.early.independent,
      assisted: Boolean(assisted),
      worldSuccess: Boolean(worldSuccess),
      success: Boolean(worldSuccess && conceptSuccess),
      failure,
      source: execution.source,
      events: copy(events),
      programModel: model,
      programVersion: E().canonical(model),
      ruleVersion: E().canonical(ruleSignature),
      practiceOnly: false,
      town: {
        requiredPop,
        poppedCount,
        gateHp,
        gateMaxHp,
        activeCannonId: m.townActiveCannonId,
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
          C: momentCSlices.length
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

    if (field) {
      remember(d);
      if (field === "loopCount") {
        d.fields.loopCount = isValidLoopCount(value) ? Number(value) : "";
      } else if (field === "ruleMode") {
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

    if (action === "add" && ACTIONS[value]) {
      const index = d.commands.findIndex((c) => c.id === d.selected);
      if (index < 0 && d.commands.length >= LIMIT) {
        return { reset: false, notice: `最多放 ${LIMIT} 条指令。` };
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
    if (!attempt) return "搭好守城循环与条件后，点“运行”观察每一拍变化。";
    if (!attempt.success) return attempt.failure || "请按时间线检查时刻 A、B、C 的动作。";
    if (p.mastered) return "第 14 课已掌握！不同防线与双炮塔下，and 组合都稳稳守住了大门。";
    if (m.early.independent) {
      return attempt.assisted
        ? "本图已完成，但之前看过了强提示。请点“换一个等价版本”自己再守一次。"
        : "独立守城通过！再完成一次或已满足掌握条件。";
    }
    return "太棒了！时刻 A 开炮、时刻 B 和 C 耐心等待。点“下一步：独立守城迁移”挑战新防线。";
  }

  function reference(m, p) {
    const d = draft(p);
    remember(d);
    d.commands = [{ id: 1, action: "guard_loop" }];
    d.nextId = 2;
    d.selected = null;
    d.fields = {
      loopCount: Number(m.townMinLoopCount || 8),
      ruleMode: "cond",
      leftCond: "balloon_in_range()",
      connector: "and",
      rightCond: "has_ammo()"
    };
    return d;
  }

  const exported = {
    LESSON_NO,
    revision,
    ACTIONS,
    LIMIT,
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

  root.CodeQuestTownLesson14 = exported;

  root.CodeQuestStructuredLessons.supersede(LESSON_NO, {
    revision,
    mission,
    draft,
    source: (m, d) => source(m, d, false),
    compile,
    assess,
    record,
    reconcile,
    render: (m, p, context) => root.CodeQuestTownLesson14UI.render(m, p, context),
    builder: (m, p, context) => root.CodeQuestTownLesson14UI.builder(m, p, context),
    edit,
    feedback,
    reference
  });
})(typeof globalThis !== "undefined" ? globalThis : window);
