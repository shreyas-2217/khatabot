import Link from "next/link";
import { SalesExpensesChart } from "../dashboard/charts";

const demoData = {
  shop: { name: "Demo Kirana Store" },
  today: {
    sales: 4850,
    expenses: 1200,
    profit: 3650,
    outstanding: 2800,
    entryCount: 18,
  },
  weekly: {
    profit: 22400,
  },
  series: [
    { date: "2024-11-30", sales: 3200, expenses: 800, profit: 2400, creditGiven: 200, creditReceived: 100 },
    { date: "2024-12-01", sales: 4100, expenses: 1100, profit: 3000, creditGiven: 300, creditReceived: 150 },
    { date: "2024-12-02", sales: 2800, expenses: 600, profit: 2200, creditGiven: 150, creditReceived: 200 },
    { date: "2024-12-03", sales: 5200, expenses: 1400, profit: 3800, creditGiven: 400, creditReceived: 250 },
    { date: "2024-12-04", sales: 3900, expenses: 900, profit: 3000, creditGiven: 250, creditReceived: 100 },
    { date: "2024-12-05", sales: 4600, expenses: 1000, profit: 3600, creditGiven: 300, creditReceived: 200 },
    { date: "2024-12-06", sales: 4850, expenses: 1200, profit: 3650, creditGiven: 350, creditReceived: 150 },
  ],
  topItems: [
    { item: "biscuits", revenue: 1250, quantity: 45 },
    { item: "tea packets", revenue: 980, quantity: 32 },
    { item: "bread", revenue: 720, quantity: 24 },
    { item: "milk", revenue: 650, quantity: 26 },
    { item: "rice", revenue: 580, quantity: 8 },
  ],
  credits: [
    { partyName: "Ramesh Kumar", balance: 850 },
    { partyName: "Suresh Patel", balance: 650 },
    { partyName: "Amit Singh", balance: 500 },
    { partyName: "Priya Sharma", balance: 400 },
    { partyName: "Vijay Reddy", balance: 400 },
  ],
  recent: [
    { id: "1", type: "sale", item: "Biscuits", amount: 150, createdAt: new Date() },
    { id: "2", type: "expense", item: "Transport", amount: 200, createdAt: new Date(Date.now() - 3600000) },
    { id: "3", type: "credit_given", partyName: "Ramesh", amount: 300, createdAt: new Date(Date.now() - 7200000) },
    { id: "4", type: "sale", item: "Tea packets", amount: 80, createdAt: new Date(Date.now() - 10800000) },
    { id: "5", type: "credit_received", partyName: "Suresh", amount: 200, createdAt: new Date(Date.now() - 14400000) },
    { id: "6", type: "sale", item: "Bread", amount: 45, createdAt: new Date(Date.now() - 18000000) },
    { id: "7", type: "expense", item: "Electricity", amount: 500, createdAt: new Date(Date.now() - 21600000) },
    { id: "8", type: "sale", item: "Milk", amount: 120, createdAt: new Date(Date.now() - 25200000) },
  ],
};

function formatMoney(amount: number): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount);
}

function formatTime(date: Date): string {
  return date.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" });
}

export default function DashboardDemoPage() {
  const todayKey = new Date().toISOString().slice(0, 10);

  return (
    <main className="mx-auto max-w-5xl space-y-6">
      {/* Demo Banner */}
      <div className="rounded-xl bg-gradient-to-r from-teal-800 to-teal-700 px-4 py-3 text-center text-sm text-white">
        <span className="mr-2 rounded bg-white/20 px-2 py-0.5 text-xs font-medium">
          DEMO
        </span>
        This is a demo dashboard with synthetic data.{" "}
        <Link href="/" className="underline hover:no-underline">
          ← Back to home
        </Link>
      </div>

      <header className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm font-medium text-teal-800">KhataBot</p>
          <h1 className="text-3xl font-semibold tracking-tight">{demoData.shop.name}</h1>
          <p className="text-sm text-slate-600">{todayKey} · Last 7 days</p>
        </div>
        <button className="inline-flex w-fit cursor-not-allowed items-center rounded-lg bg-teal-800 px-4 py-2 text-sm font-medium text-white opacity-75">
          Download CSV
        </button>
      </header>

      {/* KPIs */}
      <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="card p-4">
          <p className="text-xs uppercase tracking-wide text-slate-500">Sales today</p>
          <p className="mt-1 text-xl font-semibold">{formatMoney(demoData.today.sales)}</p>
        </div>
        <div className="card p-4">
          <p className="text-xs uppercase tracking-wide text-slate-500">Expenses today</p>
          <p className="mt-1 text-xl font-semibold">{formatMoney(demoData.today.expenses)}</p>
        </div>
        <div className="card p-4">
          <p className="text-xs uppercase tracking-wide text-slate-500">Profit today</p>
          <p className="mt-1 text-xl font-semibold text-green-700">{formatMoney(demoData.today.profit)}</p>
        </div>
        <div className="card p-4">
          <p className="text-xs uppercase tracking-wide text-slate-500">Outstanding credit</p>
          <p className="mt-1 text-xl font-semibold text-orange-700">{formatMoney(demoData.today.outstanding)}</p>
        </div>
      </section>

      {/* Chart */}
      <section className="card p-4">
        <div className="mb-3 flex items-baseline justify-between">
          <h2 className="text-lg font-semibold">Sales vs expenses</h2>
          <p className="text-sm text-slate-600">Week profit {formatMoney(demoData.weekly.profit)}</p>
        </div>
        <SalesExpensesChart data={demoData.series} />
      </section>

      {/* Top Items & Credit */}
      <div className="grid gap-6 lg:grid-cols-2">
        <section className="card p-4">
          <h2 className="mb-3 text-lg font-semibold">Top items</h2>
          <ul className="space-y-2">
            {demoData.topItems.map((item) => (
              <li key={item.item} className="flex items-center justify-between gap-4 text-sm">
                <span className="capitalize">{item.item}</span>
                <span className="text-slate-600">
                  {formatMoney(item.revenue)} · {item.quantity} sold
                </span>
              </li>
            ))}
          </ul>
        </section>

        <section className="card p-4">
          <h2 className="mb-3 text-lg font-semibold">Credit</h2>
          <ul className="space-y-2">
            {demoData.credits.map((credit) => (
              <li key={credit.partyName} className="flex items-center justify-between gap-4 text-sm">
                <span>{credit.partyName}</span>
                <span className="font-medium">{formatMoney(credit.balance)}</span>
              </li>
            ))}
          </ul>
        </section>
      </div>

      {/* Recent Entries */}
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
              {demoData.recent.map((entry) => (
                <tr key={entry.id} className="border-t border-slate-900/5">
                  <td className="whitespace-nowrap px-4 py-2 text-slate-600">
                    {formatTime(entry.createdAt)}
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

      <footer className="pb-8 text-center text-xs text-slate-500">
        This is a demo dashboard with synthetic data.{" "}
        <Link className="underline" href="/">
          Back to KhataBot
        </Link>
      </footer>
    </main>
  );
}
