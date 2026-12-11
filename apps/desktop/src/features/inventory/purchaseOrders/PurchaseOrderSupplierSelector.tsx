import { Field, control } from "../ui";

/** PO create uses supplier_name text on the canonical API (no supplier FK on create schema). */
export function PurchaseOrderSupplierSelector({
  value,
  onChange,
  error,
}: {
  value: string;
  onChange: (value: string) => void;
  error?: string;
}) {
  return (
    <Field label="Supplier" required error={error} hint="Name as it should appear on the order.">
      <input
        className={control}
        value={value}
        autoFocus
        placeholder="e.g. Al Barakah Trading"
        onChange={(event) => onChange(event.target.value)}
        required
      />
    </Field>
  );
}
