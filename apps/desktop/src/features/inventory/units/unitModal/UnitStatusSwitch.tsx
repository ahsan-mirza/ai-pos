/** Touch-friendly active toggle matching the Units modal design. */
export function UnitStatusSwitch({
  checked,
  onChange,
  disabled = false,
  label = "Active",
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  disabled?: boolean;
  label?: string;
}) {
  return (
    <div className="flex min-h-11 items-center justify-between gap-3" data-unit-modal="status">
      <span className="text-sm font-medium text-zinc-700 dark:text-zinc-200">Status</span>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        disabled={disabled}
        onClick={() => {
          if (!disabled) onChange(!checked);
        }}
        className={`inline-flex min-h-11 items-center gap-2 rounded-full px-1 py-1 transition disabled:cursor-not-allowed disabled:opacity-60 ${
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
        <span className="pe-2 text-xs font-semibold text-zinc-700 dark:text-zinc-200">
          {checked ? "Active" : "Inactive"}
        </span>
      </button>
    </div>
  );
}
