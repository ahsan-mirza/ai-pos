import { AxizTabs } from "@ai-pos/ui";
import type { Bill } from "../billHistory";
import { SaleActivityTimeline } from "./SaleActivityTimeline";
import { SaleItemsTable } from "./SaleItemsTable";
import { SalePaymentDetails } from "./SalePaymentDetails";
import { SaleTotalsPanel } from "./SaleTotalsPanel";

/**
 * Bill Details matches the design mock (items + totals + payment in one scroll).
 * Payments and Activity remain available for authorized drill-down.
 */
export function SaleDetailsTabs({
  bill,
  tab,
  onTabChange,
}: {
  bill: Bill;
  tab: string;
  onTabChange: (tab: string) => void;
}) {
  return (
    <AxizTabs
      ariaLabel="Invoice details"
      activeTab={tab}
      onChange={onTabChange}
      tabs={[
        { id: "items", label: "Bill Details" },
        { id: "payment", label: "Payments" },
        { id: "activity", label: "Activity" },
      ]}
    >
      <div className="px-4 py-3 text-sm">
        {tab === "items" ? <SaleItemsTable bill={bill} showSummary /> : null}
        {tab === "payment" ? (
          <div className="space-y-4">
            <SalePaymentDetails bill={bill} />
            <SaleTotalsPanel bill={bill} />
          </div>
        ) : null}
        {tab === "activity" ? <SaleActivityTimeline bill={bill} /> : null}
      </div>
    </AxizTabs>
  );
}
