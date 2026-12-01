// 归属工单：16 · v2.3 第 10 课（转向圆盘商街建造 · 函数调用约定界面 UI）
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
  const THEME_DISPLAY = {
    bakery: { icon: "🍞", name: "面包房", badge: "🍞面包房" },
    stall: { icon: "🎪", name: "集市摊", badge: "🎪集市摊" },
    cottage: { icon: "🏠", name: "蓝顶屋", badge: "🏠蓝顶屋" }
  };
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
      <rect x="${mx - (horiz ? 6 : 10)}" y="${my - (horiz ? 10 : 6)}" width="${horiz ? 12 : 20}" height="${horiz ? 20 : 12}" rx="2.5" fill="#e9bd6b" stroke="#5b3d12" stroke-width="1"/>
      <text x="${mx}" y="${my + 3}" text-anchor="middle" fill="#2c1d07" font-size="8" font-weight="700">阶</text>
    </g>`;
  }

  function map(m, state, townState) {
    const size = 34;
    const grid = m.grid || [];
    const width = (grid[0] || "").length;
    const height = grid.length;
    const town = townState || m.town || { sites: [] };
    const sites = Array.isArray(town.sites) ? town.sites : [];
    const zones = m.town?.zones || {};
    const heights = m.terrain?.heights || {};
    const stairs = Array.isArray(m.terrain?.stairs) ? m.terrain.stairs : [];
    const rotators = Array.isArray(m.terrain?.rotators) ? m.terrain.rotators : [];
    const supplies = Array.isArray(m.terrain?.supplies) ? m.terrain.supplies : [];
    const bridges = Array.isArray(m.townLessonMeta?.bridges) ? m.townLessonMeta.bridges : [];
    const junctions = Array.isArray(m.townLessonMeta?.junctions) ? m.townLessonMeta.junctions : [];
    const blacksmithAt = m.townLessonMeta?.blacksmithAt || null;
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
      const isRotator = rotators.some((r) => Number(r.at?.x) === x && Number(r.at?.y) === y);
      const isJunction = junctions.some((j) => Number(j.at?.x) === x && Number(j.at?.y) === y);
      const isBlacksmith = blacksmithAt && Number(blacksmithAt.x) === x && Number(blacksmithAt.y) === y;
      const supply = supplies.find((s) => Number(s.at?.x) === x && Number(s.at?.y) === y) || null;
      const isStart = m.startOverride?.x === x && m.startOverride?.y === y;
      const zone = zones[key];

      if (siteIdx >= 0) {
        const site = sites[siteIdx];
        const status = siteStatus(site, town.lastFailure);
        const themeInfo = THEME_DISPLAY[site.theme] || { icon: "🏠", name: "工地", badge: "工地" };
        const heightTag = tileHeight > 0 ? `·H${tileHeight}` : "";
        return `<g>
          <rect x="${rx}" y="${ry}" width="${size - 2}" height="${size - 2}" rx="4" fill="${status.fill}" stroke="${tileHeight > 0 ? "#ffe08a" : status.stroke}" stroke-width="${tileHeight > 0 ? "2" : "1.6"}"/>
          <text x="${cx}" y="${y * size + 11.5}" text-anchor="middle" fill="#e9eefc" font-size="8">${siteIdx + 1}${themeInfo.icon}${heightTag}</text>
          <text x="${cx}" y="${y * size + 26}" text-anchor="middle" fill="#ffffff" font-size="11.5" font-weight="700">${status.text}</text>
        </g>`;
      }

      if (isRotator) {
        return `<g>
          <rect x="${rx}" y="${ry}" width="${size - 2}" height="${size - 2}" rx="4" fill="#5e2f91" stroke="#e4b8ff" stroke-width="1.5"/>
          <circle cx="${cx}" cy="${cy}" r="11" fill="#7c42bd" stroke="#f5d9ff" stroke-width="1"/>
          <text x="${cx}" y="${cy + 3.5}" text-anchor="middle" fill="#ffffff" font-size="8.2" font-weight="700">↻转盘</text>
        </g>`;
      }

      if (isBridge) {
        return `<g>
          <rect x="${rx}" y="${ry}" width="${size - 2}" height="${size - 2}" rx="4" fill="#b47539" stroke="#f2c484" stroke-width="1.3"/>
          <text x="${cx}" y="${cy + 4}" text-anchor="middle" fill="#fff7e2" font-size="10.5" font-weight="700">桥</text>
        </g>`;
      }

      if (supply) {
        const collected = suppliesUsed.includes(supply.id);
        return `<g>
          <rect x="${rx}" y="${ry}" width="${size - 2}" height="${size - 2}" rx="4" fill="${collected ? "#2a694f" : "#c78b18"}" stroke="${collected ? "#8ff0c0" : "#ffe67a"}" stroke-width="1.5"/>
          <text x="${cx}" y="${cy + 4}" text-anchor="middle" fill="#ffffff" font-size="10" font-weight="700">${collected ? "材✓" : "材"}</text>
        </g>`;
      }

      const baseFill = tile === "#"
        ? "#485266"
        : (ZONE_FILLS[zone] || (tile === "s" || tile === "S" ? "#8d6d3b" : "#316b46"));
      const stroke = tileHeight > 0 ? ' stroke="#ffe08a" stroke-width="1.3"' : isJunction ? ' stroke="#9ce7ff" stroke-dasharray="3 2" stroke-width="1.1"' : "";
      const cellLabel = isBlacksmith ? "锻" : isStart ? "起" : isJunction ? "口" : tileHeight > 0 ? `H${tileHeight}` : "";
      const labelFill = isBlacksmith ? "#ffd28a" : isStart ? "#bfe2ff" : isJunction ? "#a8efff" : "#fff1b8";

      return `<g>
        <rect x="${rx}" y="${ry}" width="${size - 2}" height="${size - 2}" rx="4" fill="${baseFill}"${stroke}/>
        ${cellLabel ? `<text x="${cx}" y="${y * size + 21}" text-anchor="middle" fill="${labelFill}" font-size="${isStart || isJunction || isBlacksmith ? "9.5" : "7.5"}" font-weight="${isJunction ? "700" : "600"}">${cellLabel}</text>` : ""}
      </g>`;
    })).join("");

    const stairMarks = stairs.map((stair) => renderStairMarker(stair, size)).join("");
    const supplyId = m.town?.requireSupplyId || "S1";
    const woodReady = suppliesUsed.includes(supplyId);
    const siteListText = sites.map((s, i) => {
      const info = THEME_DISPLAY[s.theme] || { badge: "工地" };
      return `${i + 1}号${info.badge}(${s.at.x},${s.at.y}):${siteStatus(s, town.lastFailure).text}`;
    }).join(" · ");
    const junctionCoords = junctions.map((j) => `(${j.at.x},${j.at.y})`).join(" / ");

    const nova = `
      <circle cx="${pos.x * size + size / 2}" cy="${pos.y * size + size / 2}" r="11" fill="#111d45" stroke="#8be5ff" stroke-width="2"/>
      <text x="${pos.x * size + size / 2}" y="${pos.y * size + size / 2 + 4.5}" text-anchor="middle" fill="#ffffff" font-size="13" font-weight="700">${ARROWS[dir] || "→"}</text>
    `;

    return `<svg class="early-map progressive-map" viewBox="0 0 ${width * size} ${height * size}" role="img" aria-label="${esc(m.early?.title || "第10课")}立体沙盘俯视图；Nova 位于 (${pos.x},${pos.y}) 朝${DIR_LABELS[dir] || "东"}；木材${woodReady ? "已领" : "未领"}；工地状态 ${esc(siteListText)}">${cells}${stairMarks}${nova}</svg>
      <p class="early-note">图例：材=木材台 · 桥=跨河木桥 · 阶=高台台阶 · ↻转盘=踩上顺时针右转90° · 口=调用路口 · ${esc(THEME_DISPLAY.bakery.badge)}/${esc(THEME_DISPLAY.stall.badge)}/${esc(THEME_DISPLAY.cottage.badge)}</p>
      <p class="early-note"><strong>工地清单：</strong>${esc(siteListText)}</p>
      <p class="early-note"><strong>路口契约提示：</strong>每次在路口 ${esc(junctionCoords || "main")} 朝东（→）调用 <code>build_house()</code>；踩上北侧 ↻转盘 会右转成朝东，函数末尾必须退回原路口并恢复朝东（→）！</p>`;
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
        <button type="button" class="program-edit-button" data-lesson-action="remove-function" data-value="${item.id}" aria-label="移除函数第 ${index + 1} 条" ${running ? "disabled" : ""}>×</button>
      </li>`;
    }).join("");

    const helperText = selectedFnIndex >= 0
      ? `已选中函数第 ${selectedFnIndex + 1} 条，点上方指令卡替换（再点「取消」退出）。`
      : "路口契约提示：进入圆盘会自动右转成朝东（→），记得左转面向北工地盖完 墙→屋顶→门，最后退回路口恢复朝东（→）。";

    return `<fieldset class="parameter-function progressive-function" ${running ? "disabled" : ""}>
      <legend>函数 · def ${L.FUNCTION_NAME}(): （${d.functionCommands.length} / ${L.FUNCTION_LIMIT}）</legend>
      <p>${esc(helperText)}</p>
      <div class="progressive-function-palette">${fnPalette}</div>
      <ol class="progressive-function-list">${chips || '<li class="is-empty">点上方指令卡，写入进出转盘与盖房约定</li>'}</ol>
      ${d.functionCommands.length ? `<div class="early-options" style="margin-top:10px;"><button type="button" class="inline-button" data-lesson-action="clear-function" ${running ? "disabled" : ""}>清空函数</button></div>` : ""}
    </fieldset>`;
  }

  function builder(m, p, { running = false, playback = null, state = null, notice = "" } = {}) {
    const L = root.CodeQuestTownV23Lesson10;
    const d = L.draft(p);
    const desc = L.describeProgram(m, d, true);
    const event = playback?.event || null;
    const liveTown = event?.state?.town || m.town;
    const sites = liveTown?.sites || [];
    const builtCount = sites.filter((s) => {
      const parts = s.parts || [];
      return parts.includes("wall") && parts.includes("roof") && parts.includes("door");
    }).length;
    const siteTags = sites.map((s, i) => {
      const themeInfo = THEME_DISPLAY[s.theme] || { icon: "🏠" };
      return `${i + 1}${themeInfo.icon}:${siteStatus(s, liveTown?.lastFailure).text}`;
    }).join(" · ");
    const liveDir = event?.state?.directionName || state?.dir || m.startDir || "E";
    const supplyId = m.town?.requireSupplyId || "S1";
    const woodOk = Array.isArray(event?.state?.suppliesUsed) && event.state.suppliesUsed.includes(supplyId);
    const rotatorTriggeredCount = Array.isArray(event?.state?.triggeredDevices)
      ? event.state.triggeredDevices.filter((item) => String(item).startsWith("rotator:")).length
      : 0;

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

    const stats = `木材${woodOk ? "✓" : "未领"} · 建筑 ${builtCount}/${sites.length}（${siteTags}） · ↻转盘 ${rotatorTriggeredCount} 次 · 函数 ${d.functionCommands.length}/${L.FUNCTION_LIMIT} · 朝${DIR_LABELS[liveDir] || "东"}`;
    const liveFlow = event ? `<p class="parameter-live-flow" role="status">${esc(event.message)}</p>` : "";
    const feedbackNotice = notice ? `<p class="early-feedback" role="status">${esc(notice)}</p>` : "";

    return {
      palette,
      list,
      definition: functionEditor(L, d, running, event),
      hideFunctionTab: false,
      functionTabLabel: "函数",
      count: d.commands.length,
      replacing: d.selected !== null,
      undo: Boolean(d.undo || d.commands.length),
      feedback: `<span class="parameter-state">${esc(stats)}</span>${liveFlow}${feedbackNotice}`
    };
  }

  function evidence(m, attempt) {
    if (!attempt) return "";
    const statusLabel = attempt.success
      ? "调用约定成立"
      : attempt.worldSuccess
        ? "建筑完工，需验证约定"
        : "继续调整";
    const contractText = attempt.contracts ? "全部回到原路口且恢复朝东" : "存在违约（位置或朝向未恢复）";
    const callsSummary = (attempt.calls || []).map((c, idx) => {
      const start = c.startState ? `(${c.startState.x},${c.startState.y}) ${DIR_LABELS[c.startState.directionName] || c.startState.directionName}` : "—";
      const end = c.endState ? `(${c.endState.x},${c.endState.y}) ${DIR_LABELS[c.endState.directionName] || c.endState.directionName}` : "未返回";
      return `#${idx + 1} ${start} → ${end}${c.contractKept ? " ✓" : " ✗"}`;
    }).join(" ｜ ") || "无调用";
    const summaryText = `木材${attempt.supplyCollected ? "已领" : "未领"} · ↻转盘触发 ${attempt.rotatorCount ?? 0} 次 · 调用 ${attempt.callCount ?? 0}/${attempt.expectedCalls ?? 0} · 约定：${contractText}`;
    const recentEvents = (attempt.events || []).slice(-14);

    return `<details class="early-result early-evidence-disclosure">
      <summary><span>运行记录</span><strong>${esc(statusLabel)}</strong></summary>
      <div class="early-evidence-body">
        <p>${esc(attempt.failure || "每次调用 build_house() 均穿过转向盘建成工地，并在结束时准时回到原路口朝东。")}</p>
        <p>${esc(summaryText)}</p>
        <p>${esc(`路口起止核对：${callsSummary}`)}</p>
        <ol class="early-trace">${recentEvents.map((item) => `<li>${esc(item.stepLabel || "世界")}：${esc(item.message)}</li>`).join("")}</ol>
      </div>
    </details>`;
  }

  function render(m, p, { storage = "", running = false, playback = null, state = null } = {}) {
    const L = root.CodeQuestTownV23Lesson10;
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
          <summary>俯视图与路口契约</summary>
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
        ${gate.mastered ? "<p>已掌握：你已在不同转向圆盘与高差沙盘中独立完成符合路口调用约定的建房任务。</p>" : ""}
      </details>`;
  }

  root.CodeQuestTownV23Lesson10UI = { builder, render, map };
})(typeof globalThis !== "undefined" ? globalThis : window);
