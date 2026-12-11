import type { StoreRow } from "../api";
import { Field, control } from "../ui";

export function TransferLocationSelector({
  label,
  value,
  stores,
  excludeId,
  onChange,
  required = true,
}: {
  label: string;
  value: string;
  stores: readonly StoreRow[];
  excludeId?: string;
  onChange: (storeId: string) => void;
  required?: boolean;
}) {
  return (
    <Field label={label} required={required}>
      <select
        className={control}
        aria-label={label}
        value={value}
        required={required}
        data-transfers="location"
        onChange={(event) => onChange(event.target.value)}
      >
        <option value="">Select location</option>
        {stores
          .filter((store) => store.id !== excludeId)
          .map((store) => (
            <option key={store.id} value={store.id}>
              {store.name} ({store.code})
            </option>
          ))}
      </select>
    </Field>
  );
}
