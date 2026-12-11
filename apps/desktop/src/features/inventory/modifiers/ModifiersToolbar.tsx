import { RefreshCw } from "lucide-react";
import type { ReactNode } from "react";
import { PosIconButton } from "../../../components/shell/posControls";
import { CatalogueWorkbookActions } from "../CatalogueWorkbookActions";

/** Refresh plus catalogue workbook Import/Export (same endpoints as Business Pro Modifiers). */
export function ModifiersToolbar({
  online,
  canImportExport,
  query = "",
  refreshing = false,
  onRefresh,
  onNotice,
  onChanged,
  extraActions,
}: {
  online: boolean;
  canImportExport: boolean;
  query?: string;
  refreshing?: boolean;
  onRefresh: () => void;
  onNotice: (text: string) => void;
  onChanged: () => void;
  extraActions?: ReactNode;
}) {
  return (
    <div className="flex min-w-0 flex-wrap items-center gap-[var(--pos-space-2)]">
      <PosIconButton label="Refresh" className="!h-11 !w-11 shrink-0 rounded-xl" onClick={onRefresh}>
        <RefreshCw size={16} aria-hidden="true" className={refreshing ? "animate-spin" : ""} />
      </PosIconButton>
      {canImportExport ? (
        <CatalogueWorkbookActions online={online} query={query} onNotice={onNotice} onChanged={onChanged} />
      ) : null}
      {extraActions}
    </div>
  );
}
