import {
  ADD_ONLY_REASONS,
  ADJUSTMENT_NOTE_MIN_LENGTH,
  AdjustmentReason,
  REMOVE_ONLY_REASONS,
  type AdjustmentReason as Reason,
  type StockRow,
} from "@ai-pos/shared-types";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useConfirm } from "../../../components/ConfirmDialog";
import { inventoryApi, inventoryError, type ProductRow } from "../api";
import { cents } from "../resource";
import { Banner, Field, control } from "../ui";
import {
  IngredientSummaryCard,
  StockAdjustmentFooter,
  StockAdjustmentModalShell,
  StockDirectionSelector,
  StockImpactPreview,
  StockNoteField,
  StockQuantityControl,
  StockReasonSelect,
  StockValidationMessage,
  parseQuantity,
  projectedStock,
  removableUnits,
  stockUnit,
} from "./adjustment";

type Direction = "add" | "remove";

export function StockAdjustmentModal({
  row,
  pharmacy,
  online,
  storeId,
  ingredientLabel = "Ingredient",
  onClose,
  onSaved,
  onError,
}: {
  row: StockRow | null;
  pharmacy: boolean;
  online: boolean;
  storeId: string | null;
  ingredientLabel?: string;
  onClose: () => void;
  onSaved: () => void;
  onError: (message: string) => void;
}) {
  const confirm = useConfirm();
  void online;
  const adjustmentId = useRef(crypto.randomUUID());
  const [picked, setPicked] = useState<StockRow | null>(row);
  const [products, setProducts] = useState<ProductRow[]>([]);
  const [productId, setProductId] = useState(row?.product_id ?? "");
  const [mode, setMode] = useState<Direction>("remove");
  const [quantity, setQuantity] = useState("1");
  const [reason, setReason] = useState<Reason | "">(AdjustmentReason.PhysicalCountAudit);
  const [note, setNote] = useState("");
  const [cost, setCost] = useState("");
  const [busy, setBusy] = useState(false);
  const [showErrors, setShowErrors] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);

  useEffect(() => {
    setPicked(row);
    setProductId(row?.product_id ?? "");
  }, [row]);

  useEffect(() => {
    if (row) return;
    void inventoryApi
      .stock({ store_id: storeId, view: "stock" })
      .then((summary) =>
        setProducts(
          summary.rows.map((item) => ({
            id: item.product_id,
            sku: item.sku,
            name: item.name,
            barcode: null,
            price_cents: 0,
            currency: "",
            is_active: true,
            category: item.category,
            brand: item.brand,
            stock_quantity: item.quantity_on_hand,
            thumb_url: item.thumb_url,
          })),
        ),
      )
      .catch(() => setProducts([]));
  }, [row, storeId]);

  const target = picked;
  const blocked = Boolean(pharmacy && target?.lot_controlled);
  const targetStoreId = target?.store_id ?? storeId;
  const unit = stockUnit(target);
  const qty = parseQuantity(quantity);
  const onHand = target?.quantity_on_hand ?? 0;
  const { change, after } =
    qty == null || qty === 0 ? { change: 0, after: onHand } : projectedStock(onHand, mode, qty);
  const removable = target ? removableUnits(target) : 0;

  const reasons = useMemo(() => {
    return (Object.values(AdjustmentReason) as Reason[]).filter((value) => {
      if (mode === "add") return !REMOVE_ONLY_REASONS.includes(value);
      return !ADD_ONLY_REASONS.includes(value);
    });
  }, [mode]);

  useEffect(() => {
    if (reason && !reasons.includes(reason)) setReason("");
  }, [reason, reasons]);

  const fieldErrors = useMemo(() => {
    const errors: Partial<Record<"product" | "quantity" | "reason" | "note" | "cost", string>> = {};
    if (!target) errors.product = "Select an ingredient.";
    if (qty == null || qty <= 0) errors.quantity = "Enter a quantity greater than zero.";
    else if (mode === "remove" && target && qty > removable) {
      errors.quantity = `Only ${removable} ${unit} can be removed; ${target.quantity_reserved} are reserved.`;
    }
    if (!reason) errors.reason = "Choose an adjustment reason.";
    if (note.trim().length < ADJUSTMENT_NOTE_MIN_LENGTH) {
      errors.note = `Explain the adjustment in at least ${ADJUSTMENT_NOTE_MIN_LENGTH} characters.`;
    }
    if (mode === "add" && cents(cost) <= 0) errors.cost = "Enter the unit acquisition cost.";
    return errors;
  }, [cost, mode, note, qty, reason, removable, target, unit]);

  const formProblem = fieldErrors.product || fieldErrors.quantity || fieldErrors.reason || fieldErrors.note || fieldErrors.cost || null;
  const dirty =
    quantity !== "1" ||
    mode !== "remove" ||
    note.trim() !== "" ||
    cost.trim() !== "" ||
    reason !== AdjustmentReason.PhysicalCountAudit ||
    (!row && Boolean(productId));

  const requestClose = useCallback(async () => {
    if (busy) return;
    if (dirty) {
      const ok = await confirm({
        title: "Discard adjustment?",
        message: "You have unsaved changes. Close without saving?",
        confirmLabel: "Discard",
        tone: "danger",
      });
      if (!ok) return;
    }
    onClose();
  }, [busy, confirm, dirty, onClose]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") void requestClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [requestClose]);

  async function save() {
    setShowErrors(true);
    setApiError(null);
    if (formProblem || blocked || !target || !targetStoreId || !reason || qty == null) {
      if (formProblem) onError(formProblem);
      return;
    }
    const accepted = await confirm({
      title: "Adjust stock",
      message: `${mode === "add" ? "Add" : "Remove"} ${qty} ${unit} of ${target.name}. This writes a ledger movement.`,
      tone: "danger",
      confirmLabel: "Save adjustment",
    });
    if (!accepted) return;
    setBusy(true);
    try {
      await inventoryApi.adjust({
        adjustment_id: adjustmentId.current,
        product_id: target.product_id,
        store_id: targetStoreId,
        mode,
        quantity: qty,
        reason_code: reason,
        note: note.trim().replace(/\s+/g, " "),
        unit_cost_cents: mode === "add" ? cents(cost) : undefined,
      });
      onSaved();
    } catch (caught) {
      const message = inventoryError(caught, "The adjustment was refused.");
      setApiError(message);
      onError(message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <StockAdjustmentModalShell
      onClose={() => void requestClose()}
      footer={
        <StockAdjustmentFooter
          busy={busy}
          canSave={!blocked && !formProblem}
          onCancel={() => void requestClose()}
          onSave={() => void save()}
        />
      }
    >
      <div className="space-y-4">
        {blocked ? (
          <Banner tone="info">
            This medicine is lot controlled. Receive it or record waste on the lot. A generic adjustment is not available
            here.
          </Banner>
        ) : null}
        <StockValidationMessage message={apiError} />

        {!row ? (
          <Field label="Ingredient" required error={showErrors ? fieldErrors.product : undefined}>
            <select
              className={control}
              value={productId}
              onChange={(event) => {
                const id = event.target.value;
                setProductId(id);
                const product = products.find((item) => item.id === id);
                if (!product) {
                  setPicked(null);
                  return;
                }
                setPicked({
                  product_id: product.id,
                  sku: product.sku,
                  name: product.name,
                  brand: product.brand ?? null,
                  model_number: null,
                  is_serialized: false,
                  category: product.category ?? "",
                  category_id: product.category_id ?? null,
                  sub_category: null,
                  sub_category_id: null,
                  store_id: storeId,
                  store_code: null,
                  store_name: null,
                  store_count: 1,
                  quantity_on_hand: product.stock_quantity ?? 0,
                  quantity_reserved: 0,
                  quantity_available: product.stock_quantity ?? 0,
                  min_reorder_level: 0,
                  max_stock_level: null,
                  aisle_shelf_location: null,
                  status: "ok",
                  thumb_url: product.thumb_url,
                  sold_by_weight: undefined,
                });
              }}
            >
              <option value="">Select ingredient</option>
              {products.map((product) => (
                <option key={product.id} value={product.id}>
                  {product.sku} · {product.name}
                </option>
              ))}
            </select>
          </Field>
        ) : null}

        {target ? <IngredientSummaryCard row={target} label={ingredientLabel} /> : null}

        {!blocked ? (
          <>
            <div className="grid gap-4 sm:grid-cols-2">
              <StockDirectionSelector
                value={mode}
                onChange={(next) => {
                  setMode(next);
                  setApiError(null);
                }}
              />
              <StockQuantityControl
                value={quantity}
                unit={unit}
                units={[unit]}
                step={1}
                onChange={(next) => {
                  setQuantity(next);
                  setApiError(null);
                }}
                error={showErrors ? fieldErrors.quantity : undefined}
              />
            </div>

            <StockReasonSelect
              value={reason}
              options={reasons}
              onChange={(next) => {
                setReason(next);
                setApiError(null);
              }}
              error={showErrors ? fieldErrors.reason : undefined}
            />

            {mode === "add" ? (
              <Field label="Unit cost" required error={showErrors ? fieldErrors.cost : undefined}>
                <input
                  className={control}
                  inputMode="decimal"
                  value={cost}
                  placeholder="0.00"
                  onChange={(event) => setCost(event.target.value)}
                />
              </Field>
            ) : null}

            <StockNoteField
              value={note}
              onChange={(next) => {
                setNote(next);
                setApiError(null);
              }}
              error={showErrors ? fieldErrors.note : undefined}
            />

            {qty != null && qty > 0 ? (
              <StockImpactPreview current={onHand} change={change} after={after} unit={unit} />
            ) : null}
          </>
        ) : null}
      </div>
    </StockAdjustmentModalShell>
  );
}
