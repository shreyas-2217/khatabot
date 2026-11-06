import { expect, it } from "vitest";
import { parseRange } from "@/lib/dashboard/range";

const now = new Date("2026-11-05T12:00:00Z");

it("defaults to the last 7 IST days", () => {
  expect(parseRange(null, now)).toMatchObject({ from: "2026-10-30", to: "2026-11-05" });
  expect(parseRange("today", now)).toMatchObject({ from: "2026-11-05", to: "2026-11-05" });
  expect(parseRange("30d", now)).toMatchObject({ from: "2026-10-07", to: "2026-11-05" });
});
