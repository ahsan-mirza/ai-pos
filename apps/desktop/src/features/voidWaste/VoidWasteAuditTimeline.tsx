import { formatDateTime } from "@ai-pos/ui";
import type { VoidWasteRecord } from "./voidWasteRecords";

export function VoidWasteAuditTimeline({ record }: { record: VoidWasteRecord }) {
  const events = [
    {
      at: record.at,
      label: record.kind === "void" ? "Void recorded" : "Waste posted to stock ledger",
      actor: record.actor,
    },
  ];
  if (record.note.trim()) {
    events.push({ at: record.at, label: `Note: ${record.note}`, actor: record.actor });
  }
  return (
    <ol className="space-y-3 text-sm">
      {events.map((event, index) => (
        <li key={`${event.label}-${index}`} className="relative border-s-2 border-zinc-200 ps-4 dark:border-zinc-700">
          <p className="font-medium text-zinc-900 dark:text-zinc-50">{event.label}</p>
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            {event.at ? formatDateTime(event.at) : "—"} · {event.actor}
          </p>
        </li>
      ))}
    </ol>
  );
}
