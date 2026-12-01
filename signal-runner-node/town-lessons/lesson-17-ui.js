// 归属工单：11 · 阶段 3（集市经济）（第 17 课 · 变量计数 · 卖面包 · 课程界面 UI）
// PRD 第 5 节对应行：| 17 | 变量计数 | **卖面包**：真的卖出去才让 `sold += 1`；有空货架实验点 | `sell` | 变量只在 `sell` 成功后增加；变量值 = 实际卖出数 | 每次尝试都加 1；变量初值错 |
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

  const LANDMARK_STYLES = {
    bakery: { fill: "#a84a26", stroke: "#ffd267", text: "烤" },
    windmill: { fill: "#466e4c", stroke: "#d5f5b0", text: "风" },
    house: { fill: "#6e4e35", stroke: "#f0b67d", text: "屋" },
    "house-blue": { fill: "#385b7c", stroke: "#9ed7ff", text: "宅" },
    stall: { fill: "#7d4928", stroke: "#ffd267", text: "摊" },
    crates: { fill: "#593f2a", stroke: "#c7955c", text: "箱" },
    pines: { fill: "#1f5438", stroke: "#7cd196", text: "林" },
    canal: { fill: "#1c7aa1", stroke: "#82e5ff", text: "渠" }
  };

  function selectField(field, label, value, values, disabled) {
    return `<label class="parameter-field">${esc(label)}<select data-lesson-field="${esc(field)}" aria-label="${esc(label)}" ${disabled ? "disabled" : ""}><option value="">请选择</option>${values.map((n) => `<option value="${n}" ${value === n ? "selected" : ""}>${n}</option>`).join("")}</select></label>`;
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

  function readPythonSold(playback, state) {
    const liveVars = playback?.event?.state?.variables;
    if (liveVars && Object.prototype.hasOwnProperty.call(liveVars, "sold")) {
      return liveVars.sold;
    }
    const stateVars = state?.variables;
    if (stateVars && Object.prototype.hasOwnProperty.call(stateVars, "sold")) {
      return stateVars.sold;
    }
    return null;
  }

  function readWorldActualSold(townSnapshot) {
    const sales = Array.isArray(townSnapshot?.sales) ? townSnapshot.sales : [];
    return sales.filter((entry) => entry && entry.ok === true).length;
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

    const shopMap = new Map((town.shops || []).map((sh) => [`${sh.at.x},${sh.at.y}`, sh]));
    const initShopMap = new Map((m.town?.shops || []).map((sh) => [`${sh.at.x},${sh.at.y}`, sh]));
    const bridgeSet = new Set((meta.bridges || []).map((b) => `${b.at.x},${b.at.y}`));
    const landmarkMap = new Map((meta.landmarks || []).map((lm) => [`${lm.at.x},${lm.at.y}`, lm.kind]));
    const guildAt = m.guildAt || meta.guildAt;
    const stairs = m.terrain?.stairs || [];

    const cells = grid.flatMap((row, y) => [...row].map((tile, x) => {
      if (tile === "_" || tile === " ") return "";
      const key = `${x},${y}`;
      const rx = x * size + 1;
      const ry = y * size + 1;

      if (tile === "~") {
        return `<g><rect x="${rx}" y="${ry}" width="${size - 2}" height="${size - 2}" rx="4" fill="#1b6ca8" stroke="#6cc9ff" stroke-width="0.9"/><text x="${x * size + size / 2}" y="${y * size + 18}" text-anchor="middle" fill="#c7efff" font-size="10" font-weight="700">~</text></g>`;
      }

      if (tile === "#") {
        return `<g><rect x="${rx}" y="${ry}" width="${size - 2}" height="${size - 2}" rx="4" fill="#593f2a" stroke="#c7955c" stroke-width="1"/><text x="${x * size + size / 2}" y="${y * size + 18}" text-anchor="middle" fill="#f6d7a8" font-size="9" font-weight="700">箱</text></g>`;
      }

      const shop = shopMap.get(key);
      if (shop) {
        const initDemand = Number(initShopMap.get(key)?.stock?.bread ?? shop.stock?.bread ?? 0);
        const curDemand = Number(shop.stock?.bread ?? 0);
        const isInitiallyEmpty = initDemand <= 0;
        const fill = isInitiallyEmpty ? "#49505e" : curDemand > 0 ? "#a84a26" : "#227556";
        const stroke = isInitiallyEmpty ? "#9aa5b8" : curDemand > 0 ? "#ffd267" : "#8ff0c0";
        const tag = isInitiallyEmpty ? "空0" : curDemand > 0 ? `需${curDemand}` : "完";
        return `<g><rect x="${rx}" y="${ry}" width="${size - 2}" height="${size - 2}" rx="4" fill="${fill}" stroke="${stroke}" stroke-width="1.5"/><text x="${x * size + size / 2}" y="${y * size + 11}" text-anchor="middle" fill="#ffffff" font-size="7.5" font-weight="800">${esc(shop.id)}</text><text x="${x * size + size / 2}" y="${y * size + 22}" text-anchor="middle" fill="#fff4c4" font-size="7.5" font-weight="800">${esc(tag)}</text></g>`;
      }

      if (guildAt && guildAt.x === x && guildAt.y === y) {
        return `<g><rect x="${rx}" y="${ry}" width="${size - 2}" height="${size - 2}" rx="4" fill="#55327d" stroke="#d5a8ff" stroke-width="1.6"/><text x="${x * size + size / 2}" y="${y * size + 11}" text-anchor="middle" fill="#ffffff" font-size="8" font-weight="800">R</text><text x="${x * size + size / 2}" y="${y * size + 22}" text-anchor="middle" fill="#f0d9ff" font-size="7" font-weight="700">柜台</text></g>`;
      }

      if (bridgeSet.has(key)) {
        return `<g><rect x="${rx}" y="${ry}" width="${size - 2}" height="${size - 2}" rx="4" fill="#9c632e" stroke="#ffe09c" stroke-width="1.4"/><text x="${x * size + size / 2}" y="${y * size + 18}" text-anchor="middle" fill="#ffffff" font-size="9.5" font-weight="700">桥</text></g>`;
      }

      const lmKind = landmarkMap.get(key);
      const lmStyle = lmKind ? LANDMARK_STYLES[lmKind] : null;
      if (lmStyle) {
        return `<g><rect x="${rx}" y="${ry}" width="${size - 2}" height="${size - 2}" rx="4" fill="${lmStyle.fill}" stroke="${lmStyle.stroke}" stroke-width="1"/><text x="${x * size + size / 2}" y="${y * size + 18}" text-anchor="middle" fill="#ffffff" font-size="9.5" font-weight="700">${lmStyle.text}</text></g>`;
      }

      const h = rules ? rules.height(m.terrain, { x, y }) : 0;
      const isStart = Boolean(m.startOverride && m.startOverride.x === x && m.startOverride.y === y);
      const isRoad = tile === "s" || tile === "S";
      const fill = isRoad ? "#96723c" : (["#284f49", "#356145", "#47734b"][h] || "#284f49");
      const stroke = isRoad ? 'stroke="#f0cb82" stroke-width="0.9"' : "";
      const label = isStart ? "起" : "";
      return `<g><rect x="${rx}" y="${ry}" width="${size - 2}" height="${size - 2}" rx="4" fill="${fill}" ${stroke}/>${label ? `<text x="${x * size + size / 2}" y="${y * size + 18}" text-anchor="middle" fill="#bfe2ff" font-size="9" font-weight="700">${label}</text>` : ""}</g>`;
    })).join("");

    const stairOverlay = stairs.map((st) => {
      const mx = ((Number(st.from.x) + Number(st.to.x)) / 2 + 0.5) * size;
      const my = ((Number(st.from.y) + Number(st.to.y)) / 2 + 0.5) * size;
      const horiz = st.from.y === st.to.y;
      return `<g><rect x="${mx - (horiz ? 5 : 9)}" y="${my - (horiz ? 9 : 5)}" width="${horiz ? 10 : 18}" height="${horiz ? 18 : 10}" rx="2" fill="#e9bd6b" stroke="#5b3d12" stroke-width="1"/><text x="${mx}" y="${my + 3}" text-anchor="middle" fill="#2c1d07" font-size="7.5" font-weight="800">阶</text></g>`;
    }).join("");

    const arrow = ARROWS[actor.dir] || "→";
    const dirName = DIR_LABELS[actor.dir] || "东";
    const actualSold = readWorldActualSold(town);
    const totalExpected = meta.expectedSold ?? 0;

    return `<svg class="early-map parameter-map" viewBox="0 0 ${width} ${height}" role="img" aria-label="${esc(m.early?.title || "第 17 课")}集市俯视图：实卖 ${actualSold}/${totalExpected} 份，Nova 位于 (${actor.x},${actor.y}) 朝${dirName}">${cells}${stairOverlay}<circle cx="${actor.x * size + size / 2}" cy="${actor.y * size + size / 2}" r="10.5" fill="#111d45" stroke="#8be5ff" stroke-width="2"/><text x="${actor.x * size + size / 2}" y="${actor.y * size + size / 2 + 4}" text-anchor="middle" fill="#ffffff" font-size="11.5" font-weight="700">${arrow}</text></svg>
      <p class="early-map-caption">起=起点 · 需n/完=有需求面包摊 · 空0=空货架摊 · 桥=木桥 · 阶=台阶 · R=公会柜台 · 烤/风/屋/宅/摊/箱/林=集市地标 · Nova（${esc(dirName)}）</p>`;
  }

  function live(playback) {
    const event = playback?.event;
    if (!event) return "";
    const state = event.state || {};
    const vars = state.variables || {};
    const sold = Object.prototype.hasOwnProperty.call(vars, "sold") ? vars.sold : "—";
    const actual = readWorldActualSold(state.town);
    if (event.type === "town-sell") {
      const ok = Boolean(event.town?.ok);
      const label = ok ? `卖出成功 (${esc(event.town?.shopId)})` : `空货架 (${esc(event.town?.shopId)}) · 未卖出`;
      return `<div class="parameter-live-flow" role="status"><b>${label}</b> · sold = ${esc(sold)} · 实际卖出 ${actual}</div>`;
    }
    return `<p class="parameter-live-flow" role="status">${esc(event.message)} · sold = ${esc(sold)} / 实际卖出 ${actual}</p>`;
  }

  function renderCounterPair(soldDisplay, actualSold, wallet, breadLeft) {
    return `<div class="state-counters" aria-live="polite" data-sold-source="variables.sold" data-actual-source="town.sales">
      <span>Python 变量账本<strong>sold = ${esc(soldDisplay)}</strong></span>
      <span>集市实际卖出<strong>${actualSold} 份（${wallet} 宝石 · 余 ${breadLeft} 面包）</strong></span>
    </div>`;
  }

  function builder(m, p, { running = false, playback = null, state = null, notice = "" } = {}) {
    const L = root.CodeQuestTownLesson17;
    const d = L.draft(p);
    const desc = L.program(m, d, true);
    const limit = Number.isInteger(m?.limit) && m.limit > 0 ? m.limit : L.LIMIT;
    const event = playback?.event || null;
    const town = activeTownSnapshot(m, playback, state);

    const cards = [
      ["move", "前进", "move()", false],
      ["left", "左转", "turn_left()", false],
      ["right", "右转", "turn_right()", false],
      ["sell", "卖出面包", 'sell("bread")', true],
      ["report", "报告账本", "report(sold)", true]
    ];

    const palette = cards.map(([action, name, code, isLogic]) => (
      `<button class="command-button${isLogic ? " is-logic" : ""}" data-lesson-action="add" data-value="${action}" type="button" ${running || (d.commands.length >= limit && d.selected === null) ? "disabled" : ""}><strong>${esc(name)}</strong><small>${esc(code)}</small></button>`
    )).join("");

    const list = desc.steps.map((s) => (
      `<li data-program-step="${s.id}" class="program-chip${s.commandId === d.selected ? " is-replacing" : ""}${event?.programStep === s.id ? " is-current" : ""}" ${event?.programStep === s.id ? 'aria-current="step"' : ""}>
        <div class="program-command-summary"><span>${s.index + 1}</span><strong>${esc(s.code)}</strong></div>
        <button class="program-replace" data-lesson-action="select" data-value="${s.commandId}" type="button" aria-label="替换第 ${s.index + 1} 条 ${esc(s.code)}" ${running ? "disabled" : ""}>替换</button>
        <button class="program-remove" data-lesson-action="remove" data-value="${s.commandId}" type="button" aria-label="移除第 ${s.index + 1} 条 ${esc(s.code)}" ${running ? "disabled" : ""}>×</button>
      </li>`
    )).join("");

    const updateLabel = d.updateOn === "success"
      ? "卖出成功后 (if bread_sold:)"
      : d.updateOn === "always"
        ? "每次尝试后 (无条件)"
        : "?";

    const definition = `<fieldset class="parameter-function state-rule" ${running ? "disabled" : ""}>
      <legend>计数工具 · sold</legend>
      <p>先定 sold 初值，再决定什么情况下让 sold 增加以及每次加多少。</p>
      <div class="state-rule-grid">
        ${selectField("initialCount", "sold 初值", d.initialCount, L.VALID_INITIAL_COUNTS, running)}
        <div class="parameter-binding">
          <span>更新时间</span>
          <button type="button" data-lesson-action="update-on" data-value="success" aria-pressed="${d.updateOn === "success"}">卖出成功后</button>
          <button type="button" data-lesson-action="update-on" data-value="always" aria-pressed="${d.updateOn === "always"}">每次尝试后</button>
        </div>
        ${selectField("delta", "每次增加", d.delta, L.VALID_DELTAS, running)}
      </div>
      <div class="parameter-function-body ${event?.programStep === "count-rule" ? "is-executing" : ""}">sold = ${esc(d.initialCount ?? "?")} · ${esc(updateLabel)} + ${esc(d.delta ?? "?")}</div>
    </fieldset>`;

    const rawSold = readPythonSold(playback, state);
    const soldDisplay = rawSold === null || rawSold === undefined ? "—" : rawSold;
    const actualSold = readWorldActualSold(town);
    const wallet = Number(town?.wallet || 0);
    const breadLeft = Number(town?.inventory?.bread ?? 0);

    return {
      palette,
      list,
      definition,
      hideFunctionTab: false,
      functionTabLabel: "计数工具",
      count: d.commands.length,
      replacing: d.selected !== null,
      undo: Boolean(d.undo || d.commands.length),
      feedback: `${renderCounterPair(soldDisplay, actualSold, wallet, breadLeft)}${live(playback)}${notice ? `<p class="early-feedback" role="status">${esc(notice)}</p>` : ""}`
    };
  }

  function render(m, p, { storage = "", running = false, playback = null, state = null } = {}) {
    const L = root.CodeQuestTownLesson17;
    const d = L.draft(p);
    const gate = root.CodeQuestEvidence.stateGate(p, L.revision);
    const description = L.program(m, d, true);
    const event = playback?.event || null;
    const latest = (p.attempts || []).at(-1);
    const attempt = latest?.challengeKey === m.early?.key ? latest : null;
    const town = activeTownSnapshot(m, playback, state);

    const rawSold = readPythonSold(playback, state);
    const soldDisplay = rawSold === null || rawSold === undefined ? "—" : rawSold;
    const actualSold = readWorldActualSold(town);
    const wallet = Number(town?.wallet || 0);
    const breadLeft = Number(town?.inventory?.bread ?? 0);

    const ruleSummary = `当前规则：sold = ${d.initialCount ?? "?"} · ${d.updateOn === "success" ? "仅卖出成功后" : d.updateOn === "always" ? "每次尝试后（含空摊）" : "未选时机"} + ${d.delta ?? "?"}`;

    return `<div class="early-heading"><h2>${esc(m.early.title)}</h2><span class="early-badge">${gate.mastered ? "已掌握" : "第 17 课 · 变量"}</span></div>
      <nav class="early-phases" aria-label="本课任务包">${[["guided", m.early.phaseLabels[0], gate.guided], ["challenge", m.early.phaseLabels[1], gate.transfer]].map(([phase, label, done], index) => `<button type="button" data-early-action="${phase}" aria-pressed="${p.phase === phase}" ${running || (phase === "challenge" && !gate.guided) ? "disabled" : ""}><span>${index + 1}</span>${esc(label)}${done ? " ✓" : ""}</button>`).join("")}</nav>
      <p class="early-goal">${esc(m.early.goal)}</p>
      <p class="foundation-rule">${esc(m.early.rule)}</p>
      <p class="parameter-instruction">先点开下方「计数工具」页签设置变量规则，再回「主程序」编排卖面包路线，最后走到公会柜台 R 执行 report(sold)。</p>
      <p class="early-note">${esc(m.townVariantTitle || "")} · ${esc(ruleSummary)}</p>
      ${renderCounterPair(soldDisplay, actualSold, wallet, breadLeft)}
      <div class="parameter-support">
        ${p.phase === "guided" && gate.guided ? `<button type="button" class="early-primary" data-early-action="challenge" ${running ? "disabled" : ""}>下一步：${esc(m.early.phaseLabels[1])} →</button>` : p.phase === "challenge" ? `<div class="early-options"><button type="button" data-early-action="next" ${running ? "disabled" : ""}>${gate.mastered ? "再练一张（可选）" : "换一个等价版本"}</button></div>` : ""}
        <details class="early-help-details"><summary>需要帮助？</summary>
          <p>务必路过空货架摊位试一次 sell("bread")，再到 R 柜台点 report(sold) 对账。</p>
          <button type="button" data-early-action="hint" ${running || p.hintLevel >= 3 ? "disabled" : ""}>提示 ${Math.min(3, (p.hintLevel || 0) + 1)}</button>
          ${p.hintLevel ? `<p>${esc(m.early.hints[p.hintLevel - 1])}</p>` : ""}
          ${p.assisted ? "<p>用过强提示，请换一张集市独立验证通过以达成掌握。</p>" : ""}
        </details>
        <details class="parameter-code"><summary>查看 Python</summary>
          <pre>${description.source.split("\n").map((line, i) => `<span class="${event?.line === i + 1 ? "is-active" : ""}">${esc(line) || " "}</span>`).join("")}</pre>
          ${description.source.includes("?") ? "<p>问号是未填的计数规则设置，先到「计数工具」页签补齐。</p>" : ""}
        </details>
        <details class="parameter-overview"><summary>集市俯视图</summary>${map(m, state, playback)}</details>
        <small class="early-storage">${esc(storage || "自动保存")}</small>
      </div>
      ${attempt ? `<details class="early-result early-evidence-disclosure"><summary><span>运行记录</span><strong>${attempt.success ? "对账成立" : "继续调整"}</strong></summary><div class="early-evidence-body"><p>${esc(attempt.failure || `对账一致：sold = ${attempt.town?.reportedSold ?? 0}，实际卖出 ${attempt.town?.actualSold ?? 0} 份面包（+${attempt.town?.wallet ?? 0} 宝石）。`)}</p><ol class="early-trace">${(attempt.town?.salesTrace || []).map((item, i) => `<li>尝试 ${i + 1}（${esc(item.shopId)}）· ${item.ok ? "卖出成功" : "空货架未卖出"} · sold ${esc(item.soldBefore)} → ${esc(item.soldAfter)} · 实际 ${item.actualBefore} → ${item.actualAfter}</li>`).join("")}</ol></div></details>` : ""}
      <details class="early-mastery"><summary>学习进度 · ${[gate.guided, gate.transfer].filter(Boolean).length}/2${gate.mastered ? " · 已掌握" : ""}</summary><ul><li>${gate.guided ? "✓" : "○"} ${esc(m.early.phaseLabels[0])}</li><li>${gate.transfer ? "✓" : "○"} ${esc(m.early.phaseLabels[1])}</li></ul></details>`;
  }

  root.CodeQuestTownLesson17UI = { render, builder, map, live };
})(typeof globalThis !== "undefined" ? globalThis : window);
