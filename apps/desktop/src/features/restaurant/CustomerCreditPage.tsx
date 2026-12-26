import {
  Capability,
  formatMoney,
  type Customer,
  type CustomerStatement,
  type ExpenseSupplier,
  type LedgerAdjustment,
  type PayablesSummary,
  type PaymentResult,
  type SupplierPayment,
  type SupplierStatement,
} from "@ai-pos/shared-types";
import { UserPlus, Users } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { DataTable, type DataTableColumn } from "../../components/DataTable";
import { useConfirm } from "../../components/ConfirmDialog";
import { PageFrame } from "../../components/shell/RegisterShell";
import { useCapability } from "../../lib/capabilities";
import { RetailRequestError, retailCall, retailPage } from "../../lib/retailClient";
import { retailProblem } from "../../lib/retailProblem";
import { currentSession, flushSync, inTauri, pendingCustomerSettlements, searchCustomersLocal, settleCustomerBalance } from "../../lib/tauri";
import { CATALOGUE_SYNC_EVENT } from "../checkout/catalog";
import { receiptProfile, useBusinessCurrency } from "../checkout/currency";
import { useRegisterConnection } from "../sync/registerConnection";
import { PrimaryButton } from "../inventory/ui";
import { printReceipt } from "../printing/print";
import {
  applySettlement,
  postedFromPayment,
  settlementCommand,
  settlementReceipt,
  type SettlementDraft,
} from "./balanceSettlement";
import { AddPriorCreditModal, priorCreditEffectiveAt, type PriorCreditDraft } from "./AddPriorCreditModal";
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
import {
  CustomerDetailsPanel,
  CustomerMetricCards,
  CustomerMetricMoney,
  CustomerMetricCard,
  CustomerStatementPreview,
  CustomersDataTable,
  CustomersPageHeader,
  CustomersToolbar,
  CustomerTabs,
  SupplierDetailsPanel,
  SupplierPayModal,
  customerTableFilters,
  type CustomerDirectoryTab,
  type CustomerTypeFilter,
  type SupplierPayDraft,
} from "./customers";

interface InventorySupplier {
  id: string;
  name: string;
  code: string;
  contact_name: string | null;
  phone: string | null;
  email: string | null;
  address?: string | null;
  trn?: string | null;
  is_active: boolean;
}

function problem(caught: unknown, fallback: string): string {
  if (caught instanceof RetailRequestError && caught.offline) return "Showing customers saved on this register.";
  return retailProblem(caught, fallback);
}

function moneyOrDash(cents: number | null, currency: string): string {
  return cents === null ? "—" : formatMoney(cents, currency);
}

/** Customers workspace (Customers + Suppliers tabs). */
export function CustomerCreditPage() {
  return <CustomersPage />;
}

export function CustomersPage() {
  const currency = useBusinessCurrency();
  const online = !useRegisterConnection().offline;
  const confirm = useConfirm();
  const b2bCredit = useCapability(Capability.B2bCredit);
  const [tab, setTab] = useState<CustomerDirectoryTab>("customers");
  const [customers, setCustomers] = useState<Customer[] | null>(null);
  const [suppliers, setSuppliers] = useState<ListedSupplier[] | null>(null);
  const [payableSummary, setPayableSummary] = useState<PayablesSummary | null>(null);
  const [supplierNote, setSupplierNote] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [supplierQuery, setSupplierQuery] = useState("");
  const [type, setType] = useState<CustomerTypeFilter>("all");
  const [inactive, setInactive] = useState(false);
  const [customerError, setCustomerError] = useState<string | null>(null);
  const [supplierError, setSupplierError] = useState<string | null>(null);
  const [selected, setSelected] = useState<Customer | null>(null);
  const [statement, setStatement] = useState<CustomerStatement | null>(null);
  const [settleOpen, setSettleOpen] = useState(false);
  const [priorCreditOpen, setPriorCreditOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [statementSend, setStatementSend] = useState<{ queued: number; skipped: number } | null>(null);
  const [editing, setEditing] = useState<Customer | "new" | null>(null);
  const [addingSupplier, setAddingSupplier] = useState(false);
  const [editingSupplier, setEditingSupplier] = useState(false);
  const [selectedSupplierId, setSelectedSupplierId] = useState<string | null>(null);
  const [supplierStatement, setSupplierStatement] = useState<SupplierStatement | null>(null);
  const [supplierPayOpen, setSupplierPayOpen] = useState(false);
  const [supplierBusy, setSupplierBusy] = useState(false);
  const [supplierPayError, setSupplierPayError] = useState<string | null>(null);

  const loadCustomers = useCallback(async () => {
    if (inTauri()) {
      try {
        setCustomers((await searchCustomersLocal("", 500)) as Customer[]);
        setCustomerError(null);
      } catch (caught) {
        setCustomers([]);
        setCustomerError(problem(caught, "Customers could not be loaded."));
      }
      return;
    }
    try {
      setCustomers(await loadEveryCustomer((path) => retailPage<Customer>(path)));
      setCustomerError(null);
    } catch (caught) {
      setCustomers([]);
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
      summary || directory.length === 0
        ? null
        : "Supplier names are listed. Balances stay blank until this sign-in can open accounts payable.",
    );
  }, []);

  useEffect(() => {
    void loadCustomers();
    void loadSuppliers();
    const again = () => void loadCustomers();
    window.addEventListener(CATALOGUE_SYNC_EVENT, again);
    return () => window.removeEventListener(CATALOGUE_SYNC_EVENT, again);
  }, [loadCustomers, loadSuppliers]);

  const openSupplierStatement = useCallback(async (supplierId: string) => {
    setSelectedSupplierId(supplierId);
    setSelected(null);
    setStatement(null);
    setSettleOpen(false);
    setPriorCreditOpen(false);
    setSupplierPayOpen(false);
    setNotice(null);
    try {
      const next = await retailCall<SupplierStatement>("GET", `/api/v1/payables/suppliers/${supplierId}/statement`);
      setSupplierStatement(next);
      setSupplierError(null);
    } catch (caught) {
      setSupplierStatement(null);
      setSupplierError(problem(caught, "The supplier ledger could not be loaded."));
    }
  }, []);

  const refreshSupplierStatement = useCallback(async () => {
    if (!selectedSupplierId) return;
    try {
      const next = await retailCall<SupplierStatement>(
        "GET",
        `/api/v1/payables/suppliers/${selectedSupplierId}/statement`,
      );
      setSupplierStatement(next);
      setSupplierError(null);
    } catch (caught) {
      setSupplierError(problem(caught, "The supplier ledger could not be loaded."));
    }
  }, [selectedSupplierId]);

  const paySupplier = async (draft: SupplierPayDraft) => {
    if (!selectedSupplierId || supplierBusy) return;
    setSupplierBusy(true);
    setSupplierPayError(null);
    try {
      const payment = await retailCall<SupplierPayment>("POST", "/api/v1/payables/payments", {
        supplier_id: selectedSupplierId,
        amount_cents: draft.amountCents,
        method: draft.method,
        reference: draft.reference,
        paid_on: draft.paidOn,
        note: draft.note,
        cheque: draft.cheque ?? null,
      });
      setSupplierPayOpen(false);
      setNotice(`${formatMoney(payment.amount_cents, currency)} paid to ${payment.supplier_name}.`);
      await Promise.all([refreshSupplierStatement(), loadSuppliers()]);
    } catch (caught) {
      setSupplierPayError(problem(caught, "Could not record the payment."));
    } finally {
      setSupplierBusy(false);
    }
  };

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
  /** KPIs from type/active filters — not the search-narrowed page slice. */
  const stats = useMemo(
    () => customerDirectoryStats(visibleCustomers(customers ?? [], "", type, inactive)),
    [customers, inactive, type],
  );
  const supplierRows = useMemo(() => visibleSuppliers(suppliers ?? [], supplierQuery), [supplierQuery, suppliers]);
  const tableFilters = useMemo(
    () => customerTableFilters(type, inactive, setType, setInactive),
    [inactive, type],
  );

  async function openStatement(customer: Customer) {
    setSelected(customer);
    setStatement(null);
    setSettleOpen(false);
    setPriorCreditOpen(false);
    setSelectedSupplierId(null);
    setSupplierStatement(null);
    setSupplierPayOpen(false);
    setNotice(null);
    try {
      setStatement(await readStatement(customer.id));
    } catch (caught) {
      setCustomerError(problem(caught, "The statement could not be loaded."));
    }
  }

  async function addPriorCredit(draft: PriorCreditDraft) {
    if (!selected || !statement || busy) return;
    setBusy(true);
    setNotice(null);
    const moneyCurrency = statement.currency || currency;
    const body: LedgerAdjustment = {
      amount_cents: draft.amountCents,
      note: draft.note,
      effective_at: priorCreditEffectiveAt(draft.creditDate),
    };
    const postAdjustment = async (): Promise<Customer> => {
      try {
        return await retailCall<Customer>("POST", `/api/v1/customers/${selected.id}/adjustments`, body);
      } catch (caught) {
        // Older API builds forbid `effective_at` on LedgerAdjustment; retry without it and keep the date in the note.
        const rejectedEffectiveAt =
          caught instanceof RetailRequestError &&
          caught.status === 422 &&
          (Boolean(caught.fieldErrors?.effective_at) || /effective\s*at\s+cannot\s+be\s+changed/i.test(caught.message));
        if (!rejectedEffectiveAt) throw caught;
        const datedNote = `${draft.note} (prior credit dated ${draft.creditDate})`.slice(0, 255);
        return await retailCall<Customer>("POST", `/api/v1/customers/${selected.id}/adjustments`, {
          amount_cents: draft.amountCents,
          note: datedNote,
        });
      }
    };
    try {
      const updated = await postAdjustment();
      const remote = await readStatement(selected.id);
      setStatement(remote);
      setSelected(updated);
      setCustomers((rows) => rows?.map((row) => (row.id === updated.id ? updated : row)) ?? rows);
      setPriorCreditOpen(false);
      setNotice(
        `Added ${formatMoney(draft.amountCents, moneyCurrency)} prior credit dated ${draft.creditDate} on the ledger.`,
      );
    } catch (caught) {
      setNotice(problem(caught, "Prior credit could not be saved."));
    } finally {
      setBusy(false);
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
      setStatementSend(result);
      setNotice(`${result.queued} statements queued; ${result.skipped} accounts have no messaging consent.`);
      setCustomerError(null);
    } catch (caught) {
      setCustomerError(problem(caught, "Could not send statements."));
    }
  }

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
      cell: (row) =>
        [row.contact_name, row.phone, row.email].filter(Boolean).join(" · ") || "—",
    },
    {
      id: "terms",
      header: "Terms",
      cell: (row) =>
        row.payment_terms_days === null ? "—" : row.payment_terms_days ? `${row.payment_terms_days} days` : "On receipt",
    },
    { id: "bills", header: "Open bills", align: "right", cell: (row) => (row.open_bills === null ? "—" : String(row.open_bills)) },
    {
      id: "outstanding",
      header: "Outstanding",
      align: "right",
      className: "font-semibold",
      cell: (row) => moneyOrDash(row.outstanding_cents, currency),
    },
    {
      id: "overdue",
      header: "Overdue",
      align: "right",
      cell: (row) => (
        <span className={row.overdue_cents ? "font-semibold text-accent" : "text-zinc-400"}>
          {moneyOrDash(row.overdue_cents, currency)}
        </span>
      ),
    },
    { id: "due", header: "Due in 7 days", align: "right", cell: (row) => moneyOrDash(row.due_7d_cents, currency) },
    {
      id: "credit",
      header: "Credit",
      align: "right",
      cell: (row) => (row.credit_cents ? formatMoney(row.credit_cents, currency) : "—"),
    },
  ];

  const statementCurrency = statement?.currency ?? currency;
  const outstanding = statement?.customer.current_balance_cents ?? 0;
  const supplierCurrency = supplierStatement?.currency ?? currency;
  const drawer =
    tab === "suppliers" && supplierStatement ? (
      <SupplierDetailsPanel
        statement={supplierStatement}
        currency={supplierCurrency}
        busy={supplierBusy}
        notice={notice}
        onPay={() => {
          setNotice(null);
          setSupplierPayError(null);
          setSupplierPayOpen(true);
        }}
        onEdit={() => {
          setAddingSupplier(false);
          setEditingSupplier(true);
        }}
        onSaved={() => {
          setNotice("Supplier details saved.");
          void Promise.all([refreshSupplierStatement(), loadSuppliers()]);
        }}
        onClose={() => {
          setSelectedSupplierId(null);
          setSupplierStatement(null);
          setSupplierPayOpen(false);
        }}
      />
    ) : statement && selected ? (
      <CustomerDetailsPanel
        selected={selected}
        statement={statement}
        currency={statementCurrency}
        busy={busy}
        notice={notice}
        onClearBalance={() => {
          setNotice(null);
          setPriorCreditOpen(false);
          setSettleOpen(true);
        }}
        onAddPriorCredit={() => {
          setNotice(null);
          setSettleOpen(false);
          setPriorCreditOpen(true);
        }}
      />
    ) : null;

  return (
    <PageFrame
      title="Customers"
      sync={
        online
          ? { tone: "live", label: "Live", title: "Customers and suppliers use the shared ledger." }
          : { tone: "offline", label: "Offline", title: "Customers stay on this register and sync when the connection returns." }
      }
      drawer={drawer}
    >
      <div className="flex min-h-full flex-col" data-customers="page">
        <CustomerTabs
          activeTab={tab}
          onChange={(next) => {
            setTab(next);
            if (next === "suppliers") {
              setSelected(null);
              setStatement(null);
              setSettleOpen(false);
              setPriorCreditOpen(false);
            } else {
              setSelectedSupplierId(null);
              setSupplierStatement(null);
              setSupplierPayOpen(false);
            }
          }}
        />
        <div className="flex flex-col gap-4 p-4">
          {tab === "customers" ? (
            <CustomersPageHeader />
          ) : (
            <CustomersPageHeader title="Suppliers" subtitle="Contacts, credit terms, ledger and payments to suppliers." />
          )}

          {tab === "customers" && customerError ? (
            <p className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-800 dark:bg-red-950/40 dark:text-red-200">
              {customerError}
            </p>
          ) : null}
          {tab === "suppliers" && supplierError ? (
            <p className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-800 dark:bg-red-950/40 dark:text-red-200">
              {supplierError}
            </p>
          ) : null}
          {notice && !statement ? (
            <p className="rounded-xl bg-emerald-50 px-3 py-2 text-sm text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200">
              {notice}
            </p>
          ) : null}
          {statementSend && !statement ? (
            <CustomerStatementPreview queued={statementSend.queued} skipped={statementSend.skipped} />
          ) : null}

          {tab === "customers" ? (
            <>
              <CustomerMetricCards stats={stats} currency={currency} showWholesale={b2bCredit} />
              <CustomersDataTable
                rows={customerRows}
                currency={currency}
                query={query}
                onQuery={setQuery}
                filters={tableFilters}
                loading={customers === null && customerError === null}
                selectedId={selected?.id}
                onStatement={(customer) => void openStatement(customer)}
                onEdit={setEditing}
                toolbarActions={
                  <CustomersToolbar onSendStatements={() => void sendStatements()} onNewCustomer={() => setEditing("new")} />
                }
              />
            </>
          ) : (
            <>
              <section className="grid gap-4 md:grid-cols-3" aria-label="Supplier metrics">
                <CustomerMetricCard
                  tone="dark"
                  label="Owed to suppliers"
                  value={
                    payableSummary ? (
                      <CustomerMetricMoney cents={payableSummary.outstanding_cents} currency={currency} />
                    ) : (
                      <p className="text-4xl font-semibold">—</p>
                    )
                  }
                  hint="Unpaid bills across every supplier"
                />
                <CustomerMetricCard
                  tone="accent"
                  label="Overdue"
                  value={
                    payableSummary ? (
                      <CustomerMetricMoney cents={payableSummary.overdue_cents} currency={currency} />
                    ) : (
                      <p className="text-4xl font-semibold">—</p>
                    )
                  }
                  hint="Past the supplier's credit terms"
                />
                <CustomerMetricCard
                  tone="light"
                  label="Suppliers"
                  value={<p className="text-4xl font-semibold tabular-nums">{suppliers?.length ?? "—"}</p>}
                  hint={
                    payableSummary
                      ? `${formatMoney(payableSummary.due_7d_cents, currency)} due in 7 days`
                      : "Every supplier on this business"
                  }
                />
              </section>
              {supplierNote ? (
                <p className="rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-950 dark:bg-amber-950/40 dark:text-amber-100">
                  {supplierNote}
                </p>
              ) : null}
              <div className="overflow-hidden rounded-2xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900">
                <DataTable
                  aria-label="Suppliers"
                  variant="flush"
                  minWidth="56rem"
                  columns={supplierColumns}
                  data={supplierRows}
                  getRowId={(row) => row.id}
                  onRowClick={(row) => void openSupplierStatement(row.id)}
                  isRowActive={selectedSupplierId ? (row) => row.id === selectedSupplierId : undefined}
                  toolbar={{
                    search: {
                      value: supplierQuery,
                      onChange: setSupplierQuery,
                      label: "Search suppliers",
                      placeholder: "Name, code, phone, TRN",
                    },
                    actions: (
                      <PrimaryButton onClick={() => setAddingSupplier(true)}>
                        <UserPlus size={16} aria-hidden="true" className="-ml-1 mr-1.5" />
                        Add supplier
                      </PrimaryButton>
                    ),
                  }}
                  isLoading={suppliers === null && supplierError === null}
                  rowClassName={(row) => (row.is_active ? "" : "opacity-50")}
                  emptyState={{
                    icon: Users,
                    title: supplierQuery.trim()
                      ? `No supplier matches "${supplierQuery.trim()}"`
                      : "No suppliers are on this business yet",
                  }}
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
          onSaved={(saved, options) => {
            setNotice(`${saved.company_name ?? saved.name} saved.`);
            if (options?.addAnother) {
              setEditing("new");
            } else {
              setEditing(null);
            }
            void loadCustomers();
          }}
        />
      ) : null}
      {addingSupplier || editingSupplier ? (
        <SupplierFormModal
          supplier={editingSupplier ? supplierStatement?.supplier ?? null : null}
          onClose={() => {
            setAddingSupplier(false);
            setEditingSupplier(false);
          }}
          onSaved={(name, options) => {
            setNotice(editingSupplier ? `${name} updated.` : `${name} added.`);
            if (options?.addAnother) {
              setAddingSupplier(true);
              setEditingSupplier(false);
            } else {
              setAddingSupplier(false);
              setEditingSupplier(false);
            }
            void Promise.all([loadSuppliers(), refreshSupplierStatement()]);
          }}
        />
      ) : null}
      {supplierPayOpen && supplierStatement ? (
        <SupplierPayModal
          supplierName={supplierStatement.supplier.name}
          currency={supplierCurrency}
          outstandingCents={supplierStatement.supplier.outstanding_cents}
          busy={supplierBusy}
          error={supplierPayError}
          onClose={() => {
            setSupplierPayOpen(false);
            setSupplierPayError(null);
          }}
          onSubmit={(draft) => void paySupplier(draft)}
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
      {priorCreditOpen && selected ? (
        <AddPriorCreditModal
          customer={selected}
          currency={statementCurrency}
          busy={busy}
          error={notice}
          onClose={() => setPriorCreditOpen(false)}
          onSubmit={(draft) => void addPriorCredit(draft)}
        />
      ) : null}
    </PageFrame>
  );
}
