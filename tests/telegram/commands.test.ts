import { expect, it } from "vitest";
import { handleCommand } from "@/lib/telegram/commands";
import { makeCtx, makeShop } from "../helpers/fakes";

it("sends today's summary", async () => {
  const { ctx, telegram } = makeCtx();
  const shop = makeShop();
  await handleCommand(ctx, shop.telegramChatId, "/today", shop);
  expect(telegram.calls.at(-1)?.text).toContain("Today");
  expect(telegram.calls.at(-1)?.text).toContain("No entries today");
});

it("sends a dashboard link with a URL button", async () => {
  const { ctx, telegram } = makeCtx();
  const shop = makeShop();
  await handleCommand(ctx, shop.telegramChatId, "/dashboard", shop);
  const button = telegram.calls.at(-1)?.replyMarkup?.inline_keyboard[0][0];
  expect(button?.url).toMatch(/^https:\/\/example\.com\/dashboard\?token=/);
});

it("cancels an open draft", async () => {
  const { ctx, repos, telegram } = makeCtx();
  const shop = makeShop();
  repos.state.drafts.push({
    id: "draft-1",
    shopId: shop.id,
    parsedJson: {
      transcript: null,
      language: "en",
      entries: [],
      confidence: 0,
      needs_clarification: false,
      question: null,
      clarification_resolved: false,
      new_message: false,
    },
    transcript: null,
    source: "text",
    status: "pending",
    clarificationQuestion: null,
    clarificationAttempts: 0,
    expiresAt: new Date("2026-11-05T11:00:00+05:30"),
    createdAt: new Date("2026-11-05T10:00:00+05:30"),
  });
  await handleCommand(ctx, shop.telegramChatId, "/cancel", shop);
  expect(repos.state.drafts[0].status).toBe("cancelled");
  expect(telegram.calls.at(-1)?.text).toBe("Cancelled.");
});

it("asks for /start when there is no shop", async () => {
  const { ctx, telegram } = makeCtx();
  await handleCommand(ctx, "99", "/today", null);
  expect(telegram.calls.at(-1)?.text).toContain("/start");
});
