import { describe, expect, it } from "vitest";
import { createFakeRepos, makeShop } from "../helpers/fakes";

const NOW = new Date("2026-12-07T10:00:00+05:30");
const DAY_MS = 24 * 60 * 60 * 1000;

function daysAgoKey(days: number): string {
  return new Date(NOW.getTime() - days * DAY_MS).toISOString().slice(0, 10);
}

describe("fake repos entries", () => {
  it("list filters by range, type, and limit, newest first", async () => {
    const repos = createFakeRepos();
    const shop = makeShop();
    repos.state.entries.push(
      { id: "e1", shopId: shop.id, batchId: "b1", type: "sale", item: "tea", quantity: 1, amount: 10, partyName: null, note: null, source: "text", createdAt: new Date(NOW.getTime() - 1 * DAY_MS) },
      { id: "e2", shopId: shop.id, batchId: "b1", type: "expense", item: "sugar", quantity: 1, amount: 20, partyName: null, note: null, source: "text", createdAt: new Date(NOW.getTime() - 2 * DAY_MS) },
      { id: "e3", shopId: shop.id, batchId: "b1", type: "sale", item: "milk", quantity: 2, amount: 30, partyName: null, note: null, source: "text", createdAt: new Date(NOW.getTime() - 3 * DAY_MS) },
      { id: "e4", shopId: shop.id, batchId: "b1", type: "sale", item: "rice", quantity: 1, amount: 40, partyName: null, note: null, source: "text", createdAt: new Date(NOW.getTime() - 9 * DAY_MS) },
    );

    const all = await repos.entries.list(shop.id, { from: daysAgoKey(7), to: daysAgoKey(0) });
    expect(all.map((entry) => entry.id)).toEqual(["e1", "e2", "e3"]);

    const sales = await repos.entries.list(shop.id, { from: daysAgoKey(7), to: daysAgoKey(0), type: "sale" });
    expect(sales.map((entry) => entry.id)).toEqual(["e1", "e3"]);

    const limited = await repos.entries.list(shop.id, { from: daysAgoKey(7), to: daysAgoKey(0), limit: 1 });
    expect(limited.map((entry) => entry.id)).toEqual(["e1"]);
  });

  it("insert adds an entry with a generated batch and default source", async () => {
    const repos = createFakeRepos();
    const shop = makeShop();
    const entry = await repos.entries.insert({
      shopId: shop.id,
      type: "credit_given",
      item: null,
      quantity: null,
      amount: 250,
      partyName: "Ramesh",
      note: null,
    });
    expect(entry.id).toBeTruthy();
    expect(entry.batchId).toBeTruthy();
    expect(entry.source).toBe("text");
    expect(repos.state.entries).toHaveLength(1);
  });

  it("creditBook returns outstanding udhaar with days outstanding", async () => {
    const repos = createFakeRepos();
    const shop = makeShop();
    repos.state.entries.push(
      { id: "c1", shopId: shop.id, batchId: "b1", type: "credit_given", item: null, quantity: null, amount: 300, partyName: "Ramesh", note: null, source: "text", createdAt: new Date(NOW.getTime() - 10 * DAY_MS) },
      { id: "c2", shopId: shop.id, batchId: "b1", type: "credit_received", item: null, quantity: null, amount: 100, partyName: "Ramesh", note: null, source: "text", createdAt: new Date(NOW.getTime() - 2 * DAY_MS) },
    );

    const book = await repos.entries.creditBook(shop.id, NOW);
    expect(book).toHaveLength(1);
    expect(book[0]).toMatchObject({ partyName: "Ramesh", balance: 200, daysOutstanding: 10 });
  });
});
