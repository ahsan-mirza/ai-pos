import { Download } from "lucide-react";
import { QuietButton } from "../ui";
import type { MovementRow } from "../api";
import { quantityLabel, reasonLabel, shortReference } from "./adjustmentMetrics";

/** Local CSV of the loaded ledger rows — there is no server Excel export for manual adjustments. */
export function AdjustmentExport({ rows }: { rows: readonly MovementRow[] }) {
  function download() {
    const header = ["reference", "created_at", "sku", "product_name", "quantity", "reason", "user_name", "note", "movement_id"];
    const lines = rows.map((row) =>
      [
        shortReference(row.reference_id),
        row.created_at,
        row.sku,
        row.product_name,
        quantityLabel(row.quantity),
        reasonLabel(row.reason_code),
        row.user_name ?? "",
        row.note,
        row.id,
      ]
        .map((cell) => `"${String(cell).replace(/"/g, '""')}"`)
        .join(","),
    );
    const blob = new Blob([[header.join(","), ...lines].join("\n")], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "AxizPOS_Stock_Adjustments.csv";
    anchor.click();
    URL.revokeObjectURL(url);
  }

  return (
    <QuietButton onClick={download} disabled={rows.length === 0}>
      <span className="inline-flex items-center gap-2">
        <Download size={16} aria-hidden="true" />
        Export CSV
      </span>
    </QuietButton>
  );
}
