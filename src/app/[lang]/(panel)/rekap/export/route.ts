import type { NextRequest } from "next/server";
import { buildTripReport, type ReportTrip } from "@/lib/report";
import { reportContext, reportDrivers, xlsxResponse } from "@/lib/report-request";
import { fetchSummary } from "@/lib/summary";

export async function GET(request: NextRequest, ctx: RouteContext<"/[lang]/rekap/export">) {
  const context = await reportContext(request, (await ctx.params).lang, "rekap");
  if (context instanceof Response) {
    return context;
  }
  const { supabase, month } = context;

  const [summary, trips] = await Promise.all([
    fetchSummary(supabase, month),
    supabase
      .from("shift_overview")
      .select("driver_id, shift_date, start_at, end_at")
      .gte("shift_date", month.from)
      .lte("shift_date", month.to)
      .returns<ReportTrip[]>(),
  ]);
  if (trips.error) {
    throw new Error(`shift_overview failed: ${trips.error.message}`);
  }

  const workbook = await buildTripReport({
    ...context,
    drivers: reportDrivers(context.activeDrivers, summary),
    summary,
    trips: trips.data,
  });
  return xlsxResponse(workbook, `chauffy-trips-${month.value}`, context.generatedAt);
}
