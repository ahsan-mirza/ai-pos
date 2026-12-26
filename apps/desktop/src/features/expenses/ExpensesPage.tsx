import {
  formatMoney,
  Permission,
  type Expense,
  type ExpenseCategoryOption,
  type ExpenseList,
  type ExpenseSupplier,
  type PettyCash,
} from "@ai-pos/shared-types";
import { useCallback, useEffect, useMemo, useState } from "react";
import { PageFrame } from "../../components/shell/RegisterShell";
import { terminal } from "../../config/terminal";
import type { CashierSession } from "../auth/session";
import { businessCurrency } from "../checkout/currency";
import { Banner, control } from "../inventory/ui";
import { RetailRequestError, retailCall } from "../../lib/retailClient";
import { isSignedInRequired, retailProblem } from "../../lib/retailProblem";
import { inTauri, listLocalExpenses, rememberPettyBalance, type LocalExpenseRow } from "../../lib/tauri";
import { OFFLINE_NOTICE } from "../sync/connectivity";
import { useRegisterConnection } from "../sync/registerConnection";
import { localExpenseLabel } from "./localExpense";
import { ExpenseCategoryBreakdown } from "./ExpenseCategoryBreakdown";
import {
  ExpenseDetailsDrawer,
  ExpenseFormModal,
  ExpenseVoidDialog,
  PettyCashTransactionModal,
} from "./expenseDialogs";
import { ExpenseMetricCards } from "./ExpenseMetricCards";
import { expenseTableFilters } from "./ExpenseFilterDrawer";
import { ExpensesDataTable } from "./ExpensesDataTable";
import { ExpensesPageHeader } from "./ExpensesPageHeader";
import { PettyCashBook } from "./PettyCashSummaryCard";
import { ExpensesToolbar } from "./ExpensesToolbar";
import {
  EMPTY_EXPENSE_FILTERS,
  filterExpenses,
  liveExpenseCount,
  monthStartIso,
  isoDate,
  type ExpenseFilters,
} from "./expenseMetrics";

interface StoreRow {
  id: string;
  code: string;
  name: string;
  is_warehouse?: boolean;
}

function problem(caught: unknown, fallback: string): string {
  if (caught instanceof RetailRequestError && caught.offline) return OFFLINE_NOTICE;
  return retailProblem(caught, fallback);
}

function localAsExpense(row: LocalExpenseRow): Expense {
  const payload = row.payload;
  const text = (key: string) => (typeof payload[key] === "string" ? String(payload[key]) : "");
  return {
    id: row.id,
    number: localExpenseLabel(row.status),
    store_id: row.storeId,
    store_code: "",
    category: text("category") || "OTHER",
    category_id: text("category_id") || null,
    category_name: text("category") || "Expense",
    description: text("description") || row.detail,
    payee: text("payee"),
    payee_trn: text("payee_trn") || null,
    supplier_id: text("supplier_id") || null,
    supplier_name: "",
    supplier_code: "",
    spent_on: text("spent_on"),
    net_cents: row.totalCents,
    tax_cents: 0,
    recoverable_tax_cents: 0,
    total_cents: row.totalCents,
    currency: businessCurrency(),
    has_tax_invoice: payload.has_tax_invoice === true,
    has_bill: payload.bill != null,
    paid_from: row.paidFrom === "PETTY_CASH" || row.paidFrom === "CARD" ? row.paidFrom : "BANK",
    reference: text("reference"),
    status: "RECORDED",
    created_by_name: null,
    void_reason: row.status === "synced" ? "" : row.detail,
  };
}

export function ExpensesPage({ session }: { session: CashierSession }) {
  const connection = useRegisterConnection();
  const online = !connection.offline;
  const desktop = inTauri();
  const lockedStore = session.user.store_id || terminal()?.store_id || null;
  const canRecord = online || desktop;
  const [stores, setStores] = useState<StoreRow[]>([]);
  const [storeId, setStoreId] = useState(lockedStore ?? "");
  const [from, setFrom] = useState(monthStartIso);
  const [to, setTo] = useState(() => isoDate(new Date()));
  const [data, setData] = useState<ExpenseList | null>(null);
  const [petty, setPetty] = useState<PettyCash | null>(null);
  const [dialog, setDialog] = useState<"expense" | "topup" | "count" | "book" | null>(null);
  const [voiding, setVoiding] = useState<Expense | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [supplierFilter, setSupplierFilter] = useState("");
  const [supplierOptions, setSupplierOptions] = useState<ExpenseSupplier[]>([]);
  const [categories, setCategories] = useState<ExpenseCategoryOption[]>([]);
  const [opened, setOpened] = useState<Expense | null>(null);
  const [query, setQuery] = useState("");
  const [filters, setFilters] = useState<ExpenseFilters>(EMPTY_EXPENSE_FILTERS);

  useEffect(() => {
    if (!online) return;
    void retailCall<StoreRow[]>("GET", "/api/v1/stores?limit=200")
      .then((rows) => {
        setStores(rows);
        setStoreId((current) => current || lockedStore || rows.find((store) => !store.is_warehouse)?.id || rows[0]?.id || "");
      })
      .catch((caught: unknown) => {
        if (desktop && isSignedInRequired(caught)) return;
        setError(problem(caught, "Branches could not be loaded."));
      });
  }, [lockedStore, online]);

  const load = useCallback(async () => {
    if (storeId === "") return;
    const localRows = desktop ? await listLocalExpenses(storeId).catch(() => []) : [];
    const pending = localRows.filter((row) => row.status !== "synced").map(localAsExpense);
    const localPaint =
      pending.length > 0
        ? {
            items: pending,
            total_cents: pending.reduce((sum, row) => sum + row.total_cents, 0),
            recoverable_tax_cents: 0,
            by_category: [],
          }
        : null;
    if (desktop) {
      setData(localPaint);
      setError(null);
    }
    if (!online) {
      if (!desktop) setData(localPaint);
      setError(null);
      return;
    }
    try {
      const [list, float] = await Promise.all([
        retailCall<ExpenseList>(
          "GET",
          `/api/v1/expenses?from=${from}&to=${to}&store_id=${encodeURIComponent(storeId)}${
            supplierFilter ? `&supplier_id=${encodeURIComponent(supplierFilter)}` : ""
          }`,
        ),
        retailCall<PettyCash>("GET", `/api/v1/expenses/petty-cash/${storeId}`),
      ]);
      if (desktop) void rememberPettyBalance(storeId, float.balance_cents).catch(() => undefined);
      setData({ ...list, items: [...pending, ...(list.items ?? [])] });
      setPetty(float);
      setError(null);
    } catch (caught) {
      if (desktop && pending.length > 0) {
        setData({
          items: pending,
          total_cents: pending.reduce((sum, row) => sum + row.total_cents, 0),
          recoverable_tax_cents: 0,
          by_category: [],
        });
      }
      if (desktop && (isSignedInRequired(caught) || (caught instanceof RetailRequestError && caught.offline))) {
        setError(null);
        return;
      }
      setError(problem(caught, "Could not load expenses."));
    }
  }, [desktop, from, online, storeId, supplierFilter, to]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (!online) return;
    void retailCall<ExpenseSupplier[]>("GET", "/api/v1/expenses/suppliers")
      .then(setSupplierOptions)
      .catch(() => setSupplierOptions([]));
    void retailCall<ExpenseCategoryOption[]>("GET", "/api/v1/expenses/categories")
      .then(setCategories)
      .catch(() => setCategories([]));
  }, [online, notice]);

  const displayCurrency = data?.items.find((row) => row.currency)?.currency ?? businessCurrency();
  const show = (cents: number) => formatMoney(cents, displayCurrency);
  const branch = stores.find((store) => store.id === storeId);
  const visible = useMemo(
    () => filterExpenses(data?.items ?? [], query, filters),
    [data?.items, filters, query],
  );
  const tableFilters = useMemo(
    () => expenseTableFilters(filters, categories, setFilters),
    [categories, filters],
  );

  const done = (message: string) => {
    setNotice(message);
    setDialog(null);
    setVoiding(null);
    void load();
  };

  return (
    <PageFrame
      title="Expenses"
      sync={
        online
          ? { tone: "live", label: "Live", title: "Expenses use the shared ledger." }
          : { tone: "offline", label: "Offline", title: OFFLINE_NOTICE }
      }
      drawer={null}
    >
      <div className="space-y-4 p-4" data-expenses="page">
        <ExpensesPageHeader
          canRecord={canRecord && storeId !== ""}
          onRecord={() => setDialog("expense")}
        />

        {!online && desktop ? (
          <Banner tone="info">
            {OFFLINE_NOTICE} A saved expense stays Pending Sync or Pending Review until the server accepts it.
          </Banner>
        ) : null}
        {!online && !desktop ? (
          <Banner tone="info">Expenses need a connection in the browser preview. The desktop register can keep a pending expense.</Banner>
        ) : null}
        {error ? <Banner tone="error">{error}</Banner> : null}
        {notice ? <Banner tone="ok">{notice}</Banner> : null}

        <ExpenseMetricCards
          spentValue={data ? show(data.total_cents) : "—"}
          spentCount={liveExpenseCount(data)}
          vatValue={data ? show(data.recoverable_tax_cents) : "—"}
          pettyValue={petty ? show(petty.balance_cents) : "—"}
          pettyTitle={petty ? `Petty Cash · ${petty.store_code}` : "Petty Cash"}
          floatValue={petty ? show(petty.balance_cents) : "—"}
          from={from}
          to={to}
          online={online}
          onTopUp={() => setDialog("topup")}
          onCount={() => setDialog("count")}
        />

        <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_22rem]">
          <section className="min-w-0 space-y-3 rounded-2xl border border-zinc-200 bg-white p-4 dark:border-zinc-700 dark:bg-zinc-900">
            <div>
              <h2 className="text-lg font-semibold text-zinc-900 dark:text-zinc-50">Expense Records</h2>
              <p className="text-sm text-zinc-500">Rent, utilities, fuel and petty spending, each with its VAT.</p>
            </div>
            <ExpensesDataTable
              rows={visible}
              currency={displayCurrency}
              query={query}
              onQuery={setQuery}
              filters={tableFilters}
              toolbarActions={
                <ExpensesToolbar
                  query={query}
                  onQuery={setQuery}
                  supplierId={supplierFilter}
                  onSupplier={setSupplierFilter}
                  suppliers={supplierOptions}
                  from={from}
                  to={to}
                  onFrom={setFrom}
                  onTo={setTo}
                  onFilters={() => undefined}
                  onRefresh={() => void load()}
                  leading={
                    lockedStore ? null : (
                      <label className="text-sm">
                        <span className="mb-1 block text-xs font-medium text-zinc-500">Branch</span>
                        <select className={`${control} w-44`} value={storeId} onChange={(event) => setStoreId(event.target.value)}>
                          {stores.map((store) => (
                            <option key={store.id} value={store.id}>
                              {store.name}
                            </option>
                          ))}
                        </select>
                      </label>
                    )
                  }
                />
              }
              onView={setOpened}
              onVoid={setVoiding}
              onRecord={() => setDialog("expense")}
              canRecord={canRecord && storeId !== ""}
            />
          </section>

          <div className="space-y-4">
            <ExpenseCategoryBreakdown list={data} currency={displayCurrency} />
            <PettyCashBook
              balanceLabel={petty ? show(petty.balance_cents) : "—"}
              online={online}
              onTopUp={() => setDialog("topup")}
              onCount={() => setDialog("count")}
              onViewBook={() => setDialog("book")}
            />
          </div>
        </div>
      </div>

      {dialog === "expense" && storeId ? (
        <ExpenseFormModal
          storeId={storeId}
          currency={displayCurrency}
          pettyCents={petty?.balance_cents ?? 0}
          canAddSupplier={
            session.user.permissions.includes(Permission.PayablesManage) ||
            session.user.permissions.includes(Permission.PortalInventoryManage)
          }
          onClose={() => setDialog(null)}
          offline={desktop && !online}
          onSaved={(row) =>
            done(
              row.number === "Pending Sync" || row.number === "Pending Review" || row.number === "Failed"
                ? `${row.number}. ${row.void_reason || "Saved on this register. It is not on the accounting ledger yet."}`
                : `${row.number} recorded: ${show(row.total_cents)}. It is on the shared expense ledger.`,
            )
          }
        />
      ) : null}
      {dialog === "topup" || dialog === "count"
        ? storeId
          ? (
              <PettyCashTransactionModal
                mode={dialog}
                storeId={storeId}
                currency={displayCurrency}
                balance={petty?.balance_cents ?? 0}
                onClose={() => setDialog(null)}
                onSaved={done}
              />
            )
          : null
        : null}
      {dialog === "book" ? (
        <PettyCashBookModal
          petty={petty}
          currency={displayCurrency}
          branchName={branch?.name ?? "This branch"}
          online={online}
          onClose={() => setDialog(null)}
          onTopUp={() => setDialog("topup")}
          onCount={() => setDialog("count")}
        />
      ) : null}
      {voiding ? (
        <ExpenseVoidDialog expense={voiding} onClose={() => setVoiding(null)} onSaved={() => done(`${voiding.number} voided.`)} />
      ) : null}
      {opened ? (
        <ExpenseDetailsDrawer expense={opened} currency={displayCurrency} onClose={() => setOpened(null)} />
      ) : null}
    </PageFrame>
  );
}

function PettyCashBookModal({
  petty,
  currency,
  branchName,
  online,
  onClose,
  onTopUp,
  onCount,
}: {
  petty: PettyCash | null;
  currency: string;
  branchName: string;
  online: boolean;
  onClose: () => void;
  onTopUp: () => void;
  onCount: () => void;
}) {
  const show = (cents: number) => formatMoney(cents, currency);
  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-[#1A191D]/60 p-4"
      role="presentation"
      onMouseDown={(event) => event.target === event.currentTarget && onClose()}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Petty Cash Book"
        className="flex max-h-[90vh] w-full max-w-xl flex-col overflow-hidden rounded-3xl bg-white shadow-xl dark:bg-zinc-950"
      >
        <div className="border-b border-zinc-200 px-5 py-4 dark:border-zinc-800">
          <h2 className="text-xl font-semibold">Petty Cash Book</h2>
          <p className="mt-1 text-sm text-zinc-500">
            {branchName}
            {petty ? ` · ${petty.store_code}` : ""}
          </p>
        </div>
        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-5">
          <div className="flex items-center justify-between rounded-xl bg-primary/10 px-3 py-3 text-sm">
            <span className="font-medium">Current Balance</span>
            <span className="font-semibold tabular-nums">{petty ? show(petty.balance_cents) : "—"}</span>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={!online}
              className="inline-flex min-h-11 flex-1 items-center justify-center rounded-xl bg-primary px-3 text-sm font-semibold text-white disabled:opacity-40"
              onClick={onTopUp}
            >
              Top Up Float
            </button>
            <button
              type="button"
              disabled={!online}
              className="inline-flex min-h-11 flex-1 items-center justify-center rounded-xl ring-1 ring-zinc-300 px-3 text-sm font-semibold disabled:opacity-40"
              onClick={onCount}
            >
              Count Float
            </button>
          </div>
          <ul className="space-y-2">
            {(petty?.entries ?? []).map((entry) => (
              <li
                key={entry.id}
                className="flex items-start justify-between gap-3 rounded-xl border border-zinc-200 px-3 py-2 text-sm dark:border-zinc-700"
              >
                <span className="min-w-0">
                  <span className="block truncate font-medium">{entry.note || entry.kind.toLowerCase()}</span>
                  <span className="block text-xs text-zinc-500">
                    {entry.created_at.slice(0, 16).replace("T", " ")}
                    {entry.user_name ? ` · ${entry.user_name}` : ""}
                    {entry.expense_number ? ` · ${entry.expense_number}` : ""}
                  </span>
                </span>
                <span className="shrink-0 text-right font-semibold tabular-nums">
                  <span className={entry.amount_cents > 0 ? "text-emerald-600" : ""}>
                    {entry.amount_cents > 0 ? "+" : ""}
                    {show(entry.amount_cents)}
                  </span>
                  <span className="block text-[11px] font-normal text-zinc-500">{show(entry.balance_after)}</span>
                </span>
              </li>
            ))}
            {petty && petty.entries.length === 0 ? (
              <li className="text-sm text-zinc-500">Top up the float to pay small expenses in cash.</li>
            ) : null}
          </ul>
        </div>
        <div className="border-t border-zinc-200 p-4 dark:border-zinc-800">
          <button type="button" className="ms-auto block min-h-11 rounded-xl px-4 text-sm font-semibold ring-1 ring-zinc-300" onClick={onClose}>
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
