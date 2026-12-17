import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { cache } from "react";
import { redirect } from "next/navigation";
import { io } from "next/cache";
import { localePath } from "@/i18n/config";
import { currentLocale } from "@/i18n/dictionary";
import { requireStaff } from "@/lib/auth";
import { isPanelMenu, menuHref, panelMenus, type NavKey, type PanelMenu } from "@/lib/menus";
import { canEdit, type StaffUser } from "@/lib/staff";
import { createClient } from "@/lib/supabase/server";

export type MenuVisibility = Record<PanelMenu, boolean>;

export async function fetchMenuVisibility(supabase: SupabaseClient): Promise<MenuVisibility> {
  const { data, error } = await supabase
    .from("menu_settings")
    .select("menu_key, is_visible")
    .returns<{ menu_key: string; is_visible: boolean }[]>();
  if (error) {
    throw new Error(`menu_settings failed: ${error.message}`);
  }
  const visibility = Object.fromEntries(panelMenus.map((menu) => [menu, true])) as MenuVisibility;
  for (const row of data) {
    if (isPanelMenu(row.menu_key)) {
      visibility[row.menu_key] = row.is_visible;
    }
  }
  return visibility;
}

export const menuVisibility = cache(async (): Promise<MenuVisibility> => {
  await io();
  return fetchMenuVisibility(await createClient());
});

export function navKeys(visibility: MenuVisibility, user: StaffUser): NavKey[] {
  const keys: NavKey[] = [...panelMenus.filter((menu) => visibility[menu]), "leave"];
  return canEdit(user) ? [...keys, "settings"] : keys;
}

export function homePath(visibility: MenuVisibility, user: StaffUser): string {
  const first = navKeys(visibility, user)[0];
  return first ? menuHref[first] : "/no-access";
}

export async function requireMenu(menu: PanelMenu): Promise<{ user: StaffUser; visibility: MenuVisibility }> {
  const user = await requireStaff();
  const visibility = await menuVisibility();
  if (!visibility[menu]) {
    redirect(localePath(await currentLocale(), homePath(visibility, user)));
  }
  return { user, visibility };
}
