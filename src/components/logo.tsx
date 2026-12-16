export function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <div className="flex items-center gap-2.5">
      <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-amber-500 text-stone-900">
        <svg viewBox="0 0 24 24" fill="none" className="h-5 w-5" aria-hidden="true">
          <path
            d="M5 16v-4l2-5h10l2 5v4M5 16h14M5 16v2M19 16v2M8 13h.01M16 13h.01"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </div>
      {!compact && (
        <div className="leading-tight">
          <div className="text-base font-bold tracking-tight">Chauffy</div>
          <div className="text-[11px] font-medium uppercase tracking-[0.2em] text-amber-600">
            Garage
          </div>
        </div>
      )}
    </div>
  );
}
