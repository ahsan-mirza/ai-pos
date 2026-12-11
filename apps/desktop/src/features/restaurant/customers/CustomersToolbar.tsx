import { actionHoverClass } from "@ai-pos/ui";
import { Plus, Send } from "lucide-react";
import type { ReactNode } from "react";
import { PrimaryButton } from "../../inventory/ui";

export function CustomersToolbar({
  onSendStatements,
  onNewCustomer,
  extra,
}: {
  onSendStatements: () => void;
  onNewCustomer: () => void;
  extra?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-center gap-2" data-customers="toolbar">
      {extra}
      <button
        type="button"
        onClick={onSendStatements}
        className={`inline-flex h-11 items-center gap-2 rounded-full border border-zinc-200 bg-white px-5 text-sm font-semibold text-zinc-700 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 ${actionHoverClass("info")}`}
      >
        <Send size={15} aria-hidden="true" /> Send statements
      </button>
      <PrimaryButton onClick={onNewCustomer}>
        <Plus size={16} aria-hidden="true" className="-ml-1 mr-1.5" />
        New customer
      </PrimaryButton>
    </div>
  );
}
