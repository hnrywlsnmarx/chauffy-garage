import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";

// Supabase client untuk Server Component, Server Action, dan Route Handler.
// Selalu bikin client baru per request, jangan disimpan di variabel global.
export async function createClient() {
  const cookieStore = await cookies();

  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      global: { headers: { "x-chauffy-client": "panel" } },
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options),
            );
          } catch {
            // Dipanggil dari Server Component (cookie read-only).
            // Aman diabaikan karena proxy.ts yang me-refresh session.
          }
        },
      },
    },
  );
}
