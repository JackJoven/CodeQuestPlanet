// 归属工单：11 · 阶段 3（集市经济）（第 19 课 · 参数：炮塔力度 shoot(power) · 课程界面 UI）
// PRD 第 5 节对应行：| 19 | 参数 | **炮塔参数**：写 `shoot(power)` 函数（装弹 + `fire(power)`），在不同距离的泡泡前各调用一次 | `fire(power)` | 同一函数以不同实参被调用，每次落点 = 实参距离；0 距离正确 | 函数里写死常数；所有调用实参相同 |
(function (root) {
  "use strict";

  const ARROWS = { N: "↑", E: "→", S: "↓", W: "←" };
  const DIR_LABELS = { N: "北", E: "东", S: "南", W: "西" };
  const FACING_VECTORS = {
    N: { x: 0, y: -1 },
    E: { x: 1, y: 0 },
    S: { x: 0, y: 1 },
    W: { x: -1, y: 0 }
  };
  const LANDMARK_BADGES = {
    windmill: { fill: "#466e4c", stroke: "#d5f5b0", text: "风" },
    bakery: { fill: "#7a4d2f", stroke: "#ffd29b", text: "坊" },
    house: { fill: "#6e4e35", stroke: "#f0b67d", text: "屋" },
    "house-blue": { fill: "#385b7c", stroke: "#9ed7ff", text: "宅" },
    stall: { fill: "#7d4928", stroke: "#ffd267", text: "摊" },
    crates: { fill: "#593f2a", stroke: "#c7955c", text: "箱" },
    pines: { fill: "#1f5438", stroke: "#7cd196", text: "林" }
  };
  const BALLOON_PALETTE = [
    { fill: "#ff6b9d", stroke: "#ffe3ee" },
    { fill: "#ff922b", stroke: "#fff0d6" },
    { fill: "#9775fa", stroke: "#f0ebff" }
  ];

  let stylesInstalled = false;

  const esc = (value) => String(value ?? "").replace(/[&<>"']/g, (c) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[c]);

  function ensureControlsSupport() {
    if (typeof document === "undefined") return;
    if (!stylesInstalled && document.head && !document.getElementById("town-lesson-19-style")) {
      const style = document.createElement("style");
      style.id = "town-lesson-19-style";
      style.textContent = `
        .student-page .program-chip.town-shoot-chip {
          flex-wrap: wrap;
          align-items: center;
          gap: 6px;
        }
        .student-page .town-shoot-controls {
          width: 100%;
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          gap: 8px;
          padding: 4px 6px;
          border-radius: 7px;
          border: 1px solid rgba(114, 214, 255, 0.32);
          background: rgba(11, 24, 58, 0.72);
        }
        .student-page .town-shoot-controls .parameter-field {
          margin: 0;
          font-size: 0.78rem;
        }
        .town-l19-caption {
          margin: 6px 0 0;
          font-size: 0.78rem;
          color: var(--cq-muted);
          text-align: center;
        }
      `;
      document.head.appendChild(style);
    }
    const programList = document.getElementById?.("programList");
    if (programList && programList.dataset?.townL19Guard !== "1") {
      programList.addEventListener("click", (event) => {
        const inControls = event.target?.closest?.(".town-shoot-controls, .parameter-field");
        if (inControls && !event.target.closest("button[data-lesson-action]")) {
          event.stopPropagation();
        }
      });
      if (programList.dataset) programList.dataset.townL19Guard = "1";
    }
    stylesInstalled = true;
  }

  function renderPowerOptions(current, min = 0, max = 8) {
    const curVal = Number.isInteger(current) ? current : null;
    const opts = [`<option value="" ${curVal === null ? "selected" : ""}>请选择</option>`];
    for (let n = min; n <= max; n += 1) {
      const text = n === 0 ? "0（原地落点）" : `${n} 格`;
      opts.push(`<option value="${n}" ${curVal === n ? "selected" : ""}>${text}</option>`);
    }
    return opts.join("");
  }

  function activeTownSnapshot(m, playback, state) {
    const eventTown = playback?.event?.state?.town;
    if (eventTown) return eventTown;
    if (state?.town) return state.town;
    return root.CodeQuestTownRules.initialState(m.town);
  }

  function resolveActor(m, state, playback) {
    const live = playback?.event?.state;
    if (live && Number.isFinite(Number(live.x)) && Number.isFinite(Number(live.y))) {
      return {
        x: Number(live.x),
        y: Number(live.y),
        dir: live.directionName || m.startDir || "E"
      };
    }
    if (state && Number.isFinite(Number(state.x)) && Number.isFinite(Number(state.y))) {
      return {
        x: Number(state.x),
        y: Number(state.y),
        dir: state.dir || state.directionName || m.startDir || "E"
      };
    }
    return {
      x: Number(m.startOverride?.x ?? 0),
      y: Number(m.startOverride?.y ?? 0),
      dir: m.startDir || "E"
    };
  }

  function liveFlow(playback) {
    if (!playback?.event) return "";
    const event = playback.event;
    if (event.callId === null || event.callId === undefined) {
      return `<p class="parameter-live-flow" role="status">${esc(event.message || event.stepLabel)}</p>`;
    }
    const prefix = playback.execution?.events?.slice(0, playback.index) || [];
    const callEvents = prefix.filter((ev) => ev.callId === event.callId);
    const callStart = callEvents.find((ev) => ev.type === "function-call");
    const fireEvt = callEvents.find((ev) => ev.type === "town-fire");
    if (!callStart) return "";
    const argPower = callStart.functionCall?.arguments?.power;
    const shotPower = fireEvt?.shot?.power;
    const hitText = !fireEvt
      ? "正在进入函数…"
      : fireEvt.hit
        ? `fire(${shotPower}) 命中 ${esc(fireEvt.town?.balloonId || "泡泡怪")} ✓`
        : `fire(${shotPower}) 打在 (${fireEvt.shot?.to?.x},${fireEvt.shot?.to?.y}) 未命中`;
    return `<div class="parameter-live-flow" role="status">传入 <b>shoot(${esc(argPower)})</b> → ${shotPower === undefined ? "读取力度中" : hitText}</div>`;
  }

  function builder(m, p, { running = false, playback = null, state = null, notice = "" } = {}) {
    ensureControlsSupport();
    const L = root.CodeQuestTownLesson19;
    const d = L.draft(p);
    const desc = L.program(m, d, true);
    const limit = Number.isInteger(m?.limit) && m.limit > 0 ? m.limit : L.DEFAULT_LIMIT;
    const event = playback?.event || null;
    const town = activeTownSnapshot(m, playback, state);
    const actor = resolveActor(m, state, playback);
    const activeCannon = L.findActiveCannon(town, actor);

    const paletteCards = [
      ["move", "前进", "move()", false],
      ["left", "左转", "turn_left()", false],
      ["right", "右转", "turn_right()", false],
      ["shoot", "炮塔发射", "shoot(power)", true]
    ];

    const palette = paletteCards.map(([action, name, code, isLogic]) => (
      `<button class="command-button${isLogic ? " is-logic" : ""}" data-lesson-action="add" data-value="${action}" type="button" ${running || (d.commands.length >= limit && d.selected === null) ? "disabled" : ""}><strong>${esc(name)}</strong><small>${esc(code)}</small></button>`
    )).join("");

    const list = desc.steps.map((step) => {
      const isShoot = step.kind === "shoot";
      const isCurrent = event?.programStep === step.id;
      const argControls = isShoot
        ? `<div class="town-shoot-controls">
            <label class="parameter-field"><span>传入力度</span><select data-lesson-field="argument-${step.commandId}" aria-label="第 ${step.index + 1} 条发射力度" ${running ? "disabled" : ""}>${renderPowerOptions(step.argument, L.MIN_POWER, L.MAX_POWER)}</select></label>
          </div>`
        : "";
      return `<li data-program-step="${esc(step.id)}" class="program-chip${isShoot ? " town-shoot-chip" : ""}${step.commandId === d.selected ? " is-replacing" : ""}${isCurrent ? " is-current" : ""}" ${isCurrent ? 'aria-current="step"' : ""}>
        <div class="program-command-summary"><span>${step.index + 1}</span><strong>${esc(step.code)}</strong></div>
        <button class="program-replace" data-lesson-action="select" data-value="${step.commandId}" type="button" aria-label="替换第 ${step.index + 1} 条 ${esc(step.code)}" ${running ? "disabled" : ""}>替换</button>
        <button class="program-remove" data-lesson-action="remove" data-value="${step.commandId}" type="button" aria-label="移除第 ${step.index + 1} 条 ${esc(step.code)}" ${running ? "disabled" : ""}>×</button>
        ${argControls}
      </li>`;
    }).join("");

    const bodyArgText = d.binding === "power" ? "power" : d.binding === "constant" ? String(d.constant) : "?";
    const definition = `<fieldset class="parameter-function" ${running ? "disabled" : ""}>
      <legend>炮塔函数 · def shoot(power):</legend>
      <p>参数 <code>power</code> 表示炮弹沿炮塔朝向飞行的格数（0–8 格）。同一个函数会接收主程序每次传入的不同实参。</p>
      <div class="parameter-binding">
        <span>开炮力度</span>
        <button type="button" data-lesson-action="binding" data-value="power" aria-pressed="${d.binding === "power"}">传入参数 power</button>
        <button type="button" data-lesson-action="binding" data-value="constant" aria-pressed="${d.binding === "constant"}">固定数字（反例）</button>
        ${d.binding === "constant" ? `<label class="parameter-field"><span>固定格数</span><select data-lesson-field="constant" aria-label="固定开炮力度" ${running ? "disabled" : ""}>${renderPowerOptions(d.constant, L.MIN_POWER, L.MAX_POWER)}</select></label>` : ""}
      </div>
      <div class="parameter-function-body ${event?.callId ? "is-executing" : ""}">
        <code>def shoot(power):</code><br>
        <code>&nbsp;&nbsp;&nbsp;&nbsp;fire(<b>${esc(bodyArgText)}</b>)</code>
      </div>
      <p>提示：0 格代表原地落点，也能由参数 <code>power</code> 原样传入 <code>fire(power)</code>。</p>
    </fieldset>`;

    const popped = Number(town.poppedCount || 0);
    const total = (town.balloons || []).length || 2;
    const cannonText = activeCannon
      ? `最近炮台 ${activeCannon.id}(朝${DIR_LABELS[activeCannon.facing] || "东"} · 弹${activeCannon.ammo})`
      : "炮台 —";
    const stats = `已击破 ${popped}/${total} · ${cannonText} · Nova (${actor.x},${actor.y}) 朝${DIR_LABELS[actor.dir] || "东"}`;
    const noticeMsg = notice ? `<p class="early-feedback" role="status">${esc(notice)}</p>` : "";

    return {
      palette,
      list,
      definition,
      hideFunctionTab: false,
      functionTabLabel: "炮塔函数",
      count: d.commands.length,
      replacing: d.selected !== null,
      undo: Boolean(d.undo || d.commands.length || d.binding),
      feedback: `<span class="parameter-state" aria-live="polite">${esc(stats)}</span>${liveFlow(playback)}${noticeMsg}`
    };
  }

  function map(m, state = null, playback = null) {
    const size = 28;
    const leftPad = 24;
    const topPad = 22;
    const rightPad = 8;
    const bottomPad = 8;
    const grid = m.grid || [];
    const width = (grid[0] || "").length;
    const height = grid.length;
    const rules = root.CodeQuestWorldRules;
    const town = activeTownSnapshot(m, playback, state);
    const actor = resolveActor(m, state, playback);
    const meta = m.townLessonMeta || {};
    const bridgeSet = new Set((meta.bridges || []).map((b) => `${b.at.x},${b.at.y}`));
    const landmarkMap = new Map((meta.landmarks || []).map((lm) => [`${lm.at.x},${lm.at.y}`, lm.kind]));
    const activeCannon = root.CodeQuestTownLesson19.findActiveCannon(town, actor);

    const axisX = [
      `<text x="12" y="14" text-anchor="middle" fill="#8be5ff" font-size="8.5" font-weight="800">x→</text>`,
      ...Array.from({ length: width }, (_, x) => (
        `<text x="${leftPad + x * size + size / 2}" y="14" text-anchor="middle" fill="#bfe9ff" font-size="9" font-weight="800">${x}</text>`
      ))
    ].join("");

    const axisY = [
      `<text x="12" y="${topPad + 11}" text-anchor="middle" fill="#ffe082" font-size="8" font-weight="800">y↓</text>`,
      ...Array.from({ length: height }, (_, y) => (
        `<text x="13" y="${topPad + y * size + size / 2 + 3.5}" text-anchor="middle" fill="#ffe6a3" font-size="9" font-weight="800">${y}</text>`
      ))
    ].join("");

    const cells = grid.flatMap((row, y) => [...row].map((tile, x) => {
      if (tile === "_" || tile === " ") return "";
      const key = `${x},${y}`;
      const rx = leftPad + x * size + 1;
      const ry = topPad + y * size + 1;
      const cx = leftPad + x * size + size / 2;
      const cy = topPad + y * size + size / 2;

      if (tile === "~") {
        return `<g><rect x="${rx}" y="${ry}" width="${size - 2}" height="${size - 2}" rx="4" fill="#18679e" stroke="#63c8ff" stroke-width="0.9"/><text x="${cx}" y="${cy + 3.5}" text-anchor="middle" fill="#b7ecff" font-size="9.5" font-weight="700">~</text></g>`;
      }

      if (bridgeSet.has(key)) {
        return `<g><rect x="${rx}" y="${ry}" width="${size - 2}" height="${size - 2}" rx="4" fill="#9c632e" stroke="#ffe09c" stroke-width="1.3"/><text x="${cx}" y="${cy + 3.5}" text-anchor="middle" fill="#fff" font-size="9" font-weight="700">桥</text></g>`;
      }

      const lm = landmarkMap.get(key);
      const badge = lm ? LANDMARK_BADGES[lm] : null;
      if (badge) {
        return `<g><rect x="${rx}" y="${ry}" width="${size - 2}" height="${size - 2}" rx="4" fill="${badge.fill}" stroke="${badge.stroke}" stroke-width="1"/><text x="${cx}" y="${cy + 3.5}" text-anchor="middle" fill="#fff" font-size="9" font-weight="700">${badge.text}</text></g>`;
      }

      const isRoad = tile === "s" || tile === "S";
      const h = rules ? rules.height(m.terrain, { x, y }) : 0;
      const fill = isRoad ? "#96723c" : (["#284f49", "#345d44", "#456e48"][h] || "#284f49");
      const stroke = isRoad ? 'stroke="#ecc47b" stroke-width="0.9"' : "";
      const isStart = Boolean(m.startOverride && m.startOverride.x === x && m.startOverride.y === y);
      return `<g><rect x="${rx}" y="${ry}" width="${size - 2}" height="${size - 2}" rx="4" fill="${fill}" ${stroke}/>${isStart ? `<text x="${cx}" y="${cy + 3.5}" text-anchor="middle" fill="#cde8ff" font-size="9" font-weight="700">起</text>` : ""}</g>`;
    })).join("");

    // Firing-lane guides from each cannon along its facing direction
    const lanesSvg = (town.cannons || []).map((c) => {
      const vec = FACING_VECTORS[c.facing || "E"] || FACING_VECTORS.E;
      const x1 = leftPad + c.at.x * size + size / 2;
      const y1 = topPad + c.at.y * size + size / 2;
      const maxX = Math.max(0, Math.min(width - 1, c.at.x + vec.x * 6));
      const maxY = Math.max(0, Math.min(height - 1, c.at.y + vec.y * 6));
      const x2 = leftPad + maxX * size + size / 2;
      const y2 = topPad + maxY * size + size / 2;
      return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#ffd43b" stroke-width="1.4" stroke-dasharray="3 3" opacity="0.55"/>`;
    }).join("");

    // Live shot trace
    const fireEvt = playback?.event?.type === "town-fire" ? playback.event : null;
    const shotSvg = fireEvt?.shot?.from && fireEvt?.shot?.to
      ? (() => {
        const sx1 = leftPad + fireEvt.shot.from.x * size + size / 2;
        const sy1 = topPad + fireEvt.shot.from.y * size + size / 2;
        const sx2 = leftPad + fireEvt.shot.to.x * size + size / 2;
        const sy2 = topPad + fireEvt.shot.to.y * size + size / 2;
        const color = fireEvt.hit ? "#69f0ae" : "#ff6b6b";
        return `<g class="town-shot-trace"><line x1="${sx1}" y1="${sy1}" x2="${sx2}" y2="${sy2}" stroke="${color}" stroke-width="2.4"/><circle cx="${sx2}" cy="${sy2}" r="11" fill="none" stroke="${color}" stroke-width="2"/></g>`;
      })()
      : "";

    const cannonsSvg = (town.cannons || []).map((c) => {
      const cx = leftPad + c.at.x * size;
      const cy = topPad + c.at.y * size;
      const isCurrent = activeCannon && activeCannon.id === c.id;
      const arrow = ARROWS[c.facing || "E"] || "→";
      return `<g class="town-cannon-marker">
        <title>炮台 ${esc(c.id)}(${c.at.x},${c.at.y}) 朝${esc(DIR_LABELS[c.facing] || "东")} · 弹药 ${c.ammo}</title>
        <rect x="${cx + 2}" y="${cy + 2}" width="${size - 4}" height="${size - 4}" rx="5" fill="${isCurrent ? "#1d4f8f" : "#3a4b6b"}" stroke="${isCurrent ? "#7ae5ff" : "#9db1d4"}" stroke-width="${isCurrent ? "2" : "1.2"}"/>
        <text x="${cx + size / 2}" y="${cy + 12}" text-anchor="middle" fill="#fff" font-size="8" font-weight="800">${esc(c.id)}${arrow}</text>
        <text x="${cx + size / 2}" y="${cy + 22}" text-anchor="middle" fill="#ffe082" font-size="7.5" font-weight="700">弹${c.ammo}</text>
      </g>`;
    }).join("");

    const balloonsSvg = (town.balloons || []).map((b, idx) => {
      const pt = b.at || (Array.isArray(b.path) ? b.path[0] : null);
      if (!pt) return "";
      const pal = BALLOON_PALETTE[idx % BALLOON_PALETTE.length];
      const bx = leftPad + pt.x * size + size / 2;
      const by = topPad + pt.y * size + size / 2;
      if (b.status === "popped") {
        return `<g class="town-balloon-marker is-popped" opacity="0.72">
          <title>${esc(b.id)}(${pt.x},${pt.y}) 已击破</title>
          <circle cx="${bx}" cy="${by}" r="9" fill="rgba(105, 240, 174, 0.16)" stroke="#69f0ae" stroke-width="1.5" stroke-dasharray="2 2"/>
          <text x="${bx}" y="${by + 3}" text-anchor="middle" fill="#9cf5c8" font-size="8.5" font-weight="800">✓${esc(b.id)}</text>
        </g>`;
      }
      return `<g class="town-balloon-marker">
        <title>静止泡泡怪 ${esc(b.id)}(${pt.x},${pt.y})</title>
        <circle cx="${bx}" cy="${by}" r="10" fill="${pal.fill}" stroke="${pal.stroke}" stroke-width="1.8"/>
        <text x="${bx}" y="${by + 3}" text-anchor="middle" fill="#fff" font-size="8.5" font-weight="800">${esc(b.id)}</text>
      </g>`;
    }).join("");

    const nx = leftPad + actor.x * size + size / 2;
    const ny = topPad + actor.y * size + size / 2;
    const novaArrow = ARROWS[actor.dir] || "→";
    const novaSvg = `<g class="town-nova-marker">
      <title>Nova(${actor.x},${actor.y}) 朝${esc(DIR_LABELS[actor.dir] || "东")}</title>
      <circle cx="${nx}" cy="${ny}" r="9.5" fill="#111d45" stroke="#8be5ff" stroke-width="1.8"/>
      <text x="${nx}" y="${ny + 3.5}" text-anchor="middle" fill="#fff" font-size="10.5" font-weight="800">${novaArrow}</text>
    </g>`;

    const svgWidth = leftPad + width * size + rightPad;
    const svgHeight = topPad + height * size + bottomPad;
    return `<svg class="early-map parameter-map" viewBox="0 0 ${svgWidth} ${svgHeight}" role="img" aria-label="${esc(m.early?.title || "第 19 课海防炮塔")} ${width}×${height} 俯视图：标出炮台朝向、桥面路径与各距离静止泡泡怪">${axisX}${axisY}${cells}${lanesSvg}${shotSvg}${cannonsSvg}${balloonsSvg}${novaSvg}</svg><p class="town-l19-caption">黄虚线 = 炮台朝向射界 · 桥 = 跨海木桥 · C1/C2 = 炮台与朝向 · B1/B2 = 静止泡泡怪（从炮台格数到目标即所需 power）。</p>`;
  }

  function evidence(attempt) {
    if (!attempt) return "";
    const t = attempt.town || {};
    const calls = Array.isArray(t.calls) ? t.calls : [];
    const zero = t.zeroBoundaryCheck;
    const callSummary = calls.length
      ? calls.map((c, idx) => `#${idx + 1} shoot(${c.argument}) → ${c.cannonId || "?"} fire(${c.firedPower}) ${c.hit ? `命中 ${c.balloonId} ✓` : "打空 ✗"}`).join("；")
      : "还没有调用 shoot(power)";
    const zeroText = zero
      ? (zero.passed
        ? `0 距离边界测试：shoot(0) → fire(0) 命中原地目标 ✓`
        : `0 距离边界测试：shoot(0) → fire(${zero.power ?? "?"}) 未命中原地目标 ✗`)
      : "";
    return `<details class="early-result early-evidence-disclosure">
      <summary><span>运行与参数记录</span><strong>${attempt.success ? "参数验证通过 ✓" : "继续调整"}</strong></summary>
      <div class="early-evidence-body">
        <p>${esc(attempt.failure || "同一份 shoot(power) 已用不同实参击破全部泡泡怪，并通过 0 距离边界检验。")}</p>
        <p>${esc(callSummary)}</p>
        ${zeroText ? `<p>${esc(zeroText)}</p>` : ""}
        <ol class="early-trace">${(attempt.events || []).slice(-14).map((ev) => `<li>${esc(ev.stepLabel || "世界")}：${esc(ev.message)}</li>`).join("")}</ol>
      </div>
    </details>`;
  }

  function render(m, p, { storage = "", running = false, playback = null, state = null } = {}) {
    ensureControlsSupport();
    const L = root.CodeQuestTownLesson19;
    const d = L.draft(p);
    const gate = root.CodeQuestEvidence.stateGate(p, L.revision);
    const latest = (p.attempts || []).at(-1);
    const attempt = latest?.challengeKey === m.early.key ? latest : null;
    const desc = L.program(m, d, true);
    const doneCount = [gate.guided, gate.transfer].filter(Boolean).length;

    return `<div class="early-heading">
        <h2>${esc(m.early.title)}</h2>
        <span class="early-badge">${gate.mastered ? "已掌握" : `第 19 课 · ${esc(m.townVariantTitle || "参数")}`}</span>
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
      <p class="parameter-instruction">先到「炮塔函数」页签把 <code>fire()</code> 连接到参数 <code>power</code>，再回「主程序」走到每座炮台旁调用 <code>shoot(power)</code>。</p>
      <div class="parameter-support">
        ${p.phase === "guided" && gate.guided
          ? `<button type="button" class="early-primary" data-early-action="challenge" ${running ? "disabled" : ""}>下一步：${esc(m.early.phaseLabels[1])} →</button>`
          : p.phase === "challenge"
            ? `<div class="early-options"><button type="button" data-early-action="next" ${running ? "disabled" : ""}>${gate.mastered ? "换一张海港继续练（可选）" : "换一个等价海港"}</button></div>`
            : ""}
        <details class="early-help-details">
          <summary>需要帮助？</summary>
          <p><code>shoot(power)</code> 会对距离 Nova 最近的炮台按其朝向发射 <code>power</code> 格；在主程序每张 <code>shoot</code> 卡片里选择对应格数即可。</p>
          <button type="button" data-early-action="hint" ${running || p.hintLevel >= 3 ? "disabled" : ""}>提示 ${Math.min(3, (p.hintLevel || 0) + 1)}</button>
          ${p.hintLevel ? `<p class="early-hint">${esc(m.early.hints[p.hintLevel - 1])}</p>` : ""}
          ${p.assisted ? '<p class="early-feedback">已使用强提示（提示 3 或参考程序）。独立掌握请在迁移阶段“换一个等价海港”后独立通过。</p>' : ""}
        </details>
        <details class="parameter-code">
          <summary>查看 Python</summary>
          <pre>${(desc.source || "# 先去「炮塔函数」设置 power，再回「主程序」添加指令").split("\n").map((line, i) => `<span class="${playback?.event?.line === i + 1 ? "is-active" : ""}">${esc(line) || " "}</span>`).join("")}</pre>
          ${desc.source.includes("?") ? '<p class="early-note">代码里的问号 ? 表示还有力度参数未选，补齐 0–8 整数后即可运行。</p>' : ""}
        </details>
        <details class="parameter-overview" open>
          <summary>海港城防炮台俯视图</summary>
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
      </details>`;
  }

  root.CodeQuestTownLesson19UI = { render, builder, map };
})(typeof globalThis !== "undefined" ? globalThis : window);
