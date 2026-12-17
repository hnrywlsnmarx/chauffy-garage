"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries/en";
import { cancelLeave, type CancelLeaveState } from "./actions";

const initial: CancelLeaveState = { error: null, ok: false };

export function CancelLeaveButton({
  id,
  locale,
  summary,
  labels,
}: {
  id: string;
  locale: Locale;
  summary: string;
  labels: Dictionary["leave"]["cancel"];
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [state, action, pending] = useActionState(cancelLeave, initial);
  const [reason, setReason] = useState("");

  useEffect(() => {
    if (state.ok) {
      dialog.current?.close();
    }
  }, [state]);

  return (
    <>
      <button
        type="button"
        onClick={() => dialog.current?.showModal()}
        className="rounded-lg border border-red-200 bg-white px-3 py-1.5 text-sm font-semibold text-red-700 hover:bg-red-50"
      >
        {labels.button}
      </button>
      <dialog
        ref={dialog}
        className="m-auto w-[calc(100%-2rem)] max-w-md rounded-2xl border border-slate-200 bg-white p-0 text-slate-900 shadow-xl backdrop:bg-black/50"
      >
        <form action={action} className="space-y-4 p-5">
          <input type="hidden" name="lang" value={locale} />
          <input type="hidden" name="id" value={id} />
          <div>
            <h2 className="text-base font-semibold text-slate-900">{labels.title}</h2>
            <p className="mt-1 text-sm text-slate-600">{summary}</p>
            <p className="mt-2 text-xs text-slate-500">{labels.notice}</p>
          </div>
          <label className="block space-y-1.5 text-sm font-medium text-slate-700">
            <span className="block">{labels.reason}</span>
            <textarea
              name="reason"
              rows={3}
              maxLength={500}
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              placeholder={labels.reasonPlaceholder}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-normal outline-none focus:border-accent focus:ring-2 focus:ring-accent/20"
            />
            <span className="block text-right text-xs font-normal text-slate-500 tabular-nums">
              {reason.length}/500
            </span>
          </label>
          {state.error && (
            <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
              {state.error}
            </p>
          )}
          <div className="flex flex-wrap justify-end gap-2">
            <button
              type="button"
              onClick={() => dialog.current?.close()}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-100"
            >
              {labels.back}
            </button>
            <button
              type="submit"
              disabled={pending}
              className="rounded-lg bg-red-600 px-3 py-2 text-sm font-semibold text-on-accent hover:bg-red-500 disabled:opacity-60"
            >
              {pending ? labels.cancelling : labels.confirm}
            </button>
          </div>
        </form>
      </dialog>
    </>
  );
}
