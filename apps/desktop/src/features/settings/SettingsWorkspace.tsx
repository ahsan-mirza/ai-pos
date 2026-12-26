import {
  acceptBusinessSettings,
  isSupportedCurrency,
  profileSpec,
  resolvePosPolicy,
  type BusinessSettings,
  Permission,
} from "@ai-pos/shared-types";
import { useCallback, useEffect, useState } from "react";
import { useShell } from "../../components/shell/ShellContext";
import { terminal } from "../../config/terminal";
import { getBusinessSettings } from "../../lib/api";
import { fetchCachedBusinessCurrency, inTauri, refreshRegisterPermissions } from "../../lib/tauri";
import { CATALOGUE_SYNC_EVENT } from "../checkout/catalog";
import { refreshBrowserPermissions } from "../auth/session";
import { useCapabilities } from "../../lib/capabilities";
import { activeStore, useBusinessSettingsMeta } from "../checkout/currency";
import { useRegisterConnection } from "../sync/registerConnection";
import { AppearancePanel } from "./AppearancePanel";
import { BusinessProfilePage } from "./BusinessProfilePage";
import { CurrencyPanel } from "./CurrencyPanel";
import { TaxInvoicingPanel } from "./TaxInvoicingPanel";
import { ReceiptLayoutPanel } from "./ReceiptLayoutPanel";
import { SalesPosRulesPanel } from "./SalesPosRulesPanel";
import { ProductsInventoryPanel } from "./ProductsInventoryPanel";
import { CustomersLoyaltyPanel } from "./CustomersLoyaltyPanel";
import { ExportDataPage } from "../restaurant/ExportDataPage";
import { LaundryOpsPage } from "./LaundryOpsPage";
import { syncCapabilitiesFromSettings } from "./capabilityToggle";
import { canManageStaff } from "./staffAccess";
import { StaffAccessPanel } from "./StaffAccessPanel";
import { ModulesAddonsPanel } from "./ModulesAddonsPanel";
import { IntegrationsPanel } from "./IntegrationsPanel";
import { AlertsNotificationsPanel } from "./AlertsNotificationsPanel";
import { AuditTrailPanel } from "./audit/AuditTrailPanel";
import { ConnectivityOfflinePanel } from "./ConnectivityOfflinePanel";
import { SecuritySessionPanel } from "./SecuritySessionPanel";
import { UpdatesPanel } from "./UpdatesPanel";
import { KeyboardShortcutsPanel } from "./KeyboardShortcutsPanel";
import { readSettingsRail, searchSettings, settingsLocation, settingsSection, storeSettingsRail, visibleSettings } from "./settingsRoutes";
import {
  overviewSummaryItems,
  SettingsLayout,
  SettingsOverview,
  SettingsPageHeader,
  SettingsReadOnlyNotice,
  SettingsScopeBadge,
  SettingsSectionCard,
  SettingsSidebar,
} from "./settingsUi";

const PRO = "Business-wide setting. A business-wide administrator can edit it on this register when online.";

function blank(value: string | null | undefined, empty = "Not set"): string {
  const text = value?.trim() ?? "";
  return text === "" ? empty : text;
}

export function SettingsWorkspace() {
  const { session, registerStatus, onSession } = useShell();
  const connection = useRegisterConnection();
  const settingsOffline = connection.offline;
  const { profile, enabled, foodAndBeverage } = useCapabilities();
  const staff = canManageStaff(session.user.role_name, session.user.permissions);
  const reports = session.user.permissions.includes(Permission.PortalReportsRead);
  const routes = visibleSettings(profile, staff, reports);
  const business = routes.filter((item) => item.group === "business");
  const system = routes.filter((item) => item.group === "system");
  const [section, setSection] = useState(() => settingsSection(typeof window === "undefined" ? "" : window.location.hash));
  const [query, setQuery] = useState("");
  const [collapsed, setCollapsed] = useState(() => readSettingsRail() ?? false);
  const [businessOpen, setBusinessOpen] = useState(true);
  const [systemOpen, setSystemOpen] = useState(true);
  const [settings, setSettings] = useState<BusinessSettings | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const spec = profileSpec(profile);
  const page = routes.find((item) => item.id === section);
  const active = page?.id ?? "overview";
  const canManage = session.user.permissions.includes(Permission.SettingsManage);
  const store = activeStore();
  const activation = terminal();
  const meta = useBusinessSettingsMeta();
  const restrictedReason = "Your role cannot change business settings.";

  const applyLoaded = useCallback((next: BusinessSettings) => {
    setSettings((current) => {
      if (current && !acceptBusinessSettings(current, next)) return current;
      syncCapabilitiesFromSettings(next);
      return next;
    });
    setLoadError(null);
  }, []);

  const saveSettings = useCallback((next: BusinessSettings) => {
    setSettings((current) => {
      if (current && !acceptBusinessSettings(current, next)) return current;
      syncCapabilitiesFromSettings(next);
      return next;
    });
  }, []);

  useEffect(() => {
    if (active !== "connectivity" || settingsOffline) return;
    let cancelled = false;
    const apply = (permissions: string[]) => {
      if (cancelled) return;
      if (permissions.join("\n") === session.user.permissions.join("\n")) return;
      onSession({ ...session, user: { ...session.user, permissions } });
    };
    if (inTauri()) {
      void refreshRegisterPermissions().then(apply).catch(() => undefined);
    } else {
      void refreshBrowserPermissions().then((permissions) => {
        if (permissions) apply(permissions);
      });
    }
    return () => {
      cancelled = true;
    };
  }, [active, onSession, session, settingsOffline]);

  const loadSettings = useCallback(() => {
    if (inTauri()) {
      void fetchCachedBusinessCurrency()
        .then((snapshot) => {
          if (!snapshot.currency || !isSupportedCurrency(snapshot.currency)) {
            if (settingsOffline) setLoadError("This register is offline. Showing the last settings it stored.");
            return;
          }
          const tax = snapshot.tax;
          const profileSnapshot = snapshot.profile;
          applyLoaded({
            currency: snapshot.currency,
            supported_currencies: [snapshot.currency],
            updated_at: tax?.updated_at?.trim() ?? "",
            updated_by_name: tax?.updated_by_name ?? null,
            country: tax?.country ?? null,
            location: tax?.location ?? null,
            timezone: tax?.timezone || "Asia/Dubai",
            legal_name: tax?.legal_name ?? null,
            legal_name_ar: tax?.legal_name_ar ?? null,
            entitlement_revision: tax?.entitlement_revision ?? profileSnapshot?.entitlement_revision ?? undefined,
            trn: tax?.trn ?? null,
            prices_include_vat: tax?.prices_include_vat,
            standard_rate_bps: tax?.standard_rate_bps,
            vat_registered: Boolean(tax?.enforced),
            tax_authority: tax?.tax_authority,
            business_profile: profileSnapshot?.business_profile ?? undefined,
            capabilities: profileSnapshot?.capabilities,
            planned_capabilities: profileSnapshot?.planned_capabilities,
            store_code: profileSnapshot?.tenant_id ?? undefined,
            pos_policy: profileSnapshot?.pos_policy ? resolvePosPolicy(profileSnapshot.pos_policy) : undefined,
            module_settings: profileSnapshot?.module_settings
              ? ({ ...profileSnapshot.module_settings } as BusinessSettings["module_settings"])
              : undefined,
          });
          if (settingsOffline) setLoadError("This register is offline. Showing the last settings it stored.");
        })
        .catch((caught: unknown) => {
          setLoadError(caught instanceof Error ? caught.message : "Business settings could not be loaded.");
        });
      return;
    }
    if (settingsOffline) {
      setLoadError("This register is offline. Showing the last settings it stored.");
      return;
    }
    void getBusinessSettings()
      .then(applyLoaded)
      .catch((caught: unknown) => {
        setLoadError(caught instanceof Error ? caught.message : "Business settings could not be loaded.");
      });
  }, [applyLoaded, settingsOffline]);

  useEffect(() => {
    const sync = () => {
      const next = settingsSection(window.location.hash);
      setSection(next);
      const group = routes.find((item) => item.id === next)?.group;
      if (group === "business") setBusinessOpen(true);
      if (group === "system") setSystemOpen(true);
    };
    window.addEventListener("hashchange", sync);
    window.addEventListener("popstate", sync);
    return () => {
      window.removeEventListener("hashchange", sync);
      window.removeEventListener("popstate", sync);
    };
  }, [routes]);

  useEffect(() => {
    loadSettings();
    const again = () => loadSettings();
    window.addEventListener(CATALOGUE_SYNC_EVENT, again);
    return () => window.removeEventListener(CATALOGUE_SYNC_EVENT, again);
  }, [loadSettings]);

  useEffect(() => {
    if (!meta.updatedAt && meta.entitlementRevision < 1) return;
    setSettings((current) => {
      if (!current) return current;
      const next: BusinessSettings = {
        ...current,
        legal_name: meta.legalName,
        legal_name_ar: meta.legalNameAr,
        country: meta.country,
        location: meta.location,
        updated_at: meta.updatedAt || current.updated_at,
        updated_by_name: meta.updatedByName,
        timezone: meta.timezone,
        entitlement_revision: meta.entitlementRevision || current.entitlement_revision,
      };
      return acceptBusinessSettings(current, next) ? next : current;
    });
  }, [meta]);

  const select = (id: string) => {
    const next = settingsLocation(id);
    const sectionId = settingsSection(next);
    if (window.location.hash !== next) {
      const base = `${window.location.pathname}${window.location.search}`;
      window.history.pushState({ posView: "settings", section: sectionId }, "", `${base}${next}`);
      window.dispatchEvent(new HashChangeEvent("hashchange"));
    }
    setSection(sectionId);
    setQuery("");
  };

  return (
    <div data-settings-frame className="flex h-full min-h-0 overflow-hidden">
      <SettingsLayout
        sidebar={
          <SettingsSidebar
            title="Settings"
            collapsed={collapsed}
            onToggle={() => setCollapsed((value) => {
              storeSettingsRail(!value);
              return !value;
            })}
            query={query}
            onQuery={setQuery}
            business={business}
            system={system}
            results={searchSettings(routes, query)}
            active={active}
            businessOpen={businessOpen}
            systemOpen={systemOpen}
            onToggleBusiness={() => setBusinessOpen((value) => !value)}
            onToggleSystem={() => setSystemOpen((value) => !value)}
            onSelect={select}
          />
        }
      >
        <div className="mx-auto flex max-w-6xl flex-col gap-4">
          <SettingsPageHeader
            title={active === "overview" ? "Settings" : page?.label ?? "Settings"}
            subtitle={
              active === "overview"
                ? "Manage business operations, register behavior, devices and access."
                : page?.description ?? ""
            }
            business={blank(settings?.legal_name ?? store.name, store.name || "This business")}
            typeLabel={spec.shortLabel}
            modules={enabled.size}
            branch={
              active === "overview" ||
              active === "business-profile" ||
              active === "currency" ||
              active === "tax" ||
              active === "receipts" ||
              active === "sales" ||
              active === "catalogue" ||
              active === "customers" ||
              active === "export" ||
              active === "staff" ||
              active === "modules" ||
              active === "integrations" ||
              active === "notifications" ||
              active === "audit" ||
              active === "security" ||
              active === "keyboard" ||
              active === "updates"
                ? blank(store.name, "")
                : null
            }
            activated={
              active === "overview" ||
              active === "business-profile" ||
              active === "currency" ||
              active === "tax" ||
              active === "receipts" ||
              active === "sales" ||
              active === "catalogue" ||
              active === "customers" ||
              active === "export" ||
              active === "staff" ||
              active === "modules" ||
              active === "integrations" ||
              active === "notifications" ||
              active === "audit" ||
              active === "security" ||
              active === "keyboard" ||
              active === "updates"
                ? activation
                  ? activation.activated
                  : null
                : null
            }
            registerCode={
              active === "overview" ||
              active === "business-profile" ||
              active === "currency" ||
              active === "tax" ||
              active === "receipts" ||
              active === "sales" ||
              active === "catalogue" ||
              active === "customers" ||
              active === "export" ||
              active === "staff" ||
              active === "modules" ||
              active === "integrations" ||
              active === "notifications" ||
              active === "audit" ||
              active === "security" ||
              active === "keyboard" ||
              active === "updates" ||
              active === "connectivity"
                ? activation?.register_code ?? null
                : null
            }
          />
          {page &&
          active !== "overview" &&
          active !== "business-profile" &&
          active !== "currency" &&
          active !== "tax" &&
          active !== "receipts" &&
          active !== "sales" &&
          active !== "catalogue" &&
          active !== "customers" &&
          active !== "export" &&
          active !== "staff" &&
          active !== "modules" &&
          active !== "integrations" &&
          active !== "notifications" &&
          active !== "audit" &&
          active !== "security" &&
          active !== "keyboard" &&
          active !== "updates" ? (
            <SettingsScopeBadge scope={page.scope} managed={page.managed} />
          ) : null}
          {loadError && active !== "diagnostics" ? <p role="alert" className="text-sm text-red-700">{loadError}</p> : null}
          {active === "overview" ? (
            <SettingsOverview
              business={business}
              system={system}
              onOpen={select}
              summary={overviewSummaryItems({
                businessName: blank(settings?.legal_name ?? store.name, store.name || "This business"),
                profileLabel: spec.shortLabel,
                registerCode: activation?.register_code,
                currency: settings?.currency ?? store.currency ?? "",
                taxLabel: settings
                  ? settings.trn?.trim() || (settings.vat_registered ? "Registered" : "Not registered")
                  : "",
              })}
            />
          ) : null}
          {active === "currency" ? (
            <CurrencyPanel
              settings={settings}
              canManage={canManage}
              offline={settingsOffline}
              onSaved={saveSettings}
            />
          ) : null}
          {active === "appearance" ? <AppearancePanel cashier={session.user.full_name} settings={settings} part="appearance" /> : null}
          {active === "business-profile" ? (
            <BusinessProfilePage
              settings={settings}
              storeCode={blank(settings?.store_code ?? store.code, "")}
              canManage={canManage}
              restrictedReason={restrictedReason}
              offline={settingsOffline}
              onSaved={applyLoaded}
              onReload={loadSettings}
            />
          ) : null}
          {active === "tax" ? (
            <TaxInvoicingPanel
              settings={settings}
              currency={settings?.currency ?? store.currency}
              canManage={canManage}
              restrictedReason={restrictedReason}
              offline={settingsOffline}
              onSaved={applyLoaded}
              onReload={loadSettings}
            />
          ) : null}
          {active === "receipts" ? (
            <ReceiptLayoutPanel
              canManage={canManage}
              restrictedReason={restrictedReason}
              offline={settingsOffline}
              country={settings?.country}
              vatRegistered={Boolean(settings?.vat_registered)}
              pricesIncludeVat={Boolean(settings?.prices_include_vat)}
              standardRateBps={settings?.standard_rate_bps ?? 0}
              taxAuthority={settings?.tax_authority === "zatca" ? "zatca" : "fta"}
            />
          ) : null}
          {active === "sales" ? (
            <SalesPosRulesPanel
              settings={settings}
              currency={settings?.currency ?? store.currency}
              offline={settingsOffline}
              canManage={canManage}
              restrictedReason={restrictedReason}
              onSaved={saveSettings}
            />
          ) : null}
          {active === "catalogue" ? (
            <ProductsInventoryPanel
              settings={settings}
              permissions={session.user.permissions}
              offline={settingsOffline}
              canManage={canManage}
              restrictedReason={restrictedReason}
              onSaved={saveSettings}
            />
          ) : null}
          {active === "customers" ? (
            <CustomersLoyaltyPanel
              settings={settings}
              currency={settings?.currency ?? store.currency}
              permissions={session.user.permissions}
              offline={settingsOffline}
              canManage={canManage}
              restrictedReason={restrictedReason}
            />
          ) : null}
          {active === "export" ? (
            <ExportDataPage
              storeId={session.user.store_id}
              canCustomers={session.user.permissions.includes(Permission.CustomersManage)}
              offline={settingsOffline}
              settingsUpdatedAt={settings?.updated_at}
            />
          ) : null}
          {active === "staff" ? (
            <StaffAccessPanel
              actorRole={session.user.role_name}
              actorPermissions={session.user.permissions}
              offline={settingsOffline}
              settingsUpdatedAt={settings?.updated_at}
            />
          ) : null}
          {active === "modules" ? (
            <ModulesAddonsPanel
              settings={settings}
              offline={settingsOffline}
              canManage={canManage}
              onNavigate={select}
              onSaved={saveSettings}
            />
          ) : null}
          {active === "workflows" ? <SettingsReadOnlyNotice title="Workflows and operations" detail={profile === "laundry" ? "Open Laundry workflows, stations, machines, and quality in the list to configure production." : `${PRO} This profile has no laundry production settings.`} /> : null}
          {active === "laundry-services" ? <LaundryOpsPage topic="services" permissions={session.user.permissions} /> : null}
          {active === "laundry-workflows" ? <LaundryOpsPage topic="workflows" permissions={session.user.permissions} /> : null}
          {active === "laundry-stations" ? <LaundryOpsPage topic="stations" permissions={session.user.permissions} /> : null}
          {active === "laundry-machines" ? <LaundryOpsPage topic="machines" permissions={session.user.permissions} /> : null}
          {active === "laundry-quality" ? <LaundryOpsPage topic="quality" permissions={session.user.permissions} /> : null}
          {active === "laundry-tags" ? <LaundryOpsPage topic="tags" permissions={session.user.permissions} /> : null}
          {active === "integrations" ? (
            <IntegrationsPanel
              settings={settings}
              offline={settingsOffline}
              onNavigate={select}
              registerStatus={registerStatus}
            />
          ) : null}
          {active === "notifications" ? (
            <AlertsNotificationsPanel
              settings={settings}
              offline={settingsOffline}
              canManage={canManage}
              onNavigate={select}
              onSaved={saveSettings}
              registerStatus={registerStatus}
            />
          ) : null}
          {active === "audit" ? (
            <AuditTrailPanel
              permissions={session.user.permissions}
              offline={settingsOffline}
              timezone={settings?.timezone}
              registerCode={activation?.register_code ?? null}
              settingsUpdatedAt={settings?.updated_at}
              settingsUpdatedBy={settings?.updated_by_name}
            />
          ) : null}
          {active === "terminal" ? (
            <SettingsSectionCard>
              <h2 className="text-lg font-semibold">This terminal</h2>
              <dl className="mt-3 grid gap-3 text-sm sm:grid-cols-2">
                <div><dt className="text-zinc-500">Business</dt><dd className="font-semibold">{blank(activation?.tenant_name ?? store.name)}</dd></div>
                <div><dt className="text-zinc-500">Branch</dt><dd className="font-semibold">{blank(store.name)} · {blank(store.code)}</dd></div>
                <div><dt className="text-zinc-500">Register</dt><dd className="font-semibold">{blank(activation?.register_code, "Not assigned")}</dd></div>
                <div><dt className="text-zinc-500">Activation</dt><dd className="font-semibold">{activation?.activated ? "Activated" : "Not activated"}</dd></div>
                <div><dt className="text-zinc-500">Profile</dt><dd className="font-semibold">{spec.label}</dd></div>
              </dl>
            </SettingsSectionCard>
          ) : null}
          {active === "connectivity" ? (
            <ConnectivityOfflinePanel
              cashier={session.user.full_name}
              offline={session.mode === "offline"}
              registerStatus={registerStatus}
              settingsLoadError={loadError}
              settingsUpdatedAt={settings?.updated_at}
              entitlementRevision={settings?.entitlement_revision}
              canConfigure={
                session.user.permissions.includes(Permission.PosAccess) ||
                session.user.permissions.includes(Permission.DevicesManage) ||
                session.user.permissions.includes(Permission.SettingsManage)
              }
              canManageReceiptLanguage={session.user.permissions.includes(Permission.SettingsManage)}
              session={session}
            />
          ) : null}
          {active === "security" ? (
            <SecuritySessionPanel
              session={session}
              offline={settingsOffline}
              activation={activation}
              registerStatus={registerStatus}
              timezone={settings?.timezone}
              settingsUpdatedAt={settings?.updated_at}
              entitlementRevision={settings?.entitlement_revision}
              onNavigate={select}
            />
          ) : null}
          {active === "keyboard" ? (
            <KeyboardShortcutsPanel
              profile={profile}
              foodAndBeverage={foodAndBeverage}
              offline={settingsOffline}
              registerStatus={registerStatus}
              onNavigate={select}
            />
          ) : null}
          {active === "updates" ? (
            <UpdatesPanel
              offline={settingsOffline}
              registerStatus={registerStatus}
              settingsUpdatedAt={settings?.updated_at}
              entitlementRevision={settings?.entitlement_revision}
            />
          ) : null}
        </div>
      </SettingsLayout>
    </div>
  );
}
