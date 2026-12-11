import { Field, control } from "../../ui";

export function UnitCodeField({
  value,
  locked = false,
  error,
  autoFocus = false,
  onChange,
}: {
  value: string;
  locked?: boolean;
  error?: string;
  autoFocus?: boolean;
  onChange?: (value: string) => void;
}) {
  if (locked) {
    return (
      <Field label="Code" hint="Code cannot change after create.">
        <p
          className="flex h-11 items-center rounded-xl border border-zinc-200 bg-zinc-50 px-3 font-mono text-sm dark:border-zinc-700 dark:bg-zinc-900"
          data-unit-modal="code-locked"
        >
          {value}
        </p>
      </Field>
    );
  }

  return (
    <Field label="Code" required error={error} hint="Letters, digits and underscores (e.g. CASE_24).">
      <input
        className={`${control} font-mono`}
        value={value}
        autoFocus={autoFocus}
        placeholder="CASE_24"
        maxLength={16}
        spellCheck={false}
        autoComplete="off"
        aria-invalid={Boolean(error)}
        data-unit-modal="code"
        onChange={(event) => onChange?.(event.target.value)}
        required
      />
    </Field>
  );
}
