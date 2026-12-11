import { Info, Save } from "lucide-react";
import type { ReactNode } from "react";
import { PrimaryButton, QuietButton } from "../ui";

export function PortionPriceModalFooter({
  status,
  busy,
  saveDisabled,
  saveLabel = "Save prices",
  onCancel,
  onSave,
}: {
  status: ReactNode;
  busy?: boolean;
  saveDisabled?: boolean;
  saveLabel?: string;
  onCancel: () => void;
  onSave: () => void;
}) {
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <p className="inline-flex items-start gap-2 text-sm text-zinc-600 dark:text-zinc-300">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
        <span>{status}</span>
      </p>
      <div className="flex flex-wrap justify-end gap-2">
        <QuietButton onClick={onCancel} disabled={busy}>
          Cancel
        </QuietButton>
        <PrimaryButton onClick={onSave} disabled={busy || saveDisabled}>
          <Save size={16} aria-hidden="true" />
          {busy ? "Saving…" : saveLabel}
        </PrimaryButton>
      </div>
    </div>
  );
}
