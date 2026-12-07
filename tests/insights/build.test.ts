import { describe, expect, it } from "vitest";
import type { CreditBookRow, DayPoint, StoredInsight } from "@/lib/db/types";
import {
  buildWeeklyInsight,
  detectPriceChanges,
  findUnusualDay,
  type ItemPriceWeek,
  type WeekData,
} from "@/lib/insights/build";

const WEEK_START = "2026-11-30";

function day(offset: number, sales: number): DayPoint {
  const base = new Date(`${WEEK_START}T00:00:00Z`);
  base.setUTCDate(base.getUTCDate() + offset);
  const date = base.toISOString().slice(0, 10);
  return { date, sales, expenses: 0, profit: sales, creditGiven: 0, creditReceived: 0 };
}

function series(salesPerDay: number[]): DayPoint[] {
  return salesPerDay.map((sales, index) => day(index, sales));
}

function week(salesPerDay: number[], topItems: Array<{ item: string; revenue: number; quantity: number }> = []): WeekData {
  return { series: series(salesPerDay), topItems };
}

function baseInput(overrides: Partial<Parameters<typeof buildWeeklyInsight>[0]> = {}) {
  return {
    shopName: "Sharma Kirana",
    language: "en" as const,
    weekStart: WEEK_START,
    weekEnd: "2026-12-06",
    thisWeek: week([100, 120, 90, 110, 100, 130, 80]),
    prevWeek: week([100, 120, 90, 110, 100, 130, 80]),
    creditBook: [],
    priceHistory: [],
    pastInsight: null,
    ...overrides,
  };
}

function creditRow(partyName: string, balance: number, daysOutstanding: number): CreditBookRow {
  return {
    partyName,
    balance,
    oldestOutstandingAt: new Date("2026-11-01T00:00:00Z"),
    daysOutstanding,
  };
}

describe("buildWeeklyInsight", () => {
  it("builds a digest with header, totals, and top item", () => {
    const result = buildWeeklyInsight(
      baseInput({
        thisWeek: week([100, 120, 90, 110, 100, 130, 80], [{ item: "biscuit", revenue: 300, quantity: 10 }]),
      }),
    );
    expect(result.digest).toContain("Sharma Kirana");
    expect(result.digest).toContain("Weekly insight");
    expect(result.digest).toContain("30 Nov 2026");
    expect(result.digest).toContain("Sales: ₹730");
    expect(result.digest).toContain("flat vs last week");
    expect(result.digest).toContain("Top items: biscuit (₹300)");
    expect(result.keyNumbers.sales).toBe(730);
    expect(result.keyNumbers.topItem).toBe("biscuit");
  });

  it("produces the no-data digest with zero key numbers for an empty week", () => {
    const result = buildWeeklyInsight(baseInput({ thisWeek: week([0, 0, 0, 0, 0, 0, 0]) }));
    expect(result.digest).toContain("No entries last week.");
    expect(result.keyNumbers).toMatchObject({ sales: 0, salesDeltaPct: null, topItem: null });
  });

  it("reports up and down deltas vs last week", () => {
    const down = buildWeeklyInsight(
      baseInput({ prevWeek: week([100, 100, 100, 100, 100, 100, 100]) }), // prev 700, this 730
    );
    expect(down.digest).toContain("up 4% vs last week");
    expect(down.keyNumbers.salesDeltaPct).toBe(4);

    const up = buildWeeklyInsight(
      baseInput({ prevWeek: week([150, 150, 150, 150, 150, 150, 150]) }), // prev 1050, this 730
    );
    expect(up.digest).toContain("down 30% vs last week");
  });

  it("falls back to the stored insight baseline when last week has no entries", () => {
    const pastInsight = {
      id: "i1",
      shopId: "shop-1",
      weekStart: "2026-11-23",
      digest: "older",
      keyNumbers: { sales: 1000, topItem: "tea" },
      createdAt: new Date(),
    } satisfies StoredInsight;

    const result = buildWeeklyInsight(
      baseInput({
        prevWeek: week([0, 0, 0, 0, 0, 0, 0]),
        pastInsight,
        thisWeek: week([100, 100, 100, 100, 100, 100, 100], [{ item: "biscuit", revenue: 300, quantity: 5 }]),
      }),
    );
    expect(result.digest).toContain("down 30% vs last week");
    expect(result.digest).toContain("Top item changed from tea to biscuit");
  });

  it("omits the top item change line when the item is unchanged", () => {
    const result = buildWeeklyInsight(
      baseInput({
        thisWeek: week([100], [{ item: "tea", revenue: 100, quantity: 5 }]),
        prevWeek: week([100], [{ item: "Tea", revenue: 100, quantity: 5 }]),
      }),
    );
    expect(result.digest).not.toContain("changed from");
    expect(result.digest).toContain("Top items: tea");
  });

  it("lists only udhaar older than 7 days, capped and sorted by the credit book", () => {
    const result = buildWeeklyInsight(
      baseInput({
        creditBook: [
          creditRow("Fresh", 100, 3),
          creditRow("Old One", 400, 12),
          creditRow("Older Two", 250, 30),
          creditRow("Older Three", 150, 9),
          creditRow("Older Four", 90, 8),
          creditRow("Older Five", 50, 20),
        ],
      }),
    );
    expect(result.digest).toContain("Udhaar over 7 days");
    expect(result.digest).toContain("Old One ₹400 (12d)");
    expect(result.digest).not.toContain("Fresh");
    expect(result.digest).not.toContain("Older Five");
  });

  it("skips the aging line when nothing is over 7 days", () => {
    const result = buildWeeklyInsight(baseInput({ creditBook: [creditRow("Fresh", 100, 3)] }));
    expect(result.digest).not.toContain("Udhaar over 7 days");
  });
});

describe("detectPriceChanges", () => {
  function price(item: string, weekStart: string, avgPrice: number): ItemPriceWeek {
    return { item, weekStart, avgPrice };
  }

  it("flags items above both thresholds, comparing latest vs previous week", () => {
    const changes = detectPriceChanges([
      price("rice", "2026-11-23", 52),
      price("rice", WEEK_START, 58), // +11.5% → flagged
      price("tea", "2026-11-23", 10),
      price("tea", WEEK_START, 10.5), // +5% → skipped
      price("oil", "2026-11-23", 100),
      price("oil", WEEK_START, 100.4), // +0.4% → skipped
    ]);
    expect(changes).toHaveLength(1);
    expect(changes[0]).toMatchObject({ item: "rice", from: 52, to: 58, pct: 12 });
  });

  it("ignores items with a single week of data and caps at three", () => {
    const changes = detectPriceChanges([
      price("lonely", WEEK_START, 50),
      price("a", "2026-11-16", 10),
      price("a", "2026-11-23", 15),
      price("a", WEEK_START, 22), // vs 15 → +47%
      price("b", "2026-11-16", 10),
      price("b", "2026-11-23", 15),
      price("b", WEEK_START, 20), // vs 15 → +33%
    ]);
    expect(changes).toHaveLength(2);
  });

  it("reports negative changes with the raw pct", () => {
    const changes = detectPriceChanges([
      price("sugar", "2026-11-23", 50),
      price("sugar", WEEK_START, 40),
    ]);
    expect(changes[0].pct).toBe(-20);
  });
});

describe("findUnusualDay", () => {
  it("picks the day farthest from the weekly mean", () => {
    const unusual = findUnusualDay(series([100, 100, 100, 100, 100, 100, 900]));
    expect(unusual?.date).toBe("2026-12-06");
    expect(unusual?.sales).toBe(900);
  });

  it("returns null for flat weeks and all-zero weeks", () => {
    expect(findUnusualDay(series([100, 100, 100, 100, 100, 100, 100]))).toBeNull();
    expect(findUnusualDay(series([0, 0, 0, 0, 0, 0, 0]))).toBeNull();
    expect(findUnusualDay([])).toBeNull();
  });

  it("requires a meaningful deviation", () => {
    const unusual = findUnusualDay(series([100, 105, 95, 100, 102, 98, 110]));
    expect(unusual).toBeNull();
  });
});

describe("localization", () => {
  it("renders the digest with Hindi labels", () => {
    const result = buildWeeklyInsight(
      baseInput({
        language: "hi",
        prevWeek: week([150, 150, 150, 150, 150, 150, 150]), // prev 1050, this 730
      }),
    );
    expect(result.digest).toContain("साप्ताहिक विश्लेषण");
    expect(result.digest).toContain("पिछले हफ्ते से 30% कम");
  });

  it("renders the digest with Kannada labels", () => {
    const result = buildWeeklyInsight(baseInput({ language: "kn" }));
    expect(result.digest).toContain("ಸಾಪ್ತಾಹಿಕ ವಿಶ್ಲೇಷಣೆ");
  });
});
