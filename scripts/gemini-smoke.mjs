// One-shot smoke test for the Gemini Interactions endpoint.
// Usage: node scripts/gemini-smoke.mjs
// Requires GEMINI_API_KEY (and optionally GEMINI_MODEL).
// Prints only the parsed shape of a synthetic sentence; no secrets, chat ids,
// transcripts, or user data are logged.

try {
  process.loadEnvFile(".env.local");
} catch {
  // .env.local is optional; values may come from the environment.
}

const apiKey = process.env.GEMINI_API_KEY;
const model = process.env.GEMINI_MODEL || "gemini-3.5-flash-lite";

if (!apiKey) {
  console.error("GEMINI_API_KEY is required in .env.local or the environment.");
  process.exit(1);
}

const schema = {
  type: "object",
  properties: {
    transcript: { type: "string", nullable: true },
    language: { type: "string", enum: ["en", "hi", "kn", "mixed", "unknown"] },
    entries: {
      type: "array",
      maxItems: 20,
      items: {
        type: "object",
        properties: {
          type: { type: "string", enum: ["sale", "expense", "credit_given", "credit_received"] },
          item: { type: "string", nullable: true },
          quantity: { type: "number", nullable: true },
          amount: { type: "number", nullable: true },
          party_name: { type: "string", nullable: true },
          note: { type: "string", nullable: true },
        },
        required: ["type", "item", "quantity", "amount", "party_name", "note"],
        additionalProperties: false,
      },
    },
    confidence: { type: "number" },
    needs_clarification: { type: "boolean" },
    question: { type: "string", nullable: true },
    clarification_resolved: { type: "boolean" },
    new_message: { type: "boolean" },
  },
  required: [
    "language",
    "entries",
    "confidence",
    "needs_clarification",
    "question",
    "clarification_resolved",
    "new_message",
  ],
  additionalProperties: false,
};

const prompt = [
  "You are a careful bookkeeping parser for a small Indian shop.",
  "The shopkeeper's preferred language is English. Accept English, Hindi, and Kannada.",
  "Return only JSON that matches the provided schema.",
  "amount is the total in rupees, never a per-unit rate.",
  "Never invent an amount, item, or party name.",
  "",
  "Message: 5 biscuit packets sold 50 rupees",
].join("\n");

const started = Date.now();

let response;
try {
  response = await fetch("https://generativelanguage.googleapis.com/v1beta/interactions", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-goog-api-key": apiKey,
      "Api-Revision": "2026-05-20",
    },
    body: JSON.stringify({
      model,
      input: [{ type: "text", text: prompt }],
      response_format: { type: "text", mime_type: "application/json", schema },
      store: false,
      generation_config: { temperature: 0.1 },
    }),
    signal: AbortSignal.timeout(30_000),
  });
} catch (error) {
  console.error(`request failed: ${error?.name ?? "network error"}`);
  process.exit(1);
}

const elapsed = Date.now() - started;

if (!response.ok) {
  console.error(`HTTP ${response.status} from Gemini after ${elapsed} ms`);
  console.error("Check the Gemini free-tier quota and that billing is still off.");
  process.exit(1);
}

const body = await response.json().catch(() => ({}));

function extractOutputText(payload) {
  if (payload == null || typeof payload !== "object") return null;
  if (typeof payload.output_text === "string") return payload.output_text;
  if (typeof payload.text === "string") return payload.text;

  const queue = Object.values(payload);
  while (queue.length > 0) {
    const current = queue.shift();
    if (current == null) continue;
    if (Array.isArray(current)) {
      queue.push(...current);
      continue;
    }
    if (typeof current === "object") {
      if (current.type === "text" && typeof current.text === "string") return current.text;
      queue.push(...Object.values(current));
    }
  }
  return null;
}

const text = extractOutputText(body);

if (!text) {
  console.error("No text content in the Gemini response.");
  process.exit(1);
}

let parsed;
try {
  parsed = JSON.parse(text);
} catch {
  console.error(`Response was not valid JSON after ${elapsed} ms.`);
  process.exit(1);
}

const entries = Array.isArray(parsed.entries) ? parsed.entries : [];
const first = entries[0] ?? {};

console.log(`gemini ok in ${elapsed} ms (model ${model})`);
console.log(
  `entries: ${entries.length}; first: ${String(first.type)} / ${String(first.item)} / ${String(
    first.quantity,
  )} x ₹${String(first.amount)}`,
);
console.log(
  `needs_clarification: ${Boolean(parsed.needs_clarification)}; confidence: ${Number(
    parsed.confidence ?? 0,
  ).toFixed(2)}`,
);

if (entries.length === 0 || first.type !== "sale" || first.amount !== 50) {
  console.error("Unexpected parse result. Review the prompt or model availability.");
  process.exit(1);
}
