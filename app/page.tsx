import Link from "next/link";

const ASCII_FIELD = `
··········+·····················+·····················+·········
··········|·····················|·····················|·········
  "sold 5 biscuits 50rs"  ───▶  Gemini  ───▶  { type: sale }
··········|·····················|·····················|·········
··········+·····················+·····················+·········
··········|·····················|·····················|·········
  "राम को 300 उधार"  ─────▶  parse  ─────▶  credit_given
··········|·····················|·····················|·········
··········+·····················+·····················+·········
`.trim();

const STACK = [
  { layer: "Runtime", tech: "Next.js 16, React 19, TypeScript" },
  { layer: "Styling", tech: "Tailwind CSS 4" },
  { layer: "Database", tech: "Supabase Postgres, plain SQL" },
  { layer: "AI", tech: "Gemini API, Zod validation" },
  { layer: "Bot", tech: "Telegram Bot API, webhooks" },
  { layer: "Testing", tech: "Vitest, 140 tests" },
  { layer: "Deploy", tech: "Vercel Hobby, cron" },
];

const FEATURES = [
  {
    title: "Voice and text",
    desc: "English, Hindi, Kannada. Transliteration works.",
  },
  {
    title: "Confirm before save",
    desc: "Every entry shown with item, qty, amount. Tap Save.",
  },
  {
    title: "Smart clarification",
    desc: "Missing amount? One question, not a guess.",
  },
  {
    title: "Dashboard",
    desc: "KPIs, charts, top items, credit balances, CSV.",
  },
  {
    title: "Evening summary",
    desc: "8 PM IST. Sales, expenses, profit, credit.",
  },
  {
    title: "One-tap undo",
    desc: "Remove the last batch within 24 hours.",
  },
];

export default function HomePage() {
  return (
    <>
      {/* Nav */}
      <nav className="container flex items-center justify-between py-[var(--space-lg)]">
        <span className="font-display text-[var(--text-title)] font-semibold tracking-[var(--tracking-display)]">
          KhataBot
        </span>
        <div className="flex items-center gap-[var(--space-md)]">
          <a
            href="https://github.com/shreyas-2217/khatabot"
            className="text-[var(--text-sm)] text-[var(--color-muted)] hover:text-[var(--color-ink)]"
          >
            GitHub
          </a>
          <a
            href="https://t.me/khatabot_demo_bot"
            className="key key--primary text-[var(--text-sm)]"
            style={{ minHeight: 40, padding: "0 var(--space-md)" }}
          >
            Try the bot
          </a>
        </div>
      </nav>

      {/* Hero */}
      <section className="container" style={{ paddingTop: "var(--space-3xl)", paddingBottom: "var(--section-gap)" }}>
        <div className="grid gap-[var(--space-2xl)] max-lg:grid-cols-1" style={{ gridTemplateColumns: "5fr 7fr" }}>
          <div className="flex flex-col justify-center gap-[var(--space-lg)]">
            <h1>Ledger in your chat</h1>
            <p className="lead">
              Telegram bot for Indian shops. Voice and text, AI parsing, confirm before save.
            </p>
            <div className="flex gap-[var(--space-md)]">
              <Link href="/dashboard-demo" className="key key--primary">
                See the dashboard
              </Link>
              <a href="#how" className="key">
                How it works
              </a>
            </div>
          </div>
          <div className="cut graphite overflow-hidden" style={{ padding: "var(--space-lg)" }}>
            <pre
              className="text-[var(--text-sm)] leading-relaxed"
              style={{ fontFamily: "var(--font-outlier)", color: "var(--color-graphite-ink)" }}
            >
              <code>{ASCII_FIELD}</code>
            </pre>
          </div>
        </div>
      </section>

      {/* Problem */}
      <section className="section--tight" style={{ background: "var(--color-paper-2)" }}>
        <div className="container">
          <div className="max-w-[65ch]">
            <h2 style={{ marginBottom: "var(--space-lg)" }}>The problem</h2>
            <p className="lead">
              Small shops track sales and credit in a paper notebook. 
              Installing an accounting app is too much friction. 
              The shopkeeper already uses Telegram.
            </p>
          </div>
        </div>
      </section>

      {/* How it works */}
      <section id="how" className="section">
        <div className="container">
          <h2 style={{ marginBottom: "var(--space-2xl)" }}>How it works</h2>
          <div className="grid gap-[var(--space-md)] max-md:grid-cols-1" style={{ gridTemplateColumns: "1fr 1fr" }}>
            <div className="cut graphite" style={{ padding: "var(--space-lg)" }}>
              <p className="text-[var(--text-sm)] muted" style={{ marginBottom: "var(--space-sm)", color: "var(--color-graphite-muted)" }}>
                Input
              </p>
              <pre style={{ fontFamily: "var(--font-outlier)", fontSize: "var(--text-sm)" }}>
                <code className="text-[var(--color-graphite-ink)]">
{`"5 biscuit packets sold 50 rupees"

or voice note:
"दो चाय बीस रुपये"`}
                </code>
              </pre>
            </div>
            <div className="cut graphite" style={{ padding: "var(--space-lg)" }}>
              <p className="text-[var(--text-sm)]" style={{ marginBottom: "var(--space-sm)", color: "var(--color-graphite-muted)" }}>
                Output
              </p>
              <pre style={{ fontFamily: "var(--font-outlier)", fontSize: "var(--text-sm)" }}>
                <code>
                  <span style={{ color: "var(--color-graphite-ink)" }}>{"{"}</span>
                  {"\n"}
                  <span style={{ color: "var(--color-graphite-ink)" }}>{"  type: "}</span>
                  <span style={{ color: "var(--color-accent-2)" }}>{'"sale"'}</span>
                  <span style={{ color: "var(--color-graphite-ink)" }}>,</span>
                  {"\n"}
                  <span style={{ color: "var(--color-graphite-ink)" }}>{"  item: "}</span>
                  <span style={{ color: "var(--color-accent-2)" }}>{'"biscuit packets"'}</span>
                  <span style={{ color: "var(--color-graphite-ink)" }}>,</span>
                  {"\n"}
                  <span style={{ color: "var(--color-graphite-ink)" }}>{"  quantity: "}</span>
                  <span style={{ color: "var(--color-accent-2)" }}>5</span>
                  <span style={{ color: "var(--color-graphite-ink)" }}>,</span>
                  {"\n"}
                  <span style={{ color: "var(--color-graphite-ink)" }}>{"  amount: "}</span>
                  <span style={{ color: "var(--color-accent-2)" }}>50</span>
                  {"\n"}
                  <span style={{ color: "var(--color-graphite-ink)" }}>{"}"}</span>
                </code>
              </pre>
            </div>
          </div>
          <p className="muted" style={{ marginTop: "var(--space-lg)", fontSize: "var(--text-sm)" }}>
            Gemini parses, Zod validates, the bot confirms. Nothing saved until you tap Save.
          </p>
        </div>
      </section>

      {/* Architecture */}
      <section className="section--tight" style={{ borderTop: "var(--rule-hair) solid var(--color-rule)" }}>
        <div className="container">
          <h2 style={{ marginBottom: "var(--space-2xl)" }}>Architecture</h2>
          <div
            className="cut max-md:overflow-x-auto"
            style={{
              padding: "var(--space-lg)",
              display: "grid",
              gridTemplateColumns: "auto 1fr auto 1fr auto",
              alignItems: "center",
              gap: "var(--space-md) var(--space-lg)",
              fontSize: "var(--text-sm)",
              minWidth: "fit-content",
            }}
          >
            <span className="font-display font-medium">Telegram</span>
            <span style={{ color: "var(--color-muted)" }}>webhook + secret</span>
            <span style={{ color: "var(--color-accent)" }}>→</span>
            <span>Next.js API</span>
            <span style={{ color: "var(--color-muted)" }}>claim update_id</span>

            <span className="font-display font-medium">Parser</span>
            <span style={{ color: "var(--color-muted)" }}>strict JSON</span>
            <span style={{ color: "var(--color-accent)" }}>→</span>
            <span>Gemini + Zod</span>
            <span style={{ color: "var(--color-muted)" }}>validate, normalize</span>

            <span className="font-display font-medium">Confirm</span>
            <span style={{ color: "var(--color-muted)" }}>inline buttons</span>
            <span style={{ color: "var(--color-accent)" }}>→</span>
            <span>Postgres</span>
            <span style={{ color: "var(--color-muted)" }}>batch insert</span>

            <span className="font-display font-medium">Cron</span>
            <span style={{ color: "var(--color-muted)" }}>8 PM IST</span>
            <span style={{ color: "var(--color-accent)" }}>→</span>
            <span>Summary</span>
            <span style={{ color: "var(--color-muted)" }}>per shop, per day</span>
          </div>
        </div>
      </section>

      {/* Stack */}
      <section className="section">
        <div className="container">
          <h2 style={{ marginBottom: "var(--space-2xl)" }}>Stack</h2>
          <div className="cut overflow-hidden">
            <table style={{ width: "100%", borderCollapse: "collapse" }}>
              <tbody>
                {STACK.map((row, i) => (
                  <tr
                    key={row.layer}
                    style={{
                      borderTop: i > 0 ? "var(--rule-hair) solid var(--color-rule)" : undefined,
                    }}
                  >
                    <td
                      className="font-display"
                      style={{
                        padding: "var(--space-md) var(--space-lg)",
                        fontWeight: 500,
                        width: "160px",
                      }}
                    >
                      {row.layer}
                    </td>
                    <td
                      style={{
                        padding: "var(--space-md) var(--space-lg)",
                        color: "var(--color-ink-2)",
                      }}
                    >
                      {row.tech}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* Features */}
      <section className="section--tight" style={{ background: "var(--color-paper-2)" }}>
        <div className="container">
          <h2 style={{ marginBottom: "var(--space-2xl)" }}>What it does</h2>
          <div
            className="grid max-lg:grid-cols-2 max-sm:grid-cols-1"
            style={{
              gridTemplateColumns: "repeat(3, 1fr)",
              gap: "var(--gap-columns)",
            }}
          >
            {FEATURES.map((f) => (
              <div key={f.title} className="cut" style={{ padding: "var(--space-lg)" }}>
                <h3 style={{ marginBottom: "var(--space-xs)" }}>{f.title}</h3>
                <p style={{ color: "var(--color-ink-2)", fontSize: "var(--text-sm)" }}>{f.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="section">
        <div className="container" style={{ textAlign: "center" }}>
          <h2 style={{ marginBottom: "var(--space-md)" }}>Try it</h2>
          <p className="lead" style={{ marginInline: "auto", marginBottom: "var(--space-xl)" }}>
            Open the bot in Telegram and send <code>/start</code>.
          </p>
          <div className="flex justify-center gap-[var(--space-md)]">
            <a href="https://t.me/khatabot_demo_bot" className="key key--primary">
              Open in Telegram
            </a>
            <Link href="/dashboard-demo" className="key">
              View dashboard
            </Link>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer
        style={{
          borderTop: "var(--rule-hair) solid var(--color-rule)",
          paddingBlock: "var(--space-2xl)",
        }}
      >
        <div className="container">
          <div className="flex items-start justify-between max-sm:flex-col max-sm:gap-[var(--space-lg)]">
            <div>
              <span className="font-display text-[var(--text-section)] font-semibold tracking-[var(--tracking-display)]">
                KhataBot
              </span>
              <p
                style={{
                  marginTop: "var(--space-xs)",
                  color: "var(--color-muted)",
                  fontSize: "var(--text-sm)",
                }}
              >
                Runs on free tiers. Vercel, Supabase, Gemini.
              </p>
            </div>
            <div className="flex gap-[var(--space-xl)]" style={{ fontSize: "var(--text-sm)" }}>
              <a href="https://github.com/shreyas-2217/khatabot" className="text-[var(--color-ink-2)] hover:text-[var(--color-ink)]">
                GitHub
              </a>
              <a href="https://t.me/khatabot_demo_bot" className="text-[var(--color-ink-2)] hover:text-[var(--color-ink)]">
                Telegram
              </a>
              <Link href="/dashboard-demo" className="text-[var(--color-ink-2)] hover:text-[var(--color-ink)]">
                Dashboard
              </Link>
            </div>
          </div>
        </div>
      </footer>
    </>
  );
}
