import { Bike, ShoppingBag, UtensilsCrossed } from "lucide-react";
import type { KitchenTicket, TicketAge } from "@ai-pos/shared-types";
import { KitchenPreparationTimer } from "./KitchenPreparationTimer";
import { KitchenPriorityBadge } from "./KitchenPriorityBadge";
import { relativeAgo, serviceLabel } from "./helpers";

function ServiceIcon({ type }: { type: string }) {
  if (type === "TAKEAWAY") return <ShoppingBag className="h-3.5 w-3.5" aria-hidden="true" />;
  if (type === "DELIVERY") return <Bike className="h-3.5 w-3.5" aria-hidden="true" />;
  return <UtensilsCrossed className="h-3.5 w-3.5" aria-hidden="true" />;
}

export function KitchenOrderHeader({
  ticket,
  now,
  age,
  timerMode = "ago",
  timerTone = "neutral",
  timerFrom,
}: {
  ticket: KitchenTicket;
  now: number;
  age: TicketAge;
  timerMode?: "clock" | "ago";
  timerTone?: "neutral" | "warn" | "ready";
  timerFrom?: string;
}) {
  const from = timerFrom ?? ticket.started_at ?? ticket.fired_at;
  return (
    <header className="space-y-2" data-kds="order-header">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-lg font-bold tracking-tight text-zinc-900 dark:text-zinc-50">#{ticket.number}</p>
          <p className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs font-medium text-zinc-500 dark:text-zinc-400">
            <span className="inline-flex items-center gap-1">
              <ServiceIcon type={ticket.service_type} />
              {serviceLabel(ticket.service_type)}
            </span>
            <span aria-hidden="true">·</span>
            <span className="truncate">{ticket.label}</span>
          </p>
        </div>
        <div className="flex flex-col items-end gap-1">
          <KitchenPriorityBadge age={age} />
          <KitchenPreparationTimer from={from} now={now} age={age} mode={timerMode} tone={timerTone} />
        </div>
      </div>
      <p className="sr-only">Received {relativeAgo(ticket.fired_at, now)}</p>
    </header>
  );
}
