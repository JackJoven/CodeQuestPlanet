// 归属工单：09 · 阶段 2 打水动作（注册：pump、tank_full）
(function (root) {
  "use strict";

  const Actions = root.CodeQuestTownActions;
  if (!Actions || typeof Actions.register !== "function") return;

  function currentAt(state) {
    return { x: Number(state?.x), y: Number(state?.y) };
  }

  function compareIds(a, b) {
    const sa = String(a ?? "");
    const sb = String(b ?? "");
    return sa < sb ? -1 : sa > sb ? 1 : 0;
  }

  function readCapacity(well) {
    if (well?.capacity === undefined || well?.capacity === null) return 5;
    const cap = Number(well.capacity);
    return Number.isFinite(cap) ? Math.max(0, cap) : 5;
  }

  function readLevel(well) {
    const lvl = Number(well?.level || 0);
    return Number.isFinite(lvl) ? Math.max(0, lvl) : 0;
  }

  /**
   * Locate the nearest reachable well (dist <= 1), preferring underfoot (dist === 0) then lexicographical id.
   */
  function findNearbyWell(state) {
    const at = currentAt(state);
    const wells = state?.town?.wells;
    if (!Array.isArray(wells) || !Number.isInteger(at.x) || !Number.isInteger(at.y)) {
      return { at, well: null, dist: Infinity };
    }

    let best = null;
    let bestDist = Infinity;
    for (const well of wells) {
      if (!well || !well.at) continue;
      const wx = Number(well.at.x);
      const wy = Number(well.at.y);
      if (!Number.isInteger(wx) || !Number.isInteger(wy)) continue;
      const dist = Math.abs(wx - at.x) + Math.abs(wy - at.y);
      if (dist > 1) continue;
      if (!best || dist < bestDist || (dist === bestDist && compareIds(well.id, best.id) < 0)) {
        best = well;
        bestDist = dist;
      }
    }

    return { at, well: best, dist: bestDist };
  }

  function registerIfMissing(name, spec) {
    if (typeof Actions.has === "function" && Actions.has(name)) return;
    Actions.register(name, spec);
  }

  registerIfMissing("pump", {
    args: [],
    sensing: false,
    run(state, _args, ctx) {
      const { at, well } = findNearbyWell(state);
      if (!state?.town) {
        ctx.fail("no-town", "当前任务没有启用小镇状态。", { at });
      }
      if (!well) {
        state.town.lastFailure = { action: "pump", code: "no-well", at };
        ctx.fail("no-well", "请走到水井旁边再打水。", { at });
      }

      const before = readLevel(well);
      const capacity = readCapacity(well);
      const wellAt = { x: Number(well.at.x), y: Number(well.at.y) };

      well.level = before + 1;
      if (well.level > capacity) {
        well.overflowed = true;
        state.town.lastFailure = {
          action: "pump",
          code: "well-overflow",
          wellId: well.id,
          level: well.level,
          capacity,
          at: wellAt
        };
        ctx.fail("well-overflow", "水塔溢出来了！打水前要先用 tank_full() 检查水位。", {
          wellId: well.id,
          level: well.level,
          capacity
        });
      }

      state.town.lastFailure = null;
      const full = well.level >= capacity;

      return {
        message: `第 ${ctx.line} 行 pump()：给水井 ${well.id} 打水，水位 ${before} → ${well.level} / ${capacity}。`,
        town: {
          wellId: well.id,
          level: well.level,
          capacity,
          full
        }
      };
    }
  });

  registerIfMissing("tank_full", {
    args: [],
    sensing: true,
    run(state, _args, ctx) {
      const { well } = findNearbyWell(state);
      if (!well) {
        return {
          value: false,
          message: `第 ${ctx.line} 行 tank_full() → False（附近没有水井）。`,
          town: {
            wellId: null,
            level: 0,
            capacity: 0,
            full: false
          }
        };
      }

      const level = readLevel(well);
      const capacity = readCapacity(well);
      const full = Boolean(level >= capacity);

      return {
        value: full,
        message: `第 ${ctx.line} 行 tank_full() → ${full ? "True" : "False"}（水位 ${level}/${capacity}）。`,
        town: {
          wellId: well.id,
          level,
          capacity,
          full
        }
      };
    }
  });
})(typeof globalThis !== "undefined" ? globalThis : window);
