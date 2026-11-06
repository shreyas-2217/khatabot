import type { Language, Shop } from "@/lib/db/types";
import { escapeHtml, fill } from "@/lib/format";
import { t } from "@/lib/i18n/messages";
import type { BotContext } from "@/lib/telegram/context";
import { languageKeyboard } from "@/lib/telegram/keyboards";
import type { TelegramMessage } from "@/lib/telegram/update";

export async function handleOnboardingMessage(
  ctx: BotContext,
  shop: Shop,
  message: TelegramMessage,
): Promise<void> {
  const messages = t(shop.language);

  if (shop.onboardingStep === "language") {
    await ctx.telegram.sendMessage(shop.telegramChatId, messages.languagePrompt, languageKeyboard());
    return;
  }

  if (shop.onboardingStep === "name") {
    const name = message.text?.trim() ?? "";
    if (message.voice || name.length === 0) {
      await ctx.telegram.sendMessage(shop.telegramChatId, messages.namePrompt);
      return;
    }
    if (name.length > 80) {
      await ctx.telegram.sendMessage(shop.telegramChatId, messages.nameTooLong);
      return;
    }
    await ctx.repos.shops.setName(shop.id, name);
    await ctx.repos.shops.setOnboardingStep(shop.id, "ready");
    await ctx.telegram.sendMessage(
      shop.telegramChatId,
      `${fill(messages.welcome, { name: escapeHtml(name) })}\n\n${messages.examples}`,
    );
  }
}

export async function handleLanguageCallback(
  ctx: BotContext,
  shop: Shop,
  language: Language,
): Promise<void> {
  await ctx.repos.shops.setLanguage(shop.id, language);
  const messages = t(language);

  if (shop.onboardingStep === "language") {
    await ctx.repos.shops.setOnboardingStep(shop.id, "name");
    await ctx.telegram.sendMessage(shop.telegramChatId, messages.namePrompt);
    return;
  }

  await ctx.telegram.sendMessage(shop.telegramChatId, messages.languageUpdated);
}
