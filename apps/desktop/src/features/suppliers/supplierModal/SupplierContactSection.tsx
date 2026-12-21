import { PhoneField, type FieldErrors } from "@ai-pos/ui";
import { UserRound } from "lucide-react";
import { SupplierField, SupplierSection, SupplierTextInput } from "./SupplierField";
import type { SupplierDraft } from "./supplierDraft";

export function SupplierContactSection({
  draft,
  errors,
  onChange,
}: {
  draft: SupplierDraft;
  errors: FieldErrors;
  onChange: (patch: Partial<SupplierDraft>) => void;
}) {
  return (
    <SupplierSection icon={UserRound} title="Contact information">
      <div className="grid gap-3 sm:grid-cols-2">
        <SupplierField label="Contact person" error={errors.contactName}>
          <SupplierTextInput
            invalid={Boolean(errors.contactName)}
            maxLength={120}
            placeholder="e.g. Ahmed Ali"
            value={draft.contactName}
            onChange={(event) => onChange({ contactName: event.target.value })}
          />
        </SupplierField>
        <SupplierField label="Position" error={errors.contactPosition}>
          <SupplierTextInput
            invalid={Boolean(errors.contactPosition)}
            maxLength={120}
            placeholder="e.g. Purchasing Manager"
            value={draft.contactPosition}
            onChange={(event) => onChange({ contactPosition: event.target.value })}
          />
        </SupplierField>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <PhoneField label="Phone" value={draft.phone} error={errors.phone} onChange={(phone) => onChange({ phone })} />
        <SupplierField label="Email" error={errors.email}>
          <SupplierTextInput
            type="email"
            invalid={Boolean(errors.email)}
            maxLength={254}
            placeholder="supplier@example.com"
            value={draft.email}
            onChange={(event) => onChange({ email: event.target.value })}
          />
        </SupplierField>
      </div>
      <SupplierField label="Website" error={errors.website}>
        <SupplierTextInput
          invalid={Boolean(errors.website)}
          maxLength={255}
          placeholder="https://supplier.example"
          value={draft.website}
          onChange={(event) => onChange({ website: event.target.value })}
        />
      </SupplierField>
    </SupplierSection>
  );
}
