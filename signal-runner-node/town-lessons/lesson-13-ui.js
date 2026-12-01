// 归属工单：09 · 阶段 2 其余课（第 13 课：if 条件 · 熟麦收割界面 UI）
// PRD 第 5 节对应行：| 13 | if | **收割**：熟了才割，没熟跳过 | `is_ripe` `harvest` | 每块田执行一次 `is_ripe`，真时 `harvest`、假时不割 | 不判断全割（产生 `wasted`） |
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

  // 严格禁止在初始 2D 俯视图中泄露麦田熟/青答案：所有未收割/未枯萎的麦田统一显示相同的“麦”标记
  const PLOT_MARKS = {
    planted: { text: "麦", fill: "#3c6e37", stroke: "#8fe368" },
    growing: { text: "麦", fill: "#3c6e37", stroke: "#8fe368" },
    ripe: { text: "麦", fill: "#3c6e37", stroke: "#8fe368" },
    unripe: { text: "麦", fill: "#3c6e37", stroke: "#8fe368" },
    seeded: { text: "苗", fill: "#287d4f", stroke: "#7ae84f" },
    empty: { text: "空", fill: "#6e4628", stroke: "#b7885a" },
    harvested: { text: "收", fill: "#8c6b1c", stroke: "#ffd24a" },
    wasted: { text: "枯", fill: "#695e50", stroke: "#a6967c" }
  };

  const LANDMARK_STYLES = {
    windmill: { fill: "#466e4c", stroke: "#d5f5b0", text: "风" },
    bakery: { fill: "#a84a26", stroke: "#ffd267", text: "烤" },
    house: { fill: "#6e4e35", stroke: "#f0b67d", text: "屋" },
    "house-blue": { fill: "#385b7c", stroke: "#9ed7ff", text: "宅" },
    stall: { fill: "#7d4928", stroke: "#ffd267", text: "摊" },
    canal: { fill: "#1c7aa1", stroke: "#82e5ff", text: "渠" },
    pines: { fill: "#1f5438", stroke: "#7cd196", text: "林" },
    crates: { fill: "#593f2a", stroke: "#c7955c", text: "箱" }
  };

  const COND_OPTIONS = [
    ["is_ripe()", "is_ripe() · 麦子熟了"],
    ["not is_ripe()", "not is_ripe() · 麦子没熟"]
  ];

  let stylesInstalled = false;
  let guardInstalled = false;

  function ensureBrowserSetup() {
    if (typeof document === "undefined") return;

    if (!stylesInstalled && document.head && !document.getElementById("town-lesson-13-style")) {
      const style = document.createElement("style");
      style.id = "town-lesson-13-style";
      style.textContent = `
        .student-page .program-list:has(.town-loop-chip),
        .student-page .program-list:has(.town-if-chip) {
          max-height: 460px;
        }
        .student-page .program-chip.town-loop-chip,
        .student-page .program-chip.town-if-chip {
          align-items: start;
          padding: 8px;
          gap: 6px;
        }
        .student-page .program-chip.town-loop-chip .program-replace,
        .student-page .program-chip.town-if-chip .program-replace {
          top: 22px;
          transform: translateY(-50%);
        }
        .student-page .town-loop-controls,
        .student-page .town-if-controls {
          grid-column: 1 / -1;
          display: grid;
          gap: 7px;
          margin-top: 2px;
          padding: 8px;
          border-radius: 6px;
          border: 1px solid rgba(125, 224, 255, 0.28);
          background: rgba(7, 21, 58, 0.56);
          cursor: default;
          min-width: 0;
        }
        .student-page .town-loop-count-field,
        .student-page .town-if-cond-field {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 8px;
          font-size: 0.78rem;
          color: #dbeaff;
        }
        .student-page .program-chip .town-loop-controls span,
        .student-page .program-chip .town-if-controls span {
          width: auto;
          height: auto;
          display: inline;
          border-radius: 0;
          background: transparent;
          color: #a9e4ff;
          font-size: 0.76rem;
          font-weight: 700;
        }
        .student-page .town-loop-count-field select,
        .student-page .town-if-cond-field select {
          min-height: 30px;
          min-width: 118px;
          padding: 3px 8px;
          border: 1px solid rgba(125, 224, 255, 0.45);
          border-radius: 6px;
          background: #102d6e;
          color: #ffffff;
          font: inherit;
          font-size: 0.78rem;
        }
        .student-page .town-loop-body-list {
          list-style: none;
          margin: 0;
          padding: 0;
          display: grid;
          gap: 5px;
        }
        .student-page .town-loop-body-item {
          display: grid;
          grid-template-columns: minmax(0, 1fr) auto;
          align-items: center;
          gap: 6px;
          padding: 5px 8px;
          border-radius: 5px;
          background: rgba(255, 255, 255, 0.09);
          font-size: 0.78rem;
          min-width: 0;
        }
        .student-page .town-loop-body-item.is-current {
          outline: 2px solid var(--cq-gold, #ffd267);
          background: #315999;
        }
        .student-page .town-loop-body-item em {
          font-style: normal;
          color: #f4f8ff;
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
        }
        .student-page .town-loop-body-item code {
          color: #8be5ff;
          font-size: 0.74rem;
        }
        .student-page .town-loop-body-sub {
          grid-column: 1 / -1;
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 6px;
          flex-wrap: wrap;
        }
        .student-page .town-loop-body-empty {
          padding: 6px 8px;
          border: 1px dashed rgba(142, 233, 255, 0.42);
          border-radius: 5px;
          color: #b7d3f7;
          font-size: 0.75rem;
          text-align: center;
        }
        .student-page .program-chip .town-loop-body-remove {
          flex: 0 0 auto;
          width: 24px;
          height: 24px;
          min-height: 24px;
          border-radius: 50%;
          border: 0;
          background: rgba(255, 255, 255, 0.16);
          color: #e6f0ff;
          font-size: 0.85rem;
          line-height: 1;
        }
        .student-page .town-loop-add-row {
          display: flex;
          flex-wrap: wrap;
          gap: 5px;
        }
        .student-page .program-chip .town-loop-add-btn {
          width: auto;
          height: auto;
          min-height: 30px;
          padding: 4px 8px;
          border-radius: 6px;
          border: 1px solid rgba(125, 224, 255, 0.45);
          background: #1b4b9e;
          color: #ffffff;
          font-size: 0.75rem;
          font-weight: 700;
          line-height: 1.2;
        }
        .student-page .program-chip .town-loop-add-btn:hover:not(:disabled) {
          background: #2762c7;
        }
        .student-page .program-chip .town-loop-add-btn:disabled {
          opacity: 0.45;
          cursor: not-allowed;
        }
        .town-map-legend {
          margin: 6px 0 0;
          font-size: 0.78rem;
          color: var(--cq-muted);
          text-align: center;
        }
      `;
      document.head.appendChild(style);
      stylesInstalled = true;
    }

    if (!guardInstalled) {
      const programList = document.getElementById("programList");
      if (programList) {
        programList.addEventListener("click", (event) => {
          const inControls = event.target.closest(".town-loop-controls, .town-if-controls");
          if (inControls && !event.target.closest("button[data-lesson-action]")) {
            event.stopPropagation();
          }
        });
        guardInstalled = true;
      }
    }
  }

  function resolveTownState(m, playback) {
    return playback?.event?.state?.town || m.town || { plots: [] };
  }

  function resolveActor(m, state, playback) {
    const live = playback?.event?.state;
    if (live && Number.isInteger(live.x) && Number.isInteger(live.y)) {
      return {
        x: live.x,
        y: live.y,
        dir: live.directionName || m.startDir
      };
    }
    if (state && Number.isInteger(state.x) && Number.isInteger(state.y)) {
      return {
        x: state.x,
        y: state.y,
        dir: state.dir || m.startDir
      };
    }
    return {
      x: m.startOverride.x,
      y: m.startOverride.y,
      dir: m.startDir
    };
  }

  function map(m, state, playback = null) {
    const size = 26;
    const rules = root.CodeQuestWorldRules;
    const town = resolveTownState(m, playback);
    const plots = town.plots || [];
    const actor = resolveActor(m, state, playback);
    const plotAt = new Map(plots.map((plot) => [`${plot.at.x},${plot.at.y}`, plot]));
    const landmarkByCoord = new Map();
    for (const item of m.townLessonMeta?.landmarks || []) {
      if (item?.at && item?.kind) landmarkByCoord.set(`${item.at.x},${item.at.y}`, item.kind);
    }

    const cells = m.grid.flatMap((row, y) => [...row].map((tile, x) => {
      if (tile === "_" || tile === " ") return "";
      const key = `${x},${y}`;
      const plot = plotAt.get(key);
      const isStart = x === m.startOverride.x && y === m.startOverride.y;
      const landmarkKind = landmarkByCoord.get(key);

      if (tile === "~") {
        const isBridge = landmarkKind === "plank-bridge";
        const fill = isBridge ? "#9b6b38" : "#1b6ca8";
        const stroke = isBridge ? "#f0cb82" : "#6cc9ff";
        const label = isBridge ? "桥" : "~";
        return `<g><rect x="${x * size + 1}" y="${y * size + 1}" width="24" height="24" rx="3" fill="${fill}" stroke="${stroke}" stroke-width="1"/><text x="${x * size + 13}" y="${y * size + 17}" text-anchor="middle" fill="#fff5e0" font-size="9" font-weight="700">${label}</text></g>`;
      }

      if (plot) {
        // 严格只看 plot.state，不读取 plot.ripe，保证未收割前俯视图中所有麦田外观完全一致
        const mark = PLOT_MARKS[plot.state] || PLOT_MARKS.planted;
        return `<g><rect x="${x * size + 1}" y="${y * size + 1}" width="24" height="24" rx="3" fill="${mark.fill}" stroke="${mark.stroke}" stroke-width="1.5"/><text x="${x * size + 13}" y="${y * size + 17}" text-anchor="middle" fill="#ffffff" font-size="9" font-weight="700">${mark.text}</text></g>`;
      }

      const style = landmarkKind ? LANDMARK_STYLES[landmarkKind] : null;
      if (style) {
        return `<g><rect x="${x * size + 1}" y="${y * size + 1}" width="24" height="24" rx="3" fill="${style.fill}" stroke="${style.stroke}" stroke-width="1"/><text x="${x * size + 13}" y="${y * size + 17}" text-anchor="middle" fill="#ffffff" font-size="9" font-weight="700">${style.text}</text></g>`;
      }

      const h = rules ? rules.height(m.terrain, { x, y }) : 0;
      const fill = tile === "#"
        ? "#5b6470"
        : (tile === "s" || tile === "S")
          ? "#8b6f3d"
          : (["#284f49", "#345e45", "#446e4b"][h] || "#284f49");
      const stroke = (tile === "s" || tile === "S") ? 'stroke="#d8b878" stroke-width="0.9"' : "";
      const text = tile === "#" ? "箱" : isStart ? "起" : "";
      const textColor = "#e7f4ee";
      return `<g><rect x="${x * size + 1}" y="${y * size + 1}" width="24" height="24" rx="3" fill="${fill}" ${stroke}/>${text ? `<text x="${x * size + 13}" y="${y * size + 17}" text-anchor="middle" fill="${textColor}" font-size="9" font-weight="700">${text}</text>` : ""}</g>`;
    })).join("");

    const arrow = ARROWS[actor.dir] || "→";
    const startLabel = DIR_LABELS[m.startDir] || m.startDir;
    const width = m.grid[0].length * size;
    const height = m.grid.length * size;

    return `<svg class="early-map parameter-map" viewBox="0 0 ${width} ${height}" role="img" aria-label="麦田俯视图：共 ${plots.length} 块麦田，起点朝${startLabel}；俯视图不预先标明熟度，用 is_ripe() 检查后收割，标记为麦、收、枯。">${cells}<circle cx="${actor.x * size + 13}" cy="${actor.y * size + 13}" r="10.5" fill="#111d45" stroke="#8be5ff" stroke-width="2"/><text x="${actor.x * size + 13}" y="${actor.y * size + 17}" text-anchor="middle" fill="#ffffff" font-size="12" font-weight="700">${arrow}</text></svg><p class="town-map-legend">起点朝${esc(startLabel)} · 标记：麦=麦田（熟度需用 is_ripe() 检查） · 收=已收割 · 枯=误割枯草 · ~=水渠 · 桥=木板桥 · 箭头=Nova</p>`;
  }

  function condSelect(field, ariaLabel, value, disabled) {
    const opts = [["", "请选择条件"], ...COND_OPTIONS]
      .map(([v, label]) => `<option value="${esc(v)}" ${value === v ? "selected" : ""}>${esc(label)}</option>`)
      .join("");
    return `<select data-lesson-field="${esc(field)}" aria-label="${esc(ariaLabel)}" ${disabled ? "disabled" : ""}>${opts}</select>`;
  }

  function renderRepeatCard(L, item, index, d, running, event) {
    const isSelected = item.id === d.selected;
    const stepId = `command-${item.id}`;
    const isCurrent = event?.programStep === stepId;
    const bodyFull = (item.body || []).length >= L.MAX_LOOP_BODY;
    const countLabel = Number.isInteger(item.count) ? `${item.count} 次` : "（未设次数）";

    const countOptions = Array.from({ length: 12 }, (_, idx) => {
      const n = idx + 1;
      return `<option value="${n}" ${item.count === n ? "selected" : ""}>${n}</option>`;
    }).join("");

    const bodyRows = (item.body || []).length
      ? item.body.map((b, bi) => {
        const bodyKey = `${item.id}:${b.id}`;
        const bodyCurrent = event?.loopBodyStep === bodyKey;
        if (b.action === "if_harvest") {
          const condDisplay = b.cond || "?";
          return `<li class="town-loop-body-item${bodyCurrent ? " is-current" : ""}">
            <em>${bi + 1}. 条件收割 <code>if ${esc(condDisplay)}: harvest()</code></em>
            <button type="button" class="town-loop-body-remove" data-lesson-action="remove-loop-cmd" data-value="${bodyKey}" aria-label="删除循环体第 ${bi + 1} 步 条件收割" ${running ? "disabled" : ""}>×</button>
            <div class="town-loop-body-sub">
              <span>条件</span>
              ${condSelect(`loopCond-${bodyKey}`, `第 ${index + 1} 条循环体第 ${bi + 1} 步判断条件`, b.cond || "", running)}
            </div>
          </li>`;
        }
        return `<li class="town-loop-body-item${bodyCurrent ? " is-current" : ""}">
          <em>${bi + 1}. ${esc(L.BODY_ACTIONS[b.action])} <code>${esc(L.CODE_MAP[b.action])}</code></em>
          <button type="button" class="town-loop-body-remove" data-lesson-action="remove-loop-cmd" data-value="${bodyKey}" aria-label="删除循环体第 ${bi + 1} 步 ${esc(L.BODY_ACTIONS[b.action])}" ${running ? "disabled" : ""}>×</button>
        </li>`;
      }).join("")
      : `<li class="town-loop-body-empty">点击下方按钮加入循环体动作</li>`;

    const addButtons = [
      ["move", "+前进"],
      ["left", "+左转"],
      ["right", "+右转"],
      ["if_harvest", "+条件收割"],
      ["harvest", "+直接收割"]
    ].map(([act, text]) => (
      `<button type="button" class="town-loop-add-btn" data-lesson-action="add-loop-cmd" data-value="${item.id}:${act}" ${bodyFull || running ? "disabled" : ""}>${text}</button>`
    )).join("");

    return `<li data-program-step="${stepId}" class="program-chip town-loop-chip${isSelected ? " is-replacing" : ""}${isCurrent ? " is-current" : ""}" ${isCurrent ? 'aria-current="step"' : ""}>
      <div class="program-command-summary"><span>${index + 1}</span><strong>重复 ${countLabel}</strong></div>
      <button class="program-replace" data-lesson-action="select" data-value="${item.id}" aria-label="替换第 ${index + 1} 条重复卡片" ${running ? "disabled" : ""}>替换</button>
      <button class="program-remove" data-lesson-action="remove" data-value="${item.id}" aria-label="移除第 ${index + 1} 条重复卡片" ${running ? "disabled" : ""}>×</button>
      <div class="town-loop-controls">
        <label class="town-loop-count-field">
          <span>重复次数</span>
          <select data-lesson-field="loopCount-${item.id}" aria-label="第 ${index + 1} 条重复次数" ${running ? "disabled" : ""}>
            <option value="">请选择</option>
            ${countOptions}
          </select>
        </label>
        <ol class="town-loop-body-list" aria-label="第 ${index + 1} 条循环体动作">${bodyRows}</ol>
        <div class="town-loop-add-row" role="group" aria-label="向循环体加入动作">${addButtons}</div>
      </div>
    </li>`;
  }

  function renderIfCard(item, index, d, running, event) {
    const isSelected = item.id === d.selected;
    const stepId = `command-${item.id}`;
    const isCurrent = event?.programStep === stepId;
    const condDisplay = item.cond || "?";
    return `<li data-program-step="${stepId}" class="program-chip town-if-chip${isSelected ? " is-replacing" : ""}${isCurrent ? " is-current" : ""}" ${isCurrent ? 'aria-current="step"' : ""}>
      <div class="program-command-summary"><span>${index + 1}</span><strong>条件收割 · if ${esc(condDisplay)}: harvest()</strong></div>
      <button class="program-replace" data-lesson-action="select" data-value="${item.id}" aria-label="替换第 ${index + 1} 条条件收割卡片" ${running ? "disabled" : ""}>替换</button>
      <button class="program-remove" data-lesson-action="remove" data-value="${item.id}" aria-label="移除第 ${index + 1} 条条件收割卡片" ${running ? "disabled" : ""}>×</button>
      <div class="town-if-controls">
        <label class="town-if-cond-field">
          <span>判断条件</span>
          ${condSelect(`ifCond-${item.id}`, `第 ${index + 1} 条条件收割判断条件`, item.cond || "", running)}
        </label>
      </div>
    </li>`;
  }

  function renderSimpleCard(L, item, index, d, running, event) {
    const isSelected = item.id === d.selected;
    const stepId = `command-${item.id}`;
    const isCurrent = event?.programStep === stepId;
    const label = `${L.ACTIONS[item.action]} · ${L.CODE_MAP[item.action]}`;
    return `<li data-program-step="${stepId}" class="program-chip${isSelected ? " is-replacing" : ""}${isCurrent ? " is-current" : ""}" ${isCurrent ? 'aria-current="step"' : ""}>
      <div class="program-command-summary"><span>${index + 1}</span><strong>${esc(label)}</strong></div>
      <button class="program-replace" data-lesson-action="select" data-value="${item.id}" aria-label="替换第 ${index + 1} 条 ${esc(label)}" ${running ? "disabled" : ""}>替换</button>
      <button class="program-remove" data-lesson-action="remove" data-value="${item.id}" aria-label="移除第 ${index + 1} 条 ${esc(label)}" ${running ? "disabled" : ""}>×</button>
    </li>`;
  }

  function builder(m, p, { running = false, playback = null, state = null, notice = "" } = {}) {
    ensureBrowserSetup();
    const L = root.CodeQuestTownLesson13;
    const d = L.draft(p);
    const limit = Number.isInteger(m?.limit) && m.limit > 0 ? m.limit : L.DEFAULT_LIMIT;
    const event = playback?.event || null;

    const cards = [
      ["move", "前进", "move()", false],
      ["left", "左转", "turn_left()", false],
      ["right", "右转", "turn_right()", false],
      ["harvest", "直接收割", "harvest() · 误割青苗会枯草", false],
      ["if_harvest", "条件收割", "if 条件: harvest()", true],
      ["repeat", "重复", "for _ in range(n):", true]
    ];
    const paletteFull = d.commands.length >= limit && d.selected === null;
    const palette = cards.map(([action, name, code, isLogic]) => (
      `<button class="command-button${isLogic ? " is-logic" : ""}" data-lesson-action="add" data-value="${action}" type="button" ${running || paletteFull ? "disabled" : ""}><strong>${esc(name)}</strong><small>${esc(code)}</small></button>`
    )).join("");

    const list = d.commands.map((item, index) => {
      if (item.action === "repeat") return renderRepeatCard(L, item, index, d, running, event);
      if (item.action === "if_harvest") return renderIfCard(item, index, d, running, event);
      return renderSimpleCard(L, item, index, d, running, event);
    }).join("");

    const liveTown = resolveTownState(m, playback);
    const plots = liveTown.plots || [];
    const harvested = plots.filter((plot) => plot.state === "harvested").length;
    const wasted = plots.filter((plot) => plot.state === "wasted").length;
    const wheat = Number(liveTown.inventory?.wheat || 0);
    const actor = resolveActor(m, state, playback);
    // 不展示 ripeCount，防止在运行前泄露答案
    const stats = `小麦 ${wheat} 束 · 已收割 ${harvested} 块${wasted ? ` · 枯草 ${wasted} 块` : ""} · 农田共 ${plots.length} 块 · 朝${DIR_LABELS[actor.dir] || "—"}`;

    return {
      palette,
      list,
      definition: "",
      hideFunctionTab: true,
      functionTabLabel: "",
      count: d.commands.length,
      replacing: d.selected !== null,
      undo: Boolean(d.undo || d.commands.length),
      feedback: `<span class="parameter-state">${esc(stats)}</span>${event ? `<p class="parameter-live-flow" role="status">${esc(event.message)}</p>` : ""}${notice ? `<p class="early-feedback" role="status">${esc(notice)}</p>` : ""}`
    };
  }

  function buildVisitedTraceRows(events) {
    const byPlot = new Map();
    const order = [];
    const ensureRow = (plotId) => {
      if (!byPlot.has(plotId)) {
        const entry = { plotId, ripeText: "未检查", actionText: "跳过", resultText: "未动作", bad: false, ok: false };
        byPlot.set(plotId, entry);
        order.push(entry);
      }
      return byPlot.get(plotId);
    };

    for (const ev of events || []) {
      const plotId = ev.town?.plotId;
      if (!plotId) continue;
      const row = ensureRow(plotId);
      if (ev.type === "town-is_ripe") {
        row.ripeText = ev.value ? "熟 (True)" : "青 (False)";
        if (!ev.value && row.actionText === "跳过") {
          row.resultText = "保留青苗";
          row.ok = true;
        }
      } else if (ev.type === "town-harvest") {
        if (ev.failure === "unripe" || ev.town?.after === "wasted") {
          row.actionText = "harvest()";
          row.resultText = "误割成枯草";
          row.bad = true;
          row.ok = false;
        } else {
          row.actionText = "harvest()";
          row.resultText = "已收割 (+1麦)";
          row.ok = true;
        }
      }
    }
    return order;
  }

  function renderEvidence(attempt) {
    if (!attempt) return "";
    const ev = attempt.harvestEvidence || {};
    const traceRows = buildVisitedTraceRows(attempt.events);
    const traceTable = traceRows.length
      ? `<div class="early-call-table" aria-label="巡田检查与收割记录表">
          <div class="early-call-head"><span>地块</span><strong>is_ripe()</strong><strong>执行动作</strong><b>状态</b></div>
          ${traceRows.map((row) => `<div>
            <span>${esc(row.plotId)}</span>
            <strong>${esc(row.ripeText)}</strong>
            <strong>${esc(row.actionText)}</strong>
            <b class="${row.bad ? "is-bad" : row.ok ? "is-ok" : ""}">${esc(row.resultText)}</b>
          </div>`).join("")}
        </div>`
      : "";

    const summaryText = `已收割 ${ev.harvestedIds?.length ?? 0} 块 · 检查 is_ripe() ${ev.checkedPlotCount ?? 0}/${ev.plotCount ?? 0} 块${ev.wastedIds?.length ? ` · 枯草 ${ev.wastedIds.length} 块` : ""}`;
    const traceItems = (attempt.events || []).slice(-16).map((item) => (
      `<li>${esc(item.stepLabel || "麦田")}: ${esc(item.message)}</li>`
    )).join("");

    return `<details class="early-result early-evidence-disclosure"><summary><span>运行记录</span><strong>${attempt.success ? "核心证据成立" : "继续调整"}</strong></summary><div class="early-evidence-body"><p>${esc(attempt.failure || "本次条件收割任务完成！")}</p><p>${esc(summaryText)}</p>${traceTable}<ol class="early-trace">${traceItems}</ol></div></details>`;
  }

  function render(m, p, { storage = "", running = false, playback = null, state = null } = {}) {
    ensureBrowserSetup();
    const L = root.CodeQuestTownLesson13;
    const d = L.draft(p);
    const gate = root.CodeQuestEvidence.stateGate(p, L.revision);
    const latest = (p.attempts || []).at(-1);
    const attempt = latest?.challengeKey === m.early.key ? latest : null;
    const desc = L.program(m, d, true);
    const doneCount = [gate.guided, gate.transfer].filter(Boolean).length;

    const phaseNav = [
      ["guided", m.early.phaseLabels[0], gate.guided],
      ["challenge", m.early.phaseLabels[1], gate.transfer]
    ].map(([phase, label, done], i) => (
      `<button data-early-action="${phase}" aria-pressed="${p.phase === phase}" ${running || (phase === "challenge" && !gate.guided) ? "disabled" : ""}><span>${i + 1}</span>${esc(label)}${done ? " ✓" : ""}</button>`
    )).join("");

    const actionCta = p.phase === "guided" && gate.guided
      ? `<button class="early-primary" data-early-action="challenge" ${running ? "disabled" : ""}>下一步：${esc(m.early.phaseLabels[1])} →</button>`
      : p.phase === "challenge"
        ? `<div class="early-options"><button data-early-action="next" ${running ? "disabled" : ""}>${gate.mastered ? "再练一张（可选）" : "换一个等价版本"}</button></div>`
        : "";

    const codeLines = (desc.source || "# 还没有指令").split("\n").map((line, i) => (
      `<span class="${playback?.event?.line === i + 1 ? "is-active" : ""}">${esc(line) || " "}</span>`
    )).join("");

    return `<div class="early-heading"><h2>${esc(m.early.title)}</h2><span class="early-badge">${gate.mastered ? "已掌握" : "第 13 课 · if 条件"}</span></div>
      <nav class="early-phases" aria-label="本课学习阶段">${phaseNav}</nav>
      <p class="early-goal">${esc(m.early.goal)}</p>
      <p class="early-rule">${esc(m.early.rule)}</p>
      <div class="parameter-support">
        ${actionCta}
        <details class="early-help-details">
          <summary>需要帮助？</summary>
          <p><code>is_ripe()</code> 只检查脚下的麦子熟没熟（不消耗拍）；<code>harvest()</code> 收割熟麦，误割青苗会让田变成枯草。</p>
          <button data-early-action="hint" ${running || p.hintLevel >= 3 ? "disabled" : ""}>提示 ${Math.min(3, p.hintLevel + 1)}</button>
          ${p.hintLevel ? `<p class="early-hint">${esc(m.early.hints[p.hintLevel - 1])}</p>` : ""}
          ${p.assisted ? "<p>用过强提示，请换图独立验证。</p>" : ""}
        </details>
        <details class="parameter-code">
          <summary>查看 Python</summary>
          <pre>${codeLines}</pre>
          ${desc.source.includes("?") ? "<p>问号表示还没有设好重复次数或判断条件。</p>" : ""}
        </details>
        <details class="parameter-overview">
          <summary>俯视图与麦田位置</summary>
          ${map(m, state, playback)}
        </details>
        <small class="early-storage">${esc(storage || "自动保存")}</small>
      </div>
      ${renderEvidence(attempt)}
      <details class="early-mastery">
        <summary>学习进度 · ${doneCount}/2</summary>
        <ul>
          <li>${gate.guided ? "✓" : "○"} ${esc(m.early.phaseLabels[0])}</li>
          <li>${gate.transfer ? "✓" : "○"} ${esc(m.early.phaseLabels[1])}</li>
        </ul>
      </details>`;
  }

  root.CodeQuestTownLesson13UI = { render, builder, map };
})(typeof globalThis !== "undefined" ? globalThis : window);
