import { intlLocale, timeZone, type Locale } from "@/i18n/config";

export function formatTime(iso: string | null, locale: Locale): string | null {
  if (!iso) {
    return null;
  }
  return new Intl.DateTimeFormat(intlLocale[locale], {
    timeZone,
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(new Date(iso));
}

export function formatDay(date: string, locale: Locale): string {
  return new Intl.DateTimeFormat(intlLocale[locale], {
    timeZone: "UTC",
    weekday: "short",
    day: "numeric",
    month: "short",
  }).format(new Date(`${date}T00:00:00Z`));
}

export function formatMonth(value: string, locale: Locale): string {
  return new Intl.DateTimeFormat(intlLocale[locale], {
    timeZone: "UTC",
    month: "long",
    year: "numeric",
  }).format(new Date(`${value}-01T00:00:00Z`));
}

export function formatDuration(seconds: number | null | undefined): string | null {
  if (seconds === null || seconds === undefined) {
    return null;
  }
  const totalMinutes = Math.max(0, Math.round(seconds / 60));
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  return `${hours}:${String(minutes).padStart(2, "0")}`;
}

export function formatDecimalHours(seconds: number | null | undefined, locale: Locale): string | null {
  if (seconds === null || seconds === undefined) {
    return null;
  }
  return new Intl.NumberFormat(intlLocale[locale], { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(
    Math.max(0, seconds) / 3600,
  );
}

export type DurationUnits = { hour: string; hours: string; minute: string; minutes: string };

export function formatDurationWords(seconds: number, units: DurationUnits, locale: Locale): string {
  const totalMinutes = Math.max(0, Math.floor(seconds / 60));
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  const plural = new Intl.PluralRules(intlLocale[locale]);
  const label = (count: number, one: string, other: string) =>
    `${count} ${plural.select(count) === "one" ? one : other}`;
  const minutePart = label(minutes, units.minute, units.minutes);
  if (hours === 0) {
    return minutePart;
  }
  const hourPart = label(hours, units.hour, units.hours);
  return minutes === 0 ? hourPart : `${hourPart} ${minutePart}`;
}

export function formatDate(date: string, locale: Locale): string {
  return new Intl.DateTimeFormat(intlLocale[locale], {
    timeZone: "UTC",
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(new Date(`${date}T00:00:00Z`));
}

export function formatWeekday(isoDay: number, locale: Locale): string {
  return new Intl.DateTimeFormat(intlLocale[locale], {
    timeZone: "UTC",
    weekday: "long",
  }).format(new Date(Date.UTC(2024, 0, isoDay)));
}

export function formatCoordinates(lat: number, lng: number): string {
  return `${lat.toFixed(6)}, ${lng.toFixed(6)}`;
}

export function isoWeekday(date: string): number {
  const day = new Date(`${date}T00:00:00Z`).getUTCDay();
  return day === 0 ? 7 : day;
}

export function formatBytes(bytes: number | null | undefined, locale: Locale): string | null {
  if (bytes === null || bytes === undefined || !Number.isFinite(bytes) || bytes < 0) {
    return null;
  }
  const units = ["B", "KB", "MB", "GB"];
  let value = bytes;
  let unit = 0;
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024;
    unit += 1;
  }
  const digits = unit === 0 || value >= 10 ? 0 : 1;
  return `${new Intl.NumberFormat(intlLocale[locale], { maximumFractionDigits: digits }).format(value)} ${units[unit]}`;
}
