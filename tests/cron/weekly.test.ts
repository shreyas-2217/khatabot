import { expect, it } from "vitest";
import { processWeeklyCron } from "@/lib/cron/weekly";
import { makeWeeklyCronDeps } from "../helpers/fakes";

it("sends once and skips an already-claimed week", async () => {
  const deps = makeWeeklyCronDeps({ shops: 2, alreadyClaimed: 1 });
  const result = await processWeeklyCron(deps);
  expect(result).toMatchObject({ sent: 1, skipped: 1, failed: 0 });
  expect(deps.telegram.calls.filter((call) => call.method === "sendMessage")).toHaveLength(1);
  expect(deps.repos.ping).toHaveBeenCalledOnce();
});

it("persists the digest and the real key numbers for the claimed week", async () => {
  const deps = makeWeeklyCronDeps({ shops: 1 });
  const result = await processWeeklyCron(deps);
  expect(result).toMatchObject({ sent: 1, skipped: 0, failed: 0 });
  expect(deps.repos.insights.persist).toHaveBeenCalledOnce();
  const row = deps.repos.state.insights.find((insight) => insight.shopId === "shop-1");
  expect(row?.digest).toContain("No entries last week");
  // Real zeroed key numbers, not an empty object — next week compares against these.
  expect(row?.keyNumbers).toMatchObject({ sales: 0, expenses: 0, profit: 0 });
});

it("releases the insight claim when sending fails", async () => {
  const deps = makeWeeklyCronDeps({ shops: 1, failSend: true });
  const result = await processWeeklyCron(deps);
  expect(result.failed).toBe(1);
  expect(deps.repos.insights.release).toHaveBeenCalledOnce();
  // Released so a retry can claim the week again.
  const row = deps.repos.state.insights.find((insight) => insight.shopId === "shop-1");
  expect(row).toBeUndefined();
});

it("keeps counting after a shop fails", async () => {
  const deps = makeWeeklyCronDeps({ shops: 2, failSend: true });
  const result = await processWeeklyCron(deps);
  expect(result).toMatchObject({ sent: 0, skipped: 0, failed: 2 });
});
