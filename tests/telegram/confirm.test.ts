import { expect, it } from "vitest";
import { handleConfirmCallback } from "@/lib/telegram/confirm";
import { handleCommand } from "@/lib/telegram/commands";
import { makeCtx, makeShop, seedBatch, seedPendingDraft } from "../helpers/fakes";

it("saves once and rejects the second tap", async () => {
  const { ctx, repos, telegram } = makeCtx();
  const shop = makeShop();
  const draft = seedPendingDraft(repos, shop, "sale", "biscuit", 50, "voice", "paanch biscuit");
  await handleConfirmCallback(ctx, shop, `save:${draft.id}`);
  await handleConfirmCallback(ctx, shop, `save:${draft.id}`);
  expect(repos.state.entries).toHaveLength(1);
  expect(repos.state.entries[0]).toMatchObject({
    batchId: draft.id,
    amount: 50,
    source: "voice",
  });
  expect(repos.state.drafts[0].transcript).toBeNull();
  expect(telegram.calls.some((call) => call.text?.includes("Already saved"))).toBe(true);
});

it("cancels and clears the transcript", async () => {
  const { ctx, repos } = makeCtx();
  const shop = makeShop();
  const draft = seedPendingDraft(repos, shop, "sale", "biscuit", 50, "voice", "biskuithatthu");
  await handleConfirmCallback(ctx, shop, `cancel:${draft.id}`);
  expect(repos.state.drafts[0]).toMatchObject({ status: "cancelled", transcript: null });
});

it("rejects an expired draft", async () => {
  const { ctx, repos, telegram } = makeCtx();
  const shop = makeShop();
  const draft = seedPendingDraft(repos, shop, "sale", "biscuit", 50);
  repos.state.drafts[0].expiresAt = new Date("2026-11-05T09:00:00+05:30");
  await handleConfirmCallback(ctx, shop, `save:${draft.id}`);
  expect(repos.state.entries).toHaveLength(0);
  expect(repos.state.drafts[0].status).toBe("expired");
  expect(telegram.calls.at(-1)?.text).toContain("expired");
});

it("undoes the whole last batch after confirmation", async () => {
  const { ctx, repos, telegram } = makeCtx();
  const shop = makeShop();
  const batchId = seedBatch(repos, shop, 3);
  await handleCommand(ctx, shop.telegramChatId, "/undo", shop);
  expect(telegram.calls.at(-1)?.text).toContain("3 entries");
  await handleConfirmCallback(ctx, shop, `undo:${batchId}`);
  expect(repos.state.entries).toHaveLength(0);
});

it("refuses to undo a batch older than 24 hours", async () => {
  const { ctx, repos, telegram } = makeCtx();
  const shop = makeShop();
  const batchId = seedBatch(repos, shop, 2);
  for (const entry of repos.state.entries) {
    entry.createdAt = new Date("2026-11-03T10:00:00+05:30");
  }
  await handleConfirmCallback(ctx, shop, `undo:${batchId}`);
  expect(repos.state.entries).toHaveLength(2);
  expect(telegram.calls.at(-1)?.text).toContain("older than 24 hours");
});
