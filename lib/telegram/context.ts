import type { Env } from "@/lib/env";
import type { Logger } from "@/lib/logger";
import type { Repos } from "@/lib/db/repos";
import type { Parser } from "@/lib/parser";
import type { TelegramApi } from "@/lib/telegram/api";

export interface BotContext {
  repos: Repos;
  telegram: TelegramApi;
  env: Env;
  now: () => Date;
  logger: Logger;
  parser?: Parser;
}
