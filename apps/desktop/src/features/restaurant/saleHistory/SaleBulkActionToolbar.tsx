import { Ban, Download, Mail, Printer, ReceiptText, RotateCcw } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import type { Bill } from "../billHistory";
import { canReverse } from "../billHistory";

function BulkButton({
  icon: Icon,
  label,
  onClick,
  disabled = false,
}: {
  icon: LucideIcon;
  label: string;
  onClick: () => void;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      className="inline-flex h-11 items-center gap-1 rounded-full border border-line px-2.5 text-xs font-semibold disabled:opacity-40 dark:border-zinc-700"
      onClick={onClick}
    >
      <Icon size={13} aria-hidden="true" /> {label}
    </button>
  );
}

export function SaleBulkActionToolbar({
  bills,
  canReturn,
  onPrint,
  onReprint,
  onEmail,
  onExport,
  onReturn,
  onCancel,
}: {
  bills: readonly Bill[];
  canReturn: boolean;
  onPrint: (bills: readonly Bill[]) => void;
  onReprint: (bills: readonly Bill[]) => void;
  onEmail: (bills: readonly Bill[]) => void;
  onExport: (bills: readonly Bill[]) => void;
  onReturn: (bill: Bill) => void;
  onCancel: (bill: Bill) => void;
}) {
  if (bills.length === 0) return null;
  const first = bills[0]!;
  return (
    <div className="flex flex-wrap items-center gap-2 border-t border-line px-3 py-2 text-sm dark:border-zinc-800">
      <span className="font-semibold">{bills.length} selected</span>
      <BulkButton icon={Printer} label="Print" onClick={() => onPrint(bills)} />
      <BulkButton icon={ReceiptText} label="Reprint" onClick={() => onReprint(bills)} />
      <BulkButton icon={Mail} label="Email" onClick={() => onEmail(bills)} />
      <BulkButton icon={Download} label="Export" onClick={() => onExport(bills)} />
      {canReturn ? <BulkButton icon={RotateCcw} label="Return" disabled={bills.length !== 1} onClick={() => onReturn(first)} /> : null}
      {canReturn ? (
        <BulkButton icon={Ban} label="Cancel" disabled={bills.length !== 1 || !canReverse(first)} onClick={() => onCancel(first)} />
      ) : null}
    </div>
  );
}
