// 归属工单：12 · v2.3 第 5 课界面 UI（海港铁匠靶场·四色坐标轴俯视图与 aim 坐标编辑器）
(function (root) {
  "use strict";

  const ZONE_FILLS = {
    workshop: "#1c3663",
    fort: "#185d66",
    plaza: "#7a6139",
    farm: "#2f5d38"
  };

  const ARROWS = { N: "↑", E: "→", S: "↓", W: "←" };

  function esc(value) {
    return String(value ?? "").replace(/[&<>"']/g, (ch) => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      "\"": "&quot;",
      "'": "&#39;"
    }[ch]));
  }

  function lesson() {
    return root.CodeQuestTownV23Lesson05 || null;
  }

  function evidenceApi() {
    return root.CodeQuestEvidence || null;
  }

  function same(a, b) {
    return Boolean(a && b && Number(a.x) === Number(b.x) && Number(a.y) === Number(b.y));
  }

  function installStylesAndGuards() {
    if (typeof document === "undefined") return;
    if (!document.getElementById("town-v23-lesson-05-style")) {
      const style = document.createElement("style");
      style.id = "town-v23-lesson-05-style";
      style.textContent = [
        ".town-aim-chip{flex-wrap:wrap;gap:6px 8px}",
        ".town-aim-controls{display:inline-flex;align-items:center;gap:6px;flex-wrap:wrap;padding:2px 6px;border-radius:8px;background:rgba(15,32,62,.72);border:1px solid rgba(114,209,255,.34)}",
        ".town-aim-field{display:inline-flex;align-items:center;gap:4px;font-size:12px;color:#d6f1ff}",
        ".town-aim-field select{min-width:54px;padding:2px 4px;border-radius:6px;border:1px solid rgba(139,229,255,.45);background:#0c1732;color:#f5fbff;font-size:12px}",
        ".town-lesson-05-map{display:block;width:100%;max-width:340px;height:auto;border-radius:10px;background:#0a1529}",
        ".town-lesson-05-legend{display:flex;flex-wrap:wrap;gap:6px 10px;margin:6px 0 0;font-size:11px;color:#cbe5ff;line-height:1.4}"
      ].join("");
      if (document.head) document.head.appendChild(style);
    }
    const listEl = document.getElementById("programList");
    if (listEl && !listEl.dataset.v23Lesson05Guard) {
      listEl.dataset.v23Lesson05Guard = "1";
      listEl.addEventListener("click", (event) => {
        const target = event.target;
        if (target && typeof target.closest === "function") {
          if (target.closest(".town-aim-controls") && !target.closest("[data-lesson-action]")) {
            event.stopPropagation();
          }
        }
      });
    }
  }

  function resolveLiveState(m, stateOrPlayback) {
    if (!stateOrPlayback) return null;
    if (stateOrPlayback.event && stateOrPlayback.event.state) return stateOrPlayback.event.state;
    if (stateOrPlayback.state) return stateOrPlayback.state;
    if (typeof stateOrPlayback.x === "number" && typeof stateOrPlayback.y === "number") return stateOrPlayback;
    return null;
  }

  function map(m, stateOrPlayback) {
    const live = resolveLiveState(m, stateOrPlayback);
    const grid = Array.isArray(m && m.grid) ? m.grid : [];
    const height = grid.length;
    const width = grid[0] ? grid[0].length : 0;
    const size = 28;
    const leftPad = 20;
    const topPad = 20;
    const rightPad = 6;
    const bottomPad = 6;
    const totalW = leftPad + width * size + rightPad;
    const totalH = topPad + height * size + bottomPad;

    const meta = (m && m.townLessonMeta) || {};
    const town = (live && live.town) || (m && m.town) || {};
    const zones = (m && m.town && m.town.zones) || {};
    const heights = (m && m.terrain && m.terrain.heights) || {};
    const stairs = Array.isArray(meta.stairs) ? meta.stairs : (m && m.terrain && m.terrain.stairs) || [];
    const supplies = (m && m.terrain && m.terrain.supplies) || [];
    const suppliesUsed = Array.isArray(live && live.suppliesUsed) ? live.suppliesUsed : [];
    const cannons = Array.isArray(town.cannons) ? town.cannons : [];
    const cannon = cannons[0] || (m && m.town && m.town.cannons && m.town.cannons[0]) || null;
    const balloons = Array.isArray(town.balloons) ? town.balloons : (m && m.town && m.town.balloons) || [];
    const bridgeAt = meta.bridge && meta.bridge.at ? meta.bridge.at : null;
    const farmPlots = Array.isArray(meta.farmPlots) ? meta.farmPlots : [];

    const cx = (x) => leftPad + x * size + size / 2;
    const cy = (y) => topPad + y * size + size / 2;

    const colTicks = Array.from({ length: width }, (_, x) => (
      `<text x="${cx(x)}" y="13" text-anchor="middle" fill="#bfe9ff" font-size="10" font-weight="600">${x}</text>`
    )).join("");
    const rowTicks = Array.from({ length: height }, (_, y) => (
      `<text x="10" y="${cy(y) + 3.5}" text-anchor="middle" fill="#bfe9ff" font-size="10" font-weight="600">${y}</text>`
    )).join("");
    const originAxis = `<text x="10" y="12" text-anchor="middle" fill="#7ecdf7" font-size="8">x/y</text>`;

    const cells = grid.flatMap((row, y) => [...row].map((tile, x) => {
      if (tile === "_" || tile === " ") return "";
      const p = { x, y };
      const zoneId = zones[`${x},${y}`] || "plaza";
      const h = Number(heights[`${x},${y}`] || 0);
      const isWater = tile === "~";
      const isBridge = bridgeAt && same(bridgeAt, p);
      const isBlacksmith = meta.blacksmithAt && same(meta.blacksmithAt, p);
      const isBakery = meta.bakeryAt && same(meta.bakeryAt, p);
      const isStall = meta.stallAt && same(meta.stallAt, p);
      const isWindmill = meta.windmillAt && same(meta.windmillAt, p);
      const isFarmPlot = farmPlots.some((fp) => same(fp, p));
      const supply = supplies.find((s) => same(s.at, p));
      const supplyCollected = supply && suppliesUsed.includes(supply.id);
      const isStairFrom = stairs.some((st) => same(st.from, p));
      const isStairTo = stairs.some((st) => same(st.to, p));
      const isCannon = cannon && same(cannon.at, p);

      let fill = ZONE_FILLS[zoneId] || "#2c4654";
      if (isWater) fill = "#0f4e7a";
      else if (isBridge) fill = "#7b5a34";
      else if (tile === "#") fill = "#3d4656";
      else if (h > 0 && zoneId === "fort") fill = "#1e7a82";

      let label = "";
      let labelColor = "#f7fbff";
      if (isBlacksmith) { label = "铁"; labelColor = "#ffd28a"; }
      else if (supply) { label = supplyCollected ? "弹✓" : "弹"; labelColor = supplyCollected ? "#8affb5" : "#ffe27a"; }
      else if (isBridge) { label = "桥"; labelColor = "#ffe7ba"; }
      else if (isCannon) { label = cannon.id || "C1"; labelColor = "#8df7ff"; }
      else if (isStairFrom || isStairTo) { label = "阶"; labelColor = "#bdf9d2"; }
      else if (isBakery) { label = "炉"; labelColor = "#ffd8b8"; }
      else if (isStall) { label = "摊"; labelColor = "#fff1b8"; }
      else if (isWindmill) { label = "风"; labelColor = "#d9f7ff"; }
      else if (isFarmPlot) { label = "田"; labelColor = "#b8ec9a"; }

      const stroke = h > 0 ? "#7ee8f0" : isBridge ? "#d9a96c" : "rgba(255,255,255,0.16)";
      const strokeW = h > 0 ? 1.5 : 0.8;
      return (
        `<g>` +
        `<rect x="${leftPad + x * size + 1}" y="${topPad + y * size + 1}" width="${size - 2}" height="${size - 2}" rx="4" fill="${fill}" stroke="${stroke}" stroke-width="${strokeW}"/>` +
        (label ? `<text x="${cx(x)}" y="${cy(y) + 4}" text-anchor="middle" fill="${labelColor}" font-size="${label.length > 1 ? 9 : 11}" font-weight="700">${esc(label)}</text>` : "") +
        `</g>`
      );
    })).join("");

    const stairArrows = stairs.map((st) => {
      const mx = (cx(st.from.x) + cx(st.to.x)) / 2;
      const my = (cy(st.from.y) + cy(st.to.y)) / 2;
      const dx = st.to.x - st.from.x;
      const dy = st.to.y - st.from.y;
      const glyph = dx > 0 ? "→" : dx < 0 ? "←" : dy > 0 ? "↓" : "↑";
      return `<text x="${mx}" y="${my + 3}" text-anchor="middle" fill="#a8ffcb" font-size="11" font-weight="700">${glyph}</text>`;
    }).join("");

    const rangeOverlay = cannon
      ? `<g clip-path="url(#town-v23-05-clip)">` +
        `<circle cx="${cx(cannon.at.x)}" cy="${cy(cannon.at.y)}" r="${Number(cannon.range || 10) * size * 0.72}" fill="none" stroke="#6ee7ff" stroke-width="1.2" stroke-dasharray="4 3" opacity="0.72"/>` +
        `</g>`
      : "";

    const aimOverlay = cannon && cannon.aim && Number.isFinite(cannon.aim.x) && Number.isFinite(cannon.aim.y)
      ? `<g>` +
        `<line x1="${cx(cannon.at.x)}" y1="${cy(cannon.at.y)}" x2="${cx(cannon.aim.x)}" y2="${cy(cannon.aim.y)}" stroke="#ffd166" stroke-width="1.6" stroke-dasharray="3 2"/>` +
        `<circle cx="${cx(cannon.aim.x)}" cy="${cy(cannon.aim.y)}" r="8" fill="none" stroke="#ffd166" stroke-width="1.8"/>` +
        `</g>`
      : "";

    const balloonMarks = balloons.map((b) => {
      const pos = b.at || (Array.isArray(b.path) && b.path[0]) || { x: 0, y: 0 };
      const popped = b.status === "popped";
      const bx = cx(pos.x);
      const by = cy(pos.y);
      if (popped) {
        return `<g opacity="0.55"><circle cx="${bx}" cy="${by}" r="9" fill="none" stroke="#8affb5" stroke-width="1.2" stroke-dasharray="2 2"/><text x="${bx}" y="${by + 3}" text-anchor="middle" fill="#8affb5" font-size="8" font-weight="700">破</text></g>`;
      }
      return (
        `<g>` +
        `<circle cx="${bx}" cy="${by}" r="10.5" fill="#ff5b7f" stroke="#ffe1ea" stroke-width="1.5"/>` +
        `<text x="${bx}" y="${by + 3.5}" text-anchor="middle" fill="#ffffff" font-size="9" font-weight="700">${esc(b.id)}</text>` +
        `</g>`
      );
    }).join("");

    const failureMarker = town.lastFailure && town.lastFailure.at
      ? `<text x="${cx(town.lastFailure.at.x)}" y="${cy(town.lastFailure.at.y) + 4}" text-anchor="middle" fill="#ff8f8f" font-size="11" font-weight="700">错</text>`
      : "";

    const novaPos = live || (m && (m.startOverride || m.start)) || { x: 0, y: 0 };
    const novaDir = (live && (live.directionName || live.dir)) || (m && m.startDir) || "E";
    const novaMark =
      `<g>` +
      `<circle cx="${cx(novaPos.x)}" cy="${cy(novaPos.y)}" r="9.5" fill="#101d45" stroke="#8be5ff" stroke-width="2"/>` +
      `<text x="${cx(novaPos.x)}" y="${cy(novaPos.y) + 4}" text-anchor="middle" fill="#ffffff" font-size="11" font-weight="700">${ARROWS[novaDir] || "→"}</text>` +
      `</g>`;

    const clipRect = `<defs><clipPath id="town-v23-05-clip"><rect x="${leftPad}" y="${topPad}" width="${width * size}" height="${height * size}"/></clipPath></defs>`;
    const variantLabel = meta.variantName ? `${meta.variantName}：` : "";
    const aria = `${variantLabel}9×8 海港四色坐标系俯视图，横坐标列号 x 为 0..${width - 1}，纵坐标行号 y 为 0..${height - 1}`;

    return (
      `<svg class="early-map town-lesson-05-map" viewBox="0 0 ${totalW} ${totalH}" role="img" aria-label="${esc(aria)}">` +
      clipRect +
      originAxis +
      colTicks +
      rowTicks +
      cells +
      stairArrows +
      rangeOverlay +
      aimOverlay +
      balloonMarks +
      failureMarker +
      novaMark +
      `</svg>` +
      `<p class="town-lesson-05-legend">` +
      `<span><b>铁</b> 铁匠铺</span>` +
      `<span><b>弹</b> 炮弹补给 S1</span>` +
      `<span><b>桥</b> 木桥</span>` +
      `<span><b>阶</b> 台阶上高台</span>` +
      `<span><b>C1</b> 炮台与射程圈</span>` +
      `<span><b>B1~B3</b> 静止泡泡怪</span>` +
      `</p>`
    );
  }

  function buildAxisOptions(max, selected, label) {
    const opts = [[ "", `选${label}` ], ...Array.from({ length: max }, (_, i) => [String(i), String(i)])];
    return opts.map(([val, text]) => (
      `<option value="${esc(val)}" ${String(selected) === val ? "selected" : ""}>${esc(text)}</option>`
    )).join("");
  }

  function builder(m, p, { running = false, playback = null, state = null, notice = "" } = {}) {
    installStylesAndGuards();
    const L = lesson();
    const d = L.draft(p, m);
    const desc = L.describeProgram(m, d, true);
    const event = playback && playback.event ? playback.event : null;
    const live = resolveLiveState(m, playback || state);
    const limit = Number((m && m.limit) || 22);
    const width = m && m.grid && m.grid[0] ? m.grid[0].length : 9;
    const height = m && m.grid ? m.grid.length : 8;

    const palette = (m && Array.isArray(m.allowed) ? m.allowed : L.allowed).map((action) => {
      const disabled = running || (d.commands.length >= limit && d.selected === null);
      const isTargetAction = ["supply", "aim", "fire"].includes(action);
      return (
        `<button class="command-button${isTargetAction ? " is-logic" : ""}" data-lesson-action="add" data-value="${esc(action)}" ${disabled ? "disabled" : ""}>` +
        `<strong>${esc(L.labels[action] || action)}</strong>` +
        `<small>${esc(L.cardSubtitles[action] || action)}</small>` +
        `</button>`
      );
    }).join("");

    const list = desc.steps.map((step, index) => {
      const isAim = step.action === "aim";
      const chipClasses = [
        "program-chip",
        isAim ? "town-aim-chip" : "",
        step.commandId === d.selected ? "is-replacing" : "",
        event && event.programStep === step.id ? "is-current" : ""
      ].filter(Boolean).join(" ");
      const aimControls = isAim
        ? `<span class="town-aim-controls">` +
          `<label class="town-aim-field"><span>x</span>` +
          `<select data-lesson-field="aim-x:${step.commandId}" aria-label="第 ${index + 1} 步横坐标 x" ${running ? "disabled" : ""}>` +
          buildAxisOptions(width, step.x, "x") +
          `</select></label>` +
          `<label class="town-aim-field"><span>y</span>` +
          `<select data-lesson-field="aim-y:${step.commandId}" aria-label="第 ${index + 1} 步纵坐标 y" ${running ? "disabled" : ""}>` +
          buildAxisOptions(height, step.y, "y") +
          `</select></label>` +
          `</span>`
        : "";
      return (
        `<li data-program-step="${esc(step.id)}" class="${chipClasses}">` +
        `<div class="program-command-summary"><span>${index + 1}</span><strong>${esc(step.code)}</strong></div>` +
        aimControls +
        `<button class="program-replace" data-lesson-action="select" data-value="${step.commandId}" ${running ? "disabled" : ""}>替换</button>` +
        `<button class="program-remove" data-lesson-action="remove" data-value="${step.commandId}" ${running ? "disabled" : ""}>×</button>` +
        `</li>`
      );
    }).join("");

    const balloons = (live && live.town && Array.isArray(live.town.balloons))
      ? live.town.balloons
      : (m && m.town && m.town.balloons) || [];
    const poppedCount = balloons.filter((b) => b.status === "popped").length;
    const supplyOk = Boolean(live && Array.isArray(live.suppliesUsed) && live.suppliesUsed.includes("S1"));
    const cannon = (live && live.town && Array.isArray(live.town.cannons) && live.town.cannons[0])
      || (m && m.town && m.town.cannons && m.town.cannons[0])
      || null;
    const ammoText = cannon ? ` · 炮弹 ${Number(cannon.ammo ?? 0)}` : "";
    const statsText = `铁匠领弹 ${supplyOk ? "✓" : "未领"} · 泡泡 ${poppedCount}/${balloons.length || 3}${ammoText}`;

    const feedbackParts = [
      `<span class="parameter-state">${esc(statsText)}</span>`,
      event && event.message ? `<p class="parameter-live-flow" role="status">${esc(event.message)}</p>` : "",
      notice ? `<p class="early-feedback" role="status">${esc(notice)}</p>` : ""
    ].filter(Boolean).join("");

    return {
      palette,
      list,
      definition: "",
      hideFunctionTab: true,
      functionTabLabel: "",
      count: d.commands.length,
      limit,
      replacing: d.selected !== null,
      undo: Boolean((Array.isArray(d.undo) && d.undo.length) || d.commands.length),
      feedback: feedbackParts
    };
  }

  function evidence(m, attempt) {
    void m;
    if (!attempt) return "";
    const status = attempt.success ? "核心证据成立" : "继续调整";
    const summaryLine = `铁匠领弹：${attempt.supplyCollected ? "是 ✓" : "否"} · 击破泡泡：${attempt.poppedCount ?? 0}/3 · 打空：${attempt.missCount ?? 0} 次`;
    const traceItems = Array.isArray(attempt.events)
      ? attempt.events.slice(-12).map((item) => `<li>${esc(item.stepLabel || "世界")}: ${esc(item.message || "")}</li>`).join("")
      : "";
    return (
      `<details class="early-result early-evidence-disclosure">` +
      `<summary><span>运行记录</span><strong>${status}</strong></summary>` +
      `<div class="early-evidence-body">` +
      `<p>${esc(attempt.failure || "已领弹、登台并按精确坐标击破全部 3 只泡泡怪。")}</p>` +
      `<p>${esc(summaryLine)}</p>` +
      `<ol class="early-trace">${traceItems}</ol>` +
      `</div></details>`
    );
  }

  function render(m, p, { storage = "", running = false, playback = null, state = null } = {}) {
    const L = lesson();
    const Ev = evidenceApi();
    const d = L.draft(p, m);
    const desc = L.describeProgram(m, d, true);
    const gate = Ev && typeof Ev.stateGate === "function"
      ? Ev.stateGate(p, L.revision)
      : { guided: Boolean(p && p.guidedComplete), transfer: Boolean(p && p.mastered), mastered: Boolean(p && p.mastered) };

    const attempts = p && Array.isArray(p.attempts) ? p.attempts : [];
    const latest = attempts.length ? attempts[attempts.length - 1] : null;
    const attempt = latest && latest.challengeKey === m.early.key ? latest : null;
    const activeLine = playback && playback.event && playback.event.line ? Number(playback.event.line) : -1;

    const phases = [
      ["guided", m.early.phaseLabels[0], gate.guided],
      ["challenge", m.early.phaseLabels[1], gate.transfer]
    ].map(([phase, label, done], i) => {
      const disabled = running || (phase === "challenge" && !gate.guided);
      const current = p && p.phase === phase;
      return (
        `<button data-early-action="${phase}" aria-pressed="${current}" ${disabled ? "disabled" : ""}>` +
        `<span>${i + 1}</span>${esc(label)}${done ? " ✓" : ""}` +
        `</button>`
      );
    }).join("");

    const actionRow = p && p.phase === "guided" && gate.guided
      ? `<button class="early-primary" data-early-action="challenge" ${running ? "disabled" : ""}>下一步：${esc(m.early.phaseLabels[1])} →</button>`
      : p && p.phase === "challenge"
        ? `<div class="early-options"><button data-early-action="next" ${running ? "disabled" : ""}>${gate.mastered ? "再练一张（可选）" : "换一张港湾变体"}</button></div>`
        : "";

    const hintLevel = Number((p && p.hintLevel) || 0);
    const hintText = hintLevel && m.early.hints && m.early.hints[hintLevel - 1]
      ? `<p>${esc(m.early.hints[hintLevel - 1])}</p>`
      : "";

    const codeHtml = (desc.source || "# 还没有指令")
      .split("\n")
      .map((line, i) => `<span class="${activeLine === i + 1 ? "is-active" : ""}">${esc(line) || " "}</span>`)
      .join("");

    const badgeText = gate.mastered ? "已掌握" : `第 ${m.lessonNo || 5} 课 · ${m.early.badge || ""}`;

    return (
      `<div class="early-heading"><h2>${esc(m.early.title)}</h2><span class="early-badge">${esc(badgeText)}</span></div>` +
      `<nav class="early-phases">${phases}</nav>` +
      `<p class="early-goal">${esc(m.early.goal)}</p>` +
      `<p class="foundation-rule">${esc(m.early.rule)}</p>` +
      `<div class="parameter-support">${actionRow}` +
      `<details class="early-help-details"><summary>需要帮助？</summary>` +
      `<button data-early-action="hint" ${running || hintLevel >= 3 ? "disabled" : ""}>提示 ${Math.min(3, hintLevel + 1)}</button>` +
      hintText +
      (p && p.assisted ? "<p>用过强提示，请换图独立验证。</p>" : "") +
      `</details>` +
      `<details class="parameter-code"><summary>查看 Python</summary><pre>${codeHtml}</pre></details>` +
      `<details class="parameter-overview" open><summary>四色海港坐标俯视图（x 列号 0..8 · y 行号 0..7）</summary>${map(m, playback || state)}</details>` +
      `<small class="early-storage">${esc(storage || "自动保存")}</small>` +
      `</div>` +
      evidence(m, attempt) +
      `<details class="early-mastery"><summary>学习进度 · ${[gate.guided, gate.transfer].filter(Boolean).length}/2</summary>` +
      `<ul><li>${gate.guided ? "✓" : "○"} ${esc(m.early.phaseLabels[0])}</li>` +
      `<li>${gate.transfer ? "✓" : "○"} ${esc(m.early.phaseLabels[1])}</li></ul></details>`
    );
  }

  root.CodeQuestTownV23Lesson05UI = { render, builder, map, evidence };
})(typeof globalThis !== "undefined" ? globalThis : window);
