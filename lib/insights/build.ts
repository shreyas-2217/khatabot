import type { CreditBookRow, DayPoint, Language, StoredInsight, TopItem } from "@/lib/db/types";
import { escapeHtml, fill, formatMoney } from "@/lib/format";
import { t } from "@/lib/i18n/messages";
import { formatDateKey } from "@/lib/time";

export interface WeekData {
  series: DayPoint[];
  topItems: TopItem[];
}

export interface ItemPriceWeek {
  item: string;
  weekStart: string;
  avgPrice: number;
}

export interface WeeklyInsightInput {
  shopName: string | null;
  language: Language;
  weekStart: string;
  weekEnd: string;
  thisWeek: WeekData;
  prevWeek: WeekData;
  creditBook: CreditBookRow[];
  priceHistory: ItemPriceWeek[];
  pastInsight: StoredInsight | null;
}

export interface InsightKeyNumbers {
  sales: number;
  expenses: number;
  profit: number;
  creditGiven: number;
  creditReceived: number;
  salesDeltaPct: number | null;
  topItem: string | null;
}

export interface WeeklyInsight {
  digest: string;
  keyNumbers: InsightKeyNumbers;
}

const AGING_DAYS = 7;
const PRICE_PCT_THRESHOLD = 10;
const PRICE_RS_THRESHOLD = 1;
const UNUSUAL_Z_THRESHOLD = 2.2;
const MAX_AGING_PARTIES = 4;
const MAX_PRICE_CHANGES = 3;

interface WeekTotals {
  sales: number;
  expenses: number;
  profit: number;
  creditGiven: number;
  creditReceived: number;
}

function totalsOf(series: DayPoint[]): WeekTotals {
  return series.reduce(
    (acc, day) => ({
      sales: acc.sales + day.sales,
      expenses: acc.expenses + day.expenses,
      profit: acc.profit + day.profit,
      creditGiven: acc.creditGiven + day.creditGiven,
      creditReceived: acc.creditReceived + day.creditReceived,
    }),
    { sales: 0, expenses: 0, profit: 0, creditGiven: 0, creditReceived: 0 },
  );
}

function isActive(series: DayPoint[]): boolean {
  return series.some(
    (day) => day.sales > 0 || day.expenses > 0 || day.creditGiven > 0 || day.creditReceived > 0,
  );
}

function storedNumber(insight: StoredInsight | null, key: string): number | null {
  const value = insight?.keyNumbers[key];
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function storedString(insight: StoredInsight | null, key: string): string | null {
  const value = insight?.keyNumbers[key];
  return typeof value === "string" && value.length > 0 ? value : null;
}

function sameItem(a: string, b: string): boolean {
  return a.trim().toLowerCase() === b.trim().toLowerCase();
}

function deltaPhrase(
  current: number,
  baseline: number | null,
): { text: "up" | "down" | "flat" | null; pct: number | null } {
  if (baseline == null || baseline <= 0) return { text: null, pct: null };
  const pct = Math.round(((current - baseline) / baseline) * 100);
  if (pct === 0) return { text: "flat", pct: 0 };
  return { text: pct > 0 ? "up" : "down", pct };
}

export function detectPriceChanges(
  priceHistory: ItemPriceWeek[],
): Array<{ item: string; from: number; to: number; pct: number }> {
  const byItem = new Map<string, { item: string; prices: Array<{ weekStart: string; avgPrice: number }> }>();
  for (const row of priceHistory) {
    const key = row.item.toLowerCase();
    const entry = byItem.get(key) ?? { item: row.item, prices: [] };
    entry.prices.push({ weekStart: row.weekStart, avgPrice: row.avgPrice });
    byItem.set(key, entry);
  }

  const changes: Array<{ item: string; from: number; to: number; pct: number }> = [];
  for (const entry of byItem.values()) {
    const sorted = [...entry.prices].sort((a, b) => (a.weekStart < b.weekStart ? 1 : -1));
    if (sorted.length < 2) continue;
    const [current, previous] = sorted;
    if (previous.avgPrice <= 0) continue;
    const delta = current.avgPrice - previous.avgPrice;
    const pct = Math.round((delta / previous.avgPrice) * 100);
    if (Math.abs(pct) >= PRICE_PCT_THRESHOLD && Math.abs(delta) >= PRICE_RS_THRESHOLD) {
      changes.push({ item: entry.item, from: previous.avgPrice, to: current.avgPrice, pct });
    }
  }
  return changes.sort((a, b) => Math.abs(b.pct) - Math.abs(a.pct)).slice(0, MAX_PRICE_CHANGES);
}

export function findUnusualDay(series: DayPoint[]): DayPoint | null {
  if (series.length === 0) return null;
  const mean = series.reduce((total, day) => total + day.sales, 0) / series.length;
  const variance = series.reduce((total, day) => total + (day.sales - mean) ** 2, 0) / series.length;
  const std = Math.sqrt(variance);
  if (std === 0) return null;

  let best: DayPoint | null = null;
  let bestAbsZ = 0;
  for (const day of series) {
    if (day.sales <= 0) continue;
    const absZ = Math.abs((day.sales - mean) / std);
    if (absZ > bestAbsZ) {
      best = day;
      bestAbsZ = absZ;
    }
  }
  return best != null && bestAbsZ >= UNUSUAL_Z_THRESHOLD ? best : null;
}

/**
 * Builds the Monday digest from data. Week-over-week comparison uses the
 * previous week's entries when they exist, otherwise falls back to the
 * stored insight's key numbers (the stored-history comparison).
 */
export function buildWeeklyInsight(input: WeeklyInsightInput): WeeklyInsight {
  const messages = t(input.language);
  const thisTotals = totalsOf(input.thisWeek.series);
  const prevActive = isActive(input.prevWeek.series);

  const baselineSales = prevActive
    ? totalsOf(input.prevWeek.series).sales
    : storedNumber(input.pastInsight, "sales");

  const header = `📊 ${escapeHtml(input.shopName ?? messages.shopFallback)} — ${messages.weeklyTitle} (${formatDateKey(input.weekStart)} – ${formatDateKey(input.weekEnd)})`;

  if (!isActive(input.thisWeek.series)) {
    const keyNumbers: InsightKeyNumbers = {
      sales: 0,
      expenses: 0,
      profit: 0,
      creditGiven: 0,
      creditReceived: 0,
      salesDeltaPct: null,
      topItem: null,
    };
    return { digest: [header, "", messages.weeklyNoData].join("\n"), keyNumbers };
  }

  const lines: string[] = [header, ""];
  const delta = deltaPhrase(thisTotals.sales, baselineSales);
  const deltaText =
    delta.text == null
      ? ""
      : delta.text === "flat"
        ? ` (${messages.weeklyDeltaFlat})`
        : ` (${fill(delta.text === "up" ? messages.weeklyDeltaUp : messages.weeklyDeltaDown, { pct: Math.abs(delta.pct!) })})`;
  lines.push(`${messages.sales}: ${formatMoney(thisTotals.sales)}${deltaText}`);
  lines.push(`${messages.expenses}: ${formatMoney(thisTotals.expenses)}`);
  lines.push(`${messages.profit}: ${formatMoney(thisTotals.profit)}`);

  const topItem = input.thisWeek.topItems[0] ?? null;
  if (topItem) {
    const prevTopItem = prevActive
      ? input.prevWeek.topItems[0]?.item ?? null
      : storedString(input.pastInsight, "topItem");
    if (prevTopItem && !sameItem(prevTopItem, topItem.item)) {
      lines.push(
        fill(messages.weeklyTopItemChanged, {
          prev: escapeHtml(prevTopItem),
          current: escapeHtml(topItem.item),
        }),
      );
    }
    lines.push(`${messages.topItems}: ${escapeHtml(topItem.item)} (${formatMoney(topItem.revenue)})`);
  }

  const aging = input.creditBook
    .filter((row) => row.daysOutstanding > AGING_DAYS)
    .slice(0, MAX_AGING_PARTIES);
  if (aging.length > 0) {
    lines.push("");
    lines.push(
      `⚠️ ${messages.weeklyCreditAging}: ${aging
        .map((row) => `${escapeHtml(row.partyName)} ${formatMoney(row.balance)} (${row.daysOutstanding}d)`)
        .join(", ")}`,
    );
  }

  const priceChanges = detectPriceChanges(input.priceHistory);
  if (priceChanges.length > 0) {
    lines.push(
      `${messages.weeklyPriceChanges}: ${priceChanges
        .map(
          (change) =>
            `${escapeHtml(change.item)} ${formatMoney(change.from)} → ${formatMoney(change.to)} (${change.pct > 0 ? "+" : ""}${change.pct}%)`,
        )
        .join(", ")}`,
    );
  }

  const unusual = findUnusualDay(input.thisWeek.series);
  if (unusual) {
    const mean = input.thisWeek.series.reduce((total, day) => total + day.sales, 0) / input.thisWeek.series.length;
    lines.push(
      fill(messages.weeklyUnusualDay, {
        date: formatDateKey(unusual.date),
        amount: formatMoney(unusual.sales),
        average: formatMoney(mean),
      }),
    );
  }

  return {
    digest: lines.join("\n"),
    keyNumbers: {
      sales: thisTotals.sales,
      expenses: thisTotals.expenses,
      profit: thisTotals.profit,
      creditGiven: thisTotals.creditGiven,
      creditReceived: thisTotals.creditReceived,
      salesDeltaPct: delta.pct,
      topItem: topItem?.item ?? null,
    },
  };
}
