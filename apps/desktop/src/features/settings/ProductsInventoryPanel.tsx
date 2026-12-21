import {
  Capability,
  DEFAULT_MODULE_SETTINGS,
  PROFILE_PRESETS,
  Permission,
  isCapability,
  profileSpec,
  type BusinessSettings,
  type ModuleSettings,
} from "@ai-pos/shared-types";
import {
  Barcode,
  Boxes,
  ChevronRight,
  Info,
  Package,
  Scale,
  Tag,
  Timer,
  Utensils,
} from "lucide-react";
import type { ReactNode } from "react";
import { useEffect, useMemo, useState } from "react";
import { useShell } from "../../components/shell/ShellContext";
import { useCapabilities } from "../../lib/capabilities";
import { RetailRequestError, retailCall } from "../../lib/retailClient";
import { canOpenInventory, INVENTORY_TAB_HANDOFF, inventoryTabs } from "../inventory/tabs";
import { sameSelection, syncCapabilitiesFromSettings, toggleModule } from "./capabilityToggle";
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

function modulesOf(raw: Partial<ModuleSettings> | null | undefined): ModuleSettings {
  return {
    ...DEFAULT_MODULE_SETTINGS,
    ...(raw ?? {}),
    fefo: { ...DEFAULT_MODULE_SETTINGS.fefo, ...(raw?.fefo ?? {}) },
    weighed_items: {
      ...DEFAULT_MODULE_SETTINGS.weighed_items,
      ...(raw?.weighed_items ?? {}),
      embedded_barcodes: {
        ...DEFAULT_MODULE_SETTINGS.weighed_items.embedded_barcodes,
        ...(raw?.weighed_items?.embedded_barcodes ?? {}),
      },
    },
    bags: { ...DEFAULT_MODULE_SETTINGS.bags, ...(raw?.bags ?? {}) },
    department_keys: {
      ...DEFAULT_MODULE_SETTINGS.department_keys,
      ...(raw?.department_keys ?? {}),
      keys: raw?.department_keys?.keys ?? DEFAULT_MODULE_SETTINGS.department_keys.keys,
    },
  };
}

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
  onChange?: (value: boolean) => void;
}) {
  return <SettingsToggleField label={label} checked={checked} hint={hint} disabled={disabled} onChange={onChange} />;
}

function ManagementLink({
  label,
  icon,
  disabled,
  onClick,
}: {
  label: string;
  icon: ReactNode;
  disabled?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className="flex min-w-0 flex-1 items-center gap-3 rounded-xl border border-zinc-200 bg-white px-3 py-3 text-start transition hover:bg-zinc-50 disabled:cursor-not-allowed disabled:opacity-50"
    >
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">{icon}</span>
      <span className="min-w-0 flex-1 text-sm font-semibold text-zinc-900">{label}</span>
      <ChevronRight className="h-4 w-4 shrink-0 text-zinc-400" aria-hidden="true" />
    </button>
  );
}

export function ProductsInventoryPanel({
  settings,
  permissions,
  offline,
  canManage = false,
  restrictedReason = "Only a business-wide administrator can change catalogue module settings.",
  onSaved,
}: {
  settings: BusinessSettings | null;
  permissions: readonly string[];
  offline: boolean;
  canManage?: boolean;
  restrictedReason?: string;
  onSaved?: (next: BusinessSettings) => void;
}) {
  const { navigate } = useShell();
  const { profile, enabled, foodAndBeverage, modules, available } = useCapabilities();
  const sourceModules = modulesOf(settings?.module_settings ?? modules);
  const sourceCaps = useMemo(() => {
    if (settings?.capabilities?.length) return new Set(settings.capabilities.filter(isCapability));
    return new Set(enabled);
  }, [settings?.capabilities, enabled]);
  const editable = canManage && !offline && settings != null;
  const locked = !editable;
  const [draft, setDraft] = useState<ModuleSettings>(sourceModules);
  const [draftCaps, setDraftCaps] = useState(() => new Set(sourceCaps));
  const [saved, setSaved] = useState(JSON.stringify(sourceModules));
  const [savedCaps, setSavedCaps] = useState(() => [...sourceCaps].sort().join("\n"));
  const [alertDays, setAlertDays] = useState(String(sourceModules.fefo.alert_days));
  const [pluLength, setPluLength] = useState(String(sourceModules.weighed_items.embedded_barcodes.plu_length));
  const [prefixes, setPrefixes] = useState(sourceModules.weighed_items.embedded_barcodes.prefixes.join(", "));
  const [bagFee, setBagFee] = useState((sourceModules.bags.fee_cents / 100).toFixed(2));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (busy) return;
    const next = modulesOf(settings?.module_settings ?? modules);
    const nextCapsKey = [...sourceCaps].sort().join("\n");
    const modulesClean = JSON.stringify(draft) === saved;
    const capsClean = [...draftCaps].sort().join("\n") === savedCaps;
    if (!modulesClean || !capsClean) return;
    if (JSON.stringify(next) === saved && nextCapsKey === savedCaps) return;
    setDraft(next);
    setDraftCaps(new Set(sourceCaps));
    setAlertDays(String(next.fefo.alert_days));
    setPluLength(String(next.weighed_items.embedded_barcodes.plu_length));
    setPrefixes(next.weighed_items.embedded_barcodes.prefixes.join(", "));
    setBagFee((next.bags.fee_cents / 100).toFixed(2));
    setSaved(JSON.stringify(next));
    setSavedCaps(nextCapsKey);
  }, [settings, modules, sourceCaps, busy, draft, draftCaps, saved, savedCaps]);

  const parsedAlert = Number.parseInt(alertDays, 10);
  const parsedPlu = Number.parseInt(pluLength, 10);
  const parsedFee = Math.round((Number.parseFloat(bagFee || "0") || 0) * 100);
  const nextModules: ModuleSettings = {
    ...draft,
    fefo: { alert_days: Number.isFinite(parsedAlert) && parsedAlert > 0 ? parsedAlert : draft.fefo.alert_days },
    weighed_items: {
      ...draft.weighed_items,
      embedded_barcodes: {
        ...draft.weighed_items.embedded_barcodes,
        plu_length: Number.isFinite(parsedPlu) && parsedPlu > 0 ? parsedPlu : draft.weighed_items.embedded_barcodes.plu_length,
        prefixes: prefixes
          .split(/[\s,]+/)
          .map((part) => part.trim())
          .filter(Boolean),
      },
    },
    bags: { ...draft.bags, fee_cents: Number.isFinite(parsedFee) ? parsedFee : draft.bags.fee_cents },
  };
  const modulesDirty = JSON.stringify(nextModules) !== saved;
  const capsDirty = [...draftCaps].sort().join("\n") !== savedCaps;
  const dirty = modulesDirty || capsDirty;
  const problem =
    !Number.isFinite(parsedAlert) || parsedAlert < 1 || parsedAlert > 365
      ? "Enter an expiry alert window from 1 to 365 days."
      : null;

  const moduleSettings = editable ? nextModules : sourceModules;
  const barcodes = moduleSettings.weighed_items.embedded_barcodes;
  const bags = moduleSettings.bags;
  const spec = profileSpec(profile);
  const weighed = draftCaps.has(Capability.WeighedItems);
  const fefo = draftCaps.has(Capability.Fefo);
  const serial = draftCaps.has(Capability.SerialTracking);
  const variants = draftCaps.has(Capability.VariantsMatrix);
  const recipes = draftCaps.has(Capability.Recipes);
  const modifiers = draftCaps.has(Capability.MenuModifiers);
  const promotions = draftCaps.has(Capability.Promotions);
  const groceryTill = fefo || weighed;
  const tabs = inventoryTabs(profile, draftCaps, permissions);
  const canInventory = canOpenInventory(profile, draftCaps, permissions);
  const canOpen = (id: string) => canInventory && tabs.some((tab) => tab.id === id);
  const syncTone = offline ? "warn" : available || settings ? "ok" : "neutral";
  const syncLabel = offline ? "Offline snapshot" : available || settings ? "Synced with Business Pro" : "Waiting";

  const openTab = (tab: string) => {
    try {
      sessionStorage.setItem(INVENTORY_TAB_HANDOFF, tab);
    } catch {
      /* ignore quota */
    }
    navigate("inventory");
  };

  const discard = () => {
    const next = modulesOf(settings?.module_settings ?? modules);
    setDraft(next);
    setDraftCaps(new Set(sourceCaps));
    setAlertDays(String(next.fefo.alert_days));
    setPluLength(String(next.weighed_items.embedded_barcodes.plu_length));
    setPrefixes(next.weighed_items.embedded_barcodes.prefixes.join(", "));
    setBagFee((next.bags.fee_cents / 100).toFixed(2));
    setSaved(JSON.stringify(next));
    setSavedCaps([...sourceCaps].sort().join("\n"));
    setError(null);
    setNotice(null);
  };

  const save = async () => {
    if (!editable || problem || !dirty) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      let row: BusinessSettings | null = null;
      if (modulesDirty) {
        row = await retailCall<BusinessSettings>("PUT", "/api/v1/settings/modules", nextModules);
      }
      if (capsDirty) {
        const preset = new Set(PROFILE_PRESETS[profile]?.capabilities ?? []);
        row = await retailCall<BusinessSettings>("PUT", "/api/v1/settings/profile", {
          business_profile: profile,
          capabilities: sameSelection(draftCaps, preset) ? null : [...draftCaps],
        });
      }
      if (row == null) return;
      onSaved?.(row);
      syncCapabilitiesFromSettings(row);
      const resolved = modulesOf(row.module_settings ?? nextModules);
      const resolvedCaps = new Set((row.capabilities ?? [...draftCaps]).filter(isCapability));
      setDraft(resolved);
      setDraftCaps(resolvedCaps);
      setAlertDays(String(resolved.fefo.alert_days));
      setPluLength(String(resolved.weighed_items.embedded_barcodes.plu_length));
      setPrefixes(resolved.weighed_items.embedded_barcodes.prefixes.join(", "));
      setBagFee((resolved.bags.fee_cents / 100).toFixed(2));
      setSaved(JSON.stringify(resolved));
      setSavedCaps([...resolvedCaps].sort().join("\n"));
      setNotice("Module settings saved. Other registers apply them on their next sync.");
    } catch (caught) {
      const message =
        caught instanceof RetailRequestError
          ? caught.message
          : caught instanceof Error
            ? caught.message
            : "Could not save module settings.";
      setError(message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex min-w-0 flex-col gap-4" data-settings-products-inventory>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <SettingsOwnershipBadge>
          {canManage
            ? "Business-wide administrators can edit catalogue module settings here. Changes sync with Business Pro and every register."
            : "Only a business-wide administrator can change catalogue module settings on this register."}
        </SettingsOwnershipBadge>
        <SettingsStatus tone={syncTone}>{syncLabel}</SettingsStatus>
      </div>
      {!canManage ? <p className="text-sm text-zinc-600">{restrictedReason}</p> : null}
      {canManage && offline ? <p className="text-sm text-amber-800">Module settings cannot be saved while this register is offline.</p> : null}
      {error ? <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p> : null}
      {notice ? <p role="status" className="rounded-xl bg-emerald-50 px-4 py-3 text-sm text-emerald-800">{notice}</p> : null}

      <div className="grid min-w-0 gap-4 xl:grid-cols-2">
        <SettingsCard
          icon={<Package className="h-4 w-4" aria-hidden="true" />}
          title="Product catalogue"
          description="How this profile sells and identifies products. SKU and barcode stay on each product."
        >
          <SettingsFormGrid>
            <SettingsField label="Catalogue">
              <SettingsSelect
                readOnly
                value={foodAndBeverage ? "menu" : "products"}
                options={[
                  { value: "menu", label: "Menu products" },
                  { value: "products", label: "Product catalogue" },
                ]}
              />
            </SettingsField>
            <SettingsField label="Business profile">
              <SettingsTextInput value={spec.shortLabel} readOnly />
            </SettingsField>
            <SettingsField label="SKU & barcode" hint="No business-wide SKU generator. Values are set when creating a product.">
              <SettingsTextInput value="Per product in Inventory" readOnly />
            </SettingsField>
            <SettingsField label="Default price includes tax" hint="Starting choice from Tax & invoicing. Each product can differ.">
              <SettingsSelect
                readOnly
                value={settings?.prices_include_vat ? "include" : "exclude"}
                options={[
                  { value: "exclude", label: "Exclude tax" },
                  { value: "include", label: "Include tax" },
                ]}
              />
            </SettingsField>
          </SettingsFormGrid>
        </SettingsCard>

        <SettingsCard
          icon={<Barcode className="h-4 w-4" aria-hidden="true" />}
          title="Barcode & labels"
          description={weighed ? "Scale label rules from module settings." : "Retail barcodes are stored on each product."}
        >
          {weighed ? (
            <SettingsFormGrid>
              <SettingsField label="Scale barcode mode">
                <SettingsSelect
                  readOnly={locked}
                  value={barcodes.mode}
                  onChange={(value) =>
                    setDraft({
                      ...draft,
                      weighed_items: {
                        ...draft.weighed_items,
                        embedded_barcodes: {
                          ...draft.weighed_items.embedded_barcodes,
                          mode: value as "weight" | "price",
                        },
                      },
                    })
                  }
                  options={[
                    { value: "weight", label: "Weight (grams)" },
                    { value: "price", label: "Price (cents)" },
                  ]}
                />
              </SettingsField>
              <SettingsField label="PLU length">
                {editable ? (
                  <SettingsTextInput value={pluLength} onChange={setPluLength} inputMode="numeric" />
                ) : (
                  <SettingsTextInput value={String(barcodes.plu_length)} readOnly />
                )}
              </SettingsField>
              <SettingsField label="EAN-13 prefixes" hint="Two-digit prefixes the scales print.">
                {editable ? (
                  <SettingsTextInput value={prefixes} onChange={setPrefixes} />
                ) : (
                  <SettingsTextInput value={barcodes.prefixes.join(", ") || "—"} readOnly />
                )}
              </SettingsField>
              <RuleSwitch label="Weighed / PLU items" checked={weighed} hint="Module is on for this business." />
            </SettingsFormGrid>
          ) : (
            <SettingsFormGrid>
              <SettingsField label="Product barcodes">
                <SettingsTextInput value="Per product (EAN-13 / Code 128 at create)" readOnly />
              </SettingsField>
              <SettingsField label="Label printing">
                <SettingsTextInput value="From Inventory label print" readOnly />
              </SettingsField>
              <RuleSwitch label="Weighed / PLU items" checked={false} hint="Not enabled for this business." />
              <RuleSwitch label="Serial / IMEI tracking" checked={serial} />
            </SettingsFormGrid>
          )}
        </SettingsCard>

        <SettingsCard
          icon={<Boxes className="h-4 w-4" aria-hidden="true" />}
          title="Inventory & stock rules"
          description="Branch stock uses inventory_levels and stock_movements. Settings never rewrite on-hand quantities."
        >
          <SettingsFormGrid>
            <SettingsField label="Stock tracking">
              <SettingsTextInput value="Per branch (store / warehouse)" readOnly />
            </SettingsField>
            <SettingsField label="Stock movement path">
              <SettingsTextInput value="move_stock (server ledger)" readOnly />
            </SettingsField>
            {groceryTill ? (
              <>
                <RuleSwitch
                  label="Bag fee at till"
                  checked={bags.enabled}
                  hint={bags.enabled ? `Fee category ${bags.tax_category}` : "Off until enabled"}
                  disabled={!editable}
                  onChange={editable ? (on) => setDraft({ ...draft, bags: { ...draft.bags, enabled: on } }) : undefined}
                />
                <SettingsField label="Department keys" hint="Register category shortcuts.">
                  <SettingsTextInput
                    value={
                      moduleSettings.department_keys.keys.length
                        ? `${moduleSettings.department_keys.keys.length} configured`
                        : "None"
                    }
                    readOnly
                  />
                </SettingsField>
              </>
            ) : (
              <>
                <RuleSwitch label="Low stock from min reorder" checked hint="Per product / branch min_reorder_level." />
                <RuleSwitch label="Settings never change on-hand" checked hint="No second inventory ledger." />
              </>
            )}
          </SettingsFormGrid>
        </SettingsCard>

        <SettingsCard
          icon={<Tag className="h-4 w-4" aria-hidden="true" />}
          title="Pricing & discounts"
          description="Price lists and promotions stay on inventory and till modules. No invented costing toggles."
        >
          <SettingsFormGrid>
            <SettingsField label="Default tax on price">
              <SettingsSelect
                readOnly
                value={settings?.prices_include_vat ? "include" : "exclude"}
                options={[
                  { value: "exclude", label: "Exclude tax" },
                  { value: "include", label: "Include tax" },
                ]}
              />
            </SettingsField>
            <SettingsField label="Price lists">
              <SettingsTextInput value="Managed in Inventory → Price lists" readOnly />
            </SettingsField>
            <RuleSwitch
              label="Promotions module"
              checked={promotions}
              disabled={!editable}
              onChange={editable ? (on) => setDraftCaps(toggleModule(draftCaps, Capability.Promotions, on)) : undefined}
            />
            <RuleSwitch
              label="POS price override"
              checked={permissions.includes(Permission.PosPriceOverride)}
              hint="Permission on the signed-in role, not a business setting."
            />
          </SettingsFormGrid>
        </SettingsCard>

        {fefo ? (
          <SettingsCard
            icon={<Timer className="h-4 w-4" aria-hidden="true" />}
            title="Expiry & shelf life"
            description="FEFO batches and the shared alert window from module settings."
          >
            <SettingsFormGrid>
              <SettingsField label="Expiry alert (days before)">
                {editable ? (
                  <SettingsTextInput value={alertDays} onChange={setAlertDays} inputMode="numeric" />
                ) : (
                  <SettingsTextInput value={String(moduleSettings.fefo.alert_days)} readOnly />
                )}
              </SettingsField>
              <SettingsField label="Batch tracking">
                <SettingsTextInput value="By product batch / lot" readOnly />
              </SettingsField>
              <RuleSwitch label="Use FEFO (first expiry, first out)" checked={fefo} />
              <RuleSwitch label="Expiry workspace" checked={canOpen("expiry")} hint="Open Inventory → Expiry when permitted." />
            </SettingsFormGrid>
          </SettingsCard>
        ) : null}

        <SettingsCard
          icon={foodAndBeverage ? <Utensils className="h-4 w-4" aria-hidden="true" /> : <Scale className="h-4 w-4" aria-hidden="true" />}
          title="Business profile settings"
          description={`${spec.shortLabel} catalogue capabilities. Changes sync with Business Pro and every register.`}
          action={<SettingsStatus tone="ok">{spec.shortLabel}</SettingsStatus>}
        >
          <SettingsFormGrid>
            {foodAndBeverage ? (
              <>
                <RuleSwitch
                  label="Use recipes & ingredients"
                  checked={recipes}
                  disabled={!editable}
                  onChange={editable ? (on) => setDraftCaps(toggleModule(draftCaps, Capability.Recipes, on)) : undefined}
                />
                <RuleSwitch
                  label="Enable menu modifiers"
                  checked={modifiers}
                  disabled={!editable}
                  onChange={editable ? (on) => setDraftCaps(toggleModule(draftCaps, Capability.MenuModifiers, on)) : undefined}
                />
                <RuleSwitch
                  label="Allow weighed items (PLU)"
                  checked={weighed}
                  disabled={!editable}
                  onChange={editable ? (on) => setDraftCaps(toggleModule(draftCaps, Capability.WeighedItems, on)) : undefined}
                />
                <RuleSwitch
                  label="Enable serial / IMEI tracking"
                  checked={serial}
                  disabled={!editable}
                  onChange={editable ? (on) => setDraftCaps(toggleModule(draftCaps, Capability.SerialTracking, on)) : undefined}
                />
              </>
            ) : (
              <>
                <RuleSwitch
                  label="Size / colour variants"
                  checked={variants}
                  disabled={!editable}
                  onChange={editable ? (on) => setDraftCaps(toggleModule(draftCaps, Capability.VariantsMatrix, on)) : undefined}
                />
                <RuleSwitch
                  label="Enable serial / IMEI tracking"
                  checked={serial}
                  disabled={!editable}
                  onChange={editable ? (on) => setDraftCaps(toggleModule(draftCaps, Capability.SerialTracking, on)) : undefined}
                />
                <RuleSwitch
                  label="Allow weighed items (PLU)"
                  checked={weighed}
                  disabled={!editable}
                  onChange={editable ? (on) => setDraftCaps(toggleModule(draftCaps, Capability.WeighedItems, on)) : undefined}
                />
                <RuleSwitch
                  label="FEFO / expiry batches"
                  checked={fefo}
                  disabled={!editable}
                  onChange={editable ? (on) => setDraftCaps(toggleModule(draftCaps, Capability.Fefo, on)) : undefined}
                />
              </>
            )}
          </SettingsFormGrid>
        </SettingsCard>
      </div>

      <SettingsCard title="Units, categories & locations" description="Open existing inventory workflows. Permissions still apply.">
        <div className="flex min-w-0 flex-col gap-2 sm:flex-row">
          <ManagementLink
            label="Units of measure"
            icon={<Scale className="h-4 w-4" aria-hidden="true" />}
            disabled={!canOpen("units") || offline}
            onClick={() => openTab("units")}
          />
          <ManagementLink
            label="Product categories"
            icon={<Tag className="h-4 w-4" aria-hidden="true" />}
            disabled={!canOpen("categories") || offline}
            onClick={() => openTab("categories")}
          />
          <ManagementLink
            label="Stock locations"
            icon={<Boxes className="h-4 w-4" aria-hidden="true" />}
            disabled={!canOpen("stock") || offline}
            onClick={() => openTab("stock")}
          />
        </div>
        {!canInventory ? (
          <p className="mt-3 text-xs text-zinc-500">This sign-in cannot open Inventory & Stock.</p>
        ) : offline ? (
          <p className="mt-3 text-xs text-amber-800">Inventory stays closed while this register is offline.</p>
        ) : null}
      </SettingsCard>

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
          Changes sync with Business Pro and other registers after the server accepts them. Historical sales and product price
          snapshots stay unchanged.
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
