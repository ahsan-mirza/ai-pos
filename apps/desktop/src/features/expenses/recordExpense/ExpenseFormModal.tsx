import {
  type Expense,
  type ExpenseCategoryOption,
  type ExpensePaidFrom,
  type ExpenseSupplier,
  type TaxCategory,
} from "@ai-pos/shared-types";
import { useEffect, useState } from "react";
import { businessCurrency, businessTax } from "../../checkout/currency";
import { RetailRequestError, retailCall } from "../../../lib/retailClient";
import { isSignedInRequired, retailProblem } from "../../../lib/retailProblem";
import { inTauri, saveLocalExpense, type LocalExpenseRow } from "../../../lib/tauri";
import { prepareBill, type PreparedBill } from "../compressBill";
import {
  centsFromMoney,
  expenseFieldErrors,
  firstExpenseField,
  includedVatCents,
  rateBpsFor,
  type ExpenseField,
} from "../expenseForm";
import { localExpenseLabel } from "../localExpense";
import { ExpenseAmountSection } from "./ExpenseAmountSection";
import { ExpenseDetailsSection } from "./ExpenseDetailsSection";
import { ExpenseModalFooter } from "./ExpenseModalFooter";
import { ExpenseModalHeader } from "./ExpenseModalHeader";
import { ExpenseModalShell } from "./ExpenseModalShell";
import { ExpensePaymentMethodSelector } from "./ExpensePaymentMethodSelector";
import { ExpenseReferenceSection } from "./ExpenseReferenceSection";
import { ExpenseValidationSummary } from "./ExpenseValidationSummary";

function problem(caught: unknown, fallback: string): string {
  if (caught instanceof RetailRequestError && caught.offline) return "Expenses need a live connection.";
  return retailProblem(caught, fallback);
}

function focusField(field: ExpenseField) {
  const node = document.getElementById(`expense-${field}`);
  node?.scrollIntoView({ block: "center" });
  if (node instanceof HTMLElement) node.focus();
}

function iso(value: Date): string {
  return value.toISOString().slice(0, 10);
}

function localAsExpense(row: LocalExpenseRow): Expense {
  const payload = row.payload;
  const text = (key: string) => (typeof payload[key] === "string" ? String(payload[key]) : "");
  return {
    id: row.id,
    number: localExpenseLabel(row.status),
    store_id: row.storeId,
    store_code: "",
    category: text("category") || "OTHER",
    category_id: text("category_id") || null,
    category_name: text("category") || "Expense",
    description: text("description") || row.detail,
    payee: text("payee"),
    payee_trn: text("payee_trn") || null,
    supplier_id: text("supplier_id") || null,
    supplier_name: "",
    supplier_code: "",
    spent_on: text("spent_on"),
    net_cents: row.totalCents,
    tax_cents: 0,
    recoverable_tax_cents: 0,
    total_cents: row.totalCents,
    currency: businessCurrency(),
    has_tax_invoice: payload.has_tax_invoice === true,
    has_bill: payload.bill != null,
    paid_from: row.paidFrom === "PETTY_CASH" || row.paidFrom === "CARD" ? row.paidFrom : "BANK",
    reference: text("reference"),
    status: "RECORDED",
    created_by_name: null,
    void_reason: row.status === "synced" ? "" : row.detail,
  };
}

/**
 * Redesigned Record Expense modal. Preserves existing expense APIs, VAT math,
 * offline draft persistence, and Business Pro category/supplier/tax configuration.
 */
export function ExpenseFormModal({
  storeId,
  currency,
  pettyCents,
  canAddSupplier,
  offline,
  onClose,
  onSaved,
}: {
  storeId: string;
  currency: string;
  pettyCents: number;
  canAddSupplier: boolean;
  offline: boolean;
  onClose: () => void;
  onSaved: (expense: Expense) => void;
}) {
  const taxPolicy = businessTax();
  const rate = taxPolicy.standard_rate_bps;
  const [categoryRows, setCategoryRows] = useState<ExpenseCategoryOption[]>([]);
  const [category, setCategory] = useState("");
  const [description, setDescription] = useState("");
  const [suppliers, setSuppliers] = useState<ExpenseSupplier[]>([]);
  const [supplierId, setSupplierId] = useState("");
  const [payee, setPayee] = useState("");
  const [trn, setTrn] = useState("");
  const [spentOn, setSpentOn] = useState(iso(new Date()));
  const [total, setTotal] = useState("");
  const [taxCategory, setTaxCategory] = useState<TaxCategory>("STANDARD");
  const [invoice, setInvoice] = useState(false);
  const [paidFrom, setPaidFrom] = useState<ExpensePaidFrom | "">(pettyCents > 0 ? "PETTY_CASH" : "BANK");
  const [reference, setReference] = useState("");
  const [bill, setBill] = useState<PreparedBill | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fields, setFields] = useState<Partial<Record<ExpenseField, string>>>({});

  useEffect(() => {
    void retailCall<ExpenseSupplier[]>("GET", "/api/v1/expenses/suppliers")
      .then(setSuppliers)
      .catch(() => setSuppliers([]));
    void retailCall<ExpenseCategoryOption[]>("GET", "/api/v1/expenses/categories")
      .then((rows) => {
        setCategoryRows(rows);
        setCategory((current) => current || rows.find((row) => row.code === "UTILITIES")?.id || rows[0]?.id || "");
      })
      .catch(() => setCategoryRows([]));
  }, []);

  useEffect(() => {
    return () => {
      if (bill?.previewUrl) URL.revokeObjectURL(bill.previewUrl);
    };
  }, [bill?.previewUrl]);

  const selectedSupplier = suppliers.find((row) => row.id === supplierId) ?? null;
  const chooseSupplier = (supplier: ExpenseSupplier) => {
    setSupplierId(supplier.id);
    setPayee((current) => (current.trim() === "" || current === selectedSupplier?.name ? supplier.name : current));
    if (supplier.trn) {
      setTrn((current) => (current === "" || current === (selectedSupplier?.trn ?? "") ? supplier.trn ?? "" : current));
    }
  };

  const cents = centsFromMoney(total);
  const vatAvailable = cents !== null && cents > 0;
  const vat = vatAvailable ? includedVatCents(cents, rateBpsFor(taxCategory, rate)) : null;

  const save = async () => {
    const next = expenseFieldErrors({
      category,
      spentOn,
      description,
      total,
      taxCategory,
      invoice,
      trn,
      paidFrom,
      standardRateBps: rate,
    });
    setFields(next);
    const first = firstExpenseField(next);
    if (first) {
      setError(next[first] ?? "Check the highlighted field.");
      focusField(first);
      return;
    }
    if (cents === null || paidFrom === "" || category === "") return;
    const body = {
      store_id: storeId,
      category_id: category,
      description: description.trim(),
      supplier_id: supplierId || null,
      payee: payee.trim(),
      payee_trn: trn || null,
      spent_on: spentOn,
      total_cents: cents,
      tax_category: taxCategory,
      has_tax_invoice: invoice,
      paid_from: paidFrom,
      reference: reference.trim(),
      bill: bill
        ? { file_name: bill.fileName, content_type: bill.contentType, data_base64: bill.dataBase64 }
        : null,
    };
    const keepLocal = async () => {
      const saved = await saveLocalExpense({
        storeId,
        payload: body,
        totalCents: cents,
        paidFrom,
        idempotencyKey: `exp-${crypto.randomUUID()}`,
      });
      return localAsExpense(saved);
    };
    setBusy(true);
    setError(null);
    try {
      if (inTauri()) {
        onSaved(await keepLocal());
        return;
      }
      const row = await retailCall<Expense>("POST", "/api/v1/expenses", body);
      onSaved(row);
    } catch (caught) {
      if (inTauri() && ((caught instanceof RetailRequestError && caught.offline) || isSignedInRequired(caught))) {
        try {
          onSaved(await keepLocal());
          return;
        } catch (localError) {
          setError(localError instanceof Error ? localError.message : "The expense could not be saved on this register.");
          return;
        }
      }
      const message = problem(caught, "Could not record the expense.");
      setError(message);
      if (caught instanceof RetailRequestError && caught.code === "trn_required") {
        setFields({ trn: message });
        focusField("trn");
      } else if (caught instanceof RetailRequestError && (caught.code === "supplier_invalid" || caught.code === "supplier_inactive")) {
        setFields({ supplier: message });
        focusField("supplier");
      } else if (caught instanceof RetailRequestError && (caught.code === "category_invalid" || caught.code === "category_inactive")) {
        setFields({ category: message });
        focusField("category");
      } else if (
        caught instanceof RetailRequestError &&
        (caught.code === "unsupported_file" ||
          caught.code === "file_too_large" ||
          caught.code === "image_unreadable" ||
          caught.code === "empty_file")
      ) {
        setFields({ bill: message });
        focusField("bill");
      } else if (caught instanceof RetailRequestError && caught.code === "petty_cash_short") {
        setFields({ paid_from: message });
        focusField("paid_from");
      }
    } finally {
      setBusy(false);
    }
  };

  const titleId = "expense-record-title";
  const subtitleId = "expense-record-subtitle";

  return (
    <ExpenseModalShell
      labelledBy={titleId}
      describedBy={subtitleId}
      onClose={onClose}
      header={<ExpenseModalHeader titleId={titleId} subtitleId={subtitleId} onClose={onClose} />}
      footer={<ExpenseModalFooter busy={busy} onCancel={onClose} onSubmit={() => void save()} />}
    >
      <ExpenseDetailsSection
        categoryRows={categoryRows}
        category={category}
        spentOn={spentOn}
        description={description}
        suppliers={suppliers}
        supplierId={supplierId}
        canAddSupplier={canAddSupplier}
        canCreateCategory={!offline}
        errors={fields}
        onCategory={(id) => {
          setCategory(id);
          setFields((current) => ({ ...current, category: undefined }));
        }}
        onCreateCategory={(name) => {
          void retailCall<ExpenseCategoryOption>("POST", "/api/v1/expenses/categories", { name })
            .then((created) => {
              setCategoryRows((rows) => (rows.some((row) => row.id === created.id) ? rows : [...rows, created]));
              setCategory(created.id);
              setFields((current) => ({ ...current, category: undefined }));
            })
            .catch((caught: unknown) => {
              const message = problem(caught, "Could not add the category.");
              setFields({ category: message });
              focusField("category");
            });
        }}
        onSpentOn={setSpentOn}
        onDescription={setDescription}
        onSupplier={chooseSupplier}
        onClearSupplier={() => setSupplierId("")}
        onCreateSupplier={(name) => {
          if (name.length < 2) {
            setFields({ supplier: "Enter a supplier name." });
            return;
          }
          void retailCall<{ id: string; name: string; code: string; phone: string | null; is_active: boolean }>(
            "POST",
            "/api/v1/expenses/suppliers",
            { name },
          )
            .then((created) => {
              const row: ExpenseSupplier = {
                id: created.id,
                name: created.name,
                code: created.code,
                phone: created.phone,
                trn: null,
                is_active: created.is_active,
              };
              setSuppliers((rows) => (rows.some((item) => item.id === row.id) ? rows : [...rows, row]));
              chooseSupplier(row);
              setFields((current) => ({ ...current, supplier: undefined }));
            })
            .catch((caught: unknown) => setError(problem(caught, "Could not add the supplier.")));
        }}
      />

      <ExpenseAmountSection
        currency={currency}
        payee={payee}
        total={total}
        taxCategory={taxCategory}
        taxPolicy={taxPolicy}
        vatCents={vat}
        vatAvailable={vatAvailable}
        invoice={invoice}
        trn={trn}
        errors={fields}
        onPayee={setPayee}
        onTotal={setTotal}
        onTaxCategory={setTaxCategory}
        onInvoice={setInvoice}
        onTrn={setTrn}
      />

      <ExpensePaymentMethodSelector
        currency={currency}
        pettyCents={pettyCents}
        value={paidFrom}
        error={fields.paid_from}
        onChange={setPaidFrom}
      />

      <ExpenseReferenceSection
        showReference={paidFrom !== "PETTY_CASH"}
        reference={reference}
        bill={bill}
        billError={fields.bill}
        onReference={setReference}
        onPickBill={(file) => {
          void prepareBill(file)
            .then((prepared) => {
              if (bill?.previewUrl) URL.revokeObjectURL(bill.previewUrl);
              setBill(prepared);
              setFields((current) => ({ ...current, bill: undefined }));
            })
            .catch((caught: unknown) => {
              const message =
                caught instanceof Error
                  ? caught.message
                  : "The bill image could not be processed. Try another image.";
              setFields({ bill: message });
              focusField("bill");
            });
        }}
        onClearBill={() => {
          if (bill) URL.revokeObjectURL(bill.previewUrl);
          setBill(null);
        }}
      />

      <ExpenseValidationSummary message={error} />
    </ExpenseModalShell>
  );
}
