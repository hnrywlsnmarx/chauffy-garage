import type { Metadata } from "next";
import { io } from "next/cache";
import { EmptyState, PageHeader } from "@/components/page-header";
import { pageParam, Pagination } from "@/components/pagination";
import { localePath } from "@/i18n/config";
import { currentLocale, getDictionary } from "@/i18n/dictionary";
import { requireStaff } from "@/lib/auth";
import { formatBytes, formatDate, formatTime } from "@/lib/format";
import { leaveTypeName, type LeaveTypeNames } from "@/lib/leave";
import { currentDateValue, resolveMonth } from "@/lib/month";
import { canCancelLeave } from "@/lib/staff";
import { createClient } from "@/lib/supabase/server";
import { AttachmentViewer } from "./attachment-viewer";
import { CancelLeaveButton } from "./cancel-dialog";

type LeaveRow = LeaveTypeNames & {
  id: string;
  driver_id: string;
  driver_name: string;
  leave_type_code: string;
  start_date: string;
  end_date: string;
  day_count: number;
  reason: string | null;
  status: "active" | "cancelled";
  created_at: string;
  cancelled_at: string | null;
  cancelled_by_name: string | null;
  cancel_reason: string | null;
  attachment_path: string | null;
  attachment_name: string | null;
  attachment_mime: string | null;
  attachment_size: number | null;
};

const statuses = ["all", "active", "cancelled"] as const;

type StatusFilter = (typeof statuses)[number];

const pageSize = 20;
const datePattern = /^\d{4}-\d{2}-\d{2}$/;
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const statusStyle: Record<LeaveRow["status"], string> = {
  active: "bg-emerald-50 text-emerald-700",
  cancelled: "bg-slate-100 text-slate-500",
};

const fieldClass =
  "rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-accent focus:ring-2 focus:ring-accent/20";

function single(value: string | string[] | undefined): string {
  return (Array.isArray(value) ? value[0] : value) ?? "";
}

export async function generateMetadata(): Promise<Metadata> {
  return { title: getDictionary(await currentLocale()).leave.title };
}

export default async function LeavePage({ searchParams }: PageProps<"/[lang]/leave">) {
  const user = await requireStaff();
  const locale = await currentLocale();
  const t = getDictionary(locale);
  const l = t.leave;
  await io();
  const params = await searchParams;
  const month = resolveMonth(undefined, new Date());

  const rawStatus = single(params.status);
  const status: StatusFilter = (statuses as readonly string[]).includes(rawStatus) ? (rawStatus as StatusFilter) : "all";
  const driver = uuidPattern.test(single(params.driver)) ? single(params.driver) : "";
  let from = datePattern.test(single(params.from)) ? single(params.from) : month.from;
  let to = datePattern.test(single(params.to)) ? single(params.to) : month.to;
  if (from > to) {
    [from, to] = [to, from];
  }
  const requested = pageParam(params.page);

  const supabase = await createClient();
  const leaveQuery = (target: number) => {
    let query = supabase
      .from("leave_log")
      .select(
        "id, driver_id, driver_name, leave_type_code, leave_type_name_en, leave_type_name_id, leave_type_name_it, start_date, end_date, day_count, reason, status, created_at, cancelled_at, cancelled_by_name, cancel_reason, attachment_path, attachment_name, attachment_mime, attachment_size",
        { count: "exact" },
      )
      .lte("start_date", to)
      .gte("end_date", from);
    if (status !== "all") {
      query = query.eq("status", status);
    }
    if (driver) {
      query = query.eq("driver_id", driver);
    }
    return query
      .order("created_at", { ascending: false })
      .range((target - 1) * pageSize, target * pageSize - 1)
      .returns<LeaveRow[]>();
  };

  const [drivers, requestedPage] = await Promise.all([
    supabase
      .from("profiles")
      .select("id, full_name")
      .eq("role", "driver")
      .order("full_name")
      .returns<{ id: string; full_name: string }[]>(),
    leaveQuery(requested),
  ]);
  if (drivers.error) {
    throw new Error(`profiles failed: ${drivers.error.message}`);
  }
  const result = requestedPage.error?.code === "PGRST103" ? await leaveQuery(1) : requestedPage;
  if (result.error) {
    throw new Error(`leave_log failed: ${result.error.message}`);
  }

  const pageCount = Math.max(1, Math.ceil((result.count ?? 0) / pageSize));
  const page = requestedPage.error ? 1 : requested;
  const rows = result.data;
  const filters = { status, driver, from, to };
  const href = (target: number) => {
    const search = new URLSearchParams({ ...filters, page: String(target) });
    if (!driver) {
      search.delete("driver");
    }
    return `${localePath(locale, "/leave")}?${search.toString()}`;
  };
  const cancellable = canCancelLeave(user);
  const dash = t.common.empty;

  return (
    <>
      <PageHeader title={l.title} description={l.description} />

      <form method="get" className="mb-6 flex flex-wrap items-end gap-3">
        <label className="space-y-1 text-sm font-medium text-slate-700">
          <span className="block">{l.filters.status}</span>
          <select name="status" defaultValue={status} className={fieldClass}>
            {statuses.map((value) => (
              <option key={value} value={value}>
                {l.filters.statuses[value]}
              </option>
            ))}
          </select>
        </label>
        <label className="space-y-1 text-sm font-medium text-slate-700">
          <span className="block">{l.filters.driver}</span>
          <select name="driver" defaultValue={driver} className={fieldClass}>
            <option value="">{l.filters.allDrivers}</option>
            {drivers.data.map((row) => (
              <option key={row.id} value={row.id}>
                {row.full_name}
              </option>
            ))}
          </select>
        </label>
        <label className="space-y-1 text-sm font-medium text-slate-700">
          <span className="block">{l.filters.from}</span>
          <input type="date" name="from" defaultValue={from} className={fieldClass} />
        </label>
        <label className="space-y-1 text-sm font-medium text-slate-700">
          <span className="block">{l.filters.to}</span>
          <input type="date" name="to" defaultValue={to} className={fieldClass} />
        </label>
        <button className="rounded-lg bg-accent px-3 py-2 text-sm font-semibold text-on-accent hover:bg-accent-hover">
          {t.common.show}
        </button>
      </form>

      {rows.length === 0 ? (
        <EmptyState>{l.none}</EmptyState>
      ) : (
        <div className="space-y-3">
          <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white">
            <table className="min-w-full text-sm">
              <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-4 py-3">{l.columns.submitted}</th>
                  <th className="px-4 py-3">{l.columns.driver}</th>
                  <th className="px-4 py-3">{l.columns.type}</th>
                  <th className="px-4 py-3">{l.columns.start}</th>
                  <th className="px-4 py-3">{l.columns.end}</th>
                  <th className="px-4 py-3 text-right">{l.columns.days}</th>
                  <th className="px-4 py-3">{l.columns.reason}</th>
                  <th className="px-4 py-3">{l.columns.attachment}</th>
                  <th className="px-4 py-3">{l.columns.status}</th>
                  {cancellable && <th className="px-4 py-3" />}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rows.map((row) => {
                  const type = leaveTypeName(row, locale);
                  const start = formatDate(row.start_date, locale);
                  const end = formatDate(row.end_date, locale);
                  return (
                    <tr key={row.id} className="align-top tabular-nums">
                      <td className="whitespace-nowrap px-4 py-3 text-slate-600">
                        {formatDate(currentDateValue(new Date(row.created_at)), locale)}{" "}
                        {formatTime(row.created_at, locale)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3">{row.driver_name}</td>
                      <td className="whitespace-nowrap px-4 py-3">{type}</td>
                      <td className="whitespace-nowrap px-4 py-3">{start}</td>
                      <td className="whitespace-nowrap px-4 py-3">{end}</td>
                      <td className="px-4 py-3 text-right font-medium">{row.day_count}</td>
                      <td className="min-w-48 max-w-sm px-4 py-3 whitespace-pre-line break-words">{row.reason ?? dash}</td>
                      <td className="px-4 py-3">
                        {row.attachment_path ? (
                          <AttachmentViewer
                            id={row.id}
                            locale={locale}
                            name={row.attachment_name ?? row.attachment_path.split("/").pop() ?? ""}
                            mime={row.attachment_mime}
                            size={formatBytes(row.attachment_size, locale)}
                            labels={l.attachment}
                          />
                        ) : (
                          <span className="text-slate-400">{dash}</span>
                        )}
                      </td>
                      <td className="min-w-40 px-4 py-3">
                        <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${statusStyle[row.status]}`}>
                          {l.statuses[row.status]}
                        </span>
                        {row.status === "cancelled" && (
                          <div className="mt-1.5 space-y-0.5 text-xs text-slate-500">
                            <p>
                              {l.cancelledBy
                                .replace("{name}", row.cancelled_by_name ?? dash)
                                .replace(
                                  "{time}",
                                  row.cancelled_at
                                    ? `${formatDate(currentDateValue(new Date(row.cancelled_at)), locale)} ${formatTime(row.cancelled_at, locale)}`
                                    : dash,
                                )}
                            </p>
                            {row.cancel_reason && <p className="whitespace-pre-line break-words">“{row.cancel_reason}”</p>}
                          </div>
                        )}
                      </td>
                      {cancellable && (
                        <td className="px-4 py-3 text-right">
                          {row.status === "active" && (
                            <CancelLeaveButton
                              id={row.id}
                              locale={locale}
                              summary={l.cancel.summary
                                .replace("{driver}", row.driver_name)
                                .replace("{type}", type)
                                .replace("{start}", start)
                                .replace("{end}", end)}
                              labels={l.cancel}
                            />
                          )}
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <Pagination page={page} pageCount={pageCount} href={href} t={t} />
        </div>
      )}

      <ul className="mt-6 list-disc space-y-1 pl-5 text-xs text-slate-500">
        {l.rules.map((rule) => (
          <li key={rule}>{rule}</li>
        ))}
      </ul>
    </>
  );
}
