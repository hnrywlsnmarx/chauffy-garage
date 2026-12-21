import type { Metadata } from "next";
import { io } from "next/cache";
import { AttendanceTable } from "@/components/attendance-table";
import { MonthFilter } from "@/components/month-filter";
import { EmptyState, PageHeader } from "@/components/page-header";
import { currentLocale, getDictionary } from "@/i18n/dictionary";
import { fetchAttendanceDays, fetchStandBy, newestFirst } from "@/lib/attendance";
import { expandLeaveDays, fetchActiveLeaves, isOnLeave } from "@/lib/leave";
import { fetchPolicyBook, workdayCalendar } from "@/lib/policy";
import { requireMenu } from "@/lib/menu-access";
import { currentDateValue, resolveMonth } from "@/lib/month";
import { createClient } from "@/lib/supabase/server";

export async function generateMetadata(): Promise<Metadata> {
  return { title: getDictionary(await currentLocale()).attendance.title };
}

export default async function AttendancePage({ searchParams }: PageProps<"/[lang]/attendance">) {
  await requireMenu("attendance");
  const locale = await currentLocale();
  const t = getDictionary(locale);
  await io();
  const now = new Date();
  const month = resolveMonth((await searchParams).month, now);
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
  const rows = newestFirst(days);
  const attended = new Set(days.map((day) => `${day.driver_id}:${day.work_date}`));
  const calendar = workdayCalendar(policies, holidays.data);
  const leaveDays = expandLeaveDays({
    leaves,
    range: month,
    calendar,
    locale,
    attended: (driverId, date) => attended.has(`${driverId}:${date}`),
  });
  const standBy = await fetchStandBy(supabase, {
    range: month,
    today: currentDateValue(now),
    days,
    calendar,
    onLeave: (driverId, date) => isOnLeave(leaves, driverId, date),
  });

  return (
    <>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <PageHeader title={t.attendance.title} description={t.attendance.description} />
        <MonthFilter value={month.value} label={t.common.month} submit={t.common.show} />
      </div>
      {rows.length + leaveDays.length + standBy.length === 0 ? (
        <EmptyState>{t.attendance.none}</EmptyState>
      ) : (
        <AttendanceTable rows={rows} leaves={leaveDays} standBy={standBy} locale={locale} t={t} />
      )}
    </>
  );
}
