import {
  Capability,
  DEFAULT_MODULE_SETTINGS,
  countryTax,
  formatMoney,
  resolvePosPolicy,
  type BusinessSettings,
  type ModuleSettings,
  type PosPolicy,
} from "@ai-pos/shared-types";
import {
  CirclePercent,
  HandCoins,
  Info,
  Percent,
  Receipt,
  RotateCcw,
  Scale,
  ScrollText,
  Utensils,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useCapabilities } from "../../lib/capabilities";
import { RetailRequestError, retailCall } from "../../lib/retailClient";
import { settingsAuditSummary } from "./settingsAudit";
import {
  SettingsCard,
  SettingsField,
  SettingsFormGrid,
  SettingsOwnershipBadge,
  SettingsSaveBar,
  SettingsSelect,
  SettingsStatus,
  SettingsSwitch,
  SettingsTextInput,
} from "./settingsUi";

function modulesOf(raw: Partial<ModuleSettings> | null | undefined): ModuleSettings {
  return {
    ...DEFAULT_MODULE_SETTINGS,
    ...(raw ?? {}),
    tips_service_charge: {
      ...DEFAULT_MODULE_SETTINGS.tips_service_charge,
      ...(raw?.tips_service_charge ?? {}),
    },
    bags: { ...DEFAULT_MODULE_SETTINGS.bags, ...(raw?.bags ?? {}) },
    fefo: { ...DEFAULT_MODULE_SETTINGS.fefo, ...(raw?.fefo ?? {}) },
  };
}

function percentLabel(bps: number): string {
  const value = bps / 100;
  return Number.isInteger(value) ? `${value}%` : `${value.toFixed(2)}%`;
}

function parsePercent(value: string): number | null {
  const trimmed = value.trim().replace(/%/g, "");
  if (trimmed === "") return null;
  const num = Number(trimmed);
  if (!Number.isFinite(num) || num < 0 || num > 100) return null;
  return Math.round(num * 100);
}

function parseMoney(value: string): number | null {
  const trimmed = value.trim().replace(/,/g, "");
  if (trimmed === "") return null;
  const num = Number(trimmed);
  if (!Number.isFinite(num) || num < 0) return null;
  return Math.round(num * 100);
}

function reasonLabels(items: { label: string }[]): string {
  if (items.length === 0) return "None configured";
  if (items.length <= 3) return items.map((item) => item.label).join(", ");
  return `${items
    .slice(0, 2)
    .map((item) => item.label)
    .join(", ")} +${items.length - 2} more`;
}

function RuleSwitch({
  label,
  checked,
  hint,
  disabled,
  onChange,
}: {
  label: string;
  checked: boolean;
  hint?: string;
  disabled?: boolean;
  onChange?: (value: boolean) => void;
}) {
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <div className="flex min-w-0 items-center justify-between gap-3 rounded-xl border border-zinc-100 bg-zinc-50 px-3 py-2.5">
        <div className="min-w-0">
          <p className="text-sm font-medium text-zinc-900">{label}</p>
          {hint ? <p className="mt-0.5 text-[0.6875rem] leading-snug text-zinc-500">{hint}</p> : null}
        </div>
        <SettingsSwitch
          label={label}
          checked={checked}
          disabled={disabled === true || onChange == null}
          onChange={onChange ?? (() => undefined)}
        />
      </div>
    </div>
  );
}

function tillOf(settings: BusinessSettings | null, fallback: PosPolicy): PosPolicy {
  return resolvePosPolicy(settings?.pos_policy ?? fallback);
}

export function SalesPosRulesPanel({
  settings,
  currency,
  offline,
  canManage = false,
  restrictedReason = "Only a business-wide administrator can change till rules.",
  onSaved,
}: {
  settings: BusinessSettings | null;
  currency: string;
  offline: boolean;
  canManage?: boolean;
  restrictedReason?: string;
  onSaved?: (next: BusinessSettings) => void;
}) {
  const { profile, enabled, foodAndBeverage, modules, policy, available } = useCapabilities();
  const sourceTill = tillOf(settings, policy);
  const moduleSettings = modulesOf(settings?.module_settings ?? modules);
  const tips = moduleSettings.tips_service_charge;
  const bags = moduleSettings.bags;
  const taxMeta = countryTax(settings?.country || "AE");
  const taxName = taxMeta.tax_name;
  const rate = settings?.standard_rate_bps ?? 0;
  const vatOn = Boolean(settings?.vat_registered);
  const tipsOn = enabled.has(Capability.TipsServiceCharge);
  const giftOn = enabled.has(Capability.GiftCards);
  const groceryTill = enabled.has(Capability.Fefo) || enabled.has(Capability.WeighedItems);
  const openOrders = enabled.has(Capability.OpenOrders);
  const tables = enabled.has(Capability.Tables);
  const splitBills = enabled.has(Capability.SplitBills);
  const serialTracking = enabled.has(Capability.SerialTracking);
  const editable = canManage && !offline && settings != null;
  const locked = !editable;

  const [draft, setDraft] = useState<PosPolicy>(sourceTill);
  const [limitText, setLimitText] = useState(percentLabel(sourceTill.discounts.default_limit_bps).replace("%", ""));
  const [giftMinText, setGiftMinText] = useState((sourceTill.gift_cards.min_cents / 100).toFixed(2));
  const [giftMaxText, setGiftMaxText] = useState((sourceTill.gift_cards.max_cents / 100).toFixed(2));
  const [returnDays, setReturnDays] = useState(String(sourceTill.returns.window_days));
  const [exchangeDays, setExchangeDays] = useState(String(sourceTill.returns.exchange_window_days));
  const [saved, setSaved] = useState(JSON.stringify(sourceTill));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (busy) return;
    const next = tillOf(settings, policy);
    if (JSON.stringify(next) === saved) return;
    if (JSON.stringify(draft) !== saved) return;
    setDraft(next);
    setLimitText(percentLabel(next.discounts.default_limit_bps).replace("%", ""));
    setGiftMinText((next.gift_cards.min_cents / 100).toFixed(2));
    setGiftMaxText((next.gift_cards.max_cents / 100).toFixed(2));
    setReturnDays(String(next.returns.window_days));
    setExchangeDays(String(next.returns.exchange_window_days));
    setSaved(JSON.stringify(next));
  }, [settings, policy, busy, draft, saved]);

  const limitBps = parsePercent(limitText);
  const giftMin = parseMoney(giftMinText);
  const giftMax = parseMoney(giftMaxText);
  const windowDays = Number.parseInt(returnDays, 10);
  const exchangeWindow = Number.parseInt(exchangeDays, 10);

  const nextPolicy: PosPolicy = useMemo(
    () => ({
      ...draft,
      discounts: {
        ...draft.discounts,
        default_limit_bps: limitBps ?? draft.discounts.default_limit_bps,
      },
      gift_cards: {
        ...draft.gift_cards,
        min_cents: giftMin ?? draft.gift_cards.min_cents,
        max_cents: giftMax ?? draft.gift_cards.max_cents,
      },
      returns: {
        ...draft.returns,
        window_days: Number.isFinite(windowDays) ? windowDays : draft.returns.window_days,
        exchange_window_days: Number.isFinite(exchangeWindow) ? exchangeWindow : draft.returns.exchange_window_days,
      },
    }),
    [draft, limitBps, giftMin, giftMax, windowDays, exchangeWindow],
  );

  const dirty = JSON.stringify(nextPolicy) !== saved;
  const problem =
    limitBps === null
      ? "Enter the default discount limit as a percent from 0 to 100."
      : giftOn && (giftMin === null || giftMax === null || giftMin < 100)
        ? "Enter gift card amounts like 50.00 (at least 1.00)."
        : giftOn && giftMin != null && giftMax != null && giftMax < giftMin
          ? "The largest gift card must be at least the smallest."
          : !Number.isFinite(windowDays) || windowDays < 0
            ? "Enter a return window in days."
            : !Number.isFinite(exchangeWindow) || exchangeWindow < 0
              ? "Enter an exchange window in days."
              : null;

  const syncTone = offline ? "warn" : available || settings ? "ok" : "neutral";
  const syncLabel = offline ? "Offline snapshot" : available || settings ? "Synced" : "Waiting";

  const discard = () => {
    const next = tillOf(settings, policy);
    setDraft(next);
    setLimitText(percentLabel(next.discounts.default_limit_bps).replace("%", ""));
    setGiftMinText((next.gift_cards.min_cents / 100).toFixed(2));
    setGiftMaxText((next.gift_cards.max_cents / 100).toFixed(2));
    setReturnDays(String(next.returns.window_days));
    setExchangeDays(String(next.returns.exchange_window_days));
    setSaved(JSON.stringify(next));
    setError(null);
    setNotice(null);
  };

  const save = async () => {
    if (!editable || problem || !dirty) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const row = await retailCall<BusinessSettings>("PUT", "/api/v1/settings/pos-policy", nextPolicy);
      onSaved?.(row);
      const resolved = resolvePosPolicy(row.pos_policy);
      setDraft(resolved);
      setLimitText(percentLabel(resolved.discounts.default_limit_bps).replace("%", ""));
      setGiftMinText((resolved.gift_cards.min_cents / 100).toFixed(2));
      setGiftMaxText((resolved.gift_cards.max_cents / 100).toFixed(2));
      setReturnDays(String(resolved.returns.window_days));
      setExchangeDays(String(resolved.returns.exchange_window_days));
      setSaved(JSON.stringify(resolved));
      setNotice("Till rules saved. Other registers apply them on their next sync.");
    } catch (caught) {
      const message =
        caught instanceof RetailRequestError
          ? caught.message
          : caught instanceof Error
            ? caught.message
            : "Could not save the till rules.";
      setError(message);
    } finally {
      setBusy(false);
    }
  };

  const till = editable ? nextPolicy : sourceTill;

  return (
    <div className="flex min-w-0 flex-col gap-4" data-settings-sales-pos-rules>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <SettingsOwnershipBadge>
          {canManage
            ? "Business-wide administrators can edit till rules here. Changes sync with Business Pro and every register."
            : "Managed in Business Pro. This register shows the accepted till rules and does not edit them."}
        </SettingsOwnershipBadge>
        <SettingsStatus tone={syncTone}>{syncLabel}</SettingsStatus>
      </div>
      {!canManage ? <p className="text-sm text-zinc-600">{restrictedReason}</p> : null}
      {canManage && offline ? <p className="text-sm text-amber-800">Till rules cannot be saved while this register is offline.</p> : null}
      {error ? (
        <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </p>
      ) : null}
      {notice ? (
        <p role="status" className="rounded-xl bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          {notice}
        </p>
      ) : null}

      <div className="grid min-w-0 gap-4 xl:grid-cols-2">
        <SettingsCard
          icon={<Percent className="h-4 w-4" aria-hidden="true" />}
          title="Sales rules"
          description="Cashier discount limit and reasons every register enforces."
        >
          <SettingsFormGrid>
            <SettingsField label="Default discount limit" hint="Largest line discount without a manager override, unless the role sets its own.">
              {editable ? (
                <SettingsTextInput value={limitText} onChange={setLimitText} inputMode="decimal" placeholder="10" />
              ) : (
                <SettingsTextInput value={percentLabel(till.discounts.default_limit_bps)} readOnly />
              )}
            </SettingsField>
            <SettingsField label="Discount reasons" hint={`${till.discounts.reasons.length} configured`}>
              <SettingsTextInput value={reasonLabels(till.discounts.reasons)} readOnly />
            </SettingsField>
            <RuleSwitch
              label="Line discounts allowed"
              checked={till.discounts.default_limit_bps > 0}
              hint="Limit above zero means cashiers may discount within the cap."
              disabled={!editable}
              onChange={
                editable
                  ? (on) => {
                      setLimitText(on ? (limitText === "0" || limitText === "" ? "10" : limitText) : "0");
                      if (!on) setDraft({ ...draft, discounts: { ...draft.discounts, default_limit_bps: 0 } });
                    }
                  : undefined
              }
            />
            <RuleSwitch label="Reasons required" checked={till.discounts.reasons.length > 0} hint="Cashiers pick a reason from the shared list." disabled />
          </SettingsFormGrid>
        </SettingsCard>

        {foodAndBeverage ? (
          <SettingsCard
            icon={<RotateCcw className="h-4 w-4" aria-hidden="true" />}
            title="Order cancellations"
            description="Void rules for food and beverage. Retail returns do not apply."
          >
            <SettingsFormGrid>
              <RuleSwitch
                label="Manager PIN after dispatch"
                checked={till.voids.manager_pin_after_dispatch}
                hint="Required once the kitchen has started the order."
                disabled={!editable}
                onChange={
                  editable
                    ? (on) => setDraft({ ...draft, voids: { ...draft.voids, manager_pin_after_dispatch: on } })
                    : undefined
                }
              />
              <SettingsField label="Cancelled stock">
                <SettingsSelect
                  readOnly={locked}
                  value={till.voids.cancelled_stock}
                  onChange={(value) =>
                    setDraft({
                      ...draft,
                      voids: { ...draft.voids, cancelled_stock: value as PosPolicy["voids"]["cancelled_stock"] },
                    })
                  }
                  options={[
                    { value: "wasted", label: "Wasted" },
                    { value: "restock", label: "Restock when unopened" },
                  ]}
                />
              </SettingsField>
              <SettingsField label="Prepaid refund">
                <SettingsSelect
                  readOnly={locked}
                  value={till.voids.prepaid_refund}
                  onChange={(value) =>
                    setDraft({
                      ...draft,
                      voids: { ...draft.voids, prepaid_refund: value as PosPolicy["voids"]["prepaid_refund"] },
                    })
                  }
                  options={[
                    { value: "voucher", label: "Store credit / voucher" },
                    { value: "original", label: "Original tender" },
                  ]}
                />
              </SettingsField>
              <SettingsField label="Void reasons" hint={`${till.voids.reasons.length} configured`}>
                <SettingsTextInput value={reasonLabels(till.voids.reasons)} readOnly />
              </SettingsField>
            </SettingsFormGrid>
          </SettingsCard>
        ) : (
          <SettingsCard
            icon={<RotateCcw className="h-4 w-4" aria-hidden="true" />}
            title="Returns & refunds"
            description="Return window and conditions from the shared till policy."
          >
            <SettingsFormGrid>
              <SettingsField label="Return window (days)">
                {editable ? (
                  <SettingsTextInput value={returnDays} onChange={setReturnDays} inputMode="numeric" />
                ) : (
                  <SettingsTextInput value={String(till.returns.window_days)} readOnly />
                )}
              </SettingsField>
              <SettingsField label="Exchange window (days)" hint="0 means exchanges follow the return window only.">
                {editable ? (
                  <SettingsTextInput value={exchangeDays} onChange={setExchangeDays} inputMode="numeric" />
                ) : (
                  <SettingsTextInput value={String(till.returns.exchange_window_days)} readOnly />
                )}
              </SettingsField>
              <SettingsField label="Returns preset">
                <SettingsSelect
                  readOnly={locked}
                  value={till.returns.preset}
                  onChange={(value) =>
                    setDraft({
                      ...draft,
                      returns: { ...draft.returns, preset: value as PosPolicy["returns"]["preset"] },
                    })
                  }
                  options={[
                    { value: "electronics", label: "Electronics" },
                    { value: "fashion", label: "Fashion" },
                    { value: "custom", label: "Custom" },
                  ]}
                />
              </SettingsField>
              <SettingsField label="Return reasons" hint={`${till.returns.reasons.length} configured`}>
                <SettingsTextInput value={reasonLabels(till.returns.reasons)} readOnly />
              </SettingsField>
            </SettingsFormGrid>
            {till.returns.conditions.length > 0 ? (
              <ul className="mt-3 space-y-1.5 text-xs text-zinc-600">
                {till.returns.conditions.map((condition) => (
                  <li key={condition.key} className="flex flex-wrap items-baseline justify-between gap-2 rounded-lg bg-zinc-50 px-2.5 py-1.5">
                    <span className="font-medium text-zinc-800">{condition.label}</span>
                    <span className="tabular-nums text-zinc-500">
                      {condition.restock ? "Restock" : "No restock"}
                      {condition.fee_bps > 0 ? ` · fee ${percentLabel(condition.fee_bps)}` : ""}
                      {serialTracking && condition.serial_status ? ` · ${condition.serial_status.replace("_", " ")}` : ""}
                    </span>
                  </li>
                ))}
              </ul>
            ) : null}
          </SettingsCard>
        )}

        <SettingsCard
          icon={<Receipt className="h-4 w-4" aria-hidden="true" />}
          title="Taxes on sales"
          description={`Uses the country tax configuration from Tax & invoicing (${taxName}).`}
        >
          <SettingsFormGrid>
            <SettingsField label={`${taxName} on sales`}>
              <SettingsSelect
                readOnly
                value={vatOn ? "on" : "off"}
                options={[
                  { value: "on", label: `Charge ${taxName}` },
                  { value: "off", label: "Not registered" },
                ]}
              />
            </SettingsField>
            <SettingsField label={`Default ${taxName} rate`}>
              <SettingsTextInput value={vatOn ? percentLabel(rate) : "0%"} readOnly />
            </SettingsField>
            <SettingsField label="Price type">
              <SettingsSelect
                readOnly
                value={settings?.prices_include_vat ? "include" : "exclude"}
                options={[
                  { value: "exclude", label: `Exclude ${taxName}` },
                  { value: "include", label: `Include ${taxName}` },
                ]}
              />
            </SettingsField>
            <SettingsField label="Tax categories">
              <SettingsTextInput value="STANDARD · ZERO · EXEMPT" readOnly />
            </SettingsField>
          </SettingsFormGrid>
        </SettingsCard>

        {tipsOn ? (
          <SettingsCard
            icon={<HandCoins className="h-4 w-4" aria-hidden="true" />}
            title="Tips & service charges"
            description="Service charge and tip presets from module settings."
          >
            <SettingsFormGrid>
              <SettingsField label="Service charge">
                <SettingsTextInput value={percentLabel(tips.service_charge_bps)} readOnly />
              </SettingsField>
              <SettingsField label="Tip presets" hint="Shown at checkout when tips are enabled.">
                <SettingsTextInput
                  value={tips.tip_presets_bps.length ? tips.tip_presets_bps.map(percentLabel).join(" · ") : "None"}
                  readOnly
                />
              </SettingsField>
              <RuleSwitch label="Service charge taxable" checked={tips.service_charge_taxable} disabled />
              <RuleSwitch
                label="Dine-in only"
                checked={tips.dine_in_only}
                hint={tips.min_covers > 0 ? `Minimum covers: ${tips.min_covers}` : "No minimum covers"}
                disabled
              />
            </SettingsFormGrid>
          </SettingsCard>
        ) : giftOn ? (
          <SettingsCard
            icon={<CirclePercent className="h-4 w-4" aria-hidden="true" />}
            title="Gift cards"
            description="Issue limits from the shared till policy."
          >
            <SettingsFormGrid>
              <SettingsField label="Minimum amount">
                {editable ? (
                  <SettingsTextInput value={giftMinText} onChange={setGiftMinText} inputMode="decimal" />
                ) : (
                  <SettingsTextInput value={formatMoney(till.gift_cards.min_cents, currency)} readOnly />
                )}
              </SettingsField>
              <SettingsField label="Maximum amount">
                {editable ? (
                  <SettingsTextInput value={giftMaxText} onChange={setGiftMaxText} inputMode="decimal" />
                ) : (
                  <SettingsTextInput value={formatMoney(till.gift_cards.max_cents, currency)} readOnly />
                )}
              </SettingsField>
              <SettingsField label="Expiry">
                <SettingsTextInput
                  value={till.gift_cards.expiry_months == null ? "Never expires" : `${till.gift_cards.expiry_months} months`}
                  readOnly
                />
              </SettingsField>
              <RuleSwitch label="Gift cards enabled" checked={giftOn} hint="Module is on for this business." disabled />
            </SettingsFormGrid>
          </SettingsCard>
        ) : (
          <SettingsCard
            icon={<Scale className="h-4 w-4" aria-hidden="true" />}
            title="Rounding & totals"
            description="Shared monetary arithmetic with Business Pro and the API."
          >
            <SettingsFormGrid>
              <SettingsField label="Rounding method">
                <SettingsTextInput value="Smallest currency unit" readOnly />
              </SettingsField>
              <SettingsField label="Rounding mode">
                <SettingsTextInput value="Half away from zero (divHalfUp)" readOnly />
              </SettingsField>
              <RuleSwitch label="Preserve completed sales" checked hint="Policy changes never rewrite historical bills." disabled />
              <RuleSwitch label="Offline till uses last accepted policy" checked={!offline || available} disabled />
            </SettingsFormGrid>
          </SettingsCard>
        )}

        <SettingsCard
          icon={foodAndBeverage ? <Utensils className="h-4 w-4" aria-hidden="true" /> : <ScrollText className="h-4 w-4" aria-hidden="true" />}
          title="POS behaviour"
          description={
            foodAndBeverage
              ? "Open orders and floor features follow enabled modules for this profile."
              : "Checkout behaviour follows enabled modules for this profile."
          }
        >
          <SettingsFormGrid>
            {foodAndBeverage ? (
              <>
                <RuleSwitch label="Open tabs / orders" checked={openOrders} disabled />
                <RuleSwitch label="Tables & floor plan" checked={tables} disabled />
                <RuleSwitch label="Split bills" checked={splitBills} disabled />
                <SettingsField label="Profile">
                  <SettingsTextInput value={profile.replace(/_/g, " ")} readOnly />
                </SettingsField>
              </>
            ) : (
              <>
                <RuleSwitch label="Weighed items" checked={enabled.has(Capability.WeighedItems)} disabled />
                <RuleSwitch label="Serial tracking" checked={serialTracking} disabled />
                <RuleSwitch label="FEFO / expiry alerts" checked={enabled.has(Capability.Fefo)} disabled />
                <SettingsField label="Profile">
                  <SettingsTextInput value={profile.replace(/_/g, " ")} readOnly />
                </SettingsField>
              </>
            )}
          </SettingsFormGrid>
        </SettingsCard>

        {groceryTill ? (
          <SettingsCard
            icon={<Scale className="h-4 w-4" aria-hidden="true" />}
            title="Bags & departments"
            description="Grocery till extras from module settings."
          >
            <SettingsFormGrid>
              <RuleSwitch label="Bag fee enabled" checked={bags.enabled} disabled />
              <SettingsField label="Bag fee">
                <SettingsTextInput value={formatMoney(bags.fee_cents, currency)} readOnly />
              </SettingsField>
              <SettingsField label="Bag tax category">
                <SettingsTextInput value={bags.tax_category} readOnly />
              </SettingsField>
              <SettingsField label="Expiry alert (days)" hint="FEFO module alert window.">
                <SettingsTextInput value={String(moduleSettings.fefo.alert_days)} readOnly />
              </SettingsField>
            </SettingsFormGrid>
          </SettingsCard>
        ) : tipsOn || giftOn ? (
          <SettingsCard
            icon={<Scale className="h-4 w-4" aria-hidden="true" />}
            title="Rounding & totals"
            description="Shared monetary arithmetic with Business Pro and the API."
          >
            <SettingsFormGrid>
              <SettingsField label="Rounding method">
                <SettingsTextInput value="Smallest currency unit" readOnly />
              </SettingsField>
              <SettingsField label="Rounding mode">
                <SettingsTextInput value="Half away from zero (divHalfUp)" readOnly />
              </SettingsField>
              <RuleSwitch label="Preserve completed sales" checked hint="Policy changes never rewrite historical bills." disabled />
              <RuleSwitch label="Offline till uses last accepted policy" checked={!offline || available} disabled />
            </SettingsFormGrid>
          </SettingsCard>
        ) : null}

        {giftOn && tipsOn ? (
          <SettingsCard
            icon={<CirclePercent className="h-4 w-4" aria-hidden="true" />}
            title="Gift cards"
            description="Issue limits from the shared till policy."
          >
            <SettingsFormGrid>
              <SettingsField label="Minimum amount">
                {editable ? (
                  <SettingsTextInput value={giftMinText} onChange={setGiftMinText} inputMode="decimal" />
                ) : (
                  <SettingsTextInput value={formatMoney(till.gift_cards.min_cents, currency)} readOnly />
                )}
              </SettingsField>
              <SettingsField label="Maximum amount">
                {editable ? (
                  <SettingsTextInput value={giftMaxText} onChange={setGiftMaxText} inputMode="decimal" />
                ) : (
                  <SettingsTextInput value={formatMoney(till.gift_cards.max_cents, currency)} readOnly />
                )}
              </SettingsField>
              <SettingsField label="Expiry">
                <SettingsTextInput
                  value={till.gift_cards.expiry_months == null ? "Never expires" : `${till.gift_cards.expiry_months} months`}
                  readOnly
                />
              </SettingsField>
              <RuleSwitch label="Gift cards enabled" checked hint="Module is on for this business." disabled />
            </SettingsFormGrid>
          </SettingsCard>
        ) : null}
      </div>

      {canManage ? (
        <SettingsSaveBar
          dirty={dirty}
          busy={busy}
          canSave={editable && dirty && problem == null}
          onDiscard={discard}
          onSave={() => void save()}
          message={problem ?? "Changes sync with Business Pro and other registers."}
        />
      ) : null}

      <p className="inline-flex items-start gap-2 text-xs text-zinc-500 sm:text-sm">
        <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>
          Historical bills keep the discount, return and tax amounts they were saved with. Changing till rules applies on the
          next successful sync only.
        </span>
      </p>
      <p className="text-sm text-zinc-600">
        {settingsAuditSummary(settings?.updated_at, settings?.updated_by_name, settings?.timezone)}
      </p>
      {settings?.entitlement_revision ? (
        <p className="text-xs text-zinc-500">Revision {settings.entitlement_revision}. Stale register snapshots are refused.</p>
      ) : null}
    </div>
  );
}
