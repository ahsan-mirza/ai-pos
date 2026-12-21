import {
  CAPABILITIES,
  CAPABILITY_DEPENDENCIES,
  type BusinessSettings,
  type Capability,
} from "@ai-pos/shared-types";
import { applyProfile, capabilityScope, type ProfileSnapshot } from "../../lib/capabilities";

/** Turning a module on also turns on what it needs; turning one off also turns off what needs it. */
export function toggleModule(selected: ReadonlySet<Capability>, capability: Capability, on: boolean): Set<Capability> {
  const next = new Set(selected);
  const visit = (id: Capability) => {
    if (on ? next.has(id) : !next.has(id)) return;
    if (on) {
      next.add(id);
      CAPABILITY_DEPENDENCIES[id].forEach(visit);
    } else {
      next.delete(id);
      CAPABILITIES.filter((spec) => spec.requires.includes(id)).forEach((spec) => visit(spec.id));
    }
  };
  visit(capability);
  return next;
}

export function sameSelection(a: ReadonlySet<Capability>, b: ReadonlySet<Capability>): boolean {
  return a.size === b.size && [...a].every((capability) => b.has(capability));
}

/** Push an accepted BusinessSettings body into the register capability cache for this tenant. */
export function syncCapabilitiesFromSettings(next: BusinessSettings): void {
  if (!next.capabilities) return;
  const bound = capabilityScope();
  if (bound == null) return;
  const returned = (next.store_code ?? "").trim();
  if (returned !== "" && returned !== bound.tenantId) return;
  const snapshot: ProfileSnapshot = {
    tenant_id: bound.tenantId,
    environment: bound.environment,
    business_profile: next.business_profile,
    capabilities: next.capabilities,
    planned_capabilities: next.planned_capabilities,
    module_settings: next.module_settings,
    practice_mode: next.practice_mode,
    pos_policy: next.pos_policy,
    entitlement_revision: next.entitlement_revision,
    purchased_capabilities: next.purchased_capabilities,
    entitlement_until: next.entitlement_until,
    promotional_capabilities: next.promotional_capabilities,
    promotional_until: next.promotional_until,
    subscription_operational: next.subscription_operational,
  };
  applyProfile(snapshot);
}
