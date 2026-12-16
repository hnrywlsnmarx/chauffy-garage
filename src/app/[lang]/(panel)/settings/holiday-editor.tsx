"use client";

import { useActionState } from "react";
import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries/en";
import { saveHoliday, type FormState, type HolidayValues } from "./actions";
import { FormFooter, inputClass, labelClass } from "./form-ui";

const initial: FormState<HolidayValues> = { error: null, values: null, ok: false };

export function HolidayForm({ locale, labels }: { locale: Locale; labels: Dictionary["settings"] }) {
  const [state, action, pending] = useActionState(saveHoliday, initial);
  const values = state.values;
  const h = labels.holidays;

  return (
    <form action={action} className="space-y-3">
      <input type="hidden" name="lang" value={locale} />
      <div className="grid gap-3 sm:grid-cols-[1fr_2fr_1fr]">
        <label className={labelClass}>
          <span className="block">{h.date}</span>
          <input
            name="date"
            type="date"
            required
            defaultValue={values?.date ?? ""}
            className={`${inputClass} tabular-nums`}
          />
        </label>
        <label className={labelClass}>
          <span className="block">{h.name}</span>
          <input name="name" required maxLength={120} defaultValue={values?.name ?? ""} className={inputClass} />
        </label>
        <label className={labelClass}>
          <span className="block">{h.kind}</span>
          <select name="kind" defaultValue={values?.kind ?? "national"} className={inputClass}>
            <option value="national">{h.kinds.national}</option>
            <option value="collective">{h.kinds.collective}</option>
          </select>
        </label>
      </div>
      <FormFooter
        pending={pending}
        submit={h.add}
        saving={labels.saving}
        saved={labels.saved}
        error={state.error}
        ok={state.ok}
      />
    </form>
  );
}
