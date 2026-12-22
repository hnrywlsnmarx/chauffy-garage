import type { Metadata } from "next";
import { io } from "next/cache";
import Link from "next/link";
import { AttendanceTable, mergeEntries } from "@/components/attendance-table";
import { EmptyState, PageHeader } from "@/components/page-header";
import { pageParam, paginate, Pagination } from "@/components/pagination";
import { localePath, type Locale } from "@/i18n/config";
import { currentLocale, getDictionary } from "@/i18n/dictionary";
import type { Dictionary } from "@/i18n/dictionaries/en";
import {
  bucketTotals,
  lateSeconds,
  shortSeconds,
  dayBuckets,
  elapsedSeconds,
  fetchAttendanceDays,
  newestFirst,
  fetchStandBy,
  runningWorkedSeconds,
  type AttendanceDay,
  type DayBucket,
} from "@/lib/attendance";
import {
  expandLeaveDays,
  fetchActiveLeaves,
  isOnLeave,
  type LeaveSpan,
} from "@/lib/leave";
import { requireMenu } from "@/lib/menu-access";
import {
  deductsLunchOn,
  fetchPolicyBook,
  policyOn,
  ruleForDay,
  workdayCalendar,
  type DayRule,
  type PolicyBook,
} from "@/lib/policy";
import {
  formatDay,
  formatDuration,
  formatDurationWords,
  formatMonth,
  formatTime,
} from "@/lib/format";
import { currentDateValue, resolveMonth } from "@/lib/month";
import { createClient } from "@/lib/supabase/server";
import { fetchSummary } from "@/lib/summary";

type TripRow = {
  id: string;
  driver_id: string;
  driver_name: string;
  shift_date: string;
  start_at: string;
  end_at: string | null;
  state: "open" | "closed" | "incomplete";
  duration_seconds: number | null;
};

type DriverRow = {
  id: string;
  full_name: string;
};

type ArrivalRow = {
  driver_id: string;
  arrived_at: string;
  place_name: string | null;
};

type HolidayRow = {
  holiday_date: string;
  kind: "national" | "collective";
};

type DriverStatus =
  | { kind: "driving"; since: string }
  | { kind: "waiting"; since: string; place: string | null }
  | { kind: "off"; lastEnd: string | null };

type Presence = "working" | "done" | "absent";

const presenceStyle: Record<Presence, string> = {
  working: "bg-sky-50 text-sky-700",
  done: "bg-emerald-50 text-emerald-700",
  absent: "bg-slate-100 text-slate-500",
};

const statusStyle: Record<DriverStatus["kind"], string> = {
  driving: "bg-sky-50 text-sky-700",
  waiting: "bg-amber-50 text-amber-700",
  off: "bg-slate-100 text-slate-500",
};

const stateStyle: Record<TripRow["state"], string> = {
  open: "bg-sky-50 text-sky-700",
  closed: "bg-emerald-50 text-emerald-700",
  incomplete: "bg-red-50 text-red-700",
};

export async function generateMetadata(): Promise<Metadata> {
  return { title: getDictionary(await currentLocale()).dashboard.title };
}

const attendancePageSize = 10;

export default async function DashboardPage({
  searchParams,
}: PageProps<"/[lang]/dashboard">) {
  const { visibility } = await requireMenu("dashboard");
  const locale = await currentLocale();
  const t = getDictionary(locale);
  await io();
  const now = new Date();
  const today = currentDateValue(now);
  const month = resolveMonth(undefined, now);
  const requestedPage = pageParam((await searchParams).page);
  const recentFrom = new Date(
    Date.parse(`${today}T00:00:00Z`) - 365 * 86_400_000
  )
    .toISOString()
    .slice(0, 10);
  const leaveUntil = new Date(Date.parse(`${today}T00:00:00Z`) + 366 * 86_400_000)
    .toISOString()
    .slice(0, 10);

  const showAttendance = visibility.attendance || visibility.attendance_summary;
  const supabase = await createClient();
  const [
    summary,
    trips,
    drivers,
    arrivals,
    incomplete,
    recentDays,
    policies,
    holidays,
    leaves,
  ] = await Promise.all([
    fetchSummary(supabase, { ...month, to: today }),
    supabase
      .from("shift_overview")
      .select(
        "id, driver_id, driver_name, shift_date, start_at, end_at, state, duration_seconds"
      )
      .order("start_at", { ascending: false })
      .limit(20)
      .returns<TripRow[]>(),
    supabase
      .from("profiles")
      .select("id, full_name")
      .eq("role", "driver")
      .eq("is_active", true)
      .order("full_name")
      .returns<DriverRow[]>(),
    supabase
      .from("pickup_arrivals")
      .select("driver_id, arrived_at, place_name")
      .is("shift_id", null)
      .is("cancelled_at", null)
      .returns<ArrivalRow[]>(),
    supabase
      .from("shift_overview")
      .select("id", { count: "exact", head: true })
      .eq("state", "incomplete")
      .gte("shift_date", month.from)
      .lte("shift_date", today),
    showAttendance
      ? fetchAttendanceDays(supabase, {
          from: recentFrom < month.from ? recentFrom : month.from,
          to: today,
        })
      : Promise.resolve<AttendanceDay[]>([]),
    showAttendance
      ? fetchPolicyBook(supabase)
      : Promise.resolve<PolicyBook>({ policies: [], activations: [] }),
    supabase
      .from("public_holidays")
      .select("holiday_date, kind")
      .gte("holiday_date", recentFrom < month.from ? recentFrom : month.from)
      .lte("holiday_date", leaveUntil)
      .returns<HolidayRow[]>(),
    showAttendance
      ? fetchActiveLeaves(supabase, { from: recentFrom, to: leaveUntil })
      : Promise.resolve<LeaveSpan[]>([]),
  ]);

  if (trips.error) {
    throw new Error(`shift_overview failed: ${trips.error.message}`);
  }
  if (drivers.error) {
    throw new Error(`profiles failed: ${drivers.error.message}`);
  }
  if (arrivals.error) {
    throw new Error(`pickup_arrivals failed: ${arrivals.error.message}`);
  }
  if (holidays.error) {
    throw new Error(`public_holidays failed: ${holidays.error.message}`);
  }
  if (incomplete.error) {
    throw new Error(`shift_overview count failed: ${incomplete.error.message}`);
  }

  const waitingMonth = summary.reduce(
    (total, row) => total + row.waiting_seconds,
    0
  );
  const attendanceDays = recentDays.filter(
    (day) => day.work_date >= month.from
  );
  const attendanceToday = attendanceDays.filter(
    (day) => day.work_date === today
  );
  const worked = (days: AttendanceDay[]) =>
    days.reduce((total, day) => total + runningWorkedSeconds(day, now), 0);

  const buckets = bucketTotals(attendanceDays, now, deductsLunchOn(policies));
  const overtimeMonth = dayBuckets.reduce((total, bucket) => total + buckets[bucket].overtimeSeconds, 0);
  const deficit = (measure: (day: AttendanceDay) => number | null) => {
    const values = attendanceDays.map((day) => measure(day) ?? 0);
    return {
      seconds: values.reduce((total, value) => total + value, 0),
      days: values.filter((value) => Math.round(value / 60) > 0).length,
    };
  };
  const lateMonth = deficit(lateSeconds);
  const shortMonth = deficit(shortSeconds);
  const calendar = workdayCalendar(policies, holidays.data);
  const holidayKinds = calendar.holidays;
  const attendedOn = new Set(
    recentDays.map((day) => `${day.driver_id}:${day.work_date}`)
  );
  const activeDrivers = new Set(drivers.data.map((driver) => driver.id));
  const standBy = showAttendance
    ? (
        await fetchStandBy(supabase, {
          range: { from: recentFrom < month.from ? recentFrom : month.from, to: today },
          today,
          days: recentDays,
          calendar,
          onLeave: (driverId, date) => isOnLeave(leaves, driverId, date),
        })
      ).filter((day) => activeDrivers.has(day.driver_id))
    : [];
  const resting = standBy.filter((day) => day.work_date >= month.from).length;
  const attended = (driverId: string, date: string) => attendedOn.has(`${driverId}:${date}`);
  const leaveDays = expandLeaveDays({ leaves, range: month, calendar, locale, attended }).length;
  const attendance = paginate(
    mergeEntries(
      newestFirst(recentDays),
      expandLeaveDays({ leaves, range: { from: recentFrom, to: leaveUntil }, calendar, locale, attended }),
      standBy,
    ),
    requestedPage,
    attendancePageSize
  );

  const statuses = drivers.data.map((driver) => ({
    driver,
    status: driverStatus(driver.id, trips.data, arrivals.data),
    day: attendanceToday.find((row) => row.driver_id === driver.id),
  }));
  const showTrips = visibility.shifts || visibility.rekap;
  const rule = ruleForDay(
    policyOn(policies, today),
    today,
    holidayKinds.get(today) ?? null
  );

  const monthName = formatMonth(month.value, locale);
  const incompleteCount = incomplete.count ?? 0;
  const fromAttendance = t.dashboard.fromAttendance.replace(
    "{month}",
    monthName
  );
  const d = t.dashboard;
  const bucketItem = (bucket: DayBucket, value: string | null): StatItem => ({
    key: bucket,
    label: d.cards.buckets[bucket],
    dots: [bucketDot[bucket]],
    value,
  });

  return (
    <>
      <PageHeader title={d.title} description={d.description} />
      <div className="space-y-8">
        <div
          className={
            showAttendance ? "grid items-start gap-4 lg:grid-cols-2" : undefined
          }
        >
          <section>
            <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-slate-500">
              {d.now}
            </h2>
            {statuses.length === 0 ? (
              <EmptyState>{d.noDrivers}</EmptyState>
            ) : (
              <div
                className={`grid gap-4 ${
                  showAttendance ? "" : "md:grid-cols-2"
                }`}
              >
                {statuses.map(({ driver, status, day }) => {
                  const presence = presenceOf(day);
                  const presenceText = showAttendance
                    ? describePresence(day, now, locale, t)
                    : null;
                  return (
                    <div
                      key={driver.id}
                      className="rounded-2xl border border-slate-200 bg-white p-5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="font-semibold text-slate-900">
                          {driver.full_name}
                        </p>
                        {showAttendance ? (
                          <span
                            className={`rounded-full px-2.5 py-1 text-xs font-semibold ${presenceStyle[presence]}`}
                          >
                            {d[presence]}
                          </span>
                        ) : (
                          <span
                            className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
                              statusStyle[status.kind]
                            }`}
                          >
                            {d[status.kind]}
                          </span>
                        )}
                      </div>
                      {showAttendance ? (
                        presenceText && (
                          <p className="mt-2 text-sm text-slate-600 tabular-nums">
                            {presenceText}
                          </p>
                        )
                      ) : (
                        <p className="mt-2 text-sm text-slate-600 tabular-nums">
                          {describeStatus(status, now, today, locale, t)}
                        </p>
                      )}
                      {showAttendance && <RuleBlock rule={rule} t={t} />}
                      {showAttendance && showTrips && (
                        <p className="mt-3 border-t border-slate-100 pt-3 text-sm text-slate-600 tabular-nums">
                          <span className="mr-2 text-xs font-semibold uppercase tracking-wide text-slate-400">
                            {d.trip}
                          </span>
                          {status.kind === "off"
                            ? describeStatus(status, now, today, locale, t)
                            : `${d[status.kind]} · ${describeStatus(
                                status,
                                now,
                                today,
                                locale,
                                t
                              )}`}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </section>
          {showAttendance && (
            <section className="lg:mt-8">
              <StatGroup
                title={d.cards.groups.attendance}
                note={fromAttendance}
                items={dayBuckets.map((bucket) =>
                  bucketItem(bucket, String(buckets[bucket].days))
                )}
              />
              <StatGroup
                title={d.cards.groups.leaveResting}
                note={monthName}
                items={[
                  {
                    key: "leave",
                    label: d.cards.leave,
                    value: String(leaveDays),
                    hint: d.cards.leaveNote,
                  },
                  {
                    key: "resting",
                    label: d.cards.resting,
                    value: String(resting),
                    hint: d.cards.restingNote,
                  },
                ]}
              />
            </section>
          )}
        </div>

        {showAttendance && (
          <section className="grid gap-4 xl:grid-cols-2">
            <StatGroup
              title={d.cards.groups.hours}
              note={fromAttendance}
              items={dayBuckets.map((bucket) =>
                bucketItem(
                  bucket,
                  formatDuration(buckets[bucket].normalSeconds)
                )
              )}
            />

            <StatGroup
              title={d.cards.groups.overtime}
              note={fromAttendance}
              items={[
                {
                  key: "regularSaturday",
                  label: d.cards.overtimeRegularSaturday,
                  dots: [bucketDot.regular, bucketDot.saturday],
                  value: formatDuration(
                    buckets.regular.overtimeSeconds +
                      buckets.saturday.overtimeSeconds
                  ),
                },
                bucketItem(
                  "sundayHoliday",
                  formatDuration(buckets.sundayHoliday.overtimeSeconds)
                ),
                {
                  key: "total",
                  label: d.cards.overtimeTotal,
                  value: formatDuration(overtimeMonth),
                },
              ]}
            />
            <StatGroup
              title={d.cards.groups.overall}
              note={fromAttendance}
              items={[
                {
                  key: "worked",
                  label: d.cards.workedWithOvertime,
                  value: formatDuration(worked(attendanceDays)),
                },
              ]}
            />
            <StatGroup
              title={d.cards.groups.lateShort}
              note={fromAttendance}
              items={[
                {
                  key: "late",
                  label: d.cards.late,
                  value: formatDuration(lateMonth.seconds),
                  hint: d.cards.deficitDays.replace("{count}", String(lateMonth.days)),
                },
                {
                  key: "short",
                  label: d.cards.short,
                  value: formatDuration(shortMonth.seconds),
                  hint: d.cards.deficitDays.replace("{count}", String(shortMonth.days)),
                },
              ]}
            />

            {/* <Stat
              label={d.workedToday}
              value={formatDuration(worked(attendanceToday))}
              note={d.presentToday.replace("{count}", String(attendanceToday.length))}
            /> */}
            {/* <Stat label={d.waitingMonth} value={formatDuration(waitingMonth)} note={monthName} /> */}
          </section>
        )}

        {/* <section
          className={`flex flex-wrap items-center justify-between gap-3 rounded-2xl border p-5 ${
            incompleteCount > 0 ? "border-red-200 bg-red-50" : "border-slate-200 bg-white"
          }`}
        >
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{d.attention}</p>
            <p className={`mt-1 text-sm ${incompleteCount > 0 ? "font-semibold text-red-700" : "text-slate-600"}`}>
              {incompleteCount > 0
                ? d.incomplete.replace("{month}", monthName).replace("{count}", String(incompleteCount))
                : d.allGood.replace("{month}", monthName)}
            </p>
          </div>
          {incompleteCount > 0 && visibility.shifts && (
            <Link
              href={localePath(locale, "/shifts")}
              className="rounded-lg bg-accent px-3 py-2 text-sm font-semibold text-on-accent hover:bg-accent-hover"
            >
              {d.viewTrips}
            </Link>
          )}
        </section> */}

        {visibility.attendance && (
          <section>
            <div className="mb-3 flex items-center justify-between gap-3">
              <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500">
                {d.attendanceList}
              </h2>
              <Link
                href={localePath(locale, "/attendance")}
                className="text-sm font-medium text-link hover:text-link-hover"
              >
                {d.viewAll}
              </Link>
            </div>
            {attendance.rows.length === 0 ? (
              <EmptyState>{d.noAttendance}</EmptyState>
            ) : (
              <div className="space-y-3">
                <AttendanceTable
                  rows={attendance.rows.flatMap((entry) => (entry.kind === "attendance" ? [entry.row] : []))}
                  leaves={attendance.rows.flatMap((entry) => (entry.kind === "leave" ? [entry.row] : []))}
                  standBy={attendance.rows.flatMap((entry) => (entry.kind === "standBy" ? [entry.row] : []))}
                  locale={locale}
                  t={t}
                />
                <Pagination
                  page={attendance.page}
                  pageCount={attendance.pageCount}
                  href={(page) =>
                    `${localePath(locale, "/dashboard")}?page=${page}`
                  }
                  t={t}
                />
              </div>
            )}
          </section>
        )}

        {/* <section>
          <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-slate-500">{d.recent}</h2>
          {trips.data.length === 0 ? (
            <EmptyState>{d.noRecent}</EmptyState>
          ) : (
            <RecentTrips rows={trips.data.slice(0, 5)} locale={locale} t={t} />
          )}
        </section> */}
      </div>
    </>
  );
}

function driverStatus(
  driverId: string,
  trips: TripRow[],
  arrivals: ArrivalRow[]
): DriverStatus {
  const open = trips.find(
    (trip) => trip.driver_id === driverId && trip.state === "open"
  );
  if (open) {
    return { kind: "driving", since: open.start_at };
  }
  const arrival = arrivals.find((row) => row.driver_id === driverId);
  if (arrival) {
    return {
      kind: "waiting",
      since: arrival.arrived_at,
      place: arrival.place_name,
    };
  }
  const last = trips.find((trip) => trip.driver_id === driverId && trip.end_at);
  return { kind: "off", lastEnd: last?.end_at ?? null };
}

function moment(iso: string, today: string, locale: Locale): string {
  const time = formatTime(iso, locale) ?? "";
  const day = currentDateValue(new Date(iso));
  return day === today ? time : `${formatDay(day, locale)} ${time}`;
}

function describeStatus(
  status: DriverStatus,
  now: Date,
  today: string,
  locale: Locale,
  t: Dictionary
): string {
  const d = t.dashboard;
  if (status.kind === "off") {
    return status.lastEnd
      ? d.lastTrip.replace("{time}", moment(status.lastEnd, today, locale))
      : d.noTrips;
  }
  const elapsed = formatDuration(
    (now.getTime() - new Date(status.since).getTime()) / 1000
  );
  const since = `${d.since.replace(
    "{time}",
    moment(status.since, today, locale)
  )} (${elapsed})`;
  if (status.kind === "waiting" && status.place) {
    return `${d.at.replace("{place}", status.place)} · ${since}`;
  }
  return since;
}

function presenceOf(day: AttendanceDay | undefined): Presence {
  if (!day) {
    return "absent";
  }
  return day.clock_out_at ? "done" : "working";
}

function describePresence(
  day: AttendanceDay | undefined,
  now: Date,
  locale: Locale,
  t: Dictionary
): string | null {
  const d = t.dashboard;
  if (!day) {
    return null;
  }
  const parts = [
    d.clockedIn.replace("{time}", formatTime(day.clock_in_at, locale) ?? ""),
  ];
  if (
    new Date(day.count_start_at).getTime() > new Date(day.clock_in_at).getTime()
  ) {
    parts.push(
      d.countedFrom.replace(
        "{time}",
        formatTime(day.count_start_at, locale) ?? ""
      )
    );
  }
  if (!day.clock_out_at) {
    const elapsed = elapsedSeconds(day, now);
    const lunch = Math.min(elapsed, day.lunch_seconds);
    parts.push(
      d.workedSoFar.replace(
        "{duration}",
        formatDurationWords(elapsed - lunch, t.common.units, locale)
      )
    );
    if (lunch > 0) {
      parts.push(
        d.lunchDeducted.replace(
          "{duration}",
          formatDurationWords(lunch, t.common.units, locale)
        )
      );
    }
    return parts.join(" · ");
  }
  parts.push(
    d.clockedOut.replace("{time}", formatTime(day.clock_out_at, locale) ?? "")
  );
  parts.push(
    d.workedDone.replace("{duration}", formatDuration(day.worked_seconds) ?? "")
  );
  if (day.overtime_seconds) {
    parts.push(
      d.overtimeShort.replace(
        "{duration}",
        formatDuration(day.overtime_seconds) ?? ""
      )
    );
  }
  return parts.join(" · ");
}

function RuleBlock({ rule, t }: { rule: DayRule; t: Dictionary }) {
  const p = t.settings.policies;
  const formula = rule.fullOvertime
    ? p.overtimeFormula[rule.deductsLunch ? "fullDeduct" : "fullNoDeduct"]
    : p.overtimeFormula[rule.deductsLunch ? "deduct" : "noDeduct"];
  const countFrom =
    rule.countFrom === "work_start"
      ? `${p.countFrom.options.work_start} (${rule.workStart})`
      : p.countFrom.options.clock_in;
  const rows: [string, string][] = [
    [t.attendance.day, p.countFrom[rule.day]],
    [p.workHours, `${rule.workStart}–${rule.workEnd}`],
    [p.countFrom.title, countFrom],
    [p.lunch, formatDuration(rule.lunchMinutes * 60) ?? ""],
    [p.normalDaily, formatDuration(rule.standardMinutes * 60) ?? ""],
  ];
  return (
    <div className="mt-3 border-t border-slate-100 pt-3 text-xs text-slate-600">
      <p className="mb-1.5 font-semibold uppercase tracking-wide text-slate-400">
        {t.dashboard.rules}
      </p>
      <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-0.5 tabular-nums">
        {rows.map(([label, value]) => (
          <div key={label} className="contents">
            <dt className="text-slate-500">{label}</dt>
            <dd className="text-slate-800">{value}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-1.5 text-slate-500">{formula}</p>
    </div>
  );
}

const bucketDot: Record<DayBucket, string> = {
  regular: "bg-slate-400",
  saturday: "bg-sky-500",
  sundayHoliday: "bg-red-500",
};

type StatItem = {
  key: string;
  label: string;
  value: string | null;
  dots?: string[];
  hint?: string;
};

const gridCols: Record<number, string> = {
  1: "sm:grid-cols-1",
  2: "sm:grid-cols-2",
  3: "sm:grid-cols-3",
};

function StatGroup({
  title,
  note,
  items,
}: {
  title: string;
  note: string;
  items: StatItem[];
}) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5">
      <div className="mb-4 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <h3 className="text-sm font-semibold text-slate-900">{title}</h3>
        <p className="text-xs text-slate-500">{note}</p>
      </div>
      <div
        className={`grid gap-3 ${gridCols[items.length] ?? "sm:grid-cols-3"}`}
      >
        {items.map((item) => (
          <div key={item.key} className="rounded-xl bg-slate-50 p-4">
            <p className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wide text-slate-500">
              {item.dots?.map((dot) => (
                <span
                  key={dot}
                  aria-hidden="true"
                  className={`size-2 shrink-0 rounded-full ${dot}`}
                />
              ))}
              {item.label}
            </p>
            <p className="mt-2 text-2xl font-bold tabular-nums text-slate-900">
              {item.value}
            </p>
            {item.hint && (
              <p className="mt-1 text-xs text-slate-500">{item.hint}</p>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

function Stat({
  label,
  value,
  note,
}: {
  label: string;
  value: string | null;
  note: string;
}) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5">
      <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
        {label}
      </p>
      <p className="mt-2 text-3xl font-bold tabular-nums text-slate-900">
        {value}
      </p>
      <p className="mt-1 text-xs text-slate-500">{note}</p>
    </div>
  );
}

function RecentTrips({
  rows,
  locale,
  t,
}: {
  rows: TripRow[];
  locale: Locale;
  t: Dictionary;
}) {
  const dash = t.common.empty;
  return (
    <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white">
      <table className="min-w-full text-sm">
        <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
          <tr>
            <th className="px-4 py-3">{t.shifts.date}</th>
            <th className="px-4 py-3">{t.shifts.driver}</th>
            <th className="px-4 py-3">{t.shifts.start}</th>
            <th className="px-4 py-3">{t.shifts.end}</th>
            <th className="px-4 py-3 text-right">{t.shifts.duration}</th>
            <th className="px-4 py-3">{t.shifts.status}</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {rows.map((row) => (
            <tr key={row.id} className="tabular-nums">
              <td className="whitespace-nowrap px-4 py-3">
                {formatDay(row.shift_date, locale)}
              </td>
              <td className="whitespace-nowrap px-4 py-3">{row.driver_name}</td>
              <td className="px-4 py-3">{formatTime(row.start_at, locale)}</td>
              <td className="px-4 py-3">
                {formatTime(row.end_at, locale) ?? dash}
              </td>
              <td className="px-4 py-3 text-right font-medium">
                {formatDuration(row.duration_seconds) ?? dash}
              </td>
              <td className="px-4 py-3">
                <span
                  className={`rounded-full px-2 py-0.5 text-xs font-semibold ${
                    stateStyle[row.state]
                  }`}
                >
                  {t.shifts.states[row.state]}
                </span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
