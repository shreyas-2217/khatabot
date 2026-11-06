import { addDaysToKey, istDateKey } from "@/lib/time";

export interface DashboardRange {
  from: string;
  to: string;
  label: string;
}

export function parseRange(value: string | null, now: Date): DashboardRange {
  const to = istDateKey(now);
  if (value === "today") {
    return { from: to, to, label: "Today" };
  }
  if (value === "30d") {
    return { from: addDaysToKey(to, -29), to, label: "Last 30 days" };
  }
  return { from: addDaysToKey(to, -6), to, label: "Last 7 days" };
}
