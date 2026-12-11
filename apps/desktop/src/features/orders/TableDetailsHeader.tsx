import { ChefHat, Users, X } from "lucide-react";
import type { ReactNode } from "react";
import { DrawerHeader } from "../../components/shell/Drawer";
import { OrderNumberBadge } from "./OrderNumberBadge";
import { TableOccupancyIndicator } from "./TableOccupancyIndicator";
import { TableStatusBadge } from "./TableStatusBadge";

export function TableDetailsHeader({
  title,
  orderNumber,
  displayTag,
  occupied,
  covers,
  seats,
  durationLabel,
  kitchenLabel,
  extraBadges,
  onClose,
}: {
  title: string;
  orderNumber: number;
  displayTag?: string | null;
  occupied: boolean;
  covers: number;
  seats?: number;
  durationLabel: string;
  kitchenLabel: string;
  extraBadges?: ReactNode;
  onClose: () => void;
}) {
  return (
    <>
      <DrawerHeader
        title={title}
        badge={<OrderNumberBadge number={orderNumber} displayTag={displayTag} size="lg" />}
      >
        <button
          type="button"
          aria-label="Close order"
          onClick={onClose}
          className="flex h-11 w-11 items-center justify-center rounded-full hover:bg-zinc-100 dark:hover:bg-white/10"
        >
          <X size={18} aria-hidden="true" />
        </button>
      </DrawerHeader>
      <div className="flex flex-wrap items-center gap-1.5 px-4 pt-3 text-xs">
        {occupied ? <TableStatusBadge status="ordered" /> : null}
        {seats != null ? <TableOccupancyIndicator covers={covers} seats={seats} /> : (
          <span className="inline-flex items-center gap-1 text-zinc-500 dark:text-white/50">
            <Users size={13} aria-hidden="true" /> {covers} {covers === 1 ? "guest" : "guests"}
          </span>
        )}
        <span className="text-zinc-500 dark:text-white/50">· {durationLabel}</span>
        <span className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2 py-0.5 font-semibold text-primary">
          <ChefHat size={12} aria-hidden="true" /> Kitchen: {kitchenLabel}
        </span>
        {extraBadges}
      </div>
    </>
  );
}
