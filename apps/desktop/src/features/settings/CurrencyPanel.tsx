import {
  CURRENCY_NAMES,
  CURRENCY_REGIONS,
  SUPPORTED_CURRENCIES,
  formatMoney,
  isSupportedCurrency,
  type BusinessSettings,
  type CurrencyCode,
} from "@ai-pos/shared-types";
import { formatDateTime } from "@ai-pos/ui";
import { ArrowLeftRight, BarChart3, Check, Coins, Globe2, Info, RefreshCw } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { DataTable, RowActionsMenu, type DataTableColumn, type RowActionItem } from "../../components/DataTable";
import { RetailRequestError, retailCall } from "../../lib/retailClient";
import { syncBusinessCurrency } from "../checkout/currency";
import { currencySaveEnabled } from "./settingsRoutes";
import {
  SettingsConfirmationDialog,
  SettingsField,
  SettingsFormGrid,
  SettingsSaveBar,
  SettingsSection,
  SettingsSelect,
  SettingsStatus,
  SettingsTextInput,
} from "./settingsUi";

const PREVIEW_CENTS = 129_950;

export interface RateQuote {
  currency: string;
  rate: string | null;
  inverse_rate: string | null;
  converted_cents: number | null;
  status: "same" | "live" | "cached" | "unavailable";
}

export interface RateBoard {
  source_currency: string;
  amount_cents: number;
  provider: string;
  as_of: string | null;
  status: "live" | "cached" | "unavailable";
  message: string | null;
  quotes: RateQuote[];
}

interface ConvertResult {
  source_currency: string;
  target_currency: string;
  amount_cents: number;
  converted_cents: number;
  rate: string;
  inverse_rate: string;
  as_of: string;
  provider: string;
  status: "live" | "cached";
}

type RateRow = {
  code: CurrencyCode;
  name: string;
  region: string;
  quote: RateQuote | null;
  isPrimary: boolean;
};

function stamp(value: string | null): string {
  if (value === null) return "Unknown time";
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return "Unknown time";
  return formatDateTime(parsed);
}

export function showRate(rate: string): string {
  const [whole = "0", fraction = ""] = rate.split(".");
  const trimmed = fraction.replace(/0+$/, "");
  return trimmed === "" ? whole : `${whole}.${trimmed}`;
}

function centsOf(raw: string): number | null {
  const trimmed = raw.trim();
  if (!/^\d+(\.\d{0,2})?$/.test(trimmed)) return null;
  const [whole, fraction = ""] = trimmed.split(".");
  return Number(whole) * 100 + Number((fraction + "00").slice(0, 2));
}

export function statusLabel(status: string): string {
  if (status === "live" || status === "same") return "Live";
  if (status === "cached") return "Cached";
  return "Unavailable";
}

function messageOf(caught: unknown, fallback: string): string {
  if (caught instanceof RetailRequestError) return caught.message;
  return fallback;
}

export function currencySymbol(code: string): string {
  try {
    const parts = new Intl.NumberFormat("en", {
      style: "currency",
      currency: code,
      currencyDisplay: "narrowSymbol",
    }).formatToParts(0);
    return parts.find((part) => part.type === "currency")?.value ?? code;
  } catch {
    return code;
  }
}

export function currencyOptionLabel(code: CurrencyCode): string {
  return `${code} – ${CURRENCY_NAMES[code]} (${currencySymbol(code)})`;
}

/** Legacy card used by older markup tests; keep the selection contract. */
export function CurrencyCard({
  code,
  selected,
  current,
  example,
  rateLine,
  disabled,
  onSelect,
}: {
  code: CurrencyCode;
  selected: boolean;
  current: boolean;
  example: string | null;
  rateLine: string | null;
  disabled: boolean;
  onSelect: () => void;
}) {
  return (
    <label
      className={`flex min-h-[9.5rem] min-w-0 cursor-pointer flex-col rounded-2xl border p-3 ${
        selected ? "border-primary bg-primary/10" : "border-zinc-200 bg-white hover:bg-zinc-50"
      } ${disabled ? "cursor-not-allowed opacity-70" : ""}`}
    >
      <input type="radio" name="business-currency" value={code} checked={selected} disabled={disabled} onChange={onSelect} className="sr-only" />
      <span className="flex items-start justify-between gap-2">
        <span className="text-lg font-semibold tracking-tight">{code}</span>
        {current ? (
          <span className="shrink-0 rounded-full bg-zinc-900 px-2 py-0.5 text-[0.625rem] font-semibold uppercase tracking-wider text-white">Current</span>
        ) : selected ? (
          <Check size={16} className="shrink-0 text-primary" aria-hidden="true" />
        ) : null}
      </span>
      <span className="mt-1 text-xs text-zinc-600">{CURRENCY_NAMES[code]}</span>
      <span className="text-xs text-zinc-400">{CURRENCY_REGIONS[code]}</span>
      <span className="mt-auto pt-3 text-[0.6875rem] uppercase tracking-wide text-zinc-400">
        {current ? "Reference amount" : "Estimated equivalent"}
      </span>
      <span className="break-words text-sm font-medium tabular-nums">{example ?? "Rate unavailable"}</span>
      {rateLine ? <span className="mt-1 break-words text-[0.6875rem] text-zinc-500">{rateLine}</span> : null}
    </label>
  );
}

export function ExchangeRateStatus({ board, error, onRefresh }: { board: RateBoard | null; error: string | null; onRefresh: () => void }) {
  return (
    <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-sm text-zinc-600">
      <p>
        {board ? (
          <>
            Rates {statusLabel(board.status).toLowerCase()}
            {board.provider ? ` · ${board.provider}` : ""}
            {board.as_of ? ` · ${stamp(board.as_of)}` : ""}
          </>
        ) : error ? (
          error
        ) : (
          "Loading exchange rates…"
        )}
      </p>
      <button type="button" className="font-semibold text-zinc-900 underline-offset-2 hover:underline" onClick={onRefresh}>
        Refresh rates
      </button>
    </div>
  );
}

export function CurrencyPanel({
  settings,
  canManage,
  offline = false,
  onSaved,
}: {
  settings: BusinessSettings | null;
  canManage: boolean;
  offline?: boolean;
  onSaved: (next: BusinessSettings) => void;
}) {
  const currency = settings?.currency ?? "AED";
  const [choice, setChoice] = useState<CurrencyCode>(isSupportedCurrency(currency) ? currency : "AED");
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [board, setBoard] = useState<RateBoard | null>(null);
  const [boardError, setBoardError] = useState<string | null>(null);
  const [boardLoading, setBoardLoading] = useState(true);
  const [refreshTick, setRefreshTick] = useState(0);
  const [convertAmount, setConvertAmount] = useState("1299.50");
  const [convertSource, setConvertSource] = useState<CurrencyCode>(isSupportedCurrency(currency) ? currency : "AED");
  const [convertTarget, setConvertTarget] = useState<CurrencyCode>(currency === "PKR" ? "AED" : "PKR");
  const [convertResult, setConvertResult] = useState<ConvertResult | null>(null);
  const [convertError, setConvertError] = useState<string | null>(null);
  const [convertLoading, setConvertLoading] = useState(false);

  const options = (settings?.supported_currencies ?? []).filter(isSupportedCurrency);
  const codes = options.length > 0 ? options : [...SUPPORTED_CURRENCIES];
  const canSave = currencySaveEnabled(currency, choice, canManage && settings !== null && !offline, busy);
  const dirty = choice !== currency;

  useEffect(() => {
    if (isSupportedCurrency(currency)) {
      setChoice(currency);
      setConvertSource(currency);
      setConvertTarget(currency === "PKR" ? "AED" : "PKR");
    }
  }, [currency]);

  useEffect(() => {
    let cancelled = false;
    setBoardLoading(true);
    const refresh = refreshTick > 0 ? "&refresh=true" : "";
    void retailCall<RateBoard>(
      "GET",
      `/api/v1/settings/exchange-rates?source=${encodeURIComponent(currency)}&amount_cents=${PREVIEW_CENTS}${refresh}`,
    )
      .then((next) => {
        if (cancelled) return;
        setBoard(next);
        setBoardError(next.status === "unavailable" ? next.message ?? "Exchange rates are unavailable." : null);
      })
      .catch((caught: unknown) => {
        if (cancelled) return;
        setBoard(null);
        setBoardError(messageOf(caught, "Exchange rates are unavailable."));
      })
      .finally(() => {
        if (!cancelled) setBoardLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [currency, refreshTick]);

  const convertCents = centsOf(convertAmount);
  useEffect(() => {
    if (convertCents === null) {
      setConvertResult(null);
      setConvertError("Enter an amount with up to 2 decimal places.");
      return;
    }
    let cancelled = false;
    const timer = window.setTimeout(() => {
      setConvertLoading(true);
      void retailCall<ConvertResult>(
        "GET",
        `/api/v1/settings/exchange-rates/convert?source=${convertSource}&target=${convertTarget}&amount_cents=${convertCents}`,
      )
        .then((next) => {
          if (cancelled) return;
          setConvertResult(next);
          setConvertError(null);
        })
        .catch((caught: unknown) => {
          if (cancelled) return;
          setConvertResult(null);
          setConvertError(messageOf(caught, "Exchange rates are unavailable."));
        })
        .finally(() => {
          if (!cancelled) setConvertLoading(false);
        });
    }, 400);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [convertCents, convertSource, convertTarget]);

  const quotes = useMemo(() => new Map((board?.quotes ?? []).map((quote) => [quote.currency, quote])), [board]);
  const rows: RateRow[] = useMemo(
    () =>
      codes.map((code) => ({
        code,
        name: CURRENCY_NAMES[code],
        region: CURRENCY_REGIONS[code],
        quote: quotes.get(code) ?? null,
        isPrimary: code === currency,
      })),
    [codes, currency, quotes],
  );

  const discard = () => {
    if (isSupportedCurrency(currency)) setChoice(currency);
    setError(null);
    setNotice(null);
    setConfirming(false);
  };

  const save = async () => {
    if (busy || !canSave) return;
    setBusy(true);
    setError(null);
    try {
      const next = await retailCall<BusinessSettings>("PUT", "/api/v1/settings/currency", { currency: choice });
      onSaved(next);
      void syncBusinessCurrency().catch(() => undefined);
      setNotice(`${CURRENCY_NAMES[choice]} (${choice}) is now the business currency. Prices were not converted.`);
      setConfirming(false);
    } catch (caught) {
      setError(messageOf(caught, "Could not change the currency."));
    } finally {
      setBusy(false);
    }
  };

  const rateTone =
    boardLoading ? "busy" : boardError || board?.status === "unavailable" ? "danger" : board?.status === "cached" ? "warn" : "ok";
  const rateStatus = boardLoading
    ? "Loading"
    : boardError
      ? "Provider error"
      : board
        ? statusLabel(board.status)
        : "Unavailable";

  const columns: DataTableColumn<RateRow>[] = [
    {
      id: "currency",
      header: "Currency",
      cell: (row) => (
        <span className="flex min-w-0 flex-col">
          <span className="truncate font-semibold text-zinc-900">{row.name}</span>
          <span className="truncate text-xs text-zinc-500">{row.region}</span>
        </span>
      ),
    },
    {
      id: "code",
      header: "Code",
      cell: (row) => <span className="font-semibold tabular-nums">{row.code}</span>,
    },
    {
      id: "rate",
      header: `Exchange rate (1 ${currency} =)`,
      align: "right",
      cell: (row) => {
        if (row.isPrimary) return <span className="text-zinc-500">1.00</span>;
        if (boardError || !row.quote || row.quote.status === "unavailable" || !row.quote.rate) {
          return <span className="text-zinc-400">—</span>;
        }
        return <span className="tabular-nums">{showRate(row.quote.rate)}</span>;
      },
    },
    {
      id: "reference",
      header: "Reference amount",
      align: "right",
      cell: (row) => {
        if (row.isPrimary || row.quote?.status === "same") {
          return <span className="tabular-nums">{formatMoney(PREVIEW_CENTS, row.code)}</span>;
        }
        if (boardError || row.quote?.converted_cents == null || row.quote.status === "unavailable") {
          return <span className="text-zinc-400">Rate unavailable</span>;
        }
        return <span className="tabular-nums">{formatMoney(row.quote.converted_cents, row.code)}</span>;
      },
    },
    {
      id: "status",
      header: "Status",
      cell: (row) => {
        if (row.isPrimary) return <SettingsStatus tone="ok">Primary</SettingsStatus>;
        const status = row.quote?.status ?? (boardLoading ? "live" : "unavailable");
        const tone = status === "unavailable" ? "danger" : status === "cached" ? "warn" : "ok";
        return <SettingsStatus tone={tone}>{boardLoading && !row.quote ? "Loading" : statusLabel(status)}</SettingsStatus>;
      },
    },
    {
      id: "actions",
      header: <span className="sr-only">Actions</span>,
      align: "right",
      width: "3rem",
      cell: (row) => {
        const actions: RowActionItem[] = [
          {
            id: "set-primary",
            label: `Set ${row.code} as business currency`,
            hidden: !canManage || row.isPrimary,
            onSelect: () => {
              setChoice(row.code);
              setNotice(null);
              setError(null);
            },
          },
          {
            id: "estimate",
            label: `Estimate convert to ${row.code}`,
            onSelect: () => {
              setConvertTarget(row.code);
              setConvertSource(isSupportedCurrency(currency) ? currency : "AED");
            },
          },
        ];
        return <RowActionsMenu label={`Actions for ${row.code}`} actions={actions} />;
      },
    },
  ];

  return (
    <div className="flex min-w-0 flex-col gap-4" data-settings-finance-currency>
      <SettingsSection
        icon={<Coins className="h-4 w-4" aria-hidden="true" />}
        title="Business currency"
        description="Used for prices, sales, receipts and reports."
        action={<span className="text-xs font-semibold text-primary">Primary currency</span>}
      >
        <SettingsFormGrid>
          <SettingsField label="Currency" required hint={canManage ? null : "Only a business-wide administrator can change the currency."}>
            <SettingsSelect
              value={choice}
              disabled={!canManage || busy || offline || settings === null}
              onChange={(value) => {
                if (!isSupportedCurrency(value)) {
                  setError("Choose a supported currency code.");
                  return;
                }
                setChoice(value);
                setNotice(null);
                setError(null);
              }}
              options={codes.map((code) => ({ value: code, label: currencyOptionLabel(code) }))}
            />
          </SettingsField>
          <div className="rounded-xl border border-zinc-100 bg-zinc-50 px-3 py-3 text-sm text-zinc-600">
            <p className="font-semibold text-zinc-900">
              {choice} · {currencySymbol(choice)}
            </p>
            <p className="mt-1 text-xs">
              {CURRENCY_NAMES[choice]} · {CURRENCY_REGIONS[choice]}
            </p>
            <p className="mt-2 text-xs text-zinc-500">
              Changing currency does not multiply product prices. Completed sales keep the currency they were recorded in.
            </p>
          </div>
        </SettingsFormGrid>
      </SettingsSection>

      <SettingsSection
        icon={<RefreshCw className="h-4 w-4" aria-hidden="true" />}
        title="Exchange rates"
        description="Reference rates used for conversion estimates. Not posted financial amounts."
        action={<SettingsStatus tone={rateTone}>{rateStatus}</SettingsStatus>}
      >
        <SettingsFormGrid>
          <SettingsField label="Rate source" hint="Provided by the exchange-rate service. Not editable on this register.">
            <SettingsTextInput value={board?.provider?.trim() || (boardLoading ? "Loading…" : "Unavailable")} readOnly />
          </SettingsField>
          <SettingsField label="Last successful update">
            <SettingsTextInput
              value={boardLoading ? "Loading…" : board?.as_of ? stamp(board.as_of) : boardError ? "No successful update" : "Unknown time"}
              readOnly
            />
          </SettingsField>
        </SettingsFormGrid>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs text-zinc-500">
            {board?.status === "cached" ? "Showing the last cached rates until a live refresh succeeds." : null}
            {board?.message ? board.message : null}
            {boardError ? boardError : null}
          </p>
          <button
            type="button"
            onClick={() => setRefreshTick((value) => value + 1)}
            disabled={boardLoading || offline}
            className="box-border inline-flex h-10 items-center gap-2 rounded-xl border border-zinc-200 bg-white px-3 text-sm font-semibold text-zinc-800 hover:bg-zinc-50 disabled:opacity-50"
          >
            <RefreshCw className={`h-4 w-4 ${boardLoading ? "animate-spin" : ""}`} aria-hidden="true" />
            Refresh rates
          </button>
        </div>
      </SettingsSection>

      <SettingsSection
        icon={<Globe2 className="h-4 w-4" aria-hidden="true" />}
        title="Supported currencies"
        description="Currencies available for this business. Status reflects the exchange-rate feed, not a separate activation record."
      >
        {codes.length === 0 ? (
          <p className="text-sm text-zinc-500">Supported currencies load with the business settings.</p>
        ) : (
          <div className="min-w-0 overflow-x-auto">
            <DataTable
              aria-label="Supported currencies"
              minWidth="48rem"
              columns={columns}
              data={rows}
              getRowId={(row) => row.code}
              emptyState={{ title: "No supported currencies were returned." }}
            />
          </div>
        )}
      </SettingsSection>

      <SettingsSection
        icon={<BarChart3 className="h-4 w-4" aria-hidden="true" />}
        title="Currency conversion (estimates)"
        description="Estimates only. Reports default to the business currency; historical sales keep their original currency."
      >
        <SettingsFormGrid>
          <SettingsField label="Report currency" hint="Reports default to the business currency unless a report requests another code.">
            <SettingsTextInput value={currencyOptionLabel(isSupportedCurrency(currency) ? currency : "AED")} readOnly />
          </SettingsField>
          <SettingsField label="Conversion method" hint="Uses the latest successful rate from the exchange-rate service.">
            <SettingsTextInput value="Use latest available exchange rate" readOnly />
          </SettingsField>
        </SettingsFormGrid>
        <div className="mt-4 grid gap-3 rounded-xl border border-zinc-100 bg-zinc-50 p-3 sm:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)_minmax(0,1.2fr)] sm:items-end">
          <SettingsField label="Amount">
            <SettingsTextInput value={convertAmount} onChange={setConvertAmount} />
          </SettingsField>
          <button
            type="button"
            aria-label="Swap currencies"
            className="mb-0.5 inline-flex h-11 w-11 items-center justify-center self-end rounded-xl border border-zinc-200 bg-white"
            onClick={() => {
              setConvertSource(convertTarget);
              setConvertTarget(convertSource);
            }}
          >
            <ArrowLeftRight className="h-4 w-4" aria-hidden="true" />
          </button>
          <SettingsField label="From">
            <SettingsSelect
              value={convertSource}
              onChange={(value) => {
                if (isSupportedCurrency(value)) setConvertSource(value);
              }}
              options={SUPPORTED_CURRENCIES.map((code) => ({ value: code, label: `${code} · ${CURRENCY_NAMES[code]}` }))}
            />
          </SettingsField>
          <SettingsField label="To">
            <SettingsSelect
              value={convertTarget}
              onChange={(value) => {
                if (isSupportedCurrency(value)) setConvertTarget(value);
              }}
              options={SUPPORTED_CURRENCIES.map((code) => ({ value: code, label: `${code} · ${CURRENCY_NAMES[code]}` }))}
            />
          </SettingsField>
        </div>
        <p className="mt-3 text-sm text-zinc-600">
          {convertLoading
            ? "Checking the rate…"
            : convertResult
              ? `Estimate ${formatMoney(convertResult.converted_cents, convertResult.target_currency)} · 1 ${convertResult.source_currency} = ${showRate(convertResult.rate)} ${convertResult.target_currency} · ${statusLabel(convertResult.status)} · ${convertResult.provider}`
              : convertError ?? "No rate"}
        </p>
        <p className="mt-2 inline-flex items-start gap-2 text-xs text-zinc-500">
          <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          Estimates never recalculate completed sales, invoices or historical financial records.
        </p>
      </SettingsSection>

      {notice ? <p role="status" className="rounded-xl bg-emerald-50 px-4 py-3 text-sm text-emerald-800">{notice}</p> : null}
      {error && !confirming ? (
        <p role="alert" className="text-sm text-red-700">
          {error}
        </p>
      ) : null}

      <div className="rounded-xl border border-zinc-200 bg-white px-4 py-3">
        <SettingsSaveBar
          message="Prices keep their numbers. Completed sales retain the currency in which they were recorded."
          dirty={dirty}
          busy={busy}
          canSave={canSave}
          onDiscard={discard}
          onSave={() => {
            setError(null);
            setNotice(null);
            setConfirming(true);
          }}
        />
      </div>

      {confirming && isSupportedCurrency(currency) ? (
        <SettingsConfirmationDialog
          title={`Switch the business currency to ${choice}?`}
          subtitle={`${CURRENCY_NAMES[currency]} (${currency}) to ${CURRENCY_NAMES[choice]} (${choice})`}
          busy={busy}
          error={error}
          confirmLabel={busy ? "Saving…" : `Switch to ${choice}`}
          onCancel={() => setConfirming(false)}
          onConfirm={() => void save()}
        >
          <p>
            This does not convert prices. A product at {formatMoney(PREVIEW_CENTS, currency)} stays {formatMoney(PREVIEW_CENTS, choice)} and is only
            relabelled.
          </p>
          <p>Completed sales, invoices, receipts, returns and repairs keep the currency they were taken in.</p>
          <p>Sales still queued in {currency} stay in that currency. The server rejects a queued sale whose currency no longer matches.</p>
        </SettingsConfirmationDialog>
      ) : null}
    </div>
  );
}

export function CurrencySelector({ label, value, onChange }: { label: string; value: CurrencyCode; onChange: (value: CurrencyCode) => void }) {
  return (
    <label className="block text-sm">
      {label}
      <select
        aria-label={label}
        value={value}
        onChange={(event) => {
          if (isSupportedCurrency(event.target.value)) onChange(event.target.value);
        }}
        className="mt-1 h-11 w-full rounded-xl border border-zinc-200 bg-white px-3 text-sm"
      >
        {Object.keys(CURRENCY_NAMES).map((code) => (
          <option key={code} value={code}>
            {code} · {CURRENCY_NAMES[code as CurrencyCode]}
          </option>
        ))}
      </select>
    </label>
  );
}
