import type { DayStats, Language, TopItem } from "@/lib/db/types";
import { escapeHtml, formatMoney } from "@/lib/format";
import { t } from "@/lib/i18n/messages";
import { formatDateKey } from "@/lib/time";

export interface DaySummaryInput {
  shopName: string | null;
  dateKey: string;
  stats: DayStats;
  topItems: TopItem[];
  language: Language;
}

export function buildDaySummary({ shopName, dateKey, stats, topItems, language }: DaySummaryInput): string {
  const messages = t(language);
  const header = `📒 ${escapeHtml(shopName ?? messages.shopFallback)} — ${formatDateKey(dateKey)}`;

  if (stats.entryCount === 0) {
    const lines = [header, "", messages.noEntriesToday];
    if (stats.outstanding > 0) {
      lines.push(`${messages.outstandingCredit}: ${formatMoney(stats.outstanding)}`);
    }
    return lines.join("\n");
  }

  const lines = [
    header,
    `${messages.sales}: ${formatMoney(stats.sales)}`,
    `${messages.expenses}: ${formatMoney(stats.expenses)}`,
    `${messages.profit}: ${formatMoney(stats.profit)}`,
    `${messages.entriesLabel}: ${stats.entryCount}`,
  ];

  if (topItems.length > 0) {
    const items = topItems
      .map((item) => `${escapeHtml(item.item)} (${formatMoney(item.revenue)})`)
      .join(", ");
    lines.push(`${messages.topItems}: ${items}`);
  }

  lines.push(`${messages.creditGivenToday}: ${formatMoney(stats.creditGiven)}`);
  lines.push(`${messages.outstandingCredit}: ${formatMoney(stats.outstanding)}`);
  return lines.join("\n");
}
