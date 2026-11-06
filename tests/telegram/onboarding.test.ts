import { expect, it } from "vitest";
import { createUpdateHandler } from "@/lib/telegram/handlers";
import { makeCtx, messageUpdate, callbackUpdate } from "../helpers/fakes";

it("registers a new shop and asks for language", async () => {
  const { ctx, repos, telegram } = makeCtx();
  await createUpdateHandler(ctx)(messageUpdate("/start"));
  expect(repos.state.shops).toHaveLength(1);
  expect(telegram.calls.at(-1)?.method).toBe("sendMessage");
  expect(telegram.calls.at(-1)?.replyMarkup?.inline_keyboard[0][0].callback_data).toBe("lang:en");
});

it("completes onboarding when a name is sent", async () => {
  const { ctx, repos, telegram } = makeCtx();
  const handler = createUpdateHandler(ctx);
  await handler(messageUpdate("/start"));
  await handler(callbackUpdate("lang:hi"));
  await handler(messageUpdate("Sharma Kirana"));
  expect(repos.state.shops[0]).toMatchObject({
    name: "Sharma Kirana",
    language: "hi",
    onboardingStep: "ready",
  });
  expect(telegram.calls.at(-1)?.text).toContain("Sharma Kirana");
});

it("sends privacy copy in a group chat", async () => {
  const { ctx, telegram } = makeCtx();
  await createUpdateHandler(ctx)({
    update_id: "500",
    message: {
      message_id: 5,
      chat: { id: "77", type: "group" },
      text: "sold tea 10",
    },
  });
  expect(telegram.calls.at(-1)?.text).toContain("private chats");
});
