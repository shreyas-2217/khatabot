# MCP demo — five questions, answered from the ledger

These examples were produced by running the MCP tools in `mcp/tools.ts` against a seeded
demo shop (**Sharma Kirana**) in the test suite, not against production data. The JSON
below is the exact tool output; the agent then turns it into a sentence for the user.

The demo week is **Mon 30 Nov – Sun 6 Dec 2026**; the "today" used for the run is
**7 Dec 2026** IST.

---

## 1. "How much did I sell on 6 December?"

**Tool:** `get_daily_summary({ "date": "2026-12-06" })`

**Summary:** Sharma Kirana on 2026-12-06: sales ₹100, expenses ₹0, profit ₹100, 2 entries

```json
{
  "date": "2026-12-06",
  "sales": 100,
  "expenses": 0,
  "profit": 100,
  "entryCount": 2,
  "creditGiven": 0,
  "creditReceived": 50,
  "outstanding": 400,
  "topItems": [{ "item": "biscuit", "revenue": 100, "quantity": 10 }]
}
```

**Agent answer:** "On 6 Dec you sold ₹100 worth of goods (mostly biscuits, 10 packets).
You also received ₹50 from a customer, and ₹400 is still outstanding overall."

---

## 2. "How did last week go?"

**Tool:** `get_weekly_report()` — defaults to the last finished Monday–Sunday week.

**Summary:** Sharma Kirana for 2026-11-30 to 2026-12-06: sales ₹345, expenses ₹200, profit ₹145

```json
{
  "weekStart": "2026-11-30",
  "weekEnd": "2026-12-06",
  "totals": { "sales": 345, "expenses": 200, "profit": 145, "creditGiven": 300, "creditReceived": 50 },
  "days": [
    { "date": "2026-11-30", "sales": 0,   "expenses": 0,   "profit": 0 },
    { "date": "2026-12-01", "sales": 40,  "expenses": 0,   "profit": 40 },
    { "date": "2026-12-02", "sales": 50,  "expenses": 0,   "profit": 50 },
    { "date": "2026-12-03", "sales": 0,   "expenses": 200, "profit": -200 },
    { "date": "2026-12-04", "sales": 75,  "expenses": 0,   "profit": 75 },
    { "date": "2026-12-05", "sales": 80,  "expenses": 0,   "profit": 80 },
    { "date": "2026-12-06", "sales": 100, "expenses": 0,   "profit": 100 }
  ],
  "topItems": [
    { "item": "biscuit", "revenue": 150, "quantity": 15 },
    { "item": "tea", "revenue": 120, "quantity": 6 },
    { "item": "milk", "revenue": 75, "quantity": 3 }
  ]
}
```

**Agent answer:** "Last week you sold ₹345 and spent ₹200, so profit was ₹145. Thursday
was a loss day because of a ₹200 rice purchase. Biscuits were your top item."

---

## 3. "Show me the sales from 1 to 6 December."

**Tool:** `list_entries({ "from": "2026-12-01", "to": "2026-12-06", "type": "sale" })`

**Summary:** Sharma Kirana: 5 entries from 2026-12-01 to 2026-12-06 of type sale

```json
{
  "count": 5,
  "entries": [
    { "date": "2026-12-06 10:00", "type": "sale", "item": "biscuit", "quantity": 10, "amount": 100 },
    { "date": "2026-12-05 10:30", "type": "sale", "item": "tea", "quantity": 4, "amount": 80 },
    { "date": "2026-12-04 12:00", "type": "sale", "item": "milk", "quantity": 3, "amount": 75 },
    { "date": "2026-12-02 11:00", "type": "sale", "item": "biscuit", "quantity": 5, "amount": 50 },
    { "date": "2026-12-01 10:00", "type": "sale", "item": "tea", "quantity": 2, "amount": 40 }
  ]
}
```

**Agent answer:** "There were 5 sales that week, newest first: 10 biscuits (₹100),
4 tea (₹80), 3 milk (₹75), 5 biscuits (₹50), and 2 tea (₹40)."

---

## 4. "Who owes me udhaar, and how old is it?"

**Tool:** `get_credit_book()`

**Summary:** Sharma Kirana: ₹400 outstanding across 2 customer(s)

```json
{
  "outstandingTotal": 400,
  "parties": [
    { "partyName": "Ramesh", "balance": 300, "oldestOutstandingAt": "2026-12-05", "daysOutstanding": 1 },
    { "partyName": "Meena",  "balance": 100, "oldestOutstandingAt": "2026-11-10", "daysOutstanding": 27 }
  ]
}
```

**Agent answer:** "Two customers owe you ₹400 in total. Ramesh owes ₹300 (1 day old),
and Meena owes ₹100 from a credit given 27 days ago — that's the one to chase."

---

## 5. "Export 6 December as CSV."

**Tool:** `export_csv({ "from": "2026-12-06", "to": "2026-12-06" })`

**Summary:** Sharma Kirana: 2 entries exported as CSV for 2026-12-06 to 2026-12-06

```csv
Date,Type,Item,Quantity,Amount,Party,Note,Source
2026-12-06 10:00,sale,biscuit,10,100.00,,,text
2026-12-06 17:00,credit_received,,,50.00,Meena,,text
```

**Agent answer:** "Here are the 2 entries from 6 Dec as CSV — one biscuit sale and
Meena's ₹50 repayment."

---

## Reproducing this locally

The examples live in the test suite: the MCP tools are pure functions over a `Repos`
object, so they run against the in-memory fakes with no database:

```bash
npx vitest run tests/mcp
```

To point an agent at real data, set `DATABASE_URL` (and optionally
`KHATABOT_MCP_SHOP_ID`) and run `npm run mcp`. See [mcp/README.md](../mcp/README.md).
