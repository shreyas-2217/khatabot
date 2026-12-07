const IST_OFFSET_MINUTES = 330;
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

const dateKeyFormatter = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Kolkata",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

export function istDateKey(date: Date): string {
  const parts = dateKeyFormatter.formatToParts(date);
  const year = parts.find((part) => part.type === "year")?.value ?? "1970";
  const month = parts.find((part) => part.type === "month")?.value ?? "01";
  const day = parts.find((part) => part.type === "day")?.value ?? "01";
  return `${year}-${month}-${day}`;
}

export function startOfIstDay(date: Date): Date {
  return new Date(`${istDateKey(date)}T00:00:00+05:30`);
}

export function addDays(date: Date, days: number): Date {
  const [year, month, day] = istDateKey(date).split("-").map(Number);
  const base = new Date(Date.UTC(year, month - 1, day));
  base.setUTCDate(base.getUTCDate() + days);
  return new Date(`${base.toISOString().slice(0, 10)}T00:00:00+05:30`);
}

export function addDaysToKey(key: string, days: number): string {
  const [year, month, day] = key.split("-").map(Number);
  const base = new Date(Date.UTC(year, month - 1, day));
  base.setUTCDate(base.getUTCDate() + days);
  return base.toISOString().slice(0, 10);
}

export function formatDateKey(key: string): string {
  const [year, month, day] = key.split("-").map(Number);
  return `${day} ${MONTHS[month - 1] ?? ""} ${year}`;
}

export function istDateTime(date: Date): string {
  const shifted = new Date(date.getTime() + IST_OFFSET_MINUTES * 60_000);
  const iso = shifted.toISOString();
  return `${iso.slice(0, 10)} ${iso.slice(11, 16)}`;
}

export function startOfIstMonth(date: Date): string {
  const key = istDateKey(date);
  const [year, month] = key.split("-");
  return `${year}-${month}-01`;
}

/** Day of week in IST, 0 = Monday through 6 = Sunday. */
export function istDayOfWeek(date: Date): number {
  const [year, month, day] = istDateKey(date).split("-").map(Number);
  const utcDay = new Date(Date.UTC(year, month - 1, day)).getUTCDay();
  return utcDay === 0 ? 6 : utcDay - 1;
}

/**
 * Monday of the last fully finished week (Mon–Sun) in IST. Always strictly
 * before the current week, so the returned week is complete on any day.
 */
export function lastCompletedIstWeekStart(date: Date): string {
  return addDaysToKey(istDateKey(date), -(istDayOfWeek(date) + 7));
}
