import { getDb } from "@/lib/db/client";
import { createRepos } from "@/lib/db/repos";
import { getEnv } from "@/lib/env";
import { createLogger } from "@/lib/logger";
import { isAuthorizedCron } from "@/lib/cron/daily";
import { processWeeklyCron } from "@/lib/cron/weekly";
import { createTelegramApi } from "@/lib/telegram/api";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function GET(request: Request): Promise<Response> {
  const env = getEnv();
  if (!isAuthorizedCron(request.headers.get("authorization"), env.CRON_SECRET)) {
    return new Response(JSON.stringify({ ok: false }), {
      status: 401,
      headers: { "content-type": "application/json" },
    });
  }

  const repos = createRepos(getDb(env.DATABASE_URL));
  const result = await processWeeklyCron({
    repos,
    telegram: createTelegramApi(env.TELEGRAM_BOT_TOKEN),
    logger: createLogger(),
    now: () => new Date(),
  });

  return new Response(JSON.stringify({ ok: true, ...result }), {
    status: 200,
    headers: { "content-type": "application/json" },
  });
}
