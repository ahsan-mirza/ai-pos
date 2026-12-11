import { Field, control } from "../../ui";

export function UnitNameField({
  value,
  error,
  autoFocus = false,
  onChange,
}: {
  value: string;
  error?: string;
  autoFocus?: boolean;
  onChange: (value: string) => void;
}) {
  return (
    <Field label="Name" required error={error}>
      <input
        className={control}
        value={value}
        autoFocus={autoFocus}
        placeholder="Case of 24"
        maxLength={60}
        aria-invalid={Boolean(error)}
        data-unit-modal="name"
        onChange={(event) => onChange(event.target.value)}
        required
      />
    </Field>
  );
}
