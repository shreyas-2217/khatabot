import { expect, it } from "vitest";
import { loadDashboard } from "@/lib/dashboard/queries";
import { createFakeRepos, makeEntry, makeShop } from "../helpers/fakes";

const now = new Date("2026-11-05T12:00:00+05:30");

it("loads a shop dashboard with scoped aggregates", async () => {
  const repos = createFakeRepos();
  repos.state.shops.push(makeShop());
  repos.state.entries.push(
    makeEntry({ id: "e1", amount: 100, type: "sale", item: "tea", quantity: 2 }),
    makeEntry({ id: "e2", amount: 40, type: "expense", item: "milk", quantity: 1 }),
    makeEntry({ id: "e3", amount: 300, type: "credit_given", item: null, partyName: "Ramesh" }),
  );

  const data = await loadDashboard(repos, "shop-1", now);
  expect(data?.shop.id).toBe("shop-1");
  expect(data?.today).toMatchObject({ sales: 100, expenses: 40, profit: 60, entryCount: 3 });
  expect(data?.series).toHaveLength(7);
  expect(data?.weekly.sales).toBe(100);
  expect(data?.topItems[0]).toMatchObject({ item: "tea", revenue: 100 });
  expect(data?.credits[0]).toMatchObject({ partyName: "Ramesh", balance: 300 });
});

it("returns null for an unknown shop", async () => {
  const repos = createFakeRepos();
  expect(await loadDashboard(repos, "missing", now)).toBeNull();
});
