import {
  TAX_AUTHORITY_LABELS,
  countryTax,
  formatMoney,
  isSaudiVatNumber,
  lineTax,
  storeReceiptLanguage,
  type BusinessSettings,
  type TaxCategory,
  type TaxSettingsUpdate,
} from "@ai-pos/shared-types";
import { CountryField } from "@ai-pos/ui";
import { FileText, Info, Landmark, Percent, Receipt } from "lucide-react";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { DataTable, type DataTableColumn } from "../../components/DataTable";
import { RetailRequestError, retailCall } from "../../lib/retailClient";
import { syncBusinessCurrency } from "../checkout/currency";
import { settingsAuditSummary } from "./settingsAudit";
import {
  SettingsField,
  SettingsFormGrid,
  SettingsSaveBar,
  SettingsSection,
  SettingsSelect,
  SettingsStatus,
  SettingsSwitch,
  SettingsTextInput,
} from "./settingsUi";

const SAMPLE_CENTS = 10_000;

const CATEGORY_LABEL: Record<TaxCategory, string> = {
  STANDARD: "Standard",
  ZERO: "Zero rated",
  EXEMPT: "Exempt",
};

type TaxCategoryRow = {
  id: TaxCategory;
  name: string;
  rateLabel: string;
  type: string;
  isDefault: boolean;
};

function taxForm(row: BusinessSettings): TaxSettingsUpdate {
  return {
    vat_registered: Boolean(row.vat_registered),
    trn: row.trn ?? null,
    legal_name: row.legal_name ?? null,
    legal_name_ar: row.legal_name_ar ?? null,
    prices_include_vat: Boolean(row.prices_include_vat),
    standard_rate_bps: row.standard_rate_bps ?? 0,
    tax_authority: row.tax_authority ?? "fta",
    country: row.country ?? null,
    location: row.location ?? null,
  };
}

function messageOf(caught: unknown, fallback: string): string {
  if (caught instanceof RetailRequestError) return caught.message;
  return caught instanceof Error ? caught.message : fallback;
}

export function TaxInvoicingPanel({
  settings,
  currency,
  canManage,
  restrictedReason,
  offline,
  onSaved,
  onReload,
}: {
  settings: BusinessSettings | null;
  currency: string;
  canManage: boolean;
  restrictedReason: string;
  offline: boolean;
  onSaved: (next: BusinessSettings) => void;
  onReload: () => void;
}) {
  const rateId = useId();
  const trnId = useId();
  const trnRef = useRef<HTMLInputElement>(null);
  const rateRef = useRef<HTMLInputElement>(null);
  const initial = settings ? taxForm(settings) : null;
  const [form, setForm] = useState<TaxSettingsUpdate | null>(initial);
  const [saved, setSaved] = useState<TaxSettingsUpdate | null>(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [conflict, setConflict] = useState(false);
  const dirty = form !== null && saved !== null && JSON.stringify(form) !== JSON.stringify(saved);
  const revision = settings?.entitlement_revision ?? 0;
  const serverKey = [
    settings?.entitlement_revision ?? 0,
    settings?.updated_at ?? "",
    settings?.country ?? "",
    settings?.trn ?? "",
    settings?.vat_registered ?? false,
    settings?.prices_include_vat ?? false,
    settings?.standard_rate_bps ?? 0,
    settings?.tax_authority ?? "",
    settings?.location ?? "",
  ].join("|");

  useEffect(() => {
    if (settings === null || dirty) return;
    const next = taxForm(settings);
    setForm(next);
    setSaved(next);
    setConflict(false);
  }, [serverKey, settings, dirty]);

  const meta = countryTax(form?.country || settings?.country || "AE");
  const authority = TAX_AUTHORITY_LABELS[form?.tax_authority ?? "fta"];
  const rate = form?.standard_rate_bps ?? 0;
  const chargedRate = form?.vat_registered ? rate : 0;
  const preview = lineTax(SAMPLE_CENTS, 1, chargedRate, Boolean(form?.vat_registered && form.prices_include_vat));
  const inclusiveChanged = saved !== null && form !== null && saved.prices_include_vat !== form.prices_include_vat;
  const countryMoved = Boolean(form?.country) && form?.country !== (saved?.country ?? null);
  const trnInvalid =
    form?.tax_authority === "zatca" && Boolean(form.trn) && form.trn?.length === 15 && !isSaudiVatNumber(form.trn ?? "");
  const receiptLanguage = storeReceiptLanguage(form?.country);
  const statusTone = !canManage
    ? "neutral"
    : offline
      ? "warn"
      : conflict
        ? "warn"
        : busy
          ? "busy"
          : dirty
            ? "warn"
            : settings
              ? "ok"
              : "neutral";
  const statusLabel = !canManage
    ? "Read only"
    : offline
      ? "Offline"
      : conflict
        ? "Conflict"
        : busy
          ? "Saving"
          : dirty
            ? "Unsaved"
            : settings
              ? "Synced"
              : "Waiting";

  const categoryRows: TaxCategoryRow[] = useMemo(() => {
    const taxName = meta.tax_name;
    return meta.categories.map((id) => ({
      id,
      name: id === "STANDARD" ? `Standard ${taxName}` : CATEGORY_LABEL[id],
      rateLabel: id === "STANDARD" ? `${(form?.vat_registered ? rate : 0) / 100}%` : "0%",
      type: taxName,
      isDefault: id === "STANDARD",
    }));
  }, [form?.vat_registered, meta.categories, meta.tax_name, rate]);

  const columns: DataTableColumn<TaxCategoryRow>[] = [
    { id: "name", header: "Name", cell: (row) => <span className="font-semibold text-zinc-900">{row.name}</span> },
    { id: "rate", header: "Rate", align: "right", cell: (row) => <span className="tabular-nums">{row.rateLabel}</span> },
    { id: "type", header: "Type", cell: (row) => row.type },
    {
      id: "default",
      header: "Default",
      cell: (row) =>
        row.isDefault ? (
          <SettingsStatus tone="ok">Yes</SettingsStatus>
        ) : (
          <span className="text-xs text-zinc-500">No</span>
        ),
    },
    {
      id: "status",
      header: "Status",
      cell: () => <SettingsStatus tone="ok">Active</SettingsStatus>,
    },
  ];

  const patch = (next: Partial<TaxSettingsUpdate>) => {
    if (!form) return;
    setForm({ ...form, ...next });
    setNotice(null);
    setError(null);
  };

  const discard = () => {
    if (!settings) return;
    const next = taxForm(settings);
    setForm(next);
    setSaved(next);
    setConflict(false);
    setError(null);
    setNotice(null);
  };

  const validate = (): string | null => {
    if (!form) return "Tax settings have not loaded.";
    if (form.vat_registered && !(form.trn?.trim())) {
      trnRef.current?.focus();
      return `A tax-registered business needs its ${meta.registration_label}.`;
    }
    if (trnInvalid) {
      trnRef.current?.focus();
      return "Saudi VAT numbers start and end with 3.";
    }
    if (!form.country?.trim()) {
      return "Choose a country from the list.";
    }
    if (form.standard_rate_bps < 0 || form.standard_rate_bps > 5000) {
      rateRef.current?.focus();
      return "Enter a standard rate between 0% and 50%.";
    }
    return null;
  };

  const save = async () => {
    if (busy || !form || !canManage) return;
    if (offline) {
      setError("This register is offline. Tax settings were not changed.");
      return;
    }
    const validation = validate();
    if (validation) {
      setError(validation);
      return;
    }
    if (revision < 1) {
      setError("Business settings have not loaded, so this change was not sent.");
      return;
    }
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const next = await retailCall<BusinessSettings>("PUT", "/api/v1/settings/tax", {
        ...form,
        trn: form.trn?.trim() || null,
        legal_name: form.legal_name?.trim() || null,
        legal_name_ar: form.legal_name_ar?.trim() || null,
        location: form.location?.trim() || null,
        expected_revision: revision,
      });
      const parsed = taxForm(next);
      setSaved(parsed);
      setForm(parsed);
      setConflict(false);
      setNotice(`${meta.tax_name} settings saved. Business Pro and other registers apply them on their next sync.`);
      onSaved(next);
      void syncBusinessCurrency().catch(() => undefined);
    } catch (caught) {
      if (caught instanceof RetailRequestError && caught.code === "stale_settings") {
        setConflict(true);
        setError(caught.message);
      } else if (caught instanceof RetailRequestError && caught.offline) {
        setError("This register is offline. Tax settings were not changed.");
      } else if (caught instanceof RetailRequestError && (caught.status === 403 || caught.code === "forbidden")) {
        setError(caught.message || restrictedReason);
      } else {
        setError(messageOf(caught, "Could not save tax settings."));
      }
    } finally {
      setBusy(false);
    }
  };

  if (form === null) {
    return (
      <SettingsSection title="Tax & invoicing" description="Loading the canonical tax configuration…">
        <p className="text-sm text-zinc-500">{offline ? "This register is offline. Waiting for the last stored settings." : "Loading…"}</p>
      </SettingsSection>
    );
  }

  return (
    <div className="flex min-w-0 flex-col gap-4" data-settings-tax-invoicing>
      <SettingsSection
        icon={<Landmark className="h-4 w-4" aria-hidden="true" />}
        title="Tax configuration by country"
        description="Tax system, registration fields and starting rate follow the selected country profile."
        action={<SettingsStatus tone={statusTone}>{statusLabel}</SettingsStatus>}
      >
        <SettingsFormGrid>
          <div className="min-w-0 [&_.field-md]:w-full [&_button]:h-11 [&_button]:rounded-xl [&_button]:border-zinc-200 [&_button]:bg-white [&_button]:px-3 [&_button]:py-0">
            <CountryField
              label="Country"
              required
              value={form.country ?? ""}
              disabled={!canManage || busy || offline}
              onChange={(iso) => {
                const rule = countryTax(iso);
                const trn =
                  rule.tax_authority === "zatca" ? (form.trn ?? "").replace(/\D/g, "").slice(0, 15) : form.trn;
                patch({
                  country: iso,
                  trn,
                  tax_authority: rule.tax_authority,
                  standard_rate_bps: rule.rate_known ? (rule.standard_rate_bps ?? 0) : form.standard_rate_bps,
                  prices_include_vat: rule.rate_known ? rule.prices_include_vat : false,
                });
              }}
            />
          </div>
          <div className="rounded-xl border border-primary/20 bg-primary/5 px-3 py-3 text-sm">
            <p className="font-semibold text-zinc-900">
              {form.country || "—"} ({meta.tax_name})
            </p>
            <p className="mt-1 text-xs text-zinc-600">
              {meta.rate_known
                ? `Standard ${meta.tax_name}: ${(meta.standard_rate_bps ?? 0) / 100}% · System: ${authority.name}`
                : `No verified ${meta.tax_name.toLowerCase()} rate is stored for this country. Enter the rate this business charges.`}
            </p>
          </div>
        </SettingsFormGrid>
      </SettingsSection>

      <SettingsSection
        icon={<Percent className="h-4 w-4" aria-hidden="true" />}
        title={`${meta.tax_name} registration`}
        description="Canonical registration on the shared business_settings record."
        action={
          <SettingsStatus tone={form.vat_registered ? "ok" : "neutral"}>
            {form.vat_registered ? "Registered" : "Not registered"}
          </SettingsStatus>
        }
      >
        {canManage ? (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-zinc-100 bg-zinc-50 px-3 py-3">
              <div>
                <p className="text-sm font-semibold text-zinc-900">{meta.tax_name} registered</p>
                <p className="text-xs text-zinc-500">Charge this tax on sales when registration is on.</p>
              </div>
              <SettingsSwitch
                label={`${meta.tax_name} registered`}
                checked={form.vat_registered}
                disabled={busy || offline}
                onChange={(value) => patch({ vat_registered: value })}
              />
            </div>
            <SettingsFormGrid>
              <SettingsField
                label={meta.registration_label}
                required={form.vat_registered}
                htmlFor={trnId}
                hint={
                  form.tax_authority === "zatca"
                    ? "15 digits, starting and ending with 3. Leave blank if not VAT-registered."
                    : form.country === "AE"
                      ? "15 digits for a UAE TRN. Leave blank if not tax-registered."
                      : "Your tax registration number. Leave blank if not tax-registered."
                }
                error={trnInvalid ? "Saudi VAT numbers start and end with 3." : null}
              >
                <SettingsTextInput
                  id={trnId}
                  inputRef={trnRef}
                  value={form.trn ?? ""}
                  disabled={busy || offline}
                  invalid={trnInvalid}
                  onChange={(value) => {
                    const raw = value.toUpperCase();
                    const next =
                      form.tax_authority === "zatca"
                        ? raw.replace(/\D/g, "").slice(0, 15)
                        : raw.replace(/[^A-Z0-9 -]/g, "").slice(0, 32);
                    patch({ trn: next });
                  }}
                />
              </SettingsField>
              <SettingsField label="Location" hint="City or area. Each branch keeps its own address.">
                <SettingsTextInput
                  value={form.location ?? ""}
                  disabled={busy || offline}
                  onChange={(value) => patch({ location: value })}
                />
              </SettingsField>
            </SettingsFormGrid>
          </div>
        ) : (
          <dl className="grid gap-3 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-zinc-500">Registration</dt>
              <dd className="font-semibold">{form.vat_registered ? "Registered" : "Not registered"}</dd>
            </div>
            <div>
              <dt className="text-zinc-500">{meta.registration_label}</dt>
              <dd className="font-semibold">{form.trn?.trim() || "Not set"}</dd>
            </div>
            <div>
              <dt className="text-zinc-500">Location</dt>
              <dd className="font-semibold">{form.location?.trim() || "Not set"}</dd>
            </div>
          </dl>
        )}
      </SettingsSection>

      <div className="grid min-w-0 gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(16rem,20rem)]">
        <SettingsSection
          icon={<Receipt className="h-4 w-4" aria-hidden="true" />}
          title={`Tax calculation (${meta.tax_name})`}
          description="Pricing treatment and the standard rate used by the shared tax engine."
        >
          {canManage ? (
            <div className="space-y-4">
              <SettingsFormGrid>
                <SettingsField label="Price type">
                  <SettingsSelect
                    value={form.prices_include_vat ? "include" : "exclude"}
                    disabled={busy || offline}
                    onChange={(value) => patch({ prices_include_vat: value === "include" })}
                    options={[
                      { value: "exclude", label: `Exclude ${meta.tax_name}` },
                      { value: "include", label: `Include ${meta.tax_name}` },
                    ]}
                  />
                </SettingsField>
                <SettingsField
                  label={`Default ${meta.tax_name} rate`}
                  htmlFor={rateId}
                  hint={
                    countryMoved
                      ? "Set from the country. Save, then adjust the rate if yours is different."
                      : meta.rate_known
                        ? "Verified country starting rate. Adjust only if your registration differs."
                        : "Enter the rate this business charges. It is not assumed."
                  }
                >
                  <SettingsTextInput
                    id={rateId}
                    inputRef={rateRef}
                    value={(rate / 100).toString()}
                    disabled={busy || offline || countryMoved}
                    onChange={(value) => {
                      const next = Math.round(Number(value) * 100);
                      if (Number.isFinite(next) && next >= 0 && next <= 5000) patch({ standard_rate_bps: next });
                    }}
                  />
                </SettingsField>
              </SettingsFormGrid>
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-zinc-100 bg-zinc-50 px-3 py-3">
                <div>
                  <p className="text-sm font-semibold text-zinc-900">Prices include {meta.tax_name}</p>
                  <p className="text-xs text-zinc-500">Starting choice for new products. Existing products keep their own setting.</p>
                </div>
                <SettingsSwitch
                  label={`Prices include ${meta.tax_name}`}
                  checked={form.prices_include_vat}
                  disabled={busy || offline}
                  onChange={(value) => patch({ prices_include_vat: value })}
                />
              </div>
              {inclusiveChanged ? (
                <p className="rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-900">
                  This changes the starting choice for new products. Completed sales and saved product prices are not recalculated.
                </p>
              ) : null}
            </div>
          ) : (
            <dl className="grid gap-3 text-sm sm:grid-cols-2">
              <div>
                <dt className="text-zinc-500">Price type</dt>
                <dd className="font-semibold">{form.prices_include_vat ? `Include ${meta.tax_name}` : `Exclude ${meta.tax_name}`}</dd>
              </div>
              <div>
                <dt className="text-zinc-500">Standard rate</dt>
                <dd className="font-semibold tabular-nums">{rate / 100}%</dd>
              </div>
            </dl>
          )}
        </SettingsSection>

        <SettingsSection title="Invoice preview" description="Estimate from the shared tax engine. Not a posted invoice.">
          <div className="rounded-xl bg-zinc-900 p-4 text-white">
            <p className="text-[0.6875rem] font-semibold uppercase tracking-[0.14em] text-white/50">
              Sample {formatMoney(SAMPLE_CENTS, currency)}
            </p>
            <dl className="mt-3 space-y-2 text-sm">
              <div className="flex justify-between gap-3">
                <dt className="text-white/60">Subtotal</dt>
                <dd className="tabular-nums">{formatMoney(preview.net_cents, currency)}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-white/60">
                  {form.vat_registered ? `${meta.tax_name} ${chargedRate / 100}%` : "Tax"}
                </dt>
                <dd className="tabular-nums">{formatMoney(preview.tax_cents, currency)}</dd>
              </div>
              <div className="flex justify-between gap-3 text-base font-semibold">
                <dt>Total</dt>
                <dd className="tabular-nums text-primary">{formatMoney(preview.line_total_cents, currency)}</dd>
              </div>
            </dl>
            {!form.vat_registered ? (
              <p className="mt-3 text-xs text-white/50">Not tax-registered. No tax is added.</p>
            ) : null}
          </div>
        </SettingsSection>
      </div>

      <SettingsSection
        icon={<FileText className="h-4 w-4" aria-hidden="true" />}
        title="Invoice settings"
        description="Legal invoice rules follow the tax authority. Sequence prefixes stay on each register device."
      >
        <SettingsFormGrid>
          <SettingsField label="Tax authority">
            <SettingsTextInput value={authority.name} readOnly />
          </SettingsField>
          <SettingsField label="Invoice language" hint="Derived from the country profile for printed slips.">
            <SettingsTextInput value={receiptLanguage === "ar" ? "Arabic" : "English"} readOnly />
          </SettingsField>
        </SettingsFormGrid>
        <p className="mt-3 inline-flex items-start gap-2 text-xs text-zinc-500">
          <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          Invoice prefix and next number are register series settings, not business-wide tax fields. Historical invoices keep their original tax snapshot.
        </p>
      </SettingsSection>

      <SettingsSection
        title={`${meta.tax_name} categories`}
        description="Fixed categories from the country tax profile. Product lines choose STANDARD, ZERO or EXEMPT."
      >
        <div className="min-w-0 overflow-x-auto">
          <DataTable
            aria-label={`${meta.tax_name} categories`}
            minWidth="36rem"
            columns={columns}
            data={categoryRows}
            getRowId={(row) => row.id}
            emptyState={{ title: "No tax categories for this country profile." }}
          />
        </div>
      </SettingsSection>

      <SettingsSection title="Rounding & totals" description="Shared backend and client tax arithmetic.">
        <SettingsFormGrid>
          <SettingsField label="Rounding method">
            <SettingsTextInput value="Round to the smallest currency unit" readOnly />
          </SettingsField>
          <SettingsField label="Rounding mode" hint="Identical to Business Pro and the API tax fixtures.">
            <SettingsTextInput value="Half away from zero (divHalfUp)" readOnly />
          </SettingsField>
        </SettingsFormGrid>
      </SettingsSection>

      <p className="text-sm text-zinc-600">
        {canManage
          ? settingsAuditSummary(settings?.updated_at, settings?.updated_by_name, settings?.timezone)
          : restrictedReason}
      </p>
      {revision > 0 ? <p className="text-xs text-zinc-500">Revision {revision}. Authorized changes are audited on the shared settings record.</p> : null}
      {conflict ? (
        <p className="text-sm text-amber-800">
          A newer save arrived. Discard or reload before saving over it.{" "}
          <button
            type="button"
            className="font-semibold underline-offset-2 hover:underline"
            onClick={() => {
              discard();
              onReload();
            }}
          >
            Reload current values
          </button>
        </p>
      ) : null}
      {notice ? <p role="status" className="rounded-xl bg-emerald-50 px-4 py-3 text-sm text-emerald-800">{notice}</p> : null}
      {error ? (
        <p role="alert" className="text-sm text-red-700">
          {error}
        </p>
      ) : null}

      {canManage ? (
        <div className="rounded-xl border border-zinc-200 bg-white px-4 py-3">
          <SettingsSaveBar
            message={`${meta.tax_name} follows ${authority.name}. Changes sync with Business Pro and other registers after server acknowledgment.`}
            dirty={dirty || conflict}
            busy={busy}
            canSave={dirty && !offline && !trnInvalid && revision > 0 && !conflict}
            onDiscard={discard}
            onSave={() => void save()}
          />
        </div>
      ) : null}
    </div>
  );
}
