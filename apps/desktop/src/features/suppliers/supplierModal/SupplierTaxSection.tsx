import type { FieldErrors } from "@ai-pos/ui";
import { FileText } from "lucide-react";
import { SupplierField, SupplierSection, SupplierTextInput } from "./SupplierField";
import { supplierInputClass } from "./fieldStyles";
import type { SupplierDraft } from "./supplierDraft";

export function SupplierTaxSection({
  draft,
  errors,
  onChange,
}: {
  draft: SupplierDraft;
  errors: FieldErrors;
  onChange: (patch: Partial<SupplierDraft>) => void;
}) {
  return (
    <SupplierSection icon={FileText} title="Tax & compliance">
      <div className="grid gap-3 sm:grid-cols-2">
        <SupplierField label="VAT registration">
          <select
            className={supplierInputClass()}
            value={draft.vatRegistered ? "registered" : "not_registered"}
            onChange={(event) => {
              const registered = event.target.value === "registered";
              onChange({ vatRegistered: registered, trn: registered ? draft.trn : "" });
            }}
          >
            <option value="not_registered">Not registered</option>
            <option value="registered">VAT registered</option>
          </select>
        </SupplierField>
        <SupplierField
          label="Supplier TRN"
          required={draft.vatRegistered}
          error={errors.trn}
          hint="Matches the Business Pro supplier API (15 digits when set). Not verified with the tax authority."
        >
          <SupplierTextInput
            inputMode="numeric"
            maxLength={15}
            invalid={Boolean(errors.trn)}
            disabled={!draft.vatRegistered}
            placeholder="Tax registration number"
            value={draft.trn}
            onChange={(event) => onChange({ trn: event.target.value.replace(/\D/g, "") })}
          />
        </SupplierField>
      </div>
    </SupplierSection>
  );
}
