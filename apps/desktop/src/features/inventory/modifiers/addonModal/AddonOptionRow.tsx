import { GripVertical } from "lucide-react";
import { useRef } from "react";
import { control } from "../../ui";
import { MODIFIER_NAME_MAX, type OptionDraft } from "../modifierMetrics";
import { AddonDefaultSwitch } from "./AddonDefaultSwitch";
import { AddonOptionActions } from "./AddonOptionActions";
import { AddonPriceInput } from "./AddonPriceInput";

export function AddonOptionRow({
  option,
  index,
  total,
  currency,
  nameError,
  priceError,
  onChange,
  onMove,
  onRemove,
}: {
  option: OptionDraft;
  index: number;
  total: number;
  currency: string;
  nameError?: string;
  priceError?: string;
  onChange: (patch: Partial<OptionDraft>) => void;
  onMove: (from: number, to: number) => void;
  onRemove: () => void;
}) {
  const nameRef = useRef<HTMLInputElement>(null);

  return (
    <div
      className="grid grid-cols-1 gap-3 rounded-xl border border-zinc-200 bg-white px-3 py-3 sm:grid-cols-[auto_minmax(0,1.4fr)_minmax(0,1fr)_auto_auto] sm:items-start dark:border-zinc-700 dark:bg-zinc-950"
      data-addon-modal="option-row"
    >
      <div className="hidden flex-col sm:flex" aria-hidden="true">
        <div className="mb-1 h-4" />
        <div className="flex h-11 items-center text-zinc-400">
          <GripVertical className="h-4 w-4" />
        </div>
      </div>
      <div className="min-w-0">
        <label
          className="mb-1 flex h-4 items-center text-xs font-medium leading-none text-zinc-500"
          htmlFor={`addon-option-name-${index}`}
        >
          Option name
        </label>
        <input
          ref={nameRef}
          id={`addon-option-name-${index}`}
          className={control}
          value={option.name}
          maxLength={MODIFIER_NAME_MAX}
          placeholder="e.g. Extra cheese"
          aria-invalid={Boolean(nameError)}
          onChange={(event) => onChange({ name: event.target.value })}
        />
        {nameError ? <p className="mt-1 text-xs font-medium text-red-700 dark:text-red-300">{nameError}</p> : null}
      </div>
      <AddonPriceInput
        id={`addon-option-price-${index}`}
        value={option.price}
        currency={currency}
        error={priceError}
        onChange={(price) => onChange({ price })}
      />
      <AddonDefaultSwitch checked={option.is_default} onChange={(is_default) => onChange({ is_default })} />
      <div className="flex flex-col">
        <div className="mb-1 h-4" />
        <div className="flex h-11 items-center">
          <AddonOptionActions
            index={index}
            total={total}
            canRemove={total > 1}
            onMoveUp={() => onMove(index, index - 1)}
            onMoveDown={() => onMove(index, index + 1)}
            onFocusName={() => nameRef.current?.focus()}
            onRemove={onRemove}
          />
        </div>
      </div>
    </div>
  );
}
