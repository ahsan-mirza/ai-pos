import { Capability, profileSpec, type BusinessSettings } from "@ai-pos/shared-types";
import {
  Building2,
  Check,
  ChevronRight,
  Crown,
  Package,
  Puzzle,
  ShoppingCart,
  Users,
  Utensils,
  type LucideIcon,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { DataTable, type DataTableColumn } from "../../components/DataTable";
import { subscriptionIsLocked, useCapabilities } from "../../lib/capabilities";
import { RetailRequestError, retailCall } from "../../lib/retailClient";
import { settingsAuditSummary } from "./settingsAudit";
import {
  buildAddonRows,
  buildModuleCatalogue,
  filterModuleCatalogue,
  formatPlanPeriod,
  moduleFilterCounts,
  parseBillingAccess,
  planFeatureBullets,
  type AddonRow,
  type BillingAccessSummary,
  type ModuleCatalogueRow,
  type ModuleFilter,
} from "./modulesAddons";
import {
  SettingsCard,
  SettingsField,
  SettingsOwnershipBadge,
  SettingsSelect,
  SettingsStatus,
  SettingsSwitch,
  SettingsTextInput,
} from "./settingsUi";

const FILTERS: { id: ModuleFilter; label: string }[] = [
  { id: "all", label: "All Modules" },
  { id: "enabled", label: "Enabled" },
  { id: "disabled", label: "Disabled" },
  { id: "addons", label: "Add-ons" },
];

function groupIcon(group: string): LucideIcon {
  if (group === "food_beverage") return Utensils;
  if (group === "customers") return Users;
  if (group === "inventory") return Package;
  if (group === "selling") return ShoppingCart;
  return Puzzle;
}

function formatSynced(value?: string | null): string {
  if (!value?.trim()) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString(undefined, {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function addonStatusLabel(status: AddonRow["status"]): string {
  if (status === "installed") return "Installed";
  if (status === "promo") return "Promo";
  return "Expired";
}

export function ModulesAddonsPanel({
  settings,
  offline = false,
  onNavigate,
}: {
  settings: BusinessSettings | null;
  offline?: boolean;
  onNavigate: (id: string) => void;
}) {
  const { profile, enabled, planned, available, foodAndBeverage } = useCapabilities();
  const locked = subscriptionIsLocked();
  const spec = profileSpec(profile);
  const [filter, setFilter] = useState<ModuleFilter>("all");
  const [query, setQuery] = useState("");
  const [access, setAccess] = useState<BillingAccessSummary | null>(null);
  const [accessNote, setAccessNote] = useState<string | null>(null);

  const catalogue = useMemo(
    () =>
      buildModuleCatalogue({
        profile,
        enabled,
        planned,
        purchased: settings?.purchased_capabilities,
        promotional: settings?.promotional_capabilities,
      }),
    [profile, enabled, planned, settings?.purchased_capabilities, settings?.promotional_capabilities],
  );

  const counts = useMemo(() => moduleFilterCounts(catalogue), [catalogue]);
  const visible = useMemo(() => filterModuleCatalogue(catalogue, filter, query), [catalogue, filter, query]);
  const addons = useMemo(
    () =>
      buildAddonRows({
        purchased: settings?.purchased_capabilities,
        promotional: settings?.promotional_capabilities,
        entitlementUntil: settings?.entitlement_until,
        promotionalUntil: settings?.promotional_until,
      }),
    [
      settings?.purchased_capabilities,
      settings?.promotional_capabilities,
      settings?.entitlement_until,
      settings?.promotional_until,
    ],
  );

  const enabledRows = useMemo(() => catalogue.filter((row) => row.state === "enabled"), [catalogue]);
  const features = planFeatureBullets(access);
  const period = formatPlanPeriod(access);
  const syncTone = offline ? "warn" : locked ? "danger" : available || settings ? "ok" : "neutral";
  const syncLabel = offline
    ? "Offline snapshot"
    : locked
      ? "Subscription locked"
      : available || settings
        ? "Synced with Business Pro"
        : "Waiting";

  useEffect(() => {
    if (offline) {
      setAccess(null);
      setAccessNote("Plan details unavailable offline.");
      return;
    }
    let cancelled = false;
    void retailCall<unknown>("GET", "/api/v1/billing/access")
      .then((raw) => {
        if (cancelled) return;
        setAccess(parseBillingAccess(raw));
        setAccessNote(null);
      })
      .catch((caught: unknown) => {
        if (cancelled) return;
        setAccess(null);
        if (caught instanceof RetailRequestError) {
          if (caught.code === "billing_unavailable" || caught.status === 404) {
            setAccessNote("Billing is not available for this tenant.");
            return;
          }
          setAccessNote(caught.message || "Plan details could not be loaded.");
          return;
        }
        setAccessNote("Plan details could not be loaded.");
      });
    return () => {
      cancelled = true;
    };
  }, [offline]);

  const enabledColumns: DataTableColumn<ModuleCatalogueRow>[] = [
    { id: "name", header: "Module", cell: (row) => <span className="font-medium text-zinc-900">{row.label}</span> },
    {
      id: "revision",
      header: "Revision",
      cell: () => (
        <span className="tabular-nums text-xs text-zinc-500">
          {settings?.entitlement_revision != null ? `r${settings.entitlement_revision}` : "—"}
        </span>
      ),
    },
    {
      id: "status",
      header: "Status",
      cell: () => <SettingsStatus tone="ok">Enabled</SettingsStatus>,
    },
  ];

  const settingsLinks = [
    { id: "sales", label: "POS Settings", icon: ShoppingCart, show: true },
    { id: "catalogue", label: "Inventory Settings", icon: Package, show: true },
    {
      id: "catalogue",
      label: "Kitchen & Recipes",
      icon: Utensils,
      show:
        foodAndBeverage &&
        (enabled.has(Capability.Recipes) || enabled.has(Capability.Kds) || enabled.has(Capability.MenuModifiers)),
    },
    { id: "customers", label: "Loyalty Settings", icon: Users, show: enabled.has(Capability.Loyalty) },
    { id: "laundry-services", label: "Laundry Settings", icon: Package, show: profile === "laundry" },
  ].filter((item, index, list) => item.show && list.findIndex((row) => row.label === item.label) === index);

  return (
    <div className="flex min-w-0 flex-col gap-4" data-settings-modules-addons>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <SettingsOwnershipBadge>
          Managed in Business Pro. This register shows the accepted modules and does not enable or purchase them.
        </SettingsOwnershipBadge>
        <SettingsStatus tone={syncTone}>{syncLabel}</SettingsStatus>
      </div>

      <div className="grid min-w-0 gap-4 xl:grid-cols-2">
        <SettingsCard
          icon={<Building2 className="h-4 w-4" aria-hidden="true" />}
          title="Business Profile"
          description="Current industry and module template. Locked on the register."
        >
          <SettingsField label="Business type">
            <SettingsSelect
              readOnly
              value={profile}
              options={[{ value: profile, label: spec.label }]}
            />
          </SettingsField>
          <p className="mt-2 text-xs text-zinc-500">{spec.description}</p>
        </SettingsCard>

        <SettingsCard
          icon={<Crown className="h-4 w-4" aria-hidden="true" />}
          title="Current Plan"
          description="Subscription and module count from the accepted server snapshot."
          action={
            access?.subscription?.plan_name ? (
              <SettingsStatus tone="busy">{access.subscription.plan_name}</SettingsStatus>
            ) : null
          }
        >
          <p className="text-sm font-semibold text-zinc-900">
            {counts.enabled} of {counts.all} modules enabled
            {access?.subscription?.cycle_name ? ` · ${access.subscription.cycle_name}` : ""}
          </p>
          {period ? <p className="mt-1 text-xs text-zinc-500">Period ends {period}</p> : null}
          {accessNote ? <p className="mt-1 text-xs text-zinc-500">{accessNote}</p> : null}
          {features.length > 0 ? (
            <ul className="mt-3 space-y-1.5">
              {features.map((item) => (
                <li key={item} className="flex items-center gap-2 text-xs text-zinc-700">
                  <Check className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                  {item}
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-3 text-xs text-zinc-500">
              {settings?.subscription_operational === false
                ? "Subscription is not operational."
                : "Plan features appear when billing access responds."}
            </p>
          )}
        </SettingsCard>
      </div>

      <div className="grid min-w-0 gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(16rem,20rem)]">
        <SettingsCard
          icon={<Puzzle className="h-4 w-4" aria-hidden="true" />}
          title="Business Modules"
          description="Eligible modules for this business type. Switches are read-only on the register."
        >
          <div className="mb-3 flex min-w-0 flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex min-w-0 flex-wrap gap-2">
              {FILTERS.map((item) => {
                const active = filter === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setFilter(item.id)}
                    className={`inline-flex h-9 items-center rounded-xl px-3 text-xs font-semibold transition ${
                      active ? "bg-primary text-white" : "border border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-50"
                    }`}
                  >
                    {item.label} ({counts[item.id]})
                  </button>
                );
              })}
            </div>
            <div className="w-full min-w-0 lg:max-w-[16rem]">
              <SettingsTextInput value={query} onChange={setQuery} placeholder="Search modules…" />
            </div>
          </div>
          {visible.length === 0 ? (
            <p className="rounded-xl border border-dashed border-zinc-200 px-4 py-6 text-sm text-zinc-500">No modules match this filter.</p>
          ) : (
            <div className="grid min-w-0 gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {visible.map((row) => {
                const Icon = groupIcon(row.group);
                return (
                  <article
                    key={row.id}
                    className="flex min-w-0 items-start gap-3 rounded-xl border border-zinc-200 bg-white px-3 py-3"
                  >
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                      <Icon className="h-4 w-4" aria-hidden="true" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <h3 className="text-sm font-semibold text-zinc-900">{row.label}</h3>
                          <p className="mt-0.5 line-clamp-2 text-[0.6875rem] leading-snug text-zinc-500">{row.description}</p>
                          {row.state === "planned" ? (
                            <p className="mt-1 text-[0.625rem] font-medium text-amber-700">Planned · not available yet</p>
                          ) : null}
                          {row.addon ? <p className="mt-1 text-[0.625rem] font-medium text-zinc-500">Add-on entitlement</p> : null}
                        </div>
                        <SettingsSwitch
                          label={row.label}
                          checked={row.state === "enabled"}
                          disabled
                          onChange={() => undefined}
                        />
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </SettingsCard>

        <div className="flex min-w-0 flex-col gap-4">
          <SettingsCard title="Add-ons" description="Purchased and promotional modules on this business.">
            {addons.length === 0 ? (
              <p className="text-sm text-zinc-500">No purchased or promotional add-ons on the accepted snapshot.</p>
            ) : (
              <ul className="space-y-2">
                {addons.map((row) => (
                  <li
                    key={row.id}
                    className="flex min-w-0 items-center justify-between gap-2 rounded-xl border border-zinc-100 bg-zinc-50 px-3 py-2.5"
                  >
                    <span className="min-w-0 truncate text-sm font-medium text-zinc-900">{row.label}</span>
                    <SettingsStatus tone={row.status === "expired" ? "warn" : "ok"}>{addonStatusLabel(row.status)}</SettingsStatus>
                  </li>
                ))}
              </ul>
            )}
            <p className="mt-3 text-xs text-zinc-500">Purchases and Install stay in Business Pro. This register does not activate add-ons locally.</p>
          </SettingsCard>

          <SettingsCard title="Enabled Modules" description="Modules currently entitled on this register.">
            <div className="min-w-0 overflow-x-auto">
              <DataTable
                aria-label="Enabled modules"
                minWidth="18rem"
                columns={enabledColumns}
                data={enabledRows}
                getRowId={(row) => row.id}
                emptyState={{ title: "No modules enabled." }}
              />
            </div>
            {filter !== "all" ? (
              <button type="button" className="mt-3 text-xs font-semibold text-primary" onClick={() => setFilter("all")}>
                View all modules
              </button>
            ) : null}
          </SettingsCard>
        </div>
      </div>

      <SettingsCard title="Module Settings" description="Open the related settings pages on this register.">
        <div className="grid min-w-0 gap-2 sm:grid-cols-2 xl:grid-cols-4">
          {settingsLinks.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.label}
                type="button"
                onClick={() => onNavigate(item.id)}
                className="flex min-w-0 items-center gap-3 rounded-xl border border-zinc-200 bg-white px-3 py-3 text-start transition hover:bg-zinc-50"
              >
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                  <Icon className="h-4 w-4" aria-hidden="true" />
                </span>
                <span className="min-w-0 flex-1 text-sm font-semibold text-zinc-900">{item.label}</span>
                <ChevronRight className="h-4 w-4 shrink-0 text-zinc-400" aria-hidden="true" />
              </button>
            );
          })}
        </div>
      </SettingsCard>

      <SettingsCard title="Synchronization & Ownership" description="Module authorization stays on the server and in the accepted SQLite snapshot.">
        <dl className="grid gap-3 text-sm sm:grid-cols-2 xl:grid-cols-4">
          <div>
            <dt className="text-zinc-500">Last Synced</dt>
            <dd className="font-semibold tabular-nums">{formatSynced(settings?.updated_at)}</dd>
          </div>
          <div>
            <dt className="text-zinc-500">Status</dt>
            <dd>
              <SettingsStatus tone={syncTone}>{offline ? "Offline" : locked ? "Locked" : available || settings ? "Synced" : "Waiting"}</SettingsStatus>
            </dd>
          </div>
          <div>
            <dt className="text-zinc-500">Config Version</dt>
            <dd className="font-semibold tabular-nums">
              {settings?.entitlement_revision != null ? `r${settings.entitlement_revision}` : "—"}
            </dd>
          </div>
          <div>
            <dt className="text-zinc-500">Ownership</dt>
            <dd className="font-semibold">Business Pro (Authoritative)</dd>
          </div>
        </dl>
        <p className="mt-3 text-xs text-zinc-500">
          {settingsAuditSummary(settings?.updated_at, settings?.updated_by_name)} Stale entitlement revisions are refused.
        </p>
      </SettingsCard>
    </div>
  );
}
