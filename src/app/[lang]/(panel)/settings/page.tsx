import type { Metadata } from "next";
import { io } from "next/cache";
import { redirect } from "next/navigation";
import { EmptyState, PageHeader } from "@/components/page-header";
import { hasLocale, localePath, type Locale } from "@/i18n/config";
import { currentLocale, getDictionary } from "@/i18n/dictionary";
import type { Dictionary } from "@/i18n/dictionaries/en";
import { requireStaff } from "@/lib/auth";
import { formatCoordinates, formatDate, formatDuration, formatWeekday, isoWeekday } from "@/lib/format";
import { currentDateValue } from "@/lib/month";
import { countFromDays } from "@/lib/count-from";
import { activationOn, fetchPolicyBook, policyOn, type PolicyBook } from "@/lib/policy";
import { appFeatures, type AppFeature } from "@/lib/features";
import { homePath, menuVisibility, type MenuVisibility } from "@/lib/menu-access";
import { groupLabelKey, menuGroup, navLabelKey, panelMenus, type PanelMenu } from "@/lib/menus";
import { canEdit } from "@/lib/staff";
import { createClient } from "@/lib/supabase/server";
import { deleteHoliday, deletePlace, deletePolicy } from "./actions";
import { ConfirmDeleteForm } from "./form-ui";
import { AppReleaseForm } from "./app-release-editor";
import { FeatureToggleForm } from "./feature-editor";
import { HolidayForm, HolidayImport } from "./holiday-editor";
import { MenuToggleForm } from "./menu-editor";
import { PlaceForm, type PickupPlace } from "./place-editor";
import { PolicyForm, PolicyToggleForm } from "./policy-editor";
import { UserForm, type AppRole, type ProfileRow } from "./user-editor";
import { LeaveRequirementSwitch, LeaveTypeForm, type LeaveType } from "./leave-type-editor";
import { describeOffset } from "@/lib/leave-offset";

type HolidayRow = {
  id: string;
  holiday_date: string;
  name: string;
  kind: "national" | "collective";
};

type AppRelease = {
  min_build_number: number;
  download_url: string | null;
  updated_at: string;
};

const roleOrder: Record<AppRole, number> = { admin: 0, director: 1, driver: 2 };

const badge = {
  active: "bg-emerald-50 text-emerald-700",
  inactive: "bg-slate-100 text-slate-500",
  upcoming: "bg-sky-50 text-sky-700",
  national: "bg-red-50 text-red-700",
  collective: "bg-orange-50 text-orange-700",
};

export async function generateMetadata(): Promise<Metadata> {
  return { title: getDictionary(await currentLocale()).settings.title };
}

export default async function SettingsPage() {
  const user = await requireStaff();
  const locale = await currentLocale();
  const visibility = await menuVisibility();
  if (!canEdit(user)) {
    redirect(localePath(locale, homePath(visibility, user)));
  }
  const t = getDictionary(locale);
  await io();
  const today = currentDateValue(new Date());

  const supabase = await createClient();
  const [policies, profiles, places, holidays, features, leaveTypes, release] = await Promise.all([
    fetchPolicyBook(supabase),
    supabase
      .from("profiles")
      .select("id, full_name, role, is_active, whatsapp_number, language")
      .returns<ProfileRow[]>(),
    supabase
      .from("pickup_places")
      .select("id, name, lat, lng, radius_m, is_active")
      .order("name")
      .returns<PickupPlace[]>(),
    supabase
      .from("public_holidays")
      .select("id, holiday_date, name, kind")
      .gte("holiday_date", `${today.slice(0, 4)}-01-01`)
      .order("holiday_date")
      .returns<HolidayRow[]>(),
    supabase
      .from("feature_settings")
      .select("feature_key, is_enabled")
      .returns<{ feature_key: string; is_enabled: boolean }[]>(),
    supabase
      .from("leave_types")
      .select("id, code, name_en, name_id, name_it, earliest_start_offset_days, sort_order, is_active, reason_required, attachment_required, created_at, updated_at")
      .order("sort_order")
      .order("created_at")
      .returns<LeaveType[]>(),
    supabase
      .from("app_release")
      .select("min_build_number, download_url, updated_at")
      .maybeSingle<AppRelease>(),
  ]);

  if (profiles.error) {
    throw new Error(`profiles failed: ${profiles.error.message}`);
  }
  if (places.error) {
    throw new Error(`pickup_places failed: ${places.error.message}`);
  }
  if (holidays.error) {
    throw new Error(`public_holidays failed: ${holidays.error.message}`);
  }
  if (features.error) {
    throw new Error(`feature_settings failed: ${features.error.message}`);
  }
  if (leaveTypes.error) {
    throw new Error(`leave_types failed: ${leaveTypes.error.message}`);
  }
  if (release.error) {
    throw new Error(`app_release failed: ${release.error.message}`);
  }
  const enabledFeatures = Object.fromEntries(
    appFeatures.map((feature) => [
      feature,
      features.data.find((row) => row.feature_key === feature)?.is_enabled ?? true,
    ]),
  ) as Record<AppFeature, boolean>;

  const users = [...profiles.data].sort(
    (a, b) => roleOrder[a.role] - roleOrder[b.role] || a.full_name.localeCompare(b.full_name),
  );

  return (
    <>
      <PageHeader title={t.settings.title} description={t.settings.description} />
      <div className="space-y-10">
        <PoliciesSection book={policies} today={today} locale={locale} t={t} />
        <UsersSection rows={users} selfId={user.id} locale={locale} t={t} />
        <HolidaysSection rows={holidays.data} today={today} locale={locale} t={t} />
        <LeaveTypesSection rows={leaveTypes.data} today={today} locale={locale} t={t} />
        <PlacesSection rows={places.data} locale={locale} t={t} />
        <MenusSection visibility={visibility} locale={locale} t={t} />
        <FeaturesSection enabled={enabledFeatures} locale={locale} t={t} />
        <AppReleaseSection release={release.data} locale={locale} t={t} />
      </div>
    </>
  );
}

function Section({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children: React.ReactNode;
}) {
  return (
    <section>
      <h2 className="text-lg font-semibold text-slate-900">{title}</h2>
      <p className="mb-4 mt-1 text-sm text-slate-500">{description}</p>
      {children}
    </section>
  );
}

function Badge({ tone, children }: { tone: keyof typeof badge; children: React.ReactNode }) {
  return <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${badge[tone]}`}>{children}</span>;
}

function AddPanel({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="mt-4 rounded-2xl border border-slate-200 bg-white p-4">
      <h3 className="mb-3 text-sm font-semibold text-slate-900">{title}</h3>
      {children}
    </div>
  );
}

function PoliciesSection({
  book,
  today,
  locale,
  t,
}: {
  book: PolicyBook;
  today: string;
  locale: Locale;
  t: Dictionary;
}) {
  const labels = t.settings.policies;
  const current = policyOn(book, today);
  const activeSince = activationOn(book, today)?.active_from;
  const used = new Set(book.activations.map((activation) => activation.policy_id));
  const rows = [...book.policies].sort(
    (a, b) => Number(b.id === current?.id) - Number(a.id === current?.id) || b.created_at.localeCompare(a.created_at),
  );
  const dash = t.common.empty;

  return (
    <Section title={labels.title} description={labels.description}>
      {rows.length === 0 ? (
        <EmptyState>{labels.none}</EmptyState>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white">
          <table className="min-w-full text-sm">
            <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-4 py-3">{labels.status}</th>
                <th className="px-4 py-3">{labels.workHours}</th>
                <th className="px-4 py-3">{labels.normalDaily}</th>
                <th className="px-4 py-3">{labels.lunch}</th>
                <th className="px-4 py-3">{labels.countFrom.title}</th>
                <th className="px-4 py-3">{labels.weekendDays}</th>
                <th className="px-4 py-3">{labels.weekendIsOvertime}</th>
                <th className="px-4 py-3">{labels.maxOpenHours}</th>
                <th className="px-4 py-3">{labels.note}</th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.map((row) => {
                const active = row.id === current?.id;
                return (
                  <tr key={row.id} className={`tabular-nums ${active ? "bg-emerald-50/40" : ""}`}>
                    <td className="whitespace-nowrap px-4 py-3">
                      <PolicyToggleForm
                        locale={locale}
                        id={row.id}
                        active={active}
                        labels={{
                          active: labels.active,
                          inactive: labels.inactive,
                          confirm: labels.confirmActivate,
                          saving: t.settings.saving,
                        }}
                      />
                      {active && activeSince && (
                        <span className="mt-1 block text-xs text-slate-500">
                          {labels.activeSince.replace("{date}", formatDate(activeSince, locale))}
                        </span>
                      )}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3">
                      {row.work_start.slice(0, 5)}–{row.work_end.slice(0, 5)}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3">
                      {row.normal_daily_minutes === null
                        ? labels.notCalculated
                        : formatDuration(row.normal_daily_minutes * 60)}
                    </td>
                    <td className="px-4 py-3">
                      <span className="whitespace-nowrap">{formatDuration(row.lunch_minutes * 60)}</span>
                      <span className="block whitespace-nowrap text-xs text-slate-500">
                        {labels.overtimeFormula[row.overtime_deducts_lunch ? "deduct" : "noDeduct"]}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <ul className="space-y-0.5 text-xs">
                        {countFromDays.map((day) => (
                          <li key={day} className="whitespace-nowrap">
                            <span className="text-slate-500">{labels.countFrom[day]}:</span>{" "}
                            {labels.countFrom.options[row[`count_from_${day}`]]}
                          </li>
                        ))}
                      </ul>
                    </td>
                    <td className="px-4 py-3">
                      {row.weekend_days.length === 0
                        ? dash
                        : row.weekend_days.map((day) => formatWeekday(day, locale)).join(", ")}
                    </td>
                    <td className="px-4 py-3">{row.weekend_is_overtime ? t.common.yes : t.common.no}</td>
                    <td className="whitespace-nowrap px-4 py-3">
                      {row.max_open_hours} {labels.hoursUnit}
                    </td>
                    <td className="px-4 py-3 text-slate-600">{row.note ?? dash}</td>
                    <td className="px-4 py-3 text-right">
                      {!used.has(row.id) && (
                        <ConfirmDeleteForm
                          action={deletePolicy}
                          locale={locale}
                          id={row.id}
                          labels={{
                            delete: t.settings.delete,
                            deleting: t.settings.deleting,
                            confirm: labels.confirmDelete,
                          }}
                        />
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      <AddPanel title={labels.add}>
        <PolicyForm
          locale={locale}
          labels={t.settings}
          defaults={{
            weekend: current?.weekend_days ?? [6, 7],
            weekendOvertime: current?.weekend_is_overtime ?? false,
            maxOpen: current?.max_open_hours ?? 24,
            workStart: current?.work_start.slice(0, 5) ?? "07:00",
            workEnd: current?.work_end.slice(0, 5) ?? "17:00",
            lunch: formatDuration((current?.lunch_minutes ?? 60) * 60) ?? "1:00",
            countFrom: {
              weekday: current?.count_from_weekday ?? "work_start",
              weekend: current?.count_from_weekend ?? "clock_in",
              collective: current?.count_from_collective ?? "work_start",
              national: current?.count_from_national ?? "clock_in",
            },
            overtimeDeductsLunch: current?.overtime_deducts_lunch ?? true,
          }}
        />
      </AddPanel>
    </Section>
  );
}

function UsersSection({
  rows,
  selfId,
  locale,
  t,
}: {
  rows: ProfileRow[];
  selfId: string;
  locale: Locale;
  t: Dictionary;
}) {
  const labels = t.settings.users;
  const dash = t.common.empty;

  return (
    <Section title={labels.title} description={labels.description}>
      {rows.length === 0 ? (
        <EmptyState>{labels.none}</EmptyState>
      ) : (
        <ul className="divide-y divide-slate-100 rounded-2xl border border-slate-200 bg-white">
          {rows.map((row) => (
            <li key={row.id} className="p-4">
              <div className="flex flex-wrap items-center gap-2">
                <p className="font-medium text-slate-900">
                  {row.full_name || dash}
                  {row.id === selfId && <span className="font-normal text-slate-500"> ({labels.you})</span>}
                </p>
                <span className="text-sm text-slate-600">{t.roles[row.role]}</span>
                <Badge tone={row.is_active ? "active" : "inactive"}>
                  {row.is_active ? labels.active : labels.inactive}
                </Badge>
              </div>
              <p className="mt-1 text-xs text-slate-500 tabular-nums">
                {labels.whatsapp}: {row.whatsapp_number ? `+${row.whatsapp_number}` : dash} · {labels.language}:{" "}
                {hasLocale(row.language) ? t.language.names[row.language] : row.language}
              </p>
              <details className="mt-3">
                <summary className="cursor-pointer text-sm font-medium text-link hover:text-link-hover">
                  {t.settings.edit}
                </summary>
                <div className="mt-3 rounded-xl bg-slate-50 p-4">
                  <UserForm
                    locale={locale}
                    labels={t.settings}
                    roleNames={t.roles}
                    profile={row}
                    isSelf={row.id === selfId}
                  />
                </div>
              </details>
            </li>
          ))}
        </ul>
      )}
    </Section>
  );
}

function HolidaysSection({
  rows,
  today,
  locale,
  t,
}: {
  rows: HolidayRow[];
  today: string;
  locale: Locale;
  t: Dictionary;
}) {
  const labels = t.settings.holidays;

  return (
    <Section title={labels.title} description={labels.description}>
      {rows.length === 0 ? (
        <EmptyState>{labels.none}</EmptyState>
      ) : (
        <ul className="divide-y divide-slate-100 rounded-2xl border border-slate-200 bg-white">
          {rows.map((row) => (
            <li key={row.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
              <div className={`flex flex-wrap items-center gap-3 ${row.holiday_date < today ? "opacity-60" : ""}`}>
                <span className="w-40 text-sm tabular-nums text-slate-600">
                  {formatWeekday(isoWeekday(row.holiday_date), locale)}, {formatDate(row.holiday_date, locale)}
                </span>
                <span className="text-sm font-medium text-slate-900">{row.name}</span>
                <Badge tone={row.kind}>{labels.kinds[row.kind]}</Badge>
              </div>
              <ConfirmDeleteForm
                action={deleteHoliday}
                locale={locale}
                id={row.id}
                labels={{ delete: t.settings.delete, deleting: t.settings.deleting, confirm: labels.confirmDelete }}
              />
            </li>
          ))}
        </ul>
      )}
      <AddPanel title={labels.import.title}>
        <HolidayImport locale={locale} labels={t.settings} defaultYear={today.slice(0, 4)} />
      </AddPanel>
      <AddPanel title={labels.add}>
        <HolidayForm locale={locale} labels={t.settings} />
      </AddPanel>
    </Section>
  );
}

function MenusSection({ visibility, locale, t }: { visibility: MenuVisibility; locale: Locale; t: Dictionary }) {
  const labels = t.settings.menus;
  const name = (menu: PanelMenu) => {
    const group = menuGroup[menu];
    const label = t.nav[navLabelKey[menu]];
    return group ? `${t.nav[groupLabelKey[group]]} › ${label}` : label;
  };

  return (
    <Section title={labels.title} description={labels.description}>
      <ul className="divide-y divide-slate-100 rounded-2xl border border-slate-200 bg-white">
        {panelMenus.map((menu) => (
          <li key={menu} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
            <div className="flex items-center gap-3">
              <span className="text-sm font-medium text-slate-900">{name(menu)}</span>
              <Badge tone={visibility[menu] ? "active" : "inactive"}>
                {visibility[menu] ? labels.shown : labels.hidden}
              </Badge>
            </div>
            <MenuToggleForm
              locale={locale}
              menu={menu}
              visible={visibility[menu]}
              labels={{ hide: labels.hide, show: labels.show, saving: t.settings.saving }}
            />
          </li>
        ))}
        <li className="flex items-center gap-3 px-4 py-3">
          <span className="text-sm font-medium text-slate-900">{t.nav.settings}</span>
          <Badge tone="active">{labels.shown}</Badge>
          <span className="text-xs text-slate-500">{labels.settingsNote}</span>
        </li>
      </ul>
    </Section>
  );
}

function FeaturesSection({
  enabled,
  locale,
  t,
}: {
  enabled: Record<AppFeature, boolean>;
  locale: Locale;
  t: Dictionary;
}) {
  const labels = t.settings.features;

  return (
    <Section title={labels.title} description={labels.description}>
      <ul className="divide-y divide-slate-100 rounded-2xl border border-slate-200 bg-white">
        {appFeatures.map((feature) => (
          <li key={feature} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
            <div>
              <div className="flex items-center gap-3">
                <span className="text-sm font-medium text-slate-900">{labels.names[feature]}</span>
                <Badge tone={enabled[feature] ? "active" : "inactive"}>
                  {enabled[feature] ? labels.shown : labels.hidden}
                </Badge>
              </div>
              <p className="mt-1 text-xs text-slate-500">{labels.hints[feature]}</p>
            </div>
            <FeatureToggleForm
              locale={locale}
              feature={feature}
              enabled={enabled[feature]}
              labels={{ hide: labels.hide, show: labels.show, saving: t.settings.saving }}
            />
          </li>
        ))}
      </ul>
    </Section>
  );
}

function AppReleaseSection({
  release,
  locale,
  t,
}: {
  release: AppRelease | null;
  locale: Locale;
  t: Dictionary;
}) {
  const labels = t.settings.appRelease;
  const minBuild = release?.min_build_number ?? 0;

  return (
    <Section title={labels.title} description={labels.description}>
      <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4">
        <div className="flex flex-wrap items-center gap-3">
          <Badge tone={minBuild > 0 ? "upcoming" : "inactive"}>
            {minBuild > 0 ? labels.blocking.replace("{build}", String(minBuild)) : labels.notBlocking}
          </Badge>
          {release && (
            <span className="text-xs text-slate-500">
              {labels.updatedAt.replace("{date}", formatDate(currentDateValue(new Date(release.updated_at)), locale))}
            </span>
          )}
        </div>
        <AppReleaseForm
          locale={locale}
          labels={t.settings}
          current={{ minBuild, downloadUrl: release?.download_url ?? null }}
        />
        <p className="text-xs text-slate-500">{labels.warning}</p>
      </div>
    </Section>
  );
}

function LeaveTypesSection({
  rows,
  today,
  locale,
  t,
}: {
  rows: LeaveType[];
  today: string;
  locale: Locale;
  t: Dictionary;
}) {
  const labels = t.settings.leaveTypes;
  const name = (row: LeaveType) => ({ en: row.name_en, id: row.name_id, it: row.name_it })[locale] || row.name_en;

  return (
    <Section title={labels.title} description={labels.description}>
      {rows.length === 0 ? (
        <EmptyState>{labels.none}</EmptyState>
      ) : (
        <ul className="divide-y divide-slate-100 rounded-2xl border border-slate-200 bg-white">
          {rows.map((row) => (
            <li key={row.id} className="p-4">
              <div className="flex flex-wrap items-center gap-2">
                <p className="font-medium text-slate-900">{name(row)}</p>
                <code className="rounded bg-slate-100 px-1.5 py-0.5 text-xs text-slate-600">{row.code}</code>
                <Badge tone={row.is_active ? "active" : "inactive"}>
                  {row.is_active ? labels.shown : labels.hidden}
                </Badge>
              </div>
              <p className="mt-1 text-xs text-slate-500 tabular-nums">
                {describeOffset(row.earliest_start_offset_days, today, labels.offsetText, locale)} · {labels.sort}{" "}
                {row.sort_order}
              </p>
              <div className="mt-3 flex flex-wrap gap-x-6 gap-y-2">
                <LeaveRequirementSwitch
                  locale={locale}
                  leaveType={row}
                  field="reason"
                  label={labels.reasonRequired}
                  saving={t.settings.saving}
                />
                <LeaveRequirementSwitch
                  locale={locale}
                  leaveType={row}
                  field="attachment"
                  label={labels.attachmentRequired}
                  saving={t.settings.saving}
                />
              </div>
              <details className="mt-3">
                <summary className="cursor-pointer text-sm font-medium text-link hover:text-link-hover">
                  {t.settings.edit}
                </summary>
                <div className="mt-3 rounded-xl bg-slate-50 p-4">
                  <LeaveTypeForm locale={locale} labels={t.settings} today={today} leaveType={row} />
                </div>
              </details>
            </li>
          ))}
        </ul>
      )}
      <AddPanel title={labels.add}>
        <LeaveTypeForm locale={locale} labels={t.settings} today={today} />
      </AddPanel>
    </Section>
  );
}

function PlacesSection({ rows, locale, t }: { rows: PickupPlace[]; locale: Locale; t: Dictionary }) {
  const labels = t.settings.places;

  return (
    <Section title={labels.title} description={labels.description}>
      {rows.length === 0 ? (
        <EmptyState>{labels.none}</EmptyState>
      ) : (
        <ul className="divide-y divide-slate-100 rounded-2xl border border-slate-200 bg-white">
          {rows.map((place) => (
            <li key={place.id} className="p-4">
              <div className="flex flex-wrap items-center gap-2">
                <p className="font-medium text-slate-900">{place.name}</p>
                <Badge tone={place.is_active ? "active" : "inactive"}>
                  {place.is_active ? labels.active : labels.inactive}
                </Badge>
              </div>
              <p className="mt-1 text-xs text-slate-500 tabular-nums">
                {formatCoordinates(place.lat, place.lng)} · {place.radius_m} m ·{" "}
                <a
                  href={`https://www.google.com/maps/search/?api=1&query=${place.lat},${place.lng}`}
                  target="_blank"
                  rel="noreferrer"
                  className="font-medium text-link hover:text-link-hover"
                >
                  {labels.openMap}
                </a>
              </p>
              <details className="mt-3">
                <summary className="cursor-pointer text-sm font-medium text-link hover:text-link-hover">
                  {t.settings.edit}
                </summary>
                <div className="mt-3 space-y-4 rounded-xl bg-slate-50 p-4">
                  <PlaceForm locale={locale} labels={t.settings} place={place} />
                  <ConfirmDeleteForm
                    action={deletePlace}
                    locale={locale}
                    id={place.id}
                    labels={{
                      delete: t.settings.delete,
                      deleting: t.settings.deleting,
                      confirm: labels.confirmDelete,
                    }}
                  />
                </div>
              </details>
            </li>
          ))}
        </ul>
      )}
      <AddPanel title={labels.add}>
        <PlaceForm locale={locale} labels={t.settings} />
      </AddPanel>
    </Section>
  );
}
