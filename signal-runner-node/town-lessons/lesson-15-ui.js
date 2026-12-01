// 归属工单：09 · 阶段 2 其余课（第 15 课：while 循环 · 水塔打水 · 课程界面 UI）
// PRD 第 5 节对应行：| 15 | while | **打水**：水塔没满就一直打 | `pump` `tank_full` | `while not tank_full()` 循环，迭代次数等于剩余容量（含 0 次边界） | 写固定次数；水满还打 |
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

  const CONDITION_OPTIONS = [
    ["not_full", "not tank_full() · 水塔还没满就继续"],
    ["full", "tank_full() · 水塔满了才继续（反例）"],
    ["always", "True · 不检查水位一直打（反例）"]
  ];

  const BODY_OPTIONS = [
    ["pump", "pump() · 给水塔打水 1 次"],
    ["wait", "wait() · 原地等待（不动水位）"]
  ];

  const REPEAT_OPTIONS = Array.from({ length: 8 }, (_, idx) => {
    const n = idx + 1;
    return [String(n), `${n} 次`];
  });

  const LANDMARK_STYLES = {
    canal: { fill: "#1c7aa1", stroke: "#82e5ff", text: "渠" },
    "farm-plot": { fill: "#3c7838", stroke: "#d4f587", text: "田" },
    windmill: { fill: "#466e4c", stroke: "#d5f5b0", text: "风" },
    house: { fill: "#6e4e35", stroke: "#f0b67d", text: "屋" },
    "house-blue": { fill: "#385b7c", stroke: "#9ed7ff", text: "宅" },
    stall: { fill: "#7d4928", stroke: "#ffd267", text: "摊" },
    crates: { fill: "#593f2a", stroke: "#c7955c", text: "箱" },
    pines: { fill: "#1f5438", stroke: "#7cd196", text: "林" }
  };

  function selectField(field, label, value, options, disabled, emptyLabel = "请选择") {
    const opts = emptyLabel ? [["", emptyLabel], ...options] : options;
    return `<label class="progressive-field"><span>${esc(label)}</span><select data-lesson-field="${esc(field)}" aria-label="${esc(label)}" ${disabled ? "disabled" : ""}>${opts.map(([v, t]) => `<option value="${esc(v)}" ${String(value ?? "") === String(v) ? "selected" : ""}>${esc(t)}</option>`).join("")}</select></label>`;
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

  function wellStatus(well, lastFailure, event) {
    const level = Number(well?.level ?? 0);
    const capacity = Number(well?.capacity ?? 5);
    const overflowed = Boolean(
      well?.overflowed
      || (lastFailure?.action === "pump" && lastFailure?.code === "well-overflow")
      || (event?.type === "town-pump" && event?.failure === "well-overflow")
    );
    const full = Boolean(level >= capacity);
    return { level, capacity, full, overflowed };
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
    const well = (town.wells || [])[0] || { id: "W1", at: meta.wellAt, capacity: meta.capacity ?? 5, level: meta.level ?? 0 };
    const wInfo = wellStatus(well, town.lastFailure, playback?.event);
    const pumpSpot = meta.pumpSpot || null;
    const bridgeSet = new Set((meta.bridges || []).map((b) => `${b.at.x},${b.at.y}`));
    const landmarkByCoord = new Map();
    for (const item of meta.landmarks || []) {
      if (item?.at && item?.kind) landmarkByCoord.set(`${item.at.x},${item.at.y}`, item.kind);
    }

    const cells = grid.flatMap((row, y) => [...row].map((tile, x) => {
      if (tile === "_" || tile === " ") return "";
      const key = `${x},${y}`;
      const rx = x * size + 1;
      const ry = y * size + 1;

      if (tile === "~") {
        return `<g>
          <rect x="${rx}" y="${ry}" width="${size - 2}" height="${size - 2}" rx="4" fill="#1b6ca8" stroke="#6cc9ff" stroke-width="0.9"/>
          <text x="${x * size + size / 2}" y="${y * size + 18}" text-anchor="middle" fill="#c7efff" font-size="10" font-weight="700">~</text>
        </g>`;
      }

      if (tile === "#") {
        return `<g>
          <rect x="${rx}" y="${ry}" width="${size - 2}" height="${size - 2}" rx="4" fill="#593f2a" stroke="#c7955c" stroke-width="1"/>
          <text x="${x * size + size / 2}" y="${y * size + 18}" text-anchor="middle" fill="#f6d7a8" font-size="9" font-weight="700">箱</text>
        </g>`;
      }

      const isWell = Boolean(well?.at && well.at.x === x && well.at.y === y);
      if (isWell) {
        const fill = wInfo.overflowed ? "#8f1d2c" : wInfo.full ? "#1c7a56" : "#1d5b8c";
        const stroke = wInfo.overflowed ? "#ff7b89" : wInfo.full ? "#ffd859" : "#7ee6ff";
        const ratioText = wInfo.overflowed ? "溢!" : `${wInfo.level}/${wInfo.capacity}`;
        return `<g>
          <rect x="${rx}" y="${ry}" width="${size - 2}" height="${size - 2}" rx="4" fill="${fill}" stroke="${stroke}" stroke-width="1.6"/>
          <text x="${x * size + size / 2}" y="${y * size + 11}" text-anchor="middle" fill="#ffffff" font-size="7.5" font-weight="800">井</text>
          <text x="${x * size + size / 2}" y="${y * size + 22}" text-anchor="middle" fill="#fff4c4" font-size="7.5" font-weight="800">${esc(ratioText)}</text>
        </g>`;
      }

      const isBridge = bridgeSet.has(key);
      if (isBridge) {
        return `<g>
          <rect x="${rx}" y="${ry}" width="${size - 2}" height="${size - 2}" rx="4" fill="#9c632e" stroke="#ffe09c" stroke-width="1.4"/>
          <text x="${x * size + size / 2}" y="${y * size + 18}" text-anchor="middle" fill="#ffffff" font-size="9.5" font-weight="700">桥</text>
        </g>`;
      }

      const isPumpSpot = Boolean(pumpSpot && pumpSpot.x === x && pumpSpot.y === y);
      if (isPumpSpot) {
        return `<g>
          <rect x="${rx}" y="${ry}" width="${size - 2}" height="${size - 2}" rx="4" fill="#2c5b82" stroke="#80e8ff" stroke-width="1.5" stroke-dasharray="3 2"/>
          <text x="${x * size + size / 2}" y="${y * size + 18}" text-anchor="middle" fill="#e6f9ff" font-size="9" font-weight="700">打</text>
        </g>`;
      }

      const landmarkKind = landmarkByCoord.get(key);
      const landmarkStyle = landmarkKind ? LANDMARK_STYLES[landmarkKind] : null;
      if (landmarkStyle) {
        return `<g>
          <rect x="${rx}" y="${ry}" width="${size - 2}" height="${size - 2}" rx="4" fill="${landmarkStyle.fill}" stroke="${landmarkStyle.stroke}" stroke-width="1"/>
          <text x="${x * size + size / 2}" y="${y * size + 18}" text-anchor="middle" fill="#ffffff" font-size="9.5" font-weight="700">${landmarkStyle.text}</text>
        </g>`;
      }

      const h = rules ? rules.height(m.terrain, { x, y }) : 0;
      const isStart = Boolean(m.startOverride && m.startOverride.x === x && m.startOverride.y === y);
      const isRoad = tile === "s" || tile === "S";
      const fill = isRoad ? "#96723c" : (["#284f49", "#356145", "#47734b"][h] || "#284f49");
      const stroke = isRoad ? 'stroke="#f0cb82" stroke-width="0.9"' : "";
      const label = isStart ? "起" : "";
      return `<g>
        <rect x="${rx}" y="${ry}" width="${size - 2}" height="${size - 2}" rx="4" fill="${fill}" ${stroke}/>
        ${label ? `<text x="${x * size + size / 2}" y="${y * size + 18}" text-anchor="middle" fill="#bfe2ff" font-size="9" font-weight="700">${label}</text>` : ""}
      </g>`;
    })).join("");

    const arrow = ARROWS[actor.dir] || "→";
    const dirName = DIR_LABELS[actor.dir] || "东";
    const startDirName = DIR_LABELS[m.startDir] || "东";
    const statusText = wInfo.overflowed
      ? "水塔溢出"
      : wInfo.full
        ? `水塔已满 (${wInfo.level}/${wInfo.capacity})`
        : `水位 ${wInfo.level}/${wInfo.capacity}（还差 ${Math.max(0, wInfo.capacity - wInfo.level)} 次）`;

    return `<svg class="early-map progressive-map" viewBox="0 0 ${width} ${height}" role="img" aria-label="${esc(m.early?.title || "第 15 课")}俯视图：起点朝${startDirName}，${esc(statusText)}，Nova 位于 (${actor.x},${actor.y}) 朝${dirName}">${cells}<circle cx="${actor.x * size + size / 2}" cy="${actor.y * size + size / 2}" r="10" fill="#111d45" stroke="#8be5ff" stroke-width="2"/><text x="${actor.x * size + size / 2}" y="${actor.y * size + size / 2 + 4}" text-anchor="middle" fill="#ffffff" font-size="12" font-weight="700">${arrow}</text></svg>
      <p class="early-map-caption">起点朝${esc(startDirName)} · 起=果园起点 · 桥=木桥 · 打=打水点 · 井(${esc(wInfo.level)}/${esc(wInfo.capacity)})=水塔水位 · 渠/田/风/屋/宅/摊/林/箱=果园水站地标 · 箭头=Nova（${esc(dirName)}）</p>`;
  }

  function controls(m, d, running) {
    const off = Boolean(running);
    const f = d.fields;
    return `<fieldset class="progressive-controls" aria-label="while 循环与打水设置" ${off ? "disabled" : ""}>
      ${selectField("whileCondition", "while 继续条件", f.whileCondition, CONDITION_OPTIONS, off, "请选择条件")}
      ${selectField("whileBody", "while 循环动作", f.whileBody, BODY_OPTIONS, off, "请选择动作")}
      ${selectField("repeatCount", "固定重复次数（仅对比卡片用）", f.repeatCount, REPEAT_OPTIONS, off, "不用固定重复可不选")}
    </fieldset>`;
  }

  function builder(m, p, { running = false, playback = null, state = null, notice = "" } = {}) {
    const L = root.CodeQuestTownLesson15;
    const d = L.draft(p);
    const desc = L.program(m, d, true);
    const limit = Number.isInteger(m?.limit) && m.limit > 0 ? m.limit : L.LIMIT;
    const event = playback?.event || null;
    const town = activeTownSnapshot(m, playback, state);
    const actor = resolveActor(m, state, playback);
    const well = (town.wells || [])[0] || { id: "W1", capacity: m.townLessonMeta?.capacity ?? 5, level: m.townLessonMeta?.level ?? 0 };
    const wInfo = wellStatus(well, town.lastFailure, event);

    const paletteCards = [
      ["move", "前进", "move()", false],
      ["left", "左转", "turn_left()", false],
      ["right", "右转", "turn_right()", false],
      ["pump", "打水", "pump()", false],
      ["repeat_pump", "固定重复", "for _ in range(n): pump()", true],
      ["while_pump", "按水位循环", "while 条件: 动作", true]
    ];

    const palette = paletteCards.map(([action, name, hint, isLogic]) => (
      `<button class="command-button${isLogic ? " is-logic" : ""}" data-lesson-action="add" data-value="${action}" type="button" ${running || (d.commands.length >= limit && d.selected === null) ? "disabled" : ""}><strong>${esc(name)}</strong><small>${esc(hint)}</small></button>`
    )).join("");

    const list = desc.steps.map((step) => {
      const multiline = step.code.includes("\n");
      const isCurrent = event?.programStep === step.id;
      return `<li data-program-step="${step.id}" class="program-chip${step.commandId === d.selected ? " is-replacing" : ""}${isCurrent ? " is-current" : ""}"${isCurrent ? ' aria-current="step"' : ""}>
        <div class="program-command-summary"><span>${step.index + 1}</span><div><strong>${esc(step.label)}</strong>${multiline ? `<div style="font-family:monospace;font-size:.76rem;line-height:1.45;white-space:pre-wrap;color:#cde8ff;margin-top:2px;">${esc(step.code)}</div>` : ""}</div></div>
        <button class="program-replace" data-lesson-action="select" data-value="${step.commandId}" type="button" ${running ? "disabled" : ""}>替换</button>
        <button class="program-remove" data-lesson-action="remove" data-value="${step.commandId}" type="button" aria-label="移除第 ${step.index + 1} 条" ${running ? "disabled" : ""}>×</button>
      </li>`;
    }).join("");

    const wellStateTag = wInfo.overflowed
      ? `${well.id || "W1"} 已溢出 ×`
      : wInfo.full
        ? `${well.id || "W1"} 水位 ${wInfo.level}/${wInfo.capacity} · 已满 ✓`
        : `${well.id || "W1"} 水位 ${wInfo.level}/${wInfo.capacity}（还差 ${Math.max(0, wInfo.capacity - wInfo.level)} 次）`;
    const stats = `${wellStateTag} · Nova (${actor.x},${actor.y}) 朝${DIR_LABELS[actor.dir] || "东"}`;
    const liveMsg = event ? `<p class="parameter-live-flow" role="status">${esc(event.message)}</p>` : "";
    const noticeMsg = notice ? `<p class="early-feedback" role="status">${esc(notice)}</p>` : "";

    return {
      palette,
      list,
      definition: "",
      hideFunctionTab: true,
      functionTabLabel: "水塔循环",
      count: d.commands.length,
      replacing: d.selected !== null,
      undo: Boolean(d.undo || d.commands.length),
      feedback: `<span class="parameter-state" aria-live="polite">${esc(stats)}</span>${liveMsg}${noticeMsg}`
    };
  }

  function renderFixtureTable(fixtureResults) {
    if (!Array.isArray(fixtureResults) || !fixtureResults.length) return "";
    const rows = fixtureResults.map((fx) => {
      const verdict = fx.passed
        ? { cls: "is-ok", text: "通过 ✓" }
        : fx.overflowed || fx.errorCode === "well-overflow"
          ? { cls: "is-bad", text: "溢出 ×" }
          : fx.error
            ? { cls: "is-bad", text: "运行失败 ×" }
            : fx.finalLevel < fx.capacity
              ? { cls: "is-bad", text: `未满 ${fx.finalLevel}/${fx.capacity} ×` }
              : { cls: "is-bad", text: "未检水位 ×" };
      return `<div>
        <span>${esc(fx.label)}</span>
        <strong>${fx.startLevel}/${fx.capacity}</strong>
        <strong>实打 ${fx.actualPumps} / 应 ${fx.expectedPumps} 次</strong>
        <b class="${verdict.cls}">${esc(verdict.text)}</b>
      </div>`;
    }).join("");

    return `<div class="early-call-table" aria-label="多容量隐藏水塔验证结果">
      <div class="early-call-head"><span>验证水塔</span><strong>初始水位</strong><strong>打水次数</strong><b>结果</b></div>
      ${rows}
    </div>`;
  }

  function evidence(attempt) {
    if (!attempt) return "";
    const t = attempt.town || {};
    const statusLabel = attempt.success
      ? "核心证据成立"
      : attempt.worldSuccess
        ? "固定次数未过余量测试"
        : "继续调整";
    const summaryText = `主场景 ${t.wellId || "W1"}：${t.startLevel ?? 0} → ${t.finalLevel ?? 0}/${t.capacity ?? 5} · 实打 ${t.actualPumps ?? 0}/${t.expectedPumps ?? 0} 次 · 检查 tank_full() ${t.tankChecks ?? 0} 次`;
    return `<details class="early-result early-evidence-disclosure">
      <summary><span>运行记录</span><strong>${esc(statusLabel)}</strong></summary>
      <div class="early-evidence-body">
        <p>${esc(attempt.failure || "主水塔与余 0 / 1 / 6 隐藏水塔全部精确注满并在满水时停止！")}</p>
        <p>${esc(summaryText)}</p>
        ${renderFixtureTable(attempt.fixtureResults)}
        <ol class="early-trace">${(attempt.events || []).slice(-16).map((item) => `<li>${esc(item.stepLabel || "世界")}：${esc(item.message)}</li>`).join("")}</ol>
      </div>
    </details>`;
  }

  function render(m, p, { storage = "", running = false, playback = null, state = null } = {}) {
    const L = root.CodeQuestTownLesson15;
    const d = L.draft(p);
    const gate = root.CodeQuestEvidence.stateGate(p, L.revision);
    const latest = (p.attempts || []).at(-1);
    const attempt = latest?.challengeKey === m.early.key ? latest : null;
    const desc = L.program(m, d, true);
    const meta = m.townLessonMeta || {};
    const doneCount = [gate.guided, gate.transfer].filter(Boolean).length;

    return `<div class="early-heading"><h2>${esc(m.early.title)}</h2><span class="early-badge">${gate.mastered ? "已掌握" : "第 15 课 · while"}</span></div>
      <nav class="early-phases" aria-label="本课阶段">${[["guided", m.early.phaseLabels[0], gate.guided], ["challenge", m.early.phaseLabels[1], gate.transfer]].map(([phase, label, done], i) => `<button type="button" data-early-action="${phase}" aria-pressed="${p.phase === phase}" ${running || (phase === "challenge" && !gate.guided) ? "disabled" : ""}><span>${i + 1}</span>${esc(label)}${done ? " ✓" : ""}</button>`).join("")}</nav>
      <p class="early-goal">${esc(m.early.goal)}</p>
      <p class="foundation-rule">${esc(m.early.rule)}</p>
      <p class="early-note">${esc(meta.variantTitle || "")} · 还会同步用你的同一份程序测试「余 0、余 1、余 6」三座隐藏水塔。</p>
      ${controls(m, d, running)}
      <div class="parameter-support">
        ${p.phase === "guided" && gate.guided ? `<button type="button" class="early-primary" data-early-action="challenge" ${running ? "disabled" : ""}>下一步：${esc(m.early.phaseLabels[1])} →</button>` : p.phase === "challenge" ? `<div class="early-options"><button type="button" data-early-action="next" ${running ? "disabled" : ""}>${gate.mastered ? "再练一张（可选）" : "换一个等价版本"}</button></div>` : ""}
        <details class="early-help-details"><summary>需要帮助？</summary>
          <button type="button" data-early-action="hint" ${running || p.hintLevel >= 3 ? "disabled" : ""}>提示 ${Math.min(3, (p.hintLevel || 0) + 1)}</button>
          ${p.hintLevel ? `<p class="early-hint">${esc(m.early.hints[p.hintLevel - 1])}</p>` : ""}
          ${p.assisted ? '<p class="early-feedback">已使用强提示（查看提示 3 或参考程序）。独立掌握请在迁移阶段“换一个等价版本”后不看强提示通过。</p>' : ""}
        </details>
        <details class="parameter-code"><summary>查看 Python</summary><pre>${(desc.source || "# 先选好 while 条件与动作，再点左侧指令卡加入程序").split("\n").map((text, i) => `<span class="${playback?.event?.line === i + 1 ? "is-active" : ""}">${esc(text) || " "}</span>`).join("")}</pre>${desc.source.includes("?") ? '<p class="early-note">代码里的问号 ? 表示还有设置没选好，补齐即可运行。</p>' : ""}</details>
        <details class="parameter-overview"><summary>俯视图与果园水塔状态</summary>${map(m, state, playback)}</details>
        <small class="early-storage">${esc(storage || "自动保存")}</small>
      </div>
      ${evidence(attempt)}
      <details class="early-mastery"><summary>学习进度 · ${doneCount}/2${gate.mastered ? " · 已掌握" : ""}</summary><ul><li>${gate.guided ? "✓" : "○"} ${esc(m.early.phaseLabels[0])}</li><li>${gate.transfer ? "✓" : "○"} ${esc(m.early.phaseLabels[1])}</li></ul>${gate.mastered ? "<p>已掌握：你已用 while not tank_full(): 在全部余量（0 / 1 / 6）下精确完成水塔打水。</p>" : ""}</details>`;
  }

  root.CodeQuestTownLesson15UI = { render, builder, map };
})(typeof globalThis !== "undefined" ? globalThis : window);
