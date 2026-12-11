import type { ModifierGroup, ModifierGroupInput } from "@ai-pos/shared-types";
import { useEffect, useState, type FormEvent } from "react";
import type { ProductRow } from "../api";
import { Banner } from "../ui";
import {
  AddonGroupDetails,
  AddonModalFooter,
  AddonModalShell,
  AddonOptionsEditor,
  AddonPriceSummary,
  AddonValidationSummary,
} from "./addonModal";
import { ModifierItemAssignment } from "./ModifierItemAssignment";
import {
  buildModifierInput,
  draftsFromGroup,
  validateModifierDraftFields,
  type ModifierFieldErrors,
  type OptionDraft,
} from "./modifierMetrics";

const DESCRIPTION =
  "Options the cashier picks when ringing up an item. Price changes are add-ons; portions stay on the menu item.";

export function ModifierFormModal({
  group,
  products,
  groups: _groups,
  currency,
  online,
  onClose,
  onSave,
}: {
  group: ModifierGroup | null;
  products: readonly ProductRow[];
  groups: readonly ModifierGroup[];
  currency: string;
  online: boolean;
  onClose: () => void;
  onSave: (body: ModifierGroupInput, linkedProductIds: Set<string>) => Promise<void>;
}) {
  const [name, setName] = useState(group?.name ?? "");
  const [minSelect, setMinSelect] = useState(String(group?.min_select ?? 0));
  const [maxSelect, setMaxSelect] = useState(String(group?.max_select ?? 1));
  const [isActive, setIsActive] = useState(group?.is_active !== false);
  const [options, setOptions] = useState<OptionDraft[]>(() => draftsFromGroup(group));
  const [linked, setLinked] = useState<Set<string>>(() => new Set(group?.product_ids ?? []));
  const [fieldErrors, setFieldErrors] = useState<ModifierFieldErrors>({});
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [dirty, setDirty] = useState(false);

  const title = group ? "Edit Add-ons" : "New Add-ons";

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key !== "Escape" || busy) return;
      if (dirty && !window.confirm("Discard unsaved changes?")) return;
      onClose();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [busy, dirty, onClose]);

  function markDirty<T>(setter: (value: T) => void) {
    return (value: T) => {
      setDirty(true);
      setter(value);
    };
  }

  function requestClose() {
    if (busy) return;
    if (dirty && !window.confirm("Discard unsaved changes?")) return;
    onClose();
  }

  function jump(fieldId: string) {
    document.getElementById(fieldId)?.scrollIntoView({ behavior: "smooth", block: "center" });
    document.getElementById(fieldId)?.focus();
  }

  async function save(event?: FormEvent) {
    event?.preventDefault();
    if (!online || busy) return;
    const nextErrors = validateModifierDraftFields({ name, minSelect, maxSelect, options });
    setFieldErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) {
      setError(null);
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const body = buildModifierInput({
        name,
        minSelect,
        maxSelect,
        isActive,
        position: group?.position,
        options,
      });
      await onSave(body, linked);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not save this modifier.");
      setBusy(false);
      return;
    }
    setBusy(false);
  }

  return (
    <AddonModalShell title={title} description={DESCRIPTION} onClose={requestClose} footer={
      <AddonModalFooter
        busy={busy}
        canSave={online}
        saveLabel={group ? "Save changes" : "Create add-ons"}
        onCancel={requestClose}
        onSave={() => void save()}
      />
    }>
      <form id="modifier-form" className="space-y-4" onSubmit={(event) => void save(event)}>
        {!online ? <Banner tone="info">Modifier changes need a live connection.</Banner> : null}
        {error ? <Banner tone="error">{error}</Banner> : null}
        <AddonValidationSummary errors={fieldErrors} onSelect={jump} />

        <AddonGroupDetails
          name={name}
          isActive={isActive}
          minSelect={minSelect}
          maxSelect={maxSelect}
          nameError={fieldErrors.name}
          minError={fieldErrors.minSelect}
          maxError={fieldErrors.maxSelect}
          onNameChange={markDirty(setName)}
          onActiveChange={markDirty(setIsActive)}
          onMinChange={markDirty(setMinSelect)}
          onMaxChange={markDirty(setMaxSelect)}
        />

        <AddonOptionsEditor
          options={options}
          currency={currency}
          nameErrors={fieldErrors.optionNames}
          priceErrors={fieldErrors.optionPrices}
          listError={fieldErrors.options ?? fieldErrors.defaults}
          onChange={markDirty(setOptions)}
        />

        <AddonPriceSummary
          name={name}
          minSelect={minSelect}
          maxSelect={maxSelect}
          options={options}
          currency={currency}
        />

        <ModifierItemAssignment products={products} linked={linked} onChange={markDirty(setLinked)} />
      </form>
    </AddonModalShell>
  );
}
