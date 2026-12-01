// 归属工单：10b · v2.2 第 2 课：相对转向送种子给农夫（课程界面 UI）
// PRD 第 5 节对应行：| 2 | 转向 | 绕过树林给农夫送种子 | — | 至少一次左转与一次右转产生正确朝向 | 镜头旋转当成角色转向 |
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

  function resolveActor(m, state, playback) {
    const live = playback?.event?.state;
    if (live && Number.isInteger(live.x) && Number.isInteger(live.y)) {
      return {
        x: live.x,
        y: live.y,
        dir: live.directionName || m.startDir || "E",
        collected: Array.isArray(live.collectedKeys) ? live.collectedKeys.length : 0
      };
    }
    if (state && Number.isInteger(state.x) && Number.isInteger(state.y)) {
      return {
        x: state.x,
        y: state.y,
        dir: state.dir || m.startDir || "E",
        collected: state.collected?.size ?? 0
      };
    }
    return {
      x: Number(m.startOverride?.x ?? 0),
      y: Number(m.startOverride?.y ?? 0),
      dir: m.startDir || "E",
      collected: 0
    };
  }

  function map(m, state, playback = null) {
    const size = 28;
    const grid = m.grid || [];
    const width = (grid[0] || "").length * size;
    const height = grid.length * size;
    const f = m.foundation || {};
    const seed = f.seed || m.targetPositions?.[0] || null;
    const goalPad = f.goalPad || null;
    const houseAt = f.houseAt || null;
    const plotAt = f.plotAt || null;
    const actor = resolveActor(m, state, playback);
    const seedCollected = actor.collected >= Number(m.required || 1);
    const arrivedAtGoal = Boolean(
      state?.completed
      || (goalPad && actor.x === goalPad.x && actor.y === goalPad.y)
    );
    const plotBloomed = seedCollected && arrivedAtGoal;

    const cells = grid.flatMap((row, y) => [...row].map((tile, x) => {
      if (tile === "_") return "";
      const isSeed = Boolean(seed && seed.x === x && seed.y === y);
      const isGoal = Boolean(goalPad && goalPad.x === x && goalPad.y === y);
      const isHouse = Boolean(houseAt && houseAt.x === x && houseAt.y === y);
      const isPlot = Boolean(plotAt && plotAt.x === x && plotAt.y === y);
      const isStart = Boolean(m.startOverride && m.startOverride.x === x && m.startOverride.y === y);
      const isPine = tile === "#";
      const isRoad = tile === "s" || tile === "S";

      let fill = isRoad ? "#3f6257" : "#284f49";
      let stroke = "";
      let label = "";
      let textColor = "#dceef8";

      if (isPine) {
        fill = "#1b4432";
        stroke = 'stroke="#43865c" stroke-width="1"';
        label = "林";
        textColor = "#b8f3c7";
      } else if (isHouse) {
        fill = "#7c4b2b";
        stroke = 'stroke="#e09a5c" stroke-width="1.2"';
        label = "屋";
        textColor = "#fff3df";
      } else if (isPlot) {
        fill = plotBloomed ? "#2d7b4b" : "#6c4527";
        stroke = plotBloomed ? 'stroke="#82ee58" stroke-width="1.4"' : 'stroke="#b48358" stroke-width="1.2"';
        label = plotBloomed ? "苗" : "田";
        textColor = "#ffffff";
      } else if (isGoal) {
        fill = "#4f3e92";
        stroke = 'stroke="#c19dff" stroke-width="1.5"';
        label = "农";
        textColor = "#ffffff";
      } else if (isSeed && !seedCollected) {
        fill = "#8b6632";
        stroke = 'stroke="#ffd264" stroke-width="1.4"';
        label = "种";
        textColor = "#ffffff";
      } else if (isStart) {
        label = "起";
      }

      return `<g><rect x="${x * size + 1}" y="${y * size + 1}" width="${size - 2}" height="${size - 2}" rx="3" fill="${fill}" ${stroke}/>${label ? `<text x="${x * size + size / 2}" y="${y * size + 18}" text-anchor="middle" fill="${textColor}" font-size="10.5" font-weight="700">${label}</text>` : ""}</g>`;
    })).join("");

    const arrow = ARROWS[actor.dir] || "→";
    const dirName = DIR_LABELS[actor.dir] || "东";
    const startName = DIR_LABELS[m.startDir] || "东";
    const aria = `${esc(m.early?.title || "松林村道")}俯视图：起点朝${startName}，当前 Nova 在 (${actor.x},${actor.y}) 朝${dirName}`;

    return `<svg class="early-map foundation-map" viewBox="0 0 ${width} ${height}" role="img" aria-label="${aria}">${cells}<circle cx="${actor.x * size + size / 2}" cy="${actor.y * size + size / 2}" r="11" fill="#111d45" stroke="#8be5ff" stroke-width="2"/><text x="${actor.x * size + size / 2}" y="${actor.y * size + 18}" text-anchor="middle" fill="#ffffff" font-size="13" font-weight="700">${arrow}</text></svg><p class="early-note">起点朝${esc(startName)} · 林=松林 · 种=种子 · 农=农夫 · 田/苗=农田 · 箭头=Nova（${esc(dirName)}）${m.early?.independent ? "；画面视角已旋转，左右仍按 Nova 箭头判断" : ""}</p>`;
  }

  function builder(m, p, { running = false, playback = null, state = null, notice = "" } = {}) {
    const L = root.CodeQuestTownLesson02;
    const d = L.draft(p);
    const desc = L.program(m, d, true);
    const event = playback?.event || null;
    const limit = Number.isInteger(m?.limit) && m.limit > 0 ? m.limit : L.DEFAULT_LIMIT;
    const paletteFull = d.commands.length >= limit && d.selected === null;

    const palette = L.ALLOWED_ACTIONS.map((action) => {
      const info = L.ACTIONS[action];
      return `<button class="command-button${action === "collect" ? " is-logic" : ""}" data-lesson-action="add" data-value="${action}" type="button" ${running || paletteFull ? "disabled" : ""}><strong>${esc(info.label)}</strong><small>${esc(info.code)}</small></button>`;
    }).join("");

    const list = desc.steps.map((step) => {
      const isSelected = step.commandId === d.selected;
      const isCurrent = event?.programStep === step.id;
      return `<li data-program-step="${step.id}" class="program-chip${isSelected ? " is-replacing" : ""}${isCurrent ? " is-current" : ""}" ${isCurrent ? 'aria-current="step"' : ""}>
        <div class="program-command-summary"><span>${step.index + 1}</span><strong>${esc(step.code)}</strong></div>
        <button class="program-replace" data-lesson-action="select" data-value="${step.commandId}" aria-label="替换第 ${step.index + 1} 条" ${running ? "disabled" : ""}>替换</button>
        <button class="program-remove" data-lesson-action="remove" data-value="${step.commandId}" aria-label="移除第 ${step.index + 1} 条" ${running ? "disabled" : ""}>×</button>
      </li>`;
    }).join("");

    const actor = resolveActor(m, state, playback);
    const goalPad = m.foundation?.goalPad;
    const atGoal = Boolean(goalPad && actor.x === goalPad.x && actor.y === goalPad.y);
    const statusText = `Nova 朝${DIR_LABELS[actor.dir] || "东"} · 种子 ${Math.min(1, actor.collected)}/1${atGoal ? " · 已到农夫" : ""}`;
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
      feedback: `<span class="parameter-state">${esc(statusText)}</span>${liveFlow}${feedbackNotice}`
    };
  }

  function render(m, p, { storage = "", running = false, playback = null, state = null } = {}) {
    const L = root.CodeQuestTownLesson02;
    const d = L.draft(p);
    const gate = root.CodeQuestEvidence.stateGate(p, L.revision);
    const desc = L.program(m, d, true);
    const event = playback?.event || null;
    const latest = (p.attempts || []).at(-1);
    const attempt = latest?.challengeKey === m.early.key ? latest : null;
    const doneCount = [gate.guided, gate.transfer].filter(Boolean).length;

    return `<div class="early-heading">
        <h2>${esc(m.early.title)}</h2>
        <span class="early-badge">${gate.mastered ? "已掌握" : `第 ${m.lessonNo} 课 · 方向`}</span>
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
          <p>只看 Nova 的箭头判断左右；拖动或旋转画面不会改变程序方向。</p>
          <button type="button" data-early-action="hint" ${running || p.hintLevel >= 3 ? "disabled" : ""}>提示 ${Math.min(3, (p.hintLevel || 0) + 1)}</button>
          ${p.hintLevel ? `<p>${esc(m.early.hints[p.hintLevel - 1])}</p>` : ""}
          ${p.assisted ? "<p>用过强提示，请换图独立验证。</p>" : ""}
        </details>
        <details class="parameter-code">
          <summary>查看 Python</summary>
          <pre>${(desc.source || "# 还没有指令").split("\n").map((lineText, idx) => `<span class="${event?.line === idx + 1 ? "is-active" : ""}">${esc(lineText) || " "}</span>`).join("")}</pre>
        </details>
        <details class="parameter-overview">
          <summary>俯视图</summary>
          ${map(m, state, playback)}
        </details>
        <small class="early-storage">${esc(storage || "自动保存")}</small>
      </div>
      ${attempt ? `<details class="early-result early-evidence-disclosure">
        <summary>运行记录</summary>
        <p>${esc(attempt.failure || "已把种子送到农夫那，转向证据成立。")}</p>
        <p>起始朝${esc(DIR_LABELS[attempt.initialDirection] || attempt.initialDirection)} · 左转 ${attempt.leftTurns ?? 0} 次 · 右转 ${attempt.rightTurns ?? 0} 次 · 转向位置${attempt.turnStayed ? "未改变" : "发生改变"} · ${attempt.redundantSpin ? "存在多余空转" : "无多余空转"}。</p>
      </details>` : ""}
      <details class="early-mastery">
        <summary>学习进度 · ${doneCount}/2${gate.mastered ? " · 已掌握" : ""}</summary>
        <ul>
          <li>${gate.guided ? "✓" : "○"} ${esc(m.early.phaseLabels[0])}</li>
          <li>${gate.transfer ? "✓" : "○"} ${esc(m.early.phaseLabels[1])}</li>
        </ul>
      </details>`;
  }

  root.CodeQuestTownLesson02UI = { render, builder, map };
})(typeof globalThis !== "undefined" ? globalThis : window);
