import { PhoneField, emailError, moneyError, phoneError, requiredError } from "@ai-pos/ui";
import {
  Capability,
  PAYMENT_TERMS_LABELS,
  PRICE_TIER_LABELS,
  PRICE_TIERS,
  TAX_TREATMENT_LABELS,
  type Customer,
  type CustomerGroup,
  type CustomerType,
  type PaymentTerms,
  type PriceTier,
  type TaxTreatment,
} from "@ai-pos/shared-types";
import {
  Building2,
  FileText,
  Layers,
  MapPin,
  MessageSquare,
  Shirt,
  UserRound,
  type LucideIcon,
} from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { ErrorNote, GhostButton, PrimaryButton, SelectField, TextField } from "../../components/ui/Field";
import { Modal } from "../../components/ui/Modal";
import { Toggle } from "../../components/ui/Toggle";
import { useCapability } from "../../lib/capabilities";
import { priceListsApi } from "../inventory/priceListsApi";
import { fieldErrors, useInvalidFocus, type FieldErrors } from "../inventory/formErrors";
import { centsText, customersApi, message, toCents } from "./api";

type CustomerModalTab = "general" | "commercial" | "tax" | "notes";

const CUSTOMER_TABS: { id: CustomerModalTab; label: string }[] = [
  { id: "general", label: "General" },
  { id: "commercial", label: "Commercial" },
  { id: "tax", label: "Tax & Compliance" },
  { id: "notes", label: "Notes & Prefs" },
];

const TAB_ICONS: Record<CustomerModalTab, LucideIcon> = {
  general: UserRound,
  commercial: Layers,
  tax: FileText,
  notes: MessageSquare,
};

const UAE_EMIRATES = [
  "Abu Dhabi",
  "Dubai",
  "Sharjah",
  "Ajman",
  "Umm Al Quwain",
  "Ras Al Khaimah",
  "Fujairah",
] as const;

const typeOptions = [
  { value: "WHOLESALE" as const, label: "Wholesale (B2B)" },
  { value: "RETAIL" as const, label: "Retail / walk-in" },
];

const termOptions = (Object.keys(PAYMENT_TERMS_LABELS) as PaymentTerms[]).map((value) => ({
  value,
  label: PAYMENT_TERMS_LABELS[value],
}));

const PHONE_LIKE = /^[+\d][\d\s()-]{5,}$/;
const selectClass = "box-border h-11 w-full rounded-xl border border-line bg-white px-3 text-sm";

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

interface CustomerFormModalProps {
  customer: Customer | null;
  currency: string;
  onClose: () => void;
  onSaved: (customer: Customer, options?: { addAnother?: boolean }) => void;
  prefill?: string;
}

export function CustomerFormModal({ customer, currency, onClose, onSaved, prefill = "" }: CustomerFormModalProps) {
  const reach = useCapability(Capability.AxizReach);
  const editing = customer !== null;
  const mode = editing ? "edit" : "create";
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
  const focusInvalid = useInvalidFocus(formRef);
  const wholesale = customerType === "WHOLESALE";
  const uae = country.trim().toLowerCase().includes("arab emirates");

  const problems = (): FieldErrors => {
    const next: FieldErrors = {};
    const nameProblem = requiredError(name, "the contact name");
    if (nameProblem) next.name = nameProblem;
    const phoneNeeded =
      consent.whatsapp_opt_in || consent.sms_opt_in || consent.marketing_whatsapp_opt_in || consent.marketing_sms_opt_in;
    const phoneProblem = phoneError(phone, phoneNeeded);
    if (phoneProblem) next.phone = phoneProblem;
    const emailProblem = emailError(email, consent.email_opt_in || consent.marketing_email_opt_in);
    if (emailProblem) next.email = emailProblem;
    if (wholesale) {
      const limitProblem = moneyError(limit, "the credit limit");
      if (limitProblem) next.limit = limitProblem;
    }
    return next;
  };

  const show = (next: FieldErrors) => {
    setErrors(next);
    if (Object.keys(next).length > 0) focusInvalid();
  };

  useEffect(() => {
    void priceListsApi.groups().then(setGroups).catch(() => undefined);
  }, []);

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
    const next = problems();
    if (Object.keys(next).length > 0) {
      show(next);
      setError(Object.values(next)[0] ?? "Check the highlighted fields.");
      if (next.name || next.phone || next.email) setTab("general");
      else if (next.limit) setTab("commercial");
      focusInvalid();
      return;
    }
    const limitCents = wholesale ? (toCents(limit) ?? 0) : 0;
    const body = {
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
      price_tier: wholesale ? tier : ("RETAIL" as PriceTier),
      payment_terms: wholesale ? terms : ("DUE_ON_RECEIPT" as PaymentTerms),
      credit_limit_cents: limitCents,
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
      const saved = editing ? await customersApi.update(customer.id, body) : await customersApi.create(body);
      setDirty(false);
      if (!editing && addAnother) {
        onSaved(saved, { addAnother: true });
        resetCreateForm();
      } else {
        onSaved(saved);
      }
    } catch (caught) {
      const fields = fieldErrors(caught);
      if (Object.keys(fields).length > 0) show(fields);
      setError(Object.keys(fields).length > 0 ? null : message(caught, "Could not save the customer."));
    } finally {
      setBusy(false);
    }
  };

  const channelPhone = reach ? phone.trim() || "Needs a phone number" : "Needs AxizReach";
  const channelEmail = reach ? email.trim() || "Needs an email address" : "Needs AxizReach";

  return (
    <Modal
      title={mode === "edit" ? "Edit Customer" : "Add Customer"}
      subtitle={
        mode === "edit" && customer
          ? customer.code
          : "Customer profile, contact, tax, credit, and messaging preferences."
      }
      onClose={requestClose}
      width="xl"
      headerExtra={
        <div role="tablist" aria-label="Customer sections" className="mt-3 flex gap-1 overflow-x-auto border-b border-line">
          {CUSTOMER_TABS.map((item) => {
            const activeTab = tab === item.id;
            const Icon = TAB_ICONS[item.id];
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={activeTab}
                onClick={() => setTab(item.id)}
                className={`box-border inline-flex h-11 shrink-0 items-center gap-1.5 border-b-2 px-3 text-sm font-semibold ${
                  activeTab ? "border-accent text-accent" : "border-transparent text-charcoal/50 hover:text-charcoal"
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
              Add another customer
            </label>
          ) : (
            <span />
          )}
          <div className="flex flex-row flex-nowrap items-center justify-end gap-2">
            <GhostButton onClick={requestClose}>Cancel</GhostButton>
            <PrimaryButton disabled={busy} onClick={() => void save()}>
              {busy ? "Saving…" : mode === "edit" ? "Save Customer" : "Add Customer"}
            </PrimaryButton>
          </div>
        </div>
      }
    >
      <div ref={formRef} className="space-y-3">
        {tab === "general" ? (
          <div className="grid gap-3 lg:grid-cols-2">
            <div className="space-y-3">
              <Section icon={Building2} title="Customer details">
                <div role="group" aria-label="Customer type" className="inline-flex w-full rounded-full bg-surface p-1">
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
                        customerType === option.value ? "bg-accent text-white" : "text-charcoal/70"
                      }`}
                    >
                      {option.label}
                    </button>
                  ))}
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <TextField
                    label="Contact name"
                    required
                    value={name}
                    error={errors.name}
                    onChange={(event) => {
                      setName(event.target.value);
                      markDirty();
                      setErrors((current) => ({ ...current, name: requiredError(event.target.value, "the contact name") ?? "" }));
                    }}
                  />
                  <TextField
                    label="Company name"
                    value={company}
                    placeholder={wholesale ? "Registered trading name" : "Optional"}
                    onChange={(event) => {
                      setCompany(event.target.value);
                      markDirty();
                    }}
                  />
                </div>
                <Toggle
                  checked={active}
                  onChange={(value) => {
                    setActive(value);
                    markDirty();
                  }}
                  label="Active"
                  description="Inactive accounts disappear from registers."
                />
              </Section>
              <Section icon={UserRound} title="Contact information">
                <div className="grid gap-3 sm:grid-cols-2">
                  <PhoneField
                    label="Phone"
                    value={phone}
                    error={errors.phone}
                    required={
                      consent.whatsapp_opt_in ||
                      consent.sms_opt_in ||
                      consent.marketing_whatsapp_opt_in ||
                      consent.marketing_sms_opt_in
                    }
                    onChange={(next) => {
                      setPhone(next);
                      markDirty();
                      const needed =
                        consent.whatsapp_opt_in ||
                        consent.sms_opt_in ||
                        consent.marketing_whatsapp_opt_in ||
                        consent.marketing_sms_opt_in;
                      setErrors((current) => ({ ...current, phone: phoneError(next, needed) ?? "" }));
                    }}
                  />
                  <TextField
                    label="Email"
                    type="email"
                    value={email}
                    required={consent.email_opt_in || consent.marketing_email_opt_in}
                    error={errors.email}
                    onChange={(event) => {
                      setEmail(event.target.value);
                      markDirty();
                      setErrors((current) => ({
                        ...current,
                        email: emailError(event.target.value, consent.email_opt_in || consent.marketing_email_opt_in) ?? "",
                      }));
                    }}
                  />
                </div>
              </Section>
            </div>
            <div className="space-y-3">
              <Section icon={MapPin} title="Address">
                <TextField
                  label="Street, building, area"
                  value={address}
                  onChange={(event) => {
                    setAddress(event.target.value);
                    markDirty();
                  }}
                />
                <div className="grid gap-3 sm:grid-cols-2">
                  <TextField
                    label="City"
                    value={city}
                    placeholder="e.g. Dubai"
                    onChange={(event) => {
                      setCity(event.target.value);
                      markDirty();
                    }}
                  />
                  {uae ? (
                    <label className="block text-sm">
                      <span className="mb-1 block text-xs font-semibold text-charcoal/70">Emirate / State</span>
                      <select
                        className={selectClass}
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
                    </label>
                  ) : (
                    <TextField
                      label="Emirate / State"
                      value={state}
                      onChange={(event) => {
                        setState(event.target.value);
                        markDirty();
                      }}
                    />
                  )}
                  <label className="block text-sm">
                    <span className="mb-1 block text-xs font-semibold text-charcoal/70">Country</span>
                    <select
                      className={selectClass}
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
                  </label>
                </div>
              </Section>
              <Section icon={Shirt} title="Profile extras">
                <div className="grid gap-3 sm:grid-cols-2">
                  <TextField
                    label="Birthday"
                    type="date"
                    value={birthday}
                    onChange={(event) => {
                      setBirthday(event.target.value);
                      markDirty();
                    }}
                  />
                  <SelectField
                    label="Gender"
                    value={gender}
                    placeholder="Not set"
                    options={[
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
                  <TextField
                    label="Tops size"
                    value={tops}
                    onChange={(event) => {
                      setTops(event.target.value);
                      markDirty();
                    }}
                  />
                  <TextField
                    label="Bottoms size"
                    value={bottoms}
                    onChange={(event) => {
                      setBottoms(event.target.value);
                      markDirty();
                    }}
                  />
                </div>
              </Section>
            </div>
          </div>
        ) : null}

        {tab === "commercial" ? (
          <Section icon={Layers} title="Credit & pricing">
            <div className="grid gap-3 sm:grid-cols-2">
              <SelectField
                label="Customer group"
                hint="Shares the group's tier, discount and price lists."
                value={groupId}
                options={[{ value: "", label: "No group" }, ...groups.map((group) => ({ value: group.id, label: group.name }))]}
                onChange={(value) => {
                  setGroupId(value);
                  markDirty();
                }}
              />
              {wholesale ? (
                <>
                  <SelectField
                    label="Price tier"
                    value={tier}
                    options={PRICE_TIERS.map((value) => ({ value, label: PRICE_TIER_LABELS[value] }))}
                    onChange={(value) => {
                      setTier(value as PriceTier);
                      markDirty();
                    }}
                  />
                  <SelectField
                    label="Payment terms"
                    value={terms}
                    options={termOptions}
                    onChange={(value) => {
                      setTerms(value as PaymentTerms);
                      markDirty();
                    }}
                  />
                  <TextField
                    label={`Credit limit (${currency})`}
                    required
                    inputMode="decimal"
                    value={limit}
                    error={errors.limit}
                    onChange={(event) => {
                      setLimit(event.target.value);
                      markDirty();
                      setErrors((current) => ({ ...current, limit: moneyError(event.target.value, "the credit limit") ?? "" }));
                    }}
                  />
                </>
              ) : (
                <p className="sm:col-span-2 text-xs text-charcoal/50">
                  Switch to Wholesale (B2B) on the General tab to set price tier, payment terms, and credit limit.
                </p>
              )}
            </div>
          </Section>
        ) : null}

        {tab === "tax" ? (
          <Section icon={FileText} title="Tax & compliance">
            <div className="grid gap-3 sm:grid-cols-2">
              <TextField
                label="TRN / VAT number"
                value={trn}
                hint="Printed on quotations and statements."
                onChange={(event) => {
                  setTrn(event.target.value);
                  markDirty();
                }}
              />
              <SelectField
                label="VAT treatment"
                hint="Zero-rated and exempt customers pay no VAT on standard-rated items."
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
              {treatment === "STANDARD" ? null : (
                <>
                  <TextField
                    label="Certificate / evidence ref"
                    value={certificate}
                    maxLength={64}
                    placeholder="Export declaration or exemption certificate"
                    onChange={(event) => {
                      setCertificate(event.target.value);
                      markDirty();
                    }}
                  />
                  <TextField
                    label="Certificate expires"
                    type="date"
                    value={certificateExpiry}
                    hint="After this date sales fall back to standard VAT."
                    onChange={(event) => {
                      setCertificateExpiry(event.target.value);
                      markDirty();
                    }}
                  />
                </>
              )}
            </div>
          </Section>
        ) : null}

        {tab === "notes" ? (
          <div className="space-y-3">
            <Section icon={MessageSquare} title="Notes & tags">
              <div className="grid gap-3 sm:grid-cols-2">
                <TextField
                  label="Tags"
                  value={tags}
                  placeholder="vip, denim"
                  onChange={(event) => {
                    setTags(event.target.value);
                    markDirty();
                  }}
                />
                <label className="block text-sm">
                  <span className="mb-1 block text-xs font-semibold text-charcoal/70">Internal notes</span>
                  <textarea
                    className="box-border min-h-[88px] w-full rounded-xl border border-line bg-white px-3 py-2 text-sm"
                    maxLength={500}
                    value={notes}
                    onChange={(event) => {
                      setNotes(event.target.value);
                      markDirty();
                    }}
                  />
                </label>
              </div>
            </Section>
            <Section icon={MessageSquare} title="Receipts and statements">
              <p className="text-xs text-charcoal/60">
                Essential messages go only to channels the customer agreed to. This does not allow marketing.
              </p>
              <div className="grid gap-3 md:grid-cols-3">
                <Toggle
                  label="WhatsApp"
                  description={channelPhone}
                  checked={consent.whatsapp_opt_in}
                  disabled={!reach}
                  onChange={(value) => {
                    setConsent((current) => ({ ...current, whatsapp_opt_in: value }));
                    markDirty();
                  }}
                />
                <Toggle
                  label="SMS"
                  description={channelPhone}
                  checked={consent.sms_opt_in}
                  disabled={!reach}
                  onChange={(value) => {
                    setConsent((current) => ({ ...current, sms_opt_in: value }));
                    markDirty();
                  }}
                />
                <Toggle
                  label="Email"
                  description={channelEmail}
                  checked={consent.email_opt_in}
                  disabled={!reach}
                  onChange={(value) => {
                    setConsent((current) => ({ ...current, email_opt_in: value }));
                    markDirty();
                  }}
                />
              </div>
            </Section>
            <Section icon={MessageSquare} title="Marketing">
              <p className="text-xs text-charcoal/60">
                Campaigns and promotions need this consent as well. AxizReach is required to send them.
              </p>
              <div className="grid gap-3 md:grid-cols-3">
                <Toggle
                  label="WhatsApp"
                  description={channelPhone}
                  checked={consent.marketing_whatsapp_opt_in}
                  disabled={!reach}
                  onChange={(value) => {
                    setConsent((current) => ({ ...current, marketing_whatsapp_opt_in: value }));
                    markDirty();
                  }}
                />
                <Toggle
                  label="SMS"
                  description={channelPhone}
                  checked={consent.marketing_sms_opt_in}
                  disabled={!reach}
                  onChange={(value) => {
                    setConsent((current) => ({ ...current, marketing_sms_opt_in: value }));
                    markDirty();
                  }}
                />
                <Toggle
                  label="Email"
                  description={channelEmail}
                  checked={consent.marketing_email_opt_in}
                  disabled={!reach}
                  onChange={(value) => {
                    setConsent((current) => ({ ...current, marketing_email_opt_in: value }));
                    markDirty();
                  }}
                />
              </div>
            </Section>
          </div>
        ) : null}

        <ErrorNote message={error} />
      </div>
    </Modal>
  );
}
