import type { StockTransfer } from "@ai-pos/shared-types";
import { RowActionsMenu, type RowActionItem } from "@ai-pos/ui";
import { CheckCircle2, Eye, Truck, XCircle } from "lucide-react";
import { canCancel, canReceive, canShip } from "./transferMetrics";

export function transferRowActions({
  transfer,
  manage,
  online,
  onView,
  onShip,
  onReceive,
  onCancel,
}: {
  transfer: StockTransfer;
  manage: boolean;
  online: boolean;
  onView: (transfer: StockTransfer) => void;
  onShip: (transfer: StockTransfer) => void;
  onReceive: (transfer: StockTransfer) => void;
  onCancel: (transfer: StockTransfer) => void;
}): RowActionItem[] {
  const actions: RowActionItem[] = [
    {
      id: "view",
      label: "View details",
      icon: Eye,
      onSelect: () => onView(transfer),
    },
  ];
  if (!manage || !online) return actions;
  if (canShip(transfer)) {
    actions.push({
      id: "ship",
      label: "Ship from source",
      icon: Truck,
      onSelect: () => onShip(transfer),
    });
  }
  if (canReceive(transfer)) {
    actions.push({
      id: "receive",
      label: "Receive at destination",
      icon: CheckCircle2,
      onSelect: () => onReceive(transfer),
    });
  }
  if (canCancel(transfer)) {
    actions.push({
      id: "cancel",
      label: "Cancel transfer",
      icon: XCircle,
      tone: "danger",
      onSelect: () => onCancel(transfer),
    });
  }
  return actions;
}

export function TransferActionsMenu({
  transfer,
  actions,
}: {
  transfer: StockTransfer;
  actions: RowActionItem[];
}) {
  if (actions.length === 0) return null;
  return <RowActionsMenu label={transfer.number} actions={actions} />;
}
