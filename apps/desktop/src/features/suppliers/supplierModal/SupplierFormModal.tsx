import type { Supplier, SupplierBalance } from "@ai-pos/shared-types";
import { focusFirstInvalid, type FieldErrors } from "@ai-pos/ui";
import { useEffect, useRef, useState } from "react";
import { RetailRequestError, retailCall } from "../../../lib/retailClient";
import { SupplierAddressSection } from "./SupplierAddressSection";
import { SupplierCommercialSection } from "./SupplierCommercialSection";
import { SupplierContactSection } from "./SupplierContactSection";
import { SupplierDetailsSection } from "./SupplierDetailsSection";
import { SupplierModalFooter } from "./SupplierModalFooter";
import { SupplierModalHeader } from "./SupplierModalHeader";
import { SupplierModalShell } from "./SupplierModalShell";
import { SupplierModalTabs } from "./SupplierModalTabs";
import { SupplierNotesEditor } from "./SupplierNotesEditor";
import { SupplierSyncStatus } from "./SupplierSyncStatus";
import { SupplierTaxSection } from "./SupplierTaxSection";
import { SupplierValidationSummary } from "./SupplierValidationSummary";
import {
  draftFromSupplier,
  emptySupplierDraft,
  supplierDraftErrors,
  toSupplierCreate,
  toSupplierUpdate,
  type SupplierDraft,
  type SupplierModalTab,
} from "./supplierDraft";

function apiFieldErrors(caught: unknown): FieldErrors {
  if (!(caught instanceof RetailRequestError)) return {};
  const out: FieldErrors = {};
  for (const [key, value] of Object.entries(caught.fieldErrors ?? {})) {
    if (key === "contact_name") out.contactName = value;
    else if (key === "payment_terms_days") out.terms = value;
    else if (key === "lead_time_days") out.leadTimeDays = value;
    else if (key === "pack_size") out.packSize = value;
    else out[key] = value;
  }
  return out;
}

export function SupplierFormModal({
  supplier = null,
  onClose,
  onSaved,
}: {
  /** Null = create. Pass a supplier or balance row for edit. */
  supplier?: Supplier | SupplierBalance | null;
  onClose: () => void;
  onSaved: (name: string, options?: { addAnother?: boolean }) => void;
}) {
  const mode = supplier ? "edit" : "create";
  const supplierId = supplier ? ("supplier_id" in supplier ? supplier.supplier_id : supplier.id) : null;
  const [tab, setTab] = useState<SupplierModalTab>("general");
  const [draft, setDraft] = useState<SupplierDraft>(() => (supplier ? draftFromSupplier(supplier) : emptySupplierDraft()));
  const [errors, setErrors] = useState<FieldErrors>({});
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [addAnother, setAddAnother] = useState(false);
  const [dirty, setDirty] = useState(false);
  const formRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setDraft(supplier ? draftFromSupplier(supplier) : emptySupplierDraft());
    setTab("general");
    setErrors({});
    setError(null);
    setDirty(false);
  }, [supplier]);

  const patch = (next: Partial<SupplierDraft>) => {
    setDraft((current) => ({ ...current, ...next }));
    setDirty(true);
  };

  const requestClose = () => {
    if (busy) return;
    if (dirty && !window.confirm("Discard unsaved supplier changes?")) return;
    onClose();
  };

  const save = async () => {
    const next = supplierDraftErrors(draft);
    if (Object.keys(next).length > 0) {
      setErrors(next);
      setError(Object.values(next)[0] ?? "Check the highlighted fields.");
      if (next.name || next.tradingName || next.contactName || next.contactPosition || next.phone || next.email || next.website || next.address || next.city || next.state || next.country) {
        setTab("general");
      } else if (next.terms || next.creditLimit || next.leadTimeDays || next.moq || next.packSize || next.category) {
        setTab("commercial");
      } else if (next.trn) setTab("tax");
      else if (next.notes) setTab("notes");
      queueMicrotask(() => focusFirstInvalid(formRef.current));
      return;
    }
    setBusy(true);
    setError(null);
    const showFailure = (caught: unknown) => {
      const fields = apiFieldErrors(caught);
      if (Object.keys(fields).length > 0) {
        setErrors(fields);
        setError(null);
        queueMicrotask(() => focusFirstInvalid(formRef.current));
      } else {
        setError(caught instanceof Error ? caught.message : "Could not save the supplier.");
      }
    };
    try {
      if (mode === "edit" && supplierId) {
        await retailCall("PUT", `/api/v1/payables/suppliers/${supplierId}`, toSupplierUpdate(draft));
        setDirty(false);
        onSaved(draft.name.trim());
      } else {
        const body = toSupplierCreate(draft);
        try {
          await retailCall("POST", "/api/v1/payables/suppliers", body);
        } catch (payables) {
          if (!(payables instanceof RetailRequestError) || payables.status !== 403) throw payables;
          await retailCall("POST", "/api/v1/inventory/suppliers", body);
        }
        setDirty(false);
        if (addAnother) {
          onSaved(draft.name.trim(), { addAnother: true });
          setDraft(emptySupplierDraft());
          setTab("general");
          setErrors({});
        } else {
          onSaved(draft.name.trim());
        }
      }
    } catch (caught) {
      showFailure(caught);
    } finally {
      setBusy(false);
    }
  };

  const titleId = "supplier-modal-title";
  const subtitleId = "supplier-modal-subtitle";

  return (
    <SupplierModalShell
      labelledBy={titleId}
      describedBy={subtitleId}
      onClose={requestClose}
      header={<SupplierModalHeader titleId={titleId} subtitleId={subtitleId} mode={mode} onClose={requestClose} />}
      tabs={<SupplierModalTabs value={tab} onChange={setTab} />}
      footer={
        <SupplierModalFooter
          mode={mode}
          busy={busy}
          addAnother={addAnother}
          onAddAnother={setAddAnother}
          onCancel={requestClose}
          onSubmit={() => void save()}
        />
      }
    >
      <div ref={formRef} className="space-y-3">
        {tab === "general" ? (
          <div className="grid gap-3 lg:grid-cols-2">
            <div className="space-y-3">
              <SupplierDetailsSection draft={draft} errors={errors} mode={mode} onChange={patch} />
              <SupplierContactSection draft={draft} errors={errors} onChange={patch} />
            </div>
            <SupplierAddressSection draft={draft} errors={errors} onChange={patch} />
          </div>
        ) : null}
        {tab === "commercial" ? <SupplierCommercialSection draft={draft} errors={errors} onChange={patch} /> : null}
        {tab === "tax" ? <SupplierTaxSection draft={draft} errors={errors} onChange={patch} /> : null}
        {tab === "notes" ? <SupplierNotesEditor draft={draft} errors={errors} onChange={patch} /> : null}
        <SupplierSyncStatus />
        <SupplierValidationSummary message={error} />
      </div>
    </SupplierModalShell>
  );
}
