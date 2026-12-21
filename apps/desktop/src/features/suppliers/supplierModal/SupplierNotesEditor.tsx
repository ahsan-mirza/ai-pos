import type { FieldErrors } from "@ai-pos/ui";
import { Paperclip } from "lucide-react";
import { SupplierField, SupplierSection } from "./SupplierField";
import { supplierInputClass } from "./fieldStyles";
import type { SupplierDraft } from "./supplierDraft";

export function SupplierNotesEditor({
  draft,
  errors,
  onChange,
}: {
  draft: SupplierDraft;
  errors: FieldErrors;
  onChange: (patch: Partial<SupplierDraft>) => void;
}) {
  return (
    <SupplierSection icon={Paperclip} title="Notes & files">
      <SupplierField label="Internal notes" error={errors.notes} hint="Visible to your team only — not printed on supplier documents.">
        <textarea
          className={`${supplierInputClass(Boolean(errors.notes))} min-h-[120px] py-2`}
          maxLength={500}
          placeholder="Delivery windows, account contacts, or purchasing notes"
          value={draft.notes}
          onChange={(event) => onChange({ notes: event.target.value })}
        />
      </SupplierField>
      <div className="rounded-xl border border-dashed border-zinc-200 bg-zinc-50 px-4 py-4 text-center dark:border-zinc-700 dark:bg-zinc-900/50">
        <p className="text-sm font-semibold text-zinc-800 dark:text-zinc-100">File attachments are not available yet</p>
        <p className="mt-1 text-xs text-zinc-500">
          Keep tax invoices and contracts on payables bills and purchase documents.
        </p>
      </div>
    </SupplierSection>
  );
}
