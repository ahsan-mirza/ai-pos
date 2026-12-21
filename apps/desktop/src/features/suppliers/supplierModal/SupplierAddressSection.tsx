import type { FieldErrors } from "@ai-pos/ui";
import { MapPin } from "lucide-react";
import { SupplierField, SupplierSection, SupplierTextInput } from "./SupplierField";
import { supplierInputClass } from "./fieldStyles";
import { UAE_EMIRATES, type SupplierDraft } from "./supplierDraft";

export function SupplierAddressSection({
  draft,
  errors,
  onChange,
}: {
  draft: SupplierDraft;
  errors: FieldErrors;
  onChange: (patch: Partial<SupplierDraft>) => void;
}) {
  const uae = draft.country.trim().toLowerCase().includes("arab emirates");
  return (
    <SupplierSection icon={MapPin} title="Address">
      <SupplierField label="Street, building, area" error={errors.address}>
        <SupplierTextInput
          invalid={Boolean(errors.address)}
          maxLength={255}
          placeholder="Street, building, area"
          value={draft.address}
          onChange={(event) => onChange({ address: event.target.value })}
        />
      </SupplierField>
      <div className="grid gap-3 sm:grid-cols-2">
        <SupplierField label="City" error={errors.city}>
          <SupplierTextInput
            invalid={Boolean(errors.city)}
            maxLength={120}
            placeholder="e.g. Dubai"
            value={draft.city}
            onChange={(event) => onChange({ city: event.target.value })}
          />
        </SupplierField>
        <SupplierField label="Emirate / State" error={errors.state}>
          {uae ? (
            <select
              className={supplierInputClass(Boolean(errors.state))}
              value={draft.state}
              onChange={(event) => onChange({ state: event.target.value })}
            >
              <option value="">Select</option>
              {UAE_EMIRATES.map((emirate) => (
                <option key={emirate} value={emirate}>
                  {emirate}
                </option>
              ))}
            </select>
          ) : (
            <SupplierTextInput
              invalid={Boolean(errors.state)}
              maxLength={120}
              placeholder="State / province"
              value={draft.state}
              onChange={(event) => onChange({ state: event.target.value })}
            />
          )}
        </SupplierField>
        <SupplierField label="Country" error={errors.country}>
          <select
            className={supplierInputClass(Boolean(errors.country))}
            value={draft.country}
            onChange={(event) => onChange({ country: event.target.value, state: "" })}
          >
            <option value="United Arab Emirates">United Arab Emirates</option>
            <option value="Saudi Arabia">Saudi Arabia</option>
            <option value="Other">Other</option>
          </select>
        </SupplierField>
      </div>
    </SupplierSection>
  );
}
