"use client";

import { useActionState } from "react";
import type { Locale } from "@/i18n/config";
import type { PanelMenu } from "@/lib/menus";
import { setMenuVisible, type DeleteState } from "./actions";

const initial: DeleteState = { error: null };

export function MenuToggleForm({
  locale,
  menu,
  visible,
  labels,
}: {
  locale: Locale;
  menu: PanelMenu;
  visible: boolean;
  labels: { hide: string; show: string; saving: string };
}) {
  const [state, action, pending] = useActionState(setMenuVisible, initial);

  return (
    <form action={action} className="flex flex-wrap items-center justify-end gap-3">
      <input type="hidden" name="lang" value={locale} />
      <input type="hidden" name="key" value={menu} />
      <input type="hidden" name="visible" value={visible ? "false" : "true"} />
      {state.error && (
        <p role="alert" className="rounded-lg bg-red-50 px-3 py-1.5 text-sm text-red-700">
          {state.error}
        </p>
      )}
      <button
        type="submit"
        disabled={pending}
        className={`rounded-lg px-3 py-1.5 text-sm font-semibold disabled:opacity-60 ${
          visible
            ? "border border-slate-300 bg-white text-slate-700 hover:bg-slate-100"
            : "bg-accent text-on-accent hover:bg-accent-hover"
        }`}
      >
        {pending ? labels.saving : visible ? labels.hide : labels.show}
      </button>
    </form>
  );
}
