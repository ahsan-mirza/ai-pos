import { RefreshCw } from "lucide-react";
import { PosIconButton } from "../../../components/shell/posControls";

export function ReplenishmentToolbar({
  onRefresh,
  refreshing = false,
  disabled = false,
}: {
  onRefresh: () => void;
  refreshing?: boolean;
  disabled?: boolean;
}) {
  return (
    <div className="flex items-center gap-2" data-replenishment="toolbar">
      <PosIconButton
        className="!h-11 !w-11 shrink-0 rounded-xl"
        label="Refresh replenishment"
        title="Refresh"
        disabled={disabled}
        onClick={onRefresh}
      >
        <RefreshCw size={18} aria-hidden="true" className={refreshing ? "animate-spin" : ""} />
      </PosIconButton>
    </div>
  );
}
