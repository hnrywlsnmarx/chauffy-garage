"use server";

import { redirect } from "next/navigation";
import { defaultLocale, hasLocale, localePath } from "@/i18n/config";
import { getDictionary } from "@/i18n/dictionary";
import { createClient } from "@/lib/supabase/server";

export type LoginState = { error: string | null };

export async function signIn(_prev: LoginState, formData: FormData): Promise<LoginState> {
  const rawLocale = String(formData.get("lang") ?? "");
  const locale = hasLocale(rawLocale) ? rawLocale : defaultLocale;
  const t = getDictionary(locale);
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  const fallback = localePath(locale, "/dashboard");
  const next = String(formData.get("next") ?? fallback);

  if (!email || !password) {
    return { error: t.login.missing };
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });

  if (error) {
    return { error: t.login.invalid };
  }

  redirect(next.startsWith("/") && !next.startsWith("//") ? next : fallback);
}
