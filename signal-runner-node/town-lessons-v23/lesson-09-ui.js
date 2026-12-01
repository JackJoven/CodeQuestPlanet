// 归属工单：02 · v2.3 第 9 课（领木建河畔街区 · 课程界面 UI）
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
  const THEME_LABELS = { bakery: "面包房", stall: "集市摊", cottage: "蓝顶屋" };
  const THEME_SHORT = { bakery: "烘", stall: "摊", cottage: "居" };
  const ZONE_FILLS = {
    workshop: "#244f9e",
    plaza: "#8d6d3b",
    farm: "#316b46",
    fort: "#1b7892"
  };

  function siteStatus(site, lastFailure) {
    const parts = Array.isArray(site?.parts) ? site.parts : [];
    const failedHere = Boolean(
      lastFailure
      && lastFailure.action === "build"
      && ((site?.id && lastFailure.siteId === site.id)
        || (site?.at && lastFailure.at && Number(lastFailure.at.x) === Number(site.at.x) && Number(lastFailure.at.y) === Number(site.at.y)))
    );
    const hasWall = parts.includes("wall");
    const hasRoof = parts.includes("roof");
    const hasDoor = parts.includes("door");
    if (failedHere) return { key: "error", text: "错", fill: "#8f1d2c", stroke: "#ff7a88" };
    if (hasWall && hasRoof && hasDoor) return { key: "done", text: "完", fill: "#236b4d", stroke: "#8ff0c0" };
    if (hasWall && hasRoof) return { key: "roof", text: "屋", fill: "#9e4d26", stroke: "#ffc185" };
    if (hasWall) return { key: "wall", text: "墙", fill: "#6f5d42", stroke: "#f3dfb6" };
    return { key: "empty", text: "空", fill: "#4b4a3e", stroke: "#c4b68c" };
  }

  function renderStairMarker(stair, size) {
    const fx = Number(stair.from?.x || 0);
    const fy = Number(stair.from?.y || 0);
    const tx = Number(stair.to?.x || 0);
    const ty = Number(stair.to?.y || 0);
    const mx = ((fx + tx) / 2 + 0.5) * size;
    const my = ((fy + ty) / 2 + 0.5) * size;
    const horiz = fy === ty;
    return `<g>
      <rect x="${mx - (horiz ? 5 : 9)}" y="${my - (horiz ? 9 : 5)}" width="${horiz ? 10 : 18}" height="${horiz ? 18 : 10}" rx="2" fill="#e9bd6b" stroke="#5b3d12" stroke-width="1"/>
      <text x="${mx}" y="${my + 3}" text-anchor="middle" fill="#2c1d07" font-size="7.5" font-weight="700">阶</text>
    </g>`;
  }

  function map(m, state, townState) {
    const size = 32;
    const grid = m.grid || [];
    const width = (grid[0] || "").length;
    const height = grid.length;
    const town = townState || m.town || { sites: [] };
    const sites = Array.isArray(town.sites) ? town.sites : [];
    const zones = m.town?.zones || {};
    const heights = m.terrain?.heights || {};
    const stairs = Array.isArray(m.terrain?.stairs) ? m.terrain.stairs : [];
    const supplies = Array.isArray(m.terrain?.supplies) ? m.terrain.supplies : [];
    const bridges = Array.isArray(m.townLessonMeta?.bridges) ? m.townLessonMeta.bridges : [];
    const suppliesUsed = Array.isArray(state?.suppliesUsed) ? state.suppliesUsed : [];

    const pos = {
      x: Number.isFinite(Number(state?.x)) ? Number(state.x) : Number(m.startOverride?.x || 0),
      y: Number.isFinite(Number(state?.y)) ? Number(state.y) : Number(m.startOverride?.y || 0)
    };
    const dir = state?.dir || state?.directionName || m.startDir || "E";

    const cells = grid.flatMap((row, y) => [...row].map((tile, x) => {
      if (tile === "_" || tile === " ") return "";
      const key = `${x},${y}`;
      const rx = x * size + 1;
      const ry = y * size + 1;
      const cx = x * size + size / 2;
      const cy = y * size + size / 2;

      if (tile === "~") {
        return `<g>
          <rect x="${rx}" y="${ry}" width="${size - 2}" height="${size - 2}" rx="4" fill="#237fc9" stroke="#76c9ff" stroke-width="0.9"/>
          <path d="M${rx + 6} ${cy - 2} Q${cx} ${cy - 6} ${rx + size - 8} ${cy - 2} M${rx + 7} ${cy + 5} Q${cx} ${cy + 1} ${rx + size - 7} ${cy + 5}" fill="none" stroke="#b6e7ff" stroke-width="1.2" stroke-linecap="round"/>
        </g>`;
      }

      const siteIdx = sites.findIndex((item) => item.at?.x === x && item.at?.y === y);
      const tileHeight = Number(heights[key] || 0);
      const isBridge = bridges.some((b) => Number(b.at?.x) === x && Number(b.at?.y) === y);
      const supply = supplies.find((s) => Number(s.at?.x) === x && Number(s.at?.y) === y) || null;
      const isStart = m.startOverride?.x === x && m.startOverride?.y === y;
      const zone = zones[key];

      if (siteIdx >= 0) {
        const site = sites[siteIdx];
        const status = siteStatus(site, town.lastFailure);
        const themeTag = THEME_SHORT[site.theme] || "";
        const heightTag = tileHeight > 0 ? `H${tileHeight}` : "";
        return `<g>
          <rect x="${rx}" y="${ry}" width="${size - 2}" height="${size - 2}" rx="4" fill="${status.fill}" stroke="${tileHeight > 0 ? "#ffe08a" : status.stroke}" stroke-width="${tileHeight > 0 ? "2" : "1.6"}"/>
          <text x="${cx}" y="${y * size + 10.5}" text-anchor="middle" fill="#e9eefc" font-size="7">${siteIdx + 1}号${themeTag}${heightTag ? `·${heightTag}` : ""}</text>
          <text x="${cx}" y="${y * size + 24.5}" text-anchor="middle" fill="#ffffff" font-size="11.5" font-weight="700">${status.text}</text>
        </g>`;
      }

      if (isBridge) {
        return `<g>
          <rect x="${rx}" y="${ry}" width="${size - 2}" height="${size - 2}" rx="4" fill="#b47539" stroke="#f2c484" stroke-width="1.3"/>
          <text x="${cx}" y="${cy + 4}" text-anchor="middle" fill="#fff7e2" font-size="10" font-weight="700">桥</text>
        </g>`;
      }

      if (supply) {
        const collected = suppliesUsed.includes(supply.id);
        return `<g>
          <rect x="${rx}" y="${ry}" width="${size - 2}" height="${size - 2}" rx="4" fill="${collected ? "#2a694f" : "#c78b18"}" stroke="${collected ? "#8ff0c0" : "#ffe67a"}" stroke-width="1.5"/>
          <text x="${cx}" y="${cy + 4}" text-anchor="middle" fill="#ffffff" font-size="9.5" font-weight="700">${collected ? "木✓" : "木"}</text>
        </g>`;
      }

      const baseFill = tile === "#"
        ? "#485266"
        : (ZONE_FILLS[zone] || (tile === "s" || tile === "S" ? "#8d6d3b" : "#316b46"));
      const stroke = tileHeight > 0 ? ' stroke="#ffe08a" stroke-width="1.3"' : "";
      const cellLabel = isStart ? "起" : tileHeight > 0 ? `H${tileHeight}` : "";

      return `<g>
        <rect x="${rx}" y="${ry}" width="${size - 2}" height="${size - 2}" rx="4" fill="${baseFill}"${stroke}/>
        ${cellLabel ? `<text x="${cx}" y="${y * size + 20}" text-anchor="middle" fill="${isStart ? "#bfe2ff" : "#fff1b8"}" font-size="${isStart ? "9" : "7.5"}">${cellLabel}</text>` : ""}
      </g>`;
    })).join("");

    const stairMarks = stairs.map((stair) => renderStairMarker(stair, size)).join("");
    const woodId = m.town?.requireSupplyId || "SUP_WOOD";
    const woodReady = suppliesUsed.includes(woodId);
    const siteSummary = sites.map((s, i) => `${i + 1}号${THEME_LABELS[s.theme] || ""}(${s.at.x},${s.at.y}):${siteStatus(s, town.lastFailure).text}`).join(" ");
    const nova = `
      <circle cx="${pos.x * size + size / 2}" cy="${pos.y * size + size / 2}" r="10.5" fill="#111d45" stroke="#8be5ff" stroke-width="2"/>
      <text x="${pos.x * size + size / 2}" y="${pos.y * size + size / 2 + 4.5}" text-anchor="middle" fill="#ffffff" font-size="12.5" font-weight="700">${ARROWS[dir] || "→"}</text>
    `;

    return `<svg class="early-map progressive-map" viewBox="0 0 ${width * size} ${height * size}" role="img" aria-label="${esc(m.early?.title || "第9课")}立体沙盘俯视图；Nova 位于 (${pos.x},${pos.y}) 朝${DIR_LABELS[dir] || "东"}；木材${woodReady ? "已领" : "未领"}；工地状态 ${esc(siteSummary)}">${cells}${stairMarks}${nova}</svg>
      <p class="early-note">图例：木=木材台 · 桥=跨河木桥 · 阶=高台台阶 · H1/H2=高台 · 空/墙/屋/完/错=工地状态 · 箭头=Nova（${DIR_LABELS[dir] || "东"}）</p>`;
  }

  function functionEditor(L, d, running, event) {
    const selectedFnIndex = d.functionCommands.findIndex((c) => c.id === d.selectedFunction);
    const fnPalette = L.FUNCTION_ALLOWED.map((action) => {
      const info = L.ACTIONS[action];
      const disabled = running || (d.functionCommands.length >= L.FUNCTION_LIMIT && d.selectedFunction === null);
      return `<button type="button" class="command-button" data-lesson-action="add-function" data-value="${action}" ${disabled ? "disabled" : ""}><strong>${esc(info.label)}</strong><small>${esc(info.code)}</small></button>`;
    }).join("");

    const chips = d.functionCommands.map((item, index) => {
      const info = L.ACTIONS[item.action];
      const isSelected = item.id === d.selectedFunction;
      const isCurrent = event?.programStep === `function-${item.id}`;
      return `<li class="progressive-function-chip${isSelected ? " is-replacing" : ""}${isCurrent ? " is-current" : ""}">
        <span>${index + 1}</span>
        <code>${esc(info.code)}</code>
        <button type="button" class="program-edit-button${isSelected ? " is-active" : ""}" data-lesson-action="select-function" data-value="${item.id}" ${running ? "disabled" : ""}>${isSelected ? "取消" : "替换"}</button>
        <button type="button" class="program-edit-button" data-lesson-action="remove-function" data-value="${item.id}" aria-label="移除蓝图第 ${index + 1} 条" ${running ? "disabled" : ""}>×</button>
      </li>`;
    }).join("");

    const helperText = selectedFnIndex >= 0
      ? `已选中蓝图第 ${selectedFnIndex + 1} 条，点上方指令卡替换（再点「取消」退出）。`
      : "写一次 盖墙 → 盖屋顶 → 装门，再切回「主程序」领木材并走到工地前调用它。";

    return `<fieldset class="parameter-function progressive-function" ${running ? "disabled" : ""}>
      <legend>蓝图 · def ${L.FUNCTION_NAME}(): （${d.functionCommands.length} / ${L.FUNCTION_LIMIT}）</legend>
      <p>${esc(helperText)}</p>
      <div class="progressive-function-palette">${fnPalette}</div>
      <ol class="progressive-function-list">${chips || '<li class="is-empty">点上方指令卡，写入蓝图步骤</li>'}</ol>
      ${d.functionCommands.length ? `<div class="early-options" style="margin-top:10px;"><button type="button" class="inline-button" data-lesson-action="clear-function" ${running ? "disabled" : ""}>清空蓝图</button></div>` : ""}
    </fieldset>`;
  }

  function builder(m, p, { running = false, playback = null, state = null, notice = "" } = {}) {
    const L = root.CodeQuestTownV23Lesson09;
    const d = L.draft(p);
    const desc = L.describeProgram(m, d, true);
    const event = playback?.event || null;
    const liveTown = event?.state?.town || m.town;
    const sites = liveTown?.sites || [];
    const builtCount = sites.filter((s) => {
      const parts = s.parts || [];
      return parts.includes("wall") && parts.includes("roof") && parts.includes("door");
    }).length;
    const siteTags = sites.map((s, i) => `${i + 1}${THEME_SHORT[s.theme] || ""}:${siteStatus(s, liveTown?.lastFailure).text}`).join(" · ");
    const liveDir = event?.state?.directionName || state?.dir || m.startDir || "E";
    const woodId = m.town?.requireSupplyId || "SUP_WOOD";
    const woodOk = Array.isArray(event?.state?.suppliesUsed) && event.state.suppliesUsed.includes(woodId);

    const palette = L.MAIN_ALLOWED.map((action) => {
      const info = L.ACTIONS[action];
      const disabled = running || (d.commands.length >= m.limit && d.selected === null);
      return `<button type="button" class="command-button${action === "call" ? " is-logic" : ""}" data-lesson-action="add" data-value="${action}" ${disabled ? "disabled" : ""}><strong>${esc(info.label)}</strong><small>${esc(info.code)}</small></button>`;
    }).join("");

    const list = desc.steps
      .filter((step) => step.scope === "main")
      .map((step, index) => {
        const isCurrent = event?.programStep === step.id || event?.callProgramStep === step.id;
        return `<li data-program-step="${step.id}" class="program-chip${step.commandId === d.selected ? " is-replacing" : ""}${isCurrent ? " is-current" : ""}"${isCurrent ? ' aria-current="step"' : ""}>
          <div class="program-command-summary"><span>${index + 1}</span><strong>${esc(step.code)}</strong></div>
          <button type="button" class="program-replace" data-lesson-action="select" data-value="${step.commandId}" aria-label="替换第 ${index + 1} 条 ${esc(step.code)}" ${running ? "disabled" : ""}>替换</button>
          <button type="button" class="program-remove" data-lesson-action="remove" data-value="${step.commandId}" aria-label="移除第 ${index + 1} 条 ${esc(step.code)}" ${running ? "disabled" : ""}>×</button>
        </li>`;
      }).join("");

    const stats = `木材${woodOk ? "✓" : "未领"} · 建筑 ${builtCount}/${sites.length}（${siteTags}） · 蓝图 ${d.functionCommands.length}/${L.FUNCTION_LIMIT} · 朝${DIR_LABELS[liveDir] || "东"}`;
    const liveFlow = event ? `<p class="parameter-live-flow" role="status">${esc(event.message)}</p>` : "";
    const feedbackNotice = notice ? `<p class="early-feedback" role="status">${esc(notice)}</p>` : "";

    return {
      palette,
      list,
      definition: functionEditor(L, d, running, event),
      hideFunctionTab: false,
      functionTabLabel: "蓝图",
      count: d.commands.length,
      replacing: d.selected !== null,
      undo: Boolean(d.undo || d.commands.length),
      feedback: `<span class="parameter-state">${esc(stats)}</span>${liveFlow}${feedbackNotice}`
    };
  }

  function evidence(m, attempt) {
    if (!attempt) return "";
    const statusLabel = attempt.success
      ? "核心证据成立"
      : attempt.worldSuccess
        ? "世界完成，需用蓝图复用"
        : "继续调整";
    const completedList = (attempt.completedSites || []).join("、") || "无";
    const summaryText = `木材补给 ${attempt.supplyCollected ? "已领取" : "未领取"} · 蓝图完工工地 ${attempt.completedSites?.length ?? 0} 块（${completedList}） · 全镇建筑 ${attempt.builtSites?.length ?? 0}/${attempt.totalSites ?? 0}`;
    const recentEvents = (attempt.events || []).slice(-14);

    return `<details class="early-result early-evidence-disclosure">
      <summary><span>运行记录</span><strong>${esc(statusLabel)}</strong></summary>
      <div class="early-evidence-body">
        <p>${esc(attempt.failure || "已领木材并通过 build_house() 蓝图按序建起全部街区建筑。")}</p>
        <p>${esc(summaryText)}</p>
        <ol class="early-trace">${recentEvents.map((item) => `<li>${esc(item.stepLabel || "世界")}：${esc(item.message)}</li>`).join("")}</ol>
      </div>
    </details>`;
  }

  function render(m, p, { storage = "", running = false, playback = null, state = null } = {}) {
    const L = root.CodeQuestTownV23Lesson09;
    const d = L.draft(p);
    const gate = root.CodeQuestEvidence.stateGate(p, L.revision);
    const latest = (p.attempts || []).at(-1);
    const attempt = latest?.challengeKey === m.early.key ? latest : null;
    const desc = L.describeProgram(m, d, true);
    const liveState = playback?.event?.state || state || null;
    const liveTown = playback?.event?.state?.town || m.town;
    const doneCount = [gate.guided, gate.transfer].filter(Boolean).length;

    return `<div class="early-heading">
        <h2>${esc(m.early.title)}</h2>
        <span class="early-badge">${gate.mastered ? "已掌握" : `第 ${m.lessonNo} 课`}</span>
      </div>
      <nav class="early-phases" aria-label="本课任务阶段">
        ${[["guided", m.early.phaseLabels[0], gate.guided], ["challenge", m.early.phaseLabels[1], gate.transfer]].map(([phase, label, done], i) => `
          <button type="button" data-early-action="${phase}" aria-pressed="${p.phase === phase}" ${running || (phase === "challenge" && !gate.guided) ? "disabled" : ""}>
            <span>${i + 1}</span>${esc(label)}${done ? " ✓" : ""}
          </button>
        `).join("")}
      </nav>
      <p class="early-goal">${esc(m.early.goal)}</p>
      <p class="foundation-rule">${esc(m.early.rule)}</p>
      <div class="parameter-support">
        ${p.phase === "guided" && gate.guided
          ? `<button type="button" class="early-primary" data-early-action="challenge" ${running ? "disabled" : ""}>下一步：${esc(m.early.phaseLabels[1])} →</button>`
          : p.phase === "challenge"
            ? `<div class="early-options"><button type="button" data-early-action="next" ${running ? "disabled" : ""}>${gate.mastered ? "再练一张（可选）" : "换一个等价版本"}</button></div>`
            : ""}
        <details class="early-help-details">
          <summary>需要帮助？</summary>
          <button type="button" data-early-action="hint" ${running || p.hintLevel >= 3 ? "disabled" : ""}>提示 ${Math.min(3, (p.hintLevel || 0) + 1)}</button>
          ${p.hintLevel ? `<p>${esc(m.early.hints[p.hintLevel - 1])}</p>` : ""}
          ${p.assisted ? "<p>已使用强提示，本图只能标记为已完成；请换图独立完成以达到已掌握。</p>" : ""}
        </details>
        <details class="parameter-code">
          <summary>查看 Python</summary>
          <pre>${(desc.source || "# 还没有指令").split("\n").map((lineText, idx) => `<span class="${playback?.event?.line === idx + 1 ? "is-active" : ""}">${esc(lineText) || " "}</span>`).join("")}</pre>
        </details>
        <details class="parameter-overview">
          <summary>俯视图与沙盘状态</summary>
          ${map(m, liveState, liveTown)}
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
        ${gate.mastered ? "<p>已掌握：你已在不同四色立体沙盘中独立完成领木与 build_house() 蓝图建房。</p>" : ""}
      </details>`;
  }

  root.CodeQuestTownV23Lesson09UI = { builder, render, map };
})(typeof globalThis !== "undefined" ? globalThis : window);
