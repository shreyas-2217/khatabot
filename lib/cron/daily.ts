import type { Repos } from "@/lib/db/repos";
import type { Language, Shop } from "@/lib/db/types";
import { buildDaySummary } from "@/lib/summary/build";
import type { TelegramApi } from "@/lib/telegram/api";
import { istDateKey } from "@/lib/time";
import type { Logger } from "@/lib/logger";

export interface CronDeps {
  repos: Repos;
  telegram: TelegramApi;
  logger: Logger;
  now: () => Date;
}

export interface CronResult {
  sent: number;
  skipped: number;
  failed: number;
}

export function isAuthorizedCron(header: string | null, secret: string): boolean {
  if (header == null) return false;
  const expected = `Bearer ${secret}`;
  if (header.length !== expected.length) return false;
  let mismatch = 0;
  for (let index = 0; index < header.length; index += 1) {
    mismatch |= header.charCodeAt(index) ^ expected.charCodeAt(index);
  }
  return mismatch === 0;
}

async function sendSummaryForShop(deps: CronDeps, shop: Shop, dateKey: string): Promise<boolean> {
  const claimed = await deps.repos.summaries.claim(shop.id, dateKey);
  if (!claimed) return false;

  try {
    const stats = await deps.repos.entries.dayStats(shop.id, dateKey);
    const topItems = await deps.repos.entries.topItems(shop.id, dateKey, dateKey, 3);
    const summary = buildDaySummary({
      shopName: shop.name,
      dateKey,
      stats,
      topItems,
      language: shop.language as Language,
    });
    await deps.telegram.sendMessage(shop.telegramChatId, summary);
    return true;
  } catch {
    await deps.repos.summaries.release(shop.id, dateKey);
    deps.logger.error("summary", { shopId: shop.id, errorCode: "summary_send" });
    throw new Error("summary_send");
  }
}

export async function processDailyCron(deps: CronDeps): Promise<CronResult> {
  const now = deps.now();
  const dateKey = istDateKey(now);
  const shops = await deps.repos.shops.listReady();

  let sent = 0;
  let skipped = 0;
  let failed = 0;

  for (const shop of shops) {
    try {
      const didSend = await sendSummaryForShop(deps, shop, dateKey);
      if (didSend) sent += 1;
      else skipped += 1;
    } catch {
      failed += 1;
    }
  }

  await deps.repos.drafts.expireStale(now);
  await deps.repos.updates.deleteOlderThan(7);
  await deps.repos.ping();

  return { sent, skipped, failed };
}
