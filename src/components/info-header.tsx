import type { Dictionary } from "@/i18n/dictionaries/en";

export function InfoHeader({ id, label, text, t }: { id: string; label: string; text: string; t: Dictionary }) {
  return (
    <div className="inline-flex items-center justify-end gap-1.5">
      {label}
      <button
        type="button"
        popoverTarget={id}
        aria-label={`${t.common.columnInfo}: ${label}`}
        className="inline-flex size-4 shrink-0 items-center justify-center rounded-full border border-slate-400 text-[10px] font-bold normal-case leading-none text-slate-500 hover:border-accent hover:text-link"
      >
        i
      </button>
      <div
        id={id}
        popover="auto"
        className="m-auto w-[min(24rem,calc(100vw-2rem))] rounded-2xl border border-slate-200 bg-white p-5 text-left text-sm font-normal normal-case tracking-normal text-slate-700 shadow-xl backdrop:bg-slate-900/30"
      >
        <p className="font-semibold text-slate-900">{label}</p>
        <p className="mt-2 leading-relaxed">{text}</p>
        <div className="mt-4 text-right">
          <button
            type="button"
            popoverTarget={id}
            popoverTargetAction="hide"
            className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
          >
            {t.common.close}
          </button>
        </div>
      </div>
    </div>
  );
}
