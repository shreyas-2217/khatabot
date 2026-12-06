# KhataBot 📒

<div align="center">

**A Telegram ledger for small Indian shops**

[![Live Demo](https://img.shields.io/badge/Live-khatabot--indol.vercel.app-teal?style=for-the-badge)](https://khatabot-indol.vercel.app)
[![Telegram Bot](https://img.shields.io/badge/Telegram-@khatabot__demo__bot-blue?style=for-the-badge&logo=telegram)](https://t.me/khatabot_demo_bot)

[![Next.js](https://img.shields.io/badge/Next.js-16-black?logo=next.js)](https://nextjs.org)
[![React](https://img.shields.io/badge/React-19-61DAFB?logo=react)](https://react.dev)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.9-3178C6?logo=typescript)](https://www.typescriptlang.org)
[![Tailwind](https://img.shields.io/badge/Tailwind-4-06B6D4?logo=tailwindcss)](https://tailwindcss.com)
[![Tests](https://img.shields.io/badge/Tests-137-green)]()
[![License](https://img.shields.io/badge/License-MIT-yellow)](LICENSE)

</div>

---

## 🎯 The Problem

Small Indian shops track sales and customer credit (udhaar) in a paper notebook. Installing and learning an accounting app is too much friction. The shopkeeper already uses Telegram, so the ledger should live there — in the language they already speak, with voice notes for people who don't want to type.

## ✨ Solution

Send a sale, expense, or udhaar in **English, Hindi, or Kannada** — by text or voice — and KhataBot:

1. **Parses** it using Gemini AI (supports transliteration like `paanch biscuit becha pachaas rupaye`)
2. **Shows** what it understood with item, quantity, and amount
3. **Saves** only after you tap **Save** — nothing is auto-saved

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

## 🚀 Features

| Feature | Description |
|---------|-------------|
| 🗣️ **Voice & Text** | Send entries by text or voice in 3 languages |
| ✅ **Confirm First** | Every entry is shown before saving |
| 🔍 **Smart Clarification** | Asks one short question if amount/item is missing |
| 📊 **Dashboard** | Private link with KPIs, charts, top items, credit balances |
| ⏰ **Evening Summary** | Automatic 8 PM IST summary of the day |
| 📥 **CSV Export** | Download your data anytime |
| ↩️ **One-Tap Undo** | Remove the last saved batch within 24 hours |
| 🔐 **Privacy First** | No PII logging, HMAC-signed links, RLS enabled |
| 💸 **100% Free** | Runs entirely on free tiers |

---

## 🏗️ Architecture

```
┌─────────────┐    webhook + secret     ┌─────────────────┐
│  Telegram   │ ────────────────────▶   │  Next.js API    │
└─────────────┘                         └────────┬────────┘
                                                 │
                        claim update_id          ▼
                   ┌─────────────────────────────────────────┐
                   │            Supabase Postgres            │
                   │  shops │ entries │ pending │ processed │
                   └─────────────────────────────────────────┘
                                                 │
                              parse request      ▼
                                        ┌─────────────────┐
                                        │   Gemini AI     │
                                        │  Strict JSON    │
                                        └────────┬────────┘
                                                 │
                                   Zod validate  ▼
                   ┌─────────────────────────────────────────┐
                   │  Confirmation UI: Save / Edit / Cancel  │
                   └─────────────────────────────────────────┘
                                                 │
                                    on Save      ▼
                   ┌─────────────────────────────────────────┐
                   │        INSERT entries (batch_id)        │
                   └─────────────────────────────────────────┘

┌─────────────┐    8 PM IST cron        ┌─────────────────┐
│ Vercel Cron │ ────────────────────▶   │  Daily Summary  │ ──▶ Telegram
└─────────────┘                         └─────────────────┘

┌─────────────┐    HMAC-signed link     ┌─────────────────┐
│  Dashboard  │ ◀────────────────────── │  SQL aggregates │
└─────────────┘                         └─────────────────┘
```

---

## 🛠️ Tech Stack

| Layer | Technology |
|-------|------------|
| **Frontend** | Next.js 16 App Router, React 19, TypeScript |
| **Styling** | Tailwind CSS 4 |
| **Database** | Supabase Postgres, `postgres` driver, plain SQL |
| **AI** | Gemini API (free tier), strict JSON schema, Zod validation |
| **Bot** | Telegram Bot API webhook, inline keyboards |
| **Charts** | Recharts |
| **Testing** | Vitest, 137 tests, mocked AI/DB/Telegram |
| **CI/CD** | GitHub Actions (lint, typecheck, coverage, build) |
| **Hosting** | Vercel Hobby + Vercel Cron |

---

## 📊 Data Model

| Table | Purpose |
|-------|---------|
| `shops` | One row per Telegram chat: name, language, onboarding step |
| `entries` | Saved sales, expenses, credit given/received |
| `pending_entries` | Current draft with parsed JSON, transcript, expiry |
| `processed_updates` | Idempotency claim for every webhook update |
| `summary_runs` | Per-shop/per-day claim for evening summary |

All tables have Row Level Security enabled with no policies. The app uses the service-role connection; the anon key cannot read anything.

---

## 🚀 Quick Start

```bash
# Clone and install
git clone https://github.com/yourusername/khatabot.git
cd khatabot
npm install

# Configure environment
cp .env.example .env.local
# Fill in: TELEGRAM_BOT_TOKEN, GEMINI_API_KEY, DATABASE_URL, etc.

# Run migrations and start
npm run db:migrate
npm run dev
```

### Prerequisites

- Node.js 22+
- A Telegram bot from [@BotFather](https://t.me/BotFather)
- A Supabase project (free tier)
- A Google AI Studio key (free tier, billing disabled)

See [docs/manual-setup.md](docs/manual-setup.md) for detailed setup.

---

## 🧪 Testing

```bash
npm test              # Run all 137 tests
npm run test:coverage # With coverage thresholds
npm run verify        # Lint + typecheck + test + build
```

The test suite mocks AI, Telegram, and database. `tests/fixtures/messages.json` contains 45 synthetic test cases covering:
- English, Hindi, Kannada inputs
- Latin transliteration
- Voice transcription
- Validation and clarification flows
- Edge cases

---

## 📦 Scripts

| Command | Description |
|---------|-------------|
| `npm run dev` | Start dev server |
| `npm run build` | Production build |
| `npm run verify` | Full CI check locally |
| `npm run db:migrate` | Apply SQL migrations |
| `npm run telegram:set-webhook` | Register webhook |
| `npm run seed:demo` | Insert synthetic demo data |

---

## 🔐 Environment Variables

| Variable | Purpose |
|----------|---------|
| `TELEGRAM_BOT_TOKEN` | Bot token from BotFather |
| `TELEGRAM_WEBHOOK_SECRET` | Timing-safe webhook verification |
| `GEMINI_API_KEY` | Google AI Studio key |
| `DATABASE_URL` | Supabase pooled Postgres URL |
| `DASHBOARD_LINK_SECRET` | HMAC key for dashboard links |
| `CRON_SECRET` | Bearer secret for cron endpoint |
| `APP_URL` | Public HTTPS origin |

Generate secrets:
```bash
node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"
```

---

## 🔮 Roadmap

- [ ] WhatsApp channel
- [ ] More Indian languages (Tamil, Telugu, Marathi)
- [ ] Date/range commands (`/lastweek`, `/thismonth`)
- [ ] Party statements (`/party Ramesh`)
- [ ] Receipt photos with OCR
- [ ] Payment reminders
- [ ] PDF invoices and GST summaries
- [ ] Multi-shop and staff roles

---

## 📝 Case Study

### Why This Project?

I built KhataBot to solve a real problem I observed: small shopkeepers in India still use paper notebooks because existing apps are too complex. They already use Telegram, so why not bring the ledger there?

### Technical Challenges Solved

1. **Multi-language AI parsing** — Gemini handles English, Hindi (Devanagari + transliteration), and Kannada with strict JSON output
2. **At-most-once processing** — Idempotent webhook handling with Postgres claims
3. **Privacy by design** — No PII in logs, HMAC-signed dashboard links, RLS on all tables
4. **Free-tier constraints** — Entire stack runs on Vercel Hobby, Supabase free, and Gemini free tier

### What I Learned

- Designing conversational UX with confirmation flows
- Handling voice input and transcription in a multilingual context
- Building secure, privacy-focused applications
- Optimizing for free-tier constraints without sacrificing features

---

## 📄 License

MIT — see [LICENSE](LICENSE).

---

<div align="center">

**[Live Site](https://khatabot-indol.vercel.app)** · **[Telegram Bot](https://t.me/khatabot_demo_bot)** · **[Interactive Demo](https://khatabot-indol.vercel.app/#demo)**

Made with ❤️ for small shopkeepers

</div>
