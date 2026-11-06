# Demo script

60–90 seconds, shot by shot. Record at 1080p. Use a synthetic shop name and
synthetic customers only — no real names, phone numbers, messages, or chat ids.

## Before recording

- Bot deployed, webhook registered, dashboard link ready.
- Telegram notifications off; font size readable.
- Optional: seed a few weeks of synthetic history for the dashboard with
  `ALLOW_SEED=yes node scripts/seed-demo.mjs --shop <shop-uuid> --reset`.
- Have the bot chat and a second device or browser tab ready.

## Shots

**1. Onboard (0:00–0:10)**

Send `/start`. Pick **हिंदी**. Type `Demo Kirana`.

> Setup is two taps and a name. No app install, no password.

**2. Text sale (0:10–0:25)**

Send `5 biscuit packets sold 50 rupees`.

Show the confirmation: item, quantity, amount, total, and **Save / Edit /
Cancel**. Tap **Save**. Tap **Save** again to show “Already saved.”

> Nothing is saved without confirmation, and the second tap cannot duplicate it.

**3. Expense (0:25–0:32)**

Send `bought rice 2000`. Tap **Save**.

**4. Voice in Hindi (0:32–0:45)**

Send a short voice note: `दो चाय बीस रुपये`.

Show the **Heard:** transcript and the parsed sale. Tap **Save**.

> Voice uses the same parser. Cancel would discard the transcript.

**5. Credit (0:45–0:55)**

Send `Ramesh took 300 on credit`. Tap **Save**.

Send `Ramesh paid 100`. Tap **Save**.

> Outstanding credit for Ramesh is now ₹200.

**6. Summary (0:55–1:05)**

Send `/today`. Point at sales, expenses, profit, and outstanding credit.

> The same summary arrives automatically at 8 pm IST.

**7. Dashboard (1:05–1:20)**

Send `/dashboard`. Open the link on a phone. Show the KPIs, the seven-day
sales-vs-expenses chart, top items, credit, recent entries, and **Download CSV**.

> The link is signed, read-only, and expires after seven days.

**8. Undo (1:20–1:30)**

Send `/undo`. Show the batch preview. Tap **Undo**.

> A mis-tap is recoverable for 24 hours; the whole batch is removed.

**9. Close (1:30)**

> Built entirely on free tiers: Vercel Hobby, Supabase, Gemini, and Telegram.
> Next: range commands, party statements, and receipt photos.

## Fallbacks

- **Gemini quota or network:** use the seeded dashboard and a prepared chat.
  Explain that a 429 asks the shopkeeper to retry instead of dropping an entry.
- **Voice fails:** type the same sentence and say voice uses the same parser.
- **Expired dashboard link:** send `/dashboard` again.
- **Wrong parse on camera:** tap **Edit**, resend the corrected sentence, and
  use it to show that nothing is saved without confirmation.

## Do not show

- `.env.local`, tokens, webhook secret, or database URL.
- Real chat ids, phone numbers, names, messages, or voice notes.
- Raw AI prompts/responses containing real message text.
- Billing screens for Vercel, Supabase, or Google AI Studio.
