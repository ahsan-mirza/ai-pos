/**
 * Canonical open-order number (`Order.number` ≡ `DiningTable.order_number` ≡ `KitchenTicket.number`).
 * Guests and kitchen staff track status by this number — keep it visually dominant.
 */
export function OrderNumberBadge({
  number,
  displayTag,
  size = "md",
  className = "",
}: {
  number: number | null | undefined;
  displayTag?: string | null;
  size?: "sm" | "md" | "lg";
  className?: string;
}) {
  if (number == null && !displayTag) return null;
  const pad =
    size === "lg" ? "px-3 py-1.5 text-base" : size === "sm" ? "px-2 py-0.5 text-xs" : "px-2.5 py-1 text-sm";
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full bg-orange-500 font-bold tabular-nums text-white ${pad} ${className}`}
      title="Order number for kitchen and customer waiting displays"
    >
      {number != null ? <span>#{number}</span> : null}
      {displayTag ? <span className="font-semibold opacity-90">{displayTag}</span> : null}
    </span>
  );
}

export function formatOrderNumber(number: number | null | undefined): string {
  if (number == null) return "";
  return `#${number}`;
}
