import type { ReactNode } from "react";

/**
 * Full-screen table detail on narrow / tablet portrait layouts.
 * Wide POS keeps the persistent `SelectedTablePanel` instead.
 */
export function TableDetailsDrawer({
  open,
  children,
}: {
  open: boolean;
  children: ReactNode;
}) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-40 flex flex-col bg-white dark:bg-charcoal lg:hidden" role="dialog" aria-modal="true">
      {children}
    </div>
  );
}
