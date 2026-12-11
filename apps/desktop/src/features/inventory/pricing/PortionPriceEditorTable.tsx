import { Plus } from "lucide-react";
import type { PriceDraft } from "@ai-pos/shared-types";
import { PosButton } from "../../../components/shell/posControls";
import { PORTION_PRICE_ROW_GRID, PortionPriceRow } from "./PortionPriceRow";
import type { PortionPreviewLine } from "./portionPriceHelpers";

export function PortionPriceEditorTable({
  drafts,
  lines,
  currency,
  fieldErrors,
  disabled,
  onChange,
  onMove,
  onRemove,
  onAdd,
}: {
  drafts: readonly PriceDraft[];
  lines: readonly PortionPreviewLine[];
  currency: string;
  fieldErrors: Record<string, string>;
  disabled?: boolean;
  onChange: (index: number, part: Partial<PriceDraft>) => void;
  onMove: (index: number, direction: -1 | 1) => void;
  onRemove: (index: number) => void;
  onAdd: () => void;
}) {
  return (
    <section className="min-w-0 rounded-2xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-950">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-base font-semibold text-zinc-900 dark:text-zinc-50">Portion prices</h3>
        <PosButton variant="outline" size="md" disabled={disabled} onClick={onAdd} className="!text-primary !ring-primary/40 hover:!bg-primary/5">
          <Plus size={16} aria-hidden="true" />
          Add portion
        </PosButton>
      </div>

      <div
        className={`hidden border-b border-zinc-200 pb-2 text-xs font-semibold uppercase tracking-wide text-zinc-500 dark:border-zinc-800 lg:grid lg:gap-3 ${PORTION_PRICE_ROW_GRID}`}
      >
        <span className="ps-6">
          Portion name <span className="text-primary-600">*</span>
        </span>
        <span>
          Price <span className="text-primary-600">*</span>
        </span>
        <span>Change</span>
        <span>Active</span>
        <span className="sr-only">Actions</span>
      </div>

      <div>
        {drafts.map((draft, index) => {
          const line = lines[index];
          return (
            <PortionPriceRow
              key={draft.id ?? `draft-${index}`}
              draft={draft}
              index={index}
              currency={currency}
              changeKind={line?.kind ?? "unchanged"}
              nameError={fieldErrors[`${index}.name`]}
              priceError={fieldErrors[`${index}.price`]}
              canMoveUp={index > 0}
              canMoveDown={index < drafts.length - 1}
              canRemove={drafts.length > 2}
              disabled={disabled}
              onChange={(part) => onChange(index, part)}
              onMove={(direction) => onMove(index, direction)}
              onRemove={() => onRemove(index)}
            />
          );
        })}
      </div>
    </section>
  );
}
