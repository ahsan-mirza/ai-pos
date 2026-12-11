/** Touch-friendly active toggle matching the design reference. */
export function AddonStatusSwitch({
  checked,
  onChange,
  label = "Active on the till",
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  label?: string;
}) {
  return (
    <div className="flex min-h-11 items-center justify-between gap-3">
      <span className="text-sm font-medium text-zinc-700 dark:text-zinc-200">Status</span>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        onClick={() => onChange(!checked)}
        className={`inline-flex min-h-11 items-center gap-2 rounded-full px-1 py-1 transition ${
          checked ? "bg-primary/10" : "bg-zinc-100 dark:bg-zinc-800"
        }`}
      >
        <span
          className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition ${
            checked ? "bg-primary" : "bg-zinc-300 dark:bg-zinc-600"
          }`}
        >
          <span
            className={`absolute h-5 w-5 rounded-full bg-white shadow transition ${
              checked ? "translate-x-6" : "translate-x-1"
            }`}
          />
        </span>
        <span className="pe-2 text-xs font-semibold text-zinc-700 dark:text-zinc-200">{label}</span>
      </button>
    </div>
  );
}
