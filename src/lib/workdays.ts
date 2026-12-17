import { isoWeekday } from "@/lib/format";

export type HolidayKind = "national" | "collective";

export type WorkdayCalendar = {
  holidays: Map<string, HolidayKind>;
  weekendDays: (date: string) => number[];
};

export function isWorkingDay(date: string, calendar: WorkdayCalendar): boolean {
  const kind = calendar.holidays.get(date);
  if (kind === "national") {
    return false;
  }
  if (kind === "collective") {
    return true;
  }
  return !calendar.weekendDays(date).includes(isoWeekday(date));
}

export function nextDate(date: string): string {
  return new Date(Date.parse(`${date}T00:00:00Z`) + 86_400_000).toISOString().slice(0, 10);
}

export function datesBetween(from: string, to: string): string[] {
  const dates: string[] = [];
  for (let date = from; date <= to; date = nextDate(date)) {
    dates.push(date);
  }
  return dates;
}
