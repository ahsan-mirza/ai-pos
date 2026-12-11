import { AddonSelectionRules } from "./addonModal/AddonSelectionRules";

/** @deprecated Prefer AddonSelectionRules — kept for existing imports. */
export function ModifierSelectionRules({
  minSelect,
  maxSelect,
  onMinChange,
  onMaxChange,
}: {
  minSelect: string;
  maxSelect: string;
  onMinChange: (value: string) => void;
  onMaxChange: (value: string) => void;
}) {
  return (
    <AddonSelectionRules
      minSelect={minSelect}
      maxSelect={maxSelect}
      onMinChange={onMinChange}
      onMaxChange={onMaxChange}
    />
  );
}
