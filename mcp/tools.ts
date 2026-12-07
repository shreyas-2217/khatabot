import type { Repos } from "@/lib/db/repos";
import type { Entry, EntryType, Shop } from "@/lib/db/types";
import { entriesToCsv } from "@/lib/dashboard/csv";
import { addDaysToKey, istDateKey, istDateTime, lastCompletedIstWeekStart } from "@/lib/time";

export interface ToolPayload<T> {
  /** One-line human summary of the result. */
  summary: string;
  data: T;
}

const DATE_KEY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

export class McpToolError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "McpToolError";
  }
}

function assertDateKey(value: string, label: string): string {
  if (!DATE_KEY_PATTERN.test(value)) {
    throw new McpToolError(`${label} must be an IST date in YYYY-MM-DD format, got "${value}"`);
  }
  return value;
}

/**
 * Scopes every call to one shop: explicit shop_id argument wins, then the
 * KHATABOT_MCP_SHOP_ID env, then auto-detect when exactly one shop exists.
 */
export async function resolveShop(
  repos: Repos,
  configuredShopId: string | undefined,
  shopId: string | undefined,
): Promise<Shop> {
  const target = shopId ?? configuredShopId;
  if (target) {
    const shop = await repos.shops.byId(target);
    if (!shop) throw new McpToolError(`No shop found for id "${target}".`);
    return shop;
  }

  const shops = await repos.shops.listReady();
  if (shops.length === 1) return shops[0];
  if (shops.length === 0) throw new McpToolError("No shops are set up yet. Send /start to the bot first.");
  throw new McpToolError(
    `${shops.length} shops exist. Pass an explicit shop_id, or set KHATABOT_MCP_SHOP_ID. Shops: ${shops
      .map((shop) => `${shop.id} (${shop.name ?? "unnamed"})`)
      .join(", ")}`,
  );
}

export interface DailySummaryData {
  shopId: string;
  shopName: string | null;
  date: string;
  sales: number;
  expenses: number;
  profit: number;
  entryCount: number;
  creditGiven: number;
  creditReceived: number;
  outstanding: number;
  topItems: Array<{ item: string; revenue: number; quantity: number }>;
}

export async function dailySummary(
  repos: Repos,
  options: { configuredShopId?: string; shopId?: string; date?: string; now?: () => Date },
): Promise<ToolPayload<DailySummaryData>> {
  const shop = await resolveShop(repos, options.configuredShopId, options.shopId);
  const date = assertDateKey(options.date ?? istDateKey(options.now?.() ?? new Date()), "date");
  const stats = await repos.entries.dayStats(shop.id, date);
  const topItems = await repos.entries.topItems(shop.id, date, date, 3);

  const data: DailySummaryData = {
    shopId: shop.id,
    shopName: shop.name,
    date,
    sales: stats.sales,
    expenses: stats.expenses,
    profit: stats.profit,
    entryCount: stats.entryCount,
    creditGiven: stats.creditGiven,
    creditReceived: stats.creditReceived,
    outstanding: stats.outstanding,
    topItems,
  };
  return {
    summary: `${shop.name ?? "Your shop"} on ${date}: sales ₹${data.sales}, expenses ₹${data.expenses}, profit ₹${data.profit}, ${data.entryCount} entries`,
    data,
  };
}

export interface WeeklyReportData {
  shopId: string;
  shopName: string | null;
  weekStart: string;
  weekEnd: string;
  totals: { sales: number; expenses: number; profit: number; creditGiven: number; creditReceived: number };
  days: Array<{ date: string; sales: number; expenses: number; profit: number }>;
  topItems: Array<{ item: string; revenue: number; quantity: number }>;
}

export async function weeklyReport(
  repos: Repos,
  options: { configuredShopId?: string; shopId?: string; weekStart?: string; now?: () => Date },
): Promise<ToolPayload<WeeklyReportData>> {
  const shop = await resolveShop(repos, options.configuredShopId, options.shopId);
  const weekStart = assertDateKey(
    options.weekStart ?? lastCompletedIstWeekStart(options.now?.() ?? new Date()),
    "week_start",
  );
  const weekEnd = addDaysToKey(weekStart, 6);

  const series = await repos.entries.daySeries(shop.id, weekStart, weekEnd);
  const topItems = await repos.entries.topItems(shop.id, weekStart, weekEnd, 5);

  const totals = series.reduce(
    (acc, day) => ({
      sales: acc.sales + day.sales,
      expenses: acc.expenses + day.expenses,
      profit: acc.profit + day.profit,
      creditGiven: acc.creditGiven + day.creditGiven,
      creditReceived: acc.creditReceived + day.creditReceived,
    }),
    { sales: 0, expenses: 0, profit: 0, creditGiven: 0, creditReceived: 0 },
  );

  const data: WeeklyReportData = {
    shopId: shop.id,
    shopName: shop.name,
    weekStart,
    weekEnd,
    totals,
    days: series.map((day) => ({ date: day.date, sales: day.sales, expenses: day.expenses, profit: day.profit })),
    topItems,
  };
  return {
    summary: `${shop.name ?? "Your shop"} for ${weekStart} to ${weekEnd}: sales ₹${totals.sales}, expenses ₹${totals.expenses}, profit ₹${totals.profit}`,
    data,
  };
}

function jsonEntry(entry: Entry) {
  return {
    date: istDateTime(entry.createdAt),
    type: entry.type,
    item: entry.item,
    quantity: entry.quantity,
    amount: entry.amount,
    partyName: entry.partyName,
    note: entry.note,
    source: entry.source,
  };
}

export interface ListEntriesData {
  shopId: string;
  from: string;
  to: string;
  type: string | null;
  count: number;
  entries: ReturnType<typeof jsonEntry>[];
}

export async function listEntries(
  repos: Repos,
  options: {
    configuredShopId?: string;
    shopId?: string;
    from: string;
    to: string;
    type?: EntryType;
    limit?: number;
  },
): Promise<ToolPayload<ListEntriesData>> {
  const shop = await resolveShop(repos, options.configuredShopId, options.shopId);
  const from = assertDateKey(options.from, "from");
  const to = assertDateKey(options.to, "to");
  if (from > to) throw new McpToolError(`from (${from}) must not be after to (${to}).`);

  const entries = await repos.entries.list(shop.id, {
    from,
    to,
    type: options.type,
    limit: options.limit,
  });

  const data: ListEntriesData = {
    shopId: shop.id,
    from,
    to,
    type: options.type ?? null,
    count: entries.length,
    entries: entries.map(jsonEntry),
  };
  return {
    summary: `${shop.name ?? "Your shop"}: ${entries.length} entries from ${from} to ${to}${options.type ? ` of type ${options.type}` : ""}`,
    data,
  };
}

export interface CreditBookData {
  shopId: string;
  shopName: string | null;
  outstandingTotal: number;
  parties: Array<{
    partyName: string;
    balance: number;
    oldestOutstandingAt: string;
    daysOutstanding: number;
  }>;
}

export async function creditBook(
  repos: Repos,
  options: { configuredShopId?: string; shopId?: string; now?: () => Date },
): Promise<ToolPayload<CreditBookData>> {
  const shop = await resolveShop(repos, options.configuredShopId, options.shopId);
  const book = await repos.entries.creditBook(shop.id, options.now?.() ?? new Date());

  const outstandingTotal = book.reduce((total, row) => total + row.balance, 0);
  const data: CreditBookData = {
    shopId: shop.id,
    shopName: shop.name,
    outstandingTotal,
    parties: book.map((row) => ({
      partyName: row.partyName,
      balance: row.balance,
      oldestOutstandingAt: row.oldestOutstandingAt.toISOString().slice(0, 10),
      daysOutstanding: row.daysOutstanding,
    })),
  };
  return {
    summary:
      book.length === 0
        ? `${shop.name ?? "Your shop"}: no outstanding udhaar`
        : `${shop.name ?? "Your shop"}: ₹${outstandingTotal} outstanding across ${book.length} customer(s)`,
    data,
  };
}

export interface ExportCsvData {
  shopId: string;
  from: string;
  to: string;
  rowCount: number;
  csv: string;
}

export async function exportCsv(
  repos: Repos,
  options: { configuredShopId?: string; shopId?: string; from: string; to: string },
): Promise<ToolPayload<ExportCsvData>> {
  const shop = await resolveShop(repos, options.configuredShopId, options.shopId);
  const from = assertDateKey(options.from, "from");
  const to = assertDateKey(options.to, "to");
  if (from > to) throw new McpToolError(`from (${from}) must not be after to (${to}).`);

  const entries = await repos.entries.range(shop.id, from, to);
  const data: ExportCsvData = {
    shopId: shop.id,
    from,
    to,
    rowCount: entries.length,
    csv: entriesToCsv(entries),
  };
  return {
    summary: `${shop.name ?? "Your shop"}: ${entries.length} entries exported as CSV for ${from} to ${to}`,
    data,
  };
}

export interface AddEntryInput {
  type: EntryType;
  item?: string | null;
  quantity?: number | null;
  amount: number;
  partyName?: string | null;
  note?: string | null;
}

export interface AddEntryData {
  shopId: string;
  entry: ReturnType<typeof jsonEntry>;
}

function cleanText(value: string | null | undefined): string | null {
  if (value == null) return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

/**
 * Write tool (only registered when KHATABOT_MCP_ALLOW_WRITES=1). Validates the
 * same rules as the Telegram parser's normalize step before inserting.
 */
export async function addEntry(
  repos: Repos,
  options: { configuredShopId?: string; shopId?: string; entry: AddEntryInput },
): Promise<ToolPayload<AddEntryData>> {
  const shop = await resolveShop(repos, options.configuredShopId, options.shopId);
  const { type, amount } = options.entry;
  const item = cleanText(options.entry.item);
  const partyName = cleanText(options.entry.partyName);
  const note = cleanText(options.entry.note);
  const quantity = options.entry.quantity ?? null;

  if (!Number.isFinite(amount) || amount <= 0) {
    throw new McpToolError("amount must be a positive number.");
  }
  if (quantity != null && (!Number.isFinite(quantity) || quantity <= 0)) {
    throw new McpToolError("quantity must be a positive number when provided.");
  }
  if ((type === "sale" || type === "expense") && !item) {
    throw new McpToolError(`a ${type} needs an item.`);
  }
  if ((type === "credit_given" || type === "credit_received") && !partyName) {
    throw new McpToolError(`a ${type} entry needs a party_name.`);
  }

  const entry = await repos.entries.insert({
    shopId: shop.id,
    type,
    item: type === "sale" || type === "expense" ? item : null,
    quantity: type === "sale" || type === "expense" ? quantity : null,
    amount,
    partyName,
    note,
  });

  const label = type === "credit_given" ? "credit given" : type === "credit_received" ? "credit received" : type;
  const what = item ?? partyName ?? "entry";
  return {
    summary: `${shop.name ?? "Your shop"}: saved ${label} — ${what} ₹${amount}`,
    data: { shopId: shop.id, entry: jsonEntry(entry) },
  };
}
