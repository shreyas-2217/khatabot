import { expect, it, vi } from "vitest";
import { createTelegramApi, TelegramError } from "@/lib/telegram/api";

const jsonResponse = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

it("retries once when the request fails at the network layer", async () => {
  const fetchImpl = vi
    .fn<typeof fetch>()
    .mockRejectedValueOnce(new TypeError("fetch failed"))
    .mockResolvedValueOnce(jsonResponse({ ok: true, result: { message_id: 7 } }));

  const api = createTelegramApi("token", fetchImpl);

  await expect(api.sendMessage("1", "hi")).resolves.toBe(7);
  expect(fetchImpl).toHaveBeenCalledTimes(2);
  const init = fetchImpl.mock.calls[1]?.[1] as RequestInit;
  expect(init.signal).toBeInstanceOf(AbortSignal);
});

it("does not retry a rejected Telegram API call", async () => {
  const fetchImpl = vi
    .fn<typeof fetch>()
    .mockResolvedValue(jsonResponse({ ok: false, error_code: 400, description: "Bad Request" }, 400));

  const api = createTelegramApi("token", fetchImpl);

  await expect(api.sendMessage("1", "hi")).rejects.toBeInstanceOf(TelegramError);
  expect(fetchImpl).toHaveBeenCalledTimes(1);
});
