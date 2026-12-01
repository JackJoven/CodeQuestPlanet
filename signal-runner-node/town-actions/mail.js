// 归属工单：11 · 阶段 3 集市经济（第 21 课邮局投递；注册：deliver）
(function (root) {
  "use strict";

  const Actions = root.CodeQuestTownActions;

  function manhattan(a, b) {
    return Math.abs(Number(a.x) - Number(b.x)) + Math.abs(Number(a.y) - Number(b.y));
  }

  function compareIds(a, b) {
    const sa = String(a ?? "");
    const sb = String(b ?? "");
    return sa < sb ? -1 : sa > sb ? 1 : 0;
  }

  function findNearbyMailbox(state, ctx) {
    const nova = { x: Number(state?.x), y: Number(state?.y) };
    if (!Number.isInteger(nova.x) || !Number.isInteger(nova.y)) {
      return { nova, mailbox: null };
    }
    const aheadRaw = typeof ctx.worldAhead === "function" ? ctx.worldAhead() : null;
    const ahead = aheadRaw && Number.isFinite(Number(aheadRaw.x)) && Number.isFinite(Number(aheadRaw.y))
      ? { x: Number(aheadRaw.x), y: Number(aheadRaw.y) }
      : null;

    const mailboxes = Array.isArray(state?.town?.mailboxes) ? state.town.mailboxes : [];
    const candidates = [];
    for (const mailbox of mailboxes) {
      if (!mailbox || !mailbox.at) continue;
      const mx = Number(mailbox.at.x);
      const my = Number(mailbox.at.y);
      if (!Number.isInteger(mx) || !Number.isInteger(my)) continue;
      const dist = manhattan(nova, { x: mx, y: my });
      if (dist <= 1) {
        const isAhead = Boolean(ahead && mx === ahead.x && my === ahead.y);
        candidates.push({ mailbox, dist, isAhead });
      }
    }
    if (candidates.length === 0) return { nova, mailbox: null };

    candidates.sort((a, b) => {
      if (a.dist !== b.dist) return a.dist - b.dist;
      if (a.isAhead !== b.isAhead) return a.isAhead ? -1 : 1;
      const aDeliv = Boolean(a.mailbox.delivered);
      const bDeliv = Boolean(b.mailbox.delivered);
      if (aDeliv !== bDeliv) return aDeliv ? 1 : -1;
      return compareIds(a.mailbox.id, b.mailbox.id);
    });

    return { nova, mailbox: candidates[0].mailbox };
  }

  /**
   * Register the deliver([expected]) town action for dropping off a letter at a nearby mailbox.
   */
  Actions.register("deliver", {
    args: [
      { name: "expected", type: "string", optional: true }
    ],
    sensing: false,
    run(state, [expected], ctx) {
      const town = state?.town;
      const { nova, mailbox } = findNearbyMailbox(state, ctx);
      if (!town) {
        ctx.fail("no-town", "当前任务没有启用小镇状态。", { at: nova });
      }

      if (!mailbox) {
        town.lastFailure = { action: "deliver", code: "no-mailbox", at: nova };
        ctx.fail("no-mailbox", "附近没有邮箱可以投递。", { at: nova });
      }

      if (!town.inventory || typeof town.inventory !== "object") {
        town.inventory = { wood: 0, seed: 0, wheat: 0, bread: 0, letter: 0 };
      }

      const mailboxAt = { x: Number(mailbox.at.x), y: Number(mailbox.at.y) };
      const letters = Number(town.inventory.letter ?? 0);
      if (!Number.isFinite(letters) || letters <= 0) {
        const details = {
          mailboxId: mailbox.id,
          address: mailbox.address ?? null,
          at: mailboxAt,
          letters: 0
        };
        town.lastFailure = { action: "deliver", code: "no-letter", ...details };
        ctx.fail("no-letter", "背包里没有信件可以投递。", details);
      }

      town.inventory.letter = letters - 1;
      mailbox.delivered = true;
      if (!Array.isArray(town.deliveries)) {
        town.deliveries = [];
      }

      const hasExpected = expected !== undefined && expected !== null;
      const expectedAddress = hasExpected ? String(expected) : null;
      const matched = hasExpected ? mailbox.address === expectedAddress : null;
      const nextTick = Number(state.ticks || 0) + 1;
      const delivery = {
        mailboxId: mailbox.id,
        address: mailbox.address ?? null,
        expected: expectedAddress,
        matched,
        at: mailboxAt,
        tick: nextTick
      };
      town.deliveries.push(delivery);
      town.lastFailure = null;

      const callLabel = expectedAddress !== null ? `deliver("${expectedAddress}")` : "deliver()";
      const addressLabel = mailbox.address || mailbox.id;
      const mismatchNote = matched === false ? `（订单地址为 ${expectedAddress}）` : "";
      const message = `第 ${ctx.line} 行 ${callLabel}：已向 ${mailbox.id}（${addressLabel}）投递 1 封信${mismatchNote}，剩余信件 ${town.inventory.letter}。`;

      return {
        message,
        town: {
          mailboxId: mailbox.id,
          address: mailbox.address ?? null,
          expected: expectedAddress,
          matched,
          at: mailboxAt,
          tick: nextTick,
          remainingLetters: town.inventory.letter,
          inventory: { ...town.inventory },
          deliveriesCount: town.deliveries.length
        }
      };
    }
  });
})(typeof globalThis !== "undefined" ? globalThis : window);
