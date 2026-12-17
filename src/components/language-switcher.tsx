"use client";

import { useTransition } from "react";
import { usePathname, useRouter } from "next/navigation";
import { setLanguage } from "@/app/actions";
import { localeFlag, localePath, locales, splitLocale, type Locale } from "@/i18n/config";

export function LanguageSwitcher({
  current,
  label,
  names,
  tone = "light",
}: {
  current: Locale;
  label: string;
  names: Record<Locale, string>;
  tone?: "light" | "nav";
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  function choose(locale: Locale) {
    if (locale === current) {
      return;
    }
    startTransition(async () => {
      await setLanguage(locale);
      const { path } = splitLocale(pathname);
      router.push(`${localePath(locale, path)}${window.location.search}`);
    });
  }

  const nav = tone === "nav";
  const idle = nav ? "text-nav-muted hover:bg-nav-hover hover:text-nav-fg" : "text-slate-500 hover:bg-slate-200 hover:text-slate-900";
  const active = nav ? "bg-nav-active text-nav-fg" : "bg-white text-slate-900 shadow-sm";

  return (
    <div role="group" aria-label={label} className={`flex gap-1 ${nav ? "md:collapsed:flex-col" : ""}`} aria-busy={pending}>
      {locales.map((locale) => (
        <button
          key={locale}
          type="button"
          title={names[locale]}
          aria-pressed={locale === current}
          disabled={pending}
          onClick={() => choose(locale)}
          data-testid={`language-${locale}`}
          className={`flex items-center justify-center gap-1 rounded-md px-2 py-1 text-xs font-semibold uppercase transition disabled:opacity-60 ${locale === current ? active : idle}`}
        >
          <span aria-hidden="true">{localeFlag[locale]}</span>
          <span className={nav ? "md:collapsed:sr-only" : undefined}>{locale}</span>
        </button>
      ))}
    </div>
  );
}
