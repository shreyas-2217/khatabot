import type { Shop } from "@/lib/db/types";
import { t } from "@/lib/i18n/messages";
import type { BotContext } from "@/lib/telegram/context";

const UNDO_WINDOW_MS = 24 * 60 * 60 * 1000;

export async function handleConfirmCallback(ctx: BotContext, shop: Shop, data: string): Promise<void> {
  const messages = t(shop.language);
  const separator = data.indexOf(":");
  const prefix = separator === -1 ? data : data.slice(0, separator);
  const argument = separator === -1 ? "" : data.slice(separator + 1);

  if (prefix === "undo_cancel") {
    await ctx.telegram.sendMessage(shop.telegramChatId, messages.kept);
    return;
  }

  if (!argument) return;

  if (prefix === "save") {
    const draft = await ctx.repos.drafts.byId(argument);
    if (!draft || draft.shopId !== shop.id) {
      await ctx.telegram.sendMessage(shop.telegramChatId, messages.noDraft);
      return;
    }
    const result = await ctx.repos.drafts.confirm({ draftId: argument, shopId: shop.id, now: ctx.now() });
    if (result.status === "saved") {
      await ctx.telegram.sendMessage(shop.telegramChatId, messages.saved);
    } else if (result.status === "already_saved") {
      await ctx.telegram.sendMessage(shop.telegramChatId, messages.alreadySaved);
    } else if (result.status === "expired") {
      await ctx.repos.drafts.close({ draftId: argument, shopId: shop.id, status: "expired" });
      await ctx.telegram.sendMessage(shop.telegramChatId, messages.expired);
    } else {
      await ctx.telegram.sendMessage(shop.telegramChatId, messages.noDraft);
    }
    return;
  }

  if (prefix === "cancel" || prefix === "edit") {
    const draft = await ctx.repos.drafts.byId(argument);
    if (!draft || draft.shopId !== shop.id) {
      await ctx.telegram.sendMessage(shop.telegramChatId, messages.noDraft);
      return;
    }
    await ctx.repos.drafts.close({ draftId: argument, shopId: shop.id, status: "cancelled" });
    if (prefix === "edit") {
      await ctx.telegram.sendMessage(shop.telegramChatId, `${messages.cancelled}\n${messages.resend}`);
    } else {
      await ctx.telegram.sendMessage(shop.telegramChatId, messages.cancelled);
    }
    return;
  }

  if (prefix === "undo") {
    const entries = await ctx.repos.entries.batch(shop.id, argument);
    if (entries.length === 0) {
      await ctx.telegram.sendMessage(shop.telegramChatId, messages.nothingToUndo);
      return;
    }
    const cutoff = ctx.now().getTime() - UNDO_WINDOW_MS;
    if (entries.some((entry) => entry.createdAt.getTime() < cutoff)) {
      await ctx.telegram.sendMessage(shop.telegramChatId, messages.undoExpired);
      return;
    }
    await ctx.repos.entries.deleteBatch(shop.id, argument);
    await ctx.telegram.sendMessage(shop.telegramChatId, messages.undone);
  }
}
