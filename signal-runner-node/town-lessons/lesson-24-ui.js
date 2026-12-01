// 归属工单：11 · 阶段 3（集市经济）（第 24 课 · 阶段 3 综合 · 集市调度日 · 课程界面 UI）
// PRD 第 5 节对应行：| 24 | 阶段综合 | 集市调度日：清单 + 价目表 + 库存 + 函数 | — | 各项分别有证据 | 缺货时仍派发 |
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
    blacksmith: { fill: "#4a436e", stroke: "#c4b5fd", text: "铁" },
    windmill: { fill: "#466e4c", stroke: "#d5f5b0", text: "风" },
    house: { fill: "#6e4e35", stroke: "#f0b67d", text: "屋" },
    "house-blue": { fill: "#385b7c", stroke: "#9ed7ff", text: "宅" },
    stall: { fill: "#7d4928", stroke: "#ffd267", text: "摊" },
    crates: { fill: "#593f2a", stroke: "#c7955c", text: "箱" },
    pines: { fill: "#1f5438", stroke: "#7cd196", text: "松" }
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

  function shopCellSummary(shop) {
    const stockEntries = Object.entries(shop?.stock || {});
    const totalStock = stockEntries.reduce((sum, [, count]) => sum + Math.max(0, Number(count || 0)), 0);
    const stocked = totalStock > 0;
    return {
      fill: stocked ? "#2b6b4f" : "#525866",
      stroke: stocked ? "#8ef0b8" : "#9ca3af",
      top: shop?.id || "店",
      sub: stocked ? `余${totalStock}` : "缺"
    };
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
    const mailboxByCoord = new Map((town.mailboxes || []).map((mb) => [`${mb.at.x},${mb.at.y}`, mb]));
    const bridgeSet = new Set((meta.bridges || []).map((b) => `${b.at.x},${b.at.y}`));
    const stairSet = new Set((meta.stairs || []).flatMap((st) => [
      `${st.from.x},${st.from.y}`,
      `${st.to.x},${st.to.y}`
    ]));
    const landmarkMap = new Map();
    for (const lm of meta.landmarks || []) {
      if (lm?.at && lm?.kind) landmarkMap.set(`${lm.at.x},${lm.at.y}`, lm.kind);
    }
    for (const tr of meta.trees || []) {
      landmarkMap.set(`${tr.x},${tr.y}`, "pines");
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
        const tag = shopCellSummary(shop);
        return `<g>
          <rect x="${rx}" y="${ry}" width="${size - 2}" height="${size - 2}" rx="4" fill="${tag.fill}" stroke="${tag.stroke}" stroke-width="1.6"/>
          <text x="${cx}" y="${y * size + 11}" text-anchor="middle" fill="#ffffff" font-size="8" font-weight="800">${esc(tag.top)}</text>
          <text x="${cx}" y="${y * size + 22}" text-anchor="middle" fill="#fff4c4" font-size="8" font-weight="800">${esc(tag.sub)}</text>
        </g>`;
      }

      const mailbox = mailboxByCoord.get(key);
      if (mailbox) {
        const delivered = Boolean(mailbox.delivered);
        return `<g>
          <rect x="${rx}" y="${ry}" width="${size - 2}" height="${size - 2}" rx="4" fill="${delivered ? "#7c3aed" : "#475569"}" stroke="${delivered ? "#fde047" : "#cbd5e1"}" stroke-width="1.3"/>
          <text x="${cx}" y="${y * size + 18}" text-anchor="middle" fill="#ffffff" font-size="8.5" font-weight="700">${esc(delivered ? `${mailbox.id}✓` : mailbox.id)}</text>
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
      const isHub = tile === "R";
      const isRoad = tile === "s" || isStart || isHub;
      const isStair = stairSet.has(key);

      const fill = isHub
        ? "#5b3b8c"
        : isStart
          ? "#245478"
          : isRoad
            ? (h >= 1 ? "#8b6d3c" : "#6b5539")
            : (["#284f49", "#356145", "#47734b"][h] || "#284f49");
      const stroke = isHub
        ? 'stroke="#e0b8ff" stroke-width="1.5"'
        : isStart
          ? 'stroke="#8be5ff" stroke-width="1.4"'
          : isStair
            ? 'stroke="#ffe08a" stroke-width="1.2"'
            : isRoad
              ? 'stroke="#d8b578" stroke-width="0.8"'
              : "";
      const text = isHub ? "台" : isStart ? "起" : isStair ? "阶" : "";

      return `<g>
        <rect x="${rx}" y="${ry}" width="${size - 2}" height="${size - 2}" rx="4" fill="${fill}" ${stroke}/>
        ${text ? `<text x="${cx}" y="${cy + 3.5}" text-anchor="middle" fill="#ffffff" font-size="9" font-weight="700">${text}</text>` : ""}
      </g>`;
    })).join("");

    const arrow = ARROWS[actor.dir] || "→";
    const dirName = DIR_LABELS[actor.dir] || "东";
    const wallet = Number(town.wallet ?? m.town?.wallet ?? 0);

    return `<svg class="early-map parameter-map" viewBox="0 0 ${width} ${height}" role="img" aria-label="${esc(m.early?.title || "第 24 课集市调度岛")}俯视图：实际钱包 ${wallet} 宝石，Nova 位于 (${actor.x},${actor.y}) 朝${dirName}">${cells}<circle cx="${actor.x * size + size / 2}" cy="${actor.y * size + size / 2}" r="10" fill="#111d45" stroke="#8be5ff" stroke-width="2"/><text x="${actor.x * size + size / 2}" y="${actor.y * size + size / 2 + 4}" text-anchor="middle" fill="#ffffff" font-size="12" font-weight="700">${arrow}</text></svg>
      <p class="early-map-caption">起=调度出发 · 台=总调度台 R · S1–S3=集市货摊(余量/缺) · M1–M3=邮箱(✓已达) · 桥=木桥 · 阶=石阶 · 烘/铁/风=村舍地标 · Nova（${esc(dirName)}）</p>`;
  }

  function renderFourProofDashboard(attempt) {
    const proofs = attempt?.modules?.proofs || null;
    const items = [
      { key: "listTraversal", title: "列表遍历", sub: "for item in orders 完整遍历", proof: proofs?.listTraversal || null },
      { key: "dictLookup", title: "字典查表", sub: "routes[item] & prices[item]", proof: proofs?.dictLookup || null },
      { key: "fnDispatchWithParam", title: "参数函数派发", sub: "def dispatch_order(item):", proof: proofs?.fnDispatchWithParam || null },
      { key: "stockGuardAndLedger", title: "库存守卫与账本", sub: "缺货零派发 · gems==钱包", proof: proofs?.stockGuardAndLedger || null }
    ];
    const passedCount = proofs ? items.filter((it) => Boolean(it.proof?.ok)).length : 0;
    const cards = items.map((item) => {
      const hasAttempt = Boolean(item.proof);
      const ok = Boolean(item.proof?.ok);
      const badgeClass = !hasAttempt ? "is-pending" : ok ? "is-pass" : "is-fail";
      const mark = !hasAttempt ? "待测" : ok ? "已证明 ✓" : "未通过 ✗";
      const detail = item.proof?.summary || item.sub;
      return `<li class="farm-module-badge ${badgeClass}" data-module-proof="${esc(item.key)}" data-module-status="${!hasAttempt ? "pending" : ok ? "pass" : "fail"}">
        <div class="farm-module-head"><strong>${esc(item.title)}</strong><span>${esc(mark)}</span></div>
        <small>${esc(detail)}</small>
      </li>`;
    }).join("");

    return `<section class="farm-proof-dashboard" aria-label="阶段 3 四项独立证明仪表盘">
      <div class="farm-proof-header">
        <strong>阶段 3 四项独立能力证明仪表盘</strong>
        <span>${proofs ? `当前通过 ${passedCount}/4 项（缺一不可）` : "运行后分别验证 4 项（通过 3/4 也不算过关）"}</span>
      </div>
      <ul class="farm-module-grid">${cards}</ul>
    </section>`;
  }

  function renderScenarioDataCards(m, d, running) {
    const orders = m?.data?.orders || [];
    const prices = m?.data?.prices || {};
    const stock = m?.data?.stock || {};
    const routes = m?.data?.routes || {};
    const itemChoices = Object.keys(routes);

    const dataRows = itemChoices.map((item) => {
      const cnt = Number(stock[item] ?? 0);
      const price = Number(prices[item] ?? 0);
      const rt = routes[item] || {};
      return `<div>
        <span>${esc(item)}</span>
        <strong>${esc(price)} 宝石</strong>
        <strong>库存 ${esc(cnt)} ${cnt <= 0 ? "（缺货）" : ""}</strong>
        <b>${esc(rt.shopId || "")} (${esc(rt.x)}, ${esc(rt.y)})</b>
      </div>`;
    }).join("");

    const orderChips = d.orders.map((name, idx) => `<li class="data-chip">
      <strong>${esc(name)}</strong>
      <span>
        <button type="button" data-lesson-action="order-left" data-value="${idx}" aria-label="${esc(name)} 左移" ${running || idx === 0 ? "disabled" : ""}>←</button>
        <button type="button" data-lesson-action="order-right" data-value="${idx}" aria-label="${esc(name)} 右移" ${running || idx === d.orders.length - 1 ? "disabled" : ""}>→</button>
        <button type="button" data-lesson-action="order-remove" data-value="${idx}" aria-label="移除 ${esc(name)}" ${running ? "disabled" : ""}>×</button>
      </span>
    </li>`).join("");

    const addButtons = itemChoices.map((name) => `<button type="button" data-lesson-action="order-add" data-value="${esc(name)}" ${running ? "disabled" : ""}>+ ${esc(name)}</button>`).join("");

    return `<div class="data-instruction">
        <span>今日集市订单</span>
        <strong>${esc(orders.join(" → ") || "空")}</strong>
      </div>
      <div class="early-call-table" aria-label="集市价目、库存与路线字典">
        <div class="early-call-head"><span>商品</span><strong>prices[item]</strong><strong>stock[item]</strong><b>routes[item]</b></div>
        ${dataRows}
      </div>
      <div class="data-editor" aria-label="我的 orders 列表编辑区">
        <ol class="data-chip-list">${orderChips || '<li class="data-empty">请点下方商品按钮加入今日 orders 清单</li>'}</ol>
        <div class="data-add-list">${addButtons}${d.orders.length ? `<button type="button" data-lesson-action="order-clear" ${running ? "disabled" : ""}>清空清单</button>` : ""}</div>
      </div>`;
  }

  function controls(L, d, running) {
    return `<fieldset class="advanced-control-grid" aria-label="调度规则配置" ${running ? "disabled" : ""}>
      ${selectField("traversalMode", "1. 清单遍历", d.traversalMode, L.TRAVERSAL_MODES, running)}
      ${selectField("lookupMode", "2. 字典查表", d.lookupMode, L.LOOKUP_MODES, running)}
      ${selectField("stockGuard", "3. 库存守卫", d.stockGuard, L.STOCK_GUARDS, running)}
      ${selectField("ledgerMode", "4. 宝石账本", d.ledgerMode, L.LEDGER_MODES, running)}
    </fieldset>`;
  }

  function renderLedgerTable(m, attempt, playback) {
    const rows = Array.isArray(attempt?.ledgerRows) ? attempt.ledgerRows : null;
    if (!rows || !rows.length) {
      const liveTown = playback?.event?.state?.town;
      const liveVars = playback?.event?.state?.variables;
      const curWallet = Number(liveTown?.wallet ?? m?.town?.wallet ?? 0);
      const curGems = liveVars && Object.prototype.hasOwnProperty.call(liveVars, "gems")
        ? liveVars.gems
        : Number(m?.town?.wallet ?? 0);
      const unfilled = Array.isArray(liveVars?.unfilled) ? liveVars.unfilled : [];
      return `<div class="early-call-table" aria-label="集市调度与宝石对账明细">
        <div class="early-call-head"><span>状态</span><strong>世界钱包 (wallet)</strong><strong>账本变量 (gems)</strong><b>缺货清单</b></div>
        <div>
          <span>运行前/中</span>
          <strong>${esc(curWallet)} 宝石</strong>
          <strong>gems = ${esc(curGems)}</strong>
          <b>${esc(unfilled.join("、") || "待调度")}</b>
        </div>
      </div>`;
    }

    const bodyRows = rows.map((row) => `<div>
      <span>#${row.index} ${esc(row.item)}</span>
      <strong>${row.shouldDispatch ? `原库存 ${esc(row.stockBefore)} → 应+${esc(row.expectedDelta)}` : "库存 0（应跳过）"}</strong>
      <strong>${row.dispatched ? (row.shouldDispatch ? `已派发 +${esc(row.priceDelta)}` : "违规派发 !") : "未派发"}</strong>
      <b class="${row.matched ? "is-ok" : "is-bad"}">${esc(row.statusText)}</b>
    </div>`).join("");

    return `<div class="early-call-table" aria-label="集市调度与宝石对账明细">
      <div class="early-call-head"><span>订单项</span><strong>库存与预期</strong><strong>世界执行</strong><b>核对</b></div>
      ${bodyRows}
    </div>`;
  }

  function renderBranchEditor(L, step, branchKey, title, addAction, popAction, clearAction, allowedKeys, running) {
    const items = Array.isArray(step[branchKey]) ? step[branchKey] : [];
    const tokens = items.length
      ? items.map((act, idx) => `<span class="town-loop-body-chip">${idx + 1}. <code>${esc(L.ACTIONS[act]?.label || act)}</code></span>`).join(" ")
      : '<span class="town-loop-body-chip">（待加入分支动作）</span>';
    const addBtns = allowedKeys.map((act) => {
      const info = L.ACTIONS[act];
      return `<button type="button" data-lesson-action="${esc(addAction)}" data-value="${step.id}:${esc(act)}" ${running ? "disabled" : ""}>+${esc(info.label)}</button>`;
    }).join("");
    return `<div class="town-loop-controls">
      <div class="town-loop-body"><strong>${esc(title)}：</strong>${tokens}</div>
      <div class="town-loop-adds">
        ${addBtns}
        <button type="button" data-lesson-action="${esc(popAction)}" data-value="${step.id}" ${running || !items.length ? "disabled" : ""}>退格</button>
        <button type="button" data-lesson-action="${esc(clearAction)}" data-value="${step.id}" ${running || !items.length ? "disabled" : ""}>清空</button>
      </div>
    </div>`;
  }

  function functionEditor(L, m, d, running, event) {
    const fnLimit = Number.isInteger(m?.fnLimit) && m.fnLimit > 0 ? m.fnLimit : L.DEFAULT_FN_LIMIT;
    const selectedFnIndex = d.definition.findIndex((c) => c.id === d.selectedFunction);
    const full = d.definition.length >= fnLimit && d.selectedFunction === null;
    const fnPalette = L.FUNCTION_ALLOWED.map((action) => {
      const info = L.ACTIONS[action];
      return `<button type="button" class="command-button" data-lesson-action="add-function" data-value="${esc(action)}" ${running || full ? "disabled" : ""}><strong>${esc(info.label)}</strong><small>${esc(info.code)}</small></button>`;
    }).join("");

    const chips = d.definition.map((item, index) => {
      const info = L.ACTIONS[item.action];
      const isSelected = item.id === d.selectedFunction;
      const isCurrent = event?.programStep === `fn-${item.id}`;
      const extra = item.action === "stock_if"
        ? `${renderBranchEditor(L, item, "thenBody", "if 有库存时", "fn-then-add", "fn-then-pop", "fn-then-clear", L.FN_THEN_ALLOWED, running)}
           ${renderBranchEditor(L, item, "elseBody", "else 缺货时（绝不派发）", "fn-else-add", "fn-else-pop", "fn-else-clear", L.FN_ELSE_ALLOWED, running)}`
        : "";
      return `<li class="progressive-function-chip${isSelected ? " is-replacing" : ""}${isCurrent ? " is-current" : ""}">
        <span>${index + 1}</span>
        <code>${esc(info.code)}</code>
        <button type="button" class="program-edit-button${isSelected ? " is-active" : ""}" data-lesson-action="select-function" data-value="${item.id}" ${running ? "disabled" : ""}>${isSelected ? "取消" : "替换"}</button>
        <button type="button" class="program-edit-button" data-lesson-action="remove-function" data-value="${item.id}" aria-label="移除蓝图第 ${index + 1} 条" ${running ? "disabled" : ""}>×</button>
        ${extra}
      </li>`;
    }).join("");

    const helperText = selectedFnIndex >= 0
      ? `已选中蓝图第 ${selectedFnIndex + 1} 条，点上方卡片替换（再点「取消」退出）。`
      : `定义 def ${L.FUNCTION_NAME}(item): 建议放入「库存守卫分支」，有货时查路线 → 派发并售卖 → 投递回执 → 减库存记账；缺货时只标记缺货。`;

    return `<fieldset class="parameter-function progressive-function" ${running ? "disabled" : ""}>
      <legend>蓝图 · def ${esc(L.FUNCTION_NAME)}(item): （${d.definition.length} / ${fnLimit}）</legend>
      <p>${esc(helperText)}</p>
      <div class="progressive-function-palette">${fnPalette}</div>
      <ol class="progressive-function-list">${chips || '<li class="is-empty">点上方指令卡，写入 dispatch_order(item) 步骤</li>'}</ol>
      ${d.definition.length ? `<div class="early-options" style="margin-top:10px;"><button type="button" class="inline-button" data-lesson-action="clear-function" ${running ? "disabled" : ""}>清空蓝图</button></div>` : ""}
    </fieldset>`;
  }

  function renderLoopControls(L, step, running) {
    const bodyChips = (step.body || []).map((act, idx) => {
      const info = L.ACTIONS[act] || { label: act, code: act };
      return `<span class="town-loop-body-chip"><code>${esc(info.code)}</code><button type="button" data-lesson-action="loop-body-pop" data-value="${step.stepId}:${idx}" aria-label="删除循环内第 ${idx + 1} 步" ${running ? "disabled" : ""}>×</button></span>`;
    }).join("");
    const addButtons = L.LOOP_BODY_ALLOWED.map((act) => {
      const info = L.ACTIONS[act];
      return `<button type="button" data-lesson-action="loop-body-add" data-value="${step.stepId}:${esc(act)}" ${running || step.body.length >= 6 ? "disabled" : ""}>+${esc(info.label)}</button>`;
    }).join("");
    return `<div class="town-loop-controls">
      <div class="town-loop-body">${bodyChips || '<span class="town-loop-body-chip">（循环体为空）</span>'}</div>
      <div class="town-loop-adds">${addButtons}</div>
    </div>`;
  }

  function builder(m, p, { running = false, playback = null, state = null, notice = "" } = {}) {
    const L = root.CodeQuestTownLesson24;
    const d = L.draft(p);
    const desc = L.describeProgram(m, d, true);
    const event = playback?.event || null;
    const mainLimit = Number.isInteger(m?.limit) && m.limit > 0 ? m.limit : L.DEFAULT_MAIN_LIMIT;
    const fnLimit = Number.isInteger(m?.fnLimit) && m.fnLimit > 0 ? m.fnLimit : L.DEFAULT_FN_LIMIT;
    const full = d.commands.length >= mainLimit && d.selected === null;

    const palette = L.MAIN_ALLOWED.map((action) => {
      const info = L.ACTIONS[action];
      const isLogic = info.kind === "logic";
      return `<button type="button" class="command-button${isLogic ? " is-logic" : ""}" data-lesson-action="add" data-value="${esc(action)}" ${running || full ? "disabled" : ""}><strong>${esc(info.label)}</strong><small>${esc(info.code)}</small></button>`;
    }).join("");

    const list = desc.mainSteps.map((step) => {
      const isSelected = step.stepId === d.selected;
      const isCurrent = event?.programStep === step.id || event?.callProgramStep === step.id;
      const extra = step.kind === "for_orders" ? renderLoopControls(L, step, running) : "";
      return `<li data-program-step="${esc(step.id)}" class="program-chip${isSelected ? " is-replacing" : ""}${isCurrent ? " is-current" : ""}" ${isCurrent ? 'aria-current="step"' : ""}>
        <div class="program-command-summary"><span>${step.index + 1}</span><strong>${esc(step.code)}</strong></div>
        <button type="button" class="program-replace" data-lesson-action="select" data-value="${step.stepId}" aria-label="替换第 ${step.index + 1} 条 ${esc(step.code)}" ${running ? "disabled" : ""}>替换</button>
        <button type="button" class="program-remove" data-lesson-action="remove" data-value="${step.stepId}" aria-label="移除第 ${step.index + 1} 条 ${esc(step.code)}" ${running ? "disabled" : ""}>×</button>
        ${extra}
      </li>`;
    }).join("");

    const town = activeTownSnapshot(m, playback, state);
    const liveVars = playback?.event?.state?.variables || {};
    const latest = (p.attempts || []).at(-1);
    const attempt = latest?.challengeKey === m.early?.key ? latest : null;
    const gemsVal = playback?.event && Object.prototype.hasOwnProperty.call(liveVars, "gems")
      ? liveVars.gems
      : (attempt && attempt.finalGems !== null ? attempt.finalGems : Number(m.town?.wallet ?? 0));
    const walletVal = playback?.event ? Number(town.wallet ?? 0) : (attempt ? Number(attempt.finalWallet ?? 0) : Number(town.wallet ?? 0));
    const unfilledVal = playback?.event
      ? (liveVars.unfilled || [])
      : (attempt?.actualUnfilled || []);

    const statusHtml = `<div class="state-counters" aria-live="polite">
      <span>账本 <strong>gems = ${esc(gemsVal)}</strong> · 世界钱包 <strong>${esc(walletVal)} 宝石</strong></span>
      <span>缺货 unfilled = <strong>${esc(unfilledVal.length ? unfilledVal.join("、") : "无")}</strong> · 蓝图 ${d.definition.length}/${fnLimit}</span>
    </div>`;
    const liveFlow = event ? `<p class="parameter-live-flow" role="status">${esc(event.message)}</p>` : "";
    const feedbackNotice = notice ? `<p class="early-feedback" role="status">${esc(notice)}</p>` : "";

    return {
      palette,
      list,
      definition: functionEditor(L, m, d, running, event),
      hideFunctionTab: false,
      functionTabLabel: "蓝图",
      count: d.commands.length,
      replacing: d.selected !== null,
      undo: Boolean(d.undo || d.commands.length || d.definition.length),
      feedback: `${statusHtml}${liveFlow}${feedbackNotice}`
    };
  }

  function evidence(m, attempt) {
    if (!attempt) return "";
    const mods = attempt.modules || {};
    const statusLabel = attempt.success
      ? "阶段 3 四项能力全部成立"
      : attempt.worldSuccess
        ? `能力证明未全通过（${mods.passedCount || 0}/4）`
        : "继续调整调度程序";
    const summary = `已成交：${(attempt.actualFilled || []).join("、") || "无"} · 缺货未派：${(attempt.actualUnfilled || []).join("、") || "无"} · 上报 gems=${attempt.reportedGems ?? "未上报"} · 世界钱包=${attempt.finalWallet ?? 0}`;
    return `<details class="early-result early-evidence-disclosure">
      <summary><span>运行与四项证明记录</span><strong>${esc(statusLabel)}</strong></summary>
      <div class="early-evidence-body">
        <p>${esc(attempt.failure || "列表遍历、字典查表、带参函数派发与缺货守卫共享账本四项均已独立验证通过。")}</p>
        <p>${esc(summary)}</p>
        ${renderLedgerTable(m, attempt, null)}
        <ol class="early-trace">${(attempt.events || []).slice(-16).map((item) => `<li>${esc(item.stepLabel || "集市")}：${esc(item.message)}</li>`).join("")}</ol>
      </div>
    </details>`;
  }

  function render(m, p, { storage = "", running = false, playback = null, state = null } = {}) {
    const L = root.CodeQuestTownLesson24;
    const d = L.draft(p);
    const gate = root.CodeQuestEvidence.stateGate(p, L.revision);
    const desc = L.describeProgram(m, d, true);
    const event = playback?.event || null;
    const latest = (p.attempts || []).at(-1);
    const attempt = latest?.challengeKey === m.early.key ? latest : null;
    const doneCount = [gate.guided, gate.transfer].filter(Boolean).length;

    return `<div class="early-heading">
        <h2>${esc(m.early.title)}</h2>
        <span class="early-badge">${gate.mastered ? "已掌握" : `第 ${m.lessonNo} 课 · ${esc(m.townVariantTitle || "阶段 3 综合")}`}</span>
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
      ${renderFourProofDashboard(attempt)}
      ${renderScenarioDataCards(m, d, running)}
      ${controls(L, d, running)}
      ${renderLedgerTable(m, attempt, playback)}
      <div class="parameter-support">
        ${p.phase === "guided" && gate.guided
          ? `<button type="button" class="early-primary" data-early-action="challenge" ${running ? "disabled" : ""}>下一步：${esc(m.early.phaseLabels[1])} →</button>`
          : p.phase === "challenge"
            ? `<div class="early-options"><button type="button" data-early-action="next" ${running ? "disabled" : ""}>${gate.mastered ? "再练一张（可选）" : "换一张独立岛"}</button></div>`
            : ""}
        <details class="early-help-details">
          <summary>需要帮助？</summary>
          <p>先在上方排好 orders 与 4 项规则；在【蓝图】编写带 stock.get(item, 0) > 0 守卫的 def dispatch_order(item):；最后在【主程序】用 for 循环调用并回 R 上报。</p>
          <button type="button" data-early-action="hint" ${running || p.hintLevel >= 3 ? "disabled" : ""}>提示 ${Math.min(3, (p.hintLevel || 0) + 1)}</button>
          ${p.hintLevel ? `<p class="early-hint">${esc(m.early.hints[p.hintLevel - 1])}</p>` : ""}
          ${p.assisted ? "<p>已使用强提示，本岛仅计已完成；请换一张独立岛独立完成以达到已掌握。</p>" : ""}
        </details>
        <details class="parameter-code">
          <summary>查看 Python</summary>
          <pre>${(desc.source || "# 还没有指令").split("\n").map((lineText, idx) => `<span class="${event?.line === idx + 1 ? "is-active" : ""}">${esc(lineText) || " "}</span>`).join("")}</pre>
        </details>
        <details class="parameter-overview">
          <summary>大集市调度岛俯视图</summary>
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
        ${gate.mastered ? "<p>已掌握：你已将列表、字典、带参函数与库存守卫共享 gems 账本整合为稳健的集市调度系统！</p>" : ""}
      </details>`;
  }

  root.CodeQuestTownLesson24UI = { render, builder, map };
})(typeof globalThis !== "undefined" ? globalThis : window);
