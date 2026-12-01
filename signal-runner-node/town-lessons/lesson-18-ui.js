// 归属工单：11 · 阶段 3（集市经济）（第 18 课：共享预算 · 一本账 · 课程界面 UI）
// PRD 第 5 节对应行：| 18 | 共享预算 | 一本账：买种子花宝石、卖菜挣宝石，钱不够就买不了 | `buy` | 所有收支读写同一个 `gems` 变量，最终值 = 世界宝石数 | 用两个变量分别记，最后对不上 |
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

  const LANDMARK_TAGS = {
    bakery: { fill: "#6e4630", stroke: "#f4b942", text: "烘" },
    windmill: { fill: "#466e4c", stroke: "#d5f5b0", text: "风" },
    house: { fill: "#6e4e35", stroke: "#f0b67d", text: "屋" },
    "house-blue": { fill: "#385b7c", stroke: "#9ed7ff", text: "宅" },
    stall: { fill: "#7d4928", stroke: "#ffd267", text: "摊" },
    crates: { fill: "#593f2a", stroke: "#c7955c", text: "箱" },
    pines: { fill: "#1f5438", stroke: "#7cd196", text: "林" }
  };

  function selectField(field, label, value, options, disabled) {
    return `<label class="parameter-field"><span>${esc(label)}</span><select data-lesson-field="${esc(field)}" aria-label="${esc(label)}" ${disabled ? "disabled" : ""}><option value="">请选择</option>${options.map((opt) => `<option value="${esc(opt.value)}" ${value === opt.value ? "selected" : ""}>${esc(opt.label)}</option>`).join("")}</select></label>`;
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

  function shopCellLabel(shop) {
    const prices = shop?.prices || {};
    const stock = shop?.stock || {};
    if (Object.prototype.hasOwnProperty.call(prices, "seed")) {
      const rem = Number(stock.seed ?? 0);
      return {
        fill: rem > 0 ? "#2b6b4f" : "#525866",
        stroke: rem > 0 ? "#8ef0b8" : "#9ca3af",
        top: "种",
        sub: rem > 0 ? `-${prices.seed}` : "缺"
      };
    }
    if (Object.prototype.hasOwnProperty.call(prices, "bread")) {
      const rem = Number(stock.bread ?? 0);
      return {
        fill: rem > 0 ? "#7c5220" : "#525866",
        stroke: rem > 0 ? "#ffd466" : "#9ca3af",
        top: "卖",
        sub: rem > 0 ? `+${prices.bread}` : "满"
      };
    }
    if (Object.prototype.hasOwnProperty.call(prices, "wood")) {
      const rem = Number(stock.wood ?? 0);
      return {
        fill: rem > 0 ? "#2b5b82" : "#525866",
        stroke: rem > 0 ? "#7de3ff" : "#9ca3af",
        top: "木",
        sub: rem > 0 ? `-${prices.wood}` : "缺"
      };
    }
    return { fill: "#4b5563", stroke: "#cbd5e1", top: "店", sub: "" };
  }

  function map(m, state = null, playback = null) {
    const size = 28;
    const rules = root.CodeQuestWorldRules;
    const grid = m.grid || [];
    const width = (grid[0] || "").length * size;
    const height = grid.length * size;
    const town = activeTownSnapshot(m, playback, state);
    const actor = resolveActor(m, state, playback);
    const meta = m.townLessonMeta || {};
    const shopByCoord = new Map((town.shops || []).map((sh) => [`${sh.at.x},${sh.at.y}`, sh]));
    const bridgeSet = new Set((meta.bridges || []).map((b) => `${b.at.x},${b.at.y}`));
    const stairSet = new Set((meta.stairs || []).flatMap((st) => [
      `${st.from.x},${st.from.y}`,
      `${st.to.x},${st.to.y}`
    ]));
    const landmarkMap = new Map();
    for (const lm of meta.landmarks || []) {
      if (lm?.at && lm?.kind) landmarkMap.set(`${lm.at.x},${lm.at.y}`, lm.kind);
    }

    const cells = grid.flatMap((row, y) => [...row].map((tile, x) => {
      if (tile === "_" || tile === " ") return "";
      const key = `${x},${y}`;
      const rx = x * size + 1;
      const ry = y * size + 1;
      const cx = x * size + size / 2;
      const cy = y * size + size / 2;

      if (tile === "~") {
        return `<g>
          <rect x="${rx}" y="${ry}" width="${size - 2}" height="${size - 2}" rx="4" fill="#1b6ca8" stroke="#6cc9ff" stroke-width="0.9"/>
          <text x="${cx}" y="${y * size + 18}" text-anchor="middle" fill="#c7efff" font-size="10" font-weight="700">~</text>
        </g>`;
      }

      const shop = shopByCoord.get(key);
      if (shop) {
        const tag = shopCellLabel(shop);
        return `<g>
          <rect x="${rx}" y="${ry}" width="${size - 2}" height="${size - 2}" rx="4" fill="${tag.fill}" stroke="${tag.stroke}" stroke-width="1.6"/>
          <text x="${cx}" y="${y * size + 11}" text-anchor="middle" fill="#ffffff" font-size="8" font-weight="800">${esc(tag.top)}</text>
          <text x="${cx}" y="${y * size + 22}" text-anchor="middle" fill="#fff4c4" font-size="8" font-weight="800">${esc(tag.sub)}</text>
        </g>`;
      }

      if (bridgeSet.has(key)) {
        return `<g>
          <rect x="${rx}" y="${ry}" width="${size - 2}" height="${size - 2}" rx="4" fill="#9c632e" stroke="#ffe09c" stroke-width="1.4"/>
          <text x="${cx}" y="${y * size + 18}" text-anchor="middle" fill="#ffffff" font-size="9.5" font-weight="700">桥</text>
        </g>`;
      }

      const lmKind = landmarkMap.get(key);
      if (lmKind && LANDMARK_TAGS[lmKind]) {
        const lm = LANDMARK_TAGS[lmKind];
        return `<g>
          <rect x="${rx}" y="${ry}" width="${size - 2}" height="${size - 2}" rx="4" fill="${lm.fill}" stroke="${lm.stroke}" stroke-width="1"/>
          <text x="${cx}" y="${y * size + 18}" text-anchor="middle" fill="#ffffff" font-size="9.5" font-weight="700">${lm.text}</text>
        </g>`;
      }

      const h = rules ? rules.height(m.terrain, { x, y }) : 0;
      const isStart = tile === "S";
      const isHall = tile === "R";
      const isRoad = tile === "s" || isStart || isHall;
      const isStair = stairSet.has(key);

      let fill = isHall
        ? "#5b3b8c"
        : isStart
          ? "#245478"
          : isRoad
            ? (h >= 1 ? "#8b6d3c" : "#6b5539")
            : (["#284f49", "#356145", "#47734b"][h] || "#284f49");
      let stroke = isHall
        ? 'stroke="#e0b8ff" stroke-width="1.5"'
        : isStart
          ? 'stroke="#8be5ff" stroke-width="1.4"'
          : isStair
            ? 'stroke="#ffe08a" stroke-width="1.2"'
            : isRoad
              ? 'stroke="#d8b578" stroke-width="0.8"'
              : "";
      const text = isHall ? "厅" : isStart ? "起" : isStair ? "阶" : "";

      return `<g>
        <rect x="${rx}" y="${ry}" width="${size - 2}" height="${size - 2}" rx="4" fill="${fill}" ${stroke}/>
        ${text ? `<text x="${cx}" y="${cy + 3.5}" text-anchor="middle" fill="#ffffff" font-size="9" font-weight="700">${text}</text>` : ""}
      </g>`;
    })).join("");

    const arrow = ARROWS[actor.dir] || "→";
    const dirName = DIR_LABELS[actor.dir] || "东";
    const wallet = Number(town.wallet ?? m.town?.wallet ?? 0);
    const inv = town.inventory || {};

    return `<svg class="early-map parameter-map" viewBox="0 0 ${width} ${height}" role="img" aria-label="${esc(m.early?.title || "第 18 课集市广场")}俯视图：实际钱包 ${wallet} 宝石，面包 ${Number(inv.bread || 0)}，Nova 位于 (${actor.x},${actor.y}) 朝${dirName}">${cells}<circle cx="${actor.x * size + size / 2}" cy="${actor.y * size + size / 2}" r="10" fill="#111d45" stroke="#8be5ff" stroke-width="2"/><text x="${actor.x * size + size / 2}" y="${actor.y * size + size / 2 + 4}" text-anchor="middle" fill="#ffffff" font-size="12" font-weight="700">${arrow}</text></svg>
      <p class="early-map-caption">起=广场起点 · 种=S1种子店 · 卖=S2面包收购 · 木=S3木材店 · 桥=木桥 · 阶=石阶 · 厅=总账大厅 R · 箭头=Nova（${esc(dirName)}）</p>`;
  }

  function controls(m, d, running) {
    const L = root.CodeQuestTownLesson18;
    return `<fieldset class="advanced-control-grid" aria-label="共享账本设置" ${running ? "disabled" : ""}>
      ${selectField("ledgerMode", "记账方式", d.ledgerMode, L.LEDGER_MODES, running)}
      ${selectField("buyRule", "买入花销 buy", d.buyRule, L.BUY_RULES, running)}
      ${selectField("sellRule", "卖出收入 sell", d.sellRule, L.SELL_RULES, running)}
    </fieldset>`;
  }

  function liveLedgerSnapshot(m, d, p, playback, state) {
    const town = activeTownSnapshot(m, playback, state);
    const liveVars = playback?.event?.state?.variables;
    const latest = (p.attempts || []).at(-1);
    const currentAttempt = latest?.challengeKey === m.early?.key ? latest : null;

    const wallet = playback?.event
      ? Number(town.wallet ?? 0)
      : (currentAttempt ? Number(currentAttempt.finalWallet ?? town.wallet ?? 0) : Number(town.wallet ?? 0));
    const gems = liveVars && Object.prototype.hasOwnProperty.call(liveVars, "gems")
      ? liveVars.gems
      : (currentAttempt && currentAttempt.finalLedgerGems !== null ? currentAttempt.finalLedgerGems : Number(m.town?.wallet ?? 0));
    const income = liveVars?.income ?? currentAttempt?.finalIncome ?? null;
    const spent = liveVars?.spent ?? currentAttempt?.finalSpent ?? null;
    const inv = playback?.event
      ? (town.inventory || {})
      : (currentAttempt?.town?.inventory || town.inventory || {});

    return { wallet, gems, income, spent, inv, currentAttempt };
  }

  function builder(m, p, { running = false, playback = null, state = null, notice = "" } = {}) {
    const L = root.CodeQuestTownLesson18;
    const d = L.draft(p);
    const desc = L.program(m, d, true);
    const limit = Number.isInteger(m?.limit) && m.limit > 0 ? m.limit : L.DEFAULT_LIMIT;
    const event = playback?.event || null;

    const palette = L.ALLOWED_ACTIONS.map((action) => {
      const info = L.ACTIONS[action];
      const isLogic = info.kind !== "motion";
      const full = d.commands.length >= limit && d.selected === null;
      return `<button type="button" class="command-button${isLogic ? " is-logic" : ""}" data-lesson-action="add" data-value="${esc(action)}" ${running || full ? "disabled" : ""}><strong>${esc(info.label)}</strong><small>${esc(info.code)}</small></button>`;
    }).join("");

    const list = desc.steps.map((step) => {
      const isCurrent = event?.programStep === step.id;
      return `<li data-program-step="${esc(step.id)}" class="program-chip${step.commandId === d.selected ? " is-replacing" : ""}${isCurrent ? " is-current" : ""}" ${isCurrent ? 'aria-current="step"' : ""}>
        <div class="program-command-summary"><span>${step.index + 1}</span><strong>${esc(step.code)}</strong></div>
        <button type="button" class="program-replace" data-lesson-action="select" data-value="${step.commandId}" aria-label="替换第 ${step.index + 1} 条 ${esc(step.code)}" ${running ? "disabled" : ""}>替换</button>
        <button type="button" class="program-remove" data-lesson-action="remove" data-value="${step.commandId}" aria-label="移除第 ${step.index + 1} 条 ${esc(step.code)}" ${running ? "disabled" : ""}>×</button>
      </li>`;
    }).join("");

    const snap = liveLedgerSnapshot(m, d, p, playback, state);
    const splitSummary = d.ledgerMode === "split" && (snap.income !== null || snap.spent !== null)
      ? `（分账 income=${esc(snap.income ?? 0)}, spent=${esc(snap.spent ?? 0)}）`
      : "";
    const invText = `面包 ${Number(snap.inv.bread || 0)} · 种子 ${Number(snap.inv.seed || 0)} · 木材 ${Number(snap.inv.wood || 0)}`;
    const liveFlow = event ? `<p class="parameter-live-flow" role="status">${esc(event.message)}</p>` : "";
    const feedbackNotice = notice ? `<p class="early-feedback" role="status">${esc(notice)}</p>` : "";

    return {
      palette,
      list,
      definition: "",
      hideFunctionTab: true,
      functionTabLabel: "共享账本",
      count: d.commands.length,
      replacing: d.selected !== null,
      undo: Boolean(d.undo || d.commands.length),
      feedback: `<div class="state-counters" aria-live="polite">
        <span>账本变量 <strong>gems = ${esc(snap.gems)}${splitSummary}</strong></span>
        <span>世界钱包 <strong>${esc(snap.wallet)} 宝石</strong>（${esc(invText)}）</span>
      </div>${liveFlow}${feedbackNotice}`
    };
  }

  function renderLedgerTable(m, attempt, playback) {
    const startWallet = Number(m.town?.wallet ?? 0);
    const rows = Array.isArray(attempt?.ledgerRows) ? attempt.ledgerRows : null;

    if (!rows || !rows.length) {
      const liveTown = playback?.event?.state?.town;
      const liveVars = playback?.event?.state?.variables;
      const curWallet = liveTown ? Number(liveTown.wallet ?? startWallet) : startWallet;
      const curGems = liveVars && Object.prototype.hasOwnProperty.call(liveVars, "gems")
        ? liveVars.gems
        : startWallet;
      const purchases = Array.isArray(liveTown?.purchases) ? liveTown.purchases : [];
      const sales = Array.isArray(liveTown?.sales) ? liveTown.sales : [];
      return `<div class="early-call-table" aria-label="gems 账本与实际收支对照表">
        <div class="early-call-head"><span>步骤</span><strong>实际收支与钱包</strong><strong>账本变量 gems</strong><b>核对</b></div>
        <div>
          <span>起点</span>
          <strong>钱包 ${esc(curWallet)} 宝石（买 ${purchases.length} / 卖 ${sales.length}）</strong>
          <strong>gems = ${esc(curGems)}</strong>
          <b class="${curGems === curWallet ? "is-ok" : "is-bad"}">${curGems === curWallet ? "同步" : "偏差"}</b>
        </div>
      </div>`;
    }

    const bodyRows = rows.map((row) => {
      const deltaStr = row.actualDelta > 0
        ? `+${row.actualDelta}`
        : row.actualDelta < 0
          ? `${row.actualDelta}`
          : "0";
      return `<div>
        <span>${esc(row.actionLabel)}</span>
        <strong>变化 ${esc(deltaStr)} → 钱包 ${esc(row.walletAfter)}</strong>
        <strong>${esc(row.ledgerDetail)}</strong>
        <b class="${row.matched ? "is-ok" : "is-bad"}">${esc(row.statusText)}</b>
      </div>`;
    }).join("");

    return `<div class="early-call-table" aria-label="gems 账本与实际收支对照表">
      <div class="early-call-head"><span>交易</span><strong>实际钱包 (purchases/sales)</strong><strong>账本变量 gems</strong><b>对账</b></div>
      ${bodyRows}
    </div>`;
  }

  function evidence(m, attempt) {
    if (!attempt) return "";
    const statusLabel = attempt.success
      ? "一本账对账成立"
      : attempt.worldSuccess
        ? "账本与钱包未对齐"
        : "继续调整路线或预算";
    const purchases = attempt.town?.purchases || [];
    const sales = attempt.town?.sales || [];
    const summary = `买入 ${purchases.length} 笔 · 卖出 ${sales.length} 笔 · 上报 gems=${attempt.reportedGems ?? "未上报"} · 实际钱包=${attempt.finalWallet ?? "—"}`;
    return `<details class="early-result early-evidence-disclosure">
      <summary><span>运行与对账记录</span><strong>${esc(statusLabel)}</strong></summary>
      <div class="early-evidence-body">
        <p>${esc(attempt.failure || "全部集市交易已完成，共享变量 gems 与世界钱包全程保持一致。")}</p>
        <p>${esc(summary)}</p>
        ${renderLedgerTable(m, attempt, null)}
        <ol class="early-trace">${(attempt.events || []).slice(-16).map((item) => `<li>${esc(item.stepLabel || "集市")}：${esc(item.message)}</li>`).join("")}</ol>
      </div>
    </details>`;
  }

  function render(m, p, { storage = "", running = false, playback = null, state = null } = {}) {
    const L = root.CodeQuestTownLesson18;
    const d = L.draft(p);
    const gate = root.CodeQuestEvidence.stateGate(p, L.revision);
    const desc = L.program(m, d, true);
    const event = playback?.event || null;
    const latest = (p.attempts || []).at(-1);
    const attempt = latest?.challengeKey === m.early.key ? latest : null;
    const doneCount = [gate.guided, gate.transfer].filter(Boolean).length;

    return `<div class="early-heading">
        <h2>${esc(m.early.title)}</h2>
        <span class="early-badge">${gate.mastered ? "已掌握" : `第 ${m.lessonNo} 课 · 共享预算`}</span>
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
      ${controls(m, d, running)}
      ${renderLedgerTable(m, attempt, playback)}
      <div class="parameter-support">
        ${p.phase === "guided" && gate.guided
          ? `<button type="button" class="early-primary" data-early-action="challenge" ${running ? "disabled" : ""}>下一步：${esc(m.early.phaseLabels[1])} →</button>`
          : p.phase === "challenge"
            ? `<div class="early-options"><button type="button" data-early-action="next" ${running ? "disabled" : ""}>${gate.mastered ? "再练一张（可选）" : "换一个等价版本"}</button></div>`
            : ""}
        <details class="early-help-details">
          <summary>需要帮助？</summary>
          <p>先在上方设置「一本共享账本」，让 buy 扣除 gems、sell 加上 gems，再编排路线按预算买齐物资并到总账大厅 R 上报。</p>
          <button type="button" data-early-action="hint" ${running || p.hintLevel >= 3 ? "disabled" : ""}>提示 ${Math.min(3, (p.hintLevel || 0) + 1)}</button>
          ${p.hintLevel ? `<p class="early-hint">${esc(m.early.hints[p.hintLevel - 1])}</p>` : ""}
          ${p.assisted ? '<p class="early-feedback">已使用强提示。请到独立集市迁移阶段“换一个等价版本”不看强提示通关以达成已掌握。</p>' : ""}
        </details>
        <details class="parameter-code">
          <summary>查看 Python</summary>
          <pre>${(desc.source || "# 请先设置共享账本并加入指令卡").split("\n").map((lineText, idx) => `<span class="${event?.line === idx + 1 ? "is-active" : ""}">${esc(lineText) || " "}</span>`).join("")}</pre>
        </details>
        <details class="parameter-overview">
          <summary>集市广场俯视图与物价库存</summary>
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
        ${gate.mastered ? "<p>已掌握：你已理解如何用单一共享变量 gems 统一记录全部支出与收入，使代码账本与世界余额始终一致。</p>" : ""}
      </details>`;
  }

  root.CodeQuestTownLesson18UI = { render, builder, map };
})(typeof globalThis !== "undefined" ? globalThis : window);
