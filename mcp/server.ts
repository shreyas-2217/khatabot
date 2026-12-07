#!/usr/bin/env node
// KhataBot MCP server (stdio). Exposes the shop's ledger data to any AI agent.
//
//   npm run mcp          # read-only by default
//   KHATABOT_MCP_ALLOW_WRITES=1 npm run mcp   # also enable add_entry (step 3)
//
// Env: DATABASE_URL (required), KHATABOT_MCP_SHOP_ID (optional), see mcp/README.md.
// stdout carries the MCP protocol — all logging goes to stderr, and never
// contains customer names, party names, or entry text (no PII).

import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import { closeDb, getDb } from "@/lib/db/client";
import { createRepos } from "@/lib/db/repos";
import type { Repos } from "@/lib/db/repos";
import { createLogger } from "@/lib/logger";
import { parseMcpEnv, type McpEnv } from "@/mcp/env";
import {
  addEntry,
  creditBook,
  dailySummary,
  exportCsv,
  listEntries,
  McpToolError,
  weeklyReport,
} from "@/mcp/tools";

const logger = createLogger((line) => console.error(JSON.stringify(line)));

const dateKeyShape = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "YYYY-MM-DD IST date");

type ToolResult = {
  content: Array<{ type: "text"; text: string }>;
  isError?: boolean;
};

async function runTool(name: string, task: () => Promise<unknown>): Promise<ToolResult> {
  try {
    const payload = await task();
    return { content: [{ type: "text", text: JSON.stringify(payload, null, 2) }] };
  } catch (error) {
    const message =
      error instanceof McpToolError
        ? error.message
        : "The tool failed. Check DATABASE_URL and that the shop id is correct.";
    logger.error("mcp_tool", { kind: name, errorCode: "tool_failed" });
    return { isError: true, content: [{ type: "text", text: message }] };
  }
}

export interface McpServerOptions {
  env: McpEnv;
  repos: Repos;
  now?: () => Date;
}

export function createMcpServer({ env, repos, now = () => new Date() }: McpServerOptions): McpServer {
  const server = new McpServer({ name: "khatabot", version: "0.1.0" });
  const configuredShopId = env.KHATABOT_MCP_SHOP_ID;

  server.registerTool(
    "get_daily_summary",
    {
      title: "Daily summary",
      description:
        "One shop day at a glance: sales, expenses, profit, entry count, udhaar (credit) given and received, total outstanding, and top items. Date defaults to today (IST).",
      inputSchema: { date: dateKeyShape.optional().describe("IST date, YYYY-MM-DD") },
    },
    async ({ date }) =>
      runTool("get_daily_summary", () =>
        dailySummary(repos, { configuredShopId, date, now }),
      ),
  );

  server.registerTool(
    "get_weekly_report",
    {
      title: "Weekly report",
      description:
        "One Monday-Sunday week, aggregated per day: sales, expenses, profit, credit given/received, totals, and top items. week_start defaults to the last finished week and must be a Monday (YYYY-MM-DD).",
      inputSchema: {
        week_start: dateKeyShape.optional().describe("Week start (Monday), YYYY-MM-DD"),
      },
    },
    async ({ week_start }) =>
      runTool("get_weekly_report", () =>
        weeklyReport(repos, { configuredShopId, weekStart: week_start, now }),
      ),
  );

  server.registerTool(
    "list_entries",
    {
      title: "List entries",
      description:
        "Raw ledger entries in a date range, newest first. Filter by type: sale, expense, credit_given, or credit_received.",
      inputSchema: {
        from: dateKeyShape.describe("Start IST date, YYYY-MM-DD, inclusive"),
        to: dateKeyShape.describe("End IST date, YYYY-MM-DD, inclusive"),
        type: z
          .enum(["sale", "expense", "credit_given", "credit_received"])
          .optional()
          .describe("Filter by entry type"),
        limit: z.number().int().min(1).max(200).optional().describe("Max rows (default 50)"),
      },
    },
    async ({ from, to, type, limit }) =>
      runTool("list_entries", () =>
        listEntries(repos, { configuredShopId, from, to, type, limit }),
      ),
  );

  server.registerTool(
    "get_credit_book",
    {
      title: "Credit book",
      description:
        "Outstanding udhaar per customer: balance, the date of the oldest unrepaid credit, and days outstanding. Answers 'how much udhaar is over 7 days old?'.",
      inputSchema: {},
    },
    async () => runTool("get_credit_book", () => creditBook(repos, { configuredShopId, now })),
  );

  server.registerTool(
    "export_csv",
    {
      title: "Export CSV",
      description: "Ledger entries for a date range as CSV text (same format as the dashboard download).",
      inputSchema: {
        from: dateKeyShape.describe("Start IST date, YYYY-MM-DD, inclusive"),
        to: dateKeyShape.describe("End IST date, YYYY-MM-DD, inclusive"),
      },
    },
    async ({ from, to }) =>
      runTool("export_csv", () => exportCsv(repos, { configuredShopId, from, to })),
  );

  // Read-only is the default posture: the write tool is not even registered
  // unless KHATABOT_MCP_ALLOW_WRITES=1 is set explicitly.
  if (env.KHATABOT_MCP_ALLOW_WRITES) {
    server.registerTool(
      "add_entry",
      {
        title: "Add entry",
        description:
          "Save one ledger entry (sale, expense, credit_given, or credit_received). A sale/expense needs an item; a credit entry needs a party_name. Amount is in rupees and must be positive.",
        inputSchema: {
          type: z.enum(["sale", "expense", "credit_given", "credit_received"]),
          item: z.string().min(1).max(200).optional().describe("Item name (required for sale/expense)"),
          quantity: z.number().positive().optional().describe("Units, when stated"),
          amount: z.number().positive().describe("Total amount in rupees"),
          party_name: z.string().min(1).max(120).optional().describe("Customer name (required for credit entries)"),
          note: z.string().max(500).optional(),
        },
      },
      async ({ type, item, quantity, amount, party_name, note }) =>
        runTool("add_entry", () =>
          addEntry(repos, {
            configuredShopId,
            entry: { type, item, quantity, amount, partyName: party_name, note },
          }),
        ),
    );
  }

  return server;
}

async function main(): Promise<void> {
  try {
    process.loadEnvFile(".env.local");
  } catch {
    // .env.local is optional; DATABASE_URL may come from the environment.
  }
  const env = parseMcpEnv(process.env);
  const repos = createRepos(getDb(env.DATABASE_URL));
  const server = createMcpServer({ env, repos });
  await server.connect(new StdioServerTransport());
  logger.info("mcp_started", { outcome: env.KHATABOT_MCP_ALLOW_WRITES ? "started_writes" : "started_readonly" });

  const shutdown = async () => {
    await closeDb();
    process.exit(0);
  };
  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
}

// Only run when executed directly (tests import createMcpServer instead).
if (process.argv[1] && process.argv[1].replace(/\\/g, "/").endsWith("mcp/server.ts")) {
  main().catch((error: unknown) => {
    console.error(String(error));
    process.exit(1);
  });
}
