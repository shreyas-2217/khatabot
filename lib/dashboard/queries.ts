import type { Repos } from "@/lib/db/repos";
import type {
  CreditBalance,
  DayPoint,
  DayStats,
  Entry,
  Shop,
  TopItem,
} from "@/lib/db/types";
import { addDaysToKey, istDateKey } from "@/lib/time";

export interface DashboardData {
  shop: Shop;
  today: DayStats;
  series: DayPoint[];
  topItems: TopItem[];
  credits: CreditBalance[];
  recent: Entry[];
  weekly: { sales: number; expenses: number; profit: number };
}

export async function loadDashboard(
  repos: Repos,
  shopId: string,
  now: Date,
): Promise<DashboardData | null> {
  const shop = await repos.shops.byId(shopId);
  if (!shop) return null;

  const today = istDateKey(now);
  const from = addDaysToKey(today, -6);

  const stats = await repos.entries.dayStats(shopId, today);
  const series = await repos.entries.daySeries(shopId, from, today);
  const topItems = await repos.entries.topItems(shopId, from, today, 5);
  const credits = await repos.entries.creditBalances(shopId);
  const recent = await repos.entries.recent(shopId, 20);

  const weekly = series.reduce(
    (acc, point) => ({
      sales: acc.sales + point.sales,
      expenses: acc.expenses + point.expenses,
      profit: acc.profit + point.profit,
    }),
    { sales: 0, expenses: 0, profit: 0 },
  );

  return { shop, today: stats, series, topItems, credits, recent, weekly };
}
