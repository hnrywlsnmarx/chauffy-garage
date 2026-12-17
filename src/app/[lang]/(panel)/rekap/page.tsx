import type { Metadata } from "next";
import { io } from "next/cache";
import { MonthFilter } from "@/components/month-filter";
import { EmptyState, PageHeader } from "@/components/page-header";
import { localePath } from "@/i18n/config";
import { currentLocale, getDictionary } from "@/i18n/dictionary";
import { requireMenu } from "@/lib/menu-access";
import { formatDay, formatDuration, formatMonth } from "@/lib/format";
import { resolveMonth } from "@/lib/month";
import { createClient } from "@/lib/supabase/server";
import { fetchSummary, rowFlags, totalsByDriver } from "@/lib/summary";

export async function generateMetadata(): Promise<Metadata> {
  return { title: getDictionary(await currentLocale()).summary.title };
}

export default async function SummaryPage({ searchParams }: PageProps<"/[lang]/rekap">) {
  await requireMenu("rekap");
  const locale = await currentLocale();
  const t = getDictionary(locale);
  await io();
  const month = resolveMonth((await searchParams).month, new Date());
  const supabase = await createClient();
  const rows = await fetchSummary(supabase, month);
  const totals = totalsByDriver(rows);
  const dash = t.common.empty;
  const exportHref = `${localePath(locale, "/rekap/export")}?month=${month.value}`;

  return (
    <>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <PageHeader title={t.summary.title} description={t.summary.description} />
        <div className="flex items-end gap-2">
          <MonthFilter value={month.value} label={t.common.month} submit={t.common.show} />
          {rows.length > 0 && (
            <a
              href={exportHref}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-100"
            >
              {t.summary.exportExcel}
            </a>
          )}
        </div>
      </div>

      {rows.length === 0 ? (
        <EmptyState>{t.summary.none}</EmptyState>
      ) : (
        <div className="space-y-6">
          <section>
            <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-slate-500">
              {t.summary.totals} · {formatMonth(month.value, locale)}
            </h2>
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {totals.map((total) => (
                <div key={total.driver_id} className="rounded-2xl border border-slate-200 bg-white p-5">
                  <p className="text-sm font-semibold text-slate-900">{total.driver_name}</p>
                  <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 text-sm tabular-nums">
                    <dt className="text-slate-500">{t.summary.trips}</dt>
                    <dd className="text-right font-medium">{total.shift_count}</dd>
                    <dt className="text-slate-500">{t.summary.worked}</dt>
                    <dd className="text-right font-medium">{formatDuration(total.worked_seconds)}</dd>
                    <dt className="text-slate-500">{t.summary.waiting}</dt>
                    <dd className="text-right">{formatDuration(total.waiting_seconds)}</dd>
                  </dl>
                </div>
              ))}
            </div>
          </section>

          <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white">
            <table className="min-w-full text-sm">
              <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-4 py-3">{t.summary.date}</th>
                  <th className="px-4 py-3">{t.summary.driver}</th>
                  <th className="px-4 py-3 text-right">{t.summary.trips}</th>
                  <th className="px-4 py-3 text-right">{t.summary.worked}</th>
                  <th className="px-4 py-3 text-right">{t.summary.waiting}</th>
                  <th className="px-4 py-3">{t.summary.flags}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rows.map((row) => {
                  const flags = rowFlags(row, t);
                  return (
                    <tr key={`${row.driver_id}-${row.shift_date}`} className="tabular-nums">
                      <td className="whitespace-nowrap px-4 py-3">{formatDay(row.shift_date, locale)}</td>
                      <td className="whitespace-nowrap px-4 py-3">{row.driver_name}</td>
                      <td className="px-4 py-3 text-right">{row.shift_count}</td>
                      <td className="px-4 py-3 text-right font-medium">{formatDuration(row.worked_seconds)}</td>
                      <td className="px-4 py-3 text-right">{formatDuration(row.waiting_seconds)}</td>
                      <td className="px-4 py-3 text-xs text-slate-500">{flags.length ? flags.join(" · ") : dash}</td>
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
