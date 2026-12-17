import type { Metadata } from "next";
import { io } from "next/cache";
import { MonthFilter } from "@/components/month-filter";
import { EmptyState, PageHeader } from "@/components/page-header";
import { currentLocale, getDictionary } from "@/i18n/dictionary";
import { requireMenu } from "@/lib/menu-access";
import { formatDay, formatDuration, formatTime } from "@/lib/format";
import { resolveMonth } from "@/lib/month";
import { createClient } from "@/lib/supabase/server";

type ShiftRow = {
  id: string;
  driver_name: string;
  shift_date: string;
  arrived_at: string | null;
  start_at: string;
  end_at: string | null;
  state: "open" | "closed" | "incomplete";
  duration_seconds: number | null;
  wait_seconds: number | null;
  start_is_offline: boolean;
  end_is_offline: boolean | null;
  corrected_at: string | null;
};

const stateStyle: Record<ShiftRow["state"], string> = {
  open: "bg-sky-50 text-sky-700",
  closed: "bg-emerald-50 text-emerald-700",
  incomplete: "bg-red-50 text-red-700",
};

export async function generateMetadata(): Promise<Metadata> {
  return { title: getDictionary(await currentLocale()).shifts.title };
}

export default async function ShiftsPage({ searchParams }: PageProps<"/[lang]/shifts">) {
  await requireMenu("shifts");
  const locale = await currentLocale();
  const t = getDictionary(locale);
  await io();
  const month = resolveMonth((await searchParams).month, new Date());

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("shift_overview")
    .select(
      "id, driver_name, shift_date, arrived_at, start_at, end_at, state, duration_seconds, wait_seconds, start_is_offline, end_is_offline, corrected_at",
    )
    .gte("shift_date", month.from)
    .lte("shift_date", month.to)
    .order("start_at", { ascending: false })
    .returns<ShiftRow[]>();

  if (error) {
    throw new Error(`shift_overview failed: ${error.message}`);
  }

  const dash = t.common.empty;

  return (
    <>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <PageHeader title={t.shifts.title} description={t.shifts.description} />
        <MonthFilter value={month.value} label={t.common.month} submit={t.common.show} />
      </div>
      {data.length === 0 ? (
        <EmptyState>{t.shifts.none}</EmptyState>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white">
          <table className="min-w-full text-sm">
            <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-4 py-3">{t.shifts.date}</th>
                <th className="px-4 py-3">{t.shifts.driver}</th>
                <th className="px-4 py-3">{t.shifts.arrived}</th>
                <th className="px-4 py-3">{t.shifts.start}</th>
                <th className="px-4 py-3">{t.shifts.end}</th>
                <th className="px-4 py-3 text-right">{t.shifts.wait}</th>
                <th className="px-4 py-3 text-right">{t.shifts.duration}</th>
                <th className="px-4 py-3">{t.shifts.status}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.map((row) => (
                <tr key={row.id} className="tabular-nums">
                  <td className="whitespace-nowrap px-4 py-3">{formatDay(row.shift_date, locale)}</td>
                  <td className="whitespace-nowrap px-4 py-3">{row.driver_name}</td>
                  <td className="px-4 py-3">{formatTime(row.arrived_at, locale) ?? dash}</td>
                  <td className="px-4 py-3">{formatTime(row.start_at, locale)}</td>
                  <td className="px-4 py-3">{formatTime(row.end_at, locale) ?? dash}</td>
                  <td className="px-4 py-3 text-right">{formatDuration(row.wait_seconds) ?? dash}</td>
                  <td className="px-4 py-3 text-right font-medium">{formatDuration(row.duration_seconds) ?? dash}</td>
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap gap-1">
                      <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${stateStyle[row.state]}`}>
                        {t.shifts.states[row.state]}
                      </span>
                      {(row.start_is_offline || row.end_is_offline) && (
                        <span className="rounded-full bg-amber-50 px-2 py-0.5 text-xs font-semibold text-amber-700">
                          {t.shifts.offline}
                        </span>
                      )}
                      {row.corrected_at && (
                        <span className="rounded-full bg-violet-50 px-2 py-0.5 text-xs font-semibold text-violet-700">
                          {t.shifts.corrected}
                        </span>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
