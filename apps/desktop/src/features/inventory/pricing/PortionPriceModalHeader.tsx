import { UtensilsCrossed, X } from "lucide-react";
import { PosIconButton } from "../../../components/shell/posControls";

export function PortionPriceModalHeader({
  title,
  subtitle,
  onClose,
  closeDisabled,
}: {
  title: string;
  subtitle: string;
  onClose: () => void;
  closeDisabled?: boolean;
}) {
  return (
    <div className="flex items-start justify-between gap-3">
      <div className="flex min-w-0 items-start gap-3">
        <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary text-white">
          <UtensilsCrossed className="h-5 w-5" aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <h2 className="text-xl font-semibold text-zinc-900 dark:text-zinc-50">{title}</h2>
          <p className="mt-0.5 text-sm text-zinc-500">{subtitle}</p>
        </div>
      </div>
      <PosIconButton
        variant="ghost"
        size="md"
        label="Close"
        disabled={closeDisabled}
        onClick={onClose}
        className="!text-zinc-500"
      >
        <X size={18} aria-hidden="true" />
      </PosIconButton>
    </div>
  );
}
