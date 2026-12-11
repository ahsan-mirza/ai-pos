import { Check, Circle, CircleAlert } from "lucide-react";
import type { ProductSectionNavItem } from "./types";

const STATUS_ICON = {
  idle: Circle,
  current: Circle,
  complete: Check,
  error: CircleAlert,
} as const;

/** Vertical (desktop) / horizontal (narrow) section jump list with completion states. */
export function ProductSectionNavigation({
  sections,
  activeId,
  onSelect,
  orientation = "vertical",
}: {
  sections: readonly ProductSectionNavItem[];
  activeId: string;
  onSelect: (id: string) => void;
  orientation?: "vertical" | "horizontal";
}) {
  const vertical = orientation === "vertical";
  return (
    <nav
      data-product-modal="section-nav"
      aria-label="Product form sections"
      className={
        vertical
          ? "hidden w-52 shrink-0 flex-col gap-1 overflow-y-auto border-e border-zinc-200 p-3 lg:flex dark:border-zinc-800"
          : "flex shrink-0 gap-1 overflow-x-auto border-b border-zinc-200 px-3 py-2 lg:hidden dark:border-zinc-800"
      }
    >
      {sections.map((section) => {
        const current = section.id === activeId || section.status === "current";
        const Icon = section.icon ?? STATUS_ICON[section.status];
        const tone =
          section.status === "error"
            ? "text-red-700 dark:text-red-300"
            : section.status === "complete"
              ? "text-emerald-700 dark:text-emerald-300"
              : current
                ? "text-primary dark:text-primary"
                : "text-zinc-500";
        return (
          <button
            key={section.id}
            type="button"
            onClick={() => onSelect(section.id)}
            aria-current={current ? "step" : undefined}
            className={`box-border inline-flex min-h-11 shrink-0 items-center gap-2 rounded-xl px-3 text-sm font-semibold transition-colors ${
              current
                ? "bg-primary/10 text-primary ring-1 ring-primary/25"
                : "hover:bg-zinc-100 dark:hover:bg-zinc-800"
            } ${vertical ? "w-full justify-start" : "whitespace-nowrap"} ${tone}`}
          >
            <Icon
              className={`h-4 w-4 shrink-0 ${
                section.status === "complete"
                  ? "text-emerald-600"
                  : section.status === "error"
                    ? "text-red-600"
                    : current
                      ? "text-primary"
                      : "text-zinc-400"
              }`}
              aria-hidden="true"
            />
            {section.label}
          </button>
        );
      })}
    </nav>
  );
}
