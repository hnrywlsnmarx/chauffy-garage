"use client";

import { useActionState, useState } from "react";
import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries/en";
import { describeOffset } from "@/lib/leave-offset";
import { saveLeaveType, setLeaveRequirements, type DeleteState, type FormState, type LeaveTypeValues } from "./actions";
import { checkboxClass, FormFooter, hintClass, inputClass, labelClass } from "./form-ui";

export type LeaveType = {
  id: string;
  code: string;
  name_en: string;
  name_id: string;
  name_it: string;
  earliest_start_offset_days: number;
  sort_order: number;
  is_active: boolean;
  reason_required: boolean;
  attachment_required: boolean;
  created_at: string;
  updated_at: string;
};

const initial: FormState<LeaveTypeValues> = { error: null, values: null, ok: false };

export function LeaveTypeForm({
  locale,
  labels,
  today,
  leaveType,
}: {
  locale: Locale;
  labels: Dictionary["settings"];
  today: string;
  leaveType?: LeaveType;
}) {
  const [state, action, pending] = useActionState(saveLeaveType, initial);
  const values = state.values;
  const l = labels.leaveTypes;
  const [offset, setOffset] = useState(values?.offset ?? String(leaveType?.earliest_start_offset_days ?? 0));
  const parsed = Number(offset);
  const valid = offset.trim() !== "" && Number.isInteger(parsed) && parsed >= -30 && parsed <= 30;

  return (
    <form action={action} className="space-y-3">
      <input type="hidden" name="lang" value={locale} />
      {leaveType && <input type="hidden" name="id" value={leaveType.id} />}

      <div className="grid gap-3 sm:grid-cols-3">
        {(["en", "id", "it"] as const).map((lang) => (
          <label key={lang} className={labelClass}>
            <span className="block">{l.names[lang]}</span>
            <input
              name={`name_${lang}`}
              required
              maxLength={60}
              defaultValue={
                values?.[lang === "en" ? "nameEn" : lang === "id" ? "nameId" : "nameIt"] ??
                leaveType?.[`name_${lang}`] ??
                ""
              }
              className={inputClass}
            />
          </label>
        ))}
      </div>

      <div className="grid gap-3 sm:grid-cols-[1fr_1fr_1fr]">
        <label className={labelClass}>
          <span className="block">{l.code}</span>
          {leaveType ? (
            <input value={leaveType.code} disabled readOnly className={`${inputClass} font-mono`} />
          ) : (
            <input
              name="code"
              required
              maxLength={40}
              pattern="[a-z][a-z0-9_]{1,39}"
              placeholder="annual"
              defaultValue={values?.code ?? ""}
              className={`${inputClass} font-mono`}
            />
          )}
          <span className={hintClass}>{leaveType ? l.codeLocked : l.codeHint}</span>
        </label>
        <label className={labelClass}>
          <span className="block">{l.offset}</span>
          <input
            name="offset"
            type="number"
            required
            min={-30}
            max={30}
            step={1}
            value={offset}
            onChange={(event) => setOffset(event.target.value)}
            className={`${inputClass} tabular-nums`}
          />
          <span className={hintClass}>
            {valid ? describeOffset(parsed, today, l.offsetText, locale) : l.errors.offset_out_of_range}
          </span>
        </label>
        <label className={labelClass}>
          <span className="block">{l.sort}</span>
          <input
            name="sort"
            type="number"
            step={1}
            defaultValue={values?.sort ?? String(leaveType?.sort_order ?? 0)}
            className={`${inputClass} tabular-nums`}
          />
          <span className={hintClass}>{l.sortHint}</span>
        </label>
      </div>
      <p className={hintClass}>{l.offsetHint}</p>

      {leaveType && (
        <label className="flex items-start gap-2 text-sm text-slate-700">
          <input
            type="checkbox"
            name="active"
            defaultChecked={values ? values.active : leaveType.is_active}
            className={`${checkboxClass} mt-0.5`}
          />
          <span>
            {l.active}
            <span className={hintClass}>{l.activeHint}</span>
          </span>
        </label>
      )}

      <FormFooter
        pending={pending}
        submit={leaveType ? labels.save : l.add}
        saving={labels.saving}
        saved={labels.saved}
        error={state.error}
        ok={state.ok}
      />
    </form>
  );
}

const initialSwitch: DeleteState = { error: null };

export function LeaveRequirementSwitch({
  locale,
  leaveType,
  field,
  label,
  saving,
}: {
  locale: Locale;
  leaveType: LeaveType;
  field: "reason" | "attachment";
  label: string;
  saving: string;
}) {
  const [state, action, pending] = useActionState(setLeaveRequirements, initialSwitch);
  const on = field === "reason" ? leaveType.reason_required : leaveType.attachment_required;
  const reason = field === "reason" ? !leaveType.reason_required : leaveType.reason_required;
  const attachment = field === "attachment" ? !leaveType.attachment_required : leaveType.attachment_required;

  return (
    <form action={action} className="space-y-1">
      <input type="hidden" name="lang" value={locale} />
      <input type="hidden" name="id" value={leaveType.id} />
      <input type="hidden" name="reason_required" value={String(reason)} />
      <input type="hidden" name="attachment_required" value={String(attachment)} />
      <button
        type="submit"
        role="switch"
        aria-checked={on}
        disabled={pending}
        className="flex items-center gap-2 text-sm font-medium text-slate-700"
      >
        <span
          className={`relative inline-flex h-5 w-9 shrink-0 rounded-full transition-colors ${
            on ? "bg-emerald-600" : "bg-slate-300"
          } ${pending ? "opacity-60" : ""}`}
        >
          <span
            className={`absolute top-0.5 size-4 rounded-full bg-white shadow transition-all ${on ? "left-[18px]" : "left-0.5"}`}
          />
        </span>
        {pending ? saving : label}
      </button>
      {state.error && (
        <p role="alert" className="rounded-lg bg-red-50 px-2 py-1 text-xs text-red-700">
          {state.error}
        </p>
      )}
    </form>
  );
}
