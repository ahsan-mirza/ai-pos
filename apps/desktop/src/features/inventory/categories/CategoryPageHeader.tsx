import { Layers, Plus } from "lucide-react";
import type { ReactNode } from "react";
import { PrimaryButton } from "../ui";

export function CategoryPageHeader({
  title,
  subtitle,
  canAdd,
  online,
  onAdd,
  actions,
}: {
  title: string;
  subtitle: string;
  canAdd: boolean;
  online: boolean;
  onAdd: () => void;
  actions?: ReactNode;
}) {
  return (
    <div className="flex min-w-0 flex-wrap items-start justify-between gap-[var(--pos-space-4)]">
      <div className="min-w-0">
        <h2 className="flex items-center gap-[0.5rem] text-[length:var(--pos-text-2xl)] font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">
          <Layers className="h-[1.25rem] w-[1.25rem] shrink-0 text-primary" aria-hidden="true" />
          {title}
        </h2>
        <p className="mt-[0.25rem] text-[length:var(--pos-text-base)] text-zinc-500 dark:text-zinc-400">{subtitle}</p>
      </div>
      <div className="flex min-w-0 flex-wrap items-center gap-[var(--pos-space-2)]">
        {actions}
        {canAdd ? (
          <PrimaryButton onClick={onAdd} disabled={!online}>
            <span className="inline-flex items-center gap-2">
              <Plus size={16} aria-hidden="true" />
              New Category
            </span>
          </PrimaryButton>
        ) : null}
      </div>
    </div>
  );
}
