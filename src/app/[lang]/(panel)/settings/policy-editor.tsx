"use client";

import { useActionState } from "react";
import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries/en";
import { formatWeekday } from "@/lib/format";
import { countFromDays, type CountFrom, type CountFromDay } from "@/lib/count-from";
import { activatePolicy, savePolicy, type DeleteState, type FormState, type PolicyValues } from "./actions";
import { checkboxClass, FormFooter, hintClass, inputClass, labelClass } from "./form-ui";

const initial: FormState<PolicyValues> = { error: null, values: null, ok: false };

const isoDays = [1, 2, 3, 4, 5, 6, 7];

export function PolicyForm({
  locale,
  labels,
  defaults,
}: {
  locale: Locale;
  labels: Dictionary["settings"];
  defaults: {
    weekend: number[];
    weekendOvertime: boolean;
    maxOpen: number;
    workStart: string;
    workEnd: string;
    lunch: string;
    countFrom: Record<CountFromDay, CountFrom>;
    overtimeDeductsLunch: boolean;
  };
}) {
  const [state, action, pending] = useActionState(savePolicy, initial);
  const values = state.values;
  const p = labels.policies;
  const weekend = values ? values.weekend.map(Number) : defaults.weekend;

  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="lang" value={locale} />
      <p className="text-sm text-slate-500">{p.formHint}</p>

      <div className="grid gap-3 sm:grid-cols-2">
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
        <label className={labelClass}>
          <span className="block">{p.lunch}</span>
          <input
            name="lunch"
            inputMode="numeric"
            required
            placeholder="1:00"
            defaultValue={values?.lunch ?? defaults.lunch}
            className={`${inputClass} tabular-nums`}
          />
          <span className={hintClass}>{p.lunchHint}</span>
        </label>
      </div>
      <p className={hintClass}>{p.workHoursHint}</p>

      <div className="space-y-1">
        <label className="flex items-center gap-2 text-sm text-slate-700">
          <input
            type="checkbox"
            name="overtime_deducts_lunch"
            defaultChecked={values ? values.overtimeDeductsLunch : defaults.overtimeDeductsLunch}
            className={checkboxClass}
          />
          {p.overtimeDeductsLunch}
        </label>
        <span className={hintClass}>{p.overtimeDeductsLunchHint}</span>
      </div>

      <fieldset className="space-y-2">
        <legend className="text-sm font-medium text-slate-700">{p.countFrom.title}</legend>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {countFromDays.map((day) => (
            <label key={day} className={labelClass}>
              <span className="block">{p.countFrom[day]}</span>
              <select
                name={`count_from_${day}`}
                defaultValue={values?.countFrom[day] ?? defaults.countFrom[day]}
                className={inputClass}
              >
                <option value="work_start">{p.countFrom.options.work_start}</option>
                <option value="clock_in">{p.countFrom.options.clock_in}</option>
              </select>
            </label>
          ))}
        </div>
        <span className={hintClass}>{p.countFrom.hint}</span>
      </fieldset>

      <fieldset className="space-y-2">
        <legend className="text-sm font-medium text-slate-700">{p.weekendDays}</legend>
        <div className="flex flex-wrap gap-x-4 gap-y-2">
          {isoDays.map((day) => (
            <label key={day} className="flex items-center gap-2 text-sm text-slate-700">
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
        <label className="flex items-center gap-2 pt-1 text-sm text-slate-700">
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

const initialToggle: DeleteState = { error: null };

export function PolicyToggleForm({
  locale,
  id,
  active,
  labels,
}: {
  locale: Locale;
  id: string;
  active: boolean;
  labels: { active: string; inactive: string; confirm: string; saving: string };
}) {
  const [state, action, pending] = useActionState(activatePolicy, initialToggle);

  return (
    <form
      action={action}
      onSubmit={(event) => {
        if (!window.confirm(labels.confirm)) {
          event.preventDefault();
        }
      }}
      className="space-y-1"
    >
      <input type="hidden" name="lang" value={locale} />
      <input type="hidden" name="id" value={id} />
      <button
        type="submit"
        role="switch"
        aria-checked={active}
        disabled={active || pending}
        className="flex items-center gap-2 text-sm font-medium text-slate-700 disabled:cursor-default"
      >
        <span
          className={`relative inline-flex h-5 w-9 shrink-0 rounded-full transition-colors ${
            active ? "bg-emerald-600" : "bg-slate-300"
          } ${pending ? "opacity-60" : ""}`}
        >
          <span
            className={`absolute top-0.5 size-4 rounded-full bg-white shadow transition-all ${
              active ? "left-[18px]" : "left-0.5"
            }`}
          />
        </span>
        {pending ? labels.saving : active ? labels.active : labels.inactive}
      </button>
      {state.error && (
        <p role="alert" className="rounded-lg bg-red-50 px-2 py-1 text-xs text-red-700">
          {state.error}
        </p>
      )}
    </form>
  );
}
