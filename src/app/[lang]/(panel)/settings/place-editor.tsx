"use client";

import { useActionState } from "react";
import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries/en";
import { formatCoordinates } from "@/lib/format";
import { savePlace, type FormState, type PlaceValues } from "./actions";
import { checkboxClass, FormFooter, hintClass, inputClass, labelClass } from "./form-ui";

export type PickupPlace = {
  id: string;
  name: string;
  lat: number;
  lng: number;
  radius_m: number;
  is_active: boolean;
};

const initial: FormState<PlaceValues> = { error: null, values: null, ok: false };

export function PlaceForm({
  locale,
  labels,
  place,
}: {
  locale: Locale;
  labels: Dictionary["settings"];
  place?: PickupPlace;
}) {
  const [state, action, pending] = useActionState(savePlace, initial);
  const values = state.values;
  const p = labels.places;

  return (
    <form action={action} className="space-y-3">
      <input type="hidden" name="lang" value={locale} />
      {place && <input type="hidden" name="id" value={place.id} />}

      <div className="grid gap-3 sm:grid-cols-[2fr_2fr_1fr]">
        <label className={labelClass}>
          <span className="block">{p.name}</span>
          <input
            name="name"
            required
            maxLength={80}
            defaultValue={values?.name ?? place?.name ?? ""}
            className={inputClass}
          />
        </label>
        <label className={labelClass}>
          <span className="block">{p.coordinates}</span>
          <input
            name="coordinates"
            required
            inputMode="decimal"
            placeholder="-6.2088, 106.8456"
            defaultValue={values?.coordinates ?? (place ? formatCoordinates(place.lat, place.lng) : "")}
            className={`${inputClass} tabular-nums`}
          />
          <span className={hintClass}>{p.coordinatesHint}</span>
        </label>
        <label className={labelClass}>
          <span className="block">{p.radius}</span>
          <input
            name="radius"
            type="number"
            required
            min={20}
            max={2000}
            step={1}
            defaultValue={values?.radius ?? String(place?.radius_m ?? 150)}
            className={`${inputClass} tabular-nums`}
          />
        </label>
      </div>

      {place && (
        <label className="flex items-center gap-2 text-sm text-stone-700">
          <input
            type="checkbox"
            name="active"
            defaultChecked={values ? values.active : place.is_active}
            className={checkboxClass}
          />
          {p.active}
        </label>
      )}

      <FormFooter
        pending={pending}
        submit={place ? labels.save : p.add}
        saving={labels.saving}
        saved={labels.saved}
        error={state.error}
        ok={state.ok}
      />
    </form>
  );
}
