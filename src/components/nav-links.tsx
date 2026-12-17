"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { localePath, splitLocale, type Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries/en";
import { groupLabelKey, menuHref, navLabelKey, navTree, type NavKey } from "@/lib/menus";

const iconPaths: Record<NavKey, string> = {
  dashboard: "M4 4h7v7H4zM13 4h7v4h-7zM13 10h7v10h-7zM4 13h7v7H4z",
  attendance: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM12 7v5l3 2",
  attendance_summary: "M9 4h6v3H9zM9 5H6v16h12V5h-3M9 12h6M9 16h4",
  shifts: "M5 16v-4l2-5h10l2 5v4M5 16h14M5 16v2M19 16v2M8 13h.01M16 13h.01",
  rekap: "M4 20h16M7 16v-5M12 16V6M17 16v-8",
  leave: "M5 5h14v15H5zM5 9h14M9 3v4M15 3v4M9 14l2 2 4-4",
  settings: "M4 7h9M17 7h3M4 17h3M11 17h9M15 5v4M9 15v4",
};

function NavIcon({ name }: { name: NavKey }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className="size-5 shrink-0" aria-hidden="true">
      <path d={iconPaths[name]} stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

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

  const link = (key: NavKey) => {
    const label = labels[navLabelKey[key]];
    return (
      <Link
        key={key}
        href={localePath(locale, menuHref[key])}
        title={label}
        aria-current={key === active ? "page" : undefined}
        className={`flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition md:collapsed:justify-center md:collapsed:px-0 ${
          key === active ? "bg-nav-active text-nav-fg" : "text-nav-muted hover:bg-nav-hover hover:text-nav-fg"
        }`}
      >
        <NavIcon name={key} />
        <span className="truncate md:collapsed:sr-only">{label}</span>
      </Link>
    );
  };

  return (
    <nav className="flex flex-col gap-1">
      {navTree.map((entry) => {
        if (entry.kind === "item") {
          return visible.has(entry.key) ? link(entry.key) : null;
        }
        const items = entry.items.filter((key) => visible.has(key));
        if (items.length === 0) {
          return null;
        }
        return (
          <div key={entry.key} className="mt-3 flex flex-col gap-1">
            <p className="px-3 text-[11px] font-semibold uppercase tracking-wider text-nav-subtle md:collapsed:sr-only">
              {labels[groupLabelKey[entry.key]]}
            </p>
            <div aria-hidden="true" className="mx-2 hidden h-px bg-nav-line md:collapsed:block" />
            {items.map(link)}
          </div>
        );
      })}
    </nav>
  );
}

export function NavSkeleton() {
  return (
    <div className="flex flex-col gap-1" aria-hidden>
      {[0, 1, 2, 3, 4, 5].map((index) => (
        <div key={index} className="h-9 w-full animate-pulse rounded-lg bg-nav-hover" />
      ))}
    </div>
  );
}
