export function MonthFilter({
  value,
  label,
  submit,
}: {
  value: string;
  label: string;
  submit: string;
}) {
  return (
    <form method="get" className="flex items-end gap-2">
      <label className="space-y-1 text-sm font-medium text-stone-700">
        <span className="block">{label}</span>
        <input
          type="month"
          name="month"
          defaultValue={value}
          className="rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm outline-none focus:border-amber-500 focus:ring-2 focus:ring-amber-500/20"
        />
      </label>
      <button className="rounded-lg bg-stone-900 px-3 py-2 text-sm font-semibold text-white hover:bg-stone-800">
        {submit}
      </button>
    </form>
  );
}
