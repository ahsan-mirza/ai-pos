import { AxizDatePicker, PhoneField, Select, focusFirstInvalid, type FieldErrors } from "@ai-pos/ui";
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
import { Building2, FileText, Layers, MapPin, MessageSquare, Shirt, UserRound } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useCapability } from "../../../../lib/capabilities";
import { retailCall } from "../../../../lib/retailClient";
import { apiFieldErrors, customerFieldErrors } from "../../customerForm";
import { CustomerField, CustomerSection, CustomerTextInput } from "./CustomerField";
import { UAE_EMIRATES, type CustomerModalTab } from "./customerDraft";
import { customerInputClass } from "./fieldStyles";
import { CustomerModalFooter } from "./CustomerModalFooter";
import { CustomerModalHeader } from "./CustomerModalHeader";
import { CustomerModalShell } from "./CustomerModalShell";
import { CustomerModalTabs } from "./CustomerModalTabs";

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
    <label
      className={`flex items-center justify-between gap-3 rounded-xl border border-zinc-200 p-3 dark:border-zinc-700 ${disabled ? "opacity-50" : ""}`}
    >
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
  onSaved: (customer: Customer, options?: { addAnother?: boolean }) => void;
}) {
  const reach = useCapability(Capability.AxizReach);
  const mode = customer ? "edit" : "create";
  const prefillPhone = PHONE_LIKE.test(prefill.trim());
  const [tab, setTab] = useState<CustomerModalTab>("general");
  const [customerType, setCustomerType] = useState<CustomerType>(customer?.customer_type ?? (prefill ? "RETAIL" : "WHOLESALE"));
  const [name, setName] = useState(customer?.name ?? (prefillPhone ? "" : prefill.trim()));
  const [company, setCompany] = useState(customer?.company_name ?? "");
  const [trn, setTrn] = useState(customer?.trn_vat_number ?? "");
  const [phone, setPhone] = useState(customer?.phone ?? (prefillPhone ? prefill.trim() : ""));
  const [email, setEmail] = useState(customer?.email ?? "");
  const [address, setAddress] = useState(customer?.address ?? "");
  const [city, setCity] = useState(customer?.city ?? "");
  const [state, setState] = useState(customer?.state ?? "");
  const [country, setCountry] = useState(customer?.country ?? "United Arab Emirates");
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
  const [errors, setErrors] = useState<FieldErrors>({});
  const [addAnother, setAddAnother] = useState(false);
  const [dirty, setDirty] = useState(false);
  const formRef = useRef<HTMLDivElement>(null);
  const wholesale = customerType === "WHOLESALE";
  const uae = country.trim().toLowerCase().includes("arab emirates");

  useEffect(() => {
    void retailCall<CustomerGroup[]>("GET", "/api/v1/price-lists/groups").then(setGroups).catch(() => undefined);
  }, []);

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

  const markDirty = () => setDirty(true);

  const requestClose = () => {
    if (busy) return;
    if (dirty && !window.confirm("Discard unsaved customer changes?")) return;
    onClose();
  };

  const resetCreateForm = () => {
    setTab("general");
    setCustomerType(prefill ? "RETAIL" : "WHOLESALE");
    setName("");
    setCompany("");
    setTrn("");
    setPhone("");
    setEmail("");
    setAddress("");
    setCity("");
    setState("");
    setCountry("United Arab Emirates");
    setBirthday("");
    setGender("");
    setTops("");
    setBottoms("");
    setNotes("");
    setTags("");
    setTier("TIER_1");
    setTerms("NET_30");
    setLimit("0.00");
    setActive(true);
    setConsent({
      whatsapp_opt_in: false,
      sms_opt_in: false,
      email_opt_in: false,
      marketing_whatsapp_opt_in: false,
      marketing_sms_opt_in: false,
      marketing_email_opt_in: false,
    });
    setGroupId("");
    setTreatment("STANDARD");
    setCertificate("");
    setCertificateExpiry("");
    setErrors({});
    setError(null);
    setDirty(false);
  };

  const save = async () => {
    const next = customerFieldErrors(draft());
    if (Object.keys(next).length > 0) {
      setErrors(next);
      setError(Object.values(next)[0] ?? "Check the highlighted fields.");
      if (next.name || next.company || next.phone || next.email || next.address) setTab("general");
      else if (next.limit) setTab("commercial");
      else if (next.trn) setTab("tax");
      else if (next.notes || next.tags || next.whatsapp_opt_in || next.sms_opt_in || next.email_opt_in) setTab("notes");
      queueMicrotask(() => focusFirstInvalid(formRef.current));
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
      city: city.trim() || null,
      state: state.trim() || null,
      country: country.trim() || null,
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
      const saved =
        mode === "edit" && customer
          ? await retailCall<Customer>("PATCH", `/api/v1/customers/${customer.id}`, body)
          : await retailCall<Customer>("POST", "/api/v1/customers", body);
      setDirty(false);
      if (mode === "create" && addAnother) {
        onSaved(saved, { addAnother: true });
        resetCreateForm();
      } else {
        onSaved(saved);
      }
    } catch (caught) {
      const fields = apiFieldErrors(caught);
      if (Object.keys(fields).length > 0) {
        setErrors(fields);
        setError(null);
        queueMicrotask(() => focusFirstInvalid(formRef.current));
      } else {
        setError(caught instanceof Error ? caught.message : "Could not save the customer.");
      }
    } finally {
      setBusy(false);
    }
  };

  const channel = (kind: "phone" | "email") =>
    reach ? (kind === "phone" ? phone.trim() || "Needs a phone number" : email.trim() || "Needs an email address") : "Needs AxizReach";

  const titleId = "customer-modal-title";
  const subtitleId = "customer-modal-subtitle";

  return (
    <CustomerModalShell
      labelledBy={titleId}
      describedBy={subtitleId}
      onClose={requestClose}
      header={
        <CustomerModalHeader
          titleId={titleId}
          subtitleId={subtitleId}
          mode={mode}
          code={customer?.code}
          onClose={requestClose}
        />
      }
      tabs={<CustomerModalTabs value={tab} onChange={setTab} />}
      footer={
        <CustomerModalFooter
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
              <CustomerSection icon={Building2} title="Customer details">
                <div role="group" aria-label="Customer type" className="inline-flex w-full rounded-full bg-zinc-100 p-1 dark:bg-zinc-800">
                  {typeOptions.map((option) => (
                    <button
                      key={option.value}
                      type="button"
                      aria-pressed={customerType === option.value}
                      onClick={() => {
                        setCustomerType(option.value);
                        markDirty();
                      }}
                      className={`box-border inline-flex h-10 flex-1 items-center justify-center rounded-full px-3 text-sm font-semibold ${
                        customerType === option.value ? "bg-accent text-white" : "text-zinc-600 dark:text-zinc-300"
                      }`}
                    >
                      {option.label}
                    </button>
                  ))}
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <CustomerField label="Contact name" required error={errors.name}>
                    <CustomerTextInput
                      invalid={Boolean(errors.name)}
                      maxLength={120}
                      value={name}
                      onChange={(event) => {
                        setName(event.target.value);
                        markDirty();
                        setErrors((current) => ({
                          ...current,
                          name: customerFieldErrors({ ...draft(), name: event.target.value }).name ?? "",
                        }));
                      }}
                    />
                  </CustomerField>
                  <CustomerField label="Company name" error={errors.company}>
                    <CustomerTextInput
                      invalid={Boolean(errors.company)}
                      maxLength={160}
                      placeholder={wholesale ? "Registered trading name" : "Optional"}
                      value={company}
                      onChange={(event) => {
                        setCompany(event.target.value);
                        markDirty();
                      }}
                    />
                  </CustomerField>
                </div>
                <div className="flex h-11 items-center justify-between gap-3 rounded-xl border border-zinc-200 px-3 dark:border-zinc-700">
                  <span className="text-sm font-medium text-zinc-700 dark:text-zinc-200">Status</span>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={active}
                    aria-label={active ? "Active" : "Inactive"}
                    onClick={() => {
                      setActive(!active);
                      markDirty();
                    }}
                    className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors ${
                      active ? "bg-emerald-500" : "bg-zinc-300 dark:bg-zinc-600"
                    }`}
                  >
                    <span
                      className={`inline-block h-5 w-5 rounded-full bg-white shadow transition-transform ${
                        active ? "translate-x-6" : "translate-x-1"
                      }`}
                    />
                  </button>
                  <span className={`text-xs font-semibold ${active ? "text-emerald-700 dark:text-emerald-300" : "text-zinc-500"}`}>
                    {active ? "Active" : "Inactive"}
                  </span>
                </div>
              </CustomerSection>

              <CustomerSection icon={UserRound} title="Contact information">
                <div className="grid gap-3 sm:grid-cols-2">
                  <PhoneField
                    label="Phone"
                    value={phone}
                    error={errors.phone}
                    required={consent.whatsapp_opt_in || consent.sms_opt_in || consent.marketing_whatsapp_opt_in || consent.marketing_sms_opt_in}
                    onChange={(next) => {
                      setPhone(next);
                      markDirty();
                      setErrors((current) => ({ ...current, phone: customerFieldErrors({ ...draft(), phone: next }).phone ?? "" }));
                    }}
                  />
                  <CustomerField
                    label="Email"
                    required={consent.email_opt_in || consent.marketing_email_opt_in}
                    error={errors.email}
                  >
                    <CustomerTextInput
                      type="email"
                      invalid={Boolean(errors.email)}
                      maxLength={254}
                      value={email}
                      onChange={(event) => {
                        setEmail(event.target.value);
                        markDirty();
                        setErrors((current) => ({
                          ...current,
                          email: customerFieldErrors({ ...draft(), email: event.target.value }).email ?? "",
                        }));
                      }}
                    />
                  </CustomerField>
                </div>
              </CustomerSection>
            </div>

            <div className="space-y-3">
              <CustomerSection icon={MapPin} title="Address">
                <CustomerField label="Street, building, area" error={errors.address}>
                  <CustomerTextInput
                    invalid={Boolean(errors.address)}
                    maxLength={255}
                    value={address}
                    onChange={(event) => {
                      setAddress(event.target.value);
                      markDirty();
                    }}
                  />
                </CustomerField>
                <div className="grid gap-3 sm:grid-cols-2">
                  <CustomerField label="City">
                    <CustomerTextInput
                      maxLength={120}
                      placeholder="e.g. Dubai"
                      value={city}
                      onChange={(event) => {
                        setCity(event.target.value);
                        markDirty();
                      }}
                    />
                  </CustomerField>
                  <CustomerField label="Emirate / State">
                    {uae ? (
                      <select
                        className={customerInputClass()}
                        value={state}
                        onChange={(event) => {
                          setState(event.target.value);
                          markDirty();
                        }}
                      >
                        <option value="">Select</option>
                        {UAE_EMIRATES.map((emirate) => (
                          <option key={emirate} value={emirate}>
                            {emirate}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <CustomerTextInput
                        maxLength={120}
                        value={state}
                        onChange={(event) => {
                          setState(event.target.value);
                          markDirty();
                        }}
                      />
                    )}
                  </CustomerField>
                  <CustomerField label="Country">
                    <select
                      className={customerInputClass()}
                      value={country}
                      onChange={(event) => {
                        setCountry(event.target.value);
                        setState("");
                        markDirty();
                      }}
                    >
                      <option value="United Arab Emirates">United Arab Emirates</option>
                      <option value="Saudi Arabia">Saudi Arabia</option>
                      <option value="Other">Other</option>
                    </select>
                  </CustomerField>
                </div>
              </CustomerSection>

              <CustomerSection icon={Shirt} title="Profile extras">
                <div className="grid gap-3 sm:grid-cols-2">
                  <CustomerField label="Birthday">
                    <AxizDatePicker
                      aria-label="Birthday"
                      value={birthday}
                      onChange={(event) => {
                        setBirthday(event.target.value);
                        markDirty();
                      }}
                    />
                  </CustomerField>
                  <CustomerField label="Gender">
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
                      onChange={(value) => {
                        setGender(value);
                        markDirty();
                      }}
                    />
                  </CustomerField>
                  <CustomerField label="Tops size">
                    <CustomerTextInput
                      value={tops}
                      onChange={(event) => {
                        setTops(event.target.value);
                        markDirty();
                      }}
                    />
                  </CustomerField>
                  <CustomerField label="Bottoms size">
                    <CustomerTextInput
                      value={bottoms}
                      onChange={(event) => {
                        setBottoms(event.target.value);
                        markDirty();
                      }}
                    />
                  </CustomerField>
                </div>
              </CustomerSection>
            </div>
          </div>
        ) : null}

        {tab === "commercial" ? (
          <CustomerSection icon={Layers} title="Credit & pricing">
            <div className="grid gap-3 sm:grid-cols-2">
              <CustomerField label="Customer group" hint="Shares the group's tier, discount and price lists.">
                <Select
                  aria-label="Customer group"
                  value={groupId}
                  options={[{ value: "", label: "No group" }, ...groups.map((group) => ({ value: group.id, label: group.name }))]}
                  onChange={(value) => {
                    setGroupId(value);
                    markDirty();
                  }}
                />
              </CustomerField>
              {wholesale ? (
                <>
                  <CustomerField label="Price tier">
                    <Select
                      aria-label="Price tier"
                      value={tier}
                      options={PRICE_TIERS.map((value) => ({ value, label: PRICE_TIER_LABELS[value] }))}
                      onChange={(value) => {
                        setTier(value as PriceTier);
                        markDirty();
                      }}
                    />
                  </CustomerField>
                  <CustomerField label="Payment terms">
                    <Select
                      aria-label="Payment terms"
                      value={terms}
                      options={termOptions}
                      onChange={(value) => {
                        setTerms(value as PaymentTerms);
                        markDirty();
                      }}
                    />
                  </CustomerField>
                  <CustomerField label={`Credit limit (${currency})`} required error={errors.limit}>
                    <CustomerTextInput
                      inputMode="decimal"
                      invalid={Boolean(errors.limit)}
                      value={limit}
                      onChange={(event) => {
                        setLimit(event.target.value);
                        markDirty();
                        setErrors((current) => ({
                          ...current,
                          limit: customerFieldErrors({ ...draft(), limit: event.target.value }).limit ?? "",
                        }));
                      }}
                    />
                  </CustomerField>
                </>
              ) : (
                <p className="sm:col-span-2 text-xs text-zinc-500">
                  Switch to Wholesale (B2B) on the General tab to set price tier, payment terms, and credit limit.
                </p>
              )}
            </div>
          </CustomerSection>
        ) : null}

        {tab === "tax" ? (
          <CustomerSection icon={FileText} title="Tax & compliance">
            <div className="grid gap-3 sm:grid-cols-2">
              <CustomerField label="TRN / VAT number" hint="Printed on quotations and statements." error={errors.trn}>
                <CustomerTextInput
                  invalid={Boolean(errors.trn)}
                  maxLength={32}
                  value={trn}
                  onChange={(event) => {
                    setTrn(event.target.value);
                    markDirty();
                  }}
                />
              </CustomerField>
              <CustomerField label="VAT treatment" hint="Zero-rated and exempt customers pay no VAT on standard-rated items.">
                <Select
                  aria-label="VAT treatment"
                  value={treatment}
                  options={(Object.keys(TAX_TREATMENT_LABELS) as TaxTreatment[]).map((value) => ({
                    value,
                    label: TAX_TREATMENT_LABELS[value],
                  }))}
                  onChange={(value) => {
                    setTreatment(value as TaxTreatment);
                    markDirty();
                  }}
                />
              </CustomerField>
              {treatment === "STANDARD" ? null : (
                <>
                  <CustomerField label="Certificate / evidence ref">
                    <CustomerTextInput
                      maxLength={64}
                      placeholder="Export declaration or exemption certificate"
                      value={certificate}
                      onChange={(event) => {
                        setCertificate(event.target.value);
                        markDirty();
                      }}
                    />
                  </CustomerField>
                  <CustomerField label="Certificate expires" hint="After this date sales fall back to standard VAT.">
                    <AxizDatePicker
                      aria-label="Certificate expires"
                      value={certificateExpiry}
                      onChange={(event) => {
                        setCertificateExpiry(event.target.value);
                        markDirty();
                      }}
                    />
                  </CustomerField>
                </>
              )}
            </div>
          </CustomerSection>
        ) : null}

        {tab === "notes" ? (
          <div className="space-y-3">
            <CustomerSection icon={MessageSquare} title="Notes & tags">
              <div className="grid gap-3 sm:grid-cols-2">
                <CustomerField label="Tags" error={errors.tags} hint="Comma-separated labels.">
                  <CustomerTextInput
                    invalid={Boolean(errors.tags)}
                    placeholder="vip, denim"
                    value={tags}
                    onChange={(event) => {
                      setTags(event.target.value);
                      markDirty();
                    }}
                  />
                </CustomerField>
                <CustomerField label="Internal notes" error={errors.notes}>
                  <textarea
                    className={`${customerInputClass(Boolean(errors.notes))} min-h-[88px] py-2`}
                    maxLength={500}
                    value={notes}
                    onChange={(event) => {
                      setNotes(event.target.value);
                      markDirty();
                    }}
                  />
                </CustomerField>
              </div>
            </CustomerSection>
            <CustomerSection icon={MessageSquare} title="Receipts and statements">
              <p className="text-xs text-zinc-500">
                Essential messages go only to channels the customer agreed to. This does not allow marketing.
              </p>
              <div className="grid gap-3 md:grid-cols-3">
                <ChannelToggle
                  label="WhatsApp"
                  description={channel("phone")}
                  checked={consent.whatsapp_opt_in}
                  disabled={!reach}
                  invalid={Boolean(errors.whatsapp_opt_in)}
                  onChange={(value) => {
                    setConsent((current) => ({ ...current, whatsapp_opt_in: value }));
                    markDirty();
                  }}
                />
                <ChannelToggle
                  label="SMS"
                  description={channel("phone")}
                  checked={consent.sms_opt_in}
                  disabled={!reach}
                  invalid={Boolean(errors.sms_opt_in)}
                  onChange={(value) => {
                    setConsent((current) => ({ ...current, sms_opt_in: value }));
                    markDirty();
                  }}
                />
                <ChannelToggle
                  label="Email"
                  description={channel("email")}
                  checked={consent.email_opt_in}
                  disabled={!reach}
                  invalid={Boolean(errors.email_opt_in)}
                  onChange={(value) => {
                    setConsent((current) => ({ ...current, email_opt_in: value }));
                    markDirty();
                  }}
                />
              </div>
            </CustomerSection>
            <CustomerSection icon={MessageSquare} title="Marketing">
              <p className="text-xs text-zinc-500">
                Campaigns and promotions need this consent as well. AxizReach is required to send them.
              </p>
              <div className="grid gap-3 md:grid-cols-3">
                <ChannelToggle
                  label="WhatsApp"
                  description={channel("phone")}
                  checked={consent.marketing_whatsapp_opt_in}
                  disabled={!reach}
                  invalid={Boolean(errors.marketing_whatsapp_opt_in)}
                  onChange={(value) => {
                    setConsent((current) => ({ ...current, marketing_whatsapp_opt_in: value }));
                    markDirty();
                  }}
                />
                <ChannelToggle
                  label="SMS"
                  description={channel("phone")}
                  checked={consent.marketing_sms_opt_in}
                  disabled={!reach}
                  invalid={Boolean(errors.marketing_sms_opt_in)}
                  onChange={(value) => {
                    setConsent((current) => ({ ...current, marketing_sms_opt_in: value }));
                    markDirty();
                  }}
                />
                <ChannelToggle
                  label="Email"
                  description={channel("email")}
                  checked={consent.marketing_email_opt_in}
                  disabled={!reach}
                  invalid={Boolean(errors.marketing_email_opt_in)}
                  onChange={(value) => {
                    setConsent((current) => ({ ...current, marketing_email_opt_in: value }));
                    markDirty();
                  }}
                />
              </div>
            </CustomerSection>
          </div>
        ) : null}

        {error ? <p className="text-sm font-medium text-red-700 dark:text-red-300">{error}</p> : null}
      </div>
    </CustomerModalShell>
  );
}
