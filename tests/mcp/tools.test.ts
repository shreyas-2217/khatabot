import { describe, expect, it } from "vitest";
import { createFakeRepos, makeShop } from "../helpers/fakes";
import {
  creditBook,
  dailySummary,
  exportCsv,
  listEntries,
  McpToolError,
  resolveShop,
  weeklyReport,
} from "@/mcp/tools";

const NOW = new Date("2026-12-07T10:00:00+05:30");
const DAY_MS = 24 * 60 * 60 * 1000;

function daysAgo(days: number): Date {
  return new Date(NOW.getTime() - days * DAY_MS);
}

function daysAgoKey(days: number): string {
  return daysAgo(days).toISOString().slice(0, 10);
}

describe("resolveShop", () => {
  it("prefers the explicit shop_id argument", async () => {
    const repos = createFakeRepos();
    const a = makeShop({ id: "shop-a", name: "A" });
    const b = makeShop({ id: "shop-b", name: "B" });
    repos.state.shops.push(a, b);

    const shop = await resolveShop(repos, "shop-a", "shop-b");
    expect(shop.id).toBe("shop-b");
  });

  it("falls back to the configured shop id", async () => {
    const repos = createFakeRepos();
    repos.state.shops.push(makeShop({ id: "shop-a" }), makeShop({ id: "shop-b" }));

    const shop = await resolveShop(repos, "shop-a", undefined);
    expect(shop.id).toBe("shop-a");
  });

  it("auto-detects when exactly one shop exists", async () => {
    const repos = createFakeRepos();
    repos.state.shops.push(makeShop({ id: "shop-a" }));

    const shop = await resolveShop(repos, undefined, undefined);
    expect(shop.id).toBe("shop-a");
  });

  it("refuses with the shop list when several shops exist and nothing is configured", async () => {
    const repos = createFakeRepos();
    repos.state.shops.push(makeShop({ id: "shop-a" }), makeShop({ id: "shop-b" }));

    await expect(resolveShop(repos, undefined, undefined)).rejects.toThrow(McpToolError);
    await expect(resolveShop(repos, undefined, undefined)).rejects.toThrow(/shop-a \(Sharma Kirana\), shop-b \(Sharma Kirana\)/);
  });

  it("errors for an unknown shop id", async () => {
    const repos = createFakeRepos();
    await expect(resolveShop(repos, "missing", undefined)).rejects.toThrow(McpToolError);
  });
});

describe("dailySummary", () => {
  it("returns numbers and a one-line summary for a seeded day", async () => {
    const repos = createFakeRepos();
    const shop = makeShop();
    repos.state.shops.push(shop);
    repos.state.entries.push(
      { id: "e1", shopId: shop.id, batchId: "b1", type: "sale", item: "tea", quantity: 2, amount: 40, partyName: null, note: null, source: "text", createdAt: daysAgo(0) },
      { id: "e2", shopId: shop.id, batchId: "b1", type: "expense", item: "sugar", quantity: 1, amount: 15, partyName: null, note: null, source: "text", createdAt: daysAgo(0) },
    );

    const result = await dailySummary(repos, { date: daysAgoKey(0), now: () => NOW });
    expect(result.data).toMatchObject({
      shopId: shop.id,
      date: daysAgoKey(0),
      sales: 40,
      expenses: 15,
      profit: 25,
      entryCount: 2,
    });
    expect(result.summary).toContain("sales ₹40");
    expect(result.summary).toContain("profit ₹25");
  });

  it("defaults to today when no date is given", async () => {
    const repos = createFakeRepos();
    repos.state.shops.push(makeShop());

    const result = await dailySummary(repos, { now: () => NOW });
    expect(result.data.date).toBe(daysAgoKey(0));
  });

  it("rejects a malformed date", async () => {
    const repos = createFakeRepos();
    repos.state.shops.push(makeShop());

    await expect(dailySummary(repos, { date: "07-12-2026", now: () => NOW })).rejects.toThrow(McpToolError);
  });
});

describe("weeklyReport", () => {
  it("aggregates per day and totals for the given week", async () => {
    const repos = createFakeRepos();
    const shop = makeShop();
    repos.state.shops.push(shop);
    repos.state.entries.push(
      { id: "e1", shopId: shop.id, batchId: "b1", type: "sale", item: "tea", quantity: 1, amount: 100, partyName: null, note: null, source: "text", createdAt: daysAgo(7) },
      { id: "e2", shopId: shop.id, batchId: "b1", type: "sale", item: "milk", quantity: 1, amount: 50, partyName: null, note: null, source: "text", createdAt: daysAgo(6) },
    );

    const result = await weeklyReport(repos, { weekStart: daysAgoKey(7), now: () => NOW });
    expect(result.data.days).toHaveLength(7);
    expect(result.data.totals.sales).toBe(150);
    expect(result.data.totals.profit).toBe(150);
    expect(result.summary).toContain("sales ₹150");
  });

  it("defaults to the last finished Monday-Sunday week", async () => {
    const repos = createFakeRepos();
    repos.state.shops.push(makeShop());

    const result = await weeklyReport(repos, { now: () => NOW });
    // 2026-12-07 is a Monday, so the last finished week started 7 days earlier.
    expect(result.data.weekStart).toBe(daysAgoKey(7));
    expect(result.data.weekEnd).toBe(daysAgoKey(1));
  });
});

describe("listEntries and exportCsv", () => {
  it("list filters by type and reports a count", async () => {
    const repos = createFakeRepos();
    const shop = makeShop();
    repos.state.shops.push(shop);
    repos.state.entries.push(
      { id: "e1", shopId: shop.id, batchId: "b1", type: "sale", item: "tea", quantity: 1, amount: 10, partyName: null, note: null, source: "text", createdAt: daysAgo(1) },
      { id: "e2", shopId: shop.id, batchId: "b1", type: "expense", item: "oil", quantity: 1, amount: 99, partyName: null, note: null, source: "text", createdAt: daysAgo(2) },
    );

    const result = await listEntries(repos, { from: daysAgoKey(7), to: daysAgoKey(0), type: "sale" });
    expect(result.data.count).toBe(1);
    expect(result.data.entries[0]).toMatchObject({ type: "sale", item: "tea", amount: 10 });
  });

  it("list rejects an inverted range", async () => {
    const repos = createFakeRepos();
    repos.state.shops.push(makeShop());

    await expect(
      listEntries(repos, { from: daysAgoKey(0), to: daysAgoKey(7) }),
    ).rejects.toThrow(McpToolError);
  });

  it("export returns CSV text with a header row", async () => {
    const repos = createFakeRepos();
    const shop = makeShop();
    repos.state.shops.push(shop);
    repos.state.entries.push(
      { id: "e1", shopId: shop.id, batchId: "b1", type: "sale", item: "tea", quantity: 1, amount: 10, partyName: null, note: null, source: "text", createdAt: daysAgo(1) },
    );

    const result = await exportCsv(repos, { from: daysAgoKey(7), to: daysAgoKey(0) });
    expect(result.data.rowCount).toBe(1);
    expect(result.data.csv.startsWith("\uFEFFDate,Type,Item")).toBe(true);
    expect(result.data.csv).toContain("sale");
  });
});

describe("creditBook", () => {
  it("reports per-customer udhaar with days outstanding", async () => {
    const repos = createFakeRepos();
    const shop = makeShop();
    repos.state.shops.push(shop);
    repos.state.entries.push(
      { id: "c1", shopId: shop.id, batchId: "b1", type: "credit_given", item: null, quantity: null, amount: 300, partyName: "Ramesh", note: null, source: "text", createdAt: daysAgo(10) },
      { id: "c2", shopId: shop.id, batchId: "b1", type: "credit_received", item: null, quantity: null, amount: 100, partyName: "Ramesh", note: null, source: "text", createdAt: daysAgo(2) },
    );

    const result = await creditBook(repos, { now: () => NOW });
    expect(result.data.outstandingTotal).toBe(200);
    expect(result.data.parties[0]).toMatchObject({ partyName: "Ramesh", balance: 200, daysOutstanding: 10 });
    expect(result.summary).toContain("₹200 outstanding across 1 customer(s)");
  });

  it("reports an empty book", async () => {
    const repos = createFakeRepos();
    repos.state.shops.push(makeShop());

    const result = await creditBook(repos, { now: () => NOW });
    expect(result.data.parties).toEqual([]);
    expect(result.summary).toContain("no outstanding udhaar");
  });
});
