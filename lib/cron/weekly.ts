import type { Repos } from "@/lib/db/repos";
import type { Shop } from "@/lib/db/types";
import type { Logger } from "@/lib/logger";
import { composeWeeklyInsight } from "@/lib/insights/compose";
import type { TelegramApi } from "@/lib/telegram/api";
import { lastCompletedIstWeekStart } from "@/lib/time";

export interface WeeklyCronDeps {
  repos: Repos;
  telegram: TelegramApi;
  logger: Logger;
  now: () => Date;
}

export interface WeeklyCronResult {
  sent: number;
  skipped: number;
  failed: number;
}

async function sendInsightForShop(
  deps: WeeklyCronDeps,
  shop: Shop,
  weekStart: string,
): Promise<boolean> {
  const claimed = await deps.repos.insights.claim(shop.id, weekStart);
  if (!claimed) return false;

  try {
    const { digest, keyNumbers } = await composeWeeklyInsight(deps.repos, shop, deps.now());
    await deps.repos.insights.persist(claimed.id, digest, keyNumbers);
    await deps.telegram.sendMessage(shop.telegramChatId, digest);
    return true;
  } catch {
    await deps.repos.insights.release(shop.id, weekStart);
    deps.logger.error("weekly_insight", { shopId: shop.id, errorCode: "insight_send" });
    throw new Error("insight_send");
  }
}

export async function processWeeklyCron(deps: WeeklyCronDeps): Promise<WeeklyCronResult> {
  const now = deps.now();
  const weekStart = lastCompletedIstWeekStart(now);
  const shops = await deps.repos.shops.listReady();

  let sent = 0;
  let skipped = 0;
  let failed = 0;

  for (const shop of shops) {
    try {
      const didSend = await sendInsightForShop(deps, shop, weekStart);
      if (didSend) sent += 1;
      else skipped += 1;
    } catch {
      failed += 1;
    }
  }

  await deps.repos.ping();
  return { sent, skipped, failed };
}
