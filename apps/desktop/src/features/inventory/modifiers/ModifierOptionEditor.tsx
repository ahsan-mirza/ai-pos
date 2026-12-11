import { AddonOptionsEditor } from "./addonModal/AddonOptionsEditor";
import type { OptionDraft } from "./modifierMetrics";

/** @deprecated Prefer AddonOptionsEditor — kept for existing imports. */
export function ModifierOptionEditor({
  options,
  onChange,
  currency = "AED",
}: {
  options: OptionDraft[];
  onChange: (next: OptionDraft[]) => void;
  currency?: string;
}) {
  return <AddonOptionsEditor options={options} currency={currency} onChange={onChange} />;
}
