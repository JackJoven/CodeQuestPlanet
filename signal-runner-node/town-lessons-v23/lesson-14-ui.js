// 归属工单：04 · v2.3 第 14 课（铁匠供弹双塔守城 · 课程界面 UI）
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

  const COND_OPTIONS = [
    ["balloon_in_range()", "balloon_in_range() · 泡泡在射程内"],
    ["not balloon_in_range()", "not balloon_in_range() · 射程内没泡泡"],
    ["has_ammo()", "has_ammo() · 还有炮弹"],
    ["not has_ammo()", "not has_ammo() · 没有炮弹"]
  ];

  const MODE_OPTIONS = [
    ["cond", "按条件：满足才 fire()，否则 wait()"],
    ["always", "无条件：每拍直接 fire()"]
  ];

  const CONNECTOR_OPTIONS = [
    ["none", "单条件（只看条件 1）"],
    ["and", "and · 并且（两个都满足）"],
    ["or", "or · 或者（满足一个就开炮）"]
  ];

  const ZONE_FILLS = {
    workshop: "#285399",
    fort: "#1d85a0",
    fortHigh: "#22a0be",
    plaza: "#c79e54",
    farm: "#347247"
  };

  const PROP_TAGS = {
    blacksmith: "铁",
    castle: "堡",
    target: "靶",
    crates: "箱",
    pines: "松",
    "house-blue": "屋",
    "plank-bridge": "桥"
  };

  let stylesInstalled = false;
  let guardInstalled = false;

  function ensureBrowserSetup() {
    if (typeof document === "undefined") return;

    if (!stylesInstalled && document.head && !document.getElementById("town-v23-lesson-14-style")) {
      const style = document.createElement("style");
      style.id = "town-v23-lesson-14-style";
      style.textContent = `
        .student-page .program-list:has(.town-guard-chip) {
          max-height: 460px;
        }
        .student-page .program-chip.town-guard-chip {
          align-items: start;
          padding: 8px;
          gap: 6px;
        }
        .student-page .program-chip.town-guard-chip .program-replace {
          top: 22px;
          transform: translateY(-50%);
        }
        .student-page .town-guard-controls {
          grid-column: 1 / -1;
          display: grid;
          gap: 6px;
          margin-top: 2px;
          padding: 8px;
          border-radius: 6px;
          border: 1px solid rgba(125, 224, 255, 0.28);
          background: rgba(7, 21, 58, 0.56);
          cursor: default;
          min-width: 0;
        }
        .student-page .town-guard-count-field {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 8px;
          font-size: 0.78rem;
          color: #dbeaff;
        }
        .student-page .program-chip .town-guard-controls span {
          width: auto;
          height: auto;
          display: inline;
          border-radius: 0;
          background: transparent;
          color: #a9e4ff;
          font-size: 0.78rem;
          font-weight: 700;
        }
        .student-page .town-guard-count-field select {
          min-height: 32px;
          min-width: 94px;
          padding: 3px 8px;
          border: 1px solid rgba(125, 224, 255, 0.45);
          border-radius: 6px;
          background: #102d6e;
          color: #ffffff;
          font: inherit;
          font-size: 0.8rem;
        }
        .student-page .town-guard-code {
          margin: 0;
          font-family: monospace;
          font-size: 0.74rem;
          line-height: 1.45;
          white-space: pre-wrap;
          color: #cde8ff;
        }
      `;
      document.head.appendChild(style);
      stylesInstalled = true;
    }

    if (!guardInstalled) {
      const programList = document.getElementById("programList");
      if (programList) {
        programList.addEventListener("click", (event) => {
          const inControls = event.target.closest(".town-guard-controls");
          if (inControls && !event.target.closest("button[data-lesson-action]")) {
            event.stopPropagation();
          }
        });
        guardInstalled = true;
      }
    }
  }

  function selectField(field, label, value, options, disabled, emptyLabel = "请选择") {
    const opts = emptyLabel ? [["", emptyLabel], ...options] : options;
    return `<label class="progressive-field"><span>${esc(label)}</span><select data-lesson-field="${esc(field)}" aria-label="${esc(label)}" ${disabled ? "disabled" : ""}>${opts.map(([v, t]) => `<option value="${esc(v)}" ${String(value ?? "") === String(v) ? "selected" : ""}>${esc(t)}</option>`).join("")}</select></label>`;
  }

  function manhattan(a, b) {
    return Math.abs(Number(a.x) - Number(b.x)) + Math.abs(Number(a.y) - Number(b.y));
  }

  function activeTownSnapshot(m, playback, state) {
    const eventTown = playback?.event?.state?.town;
    if (eventTown) return eventTown;
    if (state?.town) return state.town;
    return root.CodeQuestTownRules.initialState(m.town);
  }

  function activeActor(m, playback, state) {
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
        dir: state.dir || m.startDir || "E"
      };
    }
    return {
      x: m.startOverride.x,
      y: m.startOverride.y,
      dir: m.startDir || "E"
    };
  }

  function map(m, state, playback = null) {
    const L = root.CodeQuestTownV23Lesson14;
    const size = 28;
    const topPad = 18;
    const rules = root.CodeQuestWorldRules;
    const town = activeTownSnapshot(m, playback, state);
    const actor = activeActor(m, playback, state);
    const activeCannon = L.findActiveCannon(town, actor);
    const activeRange = Number(activeCannon?.range ?? 3);

    const pendingDrops = (town.ammoDrops || []).filter((d) => !d.delivered);
    const dropHeader = pendingDrops.length
      ? `铁匠铺补弹: ${pendingDrops.map((d) => `${d.cannon}@T${d.tick}(+${d.amount})`).join(" · ")}`
      : "铁匠铺补弹已全部送达";

    const propByCell = new Map();
    const conveyorByCell = new Map();
    for (const conv of m.terrain?.conveyors || []) {
      conveyorByCell.set(`${conv.at.x},${conv.at.y}`, conv.direction || "E");
    }

    const cells = m.grid.flatMap((row, y) => [...row].map((tile, x) => {
      if (tile === "_") return "";
      const pt = { x, y };
      const sy = topPad + y * size;
      if (tile === "~") {
        return `<g><rect x="${x * size + 1}" y="${sy + 1}" width="${size - 2}" height="${size - 2}" rx="4" fill="#2d8ad6"/><path d="M${x * size + 5} ${sy + 15} Q${x * size + 14} ${sy + 11} ${x * size + 23} ${sy + 15}" fill="none" stroke="#b9ecff" stroke-width="1.3"/></g>`;
      }
      const key = `${x},${y}`;
      const h = rules.height(m.terrain, pt);
      const zone = m.town?.zones?.[key] || (tile === "s" ? "plaza" : "farm");
      let fill = ZONE_FILLS[zone] || ZONE_FILLS.farm;
      if (zone === "fort" && h >= 2) fill = ZONE_FILLS.fortHigh;
      const isBridge = tile === "s" && (m.grid[y]?.[x - 1] === "~" || m.grid[y]?.[x + 1] === "~");
      if (isBridge) fill = "#c5833f";

      const inActiveRange = activeCannon && manhattan(pt, activeCannon.at) <= activeRange;
      const inOtherRange = (town.cannons || []).some((c) => (
        c.id !== activeCannon?.id && manhattan(pt, c.at) <= Number(c.range ?? 3)
      ));
      const stroke = inActiveRange
        ? 'stroke="#7ae5ff" stroke-width="1.7" stroke-dasharray="3 2"'
        : inOtherRange
          ? 'stroke="#9fd4f5" stroke-width="1" stroke-dasharray="2 3"'
          : "";
      const convDir = conveyorByCell.get(key);
      const tag = tile === "#" && (zone === "workshop")
        ? "工"
        : convDir
          ? "»"
          : isBridge
            ? "桥"
            : h
              ? `${h}层`
              : "";
      return `<g><rect x="${x * size + 1}" y="${sy + 1}" width="${size - 2}" height="${size - 2}" rx="4" fill="${fill}" ${stroke}/>${tag ? `<text x="${x * size + size / 2}" y="${sy + size / 2 + 3}" text-anchor="middle" fill="#eef9ff" font-size="8" font-weight="700">${esc(tag)}</text>` : ""}</g>`;
    })).join("");

    // Stairs overlay between adjacent height-differing tiles
    const stairsSvg = (m.terrain?.stairs || []).map((st) => {
      const mx = ((st.from.x + st.to.x) / 2) * size + size / 2;
      const my = topPad + ((st.from.y + st.to.y) / 2) * size + size / 2;
      const horiz = st.from.y === st.to.y;
      return horiz
        ? `<g stroke="#fff3c4" stroke-width="1.5"><line x1="${mx - 3}" y1="${my - 6}" x2="${mx - 3}" y2="${my + 6}"/><line x1="${mx}" y1="${my - 6}" x2="${mx}" y2="${my + 6}"/><line x1="${mx + 3}" y1="${my - 6}" x2="${mx + 3}" y2="${my + 6}"/></g>`
        : `<g stroke="#fff3c4" stroke-width="1.5"><line x1="${mx - 6}" y1="${my - 3}" x2="${mx + 6}" y2="${my - 3}"/><line x1="${mx - 6}" y1="${my}" x2="${mx + 6}" y2="${my}"/><line x1="${mx - 6}" y1="${my + 3}" x2="${mx + 6}" y2="${my + 3}"/></g>`;
    }).join("");

    // Blacksmith / Castle / Target / Pines badges on non-cannon tiles
    const blacksmithText = m.worldLabels?.find((l) => l.text.includes("铁匠")) ? "铁" : "";
    const propsOverlay = (m.worldLabels || [])
      .filter((lbl) => lbl.text.includes("铁匠") || lbl.text.includes("木桥"))
      .map((lbl) => {
        const px = lbl.at.x * size + size / 2;
        const py = topPad + lbl.at.y * size + size / 2;
        const badge = lbl.text.includes("铁匠") ? (blacksmithText || PROP_TAGS.blacksmith) : PROP_TAGS["plank-bridge"];
        return `<g><rect x="${lbl.at.x * size + 3}" y="${topPad + lbl.at.y * size + 3}" width="${size - 6}" height="${size - 6}" rx="4" fill="#18366e" stroke="#7dd3fc" stroke-width="1.2"/><text x="${px}" y="${py + 3}" text-anchor="middle" fill="#ffe29a" font-size="8.5" font-weight="800">${esc(badge)}</text></g>`;
      }).join("");
    void propByCell;

    // Balloon path dots + spawnTick + ETA to gate
    const pathOverlay = (town.balloons || []).map((b) => {
      const path = Array.isArray(b.path) ? b.path : [];
      const points = path.map((p) => `${p.x * size + size / 2},${topPad + p.y * size + size / 2}`).join(" ");
      const dots = path.map((p) => `<circle cx="${p.x * size + size / 2}" cy="${topPad + p.y * size + size / 2}" r="2.1" fill="#ffe0eb" opacity="0.76"/>`).join("");
      const first = path[0];
      const eta = Number(b.spawnTick || 0) + Math.max(0, path.length - 1);
      const startBadge = first && b.status === "pending"
        ? `<text x="${first.x * size + size / 2}" y="${topPad + first.y * size + 11}" text-anchor="middle" fill="#fff5b8" font-size="7" font-weight="700">${esc(b.id)}·T${b.spawnTick}</text><text x="${first.x * size + size / 2}" y="${topPad + first.y * size + 21}" text-anchor="middle" fill="#ffd2de" font-size="6.5">门T${eta}</text>`
        : "";
      return `${points ? `<polyline points="${points}" fill="none" stroke="#ff9ebb" stroke-width="1.5" stroke-dasharray="2 3" opacity="0.72"/>` : ""}${dots}${startBadge}`;
    }).join("");

    // Gate marker with hearts
    const gate = town.gate;
    const gateSvg = gate ? (() => {
      const gx = gate.at.x * size;
      const gy = topPad + gate.at.y * size;
      const hearts = Array.from({ length: Number(gate.maxHp || 2) }, (_, i) => (i < Number(gate.hp || 0) ? "♥" : "♡")).join("");
      return `<g><rect x="${gx + 2}" y="${gy + 2}" width="${size - 4}" height="${size - 4}" rx="4" fill="#9c4242" stroke="#ffd8d8" stroke-width="1.5"/><text x="${gx + size / 2}" y="${gy + 12}" text-anchor="middle" fill="#fff" font-size="8" font-weight="700">门</text><text x="${gx + size / 2}" y="${gy + 22}" text-anchor="middle" fill="#ffd4de" font-size="8">${hearts}</text></g>`;
    })() : "";

    // Cannons + aim reticle
    const cannonsSvg = (town.cannons || []).map((c) => {
      const cx = c.at.x * size;
      const cy = topPad + c.at.y * size;
      const isCurrent = activeCannon && c.id === activeCannon.id;
      const aimSvg = c.aim
        ? `<circle cx="${c.aim.x * size + size / 2}" cy="${topPad + c.aim.y * size + size / 2}" r="9" fill="none" stroke="#ffd43b" stroke-width="1.6" stroke-dasharray="2 2"/>`
        : "";
      return `${aimSvg}<g><rect x="${cx + 2}" y="${cy + 2}" width="${size - 4}" height="${size - 4}" rx="5" fill="${isCurrent ? "#1d4f8f" : "#3a4a68"}" stroke="${isCurrent ? "#7ae5ff" : "#9aa8c4"}" stroke-width="${isCurrent ? "2" : "1"}"/><text x="${cx + size / 2}" y="${cy + 12}" text-anchor="middle" fill="#fff" font-size="8" font-weight="700">${esc(c.id)}</text><text x="${cx + size / 2}" y="${cy + 22}" text-anchor="middle" fill="#ffe082" font-size="7.5">弹${c.ammo}</text></g>`;
    }).join("");

    // Active balloons
    const activeBalloonsSvg = (town.balloons || []).map((b) => {
      if (b.status !== "active" || !b.at) return "";
      const bx = b.at.x * size + size / 2;
      const by = topPad + b.at.y * size + size / 2;
      return `<g><circle cx="${bx}" cy="${by}" r="8.5" fill="#ff7aa8" stroke="#fff" stroke-width="1.5"/><text x="${bx}" y="${by + 3}" text-anchor="middle" fill="#fff" font-size="7.5" font-weight="800">${esc(b.id)}</text></g>`;
    }).join("");

    // Nova marker with directional arrow
    const arrow = ARROWS[actor.dir] || "→";
    const nx = actor.x * size + size / 2;
    const ny = topPad + actor.y * size + size / 2;
    const novaSvg = `<g><circle cx="${nx}" cy="${ny}" r="9" fill="#111d45" stroke="#8be5ff" stroke-width="1.8"/><text x="${nx}" y="${ny + 3.5}" text-anchor="middle" fill="#fff" font-size="10" font-weight="800">${arrow}</text></g>`;

    const width = m.grid[0].length * size;
    const height = topPad + m.grid.length * size + 4;
    const headerText = `<text x="${width / 2}" y="12" text-anchor="middle" fill="#9cf5c8" font-size="8.5" font-weight="700">${esc(dropHeader)}</text>`;
    return `<svg class="early-map progressive-map" viewBox="0 0 ${width} ${height}" role="img" aria-label="${esc(m.early.title)}俯视图：展示青蓝城墙、石阶、铁匠铺补弹时间线、C1/C2 弹药与射程虚线框、泡泡路径到达拍、城门血量与 Nova 朝向">${headerText}${cells}${stairsSvg}${propsOverlay}${pathOverlay}${gateSvg}${cannonsSvg}${activeBalloonsSvg}${novaSvg}</svg><p class="early-map-caption">青蓝城墙(1/2层) · 深蓝工坊 · 青框 = 当前炮塔射程 · 黄圈 = 瞄准格 · 门 ♥ = 城门血量 · 箭头 = Nova 朝向。</p>`;
  }

  function scheduleText(m) {
    const town = m.town;
    const waves = (town.balloons || []).map((b) => {
      const eta = Number(b.spawnTick || 0) + Math.max(0, (b.path || []).length - 1);
      return `${b.id}(T${b.spawnTick}→门T${eta})`;
    }).join(" ");
    const drops = (town.ammoDrops || []).map((d) => `${d.cannon}@T${d.tick}`).join("、");
    return `${m.townPatrolNote || ""} 出怪到达：${waves} · 铁匠补弹：${drops} · 大门血量：${town.gate.hp}`;
  }

  function controls(m, d, running) {
    const off = Boolean(running);
    const f = d.fields;
    const isAlways = f.ruleMode === "always";
    const isSingle = f.connector === "none";
    return `<fieldset class="progressive-controls" aria-label="巡防条件与规则设置" ${off ? "disabled" : ""}>
      ${selectField("ruleMode", "每拍做法", f.ruleMode, MODE_OPTIONS, off, "")}
      ${selectField("leftCond", "条件 1", f.leftCond, COND_OPTIONS, off || isAlways, "请选择")}
      ${selectField("connector", "连接方式", f.connector, CONNECTOR_OPTIONS, off || isAlways, "请选择")}
      ${selectField("rightCond", "条件 2", f.rightCond, COND_OPTIONS, off || isAlways || isSingle, isSingle ? "（单条件不用选）" : "请选择")}
    </fieldset>`;
  }

  function renderGuardLoopChip(step, item, d, running, isCurrent) {
    const countOptions = Array.from({ length: 8 }, (_, idx) => {
      const n = idx + 1;
      return `<option value="${n}" ${item.count === n ? "selected" : ""}>${n} 拍</option>`;
    }).join("");

    return `<li data-program-step="${step.id}" class="program-chip town-guard-chip${item.id === d.selected ? " is-replacing" : ""}${isCurrent ? " is-current" : ""}" ${isCurrent ? 'aria-current="step"' : ""}>
      <div class="program-command-summary"><span>${step.index + 1}</span><strong>${esc(step.label)}</strong></div>
      <button class="program-replace" data-lesson-action="select" data-value="${item.id}" type="button" ${running ? "disabled" : ""}>替换</button>
      <button class="program-remove" data-lesson-action="remove" data-value="${item.id}" type="button" aria-label="移除第 ${step.index + 1} 条" ${running ? "disabled" : ""}>×</button>
      <div class="town-guard-controls">
        <label class="town-guard-count-field">
          <span>循环拍数</span>
          <select data-lesson-field="loopCount-${item.id}" aria-label="第 ${step.index + 1} 条巡防循环拍数" ${running ? "disabled" : ""}>
            <option value="">请选择拍数</option>
            ${countOptions}
          </select>
        </label>
        <pre class="town-guard-code">${esc(step.code)}</pre>
      </div>
    </li>`;
  }

  function builder(m, p, { running = false, playback = null, state = null, notice = "" } = {}) {
    ensureBrowserSetup();
    const L = root.CodeQuestTownV23Lesson14;
    const d = L.draft(p);
    const desc = L.program(m, d, true);
    const event = playback?.event || null;
    const town = activeTownSnapshot(m, playback, state);
    const actor = activeActor(m, playback, state);
    const cannon = L.findActiveCannon(town, actor);
    const tickNow = playback?.event?.state?.ticks ?? playback?.event?.tick ?? 0;

    const paletteCards = [
      ["move", "前进", "move()", false],
      ["left", "左转", "turn_left()", false],
      ["right", "右转", "turn_right()", false],
      ["wait", "等待", "wait()", false],
      ["if_fire", "单拍条件", "if 条件: fire() else: wait()", true],
      ["guard_loop", "巡防循环", "for _ in range(n): 按规则守城", true]
    ];

    const paletteFull = d.commands.length >= L.LIMIT && d.selected === null;
    const palette = paletteCards.map(([action, name, hint, isLogic]) => (
      `<button class="command-button${isLogic ? " is-logic" : ""}" data-lesson-action="add" data-value="${action}" type="button" ${running || paletteFull ? "disabled" : ""}><strong>${esc(name)}</strong><small>${esc(hint)}</small></button>`
    )).join("");

    const list = desc.steps.map((step, i) => {
      const cmd = d.commands[i];
      const isCurrent = event?.programStep === step.id;
      if (cmd?.action === "guard_loop") {
        return renderGuardLoopChip(step, cmd, d, running, isCurrent);
      }
      const multiline = step.code.includes("\n");
      return `<li data-program-step="${step.id}" class="program-chip${step.commandId === d.selected ? " is-replacing" : ""}${isCurrent ? " is-current" : ""}" ${isCurrent ? 'aria-current="step"' : ""}>
        <div class="program-command-summary"><span>${step.index + 1}</span><div><strong>${esc(step.label)}</strong>${multiline ? `<div style="font-family:monospace;font-size:.76rem;line-height:1.45;white-space:pre-wrap;color:#cde8ff;margin-top:2px;">${esc(step.code)}</div>` : `<small style="margin-left:6px;color:#8be5ff;">${esc(step.code)}</small>`}</div></div>
        <button class="program-replace" data-lesson-action="select" data-value="${step.commandId}" type="button" ${running ? "disabled" : ""}>替换</button>
        <button class="program-remove" data-lesson-action="remove" data-value="${step.commandId}" type="button" aria-label="移除第 ${step.index + 1} 条" ${running ? "disabled" : ""}>×</button>
      </li>`;
    }).join("");

    const cannonSummary = (town.cannons || []).map((c) => `${c.id}:${c.ammo}弹`).join(" · ");
    const nearestTag = cannon ? `当前炮塔 ${cannon.id}` : "炮塔 —";
    const gateText = town.gate ? `大门 ${town.gate.hp}/${town.gate.maxHp}` : "";
    const popText = `击破 ${Number(town.poppedCount || 0)}/${m.townRequiredPop}`;
    const posText = `(${actor.x},${actor.y}) 朝${DIR_LABELS[actor.dir] || actor.dir}`;
    const stats = `第 ${tickNow} 拍 · ${posText} · ${nearestTag}（${cannonSummary}） · ${gateText} · ${popText}`;
    const liveMsg = event ? `<p class="parameter-live-flow" role="status">${esc(event.message)}</p>` : "";
    const noticeMsg = notice ? `<p class="early-feedback" role="status">${esc(notice)}</p>` : "";

    return {
      palette,
      list,
      definition: "",
      hideFunctionTab: true,
      functionTabLabel: "守城规则",
      count: d.commands.length,
      replacing: d.selected !== null,
      undo: Boolean(d.undo || d.commands.length),
      feedback: `<span class="parameter-state" aria-live="polite">${esc(stats)}</span>${liveMsg}${noticeMsg}`
    };
  }

  function evidence(attempt) {
    if (!attempt) return "";
    const t = attempt.town || {};
    const moments = t.truthMoments || { A: 0, B: 0, C: 0 };
    const summaryText = `击破 ${t.poppedCount ?? 0}/${t.requiredPop ?? 0} · 大门血量 ${t.gateHp ?? 0}/${t.gateMaxHp ?? 2} · C1命中 ${t.c1Hits ?? 0} / C2命中 ${t.c2Hits ?? 0} · 时刻A(${moments.A}) / 时刻B(${moments.B}) / 时刻C(${moments.C})`;
    return `<details class="early-result early-evidence-disclosure">
      <summary><span>运行记录</span><strong>${attempt.success ? "核心证据成立" : "继续调整"}</strong></summary>
      <div class="early-evidence-body">
        <p>${esc(attempt.failure || "本轮双塔守城完成，城门毫发无损！")}</p>
        <p>${esc(summaryText)}</p>
        <ol class="early-trace">${(attempt.events || []).slice(-18).map((item) => `<li>${esc(item.stepLabel || "世界")}：${esc(item.message)}</li>`).join("")}</ol>
      </div>
    </details>`;
  }

  function render(m, p, { storage = "", running = false, playback = null, state = null } = {}) {
    ensureBrowserSetup();
    const L = root.CodeQuestTownV23Lesson14;
    const d = L.draft(p);
    const gate = root.CodeQuestEvidence.stateGate(p, L.revision);
    const latest = (p.attempts || []).at(-1);
    const attempt = latest?.challengeKey === m.early.key ? latest : null;
    const desc = L.program(m, d, true);

    return `<div class="early-heading"><h2>${esc(m.early.title)}</h2><span class="early-badge">${gate.mastered ? "已掌握" : "第 14 课 · v2.3 立体沙盘"}</span></div>
      <nav class="early-phases" aria-label="本课阶段">${[["guided", m.early.phaseLabels[0], gate.guided], ["challenge", m.early.phaseLabels[1], gate.transfer]].map(([phase, label, done], i) => `<button data-early-action="${phase}" aria-pressed="${p.phase === phase}" ${running || (phase === "challenge" && !gate.guided) ? "disabled" : ""}><span>${i + 1}</span>${esc(label)}${done ? " ✓" : ""}</button>`).join("")}</nav>
      <p class="early-goal">${esc(m.early.goal)}</p>
      <p class="foundation-rule">${esc(m.early.rule)}</p>
      <p class="early-note">${esc(scheduleText(m))}</p>
      ${controls(m, d, running)}
      <div class="parameter-support">
        ${p.phase === "guided" && gate.guided ? `<button class="early-primary" data-early-action="challenge" ${running ? "disabled" : ""}>下一步：${esc(m.early.phaseLabels[1])} →</button>` : p.phase === "challenge" ? `<div class="early-options"><button data-early-action="next" ${running ? "disabled" : ""}>${gate.mastered ? "换一张继续练（可选）" : "换一个等价版本"}</button></div>` : ""}
        <details class="early-help-details"><summary>需要帮助？</summary>
          <button data-early-action="hint" ${running || p.hintLevel >= 3 ? "disabled" : ""}>提示 ${Math.min(3, p.hintLevel + 1)}</button>
          ${p.hintLevel ? `<p class="early-hint">${esc(m.early.hints[p.hintLevel - 1])}</p>` : ""}
          ${p.assisted ? '<p class="early-feedback">已使用强提示（查看提示 3 或参考程序）。独立掌握请在迁移阶段“换一个等价版本”后不看强提示通过。</p>' : ""}
        </details>
        <details class="parameter-code"><summary>查看 Python</summary><pre>${(desc.source || "# 先用左侧卡片走到炮塔旁，再放入“巡防循环”并设好上方条件").split("\n").map((text, i) => `<span class="${playback?.event?.line === i + 1 ? "is-active" : ""}">${esc(text) || " "}</span>`).join("")}</pre>${desc.source.includes("?") ? '<p class="early-note">代码里的问号 ? 表示还有拍数或条件没选好，补齐即可运行。</p>' : ""}</details>
        <details class="parameter-overview"><summary>俯视图与出怪/铁匠补弹时刻表</summary>${map(m, state, playback)}</details>
        <small class="early-storage">${esc(storage || "自动保存")}</small>
      </div>
      ${evidence(attempt)}
      <details class="early-mastery"><summary>学习进度 · ${[gate.guided, gate.transfer].filter(Boolean).length}/2</summary><ul><li>${gate.guided ? "✓" : "○"} ${esc(m.early.phaseLabels[0])}</li><li>${gate.transfer ? "✓" : "○"} ${esc(m.early.phaseLabels[1])}</li></ul></details>`;
  }

  root.CodeQuestTownV23Lesson14UI = { render, builder, map };
})(typeof globalThis !== "undefined" ? globalThis : window);
