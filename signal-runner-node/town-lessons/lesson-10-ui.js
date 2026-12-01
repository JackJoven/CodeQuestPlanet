// 归属工单：09a · v2.2 第 10 课：函数调用约定（支路盖房后回到路口且朝向不变）（课程界面 UI）
// PRD 第 5 节对应行：| 10 | 调用约定 | 每盖完一座要回到“路口、朝东”，否则下一座盖歪 | — | 每次调用结束时位置与朝向满足约定 | 函数结束朝向不一致 |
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
    windmill: { fill: "#466e4c", stroke: "#d5f5b0", text: "风" },
    bakery: { fill: "#a84a26", stroke: "#ffd267", text: "烤" },
    blacksmith: { fill: "#5e4970", stroke: "#d5bfff", text: "铁" },
    "shop-live": { fill: "#8f3b3b", stroke: "#ffba94", text: "铺" },
    well: { fill: "#1d6f8f", stroke: "#8ae6ff", text: "泉" },
    canal: { fill: "#1c7aa1", stroke: "#82e5ff", text: "渠" },
    stall: { fill: "#7d4928", stroke: "#ffd267", text: "摊" },
    "farm-plot": { fill: "#4b6f35", stroke: "#c7e887", text: "田" },
    house: { fill: "#6e4e35", stroke: "#f0b67d", text: "屋" },
    "house-blue": { fill: "#385b7c", stroke: "#9ed7ff", text: "宅" },
    pines: { fill: "#1f5438", stroke: "#7cd196", text: "林" },
    crates: { fill: "#593f2a", stroke: "#c7955c", text: "箱" }
  };

  function siteStatus(site, lastFailure) {
    const parts = Array.isArray(site?.parts) ? site.parts : [];
    const failedHere = Boolean(
      lastFailure
      && lastFailure.action === "build"
      && ((site?.id && lastFailure.siteId === site.id)
        || (site?.at && lastFailure.at
          && Number(lastFailure.at.x) === Number(site.at.x)
          && Number(lastFailure.at.y) === Number(site.at.y)))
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

  function extractLiveContractCalls(m, attempt, playback) {
    const L = root.CodeQuestTownLesson10;
    const events = playback?.execution?.events;
    if (Array.isArray(events) && events.length && !playback.finished) {
      const upto = Number.isInteger(playback.index) ? events.slice(0, playback.index) : events;
      const pairs = L.functionPairs(upto);
      if (pairs.length) {
        return pairs.map(({ call, end }, idx) => {
          const startPos = { x: call.state?.x, y: call.state?.y };
          const startDir = call.state?.directionName || "E";
          const endPos = end ? { x: end.state?.x, y: end.state?.y } : null;
          const endDir = end ? (end.state?.directionName || null) : null;
          const returned = Boolean(end);
          const samePos = Boolean(returned && endPos && endPos.x === startPos.x && endPos.y === startPos.y);
          const sameDir = Boolean(returned && endDir && endDir === startDir);
          return {
            callIndex: idx + 1,
            startPos,
            startDir,
            endPos,
            endDir,
            returned,
            contractOk: Boolean(returned && samePos && sameDir)
          };
        });
      }
    }
    if (Array.isArray(attempt?.calls) && attempt.calls.length) {
      return attempt.calls;
    }
    return [];
  }

  function formatPointDir(pos, dir) {
    if (!pos || !Number.isFinite(Number(pos.x)) || !Number.isFinite(Number(pos.y))) return "—";
    const arrow = ARROWS[dir] || "";
    const label = dir ? `${arrow} ${dir}` : "—";
    return `(${pos.x},${pos.y}) ${label}`;
  }

  function renderContractTable(m, calls) {
    const junctions = m.townLessonMeta?.junctions || [];
    if (!calls.length) {
      const jList = junctions.map((j, idx) => `${idx + 1}号路口(${j.at.x},${j.at.y})→E`).join(" · ");
      return `<div class="early-call-table" aria-label="函数出口约定检查表">
        <div class="early-call-head"><span>调用</span><strong>入口状态</strong><strong>出口约定（目标）</strong><b>状态</b></div>
        <div><span>约定</span><strong>沿主街到达路口 → E</strong><strong>退回原路口并朝 → E</strong><b>待运行</b></div>
      </div>
      ${jList ? `<p class="early-note">路口坐标：${esc(jList)}</p>` : ""}`;
    }

    const rows = calls.map((c, idx) => {
      const verdict = !c.returned
        ? { cls: "", text: "执行中" }
        : c.contractOk
          ? { cls: "is-ok", text: "守约 ✓" }
          : { cls: "is-bad", text: "违约 ×" };
      const exitText = c.returned ? formatPointDir(c.endPos, c.endDir) : "尚未退出";
      return `<div>
        <span>#${c.callIndex || idx + 1}</span>
        <strong>${esc(formatPointDir(c.startPos, c.startDir))}</strong>
        <strong class="${verdict.cls}">${esc(exitText)}</strong>
        <b class="${verdict.cls}">${verdict.text}</b>
      </div>`;
    }).join("");

    return `<div class="early-call-table" aria-label="每次 build_house() 出口契约状态">
      <div class="early-call-head"><span>调用</span><strong>进入时</strong><strong>结束时</strong><b>契约</b></div>
      ${rows}
    </div>`;
  }

  function map(m, state, townState, contractCalls = []) {
    const size = 28;
    const rules = root.CodeQuestWorldRules;
    const grid = m.grid || [];
    const width = (grid[0] || "").length;
    const height = grid.length;
    const town = townState || m.town || { sites: [] };
    const sites = Array.isArray(town.sites) ? town.sites : [];
    const junctions = m.townLessonMeta?.junctions || [];
    const branches = m.townLessonMeta?.branches || [];
    const landmarkByCoord = new Map();
    for (const item of m.townLessonMeta?.landmarks || []) {
      if (item?.at && item?.kind) landmarkByCoord.set(`${item.at.x},${item.at.y}`, item.kind);
    }
    const pos = {
      x: Number.isFinite(Number(state?.x)) ? Number(state.x) : Number(m.startOverride?.x || 0),
      y: Number.isFinite(Number(state?.y)) ? Number(state.y) : Number(m.startOverride?.y || 0)
    };
    const dir = state?.dir || state?.directionName || m.startDir || "E";

    const cells = grid.flatMap((row, y) => [...row].map((tile, x) => {
      if (tile === "_" || tile === " ") return "";
      const key = `${x},${y}`;
      const siteIdx = sites.findIndex((item) => item.at?.x === x && item.at?.y === y);
      const junctionIdx = junctions.findIndex((item) => item.at?.x === x && item.at?.y === y);
      const branchIdx = branches.findIndex((item) => item.at?.x === x && item.at?.y === y);
      const isStart = m.startOverride?.x === x && m.startOverride?.y === y;
      const rx = x * size + 1;
      const ry = y * size + 1;

      if (tile === "~") {
        return `<g>
          <rect x="${rx}" y="${ry}" width="${size - 2}" height="${size - 2}" rx="4" fill="#1b6ca8" stroke="#6cc9ff" stroke-width="0.9"/>
          <text x="${x * size + size / 2}" y="${y * size + 18}" text-anchor="middle" fill="#c7efff" font-size="10" font-weight="700">~</text>
        </g>`;
      }

      if (siteIdx >= 0) {
        const site = sites[siteIdx];
        const status = siteStatus(site, town.lastFailure);
        return `<g>
          <rect x="${rx}" y="${ry}" width="${size - 2}" height="${size - 2}" rx="4" fill="${status.fill}" stroke="${status.stroke}" stroke-width="1.6"/>
          <text x="${x * size + size / 2}" y="${y * size + 10}" text-anchor="middle" fill="#e9eefc" font-size="7">${esc(site.id)}</text>
          <text x="${x * size + size / 2}" y="${y * size + 22}" text-anchor="middle" fill="#ffffff" font-size="10.5" font-weight="700">${status.text}</text>
        </g>`;
      }

      if (branchIdx >= 0) {
        return `<g>
          <rect x="${rx}" y="${ry}" width="${size - 2}" height="${size - 2}" rx="4" fill="#2c5b7c" stroke="#7cc8ff" stroke-width="1.2"/>
          <text x="${x * size + size / 2}" y="${y * size + 18}" text-anchor="middle" fill="#d9f2ff" font-size="9.5" font-weight="700">支</text>
        </g>`;
      }

      if (junctionIdx >= 0) {
        return `<g>
          <rect x="${rx}" y="${ry}" width="${size - 2}" height="${size - 2}" rx="4" fill="#2d4c77" stroke="#ffd267" stroke-width="1.5" stroke-dasharray="3 2"/>
          <text x="${x * size + size / 2}" y="${y * size + 10}" text-anchor="middle" fill="#ffe699" font-size="7">口${junctionIdx + 1}</text>
          <text x="${x * size + size / 2}" y="${y * size + 21.5}" text-anchor="middle" fill="#8be5ff" font-size="8" font-weight="700">→E</text>
        </g>`;
      }

      const landmarkKind = landmarkByCoord.get(key) || (tile === "#" ? "crates" : null);
      const landmarkStyle = landmarkKind ? LANDMARK_STYLES[landmarkKind] : null;
      if (landmarkStyle) {
        return `<g>
          <rect x="${rx}" y="${ry}" width="${size - 2}" height="${size - 2}" rx="4" fill="${landmarkStyle.fill}" stroke="${landmarkStyle.stroke}" stroke-width="1"/>
          <text x="${x * size + size / 2}" y="${y * size + 18}" text-anchor="middle" fill="#ffffff" font-size="9.5" font-weight="700">${landmarkStyle.text}</text>
        </g>`;
      }

      const h = rules ? rules.height(m.terrain, { x, y }) : 0;
      const fill = (tile === "s" || tile === "S")
        ? "#96723c"
        : (["#284f49", "#356145", "#47734b"][h] || "#284f49");
      const stroke = (tile === "s" || tile === "S") ? 'stroke="#f0cb82" stroke-width="0.9"' : "";
      const label = isStart ? "起→" : "";
      return `<g>
        <rect x="${rx}" y="${ry}" width="${size - 2}" height="${size - 2}" rx="4" fill="${fill}" ${stroke}/>
        ${label ? `<text x="${x * size + size / 2}" y="${y * size + 18}" text-anchor="middle" fill="#bfe2ff" font-size="8.5" font-weight="700">${label}</text>` : ""}
      </g>`;
    })).join("");

    const siteSummary = sites.map((s) => `${s.id}(${s.at.x},${s.at.y}):${siteStatus(s, town.lastFailure).text}`).join(" ");
    const nova = `
      <circle cx="${pos.x * size + size / 2}" cy="${pos.y * size + size / 2}" r="10" fill="#111d45" stroke="#8be5ff" stroke-width="2"/>
      <text x="${pos.x * size + size / 2}" y="${pos.y * size + size / 2 + 4}" text-anchor="middle" fill="#ffffff" font-size="12" font-weight="700">${ARROWS[dir] || "→"}</text>
    `;

    return `<svg class="early-map progressive-map" viewBox="0 0 ${width * size} ${height * size}" role="img" aria-label="${esc(m.early?.title || "第10课")}俯视图；Nova 位于 (${pos.x},${pos.y}) 朝${DIR_LABELS[dir] || "东"}；工地状态 ${esc(siteSummary)}">${cells}${nova}</svg>
      <p class="early-note">图例：口→E=约定退回原路口并朝东(→ E) · 支=北侧支路 · H1/H2…=工地进度(空/墙/屋/完/错) · ~=沿街水渠 · 林/箱/风/烤/铁/泉/铺/田=小镇公园地标 · 箭头=Nova(${DIR_LABELS[dir] || "东"})</p>
      ${renderContractTable(m, contractCalls)}`;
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
      : "约定：左转进支路盖好 墙 → 屋顶 → 门 后，务必掉头退回原路口并恢复向东（E）。";

    return `<fieldset class="parameter-function progressive-function" ${running ? "disabled" : ""}>
      <legend>函数蓝图 · def ${L.FUNCTION_NAME}(): （${d.functionCommands.length} / ${L.FUNCTION_LIMIT}）</legend>
      <p>${esc(helperText)}</p>
      <div class="progressive-function-palette">${fnPalette}</div>
      <ol class="progressive-function-list">${chips || '<li class="is-empty">点上方指令卡，写入进支路、盖房与退回步骤</li>'}</ol>
      ${d.functionCommands.length ? `<div class="early-options" style="margin-top:10px;"><button type="button" class="inline-button" data-lesson-action="clear-function" ${running ? "disabled" : ""}>清空蓝图</button></div>` : ""}
    </fieldset>`;
  }

  function builder(m, p, { running = false, playback = null, state = null, notice = "" } = {}) {
    const L = root.CodeQuestTownLesson10;
    const d = L.draft(p);
    const desc = L.describeProgram(m, d, true);
    const event = playback?.event || null;
    const liveTown = event?.state?.town || m.town;
    const sites = liveTown?.sites || [];
    const builtCount = sites.filter((s) => {
      const parts = s.parts || [];
      return parts.includes("wall") && parts.includes("roof") && parts.includes("door");
    }).length;
    const siteTags = sites.map((s) => `${s.id}:${siteStatus(s, liveTown?.lastFailure).text}`).join(" · ");
    const liveX = Number.isFinite(Number(event?.state?.x))
      ? Number(event.state.x)
      : (Number.isFinite(Number(state?.x)) ? Number(state.x) : Number(m.startOverride?.x || 0));
    const liveY = Number.isFinite(Number(event?.state?.y))
      ? Number(event.state.y)
      : (Number.isFinite(Number(state?.y)) ? Number(state.y) : Number(m.startOverride?.y || 0));
    const liveDir = event?.state?.directionName || state?.dir || state?.directionName || m.startDir || "E";

    const latest = (p.attempts || []).at(-1);
    const attempt = latest?.challengeKey === m.early.key ? latest : null;
    const contractCalls = extractLiveContractCalls(m, attempt, playback);
    const contractTag = contractCalls.length
      ? (contractCalls.every((c) => !c.returned || c.contractOk) ? "约定正常" : "出口违约")
      : "约定：回到路口→E";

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

    const stats = `小屋 ${builtCount}/${sites.length}（${siteTags}） · (${liveX},${liveY}) 朝${DIR_LABELS[liveDir] || "东"} · 蓝图 ${d.functionCommands.length}/${L.FUNCTION_LIMIT} · ${contractTag}`;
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
      ? "出口约定成立"
      : (attempt.contractViolations?.length ? "出口约定被破坏" : "继续调整");
    const completedList = (attempt.completedSites || []).join("、") || "无";
    const summaryText = `函数调用 ${attempt.callCount ?? 0}/${attempt.expectedCalls ?? 0} · 守约工地 ${attempt.completedSites?.length ?? 0} 块（${completedList}） · 全镇小屋 ${attempt.builtSites?.length ?? 0}/${attempt.totalSites ?? 0}`;
    const recentEvents = (attempt.events || []).slice(-14);

    return `<details class="early-result early-evidence-disclosure">
      <summary><span>运行记录</span><strong>${esc(statusLabel)}</strong></summary>
      <div class="early-evidence-body">
        <p>${esc(attempt.failure || "所有路口均已按『回到原路口并恢复向东（E）』约定盖好小屋。")}</p>
        <p>${esc(summaryText)}</p>
        ${renderContractTable(m, attempt.calls || [])}
        <ol class="early-trace">${recentEvents.map((item) => `<li>${esc(item.stepLabel || "世界")}：${esc(item.message)}</li>`).join("")}</ol>
      </div>
    </details>`;
  }

  function render(m, p, { storage = "", running = false, playback = null, state = null } = {}) {
    const L = root.CodeQuestTownLesson10;
    const d = L.draft(p);
    const gate = root.CodeQuestEvidence.stateGate(p, L.revision);
    const latest = (p.attempts || []).at(-1);
    const attempt = latest?.challengeKey === m.early.key ? latest : null;
    const desc = L.describeProgram(m, d, true);
    const liveState = state || playback?.event?.state || null;
    const liveTown = playback?.event?.state?.town || m.town;
    const contractCalls = extractLiveContractCalls(m, attempt, playback);
    const doneCount = [gate.guided, gate.transfer].filter(Boolean).length;

    return `<div class="early-heading">
        <h2>${esc(m.early.title)}</h2>
        <span class="early-badge">${gate.mastered ? "已掌握" : `第 ${m.lessonNo} 课 · 调用约定`}</span>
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
          <summary>俯视图与路口约定状态</summary>
          ${map(m, liveState, liveTown, contractCalls)}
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
        ${gate.mastered ? "<p>已掌握：你已在不同间距街道下守住『回到原路口且朝向不变』的函数约定。</p>" : ""}
      </details>`;
  }

  root.CodeQuestTownLesson10UI = { builder, render, map };
})(typeof globalThis !== "undefined" ? globalThis : window);
