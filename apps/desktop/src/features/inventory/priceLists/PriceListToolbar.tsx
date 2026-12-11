import { Download, Plus, RefreshCw, Upload, Users } from "lucide-react";
import type { ReactNode } from "react";
import { PosIconButton } from "../../../components/shell/posControls";
import { PrimaryButton, QuietButton } from "../ui";

export function PriceListToolbar({
  canManage,
  online,
  selectedCount,
  onRefresh,
  onImport,
  onExport,
  onCreate,
  onManageGroups,
  extraActions,
}: {
  canManage: boolean;
  online: boolean;
  selectedCount: number;
  onRefresh: () => void;
  onImport: () => void;
  onExport: () => void;
  onCreate: () => void;
  onManageGroups?: () => void;
  extraActions?: ReactNode;
}) {
  const oneSelected = selectedCount === 1;
  return (
    <div className="flex min-w-0 flex-wrap items-center gap-[var(--pos-space-2)]">
      <PosIconButton label="Refresh" className="!h-11 !w-11 shrink-0 rounded-xl" onClick={onRefresh}>
        <RefreshCw size={16} aria-hidden="true" />
      </PosIconButton>
      {canManage && onManageGroups ? (
        <QuietButton onClick={onManageGroups} disabled={!online}>
          <span className="inline-flex items-center gap-2">
            <Users size={16} aria-hidden="true" />
            Groups
          </span>
        </QuietButton>
      ) : null}
      {canManage ? (
        <span title={oneSelected ? "Import CSV into the selected list" : "Select one price list to import"}>
          <QuietButton onClick={onImport} disabled={!online || !oneSelected}>
            <span className="inline-flex items-center gap-2">
              <Upload size={16} aria-hidden="true" />
              Import Excel
            </span>
          </QuietButton>
        </span>
      ) : null}
      <span title={oneSelected ? "Export selected list as CSV" : "Select one price list to export"}>
        <QuietButton onClick={onExport} disabled={!online || !oneSelected}>
          <span className="inline-flex items-center gap-2">
            <Download size={16} aria-hidden="true" />
            Export Excel
          </span>
        </QuietButton>
      </span>
      {extraActions}
      {canManage ? (
        <PrimaryButton onClick={onCreate} disabled={!online}>
          <span className="inline-flex items-center gap-2">
            <Plus size={16} aria-hidden="true" />
            New Price List
          </span>
        </PrimaryButton>
      ) : null}
    </div>
  );
}
