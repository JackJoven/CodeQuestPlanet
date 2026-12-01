// 归属工单：10h · v2.2 第 8 课：小镇开业日（阶段 1 综合 · 课程界面 UI）
// PRD 第 5 节对应行：| 8 | 阶段综合 | 小镇开业日：搬物资、开店、按坐标清泡泡组合 | — | 各子任务的证据分别成立 | 总分抵消 |
(function (root) {
  "use strict";

  let stylesInstalled = false;
  let guardInstalled = false;

  const esc = (value) => String(value ?? "").replace(/[&<>"']/g, (c) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[c]);

  const ARROWS = { N: "↑", E: "→", S: "↓", W: "←" };
  const DIR_LABELS = { N: "北", E: "东", S: "南", W: "西" };

  function ensureControlsSupport() {
    if (typeof document === "undefined") return;
    if (!stylesInstalled && document.head && !document.getElementById("town-lesson-08-style")) {
      const style = document.createElement("style");
      style.id = "town-lesson-08-style";
      style.textContent = `
        .student-page .program-chip.town-aim-chip {
          flex-wrap: wrap;
          align-items: center;
          gap: 6px;
        }
        .student-page .town-aim-controls {
          width: 100%;
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          gap: 8px;
          padding: 6px 8px;
          margin-top: 2px;
          border-radius: 7px;
          border: 1px solid rgba(114, 214, 255, 0.35);
          background: rgba(11, 24, 58, 0.72);
        }
        .student-page .program-chip .town-aim-field {
          display: inline-flex;
          align-items: center;
          gap: 5px;
          font-size: 0.78rem;
          font-weight: 700;
          color: #cde8ff;
        }
        .student-page .program-chip .town-aim-field span {
          width: auto;
          height: auto;
          min-width: 0;
          padding: 0;
          border-radius: 0;
          background: transparent;
          color: #8be5ff;
          font-size: 0.78rem;
          font-weight: 800;
          flex: 0 0 auto;
        }
        .student-page .program-chip .town-aim-field select {
          width: auto;
          min-width: 68px;
          min-height: 28px;
          padding: 3px 6px;
          border-radius: 6px;
          border: 1px solid rgba(125, 224, 255, 0.45);
          background: #0e1e48;
          color: #f4f8ff;
          font-size: 0.8rem;
          font-weight: 700;
        }
        .town-l08-debug-card {
          margin: 12px 0;
          padding: 12px 14px;
          border: 1px solid var(--cq-line-strong);
          border-radius: 10px;
          background: var(--cq-surface);
        }
        .town-l08-debug-card strong {
          display: block;
          margin-bottom: 6px;
          color: var(--cq-text);
          font-size: 0.92rem;
        }
        .town-l08-debug-card p {
          margin: 6px 0 10px;
          font-size: 0.84rem;
          color: var(--cq-text-soft);
        }
        .town-map-legend {
          margin: 6px 0 0;
          font-size: 0.78rem;
          color: var(--cq-muted);
          text-align: center;
        }
      `;
      document.head.appendChild(style);
      stylesInstalled = true;
    }

    if (!guardInstalled) {
      const programList = document.getElementById("programList");
      if (programList) {
        if (programList.dataset?.townL08Guard !== "1") {
          programList.addEventListener("click", (event) => {
            const inControls = event.target?.closest?.(".town-aim-controls");
            if (inControls && !event.target.closest("button[data-lesson-action]")) {
              event.stopPropagation();
            }
          });
          if (programList.dataset) programList.dataset.townL08Guard = "1";
        }
        guardInstalled = true;
      }
    }
  }

  function gridSize(m) {
    const height = Array.isArray(m?.grid) && m.grid.length > 0 ? m.grid.length : 8;
    const width = Array.isArray(m?.grid) && m.grid[0] ? String(m.grid[0]).length : 9;
    return { width, height };
  }

  function resolveCollectedSet(state, playback) {
    const liveKeys = playback?.event?.state?.collectedKeys;
    if (Array.isArray(liveKeys)) return new Set(liveKeys);
    if (state?.collected instanceof Set) return state.collected;
    if (Array.isArray(state?.collectedKeys)) return new Set(state.collectedKeys);
    if (Array.isArray(state?.collected)) return new Set(state.collected);
    return new Set();
  }

  function resolveActor(m, state, playback) {
    const live = playback?.event?.state;
    if (live && Number.isInteger(live.x) && Number.isInteger(live.y)) {
      return {
        x: live.x,
        y: live.y,
        dir: live.directionName || m.startDir || "E"
      };
    }
    if (state && Number.isInteger(state.x) && Number.isInteger(state.y)) {
      return {
        x: state.x,
        y: state.y,
        dir: state.dir || state.directionName || m.startDir || "E"
      };
    }
    return {
      x: Number(m.startOverride?.x ?? 0),
      y: Number(m.startOverride?.y ?? 0),
      dir: m.startDir || "E"
    };
  }

  function resolveGateOpen(m, state, playback) {
    const gateId = m.terrain?.gates?.[0]?.id || "G1";
    const liveGates = playback?.event?.state?.gates;
    if (liveGates && Object.prototype.hasOwnProperty.call(liveGates, gateId)) {
      return Boolean(liveGates[gateId]);
    }
    if (state?.gates && Object.prototype.hasOwnProperty.call(state.gates, gateId)) {
      return Boolean(state.gates[gateId]);
    }
    return false;
  }

  function resolveUploaded(state, playback) {
    const live = playback?.event?.state;
    if (live && Object.prototype.hasOwnProperty.call(live, "uploaded")) {
      return Boolean(live.uploaded);
    }
    return Boolean(state?.uploaded);
  }

  function activeTownSnapshot(m, playback, state) {
    const eventTown = playback?.event?.state?.town;
    if (eventTown) return eventTown;
    if (state?.town) return state.town;
    return root.CodeQuestTownRules.initialState(m.town);
  }

  function samePoint(a, x, y) {
    return Boolean(a && Number(a.x) === x && Number(a.y) === y);
  }

  function renderAxisOptions(count, current, axisLabel) {
    const curText = Number.isInteger(current) ? String(current) : "";
    const opts = [`<option value="" ${curText === "" ? "selected" : ""}>选 ${esc(axisLabel)}</option>`];
    for (let i = 0; i < count; i += 1) {
      const text = String(i);
      opts.push(`<option value="${text}" ${curText === text ? "selected" : ""}>${text}</option>`);
    }
    return opts.join("");
  }

  function progressMetrics(m, state, playback) {
    const collectedCount = Math.min(Number(m.required || 2), resolveCollectedSet(state, playback).size);
    const town = activeTownSnapshot(m, playback, state);
    const poppedCount = Math.min(1, Number(town?.poppedCount || 0));
    const gateOpen = resolveGateOpen(m, state, playback);
    const uploaded = resolveUploaded(state, playback);
    const shopReady = Boolean(gateOpen && uploaded);
    return { collectedCount, poppedCount, gateOpen, uploaded, shopReady, town };
  }

  function map(m, state = null, playback = null) {
    const size = 28;
    const leftPad = 26;
    const topPad = 24;
    const rightPad = 8;
    const bottomPad = 8;
    const { width, height } = gridSize(m);
    const meta = m.townLessonMeta || {};
    const actor = resolveActor(m, state, playback);
    const collected = resolveCollectedSet(state, playback);
    const { gateOpen, uploaded, town } = progressMetrics(m, state, playback);

    const switchAt = m.terrain?.switches?.[0]?.at || meta.switchAt || null;
    const gateAt = m.terrain?.gates?.[0]?.at || meta.gateAt || null;
    const relayAt = meta.relayAt || null;
    const shopLiveAt = meta.shopLiveAt || null;
    const bakeryAt = meta.bakeryAt || null;
    const stalls = Array.isArray(meta.stalls) ? meta.stalls : [];
    const targetSet = new Set((m.targetPositions || []).map((pt) => `${pt.x},${pt.y}`));
    const cannons = town?.cannons || [];
    const balloons = town?.balloons || [];

    const axisX = [
      `<text x="13" y="15" text-anchor="middle" fill="#8be5ff" font-size="8.5" font-weight="800">x→</text>`,
      ...Array.from({ length: width }, (_, x) => (
        `<text x="${leftPad + x * size + size / 2}" y="15" text-anchor="middle" fill="#bfe9ff" font-size="9.5" font-weight="800">${x}</text>`
      ))
    ].join("");

    const axisY = [
      `<text x="13" y="${topPad + 11}" text-anchor="middle" fill="#ffe082" font-size="8" font-weight="800">y↓</text>`,
      ...Array.from({ length: height }, (_, y) => (
        `<text x="14" y="${topPad + y * size + size / 2 + 3.5}" text-anchor="middle" fill="#ffe6a3" font-size="9.5" font-weight="800">${y}</text>`
      ))
    ].join("");

    const cells = (m.grid || []).flatMap((row, y) => [...row].map((tile, x) => {
      if (tile === "_") return "";
      const key = `${x},${y}`;
      const isStart = samePoint(m.startOverride, x, y);
      const isBread = targetSet.has(key);
      const isCollected = isBread && collected.has(key);
      const isSwitch = samePoint(switchAt, x, y);
      const isGate = samePoint(gateAt, x, y);
      const isRelay = samePoint(relayAt, x, y) || tile === "R";
      const isShopLive = samePoint(shopLiveAt, x, y);
      const isBakery = samePoint(bakeryAt, x, y);
      const isStall = stalls.some((pt) => samePoint(pt, x, y));
      const isRoad = tile === "s" || tile === "S" || tile === "R";

      let fill = isRoad ? "#35537a" : "#244842";
      let stroke = 'stroke="rgba(255,255,255,0.08)" stroke-width="0.8"';
      let label = "";
      let tip = `(${x},${y})`;

      if (isShopLive) {
        fill = uploaded ? "#a85227" : "#4b4a3e";
        stroke = uploaded ? 'stroke="#ffd267" stroke-width="1.5"' : 'stroke="#c4b68c" stroke-width="1.2"';
        label = "铺";
        tip = `商铺(${x},${y}) ${uploaded ? "已开张" : "待上架"}`;
      } else if (isBakery) {
        fill = "#7c4b2b";
        stroke = 'stroke="#e09a5c" stroke-width="1.1"';
        label = "烘";
        tip = `面包坊(${x},${y})`;
      } else if (isStall) {
        fill = "#5f4c36";
        stroke = 'stroke="#d4a66a" stroke-width="1"';
        label = "摊";
        tip = `集市摊(${x},${y})`;
      } else if (isBread) {
        fill = isCollected ? "#236b4d" : "#8b6632";
        stroke = isCollected ? 'stroke="#8ff0c0" stroke-width="1.5"' : 'stroke="#ffd060" stroke-width="1.5"';
        label = isCollected ? "已" : "货";
        tip = `面包货(${x},${y}) ${isCollected ? "已拾取" : "待拾取"}`;
      } else if (isSwitch) {
        fill = gateOpen ? "#236b4d" : "#755f25";
        stroke = gateOpen ? 'stroke="#8ff0c0" stroke-width="1.4"' : 'stroke="#ffd267" stroke-width="1.4"';
        label = "钮";
        tip = `门开关(${x},${y}) ${gateOpen ? "已开" : "未开"}`;
      } else if (isGate) {
        fill = gateOpen ? "#26584b" : "#7f2c36";
        stroke = gateOpen ? 'stroke="#7be3ff" stroke-width="1.4" stroke-dasharray="3,2"' : 'stroke="#ff8593" stroke-width="1.5"';
        label = "门";
        tip = `店门 G1(${x},${y}) ${gateOpen ? "已开" : "关闭"}`;
      } else if (isRelay) {
        fill = uploaded ? "#2e6e58" : "#563b8a";
        stroke = uploaded ? 'stroke="#8ff0c0" stroke-width="1.5"' : 'stroke="#c99bff" stroke-width="1.5"';
        label = "店";
        tip = `店(R) 货台(${x},${y}) ${uploaded ? "已上架" : "待上架"}`;
      } else if (isStart) {
        fill = "#245478";
        stroke = 'stroke="#8be5ff" stroke-width="1.2"';
        label = "起";
        tip = `起(${x},${y}) 朝${DIR_LABELS[m.startDir] || "东"}`;
      }

      const rx = leftPad + x * size + 1;
      const ry = topPad + y * size + 1;
      return `<g><title>${esc(tip)}</title><rect x="${rx}" y="${ry}" width="${size - 2}" height="${size - 2}" rx="4" fill="${fill}" ${stroke}/>${label ? `<text x="${leftPad + x * size + size / 2}" y="${topPad + y * size + 18}" text-anchor="middle" fill="#ffffff" font-size="10.5" font-weight="700">${label}</text>` : ""}</g>`;
    })).join("");

    const aimSvg = cannons.map((c) => {
      if (!c.aim) return "";
      const x1 = leftPad + c.at.x * size + size / 2;
      const y1 = topPad + c.at.y * size + size / 2;
      const x2 = leftPad + c.aim.x * size + size / 2;
      const y2 = topPad + c.aim.y * size + size / 2;
      return `<g class="town-aim-reticle">
        <title>准星 (${c.aim.x},${c.aim.y})</title>
        <line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#ffd43b" stroke-width="1.6" stroke-dasharray="3 3" opacity="0.85"/>
        <circle cx="${x2}" cy="${y2}" r="11" fill="rgba(255, 212, 59, 0.14)" stroke="#ffd43b" stroke-width="1.8" stroke-dasharray="3 2"/>
        <line x1="${x2 - 13}" y1="${y2}" x2="${x2 + 13}" y2="${y2}" stroke="#ffd43b" stroke-width="1.2"/>
        <line x1="${x2}" y1="${y2 - 13}" x2="${x2}" y2="${y2 + 13}" stroke="#ffd43b" stroke-width="1.2"/>
      </g>`;
    }).join("");

    const fireEvt = playback?.event?.type === "town-fire" ? playback.event : null;
    const shotSvg = fireEvt?.shot?.from && fireEvt?.shot?.to
      ? (() => {
        const sx1 = leftPad + fireEvt.shot.from.x * size + size / 2;
        const sy1 = topPad + fireEvt.shot.from.y * size + size / 2;
        const sx2 = leftPad + fireEvt.shot.to.x * size + size / 2;
        const sy2 = topPad + fireEvt.shot.to.y * size + size / 2;
        const color = fireEvt.hit ? "#69f0ae" : "#ff6b6b";
        return `<g class="town-shot-trace">
          <line x1="${sx1}" y1="${sy1}" x2="${sx2}" y2="${sy2}" stroke="${color}" stroke-width="2.4" opacity="0.9"/>
          <circle cx="${sx2}" cy="${sy2}" r="12" fill="none" stroke="${color}" stroke-width="2"/>
        </g>`;
      })()
      : "";

    const cannonsSvg = cannons.map((c) => {
      const cx = leftPad + c.at.x * size;
      const cy = topPad + c.at.y * size;
      return `<g class="town-cannon-marker">
        <title>炮塔 ${esc(c.id)}(${c.at.x},${c.at.y}) · 射程 ${c.range} · 弹药 ${c.ammo}</title>
        <rect x="${cx + 2}" y="${cy + 2}" width="${size - 4}" height="${size - 4}" rx="5" fill="#1d4f8f" stroke="#7ae5ff" stroke-width="2"/>
        <text x="${cx + size / 2}" y="${cy + 13}" text-anchor="middle" fill="#fff" font-size="8.5" font-weight="800">${esc(c.id)}</text>
        <text x="${cx + size / 2}" y="${cy + 22}" text-anchor="middle" fill="#ffe082" font-size="7.5" font-weight="700">弹${c.ammo}</text>
      </g>`;
    }).join("");

    const balloonsSvg = balloons.map((b) => {
      const pt = b.at || (Array.isArray(b.path) ? b.path[0] : null);
      if (!pt) return "";
      const bx = leftPad + pt.x * size + size / 2;
      const by = topPad + pt.y * size + size / 2;
      if (b.status === "popped") {
        return `<g class="town-balloon-marker is-popped" opacity="0.72">
          <title>${esc(b.id)}(${pt.x},${pt.y}) 已击破</title>
          <circle cx="${bx}" cy="${by}" r="9.5" fill="rgba(105, 240, 174, 0.16)" stroke="#69f0ae" stroke-width="1.5" stroke-dasharray="2 2"/>
          <text x="${bx}" y="${by + 3}" text-anchor="middle" fill="#9cf5c8" font-size="8.5" font-weight="800">✓${esc(b.id)}</text>
        </g>`;
      }
      return `<g class="town-balloon-marker">
        <title>${esc(b.id)}(${pt.x},${pt.y})</title>
        <circle cx="${bx}" cy="${by}" r="10" fill="#ff6b9d" stroke="#ffe3ee" stroke-width="1.8"/>
        <text x="${bx}" y="${by + 3}" text-anchor="middle" fill="#fff" font-size="8.5" font-weight="800">${esc(b.id)}</text>
      </g>`;
    }).join("");

    const arrow = ARROWS[actor.dir] || "→";
    const dirName = DIR_LABELS[actor.dir] || "东";
    const nx = leftPad + actor.x * size + size / 2;
    const ny = topPad + actor.y * size + size / 2;
    const novaSvg = `<g class="town-nova-marker">
      <title>Nova(${actor.x},${actor.y}) 朝${esc(dirName)}</title>
      <circle cx="${nx}" cy="${ny}" r="11" fill="#111d45" stroke="#8be5ff" stroke-width="2"/>
      <text x="${nx}" y="${ny - 1.5}" text-anchor="middle" fill="#8be5ff" font-size="6.5" font-weight="700">Nova</text>
      <text x="${nx}" y="${ny + 8}" text-anchor="middle" fill="#ffffff" font-size="10" font-weight="700">${arrow}</text>
    </g>`;

    const svgWidth = leftPad + width * size + rightPad;
    const svgHeight = topPad + height * size + bottomPad;
    const primaryCannon = cannons[0];
    const primaryBalloon = balloons[0];
    const bPt = primaryBalloon?.at || primaryBalloon?.path?.[0];
    const aria = `${esc(m.early?.title || "第 8 课开业广场")} 俯视图：x 轴 0..${width - 1}，y 轴 0..${height - 1}，包含 起、货、C1(${primaryCannon ? `${primaryCannon.at.x},${primaryCannon.at.y}` : ""})、B1(${bPt ? `${bPt.x},${bPt.y}` : ""})、钮、门、店(R) 与 Nova`;

    return `<svg class="early-map foundation-map" viewBox="0 0 ${svgWidth} ${svgHeight}" role="img" aria-label="${aria}">${axisX}${axisY}${cells}${aimSvg}${shotSvg}${cannonsSvg}${balloonsSvg}${novaSvg}</svg><p class="town-map-legend">x→ 0..${width - 1} · y↓ 0..${height - 1} · 起=起点 · 货/已=面包 · C1=炮塔 · B1=静止泡泡怪 · 钮=门开关 · 门=店门 · 店(R)=货台 · 蓝圈=Nova（${esc(dirName)} ${arrow}）</p>`;
  }

  function subtaskBadges(m, state, playback) {
    const { collectedCount, poppedCount, shopReady } = progressMetrics(m, state, playback);
    return `<div class="early-truth-strip" aria-label="三项开业子任务进度">
      <span class="${collectedCount >= 2 ? "is-true" : ""}">物资 ${collectedCount}/2</span>
      <span class="${poppedCount >= 1 ? "is-true" : ""}">清泡泡 ${poppedCount}/1</span>
      <strong class="${shopReady ? "is-true" : ""}">开闸上架 ${shopReady ? "成" : "待"}</strong>
    </div>`;
  }

  function guidedDebugPanel(m, running) {
    if (m.early?.independent) return "";
    const observed = Boolean(m.debugObserved);
    return `<section class="town-l08-debug-card" aria-label="引导故障调试面板">
      <strong>先运行原始故障开业方案，再核对 3 项子任务逐一修复</strong>
      <p>${observed
        ? "已记录原始故障运行轨迹；请逐项修复：补齐 2 份面包、走近 C1 并用正确 (x, y) 击破 B1、按开关进店 R 上架。"
        : "程序区已装入一份带故障的开业方案，请先点击「运行」观察它哪里失败后再修改。"}</p>
      <div class="early-options">
        <button type="button" data-lesson-action="faulty" ${running ? "disabled" : ""}>重跑故障（恢复故障方案）</button>
      </div>
    </section>`;
  }

  function builder(m, p, { running = false, playback = null, state = null, notice = "" } = {}) {
    ensureControlsSupport();
    const L = root.CodeQuestTownLesson08;
    const d = L.draft(p);
    const desc = L.describeProgram(m, d, true);
    const { width, height } = gridSize(m);
    const event = playback?.event || null;
    const limit = Number.isInteger(m?.limit) && m.limit > 0 ? m.limit : L.DEFAULT_LIMIT;
    const paletteFull = d.commands.length >= limit && d.selected === null;

    const palette = L.ALLOWED.map((action) => {
      const info = L.ACTIONS[action];
      const isLogic = info.kind === "collect" || info.kind === "logic" || info.kind === "cannon";
      return `<button type="button" class="command-button${isLogic ? " is-logic" : ""}" data-lesson-action="add" data-value="${action}" ${running || paletteFull ? "disabled" : ""}><strong>${esc(info.label)}</strong><small>${esc(info.code)}</small></button>`;
    }).join("");

    const list = desc.steps.map((step) => {
      const isAim = step.kind === "aim";
      const aimControls = isAim
        ? `<div class="town-aim-controls">
            <label class="town-aim-field"><span>x(列)</span><select data-lesson-field="aim-x:${step.commandId}" aria-label="第 ${step.index + 1} 步瞄准 x 坐标" ${running ? "disabled" : ""}>${renderAxisOptions(width, step.x, "x")}</select></label>
            <label class="town-aim-field"><span>y(行)</span><select data-lesson-field="aim-y:${step.commandId}" aria-label="第 ${step.index + 1} 步瞄准 y 坐标" ${running ? "disabled" : ""}>${renderAxisOptions(height, step.y, "y")}</select></label>
          </div>`
        : "";
      return `<li data-program-step="${esc(step.id)}" class="program-chip${isAim ? " town-aim-chip" : ""}${step.commandId === d.selected ? " is-replacing" : ""}${event?.programStep === step.id ? " is-current" : ""}" ${event?.programStep === step.id ? 'aria-current="step"' : ""}>
        <div class="program-command-summary"><span>${step.index + 1}</span><strong>${esc(step.label)}</strong></div>
        <button type="button" class="program-replace" data-lesson-action="select" data-value="${step.commandId}" aria-label="替换第 ${step.index + 1} 条" ${running ? "disabled" : ""}>替换</button>
        <button type="button" class="program-remove" data-lesson-action="remove" data-value="${step.commandId}" aria-label="移除第 ${step.index + 1} 条" ${running ? "disabled" : ""}>×</button>
        ${aimControls}
      </li>`;
    }).join("");

    const actor = resolveActor(m, state, playback);
    const { collectedCount, poppedCount, shopReady } = progressMetrics(m, state, playback);
    const statusText = `物资 ${collectedCount}/2 · 清泡泡 ${poppedCount}/1 · 开闸上架 ${shopReady ? "成" : "待"} · Nova 朝${DIR_LABELS[actor.dir] || "东"}`;
    const liveMsg = event ? `<p class="parameter-live-flow" role="status">${esc(event.message)}</p>` : "";
    const noticeMsg = notice ? `<p class="early-feedback" role="status">${esc(notice)}</p>` : "";

    return {
      palette,
      list,
      definition: "",
      hideFunctionTab: true,
      count: d.commands.length,
      replacing: d.selected !== null,
      undo: Boolean(d.undo || d.commands.length),
      feedback: `<span class="parameter-state" aria-live="polite">${esc(statusText)}</span>${liveMsg}${noticeMsg}`
    };
  }

  function evidence(attempt) {
    if (!attempt) return "";
    const statusLabel = attempt.success
      ? "三项开业证据成立"
      : attempt.isFaulty
        ? "已记录故障现象"
        : "继续调整";
    const summaryText = `物资 ${attempt.collectedCount ?? 0}/2 · 清泡泡 ${attempt.poppedCount ?? 0}/1 · 开闸上架 ${attempt.shopOpened ? "成" : "待"}${!attempt.independent ? ` · 故障观察 ${attempt.observed ? "已运行" : "未运行"}` : ""}`;
    const swapNote = attempt.swappedMissed
      ? `<p class="early-feedback">坐标核对：炮弹打空了，请确认 aim(x 横列, y 纵行) 没有写反！</p>`
      : "";
    return `<details class="early-result early-evidence-disclosure">
      <summary><span>运行记录</span><strong>${esc(statusLabel)}</strong></summary>
      <div class="early-evidence-body">
        <p>${esc(attempt.failure || "2 份面包已取齐、C1 旁瞄准击破 B1、按开关进店 R 上架开张完成！")}</p>
        ${swapNote}
        <p>${esc(summaryText)}</p>
        <ol class="early-trace">${(attempt.events || []).slice(-16).map((item) => `<li>${esc(item.stepLabel || "世界")}：${esc(item.message)}</li>`).join("")}</ol>
      </div>
    </details>`;
  }

  function render(m, p, { storage = "", running = false, playback = null, state = null } = {}) {
    ensureControlsSupport();
    const L = root.CodeQuestTownLesson08;
    const d = L.draft(p);
    const gate = root.CodeQuestEvidence.stateGate(p, L.revision);
    const latest = (p.attempts || []).at(-1);
    const attempt = latest?.challengeKey === m.early.key ? latest : null;
    const desc = L.describeProgram(m, d, true);
    const doneCount = [gate.guided, gate.transfer].filter(Boolean).length;

    return `<div class="early-heading">
        <h2>${esc(m.early.title)}</h2>
        <span class="early-badge">${gate.mastered ? "已掌握" : `第 ${m.lessonNo} 课 · 阶段 1 综合`}</span>
      </div>
      <nav class="early-phases" aria-label="本课任务阶段">
        ${[["guided", m.early.phaseLabels[0], gate.guided], ["challenge", m.early.phaseLabels[1], gate.transfer]].map(([phase, label, done], index) => `
          <button type="button" data-early-action="${phase}" aria-pressed="${p.phase === phase}" ${running || (phase === "challenge" && !gate.guided) ? "disabled" : ""}>
            <span>${index + 1}</span>${esc(label)}${done ? " ✓" : ""}
          </button>
        `).join("")}
      </nav>
      <p class="early-goal">${esc(m.early.goal)}</p>
      <p class="early-rule foundation-rule">${esc(m.early.rule)}</p>
      ${subtaskBadges(m, state, playback)}
      ${guidedDebugPanel(m, running)}
      <div class="parameter-support">
        ${p.phase === "guided" && gate.guided
          ? `<button type="button" class="early-primary" data-early-action="challenge" ${running ? "disabled" : ""}>下一步：${esc(m.early.phaseLabels[1])} →</button>`
          : p.phase === "challenge"
            ? `<div class="early-options"><button type="button" data-early-action="next" ${running ? "disabled" : ""}>${gate.mastered ? "再练一张（可选）" : "换一个等价版本"}</button></div>`
            : ""}
        <details class="early-help-details">
          <summary>需要帮助？</summary>
          <p>三项子任务缺一不可：2 份面包、在 C1 紧邻炮位用 aim(x, y) + fire() 击破 B1、踩开关 SW1 开门后到货台 R 执行 upload()。</p>
          <button type="button" data-early-action="hint" ${running || p.hintLevel >= 3 ? "disabled" : ""}>提示 ${Math.min(3, (p.hintLevel || 0) + 1)}</button>
          ${p.hintLevel ? `<p class="early-hint">${esc(m.early.hints[p.hintLevel - 1])}</p>` : ""}
          ${p.assisted ? '<p class="early-feedback">已使用强提示。独立掌握请在迁移阶段“换一个等价版本”后不看强提示独立完成。</p>' : ""}
        </details>
        <details class="parameter-code">
          <summary>查看 Python</summary>
          <pre>${(desc.source || "# 从左侧选择指令加入我的程序").split("\n").map((lineText, idx) => `<span class="${playback?.event?.line === idx + 1 ? "is-active" : ""}">${esc(lineText) || " "}</span>`).join("")}</pre>
          ${desc.source.includes("?") ? '<p class="early-note">代码里的问号 ? 表示 aim(x, y) 还没选好整数坐标，选好即可运行。</p>' : ""}
        </details>
        <details class="parameter-overview" open>
          <summary>开业广场俯视图与坐标刻度</summary>
          ${map(m, state, playback)}
        </details>
        <small class="early-storage">${esc(storage || "自动保存")}</small>
      </div>
      ${evidence(attempt)}
      <details class="early-mastery">
        <summary>学习进度 · ${doneCount}/2${gate.mastered ? " · 已掌握" : ""}</summary>
        <ul>
          <li>${gate.guided ? "✓" : "○"} ${esc(m.early.phaseLabels[0])}</li>
          <li>${gate.transfer ? "✓" : "○"} ${esc(m.early.phaseLabels[1])}</li>
        </ul>
        ${gate.mastered ? "<p>已掌握：你已能独立统筹搬运物资、坐标炮塔清泡泡与开闸上架开张。</p>" : ""}
      </details>`;
  }

  root.CodeQuestTownLesson08UI = { render, builder, map };
})(typeof globalThis !== "undefined" ? globalThis : window);
