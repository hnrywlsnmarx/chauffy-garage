import Link from "next/link";
import type { Dictionary } from "@/i18n/dictionaries/en";

export function pageParam(value: string | string[] | undefined): number {
  const page = Number(Array.isArray(value) ? value[0] : value);
  return Number.isInteger(page) && page > 0 ? page : 1;
}

export function paginate<T>(rows: T[], requested: number, size: number) {
  const pageCount = Math.max(1, Math.ceil(rows.length / size));
  const page = Math.min(requested, pageCount);
  return { page, pageCount, rows: rows.slice((page - 1) * size, page * size) };
}

export function Pagination({
  page,
  pageCount,
  href,
  t,
}: {
  page: number;
  pageCount: number;
  href: (page: number) => string;
  t: Dictionary;
}) {
  const p = t.common.pagination;
  const button = "rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm font-medium";
  const link = (target: number, label: string, enabled: boolean) =>
    enabled ? (
      <Link href={href(target)} scroll={false} className={`${button} text-slate-700 hover:bg-slate-50`}>
        {label}
      </Link>
    ) : (
      <span aria-disabled="true" className={`${button} cursor-not-allowed text-slate-300`}>
        {label}
      </span>
    );

  return (
    <nav className="flex items-center justify-between gap-3">
      {link(page - 1, p.previous, page > 1)}
      <p className="text-sm text-slate-500 tabular-nums">
        {p.page.replace("{page}", String(page)).replace("{count}", String(pageCount))}
      </p>
      {link(page + 1, p.next, page < pageCount)}
    </nav>
  );
}
