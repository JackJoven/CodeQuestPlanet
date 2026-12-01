// 归属工单：14（家园岛：只读掌握证据，展示 6 街区 × 8 课成果与 6 座阶段地标）
(function (root) {
  "use strict";

  const DISTRICTS = [
    {
      id: "stage-1",
      number: 1,
      title: "小镇开荒",
      range: [1, 8],
      accent: "#5cd3ff",
      landmark: {
        id: "landmark-1",
        stageId: "stage-1",
        districtIndex: 0,
        unlockBy: 8,
        title: "小镇风车地标",
        outcome: "迎风转动的小镇风车塔",
        kind: "windmill",
        icon: "🌀",
        propOptions: { spinOnComplete: true, plots: [{ state: "seeded" }] }
      }
    },
    {
      id: "stage-2",
      number: 2,
      title: "工坊与农场",
      range: [9, 16],
      accent: "#ffb84a",
      landmark: {
        id: "landmark-2",
        stageId: "stage-2",
        districtIndex: 1,
        unlockBy: 16,
        title: "农场烘焙坊地标",
        outcome: "炉火温暖的工坊烘焙坊",
        kind: "bakery",
        icon: "🥐",
        propOptions: {}
      }
    },
    {
      id: "stage-3",
      number: 3,
      title: "集市经济",
      range: [17, 24],
      accent: "#bd8cff",
      landmark: {
        id: "landmark-3",
        stageId: "stage-3",
        districtIndex: 2,
        unlockBy: 24,
        title: "集市总店地标",
        outcome: "货架满满的镇心总店",
        kind: "shop-live",
        icon: "🏪",
        propOptions: { stocked: true, shop: { id: "LM-3", prices: { bread: 2, seed: 1 }, stock: { bread: 5 } } }
      }
    },
    {
      id: "stage-4",
      number: 4,
      title: "规划与协作",
      range: [25, 32],
      accent: "#62e5b3",
      landmark: {
        id: "landmark-4",
        stageId: "stage-4",
        districtIndex: 3,
        unlockBy: 32,
        title: "丰收港湾渡口地标",
        outcome: "准时停靠的白帆渡口",
        kind: "ferry",
        icon: "⛵",
        propOptions: { docked: true }
      }
    },
    {
      id: "stage-5",
      number: 5,
      title: "仓库与图书馆",
      range: [33, 40],
      accent: "#ff78c8",
      landmark: {
        id: "landmark-5",
        stageId: "stage-5",
        districtIndex: 4,
        unlockBy: 40,
        title: "星镇图书馆地标",
        outcome: "金标闪烁的典藏书阁",
        kind: "bookshelf",
        icon: "📚",
        propOptions: { mid: true }
      }
    },
    {
      id: "stage-6",
      number: 6,
      title: "守护与远征",
      range: [41, 48],
      accent: "#ffe16a",
      landmark: {
        id: "landmark-6",
        stageId: "stage-6",
        districtIndex: 5,
        unlockBy: 48,
        title: "镇心城堡地标",
        outcome: "守护全镇的石头城堡",
        kind: "castle",
        icon: "🏰",
        propOptions: {}
      }
    }
  ];

  const RAW_CATALOG = [
    // Stage 1 (1–8)
    { no: 1, mission: "搬木材建小屋", outcome: "木材工地落成的小屋", kind: "delivery-house", icon: "🏡", propOptions: { collectedCount: 3, requiredWood: 3, arrived: true } },
    { no: 2, mission: "绕过树林送种子", outcome: "路旁青翠的松树林", kind: "pines", icon: "🌲", propOptions: {} },
    { no: 3, mission: "去集市选近路", outcome: "热气腾腾的集市摊位", kind: "stall", icon: "🧺", propOptions: {} },
    { no: 4, mission: "修风车", outcome: "修好后转动的山坡风车", kind: "windmill", icon: "🌬️", propOptions: { spinOnComplete: true, plots: [{ state: "seeded" }] } },
    { no: 5, mission: "炮塔初体验", outcome: "精准瞄准的防御炮塔", kind: "cannon-live", icon: "🎯", propOptions: { cannon: { id: "C5", at: { x: 0, y: 0 }, facing: "E", ammo: 3 } } },
    { no: 6, mission: "集市开张", outcome: "开门上架的小镇铺位", kind: "shop-live", icon: "🛍️", propOptions: { stocked: true } },
    { no: 7, mission: "挖水渠", outcome: "清水流动的石砌水渠", kind: "canal", icon: "💧", propOptions: { flowing: true, flowDir: "E" } },
    { no: 8, mission: "小镇开业日", outcome: "张灯结彩的城镇大门", kind: "balloon", icon: "🎈", propOptions: { isGate: true, gate: { at: { x: 0, y: 0 }, hp: 2, maxHp: 2 } } },

    // Stage 2 (9–16)
    { no: 9, mission: "盖 3 座一样的小屋", outcome: "按蓝图落成的橙顶小屋", kind: "house", icon: "🏠", propOptions: {} },
    { no: 10, mission: "函数调用约定盖房", outcome: "整齐朝东的蓝顶小屋", kind: "house-blue", icon: "🏘️", propOptions: {} },
    { no: 11, mission: "一排田逐块播种", outcome: "吐出嫩芽的小麦农田", kind: "crop-plot", icon: "🌱", propOptions: { state: "seeded" } },
    { no: 12, mission: "播种后统一装车", outcome: "满载种子的补给木箱台", kind: "collectible", icon: "🌾", propOptions: { collectibleKind: "seed", collected: false } },
    { no: 13, mission: "熟麦收割", outcome: "金黄饱满的成熟麦田", kind: "crop-plot", icon: "🌻", propOptions: { state: "ripe", ripe: true } },
    { no: 14, mission: "布尔守城炮塔", outcome: "双条件守卫的连发炮塔", kind: "cannon-live", icon: "🛡️", propOptions: { cannon: { id: "C14", at: { x: 0, y: 0 }, facing: "E", ammo: 4 } } },
    { no: 15, mission: "while 打水蓄水", outcome: "蓄满清水的石砌水井", kind: "well", icon: "🪣", propOptions: { capacity: 5, level: 5 } },
    { no: 16, mission: "自动化农场", outcome: "配套完工的农场谷仓", kind: "construction-site", icon: "🏚️", propOptions: { parts: ["wall", "roof", "door"], theme: "cottage" } },

    // Stage 3 (17–24)
    { no: 17, mission: "卖面包记账", outcome: "飘出麦香的面包烘焙坊", kind: "bakery", icon: "🥖", propOptions: {} },
    { no: 18, mission: "一本账共享预算", outcome: "炉火通明的蓝顶铁匠铺", kind: "blacksmith", icon: "⚒️", propOptions: {} },
    { no: 19, mission: "炮塔参数 shoot(power)", outcome: "按力度校准的实弹炮台", kind: "cannon-live", icon: "💥", propOptions: { cannon: { id: "C19", at: { x: 0, y: 0 }, facing: "E", ammo: 5 } } },
    { no: 20, mission: "瞭望塔选路", outcome: "架设望远镜的木石瞭望塔", kind: "watch-tower", icon: "🗼", propOptions: {} },
    { no: 21, mission: "邮局按单送信", outcome: "升起红旗的镇东邮箱", kind: "mailbox", icon: "📮", propOptions: { delivered: true } },
    { no: 22, mission: "新住户追加送达", outcome: "火漆封口的快信补给台", kind: "collectible", icon: "✉️", propOptions: { collectibleKind: "letter", collected: false } },
    { no: 23, mission: "地址簿查坐标送货", outcome: "门前开花的配送小屋", kind: "delivery-house", icon: "🗺️", propOptions: { collectedCount: 3, requiredWood: 3, arrived: true, roofColor: "blue" } },
    { no: 24, mission: "集市调度日", outcome: "满柜鲜果与面包的货摊", kind: "stall", icon: "🏪", propOptions: {} },

    // Stage 4 (25–32)
    { no: 25, mission: "二维田地规划图", outcome: "按表开花的规划花田", kind: "farm-plot", icon: "🌼", propOptions: { collectedCount: 3, unlockAt: 1 } },
    { no: 26, mission: "按施工单造木板桥", outcome: "连通新岛的橡木板桥", kind: "plank-bridge", icon: "🌉", propOptions: {} },
    { no: 27, mission: "村民分工协作", outcome: "麦捆成堆的丰收麦田", kind: "crop-plot", icon: "🚜", propOptions: { state: "harvested" } },
    { no: 28, mission: "两辆运货车独立状态", outcome: "分装稳妥的货物木箱堆", kind: "crates", icon: "📦", propOptions: {} },
    { no: 29, mission: "面包生产链交接", outcome: "刚出炉的手工面包篮", kind: "collectible", icon: "🍞", propOptions: { collectibleKind: "bread", collected: false } },
    { no: 30, mission: "渡口按时刻表乘船", outcome: "准点停靠的条纹帆渡船", kind: "ferry", icon: "⛴️", propOptions: { docked: true } },
    { no: 31, mission: "自制守城关卡测试", outcome: "校验达标的练兵标靶", kind: "target", icon: "🏹", propOptions: {} },
    { no: 32, mission: "丰收节总联动", outcome: "活水绕村的灌溉石渠", kind: "canal", icon: "🌊", propOptions: { flowing: true, flowDir: "S" } },

    // Stage 5 (33–40)
    { no: 33, mission: "仓库线性搜索找苹果", outcome: "带计价条的编号货箱", kind: "warehouse-crate", icon: "🍎", propOptions: { value: 3, active: true } },
    { no: 34, mission: "筛选未坏的最便宜苹果", outcome: "标星优品货箱", kind: "warehouse-crate", icon: "⭐", propOptions: { value: 2, matched: true } },
    { no: 35, mission: "货架稳定排序", outcome: "码放整齐的仓储木箱垛", kind: "crates", icon: "🔢", propOptions: {} },
    { no: 36, mission: "图书馆二分找书", outcome: "亮起金标的有序书架", kind: "bookshelf", icon: "📖", propOptions: { mid: true } },
    { no: 37, mission: "小镇道路图邻居", outcome: "路口引水的石砌水井", kind: "well", icon: "🧭", propOptions: { capacity: 4, level: 4 } },
    { no: 38, mission: "访问标记不重走", outcome: "插旗回执的小镇邮筒", kind: "mailbox", icon: "🚩", propOptions: { delivered: true } },
    { no: 39, mission: "DFS 探索花园迷宫", outcome: "花团锦簇的绿篱迷宫墙", kind: "hedge-maze", icon: "🌿", propOptions: {} },
    { no: 40, mission: "自动送货寻路器", outcome: "守望全路的路口瞭望塔", kind: "watch-tower", icon: "🛰️", propOptions: {} },

    // Stage 6 (41–48)
    { no: 41, mission: "BFS 消防站最短赶赴", outcome: "警灯闪烁的红白消防站", kind: "fire-station", icon: "🚒", propOptions: { smoking: false } },
    { no: 42, mission: "路径还原救火车", outcome: "随时出勤的红砖工坊屋", kind: "construction-site", icon: "🧱", propOptions: { parts: ["wall", "roof", "door"], theme: "bakery" } },
    { no: 43, mission: "带权最短路省力运货", outcome: "跨溪越岭的运货木板桥", kind: "plank-bridge", icon: "🛤️", propOptions: {} },
    { no: 44, mission: "断河不可达报告", outcome: "岸边泊船的接驳渡口", kind: "ferry", icon: "⚓", propOptions: { docked: true } },
    { no: 45, mission: "冰淇淋车贪心最近顾客", outcome: "彩条可爱的冰淇淋车", kind: "ice-cream-truck", icon: "🍦", propOptions: {} },
    { no: 46, mission: "找出贪心反例路线", outcome: "沿街等候的蓝顶小屋", kind: "house-blue", icon: "🏠", propOptions: {} },
    { no: 47, mission: "城堡塔楼记忆化爬梯", outcome: "石砌高耸的城堡塔楼", kind: "castle", icon: "🏰", propOptions: {} },
    { no: 48, mission: "小镇总调度路线规划器", outcome: "调度通达的中心集市店", kind: "shop-live", icon: "🏅", propOptions: { stocked: true, shop: { id: "S48", prices: { bread: 2, seed: 1 }, stock: { bread: 5 } } } }
  ];

  const CATALOG = Object.freeze(RAW_CATALOG.map((item) => {
    const districtIndex = Math.floor((item.no - 1) / 8);
    const plotIndex = (item.no - 1) % 8;
    const district = DISTRICTS[districtIndex];
    return Object.freeze({
      no: item.no,
      lessonId: `course-${String(item.no).padStart(2, "0")}`,
      stageId: district.id,
      districtIndex,
      plotIndex,
      mission: item.mission,
      outcome: item.outcome,
      kind: item.kind || "house",
      fallbackKind: "house",
      icon: item.icon || "🏠",
      propOptions: Object.freeze({ ...(item.propOptions || {}) })
    });
  }));

  const LANDMARKS = Object.freeze(DISTRICTS.map((d) => Object.freeze({ ...d.landmark })));

  function escapeHtml(value) {
    return String(value ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function lookupProfile(profiles, lessonId, no) {
    if (!profiles) return null;
    const strNo = String(no);
    if (profiles instanceof Map) {
      return profiles.get(lessonId) || profiles.get(no) || profiles.get(strNo) || null;
    }
    if (Array.isArray(profiles)) {
      return profiles.find((item) => item && (item.lessonId === lessonId || item.id === lessonId || Number(item.lessonNo) === no))
        || profiles[no - 1]
        || null;
    }
    if (typeof profiles === "object") {
      return profiles[lessonId] || profiles[no] || profiles[strNo] || null;
    }
    return null;
  }

  function resolveLessonStatus(entry, rawProfile) {
    if (!rawProfile || typeof rawProfile !== "object") {
      return { status: "locked", hint: "", statusText: "未掌握", mastered: false, completed: false, guidedComplete: false };
    }

    const adapter = root.CodeQuestStructuredLessons?.get?.(entry.no) || null;
    const expectedRev = typeof adapter?.revision === "string" && adapter.revision.trim()
      ? adapter.revision.trim()
      : null;
    const profileRev = typeof rawProfile.contentRevision === "string" && rawProfile.contentRevision.trim()
      ? rawProfile.contentRevision.trim()
      : null;

    let gate = null;
    if (expectedRev && root.CodeQuestEvidence?.stateGate) {
      try {
        gate = root.CodeQuestEvidence.stateGate(rawProfile, expectedRev);
      } catch (_) {
        gate = null;
      }
    }

    let mastered = false;
    if (expectedRev) {
      if (profileRev === expectedRev) {
        mastered = Boolean(gate?.mastered === true || rawProfile.mastered === true);
      }
    } else {
      mastered = Boolean(
        rawProfile.mastered === true
        && !rawProfile.legacyEvidence
        && rawProfile.contentRevision !== null
      );
    }

    const revisionConflict = Boolean(expectedRev && profileRev && profileRev !== expectedRev);
    const unmigratedLegacy = Boolean(expectedRev && !profileRev && rawProfile.legacyEvidence);
    const completed = !revisionConflict && !unmigratedLegacy && Boolean(rawProfile.completed === true);
    const guidedComplete = !revisionConflict && !unmigratedLegacy && Boolean(
      rawProfile.guidedComplete === true || gate?.guided === true
    );

    if (mastered) {
      return { status: "built", hint: "", statusText: "已掌握", mastered: true, completed: true, guidedComplete: true };
    }
    if (completed || guidedComplete) {
      return {
        status: "scaffolding",
        hint: "还差独立完成一次",
        statusText: "还差独立完成一次",
        mastered: false,
        completed,
        guidedComplete
      };
    }
    return { status: "locked", hint: "", statusText: "未掌握", mastered: false, completed: false, guidedComplete: false };
  }

  function layout(profileMapOrArray) {
    const plots = CATALOG.map((entry) => {
      const profile = lookupProfile(profileMapOrArray, entry.lessonId, entry.no);
      const state = resolveLessonStatus(entry, profile);
      const readout = `第 ${entry.no} 课 · ${entry.mission} · ${state.statusText}`;
      return {
        ...entry,
        propOptions: { ...entry.propOptions },
        status: state.status,
        built: state.status === "built",
        scaffolding: state.status === "scaffolding",
        locked: state.status === "locked",
        hint: state.hint,
        statusText: state.statusText,
        readout
      };
    });

    const plotByNo = new Map(plots.map((p) => [p.no, p]));
    const districts = DISTRICTS.map((district, districtIndex) => {
      const districtPlots = plots.filter((p) => p.districtIndex === districtIndex);
      const capstonePlot = plotByNo.get(district.landmark.unlockBy);
      const landmarkBuilt = Boolean(capstonePlot?.built);
      const landmarkStatus = landmarkBuilt ? "built" : "locked";
      const landmarkStatusText = landmarkBuilt
        ? "已掌握"
        : `未掌握（需独立掌握第 ${district.landmark.unlockBy} 课）`;
      const landmark = {
        ...district.landmark,
        propOptions: { ...district.landmark.propOptions },
        status: landmarkStatus,
        built: landmarkBuilt,
        locked: !landmarkBuilt,
        statusText: landmarkBuilt ? "已掌握" : "未掌握",
        readout: `阶段 ${district.number} 地标 · ${district.landmark.title} · ${landmarkStatusText}`
      };

      return {
        id: district.id,
        number: district.number,
        title: district.title,
        range: district.range.slice(),
        accent: district.accent,
        plots: districtPlots,
        landmark,
        builtCount: districtPlots.filter((p) => p.built).length,
        scaffoldingCount: districtPlots.filter((p) => p.scaffolding).length
      };
    });

    const landmarks = districts.map((d) => d.landmark);
    const builtCount = plots.filter((p) => p.built).length;
    const scaffoldingCount = plots.filter((p) => p.scaffolding).length;
    const landmarkCount = landmarks.filter((lm) => lm.built).length;

    return {
      districts,
      plots,
      landmarks,
      summary: {
        builtCount,
        scaffoldingCount,
        lockedCount: plots.length - builtCount - scaffoldingCount,
        landmarkCount,
        totalPlots: plots.length,
        totalLandmarks: landmarks.length
      }
    };
  }

  function renderGridHtml(layoutData) {
    const model = layoutData || layout(null);
    return `
      <div class="home-island-grid" role="region" aria-label="6 个街区 × 8 课家园岛总览">
        ${model.districts.map((district) => {
          const lm = district.landmark;
          return `
            <div class="home-island-district" data-district="${escapeHtml(district.id)}" style="--district-accent: ${escapeHtml(district.accent)}">
              <div class="home-island-district-head">
                <div class="home-island-district-title">
                  <span class="home-island-district-badge">街区 ${String(district.number).padStart(2, "0")}</span>
                  <strong>${escapeHtml(district.title)}</strong>
                  <small>第 ${district.range[0]}–${district.range[1]} 课 · ${district.builtCount} / 8</small>
                </div>
                <button
                  type="button"
                  class="home-island-landmark is-${escapeHtml(lm.status)}"
                  data-landmark-id="${escapeHtml(lm.id)}"
                  data-home-island-lesson="course-${String(lm.unlockBy).padStart(2, "0")}"
                  data-status="${escapeHtml(lm.status)}"
                  data-readout="${escapeHtml(lm.readout)}"
                  data-outcome="${escapeHtml(lm.outcome)}"
                  aria-label="${escapeHtml(lm.readout)}"
                  title="${escapeHtml(lm.readout)}"
                >
                  <span class="home-island-landmark-icon" aria-hidden="true">${lm.built ? escapeHtml(lm.icon) : "🔒"}</span>
                  <span class="home-island-landmark-name">${escapeHtml(lm.title)}</span>
                </button>
              </div>
              <div class="home-island-plots" role="list" aria-label="${escapeHtml(district.title)} 8 块课程地块">
                ${district.plots.map((plot) => {
                  const glyph = plot.built ? plot.icon : (plot.scaffolding ? "🏗️" : "🔒");
                  const stateShort = plot.built ? "已建" : (plot.scaffolding ? "差1次" : "未锁");
                  return `
                    <button
                      type="button"
                      role="listitem"
                      class="home-island-plot is-${escapeHtml(plot.status)}"
                      data-plot-no="${plot.no}"
                      data-home-island-lesson="${escapeHtml(plot.lessonId)}"
                      data-status="${escapeHtml(plot.status)}"
                      data-kind="${escapeHtml(plot.kind)}"
                      data-readout="${escapeHtml(plot.readout)}"
                      data-outcome="${escapeHtml(plot.outcome)}"
                      aria-label="${escapeHtml(plot.readout)}"
                      title="${escapeHtml(plot.readout)}"
                    >
                      <span class="home-island-plot-no">${plot.no}</span>
                      <span class="home-island-plot-icon" aria-hidden="true">${escapeHtml(glyph)}</span>
                      <span class="home-island-plot-label">${escapeHtml(stateShort)}</span>
                    </button>
                  `;
                }).join("")}
              </div>
            </div>
          `;
        }).join("")}
      </div>
    `;
  }

  function renderMarkup(layoutData) {
    const model = layoutData || layout(null);
    const { summary } = model;
    return `
      <section class="home-island-section" id="homeIslandSection" aria-labelledby="homeIslandTitle">
        <div class="home-island-header">
          <div>
            <p class="home-island-kicker">MY TOWN · 我的小镇</p>
            <h2 id="homeIslandTitle">家园岛</h2>
            <p class="home-island-subtitle">每门课独立掌握后，对应成果会永久留在小镇街区；只读当前版本学习证据。</p>
          </div>
          <div class="home-island-stats" aria-label="家园岛建设概况">
            <span class="home-island-stat"><strong>${summary.builtCount} / ${summary.totalPlots}</strong> 已建成果</span>
            <span class="home-island-stat"><strong>${summary.scaffoldingCount}</strong> 施工中</span>
            <span class="home-island-stat"><strong>${summary.landmarkCount} / ${summary.totalLandmarks}</strong> 阶段地标</span>
          </div>
        </div>

        <div class="home-island-readout" id="homeIslandReadout" data-status="idle" aria-live="polite">
          <span class="home-island-readout-dot" aria-hidden="true"></span>
          <strong id="homeIslandReadoutText">悬停或聚焦任意地块，查看第 N 课委托与掌握状态</strong>
          <small id="homeIslandReadoutSub"></small>
        </div>

        <div class="home-island-viewport" id="homeIslandViewport">
          <canvas class="home-island-canvas" id="homeIslandCanvas" width="760" height="440" aria-label="家园岛 3D 小镇展示"></canvas>
        </div>

        ${renderGridHtml(model)}
      </section>
    `;
  }

  let activeSession = null;

  function disposeNodeResources(node, extraDisposables) {
    const geometries = new Set(extraDisposables?.geometries || []);
    const materials = new Set(extraDisposables?.materials || []);
    const textures = new Set();

    const visit = (obj) => {
      if (!obj) return;
      if (obj.geometry) geometries.add(obj.geometry);
      if (obj.material) {
        const list = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (const m of list) {
          if (!m) continue;
          materials.add(m);
          if (m.map) textures.add(m.map);
        }
      }
      if (Array.isArray(obj.children)) {
        for (const child of obj.children) visit(child);
      }
    };

    if (node) visit(node);

    for (const tex of textures) {
      if (typeof tex?.dispose === "function") tex.dispose();
    }
    for (const mat of materials) {
      if (typeof mat?.dispose === "function") mat.dispose();
    }
    for (const geo of geometries) {
      if (typeof geo?.dispose === "function") geo.dispose();
    }
  }

  function unmount() {
    if (!activeSession) return;
    const session = activeSession;
    activeSession = null;

    if (session.rafId !== null && typeof root.cancelAnimationFrame === "function") {
      root.cancelAnimationFrame(session.rafId);
    }
    for (const clean of session.cleanups) {
      try {
        clean();
      } catch (_) {}
    }
    if (session.scene) {
      disposeNodeResources(session.scene, session.ownedDisposables);
    }
    if (session.renderer) {
      try {
        if (typeof session.renderer.dispose === "function") session.renderer.dispose();
        if (typeof session.renderer.forceContextLoss === "function") session.renderer.forceContextLoss();
      } catch (_) {}
    }
  }

  function prefersReducedMotion() {
    try {
      return Boolean(root.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches);
    } catch (_) {
      return false;
    }
  }

  function isNarrowViewport(container, options = {}) {
    if (typeof options.viewportWidth === "number") {
      return options.viewportWidth <= 640;
    }
    try {
      if (root.matchMedia?.("(max-width: 640px)")?.matches) return true;
    } catch (_) {}
    const width = Number(root.innerWidth || container?.clientWidth || 0);
    return width > 0 && width <= 640;
  }

  function mount(container, profileMapOrArray, options = {}) {
    unmount();
    if (!container) return null;

    const model = layout(profileMapOrArray);
    container.innerHTML = renderMarkup(model);

    const section = container.querySelector?.("#homeIslandSection") || container;
    const readout = container.querySelector?.("#homeIslandReadout") || null;
    const readoutText = container.querySelector?.("#homeIslandReadoutText") || null;
    const readoutSub = container.querySelector?.("#homeIslandReadoutSub") || null;
    const viewport = container.querySelector?.("#homeIslandViewport") || null;
    const canvas = container.querySelector?.("#homeIslandCanvas") || null;

    const cleanups = [];
    const session = {
      model,
      renderer: null,
      scene: null,
      ownedDisposables: null,
      rafId: null,
      cleanups
    };
    activeSession = session;

    let islandGroup = null;
    let renderer = null;
    let scene = null;
    let camera = null;

    const updateReadout = (info) => {
      if (!info) return;
      if (readout?.dataset) readout.dataset.status = info.status || "idle";
      if (readoutText) readoutText.textContent = info.readout || "";
      if (readoutSub) {
        readoutSub.textContent = info.status === "built"
          ? `已建成成果：${info.outcome || ""}`
          : info.status === "scaffolding"
            ? "提示：已完成探索，还差独立完成一次"
            : "完成并独立通过本课后即可在小镇落成";
      }
      if (islandGroup?.userData?.highlightRing) {
        const ring = islandGroup.userData.highlightRing;
        let targetNode = null;
        if (info.plotNo && islandGroup.userData.plotNodes) {
          targetNode = islandGroup.userData.plotNodes.get(Number(info.plotNo)) || null;
        } else if (info.landmarkId && islandGroup.userData.landmarkNodes) {
          targetNode = islandGroup.userData.landmarkNodes.get(info.landmarkId) || null;
        }
        if (targetNode && targetNode.parent) {
          ring.position.set(
            (targetNode.parent.position?.x || 0) + (targetNode.position?.x || 0),
            (targetNode.parent.position?.y || 0) + (targetNode.position?.y || 0) + 0.045,
            (targetNode.parent.position?.z || 0) + (targetNode.position?.z || 0)
          );
          ring.scale.setScalar(info.landmarkId ? 1.45 : 1);
          ring.visible = true;
        } else {
          ring.visible = false;
        }
      }
      if (renderer && scene && camera && session.rafId === null) {
        try {
          renderer.render(scene, camera);
        } catch (_) {}
      }
    };

    const onElementActivate = (el) => {
      if (!el?.dataset) return;
      updateReadout({
        plotNo: el.dataset.plotNo ? Number(el.dataset.plotNo) : null,
        landmarkId: el.dataset.landmarkId || null,
        status: el.dataset.status || "locked",
        readout: el.dataset.readout || "",
        outcome: el.dataset.outcome || ""
      });
    };

    const onPointerOver = (event) => {
      const target = event?.target?.closest?.("[data-plot-no], [data-landmark-id]");
      if (target) onElementActivate(target);
    };
    const onFocusIn = (event) => {
      const target = event?.target?.closest?.("[data-plot-no], [data-landmark-id]");
      if (target) onElementActivate(target);
    };
    const onClick = (event) => {
      const target = event?.target?.closest?.("[data-home-island-lesson]");
      if (!target) return;
      const lessonId = target.dataset?.homeIslandLesson;
      if (lessonId && typeof options.onSelectLesson === "function") {
        options.onSelectLesson(lessonId);
      }
    };

    if (typeof section?.addEventListener === "function") {
      section.addEventListener("mouseover", onPointerOver);
      section.addEventListener("focusin", onFocusIn);
      section.addEventListener("click", onClick);
      cleanups.push(() => {
        section.removeEventListener("mouseover", onPointerOver);
        section.removeEventListener("focusin", onFocusIn);
        section.removeEventListener("click", onClick);
      });
    }

    const THREE = options.THREE ?? root.THREE;
    const reduced = options.reducedMotion !== undefined
      ? Boolean(options.reducedMotion)
      : prefersReducedMotion();
    const narrow = isNarrowViewport(container, options);

    if (narrow || !canvas || !THREE?.WebGLRenderer || !root.CodeQuestWorldProps?.build) {
      section?.classList?.add("is-fallback");
      return { layout: model, mode: "fallback", reducedMotion: reduced };
    }

    try {
      renderer = new THREE.WebGLRenderer({
        canvas,
        antialias: true,
        alpha: true,
        powerPreference: "high-performance"
      });
    } catch (_) {
      section?.classList?.add("is-fallback");
      return { layout: model, mode: "fallback", reducedMotion: reduced };
    }

    try {
      const pixelRatio = Math.min(Number(root.devicePixelRatio || 1), 2);
      renderer.setPixelRatio?.(pixelRatio);
      if (renderer.shadowMap) {
        renderer.shadowMap.enabled = true;
        if (THREE.PCFSoftShadowMap !== undefined) renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      }
      if (THREE.SRGBColorSpace !== undefined) renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.setClearColor?.(0xe8f5ff, 0);

      scene = new THREE.Scene();
      camera = typeof THREE.PerspectiveCamera === "function"
        ? new THREE.PerspectiveCamera(32, 760 / 440, 0.1, 60)
        : { position: { set() {} }, lookAt() {}, aspect: 1.72, updateProjectionMatrix() {} };

      const hemi = typeof THREE.HemisphereLight === "function"
        ? new THREE.HemisphereLight(0xf2f8ff, 0x8fa8cc, 1.35)
        : null;
      if (hemi) scene.add(hemi);

      if (typeof THREE.DirectionalLight === "function") {
        const sun = new THREE.DirectionalLight(0xfff3de, 2.2);
        sun.position?.set(6, 11, 5);
        sun.castShadow = true;
        scene.add(sun);

        const fill = new THREE.DirectionalLight(0xc8e4ff, 0.9);
        fill.position?.set(-6, 6, -4);
        scene.add(fill);
      }

      islandGroup = root.CodeQuestWorldProps.build(
        "home-island",
        { THREE, reducedMotion: reduced },
        { layout: model },
        { layout: model, reducedMotion: reduced }
      );
      if (!islandGroup) {
        throw new Error("home-island prop returned null");
      }

      scene.add(islandGroup);
      session.renderer = renderer;
      session.scene = scene;
      session.ownedDisposables = islandGroup.userData?.ownedDisposables || null;

      const resize = () => {
        const w = Math.max(320, Number(viewport?.clientWidth || canvas.clientWidth || 760));
        const h = Math.max(240, Number(viewport?.clientHeight || canvas.clientHeight || 420));
        renderer.setSize?.(w, h, false);
        if (camera) {
          camera.aspect = w / h;
          camera.updateProjectionMatrix?.();
        }
        const dist = 13.6;
        camera.position?.set(0, dist * 0.78, dist * 0.88);
        camera.lookAt?.(0, 0.15, 0.25);
      };
      resize();

      if (typeof root.addEventListener === "function") {
        const onResize = () => {
          if (isNarrowViewport(container, {})) {
            section?.classList?.add("is-fallback");
          } else {
            section?.classList?.remove("is-fallback");
            resize();
            renderer.render?.(scene, camera);
          }
        };
        root.addEventListener("resize", onResize);
        cleanups.push(() => root.removeEventListener("resize", onResize));
      }

      if (typeof THREE.Raycaster === "function" && typeof canvas.addEventListener === "function") {
        const raycaster = new THREE.Raycaster();
        const pointer = typeof THREE.Vector2 === "function" ? new THREE.Vector2() : { x: 0, y: 0 };
        const findInteractiveFromEvent = (event) => {
          const rect = canvas.getBoundingClientRect?.();
          if (!rect || !rect.width || !rect.height) return null;
          pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
          pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
          raycaster.setFromCamera?.(pointer, camera);
          const hits = raycaster.intersectObjects?.(islandGroup.children || [], true) || [];
          for (const hit of hits) {
            const target = hit?.object?.userData?.interactiveTarget;
            if (target?.userData?.readout) return target.userData;
          }
          return null;
        };

        const onCanvasMove = (event) => {
          const hit = findInteractiveFromEvent(event);
          if (hit) updateReadout(hit);
        };
        const onCanvasClick = (event) => {
          const hit = findInteractiveFromEvent(event);
          if (!hit) return;
          updateReadout(hit);
          if (hit.lessonId && typeof options.onSelectLesson === "function") {
            options.onSelectLesson(hit.lessonId);
          } else if (hit.unlockBy && typeof options.onSelectLesson === "function") {
            options.onSelectLesson(`course-${String(hit.unlockBy).padStart(2, "0")}`);
          }
        };

        canvas.addEventListener("pointermove", onCanvasMove);
        canvas.addEventListener("click", onCanvasClick);
        cleanups.push(() => {
          canvas.removeEventListener("pointermove", onCanvasMove);
          canvas.removeEventListener("click", onCanvasClick);
        });
      }

      const renderFrame = (timeMs) => {
        const t = (Number(timeMs || 0)) * 0.001;
        if (!reduced && islandGroup) {
          islandGroup.rotation.y = Math.sin(t * 0.18) * 0.14;
          const updaters = islandGroup.userData?.ambientUpdaters || [];
          for (const entry of updaters) {
            try {
              entry.fn(entry.obj, entry.base, t);
            } catch (_) {}
          }
        }
        renderer.render?.(scene, camera);
      };

      renderFrame(0);
      if (!reduced && typeof root.requestAnimationFrame === "function" && options.animate !== false) {
        const tick = (now) => {
          if (activeSession !== session) return;
          renderFrame(now);
          session.rafId = root.requestAnimationFrame(tick);
        };
        session.rafId = root.requestAnimationFrame(tick);
      }

      return {
        layout: model,
        mode: "webgl",
        reducedMotion: reduced,
        island: islandGroup,
        scene,
        renderer
      };
    } catch (_) {
      if (session.rafId !== null && typeof root.cancelAnimationFrame === "function") {
        root.cancelAnimationFrame(session.rafId);
        session.rafId = null;
      }
      if (scene) disposeNodeResources(scene, session.ownedDisposables);
      if (renderer) {
        try {
          renderer.dispose?.();
          renderer.forceContextLoss?.();
        } catch (_) {}
      }
      session.renderer = null;
      session.scene = null;
      session.ownedDisposables = null;
      section?.classList?.add("is-fallback");
      return { layout: model, mode: "fallback", reducedMotion: reduced };
    }
  }

  root.CodeQuestHomeIsland = {
    DISTRICTS,
    LANDMARKS,
    CATALOG,
    layout,
    renderGridHtml,
    renderMarkup,
    mount,
    unmount
  };
})(typeof globalThis !== "undefined" ? globalThis : window);
