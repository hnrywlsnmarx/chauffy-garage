export const locales = ["en", "id", "it"] as const;

export type Locale = (typeof locales)[number];

export const defaultLocale: Locale = "en";

export const localeCookie = "chauffy_lang";

export const timeZone = "Asia/Jakarta";

export const intlLocale: Record<Locale, string> = {
  en: "en-GB",
  id: "id-ID",
  it: "it-IT",
};

export const localeFlag: Record<Locale, string> = {
  en: "🇬🇧",
  id: "🇮🇩",
  it: "🇮🇹",
};

export function hasLocale(value: string | null | undefined): value is Locale {
  return typeof value === "string" && (locales as readonly string[]).includes(value);
}

export function localePath(locale: Locale, path: string): string {
  const clean = path.startsWith("/") ? path : `/${path}`;
  return clean === "/" ? `/${locale}` : `/${locale}${clean}`;
}

export function splitLocale(pathname: string): { locale: Locale | null; path: string } {
  const segments = pathname.split("/");
  const first = segments[1];
  if (!hasLocale(first)) {
    return { locale: null, path: pathname || "/" };
  }
  const rest = `/${segments.slice(2).join("/")}`;
  return { locale: first, path: rest === "/" ? "/" : rest.replace(/\/$/, "") };
}

export function preferredLocale(cookieValue: string | undefined, acceptLanguage: string | null): Locale {
  if (hasLocale(cookieValue)) {
    return cookieValue;
  }
  for (const part of (acceptLanguage ?? "").split(",")) {
    const code = part.trim().split(";")[0]?.toLowerCase().split("-")[0];
    if (code === "in") {
      return "id";
    }
    if (hasLocale(code)) {
      return code;
    }
  }
  return defaultLocale;
}

export function resolveLocale(value: unknown): Locale {
  return typeof value === "string" && hasLocale(value) ? value : defaultLocale;
}
