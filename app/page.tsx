export default function HomePage() {
  return (
    <main className="mx-auto flex min-h-screen max-w-2xl flex-col justify-center gap-8 px-6 py-16">
      <div className="flex items-center gap-3 text-sm font-medium tracking-wide text-teal-800">
        <span className="rounded-full bg-teal-800/10 px-3 py-1">KhataBot</span>
        <span>Telegram ledger</span>
      </div>

      <div className="space-y-4">
        <h1 className="text-4xl font-semibold tracking-tight sm:text-5xl">
          A ledger that lives in your chat.
        </h1>
        <p className="max-w-xl text-lg leading-relaxed text-slate-700">
          Send a sale, expense, or udhaar in English, Hindi, or Kannada — by text or
          voice. KhataBot reads it, shows you the entry, and saves it only when you tap
          Save.
        </p>
      </div>

      <ul className="grid gap-3 text-sm text-slate-700 sm:grid-cols-2">
        <li className="card p-4">Text and voice entries in three languages</li>
        <li className="card p-4">A daily summary at 8 pm IST</li>
        <li className="card p-4">A private dashboard with a 7-day link</li>
        <li className="card p-4">CSV export and one-tap undo</li>
      </ul>

      <p className="text-sm text-slate-500">
        Open the bot in Telegram and send <code className="rounded bg-slate-900/5 px-1.5 py-0.5">/start</code>.
      </p>
    </main>
  );
}
