// 归属工单：11 · 阶段 3（集市经济）（第 20 课 · 课程适配器）
// PRD 第 5 节对应行：| 20 | 返回值 | **瞭望塔**：`look()` 返回前方岔路情况，主程序据此选路 | `look` | 返回值被保存或直接用于条件，且决定了实际走向 | 调用了 `look()` 但不使用结果，固定走一边 |
(function (root) {
  "use strict";

  const LESSON_NO = 20;
  const REVISION = "2.2-20.1";
  const FUNCTION_NAME = "check_road";
  const DEFAULT_MAIN_LIMIT = 14;
  const DEFAULT_FN_LIMIT = 6;
  const MAX_BRANCH_BODY = 16;

  const ACTIONS = ["move", "left", "right", "check_road", "if_branch"];
  const MAIN_ALLOWED = ACTIONS.slice();
  const FUNCTION_ALLOWED = ["move", "left", "right", "look"];
  const BRANCH_BODY_ALLOWED = ["move", "left", "right"];
  const RETURN_MODES = ["return", "side-effect", "inverted"];
  const BRANCH_CONDITIONS = [
    "",
    'status == "泡泡"',
    'status == "安全"',
    "True",
    "False"
  ];
  const HIDDEN_OUTCOMES = [
    { key: "bubble", result: "泡泡", label: "泡泡" },
    { key: "safe", result: "安全", label: "安全" }
  ];

  function E() {
    return root.CodeQuestEvidence;
  }

  function copy(value) {
    return value === undefined ? undefined : JSON.parse(JSON.stringify(value));
  }

  function buildGrid({ width, height, start, goalAt, stones, water, rocks }) {
    const rows = Array.from({ length: height }, () => Array(width).fill("g"));
    for (const [x, y] of stones || []) rows[y][x] = "s";
    for (const [x, y] of water || []) rows[y][x] = "~";
    for (const [x, y] of rocks || []) rows[y][x] = "#";
    rows[start.y][start.x] = "S";
    rows[goalAt.y][goalAt.x] = "R";
    return rows.map((row) => row.join(""));
  }

  function makeVariant(spec) {
    const bridgeProps = [
      { kind: "plank-bridge", at: copy(spec.bridgeAAt), axis: spec.bridgeAxis, variant: "oak" },
      { kind: "plank-bridge", at: copy(spec.bridgeBAt), axis: spec.bridgeAxis, variant: "oak" }
    ];
    const towerProp = [{ kind: "watch-tower", at: copy(spec.towerAt), facing: "E" }];
    return {
      key: spec.key,
      phase: spec.phase,
      variant: spec.variant,
      title: "第 20 课 · 返回值 · 瞭望塔选路 look()",
      variantTitle: spec.variantTitle,
      goal: spec.goal,
      grid: buildGrid(spec),
      start: copy(spec.start),
      startDir: spec.startDir,
      goalAt: copy(spec.goalAt),
      bridgeAAt: copy(spec.bridgeAAt),
      bridgeBAt: copy(spec.bridgeBAt),
      bridgeABlockAt: copy(spec.bridgeAAt),
      scout: {
        towerAt: copy(spec.towerAt),
        result: spec.defaultResult
      },
      energy: spec.energy,
      limit: spec.limit || DEFAULT_MAIN_LIMIT,
      fnLimit: DEFAULT_FN_LIMIT,
      props: [...towerProp, ...bridgeProps, ...spec.canals, ...spec.landmarks],
      worldLabels: [
        { at: copy(spec.towerAt), text: "瞭望塔", color: "#ffe08a" },
        { at: copy(spec.bridgeAAt), text: "直行 A 桥", color: "#9fd8ff" },
        { at: copy(spec.bridgeBAt), text: "绕行 B 桥", color: "#9ff5c8" },
        { at: copy(spec.goalAt), text: "市政厅 R", color: "#ffd591" }
      ],
      hints: spec.hints.slice(),
      referenceDef: [{ action: "look" }],
      referenceMain: copy(spec.referenceMain)
    };
  }

  const SCENARIO_SPECS = {
    guided: makeVariant({
      key: "guided-0",
      phase: "guided",
      variant: 0,
      variantTitle: "引导岛 · 东向双桥峡谷",
      goal: "先站上中央瞭望塔，用 def check_road(): 返回 look() 的侦察结果，再保存并依分支选择绕行 B 桥或直行 A 桥抵达市政厅 R。",
      width: 12,
      height: 9,
      start: { x: 3, y: 4 },
      startDir: "E",
      towerAt: { x: 4, y: 4 },
      goalAt: { x: 7, y: 4 },
      bridgeAAt: { x: 6, y: 4 },
      bridgeBAt: { x: 6, y: 2 },
      bridgeAxis: "x",
      defaultResult: "泡泡",
      energy: 18,
      stones: [
        [4, 4], [5, 4], [6, 4],
        [4, 3], [4, 2], [5, 2], [6, 2], [7, 2], [7, 3]
      ],
      water: [[6, 0], [6, 1], [6, 3], [6, 5], [6, 6], [6, 7], [6, 8]],
      rocks: [[5, 3]],
      canals: [
        { kind: "canal", at: { x: 6, y: 1 }, dir: "S", flowing: true },
        { kind: "canal", at: { x: 6, y: 3 }, dir: "S", flowing: true },
        { kind: "canal", at: { x: 6, y: 5 }, dir: "S", flowing: true },
        { kind: "canal", at: { x: 6, y: 7 }, dir: "S", flowing: true }
      ],
      landmarks: [
        { kind: "bakery", at: { x: 1, y: 2 }, label: "河畔烘培坊", facing: "E" },
        { kind: "windmill", at: { x: 10, y: 2 }, label: "风车磨坊", facing: "E", spinOnComplete: true },
        { kind: "house", at: { x: 2, y: 6 }, label: "木屋", facing: "E" },
        { kind: "house-blue", at: { x: 9, y: 5 }, label: "蓝顶工坊", facing: "E" },
        { kind: "stall", at: { x: 8, y: 1 }, label: "东岸货摊", facing: "E" },
        { kind: "crates", at: { x: 1, y: 6 }, facing: "E" },
        { kind: "pines", at: { x: 0, y: 1 }, facing: "E" },
        { kind: "pines", at: { x: 10, y: 6 }, facing: "E" }
      ],
      hints: [
        "先在主程序向前走 1 步站上瞭望塔，再调用 check_road()；仅在起点原地调用 look() 会被塔位校验拦截。",
        "在「蓝图」页签编写 def check_road(): 时，一定要用 return look() 把结果返回出来，不能只调用 look() 而不 return。",
        "用 status = check_road() 接住返回值，再配合 if status == \"泡泡\": 走北绕安全 B 桥（左转进北路再右转过桥），else: 直行过 A 桥。"
      ],
      referenceMain: [
        { action: "move" },
        { action: "check_road", save: true },
        {
          action: "if_branch",
          cond: 'status == "泡泡"',
          thenBody: ["left", "move", "move", "right", "move", "move", "move", "right", "move", "move"],
          elseBody: ["move", "move", "move"]
        }
      ]
    }),
    challenges: [
      makeVariant({
        key: "challenge-0",
        phase: "challenge",
        variant: 0,
        variantTitle: "挑战岛 1 · 南向溪流双桥",
        goal: "先向南走 1 步登上瞭望塔，在函数中返回 look()，再根据结果决定走绕行 B 桥绕东岸还是经 A 桥直行到达 R。",
        width: 12,
        height: 9,
        start: { x: 4, y: 2 },
        startDir: "S",
        towerAt: { x: 4, y: 3 },
        goalAt: { x: 4, y: 6 },
        bridgeAAt: { x: 4, y: 5 },
        bridgeBAt: { x: 6, y: 5 },
        bridgeAxis: "z",
        defaultResult: "安全",
        energy: 18,
        stones: [
          [4, 3], [4, 4], [4, 5],
          [5, 3], [6, 3], [6, 4], [6, 5], [6, 6], [5, 6]
        ],
        water: [[0, 5], [1, 5], [2, 5], [3, 5], [5, 5], [7, 5], [8, 5], [9, 5], [10, 5], [11, 5]],
        rocks: [[5, 4]],
        canals: [
          { kind: "canal", at: { x: 2, y: 5 }, dir: "E", flowing: true },
          { kind: "canal", at: { x: 5, y: 5 }, dir: "E", flowing: true },
          { kind: "canal", at: { x: 8, y: 5 }, dir: "E", flowing: true },
          { kind: "canal", at: { x: 10, y: 5 }, dir: "E", flowing: true }
        ],
        landmarks: [
          { kind: "bakery", at: { x: 1, y: 2 }, label: "北岸面包房", facing: "E" },
          { kind: "windmill", at: { x: 9, y: 2 }, label: "北风车", facing: "E", spinOnComplete: true },
          { kind: "house", at: { x: 2, y: 7 }, label: "南岸石屋", facing: "E" },
          { kind: "house-blue", at: { x: 9, y: 7 }, label: "蓝顶驿馆", facing: "E" },
          { kind: "stall", at: { x: 7, y: 1 }, label: "河畔集摊", facing: "E" },
          { kind: "crates", at: { x: 1, y: 3 }, facing: "E" },
          { kind: "pines", at: { x: 0, y: 1 }, facing: "E" },
          { kind: "pines", at: { x: 10, y: 7 }, facing: "E" }
        ],
        hints: [
          "起点在北岸朝南，先 move() 1 步站上瞭望塔，再调用 status = check_road()。",
          "系统会对你的同一份程序分别进行两种隐藏路况测验：固定只走直行 A 桥会在突发阻挡时撞停。",
          "在 status == \"泡泡\" 时从瞭望塔左转向东，过 B 桥后再两次右转进市政厅 R；else 时直行 3 步过 A 桥。"
        ],
        referenceMain: [
          { action: "move" },
          { action: "check_road", save: true },
          {
            action: "if_branch",
            cond: 'status == "泡泡"',
            thenBody: ["left", "move", "move", "right", "move", "move", "move", "right", "move", "move"],
            elseBody: ["move", "move", "move"]
          }
        ]
      }),
      makeVariant({
        key: "challenge-1",
        phase: "challenge",
        variant: 1,
        variantTitle: "挑战岛 2 · 西向南拐峡谷",
        goal: "从东岸朝西登塔侦察！用 return look() 返回状态并在主程序动态分支，从 A 桥或南侧绕行 B 桥穿过河谷到 R。",
        width: 12,
        height: 9,
        start: { x: 8, y: 3 },
        startDir: "W",
        towerAt: { x: 7, y: 3 },
        goalAt: { x: 4, y: 3 },
        bridgeAAt: { x: 5, y: 3 },
        bridgeBAt: { x: 5, y: 6 },
        bridgeAxis: "x",
        defaultResult: "泡泡",
        energy: 20,
        stones: [
          [7, 3], [6, 3], [5, 3],
          [7, 4], [7, 5], [7, 6], [6, 6], [5, 6], [4, 6], [4, 5], [4, 4]
        ],
        water: [[5, 0], [5, 1], [5, 2], [5, 4], [5, 5], [5, 7], [5, 8]],
        rocks: [[6, 4]],
        canals: [
          { kind: "canal", at: { x: 5, y: 1 }, dir: "S", flowing: true },
          { kind: "canal", at: { x: 5, y: 4 }, dir: "S", flowing: true },
          { kind: "canal", at: { x: 5, y: 5 }, dir: "S", flowing: true },
          { kind: "canal", at: { x: 5, y: 7 }, dir: "S", flowing: true }
        ],
        landmarks: [
          { kind: "bakery", at: { x: 2, y: 2 }, label: "西岸工坊", facing: "E" },
          { kind: "windmill", at: { x: 10, y: 2 }, label: "东坡风车", facing: "E", spinOnComplete: true },
          { kind: "house", at: { x: 2, y: 6 }, label: "河谷木屋", facing: "E" },
          { kind: "house-blue", at: { x: 9, y: 5 }, label: "蓝顶农舍", facing: "E" },
          { kind: "stall", at: { x: 8, y: 1 }, label: "桥头货摊", facing: "E" },
          { kind: "crates", at: { x: 9, y: 7 }, facing: "E" },
          { kind: "pines", at: { x: 1, y: 1 }, facing: "E" },
          { kind: "pines", at: { x: 1, y: 7 }, facing: "E" }
        ],
        hints: [
          "从 (8,3) 朝西走 1 步即可踏上瞭望塔，此时调用 check_road() 读取返回值。",
          "安全 B 桥位于南侧，需要从瞭望塔左转朝南走 3 步，右转朝西过桥 3 步，再右转朝北走 3 步。",
          "确保 check_road() 返回 look()，主程序用 status 保存后供 if/else 判断，这样两个隐藏场景都能通过。"
        ],
        referenceMain: [
          { action: "move" },
          { action: "check_road", save: true },
          {
            action: "if_branch",
            cond: 'status == "泡泡"',
            thenBody: ["left", "move", "move", "move", "right", "move", "move", "move", "right", "move", "move", "move"],
            elseBody: ["move", "move", "move"]
          }
        ]
      }),
      makeVariant({
        key: "challenge-2",
        phase: "challenge",
        variant: 2,
        variantTitle: "挑战岛 3 · 北向西弯高台",
        goal: "先北行 2 步登上瞭望塔！用 check_road() 返回值决定走西侧绕行 B 桥还是北上直行 A 桥到达市政厅 R。",
        width: 12,
        height: 9,
        start: { x: 7, y: 7 },
        startDir: "N",
        towerAt: { x: 7, y: 5 },
        goalAt: { x: 7, y: 2 },
        bridgeAAt: { x: 7, y: 4 },
        bridgeBAt: { x: 4, y: 4 },
        bridgeAxis: "z",
        defaultResult: "安全",
        energy: 20,
        stones: [
          [7, 6], [7, 5], [7, 4], [7, 3],
          [6, 5], [5, 5], [4, 5], [4, 4], [4, 3], [4, 2], [5, 2], [6, 2]
        ],
        water: [[0, 4], [1, 4], [2, 4], [3, 4], [5, 4], [6, 4], [8, 4], [9, 4], [10, 4], [11, 4]],
        rocks: [[6, 3]],
        canals: [
          { kind: "canal", at: { x: 2, y: 4 }, dir: "E", flowing: true },
          { kind: "canal", at: { x: 5, y: 4 }, dir: "E", flowing: true },
          { kind: "canal", at: { x: 6, y: 4 }, dir: "E", flowing: true },
          { kind: "canal", at: { x: 9, y: 4 }, dir: "E", flowing: true }
        ],
        landmarks: [
          { kind: "bakery", at: { x: 2, y: 2 }, label: "北坡面包房", facing: "E" },
          { kind: "windmill", at: { x: 10, y: 2 }, label: "高原风车", facing: "E", spinOnComplete: true },
          { kind: "house", at: { x: 2, y: 6 }, label: "南村木屋", facing: "E" },
          { kind: "house-blue", at: { x: 9, y: 6 }, label: "蓝顶工坊", facing: "E" },
          { kind: "stall", at: { x: 8, y: 1 }, label: "北广场货摊", facing: "E" },
          { kind: "crates", at: { x: 1, y: 6 }, facing: "E" },
          { kind: "pines", at: { x: 1, y: 1 }, facing: "E" },
          { kind: "pines", at: { x: 10, y: 7 }, facing: "E" }
        ],
        hints: [
          "注意观察起点与瞭望塔距离：从 (7,7) 到瞭望塔 (7,5) 需要先连续执行 2 次 move()！",
          "若需要绕行安全 B 桥，在瞭望塔左转向西走 3 步、右转向北过桥 3 步、再右转向东走 3 步到 R。",
          "无论最初预览的是哪种情况，都要用 status = check_road() 与真实 if/else 分支同时覆盖两种隐藏测验。"
        ],
        referenceMain: [
          { action: "move" },
          { action: "move" },
          { action: "check_road", save: true },
          {
            action: "if_branch",
            cond: 'status == "泡泡"',
            thenBody: ["left", "move", "move", "move", "right", "move", "move", "move", "right", "move", "move", "move"],
            elseBody: ["move", "move", "move"]
          }
        ]
      })
    ]
  };

  function scenario(phase = "guided", variant = 0) {
    if (phase === "challenge") {
      const num = Number(variant);
      const idx = Number.isInteger(num) && num >= 0 ? num % SCENARIO_SPECS.challenges.length : 0;
      return SCENARIO_SPECS.challenges[idx];
    }
    return SCENARIO_SPECS.guided;
  }

  function resolveScenarioForMission(m) {
    const key = String(m?.early?.key || "");
    const match = key.match(/challenge-(\d+)$/);
    if (match) return scenario("challenge", Number(match[1]));
    return scenario("guided", 0);
  }

  function taskKeyFromProgress(p) {
    const phase = p && p.phase === "challenge" ? "challenge" : "guided";
    const raw = p && p.variant !== undefined ? Number(p.variant) : 0;
    const variant = Number.isInteger(raw) && raw >= 0 && raw < SCENARIO_SPECS.challenges.length ? raw : 0;
    return `${phase}-${variant}`;
  }

  function normalizeStepAction(rawAction) {
    const a = String(rawAction || "");
    if (a === "turn_left") return "left";
    if (a === "turn_right") return "right";
    return a;
  }

  function normalizeBranchBody(rawList) {
    const out = [];
    for (const item of Array.isArray(rawList) ? rawList : []) {
      const a = normalizeStepAction(item);
      if (BRANCH_BODY_ALLOWED.includes(a)) out.push(a);
      if (out.length >= MAX_BRANCH_BODY) break;
    }
    return out;
  }

  function sanitizeSteps(rawList, allowedList, nextIdRef) {
    const allowed = new Set(allowedList);
    const out = [];
    for (const item of Array.isArray(rawList) ? rawList : []) {
      const action = normalizeStepAction(item?.action);
      if (!allowed.has(action)) continue;
      const numericId = Number(item?.id);
      const id = Number.isInteger(numericId) && numericId > 0 ? numericId : nextIdRef.value++;
      if (id >= nextIdRef.value) nextIdRef.value = id + 1;

      if (action === "check_road") {
        out.push({ id, action: "check_road", save: item?.save !== false });
      } else if (action === "if_branch") {
        const cond = BRANCH_CONDITIONS.includes(item?.cond) ? item.cond : "";
        out.push({
          id,
          action: "if_branch",
          cond,
          thenBody: normalizeBranchBody(item?.thenBody),
          elseBody: normalizeBranchBody(item?.elseBody)
        });
      } else {
        out.push({ id, action });
      }
    }
    return out;
  }

  // Strictly 1 parameter: draft(p), key derived solely from p.
  function draft(p) {
    p.townDrafts = p.townDrafts && typeof p.townDrafts === "object" ? p.townDrafts : {};
    const key = taskKeyFromProgress(p);
    let d = p.townDrafts[key];
    if (!d || typeof d !== "object") {
      d = {
        commands: [],
        definition: [],
        returnMode: "return",
        selected: null,
        selectedFunction: null,
        nextId: 1,
        undo: null
      };
      p.townDrafts[key] = d;
    }

    const nextIdRef = { value: Math.max(1, Number(d.nextId) || 1) };
    d.definition = sanitizeSteps(d.definition, FUNCTION_ALLOWED, nextIdRef);
    d.commands = sanitizeSteps(d.commands, MAIN_ALLOWED, nextIdRef);
    d.nextId = nextIdRef.value;
    d.returnMode = RETURN_MODES.includes(d.returnMode) ? d.returnMode : "return";
    d.selected = d.commands.some((s) => s.id === d.selected) ? d.selected : null;
    d.selectedFunction = d.definition.some((s) => s.id === d.selectedFunction) ? d.selectedFunction : null;
    if (d.undo !== null && typeof d.undo !== "object") d.undo = null;
    return d;
  }

  function mission(base, p, options = {}) {
    if (p.contentRevision !== REVISION) {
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
      p.contentRevision = REVISION;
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
    p.attempts = (p.attempts || []).filter((a) => a.contentRevision === REVISION);

    const s = scenario(p.phase, p.variant);
    const override = options?.limitOverride ?? base?.limitOverride;
    const limit = Number.isInteger(override) && override > 0 ? override : s.limit;

    const m = {
      ...base,
      lessonNo: LESSON_NO,
      contentRevision: REVISION,
      lessonMode: "v22-town-stage3-scout-return",
      grid: s.grid.slice(),
      startOverride: copy(s.start),
      startDir: s.startDir,
      targetPositions: [],
      required: 0,
      energy: s.energy,
      terrain: null,
      town: {
        version: "2.2",
        diorama: false,
        scout: copy(s.scout)
      },
      worldProps: copy(s.props),
      worldLabels: copy(s.worldLabels),
      allowed: MAIN_ALLOWED.slice(),
      limit,
      fnLimit: s.fnLimit,
      solution: copy(s.referenceMain),
      solutionFn: copy(s.referenceDef),
      routeChoices: [],
      pythonStudio: null,
      functionEnabled: true,
      townVariantTitle: s.variantTitle,
      // Neutral metadata only: never store scout.result here to guarantee zero UI leaks.
      semanticConstraints: {
        capability: "return-value-scout",
        functionName: FUNCTION_NAME,
        towerAt: copy(s.scout.towerAt),
        bridgeAAt: copy(s.bridgeAAt),
        bridgeBAt: copy(s.bridgeBAt),
        goalAt: copy(s.goalAt),
        hiddenOutcomeKeys: HIDDEN_OUTCOMES.map((item) => item.key),
        limit,
        fnLimit: s.fnLimit
      },
      faultDescriptor: null,
      townLessonMeta: {
        title: s.title,
        variantTitle: s.variantTitle,
        start: copy(s.start),
        startDir: s.startDir,
        goalAt: copy(s.goalAt),
        towerAt: copy(s.scout.towerAt),
        bridgeAAt: copy(s.bridgeAAt),
        bridgeBAt: copy(s.bridgeBAt)
      },
      early: {
        v18: true,
        independent: p.phase === "challenge",
        repairing: false,
        requiresUpload: false,
        key: `${REVISION}-${p.phase}-${p.variant}`,
        title: s.title,
        goal: s.goal,
        rule: "先登上瞭望塔，在蓝图函数中用 return look() 返回侦察结果，并在主程序中保存返回值，通过 if/else 分支覆盖两种隐藏路况测验。",
        mainStarter: [],
        functionStarter: [],
        faulty: [],
        phaseLabels: ["双桥峡谷引导岛", "独立峡谷迁移岛"],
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
    p.mastered = E().stateGate(p, REVISION).mastered;
    return m;
  }

  function stepLabel(step, returnMode) {
    const a = step?.action;
    if (a === "move") return "前进";
    if (a === "left") return "左转";
    if (a === "right") return "右转";
    if (a === "look") {
      if (returnMode === "side-effect") return "look() 无返回";
      if (returnMode === "inverted") return "look() 反转";
      return "return look()";
    }
    if (a === "check_road") return step.save === false ? "check_road() 丢弃返回值" : "status = check_road()";
    if (a === "if_branch") return step.cond ? `if ${step.cond}:` : "if ? :";
    return String(a || "");
  }

  function pythonForSimpleAction(action) {
    if (action === "move") return "move()";
    if (action === "left") return "turn_left()";
    if (action === "right") return "turn_right()";
    return `${action}()`;
  }

  function emitSimpleBlock(lines, body, indent, preview) {
    if (!body.length) {
      if (!preview) throw new Error("请先在分支内部添加动作卡片。");
      lines.push(`${indent}pass`);
      return;
    }
    for (const act of body) {
      lines.push(`${indent}${pythonForSimpleAction(act)}`);
    }
  }

  function describeProgram(m, d, preview = false) {
    const defList = Array.isArray(d?.definition) ? d.definition : [];
    const mainList = Array.isArray(d?.commands) ? d.commands : [];
    const mode = RETURN_MODES.includes(d?.returnMode) ? d.returnMode : "return";

    if (!preview && defList.length === 0) {
      throw new Error("请先切换到「蓝图」页签，编写 def check_road(): 函数。");
    }
    if (!preview && mainList.length === 0) {
      throw new Error("主程序还没有卡片，请添加登塔、呼叫函数或分支动作。");
    }

    const lines = [];
    const steps = [];
    const defSteps = [];
    const mainSteps = [];

    lines.push(`def ${FUNCTION_NAME}():`);
    if (defList.length === 0) {
      lines.push("    pass");
    } else {
      for (const item of defList) {
        const startLine = lines.length + 1;
        if (item.action === "look") {
          if (mode === "side-effect") {
            lines.push("    look()");
          } else if (mode === "inverted") {
            lines.push('    if look() == "泡泡":');
            lines.push('        return "安全"');
            lines.push("    else:");
            lines.push('        return "泡泡"');
          } else {
            lines.push("    return look()");
          }
        } else {
          lines.push(`    ${pythonForSimpleAction(item.action)}`);
        }
        const meta = {
          id: `fn-${item.id}`,
          rawId: item.id,
          board: "function",
          action: item.action,
          label: stepLabel(item, mode),
          line: startLine,
          endLine: lines.length
        };
        defSteps.push(meta);
        steps.push(meta);
      }
    }

    lines.push("");

    if (mainList.length === 0) {
      lines.push("# 主程序待添加动作");
    } else {
      for (const item of mainList) {
        const startLine = lines.length + 1;
        if (item.action === "check_road") {
          lines.push(item.save === false ? `${FUNCTION_NAME}()` : `status = ${FUNCTION_NAME}()`);
        } else if (item.action === "if_branch") {
          if (!preview && !item.cond) {
            throw new Error("请先为 if 分支卡片选择一个判断条件。");
          }
          if (!preview && (!item.thenBody?.length || !item.elseBody?.length)) {
            throw new Error("请先补全 if 与 else 两条分支里的移动/转向动作。");
          }
          const condExpr = item.cond || "True";
          lines.push(`if ${condExpr}:`);
          emitSimpleBlock(lines, item.thenBody || [], "    ", preview);
          lines.push("else:");
          emitSimpleBlock(lines, item.elseBody || [], "    ", preview);
        } else {
          lines.push(pythonForSimpleAction(item.action));
        }
        const meta = {
          id: `command-${item.id}`,
          rawId: item.id,
          board: "main",
          action: item.action,
          label: stepLabel(item, mode),
          line: startLine,
          endLine: lines.length
        };
        mainSteps.push(meta);
        steps.push(meta);
      }
    }

    return {
      source: lines.join("\n"),
      lines,
      steps,
      defSteps,
      mainSteps
    };
  }

  function source(m, d, preview = false) {
    return describeProgram(m, d, preview).source;
  }

  function makeActiveBalloon(blockAt) {
    return [{
      id: "B1",
      at: copy(blockAt),
      path: [copy(blockAt)],
      status: "active",
      dir: "E",
      step: 0,
      waitLeft: 0
    }];
  }

  function sameCell(a, b) {
    return Boolean(a && b && Number(a.x) === Number(b.x) && Number(a.y) === Number(b.y));
  }

  function applyOutcomeDecorations(s, rawEvents, outcomeResult) {
    const events = copy(rawEvents || []);
    const lookIdx = events.findIndex((e) => e.type === "town-look");

    if (outcomeResult === "泡泡") {
      const bumpIdx = events.findIndex((e) =>
        e.type === "move" && Number(e.state?.x) === s.bridgeABlockAt.x && Number(e.state?.y) === s.bridgeABlockAt.y
      );

      if (bumpIdx >= 0) {
        const truncated = events.slice(0, bumpIdx + 1);
        for (let i = 0; i < truncated.length; i += 1) {
          const ev = truncated[i];
          ev.state = ev.state || {};
          ev.state.town = ev.state.town || {};
          // Non-leak rule: reveal balloon only at/after look() OR upon hitting Bridge A.
          ev.state.town.balloons = (lookIdx >= 0 && i >= lookIdx) || i === bumpIdx
            ? makeActiveBalloon(s.bridgeABlockAt)
            : [];
        }
        const prev = bumpIdx > 0 ? truncated[bumpIdx - 1].state : { x: s.start.x, y: s.start.y, direction: 0, directionName: s.startDir, energy: s.energy, ticks: 0 };
        const bumpEv = truncated[bumpIdx];
        bumpEv.type = "collision-fail";
        bumpEv.failureKind = "bubble-blocked";
        bumpEv.message = `第 ${bumpEv.line || 1} 行 move()：A 桥被泡泡怪挡路，无法通行！`;
        bumpEv.state = {
          ...bumpEv.state,
          x: prev.x,
          y: prev.y,
          direction: prev.direction,
          directionName: prev.directionName,
          town: {
            ...(bumpEv.state.town || {}),
            balloons: makeActiveBalloon(s.bridgeABlockAt),
            lastFailure: { action: "move", reason: "bubble-blocked" }
          }
        };
        return {
          events: truncated,
          finalState: copy(bumpEv.state),
          error: "A 桥被泡泡怪挡路，必须先调用 check_road() 返回 \"泡泡\" 并改走安全 B 桥！",
          failureCode: "bubble-blocked"
        };
      }

      if (lookIdx >= 0) {
        for (let i = 0; i < events.length; i += 1) {
          events[i].state = events[i].state || {};
          events[i].state.town = events[i].state.town || {};
          events[i].state.town.balloons = i >= lookIdx ? makeActiveBalloon(s.bridgeABlockAt) : [];
        }
      } else {
        for (const ev of events) {
          if (ev.state?.town) ev.state.town.balloons = [];
        }
      }
      return { events, finalState: null, error: null, failureCode: "" };
    }

    for (const ev of events) {
      if (ev.state?.town) ev.state.town.balloons = [];
    }
    return { events, finalState: null, error: null, failureCode: "" };
  }

  function summarizeOutcomeRun(s, outcomeSpec, execResult) {
    const events = execResult.events || [];
    const finalState = execResult.finalState || {};
    const reached = !execResult.error && sameCell(finalState, s.goalAt);
    const lookEvents = events.filter((e) => e.type === "town-look");
    const returnEvents = events.filter((e) => e.type === "function-return" && e.functionReturn?.name === FUNCTION_NAME);
    const visitedBridgeA = events.some((e) => sameCell(e.state, s.bridgeAAt));
    const visitedBridgeB = events.some((e) => sameCell(e.state, s.bridgeBAt));
    const returnValue = returnEvents.length ? returnEvents[returnEvents.length - 1].functionReturn.value : undefined;
    const lookReport = lookEvents.length ? (lookEvents[lookEvents.length - 1].town?.report ?? lookEvents[lookEvents.length - 1].value) : null;
    const moveCount = events.filter((e) => e.type === "move").length;

    let ok = false;
    let failureCode = execResult.failureCode || "";
    let error = execResult.error || "";

    if (outcomeSpec.result === "泡泡") {
      ok = Boolean(!error && reached && visitedBridgeB && !visitedBridgeA);
      if (!ok && !error && !reached) {
        error = "未能穿过安全 B 桥抵达市政厅 R。";
        failureCode = failureCode || "not-reached";
      }
    } else {
      if (!error && reached && visitedBridgeA && !visitedBridgeB) {
        ok = true;
      } else if (!error && reached) {
        ok = false;
        failureCode = "missed-direct-route";
        error = "路况 \"安全\" 时应走直行 A 桥，不能固定绕行 B 桥。";
      } else if (!error) {
        ok = false;
        failureCode = "not-reached";
        error = "路况 \"安全\" 时未能到达市政厅 R。";
      }
    }

    return {
      key: outcomeSpec.key,
      label: outcomeSpec.label,
      result: outcomeSpec.result,
      ok,
      reached,
      lookCount: lookEvents.length,
      lookReport,
      returnValue,
      visitedBridgeA,
      visitedBridgeB,
      moveCount,
      ticks: Number(finalState.ticks || 0),
      failureCode,
      error
    };
  }

  async function runSingleOutcome(m, s, outcomeResult, code, Sk) {
    const runtime = root.CodeQuestPythonRuntime.create({
      Sk,
      initialEnergy: m.energy,
      apiCallLimit: 120,
      languageFeatures: ["functions", "if-else"],
      allowedFunctions: new Set(["move", "turn_left", "turn_right", "look"]),
      town: {
        version: "2.2",
        diorama: false,
        scout: {
          towerAt: copy(s.scout.towerAt),
          result: outcomeResult
        }
      },
      world: {
        grid: m.grid,
        start: copy(m.startOverride),
        startDir: m.startDir,
        required: 0,
        targetPositions: [],
        terrain: null
      }
    });

    let rawEvents = [];
    let rawFinal = {};
    let runtimeError = null;
    try {
      const res = await runtime.compile(code);
      rawEvents = res.events || [];
      rawFinal = res.finalState || {};
    } catch (error) {
      rawEvents = error.partialEvents || [];
      rawFinal = error.partialState || {};
      runtimeError = root.CodeQuestPythonRuntime.friendlyErrorMessage(error);
    }

    const decorated = applyOutcomeDecorations(s, rawEvents, outcomeResult);
    const finalError = runtimeError || decorated.error || null;
    const finalState = decorated.finalState || copy(rawFinal);
    if (finalState.town && !decorated.events.some((e) => e.state?.town?.balloons?.length)) {
      finalState.town.balloons = [];
    }

    return {
      events: decorated.events,
      finalState,
      error: finalError,
      failureCode: decorated.failureCode || ""
    };
  }

  function mapEventsToSteps(events, desc) {
    const callStepById = new Map();
    for (const event of events || []) {
      if (event.type === "function-call" && event.callId !== null && event.callId !== undefined) {
        const caller = desc.mainSteps.find((st) => event.line >= st.line && event.line <= st.endLine) || null;
        if (caller) callStepById.set(event.callId, caller);
      }
    }
    return (events || []).map((event) => {
      const inFn = event.callId !== null && event.callId !== undefined;
      const pool = inFn ? desc.defSteps : desc.mainSteps;
      const step = pool.find((st) => event.line >= st.line && event.line <= st.endLine)
        || desc.steps.find((st) => event.line >= st.line && event.line <= st.endLine)
        || null;
      const caller = inFn ? callStepById.get(event.callId) || null : null;
      return {
        ...event,
        programStep: step?.id || null,
        callProgramStep: caller?.id || null,
        stepLabel: step?.label || ""
      };
    });
  }

  // Strictly 2 declared parameters: compile(m, d, Sk = root.Sk) has .length === 2.
  async function compile(m, d, Sk = root.Sk) {
    const s = resolveScenarioForMission(m);
    const desc = describeProgram(m, d, false);
    const code = desc.source;
    const primaryResult = m?.town?.scout?.result || s.scout.result;

    const primaryExec = await runSingleOutcome(m, s, primaryResult, code, Sk);
    const fixtureResults = [];
    for (const outcomeSpec of HIDDEN_OUTCOMES) {
      const fxExec = await runSingleOutcome(m, s, outcomeSpec.result, code, Sk);
      fixtureResults.push(summarizeOutcomeRun(s, outcomeSpec, fxExec));
    }

    return {
      source: code,
      events: mapEventsToSteps(primaryExec.events, desc),
      finalState: primaryExec.finalState,
      error: primaryExec.error,
      fixtureResults
    };
  }

  function compactTown(t) {
    if (!t) return null;
    return {
      scouted: Boolean(t.scouted),
      balloons: copy(t.balloons || []),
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
      ticks: s.ticks,
      town: compactTown(s.town)
    };
  }

  function buildProgramModel(d) {
    return {
      returnMode: d?.returnMode || "return",
      definition: (d?.definition || []).map((item) => ({ action: item.action })),
      commands: (d?.commands || []).map((item) => ({
        action: item.action,
        save: item.save,
        cond: item.cond || "",
        thenBody: item.thenBody ? item.thenBody.slice() : undefined,
        elseBody: item.elseBody ? item.elseBody.slice() : undefined
      }))
    };
  }

  function assess(m, d, execution, assisted = false) {
    const s = resolveScenarioForMission(m);
    const rawEvents = execution?.events || [];
    const events = rawEvents.map((ev) => ({ ...ev, state: compactState(ev.state) }));
    const fixtureResults = Array.isArray(execution?.fixtureResults) ? copy(execution.fixtureResults) : [];
    const bubbleFx = fixtureResults.find((f) => f.key === "bubble") || null;
    const safeFx = fixtureResults.find((f) => f.key === "safe") || null;

    const primaryOutcome = { key: "primary", result: m?.town?.scout?.result || s.scout.result, label: "当前视野" };
    const primarySummary = summarizeOutcomeRun(s, primaryOutcome, {
      events: rawEvents,
      finalState: execution?.finalState || {},
      error: execution?.error || null
    });

    const fixturesComplete = Boolean(bubbleFx && safeFx);
    const fixturesOk = Boolean(fixturesComplete && bubbleFx.ok && safeFx.ok);

    const hasLook = rawEvents.some((e) => e.type === "town-look");
    const hasReturnEvent = rawEvents.some(
      (e) => e.type === "function-return" && e.functionReturn?.name === FUNCTION_NAME
    );
    const savedStatusVar = rawEvents.some(
      (e) => e.type === "variable" && e.variable?.name === "status" && typeof e.variable?.value === "string"
    );
    const branchUsesStatus = (d?.commands || []).some(
      (c) => c.action === "if_branch" && (c.cond === 'status == "泡泡"' || c.cond === 'status == "安全"')
    );
    const returnValuesDistinct = Boolean(
      bubbleFx && safeFx
      && bubbleFx.returnValue === "泡泡"
      && safeFx.returnValue === "安全"
    );
    const pathsDiverge = Boolean(
      bubbleFx && safeFx
      && bubbleFx.visitedBridgeB && !bubbleFx.visitedBridgeA
      && safeFx.visitedBridgeA && !safeFx.visitedBridgeB
    );

    const worldSuccess = Boolean(
      !execution?.error
      && primarySummary.reached
      && primarySummary.ok
      && fixturesOk
    );
    const conceptSuccess = Boolean(
      hasLook
      && hasReturnEvent
      && savedStatusVar
      && branchUsesStatus
      && returnValuesDistinct
      && pathsDiverge
    );
    const success = Boolean(worldSuccess && conceptSuccess);

    let failure = "";
    if (!success) {
      if (execution?.error) {
        failure = execution.error;
      } else if (!hasLook) {
        failure = "需要先站上瞭望塔并调用 look() 侦察前方岔路。";
      } else if (!hasReturnEvent) {
        failure = "def check_road(): 仅调用了 look() 却没有用 return 把路况字符串返回给主程序。";
      } else if (!savedStatusVar || !branchUsesStatus) {
        failure = "请用 status = check_road() 保存返回值，并在 if 条件中使用 status 决定走向。";
      } else if (bubbleFx && safeFx && (!returnValuesDistinct)) {
        failure = "check_road() 返回的路况字符串与真实 look() 结果不一致，不能反转或篡改返回值。";
      } else if (bubbleFx && !bubbleFx.ok) {
        failure = bubbleFx.error || "隐藏场景「泡泡」验证未通过：固定走 A 桥会撞上泡泡怪。";
      } else if (safeFx && !safeFx.ok) {
        failure = safeFx.error || "隐藏场景「安全」验证未通过：路况安全时应经 A 桥直行抵达 R。";
      } else if (!primarySummary.reached) {
        failure = "未能抵达市政厅 R，请检查分支内的前进和转向步数。";
      } else {
        failure = "返回值分支验证未通过，请确认两种路况分别走向对应的桥梁。";
      }
    }

    const model = buildProgramModel(d);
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
      worldSuccess,
      conceptSuccess,
      success,
      failure,
      source: execution?.source || "",
      events: copy(events),
      fixtureResults,
      fixturesOk,
      returnValueProof: {
        hasLook,
        hasReturnEvent,
        savedStatusVar,
        branchUsesStatus,
        returnValuesDistinct,
        pathsDiverge
      },
      program: [],
      routeProgram: [],
      path: [],
      trace: [],
      programModel: model,
      programVersion: E().canonical(model),
      ruleVersion: E().canonical({
        capability: "return-value-scout",
        returnMode: "return",
        consumerMode: "branch"
      }),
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
      commands: copy(d.commands),
      definition: copy(d.definition),
      returnMode: d.returnMode,
      selected: d.selected,
      selectedFunction: d.selectedFunction,
      nextId: d.nextId
    };
  }

  function parseCompoundValue(rawValue, explicitIndex) {
    if (explicitIndex !== undefined && explicitIndex !== null && explicitIndex !== "") {
      return { stepId: Number(explicitIndex), arg: String(rawValue ?? "") };
    }
    const str = String(rawValue ?? "");
    const sep = str.indexOf(":");
    if (sep < 0) return { stepId: Number(str), arg: "" };
    return {
      stepId: Number(str.slice(0, sep)),
      arg: str.slice(sep + 1)
    };
  }

  function createMainStep(action, nextId) {
    if (action === "check_road") return { id: nextId, action: "check_road", save: true };
    if (action === "if_branch") {
      return { id: nextId, action: "if_branch", cond: "", thenBody: [], elseBody: [] };
    }
    return { id: nextId, action };
  }

  function findTargetStep(list, actionName, index, selectedId) {
    if (index !== undefined && index !== null && index !== "") {
      const num = Number(index);
      const byId = list.find((s) => s.id === num);
      if (byId && (!actionName || byId.action === actionName)) return byId;
      if (Number.isInteger(num) && num >= 0 && num < list.length && (!actionName || list[num].action === actionName)) {
        return list[num];
      }
    }
    const sel = list.find((s) => s.id === selectedId && (!actionName || s.action === actionName));
    if (sel) return sel;
    return list.find((s) => !actionName || s.action === actionName) || null;
  }

  function edit(m, p, { action, field, value, index } = {}) {
    const d = draft(p);
    const mainLimit = Number.isInteger(m?.limit) && m.limit > 0 ? m.limit : DEFAULT_MAIN_LIMIT;
    const fnLimit = Number.isInteger(m?.fnLimit) && m.fnLimit > 0 ? m.fnLimit : DEFAULT_FN_LIMIT;

    if (field === "returnMode") {
      const next = String(value || "");
      if (!RETURN_MODES.includes(next)) return { reset: false, notice: "无效的返回方式。" };
      remember(d);
      d.returnMode = next;
      return { reset: true, notice: "" };
    }

    if (field === "saveReturn") {
      const target = findTargetStep(d.commands, "check_road", index, d.selected);
      if (!target) return { reset: false, notice: "请先添加 check_road() 调用卡片。" };
      remember(d);
      target.save = value !== "discard" && value !== false && value !== "false";
      return { reset: true, notice: "" };
    }

    if (field === "branchCond") {
      const target = findTargetStep(d.commands, "if_branch", index, d.selected);
      if (!target) return { reset: false, notice: "请先添加 if/else 岔路分支卡片。" };
      const cond = String(value ?? "");
      if (!BRANCH_CONDITIONS.includes(cond)) return { reset: false, notice: "无效的分支条件。" };
      remember(d);
      target.cond = cond;
      return { reset: true, notice: "" };
    }

    if (field === "thenBody" || field === "elseBody") {
      const target = findTargetStep(d.commands, "if_branch", index, d.selected);
      if (!target) return { reset: false, notice: "请先添加 if/else 岔路分支卡片。" };
      remember(d);
      target[field] = normalizeBranchBody(value);
      return { reset: true, notice: "" };
    }

    if (action === "select-function") {
      const targetId = Number(value);
      d.selectedFunction = d.selectedFunction === targetId ? null : targetId;
      return { reset: false, notice: "" };
    }

    if (action === "clear-function") {
      remember(d);
      d.definition = [];
      d.selectedFunction = null;
      return { reset: true, notice: "" };
    }

    if (action === "remove-function") {
      const targetId = Number(value);
      remember(d);
      d.definition = d.definition.filter((s) => s.id !== targetId);
      if (d.selectedFunction === targetId) d.selectedFunction = null;
      return { reset: true, notice: "" };
    }

    if (action === "add-function") {
      const norm = normalizeStepAction(value);
      if (!FUNCTION_ALLOWED.includes(norm)) return { reset: false, notice: "蓝图函数内不支持该动作。" };
      remember(d);
      if (d.selectedFunction !== null) {
        const idx = d.definition.findIndex((s) => s.id === d.selectedFunction);
        if (idx >= 0) {
          d.definition[idx] = { id: d.nextId++, action: norm };
          d.selectedFunction = null;
          return { reset: true, notice: "" };
        }
      }
      if (d.definition.length >= fnLimit) {
        return { reset: false, notice: `蓝图函数最多允许 ${fnLimit} 张卡片。` };
      }
      d.definition.push({ id: d.nextId++, action: norm });
      return { reset: true, notice: "" };
    }

    if (action === "undo") {
      if (!d.undo) return { reset: false, notice: "没有可撤销的上一步修改。" };
      const prev = copy(d.undo);
      d.commands = prev.commands || [];
      d.definition = prev.definition || [];
      d.returnMode = prev.returnMode || "return";
      d.selected = prev.selected ?? null;
      d.selectedFunction = prev.selectedFunction ?? null;
      d.nextId = prev.nextId || d.nextId;
      d.undo = null;
      return { reset: true, notice: "" };
    }

    if (action === "select") {
      const targetId = Number(value);
      d.selected = d.selected === targetId ? null : targetId;
      return { reset: false, notice: "" };
    }

    if (action === "clear") {
      remember(d);
      d.commands = [];
      d.selected = null;
      return { reset: true, notice: "" };
    }

    if (action === "remove") {
      const targetId = Number(value);
      remember(d);
      d.commands = d.commands.filter((s) => s.id !== targetId);
      if (d.selected === targetId) d.selected = null;
      return { reset: true, notice: "" };
    }

    if (action === "add") {
      const norm = normalizeStepAction(value);
      if (!MAIN_ALLOWED.includes(norm)) return { reset: false, notice: "不支持的卡片类型。" };
      remember(d);
      if (d.selected !== null) {
        const idx = d.commands.findIndex((s) => s.id === d.selected);
        if (idx >= 0) {
          d.commands[idx] = createMainStep(norm, d.nextId++);
          d.selected = null;
          return { reset: true, notice: "" };
        }
      }
      if (d.commands.length >= mainLimit) {
        return { reset: false, notice: `本关最多使用 ${mainLimit} 张主程序卡片。` };
      }
      d.commands.push(createMainStep(norm, d.nextId++));
      return { reset: true, notice: "" };
    }

    if (action === "branch-then-add" || action === "branch-else-add") {
      const branchKey = action === "branch-then-add" ? "thenBody" : "elseBody";
      const { stepId, arg } = parseCompoundValue(value, index);
      const norm = normalizeStepAction(arg);
      if (!BRANCH_BODY_ALLOWED.includes(norm)) return { reset: false, notice: "分支内仅支持前进、左转、右转。" };
      const target = findTargetStep(d.commands, "if_branch", stepId, d.selected);
      if (!target) return { reset: false, notice: "找不到对应的分支卡片。" };
      if (target[branchKey].length >= MAX_BRANCH_BODY) {
        return { reset: false, notice: `单条分支最多放置 ${MAX_BRANCH_BODY} 步动作。` };
      }
      remember(d);
      target[branchKey].push(norm);
      return { reset: true, notice: "" };
    }

    if (action === "branch-then-pop" || action === "branch-else-pop") {
      const branchKey = action === "branch-then-pop" ? "thenBody" : "elseBody";
      const { stepId } = parseCompoundValue(value, index);
      const target = findTargetStep(d.commands, "if_branch", stepId, d.selected);
      if (!target || target[branchKey].length === 0) return { reset: false, notice: "" };
      remember(d);
      target[branchKey].pop();
      return { reset: true, notice: "" };
    }

    if (action === "branch-then-clear" || action === "branch-else-clear") {
      const branchKey = action === "branch-then-clear" ? "thenBody" : "elseBody";
      const { stepId } = parseCompoundValue(value, index);
      const target = findTargetStep(d.commands, "if_branch", stepId, d.selected);
      if (!target) return { reset: false, notice: "" };
      remember(d);
      target[branchKey] = [];
      return { reset: true, notice: "" };
    }

    return { reset: false, notice: "" };
  }

  function feedback(m, p, attempt) {
    if (!attempt) {
      return "提示：先走到瞭望塔，在「蓝图」页签返回 look()，再在主程序保存返回值并通过 if/else 分支过桥。";
    }
    if (attempt.success) {
      if (attempt.phase === "guided") {
        return "太棒了！check_road() 返回值驱动双桥分支在两种隐藏路况测验下全部通过！点击「下一步：挑战」继续。";
      }
      return "挑战成功！无论是阻塞绕行安全 B 桥还是安全直行 A 桥，程序都能根据 return 值精准选路！";
    }
    return attempt.failure || "尚未完成双路况验证，请核对瞭望塔登塔、return look() 与分支路径。";
  }

  function instantiateMainList(specs, nextIdRef) {
    return (specs || []).map((spec) => {
      const id = nextIdRef.value++;
      if (spec.action === "check_road") {
        return { id, action: "check_road", save: spec.save !== false };
      }
      if (spec.action === "if_branch") {
        return {
          id,
          action: "if_branch",
          cond: spec.cond,
          thenBody: (spec.thenBody || []).slice(),
          elseBody: (spec.elseBody || []).slice()
        };
      }
      return { id, action: spec.action };
    });
  }

  function reference(m, p) {
    const s = resolveScenarioForMission(m);
    const d = draft(p);
    remember(d);
    const nextIdRef = { value: Math.max(1, Number(d.nextId) || 1) };
    d.definition = (s.referenceDef || []).map((spec) => ({ id: nextIdRef.value++, action: spec.action }));
    d.commands = instantiateMainList(s.referenceMain, nextIdRef);
    d.returnMode = "return";
    d.nextId = nextIdRef.value;
    d.selected = null;
    d.selectedFunction = null;
    return d;
  }

  function render(m, p, context = {}) {
    return root.CodeQuestTownLesson20UI.render(m, p, context);
  }

  function builder(m, p, context = {}) {
    return root.CodeQuestTownLesson20UI.builder(m, p, context);
  }

  function map(m, state, context = {}) {
    return root.CodeQuestTownLesson20UI.map(m, state, context);
  }

  const adapter = {
    revision: REVISION,
    LESSON_NO,
    FUNCTION_NAME,
    ACTIONS,
    MAIN_ALLOWED,
    FUNCTION_ALLOWED,
    BRANCH_BODY_ALLOWED,
    RETURN_MODES,
    BRANCH_CONDITIONS,
    HIDDEN_OUTCOMES,
    DEFAULT_MAIN_LIMIT,
    DEFAULT_FN_LIMIT,
    scenario,
    mission,
    draft,
    describeProgram,
    source,
    compile,
    assess,
    record,
    reconcile,
    edit,
    feedback,
    reference,
    render,
    builder,
    map
  };

  root.CodeQuestTownLesson20 = adapter;
  root.CodeQuestStructuredLessons.supersede(LESSON_NO, adapter);
  root.CodeQuestStructuredLessons.registerVariant("2.2", LESSON_NO, adapter);
})(typeof globalThis !== "undefined" ? globalThis : window);
