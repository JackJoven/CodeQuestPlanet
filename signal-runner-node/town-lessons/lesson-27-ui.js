// 归属工单：12 · 阶段 4（规划与协作）（第 27 课 · 对象与职责 · 村民分工 · 课程界面 UI）
// PRD 第 5 节对应行：| 27 | 对象 | **村民分工**：农夫只会种地，建筑师只会盖房 | 对象方法 | 每个任务由有能力的对象执行 | 让建筑师去种地 |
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

  const PLOT_TAGS = {
    empty: { fill: "#6e4628", stroke: "#d9a46c", text: "空" },
    seeded: { fill: "#287d4f", stroke: "#7ae84f", text: "苗" },
    planted: { fill: "#8c6b1c", stroke: "#ffd24a", text: "麦" },
    harvested: { fill: "#3e6b4f", stroke: "#ffe28a", text: "收" },
    wasted: { fill: "#5e5345", stroke: "#a6967c", text: "枯" }
  };

  const LANDMARK_TAGS = {
    bakery: { fill: "#6e4630", stroke: "#f4b942", text: "烘" },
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
    if (playback?.event?.state?.town) return playback.event.state.town;
    if (state?.town) return state.town;
    if (root.CodeQuestTownRules && m?.town) return root.CodeQuestTownRules.initialState(m.town);
    return m?.town || { plots: [], sites: [] };
  }

  function activeObjectsSnapshot(m, playback, state) {
    const L = root.CodeQuestTownLesson27;
    const meta = m?.townLessonMeta || {};
    const fallback = m?.objects || {
      [L.FARMER_ID]: {
        name: L.FARMER_ID,
        type: "Farmer",
        x: meta.farmer?.at?.x ?? m?.startOverride?.x ?? 0,
        y: meta.farmer?.at?.y ?? m?.startOverride?.y ?? 0,
        directionName: meta.farmer?.dir || m?.startDir || "E",
        actions: []
      },
      [L.BUILDER_ID]: {
        name: L.BUILDER_ID,
        type: "Builder",
        x: meta.builder?.at?.x ?? 0,
        y: meta.builder?.at?.y ?? 0,
        directionName: meta.builder?.dir || "E",
        actions: []
      }
    };
    const liveObjs = playback?.event?.state?.objects;
    if (liveObjs && Object.keys(liveObjs).length) return liveObjs;
    if (state?.objects && Object.keys(state.objects).length) return state.objects;
    return fallback;
  }

  function siteStatus(site, lastFailure) {
    const parts = Array.isArray(site?.parts) ? site.parts : [];
    const failedHere = Boolean(
      lastFailure
      && lastFailure.action === "build"
      && ((site?.id && lastFailure.siteId === site.id)
        || (site?.at && lastFailure.at && Number(lastFailure.at.x) === Number(site.at.x) && Number(lastFailure.at.y) === Number(site.at.y)))
    );
    if (failedHere) return { fill: "#8f1d2c", stroke: "#ff7a88", text: "错" };
    if (parts.includes("wall") && parts.includes("roof") && parts.includes("door")) {
      return { fill: "#236b4d", stroke: "#8ff0c0", text: "完" };
    }
    if (parts.includes("wall") && parts.includes("roof")) {
      return { fill: "#9e4d26", stroke: "#ffc185", text: "屋" };
    }
    if (parts.includes("wall")) {
      return { fill: "#6f5d42", stroke: "#f3dfb6", text: "墙" };
    }
    return { fill: "#4b4a3e", stroke: "#c4b68c", text: "空" };
  }

  function plotStatus(plot) {
    if (plot?.state === "planted" && !plot?.ripe) {
      return { fill: "#3c6e37", stroke: "#8fe368", text: "青" };
    }
    return PLOT_TAGS[plot?.state || "empty"] || PLOT_TAGS.empty;
  }

  function map(m, state = null, playback = null) {
    const L = root.CodeQuestTownLesson27;
    const size = 28;
    const rules = root.CodeQuestWorldRules;
    const grid = m.grid || [];
    const width = (grid[0] || "").length * size;
    const height = grid.length * size;
    const town = activeTownSnapshot(m, playback, state);
    const objects = activeObjectsSnapshot(m, playback, state);
    const meta = m.townLessonMeta || {};
    const plotByCoord = new Map((town.plots || []).map((pl) => [`${pl.at.x},${pl.at.y}`, pl]));
    const siteByCoord = new Map((town.sites || []).map((st) => [`${st.at.x},${st.at.y}`, st]));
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

      const site = siteByCoord.get(key);
      if (site) {
        const tag = siteStatus(site, town.lastFailure);
        return `<g>
          <rect x="${rx}" y="${ry}" width="${size - 2}" height="${size - 2}" rx="4" fill="${tag.fill}" stroke="${tag.stroke}" stroke-width="1.6"/>
          <text x="${cx}" y="${y * size + 10.5}" text-anchor="middle" fill="#e9eefc" font-size="7.5">${esc(site.id)}</text>
          <text x="${cx}" y="${y * size + 22.5}" text-anchor="middle" fill="#ffffff" font-size="9.5" font-weight="800">${esc(tag.text)}</text>
        </g>`;
      }

      const plot = plotByCoord.get(key);
      if (plot) {
        const tag = plotStatus(plot);
        return `<g>
          <rect x="${rx}" y="${ry}" width="${size - 2}" height="${size - 2}" rx="4" fill="${tag.fill}" stroke="${tag.stroke}" stroke-width="1.5"/>
          <text x="${cx}" y="${y * size + 10.5}" text-anchor="middle" fill="#e9eefc" font-size="7.5">${esc(plot.id)}</text>
          <text x="${cx}" y="${y * size + 22.5}" text-anchor="middle" fill="#ffffff" font-size="9.5" font-weight="800">${esc(tag.text)}</text>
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
      const isRoad = tile === "s" || tile === "S";
      const isStair = stairSet.has(key);
      const fill = isRoad ? (h >= 1 ? "#8b6d3c" : "#6b5539") : (h >= 1 ? "#356145" : "#284f49");
      const stroke = isStair ? 'stroke="#ffe08a" stroke-width="1.3"' : isRoad ? 'stroke="#d8b578" stroke-width="0.8"' : "";
      const text = isStair ? "阶" : "";

      return `<g>
        <rect x="${rx}" y="${ry}" width="${size - 2}" height="${size - 2}" rx="4" fill="${fill}" ${stroke}/>
        ${text ? `<text x="${cx}" y="${cy + 3.5}" text-anchor="middle" fill="#ffffff" font-size="9" font-weight="700">${text}</text>` : ""}
      </g>`;
    })).join("");

    const farmerObj = objects[L.FARMER_ID];
    const builderObj = objects[L.BUILDER_ID];
    const villagerMarkers = [
      { obj: farmerObj, short: "农", stroke: "#2f9bff" },
      { obj: builderObj, short: "建", stroke: "#ff9a3c" }
    ].filter((entry) => entry.obj && Number.isFinite(Number(entry.obj.x)) && Number.isFinite(Number(entry.obj.y))).map(({ obj, short, stroke }) => {
      const cx = Number(obj.x) * size + size / 2;
      const cy = Number(obj.y) * size + size / 2;
      const arrow = ARROWS[obj.directionName || "E"] || "→";
      return `<g>
        <circle cx="${cx}" cy="${cy}" r="10.5" fill="#101b40" stroke="${stroke}" stroke-width="2.2"/>
        <text x="${cx}" y="${cy + 1}" text-anchor="middle" fill="#ffffff" font-size="8.5" font-weight="800">${esc(short)}${arrow}</text>
      </g>`;
    }).join("");

    const farmerDir = DIR_LABELS[farmerObj?.directionName || "E"] || "东";
    const builderDir = DIR_LABELS[builderObj?.directionName || "E"] || "东";
    const aria = `${m.early?.title || "第 27 课村民分工"}俯视图：农夫位于 (${farmerObj?.x ?? 0},${farmerObj?.y ?? 0}) 朝${farmerDir}，建筑师位于 (${builderObj?.x ?? 0},${builderObj?.y ?? 0}) 朝${builderDir}`;

    return `<div class="data-map-wrap">
      <svg class="early-map data-map" viewBox="0 0 ${width} ${height}" role="img" aria-label="${esc(aria)}">${cells}${villagerMarkers}</svg>
      <div class="data-map-legend">
        <span>农=农夫 Farmer（蓝标）</span>
        <span>建=建筑师 Builder（橙标）</span>
        <span>F=农田（空/苗/麦/收）</span>
        <span>H=工地（空/墙/屋/完）</span>
        <span>桥=木板桥 · 阶=石阶 · 风/烘/屋/摊/箱=地标</span>
      </div>
    </div>`;
  }

  function renderVillagerCards(m, d, running) {
    const L = root.CodeQuestTownLesson27;
    const meta = m.townLessonMeta || {};
    const farmerPos = meta.farmer?.at ? `(${meta.farmer.at.x}, ${meta.farmer.at.y}) ${DIR_LABELS[meta.farmer.dir] || "东"}` : "";
    const builderPos = meta.builder?.at ? `(${meta.builder.at.x}, ${meta.builder.at.y}) ${DIR_LABELS[meta.builder.dir] || "东"}` : "";
    return `<div class="role-deck" aria-label="村民对象能力说明书">
        <article>
          <span>farmer · 农夫 (Farmer) · ${esc(meta.farmer?.zone || "农田区")} ${esc(farmerPos)}</span>
          <strong>plant() / harvest() ✓ · build() ×（农夫不会盖房）</strong>
        </article>
        <article>
          <span>builder · 建筑师 (Builder) · ${esc(meta.builder?.zone || "工地区")} ${esc(builderPos)}</span>
          <strong>build("wall"/"roof"/"door") ✓ · plant()/harvest() ×（建筑师不会种田）</strong>
        </article>
      </div>
      <div class="data-instruction">
        <span>农田梯田</span><strong>${esc(meta.farmZoneLabel || "F1–F3")}</strong>
        <span>建造工地</span><strong>${esc(meta.buildZoneLabel || "H1")}</strong>
      </div>
      <fieldset class="advanced-control-grid" aria-label="村民职责分配" ${running ? "disabled" : ""}>
        ${selectField("farmReceiver", "农田任务交给谁 (plant / harvest)", d.farmReceiver, L.RECEIVER_CHOICES, running)}
        ${selectField("buildReceiver", "盖房任务交给谁 (build)", d.buildReceiver, L.RECEIVER_CHOICES, running)}
      </fieldset>
      <div class="data-axis-note"><code>对象.方法()</code><span>换岛后位置会互换，但能力属于对象类型本身</span></div>`;
  }

  function renderStatusTable(m, state, playback, attempt) {
    const L = root.CodeQuestTownLesson27;
    const objects = activeObjectsSnapshot(m, playback, state);
    const town = activeTownSnapshot(m, playback, state);
    const farmer = objects[L.FARMER_ID] || {};
    const builder = objects[L.BUILDER_ID] || {};
    const plotsText = (town.plots || []).map((pl) => `${pl.id}:${plotStatus(pl).text}`).join(" · ") || "—";
    const sitesText = (town.sites || []).map((st) => `${st.id}:${siteStatus(st, town.lastFailure).text}`).join(" · ") || "—";
    const capFail = attempt?.evidence?.capabilityFailure;

    return `<div class="early-call-table" aria-label="两位村民对象独立运行状态">
      <div class="early-call-head"><span>对象实例</span><strong>位置与朝向</strong><strong>已执行动作</strong><b>负责区域状态</b></div>
      <div>
        <span>farmer · 农夫</span>
        <strong>(${esc(farmer.x ?? 0)}, ${esc(farmer.y ?? 0)}) ${esc(DIR_LABELS[farmer.directionName || "E"] || "东")}</strong>
        <strong>${esc((farmer.actions || []).join(" → ") || "待执行")}</strong>
        <b>${esc(plotsText)}</b>
      </div>
      <div>
        <span>builder · 建筑师</span>
        <strong>(${esc(builder.x ?? 0)}, ${esc(builder.y ?? 0)}) ${esc(DIR_LABELS[builder.directionName || "E"] || "东")}</strong>
        <strong>${esc((builder.actions || []).join(" → ") || "待执行")}</strong>
        <b>${esc(sitesText)}</b>
      </div>
      ${capFail ? `<div>
        <span>能力拦截</span>
        <strong>${esc(capFail.object?.name || "")} (${esc(capFail.object?.type || "")})</strong>
        <strong>尝试 ${esc(capFail.object?.action || "")}()</strong>
        <b class="is-bad">失败已拦截</b>
      </div>` : ""}
    </div>`;
  }

  function builder(m, p, { running = false, playback = null, state = null, notice = "" } = {}) {
    const L = root.CodeQuestTownLesson27;
    const d = L.draft(p);
    const desc = L.describeProgram(m, d, true);
    const event = playback?.event || null;
    const limit = Number.isInteger(m?.limit) && m.limit > 0 ? m.limit : L.DEFAULT_LIMIT;
    const full = d.commands.length >= limit && d.selected === null;

    const palette = L.MAIN_ALLOWED.map((action) => {
      const info = L.ACTIONS[action];
      const codePreview = L.commandCode(action, d, true);
      const isLogic = info.kind === "logic";
      return `<button type="button" class="command-button${isLogic ? " is-logic" : ""}" data-lesson-action="add" data-value="${esc(action)}" ${running || full ? "disabled" : ""}><strong>${esc(info.label)}</strong><small>${esc(codePreview)}</small></button>`;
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
    const objects = activeObjectsSnapshot(m, playback, state);
    const farmer = objects[L.FARMER_ID] || {};
    const builderObj = objects[L.BUILDER_ID] || {};
    const donePlots = (town.plots || []).filter((pl) => pl.state === "seeded" || pl.state === "harvested").length;
    const doneSites = (town.sites || []).filter((st) => Array.isArray(st.parts) && ["wall", "roof", "door"].every((pt) => st.parts.includes(pt))).length;

    const statusHtml = `<div class="state-counters" aria-live="polite">
      <span>农夫 farmer (${esc(farmer.x ?? 0)},${esc(farmer.y ?? 0)}) · 农田 <strong>${donePlots}/${(town.plots || []).length}</strong></span>
      <span>建筑师 builder (${esc(builderObj.x ?? 0)},${esc(builderObj.y ?? 0)}) · 小屋 <strong>${doneSites}/${(town.sites || []).length}</strong></span>
    </div>`;
    const liveFlow = event ? `<p class="parameter-live-flow" role="status">${esc(event.message)}</p>` : "";
    const feedbackNotice = notice ? `<p class="early-feedback" role="status">${esc(notice)}</p>` : "";

    return {
      palette,
      list,
      definition: "",
      hideFunctionTab: true,
      functionTabLabel: "对象",
      count: d.commands.length,
      replacing: d.selected !== null,
      undo: Boolean(d.undo || d.commands.length),
      feedback: `${statusHtml}${liveFlow}${feedbackNotice}`
    };
  }

  function evidence(m, attempt) {
    if (!attempt) return "";
    const e = attempt.evidence || {};
    const farmerActions = (e.objects?.["农夫"]?.actions || []).join(" → ") || "无";
    const builderActions = (e.objects?.["建筑师"]?.actions || []).join(" → ") || "无";
    const statusLabel = attempt.success
      ? "对象分工证明成立"
      : e.capabilityFailure
        ? "触发能力不匹配错误"
        : "继续调整分工";
    return `<details class="early-result early-evidence-disclosure">
      <summary><span>运行与对象职责记录</span><strong>${esc(statusLabel)}</strong></summary>
      <div class="early-evidence-body">
        <p>${esc(attempt.failure || "农夫完成播收、建筑师完成盖房，对象能力边界验证通过。")}</p>
        <p>${esc(`农夫 (Farmer)：${farmerActions}；建筑师 (Builder)：${builderActions}`)}</p>
        <ol class="early-trace">${(attempt.events || []).slice(-14).map((item) => `<li>${esc(item.stepLabel || "对象")}：${esc(item.message)}</li>`).join("")}</ol>
      </div>
    </details>`;
  }

  function render(m, p, { storage = "", running = false, playback = null, state = null } = {}) {
    const L = root.CodeQuestTownLesson27;
    const d = L.draft(p);
    const gate = root.CodeQuestEvidence.stateGate(p, L.revision);
    const desc = L.describeProgram(m, d, true);
    const event = playback?.event || null;
    const latest = (p.attempts || []).at(-1);
    const attempt = latest?.challengeKey === m.early.key ? latest : null;
    const doneCount = [gate.guided, gate.transfer].filter(Boolean).length;

    return `<div class="early-heading">
        <h2>${esc(m.early.title)}</h2>
        <span class="early-badge">${gate.mastered ? "已掌握" : `第 ${m.lessonNo} 课 · ${esc(m.townVariantTitle || "对象职责")}`}</span>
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
      ${renderVillagerCards(m, d, running)}
      ${renderStatusTable(m, state, playback, attempt)}
      <div class="parameter-support">
        ${p.phase === "guided" && gate.guided
          ? `<button type="button" class="early-primary" data-early-action="challenge" ${running ? "disabled" : ""}>下一步：${esc(m.early.phaseLabels[1])} →</button>`
          : p.phase === "challenge"
            ? `<div class="early-options"><button type="button" data-early-action="next" ${running ? "disabled" : ""}>${gate.mastered ? "再练一张（可选）" : "换一张独立岛"}</button></div>`
            : ""}
        <details class="early-help-details">
          <summary>需要帮助？</summary>
          <p>比较农夫 (Farmer) 与建筑师 (Builder) 的能力卡片，将农田任务派给 farmer、盖房任务派给 builder，再加入移动与操作卡片。</p>
          <button type="button" data-early-action="hint" ${running || p.hintLevel >= 3 ? "disabled" : ""}>提示 ${Math.min(3, (p.hintLevel || 0) + 1)}</button>
          ${p.hintLevel ? `<p class="early-hint">${esc(m.early.hints[p.hintLevel - 1])}</p>` : ""}
          ${p.assisted ? "<p>已使用强提示，本岛仅计已完成；请换一张独立岛独立完成以达到已掌握。</p>" : ""}
        </details>
        <details class="parameter-code">
          <summary>查看 Python</summary>
          <pre>${(desc.source || "# 还没有指令").split("\n").map((lineText, idx) => `<span class="${event?.line === idx + 1 ? "is-active" : ""}">${esc(lineText) || " "}</span>`).join("")}</pre>
        </details>
        <details class="parameter-overview">
          <summary>合作农庄俯视图与村民位置</summary>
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
        ${gate.mastered ? "<p>已掌握：你已理解方法属于对象类型本身，能在岗位互换后依然正确分工协作！</p>" : ""}
      </details>`;
  }

  root.CodeQuestTownLesson27UI = { render, builder, map };
})(typeof globalThis !== "undefined" ? globalThis : window);
