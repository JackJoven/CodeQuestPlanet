// 归属工单：10c · v2.2 第 3 课：去集市取面包·路线成本规划（课程界面 UI）
// PRD 第 5 节对应行：| 3 | 路线成本 | 去集市：平路还是台阶捷径 | — | 预测的路线成本与实际一致 | 以为台阶要多算步数 |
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

  const LANDMARK_STYLES = {
    bakery: { fill: "#a84a26", stroke: "#ffd267", text: "烤" },
    "shop-live": { fill: "#8f3b3b", stroke: "#ffba94", text: "店" },
    windmill: { fill: "#466e4c", stroke: "#d5f5b0", text: "风" },
    house: { fill: "#6e4e35", stroke: "#f0b67d", text: "屋" },
    "house-blue": { fill: "#385b7c", stroke: "#9ed7ff", text: "屋" },
    stall: { fill: "#7d4928", stroke: "#ffd267", text: "摊" },
    "farm-plot": { fill: "#4b6f35", stroke: "#c7e887", text: "田" },
    pines: { fill: "#28573d", stroke: "#7cd196", text: "林" },
    crates: { fill: "#664a30", stroke: "#d6a76c", text: "箱" }
  };

  function objectiveText(objective) {
    if (objective === "moves") return "前进次数最少";
    if (objective === "tie") return "等成本（16 = 16），计划与实跑须一致";
    return "全部指令最少";
  }

  function routeName(routes, id) {
    if (id && routes?.[id]) return routes[id].label;
    return id === "custom" ? "自定义路线" : "未选择";
  }

  function resolveActor(m, state, playback) {
    const live = playback?.event?.state;
    if (live && Number.isInteger(live.x) && Number.isInteger(live.y)) {
      return {
        x: live.x,
        y: live.y,
        dir: live.directionName || m.startDir || "E"
      };
    }
    if (state && Number.isInteger(state.x) && Number.isInteger(state.y)) {
      return {
        x: state.x,
        y: state.y,
        dir: state.dir || m.startDir || "E"
      };
    }
    return {
      x: m.startOverride.x,
      y: m.startOverride.y,
      dir: m.startDir || "E"
    };
  }

  function isTargetCollected(target, state, playback) {
    const key = `${target.x},${target.y}`;
    const liveKeys = playback?.event?.state?.collectedKeys;
    if (Array.isArray(liveKeys)) return liveKeys.includes(key);
    if (state?.collected instanceof Set) return state.collected.has(key);
    if (Array.isArray(state?.collected)) return state.collected.includes(key);
    return false;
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

  function map(m, state = null, playback = null) {
    const size = 28;
    const rules = root.CodeQuestWorldRules;
    const actor = resolveActor(m, state, playback);
    const nav = m.navigation || {};
    const target = m.targetPositions[0];
    const collected = target ? isTargetCollected(target, state, playback) : false;
    const stairSet = new Set(nav.stairExclusive || []);
    const flatSet = new Set(nav.flatExclusive || []);
    const sharedSet = new Set(nav.sharedCoords || []);
    const bridgeSet = new Set(
      (nav.bridges || []).map((b) => `${b.at.x},${b.at.y}`)
    );
    const landmarkByCoord = new Map();
    for (const item of nav.landmarks || []) {
      if (item?.at) landmarkByCoord.set(`${item.at.x},${item.at.y}`, item.kind);
    }
    const stairs = Array.isArray(m.terrain?.stairs) ? m.terrain.stairs : [];
    const stairUpPoints = new Set(
      stairs.map((st) => `${st.to.x},${st.to.y}`)
    );

    const cells = (m.grid || []).flatMap((row, y) => [...row].map((tile, x) => {
      if (tile === "_" || tile === " ") return "";
      const p = { x, y };
      const key = `${x},${y}`;
      const rx = x * size + 1;
      const ry = y * size + 1;

      if (tile === "~") {
        return `<g>
          <rect x="${rx}" y="${ry}" width="${size - 2}" height="${size - 2}" rx="4" fill="#2376b0" stroke="#7bd3ff" stroke-width="0.9"/>
          <text x="${x * size + size / 2}" y="${y * size + 18}" text-anchor="middle" fill="#c7efff" font-size="10" font-weight="700">~</text>
        </g>`;
      }

      if (tile === "#") {
        return `<g>
          <rect x="${rx}" y="${ry}" width="${size - 2}" height="${size - 2}" rx="4" fill="#593f2a" stroke="#c7955c" stroke-width="1"/>
          <text x="${x * size + size / 2}" y="${y * size + 18}" text-anchor="middle" fill="#f6d7a8" font-size="9" font-weight="700">箱</text>
        </g>`;
      }

      const h = rules.height(m.terrain, p);
      const isStart = rules.same(m.startOverride, p);
      const isTarget = target && rules.same(target, p);
      const isBridge = bridgeSet.has(key);
      const isStairStep = stairUpPoints.has(key);
      const landmarkKind = landmarkByCoord.get(key) || null;
      const landmarkStyle = landmarkKind ? LANDMARK_STYLES[landmarkKind] : null;

      let fill = ["#2c5947", "#315b43", "#466847"][h] || "#2c5947";
      let stroke = "";
      let text = "";

      if (isTarget) {
        fill = collected ? "#236b4d" : "#9c6d27";
        stroke = `stroke="${collected ? "#8ff0c0" : "#ffd267"}" stroke-width="1.6"`;
        text = collected ? "取" : "面";
      } else if (isStart) {
        fill = "#245478";
        stroke = 'stroke="#8be5ff" stroke-width="1.3"';
        text = "起";
      } else if (isBridge) {
        fill = "#9c632e";
        stroke = 'stroke="#ffe09c" stroke-width="1.4"';
        text = "桥";
      } else if (isStairStep) {
        fill = "#5f8440";
        stroke = 'stroke="#d8f58a" stroke-width="1.3"';
        text = "阶";
      } else if (stairSet.has(key)) {
        fill = h ? "#557d3e" : "#3a734f";
        stroke = h ? 'stroke="#a9de7c" stroke-width="0.9"' : "";
        text = h ? `${h}层` : "";
      } else if (flatSet.has(key) || sharedSet.has(key)) {
        fill = "#a87e42";
        stroke = 'stroke="#f0cb82" stroke-width="0.9"';
      } else if (landmarkStyle) {
        fill = landmarkStyle.fill;
        stroke = `stroke="${landmarkStyle.stroke}" stroke-width="1.2"`;
        text = landmarkStyle.text;
      }

      return `<g>
        <rect x="${rx}" y="${ry}" width="${size - 2}" height="${size - 2}" rx="4" fill="${fill}" ${stroke}/>
        ${text ? `<text x="${x * size + size / 2}" y="${y * size + 18}" text-anchor="middle" fill="#ffffff" font-size="9.5" font-weight="700">${text}</text>` : ""}
      </g>`;
    })).join("");

    const stairMarks = stairs.map((stair) => renderStairMarker(stair, size)).join("");
    const width = (m.grid[0]?.length || 1) * size;
    const height = (m.grid.length || 1) * size;
    const arrow = ARROWS[actor.dir] || "→";
    const startDirLabel = DIR_LABELS[m.startDir] || m.startDir;

    return `<svg class="early-map navigation-map" viewBox="0 0 ${width} ${height}" role="img" aria-label="${esc(m.early?.title || "第3课")}俯视图：Nova 位于 (${actor.x},${actor.y}) 朝${DIR_LABELS[actor.dir] || "东"}">${cells}${stairMarks}<circle cx="${actor.x * size + size / 2}" cy="${actor.y * size + size / 2}" r="10.5" fill="#111d45" stroke="#8be5ff" stroke-width="2"/><text x="${actor.x * size + size / 2}" y="${actor.y * size + size / 2 + 4.5}" text-anchor="middle" fill="#ffffff" font-size="12" font-weight="700">${arrow}</text></svg>
      <p class="town-map-legend">起点朝${esc(startDirLabel)} · 起=村口 · 阶=石阶高台 · 桥=木桥跨溪 · 面/取=集市面包 · 烤/店/风/屋/摊=小镇地标 · 箭头=Nova</p>`;
  }

  function routePlanner(m, d, running) {
    const routes = Object.values(m.navigation?.routes || {});
    const objective = m.semanticConstraints?.objective || "moves";
    const selected = d.plan ? m.navigation?.routes?.[d.plan] : null;
    const buttons = routes.map((r) => `
      <button type="button" data-lesson-action="plan" data-value="${esc(r.id)}" aria-pressed="${d.plan === r.id}" ${running ? "disabled" : ""}>
        <b>${esc(r.label)}</b>
        <span>${r.moves} 前进 · ${r.turns} 转向 · 共 ${r.total} 条</span>
      </button>
    `).join("");

    return `<section class="navigation-choice" aria-label="行前选择计划路线">
      <strong>本阶段目标：${esc(objectiveText(objective))}</strong>
      <div class="navigation-route-grid">${buttons}</div>
      <p>${selected ? `已选计划：${esc(selected.label)}（${selected.moves} 前进 · ${selected.turns} 转向 · 共 ${selected.total} 条）— ${esc(selected.summary)}` : "运行前请先点击上方路线卡片，确定你要走的计划路线。"}</p>
    </section>`;
  }

  function builder(m, p, { running = false, playback = null, state = null, notice = "" } = {}) {
    const L = root.CodeQuestTownLesson03;
    const d = L.draft(p);
    const desc = L.describeProgram(m, d, true);
    const event = playback?.event || null;
    const actor = resolveActor(m, state, playback);
    const planLabel = routeName(m.navigation?.routes, d.plan);
    const objectiveLabel = objectiveText(m.semanticConstraints?.objective);
    const moveCount = d.commands.filter((c) => c.action === "move").length;
    const turnCount = d.commands.filter((c) => c.action === "left" || c.action === "right").length;
    const liveDirLabel = DIR_LABELS[actor.dir] || "东";

    const palette = L.ALLOWED.map((action) => {
      const info = L.ACTIONS[action];
      const disabled = running || (d.commands.length >= m.limit && d.selected === null);
      return `<button class="command-button${action === "collect" ? " is-logic" : ""}" data-lesson-action="add" data-value="${action}" type="button" ${disabled ? "disabled" : ""}><strong>${esc(info.label)}</strong><small>${esc(info.code)}</small></button>`;
    }).join("");

    const list = desc.steps.map((step) => {
      const isCurrent = event?.programStep === step.id;
      return `<li data-program-step="${step.id}" class="program-chip${step.commandId === d.selected ? " is-replacing" : ""}${isCurrent ? " is-current" : ""}"${isCurrent ? ' aria-current="step"' : ""}>
        <div class="program-command-summary"><span>${step.index + 1}</span><strong>${esc(step.code)}</strong></div>
        <button type="button" class="program-replace" data-lesson-action="select" data-value="${step.commandId}" aria-label="替换第 ${step.index + 1} 条 ${esc(step.code)}" ${running ? "disabled" : ""}>替换</button>
        <button type="button" class="program-remove" data-lesson-action="remove" data-value="${step.commandId}" aria-label="移除第 ${step.index + 1} 条 ${esc(step.code)}" ${running ? "disabled" : ""}>×</button>
      </li>`;
    }).join("");

    const statusLine = `目标：${objectiveLabel} · 计划：${planLabel} · 已编 ${moveCount} 前进 / ${turnCount} 转向 / 共 ${d.commands.length} 条 · 朝${liveDirLabel}`;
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
      feedback: `<span class="parameter-state">${esc(statusLine)}</span>${liveFlow}${feedbackNotice}`
    };
  }

  function render(m, p, { storage = "", running = false, playback = null, state = null } = {}) {
    const L = root.CodeQuestTownLesson03;
    const d = L.draft(p);
    const gate = root.CodeQuestEvidence.stateGate(p, L.revision);
    const desc = L.describeProgram(m, d, true);
    const latest = (p.attempts || []).at(-1);
    const attempt = latest?.challengeKey === m.early.key ? latest : null;
    const doneCount = [gate.guided, gate.transfer].filter(Boolean).length;
    const routes = m.navigation?.routes || {};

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
      ${routePlanner(m, d, running)}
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
          ${p.assisted ? "<p>已使用强提示，本图只能标记为已完成；请换一张等价版本独立完成以达到已掌握。</p>" : ""}
        </details>
        <details class="parameter-code">
          <summary>查看 Python</summary>
          <pre>${(desc.source || "# 还没有指令").split("\n").map((lineText, idx) => `<span class="${playback?.event?.line === idx + 1 ? "is-active" : ""}">${esc(lineText) || " "}</span>`).join("")}</pre>
        </details>
        <details class="parameter-overview">
          <summary>俯视图与路线</summary>
          ${map(m, state, playback)}
        </details>
        <small class="early-storage">${esc(storage || "自动保存")}</small>
      </div>
      ${attempt ? `<details class="early-result early-evidence-disclosure">
        <summary><span>运行记录</span><strong>${esc(attempt.success ? "核心证据成立" : attempt.worldSuccess ? "路线或目标未满足" : "继续调整")}</strong></summary>
        <div class="early-evidence-body">
          <p>${esc(attempt.failure || "计划与实跑路线、成本均符合要求。")}</p>
          <p>计划：${esc(routeName(routes, attempt.plan))} · 实跑：${esc(routeName(routes, attempt.actualRoute))} · ${attempt.costs?.moves ?? 0} 前进 · ${attempt.costs?.turns ?? 0} 转向 · 共 ${attempt.costs?.total ?? 0} 条</p>
          <ol class="early-trace">${(attempt.events || []).slice(-12).map((ev) => `<li>${esc(ev.stepLabel || "运行")}：${esc(ev.message)}</li>`).join("")}</ol>
        </div>
      </details>` : ""}
      <details class="early-mastery">
        <summary>学习进度 · ${doneCount}/2${gate.mastered ? " · 已掌握" : ""}</summary>
        <ul>
          <li>${gate.guided ? "✓" : "○"} ${esc(m.early.phaseLabels[0])}</li>
          <li>${gate.transfer ? "✓" : "○"} ${esc(m.early.phaseLabels[1])}</li>
        </ul>
        ${gate.mastered ? "<p>已掌握：你已能按不同优化目标对比成本、选定计划并用代码走通。</p>" : ""}
      </details>`;
  }

  root.CodeQuestTownLesson03UI = { render, builder, map };
})(typeof globalThis !== "undefined" ? globalThis : window);
