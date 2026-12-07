import { expect, it, vi } from "vitest";
import { createGeminiClient } from "@/lib/parser/gemini";

it("sends the Interactions request with schema, audio, and store false", async () => {
  const fetchImpl = vi.fn(async () => new Response(JSON.stringify({ output_text: "{}" }), { status: 200 }));
  const client = createGeminiClient({ apiKey: "k", model: "gemini-3.5-flash-lite", fetchImpl });
  await client.generate({
    prompt: "p",
    audio: { data: new Uint8Array([1, 2]), mimeType: "audio/ogg" },
  });

  const [url, init] = fetchImpl.mock.calls[0] as unknown as [string, RequestInit];
  const body = JSON.parse(String(init.body));
  expect(url).toBe("https://generativelanguage.googleapis.com/v1beta/interactions");
  expect((init.headers as Record<string, string>)["x-goog-api-key"]).toBe("k");
  expect(body).toMatchObject({
    model: "gemini-3.5-flash-lite",
    store: false,
    response_format: { type: "text", mime_type: "application/json" },
  });
  expect(body.input[1]).toMatchObject({ type: "audio", mime_type: "audio/ogg" });
});

it("backs off twice on repeated 429s, then reports rate_limited", async () => {
  const sleeps: number[] = [];
  const fetchImpl = vi.fn(async () => new Response("", { status: 429 }));
  const client = createGeminiClient({
    apiKey: "k",
    model: "m",
    fetchImpl,
    sleep: async (ms) => {
      sleeps.push(ms);
    },
  });
  await expect(client.generate({ prompt: "p" })).rejects.toMatchObject({ code: "rate_limited" });
  expect(fetchImpl).toHaveBeenCalledTimes(3);
  expect(sleeps).toEqual([400, 800]);
});

it("recovers when a 429 is followed by a successful response", async () => {
  const fetchImpl = vi
    .fn()
    .mockResolvedValueOnce(new Response("", { status: 429 }))
    .mockResolvedValueOnce(new Response(JSON.stringify({ output_text: "{}" }), { status: 200 }));
  const client = createGeminiClient({
    apiKey: "k",
    model: "m",
    fetchImpl,
    sleep: async () => {},
  });
  await expect(client.generate({ prompt: "p" })).resolves.toMatchObject({ output_text: "{}" });
  expect(fetchImpl).toHaveBeenCalledTimes(2);
});

it("maps 504 to timeout", async () => {
  const client = createGeminiClient({
    apiKey: "k",
    model: "m",
    fetchImpl: async () => new Response("", { status: 504 }),
  });
  await expect(client.generate({ prompt: "p" })).rejects.toMatchObject({ code: "timeout" });
});

it("retries a fast 503 once and then reports a busy parser", async () => {
  const fetchImpl = vi.fn(async () => new Response("", { status: 503 }));
  const client = createGeminiClient({ apiKey: "k", model: "m", fetchImpl });
  await expect(client.generate({ prompt: "p" })).rejects.toMatchObject({ code: "rate_limited" });
  expect(fetchImpl).toHaveBeenCalledTimes(2);
});

it("maps other failures to upstream", async () => {
  const client = createGeminiClient({
    apiKey: "k",
    model: "m",
    fetchImpl: async () => new Response("", { status: 500 }),
  });
  await expect(client.generate({ prompt: "p" })).rejects.toMatchObject({ code: "upstream" });
});
