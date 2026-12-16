import type { NextRequest } from "next/server";
import { fetchAttendanceDays } from "@/lib/attendance";
import { buildAttendanceReport } from "@/lib/report";
import { reportContext, reportDrivers, xlsxResponse } from "@/lib/report-request";

export async function GET(request: NextRequest, ctx: RouteContext<"/[lang]/attendance/summary/export">) {
  const context = await reportContext(request, (await ctx.params).lang, "attendance_summary");
  if (context instanceof Response) {
    return context;
  }
  const { supabase, month } = context;
  const days = await fetchAttendanceDays(supabase, { from: month.from, to: month.to });

  const workbook = await buildAttendanceReport({
    ...context,
    drivers: reportDrivers(context.activeDrivers, days),
    days,
  });
  return xlsxResponse(workbook, `chauffy-attendance-${month.value}.xlsx`);
}
