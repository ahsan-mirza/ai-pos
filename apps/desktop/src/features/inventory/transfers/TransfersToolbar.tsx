import { RefreshCw } from "lucide-react";
import { PosIconButton } from "../../../components/shell/posControls";

/** Export is omitted — no transfer workbook API. Refresh only. */
export function TransfersToolbar({
  onRefresh,
  refreshing = false,
  disabled = false,
}: {
  onRefresh: () => void;
  refreshing?: boolean;
  disabled?: boolean;
}) {
  return (
    <div className="flex items-center gap-2" data-transfers="toolbar">
      <PosIconButton
        className="!h-11 !w-11 shrink-0 rounded-xl"
        label="Refresh transfers"
        title="Refresh"
        disabled={disabled}
        onClick={onRefresh}
      >
        <RefreshCw size={18} aria-hidden="true" className={refreshing ? "animate-spin" : ""} />
      </PosIconButton>
    </div>
  );
}
