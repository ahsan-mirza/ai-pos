import type { TableFilter } from "../../components/DataTable";
import { monthStartIso, todayIso } from "../restaurant/billHistory";

export interface VoidWasteFilters {
  query: string;
  from: string;
  to: string;
  reason: string;
}

export const EMPTY_VOID_WASTE_FILTERS: VoidWasteFilters = {
  query: "",
  from: "",
  to: "",
  reason: "",
};

export function voidWasteTableFilters(
  filters: VoidWasteFilters,
  onPatch: (next: Partial<VoidWasteFilters>) => void,
): TableFilter[] {
  return [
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
      id: "reason",
      label: "Reason contains",
      kind: "text",
      value: filters.reason,
      onChange: (reason) => onPatch({ reason }),
    },
  ];
}
