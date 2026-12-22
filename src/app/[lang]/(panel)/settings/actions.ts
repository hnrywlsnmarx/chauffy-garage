"use server";

import type { PostgrestError } from "@supabase/supabase-js";
import { refresh } from "next/cache";
import { resolveLocale } from "@/i18n/config";
import { getDictionary } from "@/i18n/dictionary";
import { isAppFeature } from "@/lib/features";
import { isPanelMenu } from "@/lib/menus";
import { countFromDays, type CountFromDay } from "@/lib/count-from";
import { canEdit, lookupStaff } from "@/lib/staff";
import { createClient } from "@/lib/supabase/server";

export type FormState<V> = {
  error: string | null;
  values: V | null;
  ok: boolean;
};

export type DeleteState = {
  error: string | null;
};

export type PlaceValues = {
  name: string;
  coordinates: string;
  radius: string;
  active: boolean;
};

export type PolicyValues = {
  normal: string;
  weekend: string[];
  weekendOvertime: boolean;
  maxOpen: string;
  workStart: string;
  workEnd: string;
  lunch: string;
  countFrom: Record<CountFromDay, string>;
  overtimeDeductsLunch: boolean;
  note: string;
};

export type LeaveTypeValues = {
  code: string;
  nameEn: string;
  nameId: string;
  nameIt: string;
  offset: string;
  sort: string;
  active: boolean;
};

export type UserValues = {
  role: string;
  active: boolean;
  whatsapp: string;
};

export type AppReleaseValues = {
  minBuild: string;
  downloadUrl: string;
};

export type HolidayValues = {
  date: string;
  name: string;
  kind: string;
};

export type ImportKind = "national" | "collective" | "working";

export type HolidayImportItem = {
  date: string;
  name: string;
  kind: ImportKind;
  saved: boolean;
};

export type HolidayPreviewState = {
  error: string | null;
  year: string;
  items: HolidayImportItem[] | null;
  fetchedAt: number;
};

export type HolidayImportState = {
  error: string | null;
  result: { saved: number; removed: number } | null;
};

const holidaySource = "https://api-hari-libur.pages.dev/api";
const importKinds: ImportKind[] = ["national", "collective", "working"];
const countFromValues = ["work_start", "clock_in"];
const roles = ["driver", "director", "admin"];
const holidayKinds = ["national", "collective"];
const coordinatePattern = /^\s*(-?\d{1,3}(?:\.\d+)?)\s*[,;\s]\s*(-?\d{1,3}(?:\.\d+)?)\s*$/;
const normalPattern = /^\s*(\d{1,2})(?::([0-5]\d))?\s*$/;
const datePattern = /^\d{4}-\d{2}-\d{2}$/;
const leaveCodePattern = /^[a-z][a-z0-9_]{1,39}$/;
const timePattern = /^([01]\d|2[0-3]):[0-5]\d$/;

function settingsText(formData: FormData) {
  return getDictionary(resolveLocale(formData.get("lang"))).settings;
}

async function adminClient() {
  const supabase = await createClient();
  const staff = await lookupStaff(supabase);
  return staff.status === "ok" && canEdit(staff.user) ? supabase : null;
}

function rpcMessage(
  error: PostgrestError,
  known: Record<string, string>,
  t: ReturnType<typeof settingsText>,
): string {
  if (known[error.message]) {
    return known[error.message];
  }
  return error.code === "42501" ? t.errors.notAllowed : t.errors.failed;
}

function parseCoordinates(text: string): { lat: number; lng: number } | null {
  const match = coordinatePattern.exec(text);
  if (!match) {
    return null;
  }
  const lat = Number(match[1]);
  const lng = Number(match[2]);
  if (lat < -90 || lat > 90 || lng < -180 || lng > 180) {
    return null;
  }
  return { lat, lng };
}

function parseNormalMinutes(text: string): number | null | undefined {
  if (text.trim() === "") {
    return null;
  }
  const match = normalPattern.exec(text);
  if (!match) {
    return undefined;
  }
  const minutes = Number(match[1]) * 60 + Number(match[2] ?? 0);
  return minutes <= 1440 ? minutes : undefined;
}

export async function savePlace(
  _prev: FormState<PlaceValues>,
  formData: FormData,
): Promise<FormState<PlaceValues>> {
  const t = settingsText(formData);
  const id = String(formData.get("id") ?? "");
  const values: PlaceValues = {
    name: String(formData.get("name") ?? ""),
    coordinates: String(formData.get("coordinates") ?? ""),
    radius: String(formData.get("radius") ?? ""),
    active: id ? formData.get("active") === "on" : true,
  };
  const fail = (error: string): FormState<PlaceValues> => ({ error, values, ok: false });

  const name = values.name.trim();
  if (name.length < 1 || name.length > 80) {
    return fail(t.places.errors.name);
  }
  const point = parseCoordinates(values.coordinates);
  if (!point) {
    return fail(t.places.errors.coordinates);
  }
  const radius = Number(values.radius);
  if (!Number.isInteger(radius) || radius < 20 || radius > 2000) {
    return fail(t.places.errors.radius);
  }

  const supabase = await adminClient();
  if (!supabase) {
    return fail(t.errors.notAllowed);
  }

  const row = { name, lat: point.lat, lng: point.lng, radius_m: radius, is_active: values.active };
  const { data, error } = id
    ? await supabase.from("pickup_places").update(row).eq("id", id).select("id")
    : await supabase.from("pickup_places").insert(row).select("id");

  if (error) {
    return fail(rpcMessage(error, {}, t));
  }
  if (!data || data.length === 0) {
    return fail(t.errors.notAllowed);
  }

  refresh();
  return { error: null, values: null, ok: true };
}

export async function deletePlace(_prev: DeleteState, formData: FormData): Promise<DeleteState> {
  const t = settingsText(formData);
  const id = String(formData.get("id") ?? "");

  const supabase = await adminClient();
  if (!supabase || !id) {
    return { error: t.errors.notAllowed };
  }

  const { data, error } = await supabase.from("pickup_places").delete().eq("id", id).select("id");
  if (error) {
    return { error: rpcMessage(error, {}, t) };
  }
  if (!data || data.length === 0) {
    return { error: t.errors.notAllowed };
  }

  refresh();
  return { error: null };
}

export async function savePolicy(
  _prev: FormState<PolicyValues>,
  formData: FormData,
): Promise<FormState<PolicyValues>> {
  const t = settingsText(formData);
  const e = t.policies.errors;
  const values: PolicyValues = {
    normal: String(formData.get("normal") ?? ""),
    weekend: formData.getAll("weekend").map(String),
    weekendOvertime: formData.get("weekend_overtime") === "on",
    maxOpen: String(formData.get("max_open") ?? ""),
    workStart: String(formData.get("work_start") ?? ""),
    workEnd: String(formData.get("work_end") ?? ""),
    lunch: String(formData.get("lunch") ?? ""),
    countFrom: Object.fromEntries(
      countFromDays.map((day) => [day, String(formData.get(`count_from_${day}`) ?? "")]),
    ) as Record<CountFromDay, string>,
    overtimeDeductsLunch: formData.get("overtime_deducts_lunch") === "on",
    note: String(formData.get("note") ?? ""),
  };
  const fail = (error: string): FormState<PolicyValues> => ({ error, values, ok: false });

  const normal = parseNormalMinutes(values.normal);
  if (normal === undefined) {
    return fail(e.normal);
  }
  const weekend = values.weekend.map(Number);
  if (weekend.some((day) => !Number.isInteger(day) || day < 1 || day > 7)) {
    return fail(t.errors.failed);
  }
  const maxOpen = Number(values.maxOpen);
  if (!Number.isInteger(maxOpen) || maxOpen < 1 || maxOpen > 72) {
    return fail(e.maxOpen);
  }
  if (!timePattern.test(values.workStart) || !timePattern.test(values.workEnd)) {
    return fail(t.errors.failed);
  }
  if (values.workEnd <= values.workStart) {
    return fail(e.workHours);
  }
  const lunch = parseNormalMinutes(values.lunch);
  if (lunch === undefined || lunch === null || lunch > 240) {
    return fail(e.lunch);
  }
  if (countFromDays.some((day) => !countFromValues.includes(values.countFrom[day]))) {
    return fail(t.errors.failed);
  }
  const note = values.note.trim();
  if (note.length > 200) {
    return fail(e.note);
  }

  const supabase = await adminClient();
  if (!supabase) {
    return fail(t.errors.notAllowed);
  }

  const { error } = await supabase.rpc("add_work_policy", {
    p_normal_daily_minutes: normal,
    p_weekend_days: weekend,
    p_weekend_is_overtime: values.weekendOvertime,
    p_max_open_hours: maxOpen,
    p_note: note || null,
    p_work_start: values.workStart,
    p_work_end: values.workEnd,
    p_lunch_minutes: lunch,
    p_count_from_weekday: values.countFrom.weekday,
    p_count_from_weekend: values.countFrom.weekend,
    p_count_from_collective: values.countFrom.collective,
    p_count_from_national: values.countFrom.national,
    p_overtime_deducts_lunch: values.overtimeDeductsLunch,
  });

  if (error) {
    return fail(
      rpcMessage(error, { note_too_long: e.note, work_end_before_start: e.workHours, lunch_out_of_range: e.lunch }, t),
    );
  }

  refresh();
  return { error: null, values: null, ok: true };
}

export async function activatePolicy(_prev: DeleteState, formData: FormData): Promise<DeleteState> {
  const t = settingsText(formData);
  const id = String(formData.get("id") ?? "");

  const supabase = await adminClient();
  if (!supabase || !id) {
    return { error: t.errors.notAllowed };
  }

  const { error } = await supabase.rpc("activate_work_policy", { p_policy_id: id });
  if (error) {
    return { error: rpcMessage(error, {}, t) };
  }

  refresh();
  return { error: null };
}

export async function deletePolicy(_prev: DeleteState, formData: FormData): Promise<DeleteState> {
  const t = settingsText(formData);
  const id = String(formData.get("id") ?? "");

  const supabase = await adminClient();
  if (!supabase || !id) {
    return { error: t.errors.notAllowed };
  }

  const { error } = await supabase.rpc("delete_work_policy", { p_policy_id: id });
  if (error) {
    return { error: rpcMessage(error, { policy_already_effective: t.policies.errors.alreadyEffective }, t) };
  }

  refresh();
  return { error: null };
}

export async function saveUser(
  _prev: FormState<UserValues>,
  formData: FormData,
): Promise<FormState<UserValues>> {
  const t = settingsText(formData);
  const e = t.users.errors;
  const id = String(formData.get("id") ?? "");
  const values: UserValues = {
    role: String(formData.get("role") ?? ""),
    active: formData.get("active") === "on",
    whatsapp: String(formData.get("whatsapp") ?? ""),
  };
  const fail = (error: string): FormState<UserValues> => ({ error, values, ok: false });

  if (!id || !roles.includes(values.role)) {
    return fail(t.errors.failed);
  }
  const whatsapp = values.whatsapp.replace(/[\s+-]/g, "");
  if (whatsapp !== "" && !/^[1-9]\d{7,14}$/.test(whatsapp)) {
    return fail(e.whatsapp);
  }

  const supabase = await adminClient();
  if (!supabase) {
    return fail(t.errors.notAllowed);
  }

  const { error } = await supabase.rpc("update_staff_profile", {
    p_user_id: id,
    p_role: values.role,
    p_is_active: values.active,
    p_whatsapp_number: whatsapp || null,
  });

  if (error) {
    return fail(
      rpcMessage(
        error,
        { cannot_demote_self: e.self, last_admin: e.lastAdmin, invalid_whatsapp_number: e.whatsapp },
        t,
      ),
    );
  }

  refresh();
  return { error: null, values: null, ok: true };
}

export async function saveHoliday(
  _prev: FormState<HolidayValues>,
  formData: FormData,
): Promise<FormState<HolidayValues>> {
  const t = settingsText(formData);
  const e = t.holidays.errors;
  const values: HolidayValues = {
    date: String(formData.get("date") ?? ""),
    name: String(formData.get("name") ?? ""),
    kind: String(formData.get("kind") ?? ""),
  };
  const fail = (error: string): FormState<HolidayValues> => ({ error, values, ok: false });

  if (!datePattern.test(values.date)) {
    return fail(e.date);
  }
  const name = values.name.trim();
  if (name.length < 1 || name.length > 120) {
    return fail(e.name);
  }
  if (!holidayKinds.includes(values.kind)) {
    return fail(t.errors.failed);
  }

  const supabase = await adminClient();
  if (!supabase) {
    return fail(t.errors.notAllowed);
  }

  const { data, error } = await supabase
    .from("public_holidays")
    .insert({ holiday_date: values.date, name, kind: values.kind })
    .select("id");

  if (error) {
    return fail(error.code === "23505" ? e.taken : rpcMessage(error, {}, t));
  }
  if (!data || data.length === 0) {
    return fail(t.errors.notAllowed);
  }

  refresh();
  return { error: null, values: null, ok: true };
}

export async function deleteHoliday(_prev: DeleteState, formData: FormData): Promise<DeleteState> {
  const t = settingsText(formData);
  const id = String(formData.get("id") ?? "");

  const supabase = await adminClient();
  if (!supabase || !id) {
    return { error: t.errors.notAllowed };
  }

  const { data, error } = await supabase.from("public_holidays").delete().eq("id", id).select("id");
  if (error) {
    return { error: rpcMessage(error, {}, t) };
  }
  if (!data || data.length === 0) {
    return { error: t.errors.notAllowed };
  }

  refresh();
  return { error: null };
}

function parseHolidaySource(source: unknown, year: string): { date: string; name: string; kind: ImportKind }[] | null {
  if (!Array.isArray(source)) {
    return null;
  }
  const byDate = new Map<string, { date: string; names: string[]; national: boolean }>();
  for (const entry of source) {
    if (!entry || typeof entry !== "object") {
      return null;
    }
    const { date, name, is_national_holiday: national } = entry as Record<string, unknown>;
    if (typeof date !== "string" || !datePattern.test(date) || typeof name !== "string" || typeof national !== "boolean") {
      return null;
    }
    if (!date.startsWith(`${year}-`) || name.trim() === "") {
      continue;
    }
    const item = byDate.get(date) ?? { date, names: [], national: false };
    item.names.push(name.trim());
    item.national ||= national;
    byDate.set(date, item);
  }
  return [...byDate.values()]
    .sort((a, b) => a.date.localeCompare(b.date))
    .map((item) => ({
      date: item.date,
      name: [...new Set(item.names)].join(" / ").slice(0, 120),
      kind: item.national ? "national" : "collective",
    }));
}

export async function previewHolidays(
  _prev: HolidayPreviewState,
  formData: FormData,
): Promise<HolidayPreviewState> {
  const t = settingsText(formData);
  const e = t.holidays.errors;
  const year = String(formData.get("year") ?? "").trim();
  const fail = (error: string): HolidayPreviewState => ({ error, year, items: null, fetchedAt: Date.now() });

  if (!/^\d{4}$/.test(year) || Number(year) < 2000 || Number(year) > 2100) {
    return fail(e.year);
  }
  const supabase = await adminClient();
  if (!supabase) {
    return fail(t.errors.notAllowed);
  }

  let fetched: ReturnType<typeof parseHolidaySource> = null;
  try {
    const response = await fetch(`${holidaySource}?year=${year}`, {
      cache: "no-store",
      signal: AbortSignal.timeout(10_000),
    });
    if (response.ok) {
      fetched = parseHolidaySource(await response.json(), year);
    }
  } catch {
    fetched = null;
  }
  if (!fetched) {
    return fail(e.source);
  }

  const { data: saved, error } = await supabase
    .from("public_holidays")
    .select("holiday_date, name, kind")
    .gte("holiday_date", `${year}-01-01`)
    .lte("holiday_date", `${year}-12-31`)
    .returns<{ holiday_date: string; name: string; kind: "national" | "collective" }[]>();
  if (error) {
    return fail(rpcMessage(error, {}, t));
  }
  const savedByDate = new Map(saved.map((row) => [row.holiday_date, row]));

  return {
    error: null,
    year,
    fetchedAt: Date.now(),
    items: fetched.map((item) => {
      const existing = savedByDate.get(item.date);
      return existing
        ? { date: item.date, name: existing.name, kind: existing.kind, saved: true }
        : { ...item, saved: false };
    }),
  };
}

export async function saveImportedHolidays(
  _prev: HolidayImportState,
  formData: FormData,
): Promise<HolidayImportState> {
  const t = settingsText(formData);
  const e = t.holidays.errors;
  const dates = formData.getAll("date").map(String);
  const names = formData.getAll("name").map((name) => String(name).trim());
  const kinds = formData.getAll("kind").map(String);
  const fail = (error: string): HolidayImportState => ({ error, result: null });

  if (dates.length === 0 || dates.length > 100 || names.length !== dates.length || kinds.length !== dates.length) {
    return fail(e.invalidImport);
  }
  if (new Set(dates).size !== dates.length) {
    return fail(e.invalidImport);
  }
  for (let index = 0; index < dates.length; index += 1) {
    if (
      !datePattern.test(dates[index]) ||
      names[index].length < 1 ||
      names[index].length > 120 ||
      !importKinds.includes(kinds[index] as ImportKind)
    ) {
      return fail(e.invalidImport);
    }
  }

  const supabase = await adminClient();
  if (!supabase) {
    return fail(t.errors.notAllowed);
  }

  const keep = dates
    .map((date, index) => ({ holiday_date: date, name: names[index], kind: kinds[index] }))
    .filter((row) => row.kind !== "working");
  const working = dates.filter((_, index) => kinds[index] === "working");

  let saved = 0;
  if (keep.length > 0) {
    const { data, error } = await supabase
      .from("public_holidays")
      .upsert(keep, { onConflict: "holiday_date" })
      .select("id");
    if (error) {
      return fail(rpcMessage(error, {}, t));
    }
    if (!data || data.length !== keep.length) {
      return fail(t.errors.notAllowed);
    }
    saved = data.length;
  }

  let removed = 0;
  if (working.length > 0) {
    const { data, error } = await supabase.from("public_holidays").delete().in("holiday_date", working).select("id");
    if (error) {
      return fail(rpcMessage(error, {}, t));
    }
    removed = data?.length ?? 0;
  }

  refresh();
  return { error: null, result: { saved, removed } };
}

export async function setMenuVisible(_prev: DeleteState, formData: FormData): Promise<DeleteState> {
  const t = settingsText(formData);
  const key = String(formData.get("key") ?? "");
  const visible = formData.get("visible") === "true";

  if (!isPanelMenu(key)) {
    return { error: t.errors.failed };
  }

  const supabase = await adminClient();
  if (!supabase) {
    return { error: t.errors.notAllowed };
  }

  const { error } = await supabase.rpc("set_menu_visible", { p_menu_key: key, p_visible: visible });
  if (error) {
    return { error: rpcMessage(error, { last_visible_menu: t.menus.errors.lastVisible }, t) };
  }

  refresh();
  return { error: null };
}

export async function saveAppRelease(
  _prev: FormState<AppReleaseValues>,
  formData: FormData,
): Promise<FormState<AppReleaseValues>> {
  const t = settingsText(formData);
  const e = t.appRelease.errors;
  const values: AppReleaseValues = {
    minBuild: String(formData.get("min_build") ?? "").trim(),
    downloadUrl: String(formData.get("download_url") ?? "").trim(),
  };
  const fail = (error: string): FormState<AppReleaseValues> => ({ error, values, ok: false });

  if (!/^\d{1,7}$/.test(values.minBuild) || Number(values.minBuild) > 1_000_000) {
    return fail(e.build);
  }
  const minBuild = Number(values.minBuild);
  if (values.downloadUrl !== "" && !/^https:\/\/\S+$/.test(values.downloadUrl)) {
    return fail(e.url);
  }
  if (minBuild > 0 && values.downloadUrl === "") {
    return fail(e.urlRequired);
  }

  const supabase = await adminClient();
  if (!supabase) {
    return fail(t.errors.notAllowed);
  }

  const { error } = await supabase.rpc("set_app_release", {
    p_min_build_number: minBuild,
    p_download_url: values.downloadUrl || null,
  });
  if (error) {
    return fail(
      rpcMessage(
        error,
        { invalid_build_number: e.build, invalid_download_url: e.url, download_url_required: e.urlRequired },
        t,
      ),
    );
  }

  refresh();
  return { error: null, values: null, ok: true };
}

export async function setFeatureEnabled(_prev: DeleteState, formData: FormData): Promise<DeleteState> {
  const t = settingsText(formData);
  const key = String(formData.get("key") ?? "");
  const enabled = formData.get("enabled") === "true";

  if (!isAppFeature(key)) {
    return { error: t.errors.failed };
  }

  const supabase = await adminClient();
  if (!supabase) {
    return { error: t.errors.notAllowed };
  }

  const { error } = await supabase.rpc("set_feature_enabled", { p_feature_key: key, p_enabled: enabled });
  if (error) {
    return { error: rpcMessage(error, {}, t) };
  }

  refresh();
  return { error: null };
}

export async function saveLeaveType(
  _prev: FormState<LeaveTypeValues>,
  formData: FormData,
): Promise<FormState<LeaveTypeValues>> {
  const t = settingsText(formData);
  const e = t.leaveTypes.errors;
  const id = String(formData.get("id") ?? "");
  const values: LeaveTypeValues = {
    code: String(formData.get("code") ?? ""),
    nameEn: String(formData.get("name_en") ?? ""),
    nameId: String(formData.get("name_id") ?? ""),
    nameIt: String(formData.get("name_it") ?? ""),
    offset: String(formData.get("offset") ?? ""),
    sort: String(formData.get("sort") ?? ""),
    active: id ? formData.get("active") === "on" : true,
  };
  const fail = (error: string): FormState<LeaveTypeValues> => ({ error, values, ok: false });

  const code = values.code.trim().toLowerCase();
  if (!id && !leaveCodePattern.test(code)) {
    return fail(e.invalid_code);
  }
  const names = [values.nameEn, values.nameId, values.nameIt].map((name) => name.trim());
  if (names.some((name) => name.length < 1 || name.length > 60)) {
    return fail(e.name);
  }
  const offset = Number(values.offset);
  if (values.offset.trim() === "" || !Number.isInteger(offset) || offset < -30 || offset > 30) {
    return fail(e.offset_out_of_range);
  }
  const sort = values.sort.trim() === "" ? 0 : Number(values.sort);
  if (!Number.isInteger(sort) || sort < -100000 || sort > 100000) {
    return fail(e.sort);
  }

  const supabase = await adminClient();
  if (!supabase) {
    return fail(t.errors.notAllowed);
  }

  const known = {
    not_allowed: t.errors.notAllowed,
    missing_argument: e.missing_argument,
    offset_out_of_range: e.offset_out_of_range,
    invalid_code: e.invalid_code,
    duplicate_code: e.duplicate_code,
    not_found: e.not_found,
  };
  const { error } = id
    ? await supabase.rpc("update_leave_type", {
        p_leave_type_id: id,
        p_name_en: names[0],
        p_name_id: names[1],
        p_name_it: names[2],
        p_earliest_start_offset_days: offset,
        p_sort_order: sort,
        p_is_active: values.active,
      })
    : await supabase.rpc("add_leave_type", {
        p_code: code,
        p_name_en: names[0],
        p_name_id: names[1],
        p_name_it: names[2],
        p_earliest_start_offset_days: offset,
        p_sort_order: sort,
      });

  if (error) {
    return fail(rpcMessage(error, known, t));
  }

  refresh();
  return { error: null, values: null, ok: true };
}

export async function setLeaveRequirements(_prev: DeleteState, formData: FormData): Promise<DeleteState> {
  const t = settingsText(formData);
  const e = t.leaveTypes.errors;
  const id = String(formData.get("id") ?? "");
  const reasonRequired = formData.get("reason_required") === "true";
  const attachmentRequired = formData.get("attachment_required") === "true";
  if (!id) {
    return { error: e.not_found };
  }

  const supabase = await adminClient();
  if (!supabase) {
    return { error: t.errors.notAllowed };
  }

  const { error } = await supabase.rpc("set_leave_type_requirements", {
    p_leave_type_id: id,
    p_reason_required: reasonRequired,
    p_attachment_required: attachmentRequired,
  });
  if (error) {
    return {
      error: rpcMessage(
        error,
        { not_allowed: t.errors.notAllowed, missing_argument: e.missing_argument, not_found: e.not_found },
        t,
      ),
    };
  }

  refresh();
  return { error: null };
}
