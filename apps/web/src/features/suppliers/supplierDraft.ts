import type { Supplier, SupplierBalance, SupplierCreate, SupplierEntityType, SupplierUpdate } from "@ai-pos/shared-types";
import { emailError, lengthError, phoneError, type FieldErrors } from "@ai-pos/ui";

export type SupplierModalTab = "general" | "commercial" | "tax" | "notes";

export const SUPPLIER_TABS: { id: SupplierModalTab; label: string }[] = [
  { id: "general", label: "General" },
  { id: "commercial", label: "Commercial" },
  { id: "tax", label: "Tax & Compliance" },
  { id: "notes", label: "Notes & Files" },
];

export const UAE_EMIRATES = [
  "Abu Dhabi",
  "Dubai",
  "Sharjah",
  "Ajman",
  "Umm Al Quwain",
  "Ras Al Khaimah",
  "Fujairah",
] as const;

export const SUPPLIER_CATEGORY_OPTIONS = [
  "Goods",
  "Services",
  "Logistics",
  "Packaging",
  "Utilities",
  "Other",
] as const;

export const PAYMENT_TERM_PRESETS: { days: number; label: string }[] = [
  { days: 0, label: "Due on receipt" },
  { days: 15, label: "Net 15" },
  { days: 30, label: "Net (Due in 30 days)" },
  { days: 45, label: "Net 45" },
  { days: 60, label: "Net 60" },
];

export interface SupplierDraft {
  name: string;
  code: string;
  entityType: SupplierEntityType;
  tradingName: string;
  contactName: string;
  contactPosition: string;
  phone: string;
  email: string;
  website: string;
  address: string;
  city: string;
  state: string;
  country: string;
  trn: string;
  terms: string;
  creditLimit: string;
  category: string;
  notes: string;
  isActive: boolean;
  leadTimeDays: string;
  moq: string;
  packSize: string;
  vatRegistered: boolean;
}

function toCents(value: string): number | null {
  const trimmed = value.trim().replace(/,/g, "");
  if (trimmed === "") return 0;
  if (!/^\d+(\.\d{1,2})?$/.test(trimmed)) return null;
  return Math.round(Number(trimmed) * 100);
}

function centsText(cents: number): string {
  return (cents / 100).toFixed(2);
}

export function emptySupplierDraft(): SupplierDraft {
  return {
    name: "",
    code: "",
    entityType: "COMPANY",
    tradingName: "",
    contactName: "",
    contactPosition: "",
    phone: "",
    email: "",
    website: "",
    address: "",
    city: "",
    state: "",
    country: "United Arab Emirates",
    trn: "",
    terms: "30",
    creditLimit: "0.00",
    category: "",
    notes: "",
    isActive: true,
    leadTimeDays: "7",
    moq: "1",
    packSize: "1",
    vatRegistered: false,
  };
}

export function draftFromSupplier(row: Supplier | SupplierBalance): SupplierDraft {
  const trn = row.trn ?? "";
  const vatRegistered = row.vat_registered != null ? Boolean(row.vat_registered) : Boolean(trn);
  return {
    name: row.name,
    code: row.code,
    entityType: row.entity_type === "INDIVIDUAL" ? "INDIVIDUAL" : "COMPANY",
    tradingName: row.trading_name ?? "",
    contactName: row.contact_name ?? "",
    contactPosition: row.contact_position ?? "",
    phone: row.phone ?? "",
    email: row.email ?? "",
    website: row.website ?? "",
    address: row.address ?? "",
    city: row.city ?? "",
    state: row.state ?? "",
    country: row.country?.trim() || "United Arab Emirates",
    trn,
    terms: String(row.payment_terms_days ?? 30),
    creditLimit: centsText(row.credit_limit_cents ?? 0),
    category: row.category ?? "",
    notes: row.notes ?? "",
    isActive: row.is_active !== false,
    leadTimeDays: String(row.lead_time_days ?? 7),
    moq: String(row.moq ?? 1),
    packSize: String(row.pack_size ?? 1),
    vatRegistered,
  };
}

export function supplierDraftErrors(draft: SupplierDraft): FieldErrors {
  const next: FieldErrors = {};
  const nameProblem = lengthError(draft.name, "Name", 2, 120);
  if (nameProblem) next.name = draft.name.trim() === "" ? "Enter the supplier's name." : nameProblem;
  if (draft.tradingName.trim().length > 160) next.tradingName = "Use 160 characters or fewer.";
  if (draft.contactName.trim().length > 120) next.contactName = "Use 120 characters or fewer.";
  if (draft.contactPosition.trim().length > 120) next.contactPosition = "Use 120 characters or fewer.";
  if (draft.website.trim().length > 255) next.website = "Use 255 characters or fewer.";
  if (draft.address.trim().length > 255) next.address = "Use 255 characters or fewer.";
  if (draft.city.trim().length > 120) next.city = "Use 120 characters or fewer.";
  if (draft.state.trim().length > 120) next.state = "Use 120 characters or fewer.";
  if (draft.country.trim().length > 120) next.country = "Use 120 characters or fewer.";
  if (draft.category.trim().length > 80) next.category = "Use 80 characters or fewer.";
  if (draft.notes.trim().length > 500) next.notes = "Use 500 characters or fewer.";
  const phoneProblem = phoneError(draft.phone);
  if (phoneProblem) next.phone = phoneProblem;
  const emailProblem = emailError(draft.email);
  if (emailProblem) next.email = emailProblem;
  const trnDigits = draft.trn.replace(/\D/g, "");
  if (draft.vatRegistered && !trnDigits) next.trn = "Enter the supplier tax registration number.";
  if (trnDigits && trnDigits.length !== 15) next.trn = "TRN must be 15 digits when provided.";
  const terms = Number(draft.terms);
  if (!Number.isFinite(terms) || terms < 0 || terms > 365) next.terms = "Enter credit terms between 0 and 365 days.";
  if (toCents(draft.creditLimit) === null) next.creditLimit = "Enter a valid credit limit amount.";
  const lead = Number(draft.leadTimeDays);
  if (!Number.isFinite(lead) || lead < 0 || lead > 365) next.leadTimeDays = "Enter lead time between 0 and 365 days.";
  const moq = Number(draft.moq);
  if (!Number.isFinite(moq) || moq < 1) next.moq = "Minimum order quantity must be at least 1.";
  const pack = Number(draft.packSize);
  if (!Number.isFinite(pack) || pack < 1) next.packSize = "Pack size must be at least 1.";
  return next;
}

export function toSupplierCreate(draft: SupplierDraft): SupplierCreate {
  const trnDigits = draft.trn.replace(/\D/g, "");
  return {
    name: draft.name.trim(),
    entity_type: draft.entityType,
    trading_name: draft.tradingName.trim() || null,
    contact_name: draft.contactName.trim() || null,
    contact_position: draft.contactPosition.trim() || null,
    phone: draft.phone.trim() || null,
    email: draft.email.trim() || null,
    website: draft.website.trim() || null,
    address: draft.address.trim() || null,
    city: draft.city.trim() || null,
    state: draft.state.trim() || null,
    country: draft.country.trim() || null,
    trn: draft.vatRegistered ? trnDigits || null : null,
    vat_registered: draft.vatRegistered,
    payment_terms_days: Number(draft.terms) || 0,
    credit_limit_cents: toCents(draft.creditLimit) ?? 0,
    category: draft.category.trim() || null,
    notes: draft.notes.trim() || null,
    is_active: draft.isActive,
    lead_time_days: Number(draft.leadTimeDays) || 0,
    moq: Number(draft.moq) || 1,
    pack_size: Number(draft.packSize) || 1,
  };
}

export function toSupplierUpdate(draft: SupplierDraft): SupplierUpdate {
  const created = toSupplierCreate(draft);
  return {
    name: created.name,
    entity_type: created.entity_type,
    trading_name: created.trading_name,
    contact_name: created.contact_name,
    contact_position: created.contact_position,
    phone: created.phone,
    email: created.email,
    website: created.website,
    address: created.address,
    city: created.city,
    state: created.state,
    country: created.country,
    trn: created.trn,
    vat_registered: created.vat_registered,
    payment_terms_days: created.payment_terms_days ?? 0,
    credit_limit_cents: created.credit_limit_cents,
    category: created.category,
    notes: created.notes,
    is_active: created.is_active,
    lead_time_days: created.lead_time_days,
    moq: created.moq,
    pack_size: created.pack_size,
  };
}
