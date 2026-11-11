import type { Repos } from "@/lib/db/repos";
import type { Env } from "@/lib/env";
import type { Logger } from "@/lib/logger";
import {
  chatIdForUpdate,
  classifyUpdate,
  parseUpdate,
  type TelegramUpdate,
} from "@/lib/telegram/update";
import { verifyWebhookSecret } from "@/lib/telegram/verify";

export interface WebhookDeps {
  env: Env;
  repos: Repos;
  handler: (update: TelegramUpdate) => Promise<void>;
  after: (task: () => Promise<void>) => void;
  logger: Logger;
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

export async function processWebhook(request: Request, deps: WebhookDeps): Promise<Response> {
  const secret = request.headers.get("x-telegram-bot-api-secret-token");
  if (!verifyWebhookSecret(secret, deps.env.TELEGRAM_WEBHOOK_SECRET)) {
    return json({ ok: false }, 401);
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return json({ ok: true });
  }

  const update = parseUpdate(body);
  if (!update) return json({ ok: true });

  const chatId = chatIdForUpdate(update);
  const kind = classifyUpdate(update);

  let claimed: boolean;
  try {
    claimed = await deps.repos.updates.claim(update.update_id, chatId, kind);
  } catch {
    return json({ ok: false }, 503);
  }

  if (!claimed) return json({ ok: true });

  deps.after(async () => {
    const startedAt = Date.now();
    try {
      await deps.handler(update);
      deps.logger.info("handled", {
        updateId: update.update_id,
        kind,
        latencyMs: Date.now() - startedAt,
      });
    } catch {
      deps.logger.error("handler", {
        updateId: update.update_id,
        kind,
        latencyMs: Date.now() - startedAt,
        errorCode: "handler",
      });
    }
  });

  return json({ ok: true });
}
