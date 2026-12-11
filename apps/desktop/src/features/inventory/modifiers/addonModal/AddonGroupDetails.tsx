import { Field, control } from "../../ui";
import { MODIFIER_NAME_MAX } from "../modifierMetrics";
import { AddonSelectionRules } from "./AddonSelectionRules";
import { AddonStatusSwitch } from "./AddonStatusSwitch";

export function AddonGroupDetails({
  name,
  isActive,
  minSelect,
  maxSelect,
  nameError,
  minError,
  maxError,
  onNameChange,
  onActiveChange,
  onMinChange,
  onMaxChange,
}: {
  name: string;
  isActive: boolean;
  minSelect: string;
  maxSelect: string;
  nameError?: string;
  minError?: string;
  maxError?: string;
  onNameChange: (value: string) => void;
  onActiveChange: (value: boolean) => void;
  onMinChange: (value: string) => void;
  onMaxChange: (value: string) => void;
}) {
  return (
    <section
      className="space-y-4 rounded-2xl border border-zinc-200 bg-zinc-50/80 p-4 dark:border-zinc-700 dark:bg-zinc-900/50"
      data-addon-modal="group-details"
    >
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:items-end">
        <Field label="Group name" required error={nameError}>
          <input
            id="addon-field-name"
            className={control}
            value={name}
            maxLength={MODIFIER_NAME_MAX}
            autoFocus
            placeholder="e.g. Add-ons"
            aria-invalid={Boolean(nameError)}
            onChange={(event) => onNameChange(event.target.value)}
          />
        </Field>
        <AddonStatusSwitch checked={isActive} onChange={onActiveChange} />
      </div>
      <AddonSelectionRules
        minSelect={minSelect}
        maxSelect={maxSelect}
        minError={minError}
        maxError={maxError}
        onMinChange={onMinChange}
        onMaxChange={onMaxChange}
      />
    </section>
  );
}
