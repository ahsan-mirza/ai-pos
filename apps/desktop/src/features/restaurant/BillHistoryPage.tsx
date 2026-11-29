import { Permission, formatMoney } from "@ai-pos/shared-types";
import { downloadCsv, formatDateTime, type DataTableColumn, type TableFilter } from "@ai-pos/ui";
import {
  Ban,
  Banknote,
  CreditCard,
  Download,
  Mail,
  Plus,
  Printer,
  ReceiptText,
  RefreshCw,
  RotateCcw,
  Share2,
  UserRound,
  Wallet,
  XCircle,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { DataTable } from "../../components/DataTable";
import { PageFrame } from "../../components/shell/RegisterShell";
import { useShell } from "../../components/shell/ShellContext";
import { retailCall } from "../../lib/retailClient";
import { BILLS_SYNCED_EVENT } from "../sync/autoReconnect";
import {
  inTauri,
  localBillArchive,
  openDocumentPdf,
  pullLocalBills,
  recentShifts,
  rememberLocalBills,
  shiftHistory,
  type LocalBillKpis,
  type ShiftReturnRow,
  type ShiftSaleRow,
} from "../../lib/tauri";
import { useApiReachable, useBusinessCurrency } from "../checkout/currency";
import { printReceipt } from "../printing/print";
import { shiftSaleReceipt } from "../printing/saleReceipt";
import { ReturnsPage } from "../returns/ReturnsPage";
import { BillDetail } from "./BillDetail";
import {
  EMPTY_FILTERS,
  badgeLabel,
  billFromServer,
  billFromShift,
  billKpis,
  billMatches,
  type BillKpis,
  canReverse,
  mergeBills,
  methodLabel,
  monthStartIso,
  todayIso,
  type Bill,
  type BillFilters,
  type ServerSale,
} from "./billHistory";
import { queuePendingCustomer } from "./pendingCustomer";
import { duplicateReceipt } from "./splitReceipts";

export function BillHistoryPage() {
  const { session, navigate } = useShell();
  const online = useApiReachable();
  const currency = useBusinessCurrency();
  const canReturn = session.user.permissions.includes(Permission.PosRefund);
  const canCustomer = session.user.permissions.includes(Permission.CustomersManage);
  const [rows, setRows] = useState<Bill[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [filters, setFilters] = useState<BillFilters>(() => ({ ...EMPTY_FILTERS, from: monthStartIso(), to: todayIso() }));
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [checked, setChecked] = useState<ReadonlySet<string>>(() => new Set());
  const [cancelBill, setCancelBill] = useState<Bill | null>(null);
  const [cancelReason, setCancelReason] = useState("");
  const [returnInvoice, setReturnInvoice] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [sqlKpis, setSqlKpis] = useState<BillKpis | null>(null);
  const [searchingCloud, setSearchingCloud] = useState(false);
  const seenRows = useRef(false);
  const readTicket = useRef(0);

  const readLocal = useCallback(async () => {
    if (!inTauri()) {
      setSqlKpis(null);
      return;
    }
    const ticket = readTicket.current + 1;
    readTicket.current = ticket;
    try {
      const page = await localBillArchive<ServerSale>(filters.from, filters.to, filters.query);
      if (ticket !== readTicket.current) return;
      const archive = page.bills.map((sale) => billFromServer(sale, session.user.id, session.user.full_name));
      if (archive.length > 0 || filters.query.trim()) {
        setRows(archive);
        setSqlKpis(kpisFromSql(page.kpis, currency));
        setError(null);
        return;
      }
      const shifts = await registerBills(session.user.full_name, currency);
      if (ticket !== readTicket.current) return;
      setRows(shifts);
      setSqlKpis(shifts.length > 0 ? null : kpisFromSql(page.kpis, currency));
      setError(null);
    } catch {
      const shifts = await registerBills(session.user.full_name, currency).catch(() => [] as Bill[]);
      if (ticket !== readTicket.current) return;
      setRows(shifts);
      setSqlKpis(null);
      setError(null);
    }
  }, [currency, filters.from, filters.query, filters.to, session.user.full_name, session.user.id]);

  const readLocalRef = useRef(readLocal);
  readLocalRef.current = readLocal;

  useEffect(() => {
    let cancelled = false;
    if (!seenRows.current) setLoading(true);
    void readLocal()
      .catch((caught: unknown) => {
        if (cancelled) return;
        setRows([]);
        setSqlKpis(null);
        setError(caught instanceof Error ? caught.message : "Bills saved on this register could not be read.");
      })
      .finally(() => {
        seenRows.current = true;
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [readLocal]);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      if (inTauri()) {
        await pullLocalBills().catch(() => 0);
        if (!cancelled) await readLocalRef.current().catch(() => undefined);
        return;
      }
      try {
        const server = await retailCall<ServerSale[]>("GET", "/api/v1/sales?limit=200");
        if (cancelled) return;
        setRows(server.map((sale) => billFromServer(sale, session.user.id, session.user.full_name)));
        setError(null);
      } catch {
        if (!cancelled) setError(null);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [filters.from, filters.to, reloadKey, session.user.full_name, session.user.id]);

  useEffect(() => {
    const onSynced = () => {
      void readLocal().catch(() => undefined);
    };
    window.addEventListener(BILLS_SYNCED_EVENT, onSynced);
    return () => window.removeEventListener(BILLS_SYNCED_EVENT, onSynced);
  }, [readLocal]);

  const visible = useMemo(() => rows.filter((bill) => billMatches(bill, filters)), [filters, rows]);
  const kpis = sqlKpis ?? billKpis(rows, filters, currency);

  const searchOlder = async () => {
    const query = filters.query.trim();
    if (!query || searchingCloud) return;
    setSearchingCloud(true);
    try {
      const server = await retailCall<ServerSale[]>("GET", `/api/v1/sales?limit=20&invoice=${encodeURIComponent(query)}`);
      if (server.length === 0) {
        setNotice("No older bill with that invoice was found in the cloud archive.");
        return;
      }
      if (inTauri()) await rememberLocalBills(server);
      const earliest = server.map((sale) => sale.created_at.slice(0, 10)).sort()[0];
      if (earliest && ((filters.from && earliest < filters.from) || (filters.to && earliest > filters.to))) {
        setFilters((current) => ({
          ...current,
          from: current.from && earliest < current.from ? earliest : current.from,
          to: current.to && earliest > current.to ? earliest : current.to,
        }));
      } else if (inTauri()) {
        await readLocal();
      } else {
        setRows((current) => mergeBills(current, server.map((sale) => billFromServer(sale, session.user.id, session.user.full_name))));
      }
      setNotice("Added the matching bill from the cloud archive.");
    } catch (caught) {
      setNotice(caught instanceof Error ? caught.message : "The cloud archive could not be searched.");
    } finally {
      setSearchingCloud(false);
    }
  };
  const selected = rows.find((bill) => bill.id === selectedId) ?? visible[0] ?? null;

  useEffect(() => {
    if (selected && selected.id !== selectedId) setSelectedId(selected.id);
  }, [selected, selectedId]);

  const patch = (next: Partial<BillFilters>) => setFilters((current) => ({ ...current, ...next }));

  const advanced: TableFilter[] = [
    {
      id: "from",
      label: "From",
      kind: "date",
      value: filters.from,
      clearedValue: monthStartIso(),
      max: (draft) => draft.to || undefined,
      onChange: (from) => patch({ from }),
    },
    {
      id: "to",
      label: "To",
      kind: "date",
      value: filters.to,
      clearedValue: todayIso(),
      min: (draft) => draft.from || undefined,
      onChange: (to) => patch({ to }),
    },
    {
      id: "status",
      label: "Status",
      value: filters.status,
      onChange: (status) => patch({ status }),
      options: [
        { value: "", label: "All status" },
        { value: "paid", label: "Paid" },
        { value: "partial", label: "Partially Paid" },
        { value: "unpaid", label: "Unpaid" },
        { value: "returned", label: "Returned" },
        { value: "cancelled", label: "Cancelled" },
      ],
    },
    {
      id: "payment",
      label: "Payment",
      value: filters.payment,
      onChange: (payment) => patch({ payment }),
      options: [
        { value: "", label: "All payment" },
        { value: "cash", label: "Cash" },
        { value: "card", label: "Card" },
        { value: "transfer", label: "Bank transfer" },
        { value: "on_account", label: "On account" },
        { value: "qr", label: "QR payment" },
      ],
    },
    {
      id: "channel",
      label: "Channel",
      value: filters.channel,
      onChange: (channel) => patch({ channel }),
      options: [
        { value: "", label: "All channels" },
        { value: "Sales", label: "Sales" },
        { value: "Wholesale", label: "Wholesale" },
      ],
    },
    {
      id: "due",
      label: "Outstanding balance only",
      kind: "toggle",
      value: filters.dueOnly ? "true" : "false",
      clearedValue: "false",
      onChange: (value) => patch({ dueOnly: value === "true" }),
    },
    {
      id: "sync",
      label: "Sync",
      kind: "select",
      value: filters.sync,
      onChange: (value) => patch({ sync: value }),
      options: [
        { value: "", label: "All bills" },
        { value: "pending", label: "On this register, not synced" },
        { value: "synced", label: "Synced" },
      ],
    },
  ];

  const toggle = (id: string) => {
    setChecked((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const checkedBills = visible.filter((bill) => checked.has(bill.id));
  const allChecked = visible.length > 0 && visible.every((bill) => checked.has(bill.id));

  const columns: DataTableColumn<Bill>[] = [
    {
      id: "select",
      header: (
        <input
          type="checkbox"
          aria-label="Select all shown bills"
          checked={allChecked}
          onChange={() => setChecked(allChecked ? new Set() : new Set(visible.map((bill) => bill.id)))}
        />
      ),
      width: "2.5rem",
      cell: (bill) => (
        <input
          type="checkbox"
          aria-label={`Select ${bill.invoice}`}
          checked={checked.has(bill.id)}
          onChange={() => toggle(bill.id)}
        />
      ),
    },
    {
      id: "invoice",
      header: "Invoice",
      sortValue: (bill) => bill.invoice,
      cell: (bill) => <span className="font-semibold text-charcoal dark:text-zinc-100">{bill.invoice}</span>,
    },
    {
      id: "when",
      header: "Date & time",
      sortValue: (bill) => bill.createdAt,
      className: "whitespace-nowrap",
      cell: (bill) => formatDateTime(bill.createdAt),
    },
    {
      id: "customer",
      header: "Customer",
      sortValue: (bill) => bill.customer,
      cell: (bill) => (
        <span className="inline-flex min-w-0 items-center gap-1.5">
          <UserRound size={14} aria-hidden="true" className="shrink-0 text-charcoal/40" />
          <span className="truncate">{bill.customer}</span>
        </span>
      ),
    },
    {
      id: "total",
      header: "Total",
      align: "right",
      sortValue: (bill) => bill.totalCents,
      cell: (bill) => <span className="tabular-nums">{formatMoney(bill.totalCents, bill.currency)}</span>,
    },
    {
      id: "payment",
      header: "Payment",
      className: "hidden md:table-cell",
      headerClassName: "hidden md:table-cell",
      sortValue: (bill) => methodLabel(bill.paymentMethod),
      cell: (bill) => <PaymentPill method={bill.paymentMethod} />,
    },
    {
      id: "status",
      header: "Status",
      sortValue: (bill) => badgeLabel(bill.badge),
      cell: (bill) => <StatusPill bill={bill} />,
    },
  ];

  const reprint = async (bill: Bill) => {
    const printed = await printReceipt(receiptFor(bill), { kickDrawer: false, manual: true });
    setNotice(printed.message ? `The bill is unchanged. Printer: ${printed.message}` : `Duplicate receipt sent for ${bill.invoice}. No new sale was created.`);
  };

  const printEachTender = async (bill: Bill) => {
    for (const tender of bill.tenders) {
      const slip = duplicateReceipt(
        shiftSaleReceipt({
          ...receiptInput(bill),
          tenders: [{ label: methodLabel(tender.method), amountCents: tender.amountCents }],
        }),
      );
      slip.footer = `${methodLabel(tender.method)} on invoice ${bill.invoice}. This slip is not a second invoice.`;
      await printReceipt(slip, { kickDrawer: false, manual: true });
    }
    setNotice(`Split payment slips sent for ${bill.invoice}. The saved bill was not changed.`);
  };

  const printPdf = (bill: Bill) => {
    if (!inTauri()) {
      setNotice("PDF export runs on the register and uses the saved invoice.");
      return;
    }
    if (bill.sync === "pending") {
      setNotice("This bill is still on the register. Reprint the receipt here. The PDF is available after it syncs.");
      return;
    }
    void openDocumentPdf("invoice", bill.id, bill.invoice).then(
      () => setNotice(`Invoice PDF opened for ${bill.invoice}.`),
      (caught: unknown) => setNotice(caught instanceof Error ? caught.message : "The PDF could not be opened. The bill is unchanged."),
    );
  };

  const email = (bill: Bill) => {
    const lines = bill.lines.map((line) => `${line.quantity} × ${line.name} ${formatMoney(line.lineCents, bill.currency)}`).join("\n");
    const body = [`Invoice ${bill.invoice}`, bill.customer, lines, `Total ${formatMoney(bill.totalCents, bill.currency)}`, "Amounts are the saved bill."].join("\n");
    window.location.href = `mailto:?subject=${encodeURIComponent(`Invoice ${bill.invoice}`)}&body=${encodeURIComponent(body)}`;
  };

  const share = async (bill: Bill) => {
    const text = `${bill.invoice} · ${formatMoney(bill.totalCents, bill.currency)} · ${badgeLabel(bill.badge)}`;
    if (typeof navigator.share === "function") {
      await navigator.share({ title: bill.invoice, text }).catch(() => undefined);
      return;
    }
    await navigator.clipboard.writeText(text);
    setNotice(`Copied ${bill.invoice}.`);
  };

  const openReturn = (bill: Bill) => {
    if (!canReverse(bill)) {
      setNotice("This invoice has already been returned or cancelled.");
      return;
    }
    if (bill.invoice.trim().length < 8) {
      setNotice("This invoice cannot be opened for a return. Scan the receipt from Returns.");
      return;
    }
    setReturnInvoice(bill.invoice);
  };

  const exportBills = (bills: readonly Bill[]) => {
    downloadCsv(
      "bill-history.csv",
      ["Invoice", "Date", "Customer", "Total", "Payment", "Status", "Due"],
      bills.map((bill) => [
        bill.invoice,
        bill.createdAt,
        bill.customer,
        formatMoney(bill.totalCents, bill.currency),
        methodLabel(bill.paymentMethod),
        badgeLabel(bill.badge),
        formatMoney(bill.dueCents, bill.currency),
      ]),
    );
  };

  return (
    <PageFrame
      title="Sale History"
      drawer={null}
      sync={
        online
          ? { tone: "live", label: "Live", title: "Bills are saved on this register and sync in the background." }
          : { tone: "offline", label: "Offline", title: "Showing bills saved on this register." }
      }
    >
      <div className="flex min-h-full min-w-0 flex-col gap-3 p-3 sm:p-4 xl:h-full xl:min-h-0 xl:overflow-hidden">
        <header className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <h1 className="text-xl font-semibold text-charcoal dark:text-zinc-100">Sale History</h1>
            <p className="max-w-3xl text-sm text-charcoal/60 dark:text-zinc-400">
              View, search, and manage completed bills. Prices shown are the saved sale prices at the time of billing.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="button" className="inline-flex h-10 items-center gap-1.5 rounded-full border border-line bg-white px-3 text-sm font-semibold" onClick={() => setReloadKey((value) => value + 1)}>
              <RefreshCw size={15} aria-hidden="true" /> Refresh
            </button>
            <button type="button" className="inline-flex h-10 items-center gap-1.5 rounded-full bg-primary px-3 text-sm font-semibold text-white" onClick={() => navigate("checkout")}>
              <Plus size={15} aria-hidden="true" /> New Sale
            </button>
          </div>
        </header>
        <section className="grid grid-cols-2 gap-2 lg:grid-cols-4" aria-label="Bill totals">
          <Kpi icon={ReceiptText} tone="text-sky-700 bg-sky-50" label="Total Bills" value={String(kpis.count)} />
          <Kpi icon={Wallet} tone="text-emerald-700 bg-emerald-50" label="Total Sales" value={formatMoney(kpis.salesCents, kpis.currency)} />
          <Kpi icon={RotateCcw} tone="text-rose-700 bg-rose-50" label="Returns" value={String(kpis.returns)} />
          <Kpi icon={XCircle} tone="text-zinc-600 bg-zinc-100" label="Cancelled" value={String(kpis.cancelled)} />
        </section>
        {notice ? <p className="text-sm text-charcoal/70 dark:text-zinc-300">{notice}</p> : null}
        <div className="grid min-h-0 min-w-0 flex-1 grid-cols-1 gap-3 xl:grid-cols-[minmax(0,1.25fr)_minmax(18rem,0.85fr)]">
          <section className="flex min-h-0 min-w-0 flex-col overflow-hidden rounded-2xl border border-line bg-white dark:border-zinc-800 dark:bg-zinc-900">
            <DataTable
              aria-label="Completed bills"
              variant="flush"
              density="compact"
              stickyHeader
              className="min-h-0 min-w-0 flex-1"
              minWidth="36rem"
              data={visible}
              getRowId={(bill) => bill.id}
              columns={columns}
              isLoading={loading}
              error={error}
              onRetry={() => setReloadKey((value) => value + 1)}
              isRowActive={(bill) => bill.id === selected?.id}
              onRowClick={(bill) => setSelectedId(bill.id)}
              pagination={{ mode: "client", pageSize: 10, resetKey: filters }}
              emptyState={{
                title: "No bills in this view",
                description: "Bills saved on this register show up here, including while this till is online.",
                action:
                  online && filters.query.trim() && visible.length === 0 ? (
                    <button
                      type="button"
                      className="inline-flex h-10 items-center rounded-full border border-line bg-white px-3 text-sm font-semibold"
                      disabled={searchingCloud}
                      onClick={() => void searchOlder()}
                    >
                      {searchingCloud ? "Searching…" : "Search older cloud archive"}
                    </button>
                  ) : undefined,
              }}
              rowActionLabel={(bill) => bill.invoice}
              rowActions={(bill) => [
                { id: "print", label: "Print Invoice", icon: Printer, onSelect: () => printPdf(bill) },
                { id: "reprint", label: "Reprint", icon: ReceiptText, onSelect: () => void reprint(bill) },
                {
                  id: "split",
                  label: "Reprint each payment",
                  icon: CreditCard,
                  hidden: bill.tenders.length < 2,
                  onSelect: () => void printEachTender(bill),
                },
                { id: "email", label: "Email", icon: Mail, onSelect: () => email(bill) },
                { id: "share", label: "Share", icon: Share2, onSelect: () => void share(bill) },
                {
                  id: "return",
                  label: bill.saleStatus === "partially_refunded" || bill.saleStatus === "partially_returned" ? "Return remaining items" : "Return",
                  icon: RotateCcw,
                  hidden: !canReturn,
                  disabled: !canReverse(bill),
                  title: canReverse(bill) ? undefined : "This invoice has already been returned or cancelled.",
                  onSelect: () => openReturn(bill),
                },
                {
                  id: "cancel",
                  label: "Cancel",
                  icon: Ban,
                  tone: "danger",
                  hidden: !canReturn,
                  disabled: !canReverse(bill),
                  onSelect: () => {
                    setCancelReason("");
                    setCancelBill(bill);
                  },
                },
                {
                  id: "customer",
                  label: "Customer credit",
                  icon: UserRound,
                  hidden: !canCustomer || !bill.customerId,
                  onSelect: () => {
                    if (!bill.customerId) return;
                    queuePendingCustomer(bill.customerId);
                    navigate("customers");
                  },
                },
              ]}
              toolbar={{
                search: {
                  value: filters.query,
                  onChange: (query) => patch({ query }),
                  placeholder: "Search by invoice, customer, or item...",
                  label: "Search bills",
                },
                filters: advanced,
              }}
            />
            {checkedBills.length > 0 ? (
              <div className="flex flex-wrap items-center gap-2 border-t border-line px-3 py-2 text-sm">
                <span className="font-semibold">{checkedBills.length} selected</span>
                <BulkButton icon={Printer} label="Print" onClick={() => checkedBills.forEach(printPdf)} />
                <BulkButton icon={ReceiptText} label="Reprint" onClick={() => void Promise.all(checkedBills.slice(0, 10).map((bill) => reprint(bill)))} />
                <BulkButton icon={Mail} label="Email" onClick={() => checkedBills.slice(0, 5).forEach(email)} />
                <BulkButton icon={Download} label="Export" onClick={() => exportBills(checkedBills)} />
                {canReturn ? <BulkButton icon={RotateCcw} label="Return" disabled={checkedBills.length !== 1} onClick={() => checkedBills[0] && openReturn(checkedBills[0])} /> : null}
                {canReturn ? (
                  <BulkButton
                    icon={Ban}
                    label="Cancel"
                    disabled={checkedBills.length !== 1 || !canReverse(checkedBills[0]!)}
                    onClick={() => {
                      const bill = checkedBills[0];
                      if (!bill) return;
                      setCancelReason("");
                      setCancelBill(bill);
                    }}
                  />
                ) : null}
              </div>
            ) : null}
          </section>
          <BillDetail
            bill={selected}
            canReturn={canReturn}
            canCustomer={canCustomer}
            onPrint={printPdf}
            onReprint={(bill) => void reprint(bill)}
            onEmail={email}
            onShare={(bill) => void share(bill)}
            onReturn={openReturn}
            onCancel={(bill) => {
              setCancelReason("");
              setCancelBill(bill);
            }}
            onCustomer={(bill) => {
              if (!bill.customerId) return;
              queuePendingCustomer(bill.customerId);
              navigate("customers");
            }}
          />
        </div>
      </div>
      {cancelBill ? (
        <CancelDialog
          invoice={cancelBill.invoice}
          reason={cancelReason}
          onReason={setCancelReason}
          onClose={() => setCancelBill(null)}
          onConfirm={() => {
            const reason = cancelReason.trim();
            if (!reason) return;
            setNotice(`Cancellation of ${cancelBill.invoice}: ${reason}. Finish it as a return so the saved prices stay on the bill.`);
            const invoice = cancelBill.invoice;
            setCancelBill(null);
            setReturnInvoice(invoice);
          }}
        />
      ) : null}
      {returnInvoice !== null
        ? createPortal(
            <div className="fixed inset-0 z-[90] flex h-dvh w-dvw flex-col overflow-hidden bg-slate-50 text-zinc-900 dark:bg-zinc-950 dark:text-zinc-100">
              <div className="flex shrink-0 items-center justify-between gap-3 border-b border-zinc-200 bg-white px-4 py-3 dark:border-zinc-800 dark:bg-zinc-900">
                <p className="min-w-0 truncate text-sm font-medium">Return {returnInvoice}</p>
                <button type="button" className="rounded-full border border-line px-3 py-2 text-sm font-semibold" onClick={() => { setReturnInvoice(null); setReloadKey((value) => value + 1); }}>
                  Back to bills
                </button>
              </div>
              <div className="min-h-0 flex-1 overflow-hidden">
                <ReturnsPage session={session} openingInvoice={returnInvoice} />
              </div>
            </div>,
            document.body,
          )
        : null}
    </PageFrame>
  );
}

function Kpi({ icon: Icon, tone, label, value }: { icon: typeof ReceiptText; tone: string; label: string; value: string }) {
  return (
    <article className="flex min-w-0 items-center gap-3 rounded-2xl border border-line bg-white px-3 py-3 dark:border-zinc-800 dark:bg-zinc-900">
      <span className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${tone}`}>
        <Icon size={18} aria-hidden="true" />
      </span>
      <span className="min-w-0">
        <span className="block truncate text-xs font-medium text-charcoal/60 dark:text-zinc-400">{label}</span>
        <span className="block truncate text-lg font-semibold tabular-nums text-charcoal dark:text-zinc-100">{value}</span>
      </span>
    </article>
  );
}

function PaymentPill({ method }: { method: string }) {
  const Icon = method === "card" || method === "qr" || method === "bnpl" ? CreditCard : Banknote;
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-semibold text-emerald-800">
      <Icon size={12} aria-hidden="true" /> {methodLabel(method)}
    </span>
  );
}

function StatusPill({ bill }: { bill: Bill }) {
  const tone =
    bill.badge === "paid"
      ? "bg-emerald-50 text-emerald-700"
      : bill.badge === "cancelled"
        ? "bg-red-50 text-red-700"
        : "bg-amber-50 text-amber-800";
  return <span className={`inline-flex rounded-full px-2 py-0.5 text-xs font-semibold ${tone}`}>{badgeLabel(bill.badge)}</span>;
}

function BulkButton({
  icon: Icon,
  label,
  onClick,
  disabled = false,
}: {
  icon: typeof Printer;
  label: string;
  onClick: () => void;
  disabled?: boolean;
}) {
  return (
    <button type="button" disabled={disabled} className="inline-flex h-9 items-center gap-1 rounded-full border border-line px-2.5 text-xs font-semibold disabled:opacity-40" onClick={onClick}>
      <Icon size={13} aria-hidden="true" /> {label}
    </button>
  );
}

function CancelDialog({
  invoice,
  reason,
  onReason,
  onClose,
  onConfirm,
}: {
  invoice: string;
  reason: string;
  onReason: (value: string) => void;
  onClose: () => void;
  onConfirm: () => void;
}) {
  return createPortal(
    <div className="fixed inset-0 z-[80] flex items-center justify-center p-4">
      <button type="button" aria-label="Dismiss cancellation" className="absolute inset-0 bg-charcoal/40" onClick={onClose} />
      <form
        className="relative w-full max-w-md rounded-2xl bg-white p-5 shadow-2xl dark:bg-zinc-900"
        onSubmit={(event) => {
          event.preventDefault();
          onConfirm();
        }}
      >
        <h2 className="text-lg font-semibold">Cancel {invoice}</h2>
        <p className="mt-1 text-sm text-charcoal/70 dark:text-zinc-400">
          A completed bill is reversed as a return. The saved prices stay as they were billed. A reason is required.
        </p>
        <label className="mt-3 block text-sm font-medium">
          Reason
          <textarea required value={reason} onChange={(event) => onReason(event.target.value)} className="mt-1 min-h-24 w-full rounded-xl border border-line px-3 py-2 text-sm font-normal" />
        </label>
        <div className="mt-4 flex justify-end gap-2">
          <button type="button" className="h-10 rounded-full border border-line px-4 text-sm font-semibold" onClick={onClose}>
            Close
          </button>
          <button type="submit" className="h-10 rounded-full bg-red-700 px-4 text-sm font-semibold text-white disabled:opacity-40" disabled={reason.trim().length === 0}>
            Continue to return
          </button>
        </div>
      </form>
    </div>,
    document.body,
  );
}

function receiptInput(bill: Bill) {
  return {
    number: bill.invoice,
    issuedAt: bill.createdAt,
    cashier: bill.cashier,
    customer: bill.customer === "Walk-in Customer" ? null : bill.customer,
    lines: bill.lines.map((line) => ({
      name: line.name,
      quantity: line.quantity,
      unitCents: line.unitCents,
      lineCents: line.lineCents,
    })),
    subtotalCents: bill.subtotalCents,
    taxCents: bill.taxCents,
    totalCents: bill.totalCents,
    tenders: bill.tenders.map((tender) => ({ label: methodLabel(tender.method), amountCents: tender.amountCents })),
    currency: bill.currency,
  };
}

function receiptFor(bill: Bill) {
  return duplicateReceipt(shiftSaleReceipt(receiptInput(bill)));
}

function kpisFromSql(kpis: LocalBillKpis, currency: string): BillKpis {
  return {
    count: kpis.count,
    salesCents: kpis.sales_cents,
    returns: kpis.returns,
    cancelled: kpis.cancelled,
    currency: kpis.currency || currency,
  };
}

async function registerBills(cashier: string, currency: string): Promise<Bill[]> {
  if (!inTauri()) return [];
  const current = await shiftHistory().catch(() => ({ sales: [] as ShiftSaleRow[], returns: [] as ShiftReturnRow[] }));
  const shifts = await recentShifts(8).catch(() => []);
  const older = await Promise.all(shifts.map((shift) => shiftHistory(shift.id).catch(() => null)));
  const local = [current, ...older.filter((history) => history !== null)].flatMap((history) =>
    history.sales.map((sale) => billFromShift(sale, cashier, currency, history.returns)),
  );
  return mergeBills([], local);
}
