"use client";

import { useActionState } from "react";
import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries/en";
import { formatDate, formatWeekday, isoWeekday } from "@/lib/format";
import {
  previewHolidays,
  saveHoliday,
  saveImportedHolidays,
  type FormState,
  type HolidayImportItem,
  type HolidayImportState,
  type HolidayPreviewState,
  type HolidayValues,
  type ImportKind,
} from "./actions";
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

const initialPreview: HolidayPreviewState = { error: null, year: "", items: null, fetchedAt: 0 };
const initialImport: HolidayImportState = { error: null, result: null };

export function HolidayImport({
  locale,
  labels,
  defaultYear,
}: {
  locale: Locale;
  labels: Dictionary["settings"];
  defaultYear: string;
}) {
  const [state, action, pending] = useActionState(previewHolidays, initialPreview);
  const h = labels.holidays;
  const i = h.import;

  return (
    <div className="space-y-4">
      <p className="text-sm text-slate-500">{i.source}</p>
      <form action={action} className="flex flex-wrap items-end gap-3">
        <input type="hidden" name="lang" value={locale} />
        <label className={labelClass}>
          <span className="block">{i.year}</span>
          <input
            name="year"
            type="number"
            required
            min={2000}
            max={2100}
            step={1}
            defaultValue={state.year || defaultYear}
            className={`${inputClass} w-28 tabular-nums`}
          />
        </label>
        <button
          type="submit"
          disabled={pending}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-60"
        >
          {pending ? i.fetching : i.fetch}
        </button>
        {state.error && (
          <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
            {state.error}
          </p>
        )}
      </form>
      {state.items &&
        (state.items.length === 0 ? (
          <p className="text-sm text-slate-500">{i.empty}</p>
        ) : (
          <ImportReview key={state.fetchedAt} items={state.items} locale={locale} labels={labels} />
        ))}
    </div>
  );
}

function ImportReview({
  items,
  locale,
  labels,
}: {
  items: HolidayImportItem[];
  locale: Locale;
  labels: Dictionary["settings"];
}) {
  const [state, action, pending] = useActionState(saveImportedHolidays, initialImport);
  const h = labels.holidays;
  const i = h.import;
  const kindLabel: Record<ImportKind, string> = {
    national: h.kinds.national,
    collective: h.kinds.collective,
    working: i.workingDay,
  };

  return (
    <form action={action} className="space-y-3">
      <input type="hidden" name="lang" value={locale} />
      <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200">
        {items.map((item) => (
          <li key={item.date} className="flex flex-wrap items-center justify-between gap-3 px-3 py-2">
            <input type="hidden" name="date" value={item.date} />
            <input type="hidden" name="name" value={item.name} />
            <div className="flex flex-wrap items-center gap-3">
              <span className="w-40 text-sm tabular-nums text-slate-600">
                {formatWeekday(isoWeekday(item.date), locale)}, {formatDate(item.date, locale)}
              </span>
              <span className="text-sm font-medium text-slate-900">{item.name}</span>
              {item.saved && (
                <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-semibold text-emerald-700">
                  {i.alreadySaved}
                </span>
              )}
            </div>
            <select name="kind" defaultValue={item.kind} className={`${inputClass} w-auto`}>
              {(Object.keys(kindLabel) as ImportKind[]).map((kind) => (
                <option key={kind} value={kind}>
                  {kindLabel[kind]}
                </option>
              ))}
            </select>
          </li>
        ))}
      </ul>
      <p className="text-xs text-slate-500">{i.workingHint}</p>
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="submit"
          disabled={pending}
          className="rounded-lg bg-accent px-3 py-2 text-sm font-semibold text-on-accent hover:bg-accent-hover disabled:opacity-60"
        >
          {pending ? labels.saving : i.save}
        </button>
        {state.error && (
          <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
            {state.error}
          </p>
        )}
        {state.result && !pending && (
          <p className="text-sm text-emerald-700">
            {i.result
              .replace("{saved}", String(state.result.saved))
              .replace("{removed}", String(state.result.removed))}
          </p>
        )}
      </div>
    </form>
  );
}
