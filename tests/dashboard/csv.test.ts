import { expect, it } from "vitest";
import { entriesToCsv } from "@/lib/dashboard/csv";
import { makeEntry } from "../helpers/fakes";

it("escapes cells and neutralizes spreadsheet formulas", () => {
  const csv = entriesToCsv([
    makeEntry({ item: 'tea, "special"', note: "=SUM(A1)", partyName: "@Ramesh" }),
  ]);
  expect(csv.startsWith("\uFEFF")).toBe(true);
  expect(csv).toContain('"tea, ""special"""');
  expect(csv).toContain("\"'=SUM(A1)\"");
  expect(csv).toContain("\"'@Ramesh\"");
});

it("writes numbers with two decimals and a header", () => {
  const csv = entriesToCsv([makeEntry({ amount: 20, quantity: 1.5 })]);
  expect(csv).toContain("Date,Type,Item,Quantity,Amount,Party,Note,Source");
  expect(csv).toContain("20.00");
  expect(csv).toContain("1.5");
});
