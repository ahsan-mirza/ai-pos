export function AddonDefaultSwitch({
  checked,
  onChange,
  label = "Default",
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  label?: string;
}) {
  return (
    <div className="min-w-0">
      <span className="mb-1 flex h-4 items-center text-xs font-medium leading-none text-zinc-500">{label}</span>
      <div className="flex h-11 items-center">
        <button
          type="button"
          role="switch"
          aria-checked={checked}
          aria-label={label}
          onClick={() => onChange(!checked)}
          className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition ${
            checked ? "bg-primary" : "bg-zinc-300 dark:bg-zinc-600"
          }`}
        >
          <span
            className={`absolute h-5 w-5 rounded-full bg-white shadow transition ${
              checked ? "translate-x-6" : "translate-x-1"
            }`}
          />
        </button>
      </div>
    </div>
  );
}
