// 归属工单：09 · 阶段 2 其余课（第 16 课 · 阶段 2 综合 · 自动化农场 · 课程界面 UI）
// PRD 第 5 节对应行：| 16 | 阶段综合 | 自动化农场：盖仓库（函数）、播种（循环）、收割（条件）、打水（while） | — | 四项分别有证据 | 某项缺失被其他项掩盖 |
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
  let assetsInstalled = false;

  function ensureAssets() {
    if (typeof document === "undefined") return;
    if (!assetsInstalled && document.head && !document.getElementById("town-l16-styles")) {
      const style = document.createElement("style");
      style.id = "town-l16-styles";
      style.textContent = `
        .farm-proof-dashboard { margin: 10px 0 12px; padding: 10px 12px; border-radius: 10px; background: rgba(17, 29, 69, 0.72); border: 1px solid rgba(139, 229, 255, 0.25); }
        .farm-proof-header { display: flex; justify-content: space-between; align-items: center; gap: 8px; margin-bottom: 8px; font-size: 0.9rem; }
        .farm-module-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; list-style: none; padding: 0; margin: 0; }
        .farm-module-badge { padding: 8px 10px; border-radius: 8px; border: 1px solid rgba(255,255,255,0.16); background: rgba(255,255,255,0.04); }
        .farm-module-badge.is-pass { border-color: #6ee7b7; background: rgba(16, 185, 129, 0.14); }
        .farm-module-badge.is-fail { border-color: #fda4af; background: rgba(244, 63, 94, 0.15); }
        .farm-module-head { display: flex; justify-content: space-between; align-items: center; gap: 6px; font-size: 0.88rem; }
        .farm-module-badge small { display: block; margin-top: 3px; opacity: 0.86; font-size: 0.76rem; line-height: 1.3; }
        .town-loop-controls { width: 100%; margin-top: 6px; padding-top: 6px; border-top: 1px dashed rgba(255,255,255,0.18); display: flex; flex-direction: column; gap: 5px; font-size: 0.8rem; }
        .town-loop-count, .town-loop-cond, .town-loop-body, .town-loop-adds { display: flex; flex-wrap: wrap; align-items: center; gap: 5px; }
        .town-loop-body-chip { display: inline-flex; align-items: center; gap: 3px; padding: 2px 6px; border-radius: 6px; background: rgba(255,255,255,0.09); }
        @media (max-width: 640px) { .farm-module-grid { grid-template-columns: 1fr; } }
      `;
      document.head.appendChild(style);
    }
    const programList = document.getElementById?.("programList");
    if (programList && programList.dataset?.townL16Guard !== "1") {
      programList.addEventListener("click", (event) => {
        const inControls = event.target?.closest?.(".town-loop-controls");
        if (inControls && !event.target.closest("button[data-lesson-action]")) {
          event.stopPropagation();
        }
      });
      if (programList.dataset) programList.dataset.townL16Guard = "1";
    }
    assetsInstalled = true;
  }

  function samePoint(a, x, y) {
    return Boolean(a && Number(a.x) === x && Number(a.y) === y);
  }

  function resolveActor(m, state, playback) {
    const live = playback?.event?.state;
    if (live && Number.isInteger(live.x) && Number.isInteger(live.y)) {
      return {
        x: live.x,
        y: live.y,
        dir: live.directionName || m.startDir || "E"
      };
    }
    if (state && Number.isInteger(state.x) && Number.isInteger(state.y)) {
      return {
        x: state.x,
        y: state.y,
        dir: state.dir || state.directionName || m.startDir || "E"
      };
    }
    return {
      x: Number(m.startOverride?.x ?? 0),
      y: Number(m.startOverride?.y ?? 0),
      dir: m.startDir || "E"
    };
  }

  function resolveTownSnapshot(m, state, playback) {
    const liveTown = playback?.event?.state?.town;
    const stateTown = state?.town;
    const srcTown = liveTown || stateTown || m.town || {};
    return {
      sites: Array.isArray(srcTown.sites) ? srcTown.sites : (m.town?.sites || []),
      plots: Array.isArray(srcTown.plots) ? srcTown.plots : (m.town?.plots || []),
      wells: Array.isArray(srcTown.wells) ? srcTown.wells : (m.town?.wells || [])
    };
  }

  function plotVisual(plot, seedSet) {
    const isSeed = seedSet.has(plot.id);
    if (plot.state === "wasted") {
      return { fill: "#6f4f42", stroke: "#ff8c7a", text: "枯" };
    }
    if (plot.state === "harvested") {
      return { fill: "#385b42", stroke: "#b7f0a6", text: "收" };
    }
    if (plot.state === "seeded") {
      return { fill: "#286e46", stroke: "#8ff0c0", text: "苗" };
    }
    if (plot.ripe || plot.state === "ripe") {
      return { fill: "#8c6919", stroke: "#ffe070", text: "熟" };
    }
    if (plot.state === "unripe") {
      return { fill: "#2f6b47", stroke: "#7de09e", text: "青" };
    }
    return { fill: isSeed ? "#6b4827" : "#5e4327", stroke: "#deb278", text: "空" };
  }

  function siteVisual(site) {
    const count = Array.isArray(site?.parts) ? site.parts.length : 0;
    if (count >= 3) {
      return { fill: "#2c6b4e", stroke: "#8ff0c0", text: "仓✓" };
    }
    if (count > 0) {
      return { fill: "#7a5b28", stroke: "#ffd267", text: `仓${count}` };
    }
    return { fill: "#5f4938", stroke: "#e4b27a", text: site.id };
  }

  function renderFourBadgeDashboard(m, p, attempt) {
    const snap = resolveTownSnapshot(m, null, null);
    const meta = m.townLessonMeta || {};
    const seedCount = (meta.seedPlots || []).length || 3;
    const harvestRipeCount = (meta.harvestPlots || []).filter((pl) => pl.ripe).length || 2;
    const proofs = attempt?.modules?.proofs || null;
    const items = [
      {
        key: "granaryByFn",
        title: "函数仓库",
        sub: `build_granary() · ${(meta.sites || snap.sites || []).length}座`,
        proof: proofs?.granaryByFn || null
      },
      {
        key: "seedingByFor",
        title: "循环播种",
        sub: `for 循环 · ${seedCount}块秧田`,
        proof: proofs?.seedingByFor || null
      },
      {
        key: "harvestByIfRipe",
        title: "条件收割",
        sub: `if is_ripe() · ${harvestRipeCount}块熟麦`,
        proof: proofs?.harvestByIfRipe || null
      },
      {
        key: "wateringByWhile",
        title: "while打水",
        sub: "while + 隐藏 [0/1/4]",
        proof: proofs?.wateringByWhile || null
      }
    ];

    const passedCount = proofs
      ? items.filter((it) => Boolean(it.proof?.ok)).length
      : 0;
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

    return `<section class="farm-proof-dashboard" aria-label="四项核心能力独立检验面板">
      <div class="farm-proof-header">
        <strong>四区能力独立证明仪表盘</strong>
        <span>${proofs ? `当前通过 ${passedCount}/4 项` : "运行后分别验证 4 项（缺一不可）"}</span>
      </div>
      <ul class="farm-module-grid">${cards}</ul>
    </section>`;
  }

  function map(m, state = null, playback = null) {
    const size = 28;
    const grid = m.grid || [];
    const width = (grid[0] || "").length;
    const height = grid.length;
    const meta = m.townLessonMeta || {};
    const actor = resolveActor(m, state, playback);
    const snap = resolveTownSnapshot(m, state, playback);

    const heights = m.terrain?.heights || {};
    const siteMap = new Map(snap.sites.map((st) => [`${st.at.x},${st.at.y}`, st]));
    const plotMap = new Map(snap.plots.map((pl) => [`${pl.at.x},${pl.at.y}`, pl]));
    const wellMap = new Map(snap.wells.map((w) => [`${w.at.x},${w.at.y}`, w]));
    const seedSet = new Set((meta.seedPlots || []).map((pl) => pl.id));
    const bridgeSet = new Set((meta.bridges || []).map((b) => `${b.x},${b.y}`));
    const landmarkMap = new Map((meta.landmarks || []).map((lm) => [`${lm.at.x},${lm.at.y}`, lm]));
    const landmarkEmoji = { windmill: "风", bakery: "坊", house: "屋", "house-blue": "蓝", stall: "摊", crates: "箱" };

    const cells = grid.flatMap((row, y) => [...row].map((tile, x) => {
      if (tile === "_" || tile === " ") return "";
      const key = `${x},${y}`;
      const cx = x * size + size / 2;
      const cy = y * size + size / 2;
      const elev = Number(heights[key] || 0);
      const isStart = samePoint(m.startOverride, x, y);
      const site = siteMap.get(key);
      const plot = plotMap.get(key);
      const well = wellMap.get(key);
      const lm = landmarkMap.get(key);
      const isBridge = bridgeSet.has(key);

      let fill = tile === "~"
        ? "#18679e"
        : isBridge
          ? "#8b5c34"
          : tile === "s"
            ? "#3b5675"
            : elev >= 2
              ? "#344437"
              : "#244c44";
      let stroke = elev === 1
        ? 'stroke="#ffe08a" stroke-width="1.3"'
        : tile === "~"
          ? 'stroke="#6cd3ff" stroke-width="1"'
          : "";
      let label = "";
      let textColor = "#ffffff";

      if (site) {
        const vis = siteVisual(site);
        fill = vis.fill;
        stroke = `stroke="${vis.stroke}" stroke-width="1.5"`;
        label = vis.text;
      } else if (plot) {
        const vis = plotVisual(plot, seedSet);
        fill = vis.fill;
        stroke = `stroke="${vis.stroke}" stroke-width="1.5"`;
        label = `${vis.text}${plot.id.slice(1)}`;
      } else if (well) {
        const full = !well.overflowed && Number(well.level) >= Number(well.capacity);
        fill = well.overflowed ? "#7f2c36" : full ? "#1d6c8f" : "#254d75";
        stroke = well.overflowed
          ? 'stroke="#ff8593" stroke-width="1.6"'
          : full
            ? 'stroke="#7be3ff" stroke-width="1.6"'
            : 'stroke="#9bd4ff" stroke-width="1.4"';
        label = `${well.level}/${well.capacity}`;
      } else if (isBridge) {
        label = "桥";
      } else if (tile === "~") {
        label = "水";
        textColor = "#bfefff";
      } else if (isStart) {
        fill = "#245478";
        stroke = 'stroke="#8be5ff" stroke-width="1.3"';
        label = "起";
      } else if (lm) {
        label = landmarkEmoji[lm.kind] || "景";
        textColor = "#cde6cf";
      } else if (elev === 1) {
        fill = "#4c5942";
        label = "台";
        textColor = "#fff2c6";
      }

      return `<g><rect x="${x * size + 1}" y="${y * size + 1}" width="${size - 2}" height="${size - 2}" rx="4" fill="${fill}" ${stroke}/>${label ? `<text x="${cx}" y="${cy + 3.5}" text-anchor="middle" fill="${textColor}" font-size="9" font-weight="700">${esc(label)}</text>` : ""}</g>`;
    })).join("");

    const arrow = ARROWS[actor.dir] || "→";
    const dirName = DIR_LABELS[actor.dir] || "东";
    const builtSites = snap.sites.filter((st) => (st.parts || []).length === 3).length;
    const seededCount = snap.plots.filter((pl) => seedSet.has(pl.id) && pl.state === "seeded").length;
    const harvestedCount = snap.plots.filter((pl) => !seedSet.has(pl.id) && pl.state === "harvested").length;
    const well = snap.wells[0];
    const wellText = well ? `水塔 ${well.level}/${well.capacity}` : "";
    const aria = `${esc(m.early?.title || "第 16 课自动化农场")}俯视图：仓库 ${builtSites}/${snap.sites.length}，秧田已播 ${seededCount}/${seedSet.size}，熟麦已收 ${harvestedCount}，${wellText}，Nova 位于 (${actor.x},${actor.y}) 朝${dirName}`;

    return `<svg class="early-map foundation-map" viewBox="0 0 ${width * size} ${height * size}" role="img" aria-label="${aria}">${cells}<circle cx="${actor.x * size + size / 2}" cy="${actor.y * size + size / 2}" r="11" fill="#111d45" stroke="#8be5ff" stroke-width="2"/><text x="${actor.x * size + size / 2}" y="${actor.y * size + size / 2 - 1}" text-anchor="middle" fill="#8be5ff" font-size="6.5" font-weight="700">Nova</text><text x="${actor.x * size + size / 2}" y="${actor.y * size + size / 2 + 8}" text-anchor="middle" fill="#ffffff" font-size="10" font-weight="700">${arrow}</text></svg><p class="early-note">仓=仓库工地 · 空/苗=空白秧田 · 熟/青/收/枯=金麦梯田（仅熟可收，误割变枯）· 桥=木桥 · 水=水渠 · 台=高台 · n/m=果园水塔 · Nova（${esc(dirName)} ${arrow}）</p>`;
  }

  function renderPaletteButtons(L, listKeys, activeCount, limit, hasSelection, running) {
    const full = activeCount >= limit && !hasSelection;
    return listKeys.map((action) => {
      const info = L.ACTIONS[action];
      const isLogic = info.kind === "logic";
      return `<button type="button" class="command-button${isLogic ? " is-logic" : ""}" data-lesson-action="add" data-value="${action}" ${running || full ? "disabled" : ""}><strong>${esc(info.label)}</strong><small>${esc(info.code)}</small></button>`;
    }).join("");
  }

  function renderRepeatControls(L, step, running) {
    const bodyChips = (step.body || []).map((act, idx) => {
      const info = L.ACTIONS[act] || { label: act, code: act };
      return `<span class="town-loop-body-chip"><code>${esc(info.code)}</code>${step.body.length > 1 ? `<button type="button" data-lesson-action="repeat-body-pop" data-value="${step.stepId}:${idx}" aria-label="删除循环内第 ${idx + 1} 步" ${running ? "disabled" : ""}>×</button>` : ""}</span>`;
    }).join("");
    const addButtons = L.REPEAT_BODY_ALLOWED.map((act) => {
      const info = L.ACTIONS[act];
      return `<button type="button" data-lesson-action="repeat-body-add" data-value="${step.stepId}:${act}" ${running || step.body.length >= 6 ? "disabled" : ""}>+${esc(info.label)}</button>`;
    }).join("");
    return `<div class="town-loop-controls">
      <div class="town-loop-count">
        <span>次数</span>
        <button type="button" data-lesson-action="repeat-count" data-value="${step.stepId}:dec" aria-label="减少次数" ${running || step.count <= 1 ? "disabled" : ""}>-</button>
        <strong>${step.count}</strong>
        <button type="button" data-lesson-action="repeat-count" data-value="${step.stepId}:inc" aria-label="增加次数" ${running || step.count >= 12 ? "disabled" : ""}>+</button>
      </div>
      <div class="town-loop-body">${bodyChips}</div>
      <div class="town-loop-adds">${addButtons}</div>
    </div>`;
  }

  function renderWhileControls(L, step, running) {
    const condButtons = L.WHILE_CONDITIONS.map((c) => {
      const active = step.cond === c.value;
      return `<button type="button" data-lesson-action="while-cond" data-value="${step.stepId}:${esc(c.value)}" aria-pressed="${active}" ${running ? "disabled" : ""}>${esc(c.label)}</button>`;
    }).join("");
    const bodyChips = (step.body || []).map((act, idx) => {
      const info = L.ACTIONS[act] || { label: act, code: act };
      return `<span class="town-loop-body-chip"><code>${esc(info.code)}</code>${step.body.length > 1 ? `<button type="button" data-lesson-action="while-body-pop" data-value="${step.stepId}:${idx}" aria-label="删除 while 内第 ${idx + 1} 步" ${running ? "disabled" : ""}>×</button>` : ""}</span>`;
    }).join("");
    const addButtons = L.WHILE_BODY_ALLOWED.map((act) => {
      const info = L.ACTIONS[act];
      return `<button type="button" data-lesson-action="while-body-add" data-value="${step.stepId}:${act}" ${running || step.body.length >= L.WHILE_BODY_ALLOWED.length + 2 ? "disabled" : ""}>+${esc(info.label)}</button>`;
    }).join("");
    return `<div class="town-loop-controls">
      <div class="town-loop-cond">${condButtons}</div>
      <div class="town-loop-body">${bodyChips}</div>
      <div class="town-loop-adds">${addButtons}</div>
    </div>`;
  }

  function renderStepList(L, steps, selectedId, event, running) {
    return steps.map((step) => {
      const isSelected = step.stepId === selectedId;
      const isCurrent = event?.programStep === step.id || event?.callProgramStep === step.id;
      const extra = step.kind === "repeat"
        ? renderRepeatControls(L, step, running)
        : step.kind === "while_loop"
          ? renderWhileControls(L, step, running)
          : "";
      return `<li data-program-step="${esc(step.id)}" class="program-chip${isSelected ? " is-replacing" : ""}${isCurrent ? " is-current" : ""}" ${isCurrent ? 'aria-current="step"' : ""}>
        <div class="program-command-summary"><span>${step.index + 1}</span><strong>${esc(step.code)}</strong></div>
        <button type="button" class="program-replace" data-lesson-action="select" data-value="${step.stepId}" aria-label="替换第 ${step.index + 1} 条 ${esc(step.code)}" ${running ? "disabled" : ""}>替换</button>
        <button type="button" class="program-remove" data-lesson-action="remove" data-value="${step.stepId}" aria-label="移除第 ${step.index + 1} 条 ${esc(step.code)}" ${running ? "disabled" : ""}>×</button>
        ${extra}
      </li>`;
    }).join("");
  }

  function functionEditor(L, m, d, running, event) {
    const fnLimit = Number.isInteger(m?.fnLimit) && m.fnLimit > 0 ? m.fnLimit : L.DEFAULT_FN_LIMIT;
    const selectedFnIndex = d.definition.findIndex((c) => c.id === d.selectedFunction);
    const full = d.definition.length >= fnLimit && d.selectedFunction === null;
    const fnPalette = L.FUNCTION_ALLOWED.map((action) => {
      const info = L.ACTIONS[action];
      return `<button type="button" class="command-button" data-lesson-action="add-function" data-value="${action}" ${running || full ? "disabled" : ""}><strong>${esc(info.label)}</strong><small>${esc(info.code)}</small></button>`;
    }).join("");

    const chips = d.definition.map((item, index) => {
      const info = L.ACTIONS[item.action];
      const isSelected = item.id === d.selectedFunction;
      const isCurrent = event?.programStep === `fn-${item.id}`;
      return `<li class="progressive-function-chip${isSelected ? " is-replacing" : ""}${isCurrent ? " is-current" : ""}">
        <span>${index + 1}</span>
        <code>${esc(info.code)}</code>
        <button type="button" class="program-edit-button${isSelected ? " is-active" : ""}" data-lesson-action="select-function" data-value="${item.id}" ${running ? "disabled" : ""}>${isSelected ? "取消" : "替换"}</button>
        <button type="button" class="program-edit-button" data-lesson-action="remove-function" data-value="${item.id}" aria-label="移除蓝图第 ${index + 1} 条" ${running ? "disabled" : ""}>×</button>
      </li>`;
    }).join("");

    const helperText = selectedFnIndex >= 0
      ? `已选中蓝图第 ${selectedFnIndex + 1} 条，点上方指令卡替换（再点「取消」退出）。`
      : "写一次 筑墙 → 盖顶 → 装门，再切回「主程序」走到每座仓库前调用 build_granary()。";

    return `<fieldset class="parameter-function progressive-function" ${running ? "disabled" : ""}>
      <legend>蓝图 · def ${esc(L.FUNCTION_NAME)}(): （${d.definition.length} / ${fnLimit}）</legend>
      <p>${esc(helperText)}</p>
      <div class="progressive-function-palette">${fnPalette}</div>
      <ol class="progressive-function-list">${chips || '<li class="is-empty">点上方指令卡，写入蓝图步骤</li>'}</ol>
      ${d.definition.length ? `<div class="early-options" style="margin-top:10px;"><button type="button" class="inline-button" data-lesson-action="clear-function" ${running ? "disabled" : ""}>清空蓝图</button></div>` : ""}
    </fieldset>`;
  }

  function builder(m, p, { running = false, playback = null, state = null, notice = "" } = {}) {
    ensureAssets();
    const L = root.CodeQuestTownLesson16;
    const d = L.draft(p);
    const desc = L.describeProgram(m, d, true);
    const event = playback?.event || null;
    const mainLimit = Number.isInteger(m?.limit) && m.limit > 0 ? m.limit : L.DEFAULT_MAIN_LIMIT;
    const fnLimit = Number.isInteger(m?.fnLimit) && m.fnLimit > 0 ? m.fnLimit : L.DEFAULT_FN_LIMIT;

    const palette = renderPaletteButtons(
      L,
      L.MAIN_ALLOWED,
      d.commands.length,
      mainLimit,
      d.selected !== null,
      running
    );

    const list = renderStepList(L, desc.mainSteps, d.selected, event, running);

    const snap = resolveTownSnapshot(m, state, playback);
    const meta = m.townLessonMeta || {};
    const seedSet = new Set((meta.seedPlots || []).map((pl) => pl.id));
    const builtSites = snap.sites.filter((st) => (st.parts || []).length === 3).length;
    const seededCount = snap.plots.filter((pl) => seedSet.has(pl.id) && pl.state === "seeded").length;
    const harvestedCount = snap.plots.filter((pl) => !seedSet.has(pl.id) && pl.state === "harvested").length;
    const targetRipe = (meta.harvestPlots || []).filter((pl) => pl.ripe).length;
    const well = snap.wells[0];
    const actor = resolveActor(m, state, playback);
    const statusText = `仓库 ${builtSites}/${snap.sites.length} · 秧田 ${seededCount}/${seedSet.size} · 熟麦 ${harvestedCount}/${targetRipe} · 水塔 ${well ? `${well.level}/${well.capacity}` : "-"} · 蓝图 ${d.definition.length}/${fnLimit} · Nova 朝${DIR_LABELS[actor.dir] || "东"}`;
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
      feedback: `<span class="parameter-state">${esc(statusText)}</span>${liveFlow}${feedbackNotice}`
    };
  }

  function evidence(attempt) {
    if (!attempt) return "";
    const mods = attempt.modules || {};
    const hidden = Array.isArray(mods.hiddenWellChecks) ? mods.hiddenWellChecks : [];
    const hiddenLine = hidden.length
      ? hidden.map((h) => `余${h.remaining}:${h.overflowed ? "溢水" : h.full ? "满" : "未满"}`).join(" · ")
      : "未触发隐藏水位检验";
    const statusLabel = attempt.success
      ? "四项能力全部成立"
      : attempt.worldSuccess
        ? `能力校验未全通过（${mods.passedCount || 0}/4）`
        : "继续调整农场程序";
    const recentEvents = (attempt.events || []).slice(-14);

    return `<details class="early-result early-evidence-disclosure">
      <summary><span>运行与检验记录</span><strong>${esc(statusLabel)}</strong></summary>
      <div class="early-evidence-body">
        <p>${esc(attempt.failure || "仓库函数、for 循环播种、if 条件收割与 while 蓄水四项均已独立验证通过。")}</p>
        <p>隐藏水位 [0/1/4] 检测：${esc(hiddenLine)}</p>
        <ol class="early-trace">${recentEvents.map((item) => `<li>${esc(item.stepLabel || "世界")}：${esc(item.message)}</li>`).join("")}</ol>
      </div>
    </details>`;
  }

  function render(m, p, { storage = "", running = false, playback = null, state = null } = {}) {
    ensureAssets();
    const L = root.CodeQuestTownLesson16;
    const d = L.draft(p);
    const gate = root.CodeQuestEvidence.stateGate(p, L.revision);
    const desc = L.describeProgram(m, d, true);
    const event = playback?.event || null;
    const latest = (p.attempts || []).at(-1);
    const attempt = latest?.challengeKey === m.early.key ? latest : null;
    const doneCount = [gate.guided, gate.transfer].filter(Boolean).length;

    return `<div class="early-heading">
        <h2>${esc(m.early.title)}</h2>
        <span class="early-badge">${gate.mastered ? "已掌握" : `第 ${m.lessonNo} 课 · ${esc(m.townVariantTitle || "阶段 2 综合")}`}</span>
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
      ${renderFourBadgeDashboard(m, p, attempt)}
      <div class="parameter-support">
        ${p.phase === "guided" && gate.guided
          ? `<button type="button" class="early-primary" data-early-action="challenge" ${running ? "disabled" : ""}>下一步：${esc(m.early.phaseLabels[1])} →</button>`
          : p.phase === "challenge"
            ? `<div class="early-options"><button type="button" data-early-action="next" ${running ? "disabled" : ""}>${gate.mastered ? "再练一张（可选）" : "换一张独立岛"}</button></div>`
            : ""}
        <details class="early-help-details">
          <summary>需要帮助？</summary>
          <p>按四区顺序编程：先在【蓝图】定义 build_granary() 盖仓库；再回【主程序】依次用 for 循环播种、for+if 收成熟麦、while not tank_full() 蓄满水塔。</p>
          <button type="button" data-early-action="hint" ${running || p.hintLevel >= 3 ? "disabled" : ""}>提示 ${Math.min(3, (p.hintLevel || 0) + 1)}</button>
          ${p.hintLevel ? `<p>${esc(m.early.hints[p.hintLevel - 1])}</p>` : ""}
          ${p.assisted ? "<p>已使用强提示，本图仅计已完成；请换一张独立岛独立完成以达到已掌握。</p>" : ""}
        </details>
        <details class="parameter-code">
          <summary>查看 Python</summary>
          <pre>${(desc.source || "# 还没有指令").split("\n").map((lineText, idx) => `<span class="${event?.line === idx + 1 ? "is-active" : ""}">${esc(lineText) || " "}</span>`).join("")}</pre>
        </details>
        <details class="parameter-overview">
          <summary>四区自动化农场俯视图</summary>
          ${map(m, state, playback)}
        </details>
        <small class="early-storage">${esc(storage || "自动保存")}</small>
      </div>
      ${evidence(attempt)}
      <details class="early-mastery">
        <summary>学习进度 · ${doneCount}/2${gate.mastered ? " · 已掌握" : ""}</summary>
        <ul>
          <li>${gate.guided ? "✓" : "○"} ${esc(m.early.phaseLabels[0])}</li>
          <li>${gate.transfer ? "✓" : "○"} ${esc(m.early.phaseLabels[1])}</li>
        </ul>
        ${gate.mastered ? "<p>已掌握：你已将函数封装、for 计数循环、if 条件判断与 while 状态循环融会贯通到全自动农场中！</p>" : ""}
      </details>`;
  }

  root.CodeQuestTownLesson16UI = { render, builder, map };
})(typeof globalThis !== "undefined" ? globalThis : window);
