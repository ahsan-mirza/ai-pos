export function SupplierStatusControl({
  checked,
  onChange,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
}) {
  return (
    <div className="flex h-11 items-center justify-between gap-3 rounded-xl border border-zinc-200 px-3 dark:border-zinc-700">
      <span className="text-sm font-medium text-zinc-700 dark:text-zinc-200">Status</span>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={checked ? "Active" : "Inactive"}
        onClick={() => onChange(!checked)}
        className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50 ${
          checked ? "bg-emerald-500" : "bg-zinc-300 dark:bg-zinc-600"
        }`}
      >
        <span
          className={`inline-block h-5 w-5 rounded-full bg-white shadow transition-transform ${
            checked ? "translate-x-6" : "translate-x-1"
          }`}
        />
      </button>
      <span className={`text-xs font-semibold ${checked ? "text-emerald-700 dark:text-emerald-300" : "text-zinc-500"}`}>
        {checked ? "Active" : "Inactive"}
      </span>
    </div>
  );
}
