// 归属工单：12 · 阶段 4（规划与协作）（第 28 课 · 实例状态独立 · 两辆运货车 · 课程界面 UI）
// PRD 第 5 节对应行：| 28 | 实例状态 | 两辆同款运货车，各自载重与位置独立 | — | 修改一个实例不影响另一个 | 共用一份状态 |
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
    pines: { fill: "#1f5438", stroke: "#7cd196", text: "林" }
  };

  let stylesInstalled = false;
  let guardInstalled = false;

  function A() {
    return root.CodeQuestTownLesson28;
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

  function ensureBrowserSetup() {
    if (typeof document === "undefined") return;

    if (!stylesInstalled && document.head && !document.getElementById("town-lesson-28-style")) {
      const style = document.createElement("style");
      style.id = "town-lesson-28-style";
      style.textContent = `
        .town-l28-inspector {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(175px, 1fr));
          gap: 10px;
          margin: 10px 0 12px;
        }
        .town-l28-card {
          display: grid;
          gap: 5px;
          padding: 10px 12px;
          border-radius: 9px;
          border: 1px solid rgba(125, 224, 255, 0.34);
          background: rgba(11, 27, 68, 0.78);
          font-size: 0.8rem;
        }
        .town-l28-card.is-cart-a { border-color: #72ddf7; }
        .town-l28-card.is-cart-b { border-color: #ffcf69; }
        .town-l28-card.is-alias { border-color: #ff7b8a; background: rgba(74, 20, 42, 0.65); }
        .town-l28-card.is-low-energy { border-color: #ff8c42; }
        .town-l28-card.is-done { border-color: #69f0ae; }
        .town-l28-card-head {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 6px;
        }
        .town-l28-card-head strong { color: #ffffff; font-size: 0.92rem; }
        .town-l28-tag {
          padding: 2px 7px;
          border-radius: 999px;
          font-size: 0.7rem;
          font-weight: 700;
          background: rgba(125, 224, 255, 0.16);
          color: #9ce7ff;
        }
        .town-l28-card.is-alias .town-l28-tag { background: rgba(255, 118, 136, 0.25); color: #ffb3be; }
        .town-l28-card.is-done .town-l28-tag { background: rgba(105, 240, 174, 0.2); color: #9effcc; }
        .town-l28-metrics {
          display: grid;
          grid-template-columns: repeat(3, minmax(0, 1fr));
          gap: 6px;
          margin-top: 2px;
        }
        .town-l28-metric {
          display: grid;
          gap: 1px;
          padding: 5px 6px;
          border-radius: 6px;
          background: rgba(255, 255, 255, 0.06);
        }
        .town-l28-metric span { font-size: 0.7rem; color: #b7d3f7; }
        .town-l28-metric b { font-size: 0.85rem; color: #ffffff; font-family: monospace; }
        .town-l28-card-foot { font-size: 0.75rem; color: #cfe6ff; }
        .town-l28-controls {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(210px, 1fr));
          gap: 8px;
          margin: 8px 0 12px;
        }
        .student-page .town-l28-chip-ctrl {
          grid-column: 1 / -1;
          margin-top: 4px;
          padding: 6px 8px;
          border-radius: 6px;
          border: 1px solid rgba(125, 224, 255, 0.28);
          background: rgba(7, 21, 58, 0.56);
        }
        .student-page .town-l28-chip-field {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          justify-content: space-between;
          gap: 6px;
          font-size: 0.76rem;
          color: #dbeaff;
        }
        .student-page .town-l28-chip-field select {
          min-height: 28px;
          padding: 2px 6px;
          border-radius: 5px;
          border: 1px solid rgba(125, 224, 255, 0.45);
          background: #102d6e;
          color: #ffffff;
          font: inherit;
          font-size: 0.76rem;
        }
        .town-l28-caption { margin: 6px 0 0; font-size: 0.78rem; color: var(--cq-muted); text-align: center; }
      `;
      document.head.appendChild(style);
      stylesInstalled = true;
    }

    if (!guardInstalled) {
      const programList = document.getElementById("programList");
      if (programList) {
        programList.addEventListener("click", (event) => {
          const inControls = event.target.closest(".town-l28-chip-ctrl");
          if (inControls && !event.target.closest("button[data-lesson-action]")) {
            event.stopPropagation();
          }
        });
        guardInstalled = true;
      }
    }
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
    const evTown = playback?.event?.state?.town;
    if (evTown) return evTown;
    if (state?.town) return state.town;
    return root.CodeQuestTownRules.initialState(m.town);
  }

  function resolveLiveObjects(m, state, playback, attempt) {
    const meta = m?.townLessonMeta || {};
    const a = meta.depotA || m?.lessonInputs?.depotA || null;
    const b = meta.depotB || m?.lessonInputs?.depotB || null;
    const liveObjs = playback?.event?.state?.objects;
    if (liveObjs && Object.keys(liveObjs).length > 0) {
      return { source: "playback", objects: liveObjs };
    }
    if (state?.objects && !Array.isArray(state.objects) && Object.keys(state.objects).length > 0) {
      return { source: "state", objects: state.objects };
    }
    if (attempt?.objects && (attempt.objects.cart_a || attempt.objects.cart_b)) {
      return { source: "attempt", objects: attempt.objects };
    }
    const defaults = {};
    if (a) {
      defaults.cart_a = {
        name: "cart_a",
        x: a.start.x,
        y: a.start.y,
        directionName: a.dir,
        initialEnergy: a.energy,
        energy: a.energy,
        cargo: a.cargo,
        capacity: a.capacity
      };
    }
    if (b) {
      defaults.cart_b = {
        name: "cart_b",
        x: b.start.x,
        y: b.start.y,
        directionName: b.dir,
        initialEnergy: b.energy,
        energy: b.energy,
        cargo: b.cargo,
        capacity: b.capacity
      };
    }
    return { source: "initial", objects: defaults };
  }

  function observeTrace(playback) {
    const ev = playback?.event || null;
    return {
      activeStep: ev?.programStep || null,
      activeLine: ev?.line || null
    };
  }

  function renderInspectorHtml(m, d, state, playback, attempt) {
    const meta = m?.townLessonMeta || {};
    const a = meta.depotA;
    const b = meta.depotB;
    const town = activeTownSnapshot(m, playback, state);
    const mailboxes = town?.mailboxes || [];
    const mbA = mailboxes.find((mb) => mb.id === a?.mailboxId) || null;
    const mbB = mailboxes.find((mb) => mb.id === b?.mailboxId) || null;
    const { source, objects } = resolveLiveObjects(m, state, playback, attempt);
    const isAlias = d?.fields?.ownership === "alias";

    const cartA = objects.cart_a || null;
    const cartB = objects.cart_b || null;

    const cardHtml = (id, depot, obj, mailbox, extraClass) => {
      const aliasGhost = id === "cart_b" && isAlias && source !== "initial" && !obj;
      const x = aliasGhost ? "—" : (obj?.x ?? depot?.start?.x ?? "—");
      const y = aliasGhost ? "—" : (obj?.y ?? depot?.start?.y ?? "—");
      const dir = aliasGhost ? "—" : (obj?.directionName || depot?.dir || "E");
      const energy = aliasGhost ? "—" : (obj?.energy ?? depot?.energy ?? 0);
      const initE = depot?.energy ?? energy;
      const cargo = aliasGhost ? (depot?.cargo ?? 0) : (obj?.cargo ?? depot?.cargo ?? 0);
      const lowEnergy = !aliasGhost && Number(energy) <= 0;
      const done = Boolean(!aliasGhost && mailbox?.delivered && obj && obj.x === depot?.dropAt?.x && obj.y === depot?.dropAt?.y);

      const classes = ["town-l28-card", extraClass];
      if (aliasGhost || (id === "cart_b" && isAlias)) classes.push("is-alias");
      else if (done) classes.push("is-done");
      else if (lowEnergy) classes.push("is-low-energy");

      const statusBadge = aliasGhost
        ? "未独立创建（共用 cart_a）"
        : done
          ? "已送达 ✓"
          : lowEnergy
            ? "电量耗尽 ✗"
            : (id === "cart_b" && Number(depot?.energy || 0) < Number(depot?.steps || 0) && source === "initial")
              ? `需充能（走 ${depot.steps} 步）`
              : (mailbox?.delivered ? "已投递" : `待送 ${depot?.address || ""}`);

      return `<article class="${classes.join(" ")}" data-instance-card="${esc(id)}">
        <div class="town-l28-card-head">
          <strong>${esc(id)} · ${esc(depot?.label || id)}</strong>
          <span class="town-l28-tag">${esc(statusBadge)}</span>
        </div>
        <div class="town-l28-metrics">
          <div class="town-l28-metric"><span>坐标 / 朝向</span><b>(${esc(x)},${esc(y)}) ${esc(DIR_LABELS[dir] || dir)}</b></div>
          <div class="town-l28-metric"><span>剩余电量</span><b>${esc(energy)} / ${esc(initE)}</b></div>
          <div class="town-l28-metric"><span>车上货物</span><b>${esc(cargo)} 件</b></div>
        </div>
        <div class="town-l28-card-foot">目标：${esc(depot?.mailboxId || "")} ${esc(depot?.address || "")} (${esc(depot?.dropAt?.x)},${esc(depot?.dropAt?.y)}) · ${esc(mailbox?.delivered ? "已签收 ✓" : "待签收")}</div>
      </article>`;
    };

    return `<div class="town-l28-inspector" role="region" aria-label="双车实例状态观察台">
      ${cardHtml("cart_a", a, cartA, mbA, "is-cart-a")}
      ${cardHtml("cart_b", b, cartB, mbB, "is-cart-b")}
    </div>`;
  }

  function renderControlsHtml(L, d, s, running) {
    const ownershipOpts = [
      `<option value="" ${!d.fields.ownership ? "selected" : ""}>请选择实例创建方式</option>`,
      ...L.OWNERSHIP_MODES.map((mode) => (
        `<option value="${esc(mode)}" ${d.fields.ownership === mode ? "selected" : ""}>${esc(L.OWNERSHIP_LABELS[mode])}</option>`
      ))
    ].join("");
    const amt = s?.rechargeAmount ?? 3;
    const chargeOpts = [
      `<option value="" ${!d.fields.chargeTarget ? "selected" : ""}>请选择充能对象</option>`,
      ...L.CHARGE_TARGETS.map((target) => {
        const label = L.CHARGE_LABELS[target].replace("...", String(amt));
        return `<option value="${esc(target)}" ${d.fields.chargeTarget === target ? "selected" : ""}>${esc(label)}</option>`;
      })
    ].join("");

    return `<div class="town-l28-controls">
      <label class="parameter-field">
        <span>实例创建（cart_b）</span>
        <select data-lesson-field="ownership" aria-label="实例创建方式" ${running ? "disabled" : ""}>${ownershipOpts}</select>
      </label>
      <label class="parameter-field">
        <span>充能接收对象</span>
        <select data-lesson-field="chargeTarget" aria-label="充能接收对象" ${running ? "disabled" : ""}>${chargeOpts}</select>
      </label>
    </div>`;
  }

  function renderCardHtml(m, L, item, index, d, running, trace) {
    const stepId = `command-${item.id}`;
    const isSelected = item.id === d.selected;
    const isCurrent = trace.activeStep === stepId;
    const meta = m?.townLessonMeta || {};
    const a = meta.depotA;
    const b = meta.depotB;
    const info = L.ACTIONS[item.action] || { label: item.action, code: item.action };

    let codeText = info.code;
    if (item.action === "recharge") {
      const amt = meta.rechargeAmount ?? 3;
      const target = d.fields.chargeTarget;
      codeText = target === "cart_b"
        ? `cart_b.recharge(${amt})`
        : target === "cart_a"
          ? `cart_a.recharge(${amt})`
          : target === "both"
            ? `cart_a.recharge(${amt}); cart_b.recharge(${amt})`
            : target === "none"
              ? "# 不充能"
              : `?.recharge(${amt})`;
    } else if (item.action === "deliver_a") {
      codeText = `deliver_cart(cart_a, ${JSON.stringify(item.arg || a?.address || "")})`;
    } else if (item.action === "deliver_b") {
      codeText = `deliver_cart(cart_b, ${JSON.stringify(item.arg || b?.address || "")})`;
    }

    let extraCtrl = "";
    if (item.action === "deliver_a" || item.action === "deliver_b") {
      const defaultAddr = item.action === "deliver_a" ? a?.address : b?.address;
      const selectedAddr = item.arg || defaultAddr || "";
      const options = [a?.address, b?.address].filter(Boolean).map((addr) => (
        `<option value="${esc(addr)}" ${selectedAddr === addr ? "selected" : ""}>${esc(addr)}</option>`
      )).join("");
      extraCtrl = `<div class="town-l28-chip-ctrl">
        <label class="town-l28-chip-field">
          <span>投递目标邮箱</span>
          <select data-lesson-field="deliverArg-${item.id}" aria-label="第 ${index + 1} 步投递目标邮箱" ${running ? "disabled" : ""}>${options}</select>
        </label>
      </div>`;
    }

    return `<li data-program-step="${esc(stepId)}" class="program-chip${isSelected ? " is-replacing" : ""}${isCurrent ? " is-current" : ""}" ${isCurrent ? 'aria-current="step"' : ""}>
      <div class="program-command-summary"><span>${index + 1}</span><strong>${esc(info.label)} · <code>${esc(codeText)}</code></strong></div>
      <button type="button" class="program-replace" data-lesson-action="select" data-value="${item.id}" aria-label="替换第 ${index + 1} 条指令" ${running ? "disabled" : ""}>替换</button>
      <button type="button" class="program-remove" data-lesson-action="remove" data-value="${item.id}" aria-label="移除第 ${index + 1} 条指令" ${running ? "disabled" : ""}>×</button>
      ${extraCtrl}
    </li>`;
  }

  function builder(m, p, { running = false, playback = null, state = null, notice = "" } = {}) {
    ensureBrowserSetup();
    const L = A();
    const d = L.draft(p);
    const limit = Number.isInteger(m?.limit) && m.limit > 0 ? m.limit : L.DEFAULT_LIMIT;
    const attempt = latestMatchingAttempt(m, p);
    const trace = observeTrace(playback);
    const event = playback?.event || null;
    const { objects } = resolveLiveObjects(m, state, playback, attempt);
    const town = activeTownSnapshot(m, playback, state);
    const deliveredCount = (town?.mailboxes || []).filter((mb) => mb.delivered).length;
    const objCount = Object.keys(objects || {}).filter((k) => k === "cart_a" || k === "cart_b").length;

    const paletteOrder = [
      ["move_a", "西港车前进", "cart_a.move()", false],
      ["collect_a", "西港车装货", "cart_a.collect()", false],
      ["deliver_a", "西港车投递", "deliver_cart(cart_a, ...)", true],
      ["move_b", "东港车前进", "cart_b.move()", false],
      ["collect_b", "东港车装货", "cart_b.collect()", false],
      ["deliver_b", "东港车投递", "deliver_cart(cart_b, ...)", true],
      ["recharge", "运货车充能", "cart.recharge(k)", true],
      ["finish", "提交双港回执", "finish_mission()", true]
    ];

    const full = d.commands.length >= limit && d.selected === null;
    const palette = paletteOrder.map(([action, label, code, isLogic]) => (
      `<button type="button" class="command-button${isLogic ? " is-logic" : ""}" data-lesson-action="add" data-value="${esc(action)}" ${running || full ? "disabled" : ""}><strong>${esc(label)}</strong><small>${esc(code)}</small></button>`
    )).join("");

    const list = d.commands.map((item, idx) => renderCardHtml(m, L, item, idx, d, running, trace)).join("");
    const stats = `实例 ${objCount}/2 · cart_a(${objects.cart_a ? `${objects.cart_a.x},${objects.cart_a.y} 电${objects.cart_a.energy} 货${objects.cart_a.cargo}` : "无"}) · cart_b(${objects.cart_b ? `${objects.cart_b.x},${objects.cart_b.y} 电${objects.cart_b.energy} 货${objects.cart_b.cargo}` : "无"}) · 送达 ${deliveredCount}/2`;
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

  function map(m, state = null, playback = null) {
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
    const { objects } = resolveLiveObjects(m, state, playback, null);
    const mailboxAt = new Map((town.mailboxes || []).map((mb) => [`${mb.at.x},${mb.at.y}`, mb]));
    const deliveries = Array.isArray(town.deliveries) ? town.deliveries : [];
    const deliveryByBox = new Map(deliveries.map((del) => [del.mailboxId, del]));
    const bridgeSet = new Set((meta.bridges || []).map((b) => `${b.at.x},${b.at.y}`));
    const landmarkMap = new Map((meta.landmarks || []).map((lm) => [`${lm.at.x},${lm.at.y}`, lm.kind]));
    const collectedKeys = new Set(
      Array.isArray(playback?.event?.state?.collectedKeys)
        ? playback.event.state.collectedKeys
        : (state?.collected instanceof Set ? [...state.collected] : (state?.collectedKeys || []))
    );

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
      if (tile === "#") {
        return `<g><rect x="${rx}" y="${ry}" width="${size - 2}" height="${size - 2}" rx="4" fill="#4f5666" stroke="#9aa4b8" stroke-width="1"/><text x="${cx}" y="${cy + 3.5}" text-anchor="middle" fill="#e2e8f0" font-size="9" font-weight="800">岩</text></g>`;
      }

      const mb = mailboxAt.get(key);
      if (mb) {
        const del = deliveryByBox.get(mb.id);
        const mismatch = Boolean(mb.delivered && del && del.matched === false);
        const fill = !mb.delivered ? "#6b4728" : mismatch ? "#8f2c38" : "#226b4a";
        const stroke = !mb.delivered ? "#ffd27a" : mismatch ? "#ff8a8a" : "#69f0ae";
        return `<g>
          <title>${esc(mb.id)} ${esc(mb.address)} (${x},${y})</title>
          <rect x="${rx}" y="${ry}" width="${size - 2}" height="${size - 2}" rx="4" fill="${fill}" stroke="${stroke}" stroke-width="1.5"/>
          <text x="${cx}" y="${topPad + y * size + 10.5}" text-anchor="middle" fill="#fff" font-size="7.5" font-weight="800">${esc(mb.id)}</text>
          <text x="${cx}" y="${topPad + y * size + 21}" text-anchor="middle" fill="#fff3c4" font-size="7.5" font-weight="800">${mb.delivered ? (mismatch ? "✗" : "✓") : "邮"}</text>
        </g>`;
      }

      if (bridgeSet.has(key)) {
        return `<g><rect x="${rx}" y="${ry}" width="${size - 2}" height="${size - 2}" rx="4" fill="#9c632e" stroke="#ffe09c" stroke-width="1.3"/><text x="${cx}" y="${cy + 3.5}" text-anchor="middle" fill="#fff" font-size="9" font-weight="700">桥</text></g>`;
      }

      if (tile === "B") {
        const taken = collectedKeys.has(key);
        return `<g><rect x="${rx}" y="${ry}" width="${size - 2}" height="${size - 2}" rx="4" fill="${taken ? "#286e56" : "#87632a"}" stroke="${taken ? "#88f0c8" : "#ffd267"}" stroke-width="1.3"/><text x="${cx}" y="${cy + 3.5}" text-anchor="middle" fill="#fff" font-size="9" font-weight="800">${taken ? "✓" : "货"}</text></g>`;
      }

      const lmKind = landmarkMap.get(key);
      const badge = lmKind ? LANDMARK_BADGES[lmKind] : null;
      if (badge) {
        return `<g><rect x="${rx}" y="${ry}" width="${size - 2}" height="${size - 2}" rx="4" fill="${badge.fill}" stroke="${badge.stroke}" stroke-width="1"/><text x="${cx}" y="${cy + 3.5}" text-anchor="middle" fill="#fff" font-size="9" font-weight="700">${badge.text}</text></g>`;
      }

      const isRoad = tile === "s" || tile === "S";
      const h = rules ? rules.height(m.terrain, { x, y }) : 0;
      const fill = isRoad ? "#96723c" : (["#284f49", "#345d44"][h] || "#284f49");
      const stroke = isRoad ? 'stroke="#ecc47b" stroke-width="0.9"' : "";
      return `<g><rect x="${rx}" y="${ry}" width="${size - 2}" height="${size - 2}" rx="4" fill="${fill}" ${stroke}/></g>`;
    })).join("");

    const cartsSvg = [
      { key: "cart_a", badge: "A", color: "#72ddf7", obj: objects.cart_a },
      { key: "cart_b", badge: "B", color: "#ffcf69", obj: objects.cart_b }
    ].filter((entry) => entry.obj && Number.isFinite(Number(entry.obj.x)) && Number.isFinite(Number(entry.obj.y)))
      .map((entry) => {
        const cx = leftPad + Number(entry.obj.x) * size + size / 2;
        const cy = topPad + Number(entry.obj.y) * size + size / 2;
        const arrow = ARROWS[entry.obj.directionName] || "→";
        return `<g>
          <circle cx="${cx}" cy="${cy}" r="9.5" fill="#101b40" stroke="${entry.color}" stroke-width="2"/>
          <text x="${cx}" y="${cy + 3.5}" text-anchor="middle" fill="#fff" font-size="9.5" font-weight="800">${entry.badge}${arrow}</text>
        </g>`;
      }).join("");

    const svgW = leftPad + width * size + rightPad;
    const svgH = topPad + height * size + bottomPad;

    return `<svg class="early-map parameter-map" viewBox="0 0 ${svgW} ${svgH}" role="img" aria-label="${esc(m?.townVariantTitle || m?.early?.title || "双港运货俯视图")}">${axisX}${axisY}${cells}${cartsSvg}</svg><p class="town-l28-caption">A=西港 cart_a · B=东港 cart_b · 货=补充包裹 · 桥=木桥 · M1/M2=各港投递邮箱（邮=待送 / ✓=已签收）</p>`;
  }

  function renderEvidence(attempt) {
    if (!attempt) return "";
    const objs = attempt.objects || {};
    const a = objs.cart_a;
    const b = objs.cart_b;
    const detail = `cart_a：${a ? `(${a.x},${a.y}) 电${a.energy} 货${a.cargo}` : "无"} ｜ cart_b：${b ? `(${b.x},${b.y}) 电${b.energy} 货${b.cargo}` : "未独立创建"}`;
    return `<details class="early-result early-evidence-disclosure" ${attempt.success ? "" : "open"}>
      <summary><span>双实例状态核对</span><strong>${attempt.success ? "实例独立达标 ✓" : "继续调整"}</strong></summary>
      <div class="early-evidence-body">
        <p>${esc(attempt.failure || "cart_a 与 cart_b 各自独立保存坐标、电量与货物并完成了双港投递。")}</p>
        <p>${esc(detail)}</p>
        <ol class="early-trace">${(attempt.events || []).filter((ev) => !ev.internalHelper).slice(-14).map((ev) => `<li>${esc(ev.stepLabel || "实例")}：${esc(ev.message)}</li>`).join("")}</ol>
      </div>
    </details>`;
  }

  function render(m, p, { storage = "", running = false, playback = null, state = null } = {}) {
    ensureBrowserSetup();
    const L = A();
    const d = L.draft(p);
    const gate = root.CodeQuestEvidence.stateGate(p, L.revision);
    const attempt = latestMatchingAttempt(m, p);
    const desc = L.describeProgram(m, d, true);
    const doneCount = [gate.guided, gate.transfer].filter(Boolean).length;
    const trace = observeTrace(playback);
    const s = m?.townLessonMeta || {};

    const codeLines = desc.previewLines.map((entry) => (
      `<span class="${trace.activeLine === entry.line ? "is-active" : ""}">${esc(entry.text) || " "}</span>`
    )).join("");

    return `<div class="early-heading">
        <h2>${esc(m.early.title)}</h2>
        <span class="early-badge">${gate.mastered ? "已掌握" : `第 28 课 · ${esc(m.townVariantTitle || "实例状态")}`}</span>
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
      ${renderInspectorHtml(m, d, state, playback, attempt)}
      ${renderControlsHtml(L, d, s, running)}
      <div class="parameter-support">
        ${p.phase === "guided" && gate.guided
          ? `<button type="button" class="early-primary" data-early-action="challenge" ${running ? "disabled" : ""}>下一步：${esc(m.early.phaseLabels[1])} →</button>`
          : p.phase === "challenge"
            ? `<div class="early-options"><button type="button" data-early-action="next" ${running ? "disabled" : ""}>${gate.mastered ? "再练一个等价港湾（可选）" : "换一个等价港湾"}</button></div>`
            : ""}
        <details class="early-help-details">
          <summary>需要帮助？</summary>
          <p>同一张 <code>Cart</code> 蓝图可以创建多个独立对象：<code>cart_a = Cart(...)</code> 和 <code>cart_b = Cart(...)</code> 各自有一份坐标、电量与货物；而 <code>cart_b = cart_a</code> 只是把两个名字指向同一辆车。</p>
          <button type="button" data-early-action="hint" ${running || p.hintLevel >= 3 ? "disabled" : ""}>提示 ${Math.min(3, (p.hintLevel || 0) + 1)}</button>
          ${p.hintLevel ? `<p class="early-hint">${esc(m.early.hints[p.hintLevel - 1])}</p>` : ""}
          ${p.assisted ? '<p class="early-feedback">已使用强提示（提示 3 或参考程序）。独立掌握请在迁移阶段“换一个等价港湾”后独立通过。</p>' : ""}
        </details>
        <details class="parameter-code">
          <summary>查看 Python</summary>
          <pre>${codeLines}</pre>
          ${desc.source.includes("?") ? '<p class="early-note">代码里的问号 ? 表示还有实例创建或充能对象未选择。</p>' : ""}
        </details>
        <details class="parameter-overview" open>
          <summary>双港地图与运货车落点</summary>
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

  root.CodeQuestTownLesson28UI = {
    render,
    builder,
    map
  };
})(typeof globalThis !== "undefined" ? globalThis : window);
