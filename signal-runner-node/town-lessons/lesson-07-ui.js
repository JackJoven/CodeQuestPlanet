// 归属工单：10g · v2.2 第 7 课：挖水渠（单向规则与可行流向设计 · 课程界面 UI）
// PRD 第 5 节对应行：| 7 | 单向规则 | **挖水渠**：设定每段水渠流向，让水流到每块田 | — | 水实际流经所有田 | 流向形成回路 / 漏一块 |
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

  function samePoint(a, x, y) {
    return Boolean(a && Number(a.x) === x && Number(a.y) === y);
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

  function resolveWaterGateOpen(m, state, playback) {
    const gateId = m.town?.requireWaterGate || "G_WATER";
    const liveGates = playback?.event?.state?.gates;
    if (liveGates && Object.prototype.hasOwnProperty.call(liveGates, gateId)) {
      return Boolean(liveGates[gateId]);
    }
    if (state?.gates && Object.prototype.hasOwnProperty.call(state.gates, gateId)) {
      return Boolean(state.gates[gateId]);
    }
    return false;
  }

  function resolvePlots(m, state, playback) {
    const livePlots = playback?.event?.state?.town?.plots;
    if (Array.isArray(livePlots)) return livePlots;
    const statePlots = state?.town?.plots;
    if (Array.isArray(statePlots)) return statePlots;
    return Array.isArray(m.town?.plots) ? m.town.plots : [];
  }

  function resolveCanalSim(m, d) {
    const L = root.CodeQuestTownLesson07;
    if (m.townLessonMeta?.canalSim && !d) return m.townLessonMeta.canalSim;
    const meta = m.townLessonMeta;
    if (meta?.sluices && L?.simulateCanalNetwork) {
      const match = String(m.early?.key || "").match(/challenge-(\d+)$/);
      const s = L.scenario(match ? "challenge" : "guided", match ? Number(match[1]) : 0);
      return L.simulateCanalNetwork(s, d?.fields || meta.canalSim?.fields || {});
    }
    return m.townLessonMeta?.canalSim || {
      fields: {},
      allSelected: false,
      irrigatedPlots: [],
      dryPlots: [],
      hasCycle: false,
      cycleNodes: [],
      cycleLabel: "",
      oneWays: [],
      sluiceOneWays: [],
      canals: []
    };
  }

  function previewDiagnostic(canalSim, plotCount) {
    if (!canalSim.allSelected) {
      const missing = ["sluiceA", "sluiceB", "sluiceC"]
        .filter((k) => !canalSim.fields?.[k])
        .map((k) => k.replace("sluice", "水闸 "))
        .join("、");
      return {
        tone: "pending",
        text: `待设定 ${missing} 的水流方向（当前已贯通 ${canalSim.irrigatedPlots.length}/${plotCount} 块田）`
      };
    }
    if (canalSim.hasCycle && canalSim.dryPlots.length > 0) {
      return {
        tone: "error",
        text: `形成回路警告（${canalSim.cycleLabel}）且 ${canalSim.dryPlots.join("、")} 缺水警告`
      };
    }
    if (canalSim.hasCycle) {
      return {
        tone: "error",
        text: `形成回路警告：水渠在 ${canalSim.cycleLabel} 打转！请改选水闸消除回路`
      };
    }
    if (canalSim.dryPlots.length > 0) {
      return {
        tone: "error",
        text: `缺水警告：${canalSim.dryPlots.join("、")} 没通到水，对应水渠仍是干涸卵石底`
      };
    }
    return {
      tone: "ok",
      text: `全田贯通：水流顺流覆盖全部 ${plotCount} 块农田，无回路`
    };
  }

  function selectField(field, label, value, options, disabled) {
    const opts = [["", "请选择流向"], ...options.map((o) => [o.value, o.label])];
    return `<label class="progressive-field"><span>${esc(label)}</span><select data-lesson-field="${esc(field)}" aria-label="${esc(label)}" ${disabled ? "disabled" : ""}>${opts.map(([v, t]) => `<option value="${esc(v)}" ${String(value ?? "") === String(v) ? "selected" : ""}>${esc(t)}</option>`).join("")}</select></label>`;
  }

  function controls(m, d, canalSim, running) {
    const sluices = m.townLessonMeta?.sluices || {};
    const fields = d.fields || {};
    const off = Boolean(running);
    const diag = previewDiagnostic(canalSim, (m.town?.plots || []).length);
    const diagClass = diag.tone === "ok" ? "is-true" : diag.tone === "error" ? "is-false" : "";
    return `<fieldset class="progressive-controls" aria-label="水渠分水闸流向设置" ${off ? "disabled" : ""}>
      ${["sluiceA", "sluiceB", "sluiceC"].map((key) => {
        const spec = sluices[key];
        return spec ? selectField(key, spec.label, fields[key], spec.options || [], off) : "";
      }).join("")}
      <div class="early-truth-strip" aria-live="polite" aria-label="水网流向预览">
        <strong class="${diagClass}">${esc(diag.text)}</strong>
      </div>
    </fieldset>`;
  }

  function plotVisual(state) {
    if (state === "seeded" || state === "harvested") {
      return { fill: "#286e46", stroke: "#8ff0c0", text: "苗" };
    }
    if (state === "wasted") {
      return { fill: "#6e6150", stroke: "#c9b393", text: "枯" };
    }
    return { fill: "#6b4827", stroke: "#deb278", text: "空" };
  }

  function renderCanalArrow(cx, cy, dir, flowing) {
    if (!dir || !ARROWS[dir]) return "";
    const angle = { E: 0, S: 90, W: 180, N: 270 }[dir] ?? 0;
    const color = flowing ? "#e6fbff" : "#dfcbb0";
    const dash = flowing ? "" : ' stroke-dasharray="2.5,2"';
    return `<g transform="translate(${cx},${cy}) rotate(${angle})">
      <line x1="-8" y1="0" x2="5" y2="0" stroke="${color}" stroke-width="${flowing ? "1.8" : "1.4"}" stroke-linecap="round"${dash}/>
      <polyline points="2,-3.5 7,0 2,3.5" fill="${flowing ? color : "none"}" stroke="${color}" stroke-width="1.4" stroke-linejoin="round" stroke-linecap="round"/>
    </g>`;
  }

  function map(m, state = null, playback = null) {
    const size = 28;
    const grid = m.grid || [];
    const width = (grid[0] || "").length;
    const height = grid.length;
    const meta = m.townLessonMeta || {};
    const canalSim = meta.canalSim || { canals: [], sluiceOneWays: [] };
    const actor = resolveActor(m, state, playback);
    const gateOpen = resolveWaterGateOpen(m, state, playback);
    const plots = resolvePlots(m, state, playback);

    const plotMap = new Map(plots.map((pl) => [`${pl.at.x},${pl.at.y}`, pl]));
    const canalMap = new Map((canalSim.canals || []).map((c) => [`${c.at.x},${c.at.y}`, c]));
    const switchAt = m.terrain?.switches?.[0]?.at || meta.switchAt || null;
    const gateAt = m.terrain?.gates?.[0]?.at || meta.gateAt || null;
    const heights = m.terrain?.heights || {};

    const cells = grid.flatMap((row, y) => [...row].map((tile, x) => {
      if (tile === "_" || tile === " ") return "";
      const key = `${x},${y}`;
      const cx = x * size + size / 2;
      const cy = y * size + size / 2;
      const isStart = samePoint(m.startOverride, x, y);
      const isSwitch = samePoint(switchAt, x, y);
      const isGate = samePoint(gateAt, x, y);
      const plot = plotMap.get(key);
      const canal = canalMap.get(key);
      const elev = Number(heights[key] || 0);

      let fill = tile === "s" ? "#3b5675" : "#244c44";
      let stroke = elev > 0 ? 'stroke="#ffe08a" stroke-width="1.3"' : "";
      let label = "";
      let labelY = cy + 3.5;
      let labelSize = "9.5";
      let textColor = "#ffffff";
      let overlaySvg = "";

      if (canal) {
        const flowing = Boolean(canal.flowing);
        const isSource = canal.kind === "source";
        const isSluice = canal.kind === "sluice";
        fill = flowing ? "#1776bd" : "#6c5b49";
        stroke = flowing
          ? 'stroke="#7be3ff" stroke-width="1.5"'
          : 'stroke="#b39a7d" stroke-width="1.2" stroke-dasharray="3,2"';
        overlaySvg = renderCanalArrow(cx, isSource || isSluice ? cy + 5 : cy, canal.flowDir, flowing);
        if (isSource) {
          label = "源";
          labelY = cy - 2;
          labelSize = "8.5";
        } else if (isSluice) {
          label = canal.sluiceId ? canal.sluiceId.replace("sluice", "闸") : "闸";
          labelY = cy - 2;
          labelSize = "8";
          stroke = flowing ? 'stroke="#ffe67a" stroke-width="1.7"' : 'stroke="#f0b667" stroke-width="1.5" stroke-dasharray="3,2"';
        }
        textColor = flowing ? "#e6fbff" : "#e8d8c4";
      } else if (plot) {
        const vis = plotVisual(plot.state);
        fill = vis.fill;
        stroke = `stroke="${vis.stroke}" stroke-width="1.5"`;
        label = `${vis.text}${plot.id.slice(1)}`;
      } else if (isSwitch) {
        fill = gateOpen ? "#236b4d" : "#755f25";
        stroke = gateOpen ? 'stroke="#8ff0c0" stroke-width="1.5"' : 'stroke="#ffd267" stroke-width="1.5"';
        label = "钮";
      } else if (isGate) {
        fill = gateOpen ? "#26584b" : "#7f2c36";
        stroke = gateOpen ? 'stroke="#7be3ff" stroke-width="1.4" stroke-dasharray="3,2"' : 'stroke="#ff8593" stroke-width="1.5"';
        label = "门";
      } else if (isStart) {
        fill = "#245478";
        stroke = 'stroke="#8be5ff" stroke-width="1.3"';
        label = "起";
      } else if (elev > 0) {
        fill = "#4c5942";
        label = "台";
        textColor = "#fff2c6";
      }

      return `<g><rect x="${x * size + 1}" y="${y * size + 1}" width="${size - 2}" height="${size - 2}" rx="4" fill="${fill}" ${stroke}/>${label ? `<text x="${cx}" y="${labelY}" text-anchor="middle" fill="${textColor}" font-size="${labelSize}" font-weight="700">${esc(label)}</text>` : ""}${overlaySvg}</g>`;
    })).join("");

    const oneWayMarks = (canalSim.sluiceOneWays || []).map((edge) => {
      const mx = ((edge.from.x + edge.to.x) / 2 + 0.5) * size;
      const my = ((edge.from.y + edge.to.y) / 2 + 0.5) * size;
      const arrow = edge.to.x > edge.from.x ? "→" : edge.to.x < edge.from.x ? "←" : edge.to.y > edge.from.y ? "↓" : "↑";
      return `<g><circle cx="${mx}" cy="${my}" r="6.5" fill="#172b4d" stroke="#ffe67a" stroke-width="1.2"/><text x="${mx}" y="${my + 3.5}" text-anchor="middle" fill="#ffe67a" font-size="9.5" font-weight="800">${arrow}</text></g>`;
    }).join("");

    const seededCount = plots.filter((pl) => pl.state === "seeded" || pl.state === "harvested").length;
    const wastedCount = plots.filter((pl) => pl.state === "wasted").length;
    const arrow = ARROWS[actor.dir] || "→";
    const dirName = DIR_LABELS[actor.dir] || "东";
    const startDirName = DIR_LABELS[m.startDir] || "东";
    const diag = previewDiagnostic(canalSim, plots.length);
    const aria = `${esc(m.early?.title || "第 7 课挖水渠")}俯视图：起点朝${startDirName}，${esc(diag.text)}，总水闸${gateOpen ? "已开" : "未开"}，已播种 ${seededCount}/${plots.length}${wastedCount ? `（枯萎 ${wastedCount}）` : ""}，Nova 位于 (${actor.x},${actor.y}) 朝${dirName}`;

    return `<svg class="early-map foundation-map" viewBox="0 0 ${width * size} ${height * size}" role="img" aria-label="${aria}">${cells}${oneWayMarks}<circle cx="${actor.x * size + size / 2}" cy="${actor.y * size + size / 2}" r="11" fill="#111d45" stroke="#8be5ff" stroke-width="2"/><text x="${actor.x * size + size / 2}" y="${actor.y * size + size / 2 - 1}" text-anchor="middle" fill="#8be5ff" font-size="6.5" font-weight="700">Nova</text><text x="${actor.x * size + size / 2}" y="${actor.y * size + size / 2 + 8}" text-anchor="middle" fill="#ffffff" font-size="10" font-weight="700">${arrow}</text></svg><p class="early-note">源=进水口 · 闸A/B/C=分水闸 · 蓝渠/实箭头=通水 · 棕渠/虚箭头=干涸 · 钮=总水闸开关 · 门=放水总闸 · 空/苗/枯=农田 · 黄圈箭头=堤岸单向道 · Nova（${esc(dirName)} ${arrow}）</p>`;
  }

  function builder(m, p, { running = false, playback = null, state = null, notice = "" } = {}) {
    const L = root.CodeQuestTownLesson07;
    const d = L.draft(p);
    const desc = L.describeProgram(m, d, true);
    const event = playback?.event || null;
    const limit = Number.isInteger(m?.limit) && m.limit > 0 ? m.limit : L.DEFAULT_LIMIT;
    const paletteFull = d.commands.length >= limit && d.selected === null;

    const palette = L.ALLOWED.map((action) => {
      const info = L.ACTIONS[action];
      const isLogic = info.kind === "logic";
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

    const plots = resolvePlots(m, state, playback);
    const seededCount = plots.filter((pl) => pl.state === "seeded" || pl.state === "harvested").length;
    const gateOpen = resolveWaterGateOpen(m, state, playback);
    const canalSim = resolveCanalSim(m, d);
    const diag = previewDiagnostic(canalSim, plots.length);
    const actor = resolveActor(m, state, playback);
    const statusText = `总水闸 ${gateOpen ? "已放水" : "未放水"} · 播种 ${seededCount}/${plots.length} · ${diag.text} · Nova 朝${DIR_LABELS[actor.dir] || "东"}`;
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
    const canal = attempt.canal || {};
    const statusLabel = attempt.success
      ? "核心证据成立"
      : attempt.worldSuccess
        ? "水网流向有误"
        : "继续调整";
    const irrigatedCount = Array.isArray(canal.irrigatedPlots) ? canal.irrigatedPlots.length : 0;
    const dryList = Array.isArray(canal.dryPlots) && canal.dryPlots.length ? canal.dryPlots.join("、") : "无";
    const summaryText = `总水闸 ${canal.waterGateOpen ? "已开" : "未开"} · 贯通农田 ${irrigatedCount} 块（缺水：${dryList}）· 回路：${canal.hasCycle ? "存在回路" : "无"} · 已播种：${(canal.seededPlots || []).length}`;
    const recentEvents = (attempt.events || []).slice(-14);

    return `<details class="early-result early-evidence-disclosure">
      <summary><span>运行记录</span><strong>${esc(statusLabel)}</strong></summary>
      <div class="early-evidence-body">
        <p>${esc(attempt.failure || "全部水渠从进水口顺流覆盖所有农田且无回路，Nova 开水闸后完成全部播种。")}</p>
        <p>${esc(summaryText)}</p>
        <ol class="early-trace">${recentEvents.map((item) => `<li>${esc(item.stepLabel || "世界")}：${esc(item.message)}</li>`).join("")}</ol>
      </div>
    </details>`;
  }

  function render(m, p, { storage = "", running = false, playback = null, state = null } = {}) {
    const L = root.CodeQuestTownLesson07;
    const d = L.draft(p);
    const gate = root.CodeQuestEvidence.stateGate(p, L.revision);
    const desc = L.describeProgram(m, d, true);
    const event = playback?.event || null;
    const latest = (p.attempts || []).at(-1);
    const attempt = latest?.challengeKey === m.early.key ? latest : null;
    const doneCount = [gate.guided, gate.transfer].filter(Boolean).length;
    const canalSim = resolveCanalSim(m, d);

    return `<div class="early-heading">
        <h2>${esc(m.early.title)}</h2>
        <span class="early-badge">${gate.mastered ? "已掌握" : `第 ${m.lessonNo} 课 · 可解设计`}</span>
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
      ${controls(m, d, canalSim, running)}
      <div class="parameter-support">
        ${p.phase === "guided" && gate.guided
          ? `<button type="button" class="early-primary" data-early-action="challenge" ${running ? "disabled" : ""}>下一步：${esc(m.early.phaseLabels[1])} →</button>`
          : p.phase === "challenge"
            ? `<div class="early-options"><button type="button" data-early-action="next" ${running ? "disabled" : ""}>${gate.mastered ? "再练一张（可选）" : "换一个等价版本"}</button></div>`
            : ""}
        <details class="early-help-details">
          <summary>需要帮助？</summary>
          <p>先点开下方俯视图查看进水口（源）和每块田的位置，在上方把 3 个水闸调成顺流无回路的全通组合，再写程序踩总水闸开关并播种。</p>
          <button type="button" data-early-action="hint" ${running || p.hintLevel >= 3 ? "disabled" : ""}>提示 ${Math.min(3, (p.hintLevel || 0) + 1)}</button>
          ${p.hintLevel ? `<p>${esc(m.early.hints[p.hintLevel - 1])}</p>` : ""}
          ${p.assisted ? "<p>已使用强提示，本图仅计已完成；请换图独立完成以达到已掌握。</p>" : ""}
        </details>
        <details class="parameter-code">
          <summary>查看 Python</summary>
          <pre>${(desc.source || "# 还没有指令").split("\n").map((lineText, idx) => `<span class="${event?.line === idx + 1 ? "is-active" : ""}">${esc(lineText) || " "}</span>`).join("")}</pre>
        </details>
        <details class="parameter-overview">
          <summary>水渠网络俯视图与流向</summary>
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
        ${gate.mastered ? "<p>已掌握：你已能设计无回路且流经所有农田的水渠流向，并沿单向规则完成灌溉播种。</p>" : ""}
      </details>`;
  }

  root.CodeQuestTownLesson07UI = { render, builder, map };
})(typeof globalThis !== "undefined" ? globalThis : window);
