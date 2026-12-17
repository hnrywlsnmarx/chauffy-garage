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
      <label className="space-y-1 text-sm font-medium text-slate-700">
        <span className="block">{label}</span>
        <input
          type="month"
          name="month"
          defaultValue={value}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-accent focus:ring-2 focus:ring-accent/20"
        />
      </label>
      <button className="rounded-lg bg-accent px-3 py-2 text-sm font-semibold text-on-accent hover:bg-accent-hover">
        {submit}
      </button>
    </form>
  );
}
