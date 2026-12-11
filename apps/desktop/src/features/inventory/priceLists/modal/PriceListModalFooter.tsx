import { ArrowLeft, ArrowRight } from "lucide-react";
import { PrimaryButton, QuietButton } from "../../ui";

export function PriceListModalFooter({
  canBack,
  canNext,
  canSave,
  busy,
  online,
  nextLabel,
  onCancel,
  onBack,
  onNext,
  onSave,
}: {
  canBack: boolean;
  canNext: boolean;
  canSave: boolean;
  busy: boolean;
  online: boolean;
  nextLabel: string;
  onCancel: () => void;
  onBack: () => void;
  onNext: () => void;
  onSave: () => void;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <QuietButton onClick={onCancel} disabled={busy}>
        Cancel
      </QuietButton>
      <div className="flex flex-wrap gap-2">
        {canBack ? (
          <QuietButton onClick={onBack} disabled={busy}>
            <span className="inline-flex items-center gap-2">
              <ArrowLeft size={16} aria-hidden="true" />
              Previous
            </span>
          </QuietButton>
        ) : null}
        {canSave ? (
          <PrimaryButton disabled={busy || !online} onClick={onSave}>
            {busy ? "Saving…" : "Save price list"}
          </PrimaryButton>
        ) : (
          <PrimaryButton disabled={busy || !canNext} onClick={onNext}>
            <span className="inline-flex items-center gap-2">
              {nextLabel}
              <ArrowRight size={16} aria-hidden="true" />
            </span>
          </PrimaryButton>
        )}
      </div>
    </div>
  );
}
