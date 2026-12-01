// 归属工单：15 · v2.3 第 8 课界面 UI（四色开业庆典总动员·三线状态条、调试引导、坐标轴俯视图与 aim 坐标选择器）
(function (root) {
  "use strict";

  const ZONE_FILLS = {
    farm: "#2f5d38",
    workshop: "#1c3663",
    fort: "#185d66",
    plaza: "#7a6139"
  };

  const ARROWS = { N: "↑", E: "→", S: "↓", W: "←" };
  const DIR_LABELS = { N: "北", E: "东", S: "南", W: "西" };

  function esc(value) {
    return String(value ?? "").replace(/[&<>"']/g, (ch) => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;"
    }[ch]));
  }

  function lesson() {
    return root.CodeQuestTownV23Lesson08 || null;
  }

  function evidenceApi() {
    return root.CodeQuestEvidence || null;
  }

  function same(a, b) {
    return Boolean(a && b && Number(a.x) === Number(b.x) && Number(a.y) === Number(b.y));
  }

  function installStylesAndGuards() {
    if (typeof document === "undefined") return;
    if (!document.getElementById("town-v23-lesson-08-style")) {
      const style = document.createElement("style");
      style.id = "town-v23-lesson-08-style";
      style.textContent = [
        ".town-aim-chip{flex-wrap:wrap;gap:6px 8px}",
        ".town-aim-controls{display:inline-flex;align-items:center;gap:6px;flex-wrap:wrap;padding:2px 6px;border-radius:8px;background:rgba(15,32,62,.72);border:1px solid rgba(114,209,255,.34)}",
        ".town-aim-field{display:inline-flex;align-items:center;gap:4px;font-size:12px;color:#d6f1ff}",
        ".town-aim-field select{min-width:54px;padding:2px 4px;border-radius:6px;border:1px solid rgba(139,229,255,.45);background:#0c1732;color:#f5fbff;font-size:12px}",
        ".town08-task-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px;margin:8px 0 10px}",
        ".town08-task-chip{padding:7px 8px;border-radius:10px;border:1px solid rgba(148,163,184,.36);background:rgba(15,23,42,.58);color:#d7e3f4;font-size:12px;line-height:1.35}",
        ".town08-task-chip.is-done{border-color:rgba(34,197,94,.82);background:rgba(20,83,45,.52);color:#dcfce7}",
        ".town08-task-chip strong{display:block;font-size:12px}",
        ".town08-task-chip small{display:block;margin-top:2px;font-size:11px;opacity:.92}",
        ".town08-debug-bar{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px;margin:6px 0 10px;padding:8px 10px;border-radius:10px;border:1px solid rgba(250,204,21,.45);background:rgba(66,32,6,.45);color:#fef3c7;font-size:12px}",
        ".town-lesson-08-map{display:block;width:100%;max-width:348px;height:auto;border-radius:10px;background:#0a1529}",
        ".town-lesson-08-legend{display:flex;flex-wrap:wrap;gap:6px 10px;margin:6px 0 0;font-size:11px;color:#cbe5ff;line-height:1.4}",
        "@media (max-width:640px){.town08-task-grid{grid-template-columns:1fr}}"
      ].join("");
      if (document.head) document.head.appendChild(style);
    }
    const listEl = document.getElementById("programList");
    if (listEl && !listEl.dataset.v23Lesson08Guard) {
      listEl.dataset.v23Lesson08Guard = "1";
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

  function resolveProgressSnapshot(m, live, attempt) {
    const gateId = m?.terrain?.gates?.[0]?.id || "G1";
    const goalPad = m?.townLessonMeta?.goalPad || m?.semanticConstraints?.goalPad || null;
    const collectedRaw = Array.isArray(live?.collectedKeys)
      ? live.collectedKeys
      : (live?.collected instanceof Set ? [...live.collected] : []);
    const collectedCount = live ? collectedRaw.length : Number(attempt?.collectedCount || 0);
    const required = Math.max(1, Number(m?.required || m?.targetPositions?.length || 2));

    const town = (live && live.town) || (m && m.town) || {};
    const balloons = Array.isArray(town.balloons) ? town.balloons : [];
    const b1 = balloons.find((b) => b.id === "B1") || balloons[0] || null;
    const balloonPopped = live
      ? Boolean(b1 && b1.status === "popped")
      : Boolean(attempt?.balloonPopped);

    const gates = live && live.gates && typeof live.gates === "object" ? live.gates : {};
    const gateOpen = live ? Boolean(gates[gateId]) : Boolean(attempt?.gateOpen);
    const uploaded = live ? Boolean(live.uploaded) : Boolean(attempt?.uploaded);
    const atGoal = live
      ? same(live, goalPad)
      : Boolean(attempt?.atGoal);
    const shopStocked = live ? Boolean(uploaded && gateOpen && atGoal) : Boolean(attempt?.shopStocked);

    return {
      collectedRaw,
      collectedCount,
      required,
      goodsCollected: live ? collectedCount >= required : Boolean(attempt?.goodsCollected),
      balloonPopped,
      gateId,
      gateOpen,
      uploaded,
      atGoal,
      shopStocked
    };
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
    const switches = (m && m.terrain && m.terrain.switches) || [];
    const gates = (m && m.terrain && m.terrain.gates) || [];
    const gateId = gates[0]?.id || "G1";
    const gateOpen = Boolean(live && live.gates && live.gates[gateId]);
    const collectedRaw = Array.isArray(live?.collectedKeys)
      ? live.collectedKeys
      : (live?.collected instanceof Set ? [...live.collected] : []);
    const collectedSet = new Set(collectedRaw.map((item) => (typeof item === "string" ? item : `${item.x},${item.y}`)));
    const uploaded = Boolean(live && live.uploaded);

    const cannons = Array.isArray(town.cannons) ? town.cannons : [];
    const cannon = cannons[0] || (m && m.town && m.town.cannons && m.town.cannons[0]) || null;
    const balloons = Array.isArray(town.balloons) ? town.balloons : (m && m.town && m.town.balloons) || [];
    const bridgeAt = meta.bridges?.[0]?.at || null;
    const farmPlots = Array.isArray(meta.farmPlots) ? meta.farmPlots : [];
    const breadSpots = Array.isArray(meta.breadSpots) ? meta.breadSpots : (m && m.targetPositions) || [];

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
      const key = `${x},${y}`;
      const zoneId = zones[key] || "plaza";
      const h = Number(heights[key] || 0);
      const isWater = tile === "~";
      const isBridge = bridgeAt && same(bridgeAt, p);
      const isStart = same(m && (m.startOverride || m.start), p);
      const isBread = tile === "B" || breadSpots.some((sp) => same(sp, p));
      const isWindmill = meta.windmillAt && same(meta.windmillAt, p);
      const farmPlot = farmPlots.find((fp) => same(fp.at, p));
      const isBakery = meta.bakeryAt && same(meta.bakeryAt, p);
      const isBlacksmith = meta.blacksmithAt && same(meta.blacksmithAt, p);
      const isWatchTower = meta.watchTowerAt && same(meta.watchTowerAt, p);
      const isCastle = meta.castleAt && same(meta.castleAt, p);
      const isCannon = cannon && same(cannon.at, p);
      const isSwitch = switches.some((sw) => same(sw.at, p));
      const isGate = gates.some((gt) => same(gt.at, p));
      const isShop = meta.shopAt && same(meta.shopAt, p);
      const isStall = meta.stallAt && same(meta.stallAt, p);
      const isGoal = same(meta.goalPad, p);

      let fill = ZONE_FILLS[zoneId] || "#2c4654";
      if (isWater) fill = "#0f4e7a";
      else if (isBridge) fill = "#8c6131";
      else if (tile === "#") fill = "#3d4656";
      else if (h > 0 && zoneId === "fort") fill = "#1f828a";
      else if (h > 0) fill = "#415d99";

      if (isShop) fill = uploaded ? "#c97a16" : "#6c4218";
      else if (isGoal) fill = uploaded ? "#15803d" : "#0b5e8f";
      else if (isGate) fill = gateOpen ? "#1b7a46" : "#8f1d28";
      else if (isSwitch) fill = gateOpen ? "#16a34a" : "#dc2626";

      let label = "";
      let labelColor = "#f7fbff";
      if (isBridge) { label = "桥"; labelColor = "#ffe7ba"; }
      else if (isWater) { label = "~"; labelColor = "#b5e6ff"; }
      else if (isCannon) { label = cannon.id || "C1"; labelColor = "#8df7ff"; }
      else if (isBlacksmith) { label = "铁"; labelColor = "#ffd28a"; }
      else if (isWatchTower) { label = "塔"; labelColor = "#b6e6ff"; }
      else if (isCastle) { label = "堡"; labelColor = "#cbe6ff"; }
      else if (isWindmill) { label = collectedSet.size >= 2 && same(live, meta.goalPad) ? "风*" : "风"; labelColor = "#d9f7ff"; }
      else if (farmPlot) {
        const bloomed = farmPlot.requireArrival
          ? (collectedSet.size >= farmPlot.unlockAt && same(live, meta.goalPad))
          : collectedSet.size >= farmPlot.unlockAt;
        label = bloomed ? "花" : "田";
        labelColor = bloomed ? "#bbf7d0" : "#b8ec9a";
      }
      else if (isBakery) { label = "烘"; labelColor = "#ffd8b8"; }
      else if (isShop) { label = "铺"; labelColor = uploaded ? "#fffbeb" : "#fde68a"; }
      else if (isStall) { label = "摊"; labelColor = "#fff1b8"; }
      else if (isSwitch) { label = "钮"; labelColor = "#ffffff"; }
      else if (isGate) { label = "门"; labelColor = "#ffffff"; }
      else if (isGoal) { label = uploaded ? "开" : "台"; labelColor = "#f8fafc"; }
      else if (isBread) {
        const got = collectedSet.has(key);
        label = got ? "✓" : "包";
        labelColor = got ? "#8affb5" : "#ffd666";
      } else if (isStart) {
        label = "起";
        labelColor = "#9fd8ff";
      }

      const stroke = h > 0 ? "#85ecff" : isBridge ? "#e6b472" : "rgba(255,255,255,0.18)";
      const strokeW = h > 0 ? 1.5 : 0.8;
      return (
        `<g>` +
        `<rect x="${leftPad + x * size + 1}" y="${topPad + y * size + 1}" width="${size - 2}" height="${size - 2}" rx="4" fill="${fill}" stroke="${stroke}" stroke-width="${strokeW}"/>` +
        (label ? `<text x="${cx(x)}" y="${cy(y) + 4}" text-anchor="middle" fill="${labelColor}" font-size="${label.length > 1 ? 9 : 11}" font-weight="700">${esc(label)}</text>` : "") +
        `</g>`
      );
    })).join("");

    const stairMarks = stairs.map((st) => {
      const mx = (cx(st.from.x) + cx(st.to.x)) / 2;
      const my = (cy(st.from.y) + cy(st.to.y)) / 2;
      return `<g><rect x="${mx - 6}" y="${my - 6}" width="12" height="12" rx="2" fill="#e9bd6b" stroke="#4d320d" stroke-width="1"/><text x="${mx}" y="${my + 3}" text-anchor="middle" fill="#2c1d07" font-size="8" font-weight="800">阶</text></g>`;
    }).join("");

    const rangeOverlay = cannon
      ? `<g clip-path="url(#town-v23-08-clip)">` +
        `<circle cx="${cx(cannon.at.x)}" cy="${cy(cannon.at.y)}" r="${Number(cannon.range || 10) * size * 0.72}" fill="none" stroke="#6ee7ff" stroke-width="1.1" stroke-dasharray="4 3" opacity="0.65"/>` +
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
        return `<g opacity="0.65"><circle cx="${bx}" cy="${by}" r="9" fill="none" stroke="#8affb5" stroke-width="1.3" stroke-dasharray="2 2"/><text x="${bx}" y="${by + 3}" text-anchor="middle" fill="#8affb5" font-size="8.5" font-weight="700">破</text></g>`;
      }
      return (
        `<g>` +
        `<circle cx="${bx}" cy="${by}" r="10.5" fill="#ff5b7f" stroke="#ffe1ea" stroke-width="1.5"/>` +
        `<text x="${bx}" y="${by + 3.5}" text-anchor="middle" fill="#ffffff" font-size="9" font-weight="700">${esc(b.id)}</text>` +
        `</g>`
      );
    }).join("");

    const novaPos = live || (m && (m.startOverride || m.start)) || { x: 0, y: 0 };
    const novaDir = (live && (live.directionName || live.dir)) || (m && m.startDir) || "E";
    const novaMark =
      `<g>` +
      `<circle cx="${cx(novaPos.x)}" cy="${cy(novaPos.y)}" r="9.5" fill="#101d45" stroke="#8be5ff" stroke-width="2"/>` +
      `<text x="${cx(novaPos.x)}" y="${cy(novaPos.y) + 4}" text-anchor="middle" fill="#ffffff" font-size="11" font-weight="700">${ARROWS[novaDir] || "→"}</text>` +
      `</g>`;

    const clipRect = `<defs><clipPath id="town-v23-08-clip"><rect x="${leftPad}" y="${topPad}" width="${width * size}" height="${height * size}"/></clipPath></defs>`;
    const variantLabel = meta.variantName ? `${meta.variantName}：` : "";
    const aria = `${variantLabel}9×8 四色庆典沙盘坐标系俯视图，横坐标 x 为 0..${width - 1}，纵坐标 y 为 0..${height - 1}`;

    return (
      `<svg class="early-map town-lesson-08-map" viewBox="0 0 ${totalW} ${totalH}" role="img" aria-label="${esc(aria)}">` +
      clipRect +
      originAxis +
      colTicks +
      rowTicks +
      cells +
      stairMarks +
      rangeOverlay +
      aimOverlay +
      balloonMarks +
      novaMark +
      `</svg>` +
      `<p class="town-lesson-08-legend">` +
      `<span><b>起</b> 起点(${esc(DIR_LABELS[m?.startDir] || "东")})</span>` +
      `<span><b>桥</b> 木桥</span>` +
      `<span><b>阶</b> 台阶</span>` +
      `<span><b>包</b> 面包(2份)</span>` +
      `<span><b>烘/风/铁</b> 烘炉/风车/铁匠</span>` +
      `<span><b>C1</b> 炮台</span>` +
      `<span><b>B1</b> 泡泡怪</span>` +
      `<span><b>钮/门/台/铺</b> 开关/店门/货台/商铺</span>` +
      `</p>`
    );
  }

  function buildAxisOptions(max, selected, label) {
    const opts = [["", `选${label}`], ...Array.from({ length: max }, (_, i) => [String(i), String(i)])];
    return opts.map(([val, text]) => (
      `<option value="${esc(val)}" ${String(selected) === val ? "selected" : ""}>${esc(text)}</option>`
    )).join("");
  }

  function renderTaskGrid(snapshot) {
    const chips = [
      {
        title: "1. 农庄+面包房备货",
        meta: `${Math.min(snapshot.collectedCount, snapshot.required)}/${snapshot.required} 份（木桥+台阶，顺序任选）`,
        done: snapshot.goodsCollected
      },
      {
        title: "2. 炮台 C1 坐标清障",
        meta: snapshot.balloonPopped ? "B1 已击破 ✓" : "站 C1 旁 aim(x, y) + fire()",
        done: snapshot.balloonPopped
      },
      {
        title: "3. 开门进商铺亮灯",
        meta: snapshot.shopStocked
          ? "商铺满架亮灯 ✓"
          : (snapshot.gateOpen ? "G1 已开，上 R 执行 upload()" : "踩 SW1 开门，进 R 上架"),
        done: snapshot.shopStocked
      }
    ];
    return `<div class="town08-task-grid" role="status" aria-label="三项庆典子任务独立进度条">${chips.map((c) => (
      `<div class="town08-task-chip${c.done ? " is-done" : ""}"><strong>${esc(c.title)}</strong><small>${esc(c.meta)}</small></div>`
    )).join("")}</div>`;
  }

  function renderDebugGuidance(m, running) {
    if (!m?.early?.repairing) return "";
    const observed = Boolean(m.debugObserved);
    return (
      `<div class="town08-debug-bar" role="region" aria-label="引导故障排查状态">` +
      `<span><strong>调试引导：</strong>${observed ? "1. 已运行故障方案留轨 ✓ · 2. 请补齐 2 份物资并修正 aim(x, y)" : "1. 请先运行一遍预设故障方案（再修全套）"}</span>` +
      `<button type="button" data-lesson-action="faulty" ${running ? "disabled" : ""}>重跑故障方案</button>` +
      `</div>`
    );
  }

  function builder(m, p, { running = false, playback = null, state = null, notice = "" } = {}) {
    installStylesAndGuards();
    const L = lesson();
    const d = L.draft(p, m);
    const desc = L.describeProgram(m, d, true);
    const event = playback && playback.event ? playback.event : null;
    const live = resolveLiveState(m, playback || state);
    const limit = Number((m && m.limit) || L.DEFAULT_LIMIT || 42);
    const width = m && m.grid && m.grid[0] ? m.grid[0].length : 9;
    const height = m && m.grid ? m.grid.length : 8;

    const palette = (m && Array.isArray(m.allowed) ? m.allowed : L.allowed).map((action) => {
      const disabled = running || (d.commands.length >= limit && d.selected === null);
      const isSpecial = ["collect", "switch", "upload", "aim", "fire"].includes(action);
      return (
        `<button class="command-button${isSpecial ? " is-logic" : ""}" data-lesson-action="add" data-value="${esc(action)}" ${disabled ? "disabled" : ""}>` +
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

    const snap = resolveProgressSnapshot(m, live, null);
    const debugStatus = m?.early?.repairing ? ` · 故障观察 ${m.debugObserved ? "✓" : "待跑"}` : "";
    const statsText = `备货 ${snap.collectedCount}/2 · 泡泡 ${snap.balloonPopped ? "破✓" : "未破"} · 商铺 ${snap.shopStocked ? "开张✓" : (snap.gateOpen ? "门开" : "未开")}${debugStatus}`;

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
    const status = attempt.success
      ? "三线证据全成立"
      : attempt.isFaulty && !attempt.success
        ? "已留故障观察轨迹"
        : "仍有子任务待补齐";
    const summaryLine = `备货：${attempt.goodsCollected ? "2/2 ✓" : `${attempt.collectedCount ?? 0}/2`} · 炮台击破 B1：${attempt.balloonPopped ? "是 ✓" : "否"} · 商铺开张：${attempt.shopStocked ? "是 ✓" : "否"} · 调试前置：${attempt.observed ? "已成立 ✓" : "待跑故障"}`;
    const traceItems = Array.isArray(attempt.events)
      ? attempt.events.slice(-14).map((item) => `<li>${esc(item.stepLabel || "世界")}: ${esc(item.message || "")}</li>`).join("")
      : "";
    return (
      `<details class="early-result early-evidence-disclosure">` +
      `<summary><span>运行记录</span><strong>${status}</strong></summary>` +
      `<div class="early-evidence-body">` +
      `<p>${esc(attempt.failure || "已收齐 2 份物资、击破静止泡泡怪 B1 并开闸上架点亮庆典商铺。")}</p>` +
      `<p>${esc(summaryLine)}</p>` +
      `<ol class="early-trace">${traceItems}</ol>` +
      `</div></details>`
    );
  }

  function render(m, p, { storage = "", running = false, playback = null, state = null } = {}) {
    installStylesAndGuards();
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
    const live = resolveLiveState(m, playback || state);
    const snapshot = resolveProgressSnapshot(m, live, attempt);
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
        ? `<div class="early-options"><button data-early-action="next" ${running ? "disabled" : ""}>${gate.mastered ? "再练一张（可选）" : "换一张庆典沙盘"}</button></div>`
        : "";

    const hintLevel = Number((p && p.hintLevel) || 0);
    const hintText = hintLevel && m.early.hints && m.early.hints[hintLevel - 1]
      ? `<p>${esc(m.early.hints[hintLevel - 1])}</p>`
      : "";

    const codeHtml = (desc.source || "# 还没有指令")
      .split("\n")
      .map((line, i) => `<span class="${activeLine === i + 1 ? "is-active" : ""}">${esc(line) || " "}</span>`)
      .join("");

    const badgeText = gate.mastered ? "已掌握" : `第 ${m.lessonNo || 8} 课 · ${m.early.badge || ""}`;

    return (
      `<div class="early-heading"><h2>${esc(m.early.title)}</h2><span class="early-badge">${esc(badgeText)}</span></div>` +
      `<nav class="early-phases">${phases}</nav>` +
      `<p class="early-goal">${esc(m.early.goal)}</p>` +
      `<p class="foundation-rule">${esc(m.early.rule)}</p>` +
      renderTaskGrid(snapshot) +
      renderDebugGuidance(m, running) +
      `<div class="parameter-support">${actionRow}` +
      `<details class="early-help-details"><summary>需要帮助？</summary>` +
      `<button data-early-action="hint" ${running || hintLevel >= 3 ? "disabled" : ""}>提示 ${Math.min(3, hintLevel + 1)}</button>` +
      hintText +
      (p && p.assisted ? "<p>用过强提示，请换张变体沙盘独立通关以掌握本课。</p>" : "") +
      `</details>` +
      `<details class="parameter-code"><summary>查看 Python</summary><pre>${codeHtml}</pre></details>` +
      `<details class="parameter-overview" open><summary>四色庆典坐标俯视图（x 列号 0..8 · y 行号 0..7）</summary>${map(m, playback || state)}</details>` +
      `<small class="early-storage">${esc(storage || "自动保存")}</small>` +
      `</div>` +
      evidence(m, attempt) +
      `<details class="early-mastery"><summary>学习进度 · ${[gate.guided, gate.transfer].filter(Boolean).length}/2</summary>` +
      `<ul><li>${gate.guided ? "✓" : "○"} ${esc(m.early.phaseLabels[0])}</li>` +
      `<li>${gate.transfer ? "✓" : "○"} ${esc(m.early.phaseLabels[1])}</li></ul></details>`
    );
  }

  root.CodeQuestTownV23Lesson08UI = { render, builder, map, evidence };
})(typeof globalThis !== "undefined" ? globalThis : window);
