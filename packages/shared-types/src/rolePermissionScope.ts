import type { PermissionGroup } from "./auth.js";
import { Capability, PROFILE_ELIGIBLE, type BusinessProfile, type Capability as Cap } from "./capabilities.js";

/** Capability gate for a permission key. Null means always relevant for every business type. */
function capabilityForPermission(key: string): Cap | Cap[] | null {
  if (key.startsWith("pharmacy:")) return Capability.PharmacyCatalog;
  if (key.startsWith("laundry:")) return Capability.LaundryOperations;
  if (key.startsWith("delivery:")) return [Capability.DeliveryChannels, Capability.DeliveryIntegrations];
  if (key.startsWith("repairs:")) return Capability.Repairs;
  if (key.startsWith("reservations:") || key.startsWith("table_history:")) return Capability.Tables;
  if (key === "pos:trade_in") return Capability.TradeIn;
  if (key === "pos:credit_sale") return Capability.B2bCredit;
  if (key === "pos:orders" || key === "pos:void_sent_item") return Capability.OpenOrders;
  if (key === "pos:skip_recipe") return Capability.Recipes;
  if (key === "kds:operate") return Capability.Kds;
  if (key === "gift_cards:manage") return Capability.GiftCards;
  if (key === "tax_free:manage") return Capability.TaxFree;
  if (key === "cheques:manage") return Capability.Cheques;
  if (key === "warranty:manage") return Capability.Warranty;
  if (key === "promotions:manage") return Capability.Promotions;
  if (key === "messaging:manage") return Capability.AxizReach;
  if (key === "sales:orders" || key === "sales:dispatch_override") return Capability.SalesOrders;
  if (key === "online_orders:manage") return Capability.OnlineStore;
  if (key === "currencies:manage") return Capability.MultiCurrency;
  return null;
}

function allowed(key: string, eligible: ReadonlySet<string>): boolean {
  const gate = capabilityForPermission(key);
  if (gate == null) return true;
  if (Array.isArray(gate)) return gate.some((capability) => eligible.has(capability));
  return eligible.has(gate);
}

/** Keep only permission groups and rows that fit this business type's eligible modules. */
export function filterPermissionGroupsForProfile(
  groups: readonly PermissionGroup[],
  profile: BusinessProfile,
): PermissionGroup[] {
  const eligible = new Set<string>(PROFILE_ELIGIBLE[profile] ?? []);
  return groups
    .map((group) => ({
      ...group,
      permissions: group.permissions.filter((item) => allowed(item.key, eligible)),
    }))
    .filter((group) => group.permissions.length > 0);
}
