import type { TaxCategory, TaxPolicy } from "@ai-pos/shared-types";
import { Coins, Wallet } from "lucide-react";
import { ExpenseAmountField } from "./ExpenseAmountField";
import { ExpenseFormSection } from "./ExpenseFormSection";
import { ExpenseIconInput, ExpenseLabeledField } from "./ExpenseField";
import { ExpenseTaxSelector } from "./ExpenseTaxSelector";
import { ExpenseTaxSummary } from "./ExpenseTaxSummary";
import type { ExpenseField } from "../expenseForm";

export function ExpenseAmountSection({
  currency,
  payee,
  total,
  taxCategory,
  taxPolicy,
  vatCents,
  vatAvailable,
  invoice,
  trn,
  errors,
  onPayee,
  onTotal,
  onTaxCategory,
  onInvoice,
  onTrn,
}: {
  currency: string;
  payee: string;
  total: string;
  taxCategory: TaxCategory;
  taxPolicy: TaxPolicy;
  vatCents: number | null;
  vatAvailable: boolean;
  invoice: boolean;
  trn: string;
  errors: Partial<Record<ExpenseField, string>>;
  onPayee: (value: string) => void;
  onTotal: (value: string) => void;
  onTaxCategory: (value: TaxCategory) => void;
  onInvoice: (value: boolean) => void;
  onTrn: (value: string) => void;
}) {
  const showInvoice = vatAvailable && vatCents !== null && vatCents > 0;
  const recoverableHint = taxPolicy.enforced && invoice && showInvoice;

  return (
    <ExpenseFormSection icon={Coins} title="Amount & Tax">
      <div className="grid gap-3 sm:grid-cols-2">
        <ExpenseLabeledField label="Paid to (optional)">
          <ExpenseIconInput
            icon={Wallet}
            maxLength={120}
            placeholder="Payee note (not the supplier record)"
            value={payee}
            onChange={(event) => onPayee(event.target.value)}
          />
        </ExpenseLabeledField>
        <ExpenseAmountField currency={currency} value={total} error={errors.total} onChange={onTotal} />
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <ExpenseTaxSelector policy={taxPolicy} value={taxCategory} onChange={onTaxCategory} />
        <ExpenseTaxSummary
          currency={currency}
          vatCents={vatCents}
          recoverable={Boolean(recoverableHint)}
          available={vatAvailable}
        />
      </div>
      {showInvoice ? (
        <label className="flex items-start gap-2.5 text-sm text-zinc-700 dark:text-zinc-200">
          <input
            type="checkbox"
            className="mt-0.5 h-5 w-5 rounded border-zinc-300 text-primary focus-visible:ring-primary/50"
            checked={invoice}
            onChange={(event) => onInvoice(event.target.checked)}
          />
          <span>I have a tax invoice. Only VAT on a valid tax invoice is recoverable.</span>
        </label>
      ) : null}
      {showInvoice && invoice ? (
        <ExpenseLabeledField label="Supplier TRN" required error={errors.trn}>
          <ExpenseIconInput
            id="expense-trn"
            icon={Wallet}
            invalid={Boolean(errors.trn)}
            inputMode="numeric"
            maxLength={15}
            placeholder="15-digit TRN on the tax invoice"
            value={trn}
            onChange={(event) => onTrn(event.target.value.replace(/\D/g, ""))}
          />
        </ExpenseLabeledField>
      ) : null}
    </ExpenseFormSection>
  );
}
