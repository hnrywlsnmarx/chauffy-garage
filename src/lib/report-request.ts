import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { NextRequest } from "next/server";
import { resolveLocale, timeZone, type Locale } from "@/i18n/config";
import { en, type Dictionary } from "@/i18n/dictionaries/en";
import { id } from "@/i18n/dictionaries/id";
import { it } from "@/i18n/dictionaries/it";
import { fetchMenuVisibility } from "@/lib/menu-access";
import type { PanelMenu } from "@/lib/menus";
import { resolveMonth, type MonthRange } from "@/lib/month";
import { fetchPolicyBook, type PolicyBook } from "@/lib/policy";
import type { Holiday, ReportDriver } from "@/lib/report";
import { lookupStaff } from "@/lib/staff";
import { createClient } from "@/lib/supabase/server";

const dictionaries: Record<Locale, Dictionary> = { en, id, it };

export type ReportContext = {
  supabase: SupabaseClient;
  locale: Locale;
  t: Dictionary;
  month: MonthRange;
  generatedAt: Date;
  policies: PolicyBook;
  holidays: Holiday[];
  activeDrivers: ReportDriver[];
};

export async function reportContext(
  request: NextRequest,
  lang: string,
  menu: PanelMenu,
): Promise<ReportContext | Response> {
  const locale = resolveLocale(lang);
  const supabase = await createClient();
  const staff = await lookupStaff(supabase);

  if (staff.status === "signed-out") {
    return new Response("Unauthorized", { status: 401 });
  }
  if (staff.status === "denied" || !(await fetchMenuVisibility(supabase))[menu]) {
    return new Response("Forbidden", { status: 403 });
  }

  const generatedAt = new Date();
  const month = resolveMonth(request.nextUrl.searchParams.get("month"), generatedAt);

  const [policies, drivers, holidays] = await Promise.all([
    fetchPolicyBook(supabase),
    supabase
      .from("profiles")
      .select("id, full_name")
      .eq("role", "driver")
      .eq("is_active", true)
      .returns<{ id: string; full_name: string }[]>(),
    supabase
      .from("public_holidays")
      .select("holiday_date, name, kind")
      .gte("holiday_date", month.from)
      .lte("holiday_date", month.to)
      .returns<Holiday[]>(),
  ]);

  if (drivers.error) {
    throw new Error(`profiles failed: ${drivers.error.message}`);
  }
  if (holidays.error) {
    throw new Error(`public_holidays failed: ${holidays.error.message}`);
  }

  return {
    supabase,
    locale,
    t: dictionaries[locale],
    month,
    generatedAt,
    policies,
    holidays: holidays.data,
    activeDrivers: drivers.data.map((driver) => ({ id: driver.id, name: driver.full_name })),
  };
}

export function reportDrivers(active: ReportDriver[], seen: { driver_id: string; driver_name: string }[]): ReportDriver[] {
  const drivers = new Map(active.map((driver) => [driver.id, driver]));
  for (const row of seen) {
    if (!drivers.has(row.driver_id)) {
      drivers.set(row.driver_id, { id: row.driver_id, name: row.driver_name });
    }
  }
  return [...drivers.values()].sort((a, b) => a.name.localeCompare(b.name));
}

function fileStamp(date: Date): string {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-GB", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hourCycle: "h23",
    })
      .formatToParts(date)
      .map((part) => [part.type, part.value]),
  );
  return `${parts.year}${parts.month}${parts.day}-${parts.hour}${parts.minute}${parts.second}`;
}

export function xlsxResponse(workbook: ArrayBuffer, name: string, generatedAt: Date): Response {
  const filename = `${name}_${fileStamp(generatedAt)}.xlsx`;
  return new Response(workbook, {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "no-store",
    },
  });
}
