import {
  Capability,
  PAYMENT_PROVIDER_LABELS,
  type DeliveryChannel,
  type PaymentsConfig,
} from "@ai-pos/shared-types";

export type IntegrationFilter =
  | "all"
  | "connected"
  | "available"
  | "pos_devices"
  | "business_systems"
  | "communication";

export type IntegrationCategory = "payments" | "delivery" | "communication" | "hardware" | "business";

export type IntegrationConnectionState = "connected" | "available" | "paused" | "managed";

export interface IntegrationRow {
  id: string;
  name: string;
  description: string;
  category: IntegrationCategory;
  /** Filter buckets this row belongs to. */
  filters: IntegrationFilter[];
  state: IntegrationConnectionState;
  typeLabel: string;
  statusLabel: string;
  /** Non-secret detail lines for the selected panel. */
  details: { label: string; value: string }[];
  /** Register-local navigation target when applicable. */
  navigateTo?: string;
  /** Honesty note when live status cannot be loaded on POS. */
  honesty?: string;
}

export interface IntegrationFilterCounts {
  all: number;
  connected: number;
  available: number;
  pos_devices: number;
  business_systems: number;
  communication: number;
}

function providerLabel(name: string): string {
  return PAYMENT_PROVIDER_LABELS[name] ?? name;
}

function paymentStatus(configured: boolean, simulated: boolean): { state: IntegrationConnectionState; statusLabel: string } {
  if (configured && !simulated) return { state: "connected", statusLabel: "Configured" };
  if (configured || simulated) return { state: "connected", statusLabel: simulated ? "Simulator" : "Configured" };
  return { state: "available", statusLabel: "Not configured" };
}

/** Build catalogue rows from capabilities and already-allowed POS payloads only. */
export function buildIntegrationsCatalogue(input: {
  enabled: ReadonlySet<string>;
  foodAndBeverage: boolean;
  payments: PaymentsConfig | null;
  channels: readonly DeliveryChannel[] | null;
  paymentsLoaded: boolean;
  channelsLoaded: boolean;
}): IntegrationRow[] {
  const rows: IntegrationRow[] = [];
  const cardOn = input.enabled.has(Capability.CardTerminals);
  const bnplOn = input.enabled.has(Capability.Bnpl);
  const channelsOn = input.foodAndBeverage && input.enabled.has(Capability.DeliveryChannels);
  const deliveryIntegrationsOn = input.foodAndBeverage && input.enabled.has(Capability.DeliveryIntegrations);
  const reachOn = input.enabled.has(Capability.AxizReach);

  if (cardOn || bnplOn) {
    if (input.payments) {
      if (cardOn) {
        const card = input.payments.card_provider;
        const status = paymentStatus(card.configured, card.simulated);
        const activeTerminal = input.payments.terminals.find((item) => item.is_active) ?? input.payments.terminals[0];
        rows.push({
          id: `payment-card-${card.name}`,
          name: providerLabel(card.name),
          description: "Card terminal provider for this store.",
          category: "payments",
          filters: ["all", status.state === "connected" ? "connected" : "available", "pos_devices", "business_systems"],
          state: status.state,
          typeLabel: "Payments · Card",
          statusLabel: status.statusLabel,
          details: [
            { label: "Provider", value: card.label || providerLabel(card.name) },
            { label: "Channel", value: "CARD" },
            { label: "Configured", value: card.configured ? "Yes" : "No" },
            { label: "Simulated", value: card.simulated ? "Yes" : "No" },
            {
              label: "Terminal",
              value: activeTerminal ? `${activeTerminal.label} (${activeTerminal.provider})` : "None assigned",
            },
            {
              label: "Production ready",
              value: input.payments.production_card_ready ? "Yes" : "No",
            },
            ...(card.missing.length > 0
              ? [{ label: "Missing env keys", value: card.missing.join(", ") }]
              : []),
          ],
        });
      }
      if (bnplOn) {
        for (const provider of input.payments.bnpl) {
          const status = paymentStatus(provider.configured, provider.simulated);
          rows.push({
            id: `payment-bnpl-${provider.name}`,
            name: providerLabel(provider.name),
            description: "Buy now, pay later at the till.",
            category: "payments",
            filters: ["all", status.state === "connected" ? "connected" : "available", "business_systems"],
            state: status.state,
            typeLabel: "Payments · BNPL",
            statusLabel: status.statusLabel,
            details: [
              { label: "Provider", value: provider.label || providerLabel(provider.name) },
              { label: "Channel", value: "BNPL" },
              { label: "Configured", value: provider.configured ? "Yes" : "No" },
              { label: "Simulated", value: provider.simulated ? "Yes" : "No" },
              ...(provider.missing.length > 0
                ? [{ label: "Missing env keys", value: provider.missing.join(", ") }]
                : []),
            ],
          });
        }
      }
    } else if (input.paymentsLoaded) {
      rows.push({
        id: "payment-unavailable",
        name: "Card & pay later",
        description: "Payment provider status could not be loaded.",
        category: "payments",
        filters: ["all", "available", "business_systems", "pos_devices"],
        state: "available",
        typeLabel: "Payments",
        statusLabel: "Unavailable",
        details: [{ label: "Status", value: "Payments config was not returned for this register." }],
      });
    } else {
      rows.push({
        id: "payment-pending",
        name: "Card & pay later",
        description: "Loading payment provider status.",
        category: "payments",
        filters: ["all", "available", "business_systems", "pos_devices"],
        state: "available",
        typeLabel: "Payments",
        statusLabel: "Waiting",
        details: [{ label: "Status", value: "Waiting for payments config." }],
      });
    }
  }

  if (channelsOn) {
    if (input.channels && input.channels.length > 0) {
      for (const channel of input.channels) {
        const connected = channel.is_active;
        rows.push({
          id: `channel-${channel.id}`,
          name: channel.name,
          description: "Delivery app channel for open orders.",
          category: "delivery",
          filters: ["all", connected ? "connected" : "available", "business_systems"],
          state: connected ? "connected" : "paused",
          typeLabel: "Delivery channel",
          statusLabel: connected ? "Active" : "Paused",
          details: [
            { label: "Name", value: channel.name },
            { label: "Code", value: channel.code },
            { label: "Adapter", value: channel.adapter || "generic" },
            { label: "Active", value: channel.is_active ? "Yes" : "No" },
            { label: "Commission", value: `${(channel.commission_bps / 100).toFixed(2)}%` },
            { label: "Prep minutes", value: String(channel.default_prep_minutes) },
            { label: "Webhook path", value: channel.webhook_path },
            { label: "Auto accept", value: channel.auto_accept ? "On" : "Off" },
          ],
        });
      }
    } else if (input.channelsLoaded) {
      rows.push({
        id: "channels-empty",
        name: "Delivery channels",
        description: "No delivery channels yet. Add them in Business Pro under Settings → Delivery channels.",
        category: "delivery",
        filters: ["all", "available", "business_systems"],
        state: "available",
        typeLabel: "Delivery channel",
        statusLabel: "Available",
        details: [
          { label: "Status", value: "None configured" },
          { label: "Manage in", value: "Business Pro → Settings → Delivery channels" },
        ],
        honesty: "Channels are created in Business Pro. This register does not store webhook secrets.",
      });
    } else {
      rows.push({
        id: "channels-pending",
        name: "Delivery channels",
        description: "Loading delivery channels.",
        category: "delivery",
        filters: ["all", "available", "business_systems"],
        state: "available",
        typeLabel: "Delivery channel",
        statusLabel: "Waiting",
        details: [{ label: "Status", value: "Waiting for channel list." }],
      });
    }
  }

  if (deliveryIntegrationsOn) {
    rows.push({
      id: "delivery-integrations",
      name: "Delivery Integrations",
      description: "Marketplace and aggregator connections stay in Business Pro.",
      category: "delivery",
      filters: ["all", "available", "business_systems"],
      state: "managed",
      typeLabel: "Delivery integrations",
      statusLabel: "Managed in Business Pro",
      details: [
        { label: "Status", value: "Configured in Business Pro → Delivery" },
        { label: "POS access", value: "Read-only notice only — connection APIs are not on this register" },
      ],
      honesty:
        "Named marketplaces remain awaiting partner approval. Only Business Pro can activate a generic webhook connection. Secrets never appear on POS.",
    });
  }

  if (reachOn) {
    rows.push({
      id: "messaging-reach",
      name: "Customer messaging",
      description: "WhatsApp, SMS and email providers are configured in Business Pro Reach.",
      category: "communication",
      filters: ["all", "available", "communication"],
      state: "managed",
      typeLabel: "Communication",
      statusLabel: "Managed in Business Pro",
      details: [
        { label: "Status", value: "Configured in Business Pro → Reach" },
        { label: "Channels", value: "WhatsApp, SMS, Email" },
        { label: "POS access", value: "Provider status is not pulled onto this register" },
      ],
      honesty: "Credentials stay server-side. This register does not show connection status as Connected without a Reach read.",
    });
  }

  rows.push({
    id: "hardware-local",
    name: "Receipt printer & cash drawer",
    description: "Register-local hardware. Queue names stay on this terminal.",
    category: "hardware",
    filters: ["all", "connected", "pos_devices"],
    state: "connected",
    typeLabel: "POS devices",
    statusLabel: "Register-local",
    details: [
      { label: "Scope", value: "This register only" },
      { label: "Synced as business integration", value: "No" },
    ],
    navigateTo: "hardware",
    honesty: "Printer and drawer settings are not business-wide integrations.",
  });

  return rows;
}

export function filterIntegrations(
  rows: readonly IntegrationRow[],
  filter: IntegrationFilter,
  query: string,
): IntegrationRow[] {
  const needle = query.trim().toLowerCase();
  return rows.filter((row) => {
    if (filter !== "all" && !row.filters.includes(filter)) return false;
    if (!needle) return true;
    return [row.name, row.description, row.typeLabel, row.statusLabel, row.id].some((value) =>
      value.toLowerCase().includes(needle),
    );
  });
}

export function integrationFilterCounts(rows: readonly IntegrationRow[]): IntegrationFilterCounts {
  return {
    all: rows.length,
    connected: rows.filter((row) => row.filters.includes("connected")).length,
    available: rows.filter((row) => row.filters.includes("available")).length,
    pos_devices: rows.filter((row) => row.filters.includes("pos_devices")).length,
    business_systems: rows.filter((row) => row.filters.includes("business_systems")).length,
    communication: rows.filter((row) => row.filters.includes("communication")).length,
  };
}

export function featuredIntegrations(rows: readonly IntegrationRow[]): IntegrationRow[] {
  return rows.filter((row) => row.state === "connected" && row.category !== "hardware").slice(0, 4);
}

export function connectedTableRows(rows: readonly IntegrationRow[]): IntegrationRow[] {
  return rows.filter((row) => row.state === "connected" || row.state === "paused");
}
