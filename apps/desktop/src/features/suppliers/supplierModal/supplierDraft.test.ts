import { describe, expect, it } from "vitest";
import { emptySupplierDraft, supplierDraftErrors, toSupplierCreate } from "./supplierDraft";

describe("supplier draft", () => {
  it("requires a name and a 15-digit TRN when VAT registered", () => {
    expect(supplierDraftErrors(emptySupplierDraft()).name).toBeTruthy();
    const registered = { ...emptySupplierDraft(), name: "Mill Co", vatRegistered: true, trn: "123" };
    expect(supplierDraftErrors(registered).trn).toMatch(/15/);
    const ok = { ...emptySupplierDraft(), name: "Mill Co", vatRegistered: true, trn: "100000000000003" };
    expect(supplierDraftErrors(ok)).toEqual({});
  });

  it("maps draft fields onto the create payload", () => {
    const body = toSupplierCreate({
      ...emptySupplierDraft(),
      name: "Gulf Trading",
      entityType: "COMPANY",
      contactName: "Sara",
      contactPosition: "Purchasing Manager",
      city: "Dubai",
      state: "Dubai",
      country: "United Arab Emirates",
      terms: "45",
      creditLimit: "2500.50",
      category: "Goods",
      notes: "Preferred for dry goods",
      leadTimeDays: "10",
      moq: "12",
      packSize: "6",
      vatRegistered: true,
      trn: "100000000000003",
      isActive: false,
    });
    expect(body).toMatchObject({
      name: "Gulf Trading",
      entity_type: "COMPANY",
      contact_name: "Sara",
      contact_position: "Purchasing Manager",
      city: "Dubai",
      state: "Dubai",
      country: "United Arab Emirates",
      payment_terms_days: 45,
      credit_limit_cents: 250050,
      category: "Goods",
      notes: "Preferred for dry goods",
      lead_time_days: 10,
      moq: 12,
      pack_size: 6,
      trn: "100000000000003",
      vat_registered: true,
      is_active: false,
    });
  });
});
