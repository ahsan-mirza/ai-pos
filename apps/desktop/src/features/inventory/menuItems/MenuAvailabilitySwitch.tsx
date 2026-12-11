export type AvailabilitySaveState = "idle" | "saving" | "error";

/** Sellable flag control. Uses the canonical `is_active` product field via the caller. */
export function MenuAvailabilitySwitch({
  checked,
  disabled,
  state = "idle",
  label,
  onChange,
}: {
  checked: boolean;
  disabled?: boolean;
  state?: AvailabilitySaveState;
  label: string;
  onChange: (next: boolean) => void;
}) {
  const busy = state === "saving";
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      aria-busy={busy || undefined}
      disabled={disabled || busy}
      onClick={() => onChange(!checked)}
      className={`relative inline-flex h-[1.75rem] w-[3rem] shrink-0 items-center rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 disabled:cursor-not-allowed disabled:opacity-50 ${
        checked ? "bg-emerald-500" : "bg-zinc-300 dark:bg-zinc-600"
      } ${state === "error" ? "ring-2 ring-red-500/60" : ""}`}
    >
      <span
        className={`absolute h-[1.375rem] w-[1.375rem] rounded-full bg-white shadow transition-transform ${
          checked ? "translate-x-[1.4375rem]" : "translate-x-[0.1875rem]"
        }`}
      />
      <span className="sr-only">{busy ? "Saving availability…" : checked ? "Available" : "Unavailable"}</span>
    </button>
  );
}
