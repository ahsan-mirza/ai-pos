import {
  Capability,
  type BusinessSettings,
  type DeliveryChannel,
  type PaymentsConfig,
} from "@ai-pos/shared-types";
import {
  Cable,
  CreditCard,
  Info,
  MessageSquare,
  Plug,
  Printer,
  RefreshCw,
  Truck,
  type LucideIcon,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { DataTable, type DataTableColumn } from "../../components/DataTable";
import type { SyncState } from "../../components/shell/syncState";
import { useCapabilities } from "../../lib/capabilities";
import { loadPaymentsConfig } from "../checkout/integratedPay";
import { channelsApi } from "../orders/ordersClient";
import { settingsAuditSummary } from "./settingsAudit";
import {
  buildIntegrationsCatalogue,
  connectedTableRows,
  featuredIntegrations,
  filterIntegrations,
  integrationFilterCounts,
  type IntegrationFilter,
  type IntegrationRow,
} from "./integrationsCatalogue";
import {
  SettingsCard,
  SettingsField,
  SettingsFormGrid,
  SettingsOwnershipBadge,
  SettingsStatus,
  SettingsTextInput,
} from "./settingsUi";

const FILTERS: { id: IntegrationFilter; label: string }[] = [
  { id: "all", label: "All Integrations" },
  { id: "connected", label: "Connected" },
  { id: "available", label: "Available" },
  { id: "pos_devices", label: "POS & Devices" },
  { id: "business_systems", label: "Business Systems" },
  { id: "communication", label: "Communication" },
];

function categoryIcon(row: IntegrationRow): LucideIcon {
  if (row.category === "payments") return CreditCard;
  if (row.category === "delivery") return Truck;
  if (row.category === "communication") return MessageSquare;
  if (row.category === "hardware") return Printer;
  return Plug;
}

function statusTone(row: IntegrationRow): "ok" | "warn" | "neutral" | "busy" {
  if (row.state === "connected") return "ok";
  if (row.state === "paused") return "warn";
  if (row.state === "managed") return "busy";
  return "neutral";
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

export function IntegrationsPanel({
  settings,
  offline = false,
  onNavigate,
  registerStatus = null,
}: {
  settings: BusinessSettings | null;
  offline?: boolean;
  onNavigate: (id: string) => void;
  registerStatus?: SyncState | null;
}) {
  const { enabled, foodAndBeverage, available } = useCapabilities();
  const [filter, setFilter] = useState<IntegrationFilter>("all");
  const [query, setQuery] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [payments, setPayments] = useState<PaymentsConfig | null>(null);
  const [channels, setChannels] = useState<DeliveryChannel[] | null>(null);
  const [paymentsLoaded, setPaymentsLoaded] = useState(() => offline);
  const [channelsLoaded, setChannelsLoaded] = useState(() => offline);
  const [loadNote, setLoadNote] = useState<string | null>(() =>
    offline ? "This register is offline. Showing capability cards without live connection status." : null,
  );

  useEffect(() => {
    if (offline) {
      setPayments(null);
      setChannels(null);
      setPaymentsLoaded(true);
      setChannelsLoaded(true);
      setLoadNote("This register is offline. Showing capability cards without live connection status.");
      return;
    }
    let cancelled = false;
    setLoadNote(null);
    setPaymentsLoaded(false);
    setChannelsLoaded(false);

    const wantPayments = enabled.has(Capability.CardTerminals) || enabled.has(Capability.Bnpl);
    const wantChannels = foodAndBeverage && enabled.has(Capability.DeliveryChannels);

    if (!wantPayments) {
      setPayments(null);
      setPaymentsLoaded(true);
    } else {
      void loadPaymentsConfig()
        .then((config) => {
          if (cancelled) return;
          setPayments(config);
          setPaymentsLoaded(true);
        })
        .catch(() => {
          if (cancelled) return;
          setPayments(null);
          setPaymentsLoaded(true);
        });
    }

    if (!wantChannels) {
      setChannels(null);
      setChannelsLoaded(true);
    } else {
      void channelsApi
        .list()
        .then((list) => {
          if (cancelled) return;
          setChannels(list);
          setChannelsLoaded(true);
        })
        .catch(() => {
          if (cancelled) return;
          setChannels([]);
          setChannelsLoaded(true);
          setLoadNote((current) => current ?? "Delivery channels could not be loaded.");
        });
    }

    return () => {
      cancelled = true;
    };
  }, [offline, enabled, foodAndBeverage]);

  const catalogue = useMemo(
    () =>
      buildIntegrationsCatalogue({
        enabled,
        foodAndBeverage,
        payments,
        channels,
        paymentsLoaded,
        channelsLoaded,
      }),
    [enabled, foodAndBeverage, payments, channels, paymentsLoaded, channelsLoaded],
  );

  const counts = useMemo(() => integrationFilterCounts(catalogue), [catalogue]);
  const visible = useMemo(() => filterIntegrations(catalogue, filter, query), [catalogue, filter, query]);
  const featured = useMemo(() => featuredIntegrations(catalogue), [catalogue]);
  const connected = useMemo(() => connectedTableRows(catalogue), [catalogue]);

  const selected = useMemo(() => {
    if (selectedId) {
      const match = catalogue.find((row) => row.id === selectedId);
      if (match) return match;
    }
    return visible[0] ?? catalogue[0] ?? null;
  }, [selectedId, visible, catalogue]);

  const syncTone = offline ? "warn" : available || settings ? "ok" : "neutral";
  const syncLabel = offline ? "Offline snapshot" : available || settings ? "Synced with Business Pro" : "Waiting";

  const activeChannels = channels?.filter((item) => item.is_active).length ?? 0;
  const paymentsReady = Boolean(payments?.card_provider.configured || payments?.bnpl.some((item) => item.configured));

  const connectedColumns: DataTableColumn<IntegrationRow>[] = [
    {
      id: "name",
      header: "Integration",
      cell: (row) => (
        <button type="button" className="text-start font-medium text-zinc-900 hover:text-primary" onClick={() => setSelectedId(row.id)}>
          {row.name}
        </button>
      ),
    },
    { id: "type", header: "Type", cell: (row) => <span className="text-xs text-zinc-600">{row.typeLabel}</span> },
    {
      id: "status",
      header: "Status",
      cell: (row) => <SettingsStatus tone={statusTone(row)}>{row.statusLabel}</SettingsStatus>,
    },
    {
      id: "sync",
      header: "Last Sync",
      cell: () => <span className="tabular-nums text-xs text-zinc-500">—</span>,
    },
  ];

  return (
    <div className="flex min-w-0 flex-col gap-4" data-settings-integrations>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <SettingsOwnershipBadge>
          Managed in Business Pro. This register shows accepted connection status and does not store API secrets.
        </SettingsOwnershipBadge>
        <SettingsStatus tone={syncTone}>{syncLabel}</SettingsStatus>
      </div>

      {loadNote ? <p className="text-sm text-amber-800">{loadNote}</p> : null}

      <div className="flex min-w-0 flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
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
          <SettingsTextInput value={query} onChange={setQuery} placeholder="Search integrations…" />
        </div>
      </div>

      {featured.length > 0 ? (
        <SettingsCard title="Featured Integrations" description="Active connections visible on this register.">
          <div className="grid min-w-0 gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {featured.map((row) => {
              const Icon = categoryIcon(row);
              return (
                <button
                  key={row.id}
                  type="button"
                  onClick={() => setSelectedId(row.id)}
                  className={`flex min-w-0 items-start gap-3 rounded-xl border px-3 py-3 text-start transition hover:bg-zinc-50 ${
                    selected?.id === row.id ? "border-primary bg-primary/5" : "border-zinc-200 bg-white"
                  }`}
                >
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                    <Icon className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-start justify-between gap-2">
                      <span className="text-sm font-semibold text-zinc-900">{row.name}</span>
                      <SettingsStatus tone={statusTone(row)}>{row.statusLabel}</SettingsStatus>
                    </span>
                    <span className="mt-0.5 block line-clamp-2 text-[0.6875rem] leading-snug text-zinc-500">{row.description}</span>
                  </span>
                </button>
              );
            })}
          </div>
        </SettingsCard>
      ) : null}

      <div className="grid min-w-0 gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(16rem,22rem)]">
        <SettingsCard title="Available Integrations" description="Providers and modules this register can surface.">
          {visible.length === 0 ? (
            <p className="rounded-xl border border-dashed border-zinc-200 px-4 py-6 text-sm text-zinc-500">
              No integrations match this filter.
            </p>
          ) : (
            <div className="grid min-w-0 gap-3 sm:grid-cols-2">
              {visible.map((row) => {
                const Icon = categoryIcon(row);
                return (
                  <button
                    key={row.id}
                    type="button"
                    onClick={() => setSelectedId(row.id)}
                    className={`flex min-w-0 items-start gap-3 rounded-xl border px-3 py-3 text-start transition hover:bg-zinc-50 ${
                      selected?.id === row.id ? "border-primary bg-primary/5" : "border-zinc-200 bg-white"
                    }`}
                  >
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                      <Icon className="h-4 w-4" aria-hidden="true" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-start justify-between gap-2">
                        <span className="text-sm font-semibold text-zinc-900">{row.name}</span>
                        <SettingsStatus tone={statusTone(row)}>{row.statusLabel}</SettingsStatus>
                      </span>
                      <span className="mt-0.5 block line-clamp-2 text-[0.6875rem] leading-snug text-zinc-500">{row.description}</span>
                      <span className="mt-1 block text-[0.625rem] font-medium text-zinc-500">{row.typeLabel}</span>
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </SettingsCard>

        <div className="flex min-w-0 flex-col gap-4">
          <SettingsCard
            icon={<Info className="h-4 w-4" aria-hidden="true" />}
            title={selected ? selected.name : "Selected integration"}
            description={selected?.typeLabel ?? "Choose an integration to inspect."}
          >
            {!selected ? (
              <p className="text-sm text-zinc-500">No integration selected.</p>
            ) : (
              <>
                <div className="mb-3 flex flex-wrap items-center gap-2">
                  <SettingsStatus tone={statusTone(selected)}>{selected.statusLabel}</SettingsStatus>
                  {selected.navigateTo ? (
                    <button
                      type="button"
                      className="text-xs font-semibold text-primary"
                      onClick={() => onNavigate(selected.navigateTo!)}
                    >
                      Open register settings
                    </button>
                  ) : null}
                </div>
                <SettingsFormGrid>
                  {selected.details.map((item) => (
                    <SettingsField key={item.label} label={item.label}>
                      <p className="break-all text-sm font-medium text-zinc-900">{item.value}</p>
                    </SettingsField>
                  ))}
                </SettingsFormGrid>
                {selected.honesty ? <p className="mt-3 text-xs text-zinc-500">{selected.honesty}</p> : null}
                <p className="mt-3 text-xs text-zinc-500">
                  Connect, disconnect, Install and credential edits stay in Business Pro. Secrets are never shown here.
                </p>
              </>
            )}
          </SettingsCard>

          <SettingsCard
            icon={<Cable className="h-4 w-4" aria-hidden="true" />}
            title="Sync & Health"
            description="Metrics this register can observe without inventing a sync engine."
          >
            <dl className="grid grid-cols-2 gap-3 text-sm">
              <div className="rounded-xl border border-zinc-100 bg-zinc-50 px-3 py-2.5">
                <dt className="text-[0.6875rem] text-zinc-500">Healthy connections</dt>
                <dd className="mt-1 font-semibold tabular-nums text-zinc-900">
                  {offline ? "—" : connected.filter((row) => row.state === "connected").length}
                </dd>
              </div>
              <div className="rounded-xl border border-zinc-100 bg-zinc-50 px-3 py-2.5">
                <dt className="text-[0.6875rem] text-zinc-500">Active delivery channels</dt>
                <dd className="mt-1 font-semibold tabular-nums text-zinc-900">{offline ? "—" : activeChannels}</dd>
              </div>
              <div className="rounded-xl border border-zinc-100 bg-zinc-50 px-3 py-2.5">
                <dt className="text-[0.6875rem] text-zinc-500">Payments configured</dt>
                <dd className="mt-1 font-semibold text-zinc-900">{offline ? "—" : paymentsReady ? "Yes" : payments ? "No" : "—"}</dd>
              </div>
              <div className="rounded-xl border border-zinc-100 bg-zinc-50 px-3 py-2.5">
                <dt className="text-[0.6875rem] text-zinc-500">Pending queue</dt>
                <dd className="mt-1 font-semibold tabular-nums text-zinc-900">
                  {registerStatus?.title?.match(/\d+/)?.[0] ?? "—"}
                </dd>
              </div>
              <div className="rounded-xl border border-zinc-100 bg-zinc-50 px-3 py-2.5">
                <dt className="text-[0.6875rem] text-zinc-500">Register</dt>
                <dd className="mt-1 font-semibold text-zinc-900">{offline ? "Offline" : registerStatus?.label ?? "Online"}</dd>
              </div>
              <div className="rounded-xl border border-zinc-100 bg-zinc-50 px-3 py-2.5">
                <dt className="text-[0.6875rem] text-zinc-500">Config version</dt>
                <dd className="mt-1 inline-flex items-center gap-1 font-semibold tabular-nums text-zinc-900">
                  <RefreshCw className="h-3 w-3 text-zinc-400" aria-hidden="true" />
                  {settings?.entitlement_revision != null ? `r${settings.entitlement_revision}` : "—"}
                </dd>
              </div>
            </dl>
            <p className="mt-3 text-xs text-zinc-500">
              Failed jobs, partner conflicts and scheduled sync appear only where those APIs exist. This page does not invent zero counts.
            </p>
          </SettingsCard>
        </div>
      </div>

      <SettingsCard title="Connected Integrations" description="Connections with a live or register-local status on this snapshot.">
        <div className="min-w-0 overflow-x-auto">
          <DataTable
            aria-label="Connected integrations"
            minWidth="32rem"
            columns={connectedColumns}
            data={connected}
            getRowId={(row) => row.id}
            emptyState={{ title: "No connected integrations on this register." }}
          />
        </div>
      </SettingsCard>

      <SettingsCard title="Synchronization & Ownership" description="Third-party credentials stay on the server. Hardware queues stay local.">
        <dl className="grid gap-3 text-sm sm:grid-cols-2 xl:grid-cols-4">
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
          {settingsAuditSummary(settings?.updated_at, settings?.updated_by_name)} Integrations are managed in Business Pro.
          Configuration and connection changes sync through existing APIs; secrets never enter POS SQLite or this UI.
        </p>
      </SettingsCard>
    </div>
  );
}
