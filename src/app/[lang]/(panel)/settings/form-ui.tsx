"use client";

import { useActionState } from "react";
import type { Locale } from "@/i18n/config";
import type { DeleteState } from "./actions";

export const inputClass =
  "w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm outline-none focus:border-amber-500 focus:ring-2 focus:ring-amber-500/20 disabled:bg-stone-100 disabled:text-stone-500";

export const labelClass = "space-y-1.5 text-sm font-medium text-stone-700";

export const hintClass = "block text-xs font-normal text-stone-500";

export const checkboxClass = "size-4 accent-amber-600";

export function FormFooter({
  pending,
  submit,
  saving,
  saved,
  error,
  ok,
}: {
  pending: boolean;
  submit: string;
  saving: string;
  saved: string;
  error: string | null;
  ok: boolean;
}) {
  return (
    <div className="flex flex-wrap items-center gap-3">
      <button
        type="submit"
        disabled={pending}
        className="rounded-lg bg-stone-900 px-3 py-2 text-sm font-semibold text-white hover:bg-stone-800 disabled:opacity-60"
      >
        {pending ? saving : submit}
      </button>
      {error && (
        <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
          {error}
        </p>
      )}
      {ok && !pending && <p className="text-sm text-emerald-700">{saved}</p>}
    </div>
  );
}

const initialDelete: DeleteState = { error: null };

export function ConfirmDeleteForm({
  action,
  locale,
  id,
  labels,
}: {
  action: (prev: DeleteState, formData: FormData) => Promise<DeleteState>;
  locale: Locale;
  id: string;
  labels: { delete: string; deleting: string; confirm: string };
}) {
  const [state, formAction, pending] = useActionState(action, initialDelete);

  return (
    <form
      action={formAction}
      onSubmit={(event) => {
        if (!window.confirm(labels.confirm)) {
          event.preventDefault();
        }
      }}
      className="flex flex-wrap items-center gap-3"
    >
      <input type="hidden" name="lang" value={locale} />
      <input type="hidden" name="id" value={id} />
      <button
        type="submit"
        disabled={pending}
        className="rounded-lg border border-red-200 bg-white px-3 py-1.5 text-sm font-semibold text-red-700 hover:bg-red-50 disabled:opacity-60"
      >
        {pending ? labels.deleting : labels.delete}
      </button>
      {state.error && (
        <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
          {state.error}
        </p>
      )}
    </form>
  );
}
