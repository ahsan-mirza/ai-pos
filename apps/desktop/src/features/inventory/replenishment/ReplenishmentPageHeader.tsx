import { Package, Plus, Settings } from "lucide-react";
import type { ReactNode } from "react";
import { PrimaryButton, QuietButton } from "../ui";

export function ReplenishmentPageHeader({
  title,
  subtitle,
  canManage,
  online,
  onCreate,
  onSettings,
  createLabel = "Create Replenishment",
  actions,
}: {
  title: string;
  subtitle: string;
  canManage: boolean;
  online: boolean;
  onCreate: () => void;
  onSettings?: () => void;
  createLabel?: string;
  actions?: ReactNode;
}) {
  return (
    <div className="flex min-w-0 flex-wrap items-start justify-between gap-[var(--pos-space-4)]" data-replenishment="header">
      <div className="min-w-0">
        <h2 className="flex items-center gap-[0.5rem] text-[length:var(--pos-text-2xl)] font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">
          <span className="inline-flex h-[2rem] w-[2rem] items-center justify-center rounded-full bg-orange-50 text-orange-700 dark:bg-orange-500/15 dark:text-orange-200">
            <Package className="h-[1rem] w-[1rem]" aria-hidden="true" />
          </span>
          {title}
        </h2>
        <p className="mt-[0.25rem] text-[length:var(--pos-text-base)] text-zinc-500 dark:text-zinc-400">{subtitle}</p>
      </div>
      <div className="flex min-w-0 flex-wrap items-center gap-[var(--pos-space-2)]">
        {actions}
        {canManage && onSettings ? (
          <QuietButton onClick={onSettings} disabled={!online}>
            <span className="inline-flex items-center gap-2">
              <Settings size={16} aria-hidden="true" />
              Settings
            </span>
          </QuietButton>
        ) : null}
        {canManage ? (
          <PrimaryButton onClick={onCreate} disabled={!online}>
            <span className="inline-flex items-center gap-2">
              <Plus size={16} aria-hidden="true" />
              {createLabel}
            </span>
          </PrimaryButton>
        ) : null}
      </div>
    </div>
  );
}
