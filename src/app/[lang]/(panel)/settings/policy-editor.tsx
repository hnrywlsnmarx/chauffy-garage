"use client";

import { useActionState } from "react";
import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries/en";
import { formatWeekday } from "@/lib/format";
import { savePolicy, type FormState, type PolicyValues } from "./actions";
import { checkboxClass, FormFooter, hintClass, inputClass, labelClass } from "./form-ui";

const initial: FormState<PolicyValues> = { error: null, values: null, ok: false };

const isoDays = [1, 2, 3, 4, 5, 6, 7];

export function PolicyForm({
  locale,
  labels,
  today,
  defaults,
}: {
  locale: Locale;
  labels: Dictionary["settings"];
  today: string;
  defaults: { weekend: number[]; weekendOvertime: boolean; maxOpen: number; workStart: string; workEnd: string };
}) {
  const [state, action, pending] = useActionState(savePolicy, initial);
  const values = state.values;
  const p = labels.policies;
  const weekend = values ? values.weekend.map(Number) : defaults.weekend;

  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="lang" value={locale} />
      <p className="text-sm text-stone-500">{p.formHint}</p>

      <div className="grid gap-3 sm:grid-cols-3">
        <label className={labelClass}>
          <span className="block">{p.effectiveFrom}</span>
          <input
            name="effective_from"
            type="date"
            required
            min={today}
            defaultValue={values?.effectiveFrom ?? today}
            className={`${inputClass} tabular-nums`}
          />
        </label>
        <label className={labelClass}>
          <span className="block">{p.normalDaily}</span>
          <input
            name="normal"
            inputMode="numeric"
            placeholder="8:00"
            defaultValue={values?.normal ?? ""}
            className={`${inputClass} tabular-nums`}
          />
          <span className={hintClass}>{p.normalHint}</span>
        </label>
        <label className={labelClass}>
          <span className="block">{p.maxOpenHours}</span>
          <input
            name="max_open"
            type="number"
            required
            min={1}
            max={72}
            step={1}
            defaultValue={values?.maxOpen ?? String(defaults.maxOpen)}
            className={`${inputClass} tabular-nums`}
          />
          <span className={hintClass}>{p.maxOpenHint}</span>
        </label>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <label className={labelClass}>
          <span className="block">{p.workStart}</span>
          <input
            name="work_start"
            type="time"
            required
            defaultValue={values?.workStart ?? defaults.workStart}
            className={`${inputClass} tabular-nums`}
          />
        </label>
        <label className={labelClass}>
          <span className="block">{p.workEnd}</span>
          <input
            name="work_end"
            type="time"
            required
            defaultValue={values?.workEnd ?? defaults.workEnd}
            className={`${inputClass} tabular-nums`}
          />
        </label>
        <p className={`${hintClass} self-end pb-2`}>{p.workHoursHint}</p>
      </div>

      <fieldset className="space-y-2">
        <legend className="text-sm font-medium text-stone-700">{p.weekendDays}</legend>
        <div className="flex flex-wrap gap-x-4 gap-y-2">
          {isoDays.map((day) => (
            <label key={day} className="flex items-center gap-2 text-sm text-stone-700">
              <input
                type="checkbox"
                name="weekend"
                value={day}
                defaultChecked={weekend.includes(day)}
                className={checkboxClass}
              />
              {formatWeekday(day, locale)}
            </label>
          ))}
        </div>
        <label className="flex items-center gap-2 pt-1 text-sm text-stone-700">
          <input
            type="checkbox"
            name="weekend_overtime"
            defaultChecked={values ? values.weekendOvertime : defaults.weekendOvertime}
            className={checkboxClass}
          />
          {p.weekendIsOvertime}
        </label>
      </fieldset>

      <label className={`${labelClass} block`}>
        <span className="block">{p.note}</span>
        <input name="note" maxLength={200} defaultValue={values?.note ?? ""} className={inputClass} />
      </label>

      <FormFooter
        pending={pending}
        submit={p.submit}
        saving={labels.saving}
        saved={labels.saved}
        error={state.error}
        ok={state.ok}
      />
    </form>
  );
}
