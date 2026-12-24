import { formatMoney, type Customer } from "@ai-pos/shared-types";
import { focusFirstInvalid } from "@ai-pos/ui";
import { useMemo, useRef, useState } from "react";
import { amountToCents } from "./balanceSettlement";

export interface PriorCreditDraft {
  amountCents: number;
  /** Local calendar date YYYY-MM-DD when the credit was owed. */
  creditDate: string;
  note: string;
}

interface AddPriorCreditModalProps {
  customer: Pick<Customer, "name" | "company_name">;
  currency: string;
  /** How many days back a cashier may book (matches API sale_max_age_days). */
  maxAgeDays?: number;
  busy?: boolean;
  error?: string | null;
  onClose: () => void;
  onSubmit: (draft: PriorCreditDraft) => void;
}

type FieldKey = "amount" | "creditDate" | "note";

function todayLocal(): string {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${now.getFullYear()}-${month}-${day}`;
}

function daysAgoLocal(days: number): string {
  const at = new Date();
  at.setDate(at.getDate() - days);
  const month = String(at.getMonth() + 1).padStart(2, "0");
  const day = String(at.getDate()).padStart(2, "0");
  return `${at.getFullYear()}-${month}-${day}`;
}

/** Noon local → ISO so the prior credit sorts on the chosen calendar day. */
export function priorCreditEffectiveAt(creditDate: string): string {
  const [year, month, day] = creditDate.split("-").map(Number);
  if (!year || !month || !day) return new Date().toISOString();
  return new Date(year, month - 1, day, 12, 0, 0, 0).toISOString();
}

export function AddPriorCreditModal({
  customer,
  currency,
  maxAgeDays = 30,
  busy = false,
  error = null,
  onClose,
  onSubmit,
}: AddPriorCreditModalProps) {
  const [amount, setAmount] = useState("");
  const [creditDate, setCreditDate] = useState(todayLocal);
  const [note, setNote] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Partial<Record<FieldKey, string>>>({});
  const formRef = useRef<HTMLDivElement>(null);
  const minDate = useMemo(() => daysAgoLocal(maxAgeDays), [maxAgeDays]);
  const maxDate = todayLocal();
  const cents = amountToCents(amount);
  const label = customer.company_name ?? customer.name;

  const clearError = (key: FieldKey) => {
    setFieldErrors((current) => (current[key] ? { ...current, [key]: undefined } : current));
  };

  const submit = () => {
    const next: Partial<Record<FieldKey, string>> = {};
    if (cents === null || cents <= 0) {
      next.amount = "Enter the amount the customer owes.";
    }
    if (!creditDate || creditDate > maxDate) {
      next.creditDate = "Credit date cannot be in the future.";
    } else if (creditDate < minDate) {
      next.creditDate = `Credit date cannot be older than ${maxAgeDays} days.`;
    }
    const reason = note.trim();
    if (reason.length < 3) {
      next.note = "Add a short note (why this prior credit was missed).";
    }
    if (Object.keys(next).length > 0) {
      setFieldErrors(next);
      queueMicrotask(() => focusFirstInvalid(formRef.current));
      return;
    }
    setFieldErrors({});
    onSubmit({ amountCents: cents!, creditDate, note: reason });
  };

  const inputBorder = (invalid?: boolean) =>
    invalid
      ? "border-red-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-400/40"
      : "border-zinc-200 dark:border-zinc-700";

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-[#1A191D]/60 p-4"
      role="presentation"
      onMouseDown={(event) => event.target === event.currentTarget && !busy && onClose()}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Add prior credit"
        className="flex max-h-[90vh] w-full max-w-lg flex-col overflow-hidden rounded-3xl bg-white text-zinc-900 shadow-xl dark:bg-zinc-950 dark:text-zinc-100"
      >
        <div className="border-b border-zinc-200 px-5 py-4 dark:border-zinc-800">
          <h2 className="text-lg font-semibold">Add prior credit</h2>
          <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
            Record credit for {label} that was forgotten on an earlier day. This increases what they owe.
          </p>
        </div>
        <div ref={formRef} className="min-h-0 flex-1 space-y-4 overflow-y-auto p-5">
          <label className="block text-sm">
            <span className="mb-1 block text-xs font-semibold uppercase tracking-wide text-zinc-500">
              Amount ({currency}) <span className="text-red-500">*</span>
            </span>
            <input
              className={`box-border h-11 w-full rounded-xl border bg-white px-3 py-0 text-lg font-semibold tabular-nums dark:bg-zinc-900 ${inputBorder(Boolean(fieldErrors.amount))}`}
              inputMode="decimal"
              aria-label={`Prior credit amount (${currency})`}
              aria-invalid={fieldErrors.amount ? true : undefined}
              value={amount}
              placeholder="0.00"
              onChange={(event) => {
                setAmount(event.target.value);
                clearError("amount");
              }}
            />
            {fieldErrors.amount ? (
              <span role="alert" className="mt-1 block text-xs font-medium text-red-700 dark:text-red-300">
                {fieldErrors.amount}
              </span>
            ) : cents !== null && cents > 0 ? (
              <span className="mt-1 block text-xs text-zinc-500">{formatMoney(cents, currency)}</span>
            ) : null}
          </label>
          <label className="block text-sm">
            <span className="mb-1 block text-xs font-semibold uppercase tracking-wide text-zinc-500">
              Credit date <span className="text-red-500">*</span>
            </span>
            <input
              type="date"
              className={`box-border h-11 w-full rounded-xl border bg-white px-3 py-0 text-sm dark:bg-zinc-900 ${inputBorder(Boolean(fieldErrors.creditDate))}`}
              aria-label="Date the credit was owed"
              aria-invalid={fieldErrors.creditDate ? true : undefined}
              min={minDate}
              max={maxDate}
              value={creditDate}
              onChange={(event) => {
                setCreditDate(event.target.value);
                clearError("creditDate");
              }}
            />
            {fieldErrors.creditDate ? (
              <span role="alert" className="mt-1 block text-xs font-medium text-red-700 dark:text-red-300">
                {fieldErrors.creditDate}
              </span>
            ) : (
              <span className="mt-1 block text-xs text-zinc-500">
                Use the day the sale or credit should have been recorded (up to {maxAgeDays} days ago).
              </span>
            )}
          </label>
          <label className="block text-sm">
            <span className="mb-1 block text-xs font-semibold uppercase tracking-wide text-zinc-500">
              Note <span className="text-red-500">*</span>
            </span>
            <input
              className={`box-border h-11 w-full rounded-xl border bg-white px-3 py-0 text-sm dark:bg-zinc-900 ${inputBorder(Boolean(fieldErrors.note))}`}
              aria-invalid={fieldErrors.note ? true : undefined}
              value={note}
              maxLength={255}
              placeholder="e.g. Missed credit sale from last Friday"
              onChange={(event) => {
                setNote(event.target.value);
                clearError("note");
              }}
            />
            {fieldErrors.note ? (
              <span role="alert" className="mt-1 block text-xs font-medium text-red-700 dark:text-red-300">
                {fieldErrors.note}
              </span>
            ) : null}
          </label>
          {error ? <p className="text-sm text-red-700 dark:text-red-300">{error}</p> : null}
        </div>
        <div className="flex justify-end gap-2 border-t border-zinc-200 px-5 py-4 dark:border-zinc-800">
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            className="box-border inline-flex h-11 items-center rounded-full border border-zinc-200 px-4 text-sm font-semibold dark:border-zinc-700"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={submit}
            disabled={busy}
            className="box-border inline-flex h-11 items-center rounded-full bg-primary px-4 text-sm font-semibold text-white disabled:opacity-40"
          >
            {busy
              ? "Recording…"
              : `Add ${cents !== null && cents > 0 ? formatMoney(cents, currency) : "prior credit"}`}
          </button>
        </div>
      </div>
    </div>
  );
}
