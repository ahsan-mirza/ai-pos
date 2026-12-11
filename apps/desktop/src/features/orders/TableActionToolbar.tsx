import { Merge, MoveRight, Receipt, Split, Trash2 } from "lucide-react";
import { ui } from "../../components/shell/tokens";

export function TableActionToolbar({
  tablesOn,
  canMerge,
  splitOn,
  busy,
  canBill,
  showClear,
  onMove,
  onMerge,
  onSplit,
  onBill,
  onClear,
}: {
  tablesOn: boolean;
  canMerge: boolean;
  splitOn: boolean;
  busy?: boolean;
  canBill: boolean;
  showClear: boolean;
  onMove: () => void;
  onMerge: () => void;
  onSplit: () => void;
  onBill: () => void;
  onClear: () => void;
}) {
  return (
    <div className="space-y-2">
      <div className="flex gap-2">
        {tablesOn ? (
          <button type="button" disabled={busy} onClick={onMove} className={`${ui.secondaryAction} h-12 w-14 shrink-0 flex-col rounded-2xl text-[0.625rem]`}>
            <MoveRight size={16} aria-hidden="true" /> Move
          </button>
        ) : null}
        {canMerge ? (
          <button type="button" disabled={busy} onClick={onMerge} className={`${ui.secondaryAction} h-12 w-14 shrink-0 flex-col rounded-2xl text-[0.625rem]`}>
            <Merge size={16} aria-hidden="true" /> Merge
          </button>
        ) : null}
        {splitOn ? (
          <button type="button" disabled={busy || !canBill} onClick={onSplit} className={`${ui.secondaryAction} h-12 w-14 shrink-0 flex-col rounded-2xl text-[0.625rem]`}>
            <Split size={16} aria-hidden="true" /> Split
          </button>
        ) : null}
        <button type="button" disabled={busy || !canBill} onClick={onBill} className={`${ui.secondaryAction} h-12 flex-1 rounded-2xl text-xs`}>
          <Receipt size={15} aria-hidden="true" /> Bill
        </button>
      </div>
      {showClear ? (
        <button
          type="button"
          disabled={busy}
          onClick={onClear}
          className="inline-flex h-11 w-full items-center justify-center gap-1.5 rounded-2xl border border-red-200 bg-red-50 text-xs font-semibold text-red-700 hover:bg-red-100 disabled:opacity-40 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-200"
        >
          <Trash2 size={15} aria-hidden="true" /> Clear table
        </button>
      ) : null}
    </div>
  );
}
