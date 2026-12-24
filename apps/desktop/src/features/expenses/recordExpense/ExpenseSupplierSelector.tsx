import type { ExpenseSupplier } from "@ai-pos/shared-types";
import { Plus, UserRound } from "lucide-react";
import { useState } from "react";
import { ExpenseIconInput, ExpenseLabeledField } from "./ExpenseField";

export function ExpenseSupplierSelector({
  suppliers,
  value,
  error,
  canAdd,
  onChange,
  onClear,
  onCreate,
}: {
  suppliers: readonly ExpenseSupplier[];
  value: string;
  error?: string;
  canAdd: boolean;
  onChange: (supplier: ExpenseSupplier) => void;
  onClear: () => void;
  onCreate?: (name: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const selected = suppliers.find((row) => row.id === value) ?? null;
  const needle = query.trim().toLowerCase();
  const matches = suppliers
    .filter((row) => {
      if (needle === "") return true;
      return [row.name, row.code, row.phone ?? "", row.trn ?? ""].some((part) => part.toLowerCase().includes(needle));
    })
    .slice(0, 8);
  const hint = selected
    ? `${selected.code}${selected.phone ? ` · ${selected.phone}` : ""}${selected.trn ? ` · TRN ${selected.trn}` : ""}`
    : "Optional. Paid to stays a separate note.";

  return (
    <ExpenseLabeledField label="Supplier" error={error} hint={hint}>
      <div className="relative">
        <ExpenseIconInput
          id="expense-supplier"
          icon={UserRound}
          invalid={Boolean(error)}
          role="combobox"
          aria-expanded={open}
          aria-controls="expense-supplier-list"
          placeholder={selected ? selected.name : "Search name, number, phone, or TRN"}
          value={open ? query : selected?.name ?? query}
          onFocus={() => setOpen(true)}
          onBlur={() => window.setTimeout(() => setOpen(false), 150)}
          onChange={(event) => {
            setQuery(event.target.value);
            setOpen(true);
          }}
        />
        {selected && !open ? (
          <button
            type="button"
            className="absolute end-3 top-1/2 -translate-y-1/2 text-xs font-semibold text-zinc-500"
            onClick={onClear}
          >
            Clear
          </button>
        ) : null}
        {open ? (
          <ul
            id="expense-supplier-list"
            role="listbox"
            className="absolute z-50 mt-1 max-h-48 w-full overflow-y-auto rounded-xl border border-zinc-200 bg-white shadow-lg dark:border-zinc-700 dark:bg-zinc-900"
          >
            <li>
              <button
                type="button"
                className="block w-full px-3 py-2.5 text-left text-sm text-zinc-500"
                onClick={() => {
                  onClear();
                  setQuery("");
                  setOpen(false);
                }}
              >
                No supplier
              </button>
            </li>
            {matches.map((row) => (
              <li key={row.id}>
                <button
                  type="button"
                  role="option"
                  aria-selected={row.id === value}
                  className="block w-full px-3 py-2.5 text-left text-sm hover:bg-zinc-50 dark:hover:bg-zinc-800"
                  onClick={() => {
                    onChange(row);
                    setQuery("");
                    setOpen(false);
                  }}
                >
                  <span className="font-medium">{row.name}</span>
                  <span className="text-zinc-500">
                    {" "}
                    · {row.code}
                    {row.phone ? ` · ${row.phone}` : ""}
                    {row.trn ? ` · ${row.trn}` : ""}
                  </span>
                </button>
              </li>
            ))}
            {matches.length === 0 && canAdd && onCreate ? (
              <li>
                <button
                  type="button"
                  className="flex w-full items-center gap-2 px-3 py-2.5 text-left text-sm font-semibold text-primary"
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => {
                    const name = query.trim();
                    if (name.length < 2) return;
                    onCreate(name);
                    setOpen(false);
                  }}
                >
                  <Plus size={16} aria-hidden="true" />{" "}
                  {needle.length >= 2 ? `Add supplier “${query.trim()}”` : "Add supplier"}
                </button>
              </li>
            ) : null}
            {matches.length === 0 && !canAdd ? (
              <li className="px-3 py-2.5 text-sm text-zinc-500">No matching supplier.</li>
            ) : null}
          </ul>
        ) : null}
      </div>
    </ExpenseLabeledField>
  );
}
