import {
  Capability,
  Permission,
  formatMoney,
  profileSpec,
  type BusinessSettings,
  type CustomerGroup,
} from "@ai-pos/shared-types";
import { CreditCard, Gift, Info, Settings2, Tag, Users } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { DataTable, type DataTableColumn } from "../../components/DataTable";
import { useShell } from "../../components/shell/ShellContext";
import { useCapabilities } from "../../lib/capabilities";
import { RetailRequestError, retailCall } from "../../lib/retailClient";
import { loadLoyaltyRules, type LoyaltyRules, type LoyaltyTier } from "../checkout/loyalty";
import { settingsAuditSummary } from "./settingsAudit";
import {
  SettingsCard,
  SettingsField,
  SettingsFormGrid,
  SettingsOwnershipBadge,
  SettingsSaveBar,
  SettingsSelect,
  SettingsStatus,
  SettingsTextInput,
  SettingsToggleField,
} from "./settingsUi";

function RuleSwitch({
  label,
  checked,
  hint,
  disabled = true,
  onChange,
}: {
  label: string;
  checked: boolean;
  hint?: string;
  disabled?: boolean;
  onChange?: (next: boolean) => void;
}) {
  return <SettingsToggleField label={label} checked={checked} hint={hint} disabled={disabled} onChange={onChange} />;
}

function multiplierLabel(pct: number): string {
  const value = pct / 10_000;
  return `${Number.isInteger(value) ? value.toFixed(1) : value.toFixed(2)}x`;
}

export function CustomersLoyaltyPanel({
  settings,
  currency,
  permissions,
  offline,
  canManage = false,
  restrictedReason = "Only a business-wide administrator can change loyalty settings.",
}: {
  settings: BusinessSettings | null;
  currency: string;
  permissions: readonly string[];
  offline: boolean;
  canManage?: boolean;
  restrictedReason?: string;
}) {
  const { navigate } = useShell();
  const { profile, enabled, foodAndBeverage, available } = useCapabilities();
  const loyaltyOn = enabled.has(Capability.Loyalty);
  const b2bOn = enabled.has(Capability.B2bCredit);
  const wholesalePricing = enabled.has(Capability.WholesalePricing);
  const canCustomers = permissions.includes(Permission.CustomersManage);
  const canPricing = permissions.includes(Permission.PortalPricingManage);
  const canCreditSale = permissions.includes(Permission.PosCreditSale);
  const showB2b = b2bOn && !foodAndBeverage;
  const [rules, setRules] = useState<LoyaltyRules | null>(null);
  const [baseline, setBaseline] = useState<string>("");
  const [groups, setGroups] = useState<CustomerGroup[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const spec = profileSpec(profile);
  const editable = canManage && !offline && loyaltyOn && rules != null;
  const dirty = rules != null && JSON.stringify(rules) !== baseline;
  const syncTone = offline ? "warn" : available || settings ? "ok" : "neutral";
  const syncLabel = offline ? "Offline snapshot" : available || settings ? "Synced with Business Pro" : "Waiting";

  useEffect(() => {
    let cancelled = false;
    if (!loyaltyOn) {
      setRules({ enabled: false, earn_per_unit: 0, redeem_cents: 1, min_redeem: 1, expiry_months: 0, tiers: [] });
      return;
    }
    void loadLoyaltyRules()
      .then((next) => {
        if (!cancelled) {
          setRules(next);
          setBaseline(JSON.stringify(next));
        }
      })
      .catch(() => {
        if (!cancelled) {
          const off = { enabled: false, earn_per_unit: 0, redeem_cents: 1, min_redeem: 1, expiry_months: 0, tiers: [] };
          setRules(off);
          setBaseline(JSON.stringify(off));
        }
      });
    return () => {
      cancelled = true;
    };
  }, [loyaltyOn]);

  const saveLoyalty = async () => {
    if (!rules || !editable) return;
    setBusy(true);
    setSaveError(null);
    setNotice(null);
    try {
      const saved = await retailCall<LoyaltyRules>("PUT", "/api/v1/loyalty/settings", {
        enabled: rules.enabled,
        earn_per_unit: rules.earn_per_unit,
        redeem_cents: rules.redeem_cents,
        min_redeem: rules.min_redeem,
        expiry_months: rules.expiry_months ?? 0,
        tiers: rules.tiers ?? [],
      });
      setRules(saved);
      setBaseline(JSON.stringify(saved));
      setNotice("Loyalty settings saved.");
    } catch (caught) {
      setSaveError(caught instanceof RetailRequestError ? caught.message : caught instanceof Error ? caught.message : "Could not save loyalty settings.");
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    let cancelled = false;
    if (offline || (!canPricing && !canCustomers) || foodAndBeverage) {
      setGroups([]);
      return;
    }
    void retailCall<CustomerGroup[]>("GET", "/api/v1/price-lists/groups")
      .then((rows) => {
        if (!cancelled) setGroups(rows);
      })
      .catch((caught: unknown) => {
        if (!cancelled) {
          setGroups([]);
          setLoadError(caught instanceof Error ? caught.message : "Customer groups could not be loaded.");
        }
      });
    return () => {
      cancelled = true;
    };
  }, [offline, canPricing, canCustomers, foodAndBeverage]);

  const tiers = rules?.tiers ?? [];
  const tierColumns: DataTableColumn<LoyaltyTier>[] = useMemo(
    () => [
      { id: "name", header: "Tier", cell: (row) => <span className="font-semibold text-zinc-900">{row.name}</span> },
      {
        id: "spend",
        header: `Min. spend (${currency})`,
        align: "right",
        cell: (row) => <span className="tabular-nums">{formatMoney(row.min_spend_cents, currency)}</span>,
      },
      {
        id: "mult",
        header: "Points multiplier",
        align: "right",
        cell: (row) => <span className="tabular-nums">{multiplierLabel(row.multiplier_pct)}</span>,
      },
      {
        id: "status",
        header: "Status",
        cell: () => <SettingsStatus tone="ok">Active</SettingsStatus>,
      },
    ],
    [currency],
  );

  const groupColumns: DataTableColumn<CustomerGroup>[] = useMemo(
    () => [
      { id: "name", header: "Group", cell: (row) => <span className="font-semibold text-zinc-900">{row.name}</span> },
      {
        id: "discount",
        header: "Discount (%)",
        align: "right",
        cell: (row) => <span className="tabular-nums">{(row.default_discount_bps / 100).toFixed(row.default_discount_bps % 100 === 0 ? 0 : 1)}%</span>,
      },
      {
        id: "tier",
        header: "Default tier",
        cell: (row) => row.default_tier?.replace(/_/g, " ") || "—",
      },
      {
        id: "lists",
        header: "Price lists",
        align: "right",
        cell: (row) => <span className="tabular-nums">{row.price_lists}</span>,
      },
      {
        id: "status",
        header: "Status",
        cell: (row) =>
          row.is_active ? <SettingsStatus tone="ok">Active</SettingsStatus> : <SettingsStatus tone="neutral">Off</SettingsStatus>,
      },
    ],
    [],
  );

  const earnEvery = rules ? formatMoney(100, currency) : "—";

  return (
    <div className="flex min-w-0 flex-col gap-4" data-settings-customers-loyalty>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <SettingsOwnershipBadge>
          Business-wide loyalty settings. Editable on this register when online with settings permission.
        </SettingsOwnershipBadge>
        <SettingsStatus tone={syncTone}>{syncLabel}</SettingsStatus>
      </div>

      <div className="grid min-w-0 gap-4 xl:grid-cols-2">
        <SettingsCard
          icon={<Users className="h-4 w-4" aria-hidden="true" />}
          title="Customer records"
          description="Customer creation, codes and validation from the shared customers API."
        >
          <SettingsFormGrid>
            <SettingsField label="Customer code" hint="Assigned by the server from the customer name. No configurable prefix.">
              <SettingsTextInput value="Auto (NAME-####)" readOnly />
            </SettingsField>
            <SettingsField label="Customer types">
              <SettingsSelect
                readOnly
                value={showB2b || wholesalePricing ? "both" : "retail"}
                options={[
                  { value: "retail", label: "Retail" },
                  { value: "both", label: "Retail & wholesale" },
                ]}
              />
            </SettingsField>
            <RuleSwitch
              label="Create at POS"
              checked
              hint="Registers may create customers; they do not edit existing records."
            />
            <RuleSwitch
              label="Search customers"
              checked
              hint="Lookup by name, mobile and membership code on the floor."
            />
          </SettingsFormGrid>
        </SettingsCard>

        {showB2b ? (
          <SettingsCard
            icon={<CreditCard className="h-4 w-4" aria-hidden="true" />}
            title="Credit & accounts"
            description="B2B credit is configured per customer. Limits and terms are not business-wide defaults."
          >
            <SettingsFormGrid>
              <RuleSwitch label="B2B credit module" checked={b2bOn} />
              <RuleSwitch
                label="Credit sales on this role"
                checked={canCreditSale}
                hint="Requires pos:credit_sale. Holds and overrides stay on the customer record."
              />
              <SettingsField label="Credit limits & terms">
                <SettingsTextInput value="Per customer (RETAIL cannot hold credit)" readOnly />
              </SettingsField>
              <SettingsField label="Statements & payments">
                <SettingsTextInput value={canCustomers ? "Customers workspace in Business Pro / register directory" : "Requires customers:manage"} readOnly />
              </SettingsField>
            </SettingsFormGrid>
          </SettingsCard>
        ) : (
          <SettingsCard
            icon={<CreditCard className="h-4 w-4" aria-hidden="true" />}
            title="Credit & accounts"
            description={
              foodAndBeverage
                ? "Restaurant and cafe do not use wholesale B2B accounts. Prior credit and balance clearing stay on Customers; unpaid dine-in bills stay on the order."
                : "B2B credit is not enabled for this business."
            }
          >
            <SettingsFormGrid>
              <RuleSwitch
                label="B2B credit ledger"
                checked={false}
                hint={foodAndBeverage ? "Wholesale module blocked for this profile." : "Module off."}
              />
              <RuleSwitch label="Guest / customer lookup" checked hint="Named customers stay available for history and loyalty." />
              <SettingsField label="Profile">
                <SettingsTextInput value={spec.shortLabel} readOnly />
              </SettingsField>
              <SettingsField label="Open customer directory">
                <button
                  type="button"
                  className="box-border h-11 w-full rounded-xl border border-zinc-200 bg-white px-3 text-start text-sm font-semibold text-zinc-900 hover:bg-zinc-50 disabled:opacity-50"
                  disabled={offline || !foodAndBeverage}
                  onClick={() => navigate("customers")}
                >
                  {foodAndBeverage ? "Open Customers" : "Managed in Business Pro"}
                </button>
              </SettingsField>
            </SettingsFormGrid>
          </SettingsCard>
        )}

        <SettingsCard
          icon={<Gift className="h-4 w-4" aria-hidden="true" />}
          title="Loyalty program"
          description={loyaltyOn ? "Points, rewards and member benefits from the shared loyalty settings." : "Loyalty is not enabled for this business."}
        >
          {!loyaltyOn ? (
            <p className="text-sm text-zinc-500">Turn on the Loyalty module to configure earn and redeem rules.</p>
          ) : rules === null ? (
            <p className="text-sm text-zinc-500">Loading loyalty settings…</p>
          ) : (
            <>
              {!canManage ? <p className="mb-3 text-sm text-zinc-600">{restrictedReason}</p> : null}
              {canManage && offline ? <p className="mb-3 text-sm text-amber-800">Loyalty settings cannot be saved while offline.</p> : null}
              <SettingsFormGrid>
                <RuleSwitch
                  label="Enable loyalty program"
                  checked={rules.enabled}
                  disabled={!editable}
                  onChange={(next) => setRules({ ...rules, enabled: next })}
                />
                <SettingsField label="Earning rule">
                  <SettingsTextInput value="Per amount paid (cash tenders)" readOnly />
                </SettingsField>
                <SettingsField label="Earn points for every" hint={`Points per ${earnEvery} paid × tier multiplier.`}>
                  <SettingsTextInput
                    value={String(rules.earn_per_unit)}
                    readOnly={!editable}
                    onChange={(value) => setRules({ ...rules, earn_per_unit: Math.max(0, Number(value.replace(/\D/g, "")) || 0) })}
                  />
                </SettingsField>
                <SettingsField label="Point value (minor units)" hint={`Minimum redeem ${rules.min_redeem} points.`}>
                  <SettingsTextInput
                    value={String(rules.redeem_cents)}
                    readOnly={!editable}
                    onChange={(value) => setRules({ ...rules, redeem_cents: Math.max(1, Number(value.replace(/\D/g, "")) || 1) })}
                  />
                </SettingsField>
                <SettingsField label="Minimum redeem points">
                  <SettingsTextInput
                    value={String(rules.min_redeem)}
                    readOnly={!editable}
                    onChange={(value) => setRules({ ...rules, min_redeem: Math.max(1, Number(value.replace(/\D/g, "")) || 1) })}
                  />
                </SettingsField>
                <SettingsField label="Points expiry (months)" hint="0 means never expires.">
                  <SettingsTextInput
                    value={String(rules.expiry_months ?? 0)}
                    readOnly={!editable}
                    onChange={(value) => setRules({ ...rules, expiry_months: Math.max(0, Number(value.replace(/\D/g, "")) || 0) })}
                  />
                </SettingsField>
                <SettingsField label="Redemption">
                  <SettingsTextInput value="Points tender at checkout" readOnly />
                </SettingsField>
              </SettingsFormGrid>
              {notice ? <p className="mt-3 text-sm text-emerald-700">{notice}</p> : null}
              {saveError ? <p className="mt-3 text-sm text-rose-600">{saveError}</p> : null}
              {canManage ? (
                <SettingsSaveBar
                  dirty={dirty}
                  busy={busy}
                  canSave={editable && dirty}
                  onDiscard={() => {
                    if (baseline) setRules(JSON.parse(baseline) as LoyaltyRules);
                    setSaveError(null);
                    setNotice(null);
                  }}
                  onSave={() => void saveLoyalty()}
                />
              ) : null}
            </>
          )}
        </SettingsCard>

        <SettingsCard
          icon={<Tag className="h-4 w-4" aria-hidden="true" />}
          title="Membership tiers"
          description="Loyalty tiers from Business Pro. Editing stays on Exports & loyalty."
        >
          {loyaltyOn ? (
            <div className="min-w-0 overflow-x-auto">
              <DataTable
                aria-label="Membership tiers"
                minWidth="28rem"
                columns={tierColumns}
                data={tiers}
                getRowId={(row) => `${row.name}-${row.min_spend_cents}`}
                emptyState={{ title: "No loyalty tiers configured." }}
              />
            </div>
          ) : (
            <p className="text-sm text-zinc-500">Tiers appear when the loyalty module is on.</p>
          )}
        </SettingsCard>

        {!foodAndBeverage ? (
          <SettingsCard
            icon={<Users className="h-4 w-4" aria-hidden="true" />}
            title="Customer groups"
            description="Groups and price lists from Inventory → Price lists. Not edited on this register."
          >
            <div className="min-w-0 overflow-x-auto">
              <DataTable
                aria-label="Customer groups"
                minWidth="32rem"
                columns={groupColumns}
                data={groups ?? []}
                getRowId={(row) => row.id}
                emptyState={{
                  title: offline
                    ? "Groups are unavailable offline."
                    : canPricing || canCustomers
                      ? "No customer groups configured."
                      : "Your role cannot load customer groups.",
                }}
              />
            </div>
            {wholesalePricing ? (
              <p className="mt-3 text-xs text-zinc-500">Wholesale pricing is enabled. Group discounts apply with price lists.</p>
            ) : null}
          </SettingsCard>
        ) : null}

        <SettingsCard
          icon={<Settings2 className="h-4 w-4" aria-hidden="true" />}
          title="Rules & options"
          description="General customer and loyalty behaviour on this register."
        >
          <div className="grid min-w-0 gap-2">
            <RuleSwitch label="Allow customer creation at POS" checked />
            <RuleSwitch label="Search by mobile / email / membership" checked />
            <RuleSwitch label="Show loyalty balance on POS" checked={loyaltyOn} hint={loyaltyOn ? "Balance loads with the customer." : "Loyalty module off."} />
            <RuleSwitch
              label="Require membership for loyalty benefits"
              checked={false}
              hint="Not a separate setting. Any named customer can earn when loyalty is on."
            />
            <RuleSwitch
              label="Allow customer statements (B2B)"
              checked={showB2b && canCustomers}
              hint={foodAndBeverage ? "Not used for restaurant/cafe B2B ledger." : showB2b ? "Statements use the customers API." : "B2B credit module off."}
            />
          </div>
        </SettingsCard>
      </div>

      {loadError ? (
        <p role="alert" className="text-sm text-red-700">
          {loadError}
        </p>
      ) : null}
      <p className="inline-flex items-start gap-2 text-xs text-zinc-500 sm:text-sm">
        <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>
          Shared with Business Pro. Loyalty, credit and group changes never rewrite historical sales or previously earned points
          beyond the shared ledger rules.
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
