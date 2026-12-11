import { Search, X } from "lucide-react";
import { useMemo, useRef, useState, type MouseEvent, type PointerEvent, type ReactNode } from "react";
import { floorCounts, matchesFloorFilter, type FloorFilter, type FloorMatch } from "./floorStatus";
import { useLocale } from "./LocaleSwitch";
import { Select, type SelectOption } from "./Select";

export const floorTableGridClass = "grid grid-cols-[repeat(auto-fill,minmax(7.25rem,1fr))] gap-1.5";

const FILTERS: { id: FloorFilter; label: string; tone: string }[] = [
  { id: "all", label: "All", tone: "var(--primary)" },
  { id: "available", label: "Available", tone: "var(--table-available-line)" },
  { id: "occupied", label: "Occupied", tone: "var(--table-occupied-line)" },
  { id: "preparing", label: "Preparing", tone: "var(--primary)" },
  { id: "partial", label: "Partially ready", tone: "var(--table-partial-line)" },
  { id: "ready", label: "Ready", tone: "var(--table-ready-line)" },
  { id: "served", label: "Served", tone: "var(--table-served-line)" },
  { id: "payment", label: "Payment", tone: "var(--table-payment-line)" },
  { id: "out", label: "Out of service", tone: "var(--table-out-line)" },
];

export interface FloorSection {
  id: string;
  name: string;
}

/** Scrollable light floor: section chips, status filters, search, and a width-based card grid. */
export function FloorBoard<T extends FloorMatch>({
  sections,
  items,
  renderItem,
  empty = "No tables on this floor.",
  showSections = true,
}: {
  sections: FloorSection[];
  items: T[];
  renderItem: (item: T) => ReactNode;
  empty?: string;
  /** When the parent row already shows sections, the board does not repeat them. */
  showSections?: boolean;
}) {
  const { t } = useLocale();
  const sectionScroll = useDragScroll();
  const [sectionId, setSectionId] = useState("all");
  const [filter, setFilter] = useState<FloorFilter>("all");
  const [query, setQuery] = useState("");
  const section = showSections && sections.some((item) => item.id === sectionId) ? sectionId : "all";
  const inSection = useMemo(
    () => (section === "all" ? items : items.filter((item) => item.areaId === section)),
    [items, section],
  );
  const counts = useMemo(() => floorCounts(inSection), [inSection]);
  const statusOptions = useMemo<SelectOption<FloorFilter>[]>(
    () =>
      FILTERS.map((item) => ({
        value: item.id,
        label: `${t(item.label)} ${counts[item.id]}`,
        badge: (
          <span
            className="h-1.5 w-1.5 shrink-0 rounded-full"
            style={{ background: item.tone }}
            aria-hidden="true"
          />
        ),
      })),
    [counts, t],
  );
  const needle = query.trim().toLowerCase();
  const visible = inSection.filter(
    (item) => matchesFloorFilter(filter, item) && (needle === "" || item.search.toLowerCase().includes(needle)),
  );

  return (
    <div className="flex min-h-0 min-w-0 flex-col gap-2">
      <div className="flex h-11 w-full min-w-0 flex-nowrap items-center gap-2 overflow-hidden" data-testid="table-toolbar">
        {showSections ? (
          <div
            role="group"
            aria-label={t("Floor")}
            className={`${scrollClass} flex h-10 max-w-[46%] min-w-[8.5rem] shrink items-center gap-0.5 overflow-x-auto rounded-xl bg-zinc-100 p-0.5 touch-pan-x dark:bg-zinc-800`}
            {...sectionScroll}
          >
            <SectionChip pressed={section === "all"} onClick={() => setSectionId("all")}>
              {t("All sections")}
            </SectionChip>
            {sections.map((item) => (
              <SectionChip key={item.id} pressed={section === item.id} onClick={() => setSectionId(item.id)}>
                {item.name}
              </SectionChip>
            ))}
          </div>
        ) : null}
        <div className="min-w-[11rem] max-w-[16rem] flex-1 sm:min-w-[13rem]" data-testid="table-status-filter">
          <Select
            value={filter}
            options={statusOptions}
            onChange={setFilter}
            aria-label={t("Table summary")}
            searchable={false}
            size="sm"
            className="h-10 [&_button]:h-10 [&_button]:rounded-xl [&_button]:border-[var(--table-card-line)] [&_button]:bg-[var(--table-card-bg)] [&_button]:text-[var(--table-card-ink)] dark:[&_button]:bg-zinc-900"
          />
        </div>
        <label className="relative ms-auto h-10 w-36 shrink-0 sm:w-44">
          <span className="sr-only">{t("Search table or order...")}</span>
          <Search size={15} aria-hidden="true" className="pointer-events-none absolute start-3 top-1/2 -translate-y-1/2 text-[var(--table-card-muted)]" />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={t("Search table or order...")}
            className={`h-10 w-full rounded-xl border border-[var(--table-card-line)] bg-[var(--table-floor-bg)] ps-9 text-sm text-[var(--table-card-ink)] placeholder:text-[var(--table-card-muted)] focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/30 dark:bg-zinc-900 ${query ? "pe-9" : "pe-3"}`}
          />
          {query ? (
            <button
              type="button"
              aria-label={t("Clear search")}
              onClick={() => setQuery("")}
              className="absolute end-1 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full text-[var(--table-card-muted)] hover:bg-black/5 hover:text-[var(--table-card-ink)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 dark:hover:bg-white/10"
            >
              <X size={14} aria-hidden="true" />
            </button>
          ) : null}
        </label>
      </div>
      {visible.length === 0 ? (
        <p className="text-sm" style={{ color: "var(--table-card-muted)" }}>
          {empty}
        </p>
      ) : (
        <div
          className={`overflow-x-hidden rounded-2xl border border-[var(--table-card-line)] p-1.5 ${floorTableGridClass}`}
          style={{ background: "var(--table-floor-bg)" }}
          aria-label="Tables"
        >
          {visible.map((item) => (
            <div key={item.key} className="min-w-0">
              {renderItem(item)}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

const scrollClass = "[scrollbar-width:none] [&::-webkit-scrollbar]:hidden";

/** Drag-scroll a chip row, and ignore the click that ends a flick so it does not change the filter. */
function useDragScroll() {
  const origin = useRef(0);
  const start = useRef(0);
  const dragged = useRef(false);
  const active = useRef(false);
  return {
    onPointerDown: (event: PointerEvent<HTMLDivElement>) => {
      if (event.pointerType === "mouse" && event.button !== 0) return;
      origin.current = event.clientX;
      start.current = event.currentTarget.scrollLeft;
      dragged.current = false;
      active.current = true;
    },
    onPointerMove: (event: PointerEvent<HTMLDivElement>) => {
      if (!active.current) return;
      const dx = event.clientX - origin.current;
      if (!dragged.current && Math.abs(dx) <= 8) return;
      dragged.current = true;
      if (event.pointerType === "touch") return;
      event.currentTarget.setPointerCapture(event.pointerId);
      event.currentTarget.scrollLeft = start.current - dx;
    },
    onPointerUp: () => {
      active.current = false;
    },
    onPointerCancel: () => {
      active.current = false;
    },
    onClickCapture: (event: MouseEvent<HTMLDivElement>) => {
      if (!dragged.current) return;
      event.preventDefault();
      event.stopPropagation();
      dragged.current = false;
    },
  };
}

function SectionChip({ pressed, onClick, children }: { pressed: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      onClick={onClick}
      className={`inline-flex h-9 shrink-0 items-center whitespace-nowrap rounded-lg px-2.5 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary/40 ${
        pressed ? "bg-primary font-semibold text-white" : "bg-transparent font-medium text-[var(--table-card-ink)]"
      }`}
    >
      {children}
    </button>
  );
}
