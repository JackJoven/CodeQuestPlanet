// 归属工单：11 · 阶段 3（集市经济）（第 22 课 · 列表追加与长度 · 新住户搬来 · 课程界面 UI）
// PRD 第 5 节对应行：| 22 | 追加 / 长度 | 新住户搬来，订单清单要先追加再遍历 | — | `append` 发生在遍历前，遍历次数 = 新长度 | 用旧长度漏送新住户 |
(function (root) {
  "use strict";

  const ARROWS = { N: "↑", E: "→", S: "↓", W: "←" };
  const DIR_LABELS = { N: "北", E: "东", S: "南", W: "西" };
  const LANDMARK_BADGES = {
    bakery: { fill: "#7a4d2f", stroke: "#ffd29b", text: "坊" },
    windmill: { fill: "#466e4c", stroke: "#d5f5b0", text: "风" },
    house: { fill: "#6e4e35", stroke: "#f0b67d", text: "屋" },
    "house-blue": { fill: "#385b7c", stroke: "#9ed7ff", text: "宅" },
    stall: { fill: "#7d4928", stroke: "#ffd267", text: "摊" },
    crates: { fill: "#593f2a", stroke: "#c7955c", text: "箱" },
    pines: { fill: "#1f5438", stroke: "#7cd196", text: "林" }
  };

  let stylesInstalled = false;

  const esc = (value) => String(value ?? "").replace(/[&<>"']/g, (ch) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[ch]);

  function ensureControlsSupport() {
    if (typeof document === "undefined") return;
    if (!stylesInstalled && document.head && !document.getElementById("town-lesson-22-style")) {
      const style = document.createElement("style");
      style.id = "town-lesson-22-style";
      style.textContent = `
        .student-page .program-chip.town-loop-chip {
          flex-wrap: wrap;
          align-items: center;
          gap: 6px;
        }
        .student-page .town-loop-controls {
          width: 100%;
          display: flex;
          flex-direction: column;
          gap: 6px;
          padding: 6px 8px;
          border-radius: 8px;
          border: 1px solid rgba(114, 214, 255, 0.34);
          background: rgba(11, 24, 58, 0.72);
        }
        .town-l22-orders-bar {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          gap: 6px;
          margin: 8px 0;
          padding: 8px 10px;
          border-radius: 10px;
          background: rgba(15, 29, 64, 0.68);
          border: 1px solid rgba(139, 229, 255, 0.25);
          font-size: 0.82rem;
        }
        .town-l22-pill {
          display: inline-flex;
          align-items: center;
          gap: 4px;
          padding: 2px 8px;
          border-radius: 999px;
          background: rgba(56, 91, 124, 0.75);
          border: 1px solid rgba(158, 215, 255, 0.45);
          color: #eef8ff;
        }
        .town-l22-pill.is-new {
          background: rgba(132, 79, 25, 0.72);
          border-color: #ffd466;
          color: #fff6d1;
        }
        .town-l22-pill.is-done {
          background: rgba(34, 107, 74, 0.82);
          border-color: #69f0ae;
          color: #e6fff2;
        }
        .town-l22-caption {
          margin: 6px 0 0;
          font-size: 0.78rem;
          color: var(--cq-muted);
          text-align: center;
        }
      `;
      document.head.appendChild(style);
    }
    const programList = document.getElementById?.("programList");
    if (programList && programList.dataset?.townL22Guard !== "1") {
      programList.addEventListener("click", (event) => {
        const inControls = event.target?.closest?.(".town-loop-controls, .parameter-field");
        if (inControls && !event.target.closest("button[data-lesson-action]")) {
          event.stopPropagation();
        }
      });
      if (programList.dataset) programList.dataset.townL22Guard = "1";
    }
    stylesInstalled = true;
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

  function resolveLiveOrders(m, p, playback, state) {
    const meta = m.townLessonMeta || {};
    const baseOrders = Array.isArray(meta.baseOrders) ? meta.baseOrders.slice() : [];
    const liveOrders = playback?.event?.state?.variables?.orders;
    if (Array.isArray(liveOrders)) return liveOrders.slice();
    const stateOrders = state?.variables?.orders;
    if (Array.isArray(stateOrders)) return stateOrders.slice();
    if (!playback) {
      const latest = (p?.attempts || []).at(-1);
      if (latest?.challengeKey === m.early?.key && Array.isArray(latest.town?.finalOrders)) {
        return latest.town.finalOrders.slice();
      }
    }
    return baseOrders;
  }

  function bodyTokenLabel(action) {
    if (action === "move") return "前进 move()";
    if (action === "left") return "左转 turn_left()";
    if (action === "right") return "右转 turn_right()";
    if (action === "deliver") return "投递 deliver(addr)";
    return String(action || "");
  }

  function boundOptions(baseLen) {
    return [
      { value: "", label: "请选择循环上限" },
      { value: "len", label: "range(len(orders))（读取追加后实时长度）" },
      { value: "old-len", label: `range(${baseLen})（写死旧长度 ${baseLen}，反例）` },
      { value: "out-of-range", label: "range(len(orders) + 1)（越界多走 1 步，反例）" },
      { value: "skip-first", label: "range(1, len(orders))（跳过第 0 家，反例）" }
    ];
  }

  function appendOptions() {
    return [
      { value: "", label: "请选择追加位置" },
      { value: "before-loop", label: "循环前追加 orders.append(new_home)" },
      { value: "after-loop", label: "循环后追加（太晚，漏掉新住户）" },
      { value: "none", label: "不追加（只送旧清单）" }
    ];
  }

  function renderSelect(field, label, value, options, disabled) {
    const opts = options.map((opt) => (
      `<option value="${esc(opt.value)}" ${value === opt.value ? "selected" : ""}>${esc(opt.label)}</option>`
    )).join("");
    return `<label class="parameter-field"><span>${esc(label)}</span><select data-lesson-field="${esc(field)}" aria-label="${esc(label)}" ${disabled ? "disabled" : ""}>${opts}</select></label>`;
  }

  function builder(m, p, { running = false, playback = null, state = null, notice = "" } = {}) {
    ensureControlsSupport();
    const L = root.CodeQuestTownLesson22;
    const d = L.draft(p);
    const desc = L.program(m, d, true);
    const limit = Number.isInteger(m?.limit) && m.limit > 0 ? m.limit : L.DEFAULT_LIMIT;
    const event = playback?.event || null;
    const meta = m.townLessonMeta || {};
    const baseLen = (meta.baseOrders || []).length;
    const town = activeTownSnapshot(m, playback, state);
    const mailboxes = Array.isArray(town.mailboxes) ? town.mailboxes : [];
    const deliveredCount = mailboxes.filter((mb) => mb.delivered).length;
    const totalCount = mailboxes.length || (meta.allOrders || []).length;
    const newSite = Array.isArray(town.sites) ? town.sites[0] : null;
    const newSiteDone = Boolean(
      newSite && Array.isArray(newSite.parts) && ["wall", "roof", "door"].every((part) => newSite.parts.includes(part))
    );
    const liveOrders = resolveLiveOrders(m, p, playback, state);

    const palette = L.ALLOWED_ACTIONS.map((action) => {
      const info = L.ACTIONS[action];
      const isLogic = info.kind === "logic";
      const full = d.commands.length >= limit && d.selected === null;
      return `<button type="button" class="command-button${isLogic ? " is-logic" : ""}" data-lesson-action="add" data-value="${esc(action)}" ${running || full ? "disabled" : ""}><strong>${esc(info.label)}</strong><small>${esc(info.code)}</small></button>`;
    }).join("");

    const bOpts = boundOptions(baseLen);
    const list = desc.steps.map((step) => {
      const cmd = d.commands.find((c) => c.id === step.commandId);
      const isLoop = step.kind === "deliver_loop";
      const isCurrent = event?.programStep === step.id;

      let extraHtml = "";
      if (isLoop && cmd) {
        const bodyTokens = cmd.body.length
          ? cmd.body.map((act, idx) => `<span class="badge">${idx + 1}. ${esc(bodyTokenLabel(act))}</span>`).join(" ")
          : `<span class="badge">（点击下方添加循环体动作）</span>`;
        extraHtml = `
          <div class="town-loop-controls">
            ${renderSelect("boundMode", "循环上限", d.boundMode, bOpts, running)}
            <div style="display:flex;flex-wrap:wrap;gap:4px;">${bodyTokens}</div>
            <div style="display:flex;flex-wrap:wrap;gap:4px;">
              <button type="button" class="ghost-btn" data-lesson-action="loop-body-add" data-value="${cmd.id}:move" ${running ? "disabled" : ""}>+前进</button>
              <button type="button" class="ghost-btn" data-lesson-action="loop-body-add" data-value="${cmd.id}:left" ${running ? "disabled" : ""}>+左转</button>
              <button type="button" class="ghost-btn" data-lesson-action="loop-body-add" data-value="${cmd.id}:right" ${running ? "disabled" : ""}>+右转</button>
              <button type="button" class="ghost-btn" data-lesson-action="loop-body-add" data-value="${cmd.id}:deliver" ${running ? "disabled" : ""}>+投递</button>
              <button type="button" class="ghost-btn" data-lesson-action="loop-body-pop" data-value="${cmd.id}" ${running || !cmd.body.length ? "disabled" : ""}>退格</button>
              <button type="button" class="ghost-btn" data-lesson-action="loop-body-clear" data-value="${cmd.id}" ${running || !cmd.body.length ? "disabled" : ""}>清空</button>
            </div>
          </div>
        `;
      }

      return `<li data-program-step="${esc(step.id)}" class="program-chip${isLoop ? " town-loop-chip" : ""}${step.commandId === d.selected ? " is-replacing" : ""}${isCurrent ? " is-current" : ""}" ${isCurrent ? 'aria-current="step"' : ""}>
        <div class="program-command-summary"><span>${step.index + 1}</span><strong>${esc(step.code)}</strong></div>
        <button type="button" class="program-replace" data-lesson-action="select" data-value="${step.commandId}" aria-label="替换第 ${step.index + 1} 条 ${esc(step.code)}" ${running ? "disabled" : ""}>替换</button>
        <button type="button" class="program-remove" data-lesson-action="remove" data-value="${step.commandId}" aria-label="移除第 ${step.index + 1} 条 ${esc(step.code)}" ${running ? "disabled" : ""}>×</button>
        ${extraHtml}
      </li>`;
    }).join("");

    const stats = `清单 len(orders)=${liveOrders.length} · 已投递 ${deliveredCount}/${totalCount} 户 · 新小屋：${newSiteDone ? "已入住 ✓" : "脚手架施工中"}`;
    const liveFlow = event ? `<p class="parameter-live-flow" role="status">${esc(event.message)}</p>` : "";
    const noticeMsg = notice ? `<p class="early-feedback" role="status">${esc(notice)}</p>` : "";

    return {
      palette,
      list,
      definition: "",
      hideFunctionTab: true,
      functionTabLabel: "清单规则",
      count: d.commands.length,
      replacing: d.selected !== null,
      undo: Boolean(d.undo || d.commands.length || d.boundMode),
      feedback: `<span class="parameter-state" aria-live="polite">${esc(stats)}</span>${liveFlow}${noticeMsg}`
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
    const mailboxByCoord = new Map((town.mailboxes || []).map((mb, idx) => [`${mb.at.x},${mb.at.y}`, { mb, idx }]));
    const siteByCoord = new Map((town.sites || []).map((site) => [`${site.at.x},${site.at.y}`, site]));
    const collectedKeys = new Set(
      playback?.event?.state?.collectedKeys || state?.collectedKeys || []
    );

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

      const site = siteByCoord.get(key);
      if (site) {
        const done = Array.isArray(site.parts) && ["wall", "roof", "door"].every((part) => site.parts.includes(part));
        return `<g>
          <title>${done ? "新住户小屋已竣工入住" : "新住户小屋脚手架施工中（parts: wall, roof）"}</title>
          <rect x="${rx}" y="${ry}" width="${size - 2}" height="${size - 2}" rx="4" fill="${done ? "#2d6a4f" : "#7c5c2e"}" stroke="${done ? "#69f0ae" : "#ffd466"}" stroke-width="1.6" ${done ? "" : 'stroke-dasharray="3 2"'}/>
          <text x="${cx}" y="${cy + 3.5}" text-anchor="middle" fill="#fff" font-size="8.5" font-weight="800">${done ? "新✓" : "架"}</text>
        </g>`;
      }

      const mbEntry = mailboxByCoord.get(key);
      if (mbEntry) {
        const { mb, idx } = mbEntry;
        const delivered = Boolean(mb.delivered);
        return `<g>
          <title>邮箱 [${idx}] ${esc(mb.address)}：${delivered ? "已投递 ✓" : "待投递"}</title>
          <rect x="${rx}" y="${ry}" width="${size - 2}" height="${size - 2}" rx="4" fill="${delivered ? "#26684c" : "#6e472b"}" stroke="${delivered ? "#69f0ae" : "#ff9b71"}" stroke-width="1.5"/>
          <text x="${cx}" y="${ry + 11}" text-anchor="middle" fill="#fff" font-size="8" font-weight="800">[${idx}]</text>
          <text x="${cx}" y="${ry + 21}" text-anchor="middle" fill="${delivered ? "#b7ffd8" : "#ffe0b2"}" font-size="7.5" font-weight="800">${delivered ? "✓" : "信"}</text>
        </g>`;
      }

      const lm = landmarkMap.get(key);
      const badge = lm ? LANDMARK_BADGES[lm] : null;
      if (badge) {
        return `<g><rect x="${rx}" y="${ry}" width="${size - 2}" height="${size - 2}" rx="4" fill="${badge.fill}" stroke="${badge.stroke}" stroke-width="1"/><text x="${cx}" y="${cy + 3.5}" text-anchor="middle" fill="#fff" font-size="9" font-weight="700">${badge.text}</text></g>`;
      }

      const isRoad = tile === "s" || tile === "S" || tile === "B";
      const h = rules ? rules.height(m.terrain, { x, y }) : 0;
      const isLetter = tile === "B";
      const letterPicked = isLetter && collectedKeys.has(key);
      const fill = isLetter
        ? (letterPicked ? "#526658" : "#8d6324")
        : isRoad
          ? "#96723c"
          : (["#284f49", "#345d44", "#456e48"][h] || "#284f49");
      const stroke = isLetter
        ? `stroke="${letterPicked ? "#8be5ff" : "#ffe082"}" stroke-width="1.2"`
        : isRoad
          ? 'stroke="#ecc47b" stroke-width="0.9"'
          : "";
      const isStart = tile === "S";
      const cellText = isStart ? "起" : isLetter ? (letterPicked ? "已" : "邮") : "";
      return `<g><rect x="${rx}" y="${ry}" width="${size - 2}" height="${size - 2}" rx="4" fill="${fill}" ${stroke}/>${cellText ? `<text x="${cx}" y="${cy + 3.5}" text-anchor="middle" fill="#fff" font-size="9" font-weight="700">${cellText}</text>` : ""}</g>`;
    })).join("");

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
    return `<svg class="early-map parameter-map" viewBox="0 0 ${svgWidth} ${svgHeight}" role="img" aria-label="${esc(m.early?.title || "第 22 课露台俯视图")} ${width}×${height}">${axisX}${axisY}${cells}${novaSvg}</svg>
      <p class="town-l22-caption">起=邮局起点 · 邮=待派邮袋 · 桥=跨河木桥 · [0..n]=住户邮箱（信=待投/✓=已投） · 架=新住户脚手架 / 新✓=入住竣工。</p>`;
  }

  function ordersStripHtml(m, p, playback, state) {
    const meta = m.townLessonMeta || {};
    const town = activeTownSnapshot(m, playback, state);
    const liveOrders = resolveLiveOrders(m, p, playback, state);
    const mailboxes = Array.isArray(town.mailboxes) ? town.mailboxes : [];
    const newHome = meta.newHome || "";
    const pills = liveOrders.map((addr, idx) => {
      const mb = mailboxes.find((item) => item.address === addr);
      const isNew = addr === newHome;
      const done = Boolean(mb?.delivered);
      const cls = `town-l22-pill${isNew ? " is-new" : ""}${done ? " is-done" : ""}`;
      return `<span class="${cls}"><b>[${idx}]</b> ${esc(addr)}${done ? " ✓" : ""}</span>`;
    }).join("");
    const missingNew = !liveOrders.includes(newHome);
    const pendingPill = missingNew && newHome
      ? `<span class="town-l22-pill" style="opacity:0.7;border-style:dashed;">待追加：${esc(newHome)}</span>`
      : "";
    return `<div class="town-l22-orders-bar" aria-label="orders 清单状态">
      <strong>orders (len=${liveOrders.length})：</strong>${pills}${pendingPill}
    </div>`;
  }

  function evidence(m, attempt) {
    if (!attempt) return "";
    const t = attempt.town || {};
    const mailboxes = Array.isArray(t.mailboxes) ? t.mailboxes : [];
    const rows = mailboxes.map((mb, idx) => `
      <div>
        <span>[${idx}] ${esc(mb.address)}</span>
        <strong>${mb.delivered ? "已投递 ✓" : "未投递 ✗"}</strong>
        <b>${idx === mailboxes.length - 1 ? (t.newSiteComplete ? "小屋竣工 ✓" : "仍为脚手架") : "旧住户"}</b>
      </div>
    `).join("");

    return `<details class="early-result early-evidence-disclosure">
      <summary><span>运行与清单证据</span><strong>${attempt.success ? "先追加再遍历验证通过 ✓" : "继续调整"}</strong></summary>
      <div class="early-evidence-body">
        <p>${esc(attempt.failure || "orders.append(new_home) 在循环前执行，range(len(orders)) 按最新长度送达包括新住户在内的每一户邮箱。")}</p>
        <p>初始清单：${esc((t.baseOrders || []).join("、"))} · 新住户：${esc(t.newHome || "")} · 循环边界：<code>${esc(t.rangeExpression || "未运行")}</code>（迭代 ${esc(t.loopIterations ?? 0)} 次）</p>
        <div class="early-call-table">${rows}</div>
        <ol class="early-trace">${(attempt.events || []).slice(-16).map((ev) => `<li>${esc(ev.stepLabel || "露台")}：${esc(ev.message)}</li>`).join("")}</ol>
      </div>
    </details>`;
  }

  function render(m, p, { storage = "", running = false, playback = null, state = null } = {}) {
    ensureControlsSupport();
    const L = root.CodeQuestTownLesson22;
    const d = L.draft(p);
    const gate = root.CodeQuestEvidence.stateGate(p, L.revision);
    const latest = (p.attempts || []).at(-1);
    const attempt = latest?.challengeKey === m.early.key ? latest : null;
    const desc = L.program(m, d, true);
    const meta = m.townLessonMeta || {};
    const baseLen = (meta.baseOrders || []).length;
    const doneCount = [gate.guided, gate.transfer].filter(Boolean).length;

    return `<div class="early-heading">
        <h2>${esc(m.early.title)}</h2>
        <span class="early-badge">${gate.mastered ? "已掌握" : `第 ${m.lessonNo} 课 · ${esc(m.townVariantTitle || "追加与长度")}`}</span>
      </div>
      <nav class="early-phases" aria-label="本课任务阶段">
        ${[["guided", m.early.phaseLabels[0], gate.guided], ["challenge", m.early.phaseLabels[1], gate.transfer]].map(([phase, label, done], idx) => `
          <button type="button" data-early-action="${phase}" aria-pressed="${p.phase === phase}" ${running || (phase === "challenge" && !gate.guided) ? "disabled" : ""}>
            <span>${idx + 1}</span>${esc(label)}${done ? " ✓" : ""}
          </button>
        `).join("")}
      </nav>
      <p class="early-goal">${esc(m.early.goal)}</p>
      <p class="foundation-rule">${esc(m.early.rule)}</p>
      <div class="advanced-control-grid" aria-label="追加与长度规则配置">
        ${renderSelect("appendMode", "追加时机 append", d.appendMode, appendOptions(), running)}
        ${renderSelect("boundMode", "循环长度上限", d.boundMode, boundOptions(baseLen), running)}
      </div>
      ${ordersStripHtml(m, p, playback, state)}
      <div class="parameter-support">
        ${p.phase === "guided" && gate.guided
          ? `<button type="button" class="early-primary" data-early-action="challenge" ${running ? "disabled" : ""}>下一步：${esc(m.early.phaseLabels[1])} →</button>`
          : p.phase === "challenge"
            ? `<div class="early-options"><button type="button" data-early-action="next" ${running ? "disabled" : ""}>${gate.mastered ? "换一个街区继续练（可选）" : "换一个等价新街区"}</button></div>`
            : ""}
        <details class="early-help-details">
          <summary>需要帮助？</summary>
          <p><code>orders.append(new_home)</code> 会把新住户加到清单末尾并让 <code>len(orders)</code> 加 1；循环必须在追加之后执行，且用 <code>range(len(orders))</code> 才能走到最后一户。</p>
          <button type="button" data-early-action="hint" ${running || p.hintLevel >= 3 ? "disabled" : ""}>提示 ${Math.min(3, (p.hintLevel || 0) + 1)}</button>
          ${p.hintLevel ? `<p class="early-hint">${esc(m.early.hints[p.hintLevel - 1])}</p>` : ""}
          ${p.assisted ? '<p class="early-feedback">已使用强提示（提示 3 或参考程序）。独立掌握请在迁移阶段“换一个等价新街区”后独立通过。</p>' : ""}
        </details>
        <details class="parameter-code">
          <summary>查看 Python</summary>
          <pre>${(desc.source || "").split("\n").map((lineText, idx) => `<span class="${playback?.event?.line === idx + 1 ? "is-active" : ""}">${esc(lineText) || " "}</span>`).join("")}</pre>
          ${desc.source.includes("?") ? '<p class="early-note">代码里的问号 ? 表示循环上限尚未选择，请先选择 range(len(orders)) 或反例选项。</p>' : ""}
        </details>
        <details class="parameter-overview" open>
          <summary>新住户露台俯视图</summary>
          ${map(m, state, playback)}
        </details>
        <small class="early-storage">${esc(storage || "自动保存")}</small>
      </div>
      ${evidence(m, attempt)}
      <details class="early-mastery">
        <summary>学习进度 · ${doneCount}/2${gate.mastered ? " · 已掌握" : ""}</summary>
        <ul>
          <li>${gate.guided ? "✓" : "○"} ${esc(m.early.phaseLabels[0])}</li>
          <li>${gate.transfer ? "✓" : "○"} ${esc(m.early.phaseLabels[1])}</li>
        </ul>
      </details>`;
  }

  root.CodeQuestTownLesson22UI = { render, builder, map };
})(typeof globalThis !== "undefined" ? globalThis : window);
