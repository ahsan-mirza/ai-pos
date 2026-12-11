import { AxizDatePicker, PhoneField, Select, focusFirstInvalid } from "@ai-pos/ui";
import {
  Capability,
  PAYMENT_TERMS_LABELS,
  PRICE_TIER_LABELS,
  PRICE_TIERS,
  TAX_TREATMENT_LABELS,
  type Customer,
  type CustomerGroup,
  type CustomerType,
  type CustomerWrite,
  type PaymentTerms,
  type PriceTier,
  type TaxTreatment,
} from "@ai-pos/shared-types";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { useCapability } from "../../lib/capabilities";
import { RetailRequestError, retailCall } from "../../lib/retailClient";
import { Field, PrimaryButton, QuietButton, control } from "../inventory/ui";
import { apiFieldErrors, customerFieldErrors, supplierFieldErrors } from "./customerForm";

const typeOptions = [
  { value: "WHOLESALE" as const, label: "Wholesale (B2B)" },
  { value: "RETAIL" as const, label: "Retail / walk-in" },
] as const;

const termOptions = (Object.keys(PAYMENT_TERMS_LABELS) as PaymentTerms[]).map((value) => ({
  value,
  label: PAYMENT_TERMS_LABELS[value],
}));

const PHONE_LIKE = /^[+\d][\d\s()-]{5,}$/;

function toCents(value: string): number | null {
  const trimmed = value.trim().replace(/,/g, "");
  if (!/^\d+(\.\d{1,2})?$/.test(trimmed)) return null;
  return Math.round(Number(trimmed) * 100);
}

function centsText(cents: number): string {
  return (cents / 100).toFixed(2);
}

function Dialog({
  title,
  subtitle,
  onClose,
  children,
  footer,
}: {
  title: string;
  subtitle: string;
  onClose: () => void;
  children: ReactNode;
  footer: ReactNode;
}) {
  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-[#1A191D]/60 p-4"
      role="presentation"
      onMouseDown={(event) => event.target === event.currentTarget && onClose()}
    >
      <div role="dialog" aria-modal="true" aria-label={title} className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-3xl bg-white shadow-xl dark:bg-zinc-950">
        <div className="border-b border-zinc-200 px-5 py-4 dark:border-zinc-800">
          <h2 className="text-xl font-semibold">{title}</h2>
          <p className="mt-1 text-sm text-zinc-500">{subtitle}</p>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto p-5">{children}</div>
        <div className="flex justify-end gap-2 border-t border-zinc-200 px-5 py-4 dark:border-zinc-800">{footer}</div>
      </div>
    </div>
  );
}

function ChannelToggle({
  label,
  description,
  checked,
  disabled,
  invalid,
  onChange,
}: {
  label: string;
  description: string;
  checked: boolean;
  disabled: boolean;
  invalid?: boolean;
  onChange: (value: boolean) => void;
}) {
  return (
    <label className={`flex items-center justify-between gap-4 rounded-2xl border border-zinc-200 p-3 dark:border-zinc-700 ${disabled ? "opacity-50" : ""}`}>
      <span>
        <span className="block text-sm font-medium">{label}</span>
        <span className="block text-xs text-zinc-500">{description}</span>
      </span>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        aria-invalid={invalid || undefined}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={`relative h-7 w-12 shrink-0 rounded-full transition ${checked ? "bg-accent" : "bg-zinc-300 dark:bg-zinc-600"}`}
      >
        <span className={`absolute top-1 h-5 w-5 rounded-full bg-white transition-all ${checked ? "left-6" : "left-1"}`} />
      </button>
    </label>
  );
}

export function CustomerFormModal({
  customer,
  currency,
  prefill = "",
  onClose,
  onSaved,
}: {
  customer: Customer | null;
  currency: string;
  prefill?: string;
  onClose: () => void;
  onSaved: (customer: Customer) => void;
}) {
  const reach = useCapability(Capability.AxizReach);
  const editing = customer !== null;
  const prefillPhone = PHONE_LIKE.test(prefill.trim());
  const [customerType, setCustomerType] = useState<CustomerType>(customer?.customer_type ?? (prefill ? "RETAIL" : "WHOLESALE"));
  const [name, setName] = useState(customer?.name ?? (prefillPhone ? "" : prefill.trim()));
  const [company, setCompany] = useState(customer?.company_name ?? "");
  const [trn, setTrn] = useState(customer?.trn_vat_number ?? "");
  const [phone, setPhone] = useState(customer?.phone ?? (prefillPhone ? prefill.trim() : ""));
  const [email, setEmail] = useState(customer?.email ?? "");
  const [address, setAddress] = useState(customer?.address ?? "");
  const [birthday, setBirthday] = useState(customer?.birthday ?? "");
  const [gender, setGender] = useState(customer?.gender ?? "");
  const [tops, setTops] = useState(customer?.preferred_sizes?.tops ?? "");
  const [bottoms, setBottoms] = useState(customer?.preferred_sizes?.bottoms ?? "");
  const [notes, setNotes] = useState(customer?.notes ?? "");
  const [tags, setTags] = useState((customer?.tags ?? []).join(", "));
  const [tier, setTier] = useState<PriceTier>(customer?.price_tier ?? "TIER_1");
  const [terms, setTerms] = useState<PaymentTerms>(customer?.payment_terms ?? "NET_30");
  const [limit, setLimit] = useState(customer ? centsText(customer.credit_limit_cents) : "0.00");
  const [active, setActive] = useState(customer?.is_active ?? true);
  const [consent, setConsent] = useState({
    whatsapp_opt_in: customer?.whatsapp_opt_in ?? false,
    sms_opt_in: customer?.sms_opt_in ?? false,
    email_opt_in: customer?.email_opt_in ?? false,
    marketing_whatsapp_opt_in: customer?.marketing_whatsapp_opt_in ?? false,
    marketing_sms_opt_in: customer?.marketing_sms_opt_in ?? false,
    marketing_email_opt_in: customer?.marketing_email_opt_in ?? false,
  });
  const [groups, setGroups] = useState<CustomerGroup[]>([]);
  const [groupId, setGroupId] = useState(customer?.group_id ?? "");
  const [treatment, setTreatment] = useState<TaxTreatment>(customer?.tax_treatment ?? "STANDARD");
  const [certificate, setCertificate] = useState(customer?.tax_certificate_ref ?? "");
  const [certificateExpiry, setCertificateExpiry] = useState(customer?.tax_certificate_expiry ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [focusTick, setFocusTick] = useState(0);
  const formRef = useRef<HTMLDivElement>(null);
  const wholesale = customerType === "WHOLESALE";

  useEffect(() => {
    void retailCall<CustomerGroup[]>("GET", "/api/v1/price-lists/groups").then(setGroups).catch(() => undefined);
  }, []);

  useEffect(() => {
    if (focusTick === 0) return;
    focusFirstInvalid(formRef.current);
  }, [focusTick]);

  const show = (next: Record<string, string>) => {
    setErrors(next);
    if (Object.keys(next).length > 0) setFocusTick((value) => value + 1);
  };

  const draft = () => ({
    name,
    phone,
    email,
    company,
    trn,
    address,
    notes,
    tags,
    wholesale,
    limit,
    whatsapp: consent.whatsapp_opt_in,
    sms: consent.sms_opt_in,
    emailConsent: consent.email_opt_in,
    marketingWhatsapp: consent.marketing_whatsapp_opt_in,
    marketingSms: consent.marketing_sms_opt_in,
    marketingEmail: consent.marketing_email_opt_in,
  });

  const save = async () => {
    const next = customerFieldErrors(draft());
    if (Object.keys(next).length > 0) {
      show(next);
      setError(null);
      return;
    }
    const body: CustomerWrite = {
      name: name.trim(),
      customer_type: customerType,
      company_name: company.trim() || null,
      trn_vat_number: trn.trim() || null,
      phone: phone.trim() || null,
      email: email.trim() || null,
      address: address.trim() || null,
      price_tier: wholesale ? tier : "RETAIL",
      payment_terms: wholesale ? terms : "DUE_ON_RECEIPT",
      credit_limit_cents: wholesale ? (toCents(limit) ?? 0) : 0,
      is_active: active,
      ...consent,
      group_id: groupId || null,
      tax_treatment: treatment,
      tax_certificate_ref: treatment === "STANDARD" ? null : certificate.trim() || null,
      tax_certificate_expiry: treatment === "STANDARD" ? null : certificateExpiry || null,
      birthday: birthday || null,
      gender: (gender || null) as Customer["gender"],
      preferred_sizes: { ...(tops.trim() ? { tops: tops.trim() } : {}), ...(bottoms.trim() ? { bottoms: bottoms.trim() } : {}) },
      notes: notes.trim() || null,
      tags: tags.split(",").map((tag) => tag.trim()).filter(Boolean),
    };
    setBusy(true);
    setError(null);
    try {
      const saved = editing
        ? await retailCall<Customer>("PATCH", `/api/v1/customers/${customer.id}`, body)
        : await retailCall<Customer>("POST", "/api/v1/customers", body);
      onSaved(saved);
    } catch (caught) {
      const fields = apiFieldErrors(caught);
      if (Object.keys(fields).length > 0) show(fields);
      setError(Object.keys(fields).length > 0 ? null : caught instanceof Error ? caught.message : "Could not save the customer.");
    } finally {
      setBusy(false);
    }
  };

  const channel = (kind: "phone" | "email", stored: boolean) => (reach ? (kind === "phone" ? phone.trim() || "Needs a phone number" : email.trim() || "Needs an email address") : stored ? "Needs AxizReach" : "Needs AxizReach");

  return (
    <Dialog
      title={editing ? `Edit ${customer.company_name ?? customer.name}` : "New customer"}
      subtitle={editing ? customer.code : "Wholesale accounts get a price tier, credit limit, and payment terms."}
      onClose={onClose}
      footer={
        <>
          <QuietButton onClick={onClose}>Cancel</QuietButton>
          <PrimaryButton disabled={busy} onClick={() => void save()}>
            {busy ? "Saving…" : editing ? "Save changes" : "Create customer"}
          </PrimaryButton>
        </>
      }
    >
      <div ref={formRef}>
        <div role="group" aria-label="Customer type" className="inline-flex rounded-full bg-zinc-100 p-1 dark:bg-zinc-800">
          {typeOptions.map((option) => (
            <button
              key={option.value}
              type="button"
              aria-pressed={customerType === option.value}
              onClick={() => setCustomerType(option.value)}
              className={`box-border inline-flex h-11 items-center rounded-full px-4 text-sm font-semibold ${customerType === option.value ? "bg-accent text-white" : "text-zinc-600 dark:text-zinc-300"}`}
            >
              {option.label}
            </button>
          ))}
        </div>
        <div className="mt-5 grid gap-4 md:grid-cols-2">
          <Field label="Contact name" required error={errors.name}>
            <input
              className={control}
              aria-invalid={errors.name ? true : undefined}
              value={name}
              onChange={(event) => {
                setName(event.target.value);
                setErrors((current) => ({ ...current, name: customerFieldErrors({ ...draft(), name: event.target.value }).name ?? "" }));
              }}
            />
          </Field>
          <Field label="Company name" error={errors.company}>
            <input className={control} aria-invalid={errors.company ? true : undefined} placeholder={wholesale ? "Registered trading name" : "Optional"} value={company} onChange={(event) => setCompany(event.target.value)} />
          </Field>
          <PhoneField
            label="Phone"
            value={phone}
            error={errors.phone}
            required={consent.whatsapp_opt_in || consent.sms_opt_in || consent.marketing_whatsapp_opt_in || consent.marketing_sms_opt_in}
            onChange={(next) => {
              setPhone(next);
              setErrors((current) => ({ ...current, phone: customerFieldErrors({ ...draft(), phone: next }).phone ?? "" }));
            }}
          />
          <Field label="Email" required={consent.email_opt_in || consent.marketing_email_opt_in} error={errors.email}>
            <input
              className={control}
              type="email"
              aria-invalid={errors.email ? true : undefined}
              value={email}
              onChange={(event) => {
                setEmail(event.target.value);
                setErrors((current) => ({ ...current, email: customerFieldErrors({ ...draft(), email: event.target.value }).email ?? "" }));
              }}
            />
          </Field>
          <Field label="TRN / VAT number" hint="Printed on quotations and statements." error={errors.trn}>
            <input className={control} aria-invalid={errors.trn ? true : undefined} value={trn} onChange={(event) => setTrn(event.target.value)} />
          </Field>
          <Field label="Address" error={errors.address}>
            <input className={control} aria-invalid={errors.address ? true : undefined} value={address} onChange={(event) => setAddress(event.target.value)} />
          </Field>
          <Field label="Birthday">
            <AxizDatePicker aria-label="Birthday" value={birthday} onChange={(event) => setBirthday(event.target.value)} />
          </Field>
          <Field label="Gender">
            <Select
              aria-label="Gender"
              value={gender}
              placeholder="Not set"
              options={[
                { value: "", label: "Not set" },
                { value: "women", label: "Women" },
                { value: "men", label: "Men" },
                { value: "kids", label: "Kids" },
                { value: "unisex", label: "Unisex" },
              ]}
              onChange={setGender}
            />
          </Field>
          <Field label="Tops size">
            <input className={control} value={tops} onChange={(event) => setTops(event.target.value)} />
          </Field>
          <Field label="Bottoms size">
            <input className={control} value={bottoms} onChange={(event) => setBottoms(event.target.value)} />
          </Field>
          <Field label="Tags" error={errors.tags}>
            <input className={control} aria-invalid={errors.tags ? true : undefined} placeholder="vip, denim" value={tags} onChange={(event) => setTags(event.target.value)} />
          </Field>
          <Field label="Notes" error={errors.notes}>
            <input className={control} aria-invalid={errors.notes ? true : undefined} value={notes} onChange={(event) => setNotes(event.target.value)} />
          </Field>
        </div>
        {wholesale ? (
          <div className="mt-5 grid gap-4 rounded-2xl bg-zinc-50 p-4 md:grid-cols-3 dark:bg-zinc-900">
            <Field label="Price tier">
              <Select aria-label="Price tier" value={tier} options={PRICE_TIERS.map((value) => ({ value, label: PRICE_TIER_LABELS[value] }))} onChange={setTier} />
            </Field>
            <Field label="Payment terms">
              <Select aria-label="Payment terms" value={terms} options={termOptions} onChange={setTerms} />
            </Field>
            <Field label={`Credit limit (${currency})`} required error={errors.limit}>
              <input
                className={control}
                inputMode="decimal"
                aria-invalid={errors.limit ? true : undefined}
                value={limit}
                onChange={(event) => {
                  setLimit(event.target.value);
                  setErrors((current) => ({ ...current, limit: customerFieldErrors({ ...draft(), limit: event.target.value }).limit ?? "" }));
                }}
              />
            </Field>
          </div>
        ) : null}
        <div className="mt-5 grid gap-4 md:grid-cols-2">
          <Field label="Customer group" hint="Shares the group's tier, discount and price lists.">
            <Select
              aria-label="Customer group"
              value={groupId}
              options={[{ value: "", label: "No group" }, ...groups.map((group) => ({ value: group.id, label: group.name }))]}
              onChange={setGroupId}
            />
          </Field>
          <Field label="VAT treatment" hint="Zero-rated and exempt customers pay no VAT on standard-rated items.">
            <Select
              aria-label="VAT treatment"
              value={treatment}
              options={(Object.keys(TAX_TREATMENT_LABELS) as TaxTreatment[]).map((value) => ({ value, label: TAX_TREATMENT_LABELS[value] }))}
              onChange={setTreatment}
            />
          </Field>
          {treatment === "STANDARD" ? null : (
            <>
              <Field label="Certificate / evidence ref">
                <input className={control} maxLength={64} placeholder="Export declaration or exemption certificate" value={certificate} onChange={(event) => setCertificate(event.target.value)} />
              </Field>
              <Field label="Certificate expires" hint="After this date sales fall back to standard VAT.">
                <AxizDatePicker aria-label="Certificate expires" value={certificateExpiry} onChange={(event) => setCertificateExpiry(event.target.value)} />
              </Field>
            </>
          )}
        </div>
        <div className="mt-5">
          <p className="text-sm font-semibold">Receipts and statements</p>
          <p className="text-xs text-zinc-500">Essential messages go only to channels the customer agreed to. This does not allow marketing.</p>
          <div className="mt-3 grid gap-3 md:grid-cols-3">
            <ChannelToggle label="WhatsApp" description={channel("phone", consent.whatsapp_opt_in)} checked={consent.whatsapp_opt_in} disabled={!reach} invalid={Boolean(errors.whatsapp_opt_in)} onChange={(value) => setConsent((current) => ({ ...current, whatsapp_opt_in: value }))} />
            <ChannelToggle label="SMS" description={channel("phone", consent.sms_opt_in)} checked={consent.sms_opt_in} disabled={!reach} invalid={Boolean(errors.sms_opt_in)} onChange={(value) => setConsent((current) => ({ ...current, sms_opt_in: value }))} />
            <ChannelToggle label="Email" description={channel("email", consent.email_opt_in)} checked={consent.email_opt_in} disabled={!reach} invalid={Boolean(errors.email_opt_in)} onChange={(value) => setConsent((current) => ({ ...current, email_opt_in: value }))} />
          </div>
          <p className="mt-4 text-sm font-semibold">Marketing</p>
          <p className="text-xs text-zinc-500">Campaigns and promotions need this consent as well. AxizReach is required to send them.</p>
          <div className="mt-3 grid gap-3 md:grid-cols-3">
            <ChannelToggle label="WhatsApp marketing" description={channel("phone", consent.marketing_whatsapp_opt_in)} checked={consent.marketing_whatsapp_opt_in} disabled={!reach} invalid={Boolean(errors.marketing_whatsapp_opt_in)} onChange={(value) => setConsent((current) => ({ ...current, marketing_whatsapp_opt_in: value }))} />
            <ChannelToggle label="SMS marketing" description={channel("phone", consent.marketing_sms_opt_in)} checked={consent.marketing_sms_opt_in} disabled={!reach} invalid={Boolean(errors.marketing_sms_opt_in)} onChange={(value) => setConsent((current) => ({ ...current, marketing_sms_opt_in: value }))} />
            <ChannelToggle label="Email marketing" description={channel("email", consent.marketing_email_opt_in)} checked={consent.marketing_email_opt_in} disabled={!reach} invalid={Boolean(errors.marketing_email_opt_in)} onChange={(value) => setConsent((current) => ({ ...current, marketing_email_opt_in: value }))} />
          </div>
        </div>
        {editing ? (
          <div className="mt-4">
            <ChannelToggle label="Active" description="Inactive accounts disappear from registers" checked={active} disabled={false} onChange={setActive} />
          </div>
        ) : null}
        {error ? <p className="mt-4 text-sm text-red-700">{error}</p> : null}
      </div>
    </Dialog>
  );
}

export function SupplierFormModal({ onClose, onSaved }: { onClose: () => void; onSaved: (name: string) => void }) {
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [focusTick, setFocusTick] = useState(0);
  const formRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (focusTick === 0) return;
    focusFirstInvalid(formRef.current);
  }, [focusTick]);

  const save = async () => {
    const next = supplierFieldErrors({ name, phone, email });
    if (Object.keys(next).length > 0) {
      setErrors(next);
      setError(null);
      setFocusTick((value) => value + 1);
      return;
    }
    const body = { name: name.trim(), phone: phone.trim() || null, email: email.trim() || null };
    setBusy(true);
    setError(null);
    const showFailure = (caught: unknown) => {
      const fields = apiFieldErrors(caught);
      if (Object.keys(fields).length > 0) {
        setErrors(fields);
        setFocusTick((value) => value + 1);
        setError(null);
      } else {
        setError(caught instanceof Error ? caught.message : "Could not add the supplier.");
      }
    };
    try {
      await retailCall("POST", "/api/v1/payables/suppliers", body);
      onSaved(name.trim());
    } catch (payables) {
      if (!(payables instanceof RetailRequestError) || payables.status !== 403) {
        showFailure(payables);
      } else {
        try {
          await retailCall("POST", "/api/v1/inventory/suppliers", body);
          onSaved(name.trim());
        } catch (inventory) {
          showFailure(inventory);
        }
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog
      title="Add a supplier"
      subtitle="Set their credit terms and TRN from the supplier's statement afterwards."
      onClose={onClose}
      footer={
        <>
          <QuietButton onClick={onClose}>Cancel</QuietButton>
          <PrimaryButton disabled={busy} onClick={() => void save()}>
            {busy ? "Saving…" : "Add supplier"}
          </PrimaryButton>
        </>
      }
    >
      <div ref={formRef} className="space-y-4">
        <Field label="Name" required error={errors.name}>
          <input className={control} aria-invalid={errors.name ? true : undefined} maxLength={120} value={name} onChange={(event) => setName(event.target.value)} />
        </Field>
        <div className="grid gap-4 md:grid-cols-2">
          <PhoneField label="Phone" value={phone} error={errors.phone} onChange={setPhone} />
          <Field label="Email" error={errors.email}>
            <input className={control} type="email" aria-invalid={errors.email ? true : undefined} value={email} onChange={(event) => setEmail(event.target.value)} />
          </Field>
        </div>
        {error ? <p className="text-sm text-red-700">{error}</p> : null}
      </div>
    </Dialog>
  );
}
