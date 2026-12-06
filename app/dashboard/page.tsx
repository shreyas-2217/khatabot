import Link from "next/link";
import { getDb } from "@/lib/db/client";
import { createRepos } from "@/lib/db/repos";
import { loadDashboard } from "@/lib/dashboard/queries";
import { verifyDashboardToken } from "@/lib/dashboard/token";
import { getEnv } from "@/lib/env";
import { formatMoney } from "@/lib/format";
import { formatDateKey, istDateKey, istDateTime } from "@/lib/time";
import { SalesExpensesChart } from "./charts";
import { ProfitTrendChart } from "./components/profit-trend";
import { WeekComparisonCards } from "./components/week-comparison";
import { EntryDistributionChart } from "./components/entry-distribution";
import { ThemeToggle } from "./components/theme-toggle";

export const dynamic = "force-dynamic";

function ExpiredLink() {
  return (
    <main className="mx-auto flex min-h-[70vh] max-w-md flex-col justify-center gap-4 text-center">
      <h1 className="text-2xl font-semibold">This link has expired</h1>
      <p className="text-slate-600 dark:text-slate-400">Send /dashboard in Telegram to get a new link.</p>
    </main>
  );
}

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  const { token } = await searchParams;
  const env = getEnv();
  const verified = token ? verifyDashboardToken(token, new Date(), env.DASHBOARD_LINK_SECRET) : null;
  if (!verified) return <ExpiredLink />;

  const repos = createRepos(getDb(env.DATABASE_URL));
  const data = await loadDashboard(repos, verified.shopId, new Date());
  if (!data) return <ExpiredLink />;

  const todayKey = istDateKey(new Date());
  const isEmpty = data.today.entryCount === 0 && data.recent.length === 0;

  return (
    <main className="mx-auto max-w-5xl space-y-6">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm font-medium text-teal-700 dark:text-teal-400">KhataBot</p>
          <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">{data.shop.name ?? "Your shop"}</h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            {formatDateKey(todayKey)} · Last 7 days
          </p>
        </div>
        <div className="flex items-center gap-2">
          <ThemeToggle />
          <a
            className="inline-flex items-center rounded-lg bg-teal-700 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-700"
            href={`/api/dashboard/export?token=${encodeURIComponent(token!)}&range=7d`}
          >
            Download CSV
          </a>
        </div>
      </header>

      {isEmpty ? (
        <section className="card p-6 text-center text-slate-600 dark:text-slate-400 sm:p-8">
          No entries yet. Send a sale in Telegram.
        </section>
      ) : (
        <>
          <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="card p-3 sm:p-4">
              <p className="text-xs uppercase tracking-wide text-slate-500 dark:text-slate-400">Sales today</p>
              <p className="mt-1 text-lg font-semibold sm:text-xl">{formatMoney(data.today.sales)}</p>
            </div>
            <div className="card p-3 sm:p-4">
              <p className="text-xs uppercase tracking-wide text-slate-500 dark:text-slate-400">Expenses today</p>
              <p className="mt-1 text-lg font-semibold sm:text-xl">{formatMoney(data.today.expenses)}</p>
            </div>
            <div className="card p-3 sm:p-4">
              <p className="text-xs uppercase tracking-wide text-slate-500 dark:text-slate-400">Profit today</p>
              <p className="mt-1 text-lg font-semibold sm:text-xl">{formatMoney(data.today.profit)}</p>
            </div>
            <div className="card p-3 sm:p-4">
              <p className="text-xs uppercase tracking-wide text-slate-500 dark:text-slate-400">Outstanding credit</p>
              <p className="mt-1 text-lg font-semibold sm:text-xl">{formatMoney(data.today.outstanding)}</p>
            </div>
          </section>

          <WeekComparisonCards data={data.series} />

          <div className="grid gap-4 lg:grid-cols-2">
            <section className="card p-3 sm:p-4">
              <div className="mb-3 flex flex-col gap-1 sm:flex-row sm:items-baseline sm:justify-between">
                <h2 className="text-base font-semibold sm:text-lg">Sales vs expenses</h2>
                <p className="text-xs text-slate-600 dark:text-slate-400 sm:text-sm">
                  Week profit {formatMoney(data.weekly.profit)}
                </p>
              </div>
              <SalesExpensesChart data={data.series} />
            </section>

            <section className="card p-3 sm:p-4">
              <div className="mb-3 flex flex-col gap-1 sm:flex-row sm:items-baseline sm:justify-between">
                <h2 className="text-base font-semibold sm:text-lg">Profit trend</h2>
                <p className="text-xs text-slate-600 dark:text-slate-400 sm:text-sm">7-day trend</p>
              </div>
              <ProfitTrendChart data={data.series} />
            </section>
          </div>

          <div className="grid gap-4 sm:gap-6 lg:grid-cols-3">
            <section className="card p-3 sm:p-4">
              <h2 className="mb-3 text-base font-semibold sm:text-lg">Top items</h2>
              {data.topItems.length === 0 ? (
                <p className="text-sm text-slate-600 dark:text-slate-400">No sales in this period.</p>
              ) : (
                <ul className="space-y-2">
                  {data.topItems.map((item) => (
                    <li key={item.item} className="flex items-center justify-between gap-2 text-sm">
                      <span className="truncate capitalize">{item.item}</span>
                      <span className="shrink-0 text-slate-600 dark:text-slate-400">
                        {formatMoney(item.revenue)} · {item.quantity} sold
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className="card p-3 sm:p-4">
              <h2 className="mb-3 text-base font-semibold sm:text-lg">Credit</h2>
              {data.credits.length === 0 ? (
                <p className="text-sm text-slate-600 dark:text-slate-400">No pending credit.</p>
              ) : (
                <ul className="space-y-2">
                  {data.credits.map((credit) => (
                    <li key={credit.partyName} className="flex items-center justify-between gap-2 text-sm">
                      <span className="truncate">{credit.partyName}</span>
                      <span className="shrink-0 font-medium">{formatMoney(credit.balance)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className="card p-3 sm:p-4">
              <h2 className="mb-3 text-base font-semibold sm:text-lg">Entry breakdown</h2>
              <EntryDistributionChart entries={data.recent} />
            </section>
          </div>

          <section className="card overflow-hidden">
            <h2 className="border-b border-slate-900/10 px-3 py-3 text-base font-semibold dark:border-slate-700/50 sm:px-4 sm:text-lg">
              Recent entries
            </h2>
            <div className="responsive-table overflow-x-auto">
              <table className="min-w-full text-left text-sm">
                <thead className="bg-slate-900/5 text-xs uppercase tracking-wide text-slate-500 dark:bg-slate-800/50 dark:text-slate-400">
                  <tr>
                    <th className="px-3 py-2 font-medium sm:px-4">When</th>
                    <th className="px-3 py-2 font-medium sm:px-4">Type</th>
                    <th className="px-3 py-2 font-medium sm:px-4">Item / party</th>
                    <th className="px-3 py-2 font-medium sm:px-4">Amount</th>
                  </tr>
                </thead>
                <tbody>
                  {data.recent.map((entry) => (
                    <tr key={entry.id} className="border-t border-slate-900/5 dark:border-slate-700/30">
                      <td className="whitespace-nowrap px-3 py-2.5 text-slate-600 dark:text-slate-400 sm:px-4 sm:py-2">
                        {istDateTime(entry.createdAt)}
                      </td>
                      <td className="px-3 py-2.5 capitalize sm:px-4 sm:py-2">{entry.type.replace("_", " ")}</td>
                      <td className="px-3 py-2.5 sm:px-4 sm:py-2">{entry.item ?? entry.partyName ?? "—"}</td>
                      <td className="px-3 py-2.5 font-medium sm:px-4 sm:py-2">{formatMoney(entry.amount)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}

      <footer className="pb-8 text-center text-xs text-slate-500 dark:text-slate-400">
        This link expires after 7 days. <Link className="underline hover:text-teal-700 dark:hover:text-teal-400" href="/">KhataBot</Link>
      </footer>
    </main>
  );
}
