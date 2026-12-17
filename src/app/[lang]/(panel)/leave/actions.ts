"use server";

import { refresh } from "next/cache";
import { resolveLocale } from "@/i18n/config";
import { getDictionary } from "@/i18n/dictionary";
import { canCancelLeave, lookupStaff } from "@/lib/staff";
import { createClient } from "@/lib/supabase/server";

export type CancelLeaveState = {
  error: string | null;
  ok: boolean;
};

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function cancelLeave(_prev: CancelLeaveState, formData: FormData): Promise<CancelLeaveState> {
  const e = getDictionary(resolveLocale(formData.get("lang"))).leave.errors;
  const id = String(formData.get("id") ?? "");
  const reason = String(formData.get("reason") ?? "").trim();
  const fail = (error: string): CancelLeaveState => ({ error, ok: false });

  if (!uuidPattern.test(id)) {
    return fail(e.not_found);
  }
  if (reason.length > 500) {
    return fail(e.reason_too_long);
  }

  const supabase = await createClient();
  const staff = await lookupStaff(supabase);
  if (staff.status !== "ok" || !canCancelLeave(staff.user)) {
    return fail(e.not_allowed);
  }

  const { error } = await supabase.rpc("cancel_leave_request", {
    p_request_id: id,
    p_reason: reason === "" ? null : reason,
  });
  if (error) {
    const known: Record<string, string> = {
      not_allowed: e.not_allowed,
      missing_argument: e.missing_argument,
      reason_too_long: e.reason_too_long,
      not_found: e.not_found,
    };
    return fail(known[error.message] ?? (error.code === "42501" ? e.not_allowed : e.failed));
  }

  refresh();
  return { error: null, ok: true };
}

export type AttachmentLink = { url: string; mime: string | null; error: null } | { url: null; mime: null; error: string };

export async function attachmentLink(lang: string, id: string): Promise<AttachmentLink> {
  const e = getDictionary(resolveLocale(lang)).leave.attachment.errors;
  const fail = (error: string): AttachmentLink => ({ url: null, mime: null, error });
  if (!uuidPattern.test(id)) {
    return fail(e.not_found);
  }

  const supabase = await createClient();
  const staff = await lookupStaff(supabase);
  if (staff.status !== "ok") {
    return fail(e.not_allowed);
  }

  const { data, error } = await supabase
    .from("leave_log")
    .select("attachment_path, attachment_mime")
    .eq("id", id)
    .maybeSingle<{ attachment_path: string | null; attachment_mime: string | null }>();
  if (error || !data?.attachment_path) {
    return fail(e.not_found);
  }

  const signed = await supabase.storage.from("leave-attachments").createSignedUrl(data.attachment_path, 300);
  if (signed.error || !signed.data?.signedUrl) {
    return fail(e.failed);
  }
  return { url: signed.data.signedUrl, mime: data.attachment_mime, error: null };
}
