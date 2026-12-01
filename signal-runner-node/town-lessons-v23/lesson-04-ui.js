// 归属工单：11 · v2.3 第 4 课（四色溪谷木桥石阶修风车 · 课程界面 UI）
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
  const ZONE_FILLS = {
    workshop: "#244f9e",
    plaza: "#8d6d3b",
    farm: "#316b46",
    fort: "#1b7892"
  };

  function resolveLiveInfo(m, state, playback) {
    const live = playback?.event?.state || null;
    const x = Number.isFinite(Number(live?.x))
      ? Number(live.x)
      : Number.isFinite(Number(state?.x))
        ? Number(state.x)
        : Number(m.startOverride?.x || 0);
    const y = Number.isFinite(Number(live?.y))
      ? Number(live.y)
      : Number.isFinite(Number(state?.y))
        ? Number(state.y)
        : Number(m.startOverride?.y || 0);
    const dir = live?.directionName
      || (Number.isInteger(live?.direction) ? DIRS_AT(live.direction) : null)
      || state?.dir
      || m.startDir
      || "E";
    const collectedKeys = Array.isArray(live?.collectedKeys)
      ? live.collectedKeys
      : (state?.collected instanceof Set ? [...state.collected] : []);
    const goalPad = m.townLessonMeta?.goalPad || m.semanticConstraints?.goalPad;
    const atGoal = Boolean(goalPad && x === Number(goalPad.x) && y === Number(goalPad.y));
    const collectedCount = collectedKeys.length;
    const requiredCount = Number(m.required || 1);
    const windmillFast = Boolean((collectedCount >= requiredCount && atGoal) || state?.completed);
    return { x, y, dir, collectedKeys, collectedCount, requiredCount, atGoal, windmillFast };
  }

  function DIRS_AT(index) {
    const dirs = ["N", "E", "S", "W"];
    return dirs[((Number(index) % 4) + 4) % 4];
  }

  function renderStairMarker(stair, size) {
    const fx = Number(stair.from?.x || 0);
    const fy = Number(stair.from?.y || 0);
    const tx = Number(stair.to?.x || 0);
    const ty = Number(stair.to?.y || 0);
    const mx = ((fx + tx) / 2 + 0.5) * size;
    const my = ((fy + ty) / 2 + 0.5) * size;
    const horiz = fy === ty;
    return `<g><rect x="${mx - (horiz ? 5 : 9)}" y="${my - (horiz ? 9 : 5)}" width="${horiz ? 10 : 18}" height="${horiz ? 18 : 10}" rx="2" fill="#e9bd6b" stroke="#5b3d12" stroke-width="1"/><text x="${mx}" y="${my + 3}" text-anchor="middle" fill="#2c1d07" font-size="7.5" font-weight="700">阶</text></g>`;
  }

  function map(m, state, playback = null) {
    const size = 28;
    const grid = m.grid || [];
    const width = (grid[0] || "").length;
    const height = grid.length;
    const info = resolveLiveInfo(m, state, playback);
    const zones = m.town?.zones || {};
    const heights = m.terrain?.heights || {};
    const stairs = Array.isArray(m.terrain?.stairs) ? m.terrain.stairs : [];
    const meta = m.townLessonMeta || {};
    const bridgeSet = new Set((meta.bridges || []).map((b) => `${b.at.x},${b.at.y}`));
    const plotSet = new Set((meta.farmPlots || []).map((plot) => `${plot.at.x},${plot.at.y}`));
    const canalMap = new Map((meta.canals || []).map((c) => [`${c.at.x},${c.at.y}`, c]));
    const windmillKey = meta.windmillAt ? `${meta.windmillAt.x},${meta.windmillAt.y}` : "";
    const decorMap = new Map((meta.decor || []).map((item) => [`${item.at.x},${item.at.y}`, item.kind]));
    const targetSet = new Set((m.targetPositions || []).map((pt) => `${pt.x},${pt.y}`));
    const collectedSet = new Set(info.collectedKeys);
    const goalKey = meta.goalPad ? `${meta.goalPad.x},${meta.goalPad.y}` : "";

    const cells = grid.flatMap((row, y) => [...row].map((tile, x) => {
      if (tile === "_" || tile === " ") return "";
      const key = `${x},${y}`;
      const rx = x * size + 1;
      const ry = y * size + 1;
      const cx = x * size + size / 2;
      const cy = y * size + size / 2;

      if (tile === "~") {
        return `<g><rect x="${rx}" y="${ry}" width="${size - 2}" height="${size - 2}" rx="4" fill="#237fc9" stroke="#76c9ff" stroke-width="0.9"/><path d="M${rx + 5} ${cy - 2} Q${cx} ${cy - 5} ${rx + size - 7} ${cy - 2} M${rx + 6} ${cy + 4} Q${cx} ${cy + 1} ${rx + size - 6} ${cy + 4}" fill="none" stroke="#b6e7ff" stroke-width="1.1" stroke-linecap="round"/></g>`;
      }

      const elev = Number(heights[key] || 0);
      const isBridge = bridgeSet.has(key);
      const isTarget = tile === "B" || targetSet.has(key) || key === goalKey;
      const isPlot = plotSet.has(key);
      const canal = canalMap.get(key);
      const isWindmill = key === windmillKey;
      const decorKind = decorMap.get(key);
      const isStart = x === m.startOverride?.x && y === m.startOverride?.y;

      let fill = tile === "#" ? "#485266" : (ZONE_FILLS[zones[key]] || "#316b46");
      let stroke = elev > 0 ? "#ffe08a" : "rgba(255,255,255,0.16)";
      let strokeWidth = elev > 0 ? "1.6" : "0.8";
      let label = "";
      let textColor = "#ffffff";

      if (isBridge) {
        fill = "#b47539";
        stroke = "#f2c484";
        strokeWidth = "1.4";
        label = "桥";
      } else if (canal) {
        fill = canal.flowing ? "#1c7dc4" : "#6c6154";
        stroke = canal.flowing ? "#8ee4ff" : "#a89c8e";
        strokeWidth = "1.3";
        label = canal.flowing ? "渠" : "干";
      } else if (isTarget) {
        const picked = collectedSet.has(key);
        fill = picked ? "#2a694f" : "#c78b18";
        stroke = picked ? "#8ff0c0" : "#ffe67a";
        strokeWidth = "1.7";
        label = picked ? "✓" : "木";
      } else if (isPlot) {
        const bloomed = info.collectedCount >= 1;
        fill = bloomed ? "#3c8736" : "#6c4327";
        stroke = bloomed ? "#ffd94a" : "#b88255";
        strokeWidth = "1.4";
        label = bloomed ? "花" : "田";
      } else if (isWindmill) {
        fill = "#8c5b32";
        stroke = info.windmillFast ? "#ffd24a" : "#e3ae6d";
        strokeWidth = "1.5";
        label = info.windmillFast ? "风*" : "风";
      } else if (decorKind === "stall") {
        fill = "#9d6a32";
        label = "摊";
      } else if (decorKind === "house-blue" || decorKind === "house") {
        fill = "#3b6bb5";
        label = "坊";
      } else if (decorKind === "cannon" || decorKind === "target") {
        fill = "#226f82";
        label = "哨";
      } else if (decorKind === "pines") {
        fill = "#27583a";
        label = "林";
      } else if (decorKind === "crates" || tile === "#") {
        fill = "#58606d";
        label = "箱";
      } else if (isStart) {
        label = "起";
        textColor = "#bfe2ff";
      } else if (elev > 0) {
        label = `H${elev}`;
        textColor = "#fff1b8";
      }

      return `<g><rect x="${rx}" y="${ry}" width="${size - 2}" height="${size - 2}" rx="4" fill="${fill}" stroke="${stroke}" stroke-width="${strokeWidth}"/>${label ? `<text x="${cx}" y="${cy + 3.5}" text-anchor="middle" fill="${textColor}" font-size="9.5" font-weight="700">${esc(label)}</text>` : ""}</g>`;
    })).join("");

    const stairMarks = stairs.map((stair) => renderStairMarker(stair, size)).join("");
    const startDirLabel = DIR_LABELS[m.startDir] || "东";
    const curDirLabel = DIR_LABELS[info.dir] || "东";

    return `<svg class="early-map foundation-map" viewBox="0 0 ${width * size} ${height * size}" role="img" aria-label="${esc(m.early?.title || "溪谷修风车")}四色俯视图；Nova 位于 (${info.x},${info.y}) 朝${curDirLabel}；已拾取木材 ${info.collectedCount}/${info.requiredCount}；风车${info.windmillFast ? "加速转动" : "待修复"}">${cells}${stairMarks}<circle cx="${info.x * size + size / 2}" cy="${info.y * size + size / 2}" r="10" fill="#111d45" stroke="#8be5ff" stroke-width="2"/><text x="${info.x * size + size / 2}" y="${info.y * size + size / 2 + 4}" text-anchor="middle" fill="#ffffff" font-size="12" font-weight="700">${ARROWS[info.dir] || "→"}</text></svg>
      <p class="early-note">起点朝${esc(startDirLabel)} · 桥=木桥 · 阶=台阶 · H1/H2=高台 · 渠=水渠 · 木=风车零件 · 田/花=花田 · 风=风车 · 箭头=Nova（${esc(curDirLabel)}）</p>`;
  }

  function builder(m, p, { running = false, playback = null, state = null, notice = "" } = {}) {
    const L = root.CodeQuestTownV23Lesson04;
    const d = L.draft(p);
    const desc = L.program(m, d, true);
    const event = playback?.event || null;
    const info = resolveLiveInfo(m, state, playback);
    const diagText = d.diagnosis ? `第 ${d.diagnosis} 步` : "未标记";
    const obsText = m.debugObserved ? "已观察故障" : "待跑故障程序";

    const palette = L.ALLOWED_COMMANDS.map((action) => {
      const spec = L.ACTIONS[action];
      const disabled = running || (d.commands.length >= m.limit && d.selected === null);
      return `<button class="command-button${action === "collect" ? " is-logic" : ""}" data-lesson-action="add" data-value="${action}" type="button" ${disabled ? "disabled" : ""}><strong>${esc(spec.label)}</strong><small>${esc(spec.code)}</small></button>`;
    }).join("");

    const list = desc.steps.map((step) => {
      const isCurrent = event?.programStep === step.id;
      const isDiag = d.diagnosis === step.index + 1;
      const diagBadge = isDiag ? ' <em style="color:#ffd267;font-style:normal;">[偏离标记]</em>' : "";
      return `<li data-program-step="${step.id}" class="program-chip${step.commandId === d.selected ? " is-replacing" : ""}${isCurrent ? " is-current" : ""}" ${isCurrent ? 'aria-current="step"' : ""}>
        <div class="program-command-summary"><span>${step.index + 1}</span><strong>${esc(step.label)} · ${esc(step.code)}${diagBadge}</strong></div>
        <button class="program-replace" data-lesson-action="select" data-value="${step.commandId}" aria-label="替换第 ${step.index + 1} 条" ${running ? "disabled" : ""}>替换</button>
        <button class="program-remove" data-lesson-action="remove" data-value="${step.commandId}" aria-label="移除第 ${step.index + 1} 条" ${running ? "disabled" : ""}>×</button>
      </li>`;
    }).join("");

    const stats = `朝${DIR_LABELS[info.dir] || "东"} · ${obsText} · 偏离=${diagText} · 木材 ${info.collectedCount}/${info.requiredCount} · 风车${info.windmillFast ? "加速转动!" : "慢转"}`;
    const liveFlow = event ? `<p class="parameter-live-flow" role="status">${esc(event.message)}</p>` : "";
    const feedbackNotice = notice ? `<p class="early-feedback" role="status">${esc(notice)}</p>` : "";

    return {
      palette,
      list,
      definition: "",
      hideFunctionTab: true,
      count: d.commands.length,
      replacing: d.selected !== null,
      undo: Boolean(d.undo || d.commands.length),
      feedback: `<span class="parameter-state">${esc(stats)}</span>${liveFlow}${feedbackNotice}`
    };
  }

  function renderDebugPanel(m, d, running) {
    const L = root.CodeQuestTownV23Lesson04;
    const stepsSource = d.commands.length ? d.commands : (m.townLessonMeta?.faulty || []);
    const observed = Boolean(m.debugObserved);
    const stepButtons = stepsSource.map((item, idx) => {
      const action = typeof item === "string" ? item : item?.action;
      const label = L.ACTIONS[action]?.label || action || "指令";
      const stepNo = idx + 1;
      const active = d.diagnosis === stepNo;
      return `<button type="button" data-lesson-action="diagnosis" data-value="${stepNo}" aria-pressed="${active}" ${running ? "disabled" : ""}>${stepNo}. ${esc(label)}</button>`;
    }).join("");

    return `<section class="early-debug-panel" aria-label="首次偏离排查面板">
      <div class="early-rule-meter">
        <span>故障排查三步</span>
        <strong>${observed ? "1. 已跑故障程序 ✓" : "1. 请先运行故障程序"}</strong>
        <small>${d.diagnosis ? `2. 已标第 ${d.diagnosis} 步` : "2. 选出首次偏离步"} · 3. 只替换那一处</small>
      </div>
      <fieldset class="early-question" ${running ? "disabled" : ""}>
        <legend>首次偏离是哪一步？</legend>
        <div class="early-options">${stepButtons}</div>
      </fieldset>
      <div class="early-options">
        <button type="button" data-lesson-action="faulty" ${running ? "disabled" : ""}>重跑故障方案</button>
      </div>
    </section>`;
  }

  function renderEvidence(attempt) {
    if (!attempt) return "";
    const statusLabel = attempt.success
      ? "调试证据成立"
      : attempt.isFaulty && !attempt.worldSuccess
        ? "已留下故障轨迹"
        : attempt.worldSuccess
          ? "零件已取，核对排查条件"
          : "继续排查";
    const summaryText = `已观察故障：${attempt.observed ? "是" : "否"} · 标记偏离：${attempt.diagnosis ? `第 ${attempt.diagnosis} 步` : "未标记"} · 最小修复：${attempt.fixed ? "是" : "否"} · 风车加速：${attempt.windmillFast ? "是" : "否"}`;
    const recentEvents = (attempt.events || []).slice(-14);

    return `<details class="early-result early-evidence-disclosure">
      <summary><span>运行记录</span><strong>${esc(statusLabel)}</strong></summary>
      <div class="early-evidence-body">
        <p>${esc(attempt.failure || "已先观察故障、定位首次偏离步骤并完成最小修复，花田开花且风车欢快加速转动。")}</p>
        <p>${esc(summaryText)}</p>
        <ol class="early-trace">${recentEvents.map((item) => `<li>${esc(item.stepLabel || "执行")}：${esc(item.message)}</li>`).join("")}</ol>
      </div>
    </details>`;
  }

  function render(m, p, { storage = "", running = false, playback = null, state = null } = {}) {
    const L = root.CodeQuestTownV23Lesson04;
    const d = L.draft(p);
    const gate = root.CodeQuestEvidence.stateGate(p, L.revision);
    const desc = L.program(m, d, true);
    const event = playback?.event || null;
    const latest = (p.attempts || []).at(-1);
    const attempt = latest?.challengeKey === m.early.key ? latest : null;
    const doneCount = [gate.guided, gate.transfer].filter(Boolean).length;

    const phaseNav = [
      ["guided", m.early.phaseLabels[0], gate.guided],
      ["challenge", m.early.phaseLabels[1], gate.transfer]
    ].map(([phase, label, done], index) => (
      `<button type="button" data-early-action="${phase}" aria-pressed="${p.phase === phase}" ${running || (phase === "challenge" && !gate.guided) ? "disabled" : ""}><span>${index + 1}</span>${esc(label)}${done ? " ✓" : ""}</button>`
    )).join("");

    const actionCta = p.phase === "guided" && gate.guided
      ? `<button type="button" class="early-primary" data-early-action="challenge" ${running ? "disabled" : ""}>下一步：${esc(m.early.phaseLabels[1])} →</button>`
      : p.phase === "challenge"
        ? `<div class="early-options"><button type="button" data-early-action="next" ${running ? "disabled" : ""}>${gate.mastered ? "再练一张（可选）" : "换一个等价版本"}</button></div>`
        : "";

    const codeLines = (desc.source || "# 还没有指令").split("\n").map((line, i) => (
      `<span class="${event?.line === i + 1 ? "is-active" : ""}">${esc(line) || " "}</span>`
    )).join("");

    return `<div class="early-heading"><h2>${esc(m.early.title)}</h2><span class="early-badge">${gate.mastered ? "已掌握" : "第 4 课 · 调试"}</span></div>
      <nav class="early-phases" aria-label="本课任务阶段">${phaseNav}</nav>
      <p class="early-goal">${esc(m.early.goal)}</p>
      <p class="foundation-rule">${esc(m.early.rule)}</p>
      ${renderDebugPanel(m, d, running)}
      <div class="parameter-support">
        ${actionCta}
        <details class="early-help-details">
          <summary>需要帮助？</summary>
          <p>报错提示出现在最后一步，不代表错误发生在最后一步。从第 1 步开始核对 Nova 的每一步走向与朝向，找出最早偏离的一步。</p>
          <button type="button" data-early-action="hint" ${running || p.hintLevel >= 3 ? "disabled" : ""}>提示 ${Math.min(3, (p.hintLevel || 0) + 1)}</button>
          ${p.hintLevel ? `<p>${esc(m.early.hints[p.hintLevel - 1])}</p>` : ""}
          ${p.assisted ? "<p>已使用强提示，本图仅计为已完成；请换图独立排查修复一次以达到已掌握。</p>" : ""}
        </details>
        <details class="parameter-code">
          <summary>查看 Python</summary>
          <pre>${codeLines}</pre>
        </details>
        <details class="parameter-overview">
          <summary>四色俯视图与风车谷状态</summary>
          ${map(m, state, playback)}
        </details>
        <small class="early-storage">${esc(storage || "自动保存")}</small>
      </div>
      ${renderEvidence(attempt)}
      <details class="early-mastery">
        <summary>学习进度 · ${doneCount}/2${gate.mastered ? " · 已掌握" : ""}</summary>
        <ul>
          <li>${gate.guided ? "✓" : "○"} ${esc(m.early.phaseLabels[0])}</li>
          <li>${gate.transfer ? "✓" : "○"} ${esc(m.early.phaseLabels[1])}</li>
        </ul>
        ${gate.mastered ? "<p>已掌握：你已能在不同溪谷立体沙盘下先观察故障、定位首次偏离步骤并完成最小局部修复。</p>" : ""}
      </details>`;
  }

  root.CodeQuestTownV23Lesson04UI = { render, builder, map };
})(typeof globalThis !== "undefined" ? globalThis : window);
