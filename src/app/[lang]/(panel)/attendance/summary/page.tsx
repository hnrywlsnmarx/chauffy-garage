import type { Metadata } from "next";
import { io } from "next/cache";
import { MonthFilter } from "@/components/month-filter";
import { EmptyState, PageHeader } from "@/components/page-header";
import { localePath } from "@/i18n/config";
import { currentLocale, getDictionary } from "@/i18n/dictionary";
import { attendanceTotals, fetchAttendanceDays } from "@/lib/attendance";
import { formatDay, formatDuration, formatMonth, formatTime } from "@/lib/format";
import { requireMenu } from "@/lib/menu-access";
import { resolveMonth } from "@/lib/month";
import { createClient } from "@/lib/supabase/server";

export async function generateMetadata(): Promise<Metadata> {
  return { title: getDictionary(await currentLocale()).attendanceSummary.title };
}

export default async function AttendanceSummaryPage({ searchParams }: PageProps<"/[lang]/attendance/summary">) {
  await requireMenu("attendance_summary");
  const locale = await currentLocale();
  const t = getDictionary(locale);
  const s = t.attendanceSummary;
  await io();
  const month = resolveMonth((await searchParams).month, new Date());
  const days = await fetchAttendanceDays(await createClient(), { from: month.from, to: month.to });
  const totals = attendanceTotals(days);
  const dash = t.common.empty;
  const exportHref = `${localePath(locale, "/attendance/summary/export")}?month=${month.value}`;

  return (
    <>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <PageHeader title={s.title} description={s.description} />
        <div className="flex items-end gap-2">
          <MonthFilter value={month.value} label={t.common.month} submit={t.common.show} />
          {days.length > 0 && (
            <a
              href={exportHref}
              className="rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm font-semibold text-stone-700 hover:bg-stone-100"
            >
              {s.exportExcel}
            </a>
          )}
        </div>
      </div>

      {days.length === 0 ? (
        <EmptyState>{s.none}</EmptyState>
      ) : (
        <div className="space-y-6">
          <section>
            <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-stone-500">
              {s.totals} · {formatMonth(month.value, locale)}
            </h2>
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {totals.map((total) => (
                <div key={total.driver_id} className="rounded-2xl border border-stone-200 bg-white p-5">
                  <p className="text-sm font-semibold text-stone-900">{total.driver_name}</p>
                  <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 text-sm tabular-nums">
                    <dt className="text-stone-500">{s.daysPresent}</dt>
                    <dd className="text-right font-medium">{total.days_present}</dd>
                    <dt className="text-stone-500">{s.worked}</dt>
                    <dd className="text-right font-medium">{formatDuration(total.worked_seconds)}</dd>
                    <dt className="text-stone-500">{s.overtime}</dt>
                    <dd className="text-right">{formatDuration(total.overtime_seconds)}</dd>
                    <dt className="text-stone-500">{s.incompleteDays}</dt>
                    <dd className={`text-right ${total.incomplete_days > 0 ? "font-semibold text-red-700" : ""}`}>
                      {total.incomplete_days}
                    </dd>
                  </dl>
                </div>
              ))}
            </div>
          </section>

          <div className="overflow-x-auto rounded-2xl border border-stone-200 bg-white">
            <table className="min-w-full text-sm">
              <thead className="bg-stone-50 text-left text-xs font-semibold uppercase tracking-wide text-stone-500">
                <tr>
                  <th className="px-4 py-3">{s.date}</th>
                  <th className="px-4 py-3">{s.driver}</th>
                  <th className="px-4 py-3">{s.clockIn}</th>
                  <th className="px-4 py-3">{s.clockOut}</th>
                  <th className="px-4 py-3 text-right">{s.worked}</th>
                  <th className="px-4 py-3 text-right">{s.normal}</th>
                  <th className="px-4 py-3 text-right">{s.overtime}</th>
                  <th className="px-4 py-3">{s.remarks}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {days.map((day) => {
                  const notes = [
                    day.is_weekend ? s.weekend : undefined,
                    day.state !== "closed" ? t.attendance.states[day.state] : undefined,
                    day.is_offline ? t.attendance.offline : undefined,
                  ].filter(Boolean);
                  return (
                    <tr key={day.attendance_id} className="tabular-nums">
                      <td className="whitespace-nowrap px-4 py-3">{formatDay(day.work_date, locale)}</td>
                      <td className="whitespace-nowrap px-4 py-3">{day.driver_name}</td>
                      <td className="px-4 py-3">{formatTime(day.clock_in_at, locale)}</td>
                      <td className="px-4 py-3">{formatTime(day.clock_out_at, locale) ?? dash}</td>
                      <td className="px-4 py-3 text-right font-medium">{formatDuration(day.worked_seconds) ?? dash}</td>
                      <td className="px-4 py-3 text-right">{formatDuration(day.normal_seconds) ?? dash}</td>
                      <td className="px-4 py-3 text-right">{formatDuration(day.overtime_seconds) ?? dash}</td>
                      <td className="px-4 py-3 text-xs text-stone-500">{notes.length ? notes.join(" · ") : dash}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </>
  );
}
