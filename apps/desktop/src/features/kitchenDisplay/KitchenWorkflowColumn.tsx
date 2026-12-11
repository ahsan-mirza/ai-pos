import { CheckCircle2, ChefHat, ClipboardList, Sparkles } from "lucide-react";
import type { ReactNode } from "react";
import type { WorkflowColumnId } from "./helpers";
import { KitchenEmptyState } from "./KitchenEmptyState";

const META: Record<
  WorkflowColumnId,
  { title: string; Icon: typeof ChefHat; surface: string; badge: string }
> = {
  incoming: {
    title: "Incoming",
    Icon: ClipboardList,
    surface: "bg-rose-50/80 dark:bg-rose-500/10",
    badge: "bg-rose-100 text-rose-800 dark:bg-rose-500/20 dark:text-rose-100",
  },
  preparing: {
    title: "Preparing",
    Icon: ChefHat,
    surface: "bg-sky-50/80 dark:bg-sky-500/10",
    badge: "bg-sky-100 text-sky-800 dark:bg-sky-500/20 dark:text-sky-100",
  },
  ready: {
    title: "Ready",
    Icon: Sparkles,
    surface: "bg-amber-50/80 dark:bg-amber-500/10",
    badge: "bg-amber-100 text-amber-900 dark:bg-amber-500/20 dark:text-amber-100",
  },
  completed: {
    title: "Completed",
    Icon: CheckCircle2,
    surface: "bg-emerald-50/70 dark:bg-emerald-500/10",
    badge: "bg-emerald-100 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-100",
  },
};

export function KitchenWorkflowColumn({
  id,
  count,
  children,
}: {
  id: WorkflowColumnId;
  count: number;
  children?: ReactNode;
}) {
  const meta = META[id];
  const empty = count === 0;
  return (
    <section
      className={`flex min-h-[22rem] min-w-[17rem] flex-1 flex-col rounded-2xl p-3 ${meta.surface}`}
      data-kds="workflow-column"
      data-column={id}
      aria-label={`${meta.title}, ${count} tickets`}
    >
      <header className="mb-3 flex items-center gap-2 px-1">
        <meta.Icon className="h-4 w-4 text-zinc-600 dark:text-zinc-300" aria-hidden="true" />
        <h3 className="text-sm font-semibold text-zinc-800 dark:text-zinc-100">{meta.title}</h3>
        <span className={`ms-auto inline-flex h-6 min-w-6 items-center justify-center rounded-full px-1.5 text-xs font-bold tabular-nums ${meta.badge}`}>
          {count}
        </span>
      </header>
      <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto">
        {empty ? <KitchenEmptyState column={id} /> : children}
      </div>
    </section>
  );
}
