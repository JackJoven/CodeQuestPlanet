// 归属工单：06 · 试点第 11 课（循环播种）（第 11 课 · 课程界面 UI）
// PRD 第 5 节对应行：| 11 | 循环 | **一排 8 块田逐块播种** | `plant` | `for` 循环体包含移动 + 播种，迭代次数 = 田数，所有田 `seeded` | 循环次数差一；循环体漏播种 |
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
  const PLOT_MARKS = {
    empty: { text: "空", fill: "#6e4628", stroke: "#b7885a" },
    seeded: { text: "苗", fill: "#287d4f", stroke: "#7ae84f" },
    ripe: { text: "熟", fill: "#a47a16", stroke: "#ffd24a" },
    harvested: { text: "收", fill: "#7d6020", stroke: "#d9b86c" },
    wasted: { text: "枯", fill: "#695e50", stroke: "#a6967c" }
  };

  let stylesInstalled = false;
  let guardInstalled = false;

  function ensureBrowserSetup() {
    if (typeof document === "undefined") return;

    if (!stylesInstalled && document.head && !document.getElementById("town-lesson-11-style")) {
      const style = document.createElement("style");
      style.id = "town-lesson-11-style";
      style.textContent = `
        .student-page .program-list:has(.town-loop-chip) {
          max-height: 440px;
        }
        .student-page .program-chip.town-loop-chip {
          align-items: start;
          padding: 8px;
          gap: 6px;
        }
        .student-page .program-chip.town-loop-chip .program-replace {
          top: 22px;
          transform: translateY(-50%);
        }
        .student-page .town-loop-controls {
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
        .student-page .town-loop-count-field {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 8px;
          font-size: 0.78rem;
          color: #dbeaff;
        }
        .student-page .program-chip .town-loop-controls span {
          width: auto;
          height: auto;
          display: inline;
          border-radius: 0;
          background: transparent;
          color: #a9e4ff;
          font-size: 0.78rem;
          font-weight: 700;
        }
        .student-page .town-loop-count-field select {
          min-height: 32px;
          min-width: 92px;
          padding: 3px 8px;
          border: 1px solid rgba(125, 224, 255, 0.45);
          border-radius: 6px;
          background: #102d6e;
          color: #ffffff;
          font: inherit;
          font-size: 0.8rem;
        }
        .student-page .town-loop-body-list {
          list-style: none;
          margin: 0;
          padding: 0;
          display: grid;
          gap: 4px;
        }
        .student-page .town-loop-body-item {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 6px;
          padding: 4px 8px;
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
          const inControls = event.target.closest(".town-loop-controls");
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
    const town = resolveTownState(m, playback);
    const plots = town.plots || [];
    const actor = resolveActor(m, state, playback);
    const plotAt = new Map(plots.map((plot) => [`${plot.at.x},${plot.at.y}`, plot]));

    const cells = m.grid.flatMap((row, y) => [...row].map((tile, x) => {
      if (tile === "_") return "";
      const key = `${x},${y}`;
      const plot = plotAt.get(key);
      const isStart = x === m.startOverride.x && y === m.startOverride.y;
      const mark = plot ? (PLOT_MARKS[plot.state] || PLOT_MARKS.empty) : null;
      const fill = tile === "#" ? "#5b6470" : mark ? mark.fill : tile === "s" ? "#435d49" : "#284f49";
      const stroke = mark ? `stroke="${mark.stroke}" stroke-width="1.5"` : "";
      const text = tile === "#" ? "岩" : mark ? mark.text : isStart ? "起" : "";
      const textColor = mark ? "#ffffff" : "#cde8db";
      return `<g><rect x="${x * size + 1}" y="${y * size + 1}" width="24" height="24" rx="3" fill="${fill}" ${stroke}/><text x="${x * size + 13}" y="${y * size + 17}" text-anchor="middle" fill="${textColor}" font-size="9" font-weight="700">${text}</text></g>`;
    })).join("");

    const arrow = ARROWS[actor.dir] || "→";
    const startLabel = DIR_LABELS[m.startDir] || m.startDir;
    const width = m.grid[0].length * size;
    const height = m.grid.length * size;

    return `<svg class="early-map parameter-map" viewBox="0 0 ${width} ${height}" role="img" aria-label="农田俯视图：共 ${plots.length} 块田，起点朝${startLabel}；田状态标记为空、苗、熟、收、枯。">${cells}<circle cx="${actor.x * size + 13}" cy="${actor.y * size + 13}" r="10.5" fill="#111d45" stroke="#8be5ff" stroke-width="2"/><text x="${actor.x * size + 13}" y="${actor.y * size + 17}" text-anchor="middle" fill="#ffffff" font-size="12" font-weight="700">${arrow}</text></svg><p class="town-map-legend">起点朝${esc(startLabel)} · 标记：空=未播种 · 苗=已播种 · 熟/收/枯=成熟/已收/枯草 · 箭头=Nova</p>`;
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
      ["plant", "+播种"]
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
    const L = root.CodeQuestTownLesson11;
    const d = L.draft(p);
    const limit = Number.isInteger(m?.limit) && m.limit > 0 ? m.limit : L.DEFAULT_LIMIT;
    const event = playback?.event || null;

    const cards = [
      ["move", "前进", "move()"],
      ["left", "左转", "turn_left()"],
      ["right", "右转", "turn_right()"],
      ["plant", "播种", "plant()"],
      ["repeat", "重复", "for _ in range(n):"]
    ];
    const paletteFull = d.commands.length >= limit && d.selected === null;
    const palette = cards.map(([action, name, code]) => (
      `<button class="command-button${action === "repeat" ? " is-logic" : ""}" data-lesson-action="add" data-value="${action}" type="button" ${running || paletteFull ? "disabled" : ""}><strong>${name}</strong><small>${esc(code)}</small></button>`
    )).join("");

    const list = d.commands.map((item, index) => (
      item.action === "repeat"
        ? renderRepeatCard(L, item, index, d, running, event)
        : renderSimpleCard(L, item, index, d, running, event)
    )).join("");

    const liveTown = resolveTownState(m, playback);
    const plots = liveTown.plots || [];
    const seeded = plots.filter((plot) => plot.state === "seeded").length;
    const actor = resolveActor(m, state, playback);
    const stats = `已播种 ${seeded}/${plots.length} 块田 · 朝${DIR_LABELS[actor.dir] || "—"}`;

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

  function renderEvidence(attempt) {
    if (!attempt) return "";
    const ev = attempt.loopEvidence || {};
    const summaryText = `已播种 ${ev.seededCount ?? 0}/${ev.plotCount ?? 0} · 循环内播种 ${ev.totalLoopPlants ?? 0} 次`;
    const traceItems = (attempt.events || []).slice(-14).map((item) => (
      `<li>${esc(item.stepLabel || "循环")}: ${esc(item.message)}</li>`
    )).join("");
    return `<details class="early-result early-evidence-disclosure"><summary><span>运行记录</span><strong>${attempt.success ? "核心证据成立" : "继续调整"}</strong></summary><div class="early-evidence-body"><p>${esc(attempt.failure || "本次播种任务完成。")}</p><p>${esc(summaryText)}</p><ol class="early-trace">${traceItems}</ol></div></details>`;
  }

  function render(m, p, { storage = "", running = false, playback = null, state = null } = {}) {
    ensureBrowserSetup();
    const L = root.CodeQuestTownLesson11;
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

    return `<div class="early-heading"><h2>${esc(m.early.title)}</h2><span class="early-badge">${gate.mastered ? "已掌握" : "第 11 课 · for 循环"}</span></div>
      <nav class="early-phases" aria-label="本课学习阶段">${phaseNav}</nav>
      <p class="early-goal">${esc(m.early.goal)}</p>
      <p class="early-rule">${esc(m.early.rule)}</p>
      <div class="parameter-support">
        ${actionCta}
        <details class="early-help-details">
          <summary>需要帮助？</summary>
          <p><code>plant()</code> 给脚下的空田播种；重复卡片可以设置次数并向循环体加入动作。</p>
          <button data-early-action="hint" ${running || p.hintLevel >= 3 ? "disabled" : ""}>提示 ${Math.min(3, p.hintLevel + 1)}</button>
          ${p.hintLevel ? `<p>${esc(m.early.hints[p.hintLevel - 1])}</p>` : ""}
          ${p.assisted ? "<p>用过强提示，请换图独立验证。</p>" : ""}
        </details>
        <details class="parameter-code">
          <summary>查看 Python</summary>
          <pre>${codeLines}</pre>
          ${desc.source.includes("?") ? "<p>问号表示还没有设置重复次数。</p>" : ""}
        </details>
        <details class="parameter-overview">
          <summary>俯视图与农田状态</summary>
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

  root.CodeQuestTownLesson11UI = { render, builder, map };
})(typeof globalThis !== "undefined" ? globalThis : window);
