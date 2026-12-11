import type { ReactNode } from "react";

export function TableSeatSelector({
  seats,
  value,
  onChange,
  allowNone = false,
  label = "Seat",
}: {
  seats: number;
  value: number | null;
  onChange: (seat: number | null) => void;
  allowNone?: boolean;
  label?: string;
}) {
  const max = Math.max(0, Math.min(seats, 12));
  const choices = Array.from({ length: max }, (_, index) => index + 1);
  return (
    <div className="flex flex-wrap items-center gap-1.5 text-[0.6875rem] font-semibold" role="group" aria-label={label}>
      <span className="text-zinc-500 dark:text-white/50">{label}</span>
      {allowNone ? (
        <SeatChip pressed={value === null} onClick={() => onChange(null)}>
          —
        </SeatChip>
      ) : null}
      {choices.map((count) => (
        <SeatChip key={count} pressed={value === count} onClick={() => onChange(count)}>
          {count}
        </SeatChip>
      ))}
    </div>
  );
}

function SeatChip({
  pressed,
  onClick,
  children,
}: {
  pressed: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      onClick={onClick}
      className={`h-11 min-w-11 rounded-full px-2 text-sm tabular-nums ${
        pressed ? "bg-primary text-white" : "bg-zinc-200/70 dark:bg-white/10"
      }`}
    >
      {children}
    </button>
  );
}
