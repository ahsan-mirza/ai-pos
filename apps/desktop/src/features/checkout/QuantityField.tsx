import { QuantityStepper } from "./productSelection/QuantityStepper";

export { claimSubmit, parseSellQuantity, releaseSubmit, sellLineTotalCents } from "./sellQuantity";

/** Shared sell-quantity control. Touch layout lives in QuantityStepper. */
export function QuantityField({
  id,
  value,
  onChange,
  autoFocus = false,
}: {
  id: string;
  value: string;
  onChange: (value: string) => void;
  autoFocus?: boolean;
}) {
  return <QuantityStepper id={id} value={value} onChange={onChange} autoFocus={autoFocus} />;
}
