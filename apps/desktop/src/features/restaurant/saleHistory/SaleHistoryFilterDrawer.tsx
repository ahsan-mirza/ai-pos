import type { TableFilter } from "../../../components/DataTable";
import type { RegisterCapabilities } from "../../../lib/capabilities";
import { EMPTY_FILTERS, monthStartIso, todayIso, type BillFilters } from "../billHistory";
import { saleHistoryChannelOptions, saleHistoryShowsChannel } from "./saleHistoryProfile";

/** Builds shared FilterDrawer specs — rendered by DataTable toolbar, not a second drawer shell. */
export function saleHistoryTableFilters(
  filters: BillFilters,
  onPatch: (next: Partial<BillFilters>) => void,
  capabilities: RegisterCapabilities,
): TableFilter[] {
  const rows: TableFilter[] = [
    {
      id: "from",
      label: "From",
      kind: "date",
      value: filters.from,
      clearedValue: monthStartIso(),
      max: (draft) => draft.to || undefined,
      onChange: (from) => onPatch({ from }),
    },
    {
      id: "to",
      label: "To",
      kind: "date",
      value: filters.to,
      clearedValue: todayIso(),
      min: (draft) => draft.from || undefined,
      onChange: (to) => onPatch({ to }),
    },
    {
      id: "status",
      label: "Status",
      value: filters.status,
      onChange: (status) => onPatch({ status }),
      options: [
        { value: "", label: "All status" },
        { value: "paid", label: "Completed" },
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
      onChange: (payment) => onPatch({ payment }),
      options: [
        { value: "", label: "All payment" },
        { value: "cash", label: "Cash" },
        { value: "card", label: "Card" },
        { value: "transfer", label: "Bank transfer" },
        { value: "on_account", label: "On account" },
        { value: "qr", label: "QR payment" },
      ],
    },
  ];

  if (saleHistoryShowsChannel(capabilities)) {
    rows.push({
      id: "channel",
      label: "Channel",
      value: filters.channel,
      onChange: (channel) => onPatch({ channel }),
      options: saleHistoryChannelOptions(capabilities),
    });
  }

  rows.push(
    {
      id: "due",
      label: "Outstanding balance only",
      kind: "toggle",
      value: filters.dueOnly ? "true" : "false",
      clearedValue: "false",
      onChange: (value) => onPatch({ dueOnly: value === "true" }),
    },
    {
      id: "sync",
      label: "Sync",
      kind: "select",
      value: filters.sync,
      onChange: (value) => onPatch({ sync: value }),
      options: [
        { value: "", label: "All bills" },
        { value: "pending", label: "On this register, not synced" },
        { value: "synced", label: "Synced" },
      ],
    },
  );

  return rows;
}

/** Checklist export — filters open through the shared DataTable FilterDrawer. */
export function SaleHistoryFilterDrawer({ filters = EMPTY_FILTERS }: { filters?: BillFilters }) {
  void filters;
  return null;
}
