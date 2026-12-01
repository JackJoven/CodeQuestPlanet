// 归属工单：12 · 阶段 4（规划与协作）（第 30 课：离散时间 · 小镇渡口 · 课程界面 UI）
// PRD 第 5 节对应行：| 30 | 离散时间 | **渡口**：渡船按公开时刻表到站，等它来了再上（`while not ferry_docked(): wait()`） | `ferry_docked`（条件读取，复用第 30 课既有停靠机制） | 每拍重新检查条件，船到当拍上船 | 固定等待拍数；船永远不来时不安全停止 |
(function (root) {
  "use strict";

  const esc = (value) => String(value ?? "").replace(/[&<>"']/g, (c) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[c]);

  const ARROWS = { N: "↑", E: "→", S: "↓", W: "←" };
  const DIR_LABELS = { N: "北", E: "东", S: "南", W: "西" };

  const CONDITION_OPTIONS = [
    ["not_docked_guarded", "not ferry_docked() and steps < max_wait · 安全等船"],
    ["not_docked_break", "not ferry_docked() + break 上限 · 等价安全等船"],
    ["not_docked_unguarded", "not ferry_docked() · 无上限保护（停运死循环反例）"],
    ["docked_only", "ferry_docked() · 条件写反（靠岸才等反例）"],
    ["always", "True · 不看渡船一直等（死等反例）"]
  ];

  const MAX_WAIT_OPTIONS = [
    ["2", "2 拍（上限过小反例）"],
    ["6", "6 拍（安全上限）"],
    ["8", "8 拍（安全上限）"]
  ];

  const BODY_OPTIONS = [
    ["wait", "wait() · 等待 1 拍并推进渡船时刻"],
    ["sense_only", "ferry_docked() · 只读条件不推进拍数（反例）"]
  ];

  const FIXED_WAIT_OPTIONS = Array.from({ length: 6 }, (_, idx) => {
    const n = idx + 1;
    return [String(n), `${n} 拍`];
  });

  const LANDMARK_STYLES = {
    windmill: { fill: "#466e4c", stroke: "#d5f5b0", text: "风" },
    bakery: { fill: "#a84a26", stroke: "#ffd267", text: "烤" },
    house: { fill: "#6e4e35", stroke: "#f0b67d", text: "屋" },
    "house-blue": { fill: "#385b7c", stroke: "#9ed7ff", text: "宅" },
    stall: { fill: "#7d4928", stroke: "#ffd267", text: "摊" },
    crates: { fill: "#593f2a", stroke: "#c7955c", text: "箱" },
    pines: { fill: "#1f5438", stroke: "#7cd196", text: "林" }
  };

  function selectField(field, label, value, options, disabled, emptyLabel = "请选择") {
    const opts = emptyLabel ? [["", emptyLabel], ...options] : options;
    return `<label class="progressive-field"><span>${esc(label)}</span><select data-lesson-field="${esc(field)}" aria-label="${esc(label)}" ${disabled ? "disabled" : ""}>${opts.map(([v, t]) => `<option value="${esc(v)}" ${String(value ?? "") === String(v) ? "selected" : ""}>${esc(t)}</option>`).join("")}</select></label>`;
  }

  function activeTownSnapshot(m, playback, state) {
    const eventTown = playback?.event?.state?.town;
    if (eventTown) return eventTown;
    if (state?.town) return state.town;
    if (root.CodeQuestTownRules && m?.town) return root.CodeQuestTownRules.initialState(m.town);
    return m?.town || { ferry: null };
  }

  function resolveActor(m, state, playback) {
    const live = playback?.event?.state;
    if (live && Number.isFinite(Number(live.x)) && Number.isFinite(Number(live.y))) {
      return {
        x: Number(live.x),
        y: Number(live.y),
        dir: live.directionName || m.startDir || "E",
        ticks: Number(live.ticks || 0)
      };
    }
    if (state && Number.isFinite(Number(state.x)) && Number.isFinite(Number(state.y))) {
      return {
        x: Number(state.x),
        y: Number(state.y),
        dir: state.dir || state.directionName || m.startDir || "E",
        ticks: Number(state.ticks || 0)
      };
    }
    const schedule = m?.town?.ferry?.schedule || [];
    return {
      x: Number(m.startOverride?.x ?? 0),
      y: Number(m.startOverride?.y ?? 0),
      dir: m.startDir || "E",
      ticks: 0,
      dockedDefault: schedule.includes(0)
    };
  }

  function map(m, state = null, playback = null) {
    const size = 26;
    const grid = m.grid || [];
    const width = (grid[0] || "").length * size;
    const height = grid.length * size;
    const town = activeTownSnapshot(m, playback, state);
    const actor = resolveActor(m, state, playback);
    const meta = m.townLessonMeta || {};
    const dock = town.ferry?.dock || meta.dock || null;
    const ferryDocked = town.ferry?.docked !== undefined
      ? Boolean(town.ferry.docked)
      : Boolean(actor.dockedDefault);
    const failedDock = Boolean(
      town.lastFailure?.code === "ferry-not-docked"
      || playback?.event?.failure === "ferry-not-docked"
      || playback?.event?.failureKind === "ferry-not-docked"
    );
    const bridgeSet = new Set((meta.bridges || []).map((b) => `${b.at.x},${b.at.y}`));
    const landmarkByCoord = new Map();
    for (const item of meta.landmarks || []) {
      if (item?.at && item?.kind) landmarkByCoord.set(`${item.at.x},${item.at.y}`, item.kind);
    }

    const cells = grid.flatMap((row, y) => [...row].map((tile, x) => {
      if (tile === "_" || tile === " ") return "";
      const key = `${x},${y}`;
      const rx = x * size + 1;
      const ry = y * size + 1;
      const cx = x * size + size / 2;
      const cy = y * size + size / 2;

      if (tile === "~") {
        return `<g>
          <rect x="${rx}" y="${ry}" width="${size - 2}" height="${size - 2}" rx="4" fill="#1b6ca8" stroke="#6cc9ff" stroke-width="0.9"/>
          <text x="${cx}" y="${y * size + 17}" text-anchor="middle" fill="#c7efff" font-size="9.5" font-weight="700">~</text>
        </g>`;
      }

      const isDock = Boolean(dock && dock.x === x && dock.y === y);
      if (isDock) {
        const fill = failedDock ? "#8f1d2c" : ferryDocked ? "#1c7a56" : "#7c5222";
        const stroke = failedDock ? "#ff7b89" : ferryDocked ? "#69f0ae" : "#fbbf24";
        const statusText = failedDock ? "空!" : ferryDocked ? "船✓" : "离港";
        return `<g>
          <rect x="${rx}" y="${ry}" width="${size - 2}" height="${size - 2}" rx="4" fill="${fill}" stroke="${stroke}" stroke-width="1.6"/>
          <text x="${cx}" y="${y * size + 10.5}" text-anchor="middle" fill="#ffffff" font-size="7" font-weight="800">码</text>
          <text x="${cx}" y="${y * size + 21.5}" text-anchor="middle" fill="#fff4c4" font-size="7.5" font-weight="800">${esc(statusText)}</text>
        </g>`;
      }

      if (tile === "R") {
        return `<g>
          <rect x="${rx}" y="${ry}" width="${size - 2}" height="${size - 2}" rx="4" fill="#6d55b5" stroke="#e4c8ff" stroke-width="1.5"/>
          <text x="${cx}" y="${y * size + 17}" text-anchor="middle" fill="#ffffff" font-size="9.5" font-weight="800">坊</text>
        </g>`;
      }

      if (bridgeSet.has(key)) {
        return `<g>
          <rect x="${rx}" y="${ry}" width="${size - 2}" height="${size - 2}" rx="4" fill="#9c632e" stroke="#ffe09c" stroke-width="1.4"/>
          <text x="${cx}" y="${y * size + 17}" text-anchor="middle" fill="#ffffff" font-size="9.5" font-weight="700">桥</text>
        </g>`;
      }

      const landmarkKind = landmarkByCoord.get(key);
      const landmarkStyle = landmarkKind ? LANDMARK_STYLES[landmarkKind] : null;
      if (landmarkStyle) {
        return `<g>
          <rect x="${rx}" y="${ry}" width="${size - 2}" height="${size - 2}" rx="4" fill="${landmarkStyle.fill}" stroke="${landmarkStyle.stroke}" stroke-width="1"/>
          <text x="${cx}" y="${y * size + 17}" text-anchor="middle" fill="#ffffff" font-size="9" font-weight="700">${landmarkStyle.text}</text>
        </g>`;
      }

      const rules = root.CodeQuestWorldRules;
      const h = rules ? rules.height(m.terrain, { x, y }) : 0;
      const isStart = Boolean(m.startOverride && m.startOverride.x === x && m.startOverride.y === y);
      const isRoad = tile === "s" || tile === "S";
      const fill = isRoad ? "#96723c" : (["#284f49", "#356145", "#47734b"][h] || "#284f49");
      const stroke = isRoad ? 'stroke="#f0cb82" stroke-width="0.9"' : "";
      const label = isStart ? "起" : "";
      return `<g>
        <rect x="${rx}" y="${ry}" width="${size - 2}" height="${size - 2}" rx="4" fill="${fill}" ${stroke}/>
        ${label ? `<text x="${cx}" y="${y * size + 17}" text-anchor="middle" fill="#bfe2ff" font-size="8.5" font-weight="700">${label}</text>` : ""}
      </g>`;
    })).join("");

    const arrow = ARROWS[actor.dir] || "→";
    const dirName = DIR_LABELS[actor.dir] || "东";
    const startDirName = DIR_LABELS[m.startDir] || "东";
    const dockStateLabel = failedDock
      ? "未靠岸踩空"
      : ferryDocked
        ? "渡船已靠岸（可上船）"
        : "渡船离港中（等待中）";

    return `<svg class="early-map progressive-map" viewBox="0 0 ${width} ${height}" role="img" aria-label="${esc(m.early?.title || "第 30 课渡口")}俯视图：第 ${actor.ticks} 拍，${esc(dockStateLabel)}，Nova 位于 (${actor.x},${actor.y}) 朝${dirName}">${cells}<circle cx="${actor.x * size + size / 2}" cy="${actor.y * size + size / 2}" r="9.5" fill="#111d45" stroke="#8be5ff" stroke-width="2"/><text x="${actor.x * size + size / 2}" y="${actor.y * size + size / 2 + 3.5}" text-anchor="middle" fill="#ffffff" font-size="11" font-weight="700">${arrow}</text></svg>
      <p class="early-map-caption">起点朝${esc(startDirName)} · 起=等候位 · 码(船✓/离港)=渡船码头 · 坊=海港面包坊 R · 桥=木桥 · 烤/风/屋/宅/摊/箱/林=海港地标 · 箭头=Nova（${esc(dirName)}）</p>`;
  }

  function renderScheduleDeck(m, state, playback) {
    const town = activeTownSnapshot(m, playback, state);
    const actor = resolveActor(m, state, playback);
    const schedule = m?.town?.ferry?.schedule || m?.townLessonMeta?.schedule || [];
    const docked = town.ferry?.docked !== undefined
      ? Boolean(town.ferry.docked)
      : schedule.includes(actor.ticks);
    const scheduleText = schedule.length ? `第 ${schedule.join("、")} 拍靠岸` : "停运（空时刻表）";
    const dockedText = docked ? "True · 渡船已靠岸" : "False · 离港航行中";
    return `<div class="role-deck" aria-label="渡口时刻表与传感器状态">
      <article>
        <span>公开时刻表 ferry.schedule</span>
        <strong>${esc(scheduleText)} · 隐藏测 0 / 1 / 3 / []</strong>
      </article>
      <article>
        <span>第 ${actor.ticks} 拍 · ferry_docked()</span>
        <strong>${esc(dockedText)}</strong>
      </article>
    </div>`;
  }

  function controls(m, d, running) {
    const off = Boolean(running);
    const f = d.fields;
    return `<fieldset class="progressive-controls" aria-label="离散时间等船与保护设置" ${off ? "disabled" : ""}>
      ${selectField("waitCondition", "while 等船条件", f.waitCondition, CONDITION_OPTIONS, off, "请选择等船条件")}
      ${selectField("maxWait", "最大等待拍数 max_wait", f.maxWait, MAX_WAIT_OPTIONS, off, "请选择上限")}
      ${selectField("whileBody", "while 循环动作", f.whileBody, BODY_OPTIONS, off, "请选择循环动作")}
      ${selectField("fixedWaitCount", "固定等待拍数（仅对比卡片用）", f.fixedWaitCount, FIXED_WAIT_OPTIONS, off, "不用固定等待可不选")}
    </fieldset>`;
  }

  function renderBoardControls(L, step, running) {
    const body = step.body || [];
    const bodyChips = body.map((act, idx) => {
      const info = L.SIMPLE_ACTIONS[act] || { label: act, code: act };
      return `<span class="town-loop-body-chip"><code>${esc(info.code)}</code><button type="button" data-lesson-action="board-body-pop" data-value="${step.commandId}:${idx}" aria-label="移除上船内第 ${idx + 1} 步" ${running ? "disabled" : ""}>×</button></span>`;
    }).join("");
    const addButtons = L.BOARD_BODY_ALLOWED.map((act) => {
      const info = L.SIMPLE_ACTIONS[act];
      return `<button type="button" data-lesson-action="board-body-add" data-value="${step.commandId}:${act}" ${running || body.length >= L.MAX_BOARD_BODY ? "disabled" : ""}>+${esc(info.label)}</button>`;
    }).join("");
    return `<div class="town-loop-controls">
      <div class="town-loop-body">${bodyChips || '<span class="early-note">点下方 + 编排靠岸后的路线与完成送达</span>'}</div>
      <div class="town-loop-adds">${addButtons}</div>
    </div>`;
  }

  function builder(m, p, { running = false, playback = null, state = null, notice = "" } = {}) {
    const L = root.CodeQuestTownLesson30;
    const d = L.draft(p);
    const desc = L.program(m, d, true);
    const limit = Number.isInteger(m?.limit) && m.limit > 0 ? m.limit : L.LIMIT;
    const event = playback?.event || null;
    const town = activeTownSnapshot(m, playback, state);
    const actor = resolveActor(m, state, playback);
    const docked = town.ferry?.docked !== undefined
      ? Boolean(town.ferry.docked)
      : (m.town?.ferry?.schedule || []).includes(actor.ticks);

    const paletteCards = [
      ["while_wait", "条件等船", "while 条件: wait()", true],
      ["if_docked", "靠岸才上船", "if ferry_docked(): ...", true],
      ["move", "前进", "move()", false],
      ["left", "左转", "turn_left()", false],
      ["right", "右转", "turn_right()", false],
      ["wait", "等一拍", "wait()", false],
      ["fixed_wait", "固定等 N 拍", "for _ in range(n): wait()", true],
      ["finish", "完成送达", "finish_mission()", true]
    ];

    const palette = paletteCards.map(([action, name, hint, isLogic]) => (
      `<button class="command-button${isLogic ? " is-logic" : ""}" data-lesson-action="add" data-value="${action}" type="button" ${running || (d.commands.length >= limit && d.selected === null) ? "disabled" : ""}><strong>${esc(name)}</strong><small>${esc(hint)}</small></button>`
    )).join("");

    const list = desc.steps.map((step) => {
      const multiline = step.code.includes("\n");
      const isCurrent = event?.programStep === step.id;
      const extra = step.kind === "if_docked" ? renderBoardControls(L, step, running) : "";
      return `<li data-program-step="${esc(step.id)}" class="program-chip${step.commandId === d.selected ? " is-replacing" : ""}${isCurrent ? " is-current" : ""}"${isCurrent ? ' aria-current="step"' : ""}>
        <div class="program-command-summary"><span>${step.index + 1}</span><div><strong>${esc(step.label)}</strong>${multiline ? `<div style="font-family:monospace;font-size:.76rem;line-height:1.45;white-space:pre-wrap;color:#cde8ff;margin-top:2px;">${esc(step.code)}</div>` : ""}</div></div>
        <button class="program-replace" data-lesson-action="select" data-value="${step.commandId}" type="button" ${running ? "disabled" : ""}>替换</button>
        <button class="program-remove" data-lesson-action="remove" data-value="${step.commandId}" type="button" aria-label="移除第 ${step.index + 1} 条" ${running ? "disabled" : ""}>×</button>
        ${extra}
      </li>`;
    }).join("");

    const ferryStateTag = town.lastFailure?.code === "ferry-not-docked"
      ? "未靠岸踩空 ×"
      : docked
        ? "渡船已靠岸 ✓"
        : "渡船离港中";
    const stats = `第 ${actor.ticks} 拍 · ${ferryStateTag} · Nova (${actor.x},${actor.y}) 朝${DIR_LABELS[actor.dir] || "东"}`;
    const liveMsg = event ? `<p class="parameter-live-flow" role="status">${esc(event.message)}</p>` : "";
    const noticeMsg = notice ? `<p class="early-feedback" role="status">${esc(notice)}</p>` : "";

    return {
      palette,
      list,
      definition: "",
      hideFunctionTab: true,
      functionTabLabel: "渡口时序",
      count: d.commands.length,
      replacing: d.selected !== null,
      undo: Boolean(d.undo || d.commands.length),
      feedback: `<span class="parameter-state" aria-live="polite">${esc(stats)}</span>${liveMsg}${noticeMsg}`
    };
  }

  function renderFixtureTable(fixtureResults) {
    if (!Array.isArray(fixtureResults) || !fixtureResults.length) return "";
    const rows = fixtureResults.map((fx) => {
      const arrivalText = fx.schedule?.length ? `第 ${fx.schedule.join("/")} 拍` : "永不到站 []";
      const behaviorText = fx.shouldBoard
        ? `等 ${fx.actualWaits} 拍 · ${fx.boardedWhileDocked ? `第 ${fx.boardTick} 拍上船` : "未成功上船"}`
        : fx.infiniteLoop
          ? "死循环超时"
          : fx.ferryNotDocked
            ? "踩空落水"
            : `等 ${fx.actualWaits} 拍安全停住`;
      const verdict = fx.passed
        ? { cls: "is-ok", text: "通过 ✓" }
        : fx.errorCode === "ferry-not-docked"
          ? { cls: "is-bad", text: "未靠岸踩空 ×" }
          : fx.infiniteLoop || fx.errorCode === "infinite-loop"
            ? { cls: "is-bad", text: "死循环已拦截 ×" }
            : fx.errorCode === "wrong-wait-count"
              ? { cls: "is-bad", text: "等待拍数不符 ×" }
              : { cls: "is-bad", text: "未通过 ×" };
      return `<div>
        <span>${esc(fx.label)}</span>
        <strong>${esc(arrivalText)}</strong>
        <strong>${esc(behaviorText)}</strong>
        <b class="${verdict.cls}">${esc(verdict.text)}</b>
      </div>`;
    }).join("");

    return `<div class="early-call-table" aria-label="多时刻表与停运安全验证结果">
      <div class="early-call-head"><span>验证时刻表</span><strong>到站时刻</strong><strong>实测表现</strong><b>结果</b></div>
      ${rows}
    </div>`;
  }

  function evidence(attempt) {
    if (!attempt) return "";
    const t = attempt.town || {};
    const statusLabel = attempt.success
      ? "核心证据成立"
      : attempt.worldSuccess
        ? "隐藏时刻表未全过"
        : "继续调整";
    const scheduleStr = Array.isArray(t.schedule) && t.schedule.length ? t.schedule.join("、") : "—";
    const summaryText = `主渡口 [${scheduleStr}]：等 ${t.actualWaits ?? 0}/${t.expectedWaits ?? "—"} 拍 · 上船拍 ${t.boardTick ?? "—"} · 检查 ferry_docked() ${t.ferryChecks ?? 0} 次`;
    return `<details class="early-result early-evidence-disclosure" ${attempt.success ? "" : "open"}>
      <summary><span>运行记录</span><strong>${esc(statusLabel)}</strong></summary>
      <div class="early-evidence-body">
        <p>${esc(attempt.failure || "主渡口与 0 / 1 / 3 拍及停运 [] 全部按离散时间规则通过验证！")}</p>
        <p>${esc(summaryText)}</p>
        ${renderFixtureTable(attempt.fixtureResults)}
        <ol class="early-trace">${(attempt.events || []).slice(-16).map((item) => `<li>${esc(item.stepLabel || "渡口")}：${esc(item.message)}</li>`).join("")}</ol>
      </div>
    </details>`;
  }

  function render(m, p, { storage = "", running = false, playback = null, state = null } = {}) {
    const L = root.CodeQuestTownLesson30;
    const d = L.draft(p);
    const gate = root.CodeQuestEvidence.stateGate(p, L.revision);
    const latest = (p.attempts || []).at(-1);
    const attempt = latest?.challengeKey === m.early.key ? latest : null;
    const desc = L.program(m, d, true);
    const meta = m.townLessonMeta || {};
    const doneCount = [gate.guided, gate.transfer].filter(Boolean).length;

    return `<div class="early-heading"><h2>${esc(m.early.title)}</h2><span class="early-badge">${gate.mastered ? "已掌握" : "第 30 课 · 离散时间"}</span></div>
      <nav class="early-phases" aria-label="本课阶段">${[["guided", m.early.phaseLabels[0], gate.guided], ["challenge", m.early.phaseLabels[1], gate.transfer]].map(([phase, label, done], i) => `<button type="button" data-early-action="${phase}" aria-pressed="${p.phase === phase}" ${running || (phase === "challenge" && !gate.guided) ? "disabled" : ""}><span>${i + 1}</span>${esc(label)}${done ? " ✓" : ""}</button>`).join("")}</nav>
      <p class="early-goal">${esc(m.early.goal)}</p>
      <p class="foundation-rule">${esc(m.early.rule)}</p>
      <p class="early-note">${esc(meta.variantTitle || "")} · 同一程序将同步测试 0 / 1 / 3 拍靠岸与停运（[]）4 组隐藏时刻表。</p>
      ${renderScheduleDeck(m, state, playback)}
      ${controls(m, d, running)}
      <div class="parameter-support">
        ${p.phase === "guided" && gate.guided ? `<button type="button" class="early-primary" data-early-action="challenge" ${running ? "disabled" : ""}>下一步：${esc(m.early.phaseLabels[1])} →</button>` : p.phase === "challenge" ? `<div class="early-options"><button type="button" data-early-action="next" ${running ? "disabled" : ""}>${gate.mastered ? "再练一座渡口（可选）" : "换一个等价渡口"}</button></div>` : ""}
        <details class="early-help-details"><summary>需要帮助？</summary>
          <button type="button" data-early-action="hint" ${running || p.hintLevel >= 3 ? "disabled" : ""}>提示 ${Math.min(3, (p.hintLevel || 0) + 1)}</button>
          ${p.hintLevel ? `<p class="early-hint">${esc(m.early.hints[p.hintLevel - 1])}</p>` : ""}
          ${p.assisted ? '<p class="early-feedback">已使用强提示（查看提示 3 或参考程序）。独立掌握请在迁移阶段“换一个等价渡口”后独立通过。</p>' : ""}
        </details>
        <details class="parameter-code"><summary>查看 Python</summary><pre>${(desc.source || "# 先选好等船条件与动作，再从左侧加入条件等船和靠岸才上船卡片").split("\n").map((text, i) => `<span class="${playback?.event?.line === i + 1 ? "is-active" : ""}">${esc(text) || " "}</span>`).join("")}</pre>${desc.source.includes("?") ? '<p class="early-note">代码里的问号 ? 表示还有设置未选好，补齐即可运行。</p>' : ""}</details>
        <details class="parameter-overview" open><summary>渡口俯视图与实时停靠状态</summary>${map(m, state, playback)}</details>
        <small class="early-storage">${esc(storage || "自动保存")}</small>
      </div>
      ${evidence(attempt)}
      <details class="early-mastery"><summary>学习进度 · ${doneCount}/2${gate.mastered ? " · 已掌握" : ""}</summary><ul><li>${gate.guided ? "✓" : "○"} ${esc(m.early.phaseLabels[0])}</li><li>${gate.transfer ? "✓" : "○"} ${esc(m.early.phaseLabels[1])}</li></ul>${gate.mastered ? "<p>已掌握：你已能用带上限保护的离散时间循环安全应对任意渡船时刻表与停运边界。</p>" : ""}</details>`;
  }

  root.CodeQuestTownLesson30UI = { render, builder, map };
})(typeof globalThis !== "undefined" ? globalThis : window);
