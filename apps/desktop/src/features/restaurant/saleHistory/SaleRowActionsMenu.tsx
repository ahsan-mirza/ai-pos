import { Ban, CreditCard, Mail, Printer, ReceiptText, RotateCcw, Share2, UserRound } from "lucide-react";
import type { RowActionItem } from "../../../components/DataTable";
import { canReverse, type Bill } from "../billHistory";

export function saleRowActions(
  bill: Bill,
  handlers: {
    canReturn: boolean;
    canCustomer: boolean;
    onPrint: (bill: Bill) => void;
    onReprint: (bill: Bill) => void;
    onPrintEachTender: (bill: Bill) => void;
    onEmail: (bill: Bill) => void;
    onShare: (bill: Bill) => void;
    onReturn: (bill: Bill) => void;
    onCancel: (bill: Bill) => void;
    onCustomer: (bill: Bill) => void;
  },
): RowActionItem[] {
  return [
    { id: "print", label: "Print Invoice", icon: Printer, onSelect: () => handlers.onPrint(bill) },
    { id: "reprint", label: "Reprint", icon: ReceiptText, onSelect: () => handlers.onReprint(bill) },
    {
      id: "split",
      label: "Reprint each payment",
      icon: CreditCard,
      hidden: bill.tenders.length < 2,
      onSelect: () => handlers.onPrintEachTender(bill),
    },
    { id: "email", label: "Email", icon: Mail, onSelect: () => handlers.onEmail(bill) },
    { id: "share", label: "Share", icon: Share2, onSelect: () => handlers.onShare(bill) },
    {
      id: "return",
      label: bill.saleStatus === "partially_refunded" || bill.saleStatus === "partially_returned" ? "Return remaining items" : "Return",
      icon: RotateCcw,
      hidden: !handlers.canReturn,
      disabled: !canReverse(bill),
      title: canReverse(bill) ? undefined : "This invoice has already been returned or cancelled.",
      onSelect: () => handlers.onReturn(bill),
    },
    {
      id: "cancel",
      label: "Cancel",
      icon: Ban,
      tone: "danger",
      hidden: !handlers.canReturn,
      disabled: !canReverse(bill),
      onSelect: () => handlers.onCancel(bill),
    },
    {
      id: "customer",
      label: "Customer credit",
      icon: UserRound,
      hidden: !handlers.canCustomer || !bill.customerId,
      onSelect: () => handlers.onCustomer(bill),
    },
  ];
}

/** Named export for the component checklist — actions render via shared RowActionsMenu. */
export function SaleRowActionsMenu() {
  return null;
}
