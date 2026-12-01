// 归属工单：04 · 炮塔动作（aim、fire、balloon_in_range、has_ammo）
(function (root) {
  "use strict";

  const Actions = root.CodeQuestTownActions;

  const FACING_VECTORS = {
    N: { x: 0, y: -1 },
    E: { x: 1, y: 0 },
    S: { x: 0, y: 1 },
    W: { x: -1, y: 0 }
  };

  function manhattan(a, b) {
    return Math.abs(Number(a.x) - Number(b.x)) + Math.abs(Number(a.y) - Number(b.y));
  }

  function compareIds(a, b) {
    return a < b ? -1 : a > b ? 1 : 0;
  }

  function currentCannon(state, ctx) {
    if (!state || !state.town) {
      ctx.fail("no-town", "当前任务没有启用小镇状态。");
    }
    const cannons = Array.isArray(state.town.cannons) ? state.town.cannons : [];
    const nova = { x: Number(state.x || 0), y: Number(state.y || 0) };
    let best = null;
    let bestDist = Infinity;
    for (const cannon of cannons) {
      if (!cannon || !cannon.at) continue;
      const dist = manhattan(cannon.at, nova);
      if (!best || dist < bestDist || (dist === bestDist && compareIds(cannon.id, best.id) < 0)) {
        best = cannon;
        bestDist = dist;
      }
    }
    if (!best) {
      ctx.fail("no-cannon", "地图上没有可用炮塔。");
    }
    return best;
  }

  function recordFailure(state, action, code, message, details = {}) {
    state.town.lastFailure = {
      action,
      code,
      message,
      ...details
    };
  }

  function findNearestActiveBalloonInRange(state, cannon) {
    const range = Number(cannon.range ?? 3);
    let best = null;
    let bestDist = Infinity;
    for (const balloon of state.town.balloons || []) {
      if (!balloon || balloon.status !== "active" || !balloon.at) continue;
      const dist = manhattan(balloon.at, cannon.at);
      if (dist > range) continue;
      if (!best || dist < bestDist) {
        best = balloon;
        bestDist = dist;
        continue;
      }
      if (dist === bestDist) {
        const stepDiff = Number(balloon.stepIndex || 0) - Number(best.stepIndex || 0);
        if (stepDiff > 0 || (stepDiff === 0 && compareIds(balloon.id, best.id) < 0)) {
          best = balloon;
        }
      }
    }
    return best;
  }

  function findBalloonAtTarget(state, target) {
    let hitBalloon = null;
    for (const balloon of state.town.balloons || []) {
      if (!balloon || balloon.status !== "active" || !balloon.at) continue;
      if (Number(balloon.at.x) !== target.x || Number(balloon.at.y) !== target.y) continue;
      if (!hitBalloon) {
        hitBalloon = balloon;
        continue;
      }
      const stepDiff = Number(balloon.stepIndex || 0) - Number(hitBalloon.stepIndex || 0);
      if (stepDiff > 0 || (stepDiff === 0 && compareIds(balloon.id, hitBalloon.id) < 0)) {
        hitBalloon = balloon;
      }
    }
    return hitBalloon;
  }

  Actions.register("aim", {
    args: [
      { name: "x", type: "int", min: 0 },
      { name: "y", type: "int", min: 0 }
    ],
    sensing: false,
    run(state, [x, y], ctx) {
      const cannon = currentCannon(state, ctx);
      const range = Number(cannon.range ?? 3);
      const dist = manhattan({ x, y }, cannon.at);
      if (dist > range) {
        const details = { cannonId: cannon.id, at: { x, y }, dist, range };
        recordFailure(state, "aim", "out-of-range", "太远了，炮弹打不到。", details);
        ctx.fail("out-of-range", "太远了，炮弹打不到。", details);
      }

      const grid = ctx.world?.grid;
      if (Array.isArray(grid) && grid.length > 0) {
        if (y < 0 || y >= grid.length || x < 0 || x >= String(grid[y] || "").length) {
          const details = { cannonId: cannon.id, at: { x, y } };
          recordFailure(state, "aim", "out-of-bounds", `瞄准坐标 (${x}, ${y}) 超出地图范围。`, details);
          ctx.fail("out-of-bounds", `瞄准坐标 (${x}, ${y}) 超出地图范围。`, details);
        }
      }

      cannon.aim = { x, y };
      state.town.lastFailure = null;
      return {
        message: `第 ${ctx.line} 行 aim(${x}, ${y})：炮塔 ${cannon.id} 瞄准 (${x}, ${y})。`,
        town: { cannonId: cannon.id, aim: { x, y } }
      };
    }
  });

  Actions.register("fire", {
    args: [{ name: "power", type: "int", min: 0, max: 8, optional: true }],
    sensing: false,
    run(state, [power], ctx) {
      const cannon = currentCannon(state, ctx);
      if (Number(cannon.ammo || 0) <= 0) {
        const details = { cannonId: cannon.id, ammo: 0 };
        recordFailure(state, "fire", "no-ammo", "炮弹用完了。", details);
        ctx.fail("no-ammo", "炮弹用完了。", details);
      }

      const hasPower = power !== undefined && power !== null;
      let target;
      if (hasPower) {
        const vec = FACING_VECTORS[cannon.facing || "E"] || FACING_VECTORS.E;
        target = {
          x: Number(cannon.at.x) + vec.x * power,
          y: Number(cannon.at.y) + vec.y * power
        };
        cannon.aim = { x: target.x, y: target.y };
      } else {
        if (!cannon.aim) {
          const details = { cannonId: cannon.id };
          recordFailure(state, "fire", "no-aim", "还没瞄准。", details);
          ctx.fail("no-aim", "还没瞄准。", details);
        }
        target = { x: Number(cannon.aim.x), y: Number(cannon.aim.y) };
      }

      cannon.ammo = Number(cannon.ammo || 0) - 1;
      const hitBalloon = findBalloonAtTarget(state, target);
      if (hitBalloon) {
        hitBalloon.status = "popped";
        hitBalloon.poppedAtTick = Number(state.ticks || 0) + 1;
        state.town.poppedCount = Number(state.town.poppedCount || 0) + 1;
      }

      state.town.lastFailure = null;
      const hit = Boolean(hitBalloon);
      const callLabel = hasPower ? `fire(${power})` : "fire()";
      const message = hit
        ? `第 ${ctx.line} 行 ${callLabel}：炮塔 ${cannon.id} 命中 (${target.x}, ${target.y})，击破泡泡怪 ${hitBalloon.id}！剩余弹药 ${cannon.ammo}。`
        : `第 ${ctx.line} 行 ${callLabel}：炮塔 ${cannon.id} 打向 (${target.x}, ${target.y})，没有击中泡泡怪，剩余弹药 ${cannon.ammo}。`;

      return {
        message,
        hit,
        shot: {
          cannonId: cannon.id,
          from: { x: Number(cannon.at.x), y: Number(cannon.at.y) },
          to: { x: target.x, y: target.y },
          power: hasPower ? power : null,
          hit
        },
        town: {
          cannonId: cannon.id,
          ammo: cannon.ammo,
          target,
          hit,
          balloonId: hitBalloon?.id || null
        }
      };
    }
  });

  Actions.register("balloon_in_range", {
    args: [],
    sensing: true,
    run(state, _args, ctx) {
      const cannon = currentCannon(state, ctx);
      const nearest = findNearestActiveBalloonInRange(state, cannon);
      if (nearest) {
        cannon.aim = { x: Number(nearest.at.x), y: Number(nearest.at.y) };
        return {
          value: true,
          message: `第 ${ctx.line} 行 balloon_in_range() → True（锁定 ${nearest.id} 于 (${cannon.aim.x}, ${cannon.aim.y})）。`,
          town: {
            cannonId: cannon.id,
            balloonId: nearest.id,
            aim: { ...cannon.aim }
          }
        };
      }
      return {
        value: false,
        message: `第 ${ctx.line} 行 balloon_in_range() → False。`,
        town: { cannonId: cannon.id, balloonId: null }
      };
    }
  });

  Actions.register("has_ammo", {
    args: [],
    sensing: true,
    run(state, _args, ctx) {
      const cannon = currentCannon(state, ctx);
      const ammo = Number(cannon.ammo || 0);
      const value = ammo > 0;
      return {
        value,
        message: `第 ${ctx.line} 行 has_ammo() → ${value ? "True" : "False"}（弹药 ${ammo}）。`,
        town: { cannonId: cannon.id, ammo }
      };
    }
  });
})(typeof globalThis !== "undefined" ? globalThis : window);
