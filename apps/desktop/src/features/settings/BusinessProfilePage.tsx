import { capabilitySpec, profileSpec, type BusinessSettings } from "@ai-pos/shared-types";
import { CheckCircle2, Coffee, LayoutGrid, UtensilsCrossed } from "lucide-react";
import { useCapabilities } from "../../lib/capabilities";
import { BusinessIdentityPanel } from "./BusinessIdentityPanel";
import { SettingsField, SettingsOwnershipBadge, SettingsSection, SettingsSelect } from "./settingsUi";

function profileIcon(profile: string) {
  if (profile === "cafe") return <Coffee className="h-4 w-4 text-primary" aria-hidden="true" />;
  if (profile === "restaurant" || profile === "quick_service") {
    return <UtensilsCrossed className="h-4 w-4 text-primary" aria-hidden="true" />;
  }
  return <LayoutGrid className="h-4 w-4 text-primary" aria-hidden="true" />;
}

/** Settings → Business profile. Identity is editable; type, store code, and modules are read-only. */
export function BusinessProfilePage({
  settings,
  storeCode,
  canManage,
  restrictedReason,
  offline,
  onSaved,
  onReload,
}: {
  settings: BusinessSettings | null;
  storeCode: string;
  canManage: boolean;
  restrictedReason: string;
  offline: boolean;
  onSaved: (settings: BusinessSettings) => void;
  onReload: () => void;
}) {
  const { profile, enabled, practice } = useCapabilities();
  const spec = profileSpec(profile);
  const modules = [...enabled].map((capability) => ({
    id: capability,
    label: capabilitySpec(capability).label,
  }));

  return (
    <div className="flex min-w-0 flex-col gap-4" data-settings-business-profile>
      <SettingsSection
        title="Business type & profile"
        description="Business type is fixed after onboarding. Identity and modules stay editable on this register."
      >
        <div className="flex min-w-0 flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="min-w-0 flex-1 sm:max-w-md">
            <SettingsField label="Business profile" hint="Changing the business type after go-live stays locked on the server.">
              <SettingsSelect
                readOnly
                value={profile}
                leading={profileIcon(profile)}
                options={[{ value: profile, label: spec.label }]}
              />
            </SettingsField>
          </div>
          <SettingsOwnershipBadge>
            {canManage
              ? "Identity and modules are editable here when online."
              : "Only a business-wide administrator can change identity and modules."}
            {practice ? " Practice mode is on for this register." : null}
          </SettingsOwnershipBadge>
        </div>
      </SettingsSection>

      <BusinessIdentityPanel
        settings={settings}
        storeCode={storeCode}
        canManage={canManage}
        restrictedReason={restrictedReason}
        offline={offline}
        onSaved={onSaved}
        onReload={onReload}
      />

      <SettingsSection
        title="Enabled modules"
        description="Active modules for this business. Edit switches under Modules & add-ons or Sales rules."
      >
        {modules.length > 0 ? (
          <ul className="flex flex-wrap gap-2">
            {modules.map((module) => (
              <li
                key={module.id}
                className="inline-flex max-w-full items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-900"
              >
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-600" aria-hidden="true" />
                <span className="min-w-0 truncate">{module.label}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-zinc-500">No modules are enabled. Core selling only.</p>
        )}
      </SettingsSection>
    </div>
  );
}
