// 归属工单：12 · 阶段 4（规划与协作）（第 29 课 · 同格交接 · 面包生产链 · 课程界面 UI）
// PRD 第 5 节对应行：| 29 | 交接协作 | **面包生产链**：农夫收麦 → 在会合点交给面包师 → 烤面包 | — | 同格会合交接，物品守恒 | 隔空交接；交接后两边都还有麦子 |
(function (root) {
  "use strict";

  const ARROWS = { N: "↑", E: "→", S: "↓", W: "←" };
  const DIR_LABELS = { N: "北", E: "东", S: "南", W: "西" };
  const LANDMARK_BADGES = {
    bakery: { fill: "#7a4d2f", stroke: "#ffd29b", text: "烘" },
    windmill: { fill: "#466e4c", stroke: "#d5f5b0", text: "风" },
    house: { fill: "#6e4e35", stroke: "#f0b67d", text: "屋" },
    "house-blue": { fill: "#385b7c", stroke: "#9ed7ff", text: "宅" },
    stall: { fill: "#7d4928", stroke: "#ffd267", text: "摊" },
    crates: { fill: "#593f2a", stroke: "#c7955c", text: "箱" },
    pines: { fill: "#1f5438", stroke: "#7cd196", text: "松" }
  };

  function A() {
    return root.CodeQuestTownLesson29;
  }

  function esc(value) {
    return String(value ?? "").replace(/[&<>"']/g, (ch) => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;"
    })[ch]);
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

  function activeTownSnapshot(m, playback, state) {
    if (playback?.event?.state?.town) return playback.event.state.town;
    if (state?.town) return state.town;
    if (root.CodeQuestTownRules && m?.town) return root.CodeQuestTownRules.initialState(m.town);
    return m?.town || { plots: [], inventory: { wheat: 0, bread: 0 }, baked: false };
  }

  function resolveLiveObjects(m, state, playback, attempt) {
    const L = A();
    const meta = m?.townLessonMeta || {};
    const liveObjs = playback?.event?.state?.objects;
    if (liveObjs && Object.keys(liveObjs).length > 0) return liveObjs;
    if (state?.objects && !Array.isArray(state.objects) && Object.keys(state.objects).length > 0) return state.objects;
    if (attempt?.objects && (attempt.objects[L.FARMER_ID] || attempt.objects[L.BAKER_ID])) return attempt.objects;
    if (m?.objects && (m.objects[L.FARMER_ID] || m.objects[L.BAKER_ID])) return m.objects;
    return {
      [L.FARMER_ID]: {
        name: L.FARMER_ID,
        type: "Farmer",
        x: meta.farmer?.at?.x ?? 0,
        y: meta.farmer?.at?.y ?? 0,
        directionName: meta.farmer?.dir || "E",
        cargo: meta.farmer?.cargo ?? 0,
        carrying: meta.farmer?.cargo ?? 0,
        actions: []
      },
      [L.BAKER_ID]: {
        name: L.BAKER_ID,
        type: "Baker",
        x: meta.baker?.at?.x ?? 0,
        y: meta.baker?.at?.y ?? 0,
        directionName: meta.baker?.dir || "E",
        cargo: meta.baker?.cargo ?? 0,
        carrying: meta.baker?.cargo ?? 0,
        actions: []
      }
    };
  }

  function resolveGateOpen(m, state, playback, objects, attempt) {
    const liveGates = playback?.event?.state?.gates;
    if (liveGates && Object.prototype.hasOwnProperty.call(liveGates, "handoff-gate")) {
      return Boolean(liveGates["handoff-gate"]);
    }
    if (state?.gates && Object.prototype.hasOwnProperty.call(state.gates, "handoff-gate")) {
      return Boolean(state.gates["handoff-gate"]);
    }
    const handoffAt = m?.townLessonMeta?.handoffAt;
    if (handoffAt && objects) {
      const held = Object.values(objects).some((obj) => (
        obj && Number(obj.x) === Number(handoffAt.x) && Number(obj.y) === Number(handoffAt.y)
      ));
      if (held) return true;
    }
    if (attempt?.evidence && typeof attempt.evidence.gateOpen === "boolean") {
      return attempt.evidence.gateOpen;
    }
    return false;
  }

  function renderVillagerDeckHtml(m, d, state, playback, attempt, running) {
    const L = A();
    const meta = m?.townLessonMeta || {};
    const town = activeTownSnapshot(m, playback, state);
    const objects = resolveLiveObjects(m, state, playback, attempt);
    const farmer = objects[L.FARMER_ID] || {};
    const baker = objects[L.BAKER_ID] || {};
    const farmerCarry = Number(farmer.carrying ?? farmer.cargo ?? 0);
    const bakerCarry = Number(baker.carrying ?? baker.cargo ?? 0);
    const totalCarry = farmerCarry + bakerCarry;
    const gateOpen = resolveGateOpen(m, state, playback, objects, attempt);
    const baked = Boolean(town?.baked || Number(town?.inventory?.bread || 0) >= 1);
    const breadCount = Number(town?.inventory?.bread || 0);
    const handoffAt = meta.handoffAt || { x: 0, y: 0 };
    const bakeryStop = meta.bakeryStop || { x: 0, y: 0 };
    const dist = Math.abs(Number(farmer.x ?? 0) - Number(baker.x ?? 0)) + Math.abs(Number(farmer.y ?? 0) - Number(baker.y ?? 0));
    const colocated = dist === 0
      && Number(farmer.x) === Number(handoffAt.x)
      && Number(farmer.y) === Number(handoffAt.y);

    const dirOptions = [
      `<option value="" ${!d.fields.transferDirection ? "selected" : ""}>请选择交接方向</option>`,
      ...L.TRANSFER_DIRECTIONS.map((dir) => (
        `<option value="${esc(dir)}" ${d.fields.transferDirection === dir ? "selected" : ""}>${esc(L.TRANSFER_LABELS[dir])}</option>`
      ))
    ].join("");

    return `<div class="role-deck" role="region" aria-label="村民同格交接与面包生产链状态">
        <article data-instance-card="farmer">
          <span>farmer · 农夫 (Farmer) · 坐标 (${esc(farmer.x ?? 0)}, ${esc(farmer.y ?? 0)}) ${esc(DIR_LABELS[farmer.directionName || "E"] || "东")}</span>
          <strong>小麦携带：${esc(farmerCarry)} 份 · ${esc(Number(farmer.x) === Number(handoffAt.x) && Number(farmer.y) === Number(handoffAt.y) ? "已踩住压力板 ✓" : "待收麦并守板")}</strong>
        </article>
        <article data-instance-card="baker">
          <span>baker · 面包师 (Baker) · 坐标 (${esc(baker.x ?? 0)}, ${esc(baker.y ?? 0)}) ${esc(DIR_LABELS[baker.directionName || "E"] || "东")}</span>
          <strong>小麦携带：${esc(bakerCarry)} 份 · ${esc(baked ? `已烤出面包 ${breadCount} 份 ✓` : `待接麦前往 (${bakeryStop.x}, ${bakeryStop.y})`)}</strong>
        </article>
      </div>
      <div class="early-call-table" aria-label="物品守恒与压力板实时检验">
        <div class="early-call-head"><span>会合位置</span><strong>手中总小麦（守恒）</strong><strong>压力板大门</strong><b>面包坊状态</b></div>
        <div>
          <span>${esc(colocated ? `同格会合 (${handoffAt.x},${handoffAt.y}) ✓` : `相距 ${dist} 格（需同在 ${handoffAt.x},${handoffAt.y}）`)}</span>
          <strong>farmer ${esc(farmerCarry)} + baker ${esc(bakerCarry)} = ${esc(totalCarry)} 份</strong>
          <strong>${esc(gateOpen ? "开启（农夫守板中）✓" : "关闭（需踩住压力板）")}</strong>
          <b>${esc(baked ? `烘焙完成 · 面包 ${breadCount} ✓` : "等待小麦送达")}</b>
        </div>
      </div>
      <div class="advanced-control-grid">
        <label class="parameter-field">
          <span>同格交接方向（transfer_to）</span>
          <select data-lesson-field="transferDirection" aria-label="同格交接方向" ${running ? "disabled" : ""}>${dirOptions}</select>
        </label>
      </div>
      <div class="data-axis-note"><code>唯一 owner · 物品守恒</code><span>成功交接后发送方 −1、接收方 +1，两人携带总数保持 1 份不变</span></div>`;
  }

  function map(m, state = null, playback = null) {
    const L = A();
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
    const town = activeTownSnapshot(m, playback, state);
    const objects = resolveLiveObjects(m, state, playback, null);
    const gateOpen = resolveGateOpen(m, state, playback, objects, null);
    const baked = Boolean(town?.baked || Number(town?.inventory?.bread || 0) >= 1);

    const plotAt = new Map((town.plots || []).map((pl) => [`${pl.at.x},${pl.at.y}`, pl]));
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

    const handoffKey = meta.handoffAt ? `${meta.handoffAt.x},${meta.handoffAt.y}` : "";
    const gateKey = meta.gateAt ? `${meta.gateAt.x},${meta.gateAt.y}` : "";
    const stopKey = meta.bakeryStop ? `${meta.bakeryStop.x},${meta.bakeryStop.y}` : "";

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

      const plot = plotAt.get(key);
      if (plot) {
        const harvested = plot.state === "harvested";
        const wasted = plot.state === "wasted";
        const fill = harvested ? "#35684b" : wasted ? "#5c5144" : "#8c6b1c";
        const stroke = harvested ? "#8ff0c0" : wasted ? "#a6967c" : "#ffd24a";
        const text = harvested ? "收" : wasted ? "枯" : "熟";
        return `<g><rect x="${rx}" y="${ry}" width="${size - 2}" height="${size - 2}" rx="4" fill="${fill}" stroke="${stroke}" stroke-width="1.5"/><text x="${cx}" y="${topPad + y * size + 10}" text-anchor="middle" fill="#e8eefc" font-size="7.2">${esc(plot.id)}</text><text x="${cx}" y="${topPad + y * size + 21}" text-anchor="middle" fill="#fff" font-size="9" font-weight="800">${text}</text></g>`;
      }

      if (key === handoffKey) {
        return `<g><rect x="${rx}" y="${ry}" width="${size - 2}" height="${size - 2}" rx="4" fill="${gateOpen ? "#226b4a" : "#6c4824"}" stroke="${gateOpen ? "#69f0ae" : "#ffcf69"}" stroke-width="1.6"/><text x="${cx}" y="${cy + 3.5}" text-anchor="middle" fill="#fff" font-size="9" font-weight="800">板</text></g>`;
      }

      if (key === gateKey) {
        return `<g><rect x="${rx}" y="${ry}" width="${size - 2}" height="${size - 2}" rx="4" fill="${gateOpen ? "#2a6953" : "#8f2c38"}" stroke="${gateOpen ? "#69f0ae" : "#ff8a8a"}" stroke-width="1.6"/><text x="${cx}" y="${cy + 3.5}" text-anchor="middle" fill="#fff" font-size="8.5" font-weight="800">${gateOpen ? "门开" : "门关"}</text></g>`;
      }

      if (key === stopKey) {
        return `<g><rect x="${rx}" y="${ry}" width="${size - 2}" height="${size - 2}" rx="4" fill="${baked ? "#236b4d" : "#6d55b5"}" stroke="${baked ? "#8ff0c0" : "#d8c4ff"}" stroke-width="1.6"/><text x="${cx}" y="${cy + 3.5}" text-anchor="middle" fill="#fff" font-size="9" font-weight="800">${baked ? "包✓" : "R"}</text></g>`;
      }

      if (bridgeSet.has(key)) {
        return `<g><rect x="${rx}" y="${ry}" width="${size - 2}" height="${size - 2}" rx="4" fill="#9c632e" stroke="#ffe09c" stroke-width="1.3"/><text x="${cx}" y="${cy + 3.5}" text-anchor="middle" fill="#fff" font-size="9" font-weight="700">桥</text></g>`;
      }

      const lmKind = landmarkMap.get(key);
      const badge = lmKind ? LANDMARK_BADGES[lmKind] : null;
      if (badge) {
        const lmText = lmKind === "bakery" && baked ? "烤✓" : badge.text;
        return `<g><rect x="${rx}" y="${ry}" width="${size - 2}" height="${size - 2}" rx="4" fill="${badge.fill}" stroke="${badge.stroke}" stroke-width="1"/><text x="${cx}" y="${cy + 3.5}" text-anchor="middle" fill="#fff" font-size="8.5" font-weight="700">${lmText}</text></g>`;
      }

      const isRoad = tile === "s" || tile === "S";
      const isStair = stairSet.has(key);
      const h = rules ? rules.height(m.terrain, { x, y }) : 0;
      const fill = isRoad ? (h >= 1 ? "#8b6d3c" : "#6b5539") : (h >= 1 ? "#356145" : "#284f49");
      const stroke = isStair ? 'stroke="#ffe08a" stroke-width="1.3"' : isRoad ? 'stroke="#ecc47b" stroke-width="0.9"' : "";
      return `<g><rect x="${rx}" y="${ry}" width="${size - 2}" height="${size - 2}" rx="4" fill="${fill}" ${stroke}/>${isStair ? `<text x="${cx}" y="${cy + 3.5}" text-anchor="middle" fill="#fff" font-size="8.5" font-weight="700">阶</text>` : ""}</g>`;
    })).join("");

    const farmerObj = objects[L.FARMER_ID];
    const bakerObj = objects[L.BAKER_ID];
    const sameCell = Boolean(
      farmerObj && bakerObj
      && Number(farmerObj.x) === Number(bakerObj.x)
      && Number(farmerObj.y) === Number(bakerObj.y)
    );
    const markers = [
      { key: L.FARMER_ID, short: "农", color: "#2f9bff", obj: farmerObj, offset: sameCell ? -6 : 0 },
      { key: L.BAKER_ID, short: "师", color: "#ff9a3c", obj: bakerObj, offset: sameCell ? 6 : 0 }
    ].filter((entry) => entry.obj && Number.isFinite(Number(entry.obj.x)) && Number.isFinite(Number(entry.obj.y)))
      .map((entry) => {
        const cx = leftPad + Number(entry.obj.x) * size + size / 2 + entry.offset;
        const cy = topPad + Number(entry.obj.y) * size + size / 2;
        const arrow = ARROWS[entry.obj.directionName || "E"] || "→";
        return `<g><circle cx="${cx}" cy="${cy}" r="8.5" fill="#101b40" stroke="${entry.color}" stroke-width="2"/><text x="${cx}" y="${cy + 3.2}" text-anchor="middle" fill="#fff" font-size="8" font-weight="800">${entry.short}${arrow}</text></g>`;
      }).join("");

    const svgW = leftPad + width * size + rightPad;
    const svgH = topPad + height * size + bottomPad;
    const aria = `${m?.townVariantTitle || m?.early?.title || "面包生产链俯视图"}：farmer (${farmerObj?.x ?? 0},${farmerObj?.y ?? 0})，baker (${bakerObj?.x ?? 0},${bakerObj?.y ?? 0})`;

    return `<div class="data-map-wrap systems-map-wrap">
      <svg class="early-map data-map" viewBox="0 0 ${svgW} ${svgH}" role="img" aria-label="${esc(aria)}">${axisX}${axisY}${cells}${markers}</svg>
      <div class="data-map-legend">
        <span>农=farmer（蓝）· 师=baker（橙）</span>
        <span>F1=熟麦（熟/收）· 板=同格压力板 · 门开/门关=压力门</span>
        <span>桥=木板桥 · 阶=石阶 · R=烤坊工位 · 烘=面包坊</span>
      </div>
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
      const codePreview = L.commandCode(action, d);
      const isLogic = info.kind === "logic";
      return `<button type="button" class="command-button${isLogic ? " is-logic" : ""}" data-lesson-action="add" data-value="${esc(action)}" ${running || full ? "disabled" : ""}><strong>${esc(info.label)}</strong><small>${esc(codePreview)}</small></button>`;
    }).join("");

    const list = desc.steps.map((step) => {
      const isSelected = step.commandId === d.selected;
      const isCurrent = event?.programStep === step.id;
      return `<li data-program-step="${esc(step.id)}" class="program-chip${isSelected ? " is-replacing" : ""}${isCurrent ? " is-current" : ""}" ${isCurrent ? 'aria-current="step"' : ""}>
        <div class="program-command-summary"><span>${step.index + 1}</span><strong>${esc(step.label)} · <code>${esc(step.code)}</code></strong></div>
        <button type="button" class="program-replace" data-lesson-action="select" data-value="${step.commandId}" aria-label="替换第 ${step.index + 1} 条指令" ${running ? "disabled" : ""}>替换</button>
        <button type="button" class="program-remove" data-lesson-action="remove" data-value="${step.commandId}" aria-label="移除第 ${step.index + 1} 条指令" ${running ? "disabled" : ""}>×</button>
      </li>`;
    }).join("");

    const attempt = latestMatchingAttempt(m, p);
    const town = activeTownSnapshot(m, playback, state);
    const objects = resolveLiveObjects(m, state, playback, attempt);
    const farmer = objects[L.FARMER_ID] || {};
    const baker = objects[L.BAKER_ID] || {};
    const farmerCarry = Number(farmer.carrying ?? farmer.cargo ?? 0);
    const bakerCarry = Number(baker.carrying ?? baker.cargo ?? 0);
    const gateOpen = resolveGateOpen(m, state, playback, objects, attempt);
    const bread = Number(town?.inventory?.bread || 0);
    const stats = `farmer(${farmer.x ?? 0},${farmer.y ?? 0} 麦${farmerCarry}) · baker(${baker.x ?? 0},${baker.y ?? 0} 麦${bakerCarry}) · 压力门${gateOpen ? "开" : "关"} · 面包 ${bread}`;
    const liveFlow = event ? `<p class="parameter-live-flow" role="status">${esc(event.message)}</p>` : "";
    const noticeMsg = notice ? `<p class="early-feedback" role="status">${esc(notice)}</p>` : "";

    return {
      palette,
      list,
      definition: "",
      hideFunctionTab: true,
      functionTabLabel: "",
      count: d.commands.length,
      replacing: d.selected !== null,
      undo: Boolean(d.undo || d.commands.length),
      feedback: `<span class="parameter-state" aria-live="polite">${esc(stats)}</span>${liveFlow}${noticeMsg}`
    };
  }

  function renderEvidence(attempt) {
    if (!attempt) return "";
    const e = attempt.evidence || {};
    const objs = e.objects || {};
    const farmer = objs.farmer || {};
    const baker = objs.baker || {};
    const c = e.conservation || {};
    const transfer = Array.isArray(e.transfers) ? e.transfers[0] : null;
    const summary = `交接：${transfer ? `${transfer.from} → ${transfer.to} (${transfer.amount} 份)` : "未发生"} ｜ 守恒：${c.totalBeforeTransfer ?? 0} → ${c.totalAfterTransfer ?? 0} ｜ 压力门：${e.gateOpen ? "开启" : "关闭"} ｜ 面包：${Number(e.inventory?.bread || 0)} ｜ farmer(${farmer.x ?? "?"},${farmer.y ?? "?"}) baker(${baker.x ?? "?"},${baker.y ?? "?"})`;

    return `<details class="early-result early-evidence-disclosure" ${attempt.success ? "" : "open"}>
      <summary><span>同格交接与守恒记录</span><strong>${attempt.success ? "交接守恒达标 ✓" : "继续调整"}</strong></summary>
      <div class="early-evidence-body">
        <p>${esc(attempt.failure || "农夫在同格压力板把小麦守恒交给面包师并留守开门，面包师烤出了金黄面包。")}</p>
        <p>${esc(summary)}</p>
        <ol class="early-trace">${(attempt.events || []).slice(-14).map((ev) => `<li>${esc(ev.stepLabel || "交接")}：${esc(ev.message)}</li>`).join("")}</ol>
      </div>
    </details>`;
  }

  function render(m, p, { storage = "", running = false, playback = null, state = null } = {}) {
    const L = A();
    const d = L.draft(p);
    const gate = root.CodeQuestEvidence.stateGate(p, L.revision);
    const attempt = latestMatchingAttempt(m, p);
    const desc = L.describeProgram(m, d, true);
    const activeLine = playback?.event?.line || null;
    const doneCount = [gate.guided, gate.transfer].filter(Boolean).length;

    const codeLines = desc.lines.map((lineText, idx) => (
      `<span class="${activeLine === idx + 1 ? "is-active" : ""}">${esc(lineText) || " "}</span>`
    )).join("");

    return `<div class="early-heading">
        <h2>${esc(m.early.title)}</h2>
        <span class="early-badge">${gate.mastered ? "已掌握" : `第 29 课 · ${esc(m.townVariantTitle || "同格交接")}`}</span>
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
      ${renderVillagerDeckHtml(m, d, state, playback, attempt, running)}
      <div class="parameter-support">
        ${p.phase === "guided" && gate.guided
          ? `<button type="button" class="early-primary" data-early-action="challenge" ${running ? "disabled" : ""}>下一步：${esc(m.early.phaseLabels[1])} →</button>`
          : p.phase === "challenge"
            ? `<div class="early-options"><button type="button" data-early-action="next" ${running ? "disabled" : ""}>${gate.mastered ? "再练一个等价岛（可选）" : "换一个等价岛"}</button></div>`
            : ""}
        <details class="early-help-details">
          <summary>需要帮助？</summary>
          <p><code>transfer_to</code> 需要两位村民站在会合压力板同一格：发送方必须先收割拥有小麦，交接后发送方减 1、接收方加 1；农夫继续留守压力板，面包师穿过打开的大门过桥烤面包。</p>
          <button type="button" data-early-action="hint" ${running || p.hintLevel >= 3 ? "disabled" : ""}>提示 ${Math.min(3, (p.hintLevel || 0) + 1)}</button>
          ${p.hintLevel ? `<p class="early-hint">${esc(m.early.hints[p.hintLevel - 1])}</p>` : ""}
          ${p.assisted ? '<p class="early-feedback">已使用强提示（提示 3 或参考程序）。独立掌握请在迁移阶段“换一个等价岛”后独立通过。</p>' : ""}
        </details>
        <details class="parameter-code">
          <summary>查看 Python</summary>
          <pre>${codeLines}</pre>
          ${desc.source.includes("?") ? '<p class="early-note">代码里的问号 ? 表示交接方向还没有选择。</p>' : ""}
        </details>
        <details class="parameter-overview" open>
          <summary>面包生产链俯视图与村民位置</summary>
          ${map(m, state, playback)}
        </details>
        <small class="early-storage">${esc(storage || "自动保存")}</small>
      </div>
      ${renderEvidence(attempt)}
      <details class="early-mastery">
        <summary>学习进度 · ${doneCount}/2${gate.mastered ? " · 已掌握" : ""}</summary>
        <ul>
          <li>${gate.guided ? "✓" : "○"} ${esc(m.early.phaseLabels[0])}</li>
          <li>${gate.transfer ? "✓" : "○"} ${esc(m.early.phaseLabels[1])}</li>
        </ul>
      </details>`;
  }

  root.CodeQuestTownLesson29UI = {
    render,
    builder,
    map
  };
})(typeof globalThis !== "undefined" ? globalThis : window);
