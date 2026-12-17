import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Locale } from "@/i18n/config";
import { datesBetween, isWorkingDay, type HolidayKind, type WorkdayCalendar } from "@/lib/workdays";

export type LeaveTypeNames = {
  leave_type_name_en: string;
  leave_type_name_id: string;
  leave_type_name_it: string;
};

export type LeaveSpan = LeaveTypeNames & {
  id: string;
  driver_id: string;
  driver_name: string;
  start_date: string;
  end_date: string;
};

export type LeaveDay = {
  key: string;
  leave_id: string;
  driver_id: string;
  driver_name: string;
  work_date: string;
  type_name: string;
  holiday_kind: HolidayKind | null;
};

export async function fetchActiveLeaves(
  supabase: SupabaseClient,
  range: { from: string; to: string },
): Promise<LeaveSpan[]> {
  const { data, error } = await supabase
    .from("leave_log")
    .select("id, driver_id, driver_name, leave_type_name_en, leave_type_name_id, leave_type_name_it, start_date, end_date")
    .eq("status", "active")
    .lte("start_date", range.to)
    .gte("end_date", range.from)
    .returns<LeaveSpan[]>();
  if (error) {
    throw new Error(`leave_log failed: ${error.message}`);
  }
  return data;
}

export function leaveTypeName(row: LeaveTypeNames, locale: Locale): string {
  const names: Record<Locale, string> = {
    en: row.leave_type_name_en,
    id: row.leave_type_name_id,
    it: row.leave_type_name_it,
  };
  return names[locale] || row.leave_type_name_en;
}

export function expandLeaveDays({
  leaves,
  range,
  calendar,
  locale,
  attended,
}: {
  leaves: LeaveSpan[];
  range: { from: string; to: string };
  calendar: WorkdayCalendar;
  locale: Locale;
  attended: (driverId: string, date: string) => boolean;
}): LeaveDay[] {
  const days: LeaveDay[] = [];
  for (const leave of leaves) {
    const from = leave.start_date > range.from ? leave.start_date : range.from;
    const to = leave.end_date < range.to ? leave.end_date : range.to;
    for (const date of datesBetween(from, to)) {
      if (!isWorkingDay(date, calendar) || attended(leave.driver_id, date)) {
        continue;
      }
      days.push({
        key: `${leave.id}:${date}`,
        leave_id: leave.id,
        driver_id: leave.driver_id,
        driver_name: leave.driver_name,
        work_date: date,
        type_name: leaveTypeName(leave, locale),
        holiday_kind: calendar.holidays.get(date) ?? null,
      });
    }
  }
  return days;
}

export function isOnLeave(leaves: LeaveSpan[], driverId: string, date: string): boolean {
  return leaves.some((leave) => leave.driver_id === driverId && leave.start_date <= date && leave.end_date >= date);
}
