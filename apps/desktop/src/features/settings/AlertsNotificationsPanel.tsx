import { Capability, DEFAULT_MODULE_SETTINGS, type BusinessSettings, type ModuleSettings } from "@ai-pos/shared-types";
import {
  Bell,
  Info,
  Mail,
  MessageSquare,
  Package,
  RefreshCw,
  Smartphone,
  type LucideIcon,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import type { SyncState } from "../../components/shell/syncState";
import { subscriptionIsLocked, useCapabilities } from "../../lib/capabilities";
import { RetailRequestError, retailCall } from "../../lib/retailClient";
import { syncCapabilitiesFromSettings } from "./capabilityToggle";
import { settingsAuditSummary } from "./settingsAudit";
import {
  alertFilterCounts,
  buildAlertChannels,
  buildAlertEventRows,
  buildInventoryThresholdRow,
  buildOperationalRows,
  buildTemplateRows,
  filterAlertRows,
  fefoAlertDays,
  type AlertCatalogueRow,
  type AlertFilter,
} from "./alertsNotifications";
import {
  SettingsCard,
  SettingsField,
  SettingsFormGrid,
  SettingsOwnershipBadge,
  SettingsSaveBar,
  SettingsStatus,
  SettingsTextInput,
  SettingsToggleField,
} from "./settingsUi";

function modulesOf(raw: Partial<ModuleSettings> | null | undefined): ModuleSettings {
  return {
    ...DEFAULT_MODULE_SETTINGS,
    ...(raw ?? {}),
    fefo: { ...DEFAULT_MODULE_SETTINGS.fefo, ...(raw?.fefo ?? {}) },
    bags: { ...DEFAULT_MODULE_SETTINGS.bags, ...(raw?.bags ?? {}) },
    tips_service_charge: {
      ...DEFAULT_MODULE_SETTINGS.tips_service_charge,
      ...(raw?.tips_service_charge ?? {}),
    },
  };
}

const FILTERS: { id: AlertFilter; label: string }[] = [
  { id: "all", label: "All Alerts" },
  { id: "inventory", label: "Inventory" },
  { id: "sales", label: "Sales" },
  { id: "operations", label: "Operations" },
  { id: "finance", label: "Finance" },
  { id: "approvals", label: "Approvals" },
];

function channelIcon(id: string): LucideIcon {
  if (id.includes("email")) return Mail;
  if (id.includes("whatsapp") || id.includes("sms")) return Smartphone;
  return MessageSquare;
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

function EventSwitch({ row }: { row: AlertCatalogueRow }) {
  return <SettingsToggleField label={row.label} checked={row.enabled} hint={row.description} disabled />;
}

export function AlertsNotificationsPanel({
  settings,
  offline = false,
  canManage = false,
  onNavigate,
  onSaved,
  registerStatus = null,
}: {
  settings: BusinessSettings | null;
  offline?: boolean;
  canManage?: boolean;
  onNavigate: (id: string) => void;
  onSaved?: (next: BusinessSettings) => void;
  registerStatus?: SyncState | null;
}) {
  const { profile, enabled, available, modules } = useCapabilities();
  const locked = subscriptionIsLocked();
  const [filter, setFilter] = useState<AlertFilter>("all");
  const [query, setQuery] = useState("");
  const sourceModules = modulesOf(settings?.module_settings ?? modules);
  const [alertDaysText, setAlertDaysText] = useState(String(sourceModules.fefo.alert_days));
  const [fefoBusy, setFefoBusy] = useState(false);
  const [fefoError, setFefoError] = useState<string | null>(null);
  const fefoEditable = canManage && !offline && settings != null && !locked && enabled.has(Capability.Fefo);
  const parsedAlertDays = Number.parseInt(alertDaysText, 10);
  const fefoDirty =
    Number.isFinite(parsedAlertDays) && parsedAlertDays > 0 && parsedAlertDays !== sourceModules.fefo.alert_days;

  useEffect(() => {
    setAlertDaysText(String(sourceModules.fefo.alert_days));
  }, [sourceModules.fefo.alert_days]);

  const saveFefo = async () => {
    if (!fefoEditable || !fefoDirty || !Number.isFinite(parsedAlertDays) || parsedAlertDays < 1) return;
    setFefoBusy(true);
    setFefoError(null);
    try {
      const next = { ...sourceModules, fefo: { alert_days: parsedAlertDays } };
      const row = await retailCall<BusinessSettings>("PUT", "/api/v1/settings/modules", next);
      onSaved?.(row);
      syncCapabilitiesFromSettings(row);
      setAlertDaysText(String(modulesOf(row.module_settings).fefo.alert_days));
    } catch (caught) {
      setFefoError(
        caught instanceof RetailRequestError
          ? caught.message
          : caught instanceof Error
            ? caught.message
            : "Could not save the FEFO alert window.",
      );
    } finally {
      setFefoBusy(false);
    }
  };

  const alertDays = fefoAlertDays(settings);
  const inventory = buildInventoryThresholdRow(enabled, alertDays);
  const events = useMemo(() => buildAlertEventRows(enabled), [enabled]);
  const channels = useMemo(() => buildAlertChannels(), []);
  const templates = useMemo(() => buildTemplateRows(), []);
  const operational = useMemo(
    () =>
      buildOperationalRows({
        offline,
        registerLabel: registerStatus?.label ?? null,
        subscriptionOperational: settings?.subscription_operational ?? null,
      }),
    [offline, registerStatus?.label, settings?.subscription_operational],
  );

  const catalogue = useMemo(() => {
    const rows: AlertCatalogueRow[] = [...events];
    if (inventory) rows.push(inventory);
    rows.push(...operational);
    return rows;
  }, [events, inventory, operational]);

  const counts = useMemo(() => alertFilterCounts(catalogue), [catalogue]);
  const visibleEvents = useMemo(() => {
    const eventLike = catalogue.filter((row) => row.kind === "message_event" || row.kind === "inventory_threshold");
    return filterAlertRows(eventLike, filter, query);
  }, [catalogue, filter, query]);

  const syncTone = offline ? "warn" : locked ? "danger" : available || settings ? "ok" : "neutral";
  const syncLabel = offline
    ? "Offline snapshot"
    : locked
      ? "Subscription locked"
      : available || settings
        ? "Synced with Business Pro"
        : "Waiting";

  return (
    <div className="flex min-w-0 flex-col gap-4" data-settings-alerts-notifications>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <SettingsOwnershipBadge>
          Alert policy is shared with Business Pro. FEFO thresholds save with Products &amp; inventory / Modules when online.
        </SettingsOwnershipBadge>
        <SettingsStatus tone={syncTone}>{syncLabel}</SettingsStatus>
      </div>

      {offline ? (
        <p className="text-sm text-amber-800">
          This register is offline. Showing capability cards without live messaging connection status.
        </p>
      ) : null}

      <div className="flex min-w-0 flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex min-w-0 flex-wrap gap-2">
          {FILTERS.map((item) => {
            const active = filter === item.id;
            const count = counts[item.id];
            if (item.id !== "all" && count === 0) return null;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setFilter(item.id)}
                className={`inline-flex h-9 items-center rounded-xl px-3 text-xs font-semibold transition ${
                  active ? "bg-primary text-white" : "border border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-50"
                }`}
              >
                {item.label} ({count})
              </button>
            );
          })}
        </div>
        <div className="w-full min-w-0 lg:max-w-[16rem]">
          <SettingsTextInput value={query} onChange={setQuery} placeholder="Search alerts…" />
        </div>
      </div>

      <div className="grid min-w-0 gap-4 xl:grid-cols-2">
        <SettingsCard
          icon={<MessageSquare className="h-4 w-4" aria-hidden="true" />}
          title="Notification Channels"
          description="Customer message channels. Credentials stay in Business Pro Reach."
        >
          <ul className="space-y-2">
            {channels.map((row) => {
              const Icon = channelIcon(row.id);
              return (
                <li
                  key={row.id}
                  className="flex min-w-0 items-center justify-between gap-3 rounded-xl border border-zinc-100 bg-zinc-50 px-3 py-2.5"
                >
                  <span className="flex min-w-0 items-center gap-3">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                      <Icon className="h-4 w-4" aria-hidden="true" />
                    </span>
                    <span className="min-w-0">
                      <span className="block text-sm font-semibold text-zinc-900">{row.label}</span>
                      <span className="block text-[0.6875rem] text-zinc-500">{row.description}</span>
                    </span>
                  </span>
                  <SettingsStatus tone="busy">{row.statusLabel}</SettingsStatus>
                </li>
              );
            })}
          </ul>
          <p className="mt-3 text-xs text-zinc-500">
            Configure and test channels in Business Pro Reach. This register does not show Connect, Disconnect or secrets.
            {enabled.has(Capability.AxizReach) ? null : " AxizReach is not enabled on this business."}
          </p>
          <button type="button" className="mt-2 text-xs font-semibold text-primary" onClick={() => onNavigate("integrations")}>
            Open Integrations
          </button>
        </SettingsCard>

        <SettingsCard
          icon={<Bell className="h-4 w-4" aria-hidden="true" />}
          title="Event Alerts"
          description="Customer automations known to the messaging service. On/Off is not loaded on this register."
        >
          {visibleEvents.length === 0 ? (
            <p className="rounded-xl border border-dashed border-zinc-200 px-4 py-6 text-sm text-zinc-500">
              No alerts match this filter.
            </p>
          ) : (
            <div className="grid min-w-0 gap-2 sm:grid-cols-1">
              {visibleEvents.map((row) =>
                row.kind === "inventory_threshold" ? (
                  <div
                    key={row.id}
                    className="flex min-w-0 flex-col gap-2 rounded-xl border border-zinc-100 bg-zinc-50 px-3 py-2.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-zinc-900">{row.label}</p>
                        <p className="mt-0.5 text-[0.6875rem] text-zinc-500">{row.description}</p>
                      </div>
                      <SettingsStatus tone="ok">{row.statusLabel}</SettingsStatus>
                    </div>
                    <SettingsFormGrid>
                      <SettingsField label="Alert days" hint={fefoEditable ? "Saved with module settings." : undefined}>
                        <SettingsTextInput
                          value={fefoEditable ? alertDaysText : String(alertDays)}
                          readOnly={!fefoEditable}
                          onChange={setAlertDaysText}
                          inputMode="numeric"
                        />
                      </SettingsField>
                    </SettingsFormGrid>
                    {fefoError ? <p className="text-sm text-rose-600">{fefoError}</p> : null}
                    {canManage && enabled.has(Capability.Fefo) ? (
                      <SettingsSaveBar
                        dirty={fefoDirty}
                        busy={fefoBusy}
                        canSave={fefoEditable && fefoDirty}
                        onDiscard={() => {
                          setAlertDaysText(String(sourceModules.fefo.alert_days));
                          setFefoError(null);
                        }}
                        onSave={() => void saveFefo()}
                      />
                    ) : null}
                  </div>
                ) : (
                  <EventSwitch key={row.id} row={row} />
                ),
              )}
            </div>
          )}
        </SettingsCard>
      </div>

      <div className="grid min-w-0 gap-4 xl:grid-cols-2">
        <SettingsCard
          icon={<Info className="h-4 w-4" aria-hidden="true" />}
          title="Notification Rules"
          description="Recipient rules and condition matrices are not a register settings API."
        >
          <p className="text-sm text-zinc-600">
            Creating or changing notification rules is not available on this register. Customer message automations are
            toggled in Business Pro → Reach → Automations.
          </p>
          <p className="mt-3 text-xs text-zinc-500">Recipient editors and rule actions stay in Business Pro.</p>
        </SettingsCard>

        <SettingsCard
          icon={<Mail className="h-4 w-4" aria-hidden="true" />}
          title="Templates & Messages"
          description="Template bodies and variables stay in Business Pro Reach."
        >
          <ul className="space-y-2">
            {templates.map((row) => (
              <li
                key={row.id}
                className="flex min-w-0 items-center justify-between gap-3 rounded-xl border border-zinc-100 bg-zinc-50 px-3 py-2.5"
              >
                <span className="min-w-0">
                  <span className="block text-sm font-semibold text-zinc-900">{row.label}</span>
                  <span className="block text-[0.6875rem] text-zinc-500">{row.description}</span>
                </span>
                <SettingsStatus tone="busy">{row.statusLabel}</SettingsStatus>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-xs text-zinc-500">Template counts and previews are not invented without a messaging read.</p>
        </SettingsCard>
      </div>

      <div className="grid min-w-0 gap-4 xl:grid-cols-2">
        <SettingsCard
          icon={<Package className="h-4 w-4" aria-hidden="true" />}
          title="Operational Alerts"
          description="Register and subscription signals this page can observe without inventing events."
        >
          <div className="grid min-w-0 gap-2">
            {operational.map((row) => (
              <EventSwitch key={row.id} row={row} />
            ))}
          </div>
          {profile === "laundry" ? (
            <p className="mt-3 text-xs text-zinc-500">
              Laundry has no separate POS notification channel. Floor sync and session messages stay on laundry pages.
            </p>
          ) : null}
          {!enabled.has(Capability.Fefo) ? (
            <p className="mt-3 text-xs text-zinc-500">FEFO expiry alert days appear when the FEFO module is enabled.</p>
          ) : null}
        </SettingsCard>

        <SettingsCard
          icon={<RefreshCw className="h-4 w-4" aria-hidden="true" />}
          title="Synchronization & Ownership"
          description="Alert policy and credentials stay on the server."
        >
          <dl className="grid gap-3 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-zinc-500">Last Synced</dt>
              <dd className="font-semibold tabular-nums">{formatSynced(settings?.updated_at)}</dd>
            </div>
            <div>
              <dt className="text-zinc-500">Status</dt>
              <dd>
                <SettingsStatus tone={syncTone}>{offline ? "Offline" : available || settings ? "Synced" : "Waiting"}</SettingsStatus>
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
            {settingsAuditSummary(settings?.updated_at, settings?.updated_by_name)} Alert configuration syncs through
            Business Pro Reach and module settings. Secrets never enter POS SQLite or this UI.
          </p>
        </SettingsCard>
      </div>
    </div>
  );
}
