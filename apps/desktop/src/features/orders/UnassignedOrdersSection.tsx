import type { Order } from "@ai-pos/shared-types";
import type { ReactNode } from "react";

export function UnassignedOrdersSection({
  title,
  children,
  empty,
}: {
  title: string;
  children: ReactNode;
  empty?: boolean;
}) {
  return (
    <section aria-label={title}>
      <h2 className="mb-2 text-sm font-semibold text-zinc-900 dark:text-zinc-50">{title}</h2>
      <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
        {children}
        {empty ? <p className="text-sm text-zinc-500 dark:text-white/50">No open tabs.</p> : null}
      </div>
    </section>
  );
}

export type { Order };
