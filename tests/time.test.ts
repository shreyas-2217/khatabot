import { expect, it } from "vitest";
import { istDateKey, istDayOfWeek, lastCompletedIstWeekStart, startOfIstDay } from "@/lib/time";

it("uses the IST day boundary", () => {
  expect(istDateKey(new Date("2026-11-05T18:29:00Z"))).toBe("2026-11-05");
  expect(istDateKey(new Date("2026-11-05T18:30:00Z"))).toBe("2026-11-06");
  expect(startOfIstDay(new Date("2026-11-05T18:30:00Z")).toISOString()).toBe(
    "2026-11-05T18:30:00.000Z",
  );
});

it("maps IST weekdays with Monday as zero", () => {
  // 2026-12-07 is a Monday, 2026-12-13 is a Sunday.
  expect(istDayOfWeek(new Date("2026-12-07T10:00:00+05:30"))).toBe(0);
  expect(istDayOfWeek(new Date("2026-12-09T10:00:00+05:30"))).toBe(2);
  expect(istDayOfWeek(new Date("2026-12-13T10:00:00+05:30"))).toBe(6);
});

it("picks the last fully finished week on any day", () => {
  expect(lastCompletedIstWeekStart(new Date("2026-12-07T09:00:00+05:30"))).toBe("2026-11-30");
  expect(lastCompletedIstWeekStart(new Date("2026-12-09T10:00:00+05:30"))).toBe("2026-11-30");
  expect(lastCompletedIstWeekStart(new Date("2026-12-13T23:00:00+05:30"))).toBe("2026-11-30");
});
