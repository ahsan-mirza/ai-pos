import type { FieldErrors } from "@ai-pos/ui";
import { Layers } from "lucide-react";
import { SupplierCategorySelector } from "./SupplierCategorySelector";
import { SupplierField, SupplierSection, SupplierTextInput } from "./SupplierField";
import { supplierInputClass } from "./fieldStyles";
import { PAYMENT_TERM_PRESETS, type SupplierDraft } from "./supplierDraft";

export function SupplierCommercialSection({
  draft,
  errors,
  onChange,
}: {
  draft: SupplierDraft;
  errors: FieldErrors;
  onChange: (patch: Partial<SupplierDraft>) => void;
}) {
  const presetMatch = PAYMENT_TERM_PRESETS.some((item) => String(item.days) === draft.terms);
  return (
    <SupplierSection icon={Layers} title="Credit & account">
      <div className="grid gap-3 sm:grid-cols-2">
        <SupplierField label="Credit terms (days)" error={errors.terms} hint="0 means due on receipt.">
          <SupplierTextInput
            inputMode="numeric"
            invalid={Boolean(errors.terms)}
            value={draft.terms}
            onChange={(event) => onChange({ terms: event.target.value.replace(/\D/g, "") })}
          />
        </SupplierField>
        <SupplierField label="Payment terms" hint="Sets credit terms days to a common preset.">
          <select
            className={supplierInputClass()}
            value={presetMatch ? draft.terms : "custom"}
            onChange={(event) => {
              if (event.target.value === "custom") return;
              onChange({ terms: event.target.value });
            }}
          >
            {PAYMENT_TERM_PRESETS.map((item) => (
              <option key={item.days} value={String(item.days)}>
                {item.label}
              </option>
            ))}
            {!presetMatch ? <option value="custom">Custom ({draft.terms || "0"} days)</option> : null}
          </select>
        </SupplierField>
        <SupplierField label="Credit limit" error={errors.creditLimit} hint="Soft ceiling for open payables — not enforced as a hard block.">
          <SupplierTextInput
            inputMode="decimal"
            invalid={Boolean(errors.creditLimit)}
            value={draft.creditLimit}
            onChange={(event) => onChange({ creditLimit: event.target.value })}
          />
        </SupplierField>
        <SupplierField label="Lead time (days)" error={errors.leadTimeDays} hint="Used for reorder planning.">
          <SupplierTextInput
            inputMode="numeric"
            invalid={Boolean(errors.leadTimeDays)}
            value={draft.leadTimeDays}
            onChange={(event) => onChange({ leadTimeDays: event.target.value.replace(/\D/g, "") })}
          />
        </SupplierField>
        <SupplierField label="Minimum order qty" error={errors.moq}>
          <SupplierTextInput
            inputMode="numeric"
            invalid={Boolean(errors.moq)}
            value={draft.moq}
            onChange={(event) => onChange({ moq: event.target.value.replace(/\D/g, "") })}
          />
        </SupplierField>
        <SupplierField label="Pack / case size" error={errors.packSize}>
          <SupplierTextInput
            inputMode="numeric"
            invalid={Boolean(errors.packSize)}
            value={draft.packSize}
            onChange={(event) => onChange({ packSize: event.target.value.replace(/\D/g, "") })}
          />
        </SupplierField>
      </div>
      <SupplierCategorySelector value={draft.category} error={errors.category} onChange={(category) => onChange({ category })} />
    </SupplierSection>
  );
}
