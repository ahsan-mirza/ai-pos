import { RefreshCw } from "lucide-react";
import type { ReactNode } from "react";
import { PosIconButton } from "../../../components/shell/posControls";
import { AdjustmentExport } from "./AdjustmentExport";
import type { MovementRow } from "../api";

export function StockAdjustmentsToolbar({
  rows,
  onRefresh,
  refreshing = false,
  extraActions,
}: {
  rows: readonly MovementRow[];
  onRefresh: () => void;
  refreshing?: boolean;
  extraActions?: ReactNode;
}) {
  return (
    <div className="flex min-w-0 flex-wrap items-center gap-[var(--pos-space-2)]">
      <PosIconButton label="Refresh" className="!h-11 !w-11 shrink-0 rounded-xl" onClick={onRefresh}>
        <RefreshCw size={16} aria-hidden="true" className={refreshing ? "animate-spin" : ""} />
      </PosIconButton>
      <AdjustmentExport rows={rows} />
      {extraActions}
    </div>
  );
}
