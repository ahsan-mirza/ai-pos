import { Permission, formatMoney } from "@ai-pos/shared-types";
import { downloadCsv } from "@ai-pos/ui";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { PageFrame } from "../../components/shell/RegisterShell";
import { useShell } from "../../components/shell/ShellContext";
import { useCapabilities } from "../../lib/capabilities";
import { retailCall } from "../../lib/retailClient";
import {
  inTauri,
  localBillArchive,
  openDocumentPdf,
  recentShifts,
  rememberLocalBills,
  shiftHistory,
  type LocalBillKpis,
  type ShiftReturnRow,
  type ShiftSaleRow,
} from "../../lib/tauri";
import { useBusinessCurrency } from "../checkout/currency";
import { useRegisterConnection } from "../sync/registerConnection";
import { printReceipt } from "../printing/print";
import { BILLS_SYNCED_EVENT } from "../sync/autoReconnect";
import { BillDetail } from "./BillDetail";
import {
  EMPTY_FILTERS,
  badgeLabel,
  billFromServer,
  billFromShift,
  billKpis,
  billMatches,
  canReverse,
  mergeBills,
  methodLabel,
  monthStartIso,
  todayIso,
  type Bill,
  type BillFilters,
  type BillKpis,
  type ServerSale,
} from "./billHistory";
import { queuePendingCustomer } from "./pendingCustomer";
import {
  SaleBulkActionToolbar,
  SaleCancelDialog,
  SaleHistoryDataTable,
  SaleHistoryHeader,
  SaleHistoryMetricCards,
  SaleHistoryToolbar,
  SaleReturnModal,
  saleHistoryColumns,
  saleHistoryCsvRows,
  saleHistoryShowsChannel,
  saleHistorySubtitle,
  saleHistoryTableFilters,
  saleReceiptFor,
  saleReceiptInput,
  saleRowActions,
} from "./saleHistory";
import { duplicateReceipt } from "./splitReceipts";
import { shiftSaleReceipt } from "../printing/saleReceipt";

/** Sale History workspace — touch-first layout over the existing bill archive APIs. */
export function BillHistoryPage() {
  const { session, navigate } = useShell();
  const capabilities = useCapabilities();
  const showChannel = saleHistoryShowsChannel(capabilities);
  const online = !useRegisterConnection().offline;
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
  const selected = rows.find((bill) => bill.id === selectedId) ?? visible[0] ?? null;

  useEffect(() => {
    if (selected && selected.id !== selectedId) setSelectedId(selected.id);
  }, [selected, selectedId]);

  const patch = (next: Partial<BillFilters>) => setFilters((current) => ({ ...current, ...next }));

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

  const toggle = (id: string) => {
    setChecked((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const checkedBills = visible.filter((bill) => checked.has(bill.id));
  const columns = saleHistoryColumns({
    visible,
    checked,
    showChannel,
    currency,
    onToggle: toggle,
    onToggleAll: (selectAll) => setChecked(selectAll ? new Set(visible.map((bill) => bill.id)) : new Set()),
  });

  const reprint = async (bill: Bill) => {
    const printed = await printReceipt(saleReceiptFor(bill), { kickDrawer: false, manual: true });
    setNotice(printed.message ? `The bill is unchanged. Printer: ${printed.message}` : `Duplicate receipt sent for ${bill.invoice}. No new sale was created.`);
  };

  const printEachTender = async (bill: Bill) => {
    for (const tender of bill.tenders) {
      const slip = duplicateReceipt(
        shiftSaleReceipt({
          ...saleReceiptInput(bill),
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
    downloadCsv("bill-history.csv", ["Invoice", "Date", "Customer", "Total", "Payment", "Status", "Due"], saleHistoryCsvRows(bills));
  };

  const refresh = () => setReloadKey((value) => value + 1);

  const actionHandlers = {
    canReturn,
    canCustomer,
    onPrint: printPdf,
    onReprint: (bill: Bill) => void reprint(bill),
    onPrintEachTender: (bill: Bill) => void printEachTender(bill),
    onEmail: email,
    onShare: (bill: Bill) => void share(bill),
    onReturn: openReturn,
    onCancel: (bill: Bill) => {
      setCancelReason("");
      setCancelBill(bill);
    },
    onCustomer: (bill: Bill) => {
      if (!bill.customerId) return;
      queuePendingCustomer(bill.customerId);
      navigate("customers");
    },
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
        <SaleHistoryHeader
          subtitle={saleHistorySubtitle(capabilities.available ? capabilities.profile : null, capabilities.available)}
          onRefresh={refresh}
          onNewSale={() => navigate("checkout")}
        />
        <SaleHistoryMetricCards kpis={kpis} />
        {notice ? <p className="text-sm text-zinc-600 dark:text-zinc-300">{notice}</p> : null}
        <div className="grid min-h-0 min-w-0 flex-1 grid-cols-1 gap-3 xl:grid-cols-[minmax(0,1.55fr)_minmax(19rem,22rem)]">
          <section className="flex min-h-0 min-w-0 flex-col overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)] dark:border-zinc-800 dark:bg-zinc-900">
            <SaleHistoryDataTable
              bills={visible}
              columns={columns}
              loading={loading}
              error={error}
              filters={filters}
              selectedId={selected?.id ?? null}
              onSelect={(bill) => setSelectedId(bill.id)}
              onRetry={refresh}
              onSearch={(query) => patch({ query })}
              filtersConfig={saleHistoryTableFilters(filters, patch, capabilities)}
              toolbarActions={
                <SaleHistoryToolbar
                  from={filters.from}
                  to={filters.to}
                  canExport
                  onExport={() => exportBills(visible)}
                />
              }
              rowActions={(bill) => saleRowActions(bill, actionHandlers)}
              emptyState={{
                title: "No bills in this view",
                description: "Bills saved on this register show up here, including while this till is online.",
                action:
                  online && filters.query.trim() && visible.length === 0 ? (
                    <button
                      type="button"
                      className="inline-flex h-11 items-center rounded-full border border-line bg-white px-3 text-sm font-semibold disabled:opacity-40 dark:border-zinc-700 dark:bg-zinc-900"
                      disabled={searchingCloud}
                      onClick={() => void searchOlder()}
                    >
                      {searchingCloud ? "Searching…" : "Search older cloud archive"}
                    </button>
                  ) : (
                    <button
                      type="button"
                      className="inline-flex h-11 items-center gap-1.5 rounded-full bg-primary px-3 text-sm font-semibold text-white"
                      onClick={() => navigate("checkout")}
                    >
                      New Sale
                    </button>
                  ),
              }}
            />
            <SaleBulkActionToolbar
              bills={checkedBills}
              canReturn={canReturn}
              onPrint={(bills) => bills.forEach(printPdf)}
              onReprint={(bills) => void Promise.all(bills.slice(0, 10).map((bill) => reprint(bill)))}
              onEmail={(bills) => bills.slice(0, 5).forEach(email)}
              onExport={exportBills}
              onReturn={openReturn}
              onCancel={(bill) => {
                setCancelReason("");
                setCancelBill(bill);
              }}
            />
          </section>
          <BillDetail
            bill={selected}
            canReturn={canReturn}
            canCustomer={canCustomer}
            showChannel={showChannel}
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
        <SaleCancelDialog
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
      {returnInvoice !== null ? (
        <SaleReturnModal
          session={session}
          invoice={returnInvoice}
          onClose={() => {
            setReturnInvoice(null);
            refresh();
          }}
        />
      ) : null}
    </PageFrame>
  );
}

export { BillHistoryPage as SaleHistoryPage };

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
