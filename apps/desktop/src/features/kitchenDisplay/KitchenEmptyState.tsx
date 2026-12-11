import type { WorkflowColumnId } from "./helpers";

const COPY: Record<WorkflowColumnId, { title: string; body: string }> = {
  incoming: { title: "No incoming tickets", body: "New orders appear here as soon as the register sends them." },
  preparing: { title: "Nothing preparing", body: "Start cooking from Incoming to move tickets here." },
  ready: { title: "Nothing ready", body: "Mark tickets Ready when every line is finished." },
  completed: { title: "No completed tickets", body: "Served and handed-over tickets stay here briefly." },
};

export function KitchenEmptyState({ column }: { column: WorkflowColumnId }) {
  const copy = COPY[column];
  return (
    <div
      className="flex flex-1 flex-col items-center justify-center rounded-2xl border border-dashed border-zinc-200 bg-white/60 px-4 py-10 text-center dark:border-zinc-700 dark:bg-zinc-900/40"
      data-kds="empty"
      data-column={column}
    >
      <p className="text-sm font-semibold text-zinc-700 dark:text-zinc-200">{copy.title}</p>
      <p className="mt-1 max-w-[16rem] text-xs text-zinc-500 dark:text-zinc-400">{copy.body}</p>
    </div>
  );
}
