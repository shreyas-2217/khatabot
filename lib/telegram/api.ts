export interface InlineKeyboardButton {
  text: string;
  callback_data?: string;
  url?: string;
}

export interface InlineKeyboardMarkup {
  inline_keyboard: InlineKeyboardButton[][];
}

export class TelegramError extends Error {
  status: number;
  code: string;

  constructor(status: number, code: string) {
    super(`Telegram request failed (${status} ${code})`);
    this.name = "TelegramError";
    this.status = status;
    this.code = code;
  }
}

export interface TelegramApi {
  sendMessage(chatId: string, text: string, replyMarkup?: InlineKeyboardMarkup): Promise<number>;
  editMessageText(
    chatId: string,
    messageId: number,
    text: string,
    replyMarkup?: InlineKeyboardMarkup,
  ): Promise<void>;
  answerCallbackQuery(id: string, text?: string): Promise<void>;
  getFile(fileId: string): Promise<{ filePath: string; fileSize: number | null }>;
  downloadFile(filePath: string): Promise<Uint8Array>;
  setWebhook(url: string, secret: string): Promise<boolean>;
  getWebhookInfo(): Promise<unknown>;
}

interface TelegramResponse<T> {
  ok: boolean;
  result?: T;
  description?: string;
  error_code?: number;
}

const CALL_TIMEOUT_MS = 8_000;
const CALL_ATTEMPTS = 2;

export function createTelegramApi(token: string, fetchImpl: typeof fetch = fetch): TelegramApi {
  const apiBase = `https://api.telegram.org/bot${token}`;
  const fileBase = `https://api.telegram.org/file/bot${token}`;

  async function post(url: string, body: string): Promise<Response> {
    let lastError: unknown;
    for (let attempt = 1; attempt <= CALL_ATTEMPTS; attempt += 1) {
      try {
        return await fetchImpl(url, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body,
          signal: AbortSignal.timeout(CALL_TIMEOUT_MS),
        });
      } catch (error) {
        lastError = error;
      }
    }
    throw lastError instanceof Error ? lastError : new Error("telegram_unreachable");
  }

  async function call<T>(method: string, body: Record<string, unknown> = {}): Promise<T> {
    const response = await post(`${apiBase}/${method}`, JSON.stringify(body));
    const payload = (await response.json().catch(() => null)) as TelegramResponse<T> | null;
    if (!response.ok || !payload?.ok) {
      throw new TelegramError(response.status, String(payload?.error_code ?? payload?.description ?? "error"));
    }
    return payload.result as T;
  }

  return {
    async sendMessage(chatId, text, replyMarkup) {
      const result = await call<{ message_id: number }>("sendMessage", {
        chat_id: chatId,
        text,
        parse_mode: "HTML",
        ...(replyMarkup ? { reply_markup: replyMarkup } : {}),
      });
      return result.message_id;
    },
    async editMessageText(chatId, messageId, text, replyMarkup) {
      await call("editMessageText", {
        chat_id: chatId,
        message_id: messageId,
        text,
        parse_mode: "HTML",
        ...(replyMarkup ? { reply_markup: replyMarkup } : { reply_markup: { inline_keyboard: [] } }),
      });
    },
    async answerCallbackQuery(id, text) {
      await call("answerCallbackQuery", { callback_query_id: id, ...(text ? { text } : {}) });
    },
    async getFile(fileId) {
      const result = await call<{ file_path?: string; file_size?: number }>("getFile", { file_id: fileId });
      if (!result.file_path) throw new TelegramError(500, "missing_file_path");
      return { filePath: result.file_path, fileSize: result.file_size ?? null };
    },
    async downloadFile(filePath) {
      const response = await fetchImpl(`${fileBase}/${filePath}`);
      if (!response.ok) throw new TelegramError(response.status, "download_failed");
      return new Uint8Array(await response.arrayBuffer());
    },
    async setWebhook(url, secret) {
      const result = await call<boolean>("setWebhook", {
        url,
        secret_token: secret,
        allowed_updates: ["message", "callback_query"],
        drop_pending_updates: false,
      });
      return result === true;
    },
    async getWebhookInfo() {
      return call("getWebhookInfo");
    },
  };
}
