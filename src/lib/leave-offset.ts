import type { Locale } from "@/i18n/config";
import { formatDay } from "@/lib/format";

export type OffsetLabels = {
  ahead: string;
  tomorrow: string;
  today: string;
  backOne: string;
  back: string;
};

export function offsetDate(today: string, offset: number): string {
  return new Date(Date.parse(`${today}T00:00:00Z`) + offset * 86_400_000).toISOString().slice(0, 10);
}

export function describeOffset(offset: number, today: string, labels: OffsetLabels, locale: Locale): string {
  const template =
    offset > 1
      ? labels.ahead
      : offset === 1
        ? labels.tomorrow
        : offset === 0
          ? labels.today
          : offset === -1
            ? labels.backOne
            : labels.back;
  return template
    .replace("{n}", String(Math.abs(offset)))
    .replace("{date}", formatDay(offsetDate(today, offset), locale));
}
