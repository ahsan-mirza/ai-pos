import type { ReactNode } from "react";
import { PriceListHeader } from "./PriceListHeader";
import { PriceListStepNavigation } from "./PriceListStepNavigation";
import type { PriceListModalStep } from "./priceListProfile";

export function PriceListModalShell({
  title,
  description,
  badge,
  step,
  furthest,
  onStep,
  onClose,
  summary,
  footer,
  children,
}: {
  title: string;
  description: string;
  badge?: ReactNode;
  step: PriceListModalStep;
  furthest: PriceListModalStep;
  onStep: (step: PriceListModalStep) => void;
  onClose: () => void;
  summary: ReactNode;
  footer: ReactNode;
  children: ReactNode;
}) {
  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-[#1A191D]/60 p-2 sm:p-3"
      role="presentation"
      onMouseDown={(event) => event.target === event.currentTarget && onClose()}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="flex h-[96vh] max-h-[96vh] w-[96vw] min-w-0 max-w-6xl flex-col overflow-hidden rounded-3xl bg-white shadow-xl dark:bg-zinc-950"
      >
        <PriceListHeader title={title} description={description} onClose={onClose} badge={badge} />
        <div className="grid min-h-0 flex-1 grid-cols-1 lg:grid-cols-[14rem_minmax(0,1fr)_16rem]">
          <aside className="hidden min-h-0 overflow-y-auto border-b border-zinc-200 p-4 lg:block lg:border-b-0 lg:border-e dark:border-zinc-800">
            <PriceListStepNavigation step={step} furthest={furthest} onSelect={onStep} />
          </aside>
          <div className="min-h-0 overflow-y-auto p-4 sm:p-5">
            <div className="mb-4 lg:hidden">
              <PriceListStepNavigation step={step} furthest={furthest} onSelect={onStep} />
            </div>
            {children}
          </div>
          <aside className="min-h-0 overflow-y-auto border-t border-zinc-200 p-4 lg:border-s lg:border-t-0 dark:border-zinc-800">
            {summary}
          </aside>
        </div>
        <div className="shrink-0 border-t border-zinc-200 p-4 dark:border-zinc-800">{footer}</div>
      </div>
    </div>
  );
}
