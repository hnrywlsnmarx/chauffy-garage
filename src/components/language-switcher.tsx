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
  tone?: "light" | "dark";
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

  const idle = tone === "dark" ? "text-stone-400 hover:bg-stone-800 hover:text-white" : "text-stone-500 hover:bg-stone-200 hover:text-stone-900";
  const active = tone === "dark" ? "bg-stone-800 text-white" : "bg-white text-stone-900 shadow-sm";

  return (
    <div role="group" aria-label={label} className="flex gap-1" aria-busy={pending}>
      {locales.map((locale) => (
        <button
          key={locale}
          type="button"
          title={names[locale]}
          aria-pressed={locale === current}
          disabled={pending}
          onClick={() => choose(locale)}
          data-testid={`language-${locale}`}
          className={`flex items-center gap-1 rounded-md px-2 py-1 text-xs font-semibold uppercase transition disabled:opacity-60 ${locale === current ? active : idle}`}
        >
          <span aria-hidden="true">{localeFlag[locale]}</span>
          {locale}
        </button>
      ))}
    </div>
  );
}
