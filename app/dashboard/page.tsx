import Link from "next/link";
import { getDb } from "@/lib/db/client";
import { createRepos } from "@/lib/db/repos";
import { loadDashboard } from "@/lib/dashboard/queries";
import { verifyDashboardToken } from "@/lib/dashboard/token";
import { getEnv } from "@/lib/env";
import { formatMoney } from "@/lib/format";
import { formatDateKey, istDateKey, istDateTime } from "@/lib/time";
import { SalesExpensesChart } from "./charts";

export const dynamic = "force-dynamic";

function ExpiredLink() {
  return (
    <main className="mx-auto flex min-h-[70vh] max-w-md flex-col justify-center gap-4 text-center">
      <h1 className="text-2xl font-semibold">This link has expired</h1>
      <p className="text-slate-600">Send /dashboard in Telegram to get a new link.</p>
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
      <header className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm font-medium text-teal-800">KhataBot</p>
          <h1 className="text-3xl font-semibold tracking-tight">{data.shop.name ?? "Your shop"}</h1>
          <p className="text-sm text-slate-600">
            {formatDateKey(todayKey)} · Last 7 days
          </p>
        </div>
        <a
          className="inline-flex w-fit items-center rounded-lg bg-teal-800 px-4 py-2 text-sm font-medium text-white hover:bg-teal-900"
          href={`/api/dashboard/export?token=${encodeURIComponent(token!)}&range=7d`}
        >
          Download CSV
        </a>
      </header>

      {isEmpty ? (
        <section className="card p-8 text-center text-slate-600">
          No entries yet. Send a sale in Telegram.
        </section>
      ) : (
        <>
          <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="card p-4">
              <p className="text-xs uppercase tracking-wide text-slate-500">Sales today</p>
              <p className="mt-1 text-xl font-semibold">{formatMoney(data.today.sales)}</p>
            </div>
            <div className="card p-4">
              <p className="text-xs uppercase tracking-wide text-slate-500">Expenses today</p>
              <p className="mt-1 text-xl font-semibold">{formatMoney(data.today.expenses)}</p>
            </div>
            <div className="card p-4">
              <p className="text-xs uppercase tracking-wide text-slate-500">Profit today</p>
              <p className="mt-1 text-xl font-semibold">{formatMoney(data.today.profit)}</p>
            </div>
            <div className="card p-4">
              <p className="text-xs uppercase tracking-wide text-slate-500">Outstanding credit</p>
              <p className="mt-1 text-xl font-semibold">{formatMoney(data.today.outstanding)}</p>
            </div>
          </section>

          <section className="card p-4">
            <div className="mb-3 flex items-baseline justify-between">
              <h2 className="text-lg font-semibold">Sales vs expenses</h2>
              <p className="text-sm text-slate-600">
                Week profit {formatMoney(data.weekly.profit)}
              </p>
            </div>
            <SalesExpensesChart data={data.series} />
          </section>

          <div className="grid gap-6 lg:grid-cols-2">
            <section className="card p-4">
              <h2 className="mb-3 text-lg font-semibold">Top items</h2>
              {data.topItems.length === 0 ? (
                <p className="text-sm text-slate-600">No sales in this period.</p>
              ) : (
                <ul className="space-y-2">
                  {data.topItems.map((item) => (
                    <li key={item.item} className="flex items-center justify-between gap-4 text-sm">
                      <span className="capitalize">{item.item}</span>
                      <span className="text-slate-600">
                        {formatMoney(item.revenue)} · {item.quantity} sold
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className="card p-4">
              <h2 className="mb-3 text-lg font-semibold">Credit</h2>
              {data.credits.length === 0 ? (
                <p className="text-sm text-slate-600">No pending credit.</p>
              ) : (
                <ul className="space-y-2">
                  {data.credits.map((credit) => (
                    <li key={credit.partyName} className="flex items-center justify-between gap-4 text-sm">
                      <span>{credit.partyName}</span>
                      <span className="font-medium">{formatMoney(credit.balance)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>

          <section className="card overflow-hidden">
            <h2 className="border-b border-slate-900/10 px-4 py-3 text-lg font-semibold">
              Recent entries
            </h2>
            <div className="overflow-x-auto">
              <table className="min-w-full text-left text-sm">
                <thead className="bg-slate-900/5 text-xs uppercase tracking-wide text-slate-500">
                  <tr>
                    <th className="px-4 py-2 font-medium">When</th>
                    <th className="px-4 py-2 font-medium">Type</th>
                    <th className="px-4 py-2 font-medium">Item / party</th>
                    <th className="px-4 py-2 font-medium">Amount</th>
                  </tr>
                </thead>
                <tbody>
                  {data.recent.map((entry) => (
                    <tr key={entry.id} className="border-t border-slate-900/5">
                      <td className="whitespace-nowrap px-4 py-2 text-slate-600">
                        {istDateTime(entry.createdAt)}
                      </td>
                      <td className="px-4 py-2 capitalize">{entry.type.replace("_", " ")}</td>
                      <td className="px-4 py-2">{entry.item ?? entry.partyName ?? "—"}</td>
                      <td className="px-4 py-2 font-medium">{formatMoney(entry.amount)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}

      <footer className="pb-8 text-center text-xs text-slate-500">
        This link expires after 7 days. <Link className="underline" href="/">KhataBot</Link>
      </footer>
    </main>
  );
}
