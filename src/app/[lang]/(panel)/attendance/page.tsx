import type { Metadata } from "next";
import { io } from "next/cache";
import { AttendanceTable } from "@/components/attendance-table";
import { MonthFilter } from "@/components/month-filter";
import { EmptyState, PageHeader } from "@/components/page-header";
import { currentLocale, getDictionary } from "@/i18n/dictionary";
import { fetchAttendanceDays, newestFirst } from "@/lib/attendance";
import { requireMenu } from "@/lib/menu-access";
import { resolveMonth } from "@/lib/month";
import { createClient } from "@/lib/supabase/server";

export async function generateMetadata(): Promise<Metadata> {
  return { title: getDictionary(await currentLocale()).attendance.title };
}

export default async function AttendancePage({ searchParams }: PageProps<"/[lang]/attendance">) {
  await requireMenu("attendance");
  const locale = await currentLocale();
  const t = getDictionary(locale);
  await io();
  const month = resolveMonth((await searchParams).month, new Date());
  const rows = newestFirst(await fetchAttendanceDays(await createClient(), { from: month.from, to: month.to }));

  return (
    <>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <PageHeader title={t.attendance.title} description={t.attendance.description} />
        <MonthFilter value={month.value} label={t.common.month} submit={t.common.show} />
      </div>
      {rows.length === 0 ? (
        <EmptyState>{t.attendance.none}</EmptyState>
      ) : (
        <AttendanceTable rows={rows} locale={locale} t={t} />
      )}
    </>
  );
}
