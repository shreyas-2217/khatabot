import { expect, it, vi } from "vitest";
import { createParser } from "@/lib/parser/index";

it("repairs one malformed response and then succeeds", async () => {
  const generate = vi
    .fn()
    .mockResolvedValueOnce({ output_text: "not json" })
    .mockResolvedValueOnce({
      output_text: JSON.stringify({
        entries: [
          { type: "sale", item: "tea", quantity: 1, amount: 10, party_name: null, note: null },
        ],
        needs_clarification: false,
      }),
    });
  const parser = createParser({ gemini: { generate } });
  const result = await parser.parseText("sold tea 10", "en");
  expect(generate).toHaveBeenCalledTimes(2);
  expect(result.outcome.kind).toBe("ready");
});

it("never sends a raw previous sentence in the merge prompt", async () => {
  const generate = vi.fn(async () => ({
    output_text: JSON.stringify({ entries: [], needs_clarification: true, question: "How much?" }),
  }));
  const parser = createParser({ gemini: { generate } });
  await parser.mergeClarification({
    partial: [],
    question: "How much?",
    reply: { kind: "text", text: "300" },
    shopLanguage: "en",
    attempts: 1,
  });
  const prompt = (generate.mock.calls[0] as unknown as [{ prompt: string }])[0].prompt;
  expect(prompt).toContain("How much?");
  expect(prompt).toContain("300");
  expect(prompt).not.toContain("Ramesh took");
});

it("throws invalid_json after a failed repair", async () => {
  const generate = vi.fn(async () => ({ output_text: "still not json" }));
  const parser = createParser({ gemini: { generate } });
  await expect(parser.parseText("sold tea 10", "en")).rejects.toMatchObject({ code: "invalid_json" });
});

it("parses a voice note with the audio prompt", async () => {
  const generate = vi.fn(async () => ({
    output_text: JSON.stringify({
      transcript: "do chai bees rupaye",
      entries: [
        { type: "sale", item: "chai", quantity: 2, amount: 20, party_name: null, note: null },
      ],
      needs_clarification: false,
    }),
  }));
  const parser = createParser({ gemini: { generate } });
  const result = await parser.parseVoice(
    { data: new Uint8Array([1, 2]), mimeType: "audio/ogg" },
    "hi",
  );
  expect(result.outcome.kind).toBe("ready");
  expect(result.outcome.kind === "ready" && result.outcome.transcript).toBe(
    "do chai bees rupaye",
  );
});

it("merges a voice clarification reply", async () => {
  const generate = vi.fn(async () => ({
    output_text: JSON.stringify({
      entries: [
        { type: "sale", item: "tea", quantity: 2, amount: 20, party_name: null, note: null },
      ],
      clarification_resolved: true,
    }),
  }));
  const parser = createParser({ gemini: { generate } });
  const result = await parser.mergeClarification({
    partial: [{ type: "sale", item: "tea", quantity: 2, amount: null, party_name: null, note: null }],
    question: "How much?",
    reply: { kind: "voice", audio: { data: new Uint8Array([1]), mimeType: "audio/ogg" } },
    shopLanguage: "en",
    attempts: 1,
  });
  expect(result.outcome.kind).toBe("ready");
  const call = (
    generate.mock.calls[0] as unknown as [{ prompt: string; audio?: { mimeType: string } }]
  )[0];
  expect(call.audio?.mimeType).toBe("audio/ogg");
  expect(call.prompt).toContain("audio");
});

const salePayload = {
  language: "en",
  entries: [
    { type: "sale", item: "tea", quantity: 1, amount: 10, party_name: null, note: null },
  ],
  confidence: 0.9,
  needs_clarification: false,
  question: null,
  clarification_resolved: false,
  new_message: false,
};

it("reuses a parse for the same message within the minute", async () => {
  const generate = vi.fn(async () => ({ output_text: JSON.stringify(salePayload) }));
  const parser = createParser({ gemini: { generate }, now: () => 1_000 });
  const first = await parser.parseText("sold tea 10", "en");
  const second = await parser.parseText("sold tea 10", "en");
  expect(generate).toHaveBeenCalledOnce();
  expect(second).toEqual(first);
});

it("re-parses after the minute bucket changes or for different text", async () => {
  let now = 1_000;
  const generate = vi.fn(async () => ({ output_text: JSON.stringify(salePayload) }));
  const parser = createParser({ gemini: { generate }, now: () => now });

  await parser.parseText("sold tea 10", "en");
  now += 60_000; // next bucket
  await parser.parseText("sold tea 10", "en");
  await parser.parseText("sold tea 20", "en");
  expect(generate).toHaveBeenCalledTimes(3);
});

it("can disable the cache", async () => {
  const generate = vi.fn(async () => ({ output_text: JSON.stringify(salePayload) }));
  const parser = createParser({ gemini: { generate }, cache: false, now: () => 0 });
  await parser.parseText("sold tea 10", "en");
  await parser.parseText("sold tea 10", "en");
  expect(generate).toHaveBeenCalledTimes(2);
});

it("caches identical voice notes and clarification merges by content", async () => {
  const generate = vi.fn(async () => ({ output_text: JSON.stringify(salePayload) }));
  const parser = createParser({ gemini: { generate }, now: () => 0 });

  const audio = { data: new Uint8Array([1, 2]), mimeType: "audio/ogg" };
  await parser.parseVoice(audio, "en");
  await parser.parseVoice({ data: new Uint8Array([1, 2]), mimeType: "audio/ogg" }, "en");
  expect(generate).toHaveBeenCalledTimes(1);

  const merge = {
    partial: [{ type: "sale" as const, item: "tea", quantity: 2, amount: null, party_name: null, note: null }],
    question: "How much?",
    reply: { kind: "text" as const, text: "20" },
    shopLanguage: "en" as const,
    attempts: 1,
  };
  await parser.mergeClarification(merge);
  await parser.mergeClarification(merge);
  expect(generate).toHaveBeenCalledTimes(2);
});
