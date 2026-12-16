"use server";

import type { PostgrestError } from "@supabase/supabase-js";
import { refresh } from "next/cache";
import { resolveLocale } from "@/i18n/config";
import { getDictionary } from "@/i18n/dictionary";
import { isAppFeature } from "@/lib/features";
import { isPanelMenu } from "@/lib/menus";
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
  effectiveFrom: string;
  normal: string;
  weekend: string[];
  weekendOvertime: boolean;
  maxOpen: string;
  workStart: string;
  workEnd: string;
  note: string;
};

export type UserValues = {
  role: string;
  active: boolean;
  whatsapp: string;
};

export type HolidayValues = {
  date: string;
  name: string;
  kind: string;
};

const roles = ["driver", "director", "admin"];
const holidayKinds = ["national", "collective"];
const coordinatePattern = /^\s*(-?\d{1,3}(?:\.\d+)?)\s*[,;\s]\s*(-?\d{1,3}(?:\.\d+)?)\s*$/;
const normalPattern = /^\s*(\d{1,2})(?::([0-5]\d))?\s*$/;
const datePattern = /^\d{4}-\d{2}-\d{2}$/;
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
    effectiveFrom: String(formData.get("effective_from") ?? ""),
    normal: String(formData.get("normal") ?? ""),
    weekend: formData.getAll("weekend").map(String),
    weekendOvertime: formData.get("weekend_overtime") === "on",
    maxOpen: String(formData.get("max_open") ?? ""),
    workStart: String(formData.get("work_start") ?? ""),
    workEnd: String(formData.get("work_end") ?? ""),
    note: String(formData.get("note") ?? ""),
  };
  const fail = (error: string): FormState<PolicyValues> => ({ error, values, ok: false });

  if (!datePattern.test(values.effectiveFrom)) {
    return fail(e.date);
  }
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
  const note = values.note.trim();
  if (note.length > 200) {
    return fail(e.note);
  }

  const supabase = await adminClient();
  if (!supabase) {
    return fail(t.errors.notAllowed);
  }

  const { error } = await supabase.rpc("add_work_policy", {
    p_effective_from: values.effectiveFrom,
    p_normal_daily_minutes: normal,
    p_weekend_days: weekend,
    p_weekend_is_overtime: values.weekendOvertime,
    p_max_open_hours: maxOpen,
    p_note: note || null,
    p_work_start: values.workStart,
    p_work_end: values.workEnd,
  });

  if (error) {
    return fail(
      rpcMessage(error, { effective_from_in_past: e.date, effective_from_taken: e.taken, note_too_long: e.note, work_end_before_start: e.workHours }, t),
    );
  }

  refresh();
  return { error: null, values: null, ok: true };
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
