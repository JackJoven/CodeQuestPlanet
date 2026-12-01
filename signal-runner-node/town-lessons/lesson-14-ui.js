// 归属工单：07 · 试点第 14 课（布尔组合守城）（第 14 课 · 课程界面 UI）
// PRD 第 5 节对应行：| 14 | 布尔组合 | **守城**：泡泡在射程内**并且**有炮弹才开炮；弹药补给车按时到达 | `balloon_in_range` `has_ammo` | `and` 条件两个分量都被读取；真值表中至少出现“在射程但没弹药”和“有弹药但不在射程”两种情况且都没开炮 | 只判断射程（没弹药也开炮 → 失败）；只判断弹药（浪费弹药 → 后面的泡泡冲进大门） |
(function (root) {
  "use strict";

  const esc = (value) => String(value ?? "").replace(/[&<>"']/g, (c) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[c]);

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

  const LOOP_OPTIONS = Array.from({ length: 12 }, (_, idx) => {
    const n = idx + 1;
    return [String(n), `${n} 拍`];
  });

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

  function map(m, state, playback = null) {
    const size = 28;
    const topPad = 16;
    const rules = root.CodeQuestWorldRules;
    const town = activeTownSnapshot(m, playback, state);
    const nova = playback?.event?.state && Number.isFinite(Number(playback.event.state.x))
      ? { x: Number(playback.event.state.x), y: Number(playback.event.state.y) }
      : (state && Number.isFinite(Number(state.x)) ? { x: Number(state.x), y: Number(state.y) } : m.startOverride);
    const activeCannon = root.CodeQuestTownLesson14.findActiveCannon(town, nova);
    const activeRange = Number(activeCannon?.range ?? 3);

    const pendingDrops = (town.ammoDrops || []).filter((d) => !d.delivered);
    const dropHeader = pendingDrops.length
      ? `补给: ${pendingDrops.map((d) => `${d.cannon}@T${d.tick}(+${d.amount})`).join(" · ")}`
      : "补给已全部到达";

    const cells = m.grid.flatMap((row, y) => [...row].map((tile, x) => {
      if (tile === "_") return "";
      const pt = { x, y };
      const h = rules.height(m.terrain, pt);
      const isRoad = tile === "s";
      const inRange = activeCannon && manhattan(pt, activeCannon.at) <= activeRange;
      const fill = isRoad ? "#c79e54" : ["#26544c", "#4b6944", "#7b7042"][h];
      const stroke = inRange ? 'stroke="#63e6ff" stroke-width="1.5" stroke-dasharray="3 2"' : "";
      const tileTag = tile === "#" ? "岩" : h ? `${h}层` : "";
      const sy = topPad + y * size;
      return `<g><rect x="${x * size + 1}" y="${sy + 1}" width="${size - 2}" height="${size - 2}" rx="4" fill="${fill}" ${stroke}/>${tileTag ? `<text x="${x * size + size / 2}" y="${sy + size / 2 + 3}" text-anchor="middle" fill="#eef9ff" font-size="8">${tileTag}</text>` : ""}</g>`;
    })).join("");

    // Balloon path dots + pending start labels
    const pathOverlay = (town.balloons || []).map((b) => {
      const path = Array.isArray(b.path) ? b.path : [];
      const points = path.map((p) => `${p.x * size + size / 2},${topPad + p.y * size + size / 2}`).join(" ");
      const dots = path.map((p) => `<circle cx="${p.x * size + size / 2}" cy="${topPad + p.y * size + size / 2}" r="2.2" fill="#ffe0eb" opacity="0.72"/>`).join("");
      const first = path[0];
      const startBadge = first && b.status === "pending"
        ? `<text x="${first.x * size + size / 2}" y="${topPad + first.y * size + 12}" text-anchor="middle" fill="#fff5b8" font-size="7.5" font-weight="700">${esc(b.id)}·T${b.spawnTick}</text>`
        : "";
      return `${points ? `<polyline points="${points}" fill="none" stroke="#ff9ebb" stroke-width="1.5" stroke-dasharray="2 3" opacity="0.65"/>` : ""}${dots}${startBadge}`;
    }).join("");

    // Gate marker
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
      return `${aimSvg}<g><rect x="${cx + 2}" y="${cy + 2}" width="${size - 4}" height="${size - 4}" rx="5" fill="${isCurrent ? "#1d4f8f" : "#42506b"}" stroke="${isCurrent ? "#7ae5ff" : "#9aa8c4"}" stroke-width="${isCurrent ? "2" : "1"}"/><text x="${cx + size / 2}" y="${cy + 12}" text-anchor="middle" fill="#fff" font-size="8" font-weight="700">${esc(c.id)}</text><text x="${cx + size / 2}" y="${cy + 22}" text-anchor="middle" fill="#ffe082" font-size="7.5">弹${c.ammo}</text></g>`;
    }).join("");

    // Active balloons
    const activeBalloonsSvg = (town.balloons || []).map((b) => {
      if (b.status !== "active" || !b.at) return "";
      const bx = b.at.x * size + size / 2;
      const by = topPad + b.at.y * size + size / 2;
      return `<g><circle cx="${bx}" cy="${by}" r="8.5" fill="#ff7aa8" stroke="#fff" stroke-width="1.5"/><text x="${bx}" y="${by + 3}" text-anchor="middle" fill="#fff" font-size="7.5" font-weight="800">${esc(b.id)}</text></g>`;
    }).join("");

    // Nova marker
    const novaSvg = `<g><circle cx="${nova.x * size + size / 2}" cy="${topPad + nova.y * size + size / 2}" r="8" fill="#111d45" stroke="#8be5ff" stroke-width="1.8"/><text x="${nova.x * size + size / 2}" y="${topPad + nova.y * size + size / 2 + 3}" text-anchor="middle" fill="#fff" font-size="8" font-weight="700">N</text></g>`;

    const width = m.grid[0].length * size;
    const height = topPad + m.grid.length * size + 4;
    const headerText = `<text x="${width / 2}" y="11" text-anchor="middle" fill="#9cf5c8" font-size="8.5" font-weight="700">${esc(dropHeader)}</text>`;
    return `<svg class="early-map progressive-map" viewBox="0 0 ${width} ${height}" role="img" aria-label="${esc(m.early.title)}俯视图：标出射程虚线框、泡泡怪出发拍与路线、补给拍和大门血量">${headerText}${cells}${pathOverlay}${gateSvg}${cannonsSvg}${activeBalloonsSvg}${novaSvg}</svg><p class="early-map-caption">青色虚线框 = 当前炮塔射程；粉色点 = 泡泡怪路线；门 ♥ = 剩余血量。</p>`;
  }

  function scheduleText(m) {
    const town = m.town;
    const waves = (town.balloons || []).map((b) => `${b.id}(T${b.spawnTick})`).join(" ");
    const drops = (town.ammoDrops || []).map((d) => `T${d.tick}`).join("、");
    return `出怪拍数：${waves} · ${m.townActiveCannonId} 初始 1 发，补给拍：${drops} · 大门血量：${town.gate.hp}`;
  }

  function controls(m, d, running) {
    const off = Boolean(running);
    const f = d.fields;
    const isAlways = f.ruleMode === "always";
    const isSingle = f.connector === "none";
    return `<fieldset class="progressive-controls" aria-label="守城循环与条件设置" ${off ? "disabled" : ""}>
      ${selectField("loopCount", "重复拍数 range(n)", f.loopCount, LOOP_OPTIONS, off, "请选择拍数")}
      ${selectField("ruleMode", "每拍做法", f.ruleMode, MODE_OPTIONS, off, "")}
      ${selectField("leftCond", "条件 1", f.leftCond, COND_OPTIONS, off || isAlways, "请选择")}
      ${selectField("connector", "连接方式", f.connector, CONNECTOR_OPTIONS, off || isAlways, "请选择")}
      ${selectField("rightCond", "条件 2", f.rightCond, COND_OPTIONS, off || isAlways || isSingle, isSingle ? "（单条件不用选）" : "请选择")}
    </fieldset>`;
  }

  function builder(m, p, { running = false, playback = null, state = null, notice = "" } = {}) {
    const L = root.CodeQuestTownLesson14;
    const d = L.draft(p);
    const desc = L.program(m, d, true);
    const event = playback?.event || null;
    const town = activeTownSnapshot(m, playback, state);
    const nova = playback?.event?.state && Number.isFinite(Number(playback.event.state.x))
      ? { x: Number(playback.event.state.x), y: Number(playback.event.state.y) }
      : (state && Number.isFinite(Number(state.x)) ? { x: Number(state.x), y: Number(state.y) } : m.startOverride);
    const cannon = L.findActiveCannon(town, nova);
    const tickNow = playback?.event?.state?.ticks ?? playback?.event?.tick ?? 0;

    const paletteCards = [
      ["guard_loop", "守城循环", "for _ in range(n): 按上方规则", true],
      ["if_fire", "单拍条件", "if 条件: fire() else: wait()", true],
      ["fire", "开炮", "fire() · 消耗 1 发炮弹", false],
      ["wait", "等待", "wait() · 跳过本拍等下一拍", false]
    ];

    const palette = paletteCards.map(([action, name, hint, isLogic]) => (
      `<button class="command-button${isLogic ? " is-logic" : ""}" data-lesson-action="add" data-value="${action}" type="button" ${running || (d.commands.length >= L.LIMIT && d.selected === null) ? "disabled" : ""}><strong>${esc(name)}</strong><small>${esc(hint)}</small></button>`
    )).join("");

    const list = desc.steps.map((step) => {
      const multiline = step.code.includes("\n");
      return `<li data-program-step="${step.id}" class="program-chip${step.commandId === d.selected ? " is-replacing" : ""}${event?.programStep === step.id ? " is-current" : ""}">
        <div class="program-command-summary"><span>${step.index + 1}</span><div><strong>${esc(step.label)}</strong>${multiline ? `<div style="font-family:monospace;font-size:.76rem;line-height:1.45;white-space:pre-wrap;color:#cde8ff;margin-top:2px;">${esc(step.code)}</div>` : ""}</div></div>
        <button class="program-replace" data-lesson-action="select" data-value="${step.commandId}" type="button" ${running ? "disabled" : ""}>替换</button>
        <button class="program-remove" data-lesson-action="remove" data-value="${step.commandId}" type="button" aria-label="移除第 ${step.index + 1} 条" ${running ? "disabled" : ""}>×</button>
      </li>`;
    }).join("");

    const ammoText = cannon ? `${cannon.id} 弹药 ${cannon.ammo}` : "弹药 —";
    const gateText = town.gate ? `大门血量 ${town.gate.hp}/${town.gate.maxHp}` : "";
    const popText = `击破 ${Number(town.poppedCount || 0)}/${m.townRequiredPop}`;
    const stats = `第 ${tickNow} 拍 · ${ammoText} · ${gateText} · ${popText}`;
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
    const summaryText = `击破 ${t.poppedCount ?? 0}/${t.requiredPop ?? 0} · 大门血量 ${t.gateHp ?? 0}/${t.gateMaxHp ?? 2} · 时刻A(${moments.A}) / 时刻B(${moments.B}) / 时刻C(${moments.C})`;
    return `<details class="early-result early-evidence-disclosure">
      <summary><span>运行记录</span><strong>${attempt.success ? "核心证据成立" : "继续调整"}</strong></summary>
      <div class="early-evidence-body">
        <p>${esc(attempt.failure || "本轮守城完成，大门安全守住！")}</p>
        <p>${esc(summaryText)}</p>
        <ol class="early-trace">${(attempt.events || []).slice(-16).map((item) => `<li>${esc(item.stepLabel || "世界")}：${esc(item.message)}</li>`).join("")}</ol>
      </div>
    </details>`;
  }

  function render(m, p, { storage = "", running = false, playback = null, state = null } = {}) {
    const L = root.CodeQuestTownLesson14;
    const d = L.draft(p);
    const gate = root.CodeQuestEvidence.stateGate(p, L.revision);
    const latest = (p.attempts || []).at(-1);
    const attempt = latest?.challengeKey === m.early.key ? latest : null;
    const desc = L.program(m, d, true);

    return `<div class="early-heading"><h2>${esc(m.early.title)}</h2><span class="early-badge">${gate.mastered ? "已掌握" : "第 14 课"}</span></div>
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
        <details class="parameter-code"><summary>查看 Python</summary><pre>${(desc.source || "# 先从上方选好拍数与条件，再点左侧“守城循环”加入程序").split("\n").map((text, i) => `<span class="${playback?.event?.line === i + 1 ? "is-active" : ""}">${esc(text) || " "}</span>`).join("")}</pre>${desc.source.includes("?") ? '<p class="early-note">代码里的问号 ? 表示还有设置没选好，补齐即可运行。</p>' : ""}</details>
        <details class="parameter-overview"><summary>俯视图与出怪/补给时刻表</summary>${map(m, state, playback)}</details>
        <small class="early-storage">${esc(storage || "自动保存")}</small>
      </div>
      ${evidence(attempt)}
      <details class="early-mastery"><summary>学习进度 · ${[gate.guided, gate.transfer].filter(Boolean).length}/2</summary><ul><li>${gate.guided ? "✓" : "○"} ${esc(m.early.phaseLabels[0])}</li><li>${gate.transfer ? "✓" : "○"} ${esc(m.early.phaseLabels[1])}</li></ul></details>`;
  }

  root.CodeQuestTownLesson14UI = { render, builder, map };
})(typeof globalThis !== "undefined" ? globalThis : window);
