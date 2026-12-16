"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { defaultLocale, hasLocale, localeCookie, localePath, type Locale } from "@/i18n/config";
import { createClient } from "@/lib/supabase/server";

function localeFrom(value: FormDataEntryValue | string | null): Locale {
  const text = typeof value === "string" ? value : null;
  return hasLocale(text) ? text : defaultLocale;
}

export async function signOut(formData: FormData) {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect(localePath(localeFrom(formData.get("lang")), "/login"));
}

export async function setLanguage(value: string): Promise<void> {
  const locale = localeFrom(value);
  const store = await cookies();
  store.set(localeCookie, locale, { path: "/", maxAge: 60 * 60 * 24 * 365, sameSite: "lax" });

  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (data?.claims) {
    await supabase.rpc("set_my_language", { p_language: locale });
  }
}
