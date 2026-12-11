import { RefreshCw } from "lucide-react";
import type { ReactNode } from "react";
import { PosIconButton } from "../../../components/shell/posControls";

/** Refresh and optional extras. Search/filters live on DataTable; New Category is on the page header. */
export function CategoryToolbar({
  onRefresh,
  refreshing = false,
  extraActions,
}: {
  onRefresh: () => void;
  refreshing?: boolean;
  extraActions?: ReactNode;
}) {
  return (
    <div className="flex min-w-0 flex-wrap items-center gap-[var(--pos-space-2)]">
      <PosIconButton label="Refresh" className="!h-11 !w-11 shrink-0 rounded-xl" onClick={onRefresh}>
        <RefreshCw size={16} aria-hidden="true" className={refreshing ? "animate-spin" : ""} />
      </PosIconButton>
      {extraActions}
    </div>
  );
}
