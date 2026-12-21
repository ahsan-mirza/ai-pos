import { describe, expect, it } from "vitest";
import { RetailRequestError } from "../../lib/retailClient";
import { apiFieldErrors, customerFieldErrors, supplierFieldErrors, type CustomerDraft } from "./customerForm";

const draft = (patch: Partial<CustomerDraft> = {}): CustomerDraft => ({
  name: "Nora",
  phone: "",
  email: "",
  company: "",
  trn: "",
  address: "",
  notes: "",
  tags: "",
  wholesale: false,
  limit: "0.00",
  whatsapp: false,
  sms: false,
  emailConsent: false,
  marketingWhatsapp: false,
  marketingSms: false,
  marketingEmail: false,
  ...patch,
});

describe("directory forms", () => {
  it("requires a contact name and a phone when WhatsApp is on", () => {
    expect(customerFieldErrors(draft({ name: "  " })).name).toBe("Enter the contact name.");
    expect(customerFieldErrors(draft({ whatsapp: true })).phone).toBeTruthy();
    expect(customerFieldErrors(draft({ wholesale: true, limit: "20.5" })).limit).toBeUndefined();
  });

  it("requires a supplier name of at least two characters", () => {
    expect(supplierFieldErrors({ name: "A", phone: "", email: "" }).name).toBeTruthy();
    expect(supplierFieldErrors({ name: "Mill", phone: "", email: "not-an-email" }).email).toBe("Please enter a valid email address.");
    expect(supplierFieldErrors({ name: "Mill", phone: "", email: "", trn: "123" }).trn).toBe("TRN must be 15 digits.");
    expect(supplierFieldErrors({ name: "Mill", phone: "", email: "", trn: "100000000000003" }).trn).toBeUndefined();
  });

  it("maps a refused credit limit onto the limit field", () => {
    const caught = new RetailRequestError(422, "invalid_request", "Check the credit limit.", "", null, {
      credit_limit_cents: "Enter the credit limit.",
    });
    expect(apiFieldErrors(caught).limit).toBe("Enter the credit limit.");
  });
});
