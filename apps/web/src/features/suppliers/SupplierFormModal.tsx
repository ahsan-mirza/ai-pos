import type { Supplier, SupplierBalance } from "@ai-pos/shared-types";
import { PhoneField, type FieldErrors } from "@ai-pos/ui";
import { Building2, FileText, Layers, MapPin, Paperclip, Truck, UserRound, type LucideIcon } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { ErrorNote, GhostButton, PrimaryButton, TextField } from "../../components/ui/Field";
import { Modal } from "../../components/ui/Modal";
import { Toggle } from "../../components/ui/Toggle";
import { apiPost, apiPut } from "../../lib/api";
import { errorMessage } from "../users/api";
import { fieldErrors, useInvalidFocus } from "../inventory/formErrors";
import {
  draftFromSupplier,
  emptySupplierDraft,
  PAYMENT_TERM_PRESETS,
  SUPPLIER_CATEGORY_OPTIONS,
  supplierDraftErrors,
  toSupplierCreate,
  toSupplierUpdate,
  UAE_EMIRATES,
  SUPPLIER_TABS,
  type SupplierDraft,
  type SupplierModalTab,
} from "./supplierDraft";

const TAB_ICONS: Record<SupplierModalTab, LucideIcon> = {
  general: UserRound,
  commercial: Layers,
  tax: FileText,
  notes: Paperclip,
};

function Section({ icon: Icon, title, children }: { icon: LucideIcon; title: string; children: ReactNode }) {
  return (
    <section className="overflow-hidden rounded-2xl border border-line bg-white">
      <div className="flex items-center gap-2 border-b border-accent/10 bg-accent/[0.06] px-3 py-2">
        <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-accent/15 text-accent">
          <Icon className="h-3.5 w-3.5" aria-hidden="true" />
        </span>
        <h3 className="text-xs font-semibold uppercase tracking-wide text-charcoal/70">{title}</h3>
      </div>
      <div className="space-y-3 p-3 sm:p-3.5">{children}</div>
    </section>
  );
}

const selectClass = "box-border h-11 w-full rounded-xl border border-line bg-white px-3 text-sm";

export function SupplierFormModal({
  supplier = null,
  onClose,
  onSaved,
}: {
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
  const focusInvalid = useInvalidFocus(formRef);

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
      focusInvalid();
      return;
    }
    setBusy(true);
    setError(null);
    try {
      if (mode === "edit" && supplierId) {
        await apiPut(`/api/v1/payables/suppliers/${supplierId}`, toSupplierUpdate(draft));
        setDirty(false);
        onSaved(draft.name.trim());
      } else {
        await apiPost("/api/v1/payables/suppliers", toSupplierCreate(draft));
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
      const fields = fieldErrors(caught);
      const mapped: FieldErrors = {};
      if (fields.name) mapped.name = fields.name;
      if (fields.phone) mapped.phone = fields.phone;
      if (fields.email) mapped.email = fields.email;
      if (fields.trn) mapped.trn = fields.trn;
      if (fields.contact_name) mapped.contactName = fields.contact_name;
      if (fields.contact_position) mapped.contactPosition = fields.contact_position;
      if (fields.address) mapped.address = fields.address;
      if (fields.city) mapped.city = fields.city;
      if (fields.credit_limit_cents) mapped.creditLimit = fields.credit_limit_cents;
      if (Object.keys(mapped).length > 0) {
        setErrors(mapped);
        focusInvalid();
        setError(null);
      } else {
        setError(errorMessage(caught, "Could not save the supplier."));
      }
    } finally {
      setBusy(false);
    }
  };

  const uae = draft.country.trim().toLowerCase().includes("arab emirates");
  const presetMatch = PAYMENT_TERM_PRESETS.some((item) => String(item.days) === draft.terms);
  const categoryKnown = (SUPPLIER_CATEGORY_OPTIONS as readonly string[]).includes(draft.category);
  const categorySelect = !draft.category ? "" : categoryKnown ? draft.category : "Other";

  return (
    <Modal
      title={mode === "edit" ? "Edit Supplier" : "Add Supplier"}
      subtitle="Supplier profile, contact, tax, credit, and purchasing settings."
      width="xl"
      onClose={requestClose}
      headerExtra={
        <div role="tablist" aria-label="Supplier sections" className="mt-3 flex gap-1 overflow-x-auto border-b border-line">
          {SUPPLIER_TABS.map((item) => {
            const active = tab === item.id;
            const Icon = TAB_ICONS[item.id];
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setTab(item.id)}
                className={`box-border inline-flex h-11 shrink-0 items-center gap-1.5 border-b-2 px-3 text-sm font-semibold ${
                  active ? "border-accent text-accent" : "border-transparent text-charcoal/50 hover:text-charcoal"
                }`}
              >
                <Icon className="h-4 w-4" aria-hidden="true" />
                {item.label}
              </button>
            );
          })}
        </div>
      }
      footer={
        <div className="flex w-full flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          {mode === "create" ? (
            <label className="inline-flex items-center gap-2 text-sm text-charcoal/70">
              <input type="checkbox" className="h-5 w-5" checked={addAnother} onChange={(event) => setAddAnother(event.target.checked)} />
              Add another supplier
            </label>
          ) : (
            <span />
          )}
          <div className="flex flex-row flex-nowrap items-center justify-end gap-2">
            <GhostButton onClick={requestClose}>Cancel</GhostButton>
            <PrimaryButton disabled={busy} onClick={() => void save()}>
              {busy ? "Saving…" : mode === "edit" ? "Save Supplier" : "Add Supplier"}
            </PrimaryButton>
          </div>
        </div>
      }
    >
      <div ref={formRef} className="space-y-3">
        <div className="mb-1 flex items-center gap-2 text-accent">
          <Truck className="h-4 w-4" aria-hidden="true" />
          <span className="text-xs font-semibold uppercase tracking-wide">Supplier record</span>
        </div>
        {tab === "general" ? (
          <div className="grid gap-3 lg:grid-cols-2">
            <div className="space-y-3">
              <Section icon={Building2} title="Supplier details">
                <TextField
                  label="Supplier name"
                  required
                  value={draft.name}
                  maxLength={120}
                  error={errors.name}
                  placeholder="Enter supplier / company name"
                  onChange={(event) => patch({ name: event.target.value })}
                />
                <TextField
                  label="Supplier code"
                  value={draft.code || (mode === "create" ? "Auto (e.g. SUP-0001)" : "")}
                  readOnly
                  hint={mode === "create" ? "Assigned automatically when you save." : "Codes stay fixed after creation."}
                />
                <label className="block text-sm">
                  <span className="mb-1 block text-xs font-semibold text-charcoal/70">Business type</span>
                  <select
                    className={selectClass}
                    value={draft.entityType}
                    onChange={(event) => patch({ entityType: event.target.value === "INDIVIDUAL" ? "INDIVIDUAL" : "COMPANY" })}
                  >
                    <option value="COMPANY">Company</option>
                    <option value="INDIVIDUAL">Individual</option>
                  </select>
                </label>
                <TextField
                  label="Trading name"
                  value={draft.tradingName}
                  maxLength={160}
                  error={errors.tradingName}
                  placeholder="If different from supplier name"
                  onChange={(event) => patch({ tradingName: event.target.value })}
                />
                <Toggle checked={draft.isActive} onChange={(isActive) => patch({ isActive })} label="Active" description="Inactive suppliers stay in history but drop out of new purchasing." />
              </Section>
              <Section icon={UserRound} title="Contact information">
                <div className="grid gap-3 sm:grid-cols-2">
                  <TextField
                    label="Contact person"
                    value={draft.contactName}
                    maxLength={120}
                    error={errors.contactName}
                    placeholder="e.g. Ahmed Ali"
                    onChange={(event) => patch({ contactName: event.target.value })}
                  />
                  <TextField
                    label="Position"
                    value={draft.contactPosition}
                    maxLength={120}
                    error={errors.contactPosition}
                    placeholder="e.g. Purchasing Manager"
                    onChange={(event) => patch({ contactPosition: event.target.value })}
                  />
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <PhoneField label="Phone" value={draft.phone} error={errors.phone} onChange={(phone) => patch({ phone })} />
                  <TextField
                    label="Email"
                    type="email"
                    value={draft.email}
                    error={errors.email}
                    placeholder="supplier@example.com"
                    onChange={(event) => patch({ email: event.target.value })}
                  />
                </div>
                <TextField
                  label="Website"
                  value={draft.website}
                  maxLength={255}
                  error={errors.website}
                  placeholder="https://supplier.example"
                  onChange={(event) => patch({ website: event.target.value })}
                />
              </Section>
            </div>
            <Section icon={MapPin} title="Address">
              <TextField
                label="Street, building, area"
                value={draft.address}
                maxLength={255}
                error={errors.address}
                onChange={(event) => patch({ address: event.target.value })}
              />
              <div className="grid gap-3 sm:grid-cols-2">
                <TextField
                  label="City"
                  value={draft.city}
                  maxLength={120}
                  error={errors.city}
                  placeholder="e.g. Dubai"
                  onChange={(event) => patch({ city: event.target.value })}
                />
                {uae ? (
                  <label className="block text-sm">
                    <span className="mb-1 block text-xs font-semibold text-charcoal/70">Emirate / State</span>
                    <select className={selectClass} value={draft.state} onChange={(event) => patch({ state: event.target.value })}>
                      <option value="">Select</option>
                      {UAE_EMIRATES.map((emirate) => (
                        <option key={emirate} value={emirate}>
                          {emirate}
                        </option>
                      ))}
                    </select>
                  </label>
                ) : (
                  <TextField
                    label="Emirate / State"
                    value={draft.state}
                    maxLength={120}
                    error={errors.state}
                    onChange={(event) => patch({ state: event.target.value })}
                  />
                )}
                <label className="block text-sm">
                  <span className="mb-1 block text-xs font-semibold text-charcoal/70">Country</span>
                  <select
                    className={selectClass}
                    value={draft.country}
                    onChange={(event) => patch({ country: event.target.value, state: "" })}
                  >
                    <option value="United Arab Emirates">United Arab Emirates</option>
                    <option value="Saudi Arabia">Saudi Arabia</option>
                    <option value="Other">Other</option>
                  </select>
                </label>
              </div>
            </Section>
          </div>
        ) : null}
        {tab === "commercial" ? (
          <Section icon={Layers} title="Credit & account">
            <div className="grid gap-3 sm:grid-cols-2">
              <TextField
                label="Credit terms (days)"
                inputMode="numeric"
                value={draft.terms}
                error={errors.terms}
                hint="0 means due on receipt."
                onChange={(event) => patch({ terms: event.target.value.replace(/\D/g, "") })}
              />
              <label className="block text-sm">
                <span className="mb-1 block text-xs font-semibold text-charcoal/70">Payment terms</span>
                <select
                  className={selectClass}
                  value={presetMatch ? draft.terms : "custom"}
                  onChange={(event) => {
                    if (event.target.value === "custom") return;
                    patch({ terms: event.target.value });
                  }}
                >
                  {PAYMENT_TERM_PRESETS.map((item) => (
                    <option key={item.days} value={String(item.days)}>
                      {item.label}
                    </option>
                  ))}
                  {!presetMatch ? <option value="custom">Custom ({draft.terms || "0"} days)</option> : null}
                </select>
              </label>
              <TextField
                label="Credit limit"
                inputMode="decimal"
                value={draft.creditLimit}
                error={errors.creditLimit}
                hint="Soft ceiling for open payables."
                onChange={(event) => patch({ creditLimit: event.target.value })}
              />
              <TextField
                label="Lead time (days)"
                inputMode="numeric"
                value={draft.leadTimeDays}
                error={errors.leadTimeDays}
                onChange={(event) => patch({ leadTimeDays: event.target.value.replace(/\D/g, "") })}
              />
              <TextField
                label="Minimum order qty"
                inputMode="numeric"
                value={draft.moq}
                error={errors.moq}
                onChange={(event) => patch({ moq: event.target.value.replace(/\D/g, "") })}
              />
              <TextField
                label="Pack / case size"
                inputMode="numeric"
                value={draft.packSize}
                error={errors.packSize}
                onChange={(event) => patch({ packSize: event.target.value.replace(/\D/g, "") })}
              />
              <label className="block text-sm">
                <span className="mb-1 block text-xs font-semibold text-charcoal/70">Supplier category</span>
                <select className={selectClass} value={categorySelect} onChange={(event) => patch({ category: event.target.value })}>
                  <option value="">Select category</option>
                  {SUPPLIER_CATEGORY_OPTIONS.map((option) => (
                    <option key={option} value={option}>
                      {option}
                    </option>
                  ))}
                </select>
              </label>
              {categorySelect === "Other" ? (
                <TextField
                  label="Custom category"
                  value={categoryKnown ? "" : draft.category}
                  maxLength={80}
                  error={errors.category}
                  onChange={(event) => patch({ category: event.target.value })}
                />
              ) : null}
            </div>
          </Section>
        ) : null}
        {tab === "tax" ? (
          <Section icon={FileText} title="Tax & compliance">
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block text-sm">
                <span className="mb-1 block text-xs font-semibold text-charcoal/70">VAT registration</span>
                <select
                  className={selectClass}
                  value={draft.vatRegistered ? "registered" : "not_registered"}
                  onChange={(event) => {
                    const registered = event.target.value === "registered";
                    patch({ vatRegistered: registered, trn: registered ? draft.trn : "" });
                  }}
                >
                  <option value="not_registered">Not registered</option>
                  <option value="registered">VAT registered</option>
                </select>
              </label>
              <TextField
                label="Supplier TRN"
                required={draft.vatRegistered}
                value={draft.trn}
                maxLength={15}
                error={errors.trn}
                disabled={!draft.vatRegistered}
                hint="15 digits when set. Not verified with the tax authority."
                onChange={(event) => patch({ trn: event.target.value.replace(/\D/g, "") })}
              />
            </div>
          </Section>
        ) : null}
        {tab === "notes" ? (
          <Section icon={Paperclip} title="Notes & files">
            <label className="block text-sm">
              <span className="mb-1 block text-xs font-semibold text-charcoal/70">Internal notes</span>
              <textarea
                className="box-border min-h-[120px] w-full rounded-xl border border-line bg-white px-3 py-2 text-sm"
                maxLength={500}
                value={draft.notes}
                placeholder="Delivery windows, account contacts, or purchasing notes"
                onChange={(event) => patch({ notes: event.target.value })}
              />
              {errors.notes ? <p className="mt-1 text-xs text-rose-600">{errors.notes}</p> : null}
            </label>
            <div className="rounded-xl border border-dashed border-line bg-surface px-4 py-4 text-center">
              <p className="text-sm font-semibold">File attachments are not available yet</p>
              <p className="mt-1 text-xs text-charcoal/50">Keep tax invoices and contracts on payables bills and purchase documents.</p>
            </div>
          </Section>
        ) : null}
        <ErrorNote message={error} />
      </div>
    </Modal>
  );
}
