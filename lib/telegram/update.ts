import { z } from "zod";
import type { UpdateKind } from "@/lib/db/types";

const idSchema = z.union([z.string(), z.number()]).transform((value) => String(value));

const chatSchema = z.object({
  id: idSchema,
  type: z.string(),
});

const voiceSchema = z.object({
  file_id: z.string(),
  duration: z.number().optional(),
  file_size: z.number().optional(),
  mime_type: z.string().optional(),
});

const messageSchema = z.object({
  message_id: z.number(),
  chat: chatSchema,
  text: z.string().optional(),
  voice: voiceSchema.optional(),
});

const callbackSchema = z.object({
  id: z.string(),
  data: z.string().optional(),
  message: z
    .object({
      message_id: z.number(),
      chat: chatSchema,
    })
    .optional(),
});

const updateSchema = z.object({
  update_id: idSchema,
  message: messageSchema.optional(),
  callback_query: callbackSchema.optional(),
});

export type TelegramChat = z.infer<typeof chatSchema>;
export type TelegramVoice = z.infer<typeof voiceSchema>;
export type TelegramMessage = z.infer<typeof messageSchema>;
export type TelegramCallbackQuery = z.infer<typeof callbackSchema>;
export type TelegramUpdate = z.infer<typeof updateSchema>;

export function parseUpdate(raw: unknown): TelegramUpdate | null {
  const result = updateSchema.safeParse(raw);
  if (!result.success) return null;
  const update = result.data;
  if (!update.message && !update.callback_query) return null;
  return update;
}

export function classifyUpdate(update: TelegramUpdate): UpdateKind {
  if (update.callback_query) return "callback";
  const message = update.message;
  if (!message) return "other";
  if (message.voice) return "voice";
  if (message.text?.trim().startsWith("/")) return "command";
  if (message.text != null) return "text";
  return "other";
}

export function chatIdForUpdate(update: TelegramUpdate): string | null {
  if (update.message) return update.message.chat.id;
  if (update.callback_query?.message) return update.callback_query.message.chat.id;
  return null;
}

export function commandOf(text: string): string | null {
  const trimmed = text.trim();
  if (!trimmed.startsWith("/")) return null;
  const token = trimmed.split(/\s+/)[0];
  const withoutBot = token.split("@")[0];
  return withoutBot.toLowerCase();
}
