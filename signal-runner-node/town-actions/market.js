// 归属工单：11 · 阶段 3 集市经济（注册：sell、buy）
(function (root) {
  "use strict";

  const Actions = root.CodeQuestTownActions;

  const ITEM_LABELS = {
    wood: "木材",
    seed: "种子",
    wheat: "小麦",
    bread: "面包",
    letter: "信件"
  };

  const DEFAULT_INVENTORY = {
    wood: 0,
    seed: 0,
    wheat: 0,
    bread: 0,
    letter: 0
  };

  const FACING_VECTORS = [
    { x: 0, y: -1 },
    { x: 1, y: 0 },
    { x: 0, y: 1 },
    { x: -1, y: 0 }
  ];

  const DIR_INDEX = { N: 0, E: 1, S: 2, W: 3 };

  function hasOwn(obj, key) {
    return Boolean(obj && typeof obj === "object" && Object.prototype.hasOwnProperty.call(obj, key));
  }

  function itemLabel(item) {
    return hasOwn(ITEM_LABELS, item) ? ITEM_LABELS[item] : String(item);
  }

  function compareIds(a, b) {
    const sa = String(a ?? "");
    const sb = String(b ?? "");
    return sa < sb ? -1 : sa > sb ? 1 : 0;
  }

  function currentAt(state) {
    return { x: Number(state?.x), y: Number(state?.y) };
  }

  function facingCell(state, ctx) {
    if (typeof ctx?.worldAhead === "function") {
      const ahead = ctx.worldAhead();
      const ax = Number(ahead?.x);
      const ay = Number(ahead?.y);
      if (Number.isInteger(ax) && Number.isInteger(ay)) {
        return { x: ax, y: ay };
      }
    }
    const at = currentAt(state);
    if (!Number.isInteger(at.x) || !Number.isInteger(at.y)) return null;
    const dirIdx = typeof state?.directionName === "string" && hasOwn(DIR_INDEX, state.directionName)
      ? DIR_INDEX[state.directionName]
      : Number.isInteger(state?.direction)
        ? ((state.direction % 4) + 4) % 4
        : 1;
    const vec = FACING_VECTORS[dirIdx] || FACING_VECTORS[1];
    return { x: at.x + vec.x, y: at.y + vec.y };
  }

  function ensureInventory(town) {
    if (!town.inventory || typeof town.inventory !== "object") {
      town.inventory = { ...DEFAULT_INVENTORY };
    }
    return town.inventory;
  }

  function ensureLogList(town, field) {
    if (!Array.isArray(town[field])) {
      town[field] = [];
    }
    return town[field];
  }

  function readWallet(town) {
    const raw = Number(town?.wallet);
    return Number.isFinite(raw) ? raw : 0;
  }

  function readTrackedCount(map, item) {
    if (!map || !hasOwn(map, item)) return null;
    const raw = map[item];
    return typeof raw === "number" && Number.isFinite(raw) ? raw : null;
  }

  function readUnitPrice(shop, item) {
    const prices = shop?.prices;
    if (!prices || !hasOwn(prices, item)) return null;
    const raw = prices[item];
    return typeof raw === "number" && Number.isFinite(raw) && raw > 0 ? raw : null;
  }

  /**
   * Locate the nearest shop within Manhattan distance <= 1 (preferring underfoot, then facing, then id order).
   */
  function findNearbyShop(state, ctx) {
    const at = currentAt(state);
    const shops = Array.isArray(state?.town?.shops) ? state.town.shops : [];
    if (!Number.isInteger(at.x) || !Number.isInteger(at.y)) {
      return { at, shop: null };
    }

    const ahead = facingCell(state, ctx);
    const candidates = [];
    for (const shop of shops) {
      if (!shop || !shop.at) continue;
      const sx = Number(shop.at.x);
      const sy = Number(shop.at.y);
      if (!Number.isInteger(sx) || !Number.isInteger(sy)) continue;
      const dist = Math.abs(sx - at.x) + Math.abs(sy - at.y);
      if (dist > 1) continue;
      const isFacing = Boolean(ahead && sx === ahead.x && sy === ahead.y);
      candidates.push({ shop, dist, isFacing });
    }

    if (candidates.length === 0) return { at, shop: null };

    candidates.sort((a, b) => {
      if (a.dist !== b.dist) return a.dist - b.dist;
      if (a.isFacing !== b.isFacing) return a.isFacing ? -1 : 1;
      return compareIds(a.shop.id, b.shop.id);
    });

    return { at, shop: candidates[0].shop };
  }

  function failAction(state, ctx, action, code, message, details = {}) {
    if (state?.town) {
      state.town.lastFailure = {
        action,
        code,
        message,
        ...details
      };
    }
    ctx.fail(code, message, details);
  }

  function softFailMarket(state, shop, logField, extraLog, payload) {
    const nextTick = Number(state.ticks || 0) + 1;
    ensureLogList(state.town, logField).push({
      shopId: shop.id,
      item: payload.item,
      price: payload.price ?? 0,
      ok: false,
      reason: payload.reason,
      tick: nextTick,
      ...extraLog
    });
    state.town.lastFailure = null;

    return {
      returnValue: false,
      value: false,
      [payload.flagName]: false,
      reason: payload.reason,
      message: payload.message,
      town: {
        ok: false,
        reason: payload.reason,
        shopId: shop.id,
        at: payload.shopAt,
        item: payload.item,
        price: payload.price,
        wallet: payload.wallet,
        stockAfter: payload.stockAfter,
        inventory: payload.inventory
      }
    };
  }

  function requireMarketContext(state, ctx, action) {
    const { at, shop } = findNearbyShop(state, ctx);
    if (!state?.town) {
      ctx.fail("no-town", "当前任务没有启用小镇状态。", { at });
    }
    if (!shop) {
      failAction(state, ctx, action, "no-shop", "请走到商店或集市摊位旁再交易。", { at });
    }
    return {
      at,
      shop,
      shopAt: { x: Number(shop.at.x), y: Number(shop.at.y) },
      inventory: ensureInventory(state.town),
      walletBefore: readWallet(state.town)
    };
  }

  /**
   * Register sell(item) for selling one item from inventory to an adjacent or underfoot shop.
   */
  Actions.register("sell", {
    args: [{ name: "item", type: "string" }],
    sensing: false,
    run(state, [rawItem], ctx) {
      const { shop, shopAt, inventory, walletBefore } = requireMarketContext(state, ctx, "sell");
      const item = String(rawItem ?? "");
      const label = item ? itemLabel(item) : "该物品";
      const price = readUnitPrice(shop, item);
      const stockBefore = readTrackedCount(shop.stock, item);
      const demandBefore = readTrackedCount(shop.demand, item);
      const invBefore = Number(inventory[item] || 0);

      if (invBefore <= 0) {
        if (shop.softFail === true) {
          return softFailMarket(state, shop, "sales", {}, {
            flagName: "sold",
            reason: "no-inventory",
            item,
            price,
            shopAt,
            wallet: walletBefore,
            stockAfter: stockBefore,
            inventory: { ...inventory },
            message: `第 ${ctx.line} 行 sell("${item}")：背包里没有${label}，宝石保持不变。`
          });
        }
        failAction(state, ctx, "sell", "no-inventory", `背包里没有足够的${label}。`, {
          shopId: shop.id,
          at: shopAt,
          item,
          wallet: walletBefore,
          inventory: { ...inventory }
        });
      }

      const noDemand = Boolean(shop.acceptEmpty)
        || price === null
        || (stockBefore !== null && stockBefore <= 0)
        || (demandBefore !== null && demandBefore <= 0);

      if (noDemand) {
        if (shop.softFail === true) {
          return softFailMarket(state, shop, "sales", {}, {
            flagName: "sold",
            reason: "no-demand",
            item,
            price,
            shopAt,
            wallet: walletBefore,
            stockAfter: stockBefore,
            inventory: { ...inventory },
            message: `第 ${ctx.line} 行 sell("${item}")：商铺 ${shop.id} 暂无收购需求，宝石保持不变。`
          });
        }
        const msg = price === null
          ? `商铺 ${shop.id} 不收购${label}。`
          : `商铺 ${shop.id} 当前不需要更多${label}了。`;
        failAction(state, ctx, "sell", "no-demand", msg, {
          shopId: shop.id,
          at: shopAt,
          item,
          price,
          stock: stockBefore,
          wallet: walletBefore,
          inventory: { ...inventory }
        });
      }

      inventory[item] = invBefore - 1;
      if (stockBefore !== null) shop.stock[item] = stockBefore - 1;
      if (demandBefore !== null) shop.demand[item] = demandBefore - 1;
      const walletAfter = walletBefore + price;
      state.town.wallet = walletAfter;
      state.town.lastFailure = null;

      const nextTick = Number(state.ticks || 0) + 1;
      ensureLogList(state.town, "sales").push({
        shopId: shop.id,
        item,
        price,
        ok: true,
        tick: nextTick
      });

      const stockAfter = stockBefore !== null ? shop.stock[item] : null;
      return {
        returnValue: true,
        value: true,
        sold: true,
        message: `第 ${ctx.line} 行 sell("${item}")：卖出 1 份${label}，获得 ${price} 宝石（钱包 ${walletBefore} → ${walletAfter}）。`,
        town: {
          ok: true,
          shopId: shop.id,
          at: shopAt,
          item,
          price,
          wallet: walletAfter,
          walletBefore,
          walletAfter,
          stockAfter,
          inventory: { ...inventory }
        }
      };
    }
  });

  /**
   * Register buy(item) for purchasing one item from an adjacent or underfoot shop using wallet gems.
   */
  Actions.register("buy", {
    args: [{ name: "item", type: "string" }],
    sensing: false,
    run(state, [rawItem], ctx) {
      const { shop, shopAt, inventory, walletBefore } = requireMarketContext(state, ctx, "buy");
      const item = String(rawItem ?? "");
      const label = item ? itemLabel(item) : "该物品";
      const price = readUnitPrice(shop, item);
      const stockBefore = readTrackedCount(shop.stock, item);

      if (stockBefore !== null && stockBefore <= 0) {
        if (shop.softFail === true) {
          return softFailMarket(state, shop, "purchases", {}, {
            flagName: "bought",
            reason: "out-of-stock",
            item,
            price,
            shopAt,
            wallet: walletBefore,
            stockAfter: stockBefore,
            inventory: { ...inventory },
            message: `第 ${ctx.line} 行 buy("${item}")：商店已经缺货了，宝石保持不变。`
          });
        }
        failAction(state, ctx, "buy", "out-of-stock", "商店已经缺货了。", {
          shopId: shop.id,
          at: shopAt,
          item,
          price,
          stock: stockBefore,
          wallet: walletBefore,
          inventory: { ...inventory }
        });
      }

      if (price === null) {
        if (shop.softFail === true) {
          return softFailMarket(state, shop, "purchases", {}, {
            flagName: "bought",
            reason: "unsupported-item",
            item,
            price: null,
            shopAt,
            wallet: walletBefore,
            stockAfter: stockBefore,
            inventory: { ...inventory },
            message: `第 ${ctx.line} 行 buy("${item}")：商铺 ${shop.id} 不出售${label}。`
          });
        }
        failAction(state, ctx, "buy", "unsupported-item", `商铺 ${shop.id} 不出售${label}。`, {
          shopId: shop.id,
          at: shopAt,
          item,
          wallet: walletBefore,
          inventory: { ...inventory }
        });
      }

      if (walletBefore < price) {
        if (shop.softFail === true) {
          return softFailMarket(state, shop, "purchases", {}, {
            flagName: "bought",
            reason: "no-gems",
            item,
            price,
            shopAt,
            wallet: walletBefore,
            stockAfter: stockBefore,
            inventory: { ...inventory },
            message: `第 ${ctx.line} 行 buy("${item}")：宝石不够，买不起这份货品，宝石保持不变。`
          });
        }
        failAction(state, ctx, "buy", "no-gems", "宝石不够，买不起这份货品。", {
          shopId: shop.id,
          at: shopAt,
          item,
          price,
          stock: stockBefore,
          wallet: walletBefore,
          inventory: { ...inventory }
        });
      }

      const walletAfter = walletBefore - price;
      state.town.wallet = walletAfter;
      inventory[item] = Number(inventory[item] || 0) + 1;
      let stockAfter = null;
      if (stockBefore !== null) {
        shop.stock[item] = stockBefore - 1;
        stockAfter = shop.stock[item];
      }
      state.town.lastFailure = null;

      const nextTick = Number(state.ticks || 0) + 1;
      ensureLogList(state.town, "purchases").push({
        shopId: shop.id,
        item,
        price,
        ok: true,
        tick: nextTick
      });

      return {
        returnValue: true,
        value: true,
        bought: true,
        message: `第 ${ctx.line} 行 buy("${item}")：花费 ${price} 宝石买入 1 份${label}（钱包 ${walletBefore} → ${walletAfter}）。`,
        town: {
          ok: true,
          shopId: shop.id,
          at: shopAt,
          item,
          price,
          wallet: walletAfter,
          walletBefore,
          walletAfter,
          stockAfter,
          inventory: { ...inventory }
        }
      };
    }
  });
})(typeof globalThis !== "undefined" ? globalThis : window);
