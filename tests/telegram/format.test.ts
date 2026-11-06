import { expect, it } from "vitest";
import { formatConfirmation, formatEntryLine } from "@/lib/telegram/format";
import { makeEntry, makeShop, seedPendingDraft, createFakeRepos } from "../helpers/fakes";

it("formats sale, expense, and credit lines", () => {
  expect(
    formatEntryLine(
      { type: "sale", item: "biscuit", quantity: 5, amount: 50, partyName: null, note: null },
      "en",
    ),
  ).toBe("Sale: 5 × biscuit — ₹50");
  expect(
    formatEntryLine(
      { type: "expense", item: "rice", quantity: null, amount: 2000, partyName: null, note: null },
      "en",
    ),
  ).toBe("Expense: rice — ₹2,000");
  expect(
    formatEntryLine(
      { type: "credit_given", item: null, quantity: null, amount: 300, partyName: "Ramesh", note: null },
      "en",
    ),
  ).toBe("Credit given: Ramesh — ₹300");
});

it("includes the transcript and total in a confirmation", () => {
  const repos = createFakeRepos();
  const draft = seedPendingDraft(repos, makeShop(), "sale", "biscuit", 50, "voice", "paanch biscuit");
  const text = formatConfirmation(draft, "en");
  expect(text).toContain('Heard: "paanch biscuit"');
  expect(text).toContain("Total: ₹50");
  expect(text).toContain("Save this entry?");
});

it("escapes item and party names", () => {
  const line = formatEntryLine(
    { type: "credit_given", item: null, quantity: null, amount: 10, partyName: "<Ramesh>", note: null },
    "en",
  );
  expect(line).toContain("&lt;Ramesh&gt;");
  expect(makeEntry().amount).toBe(20);
});
