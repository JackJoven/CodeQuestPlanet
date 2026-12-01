// 归属工单：11 · 阶段 3（集市经济）（第 21 课 · 列表遍历：邮局送信 · 课程界面 UI）
// PRD 第 5 节对应行：| 21 | 列表 | **邮局**：按订单清单把信送到各家 | `deliver` | 遍历列表，送达顺序 = 列表顺序 | 写死门牌顺序（换清单后失败） |
(function (root) {
  "use strict";

  const ARROWS = { N: "↑", E: "→", S: "↓", W: "←" };
  const DIR_LABELS = { N: "北", E: "东", S: "南", W: "西" };
  const LANDMARK_BADGES = {
    bakery: { fill: "#7a4d2f", stroke: "#ffd29b", text: "烘" },
    windmill: { fill: "#466e4c", stroke: "#d5f5b0", text: "风" },
    house: { fill: "#6e4e35", stroke: "#f0b67d", text: "屋" },
    "house-blue": { fill: "#385b7c", stroke: "#9ed7ff", text: "宅" },
    stall: { fill: "#7d4928", stroke: "#ffd267", text: "摊" },
    crates: { fill: "#593f2a", stroke: "#c7955c", text: "箱" },
    pines: { fill: "#1f5438", stroke: "#7cd196", text: "林" }
  };

  let stylesInstalled = false;
  let guardInstalled = false;

  function A() {
    return root.CodeQuestTownLesson21;
  }

  function esc(value) {
    return String(value ?? "").replace(/[&<>"']/g, (ch) => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;"
    })[ch]);
  }

  function ensureBrowserSetup() {
    if (typeof document === "undefined") return;

    if (!stylesInstalled && document.head && !document.getElementById("town-lesson-21-style")) {
      const style = document.createElement("style");
      style.id = "town-lesson-21-style";
      style.textContent = `
        .student-page .program-list:has(.town-loop-chip) { max-height: 460px; }
        .student-page .program-chip.town-loop-chip { align-items: start; padding: 8px; gap: 6px; }
        .student-page .program-chip.town-loop-chip .program-replace { top: 22px; transform: translateY(-50%); }
        .student-page .town-loop-controls {
          grid-column: 1 / -1;
          display: grid;
          gap: 7px;
          margin-top: 2px;
          padding: 8px;
          border-radius: 6px;
          border: 1px solid rgba(125, 224, 255, 0.28);
          background: rgba(7, 21, 58, 0.56);
          cursor: default;
          min-width: 0;
        }
        .student-page .town-loop-field {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          justify-content: space-between;
          gap: 8px;
          font-size: 0.78rem;
          color: #dbeaff;
        }
        .student-page .program-chip .town-loop-controls span {
          width: auto;
          height: auto;
          display: inline;
          border-radius: 0;
          background: transparent;
          color: #a9e4ff;
          font-size: 0.78rem;
          font-weight: 700;
        }
        .student-page .town-loop-field select {
          min-height: 32px;
          max-width: 100%;
          padding: 3px 8px;
          border: 1px solid rgba(125, 224, 255, 0.45);
          border-radius: 6px;
          background: #102d6e;
          color: #ffffff;
          font: inherit;
          font-size: 0.78rem;
        }
        .student-page .town-loop-body-list { list-style: none; margin: 0; padding: 0; display: grid; gap: 5px; }
        .student-page .town-loop-body-item {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          justify-content: space-between;
          gap: 6px;
          padding: 5px 8px;
          border-radius: 5px;
          background: rgba(255, 255, 255, 0.09);
          font-size: 0.78rem;
        }
        .student-page .town-loop-body-item.is-current { outline: 2px solid var(--cq-gold, #ffd267); background: #315999; }
        .student-page .town-loop-body-item em { font-style: normal; color: #f4f8ff; }
        .student-page .town-loop-body-item code { color: #8be5ff; font-size: 0.74rem; }
        .student-page .town-loop-body-empty {
          padding: 6px 8px;
          border: 1px dashed rgba(142, 233, 255, 0.42);
          border-radius: 5px;
          color: #b7d3f7;
          font-size: 0.75rem;
          text-align: center;
        }
        .student-page .program-chip .town-loop-body-remove {
          flex: 0 0 auto;
          width: 24px;
          height: 24px;
          min-height: 24px;
          border-radius: 50%;
          border: 0;
          background: rgba(255, 255, 255, 0.16);
          color: #e6f0ff;
        }
        .student-page .town-loop-add-row { display: flex; flex-wrap: wrap; gap: 5px; }
        .student-page .program-chip .town-loop-add-btn {
          width: auto;
          height: auto;
          min-height: 30px;
          padding: 4px 8px;
          border-radius: 6px;
          border: 1px solid rgba(125, 224, 255, 0.45);
          background: #1b4b9e;
          color: #ffffff;
          font-size: 0.75rem;
          font-weight: 700;
        }
        .town-l21-orders {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(110px, 1fr));
          gap: 8px;
          margin: 10px 0 12px;
        }
        .town-l21-order-card {
          display: grid;
          gap: 3px;
          padding: 8px 10px;
          border-radius: 8px;
          border: 1px solid var(--cq-line-strong, rgba(125, 224, 255, 0.3));
          background: var(--cq-surface, rgba(12, 27, 66, 0.7));
          font-size: 0.8rem;
        }
        .town-l21-order-card.is-current { outline: 2px solid var(--cq-gold, #ffd267); background: rgba(45, 86, 162, 0.78); }
        .town-l21-order-card.is-done { border-color: #69f0ae; }
        .town-l21-order-card.is-mismatch { border-color: #ff8080; }
        .town-l21-order-card small { color: var(--cq-accent, #8be5ff); font-family: monospace; }
        .town-l21-order-card strong { color: var(--cq-text, #ffffff); font-size: 0.9rem; }
        .town-l21-order-card span { font-size: 0.74rem; color: var(--cq-muted, #b7d3f7); }
        .town-l21-caption { margin: 6px 0 0; font-size: 0.78rem; color: var(--cq-muted); text-align: center; }
      `;
      document.head.appendChild(style);
      stylesInstalled = true;
    }

    if (!guardInstalled) {
      const programList = document.getElementById("programList");
      if (programList) {
        programList.addEventListener("click", (event) => {
          const inControls = event.target.closest(".town-loop-controls");
          if (inControls && !event.target.closest("button[data-lesson-action]")) {
            event.stopPropagation();
          }
        });
        guardInstalled = true;
      }
    }
  }

  function activeTownSnapshot(m, playback, state) {
    const evTown = playback?.event?.state?.town;
    if (evTown) return evTown;
    if (state?.town) return state.town;
    return root.CodeQuestTownRules.initialState(m.town);
  }

  function resolveCollectedLetter(m, state, playback) {
    const liveKeys = playback?.event?.state?.collectedKeys;
    if (Array.isArray(liveKeys)) return liveKeys.length >= Number(m.required || 1);
    if (state?.collected instanceof Set) return state.collected.size >= Number(m.required || 1);
    if (Array.isArray(state?.collectedKeys)) return state.collectedKeys.length >= Number(m.required || 1);
    return false;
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

  function latestMatchingAttempt(m, p) {
    const L = A();
    const list = Array.isArray(p?.attempts) ? p.attempts : [];
    const targetKey = m?.early?.key || "";
    const Ev = root.CodeQuestEvidence;
    const fp = Ev && m ? Ev.fingerprint(m) : "";
    for (let i = list.length - 1; i >= 0; i -= 1) {
      const a = list[i];
      if (a && a.contentRevision === L.revision && a.challengeKey === targetKey && (!fp || !a.fingerprint || a.fingerprint === fp)) {
        return a;
      }
    }
    return null;
  }

  function observeTrace(m, attempt, playback) {
    const orders = m?.townLessonMeta?.orders || m?.lessonInputs?.orders || [];
    if (playback?.playing || playback?.event) {
      const events = Array.isArray(playback.execution?.events)
        ? playback.execution.events.slice(0, Number(playback.index || 0) + 1)
        : (playback.event ? [playback.event] : []);
      const addrEvents = events.filter((e) => e.type === "variable" && e.variable?.name === "addr");
      const iEvents = events.filter((e) => e.type === "variable" && e.variable?.name === "i");
      const lastAddrEv = addrEvents.at(-1) || null;
      const lastIEv = iEvents.at(-1) || null;
      const currentAddr = lastAddrEv ? String(lastAddrEv.variable.value) : null;
      const iterIdx = lastIEv
        ? Number(lastIEv.variable.value)
        : (addrEvents.length > 0 ? orders.indexOf(currentAddr) : -1);
      const deliveries = playback.event?.state?.town?.deliveries || [];
      return {
        active: true,
        currentIndex: iterIdx >= 0 ? iterIdx : null,
        currentAddr,
        iterationCount: addrEvents.length,
        deliveries,
        activeStep: playback.event?.programStep || null,
        activeBodyStep: playback.event?.loopBodyStep || null,
        activeLine: playback.event?.line || null
      };
    }
    if (attempt) {
      return {
        active: false,
        currentIndex: null,
        currentAddr: null,
        iterationCount: attempt.listEvidence?.addrVars?.length || 0,
        deliveries: attempt.town?.deliveries || [],
        activeStep: null,
        activeBodyStep: null,
        activeLine: null
      };
    }
    return {
      active: false,
      currentIndex: null,
      currentAddr: null,
      iterationCount: 0,
      deliveries: [],
      activeStep: null,
      activeBodyStep: null,
      activeLine: null
    };
  }

  function deliverArgOptionsHtml(m, currentArg, inLoop) {
    const orders = m?.townLessonMeta?.orders || [];
    const mailboxes = m?.town?.mailboxes || [];
    const allAddrs = [...new Set([...orders, ...mailboxes.map((mb) => mb.address)])];
    const opts = [`<option value="" ${!currentArg ? "selected" : ""}>请选择投递地址</option>`];
    if (inLoop) {
      opts.push(`<option value="addr" ${currentArg === "addr" ? "selected" : ""}>addr（当前订单变量）</option>`);
    }
    for (const addr of allAddrs) {
      const suffix = inLoop ? "（写死固定地址）" : "";
      opts.push(`<option value="${esc(addr)}" ${currentArg === addr ? "selected" : ""}>&quot;${esc(addr)}&quot;${suffix}</option>`);
    }
    return opts.join("");
  }

  function renderForOrdersCard(m, L, item, index, d, running, trace) {
    const stepId = `command-${item.id}`;
    const isSelected = item.id === d.selected;
    const isCurrent = trace.activeStep === stepId;
    const bodyFull = (item.body || []).length >= L.MAX_LOOP_BODY;

    const traversalOptions = [
      `<option value="" ${!item.traversal ? "selected" : ""}>请选择列表遍历方式</option>`,
      ...L.TRAVERSAL_MODES.map((mode) => (
        `<option value="${esc(mode)}" ${item.traversal === mode ? "selected" : ""}>${esc(L.TRAVERSAL_LABELS[mode])}</option>`
      ))
    ].join("");

    const bodyRows = (item.body || []).length
      ? item.body.map((b, bi) => {
        const bodyKey = `${item.id}:${b.id}`;
        const bodyCurrent = trace.activeBodyStep === bodyKey;
        const codeText = b.action === "go_to_mailbox"
          ? "go_to_mailbox(addr)"
          : b.action === "deliver"
            ? (b.arg === "addr" ? "deliver(addr)" : b.arg ? `deliver(${JSON.stringify(b.arg)})` : "deliver(?)")
            : (b.action === "left" ? "turn_left()" : b.action === "right" ? "turn_right()" : "move()");
        const deliverSelect = b.action === "deliver"
          ? `<label class="town-loop-field"><span>传入地址</span><select data-lesson-field="deliverArg-${item.id}-${b.id}" aria-label="第 ${index + 1} 块第 ${bi + 1} 步投递地址" ${running ? "disabled" : ""}>${deliverArgOptionsHtml(m, b.arg, true)}</select></label>`
          : "";
        return `<li class="town-loop-body-item${bodyCurrent ? " is-current" : ""}">
          <em>${bi + 1}. ${esc(L.BODY_ACTIONS[b.action])} <code>${esc(codeText)}</code></em>
          <button type="button" class="town-loop-body-remove" data-lesson-action="remove-loop-cmd" data-value="${esc(bodyKey)}" aria-label="删除循环体第 ${bi + 1} 步" ${running ? "disabled" : ""}>×</button>
          ${deliverSelect}
        </li>`;
      }).join("")
      : `<li class="town-loop-body-empty">点击下方按钮添加：先去目标邮箱，再投递信件</li>`;

    const addButtons = [
      ["go_to_mailbox", "+去邮箱 go_to_mailbox(addr)"],
      ["deliver", "+投递 deliver(...)"],
      ["move", "+前进"],
      ["left", "+左转"],
      ["right", "+右转"]
    ].map(([act, text]) => (
      `<button type="button" class="town-loop-add-btn" data-lesson-action="add-loop-cmd" data-value="${item.id}:${esc(act)}" ${bodyFull || running ? "disabled" : ""}>${esc(text)}</button>`
    )).join("");

    const summaryHeader = item.traversal ? L.TRAVERSAL_LABELS[item.traversal] : "遍历订单（未配置）";
    return `<li data-program-step="${esc(stepId)}" class="program-chip town-loop-chip${isSelected ? " is-replacing" : ""}${isCurrent ? " is-current" : ""}" ${isCurrent ? 'aria-current="step"' : ""}>
      <div class="program-command-summary"><span>${index + 1}</span><strong>${esc(summaryHeader)}</strong></div>
      <button type="button" class="program-replace" data-lesson-action="select" data-value="${item.id}" aria-label="替换第 ${index + 1} 条循环卡片" ${running ? "disabled" : ""}>替换</button>
      <button type="button" class="program-remove" data-lesson-action="remove" data-value="${item.id}" aria-label="移除第 ${index + 1} 条循环卡片" ${running ? "disabled" : ""}>×</button>
      <div class="town-loop-controls">
        <label class="town-loop-field">
          <span>遍历清单</span>
          <select data-lesson-field="traversal-${item.id}" aria-label="第 ${index + 1} 条列表遍历方式" ${running ? "disabled" : ""}>
            ${traversalOptions}
          </select>
        </label>
        <ol class="town-loop-body-list" aria-label="第 ${index + 1} 条循环体动作">${bodyRows}</ol>
        <div class="town-loop-add-row" role="group" aria-label="向循环体加入动作">${addButtons}</div>
      </div>
    </li>`;
  }

  function renderSimpleCard(m, L, item, index, d, running, trace) {
    const stepId = `command-${item.id}`;
    const isSelected = item.id === d.selected;
    const isCurrent = trace.activeStep === stepId;
    const info = L.ACTIONS[item.action];
    const codeText = item.action === "deliver"
      ? (item.arg ? `deliver(${JSON.stringify(item.arg)})` : "deliver(?)")
      : info.code;
    const extraControl = item.action === "deliver"
      ? `<div class="town-loop-controls">
          <label class="town-loop-field">
            <span>投递地址</span>
            <select data-lesson-field="deliverArg-${item.id}" aria-label="第 ${index + 1} 条投递地址" ${running ? "disabled" : ""}>
              ${deliverArgOptionsHtml(m, item.arg, false)}
            </select>
          </label>
        </div>`
      : "";
    return `<li data-program-step="${esc(stepId)}" class="program-chip${item.action === "deliver" ? " town-loop-chip" : ""}${isSelected ? " is-replacing" : ""}${isCurrent ? " is-current" : ""}" ${isCurrent ? 'aria-current="step"' : ""}>
      <div class="program-command-summary"><span>${index + 1}</span><strong>${esc(info.label)} · ${esc(codeText)}</strong></div>
      <button type="button" class="program-replace" data-lesson-action="select" data-value="${item.id}" aria-label="替换第 ${index + 1} 条指令" ${running ? "disabled" : ""}>替换</button>
      <button type="button" class="program-remove" data-lesson-action="remove" data-value="${item.id}" aria-label="移除第 ${index + 1} 条指令" ${running ? "disabled" : ""}>×</button>
      ${extraControl}
    </li>`;
  }

  function builder(m, p, { running = false, playback = null, state = null, notice = "" } = {}) {
    ensureBrowserSetup();
    const L = A();
    const d = L.draft(p);
    const limit = Number.isInteger(m?.limit) && m.limit > 0 ? m.limit : L.DEFAULT_LIMIT;
    const attempt = latestMatchingAttempt(m, p);
    const trace = observeTrace(m, attempt, playback);
    const event = playback?.event || null;
    const town = activeTownSnapshot(m, playback, state);
    const actor = resolveActor(m, state, playback);
    const orders = m?.townLessonMeta?.orders || [];
    const mailboxes = town.mailboxes || [];
    const deliveredCount = mailboxes.filter((mb) => mb.delivered).length;
    const collected = resolveCollectedLetter(m, state, playback);
    const remainingLetters = Number(town.inventory?.letter ?? orders.length);

    const paletteCards = [
      ["move", "前进", "move()", false],
      ["left", "左转", "turn_left()", false],
      ["right", "右转", "turn_right()", false],
      ["collect", "取信件", "collect()", false],
      ["for_orders", "遍历订单", "for addr in orders:", true],
      ["deliver", "投递信件", "deliver(...)", true],
      ["return_office", "回邮局", "return_post_office()", true]
    ];
    const full = d.commands.length >= limit && d.selected === null;
    const palette = paletteCards.map(([action, label, code, isLogic]) => (
      `<button type="button" class="command-button${isLogic ? " is-logic" : ""}" data-lesson-action="add" data-value="${esc(action)}" ${running || full ? "disabled" : ""}><strong>${esc(label)}</strong><small>${esc(code)}</small></button>`
    )).join("");

    const list = d.commands.map((item, index) => (
      item.action === "for_orders"
        ? renderForOrdersCard(m, L, item, index, d, running, trace)
        : renderSimpleCard(m, L, item, index, d, running, trace)
    )).join("");

    const activeOrderText = trace.currentAddr ? ` · 当前订单 addr="${trace.currentAddr}"` : "";
    const stats = `取信：${collected ? "已取" : "待取"} · 已送达 ${deliveredCount}/${orders.length} 家 · 剩余信件 ${remainingLetters} 封${activeOrderText} · 朝${DIR_LABELS[actor.dir] || "东"}`;
    const liveFlow = event ? `<p class="parameter-live-flow" role="status">${esc(event.message)}</p>` : "";
    const noticeMsg = notice ? `<p class="early-feedback" role="status">${esc(notice)}</p>` : "";

    return {
      palette,
      list,
      definition: "",
      hideFunctionTab: true,
      functionTabLabel: "",
      count: d.commands.length,
      replacing: d.selected !== null,
      undo: Boolean(d.undo || d.commands.length),
      feedback: `<span class="parameter-state" aria-live="polite">${esc(stats)}</span>${liveFlow}${noticeMsg}`
    };
  }

  function renderOrderCardsHtml(m, playback, attempt) {
    const orders = m?.townLessonMeta?.orders || m?.lessonInputs?.orders || [];
    const trace = observeTrace(m, attempt, playback);
    const deliveries = trace.deliveries || [];

    const cards = orders.map((addr, idx) => {
      const del = deliveries[idx] || null;
      const isCurrent = trace.currentIndex === idx || (trace.active && trace.currentAddr === addr && !del);
      const isDone = Boolean(del && del.address === addr && del.matched === true);
      const isMismatch = Boolean(del && (del.address !== addr || del.matched === false));
      const classes = ["town-l21-order-card"];
      if (isCurrent) classes.push("is-current");
      if (isDone) classes.push("is-done");
      if (isMismatch) classes.push("is-mismatch");
      const statusText = isDone
        ? "按序送达 ✓"
        : isMismatch
          ? `错投（${del.address} / ${del.expected ?? "空"}）✗`
          : isCurrent
            ? "正在遍历 →"
            : "待投递";

      return `<div class="${classes.join(" ")}" ${isCurrent ? 'aria-current="true"' : ""}>
        <small>orders[${idx}]</small>
        <strong>${esc(addr)}</strong>
        <span>${esc(statusText)}</span>
      </div>`;
    }).join("");

    return `<div class="town-l21-orders" role="region" aria-label="订单清单 orders 列表卡片">${cards}</div>`;
  }

  function renderDeliveryTableHtml(m, attempt, playback) {
    const orders = m?.townLessonMeta?.orders || [];
    const rows = attempt?.deliveryRows || (() => {
      const deliveries = playback?.event?.state?.town?.deliveries || [];
      return orders.map((addr, idx) => {
        const del = deliveries[idx] || null;
        return {
          index: idx,
          orderAddr: addr,
          deliveredTo: del?.address || null,
          expectedArg: del?.expected ?? null,
          orderMatches: Boolean(del && del.address === addr && del.matched === true),
          statusText: !del
            ? "待投递"
            : del.matched === false
              ? `传参不符（传 ${del.expected}）✗`
              : del.address !== addr
                ? `顺序不符（送至 ${del.address}）✗`
                : "按序送达 ✓"
        };
      });
    })();

    const body = rows.map((row) => `<div>
      <span>orders[${row.index}]</span>
      <strong>${esc(row.orderAddr || "—")}</strong>
      <strong>${esc(row.deliveredTo ? `${row.deliveredTo}（传参 ${row.expectedArg ?? "无"}）` : "未送达")}</strong>
      <b class="${row.orderMatches ? "is-ok" : "is-bad"}">${esc(row.statusText)}</b>
    </div>`).join("");

    const probeRows = (attempt?.fixtureResults || []).map((fx) => `<div>
      <span>隐藏验证</span>
      <strong>${esc(fx.label)}</strong>
      <strong>${esc(fx.deliveredOrder?.length ? fx.deliveredOrder.join(" → ") : "0 次投递")}</strong>
      <b class="${fx.ok ? "is-ok" : "is-bad"}">${fx.ok ? "通过 ✓" : esc(fx.error || "未通过 ✗")}</b>
    </div>`).join("");

    return `<div class="early-call-table" aria-label="订单送达核对表">
      <div class="early-call-head"><span>索引</span><strong>清单地址 orders[i]</strong><strong>实际邮箱与传参</strong><b>核对</b></div>
      ${body}
      ${probeRows}
    </div>`;
  }

  function map(m, state = null, playback = null) {
    const size = 28;
    const leftPad = 24;
    const topPad = 22;
    const rightPad = 8;
    const bottomPad = 8;
    const grid = m?.grid || [];
    const width = (grid[0] || "").length;
    const height = grid.length;
    const rules = root.CodeQuestWorldRules;
    const town = activeTownSnapshot(m, playback, state);
    const actor = resolveActor(m, state, playback);
    const letterCollected = resolveCollectedLetter(m, state, playback);
    const meta = m?.townLessonMeta || {};
    const mailboxAt = new Map((town.mailboxes || []).map((mb) => [`${mb.at.x},${mb.at.y}`, mb]));
    const deliveries = Array.isArray(town.deliveries) ? town.deliveries : [];
    const deliveryByMailbox = new Map(deliveries.map((del) => [del.mailboxId, del]));
    const bridgeSet = new Set((meta.bridges || []).map((b) => `${b.at.x},${b.at.y}`));
    const landmarkMap = new Map((meta.landmarks || []).map((lm) => [`${lm.at.x},${lm.at.y}`, lm.kind]));
    const letterAt = meta.letterAt || m?.targetPositions?.[0] || null;
    const returnAt = meta.returnAt || null;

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

      const mb = mailboxAt.get(key);
      if (mb) {
        const del = deliveryByMailbox.get(mb.id);
        const mismatch = Boolean(mb.delivered && del && del.matched === false);
        const fill = !mb.delivered ? "#6b4728" : mismatch ? "#8f2c38" : "#226b4a";
        const stroke = !mb.delivered ? "#ffd27a" : mismatch ? "#ff8a8a" : "#69f0ae";
        const badge = !mb.delivered ? "信箱" : mismatch ? "错投" : "已达";
        const shortAddr = String(mb.address || "").slice(0, 2);
        return `<g>
          <title>${esc(mb.id)} ${esc(mb.address)}(${x},${y}) ${esc(badge)}</title>
          <rect x="${rx}" y="${ry}" width="${size - 2}" height="${size - 2}" rx="4" fill="${fill}" stroke="${stroke}" stroke-width="1.6"/>
          <text x="${cx}" y="${topPad + y * size + 11}" text-anchor="middle" fill="#ffffff" font-size="8" font-weight="800">${esc(shortAddr)}</text>
          <text x="${cx}" y="${topPad + y * size + 22}" text-anchor="middle" fill="#fff3c4" font-size="7.5" font-weight="800">${esc(mb.delivered ? (mismatch ? "✗" : "✓") : "邮")}</text>
        </g>`;
      }

      if (bridgeSet.has(key)) {
        return `<g><rect x="${rx}" y="${ry}" width="${size - 2}" height="${size - 2}" rx="4" fill="#9c632e" stroke="#ffe09c" stroke-width="1.3"/><text x="${cx}" y="${cy + 3.5}" text-anchor="middle" fill="#fff" font-size="9" font-weight="700">桥</text></g>`;
      }

      if ((letterAt && letterAt.x === x && letterAt.y === y) || tile === "B") {
        const fill = letterCollected ? "#286e56" : "#87632a";
        const stroke = letterCollected ? "#88f0c8" : "#ffd267";
        return `<g><rect x="${rx}" y="${ry}" width="${size - 2}" height="${size - 2}" rx="4" fill="${fill}" stroke="${stroke}" stroke-width="1.4"/><text x="${cx}" y="${cy + 3.5}" text-anchor="middle" fill="#fff" font-size="9" font-weight="800">${letterCollected ? "已" : "信"}</text></g>`;
      }

      if ((returnAt && returnAt.x === x && returnAt.y === y) || tile === "R") {
        return `<g><rect x="${rx}" y="${ry}" width="${size - 2}" height="${size - 2}" rx="4" fill="#5a3d8c" stroke="#c99bff" stroke-width="1.5"/><text x="${cx}" y="${cy + 3.5}" text-anchor="middle" fill="#fff" font-size="9" font-weight="800">R</text></g>`;
      }

      const lmKind = landmarkMap.get(key);
      const badge = lmKind ? LANDMARK_BADGES[lmKind] : null;
      if (badge) {
        return `<g><rect x="${rx}" y="${ry}" width="${size - 2}" height="${size - 2}" rx="4" fill="${badge.fill}" stroke="${badge.stroke}" stroke-width="1"/><text x="${cx}" y="${cy + 3.5}" text-anchor="middle" fill="#fff" font-size="9" font-weight="700">${badge.text}</text></g>`;
      }

      const isStart = tile === "S" || (m?.startOverride?.x === x && m?.startOverride?.y === y);
      const isRoad = tile === "s" || isStart;
      const h = rules ? rules.height(m.terrain, { x, y }) : 0;
      const fill = isStart ? "#245478" : isRoad ? "#96723c" : (["#284f49", "#345d44"][h] || "#284f49");
      const stroke = isStart ? 'stroke="#8be5ff" stroke-width="1.4"' : (isRoad ? 'stroke="#ecc47b" stroke-width="0.9"' : "");
      return `<g><rect x="${rx}" y="${ry}" width="${size - 2}" height="${size - 2}" rx="4" fill="${fill}" ${stroke}/>${isStart ? `<text x="${cx}" y="${cy + 3.5}" text-anchor="middle" fill="#cde8ff" font-size="9" font-weight="700">邮</text>` : ""}</g>`;
    })).join("");

    const nx = leftPad + actor.x * size + size / 2;
    const ny = topPad + actor.y * size + size / 2;
    const arrow = ARROWS[actor.dir] || "→";
    const dirName = DIR_LABELS[actor.dir] || "东";
    const deliveredCount = (town.mailboxes || []).filter((mb) => mb.delivered).length;
    const svgW = leftPad + width * size + rightPad;
    const svgH = topPad + height * size + bottomPad;

    return `<svg class="early-map parameter-map" viewBox="0 0 ${svgW} ${svgH}" role="img" aria-label="${esc(m?.townVariantTitle || m?.early?.title || "邮局巷俯视图")}：已送达 ${deliveredCount}/${(town.mailboxes || []).length} 个邮箱，Nova 位于 (${actor.x},${actor.y}) 朝${dirName}">${axisX}${axisY}${cells}<circle cx="${nx}" cy="${ny}" r="9.5" fill="#111d45" stroke="#8be5ff" stroke-width="1.8"/><text x="${nx}" y="${ny + 3.5}" text-anchor="middle" fill="#fff" font-size="10.5" font-weight="800">${arrow}</text></svg><p class="town-l21-caption">邮=邮局起点 S · 信/已=取信处 · 桥=木桥 · 邮箱显示门牌简称与状态（邮=待送 / ✓=按序送达 / ✗=错投）· R=回执台</p>`;
  }

  function renderEvidence(m, attempt) {
    if (!attempt) return "";
    const ev = attempt.listEvidence || {};
    const orderText = (ev.orders || []).join(" → ");
    const delivText = (ev.deliveredAddresses || []).join(" → ") || "无";
    return `<details class="early-result early-evidence-disclosure" ${attempt.success ? "" : "open"}>
      <summary><span>送达记录与清单核对</span><strong>${attempt.success ? "遍历按序达标 ✓" : "继续调整"}</strong></summary>
      <div class="early-evidence-body">
        <p>${esc(attempt.failure || "已通过 for 循环遍历变量 orders 并将地址传入 deliver(addr)，主场景及换序/空清单验证全部通过。")}</p>
        <p>清单顺序：${esc(orderText)} ｜ 实际送达：${esc(delivText)}</p>
        ${renderDeliveryTableHtml(m, attempt, null)}
        <ol class="early-trace">${(attempt.events || []).filter((item) => !item.internalHelper).slice(-14).map((item) => `<li>${esc(item.stepLabel || "邮局")}：${esc(item.message)}</li>`).join("")}</ol>
      </div>
    </details>`;
  }

  function render(m, p, { storage = "", running = false, playback = null, state = null } = {}) {
    ensureBrowserSetup();
    const L = A();
    const d = L.draft(p);
    const gate = root.CodeQuestEvidence.stateGate(p, L.revision);
    const attempt = latestMatchingAttempt(m, p);
    const desc = L.describeProgram(m, d, true);
    const doneCount = [gate.guided, gate.transfer].filter(Boolean).length;
    const trace = observeTrace(m, attempt, playback);

    const codeLines = desc.previewLines.map((entry) => (
      `<span class="${trace.activeLine === entry.line ? "is-active" : ""}">${esc(entry.text) || " "}</span>`
    )).join("");

    return `<div class="early-heading">
        <h2>${esc(m.early.title)}</h2>
        <span class="early-badge">${gate.mastered ? "已掌握" : `第 21 课 · ${esc(m.townVariantTitle || "列表遍历")}`}</span>
      </div>
      <nav class="early-phases" aria-label="本课任务阶段">
        ${[["guided", m.early.phaseLabels[0], gate.guided], ["challenge", m.early.phaseLabels[1], gate.transfer]].map(([phase, label, done], idx) => `
          <button type="button" data-early-action="${phase}" aria-pressed="${p.phase === phase}" ${running || (phase === "challenge" && !gate.guided) ? "disabled" : ""}>
            <span>${idx + 1}</span>${esc(label)}${done ? " ✓" : ""}
          </button>
        `).join("")}
      </nav>
      <p class="early-goal">${esc(m.early.goal)}</p>
      <p class="early-rule foundation-rule">${esc(m.early.rule)}</p>
      ${renderOrderCardsHtml(m, playback, attempt)}
      ${renderDeliveryTableHtml(m, attempt, playback)}
      <div class="parameter-support">
        ${p.phase === "guided" && gate.guided
          ? `<button type="button" class="early-primary" data-early-action="challenge" ${running ? "disabled" : ""}>下一步：${esc(m.early.phaseLabels[1])} →</button>`
          : p.phase === "challenge"
            ? `<div class="early-options"><button type="button" data-early-action="next" ${running ? "disabled" : ""}>${gate.mastered ? "再练一条巷道（可选）" : "换一个等价巷道"}</button></div>`
            : ""}
        <details class="early-help-details">
          <summary>需要帮助？</summary>
          <p><code>for addr in orders:</code> 会依次取出清单里的每个地址变量 <code>addr</code>。先去邮局取信台 <code>collect()</code>，在循环中 <code>go_to_mailbox(addr)</code> + <code>deliver(addr)</code>，最后 <code>return_post_office()</code>。</p>
          <button type="button" data-early-action="hint" ${running || p.hintLevel >= 3 ? "disabled" : ""}>提示 ${Math.min(3, (p.hintLevel || 0) + 1)}</button>
          ${p.hintLevel ? `<p class="early-hint">${esc(m.early.hints[p.hintLevel - 1])}</p>` : ""}
          ${p.assisted ? '<p class="early-feedback">已使用强提示（提示 3 或参考程序）。独立掌握请在迁移阶段“换一个等价巷道”后独立通过。</p>' : ""}
        </details>
        <details class="parameter-code">
          <summary>查看 Python</summary>
          <pre>${codeLines}</pre>
          ${desc.source.includes("?") ? '<p class="early-note">代码里的问号 ? 表示还有遍历方式或投递地址参数未选择。</p>' : ""}
        </details>
        <details class="parameter-overview" open>
          <summary>邮局巷俯视图与邮箱状态</summary>
          ${map(m, state, playback)}
        </details>
        <small class="early-storage">${esc(storage || "自动保存")}</small>
      </div>
      ${renderEvidence(m, attempt)}
      <details class="early-mastery">
        <summary>学习进度 · ${doneCount}/2${gate.mastered ? " · 已掌握" : ""}</summary>
        <ul>
          <li>${gate.guided ? "✓" : "○"} ${esc(m.early.phaseLabels[0])}</li>
          <li>${gate.transfer ? "✓" : "○"} ${esc(m.early.phaseLabels[1])}</li>
        </ul>
      </details>`;
  }

  root.CodeQuestTownLesson21UI = {
    render,
    builder,
    map
  };
})(typeof globalThis !== "undefined" ? globalThis : window);
