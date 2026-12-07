# KhataBot 📒

<div align="center">

**A Telegram ledger for small Indian shops — in English, Hindi, and Kannada**

[![Live Demo](https://img.shields.io/badge/Live-khatabot--indol.vercel.app-teal?style=for-the-badge)](https://khatabot-indol.vercel.app)
[![Telegram Bot](https://img.shields.io/badge/Telegram-@khatabot__demo__bot-blue?style=for-the-badge&logo=telegram)](https://t.me/khatabot_demo_bot)

[![Next.js](https://img.shields.io/badge/Next.js-16-black?logo=next.js)](https://nextjs.org)
[![React](https://img.shields.io/badge/React-19-61DAFB?logo=react)](https://react.dev)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.9-3178C6?logo=typescript)](https://www.typescriptlang.org)
[![Tailwind](https://img.shields.io/badge/Tailwind-4-06B6D4?logo=tailwindcss)](https://tailwindcss.com)
[![MCP](https://img.shields.io/badge/MCP-server-6E56CF?logo=modelcontextprotocol)](mcp/README.md)
[![Tests](https://img.shields.io/badge/Tests-234-green)]()
[![License](https://img.shields.io/badge/License-MIT-yellow)](LICENSE)

</div>

---

## Why

Small Indian shops track sales and customer credit (udhaar) in a paper notebook. Installing
and learning an accounting app is too much friction. The shopkeeper already uses Telegram, so
the ledger lives there — in the language they already speak, with voice notes for people who
don't want to type.

Send a sale, expense, or udhaar and KhataBot:

1. **Parses** it with Gemini (strict JSON + Zod), falling back to a built-in rule-based parser
   when `OFFLINE_PARSER=1`
2. **Shows** what it understood — item, quantity, amount
3. **Saves** only after you tap **Save**. Nothing is auto-saved.

```
You: "5 biscuit packets sold 50 rupees"

Bot: 📝 Sale
     Item: Biscuit packets
     Quantity: 5
     Amount: ₹50
     Total: ₹50

     [Save] [Edit] [Cancel]
```

---

## What it does

| Capability | How it works |
|------------|--------------|
| 🗣️ **Text & voice entry** | Telegram webhook → Gemini or offline parser → confirm-first draft. English, Hindi, Kannada; Devanagari/Kannada script or Latin transliteration |
| 🔍 **Smart clarification** | Missing amount/item/party produces one short question; the reply is merged back into the same draft (max 2 attempts) |
| 📊 **Dashboard** | HMAC-signed private link: KPIs, charts, top items, credit balances |
| ⏰ **Daily summary** | Vercel cron at **8 PM IST** sends the day's totals to every ready shop |
| 💡 **Weekly insight** | Vercel cron **Monday 9 AM IST** sends a digest: week-over-week deltas, aging udhaar, price changes, the most unusual day |
| 🤖 **MCP server** | Exposes the ledger to AI agents over stdio. Read-only by default; one opt-in write tool |
| 📥 **CSV export** | Dashboard download, also available as an MCP tool |
| ↩️ **One-tap undo** | Removes the last saved batch within 24 hours |
| 🛟 **Quota resilience** | 429 retry with backoff, a 60-second parse cache, and an offline text parser |
| 🔐 **Privacy** | No PII in logs, HMAC links, Row Level Security on every table |
| 💸 **Free** | Vercel Hobby + Supabase free + Gemini free tier |

---

## Bot commands

| Command | Action |
|---------|--------|
| `/start` | Onboard: pick language, then enter the shop name |
| `/help` | Command list and examples |
| `/today` | Today's totals |
| `/summary` | The current day's summary |
| `/lastweek` | Rolling last 7 days |
| `/thismonth` | Month-to-date |
| `/weekly` | Last completed Mon–Sun insight. Resends the stored cron digest if it exists, otherwise builds it read-only |
| `/party <name>` | Statement and outstanding balance for one customer |
| `/dashboard` | Private dashboard link |
| `/undo` | Undo the last saved batch (24-hour window) |
| `/cancel` | Discard a pending draft |
| `/language` | Change language |

Confirmations use inline **Save / Edit / Cancel** buttons. Every message is deduplicated by
`update_id` before processing, so Telegram retries can never double-save an entry.

---

## Architecture

```
Telegram ──webhook + secret──▶ Next.js API ──claim update_id──▶ Postgres
                                    │
                                    ├── parse ──▶ Gemini (strict JSON, 20 s timeout)
                                    │              ├─ 429: retry with backoff
                                    │              ├─ minute cache: duplicate = no quota
                                    │              └─ OFFLINE_PARSER=1: rule parser
                                    │
                                    └── confirm ──▶ Save / Edit / Cancel ──▶ entries

Vercel Cron (8 PM IST daily) ──▶ daily summary ──▶ Telegram
Vercel Cron (Mon 9 AM IST)   ──▶ weekly insight ──▶ Telegram (digest stored in insights)
AI agent ──MCP stdio──▶ KhataBot MCP server ──▶ Postgres (read-only by default)
Dashboard ──HMAC-signed link──▶ SQL aggregates
```

Request lifecycle: the webhook validates the timing-safe Telegram secret, claims the
`update_id` in Postgres, routes commands or entry text/voice, and only inserts entries after
explicit confirmation. Every draft carries a parsed payload, transcript, expiry, and
clarification state.

---

## Weekly insight — how it works

- **Window:** the last *fully finished* Monday–Sunday week in IST. On any day it is strictly
  before the current week, so the digest never includes a partial week.
- **Digest contents:** sales with a week-over-week delta (falls back to the stored previous
  digest's numbers when last week had no entries), expenses, profit, top-item changes,
  udhaar older than 7 days, item price changes (only when ≥10% **and** ≥₹1), and the single
  most unusual day (z-score ≥ 2.2). Rendered in the shop's language.
- **Claim lifecycle:** the `insights` row is also the cron lock. `claim` inserts on
  `(shop_id, week_start)` conflict; a row with a null digest is adopted on retry, so a crash
  cannot wedge the week. `persist` fills in the digest and key numbers after sending;
  `release` deletes the claim if sending fails.
- **`/weekly` is read-only:** it never claims or persists, so asking for the insight cannot
  interfere with the scheduled run.

---

## MCP server

KhataBot ships a [Model Context Protocol](https://modelcontextprotocol.io) server (stdio).
Any MCP-speaking agent — OpenCode, Claude, Cursor — can query the ledger in plain language.

```bash
npm run mcp     # reads DATABASE_URL; read-only unless writes are enabled
```

| Tool | Answers |
|------|---------|
| `get_daily_summary(date?)` | One day: sales, expenses, profit, udhaar, top items |
| `get_weekly_report(week_start?)` | A Mon–Sun week with per-day totals; defaults to the last finished week |
| `list_entries(from, to, type?, limit?)` | Raw entries in a range, filterable by type |
| `get_credit_book()` | Outstanding udhaar per customer with days outstanding |
| `export_csv(from, to)` | The dashboard CSV as text |
| `add_entry(...)` | **Write tool — not registered at all unless `KHATABOT_MCP_ALLOW_WRITES=1`** |

Every tool returns a one-line human `summary` plus structured JSON. Shop scope resolves as:
explicit `shop_id` argument → `KHATABOT_MCP_SHOP_ID` → auto-detect when exactly one shop
exists → otherwise an error listing the shops.

Setup, agent configs, and security notes: **[mcp/README.md](mcp/README.md)**.
Five real example Q&As generated from the test suite: **[docs/mcp-demo.md](docs/mcp-demo.md)**.

---

## Free-tier resilience

Gemini's free tier meters requests and occasionally throttles. Three layers keep the bot
usable without paid services:

1. **429 backoff** — up to two retries at 400 ms and 800 ms before surfacing a "busy" message.
2. **Minute cache** — identical text, voice bytes, or clarification replies within the same
   60-second bucket reuse the previous parse (bounded at 200 entries, per process).
3. **Offline parser** (`OFFLINE_PARSER=1`) — a rule-based parser for common English, Hindi,
   and Kannada sentence shapes. It never invents values: missing fields become clarification
   questions. Voice entry is unavailable in this mode because it needs transcription.

`502/503/504` are also retried once when the first attempt failed fast, so a demand spike does
not double the user's wait.

---

## Data model

| Table | Purpose |
|-------|---------|
| `shops` | One row per Telegram chat: name, language, onboarding step |
| `entries` | Saved sales, expenses, credit given/received (FIFO credit book is derived) |
| `pending_entries` | Current draft: parsed JSON, transcript, status, clarification state, expiry |
| `processed_updates` | Idempotency claim for every webhook update |
| `summary_runs` | Per-shop/per-day claim for the evening summary |
| `insights` | Per-shop/per-week digest + key numbers; the row doubles as the weekly cron claim |

All tables have Row Level Security enabled with no policies. The app uses the service-role
connection; the anon key can read nothing.

---

## Tech stack

| Layer | Technology |
|-------|------------|
| Frontend | Next.js 16 App Router, React 19, TypeScript (strict) |
| Styling | Tailwind CSS 4 |
| Database | Supabase Postgres, `postgres` driver, plain SQL |
| AI | Gemini API (free tier), strict JSON schema, Zod validation |
| Bot | Telegram Bot API webhook, inline keyboards |
| Agent access | MCP server (`@modelcontextprotocol/sdk`), stdio transport |
| Charts | Recharts |
| Testing | Vitest, 234 tests, in-memory DB/Telegram/AI fakes |
| Quality gate | `npm run verify` — lint, typecheck, 234 tests, production build |
| Hosting | Vercel Hobby + Vercel Cron |

---

## Getting started

**Prerequisites:** Node.js 22+, a Telegram bot from [@BotFather](https://t.me/BotFather), a
Supabase project (free), and a Google AI Studio key (free, billing off).

```bash
git clone https://github.com/shreyas-2217/khatabot.git
cd khatabot
npm install

# Configure environment
cp .env.example .env.local        # Windows: copy .env.example .env.local
# Fill in the values from the table below

npm run db:migrate                # apply db/migrations/*.sql
npm run telegram:set-webhook      # needs a public APP_URL
npm run dev
```

Full walkthrough: [docs/manual-setup.md](docs/manual-setup.md).

### Environment variables

| Variable | Purpose |
|----------|---------|
| `TELEGRAM_BOT_TOKEN` | Bot token from BotFather |
| `TELEGRAM_WEBHOOK_SECRET` | Timing-safe webhook verification (8+ chars) |
| `GEMINI_API_KEY` | Google AI Studio key |
| `GEMINI_MODEL` | Model id; defaults to `gemini-3.5-flash-lite` |
| `DATABASE_URL` | Supabase pooled Postgres URL (port 6543, `sslmode=require`) |
| `DASHBOARD_LINK_SECRET` | HMAC key for dashboard links (32+ chars) |
| `CRON_SECRET` | Bearer secret for the cron routes (8+ chars) |
| `APP_URL` | Public HTTPS origin, no trailing slash |
| `OFFLINE_PARSER` | `1` uses the rule-based text parser instead of Gemini |
| `PER_CHAT_DAILY_LIMIT` | Parsed messages per chat per IST day; defaults to 30 |
| `BOT_BLOCKLIST` | Comma-separated Telegram chat ids that are never served |

Generate secrets:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"
```

The MCP server has its own optional variables (`KHATABOT_MCP_SHOP_ID`,
`KHATABOT_MCP_ALLOW_WRITES`) — see [mcp/README.md](mcp/README.md).

---

## Deploy

1. Push to GitHub, import the repo into Vercel.
2. Add the environment variables above to the Vercel project.
3. Run `npm run db:migrate` once against the production `DATABASE_URL`.
4. Deploy. `vercel.json` registers both cron jobs automatically.

| Cron route | Schedule (UTC) | IST | Job |
|------------|----------------|-----|-----|
| `/api/cron/daily` | `30 14 * * *` | 8:00 PM daily | Day summary; expires stale drafts; prunes processed updates older than 7 days |
| `/api/cron/weekly` | `30 3 * * 1` | Monday 9:00 AM | Weekly insight for the last completed week |

Both routes require `Authorization: Bearer $CRON_SECRET` (timing-safe comparison) and return
`401 {"ok":false}` without it. Deployment notes: [docs/deployment.md](docs/deployment.md).

---

## Scripts

| Command | Description |
|---------|-------------|
| `npm run dev` | Start the dev server |
| `npm run build` | Production build |
| `npm run verify` | Lint + typecheck + tests + build |
| `npm test` | Run all 234 tests |
| `npm run test:coverage` | Tests with coverage thresholds |
| `npm run db:migrate` | Apply pending SQL migrations |
| `npm run telegram:set-webhook` | Register the Telegram webhook |
| `npm run seed:demo` | Insert synthetic demo data |
| `npm run gemini:smoke` | Check the Gemini key and model |
| `npm run mcp` | Start the MCP server (stdio) |

---

## Testing

```bash
npm test              # 234 tests across 37 files
npm run test:coverage # with thresholds for parser, dashboard, and summary
npm run verify        # full local CI
```

The suite runs against in-memory fakes for Postgres, Telegram, and Gemini, so it needs no
network or database. `tests/fixtures/messages.json` adds 45 synthetic parsing cases covering
English, Hindi, Kannada, transliteration, voice, validation, clarification, and edge cases.
Coverage thresholds are enforced for `lib/parser/**`, `lib/summary/**`, and
`lib/dashboard/token.ts`.

---

## Repository layout

```
app/                 Next.js routes: telegram webhook, cron routes, dashboard, landing page
lib/
  db/                types, mappers, repo SQL, FIFO credit book
  parser/            Gemini client, prompts, schema, normalize, cache, offline parser
  telegram/          webhook, handlers, commands, ledger flow, keyboards
  insights/          digest builder + shared composer
  cron/              daily and weekly orchestration
  summary/           day summary builder
  dashboard/         HMAC tokens, CSV export
  i18n/              English, Hindi, Kannada messages
mcp/                 MCP server and tool implementations
db/migrations/       0001_init.sql, 0002_insights.sql
tests/               Vitest suites and fakes
docs/                setup, deployment, MCP demo, demo script
scripts/             migrate, webhook, seed, Gemini smoke test
```

---

## Docs

- [Manual setup](docs/manual-setup.md) — Supabase, BotFather, Vercel, first run
- [Deployment](docs/deployment.md) — production checklist and cron
- [MCP server](mcp/README.md) — tools, agent configs, enabling writes
- [MCP demo](docs/mcp-demo.md) — five real Q&As generated from the test suite
- [Demo script](docs/demo-script.md) — a walkthrough for presenting the project

---

## Roadmap

- [ ] WhatsApp channel
- [ ] More Indian languages (Tamil, Telugu, Marathi)
- [x] Date/range commands (`/lastweek`, `/thismonth`, `/weekly`)
- [x] Party statements (`/party Ramesh`)
- [ ] Receipt photos with OCR
- [ ] Payment reminders
- [ ] PDF invoices and GST summaries
- [ ] Multi-shop and staff roles

---

## Engineering notes

- **At-most-once processing:** every webhook update is claimed in `processed_updates` before
  any work, so Telegram retries are safe.
- **Multilingual parsing:** Gemini returns strict JSON validated by Zod; a repair prompt gets
  one second chance before the user is asked to rephrase.
- **Privacy:** logs contain ids and error codes only — never entry text, party names, or
  amounts. Dashboard links are HMAC-signed and expire.
- **Free-tier discipline:** no paid service is required anywhere in the stack.

---

## License

MIT — see [LICENSE](LICENSE).

---

<div align="center">

**[Live Site](https://khatabot-indol.vercel.app)** · **[Telegram Bot](https://t.me/khatabot_demo_bot)**

Made with ❤️ for small shopkeepers

</div>
