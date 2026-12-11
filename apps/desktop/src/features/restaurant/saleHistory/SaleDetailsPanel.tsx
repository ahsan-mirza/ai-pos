import { ChevronDown, Printer, Undo2 } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import { canReverse, type Bill } from "../billHistory";
import { SaleDetailsHeader } from "./SaleDetailsHeader";
import { SaleDetailsTabs } from "./SaleDetailsTabs";
import { SaleNoSelectionState } from "./SaleEmptyState";

export function SaleDetailsPanel({
  bill,
  canReturn,
  canCustomer,
  showChannel,
  onPrint,
  onReprint,
  onEmail,
  onShare,
  onReturn,
  onCancel,
  onCustomer,
}: {
  bill: Bill | null;
  canReturn: boolean;
  canCustomer: boolean;
  showChannel?: boolean;
  onPrint: (bill: Bill) => void;
  onReprint: (bill: Bill) => void;
  onEmail: (bill: Bill) => void;
  onShare: (bill: Bill) => void;
  onReturn: (bill: Bill) => void;
  onCancel: (bill: Bill) => void;
  onCustomer: (bill: Bill) => void;
}) {
  const [tab, setTab] = useState("items");
  const [moreOpen, setMoreOpen] = useState(false);
  const moreId = useId();
  const moreRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setTab("items");
    setMoreOpen(false);
  }, [bill?.id]);

  useEffect(() => {
    if (!moreOpen) return;
    const onDoc = (event: MouseEvent) => {
      if (!moreRef.current?.contains(event.target as Node)) setMoreOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMoreOpen(false);
    };
    document.addEventListener("mousedown", onDoc);
    window.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDoc);
      window.removeEventListener("keydown", onKey);
    };
  }, [moreOpen]);

  if (bill === null) return <SaleNoSelectionState />;

  const returnable = canReturn && canReverse(bill);

  return (
    <aside className="flex min-h-0 min-w-0 flex-col overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)] dark:border-zinc-800 dark:bg-zinc-900">
      <SaleDetailsHeader bill={bill} showChannel={showChannel} />
      <div className="mt-1 min-h-0 flex-1 overflow-y-auto">
        <SaleDetailsTabs bill={bill} tab={tab} onTabChange={setTab} />
      </div>
      <footer className="flex flex-wrap items-center gap-2 border-t border-zinc-200 px-4 py-3 dark:border-zinc-800">
        <button
          type="button"
          className="inline-flex h-12 min-w-[7.5rem] flex-1 items-center justify-center gap-1.5 rounded-xl bg-primary px-4 text-sm font-semibold text-white shadow-sm sm:flex-none"
          onClick={() => onPrint(bill)}
        >
          <Printer size={16} aria-hidden="true" /> Print Bill
        </button>
        {canReturn ? (
          <button
            type="button"
            className="inline-flex h-12 min-w-[7.5rem] flex-1 items-center justify-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-4 text-sm font-semibold text-zinc-800 disabled:opacity-40 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 sm:flex-none"
            disabled={!returnable}
            title={returnable ? undefined : "This invoice has already been returned or cancelled."}
            onClick={() => onReturn(bill)}
          >
            <Undo2 size={16} aria-hidden="true" /> Refund
          </button>
        ) : null}
        <div className="relative" ref={moreRef}>
          <button
            type="button"
            className="inline-flex h-12 items-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-4 text-sm font-semibold dark:border-zinc-700 dark:bg-zinc-900"
            aria-haspopup="menu"
            aria-expanded={moreOpen}
            aria-controls={moreId}
            onClick={() => setMoreOpen((open) => !open)}
          >
            More Actions <ChevronDown size={15} aria-hidden="true" />
          </button>
          {moreOpen ? (
            <div
              id={moreId}
              role="menu"
              className="absolute bottom-full end-0 z-20 mb-2 min-w-[12rem] overflow-hidden rounded-2xl border border-zinc-200 bg-white py-1 shadow-lg dark:border-zinc-700 dark:bg-zinc-900"
            >
              <MoreItem label="Reprint" onSelect={() => { setMoreOpen(false); onReprint(bill); }} />
              <MoreItem label="Email" onSelect={() => { setMoreOpen(false); onEmail(bill); }} />
              <MoreItem label="Share" onSelect={() => { setMoreOpen(false); onShare(bill); }} />
              {canCustomer && bill.customerId ? (
                <MoreItem label="Customer credit" onSelect={() => { setMoreOpen(false); onCustomer(bill); }} />
              ) : null}
              {canReturn ? (
                <MoreItem
                  label="Cancel"
                  danger
                  disabled={!returnable}
                  onSelect={() => {
                    setMoreOpen(false);
                    onCancel(bill);
                  }}
                />
              ) : null}
            </div>
          ) : null}
        </div>
      </footer>
    </aside>
  );
}

function MoreItem({
  label,
  onSelect,
  danger,
  disabled,
}: {
  label: string;
  onSelect: () => void;
  danger?: boolean;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      role="menuitem"
      disabled={disabled}
      className={`flex h-11 w-full items-center px-3 text-left text-sm font-medium disabled:opacity-40 ${
        danger ? "text-red-700 dark:text-red-300" : "text-zinc-800 dark:text-zinc-100"
      } hover:bg-zinc-50 dark:hover:bg-white/5`}
      onClick={onSelect}
    >
      {label}
    </button>
  );
}
