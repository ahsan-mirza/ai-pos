import { formatMoney } from "@ai-pos/shared-types";
import { categorySlices } from "./expenseMetrics";
import type { ExpenseList } from "@ai-pos/shared-types";

export function ExpenseCategoryBreakdown({
  list,
  currency,
}: {
  list: ExpenseList | null;
  currency: string;
}) {
  const slices = categorySlices(list);
  const total = Math.max(1, slices.reduce((sum, row) => sum + row.total_cents, 0));
  let offset = 0;
  const gradient = slices.length
    ? slices
        .map((slice) => {
          const start = (offset / total) * 100;
          offset += slice.total_cents;
          const end = (offset / total) * 100;
          return `${slice.color} ${start}% ${end}%`;
        })
        .join(", ")
    : "#E5E7EB 0% 100%";

  return (
    <article
      className="rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-700 dark:bg-zinc-900"
      data-expenses="category-breakdown"
    >
      <h3 className="font-semibold text-zinc-900 dark:text-zinc-50">Spending by Category</h3>
      <div className="mt-4 flex flex-wrap items-center gap-5">
        <div
          className="h-28 w-28 shrink-0 rounded-full"
          style={{
            background: `conic-gradient(${gradient})`,
            mask: "radial-gradient(farthest-side, transparent calc(100% - 18px), #000 calc(100% - 17px))",
            WebkitMask: "radial-gradient(farthest-side, transparent calc(100% - 18px), #000 calc(100% - 17px))",
          }}
          aria-hidden="true"
        />
        <ul className="min-w-[10rem] flex-1 space-y-2">
          {slices.map((slice) => (
            <li key={slice.key} className="flex items-start justify-between gap-3 text-sm">
              <span className="flex min-w-0 flex-1 items-start gap-2">
                <span className="mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: slice.color }} />
                <span className="block min-w-0 break-words text-zinc-700 first-letter:uppercase dark:text-zinc-200">{slice.label}</span>
              </span>
              <span className="shrink-0 font-semibold tabular-nums">{formatMoney(slice.total_cents, currency)}</span>
            </li>
          ))}
          {slices.length === 0 ? <li className="text-sm text-zinc-500">Nothing spent yet.</li> : null}
        </ul>
      </div>
    </article>
  );
}
