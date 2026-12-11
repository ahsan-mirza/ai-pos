import { Banknote, CreditCard, Smartphone } from "lucide-react";
import { methodLabel } from "../billHistory";

export function PaymentMethodBadge({ method }: { method: string }) {
  const Icon =
    method === "card" || method === "bnpl"
      ? CreditCard
      : method === "qr"
        ? Smartphone
        : Banknote;
  return (
    <span className="inline-flex items-center gap-1.5 text-sm font-medium text-zinc-700 dark:text-zinc-200">
      <Icon size={14} aria-hidden="true" className="shrink-0 text-zinc-500 dark:text-zinc-400" />
      {methodLabel(method)}
    </span>
  );
}
