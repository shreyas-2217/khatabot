import type { PendingDraft, Shop } from "@/lib/db/types";
import { escapeHtml } from "@/lib/format";
import { t } from "@/lib/i18n/messages";
import { startOfIstDay } from "@/lib/time";
import { ParserError, type AudioInput, type MergeReply, type ParseResult } from "@/lib/parser";
import type { BotContext } from "@/lib/telegram/context";
import { TelegramError } from "@/lib/telegram/api";
import { formatConfirmation } from "@/lib/telegram/format";
import { confirmKeyboard } from "@/lib/telegram/keyboards";
import type { TelegramMessage } from "@/lib/telegram/update";
import { readVoice, VoiceTooLargeError } from "@/lib/telegram/voice";
import type { EntrySource } from "@/lib/db/types";

const DRAFT_TTL_MS = 30 * 60 * 1000;

async function sendConfirmation(ctx: BotContext, shop: Shop, draft: PendingDraft): Promise<void> {
  const messages = t(shop.language);
  const startedAt = Date.now();
  try {
    const messageId = await ctx.telegram.sendMessage(
      shop.telegramChatId,
      formatConfirmation(draft, shop.language),
      confirmKeyboard(draft.id, { save: messages.save, edit: messages.edit, cancel: messages.cancel }),
    );
    ctx.logger.info("confirmation_sent", {
      shopId: shop.id,
      chatId: shop.telegramChatId,
      latencyMs: Date.now() - startedAt,
      count: messageId,
    });
  } catch (error) {
    ctx.logger.error("confirmation_failed", {
      shopId: shop.id,
      chatId: shop.telegramChatId,
      latencyMs: Date.now() - startedAt,
      errorCode: error instanceof TelegramError ? `telegram_${error.status}` : "network",
    });
    throw error;
  }
}

interface OutcomeContext {
  source: EntrySource;
  existing: PendingDraft | null;
  now: Date;
}

async function createDraft(
  ctx: BotContext,
  shop: Shop,
  input: Parameters<BotContext["repos"]["drafts"]["create"]>[0],
): Promise<PendingDraft | null> {
  try {
    return await ctx.repos.drafts.create(input);
  } catch {
    ctx.logger.error("draft", { shopId: shop.id, errorCode: "draft_race" });
    await ctx.telegram.sendMessage(shop.telegramChatId, t(shop.language).pleaseWait);
    return null;
  }
}

async function applyOutcome(
  ctx: BotContext,
  shop: Shop,
  result: ParseResult,
  { source, existing, now }: OutcomeContext,
): Promise<void> {
  const messages = t(shop.language);
  const expiresAt = new Date(now.getTime() + DRAFT_TTL_MS);
  const transcript = result.raw.transcript ?? existing?.transcript ?? null;

  switch (result.outcome.kind) {
    case "ready": {
      if (existing) {
        await ctx.repos.drafts.setPending({
          draftId: existing.id,
          shopId: shop.id,
          parsed: result.raw,
          transcript,
          expiresAt,
        });
        const draft = await ctx.repos.drafts.byId(existing.id);
        if (draft) await sendConfirmation(ctx, shop, draft);
        return;
      }
      const draft = await createDraft(ctx, shop, {
        shopId: shop.id,
        parsed: result.raw,
        transcript,
        source,
        status: "pending",
        question: null,
        attempts: 0,
        expiresAt,
      });
      if (draft) await sendConfirmation(ctx, shop, draft);
      return;
    }

    case "new_message": {
      if (existing) {
        await ctx.repos.drafts.close({ draftId: existing.id, shopId: shop.id, status: "cancelled" });
      }
      const draft = await createDraft(ctx, shop, {
        shopId: shop.id,
        parsed: result.raw,
        transcript: result.raw.transcript ?? null,
        source,
        status: "pending",
        question: null,
        attempts: 0,
        expiresAt,
      });
      if (draft) await sendConfirmation(ctx, shop, draft);
      return;
    }

    case "clarify": {
      if (existing) {
        if (existing.clarificationAttempts >= 2) {
          await ctx.repos.drafts.close({ draftId: existing.id, shopId: shop.id, status: "cancelled" });
          await ctx.telegram.sendMessage(shop.telegramChatId, messages.clarifyGiveUp);
          return;
        }
        const attempts = existing.clarificationAttempts + 1;
        await ctx.repos.drafts.setClarifying({
          draftId: existing.id,
          shopId: shop.id,
          parsed: result.raw,
          transcript,
          question: result.outcome.question,
          attempts,
          expiresAt,
        });
        await ctx.telegram.sendMessage(shop.telegramChatId, escapeHtml(result.outcome.question));
        return;
      }
      const draft = await createDraft(ctx, shop, {
        shopId: shop.id,
        parsed: result.raw,
        transcript,
        source,
        status: "clarifying",
        question: result.outcome.question,
        attempts: 1,
        expiresAt,
      });
      if (draft) await ctx.telegram.sendMessage(shop.telegramChatId, result.outcome.question);
      return;
    }

    case "empty": {
      if (existing) {
        if (existing.clarificationAttempts >= 2) {
          await ctx.repos.drafts.close({ draftId: existing.id, shopId: shop.id, status: "cancelled" });
          await ctx.telegram.sendMessage(shop.telegramChatId, messages.clarifyGiveUp);
          return;
        }
        const question = existing.clarificationQuestion ?? messages.emptyParse;
        await ctx.repos.drafts.setClarifying({
          draftId: existing.id,
          shopId: shop.id,
          parsed: result.raw,
          transcript,
          question,
          attempts: existing.clarificationAttempts + 1,
          expiresAt,
        });
        await ctx.telegram.sendMessage(shop.telegramChatId, escapeHtml(question));
        return;
      }
      await ctx.telegram.sendMessage(shop.telegramChatId, messages.emptyParse);
      return;
    }
  }
}

export async function handleLedgerMessage(
  ctx: BotContext,
  shop: Shop,
  message: TelegramMessage,
): Promise<void> {
  const now = ctx.now();
  const messages = t(shop.language);

  const usedToday = await ctx.repos.updates.countParsedSince(shop.telegramChatId, startOfIstDay(now));
  if (usedToday > ctx.env.PER_CHAT_DAILY_LIMIT) {
    await ctx.telegram.sendMessage(
      shop.telegramChatId,
      messages.limitReached.replace("{limit}", String(ctx.env.PER_CHAT_DAILY_LIMIT)),
    );
    return;
  }

  const parser = ctx.parser;
  if (!parser) {
    await ctx.telegram.sendMessage(shop.telegramChatId, messages.comingSoon);
    return;
  }

  let source: EntrySource;
  let mergeReply: MergeReply;
  let text: string | null = null;
  let audio: AudioInput | null = null;

  if (message.voice) {
    source = "voice";
    try {
      audio = await readVoice(ctx, message.voice);
      mergeReply = { kind: "voice", audio };
    } catch (error) {
      await ctx.telegram.sendMessage(
        shop.telegramChatId,
        error instanceof VoiceTooLargeError ? messages.voiceTooLarge : messages.voiceFailed,
      );
      return;
    }
  } else if (message.text != null) {
    source = "text";
    text = message.text;
    mergeReply = { kind: "text", text };
  } else {
    await ctx.telegram.sendMessage(shop.telegramChatId, messages.mediaOnly);
    return;
  }

  let open = await ctx.repos.drafts.openByShop(shop.id);
  if (open && open.expiresAt.getTime() <= now.getTime()) {
    await ctx.repos.drafts.close({ draftId: open.id, shopId: shop.id, status: "expired" });
    open = null;
  }

  if (open?.status === "pending") {
    await ctx.repos.drafts.close({ draftId: open.id, shopId: shop.id, status: "cancelled" });
    await ctx.telegram.sendMessage(shop.telegramChatId, messages.discardedDraft);
    open = null;
  }

  try {
    if (open?.status === "clarifying") {
      const result = await parser.mergeClarification({
        partial: open.parsedJson.entries,
        question: open.clarificationQuestion ?? "",
        reply: mergeReply,
        shopLanguage: shop.language,
        attempts: open.clarificationAttempts,
      });
      await applyOutcome(ctx, shop, result, { source, existing: open, now });
      return;
    }

    const result =
      source === "voice" && audio
        ? await parser.parseVoice(audio, shop.language)
        : await parser.parseText(text ?? "", shop.language);

    await applyOutcome(ctx, shop, result, { source, existing: null, now });
  } catch (error) {
    const code = error instanceof ParserError ? error.code : "upstream";
    ctx.logger.error("parse", { shopId: shop.id, errorCode: code });
    await ctx.telegram.sendMessage(
      shop.telegramChatId,
      code === "rate_limited" ? messages.rateLimited : messages.parseFailed,
    );
  }
}
