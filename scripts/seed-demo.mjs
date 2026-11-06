// Seeds synthetic ledger entries for an existing shop.
//
// Usage:
//   ALLOW_SEED=yes npm run seed:demo -- --shop <shop-uuid>
//   ALLOW_SEED=yes npm run seed:demo -- --shop <shop-uuid> --reset
//
// --reset removes only rows with note = 'demo-seed' for that shop before
// inserting. The script never deletes real entries.

import { createHmac, randomUUID } from "node:crypto";
import postgres from "postgres";

try {
  process.loadEnvFile(".env.local");
} catch {
  // .env.local is optional; values may come from the environment.
}

const url = process.env.DATABASE_URL;
const dashboardSecret = process.env.DASHBOARD_LINK_SECRET;
const appUrl = process.env.APP_URL;

if (process.env.ALLOW_SEED !== "yes") {
  console.error("Refusing to seed: set ALLOW_SEED=yes explicitly.");
  console.error("Example: ALLOW_SEED=yes npm run seed:demo -- --shop <shop-uuid>");
  process.exit(1);
}

if (!url || !dashboardSecret || !appUrl) {
  console.error("DATABASE_URL, DASHBOARD_LINK_SECRET, and APP_URL are required.");
  process.exit(1);
}

const args = process.argv.slice(2);
const reset = args.includes("--reset") || process.env.DEMO_RESET === "yes";
const shopIndex = args.indexOf("--shop");
const inlineShop = args.find((arg) => arg.startsWith("--shop="));
const shopId =
  process.env.DEMO_SHOP_ID ||
  (shopIndex !== -1 ? args[shopIndex + 1] : inlineShop ? inlineShop.slice("--shop=".length) : null);

if (!shopId) {
  console.error("Missing --shop <shop-uuid>.");
  console.error("Find the id in Supabase: select id from shops where telegram_chat_id = '<chat id>';");
  process.exit(1);
}

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
if (!UUID_PATTERN.test(shopId)) {
  console.error("--shop must be a UUID.");
  process.exit(1);
}

const ITEMS = ["biscuit", "rice", "milk", "tea", "soap", "oil", "sugar", "dal"];
const CUSTOMERS = ["Asha", "Ravi", "Meena", "Suresh"];

// Deterministic, dependency-free PRNG so repeated runs produce the same data.
function createRandom(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function istDateKey(date) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const get = (type) => parts.find((part) => part.type === type)?.value;
  return `${get("year")}-${get("month")}-${get("day")}`;
}

function addDaysKey(key, days) {
  const date = new Date(`${key}T12:00:00+05:30`);
  date.setUTCDate(date.getUTCDate() + days);
  return istDateKey(date);
}

function signDashboardToken(id, secret, ttlSeconds = 7 * 24 * 60 * 60) {
  const payload = { s: id, e: Math.floor(Date.now() / 1000) + ttlSeconds };
  const body = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const signature = createHmac("sha256", secret).update(body).digest("base64url");
  return `${body}.${signature}`;
}

const sql = postgres(url, { max: 1, prepare: false });

try {
  const shops = await sql`select id, name from shops where id = ${shopId} limit 1`;
  if (shops.length === 0) {
    console.error(`No shop found for id ${shopId}. Create it with /start first.`);
    process.exit(1);
  }
  const shopName = shops[0].name ?? "(unnamed shop)";

  let removed = 0;
  if (reset) {
    const deleted = await sql`
      delete from entries
      where shop_id = ${shopId} and note = 'demo-seed'
      returning id
    `;
    removed = deleted.length;
  }

  const random = createRandom(20261105);
  const randomInt = (min, max) => min + Math.floor(random() * (max - min + 1));
  const pick = (list) => list[Math.floor(random() * list.length)];

  const today = istDateKey(new Date());
  const rows = [];

  for (let offset = 55; offset >= 0; offset -= 1) {
    const dateKey = addDaysKey(today, -offset);
    const dayIndex = 55 - offset;
    const source = dayIndex % 2 === 0 ? "text" : "voice";
    const batchId = randomUUID();
    let minute = 0;

    const salesCount = randomInt(2, 5);
    for (let index = 0; index < salesCount; index += 1) {
      const item = pick(ITEMS);
      const quantity = random() < 0.2 ? 1.5 : randomInt(1, 5);
      const amount = quantity === 1.5 ? randomInt(30, 300) : randomInt(20, 500);
      rows.push({
        batchId,
        type: "sale",
        item,
        quantity,
        amount,
        partyName: null,
        source,
        note: "demo-seed",
        createdAt: `${dateKey}T10:${String(minute % 60).padStart(2, "0")}:00+05:30`,
      });
      minute += 1;
    }

    const expenseCount = randomInt(0, 2);
    for (let index = 0; index < expenseCount; index += 1) {
      const item = pick(ITEMS);
      const quantity = random() < 0.5 ? randomInt(1, 5) : 1.5;
      const amount = randomInt(50, 800);
      rows.push({
        batchId,
        type: "expense",
        item,
        quantity,
        amount,
        partyName: null,
        source,
        note: "demo-seed",
        createdAt: `${dateKey}T10:${String(minute % 60).padStart(2, "0")}:00+05:30`,
      });
      minute += 1;
    }

    if (random() < 0.32) {
      rows.push({
        batchId,
        type: "credit_given",
        item: null,
        quantity: null,
        amount: randomInt(100, 500),
        partyName: pick(CUSTOMERS),
        source,
        note: "demo-seed",
        createdAt: `${dateKey}T10:${String(minute % 60).padStart(2, "0")}:00+05:30`,
      });
      minute += 1;
    }

    if (random() < 0.18) {
      rows.push({
        batchId,
        type: "credit_received",
        item: null,
        quantity: null,
        amount: randomInt(50, 300),
        partyName: pick(CUSTOMERS),
        source,
        note: "demo-seed",
        createdAt: `${dateKey}T10:${String(minute % 60).padStart(2, "0")}:00+05:30`,
      });
    }
  }

  for (const row of rows) {
    await sql`
      insert into entries
        (shop_id, batch_id, type, item, quantity, amount, party_name, note, source, created_at)
      values
        (${shopId}, ${row.batchId}, ${row.type}, ${row.item}, ${row.quantity}, ${row.amount},
         ${row.partyName}, ${row.note}, ${row.source}, ${row.createdAt})
    `;
  }

  const token = signDashboardToken(shopId, dashboardSecret);
  const dashboardUrl = `${appUrl.replace(/\/+$/, "")}/dashboard?token=${encodeURIComponent(token)}`;

  if (reset) console.log(`removed ${removed} existing demo-seed entries`);
  console.log(`seeded ${rows.length} synthetic entries for ${shopName}`);
  console.log(`shop id: ${shopId}`);
  console.log(`demo dashboard (valid 7 days): ${dashboardUrl}`);
  console.log("Only synthetic data was inserted. Never share the link publicly.");
} finally {
  await sql.end({ timeout: 5 });
}
