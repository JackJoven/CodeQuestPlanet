// 归属工单：10e · v2.2 第 5 课：坐标炮塔初体验（aim(x, y) + fire()）（课程界面 UI）
// PRD 第 5 节对应行：| 5 | 坐标 | **炮塔初体验**：按坐标瞄准，打掉 3 只停在格子上的泡泡怪 | `aim` `fire` | 每次 `aim` 的坐标与泡泡所在格一致且击破 | 行列（x/y）写反 |
(function (root) {
  "use strict";

  const BALLOON_COLORS = [
    { fill: "#ff6b9d", stroke: "#ffe3ee", tag: "粉" },
    { fill: "#ff922b", stroke: "#fff0d6", tag: "橙" },
    { fill: "#9775fa", stroke: "#f0ebff", tag: "紫" }
  ];

  let stylesInstalled = false;
  let guardInstalled = false;

  const esc = (value) => String(value ?? "").replace(/[&<>"']/g, (c) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[c]);

  function ensureControlsSupport() {
    if (typeof document === "undefined") return;
    if (!stylesInstalled && document.head && !document.getElementById("town-lesson-05-style")) {
      const style = document.createElement("style");
      style.id = "town-lesson-05-style";
      style.textContent = `
        .student-page .program-chip.town-aim-chip {
          flex-wrap: wrap;
          align-items: center;
          gap: 6px;
        }
        .student-page .town-aim-controls {
          width: 100%;
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          gap: 8px;
          padding: 6px 8px;
          margin-top: 2px;
          border-radius: 7px;
          border: 1px solid rgba(114, 214, 255, 0.35);
          background: rgba(11, 24, 58, 0.72);
        }
        .student-page .program-chip .town-aim-field {
          display: inline-flex;
          align-items: center;
          gap: 5px;
          font-size: 0.78rem;
          font-weight: 700;
          color: #cde8ff;
        }
        .student-page .program-chip .town-aim-field span {
          width: auto;
          height: auto;
          min-width: 0;
          padding: 0;
          border-radius: 0;
          background: transparent;
          color: #8be5ff;
          font-size: 0.78rem;
          font-weight: 800;
          flex: 0 0 auto;
        }
        .student-page .program-chip .town-aim-field select {
          width: auto;
          min-width: 68px;
          min-height: 28px;
          padding: 3px 6px;
          border-radius: 6px;
          border: 1px solid rgba(125, 224, 255, 0.45);
          background: #0e1e48;
          color: #f4f8ff;
          font-size: 0.8rem;
          font-weight: 700;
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
        if (programList.dataset?.townL05Guard !== "1") {
          programList.addEventListener("click", (event) => {
            const inControls = event.target?.closest?.(".town-aim-controls");
            if (inControls && !event.target.closest("button[data-lesson-action]")) {
              event.stopPropagation();
            }
          });
          if (programList.dataset) programList.dataset.townL05Guard = "1";
        }
        guardInstalled = true;
      }
    }
  }

  function gridSize(m) {
    const height = Array.isArray(m?.grid) && m.grid.length > 0 ? m.grid.length : 8;
    const width = Array.isArray(m?.grid) && m.grid[0] ? String(m.grid[0]).length : 8;
    return { width, height };
  }

  function activeTownSnapshot(m, playback, state) {
    const eventTown = playback?.event?.state?.town;
    if (eventTown) return eventTown;
    if (state?.town) return state.town;
    return root.CodeQuestTownRules.initialState(m.town);
  }

  function activeNovaPos(m, playback, state) {
    const live = playback?.event?.state;
    if (live && Number.isFinite(Number(live.x)) && Number.isFinite(Number(live.y))) {
      return { x: Number(live.x), y: Number(live.y) };
    }
    if (state && Number.isFinite(Number(state.x)) && Number.isFinite(Number(state.y))) {
      return { x: Number(state.x), y: Number(state.y) };
    }
    return m.startOverride || { x: 0, y: 0 };
  }

  function renderAxisOptions(count, current, axisLabel) {
    const curText = Number.isInteger(current) ? String(current) : "";
    const opts = [`<option value="" ${curText === "" ? "selected" : ""}>选 ${esc(axisLabel)}</option>`];
    for (let i = 0; i < count; i += 1) {
      const text = String(i);
      opts.push(`<option value="${text}" ${curText === text ? "selected" : ""}>${text}</option>`);
    }
    return opts.join("");
  }

  function builder(m, p, { running = false, playback = null, state = null, notice = "" } = {}) {
    ensureControlsSupport();
    const L = root.CodeQuestTownLesson05;
    const d = L.draft(p);
    const desc = L.program(m, d, true);
    const { width, height } = gridSize(m);
    const limit = Number.isInteger(m?.limit) && m.limit > 0 ? m.limit : L.DEFAULT_LIMIT;
    const event = playback?.event || null;
    const town = activeTownSnapshot(m, playback, state);
    const cannon = (town.cannons || [])[0] || null;

    const paletteCards = [
      ["aim", "瞄准坐标 aim(x, y)", "选定目标格 (x, y)"],
      ["fire", "开炮 fire()", "向当前准星发射 1 发"]
    ];

    const palette = paletteCards.map(([action, name, hint]) => (
      `<button class="command-button" data-lesson-action="add" data-value="${action}" type="button" ${running || (d.commands.length >= limit && d.selected === null) ? "disabled" : ""}><strong>${esc(name)}</strong><small>${esc(hint)}</small></button>`
    )).join("");

    const list = desc.steps.map((step) => {
      const isAim = step.kind === "aim";
      const aimControls = isAim
        ? `<div class="town-aim-controls">
            <label class="town-aim-field"><span>x(列)</span><select data-lesson-field="aim-x:${step.commandId}" aria-label="第 ${step.index + 1} 步瞄准 x 坐标" ${running ? "disabled" : ""}>${renderAxisOptions(width, step.x, "x")}</select></label>
            <label class="town-aim-field"><span>y(行)</span><select data-lesson-field="aim-y:${step.commandId}" aria-label="第 ${step.index + 1} 步瞄准 y 坐标" ${running ? "disabled" : ""}>${renderAxisOptions(height, step.y, "y")}</select></label>
          </div>`
        : "";
      return `<li data-program-step="${esc(step.id)}" class="program-chip${isAim ? " town-aim-chip" : ""}${step.commandId === d.selected ? " is-replacing" : ""}${event?.programStep === step.id ? " is-current" : ""}">
        <div class="program-command-summary"><span>${step.index + 1}</span><strong>${esc(step.label)}</strong></div>
        <button class="program-replace" data-lesson-action="select" data-value="${step.commandId}" type="button" ${running ? "disabled" : ""}>替换</button>
        <button class="program-remove" data-lesson-action="remove" data-value="${step.commandId}" type="button" aria-label="移除第 ${step.index + 1} 条" ${running ? "disabled" : ""}>×</button>
        ${aimControls}
      </li>`;
    }).join("");

    const aimText = cannon?.aim ? `准星 (${cannon.aim.x}, ${cannon.aim.y})` : "未瞄准";
    const ammoText = cannon ? `${cannon.id} 弹药 ${cannon.ammo}` : "弹药 —";
    const popCount = Number(town.poppedCount || 0);
    const totalCount = (town.balloons || []).length || 3;
    const stats = `${ammoText} · ${aimText} · 已击破 ${popCount}/${totalCount}`;
    const liveMsg = event ? `<p class="parameter-live-flow" role="status">${esc(event.message)}</p>` : "";
    const noticeMsg = notice ? `<p class="early-feedback" role="status">${esc(notice)}</p>` : "";

    return {
      palette,
      list,
      definition: "",
      hideFunctionTab: true,
      count: d.commands.length,
      replacing: d.selected !== null,
      undo: Boolean(d.undo || d.commands.length),
      feedback: `<span class="parameter-state" aria-live="polite">${esc(stats)}</span>${liveMsg}${noticeMsg}`
    };
  }

  function map(m, state = null, playback = null) {
    const size = 28;
    const leftPad = 26;
    const topPad = 24;
    const rightPad = 8;
    const bottomPad = 8;
    const { width, height } = gridSize(m);
    const town = activeTownSnapshot(m, playback, state);
    const nova = activeNovaPos(m, playback, state);
    const cannons = town.cannons || [];
    const primaryCannon = cannons[0] || null;
    const balloons = town.balloons || [];

    const axisX = [
      `<text x="13" y="15" text-anchor="middle" fill="#8be5ff" font-size="8.5" font-weight="800">x→</text>`,
      ...Array.from({ length: width }, (_, x) => (
        `<text x="${leftPad + x * size + size / 2}" y="15" text-anchor="middle" fill="#bfe9ff" font-size="9.5" font-weight="800">${x}</text>`
      ))
    ].join("");

    const axisY = [
      `<text x="13" y="${topPad + 11}" text-anchor="middle" fill="#ffe082" font-size="8" font-weight="800">y↓</text>`,
      ...Array.from({ length: height }, (_, y) => (
        `<text x="14" y="${topPad + y * size + size / 2 + 3.5}" text-anchor="middle" fill="#ffe6a3" font-size="9.5" font-weight="800">${y}</text>`
      ))
    ].join("");

    const cells = (m.grid || []).flatMap((row, y) => [...row].map((tile, x) => {
      if (tile === "_") return "";
      const checker = (x + y) % 2 === 0;
      const fill = tile === "s"
        ? (checker ? "#b39052" : "#a38249")
        : (checker ? "#295c52" : "#245248");
      const rx = leftPad + x * size + 1;
      const ry = topPad + y * size + 1;
      return `<rect x="${rx}" y="${ry}" width="${size - 2}" height="${size - 2}" rx="4" fill="${fill}" stroke="rgba(255,255,255,0.08)" stroke-width="0.8"/>`;
    })).join("");

    // Dashed aim trajectory + crosshair reticle
    const aimSvg = cannons.map((c) => {
      if (!c.aim) return "";
      const x1 = leftPad + c.at.x * size + size / 2;
      const y1 = topPad + c.at.y * size + size / 2;
      const x2 = leftPad + c.aim.x * size + size / 2;
      const y2 = topPad + c.aim.y * size + size / 2;
      return `<g class="town-aim-reticle">
        <title>准星 (${c.aim.x},${c.aim.y})</title>
        <line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#ffd43b" stroke-width="1.6" stroke-dasharray="3 3" opacity="0.85"/>
        <circle cx="${x2}" cy="${y2}" r="11" fill="rgba(255, 212, 59, 0.14)" stroke="#ffd43b" stroke-width="1.8" stroke-dasharray="3 2"/>
        <line x1="${x2 - 13}" y1="${y2}" x2="${x2 + 13}" y2="${y2}" stroke="#ffd43b" stroke-width="1.2"/>
        <line x1="${x2}" y1="${y2 - 13}" x2="${x2}" y2="${y2 + 13}" stroke="#ffd43b" stroke-width="1.2"/>
      </g>`;
    }).join("");

    // Live shot line when playing back a town-fire event
    const fireEvt = playback?.event?.type === "town-fire" ? playback.event : null;
    const shotSvg = fireEvt?.shot?.from && fireEvt?.shot?.to
      ? (() => {
        const sx1 = leftPad + fireEvt.shot.from.x * size + size / 2;
        const sy1 = topPad + fireEvt.shot.from.y * size + size / 2;
        const sx2 = leftPad + fireEvt.shot.to.x * size + size / 2;
        const sy2 = topPad + fireEvt.shot.to.y * size + size / 2;
        const color = fireEvt.hit ? "#69f0ae" : "#ff6b6b";
        return `<g class="town-shot-trace">
          <line x1="${sx1}" y1="${sy1}" x2="${sx2}" y2="${sy2}" stroke="${color}" stroke-width="2.4" opacity="0.9"/>
          <circle cx="${sx2}" cy="${sy2}" r="12" fill="none" stroke="${color}" stroke-width="2"/>
        </g>`;
      })()
      : "";

    // Cannon marker
    const cannonsSvg = cannons.map((c) => {
      const cx = leftPad + c.at.x * size;
      const cy = topPad + c.at.y * size;
      return `<g class="town-cannon-marker">
        <title>炮塔 ${esc(c.id)}(${c.at.x},${c.at.y}) · 射程 ${c.range} · 弹药 ${c.ammo}</title>
        <rect x="${cx + 2}" y="${cy + 2}" width="${size - 4}" height="${size - 4}" rx="5" fill="#1d4f8f" stroke="#7ae5ff" stroke-width="2"/>
        <text x="${cx + size / 2}" y="${cy + 12}" text-anchor="middle" fill="#fff" font-size="8.5" font-weight="800">${esc(c.id)}</text>
        <text x="${cx + size / 2}" y="${cy + 22}" text-anchor="middle" fill="#ffe082" font-size="7.5" font-weight="700">弹${c.ammo}</text>
      </g>`;
    }).join("");

    // Stationary balloons (distinct pastel color per index)
    const balloonsSvg = balloons.map((b, idx) => {
      const pt = b.at || (Array.isArray(b.path) ? b.path[0] : null);
      if (!pt) return "";
      const palette = BALLOON_COLORS[idx % BALLOON_COLORS.length];
      const bx = leftPad + pt.x * size + size / 2;
      const by = topPad + pt.y * size + size / 2;
      const popped = b.status === "popped";
      if (popped) {
        return `<g class="town-balloon-marker is-popped" opacity="0.72">
          <title>${esc(b.id)}(${pt.x},${pt.y}) 已击破</title>
          <circle cx="${bx}" cy="${by}" r="9.5" fill="rgba(105, 240, 174, 0.16)" stroke="#69f0ae" stroke-width="1.5" stroke-dasharray="2 2"/>
          <text x="${bx}" y="${by + 3}" text-anchor="middle" fill="#9cf5c8" font-size="8.5" font-weight="800">✓${esc(b.id)}</text>
        </g>`;
      }
      return `<g class="town-balloon-marker">
        <title>${esc(b.id)}(${pt.x},${pt.y})</title>
        <circle cx="${bx}" cy="${by}" r="10" fill="${palette.fill}" stroke="${palette.stroke}" stroke-width="1.8"/>
        <text x="${bx}" y="${by + 3}" text-anchor="middle" fill="#fff" font-size="8.5" font-weight="800">${esc(b.id)}</text>
      </g>`;
    }).join("");

    // Nova marker
    const nx = leftPad + nova.x * size + size / 2;
    const ny = topPad + nova.y * size + size / 2;
    const novaSvg = `<g class="town-nova-marker">
      <title>Nova(${nova.x},${nova.y})</title>
      <circle cx="${nx}" cy="${ny}" r="8.5" fill="#111d45" stroke="#8be5ff" stroke-width="1.8"/>
      <text x="${nx}" y="${ny + 3}" text-anchor="middle" fill="#fff" font-size="8.5" font-weight="800">N</text>
    </g>`;

    const svgWidth = leftPad + width * size + rightPad;
    const svgHeight = topPad + height * size + bottomPad;
    const cannonLabel = primaryCannon ? `${primaryCannon.id}(${primaryCannon.at.x},${primaryCannon.at.y})` : "炮塔";
    return `<svg class="early-map" viewBox="0 0 ${svgWidth} ${svgHeight}" role="img" aria-label="${esc(m.early.title)} ${width}×${height} 坐标靶场俯视图：横轴 x 为 0 到 ${width - 1}，纵轴 y 为 0 到 ${height - 1}，包含炮塔 ${esc(cannonLabel)} 与 3 只静止泡泡怪">${axisX}${axisY}${cells}${aimSvg}${shotSvg}${cannonsSvg}${balloonsSvg}${novaSvg}</svg><p class="town-map-legend">横轴 x（0..${width - 1}，向右增大） · 纵轴 y（0..${height - 1}，向下增大） · 橙黄虚线框 = 准星 · 粉/橙/紫圆 = 静止泡泡怪（悬停可看坐标提示）</p>`;
  }

  function evidence(attempt) {
    if (!attempt) return "";
    const t = attempt.town || {};
    const popped = t.poppedCount ?? 0;
    const required = t.requiredPop ?? 3;
    const shots = t.shotCount ?? 0;
    const hits = t.hitCount ?? 0;
    const misses = t.missCount ?? 0;
    const swapNote = attempt.swappedMissed
      ? `<p class="early-feedback">坐标核对：有炮弹打在了空地，请再检查 (x 横列, y 纵行) 是否写反了！</p>`
      : "";
    return `<details class="early-result early-evidence-disclosure">
      <summary><span>运行记录</span><strong>${attempt.success ? "3 只全部命中" : "继续调整"}</strong></summary>
      <div class="early-evidence-body">
        <p>${esc(attempt.failure || "本轮全部目标坐标都通过 aim(x, y) + fire() 命中击破！")}</p>
        ${swapNote}
        <p>${esc(`击破 ${popped}/${required} 只 · 开炮 ${shots} 次 · 命中 ${hits} 次 · 打空 ${misses} 次`)}</p>
        <ol class="early-trace">${(attempt.events || []).slice(-16).map((item) => `<li>${esc(item.stepLabel || "世界")}：${esc(item.message)}</li>`).join("")}</ol>
      </div>
    </details>`;
  }

  function render(m, p, { storage = "", running = false, playback = null, state = null } = {}) {
    ensureControlsSupport();
    const L = root.CodeQuestTownLesson05;
    const d = L.draft(p);
    const gate = root.CodeQuestEvidence.stateGate(p, L.revision);
    const latest = (p.attempts || []).at(-1);
    const attempt = latest?.challengeKey === m.early.key ? latest : null;
    const desc = L.program(m, d, true);

    return `<div class="early-heading"><h2>${esc(m.early.title)}</h2><span class="early-badge">${gate.mastered ? "已掌握" : "第 5 课"}</span></div>
      <nav class="early-phases" aria-label="本课阶段">${[["guided", m.early.phaseLabels[0], gate.guided], ["challenge", m.early.phaseLabels[1], gate.transfer]].map(([phase, label, done], i) => `<button data-early-action="${phase}" aria-pressed="${p.phase === phase}" ${running || (phase === "challenge" && !gate.guided) ? "disabled" : ""}><span>${i + 1}</span>${esc(label)}${done ? " ✓" : ""}</button>`).join("")}</nav>
      <p class="early-goal">${esc(m.early.goal)}</p>
      <p class="foundation-rule">${esc(m.early.rule)}</p>
      <div class="parameter-support">
        ${p.phase === "guided" && gate.guided ? `<button class="early-primary" data-early-action="challenge" ${running ? "disabled" : ""}>下一步：${esc(m.early.phaseLabels[1])} →</button>` : p.phase === "challenge" ? `<div class="early-options"><button data-early-action="next" ${running ? "disabled" : ""}>${gate.mastered ? "换一张继续练（可选）" : "换一个等价版本"}</button></div>` : ""}
        <details class="early-help-details"><summary>需要帮助？</summary>
          <button data-early-action="hint" ${running || p.hintLevel >= 3 ? "disabled" : ""}>提示 ${Math.min(3, p.hintLevel + 1)}</button>
          ${p.hintLevel ? `<p class="early-hint">${esc(m.early.hints[p.hintLevel - 1])}</p>` : ""}
          ${p.assisted ? '<p class="early-feedback">已使用强提示（查看提示 3 或参考程序）。独立掌握请在迁移阶段“换一个等价版本”后不看强提示通过。</p>' : ""}
        </details>
        <details class="parameter-code"><summary>查看 Python</summary><pre>${(desc.source || "# 从左侧加入「瞄准坐标 aim(x, y)」和「开炮 fire()」卡片").split("\n").map((text, i) => `<span class="${playback?.event?.line === i + 1 ? "is-active" : ""}">${esc(text) || " "}</span>`).join("")}</pre>${desc.source.includes("?") ? '<p class="early-note">代码里的问号 ? 表示某条 aim(x, y) 还没选好 x 或 y，选好整数即可运行。</p>' : ""}</details>
        <details class="parameter-overview" open><summary>坐标靶场俯视图</summary>${map(m, state, playback)}</details>
        <small class="early-storage">${esc(storage || "自动保存")}</small>
      </div>
      ${evidence(attempt)}
      <details class="early-mastery"><summary>学习进度 · ${[gate.guided, gate.transfer].filter(Boolean).length}/2</summary><ul><li>${gate.guided ? "✓" : "○"} ${esc(m.early.phaseLabels[0])}</li><li>${gate.transfer ? "✓" : "○"} ${esc(m.early.phaseLabels[1])}</li></ul></details>`;
  }

  root.CodeQuestTownLesson05UI = { render, builder, map };
})(typeof globalThis !== "undefined" ? globalThis : window);
