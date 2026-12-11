import type { ReactNode } from "react";

/** Persistent right-side order workspace shell used by Orders & Tables. */
export function SelectedTablePanel({
  empty,
  children,
}: {
  empty?: boolean;
  children: ReactNode;
}) {
  return (
    <aside
      aria-label={empty ? "Order" : "Active order"}
      className={`${empty ? "hidden lg:flex" : "flex"} fixed inset-0 z-30 min-h-0 flex-col border-zinc-200 bg-white lg:static lg:z-auto lg:w-[26.25rem] lg:border-l dark:border-white/10 dark:bg-charcoal`}
    >
      {children}
    </aside>
  );
}
