import { expect, it, vi } from "vitest";
import { processWebhook } from "@/lib/telegram/webhook";
import { makeWebhookDeps, updateBody } from "../helpers/fakes";

const req = (secret: string, body: unknown) =>
  new Request("https://x.test/api/telegram", {
    method: "POST",
    headers: {
      "x-telegram-bot-api-secret-token": secret,
      "content-type": "application/json",
    },
    body: JSON.stringify(body),
  });

it("rejects a bad secret without claiming", async () => {
  const deps = makeWebhookDeps();
  const res = await processWebhook(req("bad", updateBody(1)), deps);
  expect(res.status).toBe(401);
  expect(deps.repos.state.claims).toHaveLength(0);
});

it("returns 200 and queues a claimed update", async () => {
  const deps = makeWebhookDeps();
  const res = await processWebhook(req("0123456789abcdef", updateBody(1)), deps);
  expect(res.status).toBe(200);
  expect(deps.queued).toHaveLength(1);
  expect(deps.repos.state.claims).toEqual(["1"]);
});

it("returns 200 for a duplicate without queuing", async () => {
  const deps = makeWebhookDeps();
  await processWebhook(req("0123456789abcdef", updateBody(1)), deps);
  await processWebhook(req("0123456789abcdef", updateBody(1)), deps);
  expect(deps.queued).toHaveLength(1);
});

it("returns 503 when the claim cannot be written", async () => {
  const deps = makeWebhookDeps();
  vi.spyOn(deps.repos.updates, "claim").mockRejectedValue(new Error("db down"));
  const res = await processWebhook(req("0123456789abcdef", updateBody(1)), deps);
  expect(res.status).toBe(503);
  expect(deps.queued).toHaveLength(0);
});

it("returns 200 for invalid JSON without claiming", async () => {
  const deps = makeWebhookDeps();
  const res = await processWebhook(
    new Request("https://x.test/api/telegram", {
      method: "POST",
      headers: { "x-telegram-bot-api-secret-token": "0123456789abcdef" },
      body: "not-json",
    }),
    deps,
  );
  expect(res.status).toBe(200);
  expect(deps.repos.state.claims).toHaveLength(0);
});

it("returns 200 for an unsupported update without claiming", async () => {
  const deps = makeWebhookDeps();
  const res = await processWebhook(
    req("0123456789abcdef", {
      update_id: 77,
      edited_message: {
        message_id: 1,
        chat: { id: 99, type: "private" },
        text: "edited",
      },
    }),
    deps,
  );
  expect(res.status).toBe(200);
  expect(deps.repos.state.claims).toHaveLength(0);
});
