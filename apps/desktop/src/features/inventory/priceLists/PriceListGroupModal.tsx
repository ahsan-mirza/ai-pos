import { useState } from "react";
import { inventoryApi, inventoryError, type PriceListGroupRow } from "../api";
import { Banner, Field, FormModal, PrimaryButton, QuietButton, control } from "../ui";

export function PriceListGroupModal({
  initial,
  online,
  onClose,
  onSaved,
}: {
  initial: PriceListGroupRow | null;
  online: boolean;
  onClose: () => void;
  onSaved: (group: PriceListGroupRow, message: string) => void;
}) {
  const [name, setName] = useState(initial?.name ?? "");
  const [discount, setDiscount] = useState(
    initial?.default_discount_bps ? String(initial.default_discount_bps / 100) : "",
  );
  const [active, setActive] = useState(initial?.is_active ?? true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save() {
    if (!online || busy) return;
    if (!name.trim()) {
      setError("Name the customer group.");
      return;
    }
    setBusy(true);
    setError(null);
    const body = {
      name: name.trim(),
      default_tier: null,
      default_discount_bps: Math.round((Number(discount) || 0) * 100),
      payment_terms: null,
      is_active: active,
    };
    try {
      const saved = initial
        ? await inventoryApi.updatePriceListGroup(initial.id, body)
        : await inventoryApi.createPriceListGroup(body);
      onSaved(saved, `Group ${saved.name} saved.`);
    } catch (caught) {
      setError(inventoryError(caught, "Could not save the group."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <FormModal
      title={initial ? `Edit group ${initial.name}` : "New customer group"}
      subtitle="Groups can own shared price lists. Membership is managed with customers in Business Pro."
      onClose={onClose}
      footer={
        <div className="flex justify-end gap-2">
          <QuietButton onClick={onClose}>Cancel</QuietButton>
          <PrimaryButton disabled={!online || busy} onClick={() => void save()}>
            {busy ? "Saving…" : "Save"}
          </PrimaryButton>
        </div>
      }
    >
      <div className="mx-auto grid max-w-lg gap-4">
        <Field label="Name" required>
          <input className={control} value={name} maxLength={80} autoFocus onChange={(event) => setName(event.target.value)} />
        </Field>
        <Field label="Blanket discount %" hint="Optional. Applied off the tier price for the group.">
          <input
            className={control}
            inputMode="decimal"
            value={discount}
            onChange={(event) => setDiscount(event.target.value.replace(/[^\d.]/g, ""))}
          />
        </Field>
        <label className="flex min-h-11 items-center gap-3 text-sm font-medium">
          <input type="checkbox" className="h-5 w-5" checked={active} onChange={(event) => setActive(event.target.checked)} />
          Active
        </label>
        {error ? <Banner tone="error">{error}</Banner> : null}
      </div>
    </FormModal>
  );
}
