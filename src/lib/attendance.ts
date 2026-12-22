import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries/en";
import { formatDate, formatTime, isoWeekday } from "@/lib/format";
import { currentDateValue } from "@/lib/month";
import { datesBetween, isWorkingDay, type WorkdayCalendar } from "@/lib/workdays";

export type AttendanceDay = {
  attendance_id: string;
  driver_id: string;
  driver_name: string;
  work_date: string;
  is_weekend: boolean;
  holiday_name: string | null;
  holiday_kind: "national" | "collective" | null;
  is_full_overtime: boolean;
  clock_in_at: string;
  clock_out_at: string | null;
  count_start_at: string;
  state: "open" | "closed" | "incomplete";
  is_offline: boolean;
  work_start: string;
  work_end: string;
  attendance_seconds: number | null;
  lunch_seconds: number;
  worked_seconds: number | null;
  standard_seconds: number;
  normal_seconds: number | null;
  overtime_seconds: number | null;
};

export type AttendanceTotal = {
  driver_id: string;
  driver_name: string;
  days_present: number;
  incomplete_days: number;
  worked_seconds: number;
  overtime_seconds: number;
};

const secondFields = [
  "attendance_seconds",
  "lunch_seconds",
  "worked_seconds",
  "standard_seconds",
  "normal_seconds",
  "overtime_seconds",
] as const;

export async function fetchAttendanceDays(
  supabase: SupabaseClient,
  range: { from: string; to: string },
): Promise<AttendanceDay[]> {
  const { data, error } = await supabase.rpc("attendance_summary", { p_from: range.from, p_to: range.to });
  if (error) {
    throw new Error(`attendance_summary failed: ${error.message}`);
  }
  return ((data ?? []) as AttendanceDay[]).map((row) => {
    const next = { ...row };
    for (const field of secondFields) {
      const value = row[field];
      (next as Record<string, unknown>)[field] = value === null || value === undefined ? null : Number(value);
    }
    return next;
  });
}

export function newestFirst(days: AttendanceDay[]): AttendanceDay[] {
  return [...days].sort(
    (a, b) =>
      b.work_date.localeCompare(a.work_date) ||
      a.driver_name.localeCompare(b.driver_name) ||
      b.clock_in_at.localeCompare(a.clock_in_at),
  );
}

export function attendanceTotals(days: AttendanceDay[]): AttendanceTotal[] {
  const totals = new Map<string, AttendanceTotal>();
  for (const day of days) {
    const total = totals.get(day.driver_id) ?? {
      driver_id: day.driver_id,
      driver_name: day.driver_name,
      days_present: 0,
      incomplete_days: 0,
      worked_seconds: 0,
      overtime_seconds: 0,
    };
    total.days_present += 1;
    total.incomplete_days += day.state === "incomplete" ? 1 : 0;
    total.worked_seconds += day.worked_seconds ?? 0;
    total.overtime_seconds += day.overtime_seconds ?? 0;
    totals.set(day.driver_id, total);
  }
  return [...totals.values()].sort((a, b) => a.driver_name.localeCompare(b.driver_name));
}

export function elapsedSeconds(day: AttendanceDay, now: Date): number {
  if (day.attendance_seconds !== null) {
    return day.attendance_seconds;
  }
  if (day.state !== "open") {
    return 0;
  }
  return Math.max(0, Math.floor((now.getTime() - new Date(day.count_start_at).getTime()) / 1000));
}

export function lateSeconds(day: AttendanceDay): number | null {
  if (day.standard_seconds <= 0) {
    return null;
  }
  const scheduled = Date.parse(`${day.work_date}T${day.work_start.slice(0, 8)}+07:00`);
  return Math.max(0, Math.floor((new Date(day.clock_in_at).getTime() - scheduled) / 60_000) * 60);
}

export function shortSeconds(day: AttendanceDay): number | null {
  if (day.standard_seconds <= 0 || day.state !== "closed" || day.worked_seconds === null) {
    return null;
  }
  return Math.max(0, day.standard_seconds - day.worked_seconds);
}

export function runningWorkedSeconds(day: AttendanceDay, now: Date): number {
  if (day.worked_seconds !== null) {
    return day.worked_seconds;
  }
  const elapsed = elapsedSeconds(day, now);
  return elapsed - Math.min(elapsed, day.lunch_seconds);
}

export function runningSplit(
  day: AttendanceDay,
  now: Date,
  deductsLunch: boolean,
): { normalSeconds: number; overtimeSeconds: number } {
  if (day.state !== "open" || day.attendance_seconds !== null) {
    return { normalSeconds: day.normal_seconds ?? 0, overtimeSeconds: day.overtime_seconds ?? 0 };
  }
  const elapsed = elapsedSeconds(day, now);
  const worked = elapsed - Math.min(elapsed, day.lunch_seconds);
  const base = deductsLunch ? worked : elapsed;
  const overtime = day.is_full_overtime ? base : Math.max(base - day.standard_seconds, 0);
  return { normalSeconds: Math.max(worked - overtime, 0), overtimeSeconds: overtime };
}

export type DayType = "working" | "weekend" | "collective" | "national";

export function dayType(day: Pick<AttendanceDay, "holiday_kind" | "is_weekend">): DayType {
  if (day.holiday_kind === "national") {
    return "national";
  }
  if (day.holiday_kind === "collective") {
    return "collective";
  }
  return day.is_weekend ? "weekend" : "working";
}

export type DayBucket = "regular" | "saturday" | "sundayHoliday";

export const dayBuckets: DayBucket[] = ["regular", "saturday", "sundayHoliday"];

export function dayBucket(day: Pick<AttendanceDay, "holiday_kind" | "is_weekend" | "work_date">): DayBucket {
  const type = dayType(day);
  if (type === "national") {
    return "sundayHoliday";
  }
  if (type === "weekend") {
    return isoWeekday(day.work_date) === 6 ? "saturday" : "sundayHoliday";
  }
  return "regular";
}

export type BucketTotals = Record<
  DayBucket,
  { days: number; normalSeconds: number; overtimeSeconds: number; lateSeconds: number; shortSeconds: number }
>;

export function bucketTotals(
  days: AttendanceDay[],
  now: Date,
  deductsLunch: (date: string) => boolean,
): BucketTotals {
  const totals = Object.fromEntries(
    dayBuckets.map((bucket) => [bucket, { days: 0, normalSeconds: 0, overtimeSeconds: 0, lateSeconds: 0, shortSeconds: 0 }]),
  ) as BucketTotals;
  for (const day of days) {
    const total = totals[dayBucket(day)];
    const split = runningSplit(day, now, deductsLunch(day.work_date));
    total.days += 1;
    total.normalSeconds += split.normalSeconds;
    total.overtimeSeconds += split.overtimeSeconds;
    total.lateSeconds += lateSeconds(day) ?? 0;
    total.shortSeconds += shortSeconds(day) ?? 0;
  }
  return totals;
}

export type RestDay = { driver_id: string; driver_name: string; rest_date: string; rested_at: string };

export type StandByDay = {
  key: string;
  driver_id: string;
  driver_name: string;
  work_date: string;
  marked_at: string | null;
};

export async function fetchRestDays(
  supabase: SupabaseClient,
  range: { from: string; to: string },
): Promise<RestDay[]> {
  const { data, error } = await supabase
    .from("rest_days")
    .select("driver_id, rest_date, rested_at, driver:profiles!rest_days_driver_id_fkey(full_name)")
    .eq("status", "active")
    .gte("rest_date", range.from)
    .lte("rest_date", range.to)
    .returns<{ driver_id: string; rest_date: string; rested_at: string; driver: { full_name: string } | null }[]>();
  if (error) {
    throw new Error(`rest_days failed: ${error.message}`);
  }
  return data.map((row) => ({
    driver_id: row.driver_id,
    driver_name: row.driver?.full_name ?? "",
    rest_date: row.rest_date,
    rested_at: row.rested_at,
  }));
}

type StandByInput = {
  driverIds: string[];
  days: AttendanceDay[];
  from: string;
  to: string;
  calendar: WorkdayCalendar;
  onLeave: (driverId: string, date: string) => boolean;
  startsBefore?: (driverId: string) => boolean;
  rested?: RestDay[];
  restedTo?: string;
};

function standByDays({
  driverIds,
  days,
  from,
  to,
  calendar,
  onLeave,
  startsBefore,
  rested = [],
  restedTo,
}: StandByInput): StandByDay[] {
  const restedUntil = restedTo ?? to;
  const result: StandByDay[] = [];
  for (const driverId of driverIds) {
    const own = days.filter((day) => day.driver_id === driverId);
    const present = new Set(own.map((day) => day.work_date));
    const marks = rested.filter(
      (rest) =>
        rest.driver_id === driverId &&
        rest.rest_date >= from &&
        rest.rest_date <= restedUntil &&
        !present.has(rest.rest_date) &&
        !onLeave(driverId, rest.rest_date),
    );
    const driverName = own[0]?.driver_name ?? marks[0]?.driver_name ?? "";
    const dates = new Map<string, string | null>(marks.map((rest) => [rest.rest_date, rest.rested_at]));
    if (own.length > 0) {
      const first = own.reduce((min, day) => (day.work_date < min ? day.work_date : min), own[0].work_date);
      const start = startsBefore?.(driverId) || first < from ? from : first;
      for (const date of datesBetween(start, to)) {
        if (!dates.has(date) && isWorkingDay(date, calendar) && !present.has(date) && !onLeave(driverId, date)) {
          dates.set(date, null);
        }
      }
    }
    for (const [date, markedAt] of dates) {
      result.push({
        key: `${driverId}:${date}`,
        driver_id: driverId,
        driver_name: driverName,
        work_date: date,
        marked_at: markedAt,
      });
    }
  }
  return result;
}

export async function fetchStandBy(
  supabase: SupabaseClient,
  {
    range,
    today,
    days,
    calendar,
    onLeave,
  }: {
    range: { from: string; to: string };
    today: string;
    days: AttendanceDay[];
    calendar: WorkdayCalendar;
    onLeave: (driverId: string, date: string) => boolean;
  },
): Promise<StandByDay[]> {
  const rested = await fetchRestDays(supabase, range);
  const withAttendance = [...new Set(days.map((day) => day.driver_id))];
  const earlier = await Promise.all(
    withAttendance.map(async (driverId) => {
      const { data, error } = await supabase
        .from("attendance_log")
        .select("driver_id")
        .eq("driver_id", driverId)
        .lt("work_date", range.from)
        .limit(1);
      if (error) {
        throw new Error(`attendance_log failed: ${error.message}`);
      }
      return data.length > 0 ? driverId : null;
    }),
  );
  const startedBefore = new Set(earlier.filter((id): id is string => id !== null));
  const yesterday = new Date(Date.parse(`${today}T00:00:00Z`) - 86_400_000).toISOString().slice(0, 10);
  return standByDays({
    driverIds: [...new Set([...withAttendance, ...rested.map((rest) => rest.driver_id)])],
    days,
    from: range.from,
    to: yesterday < range.to ? yesterday : range.to,
    calendar,
    onLeave,
    startsBefore: (driverId) => startedBefore.has(driverId),
    rested,
    restedTo: today < range.to ? today : range.to,
  });
}

export function standByNote(day: StandByDay, t: Dictionary, locale: Locale): string {
  if (!day.marked_at) {
    return t.attendance.standByAuto;
  }
  return t.attendance.standByMarkedAt
    .replace("{time}", formatTime(day.marked_at, locale) ?? "")
    .replace("{date}", formatDate(currentDateValue(new Date(day.marked_at)), locale));
}
