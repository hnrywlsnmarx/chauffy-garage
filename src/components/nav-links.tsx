"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { localePath, splitLocale, type Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries/en";
import { groupLabelKey, menuHref, navLabelKey, navTree, type NavKey } from "@/lib/menus";

function activeKey(path: string, keys: NavKey[]): NavKey | null {
  let best: NavKey | null = null;
  for (const key of keys) {
    const href = menuHref[key];
    const matches = path === href || path.startsWith(`${href}/`);
    if (matches && (!best || href.length > menuHref[best].length)) {
      best = key;
    }
  }
  return best;
}

export function NavLinks({
  locale,
  labels,
  keys,
}: {
  locale: Locale;
  labels: Dictionary["nav"];
  keys: NavKey[];
}) {
  const { path } = splitLocale(usePathname());
  const visible = new Set(keys);
  const active = activeKey(path, keys);

  const link = (key: NavKey, nested: boolean) => (
    <Link
      key={key}
      href={localePath(locale, menuHref[key])}
      className={`rounded-lg py-2 text-sm font-medium transition ${nested ? "px-3 md:pl-6" : "px-3"} ${
        key === active ? "bg-stone-800 text-white" : "text-stone-400 hover:bg-stone-800/60 hover:text-stone-200"
      }`}
    >
      {labels[navLabelKey[key]]}
    </Link>
  );

  return (
    <nav className="flex flex-wrap gap-1 md:flex-col md:flex-nowrap">
      {navTree.map((entry) => {
        if (entry.kind === "item") {
          return visible.has(entry.key) ? link(entry.key, false) : null;
        }
        const items = entry.items.filter((key) => visible.has(key));
        if (items.length === 0) {
          return null;
        }
        return (
          <div key={entry.key} className="flex flex-wrap items-center gap-1 md:mt-3 md:flex-col md:items-stretch">
            <p className="px-3 text-[11px] font-semibold uppercase tracking-wider text-stone-500">
              {labels[groupLabelKey[entry.key]]}
            </p>
            {items.map((key) => link(key, true))}
          </div>
        );
      })}
    </nav>
  );
}

export function NavSkeleton() {
  return (
    <div className="flex gap-1 md:flex-col" aria-hidden>
      {[0, 1, 2, 3, 4, 5].map((index) => (
        <div key={index} className="h-9 w-24 animate-pulse rounded-lg bg-stone-800/60 md:w-full" />
      ))}
    </div>
  );
}
