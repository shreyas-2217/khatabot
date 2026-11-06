import { expect, it } from "vitest";
import { handleLedgerMessage } from "@/lib/telegram/ledger";
import {
  makeCtx,
  makeShop,
  parsedPayload,
  readyResult,
  textMessage,
} from "../helpers/fakes";
import type { ParseResult } from "@/lib/parser";

it("creates one pending draft and sends Save/Edit/Cancel", async () => {
  const { ctx, repos, telegram } = makeCtx({ parser: readyResult("sale", "biscuit", 50) });
  await handleLedgerMessage(ctx, makeShop(), textMessage("5 biscuit packets sold 50 rupees"));
  expect(repos.state.drafts).toHaveLength(1);
  expect(repos.state.drafts[0]).toMatchObject({
    status: "pending",
    source: "text",
    transcript: null,
  });
  expect(telegram.calls.at(-1)?.text).toContain("Sale: 5 × biscuit — ₹50");
  expect(
    telegram.calls.at(-1)?.replyMarkup?.inline_keyboard[0].map((button) => button.callback_data),
  ).toEqual([
    `save:${repos.state.drafts[0].id}`,
    `edit:${repos.state.drafts[0].id}`,
    `cancel:${repos.state.drafts[0].id}`,
  ]);
});

it("replaces a pending draft when a new message arrives", async () => {
  const { ctx, repos, telegram } = makeCtx({ parser: readyResult("expense", "rice", 2000) });
  await handleLedgerMessage(ctx, makeShop(), textMessage("sold biscuit 50"));
  await handleLedgerMessage(ctx, makeShop(), textMessage("bought rice 2000"));
  expect(repos.state.drafts[0].status).toBe("cancelled");
  expect(repos.state.drafts[1].status).toBe("pending");
  expect(telegram.calls.some((call) => call.text?.includes("previous"))).toBe(true);
});

it("enforces the daily cap before parsing", async () => {
  const { ctx, repos, telegram, parserCalls } = makeCtx({ parsedToday: 31 });
  await handleLedgerMessage(ctx, makeShop(), textMessage("sold biscuit 50"));
  expect(parserCalls.text).toBe(0);
  expect(telegram.calls.at(-1)?.text).toContain("30");
  expect(repos.state.drafts).toHaveLength(0);
});

it("reports rate limits without creating a draft", async () => {
  const { ctx, repos, telegram } = makeCtx({ parserError: "rate_limited" });
  await handleLedgerMessage(ctx, makeShop(), textMessage("sold biscuit 50"));
  expect(repos.state.drafts).toHaveLength(0);
  expect(telegram.calls.at(-1)?.text).toContain("try again");
});

it("handles an empty parse with an example", async () => {
  const { ctx, telegram } = makeCtx({
    parser: {
      outcome: { kind: "empty" },
      raw: {
        transcript: null,
        language: "en",
        entries: [],
        confidence: 0.1,
        needs_clarification: false,
        question: null,
        clarification_resolved: false,
        new_message: false,
      },
    },
  });
  await handleLedgerMessage(ctx, makeShop(), textMessage("how are you"));
  expect(telegram.calls.at(-1)?.text).toContain("couldn't find");
});

const clarifyingDraft = {
  transcript: null,
  source: "text" as const,
  status: "clarifying" as const,
  question: "How much?",
  attempts: 1,
  expiresAt: new Date("2026-11-05T11:00:00+05:30"),
};

it("merges a clarification reply into the open draft", async () => {
  const { ctx, repos, telegram, parserCalls } = makeCtx({
    parser: readyResult("sale", "tea", 20),
  });
  const shop = makeShop();
  await repos.drafts.create({
    shopId: shop.id,
    parsed: parsedPayload("sale", "tea", 20),
    ...clarifyingDraft,
  });

  await handleLedgerMessage(ctx, shop, textMessage("20"));
  expect(parserCalls.merge).toBe(1);
  expect(repos.state.drafts[0]).toMatchObject({ status: "pending", clarificationAttempts: 1 });
  expect(telegram.calls.at(-1)?.text).toContain("Sale");
});

it("gives up after two clarification rounds", async () => {
  const stillAmbiguous: ParseResult = {
    outcome: { kind: "clarify", question: "How much?", transcript: null },
    raw: parsedPayload("sale", "tea", 20, {
      needs_clarification: true,
      question: "How much?",
    }),
  };
  const { ctx, repos, telegram } = makeCtx({ parser: stillAmbiguous });
  const shop = makeShop();
  await repos.drafts.create({
    shopId: shop.id,
    parsed: parsedPayload("sale", "tea", 20),
    ...clarifyingDraft,
    attempts: 2,
  });

  await handleLedgerMessage(ctx, shop, textMessage("20"));
  expect(repos.state.drafts[0].status).toBe("cancelled");
  expect(telegram.calls.at(-1)?.text).toContain("cancelled this entry");
});

it("starts a new draft when a clarification reply is a new message", async () => {
  const newMessage: ParseResult = {
    outcome: {
      kind: "new_message",
      entries: [
        { type: "sale", item: "soap", quantity: 1, amount: 30, partyName: null, note: null },
      ],
      transcript: null,
    },
    raw: parsedPayload("sale", "soap", 30, { new_message: true }),
  };
  const { ctx, repos } = makeCtx({ parser: newMessage });
  const shop = makeShop();
  await repos.drafts.create({
    shopId: shop.id,
    parsed: parsedPayload("sale", "tea", 20),
    ...clarifyingDraft,
  });

  await handleLedgerMessage(ctx, shop, textMessage("also one soap 30"));
  expect(repos.state.drafts[0].status).toBe("cancelled");
  expect(repos.state.drafts[1]).toMatchObject({ status: "pending", source: "text" });
});

it("keeps asking when the clarification reply is empty", async () => {
  const empty: ParseResult = {
    outcome: { kind: "empty" },
    raw: parsedPayload("sale", "tea", 20, { needs_clarification: true }),
  };
  const { ctx, repos, telegram } = makeCtx({ parser: empty });
  const shop = makeShop();
  await repos.drafts.create({
    shopId: shop.id,
    parsed: parsedPayload("sale", "tea", 20),
    ...clarifyingDraft,
  });

  await handleLedgerMessage(ctx, shop, textMessage("hmm"));
  expect(repos.state.drafts[0]).toMatchObject({
    status: "clarifying",
    clarificationAttempts: 2,
    clarificationQuestion: "How much?",
  });
  expect(telegram.calls.at(-1)?.text).toBe("How much?");
});

it("expires an old open draft before parsing a new message", async () => {
  const { ctx, repos } = makeCtx({ parser: readyResult("sale", "biscuit", 50) });
  const shop = makeShop();
  await repos.drafts.create({
    shopId: shop.id,
    parsed: parsedPayload("sale", "tea", 20),
    transcript: null,
    source: "text",
    status: "pending",
    question: null,
    attempts: 0,
    expiresAt: new Date("2026-11-05T09:00:00+05:30"),
  });

  await handleLedgerMessage(ctx, shop, textMessage("5 biscuit 50"));
  expect(repos.state.drafts[0].status).toBe("expired");
  expect(repos.state.drafts[1].status).toBe("pending");
});

it("says entry is coming soon when no parser is configured", async () => {
  const { ctx, telegram } = makeCtx();
  const noParser = { ...ctx, parser: undefined };
  await handleLedgerMessage(noParser, makeShop(), textMessage("sold tea 10"));
  expect(telegram.calls.at(-1)?.text).toContain("coming next");
});
