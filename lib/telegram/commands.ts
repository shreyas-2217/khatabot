import type { Language, PartyTransaction, Shop } from "@/lib/db/types";
import { buildDashboardUrl, signDashboardToken } from "@/lib/dashboard/token";
import { escapeHtml, fill, formatMoney } from "@/lib/format";
import { composeWeeklyInsight } from "@/lib/insights/compose";
import { t } from "@/lib/i18n/messages";
import { buildDaySummary } from "@/lib/summary/build";
import { addDaysToKey, formatDateKey, istDateKey, lastCompletedIstWeekStart, startOfIstMonth } from "@/lib/time";
import type { BotContext } from "@/lib/telegram/context";
import { formatUndoPreview } from "@/lib/telegram/format";
import { dashboardKeyboard, languageKeyboard, undoKeyboard } from "@/lib/telegram/keyboards";

const UNDO_WINDOW_MS = 24 * 60 * 60 * 1000;

async function sendRangeSummary(
  ctx: BotContext,
  shop: Shop,
  fromKey: string,
  toKey: string,
  title: string,
): Promise<void> {
  const messages = t(shop.language);
  const series = await ctx.repos.entries.daySeries(shop.id, fromKey, toKey);
  const topItems = await ctx.repos.entries.topItems(shop.id, fromKey, toKey, 3);

  const totals = series.reduce(
    (acc, day) => ({
      sales: acc.sales + day.sales,
      expenses: acc.expenses + day.expenses,
      creditGiven: acc.creditGiven + day.creditGiven,
      creditReceived: acc.creditReceived + day.creditReceived,
    }),
    { sales: 0, expenses: 0, creditGiven: 0, creditReceived: 0 },
  );

  const header = `📒 ${escapeHtml(shop.name ?? messages.shopFallback)} — ${title}`;
  const dateRange = `${formatDateKey(fromKey)} – ${formatDateKey(toKey)}`;

  if (totals.sales === 0 && totals.expenses === 0 && totals.creditGiven === 0) {
    await ctx.telegram.sendMessage(shop.telegramChatId, `${header}\n${dateRange}\n\n${messages.noTransactions}`);
    return;
  }

  const lines = [
    header,
    dateRange,
    `${messages.sales}: ${formatMoney(totals.sales)}`,
    `${messages.expenses}: ${formatMoney(totals.expenses)}`,
    `${messages.profit}: ${formatMoney(totals.sales - totals.expenses)}`,
  ];

  if (topItems.length > 0) {
    const items = topItems.map((item) => `${escapeHtml(item.item)} (${formatMoney(item.revenue)})`).join(", ");
    lines.push(`${messages.topItems}: ${items}`);
  }

  lines.push(`${messages.creditGivenToday}: ${formatMoney(totals.creditGiven)}`);
  await ctx.telegram.sendMessage(shop.telegramChatId, lines.join("\n"));
}

function formatPartyStatement(
  transactions: PartyTransaction[],
  partyName: string,
  language: Language,
): string {
  const messages = t(language);
  const header = fill(messages.partyStatement, { party: escapeHtml(partyName) });

  if (transactions.length === 0) {
    return fill(messages.partyNotFound, { party: escapeHtml(partyName) });
  }

  let runningBalance = 0;
  const lines: string[] = [`📋 ${header}`, ""];

  for (const tx of transactions) {
    const date = formatDateKey(tx.createdAt.toISOString().slice(0, 10));
    if (tx.type === "credit_given") {
      runningBalance += tx.amount;
      lines.push(`${date}: ${messages.creditGiven} ${formatMoney(tx.amount)}`);
    } else {
      runningBalance -= tx.amount;
      lines.push(`${date}: ${messages.creditReceived} ${formatMoney(tx.amount)}`);
    }
    if (tx.note) {
      lines.push(`  ↳ ${escapeHtml(tx.note)}`);
    }
  }

  lines.push("");
  lines.push(`${messages.outstanding}: ${formatMoney(runningBalance)}`);
  return lines.join("\n");
}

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

  if (command === "/lastweek") {
    const now = ctx.now();
    const toKey = istDateKey(now);
    const fromKey = addDaysToKey(toKey, -6);
    await sendRangeSummary(ctx, shop, fromKey, toKey, messages.lastWeekTitle);
    return;
  }

  if (command === "/thismonth") {
    const now = ctx.now();
    const toKey = istDateKey(now);
    const fromKey = startOfIstMonth(now);
    await sendRangeSummary(ctx, shop, fromKey, toKey, messages.thisMonthTitle);
    return;
  }

  if (command === "/weekly") {
    // Read-only: resend the cron's stored digest when it exists, otherwise
    // build fresh without claiming or persisting anything.
    const weekStart = lastCompletedIstWeekStart(ctx.now());
    const stored = await ctx.repos.insights.byWeek(shop.id, weekStart);
    if (stored?.digest) {
      await ctx.telegram.sendMessage(shop.telegramChatId, stored.digest);
      return;
    }
    const { digest } = await composeWeeklyInsight(ctx.repos, shop, ctx.now());
    await ctx.telegram.sendMessage(shop.telegramChatId, digest);
    return;
  }

  if (command.startsWith("/party")) {
    const partyName = command.slice("/party".length).trim();
    if (!partyName) {
      await ctx.telegram.sendMessage(chatId, fill(messages.partyNotFound, { party: "" }));
      return;
    }
    const transactions = await ctx.repos.entries.partyTransactions(shop.id, partyName);
    const statement = formatPartyStatement(transactions, partyName, shop.language);
    await ctx.telegram.sendMessage(chatId, statement);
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
