import { after } from "next/server";
import { getDb } from "@/lib/db/client";
import { createRepos } from "@/lib/db/repos";
import { getEnv } from "@/lib/env";
import { createLogger } from "@/lib/logger";
import { createGeminiClient } from "@/lib/parser/gemini";
import { createParser } from "@/lib/parser";
import { createOfflineParser } from "@/lib/parser/offline";
import { createTelegramApi } from "@/lib/telegram/api";
import type { BotContext } from "@/lib/telegram/context";
import { createUpdateHandler } from "@/lib/telegram/handlers";
import { processWebhook } from "@/lib/telegram/webhook";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function POST(request: Request): Promise<Response> {
  const env = getEnv();
  const repos = createRepos(getDb(env.DATABASE_URL));
  const logger = createLogger();
  const telegram = createTelegramApi(env.TELEGRAM_BOT_TOKEN);
  const parser = env.OFFLINE_PARSER
    ? createOfflineParser()
    : createParser({
        gemini: createGeminiClient({ apiKey: env.GEMINI_API_KEY, model: env.GEMINI_MODEL }),
      });

  const context: BotContext = {
    repos,
    telegram,
    env,
    now: () => new Date(),
    logger,
    parser,
  };

  return processWebhook(request, {
    env,
    repos,
    handler: createUpdateHandler(context),
    after,
    logger,
  });
}
