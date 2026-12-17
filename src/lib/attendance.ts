import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";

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

export function runningWorkedSeconds(day: AttendanceDay, now: Date): number {
  if (day.worked_seconds !== null) {
    return day.worked_seconds;
  }
  const elapsed = elapsedSeconds(day, now);
  return elapsed - Math.min(elapsed, day.lunch_seconds);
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
