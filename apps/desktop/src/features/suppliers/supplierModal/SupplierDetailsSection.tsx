import { Building2 } from "lucide-react";
import type { FieldErrors } from "@ai-pos/ui";
import { SupplierField, SupplierSection, SupplierTextInput } from "./SupplierField";
import { SupplierStatusControl } from "./SupplierStatusControl";
import { supplierInputClass } from "./fieldStyles";
import type { SupplierDraft } from "./supplierDraft";

export function SupplierDetailsSection({
  draft,
  errors,
  mode,
  onChange,
}: {
  draft: SupplierDraft;
  errors: FieldErrors;
  mode: "create" | "edit";
  onChange: (patch: Partial<SupplierDraft>) => void;
}) {
  return (
    <SupplierSection icon={Building2} title="Supplier details">
      <div className="grid gap-3 sm:grid-cols-2">
        <SupplierField label="Supplier name" required error={errors.name}>
          <SupplierTextInput
            invalid={Boolean(errors.name)}
            maxLength={120}
            placeholder="Enter supplier / company name"
            value={draft.name}
            onChange={(event) => onChange({ name: event.target.value })}
          />
        </SupplierField>
        <SupplierField
          label="Supplier code"
          hint={mode === "create" ? "Assigned automatically when you save." : "Codes stay fixed after creation."}
        >
          <SupplierTextInput
            readOnly
            value={draft.code || (mode === "create" ? "Auto (e.g. SUP-0001)" : "")}
            className="text-zinc-500"
          />
        </SupplierField>
        <SupplierField label="Business type">
          <select
            className={supplierInputClass()}
            value={draft.entityType}
            onChange={(event) => onChange({ entityType: event.target.value === "INDIVIDUAL" ? "INDIVIDUAL" : "COMPANY" })}
          >
            <option value="COMPANY">Company</option>
            <option value="INDIVIDUAL">Individual</option>
          </select>
        </SupplierField>
        <SupplierField label="Trading name" error={errors.tradingName} hint="Optional name shown on documents.">
          <SupplierTextInput
            invalid={Boolean(errors.tradingName)}
            maxLength={160}
            placeholder="If different from supplier name"
            value={draft.tradingName}
            onChange={(event) => onChange({ tradingName: event.target.value })}
          />
        </SupplierField>
      </div>
      <SupplierStatusControl checked={draft.isActive} onChange={(isActive) => onChange({ isActive })} />
    </SupplierSection>
  );
}
