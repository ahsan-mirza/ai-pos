import type { ExpenseCategoryOption } from "@ai-pos/shared-types";
import { ChevronDown, Layers, Plus } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { expenseIconWell, expenseInputClass } from "./fieldStyles";
import { ExpenseLabeledField } from "./ExpenseField";

export function ExpenseCategorySelector({
  rows,
  value,
  error,
  canCreate,
  onChange,
  onCreate,
}: {
  rows: readonly ExpenseCategoryOption[];
  value: string;
  error?: string;
  canCreate?: boolean;
  onChange: (categoryId: string) => void;
  onCreate?: (name: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const anchor = useRef<HTMLDivElement>(null);
  const selected = rows.find((row) => row.id === value) ?? null;
  const needle = query.trim().toLowerCase();
  const matches = rows.filter((row) => needle === "" || row.name.toLowerCase().includes(needle)).slice(0, 8);

  useEffect(() => {
    if (!open) return;
    const close = (event: MouseEvent) => {
      if (!anchor.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [open]);

  return (
    <ExpenseLabeledField label="Category" required error={error}>
      <div className="relative" ref={anchor}>
        <button
          id="expense-category"
          type="button"
          aria-expanded={open}
          aria-haspopup="listbox"
          className={`${expenseInputClass(Boolean(error))} flex items-center justify-between text-left`}
          onClick={() => {
            setOpen((next) => !next);
            setQuery("");
          }}
        >
          <span className={expenseIconWell}>
            <Layers className="h-4 w-4" aria-hidden="true" />
          </span>
          <span className={`min-w-0 flex-1 truncate ${selected ? "" : "text-zinc-400"}`}>
            {selected?.name ?? "Select a category"}
          </span>
          <ChevronDown size={16} aria-hidden="true" className="shrink-0 text-zinc-400" />
        </button>
        {open ? (
          <div className="absolute z-30 mt-1 w-full rounded-xl border border-zinc-200 bg-white p-2 shadow-lg dark:border-zinc-700 dark:bg-zinc-900">
            <input
              className={expenseInputClass().replace("pl-10", "pl-3")}
              autoFocus
              placeholder="Search categories"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
            <ul role="listbox" className="mt-2 max-h-48 overflow-y-auto">
              {matches.map((row) => (
                <li key={row.id}>
                  <button
                    type="button"
                    role="option"
                    aria-selected={row.id === value}
                    className={`block w-full rounded-lg px-3 py-2.5 text-left text-sm hover:bg-zinc-50 dark:hover:bg-zinc-800 ${
                      row.id === value ? "bg-primary/10 font-medium text-primary" : ""
                    }`}
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={() => {
                      onChange(row.id);
                      setQuery("");
                      setOpen(false);
                    }}
                  >
                    {row.name}
                  </button>
                </li>
              ))}
            </ul>
            {query.trim() !== "" && matches.length === 0 && canCreate && onCreate ? (
              <button
                type="button"
                className="mt-1 flex w-full items-center gap-2 rounded-lg px-3 py-2.5 text-left text-sm font-semibold text-primary hover:bg-primary/10"
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => {
                  onCreate(query.trim());
                  setOpen(false);
                  setQuery("");
                }}
              >
                <Plus size={16} aria-hidden="true" /> Add Expense Type “{query.trim()}”
              </button>
            ) : null}
            {query.trim() !== "" && matches.length === 0 && !canCreate ? (
              <p className="px-3 py-2 text-sm text-zinc-500">No matching category.</p>
            ) : null}
          </div>
        ) : null}
      </div>
    </ExpenseLabeledField>
  );
}
