export type Language = "en" | "hi" | "kn";
export type OnboardingStep = "language" | "name" | "ready";
export type EntryType = "sale" | "expense" | "credit_given" | "credit_received";
export type EntrySource = "text" | "voice";
export type DraftStatus = "clarifying" | "pending" | "saved" | "cancelled" | "expired";
export type UpdateKind = "text" | "voice" | "command" | "callback" | "other";

export interface Shop {
  id: string;
  telegramChatId: string;
  name: string | null;
  language: Language;
  onboardingStep: OnboardingStep;
  createdAt: Date;
}

export interface ParsedEntry {
  type: EntryType;
  item: string | null;
  quantity: number | null;
  amount: number | null;
  party_name: string | null;
  note: string | null;
}

export interface ParsedPayload {
  transcript: string | null;
  language: Language | "mixed" | "unknown";
  entries: ParsedEntry[];
  confidence: number;
  needs_clarification: boolean;
  question: string | null;
  clarification_resolved: boolean;
  new_message: boolean;
}

export interface LedgerEntry {
  type: EntryType;
  item: string | null;
  quantity: number | null;
  amount: number;
  partyName: string | null;
  note: string | null;
}

export interface Entry extends LedgerEntry {
  id: string;
  shopId: string;
  batchId: string;
  source: EntrySource;
  createdAt: Date;
}

export interface PendingDraft {
  id: string;
  shopId: string;
  parsedJson: ParsedPayload;
  transcript: string | null;
  source: EntrySource;
  status: DraftStatus;
  clarificationQuestion: string | null;
  clarificationAttempts: number;
  expiresAt: Date;
  createdAt: Date;
}

export interface TopItem {
  item: string;
  revenue: number;
  quantity: number;
}

export interface CreditBalance {
  partyName: string;
  balance: number;
}

export interface DayPoint {
  date: string;
  sales: number;
  expenses: number;
  profit: number;
  creditGiven: number;
  creditReceived: number;
}

export interface DayStats {
  sales: number;
  expenses: number;
  profit: number;
  entryCount: number;
  creditGiven: number;
  creditReceived: number;
  outstanding: number;
}

export type ConfirmResult =
  | { status: "saved"; entries: Entry[] }
  | { status: "already_saved" | "expired" | "cancelled" | "not_found" };

export interface PartyTransaction {
  type: EntryType;
  amount: number;
  note: string | null;
  createdAt: Date;
}

export interface EntryFilters {
  /** IST day key, YYYY-MM-DD, inclusive. */
  from: string;
  /** IST day key, YYYY-MM-DD, inclusive. */
  to: string;
  type?: EntryType;
  limit?: number;
}

export interface EntryInsertInput {
  shopId: string;
  type: EntryType;
  item: string | null;
  quantity: number | null;
  amount: number;
  partyName: string | null;
  note: string | null;
  source?: EntrySource;
}

export interface CreditBookInputRow {
  partyName: string;
  type: "credit_given" | "credit_received";
  amount: number;
  createdAt: Date;
}

export interface CreditBookRow {
  partyName: string;
  balance: number;
  /** Created_at of the oldest credit_given that is still (partly) unrepaid. */
  oldestOutstandingAt: Date;
  daysOutstanding: number;
}

export interface StoredInsight {
  id: string;
  shopId: string;
  /** Monday of the digested week, YYYY-MM-DD. */
  weekStart: string;
  digest: string | null;
  keyNumbers: Record<string, unknown>;
  createdAt: Date;
}

export interface ItemPriceWeek {
  item: string;
  /** Monday of the week the average price was computed for, YYYY-MM-DD. */
  weekStart: string;
  avgPrice: number;
}
