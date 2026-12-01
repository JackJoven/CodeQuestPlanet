// 归属工单：11 · 阶段 3 集市经济（第 20 课瞭望；注册：look）
(function (root) {
  "use strict";

  const Actions = root.CodeQuestTownActions;

  function manhattan(a, b) {
    return Math.abs(Number(a.x) - Number(b.x)) + Math.abs(Number(a.y) - Number(b.y));
  }

  function isBlockedGridTile(grid, point) {
    if (!Array.isArray(grid) || !point) return false;
    const row = grid[Number(point.y)];
    if (typeof row !== "string") return false;
    const tile = row[Number(point.x)];
    return tile === undefined || tile === "#" || tile === "W" || tile === "~" || tile === " " || tile === "_";
  }

  /**
   * Register the look() sensing action for reading watch-tower scout reports.
   */
  Actions.register("look", {
    args: [],
    sensing: true,
    run(state, _args, ctx) {
      const nova = { x: Number(state?.x), y: Number(state?.y) };
      const town = state?.town;
      if (!town) {
        ctx.fail("no-town", "当前任务没有启用小镇状态。", { at: nova });
      }

      const scout = town.scout;
      if (!scout || typeof scout !== "object") {
        town.lastFailure = { action: "look", code: "no-tower", at: nova, towerAt: null };
        ctx.fail("no-tower", "请先站到瞭望塔上再调用 look()。", { at: nova, towerAt: null });
      }

      const tx = Number(scout.towerAt?.x);
      const ty = Number(scout.towerAt?.y);
      if (!scout.towerAt || typeof scout.towerAt !== "object" || !Number.isFinite(tx) || !Number.isFinite(ty)) {
        town.lastFailure = { action: "look", code: "no-tower", at: nova, towerAt: null };
        ctx.fail("no-tower", "请先站到瞭望塔上再调用 look()。", { at: nova, towerAt: null });
      }

      const towerAt = { x: tx, y: ty };
      const maxDist = Number.isInteger(scout.range) && scout.range >= 0
        ? scout.range
        : (isBlockedGridTile(ctx.world?.grid, towerAt) ? 1 : 0);
      const dist = Number.isFinite(nova.x) && Number.isFinite(nova.y)
        ? manhattan(nova, towerAt)
        : Infinity;
      if (dist > maxDist) {
        town.lastFailure = { action: "look", code: "no-tower", at: nova, towerAt, dist };
        ctx.fail("no-tower", "请先站到瞭望塔上再调用 look()。", {
          at: nova,
          towerAt,
          dist
        });
      }

      town.scouted = true;
      const rawResult = scout.result;
      const report = typeof rawResult === "string"
        ? (rawResult || "安全")
        : (rawResult !== undefined && rawResult !== null && String(rawResult).length > 0 ? String(rawResult) : "安全");
      return {
        value: report,
        message: `第 ${ctx.line} 行 look() → "${report}"。`,
        town: {
          towerAt,
          at: nova,
          report
        }
      };
    }
  });
})(typeof globalThis !== "undefined" ? globalThis : window);
