import type { Bill } from "./billHistory";
import { SaleDetailsPanel } from "./saleHistory/SaleDetailsPanel";

/** Selected-bill detail panel — touch-first Sale History details. */
export function BillDetail({
  bill,
  canReturn,
  canCustomer,
  showChannel = true,
  onPrint,
  onReprint,
  onEmail,
  onShare,
  onReturn,
  onCancel,
  onCustomer,
}: {
  bill: Bill | null;
  canReturn: boolean;
  canCustomer: boolean;
  showChannel?: boolean;
  onPrint: (bill: Bill) => void;
  onReprint: (bill: Bill) => void;
  onEmail: (bill: Bill) => void;
  onShare: (bill: Bill) => void;
  onReturn: (bill: Bill) => void;
  onCancel: (bill: Bill) => void;
  onCustomer: (bill: Bill) => void;
}) {
  return (
    <SaleDetailsPanel
      bill={bill}
      canReturn={canReturn}
      canCustomer={canCustomer}
      showChannel={showChannel}
      onPrint={onPrint}
      onReprint={onReprint}
      onEmail={onEmail}
      onShare={onShare}
      onReturn={onReturn}
      onCancel={onCancel}
      onCustomer={onCustomer}
    />
  );
}
