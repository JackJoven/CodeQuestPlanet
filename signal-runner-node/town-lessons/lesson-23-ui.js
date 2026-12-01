// 归属工单：11 · 阶段 3（集市经济）（第 23 课 · 字典查表 · 小镇地址簿 · 课程界面 UI）
// PRD 第 5 节对应行：| 23 | 字典 | **地址簿**：查“面包店”在哪个坐标再去送货 | — | 由字典查询结果决定目的地；改字典值后去向随之改变 | 固定坐标；缺键时不处理 |
(function (root) {
  "use strict";

  const ARROWS = { N: "↑", E: "→", S: "↓", W: "←" };
  const DIR_LABELS = { N: "北", E: "东", S: "南", W: "西" };

  const LANDMARK_BADGES = {
    bakery: { fill: "#7a4d2f", stroke: "#ffd29b", text: "烘" },
    blacksmith: { fill: "#334155", stroke: "#93c5fd", text: "铁" },
    windmill: { fill: "#466e4c", stroke: "#d5f5b0", text: "风" },
    house: { fill: "#6e4e35", stroke: "#f0b67d", text: "屋" },
    "house-blue": { fill: "#385b7c", stroke: "#9ed7ff", text: "宅" },
    stall: { fill: "#7d4928", stroke: "#ffd267", text: "摊" },
    crates: { fill: "#593f2a", stroke: "#c7955c", text: "箱" },
    pines: { fill: "#1f5438", stroke: "#7cd196", text: "林" }
  };

  const esc = (value) => String(value ?? "").replace(/[&<>"']/g, (c) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[c]);

  function A() {
    return root.CodeQuestTownLesson23;
  }

  function selectField(field, label, value, options, disabled) {
    return `<label class="parameter-field"><span>${esc(label)}</span><select data-lesson-field="${esc(field)}" aria-label="${esc(label)}" ${disabled ? "disabled" : ""}><option value="">请选择</option>${options.map((opt) => `<option value="${esc(opt.value)}" ${value === opt.value ? "selected" : ""}>${esc(opt.label)}</option>`).join("")}</select></label>`;
  }

  function activeTownSnapshot(m, playback, state) {
    const eventTown = playback?.event?.state?.town;
    if (eventTown) return eventTown;
    if (state?.town) return state.town;
    return root.CodeQuestTownRules.initialState(m.town);
  }

  function resolveActor(m, state, playback) {
    const live = playback?.event?.state;
    if (live && Number.isFinite(Number(live.x)) && Number.isFinite(Number(live.y))) {
      return {
        x: Number(live.x),
        y: Number(live.y),
        dir: live.directionName || m.startDir || "E",
        collectedKeys: Array.isArray(live.collectedKeys) ? live.collectedKeys : []
      };
    }
    if (state && Number.isFinite(Number(state.x)) && Number.isFinite(Number(state.y))) {
      const colSet = state.collected instanceof Set
        ? [...state.collected]
        : (Array.isArray(state.collectedKeys) ? state.collectedKeys : []);
      return {
        x: Number(state.x),
        y: Number(state.y),
        dir: state.dir || state.directionName || m.startDir || "E",
        collectedKeys: colSet
      };
    }
    return {
      x: Number(m.startOverride?.x ?? 0),
      y: Number(m.startOverride?.y ?? 0),
      dir: m.startDir || "E",
      collectedKeys: []
    };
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
    const size = 28;
    const grid = Array.isArray(m?.grid) ? m.grid : [];
    const width = (grid[0] || "").length * size;
    const height = grid.length * size;
    const town = activeTownSnapshot(m, playback, state);
    const actor = resolveActor(m, state, playback);
    const meta = m?.townLessonMeta || {};
    const bridgeSet = new Set((meta.bridges || []).map((b) => `${b.at.x},${b.at.y}`));
    const boxByCoord = new Map((town.mailboxes || []).map((mb) => [`${mb.at.x},${mb.at.y}`, mb]));
    const landmarkMap = new Map();
    for (const lm of meta.landmarks || []) {
      if (lm?.at && lm?.kind) landmarkMap.set(`${lm.at.x},${lm.at.y}`, lm.kind);
    }
    for (const tr of meta.trees || []) {
      landmarkMap.set(`${tr[0]},${tr[1]}`, "pines");
    }
    const collectedSet = new Set(actor.collectedKeys);

    const cells = grid.flatMap((row, y) => [...row].map((tile, x) => {
      if (tile === "_" || tile === " ") return "";
      const key = `${x},${y}`;
      const rx = x * size + 1;
      const ry = y * size + 1;
      const cx = x * size + size / 2;

      if (tile === "~") {
        return `<g>
          <rect x="${rx}" y="${ry}" width="${size - 2}" height="${size - 2}" rx="4" fill="#1b6ca8" stroke="#6cc9ff" stroke-width="0.9"/>
          <text x="${cx}" y="${y * size + 18}" text-anchor="middle" fill="#c7efff" font-size="10" font-weight="700">~</text>
        </g>`;
      }

      const mb = boxByCoord.get(key);
      if (mb) {
        const done = Boolean(mb.delivered);
        const fill = done ? "#1f6e4b" : "#7c4728";
        const stroke = done ? "#6ee7b7" : "#ffd267";
        const shortName = String(mb.address || mb.id).slice(0, 2);
        return `<g>
          <rect x="${rx}" y="${ry}" width="${size - 2}" height="${size - 2}" rx="4" fill="${fill}" stroke="${stroke}" stroke-width="1.6"/>
          <text x="${cx}" y="${y * size + 12}" text-anchor="middle" fill="#ffffff" font-size="8.5" font-weight="800">${esc(shortName)}</text>
          <text x="${cx}" y="${y * size + 22}" text-anchor="middle" fill="${done ? "#a7f3d0" : "#fde68a"}" font-size="7.5" font-weight="700">${done ? "已达" : `${mb.at.x},${mb.at.y}`}</text>
        </g>`;
      }

      if (bridgeSet.has(key)) {
        return `<g>
          <rect x="${rx}" y="${ry}" width="${size - 2}" height="${size - 2}" rx="4" fill="#9c632e" stroke="#ffe09c" stroke-width="1.4"/>
          <text x="${cx}" y="${y * size + 18}" text-anchor="middle" fill="#ffffff" font-size="9.5" font-weight="700">桥</text>
        </g>`;
      }

      const lmKind = landmarkMap.get(key);
      if (lmKind && LANDMARK_BADGES[lmKind]) {
        const badge = LANDMARK_BADGES[lmKind];
        return `<g>
          <rect x="${rx}" y="${ry}" width="${size - 2}" height="${size - 2}" rx="4" fill="${badge.fill}" stroke="${badge.stroke}" stroke-width="1"/>
          <text x="${cx}" y="${y * size + 18}" text-anchor="middle" fill="#ffffff" font-size="9.5" font-weight="700">${badge.text}</text>
        </g>`;
      }

      const isStart = tile === "S";
      const isBag = tile === "B";
      const isRoad = tile === "s" || isStart || isBag;
      const bagCollected = isBag && collectedSet.has(key);
      const fill = isBag
        ? (bagCollected ? "#335d4b" : "#92400e")
        : isStart
          ? "#245478"
          : isRoad
            ? "#7c6343"
            : "#2e5c45";
      const stroke = isBag
        ? `stroke="${bagCollected ? "#6ee7b7" : "#fcd34d"}" stroke-width="1.5"`
        : isStart
          ? 'stroke="#8be5ff" stroke-width="1.4"'
          : isRoad
            ? 'stroke="#d8b578" stroke-width="0.8"'
            : "";
      const text = isStart ? "起" : isBag ? (bagCollected ? "袋✓" : "信袋") : "";

      return `<g>
        <rect x="${rx}" y="${ry}" width="${size - 2}" height="${size - 2}" rx="4" fill="${fill}" ${stroke}/>
        ${text ? `<text x="${cx}" y="${y * size + 17.5}" text-anchor="middle" fill="#ffffff" font-size="8.5" font-weight="700">${text}</text>` : ""}
      </g>`;
    })).join("");

    const arrow = ARROWS[actor.dir] || "→";
    const dirName = DIR_LABELS[actor.dir] || "东";
    const mapLabel = playbackOrContext?.label || m?.early?.title || "第 23 课小镇地址簿";

    return `<svg class="early-map parameter-map" viewBox="0 0 ${width} ${height}" role="img" aria-label="${esc(mapLabel)}：Nova 位于 (${actor.x},${actor.y}) 朝${dirName}">${cells}<circle cx="${actor.x * size + size / 2}" cy="${actor.y * size + size / 2}" r="10" fill="#111d45" stroke="#8be5ff" stroke-width="2"/><text x="${actor.x * size + size / 2}" y="${actor.y * size + size / 2 + 4}" text-anchor="middle" fill="#ffffff" font-size="12" font-weight="700">${arrow}</text></svg>
      <p class="early-map-caption">起=市政厅 · 信袋=collect() 处 · 灰/绿框=各店邮箱与(x,y)坐标 · 桥=木桥 · 箭头=Nova（${esc(dirName)}）</p>`;
  }

  function renderDirectoryCard(m, d, running) {
    const meta = m?.townLessonMeta || {};
    const shopNames = Array.isArray(meta.shopNames) ? meta.shopNames : [];
    const requests = Array.isArray(meta.requests) ? meta.requests : [];
    const coordOptions = Array.isArray(meta.coordOptions) ? meta.coordOptions : [];
    const registeredSet = new Set(shopNames);

    const dictSelectors = shopNames.map((shopName) => {
      const val = String(d.addressBook?.[shopName] || "");
      return selectField(`addr:${shopName}`, `${shopName} →`, val, coordOptions, running);
    }).join("");

    const reqBadges = requests.map((req, idx) => {
      const missing = !registeredSet.has(req);
      return `<span class="badge" style="padding:3px 8px;border-radius:999px;background:${missing ? "rgba(239,68,68,0.22)" : "rgba(56,189,248,0.18)"};border:1px solid ${missing ? "rgba(248,113,113,0.55)" : "rgba(125,211,252,0.45)"};">${idx + 1}. ${esc(req)}${missing ? "（未登记）" : ""}</span>`;
    }).join(" ");

    return `<div class="data-instruction" style="display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin-bottom:8px;">
        <span>今日来信订单 <code>requests</code>：</span>
        ${reqBadges}
      </div>
      <fieldset class="data-route-grid" aria-label="小镇地址簿 address_book 字典" ${running ? "disabled" : ""}>
        <legend>小镇地址簿 <code>address_book</code>（键名 → 邮箱坐标）</legend>
        ${dictSelectors}
      </fieldset>`;
  }

  function renderLookupControls(m, d, running) {
    const L = A();
    const meta = m?.townLessonMeta || {};
    const shopNames = Array.isArray(meta.shopNames) ? meta.shopNames : [];
    const keyOptions = [
      { value: "target", label: "当前订单变量 target（动态查表）" },
      ...shopNames.map((name) => ({ value: name, label: `固定写死 "${name}"（反例）` })),
      { value: "__wrong__", label: '固定写死 "未登记地址"（反例）' }
    ];

    return `<fieldset class="advanced-control-grid" aria-label="查表与缺键守卫设置" ${running ? "disabled" : ""}>
      ${selectField("lookupMode", "字典查表方式", d.lookupMode, L.LOOKUP_MODES, running)}
      ${selectField("lookupKey", "查询键名", d.lookupKey, keyOptions, running)}
      ${selectField("guardMode", "缺键安全守卫", d.guardMode, L.GUARD_MODES, running)}
    </fieldset>`;
  }

  function renderDispatchTable(m, d, attempt, playback) {
    const meta = m?.townLessonMeta || {};
    const requests = Array.isArray(meta.requests) ? meta.requests : [];
    const shopSet = new Set(meta.shopNames || []);
    const liveTown = playback?.event?.state?.town;
    const liveReports = playback?.event?.state?.reports;
    const deliveries = liveTown?.deliveries || attempt?.town?.deliveries || [];
    const reports = liveReports || attempt?.town?.reports || [];

    const rows = requests.map((req, idx) => {
      const registered = shopSet.has(req);
      const coord = d.addressBook?.[req];
      const deliv = deliveries.find((item) => item.expected === req) || null;
      const skippedLog = reports.find((rep) => typeof rep === "string" && rep.includes(req) && /跳过|未登记/.test(rep));
      const lookupText = coord ? `(${coord})` : (registered ? "未填写" : "None（不在字典）");
      let statusText = "等待运行";
      let statusClass = "";
      if (deliv) {
        statusText = deliv.matched ? `已投递 ${deliv.mailboxId}（${deliv.address}）✓` : `投错到 ${deliv.address} !`;
        statusClass = deliv.matched ? "is-ok" : "is-bad";
      } else if (skippedLog) {
        statusText = `${skippedLog} ✓`;
        statusClass = "is-ok";
      } else if (attempt) {
        statusText = attempt.failure && !registered ? "未安全跳过" : "未完成";
        statusClass = "is-bad";
      }
      return `<div>
        <span>#${idx + 1} ${esc(req)}</span>
        <strong>${esc(lookupText)}</strong>
        <b class="${statusClass}">${esc(statusText)}</b>
      </div>`;
    }).join("");

    return `<div class="early-call-table" aria-label="订单查表与投递记录">
      <div class="early-call-head"><span>订单 target</span><strong>address_book 查询结果</strong><b>投递 / 跳过结果</b></div>
      ${rows}
    </div>`;
  }

  function builder(m, p, { running = false, playback = null, state = null, notice = "" } = {}) {
    const L = A();
    const d = L.draft(p);
    const desc = L.describeProgram(m, d, true);
    const limit = Number.isInteger(m?.limit) && m.limit > 0 ? m.limit : L.DEFAULT_LIMIT;
    const event = playback?.event || null;
    const town = activeTownSnapshot(m, playback, state);
    const attempt = latestMatchingAttempt(m, p);
    const deliveriesCount = Array.isArray(town.deliveries) ? town.deliveries.length : 0;
    const expectedCount = Number(m?.townLessonMeta?.expectedDeliveries?.length || 0);
    const remainingLetters = Number(town.inventory?.letter ?? 0);
    const skippedCount = Array.isArray(attempt?.town?.skipped) ? attempt.town.skipped.length : 0;

    const palette = L.ALLOWED_ACTIONS.map((action) => {
      const info = L.ACTIONS[action];
      const isLogic = info.kind === "logic" || info.kind === "mail";
      const full = d.commands.length >= limit && d.selected === null;
      return `<button type="button" class="command-button${isLogic ? " is-logic" : ""}" data-lesson-action="add" data-value="${esc(action)}" ${running || full ? "disabled" : ""}><strong>${esc(info.label)}</strong><small>${esc(info.code)}</small></button>`;
    }).join("");

    const list = desc.steps.map((step) => {
      const isCurrent = event?.programStep === step.id;
      return `<li data-program-step="${esc(step.id)}" class="program-chip${step.commandId === d.selected ? " is-replacing" : ""}${isCurrent ? " is-current" : ""}" ${isCurrent ? 'aria-current="step"' : ""}>
        <div class="program-command-summary"><span>${step.index + 1}</span><strong>${esc(step.code)}</strong></div>
        <button type="button" class="program-replace" data-lesson-action="select" data-value="${step.commandId}" aria-label="替换第 ${step.index + 1} 条 ${esc(step.code)}" ${running ? "disabled" : ""}>替换</button>
        <button type="button" class="program-remove" data-lesson-action="remove" data-value="${step.commandId}" aria-label="移除第 ${step.index + 1} 条 ${esc(step.code)}" ${running ? "disabled" : ""}>×</button>
      </li>`;
    }).join("");

    const liveFlow = event ? `<p class="parameter-live-flow" role="status">${esc(event.message)}</p>` : "";
    const feedbackNotice = notice ? `<p class="early-feedback" role="status">${esc(notice)}</p>` : "";

    return {
      palette,
      list,
      definition: "",
      hideFunctionTab: true,
      functionTabLabel: "地址簿",
      count: d.commands.length,
      replacing: d.selected !== null,
      undo: Boolean(d.undo || d.commands.length),
      feedback: `<div class="state-counters" aria-live="polite">
        <span>已投递 <strong>${deliveriesCount}/${expectedCount}</strong>（待发余信 ${remainingLetters}）</span>
        <span>跳过缺键 <strong>${skippedCount}</strong> 项</span>
      </div>${liveFlow}${feedbackNotice}`
    };
  }

  function evidence(m, attempt) {
    if (!attempt) return "";
    const statusLabel = attempt.success
      ? "字典查表与缺键保护成立"
      : attempt.worldSuccess
        ? "未满足动态查表或警告证据"
        : "继续排查字典或程序";
    const deliveredNames = (attempt.town?.deliveredNames || []).join(" → ") || "无";
    const skippedNames = (attempt.town?.skipped || []).join("、") || "无";
    const logsHtml = (attempt.events || []).slice(-16).map((item) => `<li>${esc(item.stepLabel || "地址簿")}：${esc(item.message)}</li>`).join("");

    return `<details class="early-result early-evidence-disclosure">
      <summary><span>运行与字典查表记录</span><strong>${esc(statusLabel)}</strong></summary>
      <div class="early-evidence-body">
        <p>${esc(attempt.failure || "全部已登记地址已按字典查表送达，未登记地址已安全跳过并留下警告。")}</p>
        <p>送达顺序：${esc(deliveredNames)} · 安全跳过：${esc(skippedNames)}</p>
        <ol class="early-trace">${logsHtml}</ol>
      </div>
    </details>`;
  }

  function render(m, p, { storage = "", running = false, playback = null, state = null } = {}) {
    const L = A();
    const d = L.draft(p);
    const gate = root.CodeQuestEvidence.stateGate(p, L.revision);
    const desc = L.describeProgram(m, d, true);
    const event = playback?.event || null;
    const attempt = latestMatchingAttempt(m, p);
    const doneCount = [gate.guided, gate.transfer].filter(Boolean).length;

    return `<div class="early-heading">
        <h2>${esc(m.townVariantTitle || m.early?.title || "第 23 课 · 小镇地址簿")}</h2>
        <span class="early-badge">${gate.mastered ? "已掌握" : `第 ${m.lessonNo} 课 · 字典查表`}</span>
      </div>
      <nav class="early-phases" aria-label="本课任务阶段">
        ${[["guided", m.early.phaseLabels[0], gate.guided], ["challenge", m.early.phaseLabels[1], gate.transfer]].map(([phase, label, done], index) => `
          <button type="button" data-early-action="${phase}" aria-pressed="${p.phase === phase}" ${running || (phase === "challenge" && !gate.guided) ? "disabled" : ""}>
            <span>${index + 1}</span>${esc(label)}${done ? " ✓" : ""}
          </button>
        `).join("")}
      </nav>
      <p class="early-goal">${esc(m.early?.goal || "")}</p>
      <p class="early-rule foundation-rule">${esc(m.early?.rule || "")}</p>
      ${renderDirectoryCard(m, d, running)}
      ${renderLookupControls(m, d, running)}
      ${renderDispatchTable(m, d, attempt, playback)}
      <div class="parameter-support">
        ${p.phase === "guided" && gate.guided
          ? `<button type="button" class="early-primary" data-early-action="challenge" ${running ? "disabled" : ""}>下一步：${esc(m.early.phaseLabels[1])} →</button>`
          : p.phase === "challenge"
            ? `<div class="early-options"><button type="button" data-early-action="next" ${running ? "disabled" : ""}>${gate.mastered ? "再练一张（可选）" : "换一个等价版本"}</button></div>`
            : ""}
        <details class="early-help-details">
          <summary>需要帮助？</summary>
          <p>先把每家已登记店铺的 (x, y) 坐标填入上方「小镇地址簿」，再选 address_book.get(target) 与 if pos is not None / else 跳过警告。</p>
          <button type="button" data-early-action="hint" ${running || p.hintLevel >= 3 ? "disabled" : ""}>提示 ${Math.min(3, (p.hintLevel || 0) + 1)}</button>
          ${p.hintLevel ? `<p class="early-hint">${esc(m.early.hints[p.hintLevel - 1])}</p>` : ""}
          ${p.assisted ? '<p class="early-feedback">已使用强提示。请切换到独立挑战岛“换一个等价版本”独立通关以达成已掌握。</p>' : ""}
        </details>
        <details class="parameter-code">
          <summary>查看 Python</summary>
          <pre>${desc.source.split("\n").map((lineText, idx) => `<span class="${event?.line === idx + 1 ? "is-active" : ""}">${esc(lineText) || " "}</span>`).join("")}</pre>
        </details>
        <details class="parameter-overview" open>
          <summary>小镇地址簿俯视图（邮箱坐标与路网）</summary>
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
        ${gate.mastered ? "<p>已掌握：你已掌握字典 .get(key) 安全查表、动态按键寻址与缺键跳过警告。</p>" : ""}
      </details>`;
  }

  root.CodeQuestTownLesson23UI = { render, builder, map };
})(typeof globalThis !== "undefined" ? globalThis : window);
