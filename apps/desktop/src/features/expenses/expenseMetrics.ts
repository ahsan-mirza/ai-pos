import type { Expense, ExpenseList, ExpensePaidFrom, PettyCashEntry } from "@ai-pos/shared-types";

export const paidFromLabels: Record<ExpensePaidFrom, string> = {
  PETTY_CASH: "Petty cash",
  BANK: "Bank",
  CARD: "Card",
};

export const CATEGORY_COLORS = ["#3B82F6", "#22C55E", "#F97316", "#A855F7", "#94A3B8", "#0EA5E9", "#EAB308", "#EF4444"] as const;

export interface ExpenseFilters {
  category: string;
  paidFrom: "" | ExpensePaidFrom;
  status: "" | "RECORDED" | "VOID";
}

export const EMPTY_EXPENSE_FILTERS: ExpenseFilters = {
  category: "",
  paidFrom: "",
  status: "",
};

export function isoDate(value: Date): string {
  return value.toISOString().slice(0, 10);
}

export function monthStartIso(): string {
  const now = new Date();
  return isoDate(new Date(Date.UTC(now.getFullYear(), now.getMonth(), 1)));
}

export function formatExpenseRange(from: string, to: string): string {
  const fmt = (value: string) => {
    const [y, m, d] = value.split("-").map(Number);
    if (!y || !m || !d) return value;
    return new Date(y, m - 1, d).toLocaleDateString(undefined, { day: "2-digit", month: "short", year: "numeric" });
  };
  return `${fmt(from)} - ${fmt(to)}`;
}

export function filterExpenses(rows: readonly Expense[], query: string, filters: ExpenseFilters): Expense[] {
  const needle = query.trim().toLowerCase();
  return rows.filter((row) => {
    if (filters.category && row.category !== filters.category && row.category_id !== filters.category) return false;
    if (filters.paidFrom && row.paid_from !== filters.paidFrom) return false;
    if (filters.status && row.status !== filters.status) return false;
    if (!needle) return true;
    const haystack = [
      row.description,
      row.number,
      row.supplier_name,
      row.payee,
      row.reference,
      row.category_name,
      row.category,
      row.created_by_name ?? "",
    ]
      .join(" ")
      .toLowerCase();
    return haystack.includes(needle);
  });
}

export function liveExpenseCount(list: ExpenseList | null): number {
  return list?.items.filter((row) => row.status !== "VOID").length ?? 0;
}

export function categorySlices(list: ExpenseList | null): { key: string; label: string; total_cents: number; color: string }[] {
  const rows = list?.by_category ?? [];
  return rows.map((row, index) => ({
    key: row.category,
    label: row.category_name || row.category,
    total_cents: row.total_cents,
    color: CATEGORY_COLORS[index % CATEGORY_COLORS.length] ?? "#94A3B8",
  }));
}

export function pettyEntryLabel(entry: PettyCashEntry): string {
  if (entry.note.trim()) return entry.note;
  if (entry.kind === "TOPUP") return "Top up";
  if (entry.kind === "COUNT") return "Float count";
  if (entry.kind === "VOID") return "Voided expense";
  return "Expense";
}
