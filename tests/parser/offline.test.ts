import { describe, expect, it } from "vitest";
import type { LedgerEntry, ParsedEntry } from "@/lib/db/types";
import { createOfflineParser } from "@/lib/parser/offline";

const parser = createOfflineParser();

function readyEntries(outcome: Awaited<ReturnType<typeof parser.parseText>>["outcome"]): LedgerEntry[] {
  if (outcome.kind !== "ready" && outcome.kind !== "new_message") {
    throw new Error(`expected ready/new_message, got ${outcome.kind}`);
  }
  return outcome.entries;
}

describe("offline parser — English", () => {
  it("parses a sale with quantity and total amount", async () => {
    const result = await parser.parseText("5 biscuit packets sold 50 rupees", "en");
    expect(readyEntries(result.outcome)).toEqual([
      { type: "sale", item: "biscuit", quantity: 5, amount: 50, partyName: null, note: null },
    ]);
  });

  it("parses an expense without a quantity", async () => {
    const result = await parser.parseText("bought rice for 2000", "en");
    expect(readyEntries(result.outcome)).toEqual([
      { type: "expense", item: "rice", quantity: null, amount: 2000, partyName: null, note: null },
    ]);
  });

  it("parses udhaar given and a repayment", async () => {
    const given = await parser.parseText("Ramesh took 300 udhaar", "en");
    expect(readyEntries(given.outcome)).toEqual([
      { type: "credit_given", item: null, quantity: null, amount: 300, partyName: "Ramesh", note: null },
    ]);

    const received = await parser.parseText("Ramesh paid 100", "en");
    expect(readyEntries(received.outcome)).toEqual([
      { type: "credit_received", item: null, quantity: null, amount: 100, partyName: "Ramesh", note: null },
    ]);
  });

  it("splits two transactions joined by 'and'", async () => {
    const result = await parser.parseText("sold tea 20 and bought rice 300", "en");
    expect(readyEntries(result.outcome)).toEqual([
      { type: "sale", item: "tea", quantity: null, amount: 20, partyName: null, note: null },
      { type: "expense", item: "rice", quantity: null, amount: 300, partyName: null, note: null },
    ]);
  });
});

describe("offline parser — Hindi and Kannada", () => {
  it("parses a Hindi sale", async () => {
    const result = await parser.parseText("2 चाय 20 रुपये में बेचा", "hi");
    expect(readyEntries(result.outcome)).toEqual([
      { type: "sale", item: "चाय", quantity: 2, amount: 20, partyName: null, note: null },
    ]);
  });

  it("parses a Hindi expense", async () => {
    const result = await parser.parseText("2000 का चावल खरीदा", "hi");
    expect(readyEntries(result.outcome)).toEqual([
      { type: "expense", item: "चावल", quantity: null, amount: 2000, partyName: null, note: null },
    ]);
  });

  it("parses a Kannada sale and expense", async () => {
    const sale = await parser.parseText("2 ಚಹಾ 20 ರೂಪಾಯಿಗೆ ಮಾರಿದೆ", "kn");
    expect(readyEntries(sale.outcome)).toEqual([
      { type: "sale", item: "ಚಹಾ", quantity: 2, amount: 20, partyName: null, note: null },
    ]);

    const expense = await parser.parseText("2000 ರೂಪಾಯಿ ಅಕ್ಕಿ ಖರೀದಿಸಿದೆ", "kn");
    expect(readyEntries(expense.outcome)).toEqual([
      { type: "expense", item: "ಅಕ್ಕಿ", quantity: null, amount: 2000, partyName: null, note: null },
    ]);
  });
});

describe("offline parser — clarification instead of invention", () => {
  it("asks for the total when the price is per unit", async () => {
    const result = await parser.parseText("sold 5 tea at 10 each", "en");
    expect(result.outcome.kind).toBe("clarify");
    expect(result.outcome.kind === "clarify" && result.outcome.question).toContain("total amount");
  });

  it("asks for the amount when none is present", async () => {
    const result = await parser.parseText("sold tea", "en");
    expect(result.outcome.kind).toBe("clarify");
  });

  it("ignores a message with no numbers or transaction words", async () => {
    const result = await parser.parseText("hello there", "en");
    expect(result.outcome.kind).toBe("empty");
  });
});

describe("offline parser — clarification merge", () => {
  const partial: ParsedEntry = {
    type: "sale",
    item: "tea",
    quantity: 2,
    amount: null,
    party_name: null,
    note: null,
  };

  it("fills a bare amount", async () => {
    const result = await parser.mergeClarification({
      partial: [partial],
      question: "What was the total amount?",
      reply: { kind: "text", text: "200" },
      shopLanguage: "en",
      attempts: 1,
    });
    expect(readyEntries(result.outcome)[0]).toMatchObject({ item: "tea", quantity: 2, amount: 200 });
  });

  it("fills a party name", async () => {
    const credit: ParsedEntry = {
      type: "credit_given",
      item: null,
      quantity: null,
      amount: 300,
      party_name: null,
      note: null,
    };
    const result = await parser.mergeClarification({
      partial: [credit],
      question: "Whose credit is this?",
      reply: { kind: "text", text: "Ramesh" },
      shopLanguage: "en",
      attempts: 1,
    });
    expect(readyEntries(result.outcome)[0]).toMatchObject({ partyName: "Ramesh", amount: 300 });
  });

  it("treats a complete reply as a new message", async () => {
    const result = await parser.mergeClarification({
      partial: [partial],
      question: "What was the total amount?",
      reply: { kind: "text", text: "sold sugar 50" },
      shopLanguage: "en",
      attempts: 1,
    });
    expect(result.outcome.kind).toBe("new_message");
    expect(readyEntries(result.outcome)[0]).toMatchObject({ item: "sugar", amount: 50 });
  });

  it("refuses voice because offline mode cannot transcribe", async () => {
    await expect(
      parser.parseVoice({ data: new Uint8Array([1]), mimeType: "audio/ogg" }, "en"),
    ).rejects.toMatchObject({ code: "upstream" });

    await expect(
      parser.mergeClarification({
        partial: [partial],
        question: "What was the total amount?",
        reply: { kind: "voice", audio: { data: new Uint8Array([1]), mimeType: "audio/ogg" } },
        shopLanguage: "en",
        attempts: 1,
      }),
    ).rejects.toMatchObject({ code: "upstream" });
  });
});
