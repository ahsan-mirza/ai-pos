import type { RowActionItem } from "../../components/DataTable";
import type { VoidWasteRecord } from "./voidWasteRecords";

export function voidWasteRowActions(
  record: VoidWasteRecord,
  handlers: {
    onView: (record: VoidWasteRecord) => void;
    onPrint?: (record: VoidWasteRecord) => void;
  },
): RowActionItem[] {
  const actions: RowActionItem[] = [
    { id: "view", label: "View details", onSelect: () => handlers.onView(record) },
  ];
  if (handlers.onPrint && record.kind === "void") {
    actions.push({ id: "print", label: "Print summary", onSelect: () => handlers.onPrint?.(record) });
  }
  return actions;
}
