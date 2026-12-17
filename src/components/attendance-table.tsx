import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries/en";
import { dayType, type AttendanceDay, type DayType } from "@/lib/attendance";
import { formatDate, formatDecimalHours, formatDuration, formatTime, formatWeekday, isoWeekday } from "@/lib/format";

const stateStyle: Record<AttendanceDay["state"], string> = {
  open: "bg-sky-50 text-sky-700",
  closed: "bg-emerald-50 text-emerald-700",
  incomplete: "bg-red-50 text-red-700",
};

const badge = "rounded-full px-2 py-0.5 text-xs font-semibold";

const rowTone: Record<DayType, string> = {
  working: "",
  weekend: "bg-sky-50",
  collective: "bg-amber-50",
  national: "bg-red-50",
};

const swatch: Record<Exclude<DayType, "working">, string> = {
  weekend: "bg-sky-100 border-sky-200",
  collective: "bg-amber-100 border-amber-200",
  national: "bg-red-100 border-red-200",
};

export function AttendanceTable({ rows, locale, t }: { rows: AttendanceDay[]; locale: Locale; t: Dictionary }) {
  const a = t.attendance;
  const dash = t.common.empty;
  const right = "px-4 py-3 text-right";

  return (
    <div className="space-y-2">
      <div className="overflow-x-auto rounded-2xl border border-stone-200 bg-white">
        <table className="min-w-full text-sm">
          <thead className="bg-stone-50 text-left text-xs font-semibold uppercase tracking-wide text-stone-500">
            <tr>
              <th className="px-4 py-3">{a.date}</th>
              <th className="px-4 py-3">{a.day}</th>
              <th className="px-4 py-3">{a.driver}</th>
              <th className="px-4 py-3">{a.clockIn}</th>
              <th className="px-4 py-3">{a.clockOut}</th>
              <th className={right}>{a.attendance}</th>
              <th className={right}>{a.lunch}</th>
              <th className={right}>{a.worked}</th>
              {/* <th className={right}>{a.workedDecimal}</th> */}
              <th className={right}>{a.standard}</th>
              <th className={right}>{a.overtime}</th>
              <th className="px-4 py-3">{a.status}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-stone-100">
            {rows.map((row) => {
              const dayNote = row.holiday_name ?? (row.is_weekend ? a.weekend : null);
              return (
                <tr key={row.attendance_id} className={`tabular-nums ${rowTone[dayType(row)]}`}>
                  <td className="whitespace-nowrap px-4 py-3">{formatDate(row.work_date, locale)}</td>
                  <td className="whitespace-nowrap px-4 py-3">{formatWeekday(isoWeekday(row.work_date), locale)}</td>
                  <td className="whitespace-nowrap px-4 py-3">{row.driver_name}</td>
                  <td className="px-4 py-3">{formatTime(row.clock_in_at, locale)}</td>
                  <td className="px-4 py-3">{formatTime(row.clock_out_at, locale) ?? dash}</td>
                  <td className={right}>{formatDuration(row.attendance_seconds) ?? dash}</td>
                  <td className={right}>{formatDuration(row.lunch_seconds)}</td>
                  <td className={`${right} font-medium`}>{formatDuration(row.worked_seconds) ?? dash}</td>
                  {/* <td className={right}>{formatDecimalHours(row.worked_seconds, locale) ?? dash}</td> */}
                  <td className={right}>{formatDuration(row.standard_seconds)}</td>
                  <td className={right}>{formatDuration(row.overtime_seconds) ?? dash}</td>
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap gap-1">
                      <span className={`${badge} ${stateStyle[row.state]}`}>{a.states[row.state]}</span>
                      {row.is_offline && <span className={`${badge} bg-amber-50 text-amber-700`}>{a.offline}</span>}
                      {dayNote && <span className={`${badge} bg-white/70 text-stone-600`}>{dayNote}</span>}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-stone-500">
        {(Object.keys(swatch) as (keyof typeof swatch)[]).map((type) => (
          <li key={type} className="flex items-center gap-1.5">
            <span className={`size-3 rounded border ${swatch[type]}`} />
            {a.dayTypes[type]}
          </li>
        ))}
      </ul>
    </div>
  );
}
