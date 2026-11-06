import type { Language } from "@/lib/db/types";
import { t } from "@/lib/i18n/messages";
import type { BotContext } from "@/lib/telegram/context";
import { handleConfirmCallback } from "@/lib/telegram/confirm";
import { handleCommand } from "@/lib/telegram/commands";
import { handleLedgerMessage } from "@/lib/telegram/ledger";
import { handleLanguageCallback, handleOnboardingMessage } from "@/lib/telegram/onboarding";
import { commandOf, type TelegramCallbackQuery, type TelegramUpdate } from "@/lib/telegram/update";

const LANGUAGES: Language[] = ["en", "hi", "kn"];

async function handleCallback(ctx: BotContext, callback: TelegramCallbackQuery): Promise<void> {
  await ctx.telegram.answerCallbackQuery(callback.id).catch(() => {});

  const chat = callback.message?.chat;
  if (!chat || chat.type !== "private") return;
  if (ctx.env.BOT_BLOCKLIST.includes(chat.id)) return;

  const data = callback.data ?? "";
  if (data.startsWith("lang:")) {
    const language = data.slice("lang:".length);
    if (!LANGUAGES.includes(language as Language)) return;
    let shop = await ctx.repos.shops.byChatId(chat.id);
    if (!shop) shop = await ctx.repos.shops.ensure(chat.id);
    await handleLanguageCallback(ctx, shop, language as Language);
    return;
  }

  const shop = await ctx.repos.shops.byChatId(chat.id);
  if (!shop) return;
  await handleConfirmCallback(ctx, shop, data);
}

export function createUpdateHandler(ctx: BotContext): (update: TelegramUpdate) => Promise<void> {
  return async (update: TelegramUpdate) => {
    if (update.callback_query) {
      await handleCallback(ctx, update.callback_query);
      return;
    }

    const message = update.message;
    if (!message) return;
    const chatId = message.chat.id;

    if (message.chat.type !== "private") {
      await ctx.telegram.sendMessage(chatId, t("en").privateOnly).catch(() => {});
      return;
    }

    if (ctx.env.BOT_BLOCKLIST.includes(chatId)) return;

    const command = message.text ? commandOf(message.text) : null;
    if (command) {
      const shop = await ctx.repos.shops.byChatId(chatId);
      await handleCommand(ctx, chatId, command, shop);
      return;
    }

    const shop = await ctx.repos.shops.byChatId(chatId);
    if (!shop) {
      await ctx.telegram.sendMessage(chatId, t("en").startFirst);
      return;
    }

    if (shop.onboardingStep !== "ready") {
      await handleOnboardingMessage(ctx, shop, message);
      return;
    }

    if (message.voice || message.text != null) {
      await handleLedgerMessage(ctx, shop, message);
      return;
    }

    await ctx.telegram.sendMessage(chatId, t(shop.language).mediaOnly);
  };
}
