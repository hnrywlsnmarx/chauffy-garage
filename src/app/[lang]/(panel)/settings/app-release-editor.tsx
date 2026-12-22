"use client";

import { useActionState } from "react";
import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries/en";
import { saveAppRelease, type AppReleaseValues, type FormState } from "./actions";
import { FormFooter, hintClass, inputClass, labelClass } from "./form-ui";

const initial: FormState<AppReleaseValues> = { error: null, values: null, ok: false };

export function AppReleaseForm({
  locale,
  labels,
  current,
}: {
  locale: Locale;
  labels: Dictionary["settings"];
  current: { minBuild: number; downloadUrl: string | null };
}) {
  const [state, action, pending] = useActionState(saveAppRelease, initial);
  const values = state.values;
  const r = labels.appRelease;

  return (
    <form action={action} className="space-y-3">
      <input type="hidden" name="lang" value={locale} />
      <div className="grid gap-3 sm:grid-cols-[1fr_3fr]">
        <label className={labelClass}>
          <span className="block">{r.minBuild}</span>
          <input
            name="min_build"
            inputMode="numeric"
            required
            defaultValue={values?.minBuild ?? String(current.minBuild)}
            className={`${inputClass} tabular-nums`}
          />
          <span className={hintClass}>{r.minBuildHint}</span>
        </label>
        <label className={labelClass}>
          <span className="block">{r.downloadUrl}</span>
          <input
            name="download_url"
            type="url"
            placeholder="https://"
            defaultValue={values?.downloadUrl ?? current.downloadUrl ?? ""}
            className={inputClass}
          />
          <span className={hintClass}>{r.downloadUrlHint}</span>
        </label>
      </div>
      <FormFooter
        pending={pending}
        submit={labels.save}
        saving={labels.saving}
        saved={labels.saved}
        error={state.error}
        ok={state.ok}
      />
    </form>
  );
}
