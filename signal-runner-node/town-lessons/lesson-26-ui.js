// 归属工单：12 · 阶段 4（规划与协作）（第 26 课 · 数据建桥：木板桥施工单 · 课程界面 UI）
// PRD 第 5 节对应行：| 26 | 数据建桥 | 按施工清单造桥连通新岛（沿用现有数据建桥机制，外观换成木板桥） | — | 每项数据生成一块桥板，缺项就断 | 漏项、整体偏移 |
(function (root) {
  "use strict";

  const esc = (value) => String(value ?? "").replace(/[&<>"']/g, (ch) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[ch]);

  const ARROWS = { N: "↑", E: "→", S: "↓", W: "←" };
  const DIR_LABELS = { N: "北", E: "东", S: "南", W: "西" };

  const LANDMARK_BADGES = {
    bakery: { fill: "#6e4630", stroke: "#f4b942", text: "烘" },
    windmill: { fill: "#466e4c", stroke: "#d5f5b0", text: "风" },
    house: { fill: "#6e4e35", stroke: "#f0b67d", text: "屋" },
    "house-blue": { fill: "#385b7c", stroke: "#9ed7ff", text: "宅" },
    stall: { fill: "#7d4928", stroke: "#ffd267", text: "摊" },
    crates: { fill: "#593f2a", stroke: "#c7955c", text: "箱" },
    pines: { fill: "#1f5438", stroke: "#7cd196", text: "林" }
  };

  function A() {
    return root.CodeQuestTownLesson26;
  }

  function selectField(field, label, value, options, disabled) {
    return `<label class="parameter-field"><span>${esc(label)}</span><select data-lesson-field="${esc(field)}" aria-label="${esc(label)}" ${disabled ? "disabled" : ""}><option value="">请选择</option>${options.map((opt) => `<option value="${esc(opt.value)}" ${String(value) === String(opt.value) ? "selected" : ""}>${esc(opt.label)}</option>`).join("")}</select></label>`;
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

  function resolveLiveGrid(m, state, playback) {
    const liveGrid = playback?.event?.state?.worldBuild?.grid;
    if (Array.isArray(liveGrid) && liveGrid.length) return liveGrid;
    if (Array.isArray(state?.worldBuild?.grid) && state.worldBuild.grid.length) return state.worldBuild.grid;
    return Array.isArray(m?.grid) ? m.grid : [];
  }

  function latestMatchingAttempt(m, p) {
    const L = A();
    const list = Array.isArray(p?.attempts) ? p.attempts : [];
    const targetKey = m?.early?.key || "";
    const Ev = root.CodeQuestEvidence;
    const fp = Ev && m ? Ev.fingerprint(m) : "";
    for (let i = list.length - 1; i >= 0; i -= 1) {
      const a = list[i];
      if (a && a.contentRevision === L.revision && a.challengeKey === targetKey && (!fp || !a.fingerprint || a.fingerprint === fp)) {
        return a;
      }
    }
    return null;
  }

  function map(m, state = null, playbackOrContext = null) {
    const playback = playbackOrContext?.event ? playbackOrContext : playbackOrContext?.playback || null;
    const size = 26;
    const baseGrid = Array.isArray(m?.grid) ? m.grid : [];
    const liveGrid = resolveLiveGrid(m, state, playback);
    const width = (liveGrid[0] || "").length * size;
    const height = liveGrid.length * size;
    const actor = resolveActor(m, state, playback);
    const meta = m?.townLessonMeta || {};
    const gapSet = new Set((meta.gaps || []).map((pt) => `${pt.x},${pt.y}`));
    const landmarkMap = new Map();
    for (const lm of meta.landmarks || []) {
      if (lm?.at && lm?.kind) landmarkMap.set(`${lm.at.x},${lm.at.y}`, lm.kind);
    }
    for (const tr of meta.trees || []) {
      landmarkMap.set(`${tr[0]},${tr[1]}`, "pines");
    }

    const collisionEvent = playback?.event?.type === "collision-fail" ? playback.event : null;
    const collisionKey = collisionEvent && Number.isFinite(Number(collisionEvent.attemptedX))
      ? `${collisionEvent.attemptedX},${collisionEvent.attemptedY}`
      : "";

    const cells = liveGrid.flatMap((row, y) => [...row].map((tile, x) => {
      if (tile === "_" || tile === " ") return "";
      const key = `${x},${y}`;
      const rx = x * size + 1;
      const ry = y * size + 1;
      const cx = x * size + size / 2;
      const wasWater = baseGrid[y]?.[x] === "~";
      const isGapCell = gapSet.has(key);

      if (key === collisionKey) {
        return `<g>
          <rect x="${rx}" y="${ry}" width="${size - 2}" height="${size - 2}" rx="4" fill="#7f1d1d" stroke="#fca5a5" stroke-width="1.6"/>
          <text x="${cx}" y="${y * size + 17}" text-anchor="middle" fill="#fecaca" font-size="10" font-weight="800">断!</text>
        </g>`;
      }

      if (wasWater && tile === "s") {
        return `<g>
          <rect x="${rx}" y="${ry}" width="${size - 2}" height="${size - 2}" rx="4" fill="#9c632e" stroke="#ffe09c" stroke-width="1.5"/>
          <text x="${cx}" y="${y * size + 17}" text-anchor="middle" fill="#ffffff" font-size="9.5" font-weight="800">桥</text>
        </g>`;
      }

      if (tile === "~") {
        return `<g>
          <rect x="${rx}" y="${ry}" width="${size - 2}" height="${size - 2}" rx="4" fill="${isGapCell ? "#145388" : "#1b6ca8"}" stroke="${isGapCell ? "#ffd267" : "#6cc9ff"}" stroke-width="${isGapCell ? "1.3" : "0.8"}" ${isGapCell ? 'stroke-dasharray="3 2"' : ""}/>
          <text x="${cx}" y="${y * size + 17}" text-anchor="middle" fill="${isGapCell ? "#fde68a" : "#c7efff"}" font-size="${isGapCell ? "9.5" : "9"}" font-weight="700">${isGapCell ? "缺" : "~"}</text>
        </g>`;
      }

      const lmKind = landmarkMap.get(key);
      if (lmKind && LANDMARK_BADGES[lmKind]) {
        const lm = LANDMARK_BADGES[lmKind];
        return `<g>
          <rect x="${rx}" y="${ry}" width="${size - 2}" height="${size - 2}" rx="4" fill="${lm.fill}" stroke="${lm.stroke}" stroke-width="1"/>
          <text x="${cx}" y="${y * size + 17}" text-anchor="middle" fill="#ffffff" font-size="9.5" font-weight="700">${lm.text}</text>
        </g>`;
      }

      const isStart = tile === "S";
      const isMill = tile === "R";
      const isSupply = tile === "B";
      const isRoad = tile === "s" || isStart || isMill || isSupply;
      const fill = isMill
        ? "#5b3b8c"
        : isStart
          ? "#245478"
          : isSupply
            ? "#8a5a24"
            : isRoad
              ? "#6b5539"
              : "#2e5c45";
      const stroke = isMill
        ? 'stroke="#e0b8ff" stroke-width="1.5"'
        : isStart
          ? 'stroke="#8be5ff" stroke-width="1.4"'
          : isRoad
            ? 'stroke="#d8b578" stroke-width="0.8"'
            : "";
      const text = isMill ? "磨" : isStart ? "起" : isSupply ? "木" : "";

      return `<g>
        <rect x="${rx}" y="${ry}" width="${size - 2}" height="${size - 2}" rx="4" fill="${fill}" ${stroke}/>
        ${text ? `<text x="${cx}" y="${y * size + 17}" text-anchor="middle" fill="#ffffff" font-size="9" font-weight="700">${text}</text>` : ""}
      </g>`;
    })).join("");

    const arrow = ARROWS[actor.dir] || "→";
    const dirName = DIR_LABELS[actor.dir] || "东";
    return `<div class="data-map-wrap"><svg class="early-map parameter-map" viewBox="0 0 ${width} ${height}" role="img" aria-label="${esc(m?.early?.title || "第 26 课木板桥施工岛")}俯视图：Nova 位于 (${actor.x},${actor.y}) 朝${dirName}">${cells}<circle cx="${actor.x * size + size / 2}" cy="${actor.y * size + size / 2}" r="9.5" fill="#111d45" stroke="#8be5ff" stroke-width="2"/><text x="${actor.x * size + size / 2}" y="${actor.y * size + size / 2 + 4}" text-anchor="middle" fill="#ffffff" font-size="11.5" font-weight="700">${arrow}</text></svg><p class="early-map-caption">起=西村起点 S · 缺=待铺河道缺口 · 桥=已铺木板 · 断!=缺口落水 · 磨=东岸磨坊 R · Nova（${esc(dirName)}）</p></div>`;
  }

  function renderGapEditor(m, d, running) {
    const expectedGaps = m?.data?.gaps || [];
    const expectedText = expectedGaps.map((pt) => `(${pt.x}, ${pt.y})`).join("、");
    const chips = (d.gaps || []).map((pt, idx) => `<li class="data-chip">
      <strong>#${idx + 1} (${esc(pt.x)}, ${esc(pt.y)})</strong>
      <span>
        <button type="button" data-lesson-action="gap-left" data-value="${idx}" aria-label="第 ${idx + 1} 项左移" ${running || idx === 0 ? "disabled" : ""}>←</button>
        <button type="button" data-lesson-action="gap-right" data-value="${idx}" aria-label="第 ${idx + 1} 项右移" ${running || idx === d.gaps.length - 1 ? "disabled" : ""}>→</button>
        <button type="button" data-lesson-action="gap-remove" data-value="${idx}" aria-label="移除缺口 (${esc(pt.x)}, ${esc(pt.y)})" ${running ? "disabled" : ""}>×</button>
      </span>
    </li>`).join("");

    const addButtons = expectedGaps.map((pt) => {
      const val = `${pt.x},${pt.y}`;
      return `<button type="button" data-lesson-action="gap-add" data-value="${esc(val)}" ${running ? "disabled" : ""}>+ (${esc(pt.x)}, ${esc(pt.y)})</button>`;
    }).join("");

    return `<div class="data-instruction">
        <span>待连通河道缺口（${expectedGaps.length} 格）</span>
        <strong>${esc(expectedText)} · ${esc(m?.townLessonMeta?.riverDesc || "")}</strong>
      </div>
      <div class="data-editor" aria-label="木板桥施工清单 gaps 编辑区">
        <ol class="data-chip-list">${chips || '<li class="data-empty">请点下方坐标按钮加入 gaps 施工清单（可删去任意一格验证旧桥板消失）</li>'}</ol>
        <div class="data-add-list">${addButtons}${d.gaps.length ? `<button type="button" data-lesson-action="gap-clear" ${running ? "disabled" : ""}>清空清单</button>` : ""}</div>
      </div>`;
  }

  function controls(L, d, running) {
    return `<fieldset class="advanced-control-grid" aria-label="木板桥施工参数配置" ${running ? "disabled" : ""}>
      ${selectField("traversal", "1. 施工循环方式", d.traversal, L.TRAVERSAL_MODES, running)}
      ${selectField("offset", "2. 施工坐标偏移", d.offset, L.OFFSET_MODES, running)}
      ${selectField("bridgeCount", "3. 固定块数（仅写死模式生效）", d.bridgeCount, L.BRIDGE_COUNTS, running)}
    </fieldset>`;
  }

  function renderBridgeTable(m, attempt, playback) {
    const liveGrid = resolveLiveGrid(m, null, playback);
    const metaGaps = m?.data?.gaps || [];
    const rows = Array.isArray(attempt?.gapRows) && !playback?.event
      ? attempt.gapRows
      : metaGaps.map((pt) => {
        const placed = liveGrid[pt.y]?.[pt.x] === "s";
        return {
          x: pt.x,
          y: pt.y,
          inList: true,
          placed,
          statusText: placed ? "已铺木板 ✓" : "水域 ~（未连通）"
        };
      });

    const rowHtml = rows.map((row, idx) => `<div>
      <span>#${idx + 1} (${esc(row.x)}, ${esc(row.y)})</span>
      <strong>${row.inList ? "在 gaps 清单内" : "不在当前清单"}</strong>
      <strong>${row.placed ? "蓝图已变为木板桥 s" : "保持河水 ~"}</strong>
      <b class="${row.placed ? "is-ok" : "is-bad"}">${esc(row.statusText)}</b>
    </div>`).join("");

    const probe = !playback?.event ? attempt?.probeResult : null;
    const probeHtml = probe && probe.ran
      ? `<div>
        <span>隐藏加宽测验</span>
        <strong>扩展至 ${esc(probe.expectedCount)} 格河道</strong>
        <strong>实际铺设 ${esc(probe.placedCount)} 块</strong>
        <b class="${probe.ok ? "is-ok" : "is-bad"}">${probe.ok ? "动态扩展通过 ✓" : "写死次数失败 ✗"}</b>
      </div>`
      : "";

    return `<div class="early-call-table" aria-label="河道缺口与木板桥重建核对表">
      <div class="early-call-head"><span>缺口格</span><strong>清单状态</strong><strong>世界重建结果</strong><b>验收</b></div>
      ${rowHtml}
      ${probeHtml}
    </div>`;
  }

  function builder(m, p, { running = false, playback = null, state = null, notice = "" } = {}) {
    const L = A();
    const d = L.draft(p);
    const desc = L.describeProgram(m, d, true);
    const event = playback?.event || null;
    const limit = Number.isInteger(m?.limit) && m.limit > 0 ? m.limit : L.DEFAULT_LIMIT;
    const full = d.commands.length >= limit && d.selected === null;

    const palette = L.MAIN_ALLOWED.map((action) => {
      const info = L.ACTIONS[action];
      const isLogic = info.kind === "logic" || info.kind === "data";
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

    const livePlacements = playback?.event?.state?.worldBuild?.placements;
    const attempt = latestMatchingAttempt(m, p);
    const placedCount = Array.isArray(livePlacements)
      ? livePlacements.length
      : (attempt ? Number(attempt.placementsCount || 0) : 0);
    const expectedCount = (m?.data?.gaps || []).length;

    const counters = `<div class="state-counters" aria-live="polite">
      <span>当前清单 <strong>len(gaps) = ${d.gaps.length}</strong>（需连通 ${expectedCount} 格）</span>
      <span>本次已铺桥板 <strong>${placedCount} / ${expectedCount} 块</strong></span>
    </div>`;
    const liveFlow = event ? `<p class="parameter-live-flow" role="status">${esc(event.message)}</p>` : "";
    const feedbackNotice = notice ? `<p class="early-feedback" role="status">${esc(notice)}</p>` : "";

    return {
      palette,
      list,
      definition: "",
      hideFunctionTab: true,
      functionTabLabel: "施工单",
      count: d.commands.length,
      replacing: d.selected !== null,
      undo: Boolean(d.undo || d.commands.length || d.gaps.length),
      feedback: `${counters}${liveFlow}${feedbackNotice}`
    };
  }

  function evidence(m, attempt) {
    if (!attempt) return "";
    const statusLabel = attempt.success
      ? "施工清单与桥板完全对齐 ✓"
      : attempt.worldSuccess
        ? "需要修正循环或消除硬编码"
        : "木板桥尚未完全连通";
    const summary = `清单 ${attempt.programModel?.gaps?.length || 0} 格 · 实际铺设 ${attempt.placementsCount ?? 0} 块 · 目标缺口 ${attempt.expectedGapCount ?? 0} 格`;
    return `<details class="early-result early-evidence-disclosure">
      <summary><span>运行与重建证据</span><strong>${esc(statusLabel)}</strong></summary>
      <div class="early-evidence-body">
        <p>${esc(attempt.failure || "每次运行均从原始蓝图干净重建，且加宽河道自动通过。")}</p>
        <p>${esc(summary)}</p>
        ${renderBridgeTable(m, attempt, null)}
        <ol class="early-trace">${(attempt.events || []).slice(-14).map((item) => `<li>${esc(item.stepLabel || "施工")}：${esc(item.message)}</li>`).join("")}</ol>
      </div>
    </details>`;
  }

  function render(m, p, { storage = "", running = false, playback = null, state = null } = {}) {
    const L = A();
    const d = L.draft(p);
    const gate = root.CodeQuestEvidence.stateGate(p, L.revision);
    const attempt = latestMatchingAttempt(m, p);
    const desc = L.describeProgram(m, d, true);

    return `<section class="early-lesson-shell">
      <div class="early-heading">
        <h2>${esc(m.early.title)}</h2>
        <span>第 ${L.LESSON_NO} 课</span>
      </div>
      <div class="early-phases">
        ${m.early.phaseLabels.map((label, idx) => `<button type="button" disabled aria-pressed="${(m.early.independent ? 1 : 0) === idx}"><span>${idx + 1}</span>${esc(label)}${idx === 0 && gate.guided ? " ✓" : idx === 1 && gate.transfer ? " ✓" : ""}</button>`).join("")}
      </div>
      <p class="early-goal"><strong>${esc(m.townVariantTitle || "")}</strong>：${esc(m.early.goal)}</p>
      <p class="early-rule">${esc(m.early.rule)}</p>
      ${renderGapEditor(m, d, running)}
      ${controls(L, d, running)}
      <details class="parameter-code">
        <summary>查看同步生成的 Python 施工代码</summary>
        <pre><code>${esc(desc.source)}</code></pre>
      </details>
      <details class="early-help-details">
        <summary>需要帮助？</summary>
        <div class="early-help">
          ${m.early.hints.map((hint, idx) => `<button type="button" data-early-action="hint" data-value="${idx + 1}">${idx + 1}级：${esc(hint)}</button>`).join("")}
        </div>
      </details>
      <details class="parameter-overview" open>
        <summary>河道施工俯视图与落点状态</summary>
        ${map(m, state, playback)}
      </details>
      ${renderBridgeTable(m, attempt, playback)}
      ${evidence(m, attempt)}
      ${attempt?.success && !p.mastered && !m.early.independent ? `<button type="button" class="early-primary" data-early-action="next">下一步：${esc(m.early.phaseLabels[1])} →</button>` : ""}
      ${p.mastered ? `<p class="early-mastery">已掌握：第 26 课数据建桥（引导与迁移均已独立验证）。</p>` : ""}
      <p class="early-storage">${esc(storage || "已自动保存")}</p>
    </section>`;
  }

  root.CodeQuestTownLesson26UI = { render, builder, map };
})(typeof globalThis !== "undefined" ? globalThis : window);
