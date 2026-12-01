// 归属工单：09 · v2.3 第 3 课（悬崖石阶 vs 河岸双桥去面包房 · 课程界面 UI）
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

  function objectiveLabel(objective) {
    if (objective === "moves") return "前进次数最少";
    if (objective === "tie") return "等成本（16 条）· 计划与实跑一致";
    return "全部指令最少";
  }

  function routeName(routeId, meta) {
    if (routeId === "stair") return meta?.routes?.stair?.label || "石阶近道";
    if (routeId === "flat") return meta?.routes?.flat?.label || "河岸双桥";
    if (routeId === "mixed") return "混走两路";
    return "自定义路线";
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

  function map(m, state, attempt = null) {
    const size = 28;
    const grid = m.grid || [];
    const width = (grid[0] || "").length;
    const height = grid.length;
    const zones = m.town?.zones || {};
    const heights = m.terrain?.heights || {};
    const stairs = Array.isArray(m.terrain?.stairs) ? m.terrain.stairs : [];
    const bridges = Array.isArray(m.townLessonMeta?.bridges) ? m.townLessonMeta.bridges : [];
    const target = m.targetPositions?.[0] || { x: 0, y: 0 };
    const stairSet = new Set(m.townLessonMeta?.corridors?.stair || []);
    const flatSet = new Set(m.townLessonMeta?.corridors?.flat || []);

    const pos = {
      x: Number.isFinite(Number(state?.x)) ? Number(state.x) : Number(m.startOverride?.x || 0),
      y: Number.isFinite(Number(state?.y)) ? Number(state.y) : Number(m.startOverride?.y || 0)
    };
    const dir = state?.dir || state?.directionName || m.startDir || "E";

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
          <path d="M${rx + 5} ${cy - 2} Q${cx} ${cy - 5} ${rx + size - 7} ${cy - 2} M${rx + 6} ${cy + 4} Q${cx} ${cy + 1} ${rx + size - 6} ${cy + 4}" fill="none" stroke="#b6e7ff" stroke-width="1.1" stroke-linecap="round"/>
        </g>`;
      }

      const isBridge = bridges.some((b) => Number(b.at?.x) === x && Number(b.at?.y) === y);
      const isTarget = Number(target.x) === x && Number(target.y) === y;
      const isStart = Number(m.startOverride?.x) === x && Number(m.startOverride?.y) === y;
      const tileHeight = Number(heights[key] || 0);
      const zone = zones[key];

      if (isBridge) {
        return `<g>
          <rect x="${rx}" y="${ry}" width="${size - 2}" height="${size - 2}" rx="4" fill="#b47539" stroke="#f2c484" stroke-width="1.3"/>
          <text x="${cx}" y="${cy + 3.5}" text-anchor="middle" fill="#fff7e2" font-size="9.5" font-weight="700">桥</text>
        </g>`;
      }

      if (isTarget) {
        return `<g>
          <rect x="${rx}" y="${ry}" width="${size - 2}" height="${size - 2}" rx="4" fill="#c78b18" stroke="#ffe67a" stroke-width="1.8"/>
          <text x="${cx}" y="${y * size + 10.5}" text-anchor="middle" fill="#fff6cf" font-size="6.8">${tileHeight > 0 ? `H${tileHeight}` : "包"}</text>
          <text x="${cx}" y="${y * size + 22.5}" text-anchor="middle" fill="#ffffff" font-size="10.5" font-weight="700">包</text>
        </g>`;
      }

      const baseFill = tile === "#"
        ? "#454f63"
        : (ZONE_FILLS[zone] || (tile === "s" || tile === "S" ? "#8d6d3b" : "#316b46"));
      const stroke = tileHeight > 0
        ? ' stroke="#ffe08a" stroke-width="1.4"'
        : stairSet.has(key)
          ? ' stroke="#7de5ff" stroke-width="0.9"'
          : flatSet.has(key)
            ? ' stroke="#ffd28c" stroke-width="0.9"'
            : "";
      const label = isStart ? "起" : tileHeight > 0 ? `H${tileHeight}` : "";

      return `<g>
        <rect x="${rx}" y="${ry}" width="${size - 2}" height="${size - 2}" rx="4" fill="${baseFill}"${stroke}/>
        ${label ? `<text x="${cx}" y="${y * size + 18}" text-anchor="middle" fill="${isStart ? "#bfe2ff" : "#fff1b8"}" font-size="${isStart ? "8.5" : "7.5"}">${label}</text>` : ""}
      </g>`;
    })).join("");

    const pathPoints = Array.isArray(attempt?.visitedPath) && attempt.visitedPath.length > 1
      ? `<polyline fill="none" stroke="#ffd267" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" stroke-opacity="0.85" points="${attempt.visitedPath.map((pt) => `${pt.x * size + size / 2},${pt.y * size + size / 2}`).join(" ")}"/>`
      : "";

    const stairMarks = stairs.map((stair) => renderStairMarker(stair, size)).join("");
    const nova = `
      <circle cx="${pos.x * size + size / 2}" cy="${pos.y * size + size / 2}" r="9.5" fill="#111d45" stroke="#8be5ff" stroke-width="2"/>
      <text x="${pos.x * size + size / 2}" y="${pos.y * size + size / 2 + 4}" text-anchor="middle" fill="#ffffff" font-size="11.5" font-weight="700">${ARROWS[dir] || "→"}</text>
    `;

    return `<svg class="early-map navigation-map" viewBox="0 0 ${width * size} ${height * size}" role="img" aria-label="${esc(m.early?.title || "第3课")}立体沙盘俯视图；Nova 位于 (${pos.x},${pos.y}) 朝${DIR_LABELS[dir] || "东"}；面包位于 (${target.x},${target.y})">${cells}${pathPoints}${stairMarks}${nova}</svg>
      <p class="early-note">图例：起=村口 · 桥=跨河木桥 · 阶=石阶 · H1/H2=高台 · 包=山顶面包房前 · 箭头=Nova（${DIR_LABELS[dir] || "东"}）</p>`;
  }

  function builder(m, p, { running = false, playback = null, state = null, notice = "" } = {}) {
    const L = root.CodeQuestTownV23Lesson03;
    const d = L.draft(p);
    const desc = L.describeProgram(m, d, true);
    const event = playback?.event || null;
    const liveDir = event?.state?.directionName || state?.dir || m.startDir || "E";
    const meta = m.townLessonMeta;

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

    const moveCount = d.commands.filter((c) => c.action === "move").length;
    const turnCount = d.commands.filter((c) => c.action === "left" || c.action === "right").length;
    const planText = d.plan ? routeName(d.plan, meta) : "未选择";
    const stats = `计划：${planText} · 已编 ${moveCount} 前进 / ${turnCount} 转向 / 共 ${d.commands.length} 条 · 目标：${objectiveLabel(m.semanticConstraints?.objective)} · 朝${DIR_LABELS[liveDir] || "东"}`;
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

  function tools(m, d, running) {
    const routes = Object.values(m.townLessonMeta?.routes || {});
    const objective = m.semanticConstraints?.objective;
    return `<section class="navigation-choice">
      <strong>本阶段目标：${esc(objectiveLabel(objective))}</strong>
      <div class="navigation-route-grid">${routes.map((r) => `
        <button type="button" data-lesson-action="plan" data-value="${esc(r.id)}" aria-pressed="${d.plan === r.id}" ${running ? "disabled" : ""}>
          <b>${esc(r.label)}</b>
          <span>${r.moves} 前进 · ${r.turns} 转向 · 共 ${r.total} 条</span>
        </button>
      `).join("")}</div>
      <p>先在地图上对比两条走廊，选定行前计划再按选定路线编写指令。</p>
    </section>`;
  }

  function evidence(m, attempt) {
    if (!attempt) return "";
    const meta = m.townLessonMeta;
    const statusLabel = attempt.success
      ? "核心证据成立"
      : attempt.worldSuccess
        ? "到达但计划或成本不符"
        : "继续调整";
    const planLabel = attempt.plan ? routeName(attempt.plan, meta) : "未选";
    const actualLabel = routeName(attempt.actualRoute, meta);
    const costSummary = `计划：${planLabel} · 实际：${actualLabel} · ${attempt.costs?.moves ?? 0} 前进 · ${attempt.costs?.turns ?? 0} 转向 · 共 ${attempt.costs?.total ?? 0} 条`;
    const recentEvents = (attempt.events || []).slice(-14);

    return `<details class="early-result early-evidence-disclosure">
      <summary><span>运行记录</span><strong>${esc(statusLabel)}</strong></summary>
      <div class="early-evidence-body">
        <p>${esc(attempt.failure || "计划、实际走廊与当前成本目标完全一致。")}</p>
        <p>${esc(costSummary)}</p>
        <ol class="early-trace">${recentEvents.map((item) => `<li>${esc(item.stepLabel || "世界")}：${esc(item.message)}</li>`).join("")}</ol>
      </div>
    </details>`;
  }

  function render(m, p, { storage = "", running = false, playback = null, state = null } = {}) {
    const L = root.CodeQuestTownV23Lesson03;
    const d = L.draft(p);
    const gate = root.CodeQuestEvidence.stateGate(p, L.revision);
    const latest = (p.attempts || []).at(-1);
    const attempt = latest?.challengeKey === m.early.key ? latest : null;
    const desc = L.describeProgram(m, d, true);
    const liveState = playback?.event?.state || state || null;
    const doneCount = [gate.guided, gate.transfer].filter(Boolean).length;

    return `<div class="early-heading">
        <h2>${esc(m.early.title)}</h2>
        <span class="early-badge">${gate.mastered ? "已掌握" : `第 ${m.lessonNo} 课`}</span>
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
      ${tools(m, d, running)}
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
          ${map(m, liveState, attempt)}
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
        ${gate.mastered ? "<p>已掌握：你已能在不同优化目标下独立规划并验证送面路线。</p>" : ""}
      </details>`;
  }

  root.CodeQuestTownV23Lesson03UI = { builder, render, map };
})(typeof globalThis !== "undefined" ? globalThis : window);
