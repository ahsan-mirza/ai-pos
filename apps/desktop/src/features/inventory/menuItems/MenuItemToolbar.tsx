import { Plus, RefreshCw } from "lucide-react";
import type { ReactNode } from "react";
import { PosIconButton } from "../../../components/shell/posControls";
import { PrimaryButton } from "../ui";
import { MenuItemImportExport } from "./MenuItemImportExport";

export function MenuItemToolbar({
  canManage,
  canAdd,
  online,
  query,
  addLabel,
  onRefresh,
  onAdd,
  onNotice,
  onChanged,
  extraActions,
}: {
  canManage: boolean;
  canAdd: boolean;
  online: boolean;
  query: string;
  addLabel: string;
  onRefresh: () => void;
  onAdd: () => void;
  onNotice: (text: string) => void;
  onChanged: () => void;
  extraActions?: ReactNode;
}) {
  return (
    <div className="flex min-w-0 flex-wrap items-center gap-[var(--pos-space-2)]">
      <PosIconButton label="Refresh" className="!h-11 !w-11 shrink-0 rounded-xl" onClick={onRefresh}>
        <RefreshCw size={16} aria-hidden="true" />
      </PosIconButton>
      {canManage ? (
        <MenuItemImportExport online={online} query={query} onNotice={onNotice} onChanged={onChanged} />
      ) : null}
      {extraActions}
      {canAdd ? (
        <PrimaryButton onClick={onAdd} disabled={!online}>
          <span className="inline-flex items-center gap-2">
            <Plus size={16} aria-hidden="true" />
            {addLabel}
          </span>
        </PrimaryButton>
      ) : null}
    </div>
  );
}
