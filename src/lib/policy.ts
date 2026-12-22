import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { CountFrom, CountFromDay } from "@/lib/count-from";
import { isoWeekday } from "@/lib/format";
import type { HolidayKind, WorkdayCalendar } from "@/lib/workdays";

export type WorkPolicy = {
  id: string;
  normal_daily_minutes: number | null;
  weekend_days: number[];
  weekend_is_overtime: boolean;
  max_open_hours: number;
  note: string | null;
  work_start: string;
  work_end: string;
  lunch_minutes: number;
  count_from_weekday: CountFrom;
  count_from_weekend: CountFrom;
  count_from_collective: CountFrom;
  count_from_national: CountFrom;
  overtime_deducts_lunch: boolean;
  created_at: string;
};

export type PolicyActivation = {
  policy_id: string;
  active_from: string;
  activated_at: string;
};

export type PolicyBook = {
  policies: WorkPolicy[];
  activations: PolicyActivation[];
};

const policyColumns =
  "id, normal_daily_minutes, weekend_days, weekend_is_overtime, max_open_hours, note, work_start, work_end, lunch_minutes, count_from_weekday, count_from_weekend, count_from_collective, count_from_national, overtime_deducts_lunch, created_at";

export async function fetchPolicyBook(supabase: SupabaseClient): Promise<PolicyBook> {
  const [policies, activations] = await Promise.all([
    supabase.from("work_policies").select(policyColumns).order("created_at", { ascending: false }).returns<WorkPolicy[]>(),
    supabase
      .from("work_policy_activations")
      .select("policy_id, active_from, activated_at")
      .order("active_from", { ascending: false })
      .order("activated_at", { ascending: false })
      .returns<PolicyActivation[]>(),
  ]);
  if (policies.error) {
    throw new Error(`work_policies failed: ${policies.error.message}`);
  }
  if (activations.error) {
    throw new Error(`work_policy_activations failed: ${activations.error.message}`);
  }
  return { policies: policies.data, activations: activations.data };
}

export function activationOn(book: PolicyBook, date: string): PolicyActivation | undefined {
  return book.activations.find((activation) => activation.active_from <= date);
}

export function deductsLunchOn(book: PolicyBook): (date: string) => boolean {
  return (date) => policyOn(book, date)?.overtime_deducts_lunch ?? true;
}

export function policyOn(book: PolicyBook, date: string): WorkPolicy | undefined {
  const activation = activationOn(book, date);
  return activation ? book.policies.find((policy) => policy.id === activation.policy_id) : undefined;
}

export type DayRule = {
  day: CountFromDay;
  workStart: string;
  workEnd: string;
  countFrom: CountFrom;
  lunchMinutes: number;
  standardMinutes: number;
  fullOvertime: boolean;
  deductsLunch: boolean;
};

export function ruleForDay(
  policy: WorkPolicy | undefined,
  date: string,
  holidayKind: "national" | "collective" | null,
): DayRule {
  const weekend = (policy?.weekend_days ?? []).includes(isoWeekday(date));
  const day: CountFromDay = holidayKind ?? (weekend ? "weekend" : "weekday");
  const countFrom: Record<CountFromDay, CountFrom> = {
    weekday: policy?.count_from_weekday ?? "work_start",
    weekend: policy?.count_from_weekend ?? "work_start",
    collective: policy?.count_from_collective ?? "work_start",
    national: policy?.count_from_national ?? "clock_in",
  };
  const fullOvertime = holidayKind === "national" || (weekend && (policy?.weekend_is_overtime ?? false));
  return {
    day,
    workStart: (policy?.work_start ?? "07:00").slice(0, 5),
    workEnd: (policy?.work_end ?? "17:00").slice(0, 5),
    countFrom: countFrom[day],
    lunchMinutes: policy?.lunch_minutes ?? 60,
    standardMinutes: fullOvertime ? 0 : (policy?.normal_daily_minutes ?? 480),
    fullOvertime,
    deductsLunch: policy?.overtime_deducts_lunch ?? true,
  };
}

export function workdayCalendar(book: PolicyBook, holidays: { holiday_date: string; kind: HolidayKind }[]): WorkdayCalendar {
  return {
    holidays: new Map(holidays.map((row) => [row.holiday_date, row.kind])),
    weekendDays: (date) => policyOn(book, date)?.weekend_days ?? [6, 7],
  };
}
