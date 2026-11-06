// Registers the Telegram webhook for a deployed KhataBot.
// Usage:
//   npm run telegram:set-webhook
//   DRY_RUN=1 npm run telegram:set-webhook
// Requires TELEGRAM_BOT_TOKEN, TELEGRAM_WEBHOOK_SECRET, and APP_URL.

try {
  process.loadEnvFile(".env.local");
} catch {
  // .env.local is optional; values may come from the environment.
}

const token = process.env.TELEGRAM_BOT_TOKEN;
const secret = process.env.TELEGRAM_WEBHOOK_SECRET;
const appUrl = process.env.APP_URL;
const dryRun = process.env.DRY_RUN === "1";

const missing = [
  ["TELEGRAM_BOT_TOKEN", token],
  ["TELEGRAM_WEBHOOK_SECRET", secret],
  ["APP_URL", appUrl],
]
  .filter(([, value]) => !value)
  .map(([name]) => name);

if (missing.length > 0) {
  console.error(`Missing required environment variables: ${missing.join(", ")}`);
  process.exit(1);
}

if (!appUrl.startsWith("https://")) {
  console.error("APP_URL must be an https URL; Telegram refuses plain http webhooks.");
  process.exit(1);
}

const webhookUrl = `${appUrl.replace(/\/+$/, "")}/api/telegram`;

if (dryRun) {
  // Never print the token or the secret. Only a masked endpoint and the payload.
  const maskedToken = token.length > 10 ? `${token.slice(0, 4)}…${token.slice(-4)}` : "***";
  console.log("DRY RUN: no network call was made.");
  console.log(`POST https://api.telegram.org/bot${maskedToken}/setWebhook`);
  console.log(`url: ${webhookUrl}`);
  console.log("allowed_updates: message, callback_query");
  console.log("drop_pending_updates: false");
  console.log(`secret_token: ${secret.length} characters (not printed)`);
  process.exit(0);
}

const response = await fetch(`https://api.telegram.org/bot${token}/setWebhook`, {
  method: "POST",
  headers: { "content-type": "application/json" },
  body: JSON.stringify({
    url: webhookUrl,
    secret_token: secret,
    allowed_updates: ["message", "callback_query"],
    drop_pending_updates: false,
  }),
});

const result = await response.json().catch(() => ({}));

if (!response.ok || result.ok !== true) {
  console.error(`setWebhook failed with HTTP ${response.status}`);
  console.error(`Telegram said: ${result.description ?? "no description"}`);
  process.exit(1);
}

const infoResponse = await fetch(`https://api.telegram.org/bot${token}/getWebhookInfo`);
const info = await infoResponse.json().catch(() => ({}));
const webhook = info.result ?? {};

console.log(`webhook registered: ${webhook.url ?? webhookUrl}`);
console.log(`pending_update_count: ${webhook.pending_update_count ?? "unknown"}`);
console.log(`last_error_message: ${webhook.last_error_message ?? "none"}`);
console.log(`allowed updates: ${(webhook.allowed_updates ?? ["message", "callback_query"]).join(", ")}`);
