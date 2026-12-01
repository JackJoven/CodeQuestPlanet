// 归属工单：07 · v2.3 第 1 课（运木跨桥建山坡小屋 · 课程界面 UI）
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
    farm: "#316b46",
    plaza: "#8d6d3b",
    fort: "#1b7892",
    workshop: "#244f9e"
  };

  function houseProgress(collectedCount, required, atGoal, completed) {
    if (collectedCount >= required && (atGoal || completed)) {
      return { stage: "complete", short: "完", label: "冒烟完工" };
    }
    if (collectedCount >= 2) {
      return { stage: "roof", short: "顶", label: collectedCount >= required ? "待进终点" : "盖上蓝顶" };
    }
    if (collectedCount >= 1) {
      return { stage: "wall", short: "墙", label: "长出墙体" };
    }
    return { stage: "stakes", short: "基", label: "木桩地基" };
  }

  function renderStairMarker(stair, size) {
    const fx = Number(stair.from?.x || 0);
    const fy = Number(stair.from?.y || 0);
    const tx = Number(stair.to?.x || 0);
    const ty = Number(stair.to?.y || 0);
    const mx = ((fx + tx) / 2 + 0.5) * size;
    const my = ((fy + ty) / 2 + 0.5) * size;
    const horiz = fy === ty;
    return `<g>
      <rect x="${mx - (horiz ? 5 : 9)}" y="${my - (horiz ? 9 : 5)}" width="${horiz ? 10 : 18}" height="${horiz ? 18 : 10}" rx="2" fill="#e9bd6b" stroke="#5b3d12" stroke-width="1"/>
      <text x="${mx}" y="${my + 3}" text-anchor="middle" fill="#2c1d07" font-size="7.5" font-weight="700">阶</text>
    </g>`;
  }

  function map(m, state) {
    const size = 32;
    const grid = m.grid || [];
    const width = (grid[0] || "").length;
    const height = grid.length;
    const zones = m.town?.zones || {};
    const heights = m.terrain?.heights || {};
    const stairs = Array.isArray(m.terrain?.stairs) ? m.terrain.stairs : [];
    const bridges = Array.isArray(m.townLessonMeta?.bridges) ? m.townLessonMeta.bridges : [];
    const woodSpots = Array.isArray(m.townLessonMeta?.woodSpots) ? m.townLessonMeta.woodSpots : (m.targetPositions || []);
    const goalPad = m.townLessonMeta?.goalPad || m.semanticConstraints?.goalPad;
    const houseAt = m.townLessonMeta?.houseAt;
    const required = Number(m.required || 3);

    const pos = {
      x: Number.isFinite(Number(state?.x)) ? Number(state.x) : Number(m.startOverride?.x || 0),
      y: Number.isFinite(Number(state?.y)) ? Number(state.y) : Number(m.startOverride?.y || 0)
    };
    const dir = state?.dir || state?.directionName || m.startDir || "E";
    const collectedSet = state?.collected instanceof Set
      ? state.collected
      : new Set(Array.isArray(state?.collectedKeys) ? state.collectedKeys : []);
    const collectedCount = collectedSet.size;
    const atGoal = Boolean(
      goalPad
      && Number(pos.x) === Number(goalPad.x)
      && Number(pos.y) === Number(goalPad.y)
    );
    const house = houseProgress(collectedCount, required, atGoal, Boolean(state?.completed));

    const cells = grid.flatMap((row, y) => [...row].map((tile, x) => {
      if (tile === "_" || tile === " ") return "";
      const key = `${x},${y}`;
      const rx = x * size + 1;
      const ry = y * size + 1;
      const cx = x * size + size / 2;
      const cy = y * size + size / 2;

      if (tile === "~") {
        return `<g>
          <rect x="${rx}" y="${ry}" width="${size - 2}" height="${size - 2}" rx="4" fill="#237fc9" stroke="#76c9ff" stroke-width="0.9"/>
          <path d="M${rx + 6} ${cy - 2} Q${cx} ${cy - 6} ${rx + size - 8} ${cy - 2} M${rx + 7} ${cy + 5} Q${cx} ${cy + 1} ${rx + size - 7} ${cy + 5}" fill="none" stroke="#b6e7ff" stroke-width="1.2" stroke-linecap="round"/>
        </g>`;
      }

      const tileHeight = Number(heights[key] || 0);
      const isBridge = bridges.some((b) => Number(b.at?.x) === x && Number(b.at?.y) === y);
      const isWood = woodSpots.some((pt) => Number(pt.x) === x && Number(pt.y) === y);
      const isGoal = Boolean(goalPad && Number(goalPad.x) === x && Number(goalPad.y) === y);
      const isHouse = Boolean(houseAt && Number(houseAt.x) === x && Number(houseAt.y) === y);
      const isStart = Number(m.startOverride?.x) === x && Number(m.startOverride?.y) === y;
      const zone = zones[key];

      if (isHouse) {
        const houseFill = house.stage === "complete"
          ? "#236b4d"
          : house.stage === "roof"
            ? "#2d6cb5"
            : house.stage === "wall"
              ? "#6f5d42"
              : "#4b4a3e";
        return `<g>
          <rect x="${rx}" y="${ry}" width="${size - 2}" height="${size - 2}" rx="4" fill="${houseFill}" stroke="#8be5ff" stroke-width="1.6"/>
          <text x="${cx}" y="${y * size + 11}" text-anchor="middle" fill="#e9eefc" font-size="7.5">小屋</text>
          <text x="${cx}" y="${y * size + 24.5}" text-anchor="middle" fill="#ffffff" font-size="11" font-weight="700">${house.short}</text>
        </g>`;
      }

      if (isGoal) {
        return `<g>
          <rect x="${rx}" y="${ry}" width="${size - 2}" height="${size - 2}" rx="4" fill="#6d3a96" stroke="#e4b7ff" stroke-width="1.8"/>
          <text x="${cx}" y="${cy + 4}" text-anchor="middle" fill="#ffffff" font-size="10.5" font-weight="700">终</text>
        </g>`;
      }

      if (isWood) {
        const picked = collectedSet.has(key);
        return `<g>
          <rect x="${rx}" y="${ry}" width="${size - 2}" height="${size - 2}" rx="4" fill="${picked ? "#2a694f" : "#c78b18"}" stroke="${picked ? "#8ff0c0" : "#ffe67a"}" stroke-width="1.6"/>
          <text x="${cx}" y="${cy + 4}" text-anchor="middle" fill="#ffffff" font-size="10" font-weight="700">${picked ? "木✓" : "木"}</text>
        </g>`;
      }

      if (isBridge) {
        return `<g>
          <rect x="${rx}" y="${ry}" width="${size - 2}" height="${size - 2}" rx="4" fill="#b47539" stroke="#f2c484" stroke-width="1.3"/>
          <text x="${cx}" y="${cy + 4}" text-anchor="middle" fill="#fff7e2" font-size="10" font-weight="700">桥</text>
        </g>`;
      }

      const baseFill = tile === "#"
        ? "#485266"
        : (ZONE_FILLS[zone] || "#316b46");
      const stroke = tileHeight > 0 ? ' stroke="#ffe08a" stroke-width="1.3"' : "";
      const cellLabel = isStart ? "起" : tileHeight > 0 ? `H${tileHeight}` : "";

      return `<g>
        <rect x="${rx}" y="${ry}" width="${size - 2}" height="${size - 2}" rx="4" fill="${baseFill}"${stroke}/>
        ${cellLabel ? `<text x="${cx}" y="${y * size + 20}" text-anchor="middle" fill="${isStart ? "#bfe2ff" : "#fff1b8"}" font-size="${isStart ? "9" : "7.5"}">${cellLabel}</text>` : ""}
      </g>`;
    })).join("");

    const stairMarks = stairs.map((stair) => renderStairMarker(stair, size)).join("");
    const nova = `
      <circle cx="${pos.x * size + size / 2}" cy="${pos.y * size + size / 2}" r="10.5" fill="#111d45" stroke="#8be5ff" stroke-width="2"/>
      <text x="${pos.x * size + size / 2}" y="${pos.y * size + size / 2 + 4.5}" text-anchor="middle" fill="#ffffff" font-size="12.5" font-weight="700">${ARROWS[dir] || "→"}</text>
    `;

    return `<svg class="early-map foundation-map" viewBox="0 0 ${width * size} ${height * size}" role="img" aria-label="${esc(m.early?.title || "第1课")}立体沙盘俯视图；Nova 位于 (${pos.x},${pos.y}) 朝${DIR_LABELS[dir] || "东"}；已拾取木材 ${collectedCount}/${required}；蓝顶小屋：${house.label}">${cells}${stairMarks}${nova}</svg>
      <p class="early-note">图例：起=起点 · 木=木材 · 桥=木桥 · 阶=台阶 · H1/H2=高台 · 终=终点垫 · 小屋(基/墙/顶/完)</p>`;
  }

  function builder(m, p, { running = false, playback = null, state = null, notice = "" } = {}) {
    const L = root.CodeQuestTownV23Lesson01;
    const d = L.draft(p);
    const desc = L.describeProgram(m, d, true);
    const event = playback?.event || null;

    const palette = L.ALLOWED.map((action) => {
      const info = L.ACTIONS[action];
      const disabled = running || (d.commands.length >= m.limit && d.selected === null);
      return `<button type="button" class="command-button${action === "collect" ? " is-logic" : ""}" data-lesson-action="add" data-value="${action}" ${disabled ? "disabled" : ""}><strong>${esc(info.label)}</strong><small>${esc(info.code)}</small></button>`;
    }).join("");

    const list = desc.steps.map((step, index) => {
      const isCurrent = event?.programStep === step.id;
      return `<li data-program-step="${step.id}" class="program-chip${step.commandId === d.selected ? " is-replacing" : ""}${isCurrent ? " is-current" : ""}"${isCurrent ? ' aria-current="step"' : ""}>
        <div class="program-command-summary"><span>${index + 1}</span><strong>${esc(step.code)}</strong></div>
        <button type="button" class="program-replace" data-lesson-action="select" data-value="${step.commandId}" aria-label="替换第 ${index + 1} 条 ${esc(step.code)}" ${running ? "disabled" : ""}>替换</button>
        <button type="button" class="program-remove" data-lesson-action="remove" data-value="${step.commandId}" aria-label="移除第 ${index + 1} 条 ${esc(step.code)}" ${running ? "disabled" : ""}>×</button>
      </li>`;
    }).join("");

    const collectedKeys = event?.state?.collectedKeys || (state?.collected instanceof Set ? [...state.collected] : []);
    const collectedCount = collectedKeys.length;
    const required = Number(m.required || 3);
    const goalPad = m.townLessonMeta?.goalPad;
    const liveX = event?.state?.x ?? state?.x;
    const liveY = event?.state?.y ?? state?.y;
    const atGoal = Boolean(goalPad && Number(liveX) === Number(goalPad.x) && Number(liveY) === Number(goalPad.y));
    const house = houseProgress(collectedCount, required, atGoal, Boolean(state?.completed));
    const liveDir = event?.state?.directionName || state?.dir || m.startDir || "E";

    const stats = `木材 ${collectedCount}/${required} · 蓝顶小屋：${house.label} · 朝${DIR_LABELS[liveDir] || "东"}`;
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

  function evidence(m, attempt) {
    if (!attempt) return "";
    const statusLabel = attempt.success
      ? "核心证据成立"
      : attempt.worldSuccess
        ? "终点已到，顺序待调整"
        : "继续调整";
    const summaryText = `已拾取木材 ${attempt.collectedCount ?? 0}/${attempt.requiredWood ?? 3} · 终点状态：${attempt.atGoal ? "停在终点垫" : "未停在终点垫"} · 前进 ${attempt.movesCount ?? 0} 步`;
    const recentEvents = (attempt.events || []).slice(-12);

    return `<details class="early-result early-evidence-disclosure">
      <summary><span>运行记录</span><strong>${esc(statusLabel)}</strong></summary>
      <div class="early-evidence-body">
        <p>${esc(attempt.failure || "按顺序收齐 3 块木材并停在终点垫，蓝顶小屋顺利完工。")}</p>
        <p>${esc(summaryText)}</p>
        <ol class="early-trace">${recentEvents.map((item) => `<li>${esc(item.stepLabel || "世界")}：${esc(item.message)}</li>`).join("")}</ol>
      </div>
    </details>`;
  }

  function render(m, p, { storage = "", running = false, playback = null, state = null } = {}) {
    const L = root.CodeQuestTownV23Lesson01;
    const d = L.draft(p);
    const gate = root.CodeQuestEvidence.stateGate(p, L.revision);
    const latest = (p.attempts || []).at(-1);
    const attempt = latest?.challengeKey === m.early.key ? latest : null;
    const desc = L.describeProgram(m, d, true);
    const liveState = playback?.event?.state || state || null;
    const doneCount = [gate.guided, gate.transfer].filter(Boolean).length;

    return `<div class="early-heading">
        <h2>${esc(m.early.title)}</h2>
        <span class="early-badge">${gate.mastered ? "已掌握" : `第 ${m.lessonNo} 课 · 顺序`}</span>
      </div>
      <nav class="early-phases" aria-label="本课任务阶段">
        ${[["guided", m.early.phaseLabels[0], gate.guided], ["challenge", m.early.phaseLabels[1], gate.transfer]].map(([phase, label, done], i) => `
          <button type="button" data-early-action="${phase}" aria-pressed="${p.phase === phase}" ${running || (phase === "challenge" && !gate.guided) ? "disabled" : ""}>
            <span>${i + 1}</span>${esc(label)}${done ? " ✓" : ""}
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
          <button type="button" data-early-action="hint" ${running || p.hintLevel >= 3 ? "disabled" : ""}>提示 ${Math.min(3, (p.hintLevel || 0) + 1)}</button>
          ${p.hintLevel ? `<p>${esc(m.early.hints[p.hintLevel - 1])}</p>` : ""}
          ${p.assisted ? "<p>已使用强提示，本图只能标记为已完成；请换图独立完成以达到已掌握。</p>" : ""}
        </details>
        <details class="parameter-code">
          <summary>查看 Python</summary>
          <pre>${(desc.source || "# 还没有指令").split("\n").map((lineText, idx) => `<span class="${playback?.event?.line === idx + 1 ? "is-active" : ""}">${esc(lineText) || " "}</span>`).join("")}</pre>
        </details>
        <details class="parameter-overview">
          <summary>俯视图与沙盘状态</summary>
          ${map(m, liveState)}
        </details>
        <small class="early-storage">${esc(storage || "自动保存")}</small>
      </div>
      ${evidence(m, attempt)}
      <details class="early-mastery">
        <summary>学习进度 · ${doneCount}/2${gate.mastered ? " · 已掌握" : ""}</summary>
        <ul>
          <li>${gate.guided ? "✓" : "○"} ${esc(m.early.phaseLabels[0])}</li>
          <li>${gate.transfer ? "✓" : "○"} ${esc(m.early.phaseLabels[1])}</li>
        </ul>
        ${gate.mastered ? "<p>已掌握：你已在不同四色立体沙盘中独立完成顺序拾木与蓝顶小屋交付。</p>" : ""}
      </details>`;
  }

  root.CodeQuestTownV23Lesson01UI = { builder, render, map };
})(typeof globalThis !== "undefined" ? globalThis : window);
