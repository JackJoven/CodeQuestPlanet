// 归属工单：12 · 阶段 4（规划与协作）（第 32 课 · 课程界面 UI）
// PRD 第 5 节对应行：| 32 | 阶段综合 | **丰收节**：数据、对象、交接、时间组合 | — | 各模块分别有证据 | 某模块缺失被掩盖 |

(function (root) {
  "use strict";

  const EVIDENCE = root.CodeQuestEvidence;
  const EARLY = root.CodeQuestEarlyLessons;

  function esc(value) {
    return String(value ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function renderModuleDashboard(attempt) {
    const defaults = [
      { id: "bridgeByData", title: "1. 数据清单建桥", detail: "读取 gaps 动态铺木板桥（含 +1 扩渠验证）" },
      { id: "villagerRoles", title: "2. 独立实例与分工", detail: "Farmer 与 Courier 各自保持独立角色边界" },
      { id: "colocatedHandoff", title: "3. 同格会合与交接", detail: "同站在中央广场同格执行 transfer_to 且守恒" },
      { id: "scheduledFerry", title: "4. 有界循环守候渡船", detail: "有上限 while not ferry_docked() 适配 [0,1,3] 与 []" }
    ];
    const items = Array.isArray(attempt?.modules) && attempt.modules.length === 4 ? attempt.modules : defaults;
    const passed = attempt ? Number(attempt.passedCount || 0) : 0;
    const overallStatus = !attempt
      ? "待运行"
      : attempt.conceptSuccess
        ? "4/4 全部过关"
        : attempt.partialTrap
          ? `${passed}/4（不可互相掩盖）`
          : `${passed}/4 未过关`;
    const toneClass = !attempt ? "is-pending" : attempt.conceptSuccess ? "is-pass" : "is-fail";

    const cards = items
      .map((item) => {
        const status = !attempt ? "pending" : item.passed ? "pass" : "fail";
        const badge = status === "pending" ? "待检测" : status === "pass" ? "通过" : "未过";
        return `<div class="capstone-proof-card is-${esc(status)}" data-module-proof="${esc(item.id)}" data-module-status="${esc(status)}">
          <div class="capstone-proof-head">
            <span class="capstone-proof-title">${esc(item.title)}</span>
            <span class="capstone-proof-badge">${esc(badge)}</span>
          </div>
          <p class="capstone-proof-detail">${esc(item.detail)}</p>
        </div>`;
      })
      .join("");

    const fixturePills = Array.isArray(attempt?.ferryFixtures) && attempt.ferryFixtures.length
      ? `<div class="capstone-fixture-strip" aria-label="渡船时刻表隐藏实测">
          ${attempt.ferryFixtures
            .map((fx) => {
              const cls = fx.passed ? "is-pass" : "is-fail";
              const txt = fx.passed ? "通过" : "失败";
              return `<span class="capstone-fixture-pill ${cls}">${esc(fx.label)} · ${esc(txt)}</span>`;
            })
            .join("")}
        </div>`
      : "";

    return `<section class="capstone-proof-dashboard ${toneClass}" aria-label="第 32 课四模块独立证明仪表盘">
      <div class="capstone-proof-banner">
        <strong>阶段 4 综合 · 丰收节独立证明（4/4 缺一不可）</strong>
        <span class="capstone-proof-counter">${esc(overallStatus)}</span>
      </div>
      <div class="capstone-proof-grid">${cards}</div>
      ${fixturePills}
    </section>`;
  }

  function renderSelect(field, label, current, options, hint) {
    const opts = options
      .map((item) => {
        const selected = String(current) === String(item.value) ? " selected" : "";
        return `<option value="${esc(item.value)}"${selected}>${esc(item.label)}</option>`;
      })
      .join("");
    return `<label class="advanced-control-item">
      <span class="advanced-control-label">${esc(label)}</span>
      <select class="advanced-control-select" data-lesson-action="field" data-lesson-field="${esc(field)}">${opts}</select>
      ${hint ? `<span class="advanced-control-hint">${esc(hint)}</span>` : ""}
    </label>`;
  }

  function renderGapsEditor(scenario, d) {
    const gapSet = new Set((d.gaps || []).map((pt) => `${pt[0]},${pt[1]}`));
    const missingDefault = (scenario.defaultGaps || []).filter((pt) => !gapSet.has(`${pt[0]},${pt[1]}`));
    const addTarget = missingDefault[0] || scenario.defaultGaps[0] || [4, 4];

    const chips = (d.gaps || [])
      .map((pt, idx) => {
        return `<li class="data-chip-item" data-gap-index="${idx}">
          <code>[${esc(pt[0])}, ${esc(pt[1])}]</code>
          <div class="data-chip-actions">
            <button type="button" data-lesson-action="gap-left" data-lesson-index="${idx}" title="左移">←</button>
            <button type="button" data-lesson-action="gap-right" data-lesson-index="${idx}" title="右移">→</button>
            <button type="button" data-lesson-action="gap-remove" data-lesson-index="${idx}" title="删去此格">✕</button>
          </div>
        </li>`;
      })
      .join("");

    return `<section class="parameter-gaps-panel" aria-label="运河缺口清单编辑">
      <div class="parameter-gaps-head">
        <div>
          <strong>西岸运河缺口清单 gaps（共 ${esc(d.gaps.length)} 格）</strong>
          <p class="parameter-gaps-note">当前关卡缺口建议为 ${esc(scenario.defaultGaps.map((pt) => `[${pt[0]},${pt[1]}]`).join("、"))}；每次运行先用蓝图拆旧重铺。</p>
        </div>
        <div class="parameter-gaps-buttons">
          <button type="button" class="button-secondary" data-lesson-action="gap-add" data-lesson-x="${esc(addTarget[0])}" data-lesson-y="${esc(addTarget[1])}">+ 加入缺口 [${esc(addTarget[0])}, ${esc(addTarget[1])}]</button>
          <button type="button" class="button-secondary" data-lesson-action="gap-reset">恢复本关清单</button>
          <button type="button" class="button-secondary" data-lesson-action="gap-clear">清空</button>
        </div>
      </div>
      <ul class="data-chip-list">${chips || "<li class=\"data-chip-empty\">（当前清单为空：将不会铺设任何木板桥）</li>"}</ul>
    </section>`;
  }

  function map(m, p, context) {
    const grid = context?.attempt?.finalGrid || m?.grid || [];
    const height = grid.length || 1;
    const width = (grid[0] || "").length || 1;
    const cell = 36;
    const pad = 16;
    const svgW = width * cell + pad * 2;
    const svgH = height * cell + pad * 2;

    const meta = m?.townMeta || {};
    const attemptTown = context?.attempt?.finalTown || m?.town || {};
    const objects = context?.attempt?.finalObjects || m?.objects || {};
    const farmer = objects["农夫"] || (meta.farmerStart ? { ...meta.farmerStart, cargo: 0 } : null);
    const courier = objects["快递员"] || (meta.courierStart ? { ...meta.courierStart, cargo: 0 } : null);
    const plot = attemptTown.plots?.[0] || m?.town?.plots?.[0] || null;
    const ferryDock = attemptTown.ferry?.dock || m?.town?.ferry?.dock || null;
    const ferryDocked = Boolean(attemptTown.ferry?.docked);
    const gaps = meta.defaultGaps || [];
    const gapSet = new Set(gaps.map((pt) => `${pt[0]},${pt[1]}`));

    const rects = [];
    for (let y = 0; y < height; y += 1) {
      for (let x = 0; x < width; x += 1) {
        const ch = grid[y]?.[x] || "~";
        const px = pad + x * cell;
        const py = pad + y * cell;
        const key = `${x},${y}`;
        let fill = "#94d2bd";
        let label = "";
        let labelColor = "#1f2937";
        if (ch === "~") {
          fill = gapSet.has(key) ? "#38bdf8" : "#0ea5e9";
          label = gapSet.has(key) ? "缺" : "~";
          labelColor = "#f0f9ff";
        } else if (ch === "g") {
          fill = "#bef264";
        } else if (ch === "s") {
          fill = gapSet.has(key) ? "#d97706" : "#fde68a";
          if (gapSet.has(key)) {
            label = "桥";
            labelColor = "#fffbeb";
          }
        } else if (ch === "R") {
          fill = "#fca5a5";
          label = "R";
          labelColor = "#7f1d1d";
        }
        rects.push(`<rect x="${px}" y="${py}" width="${cell - 2}" height="${cell - 2}" rx="6" fill="${fill}" stroke="#ffffff" stroke-width="1.5" />`);
        if (label) {
          rects.push(`<text x="${px + (cell - 2) / 2}" y="${py + (cell - 2) / 2 + 4}" text-anchor="middle" font-size="11" font-weight="700" fill="${esc(labelColor)}">${esc(label)}</text>`);
        }
      }
    }

    if (plot?.at) {
      const px = pad + plot.at.x * cell;
      const py = pad + plot.at.y * cell;
      const plotColor = plot.state === "harvested" ? "#d6d3d1" : "#facc15";
      rects.push(`<rect x="${px + 4}" y="${py + 4}" width="${cell - 10}" height="${cell - 10}" rx="5" fill="${plotColor}" stroke="#854d0e" stroke-width="1.5" />`);
      rects.push(`<text x="${px + (cell - 2) / 2}" y="${py + (cell - 2) / 2 + 4}" text-anchor="middle" font-size="11" font-weight="700" fill="#713f12">${plot.state === "harvested" ? "茬" : "麦"}</text>`);
    }

    if (meta.meeting) {
      const px = pad + meta.meeting.x * cell;
      const py = pad + meta.meeting.y * cell;
      rects.push(`<rect x="${px + 2}" y="${py + 2}" width="${cell - 6}" height="${cell - 6}" rx="6" fill="none" stroke="#2563eb" stroke-width="2" stroke-dasharray="4 2" />`);
      rects.push(`<text x="${px + (cell - 2) / 2}" y="${py + 12}" text-anchor="middle" font-size="9" font-weight="700" fill="#1d4ed8">会合</text>`);
    }

    if (ferryDock) {
      const px = pad + ferryDock.x * cell;
      const py = pad + ferryDock.y * cell;
      const boatColor = ferryDocked ? "#14b8a6" : "#64748b";
      rects.push(`<rect x="${px + 3}" y="${py + 3}" width="${cell - 8}" height="${cell - 8}" rx="5" fill="none" stroke="${boatColor}" stroke-width="2.5" />`);
      rects.push(`<text x="${px + (cell - 2) / 2}" y="${py + cell - 7}" text-anchor="middle" font-size="9" font-weight="700" fill="#0f766e">${ferryDocked ? "船靠" : "渡口"}</text>`);
    }

    const sameCell = farmer && courier && farmer.x === courier.x && farmer.y === courier.y;
    if (farmer) {
      const fx = pad + farmer.x * cell + (sameCell ? 10 : (cell - 2) / 2);
      const fy = pad + farmer.y * cell + (sameCell ? 18 : (cell - 2) / 2);
      rects.push(`<circle cx="${fx}" cy="${fy}" r="9" fill="#d97706" stroke="#ffffff" stroke-width="2" />`);
      rects.push(`<text x="${fx}" y="${fy + 3}" text-anchor="middle" font-size="10" font-weight="700" fill="#ffffff">农${esc(farmer.cargo || 0)}</text>`);
    }
    if (courier) {
      const cx = pad + courier.x * cell + (sameCell ? 24 : (cell - 2) / 2);
      const cy = pad + courier.y * cell + (sameCell ? 22 : (cell - 2) / 2);
      rects.push(`<circle cx="${cx}" cy="${cy}" r="9" fill="#0284c7" stroke="#ffffff" stroke-width="2" />`);
      rects.push(`<text x="${cx}" y="${cy + 3}" text-anchor="middle" font-size="10" font-weight="700" fill="#ffffff">递${esc(courier.cargo || 0)}</text>`);
    }

    return `<svg class="town-lesson-svg" viewBox="0 0 ${svgW} ${svgH}" role="img" aria-label="丰收节三岛群岛地图">
      ${rects.join("")}
    </svg>`;
  }

  function renderEvidenceSection(m, p, context) {
    const attempt = context?.attempt;
    const gate = EVIDENCE
      ? EVIDENCE.stateGate(p, "2.2-32.1")
      : { guided: Boolean(p?.guided), mastered: Boolean(p?.mastered) };

    const traceItems = (attempt?.events || [])
      .slice(-14)
      .map((ev) => {
        const actorName = typeof ev.object === "object" ? ev.object?.name : ev.object;
        const actionLabel = typeof ev.object === "object" ? ev.object?.action : ev.action;
        return `<li><code>${esc(ev.type || "event")}</code> · ${esc(actorName || actionLabel || ev.message || "")}</li>`;
      })
      .join("");

    const transferKeys = Object.keys(p?.transferEvidence || {});
    const archivedKeys = Object.keys(p?.archivedRevisions || {});
    const masteryText = gate.mastered
      ? "已达标：示例关独立通过 + 挑战迁移独立通过（4/4 模块）"
      : gate.guided
        ? "已完成示例关；请切到「独立挑战」通过任意 1 关变形群岛完成阶段 4 总验收"
        : "尚未完成示例关独立 4/4 验证";

    return `<details class="early-evidence-disclosure">
      <summary>查看学习证据与执行轨迹（示例：${gate.guided ? "已达" : "未达"} · 挑战迁移：${transferKeys.length} 关）</summary>
      <div class="early-result">
        <p class="early-mastery"><strong>阶段 4 过关状态：</strong>${esc(masteryText)}</p>
        ${archivedKeys.length ? `<p class="early-review">已自动归档历史版本记录：${esc(archivedKeys.join("、"))}</p>` : ""}
        ${attempt?.failure ? `<p class="early-review"><strong>本轮诊断：</strong>${esc(attempt.failure)}</p>` : ""}
        ${traceItems ? `<ol class="early-trace-list">${traceItems}</ol>` : "<p class=\"early-review\">运行一次程序后这里会展示四模块轨迹与时刻表日志。</p>"}
      </div>
    </details>`;
  }

  function render(m, p, context) {
    const info = context?.programInfo || {};
    const scenario = info.scenario || { title: m?.levelTitle, story: m?.goal, defaultGaps: [] };
    const d = info.draft || {};
    const challenges = context?.challenges || [];
    const attempt = context?.attempt || null;
    const fb = context?.lessonInfo?.feedback ? context.lessonInfo.feedback(m, p, attempt) : null;
    const isChallenge = p?.phase === "challenge";
    const challengeIdx = Number(p?.variant ?? p?.challengeVariant ?? 0);
    const gate = EVIDENCE ? EVIDENCE.stateGate(p, "2.2-32.1") : { guided: Boolean(p?.guidedComplete || p?.guided) };

    const challengeButtons = isChallenge
      ? `<div class="early-variant-strip" role="group" aria-label="选择挑战变体">
          ${challenges
            .map((item, idx) => {
              const active = idx === challengeIdx ? " is-active" : "";
              const solved = p?.transferEvidence?.[item.id]?.independent ? " ✓" : "";
              return `<button type="button" class="variant-pill${active}" data-lesson-action="challenge-variant" data-lesson-index="${idx}">${esc(item.badge)}${esc(solved)}</button>`;
            })
            .join("")}
        </div>`
      : "";

    const styleBlock = `<style>
      .capstone-proof-dashboard { border: 1px solid #cbd5e1; border-radius: 14px; padding: 12px 14px; background: linear-gradient(135deg, #fffbeb 0%, #f8fafc 100%); margin-bottom: 12px; }
      .capstone-proof-dashboard.is-pass { border-color: #16a34a; background: linear-gradient(135deg, #f0fdf4 0%, #f8fafc 100%); }
      .capstone-proof-dashboard.is-fail { border-color: #dc2626; background: linear-gradient(135deg, #fef2f2 0%, #fffbeb 100%); }
      .capstone-proof-banner { display: flex; justify-content: space-between; align-items: center; gap: 8px; margin-bottom: 10px; font-size: 13px; color: #0f172a; }
      .capstone-proof-counter { font-weight: 700; padding: 2px 10px; border-radius: 999px; background: #e2e8f0; color: #1e293b; }
      .capstone-proof-dashboard.is-pass .capstone-proof-counter { background: #16a34a; color: #ffffff; }
      .capstone-proof-dashboard.is-fail .capstone-proof-counter { background: #dc2626; color: #ffffff; }
      .capstone-proof-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; }
      .capstone-proof-card { border-radius: 10px; border: 1px solid #e2e8f0; background: #ffffff; padding: 8px 10px; }
      .capstone-proof-card.is-pass { border-color: #86efac; background: #f0fdf4; }
      .capstone-proof-card.is-fail { border-color: #fca5a5; background: #fef2f2; }
      .capstone-proof-head { display: flex; justify-content: space-between; align-items: center; gap: 6px; margin-bottom: 4px; }
      .capstone-proof-title { font-size: 12px; font-weight: 700; color: #0f172a; }
      .capstone-proof-badge { font-size: 11px; font-weight: 700; padding: 1px 7px; border-radius: 999px; background: #e2e8f0; color: #334155; }
      .capstone-proof-card.is-pass .capstone-proof-badge { background: #16a34a; color: #ffffff; }
      .capstone-proof-card.is-fail .capstone-proof-badge { background: #dc2626; color: #ffffff; }
      .capstone-proof-detail { margin: 0; font-size: 11.5px; line-height: 1.45; color: #475569; }
      .capstone-fixture-strip { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 8px; }
      .capstone-fixture-pill { font-size: 11px; font-weight: 600; padding: 2px 8px; border-radius: 999px; border: 1px solid #cbd5e1; background: #ffffff; }
      .capstone-fixture-pill.is-pass { border-color: #86efac; color: #166534; background: #dcfce7; }
      .capstone-fixture-pill.is-fail { border-color: #fca5a5; color: #991b1b; background: #fee2e2; }
      .capstone-role-deck { display: flex; flex-wrap: wrap; gap: 8px; margin-bottom: 10px; }
      .capstone-role-badge { padding: 4px 10px; border-radius: 999px; font-size: 12px; font-weight: 600; background: #eff6ff; border: 1px solid #bfdbfe; color: #1e40af; }
      .capstone-role-badge.is-farmer { background: #fef3c7; border-color: #fcd34d; color: #92400e; }
    </style>`;

    const mapSvg = map(m, p, context);
    const hintText = EARLY && typeof EARLY.visibleHint === "function"
      ? EARLY.visibleHint(m, p)
      : (m?.hints?.[0] || "");

    const controlsHtml = `<div class="advanced-control-grid" role="group" aria-label="四项核心协作策略配置">
      ${renderSelect("traversal", "1. 桥板清单遍历方式", d.traversal, [
        { value: "all", label: "for pos in gaps:（动态全遍）" },
        { value: "index", label: "for i in range(len(gaps)):（按长度）" },
        { value: "fixed", label: "固定铺 bridge_count 座（只够示例）" }
      ])}
      ${renderSelect("bridgeCount", "固定桥数测试值（仅 fixed 生效）", d.bridgeCount, [
        { value: "1", label: "1 座" },
        { value: "2", label: "2 座" },
        { value: "3", label: "3 座" },
        { value: "4", label: "4 座" }
      ])}
      ${renderSelect("instanceMode", "2. 村民对象创建方式", d.instanceMode, [
        { value: "separate", label: "独立两个对象（Farmer + Courier）" },
        { value: "alias", label: "courier = farmer（别名共用）" }
      ])}
      ${renderSelect("roles", "角色分工派遣", d.roles, [
        { value: "split", label: "农夫收麦跨桥 · 快递员接驳渡海" },
        { value: "courier_harvest", label: "误派快递员下田收麦" },
        { value: "farmer_ferry", label: "误派农夫渡海送节货" }
      ])}
      ${renderSelect("meeting", "3. 广场交接站位", d.meeting, [
        { value: "same", label: "同格会合（站在同一中央广场格）" },
        { value: "apart", label: "隔一格隔空交接（禁止）" }
      ])}
      ${renderSelect("transferDir", "交接流向与数量", d.transferDir, [
        { value: "farmer_to_courier", label: "farmer.transfer_to(courier, 1)" },
        { value: "courier_to_farmer", label: "courier.transfer_to(farmer, 1)" }
      ])}
      ${renderSelect("waiting", "4. 东港渡船等待策略", d.waiting, [
        { value: "recheck_bounded", label: "while not ferry_docked() and waits < max_wait:（有上限重测）" },
        { value: "recheck_unbounded", label: "while not ferry_docked():（无上限死等风险）" },
        { value: "fixed", label: "固定等 N 回合（死记船期）" }
      ])}
      ${d.waiting === "fixed"
        ? renderSelect("fixedWaitCount", "固定等待回合数", d.fixedWaitCount, [
            { value: "0", label: "0 回合" },
            { value: "1", label: "1 回合" },
            { value: "2", label: "2 回合" },
            { value: "3", label: "3 回合" }
          ])
        : renderSelect("maxWait", "最大守候上限 max_wait", d.maxWait, [
            { value: "4", label: "4 回合" },
            { value: "6", label: "6 回合（推荐）" },
            { value: "8", label: "8 回合" }
          ])}
    </div>`;

    return `${styleBlock}
    <div class="early-panel data-lesson-panel">
      <div class="early-heading">
        <span class="early-badge">${esc(scenario.badge || "32 阶段综合 · 丰收节")}</span>
        <div class="early-phase-tabs" role="tablist" aria-label="学习阶段切换">
          <button type="button" class="phase-tab${!isChallenge ? " is-active" : ""}" data-lesson-action="phase" data-lesson-phase="guided">示例演练</button>
          <button type="button" class="phase-tab${isChallenge ? " is-active" : ""}" data-lesson-action="phase" data-lesson-phase="challenge"${!gate.guided ? " title=\"先完成示例关后再独立挑战更好\"" : ""}>独立挑战（3 关变形群岛）</button>
        </div>
      </div>

      ${challengeButtons}
      ${renderModuleDashboard(attempt)}

      <div class="capstone-role-deck">
        <span class="capstone-role-badge is-farmer">农夫 Farmer · 西岸收麦 & 跨桥（容量 1）</span>
        <span class="capstone-role-badge">快递员 Courier · 同格接力 & 候船渡海至面包坊 R（容量 2）</span>
      </div>

      <p class="early-story">${esc(scenario.story || "")}</p>
      ${fb ? `<div class="early-feedback is-${esc(fb.tone)}"><strong>${esc(fb.title)}：</strong>${esc(fb.detail)}</div>` : ""}

      ${renderGapsEditor(scenario, d)}
      ${controlsHtml}

      <details class="parameter-code">
        <summary>同步查看 Python 综合协作程序</summary>
        <pre class="early-code-preview"><code>${esc(info.code || "")}</code></pre>
      </details>

      <details class="parameter-support-map" open>
        <summary>群岛布局与四段动线地图（西岸麦田 → 断渠 → 会合广场 → 东港渡船 → 面包坊 R）</summary>
        <div class="town-map-wrap">${mapSvg}</div>
      </details>

      <div class="parameter-support">
        ${hintText ? `<p class="early-hint-box"><strong>渐进提示：</strong>${esc(hintText)}</p>` : ""}
      </div>

      ${renderEvidenceSection(m, p, context)}
    </div>`;
  }

  function builder(m, p, context) {
    const info = context?.programInfo || {};
    const defs = context?.commands || {};
    const d = info.draft || { commands: [], undo: [] };
    const rows = info.rows || [];
    const selectedIndex = Number(p?.selectedIndex ?? -1);
    const attempt = context?.attempt || null;

    const palette = Object.values(defs)
      .map((cmd) => {
        return `<button type="button" class="palette-chip" data-lesson-action="add" data-lesson-id="${esc(cmd.id)}" title="${esc(cmd.detail)}">
          <span class="palette-chip-title">${esc(cmd.label)}</span>
          <span class="palette-chip-meta">${esc(cmd.detail)}</span>
        </button>`;
      })
      .join("");

    const list = rows
      .map((row) => {
        const selectedClass = row.index === selectedIndex ? " is-selected" : "";
        return `<li class="program-chip${selectedClass}" data-index="${row.index}">
          <div class="program-chip-main">
            <span class="program-step-no">${row.index + 1}</span>
            <div class="program-step-copy">
              <strong>${esc(row.label)}</strong>
              <small>${esc(row.detail)}</small>
            </div>
          </div>
          <div class="program-chip-actions">
            <button type="button" class="program-replace" data-lesson-action="select" data-lesson-index="${row.index}">选中</button>
            <button type="button" data-lesson-action="move" data-lesson-index="${row.index}" data-lesson-delta="-1" title="上移">↑</button>
            <button type="button" data-lesson-action="move" data-lesson-index="${row.index}" data-lesson-delta="1" title="下移">↓</button>
            <button type="button" data-lesson-action="remove" data-lesson-index="${row.index}" title="删除">✕</button>
          </div>
        </li>`;
      })
      .join("");

    const fb = context?.lessonInfo?.feedback ? context.lessonInfo.feedback(m, p, attempt) : null;

    return {
      palette,
      list,
      definition: "",
      hideFunctionTab: true,
      functionTabLabel: "",
      count: rows.length,
      replacing: selectedIndex >= 0 && selectedIndex < rows.length,
      undo: Array.isArray(d.undo) && d.undo.length > 0,
      feedback: fb
    };
  }

  root.CodeQuestTownLesson32UI = {
    render,
    builder,
    map
  };
})(typeof globalThis !== "undefined" ? globalThis : window);
