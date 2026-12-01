// 归属工单：10a · v2.2 第 1 课：顺序搬木材建小屋（对照基线）（课程界面 UI）
// PRD 第 5 节对应行：| 1 | 顺序 | 把 3 块木材（黄色方块）搬到工地，小屋立起来 | —（`collect`） | 3 次成功采集后到达工地 | 少走 / 多走一步；漏采一块 |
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

  function collectedSetFrom(state, playback) {
    const liveKeys = playback?.event?.state?.collectedKeys;
    if (Array.isArray(liveKeys)) return new Set(liveKeys);
    if (state?.collected instanceof Set) return state.collected;
    if (Array.isArray(state?.collectedKeys)) return new Set(state.collectedKeys);
    return new Set();
  }

  function actorFrom(m, state, playback) {
    const live = playback?.event?.state;
    if (live && Number.isInteger(live.x) && Number.isInteger(live.y)) {
      return { x: live.x, y: live.y, dir: live.directionName || m.startDir || "E" };
    }
    if (state && Number.isInteger(state.x) && Number.isInteger(state.y)) {
      return { x: state.x, y: state.y, dir: state.dir || state.directionName || m.startDir || "E" };
    }
    return { x: m.startOverride?.x || 0, y: m.startOverride?.y || 0, dir: m.startDir || "E" };
  }

  function map(m, state, playback = null) {
    const size = 28;
    const grid = m.grid || [];
    const width = (grid[0] || "").length;
    const height = grid.length;
    const actor = actorFrom(m, state, playback);
    const collected = collectedSetFrom(state, playback);
    const goalPad = m.townLessonMeta?.goalPad || null;
    const houseAt = m.townLessonMeta?.houseAt || null;
    const targetMap = new Set((m.targetPositions || []).map((pt) => `${pt.x},${pt.y}`));
    const eventFailed = Boolean(
      playback?.event?.failure
      || ["fall", "collision-fail", "action-fail", "hazard-fail"].includes(playback?.event?.type)
    );
    const houseReady = Boolean(
      !state?.failed
      && !eventFailed
      && (state?.completed
        || (goalPad && collected.size >= Number(m.required || 0)
          && actor.x === goalPad.x && actor.y === goalPad.y))
    );

    const cells = grid.flatMap((row, y) => [...row].map((tile, x) => {
      if (tile === "_") return "";
      const key = `${x},${y}`;
      const isWood = targetMap.has(key);
      const isCollected = isWood && collected.has(key);
      const isGoal = Boolean(goalPad && goalPad.x === x && goalPad.y === y);
      const isHouse = Boolean(houseAt && houseAt.x === x && houseAt.y === y);
      const isStart = Boolean(m.startOverride && m.startOverride.x === x && m.startOverride.y === y);
      const isRoad = tile === "s" || tile === "S" || tile === "R";

      let fill = isRoad ? "#35537a" : "#284f49";
      let stroke = "";
      let label = isStart ? "起" : "";
      if (isWood) {
        fill = isCollected ? "#26646e" : "#8b6632";
        stroke = isCollected ? 'stroke="#7be3ff" stroke-width="1.5"' : 'stroke="#ffd060" stroke-width="1.5"';
        label = isCollected ? "已" : "木";
      } else if (isGoal) {
        fill = "#563b8a";
        stroke = 'stroke="#c99bff" stroke-width="1.5"';
        label = "终";
      } else if (isHouse) {
        fill = houseReady ? "#a85227" : "#4b4a3e";
        stroke = houseReady ? 'stroke="#ffd267" stroke-width="1.5"' : 'stroke="#c4b68c" stroke-width="1.4"';
        label = houseReady ? "屋" : "桩";
      }

      return `<g><rect x="${x * size + 1}" y="${y * size + 1}" width="26" height="26" rx="4" fill="${fill}" ${stroke}/><text x="${x * size + 14}" y="${y * size + 18}" text-anchor="middle" fill="#ffffff" font-size="10" font-weight="700">${label}</text></g>`;
    })).join("");

    const arrow = ARROWS[actor.dir] || "→";
    const startDirLabel = DIR_LABELS[m.startDir] || "东";
    const statusDesc = `已拾木材 ${collected.size}/${m.required}，小屋${houseReady ? "已立起" : "待建造"}`;

    return `<svg class="early-map foundation-map" viewBox="0 0 ${width * size} ${height * size}" role="img" aria-label="${esc(m.early?.title || "第 1 课")}俯视图：起点朝${startDirLabel}，${statusDesc}，Nova 位于 (${actor.x},${actor.y}) 朝${DIR_LABELS[actor.dir] || "东"}">${cells}<circle cx="${actor.x * size + 14}" cy="${actor.y * size + 14}" r="11" fill="#111d45" stroke="#8be5ff" stroke-width="2"/><text x="${actor.x * size + 14}" y="${actor.y * size + 18}" text-anchor="middle" fill="#ffffff" font-size="13" font-weight="700">${arrow}</text></svg><p class="early-note">起点朝${esc(startDirLabel)} · 木=木材 · 已=已拾 · 终=终点 · 桩/屋=工地/小屋 · 箭头=Nova</p>`;
  }

  function builder(m, p, { running = false, playback = null, state = null, notice = "" } = {}) {
    const L = root.CodeQuestTownLesson01;
    const d = L.draft(p);
    const desc = L.describeProgram(m, d, true);
    const event = playback?.event || null;
    const actor = actorFrom(m, state, playback);
    const collected = collectedSetFrom(state, playback);
    const goalPad = m.townLessonMeta?.goalPad || null;
    const atGoal = Boolean(goalPad && actor.x === goalPad.x && actor.y === goalPad.y);

    const palette = L.MAIN_ALLOWED.map((action) => {
      const info = L.ACTIONS[action];
      const disabled = running || (d.commands.length >= m.limit && d.selected === null);
      return `<button type="button" class="command-button${action === "collect" ? " is-logic" : ""}" data-lesson-action="add" data-value="${action}" ${disabled ? "disabled" : ""}><strong>${esc(info.label)}</strong><small>${esc(info.code)}</small></button>`;
    }).join("");

    const list = desc.steps.map((step, index) => {
      const isCurrent = event?.programStep === step.id;
      return `<li data-program-step="${step.id}" class="program-chip${step.commandId === d.selected ? " is-replacing" : ""}${isCurrent ? " is-current" : ""}"${isCurrent ? ' aria-current="step"' : ""}>
        <div class="program-command-summary"><span>${index + 1}</span><strong>${esc(step.code)}</strong></div>
        <button type="button" class="program-replace" data-lesson-action="select" data-value="${step.commandId}" aria-label="替换第 ${index + 1} 条" ${running ? "disabled" : ""}>替换</button>
        <button type="button" class="program-remove" data-lesson-action="remove" data-value="${step.commandId}" aria-label="移除第 ${index + 1} 条" ${running ? "disabled" : ""}>×</button>
      </li>`;
    }).join("");

    const stats = `木材 ${collected.size}/${m.required} · 位置 (${actor.x},${actor.y}) 朝${DIR_LABELS[actor.dir] || "东"}${atGoal ? " · 已到终点" : ""}`;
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

  function evidence(attempt) {
    if (!attempt) return "";
    const statusLabel = attempt.success
      ? "核心证据成立"
      : attempt.worldSuccess
        ? "还差关键顺序"
        : "继续调整";
    const summaryText = `已拾取 ${attempt.collectedCount ?? 0}/${attempt.requiredCount ?? 0} 块木材 · 终点 ${attempt.atGoalPad ? "已到达" : "未到达"}`;
    const recentEvents = (attempt.events || []).slice(-12);

    return `<details class="early-result early-evidence-disclosure">
      <summary><span>运行记录</span><strong>${esc(statusLabel)}</strong></summary>
      <div class="early-evidence-body">
        <p>${esc(attempt.failure || "已按顺序收齐全部木材并停在终点，小屋立起来了。")}</p>
        <p>${esc(summaryText)}</p>
        <ol class="early-trace">${recentEvents.map((item) => `<li>${esc(item.stepLabel || "世界")}：${esc(item.message)}</li>`).join("")}</ol>
      </div>
    </details>`;
  }

  function render(m, p, { storage = "", running = false, playback = null, state = null } = {}) {
    const L = root.CodeQuestTownLesson01;
    const d = L.draft(p);
    const gate = root.CodeQuestEvidence.stateGate(p, L.revision);
    const desc = L.describeProgram(m, d, true);
    const latest = (p.attempts || []).at(-1);
    const attempt = latest?.challengeKey === m.early.key ? latest : null;
    const doneCount = [gate.guided, gate.transfer].filter(Boolean).length;

    return `<div class="early-heading">
        <h2>${esc(m.early.title)}</h2>
        <span class="early-badge">${gate.mastered ? "已掌握" : `第 ${m.lessonNo} 课 · 顺序`}</span>
      </div>
      <nav class="early-phases" aria-label="本课任务包">
        ${[["guided", m.early.phaseLabels[0], gate.guided], ["challenge", m.early.phaseLabels[1], gate.transfer]].map(([phase, label, done], index) => `
          <button type="button" data-early-action="${phase}" aria-pressed="${p.phase === phase}" ${running || (phase === "challenge" && !gate.guided) ? "disabled" : ""}>
            <span>${index + 1}</span>${esc(label)}${done ? " ✓" : ""}
          </button>
        `).join("")}
      </nav>
      <p class="early-goal">${esc(m.early.goal)}</p>
      <p class="foundation-rule">${esc(m.early.rule)}</p>
      <div class="parameter-support">
        ${p.phase === "guided" && gate.guided
          ? `<button type="button" class="early-primary" data-early-action="challenge" ${running ? "disabled" : ""}>下一步：${esc(m.early.phaseLabels[1])} →</button>`
          : p.phase === "challenge"
            ? `<div class="early-options"><button type="button" data-early-action="next" ${running ? "disabled" : ""}>${gate.mastered ? "再练一张（可选）" : "换一个等价版本"}</button></div>`
            : ""}
        <details class="early-help-details">
          <summary>需要帮助？</summary>
          <p>起点不算一步；站上木材再拾取，收齐后停在终点。</p>
          <button type="button" data-early-action="hint" ${running || p.hintLevel >= 3 ? "disabled" : ""}>提示 ${Math.min(3, (p.hintLevel || 0) + 1)}</button>
          ${p.hintLevel ? `<p>${esc(m.early.hints[p.hintLevel - 1])}</p>` : ""}
          ${p.assisted ? "<p>用过强提示，请换图独立完成以达到已掌握。</p>" : ""}
        </details>
        <details class="parameter-code">
          <summary>查看 Python</summary>
          <pre>${(desc.source || "# 还没有指令").split("\n").map((lineText, idx) => `<span class="${playback?.event?.line === idx + 1 ? "is-active" : ""}">${esc(lineText) || " "}</span>`).join("")}</pre>
        </details>
        <details class="parameter-overview">
          <summary>俯视图与木材位置</summary>
          ${map(m, state, playback)}
        </details>
        <small class="early-storage">${esc(storage || "自动保存")}</small>
      </div>
      ${evidence(attempt)}
      <details class="early-mastery">
        <summary>学习进度 · ${doneCount}/2${gate.mastered ? " · 已掌握" : ""}</summary>
        <ul>
          <li>${gate.guided ? "✓" : "○"} ${esc(m.early.phaseLabels[0])}</li>
          <li>${gate.transfer ? "✓" : "○"} ${esc(m.early.phaseLabels[1])}</li>
        </ul>
        ${gate.mastered ? "<p>已掌握：你已在不同直路任务中独立完成顺序编程。</p>" : ""}
      </details>`;
  }

  root.CodeQuestTownLesson01UI = { builder, render, map };
})(typeof globalThis !== "undefined" ? globalThis : window);
