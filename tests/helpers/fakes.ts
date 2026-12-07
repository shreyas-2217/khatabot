import { vi } from "vitest";
import type { Repos } from "@/lib/db/repos";
import { buildCreditBook } from "@/lib/db/credit-book";
import type {
  ConfirmResult,
  CreditBalance,
  CreditBookRow,
  DayPoint,
  DayStats,
  Entry,
  EntryFilters,
  EntryInsertInput,
  EntrySource,
  EntryType,
  ItemPriceWeek,
  Language,
  OnboardingStep,
  ParsedEntry,
  ParsedPayload,
  PendingDraft,
  Shop,
  StoredInsight,
} from "@/lib/db/types";
import { parseEnv } from "@/lib/env";
import { createLogger } from "@/lib/logger";
import type { ParseResult, Parser } from "@/lib/parser";
import { ParserError, type ParserErrorCode } from "@/lib/parser/gemini";
import type { TelegramApi, InlineKeyboardMarkup } from "@/lib/telegram/api";
import type { BotContext } from "@/lib/telegram/context";
import type { TelegramMessage, TelegramUpdate } from "@/lib/telegram/update";
import type { WebhookDeps } from "@/lib/telegram/webhook";
import { addDaysToKey, istDateKey, istDayOfWeek, lastCompletedIstWeekStart } from "@/lib/time";

export interface FakeState {
  shops: Shop[];
  drafts: PendingDraft[];
  entries: Entry[];
  claims: string[];
  summaries: string[];
  insights: StoredInsight[];
}

export type FakeRepos = Repos & { state: FakeState };

const NOW = new Date("2026-11-05T10:00:00+05:30");
const LATER = new Date("2026-11-05T11:00:00+05:30");

function cloneShop(shop: Shop): Shop {
  return { ...shop };
}

export function createFakeRepos(options: { parsedToday?: number } = {}): FakeRepos {
  const state: FakeState = { shops: [], drafts: [], entries: [], claims: [], summaries: [], insights: [] };
  let shopCount = 0;
  let draftCount = 0;
  let entryCount = 0;
  let insightCount = 0;

  const repos = {
    shops: {
      async ensure(chatId: string): Promise<Shop> {
        const existing = state.shops.find((shop) => shop.telegramChatId === chatId);
        if (existing) return cloneShop(existing);
        const shop: Shop = {
          id: `shop-${++shopCount}`,
          telegramChatId: chatId,
          name: null,
          language: "en",
          onboardingStep: "language",
          createdAt: NOW,
        };
        state.shops.push(shop);
        return cloneShop(shop);
      },
      async byChatId(chatId: string): Promise<Shop | null> {
        const shop = state.shops.find((item) => item.telegramChatId === chatId);
        return shop ? cloneShop(shop) : null;
      },
      async byId(id: string): Promise<Shop | null> {
        const shop = state.shops.find((item) => item.id === id);
        return shop ? cloneShop(shop) : null;
      },
      async setLanguage(id: string, language: Language): Promise<void> {
        const shop = state.shops.find((item) => item.id === id);
        if (shop) shop.language = language;
      },
      async setName(id: string, name: string): Promise<void> {
        const shop = state.shops.find((item) => item.id === id);
        if (shop) shop.name = name;
      },
      async setOnboardingStep(id: string, step: OnboardingStep): Promise<void> {
        const shop = state.shops.find((item) => item.id === id);
        if (shop) shop.onboardingStep = step;
      },
      async listReady(): Promise<Shop[]> {
        return state.shops.filter((shop) => shop.onboardingStep === "ready").map(cloneShop);
      },
    },

    drafts: {
      async openByShop(shopId: string): Promise<PendingDraft | null> {
        const draft = state.drafts.find(
          (item) => item.shopId === shopId && (item.status === "clarifying" || item.status === "pending"),
        );
        return draft ? { ...draft } : null;
      },
      async byId(id: string): Promise<PendingDraft | null> {
        const draft = state.drafts.find((item) => item.id === id);
        return draft ? { ...draft } : null;
      },
      async create(input: {
        shopId: string;
        parsed: ParsedPayload;
        transcript: string | null;
        source: EntrySource;
        status: "pending" | "clarifying";
        question: string | null;
        attempts: number;
        expiresAt: Date;
      }): Promise<PendingDraft> {
        const draft: PendingDraft = {
          id: `draft-${++draftCount}`,
          shopId: input.shopId,
          parsedJson: input.parsed,
          transcript: input.transcript,
          source: input.source,
          status: input.status,
          clarificationQuestion: input.question,
          clarificationAttempts: input.attempts,
          expiresAt: input.expiresAt,
          createdAt: NOW,
        };
        state.drafts.push(draft);
        return { ...draft };
      },
      async setClarifying(input: {
        draftId: string;
        shopId: string;
        parsed: ParsedPayload;
        transcript: string | null;
        question: string;
        attempts: number;
        expiresAt: Date;
      }): Promise<void> {
        const draft = state.drafts.find((item) => item.id === input.draftId && item.shopId === input.shopId);
        if (!draft) return;
        draft.parsedJson = input.parsed;
        draft.transcript = input.transcript;
        draft.status = "clarifying";
        draft.clarificationQuestion = input.question;
        draft.clarificationAttempts = input.attempts;
        draft.expiresAt = input.expiresAt;
      },
      async setPending(input: {
        draftId: string;
        shopId: string;
        parsed: ParsedPayload;
        transcript: string | null;
        expiresAt: Date;
      }): Promise<void> {
        const draft = state.drafts.find((item) => item.id === input.draftId && item.shopId === input.shopId);
        if (!draft) return;
        draft.parsedJson = input.parsed;
        draft.transcript = input.transcript;
        draft.status = "pending";
        draft.clarificationQuestion = null;
        draft.expiresAt = input.expiresAt;
      },
      async close(input: { draftId: string; shopId: string; status: "cancelled" | "expired" }): Promise<void> {
        const draft = state.drafts.find((item) => item.id === input.draftId && item.shopId === input.shopId);
        if (!draft) return;
        draft.status = input.status;
        draft.transcript = null;
        draft.clarificationQuestion = null;
      },
      async confirm(input: { draftId: string; shopId: string; now: Date }): Promise<ConfirmResult> {
        const draft = state.drafts.find((item) => item.id === input.draftId && item.shopId === input.shopId);
        if (!draft) return { status: "not_found" };
        if (draft.status === "saved") return { status: "already_saved" };
        if (draft.status === "cancelled") return { status: "cancelled" };
        if (draft.status === "expired") return { status: "expired" };
        if (draft.status !== "pending") return { status: "not_found" };
        if (draft.expiresAt.getTime() <= input.now.getTime()) return { status: "expired" };

        const created: Entry[] = [];
        for (const parsed of draft.parsedJson.entries) {
          if (parsed.amount == null) continue;
          const entry: Entry = {
            id: `entry-${++entryCount}`,
            shopId: draft.shopId,
            batchId: draft.id,
            type: parsed.type,
            item: parsed.item,
            quantity: parsed.quantity,
            amount: parsed.amount,
            partyName: parsed.party_name,
            note: parsed.note,
            source: draft.source,
            createdAt: input.now,
          };
          state.entries.push(entry);
          created.push({ ...entry });
        }
        draft.status = "saved";
        draft.transcript = null;
        return { status: "saved", entries: created };
      },
      async expireStale(now: Date): Promise<number> {
        let count = 0;
        for (const draft of state.drafts) {
          if ((draft.status === "clarifying" || draft.status === "pending") && draft.expiresAt <= now) {
            draft.status = "expired";
            draft.transcript = null;
            count += 1;
          }
        }
        return count;
      },
    },

    entries: {
      async batch(shopId: string, batchId: string): Promise<Entry[]> {
        return state.entries
          .filter((entry) => entry.shopId === shopId && entry.batchId === batchId)
          .map((entry) => ({ ...entry }));
      },
      async latestBatchSince(
        shopId: string,
        since: Date,
      ): Promise<{ batchId: string; entries: Entry[] } | null> {
        const matching = state.entries
          .filter((entry) => entry.shopId === shopId && entry.createdAt.getTime() >= since.getTime())
          .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
        const first = matching[0];
        if (!first) return null;
        return {
          batchId: first.batchId,
          entries: matching.filter((entry) => entry.batchId === first.batchId).map((entry) => ({ ...entry })),
        };
      },
      async deleteBatch(shopId: string, batchId: string): Promise<number> {
        const before = state.entries.length;
        state.entries = state.entries.filter(
          (entry) => !(entry.shopId === shopId && entry.batchId === batchId),
        );
        return before - state.entries.length;
      },
      async dayStats(shopId: string, day: string): Promise<DayStats> {
        const all = state.entries.filter((entry) => entry.shopId === shopId);
        const today = all.filter((entry) => istDateKey(entry.createdAt) === day);
        const sum = (items: Entry[]) => items.reduce((total, entry) => total + entry.amount, 0);
        const sales = sum(today.filter((entry) => entry.type === "sale"));
        const expenses = sum(today.filter((entry) => entry.type === "expense"));
        return {
          sales,
          expenses,
          profit: sales - expenses,
          entryCount: today.length,
          creditGiven: sum(today.filter((entry) => entry.type === "credit_given")),
          creditReceived: sum(today.filter((entry) => entry.type === "credit_received")),
          outstanding:
            sum(all.filter((entry) => entry.type === "credit_given")) -
            sum(all.filter((entry) => entry.type === "credit_received")),
        };
      },
      async daySeries(shopId: string, from: string, to: string): Promise<DayPoint[]> {
        const points: DayPoint[] = [];
        let key = from;
        while (key <= to) {
          const stats = await repos.entries.dayStats(shopId, key);
          points.push({
            date: key,
            sales: stats.sales,
            expenses: stats.expenses,
            profit: stats.profit,
            creditGiven: stats.creditGiven,
            creditReceived: stats.creditReceived,
          });
          key = addDaysToKey(key, 1);
        }
        return points;
      },
      async topItems(shopId: string, from: string, to: string, limit: number) {
        const sales = state.entries.filter((entry) => {
          const key = istDateKey(entry.createdAt);
          return entry.shopId === shopId && entry.type === "sale" && entry.item != null && key >= from && key <= to;
        });
        const groups = new Map<string, { item: string; revenue: number; quantity: number }>();
        for (const entry of sales) {
          const key = (entry.item ?? "").toLowerCase();
          const current = groups.get(key) ?? { item: entry.item ?? "", revenue: 0, quantity: 0 };
          current.revenue += entry.amount;
          current.quantity += entry.quantity ?? 0;
          groups.set(key, current);
        }
        return [...groups.values()].sort((a, b) => b.revenue - a.revenue).slice(0, limit);
      },
      async creditBalances(shopId: string): Promise<CreditBalance[]> {
        const groups = new Map<string, { partyName: string; balance: number }>();
        for (const entry of state.entries) {
          if (entry.shopId !== shopId || entry.partyName == null) continue;
          if (entry.type !== "credit_given" && entry.type !== "credit_received") continue;
          const key = entry.partyName.toLowerCase();
          const current = groups.get(key) ?? { partyName: entry.partyName, balance: 0 };
          current.balance += entry.type === "credit_given" ? entry.amount : -entry.amount;
          groups.set(key, current);
        }
        return [...groups.values()].filter((item) => item.balance > 0).sort((a, b) => b.balance - a.balance);
      },
      async creditBook(shopId: string, now: Date): Promise<CreditBookRow[]> {
        const rows = state.entries
          .filter((entry) => {
            if (entry.shopId !== shopId || entry.partyName == null) return false;
            return entry.type === "credit_given" || entry.type === "credit_received";
          })
          .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime())
          .map((entry) => ({
            partyName: entry.partyName as string,
            type: entry.type as "credit_given" | "credit_received",
            amount: entry.amount,
            createdAt: entry.createdAt,
          }));
        return buildCreditBook(rows, now);
      },
      async weeklyItemPrices(shopId: string, from: string): Promise<ItemPriceWeek[]> {
        const groups = new Map<string, { item: string; weekStart: string; amount: number; quantity: number }>();
        for (const entry of state.entries) {
          if (entry.shopId !== shopId || entry.type !== "sale" || entry.item == null || entry.quantity == null) {
            continue;
          }
          const dayKey = istDateKey(entry.createdAt);
          if (dayKey < from) continue;
          const weekStart = addDaysToKey(dayKey, -istDayOfWeek(entry.createdAt));
          const key = `${entry.item.toLowerCase()}:${weekStart}`;
          const current = groups.get(key) ?? { item: entry.item, weekStart, amount: 0, quantity: 0 };
          current.amount += entry.amount;
          current.quantity += entry.quantity;
          groups.set(key, current);
        }
        return [...groups.values()]
          .map((group) => ({
            item: group.item,
            weekStart: group.weekStart,
            avgPrice: group.quantity > 0 ? group.amount / group.quantity : 0,
          }))
          .sort((a, b) => (a.weekStart < b.weekStart ? -1 : 1));
      },
      async recent(shopId: string, limit: number): Promise<Entry[]> {
        return state.entries
          .filter((entry) => entry.shopId === shopId)
          .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
          .slice(0, limit)
          .map((entry) => ({ ...entry }));
      },
      async range(shopId: string, from: string, to: string): Promise<Entry[]> {
        return state.entries
          .filter((entry) => {
            const key = istDateKey(entry.createdAt);
            return entry.shopId === shopId && key >= from && key <= to;
          })
          .map((entry) => ({ ...entry }));
      },
      async list(shopId: string, filters: EntryFilters): Promise<Entry[]> {
        return state.entries
          .filter((entry) => {
            const key = istDateKey(entry.createdAt);
            return (
              entry.shopId === shopId &&
              key >= filters.from &&
              key <= filters.to &&
              (filters.type == null || entry.type === filters.type)
            );
          })
          .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
          .slice(0, filters.limit ?? 50)
          .map((entry) => ({ ...entry }));
      },
      async insert(input: EntryInsertInput): Promise<Entry> {
        const entry: Entry = {
          id: `entry-${++entryCount}`,
          shopId: input.shopId,
          batchId: `batch-mcp-${entryCount}`,
          type: input.type,
          item: input.item,
          quantity: input.quantity,
          amount: input.amount,
          partyName: input.partyName,
          note: input.note,
          source: input.source ?? "text",
          createdAt: NOW,
        };
        state.entries.push(entry);
        return { ...entry };
      },
      async partyTransactions(shopId: string, partyName: string) {
        return state.entries
          .filter((entry) => {
            if (entry.shopId !== shopId) return false;
            if (entry.type !== "credit_given" && entry.type !== "credit_received") return false;
            return entry.partyName?.toLowerCase() === partyName.toLowerCase();
          })
          .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime())
          .map((entry) => ({
            type: entry.type as "credit_given" | "credit_received",
            amount: entry.amount,
            note: entry.note,
            createdAt: entry.createdAt,
          }));
      },
    },

    updates: {
      async claim(updateId: string): Promise<boolean> {
        if (state.claims.includes(updateId)) return false;
        state.claims.push(updateId);
        return true;
      },
      async countParsedSince(): Promise<number> {
        return options.parsedToday ?? 0;
      },
      deleteOlderThan: vi.fn(async (_days: number) => 0),
    },

    summaries: {
      async claim(shopId: string, date: string): Promise<boolean> {
        const key = `${shopId}:${date}`;
        if (state.summaries.includes(key)) return false;
        state.summaries.push(key);
        return true;
      },
      async release(shopId: string, date: string): Promise<void> {
        const key = `${shopId}:${date}`;
        state.summaries = state.summaries.filter((item) => item !== key);
      },
    },

    insights: {
      async claim(shopId: string, weekStart: string): Promise<{ id: string } | null> {
        const existing = state.insights.find(
          (row) => row.shopId === shopId && row.weekStart === weekStart,
        );
        if (existing) return existing.digest == null ? { id: existing.id } : null;
        const insight: StoredInsight = {
          id: `insight-${++insightCount}`,
          shopId,
          weekStart,
          digest: null,
          keyNumbers: {},
          createdAt: NOW,
        };
        state.insights.push(insight);
        return { id: insight.id };
      },
      async persist(id: string, digest: string, keyNumbers: Record<string, unknown>): Promise<void> {
        const row = state.insights.find((item) => item.id === id);
        if (row) {
          row.digest = digest;
          row.keyNumbers = keyNumbers;
        }
      },
      async release(shopId: string, weekStart: string): Promise<void> {
        state.insights = state.insights.filter(
          (row) => !(row.shopId === shopId && row.weekStart === weekStart),
        );
      },
      async latest(shopId: string, beforeWeekStart: string): Promise<StoredInsight | null> {
        const rows = state.insights
          .filter((row) => row.shopId === shopId && row.weekStart < beforeWeekStart && row.digest != null)
          .sort((a, b) => (a.weekStart < b.weekStart ? 1 : -1));
        return rows[0] ? { ...rows[0] } : null;
      },
      async byWeek(shopId: string, weekStart: string): Promise<StoredInsight | null> {
        const row = state.insights.find((item) => item.shopId === shopId && item.weekStart === weekStart);
        return row ? { ...row } : null;
      },
    },

    ping: vi.fn(async () => {}),
  } satisfies Repos;

  return Object.assign(repos, { state }) as FakeRepos;
}

export interface TelegramCall {
  method: string;
  chatId?: string;
  text?: string;
  replyMarkup?: InlineKeyboardMarkup;
}

export type FakeTelegram = TelegramApi & { calls: TelegramCall[] };

export function createFakeTelegram(): FakeTelegram {
  const calls: TelegramCall[] = [];
  const api = {
    async sendMessage(chatId: string, text: string, replyMarkup?: InlineKeyboardMarkup): Promise<number> {
      calls.push({ method: "sendMessage", chatId, text, replyMarkup });
      return calls.length;
    },
    async editMessageText(chatId: string, _messageId: number, text: string, replyMarkup?: InlineKeyboardMarkup): Promise<void> {
      calls.push({ method: "editMessageText", chatId, text, replyMarkup });
    },
    async answerCallbackQuery(_id: string, text?: string): Promise<void> {
      calls.push({ method: "answerCallbackQuery", text });
    },
    async getFile(_fileId: string): Promise<{ filePath: string; fileSize: number | null }> {
      calls.push({ method: "getFile" });
      return { filePath: "voice.ogg", fileSize: 100 };
    },
    async downloadFile(_filePath: string): Promise<Uint8Array> {
      calls.push({ method: "downloadFile" });
      return new Uint8Array([1, 2, 3]);
    },
    async setWebhook(): Promise<boolean> {
      return true;
    },
    async getWebhookInfo(): Promise<unknown> {
      return {};
    },
  } satisfies TelegramApi;
  return Object.assign(api, { calls });
}

const BASE_ENV = {
  TELEGRAM_BOT_TOKEN: "bot-token",
  TELEGRAM_WEBHOOK_SECRET: "0123456789abcdef",
  GEMINI_API_KEY: "gemini-key",
  DATABASE_URL: "postgres://user:pass@host:6543/db",
  DASHBOARD_LINK_SECRET: "x".repeat(32),
  CRON_SECRET: "0123456789abcdef",
  APP_URL: "https://example.com",
};

export function makeShop(overrides: Partial<Shop> = {}): Shop {
  return {
    id: "shop-1",
    telegramChatId: "99",
    name: "Sharma Kirana",
    language: "en",
    onboardingStep: "ready",
    createdAt: NOW,
    ...overrides,
  };
}

export interface CtxOptions {
  parser?: ParseResult;
  parsedToday?: number;
  parserError?: ParserErrorCode;
}

export function makeCtx(options: CtxOptions = {}) {
  const repos = createFakeRepos({ parsedToday: options.parsedToday });
  const telegram = createFakeTelegram();
  const parserCalls = { text: 0, voice: 0, merge: 0 };
  const env = parseEnv(BASE_ENV);
  const now = () => NOW;

  const defaultResult =
    options.parser ??
    ({
      outcome: {
        kind: "ready",
        entries: [
          { type: "sale", item: "biscuit", quantity: 5, amount: 50, partyName: null, note: null },
        ],
        transcript: null,
      },
      raw: parsedPayload("sale", "biscuit", 50),
    } satisfies ParseResult);

  const parseText = vi.fn(async (): Promise<ParseResult> => {
    parserCalls.text += 1;
    if (options.parserError) throw new ParserError(options.parserError);
    return defaultResult;
  });
  const parseVoice = vi.fn(async (): Promise<ParseResult> => {
    parserCalls.voice += 1;
    if (options.parserError) throw new ParserError(options.parserError);
    return defaultResult;
  });
  const mergeClarification = vi.fn(async (): Promise<ParseResult> => {
    parserCalls.merge += 1;
    if (options.parserError) throw new ParserError(options.parserError);
    return defaultResult;
  });
  const parser: Parser = { parseText, parseVoice, mergeClarification };

  const ctx: BotContext = {
    repos,
    telegram,
    env,
    now,
    logger: createLogger(() => {}),
    parser,
  };

  return { ctx, repos, telegram, parserCalls };
}

export function parsedPayload(
  type: EntryType,
  item: string,
  amount: number,
  overrides: Partial<ParsedPayload> = {},
): ParsedPayload {
  const credit = type === "credit_given" || type === "credit_received";
  return {
    transcript: null,
    language: "en",
    entries: [
      {
        type,
        item: credit ? null : item,
        quantity: type === "sale" ? 5 : null,
        amount,
        party_name: credit ? item : null,
        note: null,
      },
    ],
    confidence: 0.9,
    needs_clarification: false,
    question: null,
    clarification_resolved: false,
    new_message: false,
    ...overrides,
  };
}

export function readyResult(type: EntryType, item: string, amount: number): ParseResult {
  const raw = parsedPayload(type, item, amount);
  const credit = type === "credit_given" || type === "credit_received";
  return {
    raw,
    outcome: {
      kind: "ready",
      entries: [
        {
          type,
          item: credit ? null : item,
          quantity: type === "sale" ? 5 : null,
          amount,
          partyName: credit ? item : null,
          note: null,
        },
      ],
      transcript: null,
    },
  };
}

export function voiceResult(type: EntryType, item: string, amount: number, transcript: string): ParseResult {
  const raw = parsedPayload(type, item, amount, { transcript });
  const credit = type === "credit_given" || type === "credit_received";
  return {
    raw,
    outcome: {
      kind: "ready",
      entries: [
        {
          type,
          item: credit ? null : item,
          quantity: type === "sale" ? 5 : null,
          amount,
          partyName: credit ? item : null,
          note: null,
        },
      ],
      transcript,
    },
  };
}

export function seedPendingDraft(
  repos: FakeRepos,
  shop: Shop,
  type: EntryType,
  item: string,
  amount: number,
  source: EntrySource = "text",
  transcript: string | null = null,
): PendingDraft {
  const parsed = parsedPayload(type, item, amount, { transcript });
  const draft: PendingDraft = {
    id: `draft-seed-${repos.state.drafts.length + 1}`,
    shopId: shop.id,
    parsedJson: parsed,
    transcript,
    source,
    status: "pending",
    clarificationQuestion: null,
    clarificationAttempts: 0,
    expiresAt: LATER,
    createdAt: NOW,
  };
  repos.state.drafts.push(draft);
  return { ...draft };
}

export function seedBatch(repos: FakeRepos, shop: Shop, count: number): string {
  const batchId = "batch-1";
  for (let index = 0; index < count; index += 1) {
    repos.state.entries.push({
      id: `seeded-${index}`,
      shopId: shop.id,
      batchId,
      type: "sale",
      item: `item-${index}`,
      quantity: 1,
      amount: 10,
      partyName: null,
      note: null,
      source: "text",
      createdAt: NOW,
    });
  }
  return batchId;
}

export function makeEntry(overrides: Partial<Entry> = {}): Entry {
  return {
    id: "entry-1",
    shopId: "shop-1",
    batchId: "batch-1",
    type: "sale",
    item: "tea",
    quantity: 1,
    amount: 20,
    partyName: null,
    note: null,
    source: "text",
    createdAt: NOW,
    ...overrides,
  };
}

let updateCounter = 100;

export function messageUpdate(text: string): TelegramUpdate {
  updateCounter += 1;
  return {
    update_id: String(updateCounter),
    message: {
      message_id: updateCounter,
      chat: { id: "99", type: "private" },
      text,
    },
  };
}

export const textMessage = (text: string): TelegramMessage => messageUpdate(text).message!;

export function callbackUpdate(data: string): TelegramUpdate {
  updateCounter += 1;
  return {
    update_id: String(updateCounter),
    callback_query: {
      id: `callback-${updateCounter}`,
      data,
      message: { message_id: updateCounter, chat: { id: "99", type: "private" } },
    },
  };
}

export function voiceMessage(): TelegramMessage {
  return {
    message_id: updateCounter + 1,
    chat: { id: "99", type: "private" },
    voice: { file_id: "voice-file", duration: 3, file_size: 100, mime_type: "audio/ogg" },
  };
}

export function updateBody(updateId: string | number): TelegramUpdate {
  return {
    update_id: String(updateId),
    message: {
      message_id: 1,
      chat: { id: "99", type: "private" },
      text: "/start",
    },
  };
}

export function makeWebhookDeps(): WebhookDeps & {
  repos: FakeRepos;
  queued: Array<() => Promise<void>>;
} {
  const repos = createFakeRepos();
  const queued: Array<() => Promise<void>> = [];
  return {
    env: parseEnv(BASE_ENV),
    repos,
    queued,
    after: (task) => queued.push(task),
    handler: vi.fn(async () => {}),
    logger: createLogger(() => {}),
  };
}

export function makeCronDeps(options: {
  shops: number;
  alreadyClaimed?: number;
  failSend?: boolean;
}) {
  const repos = createFakeRepos();
  const dateKey = istDateKey(NOW);
  for (let index = 0; index < options.shops; index += 1) {
    repos.state.shops.push(
      makeShop({ id: `shop-${index + 1}`, telegramChatId: String(100 + index) }),
    );
  }
  for (let index = 0; index < (options.alreadyClaimed ?? 0); index += 1) {
    repos.state.summaries.push(`shop-${index + 1}:${dateKey}`);
  }

  const telegram = createFakeTelegram();
  if (options.failSend) {
    telegram.sendMessage = vi.fn(async () => {
      throw new Error("send failed");
    });
  }

  const originalRelease = repos.summaries.release.bind(repos.summaries);
  repos.summaries.release = vi.fn(originalRelease);

  return {
    repos,
    telegram,
    logger: createLogger(() => {}),
    now: () => NOW,
  };
}

export function makeWeeklyCronDeps(options: {
  shops: number;
  alreadyClaimed?: number;
  failSend?: boolean;
}) {
  const repos = createFakeRepos();
  const weekStart = lastCompletedIstWeekStart(NOW);
  for (let index = 0; index < options.shops; index += 1) {
    repos.state.shops.push(
      makeShop({ id: `shop-${index + 1}`, telegramChatId: String(100 + index) }),
    );
  }
  for (let index = 0; index < (options.alreadyClaimed ?? 0); index += 1) {
    // A stored digest for this week blocks a re-claim.
    repos.state.insights.push({
      id: `stored-${index + 1}`,
      shopId: `shop-${index + 1}`,
      weekStart,
      digest: "stored weekly digest",
      keyNumbers: {},
      createdAt: NOW,
    });
  }

  const telegram = createFakeTelegram();
  if (options.failSend) {
    telegram.sendMessage = vi.fn(async () => {
      throw new Error("send failed");
    });
  }

  const originalPersist = repos.insights.persist.bind(repos.insights);
  repos.insights.persist = vi.fn(originalPersist);
  const originalInsightRelease = repos.insights.release.bind(repos.insights);
  repos.insights.release = vi.fn(originalInsightRelease);

  return {
    repos,
    telegram,
    logger: createLogger(() => {}),
    now: () => NOW,
  };
}

export function makeParsedEntry(overrides: Partial<ParsedEntry> = {}): ParsedEntry {
  return {
    type: "sale",
    item: "tea",
    quantity: 1,
    amount: 10,
    party_name: null,
    note: null,
    ...overrides,
  };
}
