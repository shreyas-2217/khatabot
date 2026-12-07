import type { CreditBookInputRow, CreditBookRow } from "@/lib/db/types";

const DAY_MS = 24 * 60 * 60 * 1000;

interface OutstandingCredit {
  amountRemaining: number;
  createdAt: Date;
}

interface PartyState {
  displayName: string;
  balance: number;
  outstanding: OutstandingCredit[];
}

/**
 * Aggregates credit entries into an outstanding-udhaar book per customer.
 *
 * Repayments are applied FIFO against the oldest credit, so the aging comes
 * from the oldest credit_given that is still (partly) unrepaid, not from the
 * party's very first credit when that one has since been repaid.
 */
export function buildCreditBook(rows: CreditBookInputRow[], now: Date): CreditBookRow[] {
  const parties = new Map<string, PartyState>();
  const chronological = [...rows].sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());

  for (const row of chronological) {
    const key = row.partyName.toLowerCase();
    const party = parties.get(key) ?? { displayName: row.partyName, balance: 0, outstanding: [] };
    if (row.partyName < party.displayName) party.displayName = row.partyName;

    if (row.type === "credit_given") {
      party.balance += row.amount;
      party.outstanding.push({ amountRemaining: row.amount, createdAt: row.createdAt });
    } else {
      party.balance -= row.amount;
      let repayment = row.amount;
      while (repayment > 0 && party.outstanding.length > 0) {
        const oldest = party.outstanding[0];
        const applied = Math.min(oldest.amountRemaining, repayment);
        oldest.amountRemaining -= applied;
        repayment -= applied;
        if (oldest.amountRemaining <= 0) party.outstanding.shift();
      }
    }
    parties.set(key, party);
  }

  const book: CreditBookRow[] = [];
  for (const party of parties.values()) {
    if (party.balance <= 0 || party.outstanding.length === 0) continue;
    const oldest = party.outstanding[0];
    book.push({
      partyName: party.displayName,
      balance: party.balance,
      oldestOutstandingAt: oldest.createdAt,
      daysOutstanding: Math.max(0, Math.floor((now.getTime() - oldest.createdAt.getTime()) / DAY_MS)),
    });
  }
  return book.sort((a, b) => b.balance - a.balance);
}
