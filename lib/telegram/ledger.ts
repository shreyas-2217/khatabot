import type { PendingDraft, Shop } from "@/lib/db/types";
import { escapeHtml } from "@/lib/format";
import { t } from "@/lib/i18n/messages";
import { startOfIstDay } from "@/lib/time";
import { ParserError, type AudioInput, type MergeReply, type ParseResult } from "@/lib/parser";
import type { BotContext } from "@/lib/telegram/context";
import { TelegramError, type InlineKeyboardMarkup } from "@/lib/telegram/api";
import { formatConfirmation } from "@/lib/telegram/format";
import { confirmKeyboard } from "@/lib/telegram/keyboards";
import type { TelegramMessage } from "@/lib/telegram/update";
import { readVoice, VoiceTooLargeError } from "@/lib/telegram/voice";
import type { EntrySource } from "@/lib/db/types";

const DRAFT_TTL_MS = 30 * 60 * 1000;

async function respond(
  ctx: BotContext,
  shop: Shop,
  placeholderId: number | undefined,
  text: string,
  replyMarkup?: InlineKeyboardMarkup,
): Promise<number> {
  if (placeholderId != null) {
    try {
      await ctx.telegram.editMessageText(shop.telegramChatId, placeholderId, text, replyMarkup);
      return placeholderId;
    } catch {
      // The placeholder may have been deleted or is too old to edit; send a fresh message instead.
    }
  }
  return ctx.telegram.sendMessage(shop.telegramChatId, text, replyMarkup);
}

async function sendConfirmation(
  ctx: BotContext,
  shop: Shop,
  draft: PendingDraft,
  placeholderId?: number,
): Promise<void> {
  const messages = t(shop.language);
  const startedAt = Date.now();
  try {
    const messageId = await respond(
      ctx,
      shop,
      placeholderId,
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
  placeholderId?: number;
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
    return null;
  }
}

async function applyOutcome(
  ctx: BotContext,
  shop: Shop,
  result: ParseResult,
  { source, existing, now, placeholderId }: OutcomeContext,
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
        if (draft) await sendConfirmation(ctx, shop, draft, placeholderId);
        else await respond(ctx, shop, placeholderId, messages.pleaseWait);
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
      if (draft) await sendConfirmation(ctx, shop, draft, placeholderId);
      else await respond(ctx, shop, placeholderId, messages.pleaseWait);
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
      if (draft) await sendConfirmation(ctx, shop, draft, placeholderId);
      else await respond(ctx, shop, placeholderId, messages.pleaseWait);
      return;
    }

    case "clarify": {
      if (existing) {
        if (existing.clarificationAttempts >= 2) {
          await ctx.repos.drafts.close({ draftId: existing.id, shopId: shop.id, status: "cancelled" });
          await respond(ctx, shop, placeholderId, messages.clarifyGiveUp);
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
        await respond(ctx, shop, placeholderId, escapeHtml(result.outcome.question));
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
      await respond(ctx, shop, placeholderId, draft ? result.outcome.question : messages.pleaseWait);
      return;
    }

    case "empty": {
      if (existing) {
        if (existing.clarificationAttempts >= 2) {
          await ctx.repos.drafts.close({ draftId: existing.id, shopId: shop.id, status: "cancelled" });
          await respond(ctx, shop, placeholderId, messages.clarifyGiveUp);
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
        await respond(ctx, shop, placeholderId, escapeHtml(question));
        return;
      }
      await respond(ctx, shop, placeholderId, messages.emptyParse);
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

  let placeholderId: number | undefined;
  try {
    placeholderId = await ctx.telegram.sendMessage(shop.telegramChatId, messages.reading);
  } catch {
    placeholderId = undefined;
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
      await applyOutcome(ctx, shop, result, { source, existing: open, now, placeholderId });
      return;
    }

    const result =
      source === "voice" && audio
        ? await parser.parseVoice(audio, shop.language)
        : await parser.parseText(text ?? "", shop.language);

    await applyOutcome(ctx, shop, result, { source, existing: null, now, placeholderId });
  } catch (error) {
    const code = error instanceof ParserError ? error.code : "upstream";
    ctx.logger.error("parse", { shopId: shop.id, errorCode: code });
    await respond(ctx, shop, placeholderId, code === "rate_limited" ? messages.rateLimited : messages.parseFailed);
  }
}
