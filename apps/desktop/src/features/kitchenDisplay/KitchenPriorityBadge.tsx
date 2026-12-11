import type { TicketAge } from "@ai-pos/shared-types";

/** Expedite/overdue indicator from server preparation targets — never invents priority. */
export function KitchenPriorityBadge({ age }: { age: TicketAge }) {
  if (age === "fresh") return null;
  return (
    <span
      className={`inline-flex h-6 items-center rounded-full px-2 text-[0.6875rem] font-bold uppercase tracking-wide ${
        age === "late"
          ? "bg-red-600 text-white"
          : "bg-amber-400 text-zinc-950"
      }`}
      data-kds="priority"
    >
      {age === "late" ? "Overdue" : "Expedite"}
    </span>
  );
}
