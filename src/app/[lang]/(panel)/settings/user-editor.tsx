"use client";

import { useActionState } from "react";
import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries/en";
import { saveUser, type FormState, type UserValues } from "./actions";
import { checkboxClass, FormFooter, hintClass, inputClass, labelClass } from "./form-ui";

export type AppRole = "driver" | "director" | "admin";

export type ProfileRow = {
  id: string;
  full_name: string;
  role: AppRole;
  is_active: boolean;
  whatsapp_number: string | null;
  language: string;
};

const roleOptions: AppRole[] = ["admin", "director", "driver"];

const initial: FormState<UserValues> = { error: null, values: null, ok: false };

export function UserForm({
  locale,
  labels,
  roleNames,
  profile,
  isSelf,
}: {
  locale: Locale;
  labels: Dictionary["settings"];
  roleNames: Dictionary["roles"];
  profile: ProfileRow;
  isSelf: boolean;
}) {
  const [state, action, pending] = useActionState(saveUser, initial);
  const values = state.values;
  const u = labels.users;

  return (
    <form action={action} className="space-y-3">
      <input type="hidden" name="lang" value={locale} />
      <input type="hidden" name="id" value={profile.id} />
      {isSelf && (
        <>
          <input type="hidden" name="role" value="admin" />
          <input type="hidden" name="active" value="on" />
          <p className="text-sm text-slate-500">{u.selfHint}</p>
        </>
      )}

      <div className="grid gap-3 sm:grid-cols-[1fr_2fr]">
        <label className={labelClass}>
          <span className="block">{u.role}</span>
          <select
            name={isSelf ? undefined : "role"}
            disabled={isSelf}
            defaultValue={values?.role ?? profile.role}
            className={inputClass}
          >
            {roleOptions.map((role) => (
              <option key={role} value={role}>
                {roleNames[role]}
              </option>
            ))}
          </select>
        </label>
        <label className={labelClass}>
          <span className="block">{u.whatsapp}</span>
          <input
            name="whatsapp"
            inputMode="tel"
            placeholder="6281234567890"
            defaultValue={values?.whatsapp ?? profile.whatsapp_number ?? ""}
            className={`${inputClass} tabular-nums`}
          />
          <span className={hintClass}>{u.whatsappHint}</span>
        </label>
      </div>

      <label className="flex items-center gap-2 text-sm text-slate-700">
        <input
          type="checkbox"
          name={isSelf ? undefined : "active"}
          disabled={isSelf}
          defaultChecked={values ? values.active : profile.is_active}
          className={checkboxClass}
        />
        {u.active}
      </label>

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
