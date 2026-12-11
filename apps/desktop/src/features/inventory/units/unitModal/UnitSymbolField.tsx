import { Field, control } from "../../ui";

export function UnitSymbolField({
  value,
  onChange,
}: {
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <Field label="Symbol / short name" required hint="Shown on till, labels and tickets.">
      <input
        className={control}
        value={value}
        placeholder="Case"
        maxLength={16}
        data-unit-modal="symbol"
        onChange={(event) => onChange(event.target.value)}
      />
    </Field>
  );
}
