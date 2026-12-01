// 归属工单：14 · v2.3 第 7 课（阶梯水渠网与风车农庄 · 课程界面 UI）
(function (root) {
  "use strict";

  const STYLE_ID = "town-v23-lesson-07-style";
  const CELL = 30;
  const ARROWS = { N: "↑", E: "→", S: "↓", W: "←" };
  const DIR_LABELS = { N: "北", E: "东", S: "南", W: "西" };

  const ZONE_FILLS = {
    workshop: { ground: "#24498a", stroke: "#5c8df0", label: "深蓝蓄水台" },
    plaza: { ground: "#8b7247", stroke: "#d4b072", label: "暖沙分水枢纽" },
    farm: { ground: "#2e6844", stroke: "#69b97e", label: "绿地农庄" },
    fort: { ground: "#1a647a", stroke: "#4bc1df", label: "青蓝哨角" }
  };

  const PLOT_MARKS = {
    empty: { text: "空", fill: "#6e4628", stroke: "#c49464" },
    seeded: { text: "苗", fill: "#287d4f", stroke: "#7ae84f" },
    ripe: { text: "熟", fill: "#a47a16", stroke: "#ffd24a" },
    harvested: { text: "收", fill: "#7d6020", stroke: "#d9b86c" },
    wasted: { text: "枯", fill: "#695e50", stroke: "#d88a68" }
  };

  const esc = (value) => String(value ?? "").replace(/[&<>"']/g, (c) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[c]);

  function L() {
    return root.CodeQuestTownV23Lesson07;
  }

  function sameCell(a, b) {
    return Boolean(a && b && Number(a.x) === Number(b.x) && Number(a.y) === Number(b.y));
  }

  function ensureBrowserSetup() {
    if (typeof document === "undefined" || !document.head) return;
    if (document.getElementById(STYLE_ID)) return;
    const style = document.createElement("style");
    style.id = STYLE_ID;
    style.textContent = `
      .town07-sluice-controls {
        display: grid;
        grid-template-columns: repeat(3, minmax(0, 1fr));
        gap: 8px;
        margin: 8px 0 10px;
        padding: 10px;
        border-radius: 10px;
        border: 1px solid rgba(125, 224, 255, 0.34);
        background: rgba(11, 27, 68, 0.68);
      }
      .town07-sluice-controls .progressive-field {
        display: grid;
        gap: 4px;
        min-width: 0;
      }
      .town07-sluice-controls .progressive-field span {
        font-size: 0.76rem;
        font-weight: 700;
        color: #9ce0ff;
      }
      .town07-sluice-controls select {
        width: 100%;
        min-height: 34px;
        padding: 4px 8px;
        border-radius: 7px;
        border: 1px solid rgba(125, 224, 255, 0.45);
        background: #0f2964;
        color: #ffffff;
        font: inherit;
        font-size: 0.78rem;
      }
      .town07-diag-card {
        display: grid;
        gap: 6px;
        margin: 8px 0 10px;
        padding: 10px 12px;
        border-radius: 10px;
        border: 1px solid rgba(125, 224, 255, 0.32);
        background: rgba(13, 30, 74, 0.62);
        font-size: 0.78rem;
        color: #e4f2ff;
      }
      .town07-diag-card.is-ok {
        border-color: rgba(74, 222, 128, 0.65);
        background: rgba(15, 62, 46, 0.48);
      }
      .town07-diag-card.is-warn {
        border-color: rgba(251, 146, 60, 0.72);
        background: rgba(94, 42, 18, 0.48);
      }
      .town07-diag-row {
        display: flex;
        flex-wrap: wrap;
        gap: 6px 12px;
        align-items: center;
      }
      .town07-pill {
        display: inline-flex;
        align-items: center;
        gap: 4px;
        padding: 2px 8px;
        border-radius: 999px;
        font-size: 0.74rem;
        font-weight: 700;
        background: rgba(255, 255, 255, 0.11);
      }
      .town07-pill.is-good {
        background: rgba(34, 197, 94, 0.25);
        color: #bbf7d0;
      }
      .town07-pill.is-bad {
        background: rgba(239, 68, 68, 0.26);
        color: #fecaca;
      }
      .town07-map-card {
        margin: 8px 0 10px;
        padding: 8px;
        border-radius: 10px;
        border: 1px solid rgba(148, 163, 184, 0.28);
        background: rgba(10, 22, 52, 0.66);
        overflow-x: auto;
      }
      .town07-map-legend {
        display: flex;
        flex-wrap: wrap;
        gap: 6px 10px;
        margin: 6px 0 0;
        font-size: 0.74rem;
        color: #cde3ff;
        line-height: 1.45;
      }
      .town07-zone-dot {
        width: 9px;
        height: 9px;
        border-radius: 3px;
        display: inline-block;
        margin-right: 4px;
      }
      @media (max-width: 680px) {
        .town07-sluice-controls {
          grid-template-columns: 1fr;
        }
      }
    `;
    document.head.appendChild(style);
  }

  function resolveLiveInfo(m, state, playback) {
    const live = playback?.event?.state || null;
    const town = live?.town || state?.town || m.town || { plots: [] };
    const plots = Array.isArray(town.plots) ? town.plots : [];
    const gateId = m.town?.requireWaterGate || "G_WATER";
    const gates = (live?.gates && typeof live.gates === "object")
      ? live.gates
      : ((state?.gates && typeof state.gates === "object") ? state.gates : { [gateId]: false });
    const waterOpen = Boolean(gates[gateId]);
    const dirs = ["N", "E", "S", "W"];
    const dir = live?.directionName
      || (Number.isInteger(live?.direction) ? dirs[((live.direction % 4) + 4) % 4] : null)
      || state?.dir
      || m.startDir
      || "E";
    const x = Number.isFinite(Number(live?.x))
      ? Number(live.x)
      : (Number.isFinite(Number(state?.x)) ? Number(state.x) : Number(m.startOverride?.x || 0));
    const y = Number.isFinite(Number(live?.y))
      ? Number(live.y)
      : (Number.isFinite(Number(state?.y)) ? Number(state.y) : Number(m.startOverride?.y || 0));
    return {
      town,
      plots,
      gateId,
      gates,
      waterOpen,
      actor: { x, y, dir }
    };
  }

  function map(m, state = null, playback = null) {
    const grid = Array.isArray(m?.grid) ? m.grid : [];
    const rows = grid.length;
    const cols = rows ? grid[0].length : 0;
    if (!rows || !cols) return "";

    const info = resolveLiveInfo(m, state, playback);
    const meta = m.townLessonMeta || {};
    const sim = meta.canalSim || { canals: [], oneWays: [], irrigatedPlots: [], dryPlots: [] };
    const heights = m.terrain?.heights || {};
    const zones = m.town?.zones || {};
    const intakeAt = meta.canalNetwork?.intakeAt || null;

    const plotByCell = new Map(info.plots.map((pl) => [`${pl.at.x},${pl.at.y}`, pl]));
    const irrigatedSet = new Set(sim.irrigatedPlots || []);
    const switchAt = new Map((m.terrain?.switches || []).map((sw) => [`${sw.at.x},${sw.at.y}`, sw]));
    const gateAt = new Map((m.terrain?.gates || []).map((g) => [`${g.at.x},${g.at.y}`, g]));
    const canalByCell = new Map((sim.canals || []).map((c) => [`${c.at.x},${c.at.y}`, c]));
    const bridgeSet = new Set((meta.bridges || []).map((b) => `${b.at.x},${b.at.y}`));
    const windmillSet = new Set((meta.windmills || []).map((w) => `${w.at.x},${w.at.y}`));
    const decorByCell = new Map((meta.decor || []).map((d) => [`${d.at.x},${d.at.y}`, d.kind]));
    const allSeeded = info.plots.length > 0 && info.plots.every((pl) => pl.state === "seeded");

    const cells = grid.flatMap((row, y) => [...row].map((tile, x) => {
      if (tile === "_" || tile === " ") return "";
      const key = `${x},${y}`;
      const rx = x * CELL + 1;
      const ry = y * CELL + 1;
      const cx = x * CELL + CELL / 2;
      const cy = y * CELL + CELL / 2;
      const elev = Number(heights[key] || 0);
      const isIntake = intakeAt && sameCell({ x, y }, intakeAt);

      if (tile === "~") {
        return `<g><rect x="${rx}" y="${ry}" width="${CELL - 2}" height="${CELL - 2}" rx="4" fill="#1e75bd" stroke="#7dd3fc" stroke-width="1"/><path d="M${rx + 5} ${cy - 2} Q${cx} ${cy - 5} ${rx + CELL - 7} ${cy - 2}" fill="none" stroke="#bae6fd" stroke-width="1.2"/>${isIntake ? `<text x="${cx}" y="${cy + 7}" text-anchor="middle" fill="#fffbeb" font-size="9" font-weight="800">源</text>` : ""}</g>`;
      }

      const zone = zones[key] || "farm";
      const zoneSpec = ZONE_FILLS[zone] || ZONE_FILLS.farm;
      const plot = plotByCell.get(key);
      const sw = switchAt.get(key);
      const gate = gateAt.get(key);
      const canal = canalByCell.get(key);
      const isBridge = bridgeSet.has(key);
      const isWindmill = windmillSet.has(key);
      const decorKind = decorByCell.get(key);
      const isStart = sameCell({ x, y }, m.startOverride);

      let fill = zoneSpec.ground;
      let stroke = elev > 0 ? "#ffd870" : zoneSpec.stroke;
      let strokeWidth = elev > 0 ? "1.6" : "0.9";
      let text = "";
      let sub = "";
      let textColor = "#f8fafc";

      if (canal) {
        const flowing = Boolean(info.waterOpen && canal.reached);
        fill = flowing ? "#1584d8" : "#6b5f52";
        stroke = flowing ? "#8be9ff" : "#a89c8e";
        strokeWidth = "1.4";
        text = canal.flowDir ? `渠${ARROWS[canal.flowDir] || ""}` : "渠?";
        textColor = "#ffffff";
      } else if (isBridge) {
        fill = "#b8793c";
        stroke = "#f5cb86";
        strokeWidth = "1.6";
        text = "桥";
        textColor = "#fff9ec";
      } else if (plot) {
        const mark = PLOT_MARKS[plot.state] || PLOT_MARKS.empty;
        fill = mark.fill;
        stroke = elev > 0 ? "#ffe38a" : (irrigatedSet.has(plot.id) ? "#7ef0b5" : mark.stroke);
        strokeWidth = "1.7";
        text = `${mark.text}`;
        sub = `${plot.id}${irrigatedSet.has(plot.id) ? "润" : "旱"}`;
      } else if (sw) {
        fill = info.waterOpen ? "#1e8b58" : "#c7444b";
        stroke = info.waterOpen ? "#8af7b9" : "#ffa8ad";
        strokeWidth = "1.7";
        text = "闸";
        sub = info.waterOpen ? "开" : "关";
      } else if (gate) {
        const open = Boolean(info.gates[gate.id]);
        fill = open ? "#1b6d50" : "#7d4036";
        stroke = open ? "#7ef0b5" : "#f09986";
        strokeWidth = "1.4";
        text = "门";
      } else if (isWindmill) {
        fill = "#8c5b32";
        stroke = allSeeded ? "#ffd24a" : "#e3ae6d";
        strokeWidth = "1.6";
        text = "风车";
        sub = allSeeded ? "快*" : "慢";
      } else if (decorKind === "house-blue" || decorKind === "house") {
        fill = decorKind === "house-blue" ? "#2e5da8" : "#80553c";
        text = "屋";
      } else if (decorKind === "castle") {
        fill = "#24778e";
        text = "堡";
      } else if (decorKind === "cannon") {
        fill = "#266f85";
        text = "炮";
      } else if (decorKind === "target") {
        fill = "#2a697c";
        text = "靶";
      } else if (decorKind === "pines") {
        fill = "#235436";
        text = "林";
        textColor = "#b9ecc5";
      } else if (decorKind === "crates" || tile === "#") {
        fill = "#565e6b";
        text = "箱";
        textColor = "#d7dfe8";
      } else if (isStart) {
        text = "起";
        textColor = "#bae6fd";
      } else if (elev > 0) {
        text = `H${elev}`;
        textColor = "#ffe7a3";
      }

      const mainY = sub ? ry + 12 : ry + 18;
      const subSvg = sub
        ? `<text x="${cx}" y="${ry + 23.5}" text-anchor="middle" fill="#e9f4ff" font-size="7.2" font-weight="700">${esc(sub)}</text>`
        : "";
      return `<g><rect x="${rx}" y="${ry}" width="${CELL - 2}" height="${CELL - 2}" rx="4" fill="${fill}" stroke="${stroke}" stroke-width="${strokeWidth}"/>${text ? `<text x="${cx}" y="${mainY}" text-anchor="middle" fill="${textColor}" font-size="${text.length > 1 ? 8.5 : 10}" font-weight="800">${esc(text)}</text>` : ""}${subSvg}</g>`;
    })).join("");

    const stairMarks = (m.terrain?.stairs || []).map((stair) => {
      const mx = ((stair.from.x + stair.to.x) / 2 + 0.5) * CELL;
      const my = ((stair.from.y + stair.to.y) / 2 + 0.5) * CELL;
      const horiz = stair.from.y === stair.to.y;
      return `<g aria-label="台阶"><rect x="${mx - (horiz ? 6 : 9)}" y="${my - (horiz ? 9 : 6)}" width="${horiz ? 12 : 18}" height="${horiz ? 18 : 12}" rx="3" fill="#2c3a5e" stroke="#ffd870" stroke-width="1"/><text x="${mx}" y="${my + 3}" text-anchor="middle" fill="#ffe799" font-size="8" font-weight="800">阶</text></g>`;
    }).join("");

    const oneWayMarks = (sim.oneWays || []).map((edge) => {
      const mx = ((edge.from.x + edge.to.x) / 2 + 0.5) * CELL;
      const my = ((edge.from.y + edge.to.y) / 2 + 0.5) * CELL;
      const dx = edge.to.x - edge.from.x;
      const dy = edge.to.y - edge.from.y;
      const arrow = dx > 0 ? "→" : (dx < 0 ? "←" : (dy > 0 ? "↓" : "↑"));
      return `<g aria-label="单向通道"><circle cx="${mx}" cy="${my}" r="6.5" fill="#0f2554" stroke="#7ae5ff" stroke-width="1.2"/><text x="${mx}" y="${my + 3.5}" text-anchor="middle" fill="#fff2a8" font-size="9.5" font-weight="900">${arrow}</text></g>`;
    }).join("");

    const nx = info.actor.x * CELL + CELL / 2;
    const ny = info.actor.y * CELL + CELL / 2;
    const novaArrow = ARROWS[info.actor.dir] || "→";
    const width = cols * CELL;
    const height = rows * CELL;
    const startLabel = DIR_LABELS[m.startDir] || m.startDir;
    const waterLabel = info.waterOpen ? "已开·通水" : "未开·干涸";

    return `<svg class="early-map parameter-map" viewBox="0 0 ${width} ${height}" role="img" aria-label="${esc(m.early?.title || "阶梯水渠网")}四色俯视图：水闸${waterLabel}，共 ${info.plots.length} 块田，起点朝${startLabel}；包含源、闸、阶、桥、渠箭头、田、风车与 Nova。">${cells}${stairMarks}${oneWayMarks}<circle cx="${nx}" cy="${ny}" r="10.5" fill="#111d45" stroke="#8be5ff" stroke-width="2"/><text x="${nx}" y="${ny + 4}" text-anchor="middle" fill="#ffffff" font-size="12" font-weight="800">${novaArrow}</text></svg><p class="town07-map-legend"><span><span class="town07-zone-dot" style="background:${ZONE_FILLS.workshop.ground}"></span>深蓝水闸台</span><span><span class="town07-zone-dot" style="background:${ZONE_FILLS.plaza.ground}"></span>暖沙枢纽</span><span><span class="town07-zone-dot" style="background:${ZONE_FILLS.farm.ground}"></span>绿地农庄</span><span><span class="town07-zone-dot" style="background:${ZONE_FILLS.fort.ground}"></span>青蓝哨角</span> · <span>源=进水口 · 闸=SW_WATER · 阶=台阶 · 桥=木桥 · 渠=水渠流向 · 田=F1~F${info.plots.length}(空/苗/枯) · 风车=${allSeeded ? "加速" : "待播"} · Nova(${novaArrow})</span></p>`;
  }

  function renderSluiceControls(m, d, running) {
    const net = m.townLessonMeta?.canalNetwork;
    const sluices = net?.sluices || {};
    const keys = L().SLUICE_KEYS || ["sluiceA", "sluiceB", "sluiceC"];
    const selects = keys.map((key) => {
      const spec = sluices[key];
      if (!spec) return "";
      const val = d.fields?.[key] || "";
      const opts = [["", "请选择流向"], ...spec.options.map((o) => [o.value, o.label])];
      return `<label class="progressive-field"><span>${esc(spec.label)}</span><select data-lesson-field="${esc(key)}" aria-label="${esc(spec.label)}" ${running ? "disabled" : ""}>${opts.map(([v, text]) => `<option value="${esc(v)}" ${val === v ? "selected" : ""}>${esc(text)}</option>`).join("")}</select></label>`;
    }).join("");
    return `<fieldset class="progressive-controls town07-sluice-controls" aria-label="分水闸流向规则配置" ${running ? "disabled" : ""}>${selects}</fieldset>`;
  }

  function renderDiagCard(m, d, info) {
    const mod = L();
    const sim = mod.evaluateCanalNetwork(m, d.fields);
    const totalPlots = (m.town?.plots || []).length;
    const gatePill = info.waterOpen
      ? `<span class="town07-pill is-good">总水闸：已开·通水</span>`
      : `<span class="town07-pill">总水闸：未开（需踩 SW_WATER）</span>`;

    let flowPill = `<span class="town07-pill">水网流向：待设齐 3 处分水闸</span>`;
    let cardClass = "town07-diag-card";
    if (sim.configured) {
      if (sim.hasCycle) {
        flowPill = `<span class="town07-pill is-bad">水网诊断：存在闭合回路（会打转）</span>`;
        cardClass += " is-warn";
      } else if (sim.dryPlots.length > 0) {
        flowPill = `<span class="town07-pill is-bad">水网诊断：有干涸漏田（${esc(sim.dryPlots.join("、"))}）</span>`;
        cardClass += " is-warn";
      } else {
        flowPill = `<span class="town07-pill is-good">水网诊断：无回路 · 全田润透 ✓</span>`;
        cardClass += " is-ok";
      }
    }

    const irrigatedText = sim.irrigatedPlots.length
      ? `水路可达：${sim.irrigatedPlots.join("、")}`
      : "水路可达：无";
    const dryText = sim.dryPlots.length
      ? `仍干涸：${sim.dryPlots.join("、")}`
      : `全部 ${totalPlots} 块田均有水可达`;

    return `<div class="${cardClass}" role="status" aria-label="水网流向诊断卡">
      <div class="town07-diag-row">${gatePill}${flowPill}</div>
      <div class="town07-diag-row"><span>${esc(irrigatedText)}</span> · <span>${esc(dryText)}</span> · <span>单向边：${sim.oneWays.length} 段</span></div>
    </div>`;
  }

  function builder(m, p, { running = false, playback = null, state = null, notice = "" } = {}) {
    ensureBrowserSetup();
    const mod = L();
    const d = mod.draft(p);
    const limit = Number.isInteger(m?.limit) && m.limit > 0 ? m.limit : mod.DEFAULT_LIMIT;
    const event = playback?.event || null;
    const info = resolveLiveInfo(m, state, playback);
    const sim = mod.evaluateCanalNetwork(m, d.fields);

    const palette = mod.ALLOWED_COMMANDS.map((action) => {
      const def = mod.ACTIONS[action];
      const isLogic = action === "switch" || action === "plant";
      const disabled = running || (d.commands.length >= limit && d.selected === null);
      return `<button class="command-button${isLogic ? " is-logic" : ""}" data-lesson-action="add" data-value="${esc(action)}" type="button" ${disabled ? "disabled" : ""}><strong>${esc(def.label)}</strong><small>${esc(def.code)}</small></button>`;
    }).join("");

    const list = d.commands.map((item, index) => {
      const def = mod.ACTIONS[item.action] || { label: item.action, code: `${item.action}()` };
      const isSelected = item.id === d.selected;
      const stepId = `command-${item.id}`;
      const isCurrent = event?.programStep === stepId;
      const label = `${def.label} · ${def.code}`;
      return `<li data-program-step="${stepId}" class="program-chip${isSelected ? " is-replacing" : ""}${isCurrent ? " is-current" : ""}" ${isCurrent ? 'aria-current="step"' : ""}>
        <div class="program-command-summary"><span>${index + 1}</span><strong>${esc(label)}</strong></div>
        <button class="program-replace" data-lesson-action="select" data-value="${item.id}" type="button" aria-label="替换第 ${index + 1} 条 ${esc(label)}" ${running ? "disabled" : ""}>替换</button>
        <button class="program-remove" data-lesson-action="remove" data-value="${item.id}" type="button" aria-label="移除第 ${index + 1} 条 ${esc(label)}" ${running ? "disabled" : ""}>×</button>
      </li>`;
    }).join("");

    const seeded = info.plots.filter((pl) => pl.state === "seeded").length;
    const flowNote = !sim.configured
      ? "待配齐 3 处分水闸"
      : (sim.hasCycle ? "水网存在回路!" : (sim.dryPlots.length ? `干涸漏田 ${sim.dryPlots.join("/")}` : "水网无回路全湿 ✓"));
    const stats = `水闸：${info.waterOpen ? "已开" : "未开"} · ${flowNote} · 已播种 ${seeded}/${info.plots.length} · 朝${DIR_LABELS[info.actor.dir] || "东"}`;

    return {
      palette,
      list,
      definition: "",
      hideFunctionTab: true,
      functionTabLabel: "",
      count: d.commands.length,
      replacing: d.selected !== null,
      undo: Boolean(d.undo || d.commands.length),
      feedback: `<span class="parameter-state">${esc(stats)}</span>${event ? `<p class="parameter-live-flow" role="status">${esc(event.message)}</p>` : ""}${notice ? `<p class="early-feedback" role="status">${esc(notice)}</p>` : ""}`
    };
  }

  function renderEvidence(attempt) {
    if (!attempt) return "";
    const ev = attempt.canalEvidence || {};
    const cycleText = ev.hasCycle ? "有回路" : "无回路";
    const dryText = (ev.dryPlots || []).length ? `干涸：${ev.dryPlots.join("、")}` : "全田润透";
    const summaryText = `水闸 ${ev.waterGateOpen ? "已开" : "未开"} · 水网 ${cycleText} · ${dryText} · 已播种 ${ev.seededCount ?? 0}/${ev.plotCount ?? 0}`;
    const traceItems = (attempt.events || []).slice(-14).map((item) => (
      `<li>${esc(item.stepLabel || "执行")}：${esc(item.message)}</li>`
    )).join("");
    return `<details class="early-result early-evidence-disclosure"><summary><span>运行记录</span><strong>${attempt.success ? "核心证据成立" : "继续调整"}</strong></summary><div class="early-evidence-body"><p>${esc(attempt.failure || "分水闸无回路全湿润，总水闸开启且农田全部播种完成，风车加速旋转！")}</p><p>${esc(summaryText)}</p><ol class="early-trace">${traceItems}</ol></div></details>`;
  }

  function render(m, p, { storage = "", running = false, playback = null, state = null } = {}) {
    ensureBrowserSetup();
    const mod = L();
    const d = mod.draft(p);
    const gate = root.CodeQuestEvidence.stateGate(p, mod.revision);
    const latest = (p.attempts || []).at(-1);
    const attempt = latest?.challengeKey === m.early.key ? latest : null;
    const desc = mod.program(m, d, true);
    const info = resolveLiveInfo(m, state, playback);
    const doneCount = [gate.guided, gate.transfer].filter(Boolean).length;

    const phaseNav = [
      ["guided", m.early.phaseLabels[0], gate.guided],
      ["challenge", m.early.phaseLabels[1], gate.transfer]
    ].map(([phase, label, done], i) => (
      `<button type="button" data-early-action="${phase}" aria-pressed="${p.phase === phase}" ${running || (phase === "challenge" && !gate.guided) ? "disabled" : ""}><span>${i + 1}</span>${esc(label)}${done ? " ✓" : ""}</button>`
    )).join("");

    const actionCta = p.phase === "guided" && gate.guided
      ? `<button type="button" class="early-primary" data-early-action="challenge" ${running ? "disabled" : ""}>下一步：${esc(m.early.phaseLabels[1])} →</button>`
      : p.phase === "challenge"
        ? `<div class="early-options"><button type="button" data-early-action="next" ${running ? "disabled" : ""}>${gate.mastered ? "再练一张（可选）" : "换一个等价版本"}</button></div>`
        : "";

    const codeLines = (desc.source || "# 还没有指令").split("\n").map((line, i) => (
      `<span class="${playback?.event?.line === i + 1 ? "is-active" : ""}">${esc(line) || " "}</span>`
    )).join("");

    const feedbackMsg = mod.feedback(m, p, attempt);
    const resultTone = !attempt ? "is-idle" : (attempt.success ? "is-pass" : "is-fail");

    return `<div class="early-heading"><h2>${esc(m.early.title)}</h2><span class="early-badge">${gate.mastered ? "已掌握" : "第 7 课 · 单向规则"}</span></div>
      <nav class="early-phases" aria-label="本课学习阶段">${phaseNav}</nav>
      <p class="early-goal">${esc(m.early.goal)}</p>
      <p class="foundation-rule">${esc(m.early.rule)}</p>
      ${renderSluiceControls(m, d, running)}
      ${renderDiagCard(m, d, info)}
      <div class="town07-map-card">${map(m, state, playback)}</div>
      <div class="early-result ${resultTone}">${esc(feedbackMsg)}</div>
      <div class="parameter-support">
        ${actionCta}
        <details class="early-help-details">
          <summary>需要帮助？</summary>
          <p>先用上方 3 个分水闸确定每段水渠方向（无回路且润透所有田），再踩开关 <code>activate_switch()</code> 开总闸，最后顺水渠单向箭头播完所有田。</p>
          <button type="button" data-early-action="hint" ${running || p.hintLevel >= 3 ? "disabled" : ""}>提示 ${Math.min(3, p.hintLevel + 1)}</button>
          ${p.hintLevel ? `<p>${esc(m.early.hints[p.hintLevel - 1])}</p>` : ""}
          ${p.assisted ? "<p>当前图使用过强提示，请换一张独立完成以解锁掌握。</p>" : ""}
        </details>
        <details class="parameter-code">
          <summary>查看 Python</summary>
          <pre>${codeLines}</pre>
        </details>
        <small class="early-storage">${esc(storage || "自动保存")}</small>
      </div>
      ${renderEvidence(attempt)}
      <details class="early-mastery">
        <summary>学习进度 · ${doneCount}/2</summary>
        <ul>
          <li>${gate.guided ? "✓" : "○"} ${esc(m.early.phaseLabels[0])}</li>
          <li>${gate.transfer ? "✓" : "○"} ${esc(m.early.phaseLabels[1])}</li>
        </ul>
      </details>`;
  }

  root.CodeQuestTownV23Lesson07UI = { render, builder, map };
})(typeof globalThis !== "undefined" ? globalThis : window);
