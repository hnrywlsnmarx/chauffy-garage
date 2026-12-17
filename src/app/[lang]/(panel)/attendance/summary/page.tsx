import type { Metadata } from "next";
import { io } from "next/cache";
import { AttendanceTable } from "@/components/attendance-table";
import { MonthFilter } from "@/components/month-filter";
import { EmptyState, PageHeader } from "@/components/page-header";
import { localePath } from "@/i18n/config";
import { currentLocale, getDictionary } from "@/i18n/dictionary";
import {
  attendanceTotals,
  bucketTotals,
  dayBuckets,
  fetchAttendanceDays,
  newestFirst,
  restingDays,
  type DayBucket,
} from "@/lib/attendance";
import { formatDecimalHours, formatDuration, formatMonth } from "@/lib/format";
import { expandLeaveDays, fetchActiveLeaves, isOnLeave } from "@/lib/leave";
import { requireMenu } from "@/lib/menu-access";
import { fetchPolicyBook, workdayCalendar } from "@/lib/policy";
import { currentDateValue, resolveMonth } from "@/lib/month";
import { createClient } from "@/lib/supabase/server";

const bucketDot: Record<DayBucket, string> = {
  regular: "bg-slate-400",
  saturday: "bg-sky-500",
  sundayHoliday: "bg-red-500",
};

export async function generateMetadata(): Promise<Metadata> {
  return { title: getDictionary(await currentLocale()).attendanceSummary.title };
}

export default async function AttendanceSummaryPage({ searchParams }: PageProps<"/[lang]/attendance/summary">) {
  await requireMenu("attendance_summary");
  const locale = await currentLocale();
  const t = getDictionary(locale);
  const s = t.attendanceSummary;
  await io();
  const now = new Date();
  const month = resolveMonth((await searchParams).month, now);
  const yesterday = new Date(Date.parse(`${currentDateValue(now)}T00:00:00Z`) - 86_400_000).toISOString().slice(0, 10);
  const supabase = await createClient();
  const [days, leaves, policies, holidays] = await Promise.all([
    fetchAttendanceDays(supabase, { from: month.from, to: month.to }),
    fetchActiveLeaves(supabase, month),
    fetchPolicyBook(supabase),
    supabase
      .from("public_holidays")
      .select("holiday_date, kind")
      .gte("holiday_date", month.from)
      .lte("holiday_date", month.to)
      .returns<{ holiday_date: string; kind: "national" | "collective" }[]>(),
  ]);
  if (holidays.error) {
    throw new Error(`public_holidays failed: ${holidays.error.message}`);
  }
  const attended = new Set(days.map((day) => `${day.driver_id}:${day.work_date}`));
  const calendar = workdayCalendar(policies, holidays.data);
  const leaveDays = expandLeaveDays({
    leaves,
    range: month,
    calendar,
    locale,
    attended: (driverId, date) => attended.has(`${driverId}:${date}`),
  });
  const totals = attendanceTotals(days);
  const leaveCount = (driverId: string) => leaveDays.filter((day) => day.driver_id === driverId).length;
  const earlier = await Promise.all(
    totals.map(async (total) => {
      const { data, error } = await supabase
        .from("attendance_log")
        .select("driver_id")
        .eq("driver_id", total.driver_id)
        .lt("work_date", month.from)
        .limit(1);
      if (error) {
        throw new Error(`attendance_log failed: ${error.message}`);
      }
      return data.length > 0 ? total.driver_id : null;
    }),
  );
  const startedBefore = new Set(earlier.filter((id): id is string => id !== null));
  const restingTo = yesterday < month.to ? yesterday : month.to;
  const breakdown = (driverId: string) => {
    const own = days.filter((day) => day.driver_id === driverId);
    return {
      buckets: bucketTotals(own, now),
      resting: restingDays({
        driverIds: [driverId],
        days: own,
        from: month.from,
        to: restingTo,
        calendar,
        onLeave: (id, date) => isOnLeave(leaves, id, date),
        startsBefore: (id) => startedBefore.has(id),
      }),
    };
  };
  const g = t.dashboard.cards;
  const exportHref = `${localePath(locale, "/attendance/summary/export")}?month=${month.value}`;

  return (
    <>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <PageHeader title={s.title} description={s.description} />
        <div className="flex items-end gap-2">
          <MonthFilter value={month.value} label={t.common.month} submit={t.common.show} />
          {days.length + leaveDays.length > 0 && (
            <a
              href={exportHref}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-100"
            >
              {s.exportExcel}
            </a>
          )}
        </div>
      </div>

      {days.length + leaveDays.length === 0 ? (
        <EmptyState>{s.none}</EmptyState>
      ) : (
        <div className="space-y-6">
          <section>
            <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-slate-500">
              {s.totals} · {formatMonth(month.value, locale)}
            </h2>
            <div className="grid gap-4 xl:grid-cols-2">
              {totals.map((total) => {
                const { buckets, resting } = breakdown(total.driver_id);
                const rows: [string, (bucket: DayBucket) => string | null][] = [
                  [g.groups.attendance, (bucket) => String(buckets[bucket].days)],
                  [g.groups.hours, (bucket) => formatDuration(buckets[bucket].normalSeconds)],
                  [g.groups.overtime, (bucket) => formatDuration(buckets[bucket].overtimeSeconds)],
                ];
                return (
                  <div key={total.driver_id} className="rounded-2xl border border-slate-200 bg-white p-5">
                    <p className="text-sm font-semibold text-slate-900">{total.driver_name}</p>
                    <div className="mt-3 overflow-x-auto">
                      <table className="min-w-full text-sm tabular-nums">
                        <thead>
                          <tr className="text-xs uppercase tracking-wide text-slate-500">
                            <th className="py-1.5 pr-3 text-left font-medium" />
                            {dayBuckets.map((bucket) => (
                              <th key={bucket} className="py-1.5 pl-3 text-right font-medium">
                                <span className="inline-flex items-center gap-1.5">
                                  <span aria-hidden="true" className={`size-2 shrink-0 rounded-full ${bucketDot[bucket]}`} />
                                  {g.buckets[bucket]}
                                </span>
                              </th>
                            ))}
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {rows.map(([label, value]) => (
                            <tr key={label}>
                              <th className="py-2 pr-3 text-left font-normal text-slate-500">{label}</th>
                              {dayBuckets.map((bucket) => (
                                <td key={bucket} className="py-2 pl-3 text-right font-medium text-slate-900">
                                  {value(bucket)}
                                </td>
                              ))}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                    <p className="mt-2 text-xs text-slate-500">{s.hoursHint}</p>
                    {/* <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-2 border-t border-slate-100 pt-4 text-sm tabular-nums">
                      <dt className="text-slate-500">{s.daysPresent}</dt>
                      <dd className="text-right font-medium">{total.days_present}</dd>
                      <dt className="text-slate-500">{s.worked}</dt>
                      <dd className="text-right font-medium">{formatDuration(total.worked_seconds)}</dd> */}
                      {/* <dt className="text-slate-500">{s.workedDecimal}</dt> */}
                      {/* <dd className="text-right">{formatDecimalHours(total.worked_seconds, locale)}</dd> */}
                      {/* <dt className="text-slate-500">{s.overtime}</dt>
                      <dd className="text-right">{formatDuration(total.overtime_seconds)}</dd>
                      <dt className="text-slate-500">{s.leaveDays}</dt>
                      <dd className="text-right">{leaveCount(total.driver_id)}</dd>
                      <dt className="text-slate-500">{s.restingDays}</dt>
                      <dd className="text-right">{resting}</dd>
                      <dt className="text-slate-500">{s.incompleteDays}</dt>
                      <dd className={`text-right ${total.incomplete_days > 0 ? "font-semibold text-red-700" : ""}`}>
                        {total.incomplete_days}
                      </dd>
                    </dl> */}
                  </div>
                );
              })}
            </div>
          </section>

          <AttendanceTable rows={newestFirst(days)} leaves={leaveDays} locale={locale} t={t} />
        </div>
      )}
    </>
  );
}
