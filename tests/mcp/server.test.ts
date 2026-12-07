import { describe, expect, it } from "vitest";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { createFakeRepos, makeShop } from "../helpers/fakes";
import { parseMcpEnv } from "@/mcp/env";
import { createMcpServer } from "@/mcp/server";

const BASE_ENV = { DATABASE_URL: "postgres://user:pass@host:6543/db" };

async function connectClient(allowWrites: boolean) {
  const repos = createFakeRepos();
  const shop = makeShop();
  repos.state.shops.push(shop);
  const env = parseMcpEnv(
    allowWrites ? { ...BASE_ENV, KHATABOT_MCP_ALLOW_WRITES: "1" } : BASE_ENV,
  );
  const server = createMcpServer({ env, repos });
  const client = new Client({ name: "test", version: "0.0.0" });
  const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
  await Promise.all([server.connect(serverTransport), client.connect(clientTransport)]);
  return { client, repos, shopId: shop.id };
}

describe("parseMcpEnv", () => {
  it("defaults writes to off and parses the flag", () => {
    expect(parseMcpEnv(BASE_ENV).KHATABOT_MCP_ALLOW_WRITES).toBe(false);
    expect(parseMcpEnv({ ...BASE_ENV, KHATABOT_MCP_ALLOW_WRITES: "1" }).KHATABOT_MCP_ALLOW_WRITES).toBe(true);
    expect(parseMcpEnv({ ...BASE_ENV, KHATABOT_MCP_ALLOW_WRITES: "yes" }).KHATABOT_MCP_ALLOW_WRITES).toBe(false);
  });
});

describe("add_entry registration", () => {
  it("does not list add_entry in read-only mode", async () => {
    const { client } = await connectClient(false);
    const tools = await client.listTools();
    const names = tools.tools.map((tool) => tool.name);
    expect(names).not.toContain("add_entry");
    expect(names).toEqual(
      expect.arrayContaining(["get_daily_summary", "get_weekly_report", "list_entries", "get_credit_book", "export_csv"]),
    );
  });

  it("lists and runs add_entry when writes are enabled", async () => {
    const { client, repos, shopId } = await connectClient(true);
    const tools = await client.listTools();
    expect(tools.tools.map((tool) => tool.name)).toContain("add_entry");

    const result = (await client.callTool({
      name: "add_entry",
      arguments: { type: "sale", item: "tea", quantity: 2, amount: 30 },
    })) as { isError?: boolean; content: Array<{ type: string; text: string }> };

    expect(result.isError).toBeFalsy();
    expect(repos.state.entries).toHaveLength(1);
    expect(repos.state.entries[0]).toMatchObject({ shopId, type: "sale", item: "tea", amount: 30 });
    expect(result.content[0].text).toContain("saved sale");
  });

  it("rejects an invalid entry through the protocol", async () => {
    const { client, repos } = await connectClient(true);
    const result = (await client.callTool({
      name: "add_entry",
      arguments: { type: "sale", item: "tea", amount: 0 },
    })) as { isError?: boolean };

    expect(result.isError).toBe(true);
    expect(repos.state.entries).toHaveLength(0);
  });
});
