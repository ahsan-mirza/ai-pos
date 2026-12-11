import { Users } from "lucide-react";

export function TableOccupancyIndicator({
  covers,
  seats,
}: {
  covers: number;
  seats: number;
}) {
  const over = seats > 0 && covers > seats;
  return (
    <span
      className={`inline-flex items-center gap-1 text-xs ${over ? "font-semibold text-amber-700 dark:text-amber-300" : "text-zinc-500 dark:text-white/50"}`}
      title={over ? "Guests exceed configured capacity" : undefined}
    >
      <Users size={13} aria-hidden="true" />
      {covers} / {seats}
    </span>
  );
}
