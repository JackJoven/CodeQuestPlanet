// 归属工单：09 · 阶段 2 其余课（第 12 课 · 循环内外 · 播种与装车 · 课程界面 UI）
// PRD 第 5 节对应行：| 12 | 循环内外 | 每块田播种（循环内），最后统一装车（循环外，`upload`） | — | 播种事件在每次迭代内，装车只发生一次且在循环后 | 装车放进循环里 |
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

  const LANDMARK_MARKS = {
    windmill: { text: "风", fill: "#466e4c", stroke: "#d5f5b0" },
    bakery: { text: "烤", fill: "#a84a26", stroke: "#ffd267" },
    house: { text: "屋", fill: "#6e4e35", stroke: "#f0b67d" },
    "house-blue": { text: "宅", fill: "#385b7c", stroke: "#9ed7ff" },
    stall: { text: "摊", fill: "#7d4928", stroke: "#ffd267" },
    canal: { text: "渠", fill: "#1c7aa1", stroke: "#82e5ff" },
    crates: { text: "箱", fill: "#593f2a", stroke: "#c7955c" },
    pines: { text: "林", fill: "#1f5438", stroke: "#7cd196" }
  };

  let stylesInstalled = false;
  let guardInstalled = false;

  function ensureBrowserSetup() {
    if (typeof document === "undefined") return;

    if (!stylesInstalled && document.head && !document.getElementById("town-lesson-12-style")) {
      const style = document.createElement("style");
      style.id = "town-lesson-12-style";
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

  function resolveCollectedSeed(m, state, playback) {
    const liveKeys = playback?.event?.state?.collectedKeys;
    if (Array.isArray(liveKeys)) return liveKeys.length >= Number(m.required || 1);
    if (state?.collected instanceof Set) return state.collected.size >= Number(m.required || 1);
    if (Array.isArray(state?.collectedKeys)) return state.collectedKeys.length >= Number(m.required || 1);
    return false;
  }

  function resolveUploaded(state, playback) {
    const live = playback?.event?.state;
    if (live && Object.prototype.hasOwnProperty.call(live, "uploaded")) {
      return Boolean(live.uploaded);
    }
    return Boolean(state?.uploaded);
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
        dir: state.dir || state.directionName || m.startDir
      };
    }
    return {
      x: m.startOverride.x,
      y: m.startOverride.y,
      dir: m.startDir
    };
  }

  function map(m, state = null, playback = null) {
    const size = 26;
    const town = resolveTownState(m, playback);
    const plots = town.plots || [];
    const actor = resolveActor(m, state, playback);
    const seedCollected = resolveCollectedSeed(m, state, playback);
    const uploaded = resolveUploaded(state, playback);
    const meta = m.townLessonMeta || {};
    const seedAt = meta.seedAt || m.targetPositions?.[0] || null;
    const relayAt = meta.relayAt || null;
    const plotAt = new Map(plots.map((plot) => [`${plot.at.x},${plot.at.y}`, plot]));
    const bridgeSet = new Set((meta.bridges || []).map((b) => `${b.at.x},${b.at.y}`));
    const landmarkByKey = new Map(
      (meta.landmarks || []).map((item) => [`${item.at.x},${item.at.y}`, item.kind])
    );

    const cells = m.grid.flatMap((row, y) => [...row].map((tile, x) => {
      if (tile === "_") return "";
      const key = `${x},${y}`;
      const plot = plotAt.get(key);
      const isStart = x === m.startOverride.x && y === m.startOverride.y;
      const isSeed = Boolean(seedAt && seedAt.x === x && seedAt.y === y) || tile === "B";
      const isRelay = Boolean(relayAt && relayAt.x === x && relayAt.y === y) || tile === "R";
      const isBridge = bridgeSet.has(key);
      const landmarkKind = landmarkByKey.get(key);
      const landmark = landmarkKind ? LANDMARK_MARKS[landmarkKind] : null;
      const mark = plot ? (PLOT_MARKS[plot.state] || PLOT_MARKS.empty) : null;

      let fill = tile === "#" ? "#5b6470" : tile === "~" ? "#1d6ba8" : tile === "s" ? "#5f523a" : "#2b5446";
      let stroke = tile === "~" ? 'stroke="#6ecbff" stroke-width="0.9"' : "";
      let text = tile === "#" ? "栏" : tile === "~" ? "~" : isStart ? "起" : "";
      let textColor = tile === "~" ? "#cceeff" : "#d9f0e4";

      if (mark) {
        fill = mark.fill;
        stroke = `stroke="${mark.stroke}" stroke-width="1.5"`;
        text = mark.text;
        textColor = "#ffffff";
      } else if (isSeed) {
        fill = seedCollected ? "#286e56" : "#87632a";
        stroke = seedCollected ? 'stroke="#88f0c8" stroke-width="1.5"' : 'stroke="#ffd267" stroke-width="1.5"';
        text = seedCollected ? "已" : "种";
        textColor = "#ffffff";
      } else if (isRelay) {
        fill = uploaded ? "#2b7359" : "#5a3d8c";
        stroke = uploaded ? 'stroke="#88f0c8" stroke-width="1.6"' : 'stroke="#c99bff" stroke-width="1.6"';
        text = uploaded ? "满" : "车";
        textColor = "#ffffff";
      } else if (isBridge) {
        fill = "#8c6134";
        stroke = 'stroke="#ffd089" stroke-width="1.3"';
        text = "桥";
        textColor = "#fff6e5";
      } else if (landmark) {
        fill = landmark.fill;
        stroke = `stroke="${landmark.stroke}" stroke-width="1"`;
        text = landmark.text;
        textColor = "#ffffff";
      }

      return `<g><rect x="${x * size + 1}" y="${y * size + 1}" width="24" height="24" rx="3" fill="${fill}" ${stroke}/><text x="${x * size + 13}" y="${y * size + 17}" text-anchor="middle" fill="${textColor}" font-size="9.5" font-weight="700">${text}</text></g>`;
    })).join("");

    const arrow = ARROWS[actor.dir] || "→";
    const startLabel = DIR_LABELS[m.startDir] || m.startDir;
    const seededCount = plots.filter((plot) => plot.state === "seeded").length;
    const width = m.grid[0].length * size;
    const height = m.grid.length * size;

    return `<svg class="early-map parameter-map" viewBox="0 0 ${width} ${height}" role="img" aria-label="金色梯田俯视图：起点朝${startLabel}，种子${seedCollected ? "已拾取" : "待拾取"}，农田已播 ${seededCount}/${plots.length} 块，货车${uploaded ? "已装车" : "待装车"}。">${cells}<circle cx="${actor.x * size + 13}" cy="${actor.y * size + 13}" r="10.5" fill="#111d45" stroke="#8be5ff" stroke-width="2"/><text x="${actor.x * size + 13}" y="${actor.y * size + 17}" text-anchor="middle" fill="#ffffff" font-size="12" font-weight="700">${arrow}</text></svg><p class="town-map-legend">起点朝${esc(startLabel)} · 种/已=种子袋 · 空/苗=农田 · 桥=木桥 · 车/满=运粮货车(R) · ~=小溪 · 箭头=Nova</p>`;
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
      ["collect", "+拾取种子"],
      ["plant", "+播种"],
      ["upload", "+装车"]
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
    const L = root.CodeQuestTownLesson12;
    const d = L.draft(p);
    const limit = Number.isInteger(m?.limit) && m.limit > 0 ? m.limit : L.DEFAULT_LIMIT;
    const event = playback?.event || null;

    const cards = [
      ["move", "前进", "move()"],
      ["left", "左转", "turn_left()"],
      ["right", "右转", "turn_right()"],
      ["collect", "拾取种子", "collect()"],
      ["plant", "播种", "plant()"],
      ["upload", "装车", "upload()"],
      ["repeat", "重复", "for _ in range(n):"]
    ];
    const paletteFull = d.commands.length >= limit && d.selected === null;
    const palette = cards.map(([action, name, code]) => (
      `<button class="command-button${action === "repeat" || action === "upload" ? " is-logic" : ""}" data-lesson-action="add" data-value="${action}" type="button" ${running || paletteFull ? "disabled" : ""}><strong>${name}</strong><small>${esc(code)}</small></button>`
    )).join("");

    const list = d.commands.map((item, index) => (
      item.action === "repeat"
        ? renderRepeatCard(L, item, index, d, running, event)
        : renderSimpleCard(L, item, index, d, running, event)
    )).join("");

    const liveTown = resolveTownState(m, playback);
    const plots = liveTown.plots || [];
    const seeded = plots.filter((plot) => plot.state === "seeded").length;
    const seedCollected = resolveCollectedSeed(m, state, playback);
    const uploaded = resolveUploaded(state, playback);
    const actor = resolveActor(m, state, playback);
    const stats = `种子袋：${seedCollected ? "已取" : "未取"} · 已播种 ${seeded}/${plots.length} 块田 · 装车：${uploaded ? "已完成" : "待装车"} · 朝${DIR_LABELS[actor.dir] || "—"}`;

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

  function renderScopeStrip(m, state, playback) {
    const town = resolveTownState(m, playback);
    const plots = town.plots || [];
    const seeded = plots.filter((plot) => plot.state === "seeded").length;
    const seedCollected = resolveCollectedSeed(m, state, playback);
    const uploaded = resolveUploaded(state, playback);
    return `<div class="early-truth-strip" aria-label="循环内外任务进度">
      <span class="${seedCollected ? "is-true" : ""}">循环前 · 种子袋：${seedCollected ? "已取" : "待取"}</span>
      <span class="${seeded === plots.length && plots.length > 0 ? "is-true" : ""}">循环内 · 播种 ${seeded}/${plots.length}</span>
      <strong class="${uploaded ? "is-true" : ""}">循环外 · 装车：${uploaded ? "已完成" : "待装车"}</strong>
    </div>`;
  }

  function renderEvidence(attempt) {
    if (!attempt) return "";
    const ev = attempt.loopEvidence || {};
    const scopeLabel = ev.uploadInLoop
      ? "误将装车放进循环"
      : (ev.uploadOutsideOnce ? "循环外装车 1 次" : `装车 ${ev.uploadCount ?? 0} 次`);
    const summaryText = `已播种 ${ev.seededCount ?? 0}/${ev.plotCount ?? 0} · 循环内播种 ${ev.totalLoopPlants ?? 0} 次 · ${scopeLabel}`;
    const traceItems = (attempt.events || []).slice(-14).map((item) => (
      `<li>${esc(item.stepLabel || "世界")}: ${esc(item.message)}</li>`
    )).join("");
    return `<details class="early-result early-evidence-disclosure"><summary><span>运行记录</span><strong>${attempt.success ? "核心证据成立" : "继续调整"}</strong></summary><div class="early-evidence-body"><p>${esc(attempt.failure || "循环内逐块播种与循环外统一装车均已完成。")}</p><p>${esc(summaryText)}</p><ol class="early-trace">${traceItems}</ol></div></details>`;
  }

  function render(m, p, { storage = "", running = false, playback = null, state = null } = {}) {
    ensureBrowserSetup();
    const L = root.CodeQuestTownLesson12;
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

    return `<div class="early-heading"><h2>${esc(m.early.title)}</h2><span class="early-badge">${gate.mastered ? "已掌握" : "第 12 课 · 循环内外"}</span></div>
      <nav class="early-phases" aria-label="本课学习阶段">${phaseNav}</nav>
      <p class="early-goal">${esc(m.early.goal)}</p>
      <p class="early-rule foundation-rule">${esc(m.early.rule)}</p>
      ${renderScopeStrip(m, state, playback)}
      <div class="parameter-support">
        ${actionCta}
        <details class="early-help-details">
          <summary>需要帮助？</summary>
          <p><code>collect()</code> 拾取种子袋，<code>plant()</code> 在重复卡片内对每块田播种，<code>upload()</code> 在循环结束并到达货车（R）后执行一次。</p>
          <button data-early-action="hint" ${running || p.hintLevel >= 3 ? "disabled" : ""}>提示 ${Math.min(3, (p.hintLevel || 0) + 1)}</button>
          ${p.hintLevel ? `<p>${esc(m.early.hints[p.hintLevel - 1])}</p>` : ""}
          ${p.assisted ? "<p>用过强提示，请换图独立验证。</p>" : ""}
        </details>
        <details class="parameter-code">
          <summary>查看 Python</summary>
          <pre>${codeLines}</pre>
          ${desc.source.includes("?") ? "<p>问号表示还没有设置重复次数。</p>" : ""}
        </details>
        <details class="parameter-overview">
          <summary>梯田俯视图与装车状态</summary>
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

  root.CodeQuestTownLesson12UI = { render, builder, map };
})(typeof globalThis !== "undefined" ? globalThis : window);
