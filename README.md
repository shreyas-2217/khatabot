# KhataBot

A Telegram ledger for small Indian shops. Send a sale, expense, or udhaar in
English, Hindi, or Kannada — by text or voice — and KhataBot parses it, shows
what it understood, and saves it only after you tap **Save**.

**Live bot:** https://t.me/khatabot_demo_bot

Built to run on free tiers only: Vercel Hobby, Supabase free Postgres, Google
AI Studio's free Gemini tier, and Telegram. **Never enable billing.**

## The problem

Small shops track sales and customer credit (udhaar) in a paper notebook.
Installing and learning an accounting app is too much friction. The shopkeeper
already uses Telegram, so the ledger should live there — in the language they
already speak, with voice notes for people who do not want to type.

## What it does

- **Text and voice entries** in English, Hindi, and Kannada, including Latin
  transliteration (`paanch biscuit becha pachaas rupaye`).
- **Confirmation before saving.** Every line and the total are shown with
  **Save / Edit / Cancel**. Saving is idempotent; a second tap says “Already
  saved”.
- **No guessing.** If the amount, item, or party name is missing, KhataBot asks
  one short question, stores the partial draft, and merges the reply. It gives
  up after two rounds.
- **Evening summary** at 20:00 IST with sales, expenses, profit, top items,
  credit given today, and outstanding credit.
- **Private dashboard** with a signed 7-day link: today's KPIs, seven-day
  sales-vs-expenses chart, top items, credit balances, recent entries, and CSV.
- **Undo** the last saved batch within 24 hours.
- **Light limits** to stay inside free quotas: 30 parsed text/voice messages
  per chat per IST day, 20 entries per message, 30-minute draft expiry.

## Architecture

```mermaid
flowchart LR
  T[Telegram] -->|webhook + secret header| W[Next.js /api/telegram]
  W -->|claim update_id| DB[(Supabase Postgres)]
  W -->|200 immediately, then after work| P[Gemini parser]
  P -->|Zod-validated JSON| D[pending_entries]
  D -->|Save| E[entries]
  C[Vercel cron 20:00 IST] -->|Bearer CRON_SECRET| S[Daily summary]
  S --> T
  B[/dashboard?token=.../] -->|HMAC-signed 7-day token| Q[SQL aggregates]
  Q --> DB
  X[/api/dashboard/export/] -->|signed token| CSV[CSV download]
```

## How a message flows

1. Telegram POSTs an update. The route checks
   `X-Telegram-Bot-Api-Secret-Token` with a timing-safe comparison.
2. It claims `processed_updates.update_id` with `on conflict do nothing`. If the
   claim cannot be written, it returns `503` so Telegram retries. A duplicate
   returns `200` without doing work again.
3. The route returns `200` quickly and runs parsing in `after()`.
4. Gemini returns strict JSON, validated by Zod and normalized. Missing values
   become a clarification question, never an invented amount.
5. The draft is shown with inline buttons. Save inserts all entries in one
   transaction with the draft id as `batch_id`.

One open draft per shop, 30-minute expiry, at-most-once processing (the
trade-off: a crash after the claim is not retried), and a 24-hour undo that
removes the whole batch.

## Data model

| Table | Purpose |
| --- | --- |
| `shops` | One row per Telegram chat: name, language, onboarding step |
| `entries` | Saved sales, expenses, credit given/received, with `shop_id` and `batch_id` |
| `pending_entries` | The single open draft, parsed JSON, transcript, expiry, clarification state |
| `processed_updates` | Idempotency claim for every webhook update |
| `summary_runs` | Per-shop/per-day claim so the evening summary sends once |

All tables have RLS enabled with no policies. The app uses the server-side
service-role/pooled connection; the anon key cannot read anything.

## Tech stack

| Layer | Choice |
| --- | --- |
| App | Next.js 16 App Router, React 19, TypeScript |
| Styling | Tailwind CSS 4 |
| Database | Supabase Postgres, `postgres` driver, plain SQL migrations |
| AI | Gemini Interactions API, free tier, strict JSON schema, Zod validation |
| Bot | Telegram Bot API webhook, inline keyboards |
| Charts | Recharts |
| Tests | Vitest, 45 synthetic fixtures, mocked AI/Telegram/DB |
| CI | GitHub Actions: lint, type-check, coverage, build |
| Hosting | Vercel Hobby + Vercel Cron |

## Local setup

```bash
npm install
cp .env.example .env.local   # fill in the values
npm run db:migrate
npm run dev
```

You need a BotFather bot, a Supabase project, and a Google AI Studio key. Follow
[docs/manual-setup.md](docs/manual-setup.md). For local webhook testing, expose
the app over HTTPS with a tunnel, set `APP_URL`, then:

```bash
npm run telegram:set-webhook
```

Open the bot and send `/start`.

## Environment

All secrets are server-side only. There are no `NEXT_PUBLIC_` variables.

| Variable | Purpose |
| --- | --- |
| `TELEGRAM_BOT_TOKEN` | Bot token from BotFather |
| `TELEGRAM_WEBHOOK_SECRET` | Compared timing-safely with the Telegram secret header |
| `GEMINI_API_KEY` | Google AI Studio key (billing off) |
| `GEMINI_MODEL` | Model id, default `gemini-3.5-flash-lite` |
| `DATABASE_URL` | Supabase pooled Postgres URL (port 6543, `sslmode=require`, password URL-encoded) |
| `DASHBOARD_LINK_SECRET` | 32+ character HMAC key for dashboard links |
| `CRON_SECRET` | Bearer secret required by `/api/cron/daily` |
| `APP_URL` | Public HTTPS origin used in links and the webhook |
| `PER_CHAT_DAILY_LIMIT` | Parsed messages per chat per IST day, default `30` |
| `BOT_BLOCKLIST` | Comma-separated chat ids that must never be served |

Generate secrets:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"
```

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Local dev server |
| `npm run build` | Production build |
| `npm run lint` | ESLint |
| `npm run typecheck` | `tsc --noEmit` |
| `npm test` | 137 tests |
| `npm run test:coverage` | Tests with coverage thresholds |
| `npm run verify` | Lint, type-check, test, and build in one command |
| `npm run db:migrate` | Apply `db/migrations/*.sql` |
| `npm run telegram:set-webhook` | Register the webhook; `DRY_RUN=1` prints without calling |
| `npm run gemini:smoke` | One real parse against Gemini |
| `npm run seed:demo` | Insert synthetic demo entries |

### Demo data

Create a shop with `/start` first, then find its id:

```sql
select id, telegram_chat_id, name from shops;
```

Seed 56 days of synthetic entries:

```bash
ALLOW_SEED=yes node scripts/seed-demo.mjs --shop <shop-uuid>
# reset only this shop's demo rows first:
ALLOW_SEED=yes node scripts/seed-demo.mjs --shop <shop-uuid> --reset
```

Windows PowerShell:

```powershell
$env:ALLOW_SEED = "yes"
node scripts/seed-demo.mjs --shop <shop-uuid> --reset
```

`--reset` (or `DEMO_RESET=yes`) deletes only rows with `note = 'demo-seed'` for
that shop. The script prints a 7-day dashboard link. Only synthetic data is
inserted; never show a real shopkeeper's data in a demo.

## Testing and CI

```bash
npm run verify
```

The AI, Telegram API, and database are mocked. `tests/fixtures/messages.json`
contains 45 synthetic English, Hindi, Kannada, transliteration, validation,
clarification, and voice cases. Coverage thresholds cover `lib/parser/**`,
`lib/dashboard/token.ts`, and `lib/summary/**`.

GitHub Actions runs lint, type-check, coverage, and a production build on every
push and pull request. No secrets are required in CI.

## Deploy

Production: https://khatabot-indol.vercel.app

Deployment runbook: [docs/deployment.md](docs/deployment.md).

Short checklist after deploying:

- [ ] `/api/telegram` rejects a missing or wrong secret with `401`.
- [ ] `/start`, language choice, and shop name work.
- [ ] Text sale, expense, and credit save once; a second Save says “Already saved”.
- [ ] A missing amount asks a question instead of guessing.
- [ ] Voice note shows a transcript; Cancel clears it.
- [ ] `/today` and `/summary` agree with the 20:00 IST cron.
- [ ] `/dashboard` opens on a phone; CSV downloads.
- [ ] `/undo` removes the last batch; older than 24 hours is refused.
- [ ] Cron rejects a missing/wrong bearer secret; logs contain no message text,
      transcripts, names, or tokens.
- [ ] Billing is off on Vercel, Supabase, and Google AI Studio.

## Privacy

- Full messages, transcripts, audio, names, and tokens are never logged. The
  logger accepts an allowlist of fields only.
- A voice transcript lives on the draft and is cleared on save, cancel, or
  expiry.
- Every query is scoped by `shop_id`; dashboard links are HMAC-signed and expire
  after 7 days. Anyone with the link can read that shop's dashboard, so treat it
  as a private link.
- Demo data is synthetic.

## Limits

- One shop per Telegram chat; no staff accounts or multi-user roles.
- Rupees only; no GST/tax handling, inventory, or stock tracking.
- Gemini free-tier quotas apply; 429s produce a friendly retry message.
- The dashboard is link-based and read-only, not an authenticated account.
- `/summary` currently means “today”; historical ranges are on the dashboard,
  not in chat.
- Voice notes must be under 5 MB.
- Undo removes a saved batch entirely; it does not restore stock.
- Processing is at-most-once: a crash after the update claim is not retried.

## Future work

- WhatsApp channel and more Indian languages.
- Date/range commands in chat (`/range`, `/lastweek`) and party statements.
- Per-entry edit forms and payment reminders.
- Receipt photos with OCR.
- Real authentication, multiple shops, and staff roles.
- Inventory, PDF invoices, GST summaries, and Tally export.
- Richer analytics and low-confidence review queues.

## Demo

See [docs/demo-script.md](docs/demo-script.md) for a short recording script.

## License

MIT — see [LICENSE](LICENSE).
