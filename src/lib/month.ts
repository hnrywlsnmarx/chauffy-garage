import { timeZone } from "@/i18n/config";

export type MonthRange = {
  value: string;
  from: string;
  to: string;
};

const monthPattern = /^(\d{4})-(0[1-9]|1[0-2])$/;

export function currentMonthValue(now: Date): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
  }).format(now);
}

export function resolveMonth(raw: unknown, now: Date): MonthRange {
  const value = typeof raw === "string" && monthPattern.test(raw) ? raw : currentMonthValue(now);
  const [, year, month] = monthPattern.exec(value) ?? [];
  const lastDay = new Date(Date.UTC(Number(year), Number(month), 0)).getUTCDate();
  return {
    value,
    from: `${value}-01`,
    to: `${value}-${String(lastDay).padStart(2, "0")}`,
  };
}

export function currentDateValue(now: Date): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}
