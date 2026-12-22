import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries/en";
import { dayType, lateSeconds, shortSeconds, standByNote, type AttendanceDay, type DayType, type StandByDay } from "@/lib/attendance";
import type { LeaveDay } from "@/lib/leave";
import { InfoHeader } from "@/components/info-header";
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

const swatch: Record<Exclude<DayType, "working"> | "leave" | "standBy", string> = {
  weekend: "bg-sky-100 border-sky-200",
  collective: "bg-amber-100 border-amber-200",
  national: "bg-red-100 border-red-200",
  leave: "bg-violet-100 border-violet-200",
  standBy: "bg-teal-100 border-teal-200",
};

export type AttendanceEntry =
  | { kind: "attendance"; row: AttendanceDay }
  | { kind: "leave"; row: LeaveDay }
  | { kind: "standBy"; row: StandByDay };

type Entry = AttendanceEntry;

export function mergeEntries(rows: AttendanceDay[], leaves: LeaveDay[], standBy: StandByDay[] = []): Entry[] {
  const entries: Entry[] = [
    ...rows.map((row) => ({ kind: "attendance" as const, row })),
    ...leaves.map((row) => ({ kind: "leave" as const, row })),
    ...standBy.map((row) => ({ kind: "standBy" as const, row })),
  ];
  return entries
    .map((entry, index) => ({ entry, index }))
    .sort((x, y) => y.entry.row.work_date.localeCompare(x.entry.row.work_date) || x.index - y.index)
    .map(({ entry }) => entry);
}

export function AttendanceTable({
  rows,
  leaves,
  standBy,
  locale,
  t,
}: {
  rows: AttendanceDay[];
  leaves?: LeaveDay[];
  standBy?: StandByDay[];
  locale: Locale;
  t: Dictionary;
}) {
  const a = t.attendance;
  const dash = t.common.empty;
  const right = "px-4 py-3 text-right";
  const entries = mergeEntries(rows, leaves ?? [], standBy ?? []);
  const legend = (Object.keys(swatch) as (keyof typeof swatch)[]).filter(
    (type) => (type !== "leave" || leaves) && (type !== "standBy" || standBy),
  );

  return (
    <div className="space-y-2">
      <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white">
        <table className="min-w-full text-sm">
          <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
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
              <th className={right}>
                <InfoHeader id="attendance-info-late" label={a.late} text={a.lateInfo} t={t} />
              </th>
              <th className={right}>
                <InfoHeader id="attendance-info-short" label={a.short} text={a.shortInfo} t={t} />
              </th>
              <th className="px-4 py-3">{a.status}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {entries.map((entry) => {
              if (entry.kind === "standBy") {
                const row = entry.row;
                return (
                  <tr key={`standby:${row.key}`} className="tabular-nums bg-teal-50">
                    <td className="whitespace-nowrap px-4 py-3">{formatDate(row.work_date, locale)}</td>
                    <td className="whitespace-nowrap px-4 py-3">{formatWeekday(isoWeekday(row.work_date), locale)}</td>
                    <td className="whitespace-nowrap px-4 py-3">{row.driver_name}</td>
                    <td colSpan={9} className="px-4 py-3 text-slate-600">
                      {standByNote(row, t, locale)}
                    </td>
                    <td className="px-4 py-3">
                      <span className={`${badge} bg-teal-100 text-teal-700`}>{a.standBy}</span>
                    </td>
                  </tr>
                );
              }
              if (entry.kind === "leave") {
                const row = entry.row;
                return (
                  <tr key={row.key} className="tabular-nums bg-violet-50">
                    <td className="whitespace-nowrap px-4 py-3">{formatDate(row.work_date, locale)}</td>
                    <td className="whitespace-nowrap px-4 py-3">{formatWeekday(isoWeekday(row.work_date), locale)}</td>
                    <td className="whitespace-nowrap px-4 py-3">{row.driver_name}</td>
                    <td colSpan={9} className="px-4 py-3 text-slate-600">
                      {row.type_name}
                    </td>
                    <td className="px-4 py-3">
                      <span className={`${badge} bg-violet-100 text-violet-700`}>{a.leave}</span>
                    </td>
                  </tr>
                );
              }
              const row = entry.row;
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
                  <Deficit seconds={lateSeconds(row)} empty={dash} />
                  <Deficit seconds={shortSeconds(row)} empty={dash} />
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap gap-1">
                      <span className={`${badge} ${stateStyle[row.state]}`}>{a.states[row.state]}</span>
                      {row.is_offline && <span className={`${badge} bg-amber-50 text-amber-700`}>{a.offline}</span>}
                      {dayNote && <span className={`${badge} bg-white/70 text-slate-600`}>{dayNote}</span>}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-500">
        {legend.map((type) => (
          <li key={type} className="flex items-center gap-1.5">
            <span className={`size-3 rounded border ${swatch[type]}`} />
            {type === "leave" ? a.leave : type === "standBy" ? a.standBy : a.dayTypes[type]}
          </li>
        ))}
      </ul>
      <ul className="space-y-0.5 text-xs text-slate-500">
        <li>{a.lateInfo}</li>
        <li>{a.shortInfo}</li>
      </ul>
    </div>
  );
}

function Deficit({ seconds, empty }: { seconds: number | null; empty: string }) {
  const tone = seconds !== null && Math.round(seconds / 60) > 0 ? "font-semibold text-red-700" : "text-slate-400";
  return <td className={`px-4 py-3 text-right ${tone}`}>{formatDuration(seconds) ?? empty}</td>;
}
