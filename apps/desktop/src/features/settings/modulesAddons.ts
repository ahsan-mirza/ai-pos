import {
  PROFILE_ELIGIBLE,
  capabilitySpec,
  isCapability,
  type BusinessProfile,
  type Capability,
} from "@ai-pos/shared-types";

export type ModuleFilter = "all" | "enabled" | "disabled" | "addons";

export type ModuleRowState = "enabled" | "planned" | "disabled";

export interface ModuleCatalogueRow {
  id: Capability;
  label: string;
  description: string;
  group: string;
  state: ModuleRowState;
  /** Purchased or promotional entitlement on this business. */
  addon: boolean;
  available: boolean;
}

export interface AddonRow {
  id: Capability;
  label: string;
  status: "installed" | "promo" | "expired";
  until: string | null;
}

/** Slim read model for GET /api/v1/billing/access — only fields the plan card uses. */
export interface BillingAccessSummary {
  operational: boolean;
  ai_allowed: boolean;
  state: string;
  subscription: {
    plan_name: string;
    plan_code: string;
    cycle_name: string;
    status: string;
    current_period_end: string | null;
    trial_ends_at: string | null;
  } | null;
}

export function eligibleCapabilities(profile: BusinessProfile): readonly Capability[] {
  return PROFILE_ELIGIBLE[profile] ?? [];
}

export function buildModuleCatalogue(input: {
  profile: BusinessProfile;
  enabled: ReadonlySet<Capability>;
  planned: ReadonlySet<Capability>;
  purchased?: readonly string[] | null;
  promotional?: readonly string[] | null;
}): ModuleCatalogueRow[] {
  const purchased = new Set((input.purchased ?? []).filter(isCapability));
  const promotional = new Set((input.promotional ?? []).filter(isCapability));
  return eligibleCapabilities(input.profile).map((id) => {
    const spec = capabilitySpec(id);
    let state: ModuleRowState = "disabled";
    if (input.enabled.has(id)) state = "enabled";
    else if (input.planned.has(id) || !spec.available) state = "planned";
    return {
      id,
      label: spec.label,
      description: spec.description,
      group: spec.group,
      state,
      addon: purchased.has(id) || promotional.has(id),
      available: spec.available,
    };
  });
}

export function filterModuleCatalogue(
  rows: readonly ModuleCatalogueRow[],
  filter: ModuleFilter,
  query: string,
): ModuleCatalogueRow[] {
  const needle = query.trim().toLowerCase();
  return rows.filter((row) => {
    if (filter === "enabled" && row.state !== "enabled") return false;
    if (filter === "disabled" && row.state === "enabled") return false;
    if (filter === "addons" && !row.addon) return false;
    if (!needle) return true;
    return [row.label, row.description, row.group, row.id].some((value) => value.toLowerCase().includes(needle));
  });
}

export function moduleFilterCounts(rows: readonly ModuleCatalogueRow[]): Record<ModuleFilter, number> {
  return {
    all: rows.length,
    enabled: rows.filter((row) => row.state === "enabled").length,
    disabled: rows.filter((row) => row.state !== "enabled").length,
    addons: rows.filter((row) => row.addon).length,
  };
}

function expired(until: string | null | undefined, now = Date.now()): boolean {
  if (!until?.trim()) return false;
  const stamp = Date.parse(until);
  return !Number.isNaN(stamp) && stamp <= now;
}

export function buildAddonRows(input: {
  purchased?: readonly string[] | null;
  promotional?: readonly string[] | null;
  entitlementUntil?: string | null;
  promotionalUntil?: string | null;
  now?: number;
}): AddonRow[] {
  const now = input.now ?? Date.now();
  const rows: AddonRow[] = [];
  const seen = new Set<Capability>();
  for (const raw of input.purchased ?? []) {
    if (!isCapability(raw) || seen.has(raw)) continue;
    seen.add(raw);
    rows.push({
      id: raw,
      label: capabilitySpec(raw).label,
      status: expired(input.entitlementUntil, now) ? "expired" : "installed",
      until: input.entitlementUntil ?? null,
    });
  }
  for (const raw of input.promotional ?? []) {
    if (!isCapability(raw) || seen.has(raw)) continue;
    seen.add(raw);
    rows.push({
      id: raw,
      label: capabilitySpec(raw).label,
      status: expired(input.promotionalUntil, now) ? "expired" : "promo",
      until: input.promotionalUntil ?? null,
    });
  }
  return rows.sort((a, b) => a.label.localeCompare(b.label));
}

/** Plan feature bullets only from fields the access API actually returned. */
export function planFeatureBullets(access: BillingAccessSummary | null): string[] {
  if (!access) return [];
  const items: string[] = [];
  if (access.subscription?.status) items.push(`Subscription ${access.subscription.status}`);
  if (access.operational) items.push("Operations open");
  else items.push("Operations held");
  if (access.ai_allowed) items.push("AI allowed");
  return items;
}

export function formatPlanPeriod(access: BillingAccessSummary | null): string | null {
  const end = access?.subscription?.current_period_end ?? access?.subscription?.trial_ends_at;
  if (!end?.trim()) return null;
  const date = new Date(end);
  if (Number.isNaN(date.getTime())) return end;
  return date.toLocaleString(undefined, {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

export function parseBillingAccess(raw: unknown): BillingAccessSummary | null {
  if (!raw || typeof raw !== "object") return null;
  const body = raw as Record<string, unknown>;
  const sub = body.subscription;
  let subscription: BillingAccessSummary["subscription"] = null;
  if (sub && typeof sub === "object") {
    const row = sub as Record<string, unknown>;
    const planName = typeof row.plan_name === "string" ? row.plan_name.trim() : "";
    if (planName) {
      subscription = {
        plan_name: planName,
        plan_code: typeof row.plan_code === "string" ? row.plan_code : "",
        cycle_name: typeof row.cycle_name === "string" ? row.cycle_name : "",
        status: typeof row.status === "string" ? row.status : "",
        current_period_end: typeof row.current_period_end === "string" ? row.current_period_end : null,
        trial_ends_at: typeof row.trial_ends_at === "string" ? row.trial_ends_at : null,
      };
    }
  }
  return {
    operational: body.operational !== false,
    ai_allowed: body.ai_allowed === true,
    state: typeof body.state === "string" ? body.state : "",
    subscription,
  };
}
