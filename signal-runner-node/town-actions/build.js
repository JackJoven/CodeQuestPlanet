// 归属工单：02 · 盖房动作（注册：build）
(function (root) {
  "use strict";

  const Actions = root.CodeQuestTownActions;
  const PART_CHOICES = ["wall", "roof", "door"];
  const PART_LABELS = {
    wall: "墙",
    roof: "屋顶",
    door: "门"
  };
  const DUPLICATE_MESSAGES = {
    wall: "这里已经有墙了。",
    roof: "这里已经有屋顶了。",
    door: "这里已经有门了。"
  };

  /**
   * Register the build(part) town action for constructing house parts in order.
   */
  Actions.register("build", {
    args: [
      { name: "part", type: "string", choices: PART_CHOICES }
    ],
    sensing: false,
    run(state, [part], ctx) {
      const aheadRaw = typeof ctx.worldAhead === "function" ? ctx.worldAhead() : null;
      const ahead = aheadRaw ? { x: Number(aheadRaw.x), y: Number(aheadRaw.y) } : { x: NaN, y: NaN };

      const town = state?.town;
      if (!town) {
        const details = Number.isFinite(ahead.x) && Number.isFinite(ahead.y)
          ? { part, at: ahead }
          : { part };
        ctx.fail("no-town", "当前任务没有启用小镇状态。", details);
      }

      const sites = Array.isArray(town.sites) ? town.sites : [];
      const site = sites.find((item) => item && item.at && item.at.x === ahead.x && item.at.y === ahead.y);
      if (!site) {
        town.lastFailure = { action: "build", failure: "no-site", part, at: ahead };
        ctx.fail("no-site", "前方没有工地。", { part, at: ahead });
      }

      if (!Array.isArray(site.parts)) site.parts = [];
      const siteAt = { x: site.at.x, y: site.at.y };

      if (
        typeof town.requireSupplyId === "string"
        && town.requireSupplyId
        && !(Array.isArray(state.suppliesUsed) && state.suppliesUsed.includes(town.requireSupplyId))
      ) {
        town.lastFailure = {
          action: "build",
          failure: "no-wood",
          siteId: site.id,
          part,
          at: ahead
        };
        ctx.fail("no-wood", "还没去工坊补给台领建材，先运行 activate_supply() 领好木材再施工！", {
          siteId: site.id,
          at: siteAt,
          part,
          parts: site.parts.slice()
        });
      }

      if (site.parts.includes(part)) {
        const message = DUPLICATE_MESSAGES[part] || `这里已经有${PART_LABELS[part] || part}了。`;
        town.lastFailure = {
          action: "build",
          failure: "duplicate",
          siteId: site.id,
          part,
          at: ahead
        };
        ctx.fail("duplicate", message, {
          siteId: site.id,
          at: siteAt,
          part,
          parts: site.parts.slice()
        });
      }

      if (part === "roof" && !site.parts.includes("wall")) {
        town.lastFailure = {
          action: "build",
          failure: "order",
          siteId: site.id,
          part,
          at: ahead
        };
        ctx.fail("order", "屋顶需要先有墙支撑。", {
          siteId: site.id,
          at: siteAt,
          part,
          parts: site.parts.slice()
        });
      }

      if (part === "door" && (!site.parts.includes("wall") || !site.parts.includes("roof"))) {
        const message = !site.parts.includes("wall")
          ? "门需要先有墙支撑。"
          : "门需要先有屋顶。";
        town.lastFailure = {
          action: "build",
          failure: "order",
          siteId: site.id,
          part,
          at: ahead
        };
        ctx.fail("order", message, {
          siteId: site.id,
          at: siteAt,
          part,
          parts: site.parts.slice()
        });
      }

      site.parts.push(part);
      town.lastFailure = null;
      const completed = site.parts.length === PART_CHOICES.length
        && PART_CHOICES.every((requiredPart) => site.parts.includes(requiredPart));
      const label = PART_LABELS[part] || part;
      const message = completed
        ? `第 ${ctx.line} 行 build("${part}")：工地 ${site.id} 装好了${label}，房子盖好了！`
        : `第 ${ctx.line} 行 build("${part}")：工地 ${site.id} 盖好了${label}。`;

      return {
        message,
        completed,
        town: {
          siteId: site.id,
          at: siteAt,
          part,
          parts: site.parts.slice(),
          completed
        }
      };
    }
  });
})(typeof globalThis !== "undefined" ? globalThis : window);
