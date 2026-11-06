import type {
  DraftStatus,
  Entry,
  EntrySource,
  EntryType,
  Language,
  OnboardingStep,
  ParsedPayload,
  PendingDraft,
  Shop,
} from "@/lib/db/types";

type Row = Record<string, unknown>;

function asString(value: unknown): string {
  return value == null ? "" : String(value);
}

function asNullableString(value: unknown): string | null {
  return value == null ? null : String(value);
}

function asNumber(value: unknown): number {
  if (value == null) return 0;
  const num = Number(value);
  return Number.isFinite(num) ? num : 0;
}

function asNullableNumber(value: unknown): number | null {
  if (value == null) return null;
  const num = Number(value);
  return Number.isFinite(num) ? num : null;
}

function asDate(value: unknown): Date {
  return value instanceof Date ? value : new Date(String(value));
}

function asParsedPayload(value: unknown): ParsedPayload {
  if (typeof value === "string") return JSON.parse(value) as ParsedPayload;
  return (value ?? {}) as ParsedPayload;
}

export function mapShop(row: Row): Shop {
  return {
    id: asString(row.id),
    telegramChatId: asString(row.telegram_chat_id),
    name: asNullableString(row.name),
    language: asString(row.language) as Language,
    onboardingStep: asString(row.onboarding_step) as OnboardingStep,
    createdAt: asDate(row.created_at),
  };
}

export function mapEntry(row: Row): Entry {
  return {
    id: asString(row.id),
    shopId: asString(row.shop_id),
    batchId: asString(row.batch_id),
    type: asString(row.type) as EntryType,
    item: asNullableString(row.item),
    quantity: asNullableNumber(row.quantity),
    amount: asNumber(row.amount),
    partyName: asNullableString(row.party_name),
    note: asNullableString(row.note),
    source: asString(row.source) as EntrySource,
    createdAt: asDate(row.created_at),
  };
}

export function mapDraft(row: Row): PendingDraft {
  return {
    id: asString(row.id),
    shopId: asString(row.shop_id),
    parsedJson: asParsedPayload(row.parsed_json),
    transcript: asNullableString(row.transcript),
    source: asString(row.source) as EntrySource,
    status: asString(row.status) as DraftStatus,
    clarificationQuestion: asNullableString(row.clarification_question),
    clarificationAttempts: asNumber(row.clarification_attempts),
    expiresAt: asDate(row.expires_at),
    createdAt: asDate(row.created_at),
  };
}
