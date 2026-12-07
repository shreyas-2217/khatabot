import type { Repos } from "@/lib/db/repos";
import type { Shop } from "@/lib/db/types";
import { buildWeeklyInsight, type WeeklyInsight } from "@/lib/insights/build";
import { addDaysToKey, lastCompletedIstWeekStart } from "@/lib/time";

const PRICE_HISTORY_WEEKS = 4;

/**
 * Fetches everything the digest needs and builds it for the last finished
 * week (Mon–Sun, IST). Shared by the weekly cron and the /weekly command.
 */
export async function composeWeeklyInsight(
  repos: Repos,
  shop: Shop,
  now: Date,
): Promise<WeeklyInsight> {
  const weekStart = lastCompletedIstWeekStart(now);
  const weekEnd = addDaysToKey(weekStart, 6);
  const prevStart = addDaysToKey(weekStart, -7);
  const prevEnd = addDaysToKey(weekStart, -1);
  const priceFrom = addDaysToKey(weekStart, -7 * (PRICE_HISTORY_WEEKS - 1));

  const thisSeries = await repos.entries.daySeries(shop.id, weekStart, weekEnd);
  const prevSeries = await repos.entries.daySeries(shop.id, prevStart, prevEnd);
  const thisTopItems = await repos.entries.topItems(shop.id, weekStart, weekEnd, 3);
  const prevTopItems = await repos.entries.topItems(shop.id, prevStart, prevEnd, 1);
  const creditBook = await repos.entries.creditBook(shop.id, now);
  const priceHistory = await repos.entries.weeklyItemPrices(shop.id, priceFrom);
  const pastInsight = await repos.insights.latest(shop.id, weekStart);

  return buildWeeklyInsight({
    shopName: shop.name,
    language: shop.language,
    weekStart,
    weekEnd,
    thisWeek: { series: thisSeries, topItems: thisTopItems },
    prevWeek: { series: prevSeries, topItems: prevTopItems },
    creditBook,
    priceHistory,
    pastInsight,
  });
}
