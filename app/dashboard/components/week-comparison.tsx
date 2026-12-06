"use client";

import type { DayPoint } from "@/lib/db/types";
import { formatMoney } from "@/lib/format";

interface WeekStats {
  sales: number;
  expenses: number;
  profit: number;
}

function calculateWeekStats(points: DayPoint[]): WeekStats {
  return points.reduce(
    (acc, p) => ({
      sales: acc.sales + p.sales,
      expenses: acc.expenses + p.expenses,
      profit: acc.profit + p.profit,
    }),
    { sales: 0, expenses: 0, profit: 0 }
  );
}

function PercentageChange({ current, previous }: { current: number; previous: number }) {
  if (previous === 0) {
    return current > 0 ? (
      <span className="text-xs font-medium text-emerald-600 dark:text-emerald-400">New</span>
    ) : null;
  }

  const change = ((current - previous) / previous) * 100;
  const isPositive = change >= 0;

  return (
    <span
      className={`text-xs font-medium ${
        isPositive
          ? "text-emerald-600 dark:text-emerald-400"
          : "text-red-600 dark:text-red-400"
      }`}
    >
      {isPositive ? "↑" : "↓"} {Math.abs(change).toFixed(1)}%
    </span>
  );
}

function ComparisonCard({
  label,
  current,
  previous,
  invertColors = false,
}: {
  label: string;
  current: number;
  previous: number;
  invertColors?: boolean;
}) {
  return (
    <div className="card p-4 transition-shadow hover:shadow-md">
      <p className="text-xs uppercase tracking-wide text-slate-500 dark:text-slate-400">
        {label}
      </p>
      <div className="mt-2 flex items-baseline gap-2">
        <p className="text-xl font-semibold sm:text-2xl">{formatMoney(current)}</p>
        <PercentageChange current={invertColors ? previous : current} previous={invertColors ? current : previous} />
      </div>
      <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
        vs {formatMoney(previous)} last week
      </p>
    </div>
  );
}

export function WeekComparisonCards({ data }: { data: DayPoint[] }) {
  // Split the 7-day data: first 3 days as "last week", last 4 days as "this week"
  // This simulates week-over-week when we only have 7 days of data
  const midpoint = Math.floor(data.length / 2);
  const lastWeekData = data.slice(0, midpoint);
  const thisWeekData = data.slice(midpoint);

  // Scale to compare equal periods
  const lastWeek = calculateWeekStats(lastWeekData);
  const thisWeek = calculateWeekStats(thisWeekData);

  // Normalize to daily average for fair comparison
  const lastDays = lastWeekData.length || 1;
  const thisDays = thisWeekData.length || 1;

  const normalizedLast = {
    sales: (lastWeek.sales / lastDays) * thisDays,
    expenses: (lastWeek.expenses / lastDays) * thisDays,
    profit: (lastWeek.profit / lastDays) * thisDays,
  };

  return (
    <section className="grid grid-cols-1 gap-3 sm:grid-cols-3">
      <ComparisonCard
        label="Sales (vs last period)"
        current={thisWeek.sales}
        previous={normalizedLast.sales}
      />
      <ComparisonCard
        label="Expenses (vs last period)"
        current={thisWeek.expenses}
        previous={normalizedLast.expenses}
        invertColors
      />
      <ComparisonCard
        label="Profit (vs last period)"
        current={thisWeek.profit}
        previous={normalizedLast.profit}
      />
    </section>
  );
}
