import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";

export type StaffRole = "director" | "admin";

export type StaffUser = {
  id: string;
  email: string;
  name: string;
  role: StaffRole;
};

export type StaffLookup =
  | { status: "signed-out" }
  | { status: "denied" }
  | { status: "ok"; user: StaffUser };

export async function lookupStaff(supabase: SupabaseClient): Promise<StaffLookup> {
  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims;
  if (!claims) {
    return { status: "signed-out" };
  }

  const { data: profile, error } = await supabase
    .from("profiles")
    .select("full_name, role, is_active")
    .eq("id", claims.sub)
    .maybeSingle();

  if (error) {
    throw new Error(`profile lookup failed: ${error.message}`);
  }
  if (!profile || !profile.is_active || (profile.role !== "director" && profile.role !== "admin")) {
    return { status: "denied" };
  }

  return {
    status: "ok",
    user: {
      id: claims.sub,
      email: typeof claims.email === "string" ? claims.email : "",
      name: profile.full_name ?? "",
      role: profile.role,
    },
  };
}

export function canEdit(user: StaffUser): boolean {
  return user.role === "admin";
}

export function canCancelLeave(user: StaffUser): boolean {
  return user.role === "director" || user.role === "admin";
}
