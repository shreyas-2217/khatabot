# KhataBot MCP server

A [Model Context Protocol](https://modelcontextprotocol.io) server (stdio transport) that exposes
KhataBot's ledger data to any AI agent — OpenCode, Claude, Cursor, or anything that speaks MCP.
The agent can then answer questions like *"how much udhaar is over 7 days old?"* using live data.

Read-only by default. `add_entry` (the one write tool) stays disabled unless you explicitly set
`KHATABOT_MCP_ALLOW_WRITES=1`.

See [docs/mcp-demo.md](../docs/mcp-demo.md) for five real example Q&As generated from the test suite.

## Tools

| Tool | What it answers |
|------|-----------------|
| `get_daily_summary(date?)` | One day: sales, expenses, profit, entries, udhaar given/received, total outstanding, top items |
| `get_weekly_report(week_start?)` | One Mon–Sun week, per-day breakdown + totals + top items. Defaults to the last finished week |
| `list_entries(from, to, type?, limit?)` | Raw entries in a range, filterable by `sale` / `expense` / `credit_given` / `credit_received` |
| `get_credit_book()` | Outstanding udhaar per customer with balance and days outstanding |
| `export_csv(from, to)` | The same CSV the dashboard downloads, as text |
| `add_entry(type, item?, quantity?, amount, party_name?, note?)` | **Write tool. Not registered at all unless `KHATABOT_MCP_ALLOW_WRITES=1`** |

Every tool returns structured JSON plus a one-line human `summary`.

### Enabling writes

`add_entry` follows the same rules as the Telegram bot: a sale/expense needs an
`item`, a credit entry needs a `party_name`, and `amount` must be positive.
Enable it only if you actually want an agent to write to your ledger:

```bash
# shell
KHATABOT_MCP_ALLOW_WRITES=1 npm run mcp

# OpenCode: add to the environment block
"environment": {
  "DATABASE_URL": "postgres://...",
  "KHATABOT_MCP_ALLOW_WRITES": "1"
}

# Claude Code
claude mcp add khatabot -e DATABASE_URL="..." -e KHATABOT_MCP_ALLOW_WRITES=1 -- npm run mcp
```

## Environment

| Variable | Required | Purpose |
|----------|----------|---------|
| `DATABASE_URL` | yes | Same Supabase pooled Postgres URL the app uses |
| `KHATABOT_MCP_SHOP_ID` | no | Pins every tool to one shop UUID. Without it the server auto-detects a single shop, and refuses with the shop list if several exist |
| `KHATABOT_MCP_ALLOW_WRITES` | no | `1` registers the `add_entry` write tool. Without it the server is read-only |

## Connect from OpenCode

Add to `opencode.json` (project) or the global config:

```json
{
  "$schema": "https://opencode.ai/config.json",
  "mcp": {
    "khatabot": {
      "type": "local",
      "command": ["npm", "run", "mcp"],
      "enabled": true,
      "environment": {
        "DATABASE_URL": "postgres://user:pass@host:6543/db",
        "KHATABOT_MCP_SHOP_ID": "optional-shop-uuid"
      }
    }
  }
}
```

Restart OpenCode. The `khatabot` tools appear automatically.

## Connect from Claude Code

```bash
claude mcp add khatabot \
  -e DATABASE_URL="postgres://user:pass@host:6543/db" \
  -- npm run mcp
```

Optionally pin the shop: `-e KHATABOT_MCP_SHOP_ID="<uuid>"`.

## Sample questions

Once connected, ask the agent:

- "How much did the shop sell yesterday, and what was the profit?"
- "How much udhaar is over 7 days old, and who owes it?"
- "Compare sales this week vs last week."
- "What were the top items last month?"
- "Export everything from 1 Dec to 7 Dec as CSV."

## Security notes

- Uses the same service-role connection as the app — the agent sees everything the server can see. Run it locally, for yourself.
- No PII in logs: the server logs only tool names and outcomes to stderr.
- The write tool is off unless you flip `KHATABOT_MCP_ALLOW_WRITES=1`.
