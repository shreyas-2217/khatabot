import { expect, it, vi } from "vitest";
import {
  createGeminiClient,
  extractOutputText,
  parseJsonLoose,
  requestAndValidate,
  type GeminiClient,
} from "@/lib/parser/gemini";

const validPayload = {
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

it("reads output text from each known response shape", () => {
  expect(extractOutputText({ output_text: "a" })).toBe("a");
  expect(extractOutputText({ text: "b" })).toBe("b");
  expect(extractOutputText({ steps: [{ type: "text", text: "c" }] })).toBe("c");
  expect(extractOutputText({ steps: [{ items: [{ type: "text", text: "d" }] }] })).toBe("d");
  expect(extractOutputText(null)).toBeNull();
  expect(extractOutputText({})).toBeNull();
});

it("parses loose JSON with fences and surrounding text", () => {
  expect(parseJsonLoose('```json\n{"a":1}\n```')).toEqual({ a: 1 });
  expect(parseJsonLoose('prefix {"a":1} suffix')).toEqual({ a: 1 });
  expect(parseJsonLoose("no json here")).toBeNull();
  expect(parseJsonLoose("{broken")).toBeNull();
});

it("maps an aborted request to timeout", async () => {
  const timeoutError = new Error("aborted");
  timeoutError.name = "TimeoutError";
  const client = createGeminiClient({
    apiKey: "k",
    model: "m",
    fetchImpl: vi.fn(async () => {
      throw timeoutError;
    }),
  });
  await expect(client.generate({ prompt: "p" })).rejects.toMatchObject({ code: "timeout" });
});

it("maps a network failure to upstream", async () => {
  const client = createGeminiClient({
    apiKey: "k",
    model: "m",
    fetchImpl: vi.fn(async () => {
      throw new Error("socket closed");
    }),
  });
  await expect(client.generate({ prompt: "p" })).rejects.toMatchObject({ code: "upstream" });
});

it("validates the first response without repairing", async () => {
  const generate = vi.fn(async () => ({ output_text: JSON.stringify(validPayload) }));
  const parsed = await requestAndValidate({ generate } as GeminiClient, "p");
  expect(generate).toHaveBeenCalledOnce();
  expect(parsed.entries[0]).toMatchObject({ item: "tea", amount: 10 });
});

it("repairs an invalid first response and returns the second", async () => {
  const generate = vi
    .fn()
    .mockResolvedValueOnce({ output_text: "{not json" })
    .mockResolvedValueOnce({ output_text: JSON.stringify(validPayload) });
  const parsed = await requestAndValidate({ generate } as GeminiClient, "p");
  expect(generate).toHaveBeenCalledTimes(2);
  expect(parsed.language).toBe("en");
});

it("throws invalid_json after a failed repair", async () => {
  const generate = vi.fn(async () => ({ output_text: "not json" }));
  await expect(requestAndValidate({ generate } as GeminiClient, "p")).rejects.toMatchObject({
    code: "invalid_json",
  });
});
