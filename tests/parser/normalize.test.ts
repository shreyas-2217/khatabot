import { expect, it } from "vitest";
import { normalizeParse } from "@/lib/parser/normalize";
import type { ParsedPayload } from "@/lib/db/types";

const payload = (over: Partial<ParsedPayload> = {}): ParsedPayload => ({
  transcript: null,
  language: "en",
  entries: [],
  confidence: 0.9,
  needs_clarification: false,
  question: null,
  clarification_resolved: false,
  new_message: false,
  ...over,
});

it("returns a ready sale with camelCase fields", () => {
  const out = normalizeParse(
    payload({
      entries: [
        { type: "sale", item: "biscuit", quantity: 5, amount: 50, party_name: null, note: null },
      ],
    }),
    { fallbackLanguage: "en" },
  );
  expect(out).toEqual({
    kind: "ready",
    entries: [
      { type: "sale", item: "biscuit", quantity: 5, amount: 50, partyName: null, note: null },
    ],
    transcript: null,
  });
});

it("asks instead of guessing a missing amount", () => {
  const out = normalizeParse(
    payload({
      entries: [
        { type: "sale", item: "biscuit", quantity: 5, amount: null, party_name: null, note: null },
      ],
    }),
    { fallbackLanguage: "en" },
  );
  expect(out).toMatchObject({ kind: "clarify", question: "What was the total amount?" });
});

it("asks whose credit it is", () => {
  const out = normalizeParse(
    payload({
      entries: [
        { type: "credit_given", item: null, quantity: null, amount: 300, party_name: null, note: null },
      ],
    }),
    { fallbackLanguage: "en" },
  );
  expect(out).toMatchObject({ kind: "clarify", question: "Whose credit is this?" });
});

it("treats zero and negative amounts as unclear", () => {
  for (const amount of [0, -50]) {
    const out = normalizeParse(
      payload({
        entries: [
          { type: "expense", item: "rice", quantity: null, amount, party_name: null, note: null },
        ],
      }),
      { fallbackLanguage: "en" },
    );
    expect(out.kind).toBe("clarify");
  }
});

it("flags a merge reply that is a new transaction", () => {
  const out = normalizeParse(
    payload({
      new_message: true,
      entries: [
        { type: "sale", item: "tea", quantity: 2, amount: 20, party_name: null, note: null },
      ],
    }),
    { fallbackLanguage: "en", mode: "merge" },
  );
  expect(out.kind).toBe("new_message");
});

it("returns empty when there is nothing to record", () => {
  expect(normalizeParse(payload(), { fallbackLanguage: "en" })).toEqual({ kind: "empty" });
});
