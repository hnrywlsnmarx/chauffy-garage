import "server-only";
import ExcelJS from "exceljs";
import { timeZone, type Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries/en";
import { dayType, lateSeconds, newestFirst, shortSeconds, standByNote, type AttendanceDay, type StandByDay } from "@/lib/attendance";
import type { LeaveDay } from "@/lib/leave";
import { formatDate, formatMonth, formatTime, formatWeekday, isoWeekday } from "@/lib/format";
import type { MonthRange } from "@/lib/month";
import { policyOn, type PolicyBook } from "@/lib/policy";
import { rowFlags, type SummaryRow } from "@/lib/summary";

export type ReportDriver = {
  id: string;
  name: string;
};

export type ReportTrip = {
  driver_id: string;
  shift_date: string;
  start_at: string;
  end_at: string | null;
};

export type Holiday = {
  holiday_date: string;
  name: string;
  kind: "national" | "collective";
};

type BaseInput = {
  month: MonthRange;
  locale: Locale;
  t: Dictionary;
  drivers: ReportDriver[];
  policies: PolicyBook;
  holidays: Holiday[];
  generatedAt: Date;
};

export type AttendanceReportInput = {
  month: MonthRange;
  locale: Locale;
  t: Dictionary;
  days: AttendanceDay[];
  leaves: LeaveDay[];
  standBy: StandByDay[];
  generatedAt: Date;
};

export type TripReportInput = BaseInput & {
  summary: SummaryRow[];
  trips: ReportTrip[];
};

type CellValue = number | string | Date | null;

type ColumnSpec = {
  header: string;
  width: number;
  numFmt?: string;
  center?: boolean;
  total?: boolean;
  wrap?: boolean;
  note?: string;
};

type SheetSpec = {
  title: string;
  columns: ColumnSpec[];
  rowFor: (driverId: string, date: string) => CellValue[];
};

const headerRow = 6;

const color = {
  navy: "FF24364B",
  white: "FFFFFFFF",
  grid: "FFD9D9D9",
  muted: "FF6B7280",
  totals: "FFF2F2F2",
  weekend: "FFDDEBF7",
  national: "FFF4CCCC",
  collective: "FFFFF2CC",
  leave: "FFE4DFEC",
  standBy: "FFD5F2EE",
};

const thin: Partial<ExcelJS.Border> = { style: "thin", color: { argb: color.grid } };
const grid: Partial<ExcelJS.Borders> = { top: thin, left: thin, bottom: thin, right: thin };

const fill = (argb: string): ExcelJS.Fill => ({ type: "pattern", pattern: "solid", fgColor: { argb } });

const clockFormat = new Intl.DateTimeFormat("en-CA", {
  timeZone,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

function localClock(iso: string): { date: string; dayFraction: number } {
  const parts = Object.fromEntries(clockFormat.formatToParts(new Date(iso)).map((part) => [part.type, part.value]));
  return {
    date: `${parts.year}-${parts.month}-${parts.day}`,
    dayFraction: (Number(parts.hour) * 60 + Number(parts.minute)) / 1440,
  };
}

function columnLetter(index: number): string {
  return String.fromCharCode(64 + index);
}

function monthDates(month: MonthRange): string[] {
  const last = Number(month.to.slice(8, 10));
  return Array.from({ length: last }, (_, index) => `${month.value}-${String(index + 1).padStart(2, "0")}`);
}

function hours(seconds: number | null | undefined): number | null {
  return seconds && seconds > 0 ? seconds / 3600 : null;
}

function sheetName(name: string, used: Set<string>): string {
  const base = name.replace(/[\\/*?:[\]]/g, " ").trim().slice(0, 28) || "Driver";
  let candidate = base;
  for (let index = 2; used.has(candidate.toLowerCase()); index += 1) {
    candidate = `${base} (${index})`;
  }
  used.add(candidate.toLowerCase());
  return candidate;
}

function addTitle(sheet: ExcelJS.Worksheet, title: string, last: string) {
  sheet.mergeCells(`A1:${last}1`);
  const cell = sheet.getCell("A1");
  cell.value = title;
  cell.font = { bold: true, size: 14, color: { argb: color.white } };
  cell.fill = fill(color.navy);
  cell.alignment = { horizontal: "center", vertical: "middle" };
  sheet.getRow(1).height = 30;
}

function labelRow(sheet: ExcelJS.Worksheet, row: number, label: string, value: string, last: string) {
  sheet.mergeCells(`B${row}:${last}${row}`);
  const labelCell = sheet.getCell(`A${row}`);
  labelCell.value = label;
  labelCell.font = { bold: true, color: { argb: color.muted } };
  const valueCell = sheet.getCell(`B${row}`);
  valueCell.value = value;
  valueCell.font = { bold: true };
}

function addDriverSheet(
  workbook: ExcelJS.Workbook,
  driver: ReportDriver,
  input: BaseInput,
  spec: SheetSpec,
  used: Set<string>,
) {
  const { month, locale, t, policies } = input;
  const r = t.report;
  const count = spec.columns.length;
  const last = columnLetter(count);
  const eachColumn = (row: ExcelJS.Row, apply: (cell: ExcelJS.Cell, index: number) => void) => {
    for (let index = 1; index <= count; index += 1) {
      apply(row.getCell(index), index);
    }
  };

  const sheet = workbook.addWorksheet(sheetName(driver.name, used), {
    views: [{ state: "frozen", ySplit: headerRow }],
    pageSetup: {
      paperSize: 9,
      orientation: count > 7 ? "landscape" : "portrait",
      fitToPage: true,
      fitToWidth: 1,
      fitToHeight: 0,
      printTitlesRow: `1:${headerRow}`,
      margins: { left: 0.4, right: 0.4, top: 0.5, bottom: 0.5, header: 0.3, footer: 0.3 },
    },
  });
  sheet.columns = spec.columns.map((column) => ({ width: column.width }));

  addTitle(sheet, spec.title, last);
  labelRow(sheet, 3, r.name, driver.name, last);
  labelRow(sheet, 4, r.month, formatMonth(month.value, locale), last);

  const header = sheet.getRow(headerRow);
  header.values = spec.columns.map((column) => column.header);
  header.height = 22;
  eachColumn(header, (cell) => {
    cell.font = { bold: true, color: { argb: color.white } };
    cell.fill = fill(color.navy);
    cell.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
    cell.border = grid;
  });

  const holidayByDate = new Map(input.holidays.map((holiday) => [holiday.holiday_date, holiday]));
  const firstDataRow = headerRow + 1;
  const dates = monthDates(month);
  const totals = spec.columns.map(() => 0);

  dates.forEach((date, index) => {
    const row = sheet.getRow(firstDataRow + index);
    const holiday = holidayByDate.get(date);
    const weekend = policyOn(policies, date)?.weekend_days.includes(isoWeekday(date)) ?? false;
    const values: CellValue[] = [
      new Date(`${date}T00:00:00Z`),
      formatWeekday(isoWeekday(date), locale),
      ...spec.rowFor(driver.id, date),
    ];
    const remarksIndex = count - 1;
    values[remarksIndex] = [holiday?.name, values[remarksIndex]].filter(Boolean).join(" · ") || null;

    values.forEach((value, column) => {
      if (spec.columns[column].total && typeof value === "number") {
        totals[column] += value;
      }
    });
    row.values = values;

    const tone = holiday ? color[holiday.kind] : weekend ? color.weekend : null;
    eachColumn(row, (cell, column) => {
      const columnSpec = spec.columns[column - 1];
      cell.border = grid;
      cell.alignment = {
        vertical: "middle",
        horizontal: columnSpec.center ? "center" : "left",
        wrapText: columnSpec.wrap,
      };
      if (columnSpec.numFmt) {
        cell.numFmt = columnSpec.numFmt;
      }
      if (tone) {
        cell.fill = fill(tone);
      }
    });
  });

  const lastDataRow = firstDataRow + dates.length - 1;
  const totalRow = sheet.getRow(lastDataRow + 1);
  const firstTotal = spec.columns.findIndex((column) => column.total) + 1;
  if (firstTotal > 1) {
    sheet.mergeCells(`A${totalRow.number}:${columnLetter(firstTotal - 1)}${totalRow.number}`);
  }
  totalRow.getCell(1).value = r.total;
  spec.columns.forEach((column, index) => {
    if (column.total) {
      const letter = columnLetter(index + 1);
      totalRow.getCell(index + 1).value = {
        formula: `SUM(${letter}${firstDataRow}:${letter}${lastDataRow})`,
        result: totals[index],
      };
    }
  });
  totalRow.height = 20;
  eachColumn(totalRow, (cell, column) => {
    const columnSpec = spec.columns[column - 1];
    cell.font = { bold: true };
    cell.fill = fill(color.totals);
    cell.border = { ...grid, top: { style: "medium", color: { argb: color.navy } } };
    cell.alignment = { vertical: "middle", horizontal: columnSpec.center ? "center" : "left" };
    if (columnSpec.numFmt && columnSpec.total) {
      cell.numFmt = columnSpec.numFmt;
    }
  });

  const noteRow = totalRow.number + 2;
  sheet.mergeCells(`A${noteRow}:${last}${noteRow}`);
  const note = sheet.getCell(`A${noteRow}`);
  note.value = r.hoursNote;
  note.font = { italic: true, size: 9, color: { argb: color.muted } };

  const legendRow = noteRow + 2;
  sheet.getCell(`A${legendRow}`).value = r.legend;
  sheet.getCell(`A${legendRow}`).font = { bold: true };
  const legend: [number, number, string, string][] = [
    [2, 2, color.weekend, r.weekend],
    [3, 4, color.national, r.national],
    [5, 6, color.collective, r.collective],
  ];
  for (const [from, to, tone, label] of legend) {
    if (from !== to) {
      sheet.mergeCells(`${columnLetter(from)}${legendRow}:${columnLetter(to)}${legendRow}`);
    }
    const cell = sheet.getCell(`${columnLetter(from)}${legendRow}`);
    cell.value = label;
    cell.fill = fill(tone);
    cell.border = grid;
    cell.alignment = { horizontal: "center", vertical: "middle" };
  }

  const generatedRow = legendRow + 2;
  sheet.mergeCells(`A${generatedRow}:${last}${generatedRow}`);
  const generated = sheet.getCell(`A${generatedRow}`);
  const at = input.generatedAt.toISOString();
  generated.value = `${r.generated}: ${formatDate(localClock(at).date, locale)} ${formatTime(at, locale)} WIB`;
  generated.font = { size: 9, color: { argb: color.muted } };
}

async function buildWorkbook(input: BaseInput, spec: SheetSpec): Promise<ArrayBuffer> {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = "Chauffy Garage";
  workbook.created = input.generatedAt;

  const used = new Set<string>();
  if (input.drivers.length === 0) {
    const sheet = workbook.addWorksheet(sheetName(spec.title, used));
    sheet.columns = spec.columns.map((column) => ({ width: column.width }));
    addTitle(sheet, spec.title, columnLetter(spec.columns.length));
    sheet.getCell("A3").value = input.t.report.noDrivers;
  }
  for (const driver of input.drivers) {
    addDriverSheet(workbook, driver, input, spec, used);
  }

  return (await workbook.xlsx.writeBuffer()) as ArrayBuffer;
}

const dateColumns = (r: Dictionary["report"]): ColumnSpec[] => [
  { header: r.date, width: 14, numFmt: "dd mmm yyyy" },
  { header: r.day, width: 13 },
];

function durationValue(seconds: number | null): number | null {
  return seconds === null ? null : seconds / 86400;
}

export async function buildAttendanceReport(input: AttendanceReportInput): Promise<ArrayBuffer> {
  const { t, locale } = input;
  const h = t.report.attendance;
  const a = t.attendance;
  const columns: ColumnSpec[] = [
    { header: h.date, width: 12, numFmt: "d-mmm-yy" },
    { header: h.day, width: 12 },
    { header: h.driver, width: 24 },
    { header: h.clockIn, width: 9, numFmt: "h:mm", center: true },
    { header: h.clockOut, width: 9, numFmt: "h:mm", center: true },
    { header: h.duration, width: 12, numFmt: "[h]:mm", center: true },
    { header: h.lunch, width: 11, numFmt: "[h]:mm", center: true },
    { header: h.worked, width: 10, numFmt: "[h]:mm", center: true },
    // { header: h.workedDecimal, width: 11, numFmt: "0.00", center: true },
    { header: h.standard, width: 11, numFmt: "[h]:mm", center: true },
    { header: h.overtime, width: 11, numFmt: "[h]:mm", center: true },
    { header: h.late, width: 11, numFmt: "[h]:mm", center: true, note: a.lateInfo },
    { header: h.short, width: 11, numFmt: "[h]:mm", center: true, note: a.shortInfo },
    { header: h.status, width: 30, wrap: true },
  ];
  const count = columns.length;

  const workbook = new ExcelJS.Workbook();
  workbook.creator = "Chauffy Garage";
  workbook.created = input.generatedAt;
  const sheet = workbook.addWorksheet(t.report.attendanceSheet, {
    views: [{ state: "frozen", ySplit: 1 }],
    pageSetup: {
      paperSize: 9,
      orientation: "landscape",
      fitToPage: true,
      fitToWidth: 1,
      fitToHeight: 0,
      printTitlesRow: "1:1",
      margins: { left: 0.4, right: 0.4, top: 0.5, bottom: 0.5, header: 0.3, footer: 0.3 },
    },
  });
  sheet.columns = columns.map((column) => ({ width: column.width }));

  const header = sheet.getRow(1);
  header.values = columns.map((column) => column.header);
  header.height = 32;
  for (let index = 1; index <= count; index += 1) {
    const cell = header.getCell(index);
    cell.font = { bold: true };
    cell.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
    cell.border = grid;
    const note = columns[index - 1].note;
    if (note) {
      cell.note = note;
    }
  }

  const attendanceRows: (
    | { kind: "attendance"; day: AttendanceDay }
    | { kind: "leave"; day: LeaveDay }
    | { kind: "standBy"; day: StandByDay }
  )[] = [
    ...newestFirst(input.days).map((day) => ({ kind: "attendance" as const, day })),
    ...input.leaves.map((day) => ({ kind: "leave" as const, day })),
    ...input.standBy.map((day) => ({ kind: "standBy" as const, day })),
  ];
  const rows = attendanceRows
    .map((entry, index) => ({ entry, index }))
    .sort((x, y) => y.entry.day.work_date.localeCompare(x.entry.day.work_date) || x.index - y.index)
    .map(({ entry }) => entry);
  rows.forEach((entry, index) => {
    const row = sheet.getRow(index + 2);
    if (entry.kind === "leave" || entry.kind === "standBy") {
      const other = entry.day;
      const note =
        entry.kind === "leave"
          ? `${a.leave} · ${entry.day.type_name}`
          : `${a.standBy} · ${standByNote(entry.day, t, locale)}`;
      row.values = [
        new Date(`${other.work_date}T00:00:00Z`),
        formatWeekday(isoWeekday(other.work_date), locale),
        other.driver_name,
        ...Array.from({ length: count - 4 }, () => null),
        note,
      ];
      for (let column = 1; column <= count; column += 1) {
        const spec = columns[column - 1];
        const cell = row.getCell(column);
        cell.border = grid;
        cell.alignment = { vertical: "middle", horizontal: spec.center ? "center" : "left", wrapText: spec.wrap };
        if (spec.numFmt) {
          cell.numFmt = spec.numFmt;
        }
        cell.fill = fill(entry.kind === "leave" ? color.leave : color.standBy);
      }
      return;
    }
    const day = entry.day;
    const type = dayType(day);
    const tone = type === "working" ? null : color[type];
    const status = [
      a.states[day.state],
      day.is_offline ? a.offline : undefined,
      day.holiday_name ?? (day.is_weekend ? a.weekend : undefined),
    ].filter(Boolean);
    row.values = [
      new Date(`${day.work_date}T00:00:00Z`),
      formatWeekday(isoWeekday(day.work_date), locale),
      day.driver_name,
      localClock(day.clock_in_at).dayFraction,
      day.clock_out_at ? localClock(day.clock_out_at).dayFraction : null,
      durationValue(day.attendance_seconds),
      durationValue(day.lunch_seconds),
      durationValue(day.worked_seconds),
      // day.worked_seconds === null ? null : Math.round(day.worked_seconds / 36) / 100,
      durationValue(day.standard_seconds),
      durationValue(day.overtime_seconds),
      durationValue(lateSeconds(day)),
      durationValue(shortSeconds(day)),
      status.join(" · "),
    ];
    for (let column = 1; column <= count; column += 1) {
      const spec = columns[column - 1];
      const cell = row.getCell(column);
      cell.border = grid;
      cell.alignment = { vertical: "middle", horizontal: spec.center ? "center" : "left", wrapText: spec.wrap };
      if (spec.numFmt) {
        cell.numFmt = spec.numFmt;
      }
      if (tone) {
        cell.fill = fill(tone);
      }
    }
  });

  const legendRow = rows.length + 3;
  sheet.getCell(`A${legendRow}`).value = t.report.legend;
  sheet.getCell(`A${legendRow}`).font = { bold: true };
  const legend: [number, string, string][] = [
    [2, color.weekend, t.report.weekend],
    [3, color.collective, t.report.collective],
    [4, color.national, t.report.national],
    [5, color.leave, a.leave],
    [6, color.standBy, a.standBy],
  ];
  for (const [column, tone, label] of legend) {
    const cell = sheet.getCell(legendRow, column);
    cell.value = label;
    cell.fill = fill(tone);
    cell.border = grid;
    cell.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
  }
  sheet.getRow(legendRow).height = 30;
  [a.lateInfo, a.shortInfo].forEach((text, offset) => {
    const cell = sheet.getCell(legendRow + 2 + offset, 1);
    cell.value = text;
    cell.font = { italic: true, color: { argb: "FF555555" } };
  });

  sheet.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: count } };

  return (await workbook.xlsx.writeBuffer()) as ArrayBuffer;
}

export async function buildTripReport(input: TripReportInput): Promise<ArrayBuffer> {
  const { t } = input;
  const r = t.report;
  const summaryByKey = new Map(input.summary.map((row) => [`${row.driver_id}|${row.shift_date}`, row]));
  const tripsByKey = new Map<string, ReportTrip[]>();
  for (const trip of input.trips) {
    const key = `${trip.driver_id}|${trip.shift_date}`;
    tripsByKey.set(key, [...(tripsByKey.get(key) ?? []), trip]);
  }
  return buildWorkbook(input, {
    title: r.tripTitle,
    columns: [
      ...dateColumns(r),
      { header: t.summary.trips, width: 10, numFmt: "0", center: true, total: true },
      { header: r.start, width: 9, numFmt: "hh:mm", center: true },
      { header: r.finish, width: 9, numFmt: "hh:mm", center: true },
      { header: r.tripDuration, width: 13, numFmt: "0.00", center: true, total: true },
      { header: t.summary.waiting, width: 11, numFmt: "0.00", center: true, total: true },
      { header: r.remarks, width: 36, wrap: true },
    ],
    rowFor: (driverId, date) => {
      const key = `${driverId}|${date}`;
      const summary = summaryByKey.get(key);
      const trips = tripsByKey.get(key) ?? [];
      if (!summary && trips.length === 0) {
        return [null, null, null, null, null, null];
      }
      const starts = trips.map((trip) => trip.start_at).sort();
      const ends = trips.flatMap((trip) => (trip.end_at ? [trip.end_at] : [])).sort();
      const start = starts[0] ? localClock(starts[0]) : null;
      const finish = ends.length > 0 && ends.length === trips.length ? localClock(ends[ends.length - 1]) : null;
      const remarks = [
        ...(summary ? rowFlags(summary, t).filter((flag) => flag !== t.summary.weekend) : []),
        finish && finish.date !== date ? r.nextDay : undefined,
      ].filter(Boolean);
      return [
        summary?.shift_count ?? trips.length,
        start?.dayFraction ?? null,
        finish?.dayFraction ?? null,
        hours(summary?.worked_seconds),
        hours(summary?.waiting_seconds),
        remarks.join(" · ") || null,
      ];
    },
  });
}
