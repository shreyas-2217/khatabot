# Deployment

Target: Vercel Hobby + Supabase free Postgres + Gemini free tier + Telegram.
Do not enable billing on any service.

## 1. Push the repository

Create a GitHub repository named `khatabot` (public is fine for this project)
and push:

```bash
git init
git add .
git commit -m "KhataBot"
git remote add origin <your-github-repo>
git push -u origin main
```

CI must be green before deploying. `.env.local` is ignored. Confirm that no
secret is committed:

```bash
git status
git log --stat
```

## 2. Create the Vercel project

1. Import the GitHub repository at [vercel.com/new](https://vercel.com/new).
2. Framework preset: **Next.js**. Leave the build command and output defaults.
   Use Node 22 (Vercel defaults to a supported Node version; set
   `engines.node` or the project setting to 22 if needed).
3. Add the environment variables for **Production** (and **Preview** if you
   want preview deployments):

   | Variable | Notes |
   | --- | --- |
   | `TELEGRAM_BOT_TOKEN` | From BotFather |
   | `TELEGRAM_WEBHOOK_SECRET` | 32+ characters, also sent to Telegram |
   | `GEMINI_API_KEY` | Billing off |
   | `GEMINI_MODEL` | `gemini-3.5-flash-lite` |
   | `DATABASE_URL` | Supabase pooled URI, port 6543, `?sslmode=require`; URL-encode `@` as `%40` in the password |
   | `DASHBOARD_LINK_SECRET` | 32+ characters |
   | `CRON_SECRET` | 32+ characters |
   | `APP_URL` | `https://<project>.vercel.app`, no trailing slash |
   | `PER_CHAT_DAILY_LIMIT` | `30` |
   | `BOT_BLOCKLIST` | Empty or comma-separated chat ids |

4. Deploy. Note the production domain.

## 3. Migrate production

Run the migration against the production database from your machine, with
`DATABASE_URL` pointing at Supabase:

```bash
DATABASE_URL="postgres://..." npm run db:migrate
```

On PowerShell:

```powershell
$env:DATABASE_URL = "postgres://..."
npm run db:migrate
Remove-Item Env:DATABASE_URL
```

Re-running is safe: applied files are recorded in `schema_migrations`. Confirm
the tables exist and that the partial unique index is present:

```sql
select indexname, indexdef from pg_indexes
where tablename = 'pending_entries';
```

You should see `pending_entries_one_open_idx` with
`where (status = any (array['clarifying'::text, 'pending'::text]))`.

## 4. Register the webhook

Set `APP_URL` to the production domain, then:

```bash
npm run telegram:set-webhook
```

Verify:

```bash
curl "https://api.telegram.org/bot<TOKEN>/getWebhookInfo"
```

Checks:

- `url` equals `https://<domain>/api/telegram`
- `allowed_updates` contains `message` and `callback_query`
- no `last_error_message`
- `pending_update_count` falls to 0 after a test message

## 5. Verify cron

`vercel.json` schedules `/api/cron/daily` at `30 14 * * *` UTC, which is 20:00
IST. Vercel Hobby allows one cron run per day; it may start a little late.

Manual check:

```bash
curl -i -H "Authorization: Bearer $CRON_SECRET" https://<domain>/api/cron/daily
```

Expected: `200` and `{ "ok": true, "sent": ..., "skipped": ..., "failed": ... }`.
Without the header: `401`.

Vercel automatically sends `Authorization: Bearer ${CRON_SECRET}` when a
`CRON_SECRET` environment variable is set on the project, so keep the name
exactly `CRON_SECRET` in both Vercel and the route.

## 6. Post-deploy checklist

- [ ] Deployment succeeds; `/` renders the landing page.
- [ ] `/api/telegram` without a secret header returns `401`.
- [ ] `/api/telegram` with the wrong secret returns `401`.
- [ ] A duplicate Telegram update does not create two entries.
- [ ] `/start` onboarding works in English, Hindi, and Kannada.
- [ ] A text sale can be saved, edited, and cancelled.
- [ ] `sold biscuit` asks for the amount instead of guessing.
- [ ] `Ramesh took 300 on credit` then `Ramesh paid 100` updates outstanding.
- [ ] A voice note is parsed and shows a transcript; cancelling clears it.
- [ ] `/today` and `/summary` agree with the 20:00 IST summary.
- [ ] `/dashboard` link opens, charts render, CSV downloads.
- [ ] An expired or tampered dashboard token shows the expired page.
- [ ] `/undo` removes the whole last batch; a batch older than 24 hours is
      refused.
- [ ] `/api/cron/daily` rejects a missing/wrong bearer secret.
- [ ] Logs contain no message text, transcripts, names, audio, or tokens.
- [ ] Supabase usage and Gemini quota are inside free-tier limits.
- [ ] Billing is off on Vercel, Supabase, and Google AI Studio.

## 7. Optional demo data

Onboard a shop with `/start`, find its id in Supabase, then:

```bash
ALLOW_SEED=yes node scripts/seed-demo.mjs --shop <shop-uuid> --reset
```

The script adds 56 days of synthetic entries, prints a 7-day dashboard link, and
deletes only rows with `note = 'demo-seed'` when resetting.

## 8. Free-tier notes

- Vercel Hobby cron runs once per day. The schedule is UTC, so
  `30 14 * * *` is 20:00 IST; runs may start a little late.
- Supabase free projects pause after a period of inactivity. Open the project
  or send a message before a demo to wake it.
- Gemini free-tier limits are per project and per model; a 429 produces a
  friendly retry message rather than a dropped entry.
- Use synthetic data only. Free tiers are not sized for production traffic.

## Rollback

1. Promote the previous deployment in Vercel.
2. If a migration is involved, restore the Supabase backup or apply a forward
   migration. Do not delete production tables by hand.
3. Re-register the webhook only if `APP_URL` changed.

## Operational notes

- The webhook claims `processed_updates.update_id` before returning `200`. If
  the claim write fails, it returns `503` so Telegram retries.
- The handler runs in `after()`; failures are logged with an error code only.
- Drafts expire after 30 minutes. The daily cron also expires stale drafts and
  deletes processed-update rows older than 7 days.
- Summary sends are claimed per shop/day in `summary_runs`, so a retry skips
  shops that already received the message.
