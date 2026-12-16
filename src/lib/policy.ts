import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";

export type WorkPolicy = {
  id: string;
  effective_from: string;
  normal_daily_minutes: number | null;
  weekend_days: number[];
  weekend_is_overtime: boolean;
  max_open_hours: number;
  note: string | null;
  work_start: string;
  work_end: string;
};

export async function fetchPolicies(supabase: SupabaseClient, upTo?: string): Promise<WorkPolicy[]> {
  const base = supabase
    .from("work_policies")
    .select("id, effective_from, normal_daily_minutes, weekend_days, weekend_is_overtime, max_open_hours, note, work_start, work_end")
    .order("effective_from", { ascending: false });
  const { data, error } = await (upTo ? base.lte("effective_from", upTo) : base).returns<WorkPolicy[]>();
  if (error) {
    throw new Error(`work_policies failed: ${error.message}`);
  }
  return data;
}
