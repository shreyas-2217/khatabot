import { expect, it } from "vitest";
import { isAuthorizedCron, processDailyCron } from "@/lib/cron/daily";
import { makeCronDeps } from "../helpers/fakes";

it("checks the bearer secret", () => {
  expect(isAuthorizedCron("Bearer abc", "abc")).toBe(true);
  expect(isAuthorizedCron("Bearer abd", "abc")).toBe(false);
  expect(isAuthorizedCron(null, "abc")).toBe(false);
});

it("sends once and skips an already-claimed day", async () => {
  const deps = makeCronDeps({ shops: 2, alreadyClaimed: 1 });
  const result = await processDailyCron(deps);
  expect(result).toMatchObject({ sent: 1, skipped: 1, failed: 0 });
  expect(deps.telegram.calls.filter((call) => call.method === "sendMessage")).toHaveLength(1);
  expect(deps.repos.ping).toHaveBeenCalledOnce();
  expect(deps.repos.updates.deleteOlderThan).toHaveBeenCalledWith(7);
});

it("releases the summary claim when sending fails", async () => {
  const deps = makeCronDeps({ shops: 1, failSend: true });
  const result = await processDailyCron(deps);
  expect(result.failed).toBe(1);
  expect(deps.repos.summaries.release).toHaveBeenCalledOnce();
});
