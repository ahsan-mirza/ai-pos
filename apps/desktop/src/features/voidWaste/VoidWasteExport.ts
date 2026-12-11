import { downloadCsv } from "@ai-pos/ui";
import { voidWasteCsvRows } from "./VoidWasteDataTable";
import type { VoidWasteRecord } from "./voidWasteRecords";

export function exportVoidWasteCsv(records: readonly VoidWasteRecord[], currency: string): void {
  downloadCsv(
    "void-waste.csv",
    ["When", "Type", "Reference", "Item/Order", "Reason", "Qty", "Value", "By"],
    voidWasteCsvRows(records, currency),
  );
}
