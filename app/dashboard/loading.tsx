export default function DashboardLoading() {
  return (
    <main className="mx-auto max-w-5xl space-y-6">
      <div className="space-y-2">
        <div className="h-4 w-24 animate-pulse rounded bg-slate-900/10" />
        <div className="h-8 w-64 animate-pulse rounded bg-slate-900/10" />
      </div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[0, 1, 2, 3].map((index) => (
          <div key={index} className="card h-24 animate-pulse" />
        ))}
      </div>
      <div className="card h-72 animate-pulse" />
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="card h-40 animate-pulse" />
        <div className="card h-40 animate-pulse" />
      </div>
    </main>
  );
}
