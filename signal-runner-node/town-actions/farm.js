// 归属工单：03 · 农田动作（plant、is_ripe、harvest）
(function (root) {
  "use strict";

  const Actions = root.CodeQuestTownActions;
  const NON_RIPE_STATES = new Set(["empty", "harvested", "wasted"]);

  function currentAt(state) {
    return { x: Number(state?.x), y: Number(state?.y) };
  }

  function findPlotUnderfoot(state) {
    const at = currentAt(state);
    const plots = state?.town?.plots;
    if (!Array.isArray(plots) || !Number.isInteger(at.x) || !Number.isInteger(at.y)) {
      return { at, plot: null };
    }
    const plot = plots.find((p) => p?.at && p.at.x === at.x && p.at.y === at.y) || null;
    return { at, plot };
  }

  function isPlotRipe(plot) {
    return Boolean(plot && !NON_RIPE_STATES.has(plot.state) && plot.ripe === true);
  }

  Actions.register("plant", {
    args: [],
    sensing: false,
    run(state, _args, ctx) {
      const { at, plot } = findPlotUnderfoot(state);
      if (!state?.town) {
        ctx.fail("no-town", "当前任务没有启用小镇状态。", { at });
      }
      if (!plot) {
        ctx.fail("no-plot", "这里不是田。", { at });
      }

      const before = plot.state || "empty";
      if (
        typeof state.town.requireWaterGate === "string"
        && state.town.requireWaterGate
        && !state.gates?.[state.town.requireWaterGate]
      ) {
        plot.state = "wasted";
        ctx.fail("dry-plot", "水渠还没放水，土地太干了！先去高台踩开关运行 activate_switch() 放水润田。", {
          plotId: plot.id,
          at,
          before,
          after: "wasted"
        });
      }

      if (before === "empty") {
        plot.state = "seeded";
        return {
          message: `第 ${ctx.line} 行 plant()：在 ${plot.id} 播下了种子。`,
          repeat: false,
          town: {
            plotId: plot.id,
            at,
            before: "empty",
            after: "seeded"
          }
        };
      }

      return {
        message: `第 ${ctx.line} 行 plant()：${plot.id} 已经是 ${before}，重复播种未改变农田。`,
        repeat: true,
        town: {
          plotId: plot.id,
          at,
          before,
          after: before,
          repeat: true
        }
      };
    }
  });

  Actions.register("is_ripe", {
    args: [],
    sensing: true,
    run(state, _args, ctx) {
      const { at, plot } = findPlotUnderfoot(state);
      const ripe = isPlotRipe(plot);
      return {
        value: ripe,
        message: plot
          ? `第 ${ctx.line} 行 is_ripe()：${plot.id} → ${ripe ? "True" : "False"}。`
          : `第 ${ctx.line} 行 is_ripe()：脚下不是田 → False。`,
        town: {
          plotId: plot ? plot.id : null,
          at,
          ripe
        }
      };
    }
  });

  Actions.register("harvest", {
    args: [],
    sensing: false,
    run(state, _args, ctx) {
      const { at, plot } = findPlotUnderfoot(state);
      if (!state?.town) {
        ctx.fail("no-town", "当前任务没有启用小镇状态。", { at });
      }
      if (!plot) {
        ctx.fail("no-plot", "这里不是田。", { at });
      }

      if (!state.town.inventory || typeof state.town.inventory !== "object") {
        state.town.inventory = { wood: 0, seed: 0, wheat: 0, bread: 0, letter: 0 };
      }

      const before = plot.state || "empty";
      if (isPlotRipe(plot)) {
        const beforeWheat = Number(state.town.inventory.wheat || 0);
        plot.state = "harvested";
        plot.ripe = false;
        state.town.inventory.wheat = beforeWheat + 1;
        return {
          message: `第 ${ctx.line} 行 harvest()：${plot.id} 的麦子收好了，小麦 ${beforeWheat} → ${state.town.inventory.wheat}。`,
          town: {
            plotId: plot.id,
            at,
            before,
            after: "harvested",
            inventory: { ...state.town.inventory }
          }
        };
      }

      plot.state = "wasted";
      plot.ripe = false;
      return {
        failure: "unripe",
        message: `第 ${ctx.line} 行 harvest()：麦子还没熟就收割，田变成枯草了。`,
        town: {
          plotId: plot.id,
          at,
          before,
          after: "wasted",
          inventory: { ...state.town.inventory }
        }
      };
    }
  });
})(typeof globalThis !== "undefined" ? globalThis : window);
