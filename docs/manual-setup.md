# Manual setup

This guide sets up the free-tier services KhataBot needs. Do not enable billing
on any of them.

## 1. Telegram bot

1. Open [@BotFather](https://t.me/BotFather) in Telegram.
2. Send `/newbot`, choose a name and a username ending in `bot`.
3. Copy the token into `TELEGRAM_BOT_TOKEN`. Treat it as a password.
4. Do **not** set a webhook in BotFather; the app registers it with a secret
   header. If an old webhook exists, delete it first:

   ```bash
   curl "https://api.telegram.org/bot<TOKEN>/deleteWebhook"
   ```

5. Generate a webhook secret (8+ characters, 32+ recommended):

   ```bash
   node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"
   ```

   Put it in `TELEGRAM_WEBHOOK_SECRET`. Telegram sends it back in
   `X-Telegram-Bot-Api-Secret-Token`; the app compares it timing-safely.

## 2. Supabase Postgres

1. Create a project at [supabase.com](https://supabase.com) on the free plan.
2. Open **Project Settings → Database → Connection string**.
3. Choose the **pooled** connection (port `6543`) and copy the URI. Replace the
   password placeholder with the database password. URL-encode reserved
   characters (`@` → `%40`, `#` → `%23`, `?` → `%3F`) and keep
   `?sslmode=require` at the end.
4. Put it in `DATABASE_URL`. The app uses `prepare: false`, which is required
   for the transaction pooler.
5. Run the migration from your machine:

   ```bash
   npm run db:migrate
   ```

   This creates `shops`, `entries`, `pending_entries`, `processed_updates`,
   `summary_runs`, and `schema_migrations`. RLS is enabled with no policies, so
   only the server-side connection can read or write.

6. Optional: in the Supabase SQL editor, confirm the tables exist and that
   `select * from shops;` works with the service role.

## 3. Gemini API key

1. Open [Google AI Studio](https://aistudio.google.com/app/apikey).
2. Create an API key in a project with **billing disabled**.
3. Put it in `GEMINI_API_KEY`.
4. Leave `GEMINI_MODEL=gemini-3.5-flash-lite` unless that model is unavailable
   in your region. The app uses the Interactions API with
   `Api-Revision: 2026-05-20` and `store: false`.
5. Smoke-test the key:

   ```bash
   npm run gemini:smoke
   ```

   It sends one synthetic sentence and prints only the parsed shape.

## 4. Local environment

```bash
npm install
cp .env.example .env.local
```

Fill `.env.local`:

```dotenv
TELEGRAM_BOT_TOKEN=...
TELEGRAM_WEBHOOK_SECRET=...
GEMINI_API_KEY=...
GEMINI_MODEL=gemini-3.5-flash-lite
DATABASE_URL=postgres://...@...:6543/postgres
DASHBOARD_LINK_SECRET=...   # 32+ characters
CRON_SECRET=...             # 8+ characters, 32+ recommended
APP_URL=http://localhost:3000
PER_CHAT_DAILY_LIMIT=30
BOT_BLOCKLIST=
```

`DASHBOARD_LINK_SECRET` must be at least 32 characters. All secrets stay
server-side; there are no `NEXT_PUBLIC_` variables.

Start the app:

```bash
npm run dev
```

## 5. Register the webhook

Telegram requires HTTPS. For local development, expose port 3000 with a tunnel
(such as `cloudflared tunnel --url http://localhost:3000` or ngrok), set
`APP_URL` to the tunnel origin, then run:

```bash
npm run telegram:set-webhook
```

For production, set `APP_URL` to the Vercel domain first. Verify:

```bash
curl "https://api.telegram.org/bot<TOKEN>/getWebhookInfo"
```

Expected: `url` is `https://<your-domain>/api/telegram`, `pending_update_count`
is low, and `last_error_message` is absent. The webhook allows only `message`
and `callback_query` updates.

## 6. Manual smoke test

1. Send `/start`. Pick a language, then send a shop name.
2. Send `5 biscuit packets sold 50 rupees`.
3. Check the confirmation and tap **Save**. The bot replies “Saved.”
4. Tap **Save** again. The bot replies “Already saved.”
5. Send `Ramesh took 300 on credit`, save it, then send `Ramesh paid 100`.
6. Send `/today`. Sales, profit, credit, and outstanding should update.
7. Send `/dashboard`. Open the link and check the chart, top items, credit,
   recent entries, and CSV.
8. Send `/undo`, tap **Undo**, and confirm the last batch disappears.
9. Send `sold biscuit` with no amount. The bot must ask for the amount rather
   than guess. Reply `50` and confirm.
10. Send a short voice note in Hindi or Kannada. Check the “Heard:” transcript
    and save.

## 7. Cron locally

The daily summary route needs the bearer secret:

```bash
curl -H "Authorization: Bearer $CRON_SECRET" http://localhost:3000/api/cron/daily
```

Without the header it must return `401`. With it, the route sends summaries for
ready shops and returns `{ "ok": true, "sent": ..., "skipped": ..., "failed": ... }`.

## 8. Optional demo data

After onboarding a shop with `/start`, find its id:

```sql
select id, telegram_chat_id, name from shops;
```

Then seed 56 days of synthetic history and print a 7-day dashboard link:

```bash
ALLOW_SEED=yes node scripts/seed-demo.mjs --shop <shop-uuid> --reset
```

The script only deletes rows with `note = 'demo-seed'`; it never removes real
entries. See [demo-script.md](demo-script.md) for a recording walkthrough.
