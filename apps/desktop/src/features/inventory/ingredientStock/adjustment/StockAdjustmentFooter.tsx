import { Save } from "lucide-react";
import { PrimaryButton, QuietButton } from "../../ui";

export function StockAdjustmentFooter({
  busy,
  canSave,
  onCancel,
  onSave,
}: {
  busy: boolean;
  canSave: boolean;
  onCancel: () => void;
  onSave: () => void;
}) {
  return (
    <div className="flex flex-wrap items-center justify-end gap-2">
      <QuietButton onClick={onCancel} disabled={busy}>
        Cancel
      </QuietButton>
      <PrimaryButton onClick={onSave} disabled={busy || !canSave}>
        <span className="inline-flex items-center gap-2">
          <Save size={16} aria-hidden="true" />
          {busy ? "Saving…" : "Save adjustment"}
        </span>
      </PrimaryButton>
    </div>
  );
}
