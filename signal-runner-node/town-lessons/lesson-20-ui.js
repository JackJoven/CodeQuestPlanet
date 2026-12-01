// 归属工单：11 · 阶段 3（集市经济）（第 20 课 · 课程界面 UI）
// PRD 第 5 节对应行：| 20 | 返回值 | **瞭望塔**：`look()` 返回前方岔路情况，主程序据此选路 | `look` | 返回值被保存或直接用于条件，且决定了实际走向 | 调用了 `look()` 但不使用结果，固定走一边 |
(function (root) {
  "use strict";

  const PALETTE_ITEMS = [
    { action: "move", label: "前进 move()", hint: "沿朝向移动 1 格" },
    { action: "left", label: "左转 turn_left()", hint: "逆时针转向 90°" },
    { action: "right", label: "右转 turn_right()", hint: "顺时针转向 90°" },
    { action: "check_road", label: "侦察 check_road()", hint: "保存或调用蓝图函数" },
    { action: "if_branch", label: "分支 if / else", hint: "按侦察结果选桥" }
  ];

  const FN_PALETTE_ITEMS = [
    { action: "look", label: "瞭望 look()", hint: "在瞭望塔查看前方路况" },
    { action: "move", label: "前进 move()", hint: "函数内前进一步" },
    { action: "left", label: "左转 turn_left()", hint: "函数内左转" },
    { action: "right", label: "右转 turn_right()", hint: "函数内右转" }
  ];

  const RETURN_MODE_OPTIONS = [
    { value: "return", label: "return look()（原样返回侦察结果）" },
    { value: "side-effect", label: "look()（只侦察，无 return 返回值）" },
    { value: "inverted", label: "反转汇报（故意返回相反结果）" }
  ];

  const BRANCH_COND_OPTIONS = [
    { value: "", label: "请选择判断条件" },
    { value: 'status == "泡泡"', label: 'status == "泡泡"' },
    { value: 'status == "安全"', label: 'status == "安全"' },
    { value: "True", label: "True（固定走真分支）" },
    { value: "False", label: "False（固定走假分支）" }
  ];

  function A() {
    return root.CodeQuestTownLesson20;
  }

  function esc(value) {
    return String(value ?? "")
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;")
      .replaceAll("'", "&#39;");
  }

  function bodyTokenLabel(action) {
    if (action === "move") return "前进";
    if (action === "left") return "左转";
    if (action === "right") return "右转";
    return esc(action);
  }

  function ensureBrowserSetup() {
    if (typeof document === "undefined") return;
    if (!root.__cqpTown20ListHooked) {
      root.__cqpTown20ListHooked = true;
      document.addEventListener("click", (event) => {
        const list = document.getElementById("programList");
        if (!list || !list.contains(event.target)) return;
        const controls = event.target.closest(".town-branch-controls");
        if (controls && !event.target.closest("button[data-lesson-action]")) {
          event.stopPropagation();
        }
      }, true);
    }
  }

  function latestMatchingAttempt(m, p) {
    const adapter = A();
    const list = Array.isArray(p?.attempts) ? p.attempts : [];
    const targetKey = m?.early?.key || "";
    const Ev = root.CodeQuestEvidence;
    const fp = Ev && m ? Ev.fingerprint(m) : "";
    for (let i = list.length - 1; i >= 0; i -= 1) {
      const a = list[i];
      if (a && a.contentRevision === adapter.revision && a.challengeKey === targetKey && (!fp || !a.fingerprint || a.fingerprint === fp)) {
        return a;
      }
    }
    return null;
  }

  function observePlaybackTrace(attempt, playback) {
    if (playback?.playing) {
      const events = Array.isArray(playback.events)
        ? playback.events.slice(0, Number(playback.index || 0) + 1)
        : (playback.event ? [playback.event] : []);
      const lookEv = [...events].reverse().find((ev) => ev.type === "town-look") || null;
      const returnEv = [...events].reverse().find((ev) => ev.type === "function-return") || null;
      return {
        executed: Boolean(lookEv || returnEv),
        lookReport: lookEv ? (lookEv.town?.report ?? lookEv.value ?? null) : null,
        returnValue: returnEv ? returnEv.functionReturn?.value : undefined,
        activeStep: playback.event?.programStep || null,
        activeCallStep: playback.event?.callProgramStep || null
      };
    }
    if (attempt) {
      const events = Array.isArray(attempt.events) ? attempt.events : [];
      const lookEv = [...events].reverse().find((ev) => ev.type === "town-look") || null;
      const returnEv = [...events].reverse().find((ev) => ev.type === "function-return") || null;
      return {
        executed: true,
        lookReport: lookEv ? (lookEv.town?.report ?? lookEv.value ?? null) : null,
        returnValue: returnEv ? returnEv.functionReturn?.value : undefined,
        activeStep: null,
        activeCallStep: null
      };
    }
    return {
      executed: false,
      lookReport: null,
      returnValue: undefined,
      activeStep: null,
      activeCallStep: null
    };
  }

  function renderPaletteHtml(d) {
    return PALETTE_ITEMS.map((item) => `
      <button type="button" class="program-option" data-lesson-action="add" data-value="${esc(item.action)}">
        <strong>${esc(item.label)}</strong>
        <small>${esc(d.selected ? "点击替换选中卡片" : item.hint)}</small>
      </button>
    `).join("");
  }

  function renderSubBranchEditor(step, key, title, addAction, popAction, clearAction) {
    const items = Array.isArray(step[key]) ? step[key] : [];
    const tokens = items.length
      ? items.map((act, idx) => `<span class="badge">${idx + 1}. ${esc(bodyTokenLabel(act))}</span>`).join(" ")
      : `<span class="badge">（待添加分支动作）</span>`;
    return `
      <div class="town-branch-controls" style="margin-top:6px;padding:6px;border-radius:8px;background:rgba(15,23,42,0.06);">
        <div style="font-size:12px;font-weight:700;margin-bottom:4px;">${esc(title)}</div>
        <div style="display:flex;flex-wrap:wrap;gap:4px;margin-bottom:6px;">${tokens}</div>
        <div style="display:flex;flex-wrap:wrap;gap:4px;">
          <button type="button" class="ghost-btn" data-lesson-action="${esc(addAction)}" data-value="${step.id}:move">+前进</button>
          <button type="button" class="ghost-btn" data-lesson-action="${esc(addAction)}" data-value="${step.id}:left">+左转</button>
          <button type="button" class="ghost-btn" data-lesson-action="${esc(addAction)}" data-value="${step.id}:right">+右转</button>
          <button type="button" class="ghost-btn" data-lesson-action="${esc(popAction)}" data-value="${step.id}">退格</button>
          <button type="button" class="ghost-btn" data-lesson-action="${esc(clearAction)}" data-value="${step.id}">清空</button>
        </div>
      </div>
    `;
  }

  function renderMainListHtml(d, traceState) {
    if (!d.commands.length) {
      return `<li class="program-empty">还没有主程序卡片：先走上瞭望塔，再呼叫 <code>check_road()</code> 并接上 <code>if/else</code> 选桥。</li>`;
    }
    return d.commands.map((step, idx) => {
      const stepKey = `command-${step.id}`;
      const isSelected = d.selected === step.id;
      const isCurrent = traceState.activeStep === stepKey || traceState.activeCallStep === stepKey;
      const classes = ["program-chip"];
      if (isSelected) classes.push("is-selected");
      if (isCurrent) classes.push("is-current");

      let extraHtml = "";
      let codeSummary = `${step.action}()`;
      if (step.action === "move") codeSummary = "move()";
      else if (step.action === "left") codeSummary = "turn_left()";
      else if (step.action === "right") codeSummary = "turn_right()";
      else if (step.action === "check_road") {
        codeSummary = step.save === false ? "check_road()  # 未保存返回值" : "status = check_road()";
        extraHtml = `
          <div class="town-branch-controls" style="margin-top:6px;">
            <label style="font-size:12px;">
              返回值处理：
              <select data-lesson-field="saveReturn" data-index="${step.id}">
                <option value="save" ${step.save !== false ? "selected" : ""}>status = check_road()（保存返回值）</option>
                <option value="discard" ${step.save === false ? "selected" : ""}>check_road()（只调用不保存）</option>
              </select>
            </label>
          </div>
        `;
      } else if (step.action === "if_branch") {
        codeSummary = step.cond ? `if ${step.cond}: ... else: ...` : "if [未选条件]: ... else: ...";
        const condOptions = BRANCH_COND_OPTIONS.map((opt) => `
          <option value="${esc(opt.value)}" ${step.cond === opt.value ? "selected" : ""}>${esc(opt.label)}</option>
        `).join("");
        extraHtml = `
          <div class="town-branch-controls" style="margin-top:6px;">
            <label style="font-size:12px;display:block;margin-bottom:4px;">
              判断条件：
              <select data-lesson-field="branchCond" data-index="${step.id}">
                ${condOptions}
              </select>
            </label>
          </div>
          ${renderSubBranchEditor(step, "thenBody", "if 条件成立时（走这条路）", "branch-then-add", "branch-then-pop", "branch-then-clear")}
          ${renderSubBranchEditor(step, "elseBody", "else 条件不成立时（走另一条）", "branch-else-add", "branch-else-pop", "branch-else-clear")}
        `;
      }

      return `
        <li data-program-step="${esc(stepKey)}" class="${classes.join(" ")}">
          <div class="program-chip-head" style="display:flex;justify-content:space-between;align-items:center;gap:8px;width:100%;">
            <span><strong>#${idx + 1}</strong> <code>${esc(codeSummary)}</code></span>
            <span style="display:inline-flex;gap:4px;">
              <button type="button" class="program-replace" data-lesson-action="select" data-value="${step.id}">替换</button>
              <button type="button" class="program-remove" data-lesson-action="remove" data-value="${step.id}" aria-label="删除">×</button>
            </span>
          </div>
          ${extraHtml}
        </li>
      `;
    }).join("");
  }

  function renderDefinitionEditorHtml(m, d, traceState) {
    const modeOptions = RETURN_MODE_OPTIONS.map((opt) => `
      <option value="${esc(opt.value)}" ${d.returnMode === opt.value ? "selected" : ""}>${esc(opt.label)}</option>
    `).join("");

    const fnPalette = FN_PALETTE_ITEMS.map((item) => `
      <button type="button" class="progressive-function-option" data-lesson-action="add-function" data-value="${esc(item.action)}">
        <strong>${esc(item.label)}</strong>
        <small>${esc(d.selectedFunction ? "替换已选卡片" : item.hint)}</small>
      </button>
    `).join("");

    const fnList = d.definition.length
      ? d.definition.map((step, idx) => {
          const isSelected = d.selectedFunction === step.id;
          const isCurrent = traceState.activeStep === `fn-${step.id}`;
          let label = `${step.action}()`;
          if (step.action === "left") label = "turn_left()";
          else if (step.action === "right") label = "turn_right()";
          else if (step.action === "look") {
            if (d.returnMode === "side-effect") label = "look()  # 无 return";
            else if (d.returnMode === "inverted") label = "look()  # 反转返回";
            else label = "return look()";
          }
          return `
            <li class="progressive-function-chip ${isSelected ? "is-selected" : ""} ${isCurrent ? "is-current" : ""}">
              <span>${idx + 1}. <code>${esc(label)}</code></span>
              <span style="display:inline-flex;gap:4px;">
                <button type="button" data-lesson-action="select-function" data-value="${step.id}">替换</button>
                <button type="button" data-lesson-action="remove-function" data-value="${step.id}" aria-label="删除">×</button>
              </span>
            </li>
          `;
        }).join("")
      : `<li class="program-empty">当前函数体为空：请点击下方「瞭望 look()」卡片定义 <code>def check_road():</code>。</li>`;

    return `
      <div class="progressive-function">
        <div class="progressive-function-head" style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
          <strong><code>def ${esc(A().FUNCTION_NAME)}():</code> 瞭望函数蓝图（${d.definition.length}/${m.fnLimit || A().DEFAULT_FN_LIMIT}）</strong>
          <button type="button" class="ghost-btn" data-lesson-action="clear-function">清空函数</button>
        </div>
        <label style="display:block;margin:8px 0;font-size:13px;">
          <code>look()</code> 返回方式：
          <select data-lesson-field="returnMode">
            ${modeOptions}
          </select>
        </label>
        <div class="progressive-function-palette">${fnPalette}</div>
        <ul class="progressive-function-list">${fnList}</ul>
      </div>
    `;
  }

  function renderCodePreviewHtml(m, d, traceState) {
    const desc = A().describeProgram(m, d, true);
    const linesHtml = desc.lines.map((lineText, idx) => {
      const lineNo = idx + 1;
      const activeStep = desc.steps.find((s) => lineNo >= s.line && lineNo <= s.endLine);
      const isActive = activeStep && (traceState.activeStep === activeStep.id || traceState.activeCallStep === activeStep.id);
      return `<div class="code-line ${isActive ? "is-current" : ""}"><span>${lineNo}</span><code>${esc(lineText || " ")}</code></div>`;
    }).join("");
    return `<div class="parameter-code" aria-label="Python 代码预览">${linesHtml}</div>`;
  }

  function renderEvidenceTable(attempt, traceState) {
    if (!attempt && !traceState.executed) {
      return `
        <div class="early-call-table" role="status">
          <div class="early-call-head"><div>步骤</div><div>状态</div><div>侦察记录</div><div>结论</div></div>
          <div class="early-call-row">
            <div>运行前</div>
            <div>待登塔</div>
            <div>尚未调用 look()（不预先剧透前方路况）</div>
            <div>等待运行</div>
          </div>
        </div>
      `;
    }

    const lookCell = traceState.lookReport !== null
      ? `look() → "${esc(traceState.lookReport)}"`
      : "未触发 look()";
    const returnCell = traceState.returnValue !== undefined
      ? `check_road() → ${esc(JSON.stringify(traceState.returnValue))}`
      : "无 return 返回值";

    const rows = [
      `<div class="early-call-row">
        <div>本次侦察</div>
        <div>${esc(lookCell)}</div>
        <div>${esc(returnCell)}</div>
        <div>${attempt ? (attempt.success ? "通过" : "未通过") : "演示中"}</div>
      </div>`
    ];

    for (const fx of attempt?.fixtureResults || []) {
      const routeLabel = fx.visitedBridgeA && !fx.visitedBridgeB
        ? "经直行 A 桥"
        : (fx.visitedBridgeB && !fx.visitedBridgeA ? "经安全 B 桥" : "未完整过桥");
      const statusText = fx.ok ? "通过" : (fx.error || fx.failureCode || "失败");
      rows.push(`
        <div class="early-call-row">
          <div>隐藏场景：${esc(fx.label)}</div>
          <div>返回 ${esc(JSON.stringify(fx.returnValue ?? null))}</div>
          <div>${esc(routeLabel)}（${fx.moveCount} 步）</div>
          <div>${esc(statusText)}</div>
        </div>
      `);
    }

    return `
      <details class="early-evidence-disclosure" ${attempt && !attempt.success ? "open" : ""}>
        <summary>侦察轨迹与双隐藏场景验证（点击展开/收起）</summary>
        <div class="early-call-table">
          <div class="early-call-head"><div>测验场</div><div>侦察/返回</div><div>实际过桥路线</div><div>结果</div></div>
          ${rows.join("")}
        </div>
      </details>
    `;
  }

  function render(m, p, context = {}) {
    ensureBrowserSetup();
    const d = A().draft(p);
    const attempt = latestMatchingAttempt(m, p);
    const traceState = observePlaybackTrace(attempt, context.playback);
    const phaseLabel = m.early?.independent ? "独立迁移挑战" : "双桥引导任务";
    const scoutSummary = traceState.lookReport !== null
      ? `look() → "${traceState.lookReport}"`
      : "路况：待瞭望";
    const returnSummary = traceState.returnValue !== undefined
      ? `返回值：${JSON.stringify(traceState.returnValue)}`
      : "返回值：待运行";
    const hints = Array.isArray(m.early?.hints) ? m.early.hints : [];
    const unlockedCount = Math.min(hints.length, Number(p?.hintLevel || 0));
    const hintsHtml = unlockedCount > 0
      ? `<ul style="margin:6px 0 0 18px;">${hints.slice(0, unlockedCount).map((h) => `<li>${esc(h)}</li>`).join("")}</ul>`
      : "";

    return `
      <section class="parameter-support">
        <div class="parameter-overview">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
            <strong>${esc(m.townVariantTitle || m.early?.title || "第 20 课 · 瞭望塔选路")}</strong>
            <span class="badge">${esc(phaseLabel)}</span>
          </div>
          <p style="margin:6px 0;">${esc(m.early?.goal || "")}</p>
          <div style="display:flex;gap:8px;flex-wrap:wrap;font-size:12px;">
            <span class="badge">${esc(scoutSummary)}</span>
            <span class="badge">${esc(returnSummary)}</span>
            <span class="badge">卡片 ${d.commands.length}/${m.limit || A().DEFAULT_MAIN_LIMIT}</span>
          </div>
          ${hintsHtml}
        </div>
        ${renderCodePreviewHtml(m, d, traceState)}
        ${renderEvidenceTable(attempt, traceState)}
      </section>
    `;
  }

  function builder(m, p, context = {}) {
    ensureBrowserSetup();
    const d = A().draft(p);
    const attempt = latestMatchingAttempt(m, p);
    const traceState = observePlaybackTrace(attempt, context.playback);
    const limit = m.limit || A().DEFAULT_MAIN_LIMIT;
    const notice = context.notice || (attempt ? A().feedback(m, p, attempt) : "先走到中央瞭望塔，在「蓝图」页签编写 return look()，再在主程序保存返回值并分支过桥。");

    return {
      palette: renderPaletteHtml(d),
      list: renderMainListHtml(d, traceState),
      definition: renderDefinitionEditorHtml(m, d, traceState),
      hideFunctionTab: false,
      functionTabLabel: "蓝图",
      count: `${d.commands.length}/${limit}`,
      replacing: Boolean(d.selected),
      undo: Boolean(d.undo),
      feedback: esc(notice)
    };
  }

  function map(m, state, context = {}) {
    const grid = Array.isArray(m?.grid) ? m.grid : [];
    const height = grid.length;
    const width = height ? grid[0].length : 0;
    const cell = 36;
    const svgW = Math.max(120, width * cell);
    const svgH = Math.max(120, height * cell);
    const meta = m?.townLessonMeta || {};
    const towerAt = m?.town?.scout?.towerAt || meta.towerAt || null;
    const bridgeA = meta.bridgeAAt || null;
    const bridgeB = meta.bridgeBAt || null;
    const balloons = Array.isArray(state?.town?.balloons) ? state.town.balloons : [];

    const cells = [];
    for (let y = 0; y < height; y += 1) {
      for (let x = 0; x < width; x += 1) {
        const ch = grid[y][x];
        const px = x * cell;
        const py = y * cell;
        let fill = "#8fd175";
        let mark = "";
        if (ch === "~") {
          fill = "#5ec4f7";
          mark = "~";
        } else if (ch === "#") {
          fill = "#64748b";
          mark = "#";
        } else if (ch === "s" || ch === "S" || ch === "R") {
          fill = "#e6cfa0";
        }
        if (ch === "S") mark = "起";
        if (ch === "R") {
          fill = "#a78bfa";
          mark = "R";
        }
        if (towerAt && towerAt.x === x && towerAt.y === y) {
          fill = "#facc15";
          mark = "塔";
        } else if (bridgeA && bridgeA.x === x && bridgeA.y === y) {
          fill = "#d99b52";
          mark = "A桥";
        } else if (bridgeB && bridgeB.x === x && bridgeB.y === y) {
          fill = "#d99b52";
          mark = "B桥";
        }

        // Strict non-leak: balloons render ONLY when runtime state.town.balloons contains active balloons.
        const activeBalloon = balloons.find((b) => (b.at || b.path?.[0])?.x === x && (b.at || b.path?.[0])?.y === y && b.status !== "popped");
        if (activeBalloon) {
          fill = "#fb7185";
          mark = "泡";
        }

        cells.push(`<rect x="${px}" y="${py}" width="${cell - 1}" height="${cell - 1}" rx="6" fill="${fill}" />`);
        if (mark) {
          cells.push(`<text x="${px + cell / 2}" y="${py + cell / 2 + 4}" text-anchor="middle" font-size="12" font-weight="700" fill="#1e293b">${esc(mark)}</text>`);
        }
      }
    }

    const pos = state && Number.isFinite(state.x) && Number.isFinite(state.y)
      ? { x: state.x, y: state.y }
      : (m?.startOverride || meta.start || null);
    if (pos) {
      const cx = pos.x * cell + cell / 2;
      const cy = pos.y * cell + cell / 2;
      cells.push(`<circle cx="${cx}" cy="${cy}" r="11" fill="#0ea5e9" stroke="#ffffff" stroke-width="2" />`);
    }

    const labelText = context.label || m?.townVariantTitle || "双桥峡谷镇";
    return `<svg viewBox="0 0 ${svgW} ${svgH}" width="${svgW}" height="${svgH}" role="img" aria-label="${esc(labelText)}">${cells.join("")}</svg>`;
  }

  root.CodeQuestTownLesson20UI = {
    render,
    builder,
    map
  };
})(typeof globalThis !== "undefined" ? globalThis : window);
