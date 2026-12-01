// 归属工单：12 · 阶段 4（规划与协作）（第 25 课 · 二维列表 · 田地规划图 · 课程界面 UI）
(function (root) {
  "use strict";

  const esc = (value) => String(value ?? "").replace(/[&<>"']/g, (char) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[char]);

  const ARROWS = { N: "↑", E: "→", S: "↓", W: "←" };

  function activeTownSnapshot(m, playback, state) {
    return playback?.event?.state?.town || state?.town || m.town || {};
  }

  function resolveActor(m, state, playback) {
    const raw = playback?.event?.state || state || {};
    return {
      x: Number.isFinite(raw.x) ? Number(raw.x) : Number(m.startOverride?.x ?? 0),
      y: Number.isFinite(raw.y) ? Number(raw.y) : Number(m.startOverride?.y ?? 0),
      dir: ARROWS[raw.dir || m.startDir || "E"] || "→"
    };
  }

  function renderSelect(field, label, current, options, disabled) {
    return `<label class="parameter-field">
      <span>${esc(label)}</span>
      <select data-lesson-field="${esc(field)}" aria-label="${esc(label)}" ${disabled ? "disabled" : ""}>
        <option value="">请选择</option>
        ${options.map((opt) => `<option value="${esc(opt.value)}" ${current === opt.value ? "selected" : ""}>${esc(opt.label)}</option>`).join("")}
      </select>
    </label>`;
  }

  function renderBlueprintAndMatrix(L, m, d, running, attempt, town) {
    const s = L.resolveScenarioForMission(m);
    const matrix = L.resolveMatrix(s, d);
    const plots = town?.plots || [];
    const plotByCoord = new Map(plots.map((pl) => [`${pl.at?.x},${pl.at?.y}`, pl]));

    const targetRows = s.targetPlan.map((row, r) => {
      const cells = row.map((val, c) => `<td><span class="matrix-target-cell ${val === 1 ? "is-plant" : "is-fallow"}" title="目标[${r}][${c}]">${val}</span></td>`).join("");
      return `<tr><th>r=${r}</th>${cells}</tr>`;
    }).join("");

    const colHeaders = Array.from({ length: s.cols }, (_, c) => `<th>c=${c}</th>`).join("");

    const studentRows = matrix.map((row, r) => {
      const cells = row.map((val, c) => {
        const want = s.targetPlan[r][c];
        const worldX = s.patchOrigin.x + c;
        const worldY = s.patchOrigin.y + r;
        const livePlot = plotByCoord.get(`${worldX},${worldY}`);
        const liveState = livePlot?.state || "empty";
        let stateHint = "";
        let stateClass = "";
        if (want === 0 && liveState !== "empty") {
          stateHint = "错种";
          stateClass = " is-wrong";
        } else if (want === 1 && liveState === "empty" && attempt) {
          stateHint = "漏种";
          stateClass = " is-missed";
        } else if (want === 1 && liveState !== "empty") {
          stateHint = "已种";
          stateClass = " is-matched";
        }
        const diffMark = val !== want ? " is-diff" : "";
        return `<td>
          <button type="button" class="matrix-edit-cell${val === 1 ? " is-one" : " is-zero"}${diffMark}${stateClass}" data-lesson-action="toggle-cell" data-value="${r}:${c}" aria-label="plan[${r}][${c}] 当前 ${val}（目标 ${want}）" aria-pressed="${val === 1}" ${running ? "disabled" : ""}>
            <strong>${val}</strong>
            <small>${stateHint || (val === 1 ? "种" : "休")}</small>
          </button>
        </td>`;
      }).join("");
      return `<tr><th>r=${r}</th>${cells}</tr>`;
    }).join("");

    let matched = 0;
    let total = 0;
    for (let r = 0; r < s.rows; r += 1) {
      for (let c = 0; c < s.cols; c += 1) {
        total += 1;
        if (matrix[r][c] === s.targetPlan[r][c]) matched += 1;
      }
    }

    return `<section class="parameter-rule-card matrix-workbench" aria-label="二维列表田地规划台">
      <div class="matrix-grids-wrap">
        <div class="matrix-panel">
          <h3>目标规划图（${s.rows} 行 × ${s.cols} 列）</h3>
          <p class="matrix-sub">1 = 需要播种的目标田，0 = 必须留空的休耕格</p>
          <table class="matrix-table target-matrix">
            <thead><tr><th>行＼列</th>${colHeaders}</tr></thead>
            <tbody>${targetRows}</tbody>
          </table>
        </div>
        <div class="matrix-panel">
          <h3>我的二维列表 plan[r][c]（已对齐 ${matched}/${total} 格）</h3>
          <p class="matrix-sub">点击格子切换 0 / 1——表格一改，右侧代码与 3D 田地同步改变</p>
          <table class="matrix-table student-matrix">
            <thead><tr><th>行＼列</th>${colHeaders}</tr></thead>
            <tbody>${studentRows}</tbody>
          </table>
          <div class="matrix-toolbar">
            <button type="button" data-lesson-action="clear-matrix" ${running ? "disabled" : ""}>全部清 0</button>
            <button type="button" data-lesson-action="fill-ones" ${running ? "disabled" : ""}>全部设 1</button>
          </div>
        </div>
      </div>
    </section>`;
  }

  function renderControls(L, d, running) {
    return `<section class="parameter-rule-card" aria-label="二维下标与循环设置">
      <h3>二维下标与循环设置</h3>
      <div class="parameter-fields">
        ${renderSelect("indexOrder", "二维下标顺序", d.indexOrder, L.INDEX_ORDERS, running)}
        ${renderSelect("boundMode", "循环行列边界", d.boundMode, L.BOUND_MODES, running)}
        ${renderSelect("plantRule", "播种判断条件", d.plantRule, L.PLANT_RULES, running)}
      </div>
    </section>`;
  }

  function renderPlotDiagnostics(attempt) {
    if (!attempt || !Array.isArray(attempt.plotResults) || !attempt.plotResults.length) return "";
    const statusLabels = {
      "ok-seeded": "按图播种 ✓",
      "ok-fallow": "保留休耕 ✓",
      overplant: "错种休耕格 ✗",
      missed: "漏种目标格 ✗"
    };
    const rows = attempt.plotResults.map((item) => `<tr>
      <td><code>${esc(item.id)}</code></td>
      <td><code>[${item.row}][${item.col}]</code></td>
      <td>${item.expected}（${item.expected === 1 ? "种" : "休"}）</td>
      <td>${item.studentVal}</td>
      <td>${esc(item.actualState)}</td>
      <td>${esc(statusLabels[item.status] || item.status)}</td>
    </tr>`).join("");

    return `<details class="early-trace-details" ${attempt.mismatchedPlots?.length ? "open" : ""}>
      <summary>田块逐格验收明细 · 错位 ${attempt.mismatchedPlots?.length || 0} 块</summary>
      <table class="data-preview-table">
        <thead><tr><th>田块</th><th>行列下标</th><th>蓝图目标</th><th>我的 plan</th><th>实际状态</th><th>验收判定</th></tr></thead>
        <tbody>${rows}</tbody>
      </table>
    </details>`;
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
    const targetPlan = m.data?.targetPlan || [];

    const plotByCoord = new Map((town.plots || []).map((pl) => [`${pl.at?.x},${pl.at?.y}`, pl]));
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

    const landmarkGlyph = {
      windmill: "风",
      bakery: "烘",
      house: "舍",
      "house-blue": "屋",
      stall: "摊",
      crates: "箱",
      pines: "松"
    };

    const cells = grid.flatMap((row, y) => [...row].map((tile, x) => {
      if (tile === "_" || tile === " ") return "";
      const key = `${x},${y}`;
      const rx = x * size + 1;
      const ry = y * size + 1;
      const elev = rules?.height ? rules.height(m.terrain, { x, y }) : 0;
      const plot = plotByCoord.get(key);
      const isBridge = bridgeSet.has(key);
      const isStair = stairSet.has(key);
      const lmKind = landmarkMap.get(key);

      let fill = tile === "s" ? "#d6b88e" : (tile === "~" ? "#4e9ec4" : (tile === "#" ? "#5d6870" : "#89be72"));
      let stroke = elev >= 2 ? "#e8aa46" : (elev === 1 ? "#a78452" : "#5e874e");
      let mark = "";

      if (tile === "S") {
        fill = "#f3d87a";
        mark = "起";
      } else if (tile === "R") {
        fill = "#c9a6e8";
        mark = "R";
      } else if (isBridge) {
        fill = "#b87a44";
        mark = "桥";
      } else if (plot) {
        const pr = Number(plot.id?.slice(1).split("_")[0]);
        const pc = Number(plot.id?.split("_")[1]);
        const expected = targetPlan?.[pr]?.[pc];
        const planted = plot.state === "seeded" || plot.state === "unripe" || plot.state === "ripe";
        if (planted && expected === 1) {
          fill = "#59ab4c";
          mark = "苗";
        } else if (planted && expected === 0) {
          fill = "#d95b5b";
          mark = "错";
        } else if (!planted && expected === 1) {
          fill = "#b08452";
          stroke = "#ffd166";
          mark = "待";
        } else {
          fill = "#7d5b3b";
          mark = "休";
        }
      } else if (lmKind) {
        fill = lmKind === "pines" ? "#4f8d4e" : "#d8925c";
        mark = landmarkGlyph[lmKind] || "景";
      } else if (isStair) {
        fill = "#cab292";
        mark = "阶";
      }

      const tx = x * size + size / 2;
      const ty = y * size + size / 2 + 4;
      const labelEl = mark ? `<text x="${tx}" y="${ty}" text-anchor="middle" font-size="11" font-weight="700" fill="#1d2429">${esc(mark)}</text>` : "";
      return `<rect x="${rx}" y="${ry}" width="${size - 2}" height="${size - 2}" rx="4" fill="${fill}" stroke="${stroke}" stroke-width="${elev > 0 ? 2 : 1}" />${labelEl}`;
    })).join("");

    const ax = actor.x * size + size / 2;
    const ay = actor.y * size + size / 2 + 5;
    return `<svg class="early-map" viewBox="0 0 ${width} ${height}" role="img" aria-label="第 25 课 田地规划图平面图">
      ${cells}
      <circle cx="${actor.x * size + size / 2}" cy="${actor.y * size + size / 2}" r="10" fill="#ffffff" stroke="#18222a" stroke-width="2" />
      <text x="${ax}" y="${ay}" text-anchor="middle" font-size="13" font-weight="800" fill="#18222a">${esc(actor.dir)}</text>
    </svg>`;
  }

  function builder(m, p, { running = false, playback = null, state = null, notice = "" } = {}) {
    const L = root.CodeQuestTownLesson25;
    const d = L.draft(p);
    const desc = L.describeProgram(m, d, true);
    const event = playback?.event || null;
    const limit = Number.isInteger(m?.limit) && m.limit > 0 ? m.limit : L.DEFAULT_LIMIT;
    const full = d.commands.length >= limit && d.selected === null;

    const palette = L.MAIN_ALLOWED.map((action) => {
      const info = L.ACTIONS[action];
      const isLogic = info.kind === "logic";
      return `<button type="button" class="command-button${isLogic ? " is-logic" : ""}" data-lesson-action="add" data-value="${esc(action)}" ${running || full ? "disabled" : ""}><strong>${esc(info.label)}</strong><small>${esc(info.code)}</small></button>`;
    }).join("");

    const list = desc.steps.map((step) => {
      const isSelected = step.stepId === d.selected;
      const isCurrent = event?.programStep === step.id;
      return `<li data-program-step="${esc(step.id)}" class="program-chip${isSelected ? " is-replacing" : ""}${isCurrent ? " is-current" : ""}" ${isCurrent ? 'aria-current="step"' : ""}>
        <div class="program-command-summary"><span>${step.index + 1}</span><strong>${esc(step.code)}</strong></div>
        <button type="button" class="program-replace" data-lesson-action="select" data-value="${step.stepId}" aria-label="替换第 ${step.index + 1} 条 ${esc(step.code)}" ${running ? "disabled" : ""}>替换</button>
        <button type="button" class="program-remove" data-lesson-action="remove" data-value="${step.stepId}" aria-label="移除第 ${step.index + 1} 条 ${esc(step.code)}" ${running ? "disabled" : ""}>×</button>
      </li>`;
    }).join("");

    const town = activeTownSnapshot(m, playback, state);
    const plantedNow = (town.plots || []).filter((pl) => pl.state === "seeded" || pl.state === "unripe" || pl.state === "ripe").length;
    const expectedTotal = (m.data?.expectedIds || []).length;
    const statusHtml = `<div class="state-counters" aria-live="polite">
      <span>田块 <strong>${m.data?.rows || 0} 行 × ${m.data?.cols || 0} 列</strong> · 已播种 <strong>${plantedNow}/${expectedTotal} 块</strong></span>
      <span>下标 <strong>${esc(d.indexOrder || "未选")}</strong> · 边界 <strong>${esc(d.boundMode || "未选")}</strong></span>
    </div>`;
    const liveFlow = event ? `<p class="parameter-live-flow" role="status">${esc(event.message)}</p>` : "";
    const feedbackNotice = notice ? `<p class="early-feedback" role="status">${esc(notice)}</p>` : "";

    return {
      palette,
      list,
      definition: "",
      hideFunctionTab: true,
      count: d.commands.length,
      replacing: d.selected !== null,
      undo: Boolean(d.undo || d.commands.length || Object.keys(d.cells || {}).length),
      feedback: `${statusHtml}${liveFlow}${feedbackNotice}`
    };
  }

  function render(m, p, { running = false, playback = null, state = null } = {}) {
    const L = root.CodeQuestTownLesson25;
    const d = L.draft(p);
    const gate = root.CodeQuestEvidence.stateGate(p, L.revision);
    const desc = L.describeProgram(m, d, true);
    const latest = (p.attempts || []).at(-1);
    const attempt = latest?.challengeKey === m.early.key ? latest : null;
    const town = activeTownSnapshot(m, playback, state);
    const doneCount = [gate.guided, gate.transfer].filter(Boolean).length;

    return `<div class="early-heading">
        <h2>${esc(m.early.title)}</h2>
        <span class="early-badge">${gate.mastered ? "已掌握" : `第 ${m.lessonNo} 课 · ${esc(m.townVariantTitle || "阶段 4 规划")}`}</span>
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
      ${renderBlueprintAndMatrix(L, m, d, running, attempt, town)}
      ${renderControls(L, d, running)}
      ${renderPlotDiagnostics(attempt)}
      <div class="parameter-support">
        ${p.phase === "guided" && (p.hintLevel || 0) > 0 ? `<div class="early-hints">${m.early.hints.slice(0, p.hintLevel).map((h) => `<p>${esc(h)}</p>`).join("")}</div>` : ""}
        <details class="early-trace-details">
          <summary>实时生成的 Python 代码（二维列表 plan 与嵌套循环）</summary>
          <pre class="early-code">${esc(desc.source)}</pre>
        </details>
        <details class="early-trace-details">
          <summary>二维农田平面小地图</summary>
          ${map(m, state, playback)}
        </details>
      </div>
      <details class="early-evidence-summary">
        <summary>学习进度 · ${doneCount}/2${gate.mastered ? " · 已掌握" : ""}</summary>
        <ul>
          <li>${gate.guided ? "✓" : "○"} ${esc(m.early.phaseLabels[0])}</li>
          <li>${gate.transfer ? "✓" : "○"} ${esc(m.early.phaseLabels[1])}</li>
        </ul>
        ${gate.mastered ? "<p>已掌握：你已能够把二维表格 plan[r][c] 与世界中的每一块农田一一对应，并正确设置行列边界！</p>" : ""}
      </details>`;
  }

  root.CodeQuestTownLesson25UI = { render, builder, map };
})(typeof globalThis !== "undefined" ? globalThis : window);
