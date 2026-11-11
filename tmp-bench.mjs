process.loadEnvFile(".env.local");
const apiKey = process.env.GEMINI_API_KEY;
const ENDPOINT = "https://generativelanguage.googleapis.com/v1beta/interactions";
const API_REVISION = "2026-05-20";
const prompt = "You are a careful bookkeeping parser for a small Indian shop. Return only JSON. Schema reminder: entries[] with type, item, quantity, amount, party_name, note; plus language, confidence, needs_clarification, question, clarification_resolved, new_message.\n\nMessage: \"5 biscuit packets sold 50 rupees\"";

const models = ["gemini-3.5-flash-lite", "gemini-3.1-flash-lite", "gemini-flash-lite-latest", "gemini-2.5-flash-lite", "gemini-3.5-flash", "gemini-3.7-flash", "gemini-3.8-flash"];

for (const model of models) {
  for (let run = 1; run <= 2; run++) {
    const started = Date.now();
    try {
      const res = await fetch(ENDPOINT, {
        method: "POST",
        headers: { "content-type": "application/json", "x-goog-api-key": apiKey, "Api-Revision": API_REVISION },
        body: JSON.stringify({
          model,
          input: [{ type: "text", text: prompt }],
          response_format: { type: "text", mime_type: "application/json" },
          store: false,
          generation_config: { temperature: 0.1 },
        }),
      });
      const body = await res.json();
      const ms = Date.now() - started;
      if (!res.ok) { console.log(`${model} #${run}: ${res.status} ${ms}ms ${body?.error?.message?.slice(0, 90) ?? ""}`); continue; }
      console.log(`${model} #${run}: 200 ${ms}ms tier=${body.service_tier ?? "?"} out=${body.usage?.total_output_tokens} thought=${body.usage?.total_thought_tokens}`);
    } catch (e) {
      console.log(`${model} #${run}: error ${Date.now() - started}ms ${e.message}`);
    }
  }
}
