import { ChevronRight, Printer, Trash2 } from "lucide-react";
import { useState } from "react";
import { VoidOrderDetails } from "./VoidOrderDetails";
import { WasteItemDetails } from "./WasteItemDetails";
import { VoidWasteAuditTimeline } from "./VoidWasteAuditTimeline";
import type { VoidWasteRecord } from "./voidWasteRecords";

export function VoidWasteDetailsPanel({
  record,
  currency,
  onPrint,
}: {
  record: VoidWasteRecord | null;
  currency: string;
  onPrint?: (record: VoidWasteRecord) => void;
}) {
  const [showAudit, setShowAudit] = useState(false);

  if (record === null) {
    return (
      <aside className="flex min-h-[12rem] min-w-0 flex-col items-center justify-center gap-2 rounded-2xl border border-zinc-200 bg-white p-6 text-center shadow-[0_1px_2px_rgba(15,23,42,0.04)] dark:border-zinc-800 dark:bg-zinc-900">
        <span className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-orange-50 text-orange-700 dark:bg-orange-500/15 dark:text-orange-200">
          <Trash2 size={18} aria-hidden="true" />
        </span>
        <p className="text-sm font-semibold text-zinc-800 dark:text-zinc-100">Select a record</p>
        <p className="max-w-[14rem] text-sm text-zinc-500 dark:text-zinc-400">
          Void and waste details, reasons, and audit history appear here.
        </p>
      </aside>
    );
  }

  return (
    <aside className="flex min-h-0 min-w-0 flex-col overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)] dark:border-zinc-800 dark:bg-zinc-900">
      <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4">
        {showAudit ? (
          <div className="space-y-3">
            <button
              type="button"
              className="text-sm font-semibold text-primary"
              onClick={() => setShowAudit(false)}
            >
              ← Back to details
            </button>
            <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-50">Audit trail</h3>
            <VoidWasteAuditTimeline record={record} />
          </div>
        ) : record.kind === "void" ? (
          <VoidOrderDetails record={record} currency={currency} />
        ) : (
          <WasteItemDetails record={record} currency={currency} />
        )}
      </div>
      {!showAudit ? (
        <footer className="space-y-2 border-t border-zinc-200 px-4 py-3 dark:border-zinc-800">
          {record.kind === "void" && onPrint ? (
            <button
              type="button"
              className="inline-flex h-12 w-full items-center justify-center gap-1.5 rounded-xl border border-zinc-200 bg-white text-sm font-semibold dark:border-zinc-700 dark:bg-zinc-900"
              onClick={() => onPrint(record)}
            >
              <Printer size={16} aria-hidden="true" /> Print
            </button>
          ) : null}
          <button
            type="button"
            className="inline-flex h-12 w-full items-center justify-between rounded-xl border border-zinc-200 bg-white px-4 text-sm font-semibold dark:border-zinc-700 dark:bg-zinc-900"
            onClick={() => setShowAudit(true)}
          >
            View Audit Trail
            <ChevronRight size={16} aria-hidden="true" />
          </button>
        </footer>
      ) : null}
    </aside>
  );
}
