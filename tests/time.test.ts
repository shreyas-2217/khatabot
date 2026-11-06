import { expect, it } from "vitest";
import { istDateKey, startOfIstDay } from "@/lib/time";

it("uses the IST day boundary", () => {
  expect(istDateKey(new Date("2026-11-05T18:29:00Z"))).toBe("2026-11-05");
  expect(istDateKey(new Date("2026-11-05T18:30:00Z"))).toBe("2026-11-06");
  expect(startOfIstDay(new Date("2026-11-05T18:30:00Z")).toISOString()).toBe(
    "2026-11-05T18:30:00.000Z",
  );
});
