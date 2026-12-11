import { modifierKindLabel, type ModifierKind } from "./modifierMetrics";

const STYLES: Record<ModifierKind, string> = {
  choice: "bg-sky-50 text-sky-800 dark:bg-sky-500/15 dark:text-sky-200",
  addon: "bg-violet-50 text-violet-800 dark:bg-violet-500/15 dark:text-violet-200",
  multi: "bg-indigo-50 text-indigo-800 dark:bg-indigo-500/15 dark:text-indigo-200",
};

export function ModifierTypeBadge({ kind }: { kind: ModifierKind }) {
  return (
    <span
      className={`inline-flex items-center rounded-full px-[0.625rem] py-[0.25rem] text-[length:var(--pos-text-xs)] font-semibold ${STYLES[kind]}`}
    >
      {modifierKindLabel(kind)}
    </span>
  );
}
