import { describe, expect, it } from "vitest";
import { buildCreditBook } from "@/lib/db/credit-book";
import type { CreditBookInputRow } from "@/lib/db/types";

const NOW = new Date("2026-12-07T10:00:00+05:30");
const DAY_MS = 24 * 60 * 60 * 1000;

function daysAgo(days: number): Date {
  return new Date(NOW.getTime() - days * DAY_MS);
}

function given(partyName: string, amount: number, createdAt: Date): CreditBookInputRow {
  return { partyName, type: "credit_given", amount, createdAt };
}

function received(partyName: string, amount: number, createdAt: Date): CreditBookInputRow {
  return { partyName, type: "credit_received", amount, createdAt };
}

describe("buildCreditBook", () => {
  it("computes the balance from credit given minus received", () => {
    const book = buildCreditBook(
      [given("Ramesh", 300, daysAgo(10)), received("Ramesh", 100, daysAgo(2))],
      NOW,
    );
    expect(book).toHaveLength(1);
    expect(book[0].partyName).toBe("Ramesh");
    expect(book[0].balance).toBe(200);
  });

  it("groups case-insensitively and keeps the lexicographically smallest name", () => {
    const book = buildCreditBook([given("ramesh", 100, daysAgo(5)), given("Ramesh", 50, daysAgo(3))], NOW);
    expect(book).toHaveLength(1);
    expect(book[0].partyName).toBe("Ramesh");
    expect(book[0].balance).toBe(150);
  });

  it("ages from the oldest still-outstanding credit, skipping fully repaid ones", () => {
    const book = buildCreditBook(
      [
        given("Asha", 100, daysAgo(30)),
        received("Asha", 100, daysAgo(20)),
        given("Asha", 200, daysAgo(9)),
      ],
      NOW,
    );
    expect(book[0].balance).toBe(200);
    expect(book[0].daysOutstanding).toBe(9);
  });

  it("keeps the oldest credit outstanding after a partial repayment", () => {
    const book = buildCreditBook(
      [given("Meena", 300, daysAgo(12)), received("Meena", 100, daysAgo(1))],
      NOW,
    );
    expect(book[0].balance).toBe(200);
    expect(book[0].daysOutstanding).toBe(12);
  });

  it("excludes fully repaid and zero-balance parties, sorted by balance desc", () => {
    const book = buildCreditBook(
      [
        given("Ravi", 100, daysAgo(5)),
        received("Ravi", 100, daysAgo(1)),
        given("Suresh", 400, daysAgo(3)),
        given("Asha", 150, daysAgo(2)),
      ],
      NOW,
    );
    expect(book.map((row) => row.partyName)).toEqual(["Suresh", "Asha"]);
  });

  it("clamps future-dated credits to zero days outstanding", () => {
    const book = buildCreditBook([given("Ramesh", 100, daysAgo(-2))], NOW);
    expect(book[0].daysOutstanding).toBe(0);
  });

  it("returns an empty book when no credit entries exist", () => {
    expect(buildCreditBook([], NOW)).toEqual([]);
  });
});
