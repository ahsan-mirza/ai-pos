import { Layers, Plus, RefreshCw } from "lucide-react";
import type { ReactNode } from "react";
import { PosIconButton } from "../../../components/shell/posControls";
import { PrimaryButton, QuietButton } from "../ui";
import { PricingImportExport } from "./PricingImportExport";

export function PricingToolbar({
  canManageWorkbook,
  canPrice,
  online,
  query,
  selectedCount,
  onRefresh,
  onBulk,
  onUpdatePrice,
  onNotice,
  onChanged,
  extraActions,
}: {
  canManageWorkbook: boolean;
  canPrice: boolean;
  online: boolean;
  query: string;
  selectedCount: number;
  onRefresh: () => void;
  onBulk: () => void;
  onUpdatePrice: () => void;
  onNotice: (text: string) => void;
  onChanged: () => void;
  extraActions?: ReactNode;
}) {
  return (
    <div className="flex min-w-0 flex-wrap items-center gap-[var(--pos-space-2)]">
      <PosIconButton label="Refresh" className="!h-11 !w-11 shrink-0 rounded-xl" onClick={onRefresh}>
        <RefreshCw size={16} aria-hidden="true" />
      </PosIconButton>
      {canPrice ? (
        <QuietButton onClick={onBulk} disabled={!online || selectedCount === 0}>
          <span className="inline-flex items-center gap-2">
            <Layers size={16} aria-hidden="true" />
            Bulk Update{selectedCount > 0 ? ` (${selectedCount})` : ""}
          </span>
        </QuietButton>
      ) : null}
      {canManageWorkbook ? (
        <PricingImportExport online={online} query={query} onNotice={onNotice} onChanged={onChanged} />
      ) : null}
      {extraActions}
      {canPrice ? (
        <PrimaryButton onClick={onUpdatePrice} disabled={!online}>
          <span className="inline-flex items-center gap-2">
            <Plus size={16} aria-hidden="true" />
            Update Price
          </span>
        </PrimaryButton>
      ) : null}
    </div>
  );
}
