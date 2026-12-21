import type { CatalogDensity } from "../../components/RegisterLayout";
import { catalogueLayoutClass } from "./cataloguePresentation";
import type { CatalogueView } from "./cataloguePreference";

/** Product-card placeholders. No names, prices, or stock — those stay blank until a real catalogue arrives. */
export function CatalogSkeleton({
  density,
  view = "grid",
  menu = false,
}: {
  density: CatalogDensity;
  view?: CatalogueView;
  menu?: boolean;
}) {
  const layout = catalogueLayoutClass(view, { menu });
  if (menu && view === "grid") {
    return (
      <ul className={layout} aria-busy="true" aria-label="Loading products" data-density={density}>
        {Array.from({ length: 8 }, (_, index) => (
          <li
            key={index}
            className="flex h-auto w-full min-w-0 items-stretch gap-2 overflow-hidden rounded-xl border border-zinc-200 bg-white p-2 shadow-sm dark:border-zinc-800 dark:bg-zinc-800/40"
          >
            <span className="block h-[4.75rem] w-[4.75rem] shrink-0 animate-pulse rounded-lg bg-zinc-200 motion-reduce:animate-none dark:bg-zinc-700" />
            <span className="flex min-w-0 flex-1 flex-col justify-center gap-1 py-0">
              <span className="block h-3.5 w-3/4 animate-pulse rounded bg-zinc-200 motion-reduce:animate-none dark:bg-zinc-700" />
              <span className="block h-2.5 w-1/2 animate-pulse rounded bg-zinc-200 motion-reduce:animate-none dark:bg-zinc-700" />
              <span className="mt-auto block h-6 w-20 animate-pulse rounded-lg bg-zinc-200 motion-reduce:animate-none dark:bg-zinc-700" />
            </span>
            <span className="flex shrink-0 flex-col justify-end">
              <span className="h-10 w-10 animate-pulse rounded-full bg-zinc-200 motion-reduce:animate-none dark:bg-zinc-700" />
            </span>
          </li>
        ))}
      </ul>
    );
  }
  if (menu && view === "list") {
    return (
      <ul className={layout} aria-busy="true" aria-label="Loading products" data-density={density}>
        {Array.from({ length: 8 }, (_, index) => (
          <li
            key={index}
            className="grid min-h-16 w-full min-w-0 grid-cols-[minmax(0,1.6fr)_auto_auto] items-center gap-3 rounded-xl border border-zinc-200 bg-white px-3 py-2 dark:border-zinc-800 dark:bg-zinc-900/40"
          >
            <span className="flex min-w-0 items-center gap-3">
              <span className="block h-12 w-12 shrink-0 animate-pulse rounded-lg bg-zinc-200 motion-reduce:animate-none dark:bg-zinc-700" />
              <span className="min-w-0 flex-1 space-y-1.5">
                <span className="block h-3.5 w-2/3 animate-pulse rounded bg-zinc-200 motion-reduce:animate-none dark:bg-zinc-700" />
                <span className="block h-2.5 w-1/3 animate-pulse rounded bg-zinc-200 motion-reduce:animate-none dark:bg-zinc-700" />
              </span>
            </span>
            <span className="block h-5 w-16 animate-pulse rounded bg-zinc-200 motion-reduce:animate-none dark:bg-zinc-700" />
            <span className="block h-11 w-11 animate-pulse rounded-full bg-zinc-200 motion-reduce:animate-none dark:bg-zinc-700" />
          </li>
        ))}
      </ul>
    );
  }
  const image = view === "list" ? "h-12 w-12" : "h-[var(--pos-product-image-height)]";
  return (
    <ul className={layout} aria-busy="true" aria-label="Loading products" data-density={density}>
      {Array.from({ length: 8 }, (_, index) => (
        <li
          key={index}
          className="flex h-auto w-full min-w-0 flex-col overflow-hidden rounded-2xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-800/40"
        >
          <span className={`block w-full shrink-0 animate-pulse bg-zinc-200 motion-reduce:animate-none dark:bg-zinc-700 ${image}`} />
          <span className="space-y-2 px-3 py-2.5">
            <span className="block h-3 w-16 animate-pulse rounded bg-zinc-200 motion-reduce:animate-none dark:bg-zinc-700" />
            <span className="block h-10 animate-pulse rounded bg-zinc-200 motion-reduce:animate-none dark:bg-zinc-700" />
            <span className="flex items-center justify-between gap-2">
              <span className="block h-5 w-20 animate-pulse rounded bg-zinc-200 motion-reduce:animate-none dark:bg-zinc-700" />
              <span className="block h-7 w-16 animate-pulse rounded-full bg-zinc-200 motion-reduce:animate-none dark:bg-zinc-700" />
            </span>
          </span>
          <span className="h-[var(--pos-product-footer-height)] border-t border-zinc-200 dark:border-zinc-800" />
        </li>
      ))}
    </ul>
  );
}
