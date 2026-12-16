import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Dictionary } from "@/i18n/dictionaries/en";
import type { MonthRange } from "@/lib/month";

export type SummaryRow = {
  driver_id: string;
  driver_name: string;
  shift_date: string;
  is_weekend: boolean;
  shift_count: number;
  closed_count: number;
  open_count: number;
  incomplete_count: number;
  corrected_count: number;
  offline_count: number;
  worked_seconds: number;
  normal_seconds: number;
  overtime_seconds: number;
  waiting_seconds: number;
};

export type DriverTotal = {
  driver_id: string;
  driver_name: string;
  shift_count: number;
  worked_seconds: number;
  waiting_seconds: number;
};

export async function fetchSummary(supabase: SupabaseClient, month: MonthRange): Promise<SummaryRow[]> {
  const { data, error } = await supabase.rpc("daily_summary", { p_from: month.from, p_to: month.to });
  if (error) {
    throw new Error(`daily_summary failed: ${error.message}`);
  }
  return ((data ?? []) as SummaryRow[])
    .map((row) => ({
      ...row,
      shift_count: Number(row.shift_count),
      closed_count: Number(row.closed_count),
      open_count: Number(row.open_count),
      incomplete_count: Number(row.incomplete_count),
      corrected_count: Number(row.corrected_count),
      offline_count: Number(row.offline_count),
      worked_seconds: Number(row.worked_seconds),
      normal_seconds: Number(row.normal_seconds),
      overtime_seconds: Number(row.overtime_seconds),
      waiting_seconds: Number(row.waiting_seconds),
    }))
    .sort((a, b) => a.shift_date.localeCompare(b.shift_date) || a.driver_name.localeCompare(b.driver_name));
}

export function totalsByDriver(rows: SummaryRow[]): DriverTotal[] {
  const totals = new Map<string, DriverTotal>();
  for (const row of rows) {
    const total = totals.get(row.driver_id) ?? {
      driver_id: row.driver_id,
      driver_name: row.driver_name,
      shift_count: 0,
      worked_seconds: 0,
      waiting_seconds: 0,
    };
    total.shift_count += row.shift_count;
    total.worked_seconds += row.worked_seconds;
    total.waiting_seconds += row.waiting_seconds;
    totals.set(row.driver_id, total);
  }
  return [...totals.values()].sort((a, b) => a.driver_name.localeCompare(b.driver_name));
}

export function rowFlags(row: SummaryRow, t: Dictionary): string[] {
  const flags: string[] = [];
  if (row.is_weekend) flags.push(t.summary.weekend);
  if (row.open_count > 0) flags.push(`${row.open_count} ${t.summary.open}`);
  if (row.incomplete_count > 0) flags.push(`${row.incomplete_count} ${t.summary.incomplete}`);
  if (row.corrected_count > 0) flags.push(`${row.corrected_count} ${t.summary.corrected}`);
  if (row.offline_count > 0) flags.push(`${row.offline_count} ${t.summary.offline}`);
  return flags;
}
