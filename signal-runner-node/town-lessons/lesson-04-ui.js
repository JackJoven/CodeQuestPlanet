// 归属工单：10d · v2.2 第 4 课：修风车（首次偏离定位与最小修复）（课程界面 UI）
// PRD 第 5 节对应行：| 4 | 调试 | 修风车：给定程序在某一步开始走错，找出首次偏离并修好，风车转起来 | — | 原始失败 + 同图修复，修复改动位于首次偏离处 | 只改最后一步 |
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

  function isWindmillFast(m, actor, collected, state, playback) {
    const eventFailed = Boolean(
      playback?.event?.failure
      || ["fall", "collision-fail", "action-fail", "hazard-fail"].includes(playback?.event?.type)
    );
    if (state?.failed || eventFailed) return false;
    const target = m.townLessonMeta?.target || m.targetPositions?.[0] || null;
    const atTarget = Boolean(target && actor.x === target.x && actor.y === target.y);
    return Boolean(
      state?.completed
      || (atTarget && collected.size >= Number(m.required || 1))
    );
  }

  function renderStairMarker(stair, size) {
    const fx = Number(stair.from?.x || 0);
    const fy = Number(stair.from?.y || 0);
    const tx = Number(stair.to?.x || 0);
    const ty = Number(stair.to?.y || 0);
    const mx = ((fx + tx) / 2 + 0.5) * size;
    const my = ((fy + ty) / 2 + 0.5) * size;
    const horiz = fy === ty;
    return `<g><title>石阶 (${fx},${fy}) ↔ (${tx},${ty})</title><rect x="${mx - (horiz ? 5 : 9)}" y="${my - (horiz ? 9 : 5)}" width="${horiz ? 10 : 18}" height="${horiz ? 18 : 10}" rx="2" fill="#e9bd6b" stroke="#5b3d12" stroke-width="1"/><text x="${mx}" y="${my + 3}" text-anchor="middle" fill="#2c1d07" font-size="7.5" font-weight="700">阶</text></g>`;
  }

  function map(m, state = null, playback = null) {
    const size = 28;
    const rules = root.CodeQuestWorldRules;
    const grid = m.grid || [];
    const width = (grid[0] || "").length * size;
    const height = grid.length * size;
    const meta = m.townLessonMeta || {};
    const target = meta.target || m.targetPositions?.[0] || null;
    const houseAt = meta.houseAt || null;
    const bakeryAt = meta.bakeryAt || null;
    const stallsSet = new Set((meta.stallsAt || []).map((pt) => `${pt.x},${pt.y}`));
    const windmillAt = meta.windmillAt || null;
    const bridgesSet = new Set((meta.bridgesAt || []).map((pt) => `${pt.x},${pt.y}`));
    const canalsSet = new Set((meta.canalsAt || []).map((pt) => `${pt.x},${pt.y}`));
    const plotsSet = new Set((meta.plotsAt || []).map((pt) => `${pt.x},${pt.y}`));
    const cratesSet = new Set((meta.cratesAt || []).map((pt) => `${pt.x},${pt.y}`));
    const pinesSet = new Set((meta.pinesAt || []).map((pt) => `${pt.x},${pt.y}`));
    const detour = meta.detourLandmark || null;
    const stairs = Array.isArray(m.terrain?.stairs) ? m.terrain.stairs : [];
    const stairSet = new Set(stairs.map((st) => `${st.to.x},${st.to.y}`));

    const actor = resolveActor(m, state, playback);
    const collected = collectedSetFrom(state, playback);
    const gearCollected = Boolean(target && collected.has(`${target.x},${target.y}`));
    const windmillFast = isWindmillFast(m, actor, collected, state, playback);

    const cells = grid.flatMap((row, y) => [...row].map((tile, x) => {
      if (tile === "_") return "";
      const p = { x, y };
      const key = `${x},${y}`;
      const h = rules ? rules.height(m.terrain, p) : 0;
      const isWater = tile === "~";
      const isStart = Boolean(m.startOverride && m.startOverride.x === x && m.startOverride.y === y);
      const isTarget = Boolean(target && target.x === x && target.y === y);
      const isHouse = Boolean(houseAt && houseAt.x === x && houseAt.y === y);
      const isBakery = Boolean(bakeryAt && bakeryAt.x === x && bakeryAt.y === y);
      const isStall = stallsSet.has(key);
      const isWindmill = Boolean(windmillAt && windmillAt.x === x && windmillAt.y === y);
      const isBridge = bridgesSet.has(key);
      const isCanal = canalsSet.has(key);
      const isPlot = plotsSet.has(key);
      const isCrates = cratesSet.has(key) || tile === "#";
      const isPines = pinesSet.has(key);
      const isDetour = Boolean(detour?.at && detour.at.x === x && detour.at.y === y);
      const isStair = stairSet.has(key);

      let fill = ["#285545", "#3e6d44", "#5d7d47"][h] || "#285545";
      let stroke = h ? 'stroke="rgba(255, 224, 138, 0.35)" stroke-width="0.9"' : "";
      let label = h ? `${h}层` : "";
      let textColor = "#e7f3fa";
      let tip = h ? `${h}层草地` : "草地";

      if (isWater) {
        fill = "#1b6ca8";
        stroke = 'stroke="#6cc9ff" stroke-width="1"';
        label = "~";
        textColor = "#d9f4ff";
        tip = "穿岛小溪";
      } else if (isPines) {
        fill = "#1c4a35";
        stroke = 'stroke="#498f61" stroke-width="1"';
        label = "林";
        textColor = "#bff6ce";
        tip = "松林";
      } else if (isCrates) {
        fill = "#5f482a";
        stroke = 'stroke="#be935c" stroke-width="1"';
        label = "箱";
        textColor = "#f8e4c4";
        tip = "木箱堆";
      } else if (isBakery) {
        fill = "#8c4427";
        stroke = 'stroke="#f7a05b" stroke-width="1.3"';
        label = "焙";
        textColor = "#fff1e0";
        tip = "烘焙屋";
      } else if (isStall) {
        fill = "#2d6483";
        stroke = 'stroke="#7fd6ff" stroke-width="1.2"';
        label = "摊";
        textColor = "#eaf8ff";
        tip = "农庄货摊";
      } else if (isHouse) {
        fill = "#7c4b2b";
        stroke = 'stroke="#e69e5d" stroke-width="1.3"';
        label = "坊";
        textColor = "#fff2df";
        tip = "工具坊";
      } else if (isWindmill) {
        fill = windmillFast ? "#2c7852" : "#51377d";
        stroke = windmillFast ? 'stroke="#ffd859" stroke-width="1.6"' : 'stroke="#c79aff" stroke-width="1.4"';
        label = windmillFast ? "风*" : "风";
        textColor = "#ffffff";
        tip = windmillFast ? "风车加速转动" : "风车待修";
      } else if (isCanal) {
        fill = "#1c7aa1";
        stroke = 'stroke="#82e5ff" stroke-width="1.2"';
        label = "渠";
        textColor = "#e4fbff";
        tip = "灌溉水渠";
      } else if (isPlot) {
        fill = windmillFast ? "#387837" : "#644426";
        stroke = windmillFast ? 'stroke="#ffe266" stroke-width="1.4"' : 'stroke="#c6935a" stroke-width="1.1"';
        label = windmillFast ? "花" : "田";
        textColor = windmillFast ? "#fff9c7" : "#f5dec0";
        tip = windmillFast ? "花田盛开" : "待灌溉花田";
      } else if (isTarget) {
        fill = gearCollected ? "#246c50" : "#8d652f";
        stroke = gearCollected ? 'stroke="#8ff0c0" stroke-width="1.5"' : 'stroke="#ffd264" stroke-width="1.5"';
        label = gearCollected ? "已" : "齿";
        textColor = "#ffffff";
        tip = gearCollected ? "已拾取木材齿轮" : "木材齿轮目标";
      } else if (isStart) {
        fill = "#245478";
        stroke = 'stroke="#7bc9ff" stroke-width="1.3"';
        label = "起";
        textColor = "#ffffff";
        tip = "工具坊起点";
      } else if (isBridge) {
        fill = "#9a6434";
        stroke = 'stroke="#f3c485" stroke-width="1.4"';
        label = "桥";
        textColor = "#fff7ea";
        tip = "跨溪木桥";
      } else if (isDetour) {
        fill = "#8c6b39";
        stroke = 'stroke="#ffb86b" stroke-width="1.3" stroke-dasharray="3 2"';
        label = "巷";
        textColor = "#fff0d4";
        tip = `${detour.text}（偏离岔路尽头）`;
      } else if (isStair) {
        fill = "#94783e";
        stroke = 'stroke="#d7f289" stroke-width="1.2"';
        label = "阶";
        textColor = "#ffffff";
        tip = "石阶入口";
      } else if (tile === "s") {
        fill = ["#8f6c38", "#a68144", "#be9854"][h] || "#8f6c38";
        stroke = 'stroke="rgba(255, 232, 179, 0.35)" stroke-width="0.9"';
        textColor = "#fff7e2";
        tip = h ? `${h}层暖沙村道` : "暖沙村道";
      }

      return `<g><title>(${x},${y}) ${esc(tip)}</title><rect x="${x * size + 1}" y="${y * size + 1}" width="${size - 2}" height="${size - 2}" rx="4" fill="${fill}" ${stroke}/>${label ? `<text x="${x * size + size / 2}" y="${y * size + 18}" text-anchor="middle" fill="${textColor}" font-size="10" font-weight="700">${label}</text>` : ""}</g>`;
    })).join("");

    const stairMarks = stairs.map((stair) => renderStairMarker(stair, size)).join("");

    const trailPoints = Array.isArray(state?.path) && state.path.length
      ? state.path
      : [{ x: Number(m.startOverride?.x ?? 0), y: Number(m.startOverride?.y ?? 0) }, { x: actor.x, y: actor.y }];
    const pointsAttr = trailPoints
      .filter((pt) => Number.isFinite(Number(pt?.x)) && Number.isFinite(Number(pt?.y)))
      .map((pt) => `${Number(pt.x) * size + size / 2},${Number(pt.y) * size + size / 2}`)
      .join(" ");
    const trailSvg = pointsAttr
      ? `<polyline class="debug-trail" fill="none" stroke="#8be5ff" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="3 2.5" points="${pointsAttr}"/>`
      : "";

    const arrow = ARROWS[actor.dir] || "→";
    const dirName = DIR_LABELS[actor.dir] || "东";
    const startDirName = DIR_LABELS[m.startDir] || "东";
    const millText = windmillFast ? "风车加速转动" : "风车待修";
    const gearText = gearCollected ? "木材齿轮已拾取" : "木材齿轮待拾取";
    const aria = `${esc(m.early?.title || "修风车")}俯视图：起点朝${startDirName}，${gearText}，${millText}，Nova 位于 (${actor.x},${actor.y}) 朝${dirName}`;

    return `<svg class="early-map foundation-map" viewBox="0 0 ${width} ${height}" role="img" aria-label="${aria}">${cells}${stairMarks}${trailSvg}<circle cx="${actor.x * size + size / 2}" cy="${actor.y * size + size / 2}" r="10.5" fill="#111d45" stroke="#8be5ff" stroke-width="2"/><text x="${actor.x * size + size / 2}" y="${actor.y * size + size / 2 + 4.5}" text-anchor="middle" fill="#ffffff" font-size="12.5" font-weight="700">${arrow}</text></svg>
      <p class="early-note">起点朝${esc(startDirName)} · 坊=工具坊 · 桥=木桥 · 阶=石阶 · 巷=岔路尽头 · 焙/摊=农庄建筑 · 渠=灌渠 · 田/花=花田 · 齿/已=木材齿轮 · 风/风*=风车（${esc(millText)}） · 虚线=Nova 轨迹 · 箭头=Nova（${esc(dirName)}）</p>`;
  }

  function tools(m, p, running) {
    const L = root.CodeQuestTownLesson04;
    const d = L.draft(p);
    const observed = Boolean(m.debugObserved);
    const templateSteps = m.townLessonMeta?.faulty || m.early?.faulty || d.commands || [];
    const totalSteps = templateSteps.length;
    const buttons = Array.from({ length: totalSteps }, (_, idx) => {
      const stepNo = idx + 1;
      const actionKey = typeof templateSteps[idx] === "string" ? templateSteps[idx] : templateSteps[idx]?.action;
      const stepCode = L.ACTIONS[actionKey]?.code || "";
      const pressed = d.diagnosis === stepNo;
      const titleAttr = stepCode ? `title="第 ${stepNo} 步：${esc(stepCode)}"` : "";
      return `<button type="button" data-lesson-action="diagnosis" data-value="${stepNo}" aria-label="标记第 ${stepNo} 步为首次偏离" aria-pressed="${pressed}" ${titleAttr} ${running || !observed ? "disabled" : ""}>${stepNo}</button>`;
    }).join("");

    return `<section class="navigation-choice" aria-label="步骤排查选择区">
      <div class="early-rule-meter">
        <span>调试三步</span>
        <strong>${observed ? "1. 已观测故障 ✓" : "1. 先运行故障程序"}</strong>
        <small>${d.diagnosis ? `2. 已标注第 ${d.diagnosis} 步` : "2. 选出首次偏离步号"} · 3. 只替换那一处</small>
      </div>
      <strong>${observed ? "已运行原始故障程序。请选择 Nova 第一次走偏的步骤编号：" : "先运行原始故障程序，观察后再选出第一次偏离的步骤编号："}</strong>
      <div class="debug-step-grid">${buttons}</div>
      <p>${!observed
        ? "提示：未先跑一遍故障方案前，步骤排查按钮暂不可选；请先点击「运行」或「单步」。"
        : d.diagnosis
          ? `已标注第 ${d.diagnosis} 步为首次偏离；现在请在「我的程序」中只替换第 ${d.diagnosis} 步。`
          : "从第 1 步起对照 Nova 位置和朝向，点出第一次与正确方向不同的步骤编号。"}</p>
      <div class="early-options">
        <button type="button" data-lesson-action="faulty" ${running ? "disabled" : ""}>恢复故障起点</button>
      </div>
    </section>`;
  }

  function builder(m, p, { running = false, playback = null, state = null, notice = "" } = {}) {
    const L = root.CodeQuestTownLesson04;
    const d = L.draft(p);
    const desc = L.program(m, d, true);
    const event = playback?.event || null;
    const limit = Number.isInteger(m?.limit) && m.limit > 0 ? m.limit : L.scenario(p.phase, p.variant).limit;
    const paletteFull = d.commands.length >= limit && d.selected === null;

    const palette = L.ALLOWED_ACTIONS.map((action) => {
      const info = L.ACTIONS[action];
      return `<button class="command-button${action === "collect" ? " is-logic" : ""}" data-lesson-action="add" data-value="${action}" type="button" ${running || paletteFull ? "disabled" : ""}><strong>${esc(info.label)}</strong><small>${esc(info.code)}</small></button>`;
    }).join("");

    const list = desc.steps.map((step) => {
      const isSelected = step.commandId === d.selected;
      const isCurrent = event?.programStep === step.id;
      const isDiagnosed = d.diagnosis === step.index + 1;
      const diagMark = isDiagnosed ? ' <em style="color:#ffd267;font-style:normal;">[偏离标记]</em>' : "";
      return `<li data-program-step="${step.id}" class="program-chip${isSelected ? " is-replacing" : ""}${isCurrent ? " is-current" : ""}${isDiagnosed ? " is-diagnosed" : ""}" ${isCurrent ? 'aria-current="step"' : ""}>
        <div class="program-command-summary"><span>${step.index + 1}</span><strong>${esc(step.code)}${diagMark}</strong></div>
        <button type="button" class="program-replace" data-lesson-action="select" data-value="${step.commandId}" aria-label="替换第 ${step.index + 1} 条" ${running ? "disabled" : ""}>替换</button>
        <button type="button" class="program-remove" data-lesson-action="remove" data-value="${step.commandId}" aria-label="移除第 ${step.index + 1} 条" ${running ? "disabled" : ""}>×</button>
      </li>`;
    }).join("");

    const actor = resolveActor(m, state, playback);
    const collected = collectedSetFrom(state, playback);
    const windmillFast = isWindmillFast(m, actor, collected, state, playback);
    const statusText = `${m.debugObserved ? "已观察故障" : "待跑故障方案"} · 定位：${d.diagnosis ? `第 ${d.diagnosis} 步` : "未选"} · Nova 朝${DIR_LABELS[actor.dir] || "东"} · 木材齿轮 ${Math.min(1, collected.size)}/1 · 风车${windmillFast ? "加速转动" : "待修"}`;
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
    const L = root.CodeQuestTownLesson04;
    const d = L.draft(p);
    const gate = root.CodeQuestEvidence.stateGate(p, L.revision);
    const desc = L.program(m, d, true);
    const event = playback?.event || null;
    const latest = (p.attempts || []).at(-1);
    const attempt = latest?.challengeKey === m.early.key ? latest : null;
    const doneCount = [gate.guided, gate.transfer].filter(Boolean).length;

    return `<div class="early-heading">
        <h2>${esc(m.early.title)}</h2>
        <span class="early-badge">${gate.mastered ? "已掌握" : `第 ${m.lessonNo} 课 · 调试`}</span>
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
      ${tools(m, p, running)}
      <div class="parameter-support">
        ${p.phase === "guided" && gate.guided
          ? `<button type="button" class="early-primary" data-early-action="challenge" ${running ? "disabled" : ""}>下一步：${esc(m.early.phaseLabels[1])} →</button>`
          : p.phase === "challenge"
            ? `<div class="early-options"><button type="button" data-early-action="next" ${running ? "disabled" : ""}>${gate.mastered ? "再练一张（可选）" : "换一个等价版本"}</button></div>`
            : ""}
        <details class="early-help-details">
          <summary>需要帮助？</summary>
          <p>先运行原始故障程序观察哪里走偏；最后报错不是根因，第一次走偏的转向才是要改的那一步。</p>
          <button type="button" data-early-action="hint" ${running || p.hintLevel >= 3 ? "disabled" : ""}>提示 ${Math.min(3, (p.hintLevel || 0) + 1)}</button>
          ${p.hintLevel ? `<p>${esc(m.early.hints[p.hintLevel - 1])}</p>` : ""}
          ${p.assisted ? "<p>用过强提示，请换图独立完成排查修复。</p>" : ""}
        </details>
        <details class="parameter-code">
          <summary>查看 Python</summary>
          <pre>${(desc.source || "# 还没有指令").split("\n").map((lineText, idx) => `<span class="${event?.line === idx + 1 ? "is-active" : ""}">${esc(lineText) || " "}</span>`).join("")}</pre>
        </details>
        <details class="parameter-overview">
          <summary>俯视图与风车状态</summary>
          ${map(m, state, playback)}
        </details>
        <small class="early-storage">${esc(storage || "自动保存")}</small>
      </div>
      ${attempt ? `<details class="early-result early-evidence-disclosure">
        <summary><span>运行记录</span><strong>${esc(attempt.success ? "调试证据成立" : attempt.isFaulty ? "已采集故障现象" : "继续定位")}</strong></summary>
        <div class="early-evidence-body">
          <p>${esc(attempt.failure || `已定位第 ${attempt.faultStep} 步首次偏离并完成最小修复，风车加速转动。`)}</p>
          <p>故障观测：${attempt.observed || m.debugObserved ? "已运行原始故障程序" : "未运行"} · 已选偏离步：${attempt.diagnosis ? `第 ${attempt.diagnosis} 步` : "未选择"}${attempt.success ? ` · 最小修复命中第 ${attempt.faultStep} 步` : ""}</p>
          <ol class="early-trace">${(attempt.events || []).slice(-12).map((ev) => `<li>${esc(ev.stepLabel || "运行")}：${esc(ev.message)}</li>`).join("")}</ol>
        </div>
      </details>` : ""}
      <details class="early-mastery">
        <summary>学习进度 · ${doneCount}/2${gate.mastered ? " · 已掌握" : ""}</summary>
        <ul>
          <li>${gate.guided ? "✓" : "○"} ${esc(m.early.phaseLabels[0])}</li>
          <li>${gate.transfer ? "✓" : "○"} ${esc(m.early.phaseLabels[1])}</li>
        </ul>
      </details>`;
  }

  root.CodeQuestTownLesson04UI = { render, builder, map };
})(typeof globalThis !== "undefined" ? globalThis : window);
