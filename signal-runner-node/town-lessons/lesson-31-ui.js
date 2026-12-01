// 归属工单：12 · 阶段 4（规划与协作）（第 31 课 · 作品测试：自制守城关 · 课程界面 UI）
// PRD 第 5 节对应行：| 31 | 作品测试 | **自己设计一关守城**：摆泡泡怪路线和炮塔，写作者解、反例和边界测试 | — | 三类测试真实执行并按预期通过 / 失败 | 反例因为别的原因失败 |
(function (root) {
  "use strict";

  const LANDMARK_BADGES = {
    windmill: { fill: "#466e4c", stroke: "#d5f5b0", text: "风" },
    bakery: { fill: "#7a4d2f", stroke: "#ffd29b", text: "坊" },
    house: { fill: "#6e4e35", stroke: "#f0b67d", text: "屋" },
    "house-blue": { fill: "#385b7c", stroke: "#9ed7ff", text: "宅" },
    stall: { fill: "#7d4928", stroke: "#ffd267", text: "摊" },
    crates: { fill: "#593f2a", stroke: "#c7955c", text: "箱" },
    pines: { fill: "#1f5438", stroke: "#7cd196", text: "林" }
  };

  const BALLOON_PALETTE = [
    { fill: "#ff6b9d", stroke: "#ffe3ee" },
    { fill: "#ff922b", stroke: "#fff0d6" },
    { fill: "#9775fa", stroke: "#f0ebff" }
  ];

  const ARROWS = { N: "↑", E: "→", S: "↓", W: "←" };

  const esc = (value) => String(value ?? "").replace(/[&<>"']/g, (ch) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[ch]);

  let stylesInstalled = false;

  function L() {
    return root.CodeQuestTownLesson31;
  }

  function ensureStyles() {
    if (typeof document === "undefined" || stylesInstalled) return;
    if (document.head && !document.getElementById("town-lesson-31-style")) {
      const style = document.createElement("style");
      style.id = "town-lesson-31-style";
      style.textContent = `
        .town-l31-strip {
          display: grid;
          grid-template-columns: repeat(3, minmax(0, 1fr));
          gap: 8px;
          margin: 10px 0 12px;
        }
        .town-l31-pill {
          display: grid;
          gap: 3px;
          padding: 8px 10px;
          border-radius: 8px;
          border: 1px solid rgba(125, 224, 255, 0.34);
          background: rgba(11, 27, 68, 0.78);
          font-size: 0.78rem;
          color: #dbeaff;
        }
        .town-l31-pill strong { color: #ffffff; font-size: 0.84rem; }
        .town-l31-pill.is-pass { border-color: #69f0ae; background: rgba(16, 62, 48, 0.65); }
        .town-l31-pill.is-fail { border-color: #ff7b8a; background: rgba(74, 20, 42, 0.65); }
        .town-l31-group {
          margin: 10px 0;
          padding: 10px 12px;
          border: 1px solid rgba(125, 224, 255, 0.28);
          border-radius: 9px;
          background: rgba(10, 24, 58, 0.56);
        }
        .town-l31-group legend {
          padding: 0 6px;
          font-size: 0.82rem;
          font-weight: 700;
          color: #8be5ff;
        }
        .town-l31-group .progressive-controls {
          margin: 6px 0 2px;
        }
        .town-l31-warn {
          margin: 6px 0 0;
          padding: 6px 9px;
          border-radius: 6px;
          background: rgba(122, 29, 36, 0.52);
          border: 1px solid rgba(255, 138, 138, 0.55);
          color: #ffd6dc;
          font-size: 0.78rem;
        }
        .town-l31-caption {
          margin: 6px 0 0;
          font-size: 0.78rem;
          color: var(--cq-muted);
          text-align: center;
        }
        @media (max-width: 680px) {
          .town-l31-strip { grid-template-columns: 1fr; }
        }
      `;
      document.head.appendChild(style);
      stylesInstalled = true;
    }
  }

  function selectField(field, label, value, options, disabled, emptyLabel = "请选择") {
    const valStr = value === "" || value === null || value === undefined ? "" : String(value);
    const opts = emptyLabel ? [["", emptyLabel], ...options] : options;
    return `<label class="progressive-field"><span>${esc(label)}</span><select data-lesson-field="${esc(field)}" aria-label="${esc(label)}" ${disabled ? "disabled" : ""}>${opts.map(([v, text]) => `<option value="${esc(v)}" ${valStr === String(v) ? "selected" : ""}>${esc(text)}</option>`).join("")}</select></label>`;
  }

  function latestMatchingAttempt(m, p) {
    const list = Array.isArray(p?.attempts) ? p.attempts : [];
    const targetKey = m?.early?.key || "";
    const Ev = root.CodeQuestEvidence;
    const fp = Ev && m ? Ev.fingerprint(m) : "";
    for (let i = list.length - 1; i >= 0; i -= 1) {
      const a = list[i];
      if (a && a.contentRevision === L().revision && a.challengeKey === targetKey && (!fp || !a.fingerprint || a.fingerprint === fp)) {
        return a;
      }
    }
    return null;
  }

  function activeTownSnapshot(m, playback, state, d) {
    const eventTown = playback?.event?.state?.town;
    if (eventTown) return eventTown;
    if (state?.town && (state.ticks > 0 || state.expanded || !d?.fields)) return state.town;
    if (d?.fields) {
      return root.CodeQuestTownRules.initialState(L().buildConfiguredTown(m, d.fields));
    }
    return root.CodeQuestTownRules.initialState(m.town);
  }

  function manhattan(a, b) {
    return Math.abs(Number(a.x) - Number(b.x)) + Math.abs(Number(a.y) - Number(b.y));
  }

  function map(m, state = null, playback = null, d = null) {
    const size = 26;
    const leftPad = 24;
    const topPad = 22;
    const rightPad = 8;
    const bottomPad = 8;
    const grid = m?.grid || [];
    const width = (grid[0] || "").length;
    const height = grid.length;
    const rules = root.CodeQuestWorldRules;
    const meta = m?.townLessonMeta || {};
    const town = activeTownSnapshot(m, playback, state, d);
    const bridgeSet = new Set((meta.bridges || []).map((b) => `${b.at.x},${b.at.y}`));
    const landmarkMap = new Map((meta.landmarks || []).map((lm) => [`${lm.at.x},${lm.at.y}`, lm.kind]));

    const activeCannon = town?.cannons?.[0] || null;
    const activeRange = Number(activeCannon?.range ?? 3);

    const axisX = [
      `<text x="12" y="14" text-anchor="middle" fill="#8be5ff" font-size="8.5" font-weight="800">x→</text>`,
      ...Array.from({ length: width }, (_, x) => (
        `<text x="${leftPad + x * size + size / 2}" y="14" text-anchor="middle" fill="#bfe9ff" font-size="9" font-weight="800">${x}</text>`
      ))
    ].join("");

    const axisY = [
      `<text x="12" y="${topPad + 11}" text-anchor="middle" fill="#ffe082" font-size="8" font-weight="800">y↓</text>`,
      ...Array.from({ length: height }, (_, y) => (
        `<text x="13" y="${topPad + y * size + size / 2 + 3.5}" text-anchor="middle" fill="#ffe6a3" font-size="9" font-weight="800">${y}</text>`
      ))
    ].join("");

    const cells = grid.flatMap((row, y) => [...row].map((tile, x) => {
      if (tile === "_" || tile === " ") return "";
      const key = `${x},${y}`;
      const rx = leftPad + x * size + 1;
      const ry = topPad + y * size + 1;
      const cx = leftPad + x * size + size / 2;
      const cy = topPad + y * size + size / 2;

      if (tile === "~") {
        return `<g><rect x="${rx}" y="${ry}" width="${size - 2}" height="${size - 2}" rx="4" fill="#18679e" stroke="#63c8ff" stroke-width="0.9"/><text x="${cx}" y="${cy + 3.5}" text-anchor="middle" fill="#b7ecff" font-size="9.5" font-weight="700">~</text></g>`;
      }
      if (bridgeSet.has(key)) {
        return `<g><rect x="${rx}" y="${ry}" width="${size - 2}" height="${size - 2}" rx="4" fill="#9c632e" stroke="#ffe09c" stroke-width="1.3"/><text x="${cx}" y="${cy + 3.5}" text-anchor="middle" fill="#fff" font-size="9" font-weight="700">桥</text></g>`;
      }

      const lmKind = landmarkMap.get(key);
      const badge = lmKind ? LANDMARK_BADGES[lmKind] : null;
      if (badge) {
        return `<g><rect x="${rx}" y="${ry}" width="${size - 2}" height="${size - 2}" rx="4" fill="${badge.fill}" stroke="${badge.stroke}" stroke-width="1"/><text x="${cx}" y="${cy + 3.5}" text-anchor="middle" fill="#fff" font-size="9" font-weight="700">${badge.text}</text></g>`;
      }

      const isRoad = tile === "s" || tile === "S";
      const inRange = Boolean(activeCannon && manhattan({ x, y }, activeCannon.at) <= activeRange);
      const h = rules ? rules.height(m.terrain, { x, y }) : 0;
      const fill = isRoad ? "#96723c" : (["#284f49", "#345d44"][h] || "#284f49");
      const stroke = inRange
        ? 'stroke="#63e6ff" stroke-width="1.5" stroke-dasharray="3 2"'
        : (isRoad ? 'stroke="#ecc47b" stroke-width="0.8"' : "");
      return `<g><rect x="${rx}" y="${ry}" width="${size - 2}" height="${size - 2}" rx="4" fill="${fill}" ${stroke}/></g>`;
    })).join("");

    // Show candidate bastion slot pads so the student can see both left and right slots
    const slots = meta.slots || {};
    const slotPadsSvg = Object.entries(slots).map(([slotKey, slot]) => {
      if (!slot?.at) return "";
      const sx = leftPad + slot.at.x * size;
      const sy = topPad + slot.at.y * size;
      const tag = slotKey === "left" ? "左" : "右";
      return `<g opacity="0.82"><rect x="${sx + 2}" y="${sy + 2}" width="${size - 4}" height="${size - 4}" rx="4" fill="#2c3e5e" stroke="#8aa4d6" stroke-width="1" stroke-dasharray="2 2"/><text x="${sx + size / 2}" y="${sy + size / 2 + 3}" text-anchor="middle" fill="#cfe2ff" font-size="8" font-weight="700">${tag}</text></g>`;
    }).join("");

    // Balloon lane path dots and pending T labels
    const pathOverlay = (town?.balloons || []).map((b, idx) => {
      const path = Array.isArray(b.path) ? b.path : [];
      const pal = BALLOON_PALETTE[idx % BALLOON_PALETTE.length];
      const points = path.map((pt) => `${leftPad + pt.x * size + size / 2},${topPad + pt.y * size + size / 2}`).join(" ");
      const dots = path.map((pt) => (
        `<circle cx="${leftPad + pt.x * size + size / 2}" cy="${topPad + pt.y * size + size / 2}" r="2.1" fill="${pal.stroke}" opacity="0.72"/>`
      )).join("");
      const first = path[0];
      const badge = first && b.status !== "popped"
        ? `<text x="${leftPad + first.x * size + size / 2}" y="${topPad + first.y * size + 10}" text-anchor="middle" fill="#fff5b8" font-size="7" font-weight="800">${esc(b.id)}·T${b.spawnTick}</text>`
        : "";
      return `${points ? `<polyline points="${points}" fill="none" stroke="${pal.fill}" stroke-width="1.4" stroke-dasharray="2 3" opacity="0.7"/>` : ""}${dots}${badge}`;
    }).join("");

    const gate = town?.gate;
    const gateSvg = gate ? (() => {
      const gx = leftPad + gate.at.x * size;
      const gy = topPad + gate.at.y * size;
      const hearts = Array.from({ length: Number(gate.maxHp || 2) }, (_, i) => (i < Number(gate.hp || 0) ? "♥" : "♡")).join("");
      return `<g><rect x="${gx + 2}" y="${gy + 2}" width="${size - 4}" height="${size - 4}" rx="4" fill="#9c4242" stroke="#ffd8d8" stroke-width="1.5"/><text x="${gx + size / 2}" y="${gy + 11.5}" text-anchor="middle" fill="#fff" font-size="8" font-weight="700">门</text><text x="${gx + size / 2}" y="${gy + 21}" text-anchor="middle" fill="#ffd4de" font-size="7.5">${hearts}</text></g>`;
    })() : "";

    const cannonsSvg = (town?.cannons || []).map((c) => {
      const cx = leftPad + c.at.x * size;
      const cy = topPad + c.at.y * size;
      const arrow = ARROWS[c.facing || "E"] || "→";
      const aimSvg = c.aim
        ? `<circle cx="${leftPad + c.aim.x * size + size / 2}" cy="${topPad + c.aim.y * size + size / 2}" r="9" fill="none" stroke="#ffd43b" stroke-width="1.6" stroke-dasharray="2 2"/>`
        : "";
      return `${aimSvg}<g><rect x="${cx + 2}" y="${cy + 2}" width="${size - 4}" height="${size - 4}" rx="5" fill="#1d4f8f" stroke="#7ae5ff" stroke-width="2"/><text x="${cx + size / 2}" y="${cy + 11.5}" text-anchor="middle" fill="#fff" font-size="7.5" font-weight="800">${esc(c.id)}${arrow}</text><text x="${cx + size / 2}" y="${cy + 21}" text-anchor="middle" fill="#ffe082" font-size="7">弹${c.ammo}</text></g>`;
    }).join("");

    const activeBalloonsSvg = (town?.balloons || []).map((b, idx) => {
      if (b.status !== "active" || !b.at) return "";
      const pal = BALLOON_PALETTE[idx % BALLOON_PALETTE.length];
      const bx = leftPad + b.at.x * size + size / 2;
      const by = topPad + b.at.y * size + size / 2;
      return `<g><circle cx="${bx}" cy="${by}" r="8.2" fill="${pal.fill}" stroke="#fff" stroke-width="1.5"/><text x="${bx}" y="${by + 3}" text-anchor="middle" fill="#fff" font-size="7.5" font-weight="800">${esc(b.id)}</text></g>`;
    }).join("");

    const nova = playback?.event?.state && Number.isFinite(Number(playback.event.state.x))
      ? { x: Number(playback.event.state.x), y: Number(playback.event.state.y) }
      : (state && Number.isFinite(Number(state.x)) ? { x: Number(state.x), y: Number(state.y) } : m.startOverride);
    const novaSvg = nova
      ? `<g><circle cx="${leftPad + nova.x * size + size / 2}" cy="${topPad + nova.y * size + size / 2}" r="7.5" fill="#111d45" stroke="#8be5ff" stroke-width="1.6"/><text x="${leftPad + nova.x * size + size / 2}" y="${topPad + nova.y * size + size / 2 + 3}" text-anchor="middle" fill="#fff" font-size="7.5" font-weight="700">N</text></g>`
      : "";

    const svgWidth = leftPad + width * size + rightPad;
    const svgHeight = topPad + height * size + bottomPad;
    return `<svg class="early-map progressive-map" viewBox="0 0 ${svgWidth} ${svgHeight}" role="img" aria-label="${esc(m?.townVariantTitle || m?.early?.title || "第 31 课自制守城关俯视图")}">${axisX}${axisY}${cells}${slotPadsSvg}${pathOverlay}${gateSvg}${cannonsSvg}${activeBalloonsSvg}${novaSvg}</svg><p class="town-l31-caption">青虚线 = 炮塔射程 · 左/右 = 候选碉堡 · 彩点 = 泡泡怪路线与出发拍 · 门 ♥ = 城门血量。</p>`;
  }

  function renderTestStrip(attempt) {
    const ev = attempt?.evidence || null;
    const items = [
      {
        title: "① 正常解应成功",
        ok: ev ? ev.normal?.passed : null,
        desc: ev ? (ev.normal?.passed ? `击破 ${ev.normal.poppedCount}/${ev.normal.requiredPop}` : (ev.normal?.failureReason === "no-ammo" ? "弹药不足 (no-ammo)" : "未守住")) : "待运行验证"
      },
      {
        title: "② 盲射反例应按规则失败",
        ok: ev ? ev.counterexample?.passed : null,
        desc: ev ? (ev.counterexample?.passed ? `已拦截 (${ev.counterexample.failureCode})` : (ev.counterexample?.failureReason === "unrelated-failure" ? "失败原因不对" : "未按规则失败")) : "待运行验证"
      },
      {
        title: "③ 边界极限应安全",
        ok: ev ? ev.boundary?.passed : null,
        desc: ev ? (ev.boundary?.passed ? "T4 + 末发击破 ✓" : "边界未守住") : "待运行验证"
      }
    ];
    return `<div class="town-l31-strip" role="region" aria-label="三类作品测试要求">
      ${items.map((item) => {
        const cls = item.ok === true ? " is-pass" : item.ok === false ? " is-fail" : "";
        return `<div class="town-l31-pill${cls}"><strong>${esc(item.title)}</strong><span>${esc(item.desc)}</span></div>`;
      }).join("")}
    </div>`;
  }

  function controlsHtml(m, d, running) {
    const f = d.fields;
    const meta = m.townLessonMeta || {};
    const slots = meta.slots || {};
    const lanes = meta.lanes || {};
    const balloonCount = Number(meta.balloonCount || 2);
    const off = Boolean(running);

    const laneOptions = [
      ["north", lanes.north?.label || "北路通道"],
      ["south", lanes.south?.label || "南路通道"]
    ];
    const tickOptions = [0, 1, 2, 3, 4].map((t) => [String(t), `T${t}（第 ${t} 拍出发）`]);
    const slotOptions = [
      ["left", slots.left?.label || "左碉堡"],
      ["right", slots.right?.label || "右碉堡"]
    ];
    const ammoOptions = [1, 2, 3, 4, 5].map((n) => [
      String(n),
      n < balloonCount ? `${n} 发（不足 ${balloonCount} 只泡泡怪）` : `${n} 发`
    ]);

    const normalOptions = [
      ["and_guard", "if balloon_in_range() and has_ammo(): fire()（正确作者解）"],
      ["fixed_fire", "wait(); wait(); fire()（固定等两拍盲开，错误示范）"]
    ];
    const counterOptions = [
      ["blind_no_ammo", "不检查 has_ammo() 连续盲射（触发弹尽 no-ammo）"],
      ["blind_no_range", "不检查 balloon_in_range() 直接开炮（触发未瞄准 no-aim）"],
      ["weak_wall", "弱反例：让 Nova 移动跌落/撞墙（原因不对）"],
      ["weak_noop", "弱反例：只 wait() 不开炮（未触发失败）"]
    ];
    const boundaryOptions = [
      ["last_ammo_late_tick", "最晚出发 T4 + 最后一发刚好击破（ammo=0）"],
      ["early_stop", "只守 5 拍提前结束（漏掉晚出发泡泡怪）"],
      ["over_fire", "最后一发后再多开一炮（触发末发越界报错）"]
    ];

    const lowAmmoWarn = f.ammo !== "" && Number(f.ammo) < balloonCount
      ? `<p class="town-l31-warn" role="status">提示：本图有 ${balloonCount} 只泡泡怪，当前弹药仅 ${f.ammo} 发，运行后 ① 正常解测试会在真实模拟中弹尽失败！</p>`
      : "";

    return `<fieldset class="town-l31-group" aria-label="受限守城关卡编辑器" ${off ? "disabled" : ""}>
      <legend>受限关卡编辑器（仅可调整这 4 项守城参数 · 本图 ${balloonCount} 只泡泡怪）</legend>
      <div class="progressive-controls">
        ${selectField("lane", "1. 泡泡怪路线", f.lane, laneOptions, off, "请选择路线")}
        ${selectField("spawnTick", "2. 出发拍数", f.spawnTick, tickOptions, off, "请选择出发拍")}
        ${selectField("cannonSlot", "3. 炮塔位置", f.cannonSlot, slotOptions, off, "请选择碉堡")}
        ${selectField("ammo", "4. 弹药数", f.ammo, ammoOptions, off, "请选择弹药数")}
      </div>
      ${lowAmmoWarn}
    </fieldset>
    <fieldset class="town-l31-group" aria-label="三类测试规格" ${off ? "disabled" : ""}>
      <legend>三类作品测试规格（正常解 · 盲射反例 · 边界极限）</legend>
      <div class="progressive-controls">
        ${selectField("normalSpec", "① 正常解测试", f.normalSpec, normalOptions, off, "请选择正常解")}
        ${selectField("counterSpec", "② 反例测试", f.counterSpec, counterOptions, off, "请选择反例")}
        ${selectField("boundarySpec", "③ 边界测试", f.boundarySpec, boundaryOptions, off, "请选择边界")}
      </div>
    </fieldset>`;
  }

  function builder(m, p, { running = false, playback = null, state = null, notice = "" } = {}) {
    ensureStyles();
    const adapter = L();
    const d = adapter.draft(p);
    const scripts = adapter.buildTestScripts(m, d, true);
    const limit = Number.isInteger(m?.limit) && m.limit > 0 ? m.limit : adapter.DEFAULT_LIMIT;
    const event = playback?.event || null;
    const town = activeTownSnapshot(m, playback, state, d);
    const cannon = town?.cannons?.[0] || null;

    const paletteCards = [
      ["test_normal", "① 正常解测试", "run_normal_test()", true],
      ["test_counter", "② 反例盲射测试", "run_counterexample_test()", true],
      ["test_boundary", "③ 边界极限测试", "run_boundary_test()", true],
      ["save_pack", "封装守城作品包", "finish_mission()", true]
    ];
    const full = d.commands.length >= limit && d.selected === null;
    const palette = paletteCards.map(([action, name, code, isLogic]) => (
      `<button type="button" class="command-button${isLogic ? " is-logic" : ""}" data-lesson-action="add" data-value="${esc(action)}" ${running || full ? "disabled" : ""}><strong>${esc(name)}</strong><small>${esc(code)}</small></button>`
    )).join("");

    const list = scripts.steps.map((step) => {
      const isCurrent = event?.programStep === step.id;
      return `<li data-program-step="${esc(step.id)}" class="program-chip${step.commandId === d.selected ? " is-replacing" : ""}${isCurrent ? " is-current" : ""}" ${isCurrent ? 'aria-current="step"' : ""}>
        <div class="program-command-summary"><span>${step.index + 1}</span><div><strong>${esc(step.label)}</strong><div style="font-family:monospace;font-size:.74rem;line-height:1.4;white-space:pre-wrap;color:#cde8ff;margin-top:2px;">${esc(step.code)}</div></div></div>
        <button type="button" class="program-replace" data-lesson-action="select" data-value="${step.commandId}" aria-label="替换第 ${step.index + 1} 条" ${running ? "disabled" : ""}>替换</button>
        <button type="button" class="program-remove" data-lesson-action="remove" data-value="${step.commandId}" aria-label="移除第 ${step.index + 1} 条" ${running ? "disabled" : ""}>×</button>
      </li>`;
    }).join("");

    const f = d.fields;
    const cfgText = `${f.lane === "north" ? "北路" : f.lane === "south" ? "南路" : "未选路"} · ${f.spawnTick !== "" ? `T${f.spawnTick}` : "未选拍"} · ${f.cannonSlot === "left" ? "左碉堡" : f.cannonSlot === "right" ? "右碉堡" : "未选炮塔"} · ${f.ammo !== "" ? `弹${f.ammo}` : "未选弹"}`;
    const liveTownText = cannon ? `当前炮弹 ${cannon.ammo} · 击破 ${Number(town.poppedCount || 0)} · 大门 ${town.gate?.hp ?? 2}/${town.gate?.maxHp ?? 2}` : "";
    const stats = `关卡 ${cfgText}${liveTownText ? ` ｜ ${liveTownText}` : ""}`;
    const liveMsg = event ? `<p class="parameter-live-flow" role="status">${esc(event.message)}</p>` : "";
    const noticeMsg = notice ? `<p class="early-feedback" role="status">${esc(notice)}</p>` : "";

    return {
      palette,
      list,
      definition: "",
      hideFunctionTab: true,
      functionTabLabel: "测试包",
      count: d.commands.length,
      replacing: d.selected !== null,
      undo: Boolean(d.undo || d.commands.length),
      feedback: `<span class="parameter-state" aria-live="polite">${esc(stats)}</span>${liveMsg}${noticeMsg}`
    };
  }

  function evidenceHtml(attempt) {
    if (!attempt) return "";
    const ev = attempt.evidence || {};
    const n = ev.normal || {};
    const c = ev.counterexample || {};
    const b = ev.boundary || {};
    const cfg = ev.config || {};
    const detail = `配置：${cfg.lane === "north" ? "北路" : "南路"} · T${cfg.spawnTick ?? "?"} · ${cfg.cannonSlot === "left" ? "左碉堡" : "右碉堡"} · 弹${cfg.ammo ?? "?"}/${cfg.balloonCount ?? "?"}怪 ｜ 正常解 ${n.passed ? "通过" : "失败"}(${n.poppedCount ?? 0}/${n.requiredPop ?? 0}) · 反例 ${c.passed ? `命中(${c.failureCode || "ok"})` : "未命中"} · 边界 ${b.passed ? "安全(余弹0)" : "失败"}`;
    return `<details class="early-result early-evidence-disclosure" ${attempt.success ? "" : "open"}>
      <summary><span>三类测试运行记录</span><strong>${attempt.success ? "测试包全部成立 ✓" : "继续调整"}</strong></summary>
      <div class="early-evidence-body">
        <p>${esc(attempt.failure || "正常解、盲射反例与边界极限三类真实测试已全部按预期完成！")}</p>
        <p>${esc(detail)}</p>
        <ol class="early-trace">${(attempt.events || []).slice(-14).map((item) => `<li>${esc(item.stepLabel || "测试")}：${esc(item.message)}</li>`).join("")}</ol>
      </div>
    </details>`;
  }

  function render(m, p, { storage = "", running = false, playback = null, state = null } = {}) {
    ensureStyles();
    const adapter = L();
    const d = adapter.draft(p);
    const gate = root.CodeQuestEvidence.stateGate(p, adapter.revision);
    const attempt = latestMatchingAttempt(m, p);
    const scripts = adapter.buildTestScripts(m, d, true);
    const doneCount = [gate.guided, gate.transfer].filter(Boolean).length;

    return `<div class="early-heading">
        <h2>${esc(m.early.title)}</h2>
        <span class="early-badge">${gate.mastered ? "已掌握" : `第 31 课 · ${esc(m.townVariantTitle || "作品测试")}`}</span>
      </div>
      <nav class="early-phases" aria-label="本课任务阶段">
        ${[["guided", m.early.phaseLabels[0], gate.guided], ["challenge", m.early.phaseLabels[1], gate.transfer]].map(([phase, label, done], idx) => `
          <button type="button" data-early-action="${phase}" aria-pressed="${p.phase === phase}" ${running || (phase === "challenge" && !gate.guided) ? "disabled" : ""}>
            <span>${idx + 1}</span>${esc(label)}${done ? " ✓" : ""}
          </button>
        `).join("")}
      </nav>
      <p class="early-goal">${esc(m.early.goal)}</p>
      <p class="early-rule foundation-rule">${esc(m.early.rule)}</p>
      ${renderTestStrip(attempt)}
      ${controlsHtml(m, d, running)}
      <div class="parameter-support">
        ${p.phase === "guided" && gate.guided
          ? `<button type="button" class="early-primary" data-early-action="challenge" ${running ? "disabled" : ""}>下一步：${esc(m.early.phaseLabels[1])} →</button>`
          : p.phase === "challenge"
            ? `<div class="early-options"><button type="button" data-early-action="next" ${running ? "disabled" : ""}>${gate.mastered ? "换一张守城地形继续练（可选）" : "换一张守城地形"}</button></div>`
            : ""}
        <details class="early-help-details">
          <summary>需要帮助？</summary>
          <p>第 31 课编辑器只开放 4 项关键守城参数，避免偏离测试主题；每点击“运行”，系统都会在真实 Python 运行器里依次跑完你配置的「正常解、反例、边界」三段测试代码。</p>
          <button type="button" data-early-action="hint" ${running || p.hintLevel >= 3 ? "disabled" : ""}>提示 ${Math.min(3, (p.hintLevel || 0) + 1)}</button>
          ${p.hintLevel ? `<p class="early-hint">${esc(m.early.hints[p.hintLevel - 1])}</p>` : ""}
          ${p.assisted ? '<p class="early-feedback">已使用强提示（提示 3 或参考程序）。独立掌握请在迁移阶段“换一张守城地形”后独立通过。</p>' : ""}
        </details>
        <details class="parameter-code">
          <summary>查看 Python（三类测试脚本）</summary>
          <pre>${(scripts.source || "# 先选择关卡参数与测试规格").split("\n").map((line, i) => `<span class="${playback?.event?.line === i + 1 ? "is-active" : ""}">${esc(line) || " "}</span>`).join("")}</pre>
          ${scripts.source.includes("?") ? '<p class="early-note">代码里的问号 ? 表示还有关卡或测试规格未选好，补齐即可运行。</p>' : ""}
        </details>
        <details class="parameter-overview" open>
          <summary>守城关俯视图与泡泡怪路线预览</summary>
          ${map(m, state, playback, d)}
        </details>
        <small class="early-storage">${esc(storage || "自动保存")}</small>
      </div>
      ${evidenceHtml(attempt)}
      <details class="early-mastery">
        <summary>学习进度 · ${doneCount}/2${gate.mastered ? " · 已掌握" : ""}</summary>
        <ul>
          <li>${gate.guided ? "✓" : "○"} ${esc(m.early.phaseLabels[0])}</li>
          <li>${gate.transfer ? "✓" : "○"} ${esc(m.early.phaseLabels[1])}</li>
        </ul>
      </details>`;
  }

  root.CodeQuestTownLesson31UI = {
    render,
    builder,
    map
  };
})(typeof globalThis !== "undefined" ? globalThis : window);
