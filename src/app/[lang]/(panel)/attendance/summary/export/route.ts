import type { NextRequest } from "next/server";
import { fetchAttendanceDays, fetchStandBy } from "@/lib/attendance";
import { expandLeaveDays, fetchActiveLeaves, isOnLeave } from "@/lib/leave";
import { currentDateValue } from "@/lib/month";
import { workdayCalendar } from "@/lib/policy";
import { buildAttendanceReport } from "@/lib/report";
import { reportContext, xlsxResponse } from "@/lib/report-request";

export async function GET(request: NextRequest, ctx: RouteContext<"/[lang]/attendance/summary/export">) {
  const context = await reportContext(request, (await ctx.params).lang, "attendance_summary");
  if (context instanceof Response) {
    return context;
  }
  const { supabase, month } = context;
  const [days, leaves] = await Promise.all([
    fetchAttendanceDays(supabase, { from: month.from, to: month.to }),
    fetchActiveLeaves(supabase, month),
  ]);
  const attended = new Set(days.map((day) => `${day.driver_id}:${day.work_date}`));
  const calendar = workdayCalendar(context.policies, context.holidays);
  const leaveDays = expandLeaveDays({
    leaves,
    range: month,
    calendar,
    locale: context.locale,
    attended: (driverId, date) => attended.has(`${driverId}:${date}`),
  });

  const standBy = await fetchStandBy(supabase, {
    range: month,
    today: currentDateValue(context.generatedAt),
    days,
    calendar,
    onLeave: (driverId, date) => isOnLeave(leaves, driverId, date),
  });

  const workbook = await buildAttendanceReport({ ...context, days, leaves: leaveDays, standBy });
  return xlsxResponse(workbook, `chauffy-attendance-${month.value}`, context.generatedAt);
}
