import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";

export type AttendanceRow = {
  id: string;
  driver_id: string;
  driver_name: string;
  work_date: string;
  clock_in_at: string;
  clock_in_is_offline: boolean;
  clock_out_at: string | null;
  clock_out_is_offline: boolean | null;
  state: "open" | "closed" | "incomplete";
  duration_seconds: number | null;
  is_today: boolean;
};

const columns =
  "id, driver_id, driver_name, work_date, clock_in_at, clock_in_is_offline, clock_out_at, clock_out_is_offline, state, duration_seconds, is_today";

export async function fetchAttendance(
  supabase: SupabaseClient,
  options: { from?: string; to?: string; limit?: number },
): Promise<AttendanceRow[]> {
  let query = supabase
    .from("attendance_log")
    .select(columns)
    .order("work_date", { ascending: false })
    .order("clock_in_at", { ascending: false });
  if (options.from) {
    query = query.gte("work_date", options.from);
  }
  if (options.to) {
    query = query.lte("work_date", options.to);
  }
  if (options.limit) {
    query = query.limit(options.limit);
  }
  const { data, error } = await query.returns<AttendanceRow[]>();
  if (error) {
    throw new Error(`attendance_log failed: ${error.message}`);
  }
  return data;
}

export type AttendanceDay = {
  attendance_id: string;
  driver_id: string;
  driver_name: string;
  work_date: string;
  is_weekend: boolean;
  clock_in_at: string;
  clock_out_at: string | null;
  state: "open" | "closed" | "incomplete";
  is_offline: boolean;
  work_start: string;
  work_end: string;
  worked_seconds: number | null;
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

export async function fetchAttendanceDays(
  supabase: SupabaseClient,
  range: { from: string; to: string },
): Promise<AttendanceDay[]> {
  const { data, error } = await supabase.rpc("attendance_summary", { p_from: range.from, p_to: range.to });
  if (error) {
    throw new Error(`attendance_summary failed: ${error.message}`);
  }
  const toNumber = (value: unknown) => (value === null || value === undefined ? null : Number(value));
  return ((data ?? []) as AttendanceDay[]).map((row) => ({
    ...row,
    worked_seconds: toNumber(row.worked_seconds),
    normal_seconds: toNumber(row.normal_seconds),
    overtime_seconds: toNumber(row.overtime_seconds),
  }));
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

const jakartaOffset = "+07:00";

export function countedSeconds(day: AttendanceDay, now: Date): number {
  if (day.worked_seconds !== null) {
    return day.worked_seconds;
  }
  if (day.state !== "open") {
    return 0;
  }
  return Math.max(0, Math.floor((now.getTime() - countStart(day).getTime()) / 1000));
}

export function countStart(day: AttendanceDay): Date {
  const workStart = new Date(`${day.work_date}T${day.work_start.slice(0, 8)}${jakartaOffset}`).getTime();
  return new Date(Math.max(new Date(day.clock_in_at).getTime(), workStart));
}
