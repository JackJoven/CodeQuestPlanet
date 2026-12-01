// 归属工单：10f · v2.2 第 6 课：集市开张（任务分段与先决条件 · 课程界面 UI）
// PRD 第 5 节对应行：| 6 | 任务分段 | 集市开张：取货 → 按按钮开店门 → 上架 | — | 三段依赖按序发生 | 先上架后开门 |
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

  function resolveCollectedSet(state, playback) {
    const liveKeys = playback?.event?.state?.collectedKeys;
    if (Array.isArray(liveKeys)) return new Set(liveKeys);
    if (state?.collected instanceof Set) return state.collected;
    if (Array.isArray(state?.collectedKeys)) return new Set(state.collectedKeys);
    if (Array.isArray(state?.collected)) return new Set(state.collected);
    return new Set();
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
        dir: state.dir || state.directionName || m.startDir || "E"
      };
    }
    return {
      x: Number(m.startOverride?.x ?? 0),
      y: Number(m.startOverride?.y ?? 0),
      dir: m.startDir || "E"
    };
  }

  function resolveGateOpen(m, state, playback) {
    const gateId = m.terrain?.gates?.[0]?.id || "G1";
    const liveGates = playback?.event?.state?.gates;
    if (liveGates && Object.prototype.hasOwnProperty.call(liveGates, gateId)) {
      return Boolean(liveGates[gateId]);
    }
    if (state?.gates && Object.prototype.hasOwnProperty.call(state.gates, gateId)) {
      return Boolean(state.gates[gateId]);
    }
    return false;
  }

  function resolveUploaded(state, playback) {
    const live = playback?.event?.state;
    if (live && Object.prototype.hasOwnProperty.call(live, "uploaded")) {
      return Boolean(live.uploaded);
    }
    return Boolean(state?.uploaded);
  }

  function samePoint(a, x, y) {
    return Boolean(a && Number(a.x) === x && Number(a.y) === y);
  }

  function map(m, state = null, playback = null) {
    const size = 28;
    const grid = m.grid || [];
    const width = (grid[0] || "").length;
    const height = grid.length;
    const meta = m.townLessonMeta || {};
    const actor = resolveActor(m, state, playback);
    const collected = resolveCollectedSet(state, playback);
    const gateOpen = resolveGateOpen(m, state, playback);
    const uploaded = resolveUploaded(state, playback);

    const switchAt = m.terrain?.switches?.[0]?.at || meta.switchAt || null;
    const gateAt = m.terrain?.gates?.[0]?.at || meta.gateAt || null;
    const relayAt = meta.relayAt || null;
    const shopLiveAt = meta.shopLiveAt || null;
    const bakeryAt = meta.bakeryAt || null;
    const stalls = Array.isArray(meta.stalls) ? meta.stalls : [];
    const targetSet = new Set((m.targetPositions || []).map((pt) => `${pt.x},${pt.y}`));

    const cells = grid.flatMap((row, y) => [...row].map((tile, x) => {
      if (tile === "_") return "";
      const key = `${x},${y}`;
      const isStart = samePoint(m.startOverride, x, y);
      const isBread = targetSet.has(key);
      const isCollected = isBread && collected.has(key);
      const isSwitch = samePoint(switchAt, x, y);
      const isGate = samePoint(gateAt, x, y);
      const isRelay = samePoint(relayAt, x, y) || tile === "R";
      const isShopLive = samePoint(shopLiveAt, x, y);
      const isBakery = samePoint(bakeryAt, x, y);
      const isStall = stalls.some((pt) => samePoint(pt, x, y));
      const isRoad = tile === "s" || tile === "S" || tile === "R";

      let fill = isRoad ? "#35537a" : "#244842";
      let stroke = "";
      let label = "";
      let textColor = "#ffffff";

      if (isShopLive) {
        fill = uploaded ? "#a85227" : "#4b4a3e";
        stroke = uploaded ? 'stroke="#ffd267" stroke-width="1.5"' : 'stroke="#c4b68c" stroke-width="1.2"';
        label = "铺";
      } else if (isBakery) {
        fill = "#7c4b2b";
        stroke = 'stroke="#e09a5c" stroke-width="1.1"';
        label = "烘";
      } else if (isStall) {
        fill = "#5f4c36";
        stroke = 'stroke="#d4a66a" stroke-width="1"';
        label = "摊";
      } else if (isBread) {
        fill = isCollected ? "#236b4d" : "#8b6632";
        stroke = isCollected ? 'stroke="#8ff0c0" stroke-width="1.5"' : 'stroke="#ffd060" stroke-width="1.5"';
        label = isCollected ? "已" : "货";
      } else if (isSwitch) {
        fill = gateOpen ? "#236b4d" : "#755f25";
        stroke = gateOpen ? 'stroke="#8ff0c0" stroke-width="1.4"' : 'stroke="#ffd267" stroke-width="1.4"';
        label = "钮";
      } else if (isGate) {
        fill = gateOpen ? "#26584b" : "#7f2c36";
        stroke = gateOpen ? 'stroke="#7be3ff" stroke-width="1.4" stroke-dasharray="3,2"' : 'stroke="#ff8593" stroke-width="1.5"';
        label = "门";
      } else if (isRelay) {
        fill = uploaded ? "#2e6e58" : "#563b8a";
        stroke = uploaded ? 'stroke="#8ff0c0" stroke-width="1.5"' : 'stroke="#c99bff" stroke-width="1.5"';
        label = "台";
      } else if (isStart) {
        fill = "#245478";
        stroke = 'stroke="#8be5ff" stroke-width="1.2"';
        label = "起";
      }

      return `<g><rect x="${x * size + 1}" y="${y * size + 1}" width="${size - 2}" height="${size - 2}" rx="4" fill="${fill}" ${stroke}/>${label ? `<text x="${x * size + size / 2}" y="${y * size + 18}" text-anchor="middle" fill="${textColor}" font-size="10.5" font-weight="700">${label}</text>` : ""}</g>`;
    })).join("");

    const arrow = ARROWS[actor.dir] || "→";
    const dirName = DIR_LABELS[actor.dir] || "东";
    const startDirName = DIR_LABELS[m.startDir] || "东";
    const collectedCount = collected.size;
    const aria = `${esc(m.early?.title || "第 6 课集市广场")} T 字广场俯视图：起点朝${startDirName}，取货 ${collectedCount}/2，店门${gateOpen ? "已开" : "待开"}，商铺${uploaded ? "已开张" : "待上架"}，Nova 位于 (${actor.x},${actor.y}) 朝${dirName}`;

    return `<svg class="early-map foundation-map" viewBox="0 0 ${width * size} ${height * size}" role="img" aria-label="${aria}">${cells}<circle cx="${actor.x * size + size / 2}" cy="${actor.y * size + size / 2}" r="11.5" fill="#111d45" stroke="#8be5ff" stroke-width="2"/><text x="${actor.x * size + size / 2}" y="${actor.y * size + size / 2 - 1.5}" text-anchor="middle" fill="#8be5ff" font-size="6.5" font-weight="700">Nova</text><text x="${actor.x * size + size / 2}" y="${actor.y * size + size / 2 + 8}" text-anchor="middle" fill="#ffffff" font-size="10.5" font-weight="700">${arrow}</text></svg><p class="early-note">起点朝${esc(startDirName)} · 起=广场起点 · 货/已=面包货品 · 钮=门开关 · 门=商铺店门 · 台=商铺货台 · 铺=商铺 · 蓝圈=Nova（${esc(dirName)} ${arrow}）</p>`;
  }

  function stageProgressBar(collectedCount, gateOpen, uploaded) {
    return `<div class="early-truth-strip" aria-label="分段进度">
      <span class="${collectedCount >= 2 ? "is-true" : ""}">取货进度 ${collectedCount}/2</span>
      <span class="${gateOpen ? "is-true" : ""}">店门状态：${gateOpen ? "已开" : "待开"}</span>
      <strong class="${uploaded ? "is-true" : ""}">商铺状态：${uploaded ? "已开张" : "待上架"}</strong>
    </div>`;
  }

  function builder(m, p, { running = false, playback = null, state = null, notice = "" } = {}) {
    const L = root.CodeQuestTownLesson06;
    const d = L.draft(p);
    const desc = L.describeProgram(m, d, true);
    const event = playback?.event || null;
    const limit = Number.isInteger(m?.limit) && m.limit > 0 ? m.limit : L.DEFAULT_LIMIT;
    const paletteFull = d.commands.length >= limit && d.selected === null;

    const palette = L.ALLOWED.map((action) => {
      const info = L.ACTIONS[action];
      const isLogic = info.kind === "collect" || info.kind === "logic";
      return `<button type="button" class="command-button${isLogic ? " is-logic" : ""}" data-lesson-action="add" data-value="${action}" ${running || paletteFull ? "disabled" : ""}><strong>${esc(info.label)}</strong><small>${esc(info.code)}</small></button>`;
    }).join("");

    const list = desc.steps.map((step) => {
      const isSelected = step.commandId === d.selected;
      const isCurrent = event?.programStep === step.id;
      return `<li data-program-step="${step.id}" class="program-chip${isSelected ? " is-replacing" : ""}${isCurrent ? " is-current" : ""}" ${isCurrent ? 'aria-current="step"' : ""}>
        <div class="program-command-summary"><span>${step.index + 1}</span><strong>${esc(step.code)}</strong></div>
        <button type="button" class="program-replace" data-lesson-action="select" data-value="${step.commandId}" aria-label="替换第 ${step.index + 1} 条 ${esc(step.code)}" ${running ? "disabled" : ""}>替换</button>
        <button type="button" class="program-remove" data-lesson-action="remove" data-value="${step.commandId}" aria-label="移除第 ${step.index + 1} 条 ${esc(step.code)}" ${running ? "disabled" : ""}>×</button>
      </li>`;
    }).join("");

    const collectedCount = Math.min(Number(m.required || 2), resolveCollectedSet(state, playback).size);
    const gateOpen = resolveGateOpen(m, state, playback);
    const uploaded = resolveUploaded(state, playback);
    const actor = resolveActor(m, state, playback);
    const statusText = `分段进度：取货 ${collectedCount}/2 · 店门 ${gateOpen ? "已开" : "待开"} · 商铺 ${uploaded ? "已开张" : "待上架"} · Nova 朝${DIR_LABELS[actor.dir] || "东"}`;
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

  function evidence(attempt) {
    if (!attempt) return "";
    const statusLabel = attempt.success
      ? "核心证据成立"
      : attempt.worldSuccess
        ? "依赖顺序待完善"
        : "继续调整";
    const summaryText = `取货 ${attempt.collectedCount ?? 0}/${attempt.requiredCount ?? 2} · 门开关 ${attempt.switchLatched ? "已激活" : "未激活"} · 商铺 ${attempt.uploaded ? "已开张" : "待上架"}`;
    const recentEvents = (attempt.events || []).slice(-14);

    return `<details class="early-result early-evidence-disclosure">
      <summary><span>运行记录</span><strong>${esc(statusLabel)}</strong></summary>
      <div class="early-evidence-body">
        <p>${esc(attempt.failure || "已先取齐 2 份面包并按开关开店门，最后在商铺货台完成上架开张。")}</p>
        <p>${esc(summaryText)}</p>
        <ol class="early-trace">${recentEvents.map((item) => `<li>${esc(item.stepLabel || "世界")}：${esc(item.message)}</li>`).join("")}</ol>
      </div>
    </details>`;
  }

  function render(m, p, { storage = "", running = false, playback = null, state = null } = {}) {
    const L = root.CodeQuestTownLesson06;
    const d = L.draft(p);
    const gate = root.CodeQuestEvidence.stateGate(p, L.revision);
    const desc = L.describeProgram(m, d, true);
    const event = playback?.event || null;
    const latest = (p.attempts || []).at(-1);
    const attempt = latest?.challengeKey === m.early.key ? latest : null;
    const doneCount = [gate.guided, gate.transfer].filter(Boolean).length;

    const collectedCount = Math.min(Number(m.required || 2), resolveCollectedSet(state, playback).size);
    const gateOpen = resolveGateOpen(m, state, playback);
    const uploaded = resolveUploaded(state, playback);

    return `<div class="early-heading">
        <h2>${esc(m.early.title)}</h2>
        <span class="early-badge">${gate.mastered ? "已掌握" : `第 ${m.lessonNo} 课 · 任务分段`}</span>
      </div>
      <nav class="early-phases" aria-label="本课任务阶段">
        ${[["guided", m.early.phaseLabels[0], gate.guided], ["challenge", m.early.phaseLabels[1], gate.transfer]].map(([phase, label, done], index) => `
          <button type="button" data-early-action="${phase}" aria-pressed="${p.phase === phase}" ${running || (phase === "challenge" && !gate.guided) ? "disabled" : ""}>
            <span>${index + 1}</span>${esc(label)}${done ? " ✓" : ""}
          </button>
        `).join("")}
      </nav>
      <p class="early-goal">${esc(m.early.goal)}</p>
      <p class="early-rule foundation-rule">${esc(m.early.rule)}</p>
      ${stageProgressBar(collectedCount, gateOpen, uploaded)}
      <div class="parameter-support">
        ${p.phase === "guided" && gate.guided
          ? `<button type="button" class="early-primary" data-early-action="challenge" ${running ? "disabled" : ""}>下一步：${esc(m.early.phaseLabels[1])} →</button>`
          : p.phase === "challenge"
            ? `<div class="early-options"><button type="button" data-early-action="next" ${running ? "disabled" : ""}>${gate.mastered ? "再练一张（可选）" : "换一个等价版本"}</button></div>`
            : ""}
        <details class="early-help-details">
          <summary>需要帮助？</summary>
          <p>先取东西两摊的面包，顺序可互换；进店前要站在门开关格上按开关，最后到货台上架。</p>
          <button type="button" data-early-action="hint" ${running || p.hintLevel >= 3 ? "disabled" : ""}>提示 ${Math.min(3, (p.hintLevel || 0) + 1)}</button>
          ${p.hintLevel ? `<p>${esc(m.early.hints[p.hintLevel - 1])}</p>` : ""}
          ${p.assisted ? "<p>已使用强提示，本图仅计已完成；请换图独立完成以达到已掌握。</p>" : ""}
        </details>
        <details class="parameter-code">
          <summary>查看 Python</summary>
          <pre>${(desc.source || "# 还没有指令").split("\n").map((lineText, idx) => `<span class="${event?.line === idx + 1 ? "is-active" : ""}">${esc(lineText) || " "}</span>`).join("")}</pre>
        </details>
        <details class="parameter-overview">
          <summary>T 字广场俯视图与进度</summary>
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
        ${gate.mastered ? "<p>已掌握：你已能在不同广场布局下独立管理取货、开闸与上架的先决依赖。</p>" : ""}
      </details>`;
  }

  root.CodeQuestTownLesson06UI = { render, builder, map };
})(typeof globalThis !== "undefined" ? globalThis : window);
