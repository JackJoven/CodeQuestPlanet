(function (root) {
  "use strict";

  const STYLE_ID = "town-v23-lesson-06-style";
  const CELL = 28;

  const ZONE_FILLS = {
    farm: { ground: "#cde8b4", step: "#a8d288", stroke: "#81b462", label: "绿地农庄" },
    plaza: { ground: "#f0dfb6", step: "#dfc68b", stroke: "#bea263", label: "暖沙集市" },
    fort: { ground: "#b9cde1", step: "#95b2cf", stroke: "#6d8fb2", label: "青蓝哨角" },
    workshop: { ground: "#f3ceb0", step: "#dfa97f", stroke: "#bd8358", label: "面包露台" }
  };

  const ARROWS = { N: "↑", E: "→", S: "↓", W: "←" };

  function L() {
    return root.CodeQuestTownV23Lesson06;
  }

  function esc(value) {
    return String(value ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function cellKey(x, y) {
    return `${x},${y}`;
  }

  function sameCell(a, b) {
    return Boolean(a && b && Number(a.x) === Number(b.x) && Number(a.y) === Number(b.y));
  }

  function ensureBrowserSetup() {
    if (typeof document === "undefined" || !document.head) return;
    if (document.getElementById(STYLE_ID)) return;
    const style = document.createElement("style");
    style.id = STYLE_ID;
    style.textContent = `
      .town06-stage-progress {
        display: grid;
        grid-template-columns: repeat(3, minmax(0, 1fr));
        gap: 6px;
        margin: 8px 0 10px;
      }
      .town06-stage-chip {
        padding: 7px 8px;
        border-radius: 10px;
        border: 1px solid rgba(148, 163, 184, 0.35);
        background: rgba(15, 23, 42, 0.52);
        color: #cbd5e1;
        font-size: 12px;
        line-height: 1.35;
      }
      .town06-stage-chip.is-active {
        border-color: rgba(245, 158, 11, 0.85);
        background: rgba(120, 53, 15, 0.42);
        color: #fef3c7;
      }
      .town06-stage-chip.is-done {
        border-color: rgba(34, 197, 94, 0.8);
        background: rgba(20, 83, 45, 0.46);
        color: #dcfce7;
      }
      .town06-stage-title {
        display: block;
        font-weight: 700;
        font-size: 12px;
      }
      .town06-stage-meta {
        display: block;
        margin-top: 2px;
        font-size: 11px;
        opacity: 0.9;
      }
      .town06-map-card {
        margin: 8px 0 10px;
        padding: 8px;
        border-radius: 12px;
        border: 1px solid rgba(148, 163, 184, 0.28);
        background: rgba(15, 23, 42, 0.62);
        overflow-x: auto;
      }
      .town06-map-legend {
        display: flex;
        flex-wrap: wrap;
        gap: 6px 10px;
        margin-top: 6px;
        font-size: 11px;
        color: #cbd5e1;
      }
      .town06-zone-pill {
        display: inline-flex;
        align-items: center;
        gap: 4px;
      }
      .town06-zone-dot {
        width: 9px;
        height: 9px;
        border-radius: 3px;
        display: inline-block;
      }
      .town06-support-list {
        margin: 6px 0 0;
        padding-left: 16px;
        font-size: 12px;
        line-height: 1.5;
      }
      @media (max-width: 640px) {
        .town06-stage-progress {
          grid-template-columns: 1fr;
        }
      }
    `;
    document.head.appendChild(style);
  }

  function resolveLiveState(m, context) {
    const gateId = m?.terrain?.gates?.[0]?.id || "G1";
    const start = m?.startOverride || m?.start || { x: 4, y: 3 };
    const startDir = m?.startDir || "N";
    const playback = context?.playback || null;
    const ev = playback?.event || null;
    const rawState = ev?.state || playback?.state || context?.state || null;

    const dirNames = ["N", "E", "S", "W"];
    const rawDir = rawState?.dir || rawState?.directionName || (Number.isInteger(rawState?.direction) ? dirNames[rawState.direction] : null);
    let pose = { x: Number(start.x), y: Number(start.y), dir: startDir };
    if (rawState && Number.isFinite(Number(rawState.x)) && Number.isFinite(Number(rawState.y))) {
      pose = {
        x: Number(rawState.x),
        y: Number(rawState.y),
        dir: rawDir || startDir
      };
    } else if (ev?.cell && Number.isFinite(Number(ev.cell.x)) && Number.isFinite(Number(ev.cell.y))) {
      pose = {
        x: Number(ev.cell.x),
        y: Number(ev.cell.y),
        dir: ev.dir || rawDir || startDir
      };
    }

    const collectedRaw = Array.isArray(rawState?.collected)
      ? rawState.collected
      : (Array.isArray(rawState?.collectedKeys) ? rawState.collectedKeys : []);
    const collectedKeys = new Set(
      collectedRaw.map((item) => (typeof item === "string" ? item : cellKey(item.x, item.y)))
    );
    const gates = rawState?.gates && typeof rawState.gates === "object"
      ? rawState.gates
      : { [gateId]: false };
    const uploaded = Boolean(rawState?.uploaded);
    const goalPad = m?.townLessonMeta?.goalPad || m?.relay || null;
    const atGoal = sameCell(pose, goalPad);
    const required = Math.max(1, Number(m?.required || m?.targetPositions?.length || m?.collectibles?.positions?.length || 2));

    return {
      pose,
      collectedKeys,
      collectedCount: collectedKeys.size,
      required,
      gateId,
      gates,
      gateOpen: Boolean(gates[gateId]),
      uploaded,
      atGoal,
      shopStocked: uploaded && atGoal
    };
  }

  function renderStageBar(live) {
    const stockCount = live.collectedCount;
    const stage1Done = stockCount >= live.required;
    const stage2Done = live.gateOpen;
    const stage3Done = live.uploaded && (live.atGoal || live.shopStocked);

    const activeStage = !stage1Done ? 1 : (!stage2Done ? 2 : 3);

    const chips = [
      {
        step: 1,
        title: "1. 双路备货",
        meta: `${Math.min(stockCount, live.required)}/${live.required} 面包（农庄+高台，顺序任选）`,
        done: stage1Done
      },
      {
        step: 2,
        title: "2. 开闸进店",
        meta: stage2Done ? `${esc(live.gateId)} 已开闸通行` : `踩 SW1 开店门 ${esc(live.gateId)}`,
        done: stage2Done
      },
      {
        step: 3,
        title: "3. 货台开张",
        meta: stage3Done
          ? "商铺摆满果篮 · 灯笼已点亮"
          : (live.uploaded ? "回到主摊 R 完成开张" : "进门上 R 执行上架"),
        done: stage3Done
      }
    ];

    return `<div class="town06-stage-progress" role="status" aria-label="三段联动进度条">${chips.map((chip) => {
      const cls = [
        "town06-stage-chip",
        chip.done ? "is-done" : (activeStage === chip.step ? "is-active" : "")
      ].filter(Boolean).join(" ");
      return `<div class="${cls}" data-stage="${chip.step}"><span class="town06-stage-title">${esc(chip.title)}</span><span class="town06-stage-meta">${esc(chip.meta)}</span></div>`;
    }).join("")}</div>`;
  }

  function buildMetaView(m) {
    const meta = m?.townLessonMeta || {};
    const switches = Array.isArray(m?.terrain?.switches) ? m.terrain.switches : [];
    const gates = Array.isArray(m?.terrain?.gates) ? m.terrain.gates : [];
    const stairs = Array.isArray(m?.terrain?.stairs) ? m.terrain.stairs : [];
    const heights = m?.terrain?.heights || {};
    const breadSpots = Array.isArray(meta.breadSpots) && meta.breadSpots.length
      ? meta.breadSpots
      : (m?.targetPositions || m?.collectibles?.positions || []).map((pos, idx) => ({
          x: pos.x,
          y: pos.y,
          source: idx === 0 ? "farm" : "bakery"
        }));

    return {
      meta,
      switches,
      gates,
      stairs,
      heights,
      breadSpots,
      bridges: Array.isArray(meta.bridges) ? meta.bridges : [],
      farmPlots: Array.isArray(meta.farmPlots) ? meta.farmPlots : [],
      decor: Array.isArray(meta.decor) ? meta.decor : [],
      goalPad: meta.goalPad || m?.relay || null,
      switchAt: meta.switchAt || switches[0]?.at || null,
      gateAt: meta.gateAt || gates[0]?.at || null,
      shopAt: meta.shopAt || null,
      stallAt: meta.stallAt || null,
      bakeryAt: meta.bakeryAt || null,
      windmillAt: meta.windmillAt || null
    };
  }

  function map(m, state = null, playback = null) {
    const grid = Array.isArray(m?.grid) ? m.grid : [];
    const rows = grid.length;
    const cols = rows ? grid[0].length : 0;
    if (!rows || !cols) return "";

    const info = buildMetaView(m);
    const live = resolveLiveState(m, { state, playback });
    const zones = m?.town?.zones || {};

    const bridgeSet = new Set(info.bridges.map((b) => cellKey(b.at.x, b.at.y)));
    const stairSet = new Set(
      info.stairs
        .map((s) => (s?.from ? cellKey(s.from.x, s.from.y) : (Number.isInteger(s?.x) ? cellKey(s.x, s.y) : "")))
        .filter(Boolean)
    );
    const breadMap = new Map(info.breadSpots.map((b) => [cellKey(b.x, b.y), b]));
    const farmPlotMap = new Map(info.farmPlots.map((fp) => [cellKey(fp.at.x, fp.at.y), fp]));
    const decorMap = new Map(info.decor.map((d) => [cellKey(d.at.x, d.at.y), d]));

    const pieces = [];
    let labeledTerrace = false;

    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        const ch = grid[y][x];
        const key = cellKey(x, y);
        const px = x * CELL;
        const py = y * CELL;
        const zoneId = zones[key] || "plaza";
        const palette = ZONE_FILLS[zoneId] || ZONE_FILLS.plaza;
        const elevation = Number(info.heights[key] || 0);
        const isVoid = ch === "_";
        const isWater = ch === "~";
        const isWall = ch === "#";
        const isBridge = bridgeSet.has(key);
        const isStair = stairSet.has(key);

        let fill = palette.ground;
        let stroke = palette.stroke;
        if (isVoid) {
          fill = "#0f172a";
          stroke = "#1e293b";
        } else if (isWater && !isBridge) {
          fill = "#6db4e0";
          stroke = "#4b95c7";
        } else if (isWall) {
          fill = "#475569";
          stroke = "#334155";
        } else if (isBridge) {
          fill = "#c6894b";
          stroke = "#8f5d2b";
        } else if (elevation > 0) {
          fill = "#e7b98f";
          stroke = "#b7794a";
        } else if (ch === "g") {
          fill = palette.step;
        }

        pieces.push(
          `<rect x="${px}" y="${py}" width="${CELL}" height="${CELL}" fill="${fill}" stroke="${stroke}" stroke-width="0.9"/>`
        );

        if (elevation > 0 && !isWall && !isVoid) {
          pieces.push(
            `<rect x="${px + 1.5}" y="${py + 1.5}" width="${CELL - 3}" height="${CELL - 3}" fill="none" stroke="#92400e" stroke-width="1" stroke-dasharray="2,2"/>`
          );
        }

        if (isWater && !isBridge) {
          pieces.push(
            `<text x="${px + 14}" y="${py + 18}" text-anchor="middle" font-size="12" fill="#e0f2fe" font-weight="700">~</text>`
          );
        }

        if (isBridge) {
          pieces.push(
            `<rect x="${px + 2}" y="${py + 4}" width="${CELL - 4}" height="${CELL - 8}" rx="3" fill="#a86b32" opacity="0.88"/>`,
            `<text x="${px + 14}" y="${py + 18}" text-anchor="middle" font-size="10.5" fill="#fef3c7" font-weight="700">桥</text>`
          );
        }

        if (isStair) {
          pieces.push(
            `<line x1="${px + 4}" y1="${py + 9}" x2="${px + 24}" y2="${py + 9}" stroke="#78350f" stroke-width="1.4"/>`,
            `<line x1="${px + 4}" y1="${py + 19}" x2="${px + 24}" y2="${py + 19}" stroke="#78350f" stroke-width="1.4"/>`,
            `<text x="${px + 14}" y="${py + 17.5}" text-anchor="middle" font-size="10.5" fill="#451a03" font-weight="800">阶</text>`
          );
        }

        const isStart = sameCell({ x, y }, m?.startOverride || m?.start);
        const isSwitch = sameCell({ x, y }, info.switchAt);
        const isGate = sameCell({ x, y }, info.gateAt);
        const isGoal = sameCell({ x, y }, info.goalPad);
        const isShop = sameCell({ x, y }, info.shopAt);
        const isBakery = sameCell({ x, y }, info.bakeryAt);
        const isWindmill = sameCell({ x, y }, info.windmillAt);
        const isStall = sameCell({ x, y }, info.stallAt);
        const bread = breadMap.get(key);
        const farmPlot = farmPlotMap.get(key);
        const decor = decorMap.get(key);

        if (
          elevation > 0 &&
          !isWall &&
          !isVoid &&
          !isStair &&
          !isStart &&
          !isBakery &&
          !isShop &&
          !bread &&
          !labeledTerrace
        ) {
          labeledTerrace = true;
          pieces.push(
            `<text x="${px + 14}" y="${py + 17.5}" text-anchor="middle" font-size="9" fill="#7c2d12" font-weight="800">高台</text>`
          );
        }

        if (isStart) {
          pieces.push(
            `<rect x="${px + 2}" y="${py + 2}" width="${CELL - 4}" height="${CELL - 4}" rx="5" fill="#1d4ed8" opacity="0.22"/>`,
            `<text x="${px + 14}" y="${py + 11.5}" text-anchor="middle" font-size="9.5" fill="#1e3a8a" font-weight="800">起</text>`
          );
        }

        if (isBakery) {
          pieces.push(
            `<rect x="${px + 2}" y="${py + 2}" width="${CELL - 4}" height="${CELL - 4}" rx="5" fill="#9a3412"/>`,
            `<text x="${px + 14}" y="${py + 18}" text-anchor="middle" font-size="10.5" fill="#ffedd5" font-weight="700">烘</text>`
          );
        }

        if (isWindmill) {
          const fast = live.collectedCount >= live.required && live.atGoal;
          pieces.push(
            `<circle cx="${px + 14}" cy="${py + 14}" r="11" fill="${fast ? "#15803d" : "#4d7c0f"}"/>`,
            `<text x="${px + 14}" y="${py + 17.5}" text-anchor="middle" font-size="10" fill="#f7fee7" font-weight="700">${fast ? "风*" : "风"}</text>`
          );
        }

        if (farmPlot) {
          const bloomed = farmPlot.requireArrival
            ? (live.collectedCount >= farmPlot.unlockAt && live.atGoal)
            : live.collectedCount >= farmPlot.unlockAt;
          pieces.push(
            `<rect x="${px + 3}" y="${py + 3}" width="${CELL - 6}" height="${CELL - 6}" rx="4" fill="${bloomed ? "#16a34a" : "#65a30d"}" opacity="0.88"/>`,
            `<text x="${px + 14}" y="${py + 17.5}" text-anchor="middle" font-size="10" fill="#ecfccb" font-weight="700">${bloomed ? "花" : "田"}</text>`
          );
        }

        if (isStall) {
          pieces.push(
            `<rect x="${px + 3}" y="${py + 5}" width="${CELL - 6}" height="${CELL - 10}" rx="3" fill="#b45309"/>`,
            `<text x="${px + 14}" y="${py + 17.5}" text-anchor="middle" font-size="9.5" fill="#fef3c7" font-weight="700">摊</text>`
          );
        }

        if (decor && !isWall) {
          const glyphMap = {
            fort: "堡",
            cannon: "炮",
            target: "靶",
            workshop: "坊",
            house: "屋",
            tree: "林",
            box: "箱"
          };
          const g = glyphMap[decor.kind] || "景";
          pieces.push(
            `<text x="${px + 14}" y="${py + 17.5}" text-anchor="middle" font-size="9.5" fill="#1e293b" font-weight="700">${g}</text>`
          );
        } else if (isWall && decor) {
          const wallGlyph = decor.kind === "fort" ? "堡" : (decor.kind === "box" ? "箱" : "");
          if (wallGlyph) {
            pieces.push(
              `<text x="${px + 14}" y="${py + 17.5}" text-anchor="middle" font-size="9.5" fill="#e2e8f0" font-weight="700">${wallGlyph}</text>`
            );
          }
        }

        if (isShop) {
          pieces.push(
            `<rect x="${px + 2}" y="${py + 2}" width="${CELL - 4}" height="${CELL - 4}" rx="5" fill="${live.uploaded ? "#d97706" : "#78350f"}" stroke="${live.uploaded ? "#fde68a" : "#fbbf24"}" stroke-width="1.3"/>`,
            `<text x="${px + 14}" y="${py + 17.5}" text-anchor="middle" font-size="9" fill="${live.uploaded ? "#fffbeb" : "#fde68a"}" font-weight="800">商铺</text>`
          );
        }

        if (isGoal) {
          pieces.push(
            `<rect x="${px + 2}" y="${py + 2}" width="${CELL - 4}" height="${CELL - 4}" rx="5" fill="${live.uploaded ? "#15803d" : "#0369a1"}" stroke="${live.uploaded ? "#86efac" : "#7dd3fc"}" stroke-width="1.2"/>`,
            `<text x="${px + 14}" y="${py + 17.5}" text-anchor="middle" font-size="9.5" fill="#f8fafc" font-weight="800">${live.uploaded ? "开张" : "货台"}</text>`
          );
        }

        if (isSwitch) {
          const swBg = live.gateOpen ? "#16a34a" : "#dc2626";
          pieces.push(
            `<circle cx="${px + 14}" cy="${py + 14}" r="10.5" fill="${swBg}" stroke="#f8fafc" stroke-width="1"/>`,
            `<text x="${px + 14}" y="${py + 17.5}" text-anchor="middle" font-size="10" fill="#ffffff" font-weight="800">钮</text>`
          );
        }

        if (isGate) {
          const gateBg = live.gateOpen ? "#22c55e" : "#991b1b";
          const gateStroke = live.gateOpen ? "#dcfce7" : "#fecaca";
          pieces.push(
            `<rect x="${px + 2}" y="${py + 3}" width="${CELL - 4}" height="${CELL - 6}" rx="4" fill="${gateBg}" stroke="${gateStroke}" stroke-width="1.2" ${live.gateOpen ? 'stroke-dasharray="3,2"' : ""}/>`,
            `<text x="${px + 14}" y="${py + 17.5}" text-anchor="middle" font-size="10.5" fill="#ffffff" font-weight="800">门</text>`
          );
        }

        if (bread) {
          const got = live.collectedKeys.has(key);
          pieces.push(
            `<rect x="${px + 2}" y="${py + 3}" width="${CELL - 4}" height="${CELL - 6}" rx="6" fill="${got ? "#64748b" : "#f59e0b"}" stroke="${got ? "#cbd5e1" : "#78350f"}" stroke-width="1" opacity="${got ? "0.65" : "1"}"/>`,
            `<text x="${px + 14}" y="${py + 17.5}" text-anchor="middle" font-size="9" fill="${got ? "#e2e8f0" : "#451a03"}" font-weight="800">${got ? "面包✓" : "面包"}</text>`
          );
        }
      }
    }

    if (!labeledTerrace) {
      pieces.push(
        `<text x="${cols * CELL - 4}" y="12" text-anchor="end" font-size="9" fill="#fed7aa" font-weight="700">高台</text>`
      );
    }

    const nx = live.pose.x * CELL + CELL / 2;
    const ny = live.pose.y * CELL + CELL / 2;
    const arrow = ARROWS[live.pose.dir] || "↑";
    pieces.push(
      `<circle cx="${nx}" cy="${ny}" r="9.5" fill="#1d4ed8" stroke="#ffffff" stroke-width="1.6"/>`,
      `<text x="${nx}" y="${ny + 3.5}" text-anchor="middle" font-size="11" fill="#ffffff" font-weight="900">${arrow}</text>`
    );

    const w = cols * CELL;
    const h = rows * CELL;
    return `<svg viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" role="img" aria-label="四色集市沙盘俯视图">${pieces.join("")}</svg>`;
  }

  function formatOrderLabel(order) {
    if (order === "bridgeFirst") return "先跨桥农庄 → 再攀台阶面包房";
    if (order === "stairsFirst") return "先攀台阶面包房 → 再跨桥农庄";
    return "双路备货顺序自由组合";
  }

  function builder(m, p, context = {}) {
    ensureBrowserSetup();
    const mod = L();
    const d = mod.draft(p);
    const desc = mod.describeProgram(m, d, true);
    const live = resolveLiveState(m, context);
    const running = Boolean(context?.running);
    const event = context?.playback?.event || null;
    const notice = context?.notice ? String(context.notice) : "";
    const limit = Number.isInteger(m?.limit) && m.limit > 0 ? m.limit : mod.DEFAULT_LIMIT;
    const paletteFull = d.commands.length >= limit && d.selected === null;

    const palette = mod.ALLOWED_COMMANDS.map((action) => {
      const def = mod.ACTIONS[action];
      const isLogic = ["collect", "switch", "upload", "logic"].includes(def.kind);
      return `<button type="button" class="command-button${isLogic ? " is-logic" : ""}" data-lesson-action="add" data-value="${action}" ${running || paletteFull ? "disabled" : ""}><strong>${esc(def.label)}</strong><small>${esc(def.code)}</small></button>`;
    }).join("");

    const list = desc.steps.map((step) => {
      const isSelected = step.commandId === d.selected;
      const isCurrent = event?.programStep === step.id
        || (Number.isInteger(Number(event?.line)) && Number(event.line) === step.line);
      return `<li data-program-step="${esc(step.id)}" class="program-chip${isSelected ? " is-replacing" : ""}${isCurrent ? " is-current" : ""}" ${isCurrent ? 'aria-current="step"' : ""}>
        <div class="program-command-summary"><span>${step.index + 1}</span><strong>${esc(step.code)}</strong></div>
        <button type="button" class="program-replace" data-lesson-action="select" data-value="${step.commandId}" aria-label="替换第 ${step.index + 1} 条 ${esc(step.code)}" ${running ? "disabled" : ""}>替换</button>
        <button type="button" class="program-remove" data-lesson-action="remove" data-value="${step.commandId}" aria-label="移除第 ${step.index + 1} 条 ${esc(step.code)}" ${running ? "disabled" : ""}>×</button>
      </li>`;
    }).join("");

    const statusText = `分段进度：取货 ${Math.min(live.collectedCount, live.required)}/${live.required} · 店门 ${live.gateOpen ? "已开" : "待开"} · 商铺 ${live.uploaded ? "已开张" : "待上架"} · Nova 朝${mod.DIR_LABELS[live.pose.dir] || "北"}`;
    const liveFlow = event?.message ? `<p class="parameter-live-flow" role="status">${esc(event.message)}</p>` : "";
    const feedbackNotice = notice ? `<p class="early-feedback" role="status">${esc(notice)}</p>` : "";

    return {
      palette,
      list,
      definition: "",
      hideFunctionTab: true,
      count: d.commands.length,
      replacing: d.selected !== null && d.selected !== undefined,
      undo: Boolean((Array.isArray(d.undo) ? d.undo.length : d.undo) || d.commands.length),
      feedback: `<span class="parameter-state">${esc(statusText)}</span>${liveFlow}${feedbackNotice}`
    };
  }

  function render(m, p, context = {}) {
    ensureBrowserSetup();
    const mod = L();
    const d = mod.draft(p);
    const desc = mod.describeProgram(m, d, true);
    const live = resolveLiveState(m, context);
    const running = Boolean(context?.running);
    const storage = context?.storage || "";
    const event = context?.playback?.event || null;
    const latest = context?.latest || (p?.attempts || []).slice(-1)[0] || null;
    const gate = root.CodeQuestEvidence
      ? root.CodeQuestEvidence.stateGate(p, mod.revision)
      : {
          guided: Boolean(p?.guidedComplete || p?.guidedEvidence),
          transfer: Object.keys(p?.transferEvidence || {}).length > 0,
          mastered: Boolean(p?.mastered)
        };
    const phase = m?.early?.independent || p?.phase === "challenge" ? "challenge" : "guided";
    const isChallenge = phase === "challenge";
    const variant = isChallenge ? ((((Number(p?.variant) || 0) % 3) + 3) % 3) : 0;
    const transferDone = Object.keys(p?.transferEvidence || {}).length;
    const feedbackMsg = mod.feedback(m, p, latest);
    const detectedOrder = latest?.segmentEvidence?.collectionOrder || "";
    const orderTag = detectedOrder === "bridge-first"
      ? "先跨桥后爬台"
      : (detectedOrder === "stairs-first" ? "先爬台后跨桥" : "双路线均支持");

    const phaseLabels = Array.isArray(m?.early?.phaseLabels) && m.early.phaseLabels.length >= 2
      ? m.early.phaseLabels
      : ["双路备货开张", "分段迁移挑战"];
    const phaseBanner = isChallenge
      ? `分段迁移图 ${variant + 1} / 3 · Nova 初始朝${mod.DIR_LABELS[m?.startDir] || "东"}`
      : `引导示范 · Nova 初始朝${mod.DIR_LABELS[m?.startDir] || "北"}`;

    const svgMap = map(m, context?.state || null, context?.playback || null);
    const stageBar = renderStageBar(live);

    const legendItems = [
      { color: ZONE_FILLS.farm.ground, text: "绿地农庄" },
      { color: ZONE_FILLS.workshop.ground, text: "面包高台" },
      { color: ZONE_FILLS.plaza.ground, text: "暖沙集市" },
      { color: ZONE_FILLS.fort.ground, text: "青蓝哨角" }
    ].map((item) => `<span class="town06-zone-pill"><span class="town06-zone-dot" style="background:${item.color}"></span>${esc(item.text)}</span>`).join("");

    const resultTone = !latest ? "is-idle" : (latest.success ? "is-pass" : "is-fail");
    const hints = Array.isArray(m?.early?.hints) ? m.early.hints : [];
    const hintLevel = Math.min(hints.length, Math.max(0, Number(p?.hintLevel) || 0));

    return `<div class="early-panel-wrap town-v23-lesson-06">
      <div class="early-heading">
        <span class="early-badge">${gate.mastered ? "已掌握" : "第 6 课 · 任务分段"}</span>
        <strong>${esc(m?.townLessonMeta?.title || m?.title || "第 6 课：盛大集市开张")}</strong>
      </div>
      <nav class="early-phases" aria-label="本课任务阶段">
        ${[["guided", phaseLabels[0], gate.guided], ["challenge", phaseLabels[1], gate.transfer]].map(([phaseKey, label, done], index) => `
          <button type="button" data-early-action="${phaseKey}" aria-pressed="${phase === phaseKey}" ${running || (phaseKey === "challenge" && !gate.guided) ? "disabled" : ""}>
            <span>${index + 1}</span>${esc(label)}${done ? " ✓" : ""}
          </button>
        `).join("")}
        <span class="early-phase-meta">${esc(phaseBanner)}</span>
      </nav>
      <div class="early-goal">${esc(m?.early?.goal || "目标：跨越木桥到农庄、沿台阶上高台面包房收齐 2 份备货（顺序任选），再踩 SW1 打开店门 G1，进入集市主摊 R 运行上架命令点亮商铺！")}</div>
      <div class="foundation-rule"><strong>能力门规则：</strong>先跨桥或先爬台都会判定通过；未开 SW1 撞门 G1、少于 2 份就上架、或无台阶直翻高差悬崖均会被拦截。</div>
      ${stageBar}
      <div class="town06-map-card">
        ${svgMap}
        <div class="town06-map-legend">${legendItems}</div>
      </div>
      <div class="early-result ${resultTone}">${esc(feedbackMsg)}</div>
      <div class="early-review">
        <span>已排卡片：${d.commands.length} / ${Number(m?.limit || mod.DEFAULT_LIMIT)}</span>
        <span> · 采货路线：${esc(orderTag)}</span>
        <span> · 引导：${gate.guided ? "已通过" : "待通过"}</span>
        <span> · 独立迁移：${transferDone ? `已通过 ${transferDone} 图` : "待独立通过"}</span>
      </div>
      <div class="early-mastery ${gate.mastered ? "is-mastered" : ""}">
        ${gate.mastered
          ? "掌握状态：已掌握（完成引导与独立等价版本迁移）"
          : (p?.assisted
            ? "掌握状态：本轮曾使用参考提示，需在独立等价版本中自主通过后才可标记掌握。"
            : "掌握状态：完成引导任务与至少 1 张独立迁移变体即可掌握本课。")}
      </div>
      <div class="parameter-support">
        ${phase === "guided" && gate.guided
          ? `<button type="button" class="early-primary" data-early-action="challenge" ${running ? "disabled" : ""}>下一步：${esc(phaseLabels[1])} →</button>`
          : phase === "challenge"
            ? `<div class="early-options"><button type="button" data-early-action="next" ${running ? "disabled" : ""}>${gate.mastered ? "再练一张（可选）" : "换一个等价版本"}</button></div>`
            : ""}
        <strong>集市分段提示（双线备货不限顺序）：</strong>
        <ul class="town06-support-list">
          <li>路线参考：${esc(formatOrderLabel("bridgeFirst"))}，或 ${esc(formatOrderLabel("stairsFirst"))}。</li>
          <li>高台边界有落差，务必通过“阶”上下高台；过溪走暖木“桥”。</li>
          <li>南翼走廊务必先站上红绿开关“钮（SW1）”触发开门，再进“门（G1）”站上“货台（R）”上架。</li>
        </ul>
        <details class="early-help-details">
          <summary>需要帮助？</summary>
          <p>农庄与面包房顺序可互换；进店前必须踩 SW1 开门，最后站上主摊 R 上架。</p>
          ${hints.length ? `<button type="button" data-early-action="hint" ${running || hintLevel >= hints.length ? "disabled" : ""}>提示 ${Math.min(hints.length, hintLevel + 1)}</button>` : ""}
          ${hintLevel > 0 ? `<p>${esc(hints[hintLevel - 1])}</p>` : ""}
          ${p?.assisted ? "<p>已使用强提示，本图仅计已完成；请换图独立完成以达到已掌握。</p>" : ""}
        </details>
        <details class="parameter-code">
          <summary>查看 Python</summary>
          <pre>${(desc.source || "# 还没有指令").split("\n").map((lineText, idx) => `<span class="${event?.line === idx + 1 ? "is-active" : ""}">${esc(lineText) || " "}</span>`).join("")}</pre>
        </details>
        <small class="early-storage">${esc(storage || "自动保存")}</small>
      </div>
    </div>`;
  }

  root.CodeQuestTownV23Lesson06UI = {
    render,
    builder,
    map
  };
})(typeof globalThis !== "undefined" ? globalThis : window);
