// 归属工单：12 · 阶段 4 规划与协作（第 30 课渡口；注册：ferry_docked）
(function (root) {
  "use strict";

  const Actions = root.CodeQuestTownActions;

  /**
   * Register the ferry_docked() sensing action that reads current ferry dock status without advancing ticks.
   */
  Actions.register("ferry_docked", {
    args: [],
    sensing: true,
    run(state, _args, ctx) {
      const ferry = state?.town?.ferry || null;
      const tick = Number(state?.ticks || 0);
      const docked = ferry
        ? (ferry.docked !== undefined
          ? Boolean(ferry.docked)
          : (Array.isArray(ferry.schedule) && ferry.schedule.includes(tick)))
        : false;
      return {
        value: docked,
        message: `第 ${ctx.line} 行 ferry_docked() → ${docked ? "True" : "False"}。`,
        town: {
          docked,
          tick
        }
      };
    }
  });
})(typeof globalThis !== "undefined" ? globalThis : window);
