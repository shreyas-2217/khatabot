import { expect, it } from "vitest";
import { buildDaySummary } from "@/lib/summary/build";

it("builds the English evening summary", () => {
  const text = buildDaySummary({
    shopName: "Sharma Kirana",
    dateKey: "2026-11-05",
    language: "en",
    stats: {
      sales: 1000,
      expenses: 400,
      profit: 600,
      entryCount: 4,
      creditGiven: 300,
      creditReceived: 0,
      outstanding: 1200,
    },
    topItems: [
      { item: "biscuit", revenue: 500, quantity: 10 },
      { item: "rice", revenue: 500, quantity: 2 },
    ],
  });
  expect(text).toContain("Sharma Kirana");
  expect(text).toContain("Sales: ₹1,000");
  expect(text).toContain("Profit: ₹600");
  expect(text).toContain("biscuit (₹500)");
  expect(text).toContain("Outstanding credit: ₹1,200");
});

it("has a calm zero-day summary", () => {
  const text = buildDaySummary({
    shopName: null,
    dateKey: "2026-11-05",
    language: "en",
    stats: {
      sales: 0,
      expenses: 0,
      profit: 0,
      entryCount: 0,
      creditGiven: 0,
      creditReceived: 0,
      outstanding: 0,
    },
    topItems: [],
  });
  expect(text).toContain("No entries today");
});

it("localizes the summary labels", () => {
  const text = buildDaySummary({
    shopName: "Sharma Kirana",
    dateKey: "2026-11-05",
    language: "hi",
    stats: {
      sales: 100,
      expenses: 40,
      profit: 60,
      entryCount: 2,
      creditGiven: 0,
      creditReceived: 0,
      outstanding: 0,
    },
    topItems: [{ item: "biscuit", revenue: 100, quantity: 5 }],
  });
  expect(text).toContain("बिक्री");
  expect(text).toContain("मुनाफ़ा");
});

it("localizes Kannada labels", () => {
  const text = buildDaySummary({
    shopName: "Sharma Kirana",
    dateKey: "2026-11-05",
    language: "kn",
    stats: {
      sales: 100,
      expenses: 40,
      profit: 60,
      entryCount: 2,
      creditGiven: 0,
      creditReceived: 0,
      outstanding: 0,
    },
    topItems: [{ item: "biscuit", revenue: 100, quantity: 5 }],
  });
  expect(text).toContain("ಮಾರಾಟ");
  expect(text).toContain("ಲಾಭ");
});

it("escapes shop and item names for Telegram HTML", () => {
  const text = buildDaySummary({
    shopName: "Ramesh & Sons <Kirana>",
    dateKey: "2026-11-05",
    language: "en",
    stats: {
      sales: 100,
      expenses: 0,
      profit: 100,
      entryCount: 1,
      creditGiven: 0,
      creditReceived: 0,
      outstanding: 0,
    },
    topItems: [{ item: "tea <special>", revenue: 100, quantity: 1 }],
  });
  expect(text).toContain("Ramesh &amp; Sons &lt;Kirana&gt;");
  expect(text).toContain("tea &lt;special&gt;");
});
