import type { ReactNode } from "react";

export function TableSectionSelector({
  sections,
  selectedId,
  counts,
  onSelect,
}: {
  sections: { id: string; name: string }[];
  selectedId: string;
  counts: Record<string, number>;
  onSelect: (id: string) => void;
}) {
  const total = Object.values(counts).reduce((sum, value) => sum + value, 0);
  return (
    <div role="group" aria-label="Floor sections" className="flex flex-wrap gap-1.5">
      <SectionChip pressed={selectedId === "all"} onClick={() => onSelect("all")}>
        All Sections{total ? ` (${total})` : ""}
      </SectionChip>
      {sections.map((section) => (
        <SectionChip key={section.id} pressed={selectedId === section.id} onClick={() => onSelect(section.id)}>
          {section.name}
          {counts[section.id] != null ? ` (${counts[section.id]})` : ""}
        </SectionChip>
      ))}
    </div>
  );
}

function SectionChip({
  pressed,
  onClick,
  children,
}: {
  pressed: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      onClick={onClick}
      className={`inline-flex h-11 min-w-[2.75rem] items-center justify-center rounded-full px-3 text-sm font-semibold ${
        pressed ? "bg-primary text-white" : "bg-zinc-100 text-zinc-800 dark:bg-white/10 dark:text-zinc-100"
      }`}
    >
      {children}
    </button>
  );
}
