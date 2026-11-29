import { actionHoverClass, AxizTabs, formatDateTime } from "@ai-pos/ui";
import {
  PAYMENT_TERMS_LABELS,
  PRICE_TIER_LABELS,
  formatMoney,
  type Customer,
  type CustomerStatement,
  type ExpenseSupplier,
  type PayablesSummary,
  type PaymentResult,
} from "@ai-pos/shared-types";
import { FileSpreadsheet, Plus, Send, SquarePen, UserPlus, Users } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { DataTable, type DataTableColumn } from "../../components/DataTable";
import { useConfirm } from "../../components/ConfirmDialog";
import { PageFrame } from "../../components/shell/RegisterShell";
import { RetailRequestError, retailCall, retailPage } from "../../lib/retailClient";
import { currentSession, flushSync, inTauri, pendingCustomerSettlements, settleCustomerBalance } from "../../lib/tauri";
import { receiptProfile, useApiReachable, useBusinessCurrency } from "../checkout/currency";
import { PrimaryButton } from "../inventory/ui";
import { printReceipt } from "../printing/print";
import { applySettlement, canClearBalance, invoiceDueLabel, ledgerDelta, ledgerText, postedFromPayment, settlementCommand, settlementReceipt, type SettlementDraft } from "./balanceSettlement";
import { ClearBalanceModal } from "./ClearBalanceModal";
import { CustomerFormModal, SupplierFormModal } from "./DirectoryForms";
import { clearPendingCustomer, pendingCustomerId } from "./pendingCustomer";
import {
  customerDirectoryStats,
  loadEveryCustomer,
  mergeSuppliers,
  visibleCustomers,
  visibleSuppliers,
  type ListedSupplier,
  type SupplierDirectoryRow,
  type SupplierMoneyRow,
} from "./customerDirectory";

type DirectoryTab = "customers" | "suppliers";
type TypeFilter = "all" | "WHOLESALE" | "RETAIL";

interface InventorySupplier {
  id: string;
  name: string;
  code: string;
  contact_name: string | null;
  phone: string | null;
  email: string | null;
  is_active: boolean;
}

const typeOptions = [
  { value: "all", label: "All" },
  { value: "WHOLESALE", label: "Wholesale" },
  { value: "RETAIL", label: "Retail" },
] as const;

function problem(caught: unknown, fallback: string): string {
  if (caught instanceof RetailRequestError && caught.offline) return "This directory needs a connection.";
  return caught instanceof Error ? caught.message : fallback;
}

function moneyOrDash(cents: number | null, currency: string): string {
  return cents === null ? "—" : formatMoney(cents, currency);
}

export function CustomerCreditPage() {
  const currency = useBusinessCurrency();
  const online = useApiReachable();
  const confirm = useConfirm();
  const [tab, setTab] = useState<DirectoryTab>("customers");
  const [customers, setCustomers] = useState<Customer[] | null>(null);
  const [suppliers, setSuppliers] = useState<ListedSupplier[] | null>(null);
  const [payableSummary, setPayableSummary] = useState<PayablesSummary | null>(null);
  const [supplierNote, setSupplierNote] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [supplierQuery, setSupplierQuery] = useState("");
  const [type, setType] = useState<TypeFilter>("all");
  const [inactive, setInactive] = useState(false);
  const [customerError, setCustomerError] = useState<string | null>(null);
  const [supplierError, setSupplierError] = useState<string | null>(null);
  const [selected, setSelected] = useState<Customer | null>(null);
  const [statement, setStatement] = useState<CustomerStatement | null>(null);
  const [settleOpen, setSettleOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [editing, setEditing] = useState<Customer | "new" | null>(null);
  const [addingSupplier, setAddingSupplier] = useState(false);

  const loadCustomers = useCallback(async () => {
    try {
      setCustomers(await loadEveryCustomer((path) => retailPage<Customer>(path)));
      setCustomerError(null);
    } catch (caught) {
      setCustomerError(problem(caught, "Customers could not be loaded."));
    }
  }, []);

  const loadSuppliers = useCallback(async () => {
    const [payables, inventory, expenses] = await Promise.allSettled([
      retailCall<PayablesSummary>("GET", "/api/v1/payables/summary"),
      retailCall<InventorySupplier[]>("GET", "/api/v1/inventory/suppliers"),
      retailCall<ExpenseSupplier[]>("GET", "/api/v1/expenses/suppliers"),
    ]);
    const summary = payables.status === "fulfilled" ? payables.value : null;
    const directory: SupplierDirectoryRow[] =
      inventory.status === "fulfilled"
        ? inventory.value.map((row) => ({
            id: row.id,
            name: row.name,
            code: row.code,
            phone: row.phone,
            email: row.email,
            is_active: row.is_active,
          }))
        : expenses.status === "fulfilled"
          ? expenses.value.map((row) => ({
              id: row.id,
              name: row.name,
              code: row.code,
              phone: row.phone,
              email: null,
              is_active: row.is_active,
            }))
          : [];
    const balances: SupplierMoneyRow[] = summary?.suppliers ?? [];
    const loaded = payables.status === "fulfilled" || inventory.status === "fulfilled" || expenses.status === "fulfilled";
    setPayableSummary(summary);
    if (!loaded) {
      const caught = [payables, inventory, expenses].find((result) => result.status === "rejected");
      setSuppliers(null);
      setSupplierNote(null);
      setSupplierError(problem(caught && caught.status === "rejected" ? caught.reason : null, "Suppliers could not be loaded."));
      return;
    }
    setSuppliers(mergeSuppliers(directory, balances));
    setSupplierError(null);
    setSupplierNote(
      summary || directory.length === 0 ? null : "Supplier names are listed. Balances stay blank until this sign-in can open accounts payable.",
    );
  }, []);

  useEffect(() => {
    void loadCustomers();
    void loadSuppliers();
  }, [loadCustomers, loadSuppliers]);

  const readStatement = useCallback(async (customerId: string) => {
    const remote = await retailCall<CustomerStatement>("GET", `/api/v1/customers/${customerId}/statement`);
    const pending = await pendingCustomerSettlements(customerId).catch(() => []);
    return pending.reduce((current, row) => applySettlement(current, row), remote);
  }, []);

  useEffect(() => {
    const id = pendingCustomerId();
    if (!id || !customers) return;
    const found = customers.find((row) => row.id === id);
    if (!found) return;
    let cancelled = false;
    setSelected(found);
    setQuery(found.company_name ?? found.name);
    setStatement(null);
    void readStatement(found.id)
      .then((value) => {
        if (cancelled) return;
        setStatement(value);
        clearPendingCustomer();
      })
      .catch((caught: unknown) => {
        if (!cancelled) setCustomerError(problem(caught, "The statement could not be loaded."));
      });
    return () => {
      cancelled = true;
    };
  }, [customers, readStatement]);

  const customerRows = useMemo(
    () => visibleCustomers(customers ?? [], query, type, inactive),
    [customers, inactive, query, type],
  );
  const stats = useMemo(() => customerDirectoryStats(customerRows), [customerRows]);
  const supplierRows = useMemo(() => visibleSuppliers(suppliers ?? [], supplierQuery), [supplierQuery, suppliers]);

  async function openStatement(customer: Customer) {
    setSelected(customer);
    setStatement(null);
    setSettleOpen(false);
    setNotice(null);
    try {
      setStatement(await readStatement(customer.id));
    } catch (caught) {
      setCustomerError(problem(caught, "The statement could not be loaded."));
    }
  }

  async function clearBalance(draft: SettlementDraft) {
    if (!selected || !statement || busy) return;
    setBusy(true);
    setNotice(null);
    const occurredAt = new Date().toISOString();
    const entryId = crypto.randomUUID();
    const moneyCurrency = statement.currency || currency;
    try {
      const posted = inTauri()
        ? await settleCustomerBalance(settlementCommand(selected.id, entryId, occurredAt, draft))
        : postedFromPayment(
            await retailCall<PaymentResult>("POST", `/api/v1/customers/${selected.id}/payments`, {
              amount_cents: draft.amountCents,
              method: draft.method,
              reference: draft.reference,
              note: draft.note,
              ...(draft.mode === "partial" && draft.invoiceIds.length > 0 ? { invoice_ids: draft.invoiceIds } : {}),
            }),
          );
      const next = applySettlement(statement, posted);
      setStatement(next);
      setSelected(next.customer);
      setCustomers((rows) => rows?.map((row) => (row.id === next.customer.id ? next.customer : row)) ?? rows);
      setSettleOpen(false);
      setNotice(`Recorded ${formatMoney(draft.amountCents, moneyCurrency)} on the customer ledger.`);
      if (draft.printReceipt) {
        try {
          const session = await currentSession().catch(() => null);
          const profile = receiptProfile();
          const outcome = await printReceipt(
            settlementReceipt({
              storeName: profile?.store?.name ?? "AxizPOS",
              cashier: session?.user.full_name ?? "Cashier",
              customer: next.customer.company_name ?? next.customer.name,
              currency: moneyCurrency,
              amountCents: draft.amountCents,
              method: draft.method,
              reference: draft.reference,
              occurredAt,
              invoiceNumbers: posted.allocations.map((row) => row.invoice_number),
            }),
            { kickDrawer: draft.method === "cash", manual: true },
          );
          if (!outcome.printed && outcome.message) {
            setNotice(`Payment recorded. ${outcome.message}`);
          }
        } catch {
          setNotice("Payment recorded. The receipt was not printed.");
        }
      }
      const customerId = selected.id;
      const refresh = () =>
        readStatement(customerId)
          .then((remote) => {
            setStatement(remote);
            void loadCustomers();
          })
          .catch(() => undefined);
      if (inTauri()) void flushSync().then(refresh).catch(() => undefined);
      else void refresh();
    } catch (caught) {
      setNotice(problem(caught, "The balance was not cleared."));
    } finally {
      setBusy(false);
    }
  }

  async function sendStatements() {
    const accepted = await confirm({
      title: "Send statements",
      message: "Send a statement to every wholesale account with a balance?",
      confirmLabel: "Send",
    });
    if (!accepted) return;
    try {
      const result = await retailCall<{ queued: number; skipped: number }>("POST", "/api/v1/customers/statements/send", {
        customer_ids: null,
      });
      setNotice(`${result.queued} statements queued; ${result.skipped} accounts have no messaging consent.`);
      setCustomerError(null);
    } catch (caught) {
      setCustomerError(problem(caught, "Could not send statements."));
    }
  }

  const columns: DataTableColumn<Customer>[] = [
    {
      id: "customer",
      header: "Customer",
      cell: (row) => (
        <>
          <span className="block font-medium">{row.company_name ?? row.name}</span>
          <span className="block text-xs text-zinc-500 dark:text-zinc-400">
            {[row.code, row.company_name ? row.name : null, row.phone].filter(Boolean).join(" · ")}
          </span>
        </>
      ),
    },
    {
      id: "tier",
      header: "Type · tier",
      cell: (row) => {
        const wholesale = row.customer_type === "WHOLESALE";
        return (
          <span
            className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
              wholesale ? "bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900" : "bg-zinc-100 text-zinc-600 ring-1 ring-zinc-200 dark:bg-zinc-800 dark:text-zinc-300 dark:ring-zinc-700"
            }`}
          >
            {wholesale ? PRICE_TIER_LABELS[row.price_tier] : "Retail"}
          </span>
        );
      },
    },
    {
      id: "terms",
      header: "Terms",
      cell: (row) => (row.customer_type === "WHOLESALE" ? PAYMENT_TERMS_LABELS[row.payment_terms] : "—"),
    },
    { id: "trn", header: "TRN", className: "font-mono text-xs", cell: (row) => row.trn_vat_number ?? "—" },
    {
      id: "limit",
      header: "Credit limit",
      align: "right",
      cell: (row) => (row.customer_type === "WHOLESALE" ? formatMoney(row.credit_limit_cents, currency) : "—"),
    },
    {
      id: "balance",
      header: "Balance",
      align: "right",
      className: "font-semibold",
      cell: (row) => formatMoney(row.current_balance_cents, currency),
    },
    {
      id: "available",
      header: "Available",
      align: "right",
      cell: (row) =>
        row.customer_type === "WHOLESALE" ? (
          <span className={row.available_credit_cents < 0 ? "font-semibold text-accent" : ""}>
            {formatMoney(row.available_credit_cents, currency)}
          </span>
        ) : (
          "—"
        ),
    },
    {
      id: "overdue",
      header: "Overdue",
      className: "pl-6",
      cell: (row) =>
        row.overdue_cents > 0 ? (
          <span className="inline-flex rounded-full bg-accent px-2.5 py-0.5 text-[11px] font-semibold tabular-nums text-white">
            {formatMoney(row.overdue_cents, currency)}
          </span>
        ) : row.open_invoice_count > 0 ? (
          <span className="text-xs text-zinc-500">
            {row.open_invoice_count} open {row.open_invoice_count === 1 ? "invoice" : "invoices"}
          </span>
        ) : (
          <span className="text-xs text-zinc-400">Clear</span>
        ),
    },
  ];

  const supplierColumns: DataTableColumn<ListedSupplier>[] = [
    {
      id: "supplier",
      header: "Supplier",
      cell: (row) => (
        <>
          <span className="block font-medium">{row.name}</span>
          <span className="block font-mono text-xs text-zinc-500 dark:text-zinc-400">
            {row.code}
            {row.trn ? ` · TRN ${row.trn}` : ""}
            {row.is_active ? "" : " · Inactive"}
          </span>
        </>
      ),
    },
    {
      id: "contact",
      header: "Contact",
      cell: (row) => [row.phone, row.email].filter(Boolean).join(" · ") || "—",
    },
    {
      id: "terms",
      header: "Terms",
      cell: (row) => (row.payment_terms_days === null ? "—" : row.payment_terms_days ? `${row.payment_terms_days} days` : "On receipt"),
    },
    { id: "bills", header: "Open bills", align: "right", cell: (row) => (row.open_bills === null ? "—" : String(row.open_bills)) },
    { id: "outstanding", header: "Outstanding", align: "right", className: "font-semibold", cell: (row) => moneyOrDash(row.outstanding_cents, currency) },
    {
      id: "overdue",
      header: "Overdue",
      align: "right",
      cell: (row) => (
        <span className={row.overdue_cents ? "font-semibold text-accent" : "text-zinc-400"}>{moneyOrDash(row.overdue_cents, currency)}</span>
      ),
    },
    { id: "due", header: "Due in 7 days", align: "right", cell: (row) => moneyOrDash(row.due_7d_cents, currency) },
    { id: "credit", header: "Credit", align: "right", cell: (row) => (row.credit_cents ? formatMoney(row.credit_cents, currency) : "—") },
  ];

  const statementCurrency = statement?.currency ?? currency;
  const outstanding = statement?.customer.current_balance_cents ?? 0;
  const drawer =
    statement && selected ? (
      <aside className="flex max-h-[46vh] w-full min-w-0 flex-col overflow-hidden border-t border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-950 lg:max-h-none lg:w-[22.5rem] lg:border-s lg:border-t-0">
        <div className="flex items-start justify-between gap-3 px-4 pb-3 pt-4">
          <div className="min-w-0">
            <h2 className="truncate text-base font-semibold leading-tight">{statement.customer.company_name ?? statement.customer.name}</h2>
            <p className="mt-0.5 truncate text-xs text-zinc-500 dark:text-zinc-400">
              {statement.customer.code} · {statement.customer.phone ?? "No mobile"} · {statement.customer.customer_type === "WHOLESALE" ? "Wholesale" : "Retail"}
            </p>
          </div>
          <button
            type="button"
            disabled={!canClearBalance(outstanding) || busy}
            onClick={() => {
              setNotice(null);
              setSettleOpen(true);
            }}
            className="h-9 shrink-0 rounded-full bg-zinc-900 px-3 text-xs font-semibold text-white disabled:opacity-40 dark:bg-zinc-100 dark:text-zinc-900"
          >
            Clear balance
          </button>
        </div>
        <div className="mx-4 grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-zinc-200 bg-zinc-200 dark:border-zinc-800 dark:bg-zinc-800">
          <Metric label="Purchased" value={formatMoney(statement.total_invoiced_cents, statementCurrency)} />
          <Metric label="Paid" value={formatMoney(statement.total_paid_cents, statementCurrency)} />
          <Metric label="Outstanding" value={formatMoney(outstanding, statementCurrency)} tone={outstanding > 0 ? "due" : "plain"} />
          <Metric label="Credit left" value={formatMoney(statement.customer.available_credit_cents, statementCurrency)} />
        </div>
        {notice ? <p className="mx-4 mt-3 text-xs text-zinc-700 dark:text-zinc-300">{notice}</p> : null}
        <div className="mt-3 min-h-0 flex-1 space-y-3 overflow-auto px-4 pb-4">
          <section>
            <h3 className="text-[11px] font-semibold uppercase tracking-wide text-zinc-500">Open invoices</h3>
            <ul className="mt-1 divide-y divide-zinc-100 dark:divide-zinc-800">
              {statement.open_invoices.map((invoice) => (
                <li key={invoice.sale_id} className="flex items-center justify-between gap-3 py-1.5 text-xs">
                  <span className="min-w-0">
                    <span className="block truncate font-mono">{invoice.invoice}</span>
                    <span className={invoice.days_overdue > 0 ? "text-amber-700 dark:text-amber-300" : "text-zinc-500"}>{invoiceDueLabel(invoice)}</span>
                  </span>
                  <span className="shrink-0 font-semibold tabular-nums">{formatMoney(invoice.due_balance_cents, statementCurrency)}</span>
                </li>
              ))}
              {statement.open_invoices.length === 0 ? <li className="py-1.5 text-xs text-zinc-500">No open invoice.</li> : null}
            </ul>
          </section>
          <section>
            <h3 className="text-[11px] font-semibold uppercase tracking-wide text-zinc-500">Ledger</h3>
            <ul className="mt-1 divide-y divide-zinc-100 dark:divide-zinc-800">
              {statement.entries.map((entry) => {
                const delta = ledgerDelta(entry);
                return (
                  <li key={entry.id} className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-3 py-1.5 text-xs">
                    <span className="text-zinc-500">{formatDateTime(entry.created_at)}</span>
                    <span className={`text-end font-semibold tabular-nums ${delta.credit ? "text-emerald-700 dark:text-emerald-300" : ""}`}>
                      {delta.credit ? `−${formatMoney(delta.credit, statementCurrency)}` : formatMoney(delta.debit ?? 0, statementCurrency)}
                    </span>
                    <span className="truncate text-zinc-800 dark:text-zinc-200">{ledgerText(entry) || entry.note}</span>
                    <span className="text-end tabular-nums text-zinc-500">{formatMoney(entry.balance_after_cents, statementCurrency)}</span>
                  </li>
                );
              })}
              {statement.entries.length === 0 ? <li className="py-1.5 text-xs text-zinc-500">No ledger entries.</li> : null}
            </ul>
          </section>
        </div>
      </aside>
    ) : null;

  return (
    <PageFrame
      title="Customers"
      sync={
        online
          ? { tone: "live", label: "Live", title: "Customers and suppliers use the shared ledger." }
          : { tone: "offline", label: "Offline", title: "The customer directory needs a connection." }
      }
      drawer={drawer}
    >
      <div className="flex min-h-full flex-col">
        <AxizTabs
          ariaLabel="Directory"
          className="sticky top-0 z-10"
          tabs={[
            { id: "customers", label: "Customers" },
            { id: "suppliers", label: "Suppliers" },
          ]}
          activeTab={tab}
          onChange={(id) => setTab(id as DirectoryTab)}
        />
        <div className="flex flex-col gap-4 p-4">
          {tab === "customers" && customerError ? (
            <p className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-800 dark:bg-red-950/40 dark:text-red-200">{customerError}</p>
          ) : null}
          {tab === "suppliers" && supplierError ? (
            <p className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-800 dark:bg-red-950/40 dark:text-red-200">{supplierError}</p>
          ) : null}
          {notice && !statement ? <p className="rounded-xl bg-emerald-50 px-3 py-2 text-sm text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200">{notice}</p> : null}
          {tab === "customers" ? (
            <>
              <div className="grid gap-4 md:grid-cols-3">
                <article className="@container min-w-0 rounded-2xl bg-zinc-900 p-6 text-white">
                  <p className="text-sm text-white/60">Receivables on account</p>
                  <CardMoney cents={stats.receivable} currency={currency} />
                  <p className="mt-2 text-xs text-white/50">{stats.utilisation}% of extended credit in use</p>
                </article>
                <article className="@container min-w-0 rounded-2xl bg-accent p-6 text-white">
                  <p className="text-sm text-white/80">Overdue debt</p>
                  <CardMoney cents={stats.overdue} currency={currency} />
                  <p className="mt-2 text-xs text-white/80">
                    {stats.overdueAccounts} {stats.overdueAccounts === 1 ? "account is" : "accounts are"} past their terms
                  </p>
                </article>
                <article className="rounded-2xl border border-zinc-200 bg-white p-6 dark:border-zinc-800 dark:bg-zinc-900">
                  <p className="text-sm text-zinc-500">Wholesale accounts</p>
                  <p className="mt-4 text-4xl font-semibold tabular-nums">{stats.wholesale}</p>
                  <p className="mt-2 text-xs text-zinc-500">{stats.retail} retail profiles listed</p>
                </article>
              </div>
              <div className="overflow-hidden rounded-2xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900">
                <DataTable
                  aria-label="Customers"
                  variant="flush"
                  minWidth="1080px"
                  columns={columns}
                  data={customerRows}
                  getRowId={(row) => row.id}
                  rowActionLabel={(row) => row.company_name ?? row.name}
                  rowActions={(row) => [
                    { id: "statement", label: "Statement", icon: FileSpreadsheet, onSelect: () => void openStatement(row) },
                    { id: "edit", label: "Edit", icon: SquarePen, onSelect: () => setEditing(row) },
                  ]}
                  toolbar={{
                    search: { value: query, onChange: setQuery, label: "Search customers", placeholder: "Company, contact, code, phone, TRN" },
                    filters: [
                      {
                        id: "type",
                        label: "Customer type",
                        value: type,
                        clearedValue: "all",
                        onChange: (value) => setType(value as TypeFilter),
                        options: typeOptions,
                      },
                      {
                        id: "inactive",
                        label: "Show inactive",
                        kind: "toggle",
                        value: inactive ? "true" : "false",
                        clearedValue: "false",
                        onChange: (value) => setInactive(value === "true"),
                      },
                    ],
                    actions: (
                      <>
                        <button
                          type="button"
                          onClick={() => void sendStatements()}
                          className={`inline-flex h-11 items-center gap-2 rounded-full border border-zinc-200 bg-white px-5 text-sm font-semibold text-zinc-700 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 ${actionHoverClass("info")}`}
                        >
                          <Send size={15} aria-hidden="true" /> Send statements
                        </button>
                        <PrimaryButton onClick={() => setEditing("new")}>
                          <Plus size={16} aria-hidden="true" className="-ml-1 mr-1.5" />
                          New customer
                        </PrimaryButton>
                      </>
                    ),
                  }}
                  isLoading={customers === null && customerError === null}
                  rowClassName={(row) => (row.is_active ? "" : "opacity-50")}
                  emptyState={
                    query.trim().length >= 2
                      ? { icon: Users, title: `No customer matches "${query.trim()}"` }
                      : { icon: Users, title: "No customers match these filters" }
                  }
                  pagination={{ mode: "client", resetKey: `${query}|${type}|${inactive}` }}
                />
              </div>
            </>
          ) : (
            <>
              <div className="grid gap-4 md:grid-cols-3">
                <article className="@container min-w-0 rounded-2xl bg-zinc-900 p-6 text-white">
                  <p className="text-sm text-white/60">Owed to suppliers</p>
                  {payableSummary ? <CardMoney cents={payableSummary.outstanding_cents} currency={currency} /> : <p className="mt-4 text-4xl font-semibold">—</p>}
                  <p className="mt-2 text-xs text-white/50">Unpaid bills across every supplier</p>
                </article>
                <article className="@container min-w-0 rounded-2xl bg-accent p-6 text-white">
                  <p className="text-sm text-white/80">Overdue</p>
                  {payableSummary ? <CardMoney cents={payableSummary.overdue_cents} currency={currency} /> : <p className="mt-4 text-4xl font-semibold">—</p>}
                  <p className="mt-2 text-xs text-white/80">Past the supplier's credit terms</p>
                </article>
                <article className="rounded-2xl border border-zinc-200 bg-white p-6 dark:border-zinc-800 dark:bg-zinc-900">
                  <p className="text-sm text-zinc-500">Suppliers</p>
                  <p className="mt-4 text-4xl font-semibold tabular-nums">{suppliers?.length ?? "—"}</p>
                  <p className="mt-2 text-xs text-zinc-500">
                    {payableSummary ? `${formatMoney(payableSummary.due_7d_cents, currency)} due in 7 days` : "Every supplier on this business"}
                  </p>
                </article>
              </div>
              {supplierNote ? <p className="rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-950 dark:bg-amber-950/40 dark:text-amber-100">{supplierNote}</p> : null}
              <div className="overflow-hidden rounded-2xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900">
                <DataTable
                  aria-label="Suppliers"
                  variant="flush"
                  minWidth="960px"
                  columns={supplierColumns}
                  data={supplierRows}
                  getRowId={(row) => row.id}
                  toolbar={{
                    search: { value: supplierQuery, onChange: setSupplierQuery, label: "Search suppliers", placeholder: "Name, code, phone, TRN" },
                    actions: (
                      <PrimaryButton onClick={() => setAddingSupplier(true)}>
                        <UserPlus size={16} aria-hidden="true" className="-ml-1 mr-1.5" />
                        Add supplier
                      </PrimaryButton>
                    ),
                  }}
                  isLoading={suppliers === null && supplierError === null}
                  rowClassName={(row) => (row.is_active ? "" : "opacity-50")}
                  emptyState={{ icon: Users, title: supplierQuery.trim() ? `No supplier matches "${supplierQuery.trim()}"` : "No suppliers are on this business yet" }}
                  pagination={{ mode: "client", resetKey: supplierQuery }}
                />
              </div>
            </>
          )}
        </div>
      </div>
      {editing !== null ? (
        <CustomerFormModal
          customer={editing === "new" ? null : editing}
          currency={currency}
          prefill={editing === "new" ? query.trim() : ""}
          onClose={() => setEditing(null)}
          onSaved={(saved) => {
            setEditing(null);
            setNotice(`${saved.company_name ?? saved.name} saved.`);
            void loadCustomers();
          }}
        />
      ) : null}
      {addingSupplier ? (
        <SupplierFormModal
          onClose={() => setAddingSupplier(false)}
          onSaved={(name) => {
            setAddingSupplier(false);
            setNotice(`${name} added.`);
            void loadSuppliers();
          }}
        />
      ) : null}
      {settleOpen && statement ? (
        <ClearBalanceModal
          customerName={statement.customer.company_name ?? statement.customer.name}
          currency={statementCurrency}
          outstandingCents={outstanding}
          invoices={statement.open_invoices}
          busy={busy}
          error={notice}
          onClose={() => setSettleOpen(false)}
          onSubmit={(draft) => void clearBalance(draft)}
        />
      ) : null}
    </PageFrame>
  );
}

function CardMoney({ cents, currency }: { cents: number; currency: string }) {
  const amount = (Math.abs(cents) / 100).toLocaleString("en-AE", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return (
    <p
      className="mt-4 min-w-0 max-w-full overflow-visible text-3xl font-semibold leading-none tracking-tight tabular-nums"
      style={{ fontSize: "clamp(1.35rem, 11cqi, 2.25rem)" }}
      aria-label={formatMoney(cents, currency)}
    >
      {cents < 0 ? "−" : ""}
      <sub className="bottom-0 mr-1 align-sub text-[0.42em] font-semibold leading-none tracking-normal">{currency}</sub>
      {amount}
    </p>
  );
}

function Metric({ label, value, tone = "plain" }: { label: string; value: string; tone?: "plain" | "due" }) {
  return (
    <div className="bg-white px-3 py-2 dark:bg-zinc-950">
      <p className="text-[11px] font-medium uppercase tracking-wide text-zinc-500">{label}</p>
      <p className={`mt-0.5 text-sm font-semibold tabular-nums ${tone === "due" ? "text-amber-700 dark:text-amber-300" : ""}`}>{value}</p>
    </div>
  );
}
