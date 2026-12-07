import { describe, expect, it } from "vitest";
import { createFakeRepos, makeShop } from "../helpers/fakes";
import { addEntry, McpToolError } from "@/mcp/tools";

describe("addEntry", () => {
  it("saves a sale and returns the entry with a summary", async () => {
    const repos = createFakeRepos();
    const shop = makeShop();
    repos.state.shops.push(shop);

    const result = await addEntry(repos, {
      entry: { type: "sale", item: "biscuit packets", quantity: 5, amount: 50 },
    });
    expect(result.data.entry).toMatchObject({
      type: "sale",
      item: "biscuit packets",
      quantity: 5,
      amount: 50,
    });
    expect(repos.state.entries).toHaveLength(1);
    expect(result.summary).toContain("saved sale");
    expect(result.summary).toContain("₹50");
  });

  it("saves a credit entry with the party name and null item", async () => {
    const repos = createFakeRepos();
    repos.state.shops.push(makeShop());

    const result = await addEntry(repos, {
      entry: { type: "credit_given", amount: 300, partyName: "Ramesh" },
    });
    expect(result.data.entry).toMatchObject({ type: "credit_given", partyName: "Ramesh", item: null });
    expect(repos.state.entries[0].item).toBeNull();
  });

  it("trims whitespace and drops blank fields", async () => {
    const repos = createFakeRepos();
    repos.state.shops.push(makeShop());

    const result = await addEntry(repos, {
      entry: { type: "expense", item: "  sugar  ", amount: 20, note: "   " },
    });
    expect(result.data.entry.item).toBe("sugar");
    expect(result.data.entry.note).toBeNull();
  });

  it("rejects zero and negative amounts", async () => {
    const repos = createFakeRepos();
    repos.state.shops.push(makeShop());

    await expect(
      addEntry(repos, { entry: { type: "sale", item: "tea", amount: 0 } }),
    ).rejects.toThrow(McpToolError);
    await expect(
      addEntry(repos, { entry: { type: "sale", item: "tea", amount: -5 } }),
    ).rejects.toThrow(/positive/);
  });

  it("rejects a sale without an item", async () => {
    const repos = createFakeRepos();
    repos.state.shops.push(makeShop());

    await expect(
      addEntry(repos, { entry: { type: "sale", item: null, amount: 10 } }),
    ).rejects.toThrow(/needs an item/);
  });

  it("rejects a credit entry without a party name", async () => {
    const repos = createFakeRepos();
    repos.state.shops.push(makeShop());

    await expect(
      addEntry(repos, { entry: { type: "credit_given", amount: 10 } }),
    ).rejects.toThrow(/needs a party_name/);
  });

  it("rejects non-positive quantity when provided", async () => {
    const repos = createFakeRepos();
    repos.state.shops.push(makeShop());

    await expect(
      addEntry(repos, { entry: { type: "sale", item: "tea", quantity: 0, amount: 10 } }),
    ).rejects.toThrow(/quantity/);
  });

  it("keeps the ledger untouched when validation fails", async () => {
    const repos = createFakeRepos();
    repos.state.shops.push(makeShop());

    await expect(
      addEntry(repos, { entry: { type: "sale", item: "tea", amount: 0 } }),
    ).rejects.toThrow(McpToolError);
    await expect(
      addEntry(repos, { entry: { type: "sale", item: null, amount: 10 } }),
    ).rejects.toThrow(McpToolError);
    expect(repos.state.entries).toHaveLength(0);
  });
});
