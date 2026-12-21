import { SupplierField, SupplierTextInput } from "./SupplierField";
import { supplierInputClass } from "./fieldStyles";
import { SUPPLIER_CATEGORY_OPTIONS } from "./supplierDraft";

export function SupplierCategorySelector({
  value,
  error,
  onChange,
}: {
  value: string;
  error?: string;
  onChange: (category: string) => void;
}) {
  const known = (SUPPLIER_CATEGORY_OPTIONS as readonly string[]).includes(value);
  const selectValue = !value ? "" : known ? value : "Other";
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <SupplierField label="Supplier category" error={error} hint="Optional classification for lists and reports.">
        <select className={supplierInputClass(Boolean(error))} value={selectValue} onChange={(event) => onChange(event.target.value)}>
          <option value="">Select category</option>
          {SUPPLIER_CATEGORY_OPTIONS.map((option) => (
            <option key={option} value={option}>
              {option}
            </option>
          ))}
        </select>
      </SupplierField>
      {selectValue === "Other" ? (
        <SupplierField label="Custom category" error={error}>
          <SupplierTextInput
            invalid={Boolean(error)}
            maxLength={80}
            placeholder="Enter category"
            value={known ? "" : value}
            onChange={(event) => onChange(event.target.value)}
          />
        </SupplierField>
      ) : null}
    </div>
  );
}
