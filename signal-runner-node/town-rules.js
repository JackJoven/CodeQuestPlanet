(function (root) {
  "use strict";

  const DIRECTIONS = new Set(["N", "E", "S", "W"]);
  const ZONE_KINDS = new Set(["farm", "plaza", "fort", "workshop"]);
  const FINGERPRINT_KEYS = [
    "version",
    "collectibleKind",
    "requireSupplyId",
    "requireWaterGate",
    "sites",
    "plots",
    "cannons",
    "balloons",
    "ammoDrops",
    "gate",
    "wells",
    "shops",
    "mailboxes",
    "ferry",
    "scout",
    "inventory",
    "wallet"
  ];

  const clone = (value) => JSON.parse(JSON.stringify(value));

  function isPlainObject(value) {
    return Boolean(value) && typeof value === "object" && !Array.isArray(value);
  }

  function validatePoint(point, label, grid) {
    if (!isPlainObject(point)) {
      throw new Error(`${label} 必须是包含 x、y 坐标的对象。`);
    }
    const { x, y } = point;
    if (!Number.isInteger(x) || !Number.isInteger(y) || x < 0 || y < 0) {
      throw new Error(`${label} 的坐标 (${x}, ${y}) 必须是非负整数。`);
    }
    if (Array.isArray(grid) && grid.length > 0) {
      if (y >= grid.length || x >= String(grid[y] || "").length) {
        throw new Error(`${label} 的坐标 (${x}, ${y}) 超出了地图范围。`);
      }
    }
  }

  function validateCollectionIds(name, items) {
    if (items === undefined) return new Set();
    if (!Array.isArray(items)) {
      throw new Error(`town.${name} 必须是数组。`);
    }
    const ids = new Set();
    for (let i = 0; i < items.length; i += 1) {
      const item = items[i];
      if (!isPlainObject(item)) {
        throw new Error(`town.${name}[${i}] 必须是对象。`);
      }
      if (typeof item.id !== "string" || !item.id.trim()) {
        throw new Error(`town.${name}[${i}] 缺少有效的 id。`);
      }
      if (ids.has(item.id)) {
        throw new Error(`town.${name} 中存在重复 id：${item.id}。`);
      }
      ids.add(item.id);
    }
    return ids;
  }

  function validate(town, grid) {
    if (!isPlainObject(town)) {
      throw new Error("town 配置必须是一个对象。");
    }

    validateCollectionIds("sites", town.sites);
    for (const site of town.sites || []) {
      validatePoint(site.at, `工地 ${site.id}`, grid);
      if (site.parts !== undefined && !Array.isArray(site.parts)) {
        throw new Error(`工地 ${site.id} 的 parts 必须是数组。`);
      }
    }

    validateCollectionIds("plots", town.plots);
    for (const plot of town.plots || []) {
      validatePoint(plot.at, `农田 ${plot.id}`, grid);
    }

    const cannonIds = validateCollectionIds("cannons", town.cannons);
    for (const cannon of town.cannons || []) {
      validatePoint(cannon.at, `炮塔 ${cannon.id}`, grid);
      if (cannon.aim !== undefined && cannon.aim !== null) {
        validatePoint(cannon.aim, `炮塔 ${cannon.id} 的瞄准点 aim`, grid);
      }
      const range = cannon.range === undefined ? 3 : cannon.range;
      if (!Number.isInteger(range) || range < 0) {
        throw new Error(`炮塔 ${cannon.id} 的射程 range 必须是非负整数。`);
      }
      const ammo = cannon.ammo === undefined ? 0 : cannon.ammo;
      if (!Number.isInteger(ammo) || ammo < 0) {
        throw new Error(`炮塔 ${cannon.id} 的弹药 ammo 必须是非负整数。`);
      }
      const facing = cannon.facing === undefined ? "E" : cannon.facing;
      if (!DIRECTIONS.has(facing)) {
        throw new Error(`炮塔 ${cannon.id} 的朝向 facing 必须是 N、E、S、W 之一。`);
      }
    }

    validateCollectionIds("balloons", town.balloons);
    for (const balloon of town.balloons || []) {
      if (!Array.isArray(balloon.path) || balloon.path.length === 0) {
        throw new Error(`泡泡怪 ${balloon.id} 的路线 path 必须是非空数组。`);
      }
      for (let i = 0; i < balloon.path.length; i += 1) {
        validatePoint(balloon.path[i], `泡泡怪 ${balloon.id} 路径第 ${i + 1} 格`, grid);
        if (i > 0) {
          const prev = balloon.path[i - 1];
          const curr = balloon.path[i];
          const dist = Math.abs(curr.x - prev.x) + Math.abs(curr.y - prev.y);
          if (dist !== 1) {
            throw new Error(`泡泡怪 ${balloon.id} 的路线第 ${i} 步与第 ${i + 1} 步必须相邻。`);
          }
        }
      }
      const spawnTick = balloon.spawnTick === undefined ? 0 : balloon.spawnTick;
      if (!Number.isInteger(spawnTick) || spawnTick < 0) {
        throw new Error(`泡泡怪 ${balloon.id} 的出生拍数 spawnTick 必须是非负整数。`);
      }
      if (balloon.stationary !== undefined && typeof balloon.stationary !== "boolean") {
        throw new Error(`泡泡怪 ${balloon.id} 的 stationary 必须是布尔值。`);
      }
    }

    if (town.ammoDrops !== undefined) {
      if (!Array.isArray(town.ammoDrops)) {
        throw new Error("town.ammoDrops 必须是数组。");
      }
      for (let i = 0; i < town.ammoDrops.length; i += 1) {
        const drop = town.ammoDrops[i];
        if (!isPlainObject(drop)) {
          throw new Error(`town.ammoDrops[${i}] 必须是对象。`);
        }
        if (!Number.isInteger(drop.tick) || drop.tick < 0) {
          throw new Error(`弹药补给第 ${i + 1} 项的 tick 必须是非负整数。`);
        }
        if (!Number.isInteger(drop.amount) || drop.amount <= 0) {
          throw new Error(`弹药补给第 ${i + 1} 项的 amount 必须是正整数。`);
        }
        if (typeof drop.cannon !== "string" || !cannonIds.has(drop.cannon)) {
          throw new Error(`弹药补给第 ${i + 1} 项引用了不存在的炮塔 ${String(drop.cannon)}。`);
        }
      }
    }

    if (town.gate !== undefined && town.gate !== null) {
      if (!isPlainObject(town.gate)) {
        throw new Error("town.gate 必须是对象。");
      }
      validatePoint(town.gate.at, "小镇大门 gate", grid);
      const hp = town.gate.hp === undefined ? 2 : town.gate.hp;
      if (!Number.isInteger(hp) || hp <= 0) {
        throw new Error("小镇大门 gate.hp 必须是正整数。");
      }
      if (town.gate.maxHp !== undefined && (!Number.isInteger(town.gate.maxHp) || town.gate.maxHp < hp)) {
        throw new Error("小镇大门 gate.maxHp 必须是不小于 hp 的正整数。");
      }
    }

    validateCollectionIds("wells", town.wells);
    for (const well of town.wells || []) {
      validatePoint(well.at, `水井 ${well.id}`, grid);
      if (well.capacity !== undefined && (!Number.isInteger(well.capacity) || well.capacity < 0)) {
        throw new Error(`水井 ${well.id} 的 capacity 必须是非负整数。`);
      }
      if (well.level !== undefined && (!Number.isInteger(well.level) || well.level < 0)) {
        throw new Error(`水井 ${well.id} 的 level 必须是非负整数。`);
      }
    }

    validateCollectionIds("shops", town.shops);
    for (const shop of town.shops || []) {
      validatePoint(shop.at, `商店 ${shop.id}`, grid);
    }

    validateCollectionIds("mailboxes", town.mailboxes);
    for (const mailbox of town.mailboxes || []) {
      validatePoint(mailbox.at, `邮箱 ${mailbox.id}`, grid);
    }

    if (town.ferry !== undefined && town.ferry !== null) {
      if (!isPlainObject(town.ferry)) {
        throw new Error("town.ferry 必须是对象。");
      }
      validatePoint(town.ferry.dock, "渡船码头 ferry.dock", grid);
      if (!Array.isArray(town.ferry.schedule)) {
        throw new Error("渡船时刻表 ferry.schedule 必须是数组。");
      }
      for (let i = 0; i < town.ferry.schedule.length; i += 1) {
        const tick = town.ferry.schedule[i];
        if (!Number.isInteger(tick) || tick < 0) {
          throw new Error(`渡船时刻表第 ${i + 1} 项必须是非负整数。`);
        }
        if (i > 0 && tick <= town.ferry.schedule[i - 1]) {
          throw new Error("渡船时刻表 ferry.schedule 必须严格递增。");
        }
      }
    }

    if (town.scout !== undefined && town.scout !== null) {
      if (!isPlainObject(town.scout)) {
        throw new Error("town.scout 必须是对象。");
      }
      validatePoint(town.scout.towerAt, "瞭望塔 scout.towerAt", grid);
      if (town.scout.result !== undefined && typeof town.scout.result !== "string") {
        throw new Error("瞭望塔 scout.result 必须是字符串。");
      }
      if (
        town.scout.range !== undefined
        && (!Number.isInteger(town.scout.range) || town.scout.range < 0)
      ) {
        throw new Error("瞭望塔 scout.range 必须是非负整数。");
      }
    }

    if (town.wallet !== undefined && (typeof town.wallet !== "number" || !Number.isFinite(town.wallet) || town.wallet < 0)) {
      throw new Error("town.wallet 必须是非负数字。");
    }

    if (town.diorama !== undefined && typeof town.diorama !== "boolean") {
      throw new Error("town.diorama 必须是布尔值。");
    }

    if (town.zones !== undefined) {
      if (!isPlainObject(town.zones)) {
        throw new Error("town.zones 必须是对象。");
      }
      for (const [cellKey, zone] of Object.entries(town.zones)) {
        if (!ZONE_KINDS.has(zone)) {
          throw new Error(`town.zones["${cellKey}"] 的区域类型必须是 farm、plaza、fort 或 workshop。`);
        }
      }
    }

    if (town.requireSupplyId !== undefined && (typeof town.requireSupplyId !== "string" || !town.requireSupplyId.trim())) {
      throw new Error("town.requireSupplyId 必须是非空字符串。");
    }

    if (town.requireWaterGate !== undefined && (typeof town.requireWaterGate !== "string" || !town.requireWaterGate.trim())) {
      throw new Error("town.requireWaterGate 必须是非空字符串。");
    }

    return true;
  }

  function initialState(town) {
    if (!isPlainObject(town)) {
      throw new Error("town 配置必须是一个对象。");
    }
    const base = clone(town);
    const ferrySchedule = Array.isArray(base.ferry?.schedule) ? base.ferry.schedule.map(Number) : [];
    const out = {
      ...base,
      version: base.version || "2.2",
      sites: (base.sites || []).map((s) => ({
        ...s,
        at: { x: s.at.x, y: s.at.y },
        parts: Array.isArray(s.parts) ? s.parts.slice() : []
      })),
      plots: (base.plots || []).map((p) => ({
        ...p,
        at: { x: p.at.x, y: p.at.y },
        state: p.state || "empty",
        ripe: Boolean(p.ripe)
      })),
      cannons: (base.cannons || []).map((c) => ({
        ...c,
        at: { x: c.at.x, y: c.at.y },
        aim: c.aim ? { x: c.aim.x, y: c.aim.y } : null,
        ammo: Number(c.ammo ?? 0),
        range: Number(c.range ?? 3),
        facing: c.facing || "E"
      })),
      balloons: (base.balloons || []).map((b) => {
        const path = Array.isArray(b.path) ? b.path.map((pt) => ({ x: pt.x, y: pt.y })) : [];
        const spawnTick = Number(b.spawnTick || 0);
        const active = spawnTick === 0 && path.length > 0;
        return {
          ...b,
          path,
          spawnTick,
          stationary: Boolean(b.stationary || path.length === 1),
          status: active ? "active" : "pending",
          stepIndex: active ? 0 : -1,
          at: active ? { x: path[0].x, y: path[0].y } : null
        };
      }),
      ammoDrops: (base.ammoDrops || []).map((d) => ({
        ...d,
        tick: Number(d.tick),
        amount: Number(d.amount),
        delivered: Boolean(d.delivered)
      })),
      gate: base.gate ? {
        ...base.gate,
        at: { x: base.gate.at.x, y: base.gate.at.y },
        hp: Number(base.gate.hp ?? 2),
        maxHp: Number(base.gate.maxHp ?? base.gate.hp ?? 2)
      } : null,
      wells: (base.wells || []).map((w) => ({
        ...w,
        at: { x: w.at.x, y: w.at.y },
        capacity: Number(w.capacity ?? 5),
        level: Number(w.level ?? 0)
      })),
      shops: (base.shops || []).map((s) => ({
        ...s,
        at: { x: s.at.x, y: s.at.y },
        prices: s.prices || {},
        stock: s.stock || {}
      })),
      mailboxes: (base.mailboxes || []).map((m) => ({
        ...m,
        at: { x: m.at.x, y: m.at.y }
      })),
      ferry: base.ferry ? {
        ...base.ferry,
        dock: { x: base.ferry.dock.x, y: base.ferry.dock.y },
        schedule: ferrySchedule,
        docked: ferrySchedule.includes(0)
      } : null,
      scout: base.scout ? {
        ...base.scout,
        towerAt: base.scout.towerAt
          ? { x: Number(base.scout.towerAt.x), y: Number(base.scout.towerAt.y) }
          : null
      } : null,
      scouted: false,
      deliveries: [],
      sales: [],
      purchases: [],
      inventory: {
        wood: 0,
        seed: 0,
        wheat: 0,
        bread: 0,
        letter: 0,
        ...(base.inventory || {})
      },
      wallet: Number(base.wallet || 0),
      poppedCount: Number(base.poppedCount || 0),
      lastFailure: base.lastFailure ? clone(base.lastFailure) : null
    };
    return out;
  }

  function advanceTick(state, tick) {
    if (!state || !state.town) return [];
    const town = state.town;
    const events = [];
    const gateAt = town.gate?.at || null;

    for (const balloon of town.balloons || []) {
      if (balloon.status !== "active") continue;
      if (balloon.stationary || balloon.path.length <= 1) {
        balloon.status = "active";
        balloon.stepIndex = 0;
        if (balloon.path.length > 0) {
          balloon.at = { x: balloon.path[0].x, y: balloon.path[0].y };
        }
        continue;
      }
      const nextStep = balloon.stepIndex + 1;
      if (nextStep < balloon.path.length) {
        balloon.stepIndex = nextStep;
        const point = balloon.path[nextStep];
        balloon.at = { x: point.x, y: point.y };
        const hitGate = Boolean(gateAt && point.x === gateAt.x && point.y === gateAt.y);
        if (hitGate) {
          balloon.status = "reached-gate";
          town.gate.hp = Math.max(0, Number(town.gate.hp || 0) - 1);
          events.push({
            type: "town-gate-hit",
            tick,
            balloonId: balloon.id,
            at: { x: point.x, y: point.y },
            hp: town.gate.hp
          });
        } else if (nextStep >= balloon.path.length - 1) {
          balloon.status = "reached-gate";
        }
      } else {
        balloon.status = "reached-gate";
      }
    }

    for (const balloon of town.balloons || []) {
      if (balloon.status === "pending" && Number(balloon.spawnTick) === tick) {
        balloon.status = "active";
        balloon.stepIndex = 0;
        balloon.at = balloon.path.length ? { x: balloon.path[0].x, y: balloon.path[0].y } : null;
        events.push({
          type: "town-balloon-spawn",
          tick,
          balloonId: balloon.id,
          at: balloon.at ? { x: balloon.at.x, y: balloon.at.y } : null
        });
      }
    }

    for (const drop of town.ammoDrops || []) {
      if (!drop.delivered && Number(drop.tick) === tick) {
        const cannon = (town.cannons || []).find((c) => c.id === drop.cannon);
        if (cannon) {
          cannon.ammo = Number(cannon.ammo || 0) + Number(drop.amount || 0);
          drop.delivered = true;
          events.push({
            type: "town-ammo-drop",
            tick,
            cannonId: cannon.id,
            amount: Number(drop.amount || 0),
            ammo: cannon.ammo
          });
        }
      }
    }

    if (town.ferry) {
      const prevDocked = Boolean(town.ferry.docked);
      const nextDocked = (town.ferry.schedule || []).includes(tick);
      town.ferry.docked = nextDocked;
      if (prevDocked !== nextDocked) {
        events.push({
          type: nextDocked ? "town-ferry-dock" : "town-ferry-depart",
          tick,
          docked: nextDocked,
          at: town.ferry.dock ? { x: town.ferry.dock.x, y: town.ferry.dock.y } : null
        });
      }
    }

    return events;
  }

  function fingerprintFields(town) {
    if (!isPlainObject(town)) return undefined;
    const fields = {};
    for (const key of FINGERPRINT_KEYS) {
      if (town[key] !== undefined) {
        fields[key] = clone(town[key]);
      }
    }
    return fields;
  }

  root.CodeQuestTownRules = {
    validate,
    initialState,
    advanceTick,
    fingerprintFields
  };
})(typeof globalThis !== "undefined" ? globalThis : window);
