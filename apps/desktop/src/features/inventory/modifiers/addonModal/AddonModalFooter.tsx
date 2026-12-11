import { Check } from "lucide-react";
import { PrimaryButton, QuietButton } from "../../ui";

export function AddonModalFooter({
  busy,
  canSave,
  saveLabel = "Save changes",
  onCancel,
  onSave,
}: {
  busy: boolean;
  canSave: boolean;
  saveLabel?: string;
  onCancel: () => void;
  onSave: () => void;
}) {
  return (
    <div className="flex flex-wrap items-center justify-end gap-2" data-addon-modal="footer">
      <QuietButton onClick={onCancel} disabled={busy}>
        Cancel
      </QuietButton>
      <PrimaryButton onClick={onSave} disabled={busy || !canSave}>
        <span className="inline-flex items-center gap-2">
          <Check size={16} aria-hidden="true" />
          {busy ? "Saving…" : saveLabel}
        </span>
      </PrimaryButton>
    </div>
  );
}
