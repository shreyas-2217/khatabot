import type { Shop } from "@/lib/db/types";
import { buildDashboardUrl, signDashboardToken } from "@/lib/dashboard/token";
import { escapeHtml, fill } from "@/lib/format";
import { t } from "@/lib/i18n/messages";
import { buildDaySummary } from "@/lib/summary/build";
import { istDateKey } from "@/lib/time";
import type { BotContext } from "@/lib/telegram/context";
import { formatUndoPreview } from "@/lib/telegram/format";
import { dashboardKeyboard, languageKeyboard, undoKeyboard } from "@/lib/telegram/keyboards";

const UNDO_WINDOW_MS = 24 * 60 * 60 * 1000;

async function sendSummary(ctx: BotContext, shop: Shop, prefix: string | null): Promise<void> {
  const now = ctx.now();
  const dayKey = istDateKey(now);
  const stats = await ctx.repos.entries.dayStats(shop.id, dayKey);
  const topItems = await ctx.repos.entries.topItems(shop.id, dayKey, dayKey, 3);
  const summary = buildDaySummary({
    shopName: shop.name,
    dateKey: dayKey,
    stats,
    topItems,
    language: shop.language,
  });
  await ctx.telegram.sendMessage(shop.telegramChatId, prefix ? `${prefix}\n\n${summary}` : summary);
}

export async function handleCommand(
  ctx: BotContext,
  chatId: string,
  command: string,
  shop: Shop | null,
): Promise<void> {
  const messages = t(shop?.language ?? "en");

  if (command === "/start") {
    const current = shop ?? (await ctx.repos.shops.ensure(chatId));
    const currentMessages = t(current.language);
    if (current.onboardingStep === "ready") {
      await ctx.telegram.sendMessage(chatId, currentMessages.welcomeBack);
      return;
    }
    if (current.onboardingStep === "name") {
      await ctx.telegram.sendMessage(chatId, currentMessages.namePrompt);
      return;
    }
    await ctx.telegram.sendMessage(chatId, currentMessages.languagePrompt, languageKeyboard());
    return;
  }

  if (command === "/help") {
    const text = shop
      ? `${messages.help}\n\n${messages.examples}`
      : `${messages.help}\n\n${messages.examples}\n\n${messages.startFirst}`;
    await ctx.telegram.sendMessage(chatId, text);
    return;
  }

  if (command === "/language") {
    await ctx.telegram.sendMessage(chatId, messages.languagePrompt, languageKeyboard());
    return;
  }

  if (!shop) {
    await ctx.telegram.sendMessage(chatId, messages.startFirst);
    return;
  }

  if (shop.onboardingStep !== "ready") {
    await ctx.telegram.sendMessage(chatId, messages.startFirst);
    return;
  }

  if (command === "/cancel") {
    const open = await ctx.repos.drafts.openByShop(shop.id);
    if (!open) {
      await ctx.telegram.sendMessage(chatId, messages.noDraft);
      return;
    }
    await ctx.repos.drafts.close({ draftId: open.id, shopId: shop.id, status: "cancelled" });
    await ctx.telegram.sendMessage(chatId, messages.cancelled);
    return;
  }

  if (command === "/undo") {
    const since = new Date(ctx.now().getTime() - UNDO_WINDOW_MS);
    const latest = await ctx.repos.entries.latestBatchSince(shop.id, since);
    if (!latest) {
      await ctx.telegram.sendMessage(chatId, messages.nothingToUndo);
      return;
    }
    await ctx.telegram.sendMessage(
      chatId,
      formatUndoPreview(latest.entries, shop.language),
      undoKeyboard(latest.batchId, { undo: messages.undo, cancel: messages.keep }),
    );
    return;
  }

  if (command === "/today") {
    await sendSummary(ctx, shop, messages.todayTitle);
    return;
  }

  if (command === "/summary") {
    await sendSummary(ctx, shop, messages.summaryTitle);
    return;
  }

  if (command === "/dashboard") {
    const token = signDashboardToken(shop.id, ctx.now(), ctx.env.DASHBOARD_LINK_SECRET);
    const url = buildDashboardUrl(ctx.env.APP_URL, token);
    await ctx.telegram.sendMessage(
      chatId,
      fill(messages.dashboardLink, { url: escapeHtml(url) }),
      dashboardKeyboard(url, messages.dashboardButton),
    );
    return;
  }

  await ctx.telegram.sendMessage(chatId, messages.unknownCommand);
}
