"use client";

import { useActionState } from "react";
import type { Locale } from "@/i18n/config";
import type { AppFeature } from "@/lib/features";
import { setFeatureEnabled, type DeleteState } from "./actions";

const initial: DeleteState = { error: null };

export function FeatureToggleForm({
  locale,
  feature,
  enabled,
  labels,
}: {
  locale: Locale;
  feature: AppFeature;
  enabled: boolean;
  labels: { hide: string; show: string; saving: string };
}) {
  const [state, action, pending] = useActionState(setFeatureEnabled, initial);

  return (
    <form action={action} className="flex flex-wrap items-center justify-end gap-3">
      <input type="hidden" name="lang" value={locale} />
      <input type="hidden" name="key" value={feature} />
      <input type="hidden" name="enabled" value={enabled ? "false" : "true"} />
      {state.error && (
        <p role="alert" className="rounded-lg bg-red-50 px-3 py-1.5 text-sm text-red-700">
          {state.error}
        </p>
      )}
      <button
        type="submit"
        disabled={pending}
        className={`rounded-lg px-3 py-1.5 text-sm font-semibold disabled:opacity-60 ${
          enabled
            ? "border border-slate-300 bg-white text-slate-700 hover:bg-slate-100"
            : "bg-accent text-on-accent hover:bg-accent-hover"
        }`}
      >
        {pending ? labels.saving : enabled ? labels.hide : labels.show}
      </button>
    </form>
  );
}
