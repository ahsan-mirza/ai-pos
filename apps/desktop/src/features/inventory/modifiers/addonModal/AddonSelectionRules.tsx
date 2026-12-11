import { Field, control } from "../../ui";
import {
  MODIFIER_MAX_SELECT_MAX,
  MODIFIER_MIN_SELECT_MAX,
  selectionSummary,
} from "../modifierMetrics";

export function AddonSelectionRules({
  minSelect,
  maxSelect,
  minError,
  maxError,
  onMinChange,
  onMaxChange,
}: {
  minSelect: string;
  maxSelect: string;
  minError?: string;
  maxError?: string;
  onMinChange: (value: string) => void;
  onMaxChange: (value: string) => void;
}) {
  const min = Number(minSelect) || 0;
  const max = Math.max(1, Number(maxSelect) || 1);
  const summary = selectionSummary({ min_select: min, max_select: max });
  const maxHint = max === 1 ? "One choice" : `Optional · up to ${max}`;

  return (
    <div className="space-y-2" data-addon-modal="selection-rules">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Field label="Must pick at least" hint="0 = optional" error={minError} required>
          <input
            id="addon-field-min"
            className={control}
            type="number"
            min={0}
            max={MODIFIER_MIN_SELECT_MAX}
            inputMode="numeric"
            value={minSelect}
            aria-invalid={Boolean(minError)}
            onChange={(event) => onMinChange(event.target.value)}
          />
        </Field>
        <Field label="Can pick up to" hint={maxHint} error={maxError} required>
          <input
            id="addon-field-max"
            className={control}
            type="number"
            min={1}
            max={MODIFIER_MAX_SELECT_MAX}
            inputMode="numeric"
            value={maxSelect}
            aria-invalid={Boolean(maxError)}
            onChange={(event) => onMaxChange(event.target.value)}
          />
        </Field>
      </div>
      <p className="text-xs text-zinc-500">{summary}</p>
    </div>
  );
}
