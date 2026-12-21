import { emailError, fieldErrorsFrom, lengthError, moneyError, phoneError, requiredError, type FieldErrors } from "@ai-pos/ui";
import { RetailRequestError } from "../../lib/retailClient";

const ALIASES: Record<string, string> = { credit_limit_cents: "limit" };

export interface CustomerDraft {
  name: string;
  phone: string;
  email: string;
  company: string;
  trn: string;
  address: string;
  notes: string;
  tags: string;
  wholesale: boolean;
  limit: string;
  whatsapp: boolean;
  sms: boolean;
  emailConsent: boolean;
  marketingWhatsapp: boolean;
  marketingSms: boolean;
  marketingEmail: boolean;
}

export function customerFieldErrors(draft: CustomerDraft): FieldErrors {
  const next: FieldErrors = {};
  const nameProblem = requiredError(draft.name, "the contact name") ?? (draft.name.trim().length > 120 ? "Use 120 characters or fewer." : undefined);
  if (nameProblem) next.name = nameProblem;
  const phoneNeeded = draft.whatsapp || draft.sms || draft.marketingWhatsapp || draft.marketingSms;
  const phoneProblem = phoneError(draft.phone, phoneNeeded);
  if (phoneProblem) next.phone = phoneProblem;
  const emailProblem = emailError(draft.email, draft.emailConsent || draft.marketingEmail);
  if (emailProblem) next.email = emailProblem;
  if (draft.company.trim().length > 160) next.company = "Use 160 characters or fewer.";
  if (draft.trn.trim().length > 32) next.trn = "Use 32 characters or fewer.";
  if (draft.address.trim().length > 255) next.address = "Use 255 characters or fewer.";
  if (draft.notes.trim().length > 500) next.notes = "Use 500 characters or fewer.";
  const tags = draft.tags.split(",").map((tag) => tag.trim()).filter(Boolean);
  if (tags.length > 20) next.tags = "Use 20 tags or fewer.";
  if (draft.wholesale) {
    const limitProblem = moneyError(draft.limit, "the credit limit");
    if (limitProblem) next.limit = limitProblem;
  }
  return next;
}

export function supplierFieldErrors(draft: {
  name: string;
  phone: string;
  email: string;
  address?: string;
  trn?: string;
  contactName?: string;
}): FieldErrors {
  const next: FieldErrors = {};
  const nameProblem = lengthError(draft.name, "Name", 2, 120);
  if (nameProblem) next.name = draft.name.trim() === "" ? "Enter the supplier's name." : nameProblem;
  const phoneProblem = phoneError(draft.phone);
  if (phoneProblem) next.phone = phoneProblem;
  const emailProblem = emailError(draft.email);
  if (emailProblem) next.email = emailProblem;
  if ((draft.contactName ?? "").trim().length > 120) next.contactName = "Use 120 characters or fewer.";
  if ((draft.address ?? "").trim().length > 255) next.address = "Use 255 characters or fewer.";
  const trnDigits = (draft.trn ?? "").replace(/\D/g, "");
  if (trnDigits && trnDigits.length !== 15) next.trn = "TRN must be 15 digits.";
  return next;
}

/** Server field maps, including Pydantic names, become the names on the form. */
export function apiFieldErrors(caught: unknown): FieldErrors {
  if (!(caught instanceof RetailRequestError)) return {};
  const parsed = fieldErrorsFrom(caught.details, caught.fieldErrors);
  const out: FieldErrors = {};
  for (const [key, value] of Object.entries(parsed)) {
    const name = ALIASES[key] ?? key;
    if (!out[name]) out[name] = value;
  }
  return out;
}
