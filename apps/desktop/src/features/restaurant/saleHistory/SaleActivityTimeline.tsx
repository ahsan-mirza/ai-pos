import { formatDateTime } from "@ai-pos/ui";
import type { Bill } from "../billHistory";

export function SaleActivityTimeline({ bill }: { bill: Bill }) {
  return (
    <ol className="space-y-2">
      {bill.activity.map((entry, index) => (
        <li key={`${entry.at}-${index}`}>
          <span className="font-medium">{entry.label}</span>
          <span className="mt-0.5 block text-xs text-charcoal/50 dark:text-zinc-500">{formatDateTime(entry.at)}</span>
        </li>
      ))}
      <li className="text-charcoal/60 dark:text-zinc-400">
        {bill.sync === "pending" ? "Waiting to sync to the server." : "Synced from the saved invoice."}
      </li>
    </ol>
  );
}
