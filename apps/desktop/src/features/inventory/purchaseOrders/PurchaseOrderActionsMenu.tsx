import { RowActionsMenu, type RowActionItem } from "@ai-pos/ui";
import { Eye, PackageCheck, Send, Trash2 } from "lucide-react";
import type { PurchaseOrder } from "../api";
import { canCancel, canPlace, canReceive } from "./purchaseOrderMetrics";

export function purchaseOrderRowActions({
  order,
  busy,
  online,
  canWrite,
  onOpen,
  onPlace,
  onReceive,
  onCancel,
}: {
  order: PurchaseOrder;
  busy: boolean;
  online: boolean;
  canWrite: boolean;
  onOpen: (order: PurchaseOrder) => void;
  onPlace: (order: PurchaseOrder) => void;
  onReceive: (order: PurchaseOrder) => void;
  onCancel: (order: PurchaseOrder) => void;
}): RowActionItem[] {
  const actions: RowActionItem[] = [
    {
      id: "open",
      label: "Open",
      icon: Eye,
      disabled: busy,
      onSelect: () => onOpen(order),
    },
  ];
  if (!canWrite) return actions;
  if (canPlace(order)) {
    actions.push({
      id: "place",
      label: "Place order",
      icon: Send,
      disabled: !online || busy,
      onSelect: () => onPlace(order),
    });
  }
  if (canReceive(order)) {
    actions.push({
      id: "receive",
      label: "Receive goods",
      icon: PackageCheck,
      disabled: !online || busy,
      onSelect: () => onReceive(order),
    });
  }
  if (canCancel(order)) {
    actions.push({
      id: "cancel",
      label: "Cancel",
      icon: Trash2,
      tone: "danger",
      disabled: !online || busy,
      onSelect: () => onCancel(order),
    });
  }
  return actions;
}

export function PurchaseOrderActionsMenu({
  order,
  actions,
}: {
  order: PurchaseOrder;
  actions: RowActionItem[];
}) {
  if (actions.length === 0) return null;
  return <RowActionsMenu label={order.number} actions={actions} />;
}
