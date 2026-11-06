# KhataBot — Design

**Date:** 5 November 2026
**Owner:** Shreyas Melligeri
**Status:** Draft for approval

## 1. Intent

KhataBot lets a small shopkeeper keep a digital ledger by chatting with a Telegram bot. They send a line of text or a voice note in English, Hindi, or Kannada. An LLM turns it into structured entries, the bot reads the entries back, and only saves them when the shopkeeper taps **Save**. Every evening the bot sends a day summary, and a signed link opens a mobile dashboard of sales, expenses, profit, top items, and customer credit.

**Why this project:** it is a portfolio piece for AI/automation, data analytics, and product engineering roles. It must show real engineering judgement — webhook security, idempotency, schema-validated LLM output, SQL analytics, serverless constraints — not just a call to an AI API. It must also be genuinely usable by a shopkeeper and finished within 2–3 days.

**Why now:** small vendors already use Telegram/WhatsApp daily; the friction is bookkeeping, not messaging. A chat interface removes the app-install and form-filling barrier.

## 2. Users and demo

- Primary user: a kirana owner, tailor, or street vendor with a smartphone and patchy data.
- Portfolio viewer: recruiter or interviewer who can open the bot and try it.
- All demo data is synthetic. Raw message text and audio are never persisted or logged. The parsed draft (items, amounts, names) is kept for up to 30 minutes while the shopkeeper confirms or clarifies; voice transcripts are deleted when the draft closes.

## 3. Goals

1. Text and voice input in English, Hindi, Kannada, including transliterated Hindi/Kannada.
2. Strict AI JSON contract, validated with Zod; malformed output never reaches the database.
3. Confirmation before any write; one active draft per shop; Save / Edit / Cancel / Undo.
4. Fast, verified, idempotent Telegram webhook.
5. Evening summary and on-demand `/today` / `/summary`.
6. Mobile-first dashboard with daily/weekly charts, top items, customer credit, recent entries, CSV export.
7. Runs entirely on free tiers; no billing enabled anywhere.
8. Tests, CI, README, and a recorded demo script.

## 4. Non-goals

- WhatsApp integration (documented as future work).
- Inventory, invoicing, PDFs, GST filing.
- Multiple staff accounts or roles per shop.
- Editing individual entries in the dashboard.
- Dashboard translation (bot messages are localized; dashboard labels stay English for scope).
- Password accounts. Access is a signed, time-limited link.

## 5. Anti-goals

- Saving anything without an explicit confirmation.
- Guessing a missing amount, item, or customer.
- Logging full messages, audio, or personal details.
- Pretending voice works when the audio path fails.
- Enabling billing or a paid plan to make something work.
- Hiding free-tier limits in the README.

## 6. Constraints and verified facts (November 2026)

- **Vercel Hobby:** one cron execution per day; schedule is UTC and may run within the hour. Non-commercial use only — this is a portfolio/demo, which fits.
- **Supabase free:** projects pause after a period of inactivity; the daily cron performs a real query so the project stays warm. Free database size and connection limits are sufficient for demo scale.
- **Gemini free tier:** `gemini-3.5-flash-lite` is free of charge and accepts text, image, video, and audio input. `gemini-2.5-flash` is deprecated and will route to 3.5 Flash-Lite on 1 December 2026, so it is not used. Free-tier limits change per project and are visible in AI Studio; the code must treat `429` as normal.
- **Free-tier data:** Google may use free-tier content to improve products. Therefore only synthetic/demo data is used and the README says so.
- **Audio:** Gemini accepts `audio/ogg` and `audio/opus`. Telegram voice notes are OGG/Opus and normally far below the 20 MB inline limit, so no ffmpeg or transcoding is needed.
- **Telegram:** webhook secret via `secret_token` and the `X-Telegram-Bot-Api-Secret-Token` header; webhook must return quickly; Bot API file download limit is 20 MB.
- **Stack:** Next.js 16 App Router, TypeScript, Tailwind CSS, Recharts, Vitest, GitHub Actions, Supabase Postgres.

## 7. Approaches considered

### A. Thin webhook + background processing — **chosen**

Return `200` immediately, then process with Next's `after()`: download voice, call Gemini, create the pending draft, send the reply. The Telegram webhook never waits on AI. Duplicate protection is a single `processed_updates` claim.

- **Pros:** no Telegram retries caused by slow AI; simple webhook; one deployable app.
- **Cons:** work must finish inside the function duration (60 s configured). If the platform kills the background task, the user gets no reply; the failure is logged and the claim stays, so the shopkeeper resends rather than risking a duplicate.

### B. Synchronous webhook

Process, then return `200`. Easier to trace, but a slow Gemini call can exceed Telegram's timeout and trigger retries, creating the duplicate-entry problem this project is meant to demonstrate solving. Rejected.

### C. Separate always-on worker

Polling bot on a second free host. Avoids serverless limits but adds another platform, deploy, and free-tier sleeping behaviour. Rejected for a 2–3 day scope.

## 8. Architecture

```
Telegram
   │  POST /api/telegram  (secret header)
   ▼
Next.js route ── verify secret ── claim update_id ── return 200
   │                                   │
   │ after()                           │ conflict → ignore
   ▼                                   ▼
handler ── Gemini Interactions API (text or audio)
   │            └── JSON schema + Zod validation
   ▼
pending_entries (one active draft per shop: clarifying or pending)
   │
   ├── needs clarification → ask → merge answer with one more AI call
   ├── Save → transaction → entries (with batch_id) → mark saved
   ├── Edit → cancel draft, ask for corrected message
   └── Cancel → mark cancelled

Daily cron (14:30 UTC / 20:00 IST)
   ├── per-shop summary in shop language
   ├── summary_runs unique(shop_id, summary_date) → no double send
   ├── keep-alive SELECT 1
   └── housekeeping (expired drafts, old updates)

/dashboard → HMAC signed link (7 days) → server-rendered dashboard
   └── every query scoped to the shop_id inside the verified token
```

**Runtime:** Node.js for all API routes (the Postgres driver and file download are not Edge-friendly). `maxDuration = 60` on the webhook and cron.

**Project location:** a new repository at `C:\Users\user\Documents\khatabot`, separate from the existing portfolio site. The design doc lives at `docs/superpowers/specs/2026-11-05-khatabot-design.md` in that repo.

```
app/
  api/telegram/route.ts
  api/cron/daily/route.ts
  api/dashboard/export/route.ts
  dashboard/page.tsx
  dashboard/loading.tsx
  layout.tsx
  globals.css
lib/
  env.ts
  db/{client,shops,entries,pending,updates,summaries}.ts
  parser/{schema,prompt,gemini,normalize}.ts
  telegram/{api,handlers,keyboards,format,download}.ts
  dashboard/{token,queries,csv}.ts
  i18n/messages.ts
  logger.ts
db/migrations/0001_init.sql
scripts/{migrate.mjs,set-webhook.mjs,seed-demo.mjs}
tests/fixtures/messages.json + *.test.ts
vercel.json
.env.example
README.md
```

## 9. Data model

Postgres via Supabase. Migrations are plain `.sql` files applied by `scripts/migrate.mjs` using the pooled `DATABASE_URL`; applied filenames are recorded in `schema_migrations`.

### shops
- `id uuid pk default gen_random_uuid()`
- `telegram_chat_id bigint unique not null` (stored as bigint; passed as string in code)
- `name text` (null until onboarding completes)
- `language text not null default 'en' check (language in ('en','hi','kn'))`
- `onboarding_step text not null default 'language' check (onboarding_step in ('language','name','ready'))`
- `created_at timestamptz not null default now()`

### entries
- `id uuid pk`
- `shop_id uuid not null references shops(id) on delete cascade`
- `batch_id uuid not null` (the pending draft that created it; groups multi-entry messages for undo)
- `type text not null check (type in ('sale','expense','credit_given','credit_received'))`
- `item text`
- `quantity numeric(12,3)`
- `amount numeric(12,2) not null check (amount > 0)`
- `party_name text`
- `note text`
- `source text not null default 'text' check (source in ('text','voice'))`
- `created_at timestamptz not null default now()`
- Indexes: `(shop_id, created_at desc)`, `(shop_id, type, created_at desc)`, `(shop_id, batch_id)`, `(shop_id, lower(party_name)) where party_name is not null`.

### pending_entries
- `id uuid pk`
- `shop_id uuid not null references shops(id) on delete cascade`
- `parsed_json jsonb not null` (validated partial or complete entries; never raw text or audio)
- `transcript text` (voice only; nulled when the draft closes)
- `status text not null default 'pending' check (status in ('clarifying','pending','saved','cancelled','expired'))`
- `clarification_question text` (the question shown to the shopkeeper, in their language)
- `clarification_attempts int not null default 0`
- `expires_at timestamptz not null`
- `created_at timestamptz not null default now()`
- Partial unique index: one open draft per shop — `unique (shop_id) where status in ('clarifying','pending')`.
- Index on `expires_at` for cleanup.
- On save/cancel/expire: `transcript` is set to null and the status becomes terminal.

### processed_updates
- `update_id bigint primary key`
- `chat_id bigint`
- `kind text not null default 'other' check (kind in ('text','voice','command','callback','other'))`
- `created_at timestamptz not null default now()`
- Index `(chat_id, created_at)` for the per-chat daily cap.

### summary_runs
- `id uuid pk`
- `shop_id uuid not null references shops(id) on delete cascade`
- `summary_date date not null` (Asia/Kolkata date)
- `sent_at timestamptz not null default now()`
- `unique (shop_id, summary_date)` — the cron can be retried without double-sending.

### Row-level protections
- Row Level Security enabled on every table.
- No anon/authenticated policies. The app uses the service-role connection server-side only; the secret key never reaches the browser.
- Every app query takes `shop_id` from a verified source (Telegram chat mapping or signed token). No unscoped reads in dashboard code.

### Money and credit semantics
- `sale` and `expense` drive the P&L: profit = sales − expenses for a period.
- `credit_given` (goods taken on udhaar) and `credit_received` (payment received) do not change profit; they change outstanding balance.
- Outstanding per customer = `sum(credit_given) − sum(credit_received)` grouped case-insensitively by party name.
- Amounts are totals, not per-unit prices. If the message is ambiguous, the bot asks instead of guessing.

## 10. Telegram bot behaviour

**Onboarding**
- `/start`: create a shop if the chat is new, then ask language with inline buttons (English / हिंदी / ಕನ್ನಡ). After language, ask the shop name. Then mark `ready` and show examples.
- `/help`: commands, examples, and the three languages.
- `/language`: change language.
- Unknown commands: short help hint.
- If a shop is not `ready`, plain messages are treated as onboarding answers, not ledger entries.

**Commands**
- `/today`: today's sales, expenses, profit, credit given, entry count.
- `/summary`: full summary (same numbers as the evening message, on demand).
- `/dashboard`: send a fresh signed link (7-day expiry).
- `/undo`: show the last confirmed batch (within 24 h) with a confirm button; delete the whole batch only on confirm.
- `/cancel`: cancel the active draft.

**Plain text / voice**
- One active draft per shop (clarifying or pending). A new message while a confirmation is pending cancels the old draft and tells the user. A message while a clarification is open is treated as the answer.
- Parse → if `needs_clarification`, store the partial draft with status `clarifying`, send the question in the shop language, and keep the draft. The next message is merged with the partial draft by one more AI call.
- At most two clarification rounds. After that, cancel the draft and ask for the full line.
- If the reply is actually a new entry rather than an answer, the merge response detects it, cancels the old draft, and confirms the new entries.
- Confirmation message lists every parsed entry in the shop's language, with a total, plus inline **Save / Edit / Cancel**.
- **Save:** transaction with `SELECT … FOR UPDATE` on the pending row; insert entries with `batch_id`; mark `saved`; null the transcript. A second tap answers "Already saved".
- **Edit:** mark the draft `cancelled` and ask the user to resend the corrected line. Field-level editing is out of scope.
- **Cancel:** mark `cancelled`, null the transcript, confirm.
- Drafts expire after 30 minutes; expired taps or replies tell the user to resend.
- `/undo` finds the most recent entry batch from the last 24 hours, shows all its entries, and deletes the whole batch only after confirmation. No partial undo.

**Language templates**: `lib/i18n/messages.ts` holds en/hi/kn strings for confirmations, errors, summaries, and commands. AI parsing is language-independent; it detects the input language.

**Abuse controls (open bot)**
- Per-chat daily cap of 30 parsed messages, counted from `processed_updates` where `kind in ('text','voice')` on the Asia/Kolkata day. Commands, button taps, and updates that never reached Gemini are not counted.
- `BOT_BLOCKLIST` env (comma-separated chat IDs) for manual blocking.
- Friendly "limit reached, try tomorrow" message.
- No global cap; the Gemini free-tier quota is the hard stop, and the bot handles 429 gracefully.

## 11. AI parsing contract

**Model:** `GEMINI_MODEL` env, default `gemini-3.5-flash-lite`. One call handles both text and voice. Voice is sent inline as base64 OGG (under 20 MB) with an instruction to transcribe first.

**Output schema (Zod + JSON schema):**
```json
{
  "transcript": "string | null",
  "language": "en | hi | kn | mixed | unknown",
  "entries": [
    {
      "type": "sale | expense | credit_given | credit_received",
      "item": "string | null",
      "quantity": "number | null",
      "amount": "number | null",
      "party_name": "string | null",
      "note": "string | null"
    }
  ],
  "confidence": 0.0,
  "needs_clarification": false,
  "question": "string | null",
  "clarification_resolved": false,
  "new_message": false
}
```
`clarification_resolved` and `new_message` are only meaningful during a clarification merge; a first-pass parse sets both to `false`.

**Prompt rules**
- Use only what the user said; never invent items, quantities, amounts, or names.
- Amounts are totals. If the message could mean per-unit or total, ask.
- Multiple entries in one message are allowed and must keep their order.
- Support English, Devanagari Hindi, Kannada script, and transliteration (`paanch biscuit becha pachaas rupaye`).
- `credit_given` when a customer takes goods/money on credit; `credit_received` when a customer pays back; include `party_name`.
- Relative dates are ignored; entries are recorded for the day they are confirmed.
- If any required field is missing or uncertain, set `needs_clarification` and ask one short question in the shop's language (explicitly passed in the prompt). If the model returns no usable question, fall back to a localized template.
- Return JSON only, no markdown.

**Validation after the model**
- Zod parses the JSON. Schema failure → one retry with a repair instruction → friendly error, no write.
- Business rules: `amount > 0`; `quantity > 0` when present; sale/expense need `item` + `amount`; credit types need `party_name` + `amount`; `needs_clarification` with no question becomes a generic clarification.
- Never save `needs_clarification` results.

**Clarification merge**
- The clarifying draft stores the partial entries and the question asked — not the raw sentence.
- The next message is sent to the model with the partial JSON, the question, and the reply. Instruction: fill only the missing fields, never invent, and if the reply is a new entry instead of an answer, return it as a fresh parse.
- The merge response uses the same schema plus two flags: `clarification_resolved` and `new_message`. If resolved, the draft becomes `pending` and the normal confirmation is sent. If `new_message`, the old draft is cancelled and the fresh entries get their own confirmation. If still unclear, ask once more.
- Maximum two clarification rounds. After the second unresolved reply, cancel the draft and ask the shopkeeper to resend the whole line.
- The merge call counts against the per-chat daily cap, the same as a first parse.

**Failure handling**
- 429 → "Too many messages right now, please try again in a minute." No crash, no retry storm.
- Timeout (20 s AbortSignal), 5xx, network error → "I couldn't read that. Please send it again."
- Logs contain update id, shop id, model, latency, error code, outcome — never message text or transcript.

## 12. Webhook, idempotency, security

- `POST /api/telegram` verifies `X-Telegram-Bot-Api-Secret-Token` with a timing-safe compare; mismatch → `401`, no processing.
- Parse update. Ignore unsupported update types with `200`.
- Claim: `insert into processed_updates (update_id, chat_id, kind) … on conflict do nothing`, before returning. If no row is inserted, this is a duplicate → return `200`, do nothing.
- If the claim itself fails because the database is unavailable, return `503` so Telegram retries the same `update_id` later.
- Process in `after()`. This is deliberately **at-most-once**: if processing fails after the claim, the claim stays and the failure is logged. A user resend arrives with a new `update_id` and is processed normally. There is no claim-delete path, because deleting a claim is what allows duplicate ledger writes.
- Return `NextResponse.json({ ok: true })` before processing.
- Callback queries are answered immediately (`answerCallbackQuery`) to stop the spinner, then processed in `after()`.
- Cron: `GET /api/cron/daily` requires `Authorization: Bearer ${CRON_SECRET}`. Vercel automatically sends this header when the env var exists. A missing/wrong secret returns `401`.
- Dashboard token: HMAC-SHA256 of `shopId.exp` (base64url), timing-safe verification, 7-day expiry. Token contains no secret. Every dashboard query is scoped by the verified `shop_id`.
- No secrets in client bundles. `.env.example` lists names only; `.env.local` is git-ignored. Env is validated at startup with Zod (`lib/env.ts`).
- No raw message/audio persistence, no third-party analytics.

## 13. Daily summary

- `vercel.json`: `{ "crons": [{ "path": "/api/cron/daily", "schedule": "30 14 * * *" }] }` → 20:00 IST (UTC schedule).
- Hobby allows one run per day; timing may be within the hour. The README says this.
- For each shop:
  - Compute the Asia/Kolkata day using `(created_at at time zone 'Asia/Kolkata')::date`.
  - Sales, expenses, profit (sales − expenses), entry count.
  - Top 3 items by sales revenue (fallback: by quantity).
  - Credit given today and total outstanding across all customers.
  - Send a localized message. Insert `summary_runs` first; on conflict, skip (idempotent).
- Housekeeping: mark expired drafts, delete old `processed_updates` (older than 7 days), run `SELECT 1` as keep-alive.
- The same message builder powers `/today` and `/summary`.

## 14. Dashboard

**Access:** `/dashboard?token=…`. Verify token → load shop → render. Invalid/expired token shows a calm "link expired" page telling the user to send `/dashboard` in Telegram.

**Content (default last 7 days, today highlighted):**
- KPI cards: today's sales, expenses, profit, outstanding credit.
- Sales vs expenses chart (Recharts, daily buckets, Asia/Kolkata).
- Profit trend or summary line.
- Top items (last 7 days, by revenue; quantity shown).
- Credit balances per customer (all-time, sorted by amount owed).
- Recent entries table (last 20) with type, item, quantity, amount, party, source, time.
- CSV export for the selected range via `/api/dashboard/export?token=…&range=7d`.

**UX:** mobile-first, one column on phones; responsive grid from `sm`; empty states for a new shop; route-level `loading.tsx` with skeletons; no external fonts/images that leak the token via referrer (`referrerPolicy="no-referrer"`, `noindex`).

**Queries:** hand-written SQL aggregates, all parameterized, all filtered by `shop_id`. Money formatted in INR (`₹`). Dates shown in IST.

## 15. Testing and CI

- **Vitest** with a repository interface so parser/confirmation/summary logic runs against fakes, no live DB.
- **Fixtures:** at least 40 messages across English, Hindi, Kannada, transliterated, multi-entry, ambiguous, invalid, and voice transcript cases. Gemini is mocked; no network in tests.
- **Coverage:** parser validation/normalization, business rules, confirmation formatting, clarification merge (missing amount, missing party, a complete answer, a reply that is a new entry, a still-ambiguous reply, the two-round limit), HMAC sign/verify (expired/tampered), summary calculations, at-most-once claim behaviour, batch undo, per-chat cap counting, transcript nulling, CSV escaping. Target ≥80% for `lib/parser`, `lib/dashboard/token`, summary math.
- **CI:** GitHub Actions on push/PR — `npm ci`, lint, `tsc --noEmit`, `vitest run --coverage`.
- **Manual checks** in phase 10: send text, voice, multi-entry, ambiguous (answer the clarification), confirm, cancel, undo a multi-entry batch, `/today`, `/dashboard` on a phone, CSV download, cron with the bearer secret.

## 16. Deployment and manual steps

1. Create the GitHub repo and push.
2. Create a Supabase project; copy the pooled connection string.
3. Create a Telegram bot with BotFather; copy the token.
4. Create a Gemini API key in AI Studio (free tier, billing off).
5. Import the repo into Vercel (Hobby); set env vars; deploy.
6. Run migrations against Supabase (`npm run db:migrate` locally with production `DATABASE_URL`).
7. Register the webhook: `npm run telegram:set-webhook` (uses `APP_URL` + secret) and verify with `getWebhookInfo`.
8. Run the post-deploy checklist; record the demo.

**Env vars:** `TELEGRAM_BOT_TOKEN`, `TELEGRAM_WEBHOOK_SECRET`, `GEMINI_API_KEY`, `GEMINI_MODEL`, `DATABASE_URL`, `DASHBOARD_LINK_SECRET`, `CRON_SECRET`, `APP_URL`, `PER_CHAT_DAILY_LIMIT`, `BOT_BLOCKLIST`.

## 17. Demo data

`scripts/seed-demo.mjs` creates a synthetic shop with about 8 weeks of entries (sales, expenses, credit given/received, a few customers), so the dashboard has real-looking charts for screenshots and interviews. Guarded so it cannot run against production by accident: requires `ALLOW_SEED=yes` and a `--shop` flag; prints the demo dashboard link.

## 18. Limitations (documented in README)

- Telegram, not WhatsApp — a proof of concept, not a production replacement for a shopkeeper's existing workflow.
- Free-tier Gemini limits vary and can change; free-tier data may be used by Google, so only demo data is safe.
- AI parsing is imperfect by design; confirmation is mandatory.
- Vercel Hobby is non-commercial and allows one cron per day, with approximate timing.
- Supabase free projects pause when inactive; the daily cron mitigates but does not guarantee uptime.
- Signed dashboard links grant access to anyone who has the link; they are time-limited, not user-authenticated.
- Clarification is bounded: the bot stores the partial parsed draft (never the raw sentence) and makes one extra AI call per answer. If two rounds do not resolve it, the shopkeeper must resend the line.
- Delivery is at-most-once by design. If background processing fails after the update is claimed, the bot sends nothing for that message and logs it; the shopkeeper resends. This is the trade for never writing a duplicate entry.
- Dashboard labels are English; bot messages are localized.
- No offline mode, no inventory, no PDF invoices.

## 19. Decisions already made

- Approach A: thin webhook + `after()` background processing.
- Open bot with a 30-message/chat/day cap and a blocklist.
- One Gemini call per first parse, for text or voice; a clarification reply costs exactly one extra call. The transcript is shown in the confirmation.
- `postgres` driver + plain SQL migrations; no ORM.
- Service-role DB access server-side; RLS enabled with no public policies.
- One active draft per shop; 30-minute expiry; 24-hour undo window.
- `/undo` removes the whole last confirmed batch, not one row. `entries.batch_id` groups a multi-entry message so the ledger is never left partial.
- Idempotency is at-most-once: the update is claimed before processing, a DB failure at claim returns `503`, a processing failure keeps the claim and is logged. There is no claim-delete path.
- Voice transcripts exist only while the draft is open, and are nulled on save, cancel, or expiry. Raw text and audio are never stored or logged.
- The per-chat daily cap (30) counts only plain `text` and `voice` messages that reach Gemini, on Asia/Kolkata days, using `processed_updates.kind`. Commands and button taps are not counted.
- Clarification uses option 1 (ask and merge): the partial parsed draft and the question are stored, and the next message is merged with one extra AI call, with at most two rounds.
- HMAC links valid for 7 days.
- Cron at 14:30 UTC (20:00 IST); one run per day.
- Project lives in a new repo at `C:\Users\user\Documents\khatabot`.

## 20. Left to the builder

- Exact Interactions API request shape and the model's structured-output parameter name (docs show `response_format`; confirm against the live API).
- Supabase pooler connection parameters and whether `prepare: false` is required for the chosen port.
- Dashboard visual design (type scale, chart colours) within the existing clean/editorial direction.
- Exact Hindi/Kannada phrasing of bot templates, reviewed for tone by the owner.
- Exact merge-prompt wording for clarification (pass partial JSON + question + reply), including how `new_message` is detected.
- Fixture wording for the 40+ sample messages.
- Whether to keep `summary_runs` history indefinitely (it is small).
