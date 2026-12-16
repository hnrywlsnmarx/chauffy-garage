import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries/en";
import type { AttendanceRow } from "@/lib/attendance";
import { formatDay, formatDuration, formatTime } from "@/lib/format";

const stateStyle: Record<AttendanceRow["state"], string> = {
  open: "bg-sky-50 text-sky-700",
  closed: "bg-emerald-50 text-emerald-700",
  incomplete: "bg-red-50 text-red-700",
};

export function AttendanceTable({ rows, locale, t }: { rows: AttendanceRow[]; locale: Locale; t: Dictionary }) {
  const a = t.attendance;
  const dash = t.common.empty;

  return (
    <div className="overflow-x-auto rounded-2xl border border-stone-200 bg-white">
      <table className="min-w-full text-sm">
        <thead className="bg-stone-50 text-left text-xs font-semibold uppercase tracking-wide text-stone-500">
          <tr>
            <th className="px-4 py-3">{a.date}</th>
            <th className="px-4 py-3">{a.driver}</th>
            <th className="px-4 py-3">{a.clockIn}</th>
            <th className="px-4 py-3">{a.clockOut}</th>
            <th className="px-4 py-3 text-right">{a.duration}</th>
            <th className="px-4 py-3">{a.status}</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-stone-100">
          {rows.map((row) => (
            <tr key={row.id} className="tabular-nums">
              <td className="whitespace-nowrap px-4 py-3">{formatDay(row.work_date, locale)}</td>
              <td className="whitespace-nowrap px-4 py-3">{row.driver_name}</td>
              <td className="px-4 py-3">{formatTime(row.clock_in_at, locale)}</td>
              <td className="px-4 py-3">{formatTime(row.clock_out_at, locale) ?? dash}</td>
              <td className="px-4 py-3 text-right font-medium">{formatDuration(row.duration_seconds) ?? dash}</td>
              <td className="px-4 py-3">
                <div className="flex flex-wrap gap-1">
                  <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${stateStyle[row.state]}`}>
                    {a.states[row.state]}
                  </span>
                  {(row.clock_in_is_offline || row.clock_out_is_offline) && (
                    <span className="rounded-full bg-amber-50 px-2 py-0.5 text-xs font-semibold text-amber-700">
                      {a.offline}
                    </span>
                  )}
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
