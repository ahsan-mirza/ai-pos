import { PRICE_LIST_SCOPE_LABELS, type PriceListScope } from "@ai-pos/shared-types";
import { useEffect, useMemo, useState } from "react";
import { useBusinessCurrency } from "../../checkout/currency";
import {
  inventoryApi,
  inventoryError,
  type PriceListGroupRow,
  type PriceListItemRow,
  type PriceListRow,
  type StoreRow,
} from "../api";
import { Banner } from "../ui";
import type { DraftListItem } from "./PriceListItemEditor";
import { PriceListDetailsForm } from "./modal/PriceListDetailsForm";
import { PriceListItemsStep } from "./modal/PriceListItemsStep";
import { PriceListModalFooter } from "./modal/PriceListModalFooter";
import { PriceListModalShell } from "./modal/PriceListModalShell";
import { PriceListReview } from "./modal/PriceListReview";
import { PriceListScopeSelector } from "./modal/PriceListScopeSelector";
import { PriceListSummary } from "./modal/PriceListSummary";
import {
  PRICE_LIST_STEPS,
  profilePriceListGuidance,
  stepIndex,
  type PriceListModalStep,
} from "./modal/priceListProfile";

function toLocal(value: string | null): string {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value.slice(0, 16);
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
}

function fromLocal(value: string): string | null {
  return value ? new Date(value).toISOString() : null;
}

function linesToDraft(lines: PriceListItemRow[]): DraftListItem[] {
  return lines.map((line) => ({
    product_id: line.product_id,
    sku: line.sku,
    name: line.name,
    retail: line.retail_price_cents,
    mode: line.price_cents !== null ? "price" : "discount",
    value:
      line.price_cents !== null
        ? (line.price_cents / 100).toFixed(2)
        : line.discount_bps != null
          ? String(line.discount_bps / 100)
          : "",
    min_qty: String(line.min_qty || 1),
  }));
}

export function PriceListFormModal({
  initial,
  stores,
  groups,
  online,
  profile,
  storeId,
  onClose,
  onSaved,
}: {
  initial: PriceListRow | null;
  stores: readonly StoreRow[];
  groups: readonly PriceListGroupRow[];
  online: boolean;
  profile: string;
  storeId: string | null;
  onClose: () => void;
  onSaved: (list: PriceListRow, message: string) => void;
}) {
  const currency = useBusinessCurrency();
  const guidance = useMemo(() => profilePriceListGuidance(profile), [profile]);
  const defaultScope = (guidance?.preferredScopes[0] ?? "global") as PriceListScope;

  const [step, setStep] = useState<PriceListModalStep>("details");
  const [furthest, setFurthest] = useState<PriceListModalStep>("details");
  const [name, setName] = useState(initial?.name ?? "");
  const [scope, setScope] = useState<PriceListScope>((initial?.scope as PriceListScope) ?? defaultScope);
  const [target, setTarget] = useState(initial?.scope_id ?? "");
  const [from, setFrom] = useState(toLocal(initial?.valid_from ?? null));
  const [to, setTo] = useState(toLocal(initial?.valid_to ?? null));
  const [priority, setPriority] = useState(String(initial?.priority ?? 0));
  const [active, setActive] = useState(initial?.is_active ?? true);
  const [drafts, setDrafts] = useState<DraftListItem[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!initial || !online) return;
    let cancelled = false;
    void inventoryApi
      .priceList(initial.id)
      .then((detail) => {
        if (!cancelled) setDrafts(linesToDraft(detail.lines));
      })
      .catch(() => {
        if (!cancelled) setDrafts([]);
      });
    return () => {
      cancelled = true;
    };
  }, [initial, online]);

  const targetLabel = useMemo(() => {
    if (scope === "global") return "";
    if (scope === "store") return stores.find((row) => row.id === target)?.name ?? "";
    if (scope === "group") return groups.find((row) => row.id === target)?.name ?? "";
    return target ? "Selected customer" : "";
  }, [groups, scope, stores, target]);

  function go(next: PriceListModalStep) {
    setStep(next);
    if (stepIndex(next) > stepIndex(furthest)) setFurthest(next);
  }

  function validateDetails(): string | null {
    if (!name.trim()) return "Name the price list.";
    if (from && to && new Date(to) <= new Date(from)) return "The list must end after it starts.";
    return null;
  }

  function validateApplicability(): string | null {
    if (scope !== "global" && !target) return `Choose the ${PRICE_LIST_SCOPE_LABELS[scope].toLowerCase()}.`;
    return null;
  }

  function validateItems(): string | null {
    for (const row of drafts) {
      const value = Number(row.value);
      if (!row.value.trim() || !Number.isFinite(value) || value < 0) {
        return `${row.name}: enter a price or a discount.`;
      }
    }
    return null;
  }

  function onNext() {
    setError(null);
    if (step === "details") {
      const problem = validateDetails();
      if (problem) return setError(problem);
      return go("applicability");
    }
    if (step === "applicability") {
      const problem = validateApplicability();
      if (problem) return setError(problem);
      return go("items");
    }
    if (step === "items") {
      const problem = validateItems();
      if (problem) return setError(problem);
      return go("review");
    }
  }

  function onBack() {
    setError(null);
    const index = stepIndex(step);
    if (index > 0) setStep(PRICE_LIST_STEPS[index - 1]!.id);
  }

  async function save() {
    if (!online || busy) return;
    const detailsError = validateDetails();
    if (detailsError) {
      setError(detailsError);
      setStep("details");
      return;
    }
    const scopeError = validateApplicability();
    if (scopeError) {
      setError(scopeError);
      setStep("applicability");
      return;
    }
    const itemsError = validateItems();
    if (itemsError) {
      setError(itemsError);
      setStep("items");
      return;
    }

    setBusy(true);
    setError(null);
    const body = {
      name: name.trim(),
      scope,
      scope_id: scope === "global" ? null : target,
      valid_from: fromLocal(from),
      valid_to: fromLocal(to),
      priority: Number(priority) || 0,
      is_active: active,
    };
    try {
      let saved = initial
        ? await inventoryApi.updatePriceList(initial.id, body)
        : await inventoryApi.createPriceList(body);
      if (drafts.length > 0) {
        saved = await inventoryApi.putPriceListItems(
          saved.id,
          drafts.map((row) => {
            const value = Number(row.value);
            return {
              product_id: row.product_id,
              price_cents: row.mode === "price" ? Math.round(value * 100) : null,
              discount_bps: row.mode === "discount" ? Math.round(value * 100) : null,
              min_qty: Math.max(1, Number(row.min_qty) || 1),
              volume_breaks: [],
            };
          }),
        );
      }
      onSaved(saved, initial ? `${saved.name} updated.` : `${saved.name} created.`);
    } catch (caught) {
      setError(inventoryError(caught, "Could not save the price list."));
    } finally {
      setBusy(false);
    }
  }

  const nextLabel =
    step === "details"
      ? "Next: Applicability"
      : step === "applicability"
        ? "Next: Items & Pricing"
        : "Next: Review & Save";

  return (
    <PriceListModalShell
      title={initial ? `Edit ${initial.name}` : "New Price List"}
      description="Create a price list to set special prices for selected items or customer groups."
      step={step}
      furthest={furthest}
      onStep={(next) => {
        if (stepIndex(next) <= stepIndex(furthest)) {
          setError(null);
          setStep(next);
        }
      }}
      onClose={onClose}
      summary={
        <PriceListSummary
          guidance={guidance}
          name={name}
          scope={scope}
          targetLabel={targetLabel}
          priority={priority}
          from={from}
          to={to}
          active={active}
          itemCount={drafts.length}
        />
      }
      footer={
        <PriceListModalFooter
          canBack={stepIndex(step) > 0}
          canNext={step !== "review"}
          canSave={step === "review"}
          busy={busy}
          online={online}
          nextLabel={nextLabel}
          onCancel={onClose}
          onBack={onBack}
          onNext={onNext}
          onSave={() => void save()}
        />
      }
    >
      {error ? <div className="mb-4"><Banner tone="error">{error}</Banner></div> : null}
      {!online ? (
        <div className="mb-4">
          <Banner tone="info">Price list changes need a live connection.</Banner>
        </div>
      ) : null}
      {step === "details" ? (
        <PriceListDetailsForm
          name={name}
          priority={priority}
          active={active}
          from={from}
          to={to}
          guidance={guidance}
          onName={setName}
          onPriority={setPriority}
          onActive={setActive}
          onFrom={setFrom}
          onTo={setTo}
        />
      ) : null}
      {step === "applicability" ? (
        <PriceListScopeSelector
          scope={scope}
          target={target}
          stores={stores}
          groups={groups}
          online={online}
          locked={Boolean(initial)}
          guidance={guidance}
          onScope={setScope}
          onTarget={setTarget}
        />
      ) : null}
      {step === "items" ? (
        <PriceListItemsStep
          drafts={drafts}
          storeId={storeId}
          online={online}
          profile={profile}
          guidance={guidance}
          currency={currency}
          onChange={setDrafts}
        />
      ) : null}
      {step === "review" ? (
        <PriceListReview
          guidance={guidance}
          name={name.trim()}
          scope={scope}
          targetLabel={targetLabel}
          priority={priority}
          from={from}
          to={to}
          active={active}
          items={drafts}
        />
      ) : null}
    </PriceListModalShell>
  );
}
