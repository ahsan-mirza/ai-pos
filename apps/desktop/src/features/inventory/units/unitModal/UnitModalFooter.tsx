import { Check } from "lucide-react";
import { PrimaryButton, QuietButton } from "../../ui";

export function UnitModalFooter({
  busy,
  canSave,
  saveLabel = "Save Unit",
  onCancel,
}: {
  busy: boolean;
  canSave: boolean;
  saveLabel?: string;
  onCancel: () => void;
}) {
  return (
    <div className="flex flex-wrap items-center justify-end gap-2" data-unit-modal="footer">
      <QuietButton onClick={onCancel} disabled={busy}>
        Cancel
      </QuietButton>
      <PrimaryButton type="submit" form="unit-form" disabled={busy || !canSave}>
        <span className="inline-flex items-center gap-2">
          <Check size={16} aria-hidden="true" />
          {busy ? "Saving…" : saveLabel}
        </span>
      </PrimaryButton>
    </div>
  );
}
