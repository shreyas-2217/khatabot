import { describe, expect, it } from "vitest";
import type { Entry } from "@/lib/db/types";
import { composeWeeklyInsight } from "@/lib/insights/compose";
import { createFakeRepos, makeShop } from "../helpers/fakes";

// Matches the fakes' NOW: Thu 5 Nov 2026 IST → last completed week is
// Mon 26 Oct 2026 … Sun 1 Nov 2026.
const NOW = new Date("2026-11-05T10:00:00+05:30");

function entry(
  id: string,
  type: "sale" | "expense",
  item: string,
  quantity: number,
  amount: number,
  createdAt: string,
): Entry {
  return {
    id,
    shopId: "shop-1",
    batchId: "b1",
    type,
    item,
    quantity,
    amount,
    partyName: null,
    note: null,
    source: "text",
    createdAt: new Date(createdAt),
  };
}

describe("composeWeeklyInsight", () => {
  it("builds a digest and key numbers from the last completed week", async () => {
    const repos = createFakeRepos();
    const shop = makeShop({ id: "shop-1" });
    repos.state.entries.push(
      entry("e1", "sale", "tea", 2, 40, "2026-10-27T10:00:00+05:30"),
      entry("e2", "sale", "tea", 1, 30, "2026-10-28T10:00:00+05:30"),
      entry("e3", "expense", "sugar", 1, 20, "2026-10-29T10:00:00+05:30"),
    );

    const result = await composeWeeklyInsight(repos, shop, NOW);
    expect(result.digest).toContain("Weekly insight");
    expect(result.digest).toContain("26 Oct 2026");
    expect(result.digest).toContain("Sales: ₹70");
    expect(result.digest).toContain("Expenses: ₹20");
    expect(result.keyNumbers).toMatchObject({
      sales: 70,
      expenses: 20,
      profit: 50,
      topItem: "tea",
    });
  });

  it("ignores entries outside the completed week", async () => {
    const repos = createFakeRepos();
    const shop = makeShop({ id: "shop-1" });
    repos.state.entries.push(
      entry("e1", "sale", "tea", 1, 100, "2026-11-04T10:00:00+05:30"), // this week (Thu), not digested
      entry("e2", "sale", "tea", 1, 30, "2026-10-28T10:00:00+05:30"), // inside the week
    );

    const result = await composeWeeklyInsight(repos, shop, NOW);
    expect(result.digest).toContain("Sales: ₹30");
    expect(result.keyNumbers.sales).toBe(30);
  });

  it("returns the no-data digest with zeroed key numbers for an empty week", async () => {
    const repos = createFakeRepos();
    const shop = makeShop({ id: "shop-1" });
    const result = await composeWeeklyInsight(repos, shop, NOW);
    expect(result.digest).toContain("No entries last week.");
    expect(result.keyNumbers).toMatchObject({ sales: 0, salesDeltaPct: null, topItem: null });
  });
});
