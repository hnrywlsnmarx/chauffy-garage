import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { io } from "next/cache";
import { localePath } from "@/i18n/config";
import { currentLocale } from "@/i18n/dictionary";
import { createClient } from "@/lib/supabase/server";
import { lookupStaff, type StaffUser } from "@/lib/staff";

export const requireStaff = cache(async (): Promise<StaffUser> => {
  await io();
  const locale = await currentLocale();
  const supabase = await createClient();
  const result = await lookupStaff(supabase);

  if (result.status === "signed-out") {
    redirect(localePath(locale, "/login"));
  }
  if (result.status === "denied") {
    redirect(localePath(locale, "/no-access"));
  }
  return result.user;
});
