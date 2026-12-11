import {
  AUDIT_ACTION_LABELS,
  Permission,
  type AuditLogRow,
} from "@ai-pos/shared-types";
import { AxizTabs, formatDateTime } from "@ai-pos/ui";
import {
  Fingerprint,
  KeyRound,
  Lock,
  MonitorSmartphone,
  RefreshCw,
  Shield,
  ShieldAlert,
  UserRound,
  type LucideIcon,
} from "lucide-react";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { DataTable, type DataTableColumn } from "../../components/DataTable";
import type { SyncState } from "../../components/shell/syncState";
import { useAppVersion } from "../../lib/appVersion";
import {
  inTauri,
  type CashierSession,
  type TerminalStatus,
} from "../../lib/tauri";
import { fetchAuditPage } from "./audit/auditApi";
import { actionLabel, moduleLabel } from "./audit/auditCategories";
import {
  REGISTER_PIN_LENGTH,
  REGISTER_PIN_LOCKOUT_MINUTES,
  REGISTER_PIN_MAX_ATTEMPTS,
  REGISTER_SESSION_HOURS,
  SECURITY_EVENT_TYPES,
  SECURITY_TABS,
  authMethodLabel,
  branchScopeLabel,
  entitlementLabel,
  formatUnlockAt,
  sensitivePermissionsHeld,
  sessionStatusLabel,
  summarizePermissions,
  type SecurityTabId,
} from "./securitySession";
import {
  SettingsCard,
  SettingsField,
  SettingsFormGrid,
  SettingsOwnershipBadge,
  SettingsStatus,
  SettingsSwitch,
  SettingsTextInput,
} from "./settingsUi";

function PolicyRow({
  label,
  checked,
  hint,
  unavailable,
  children,
}: {
  label: string;
  checked: boolean;
  hint?: string;
  unavailable?: boolean;
  children?: ReactNode;
}) {
  return (
    <div className="rounded-xl border border-zinc-100 bg-zinc-50 px-3 py-2.5">
      <div className="flex min-w-0 items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm font-medium text-zinc-900">{label}</p>
          {hint ? <p className="mt-0.5 text-[0.6875rem] leading-snug text-zinc-500">{hint}</p> : null}
          {unavailable ? (
            <p className="mt-0.5 text-[0.6875rem] font-semibold text-amber-800">Unavailable on this register</p>
          ) : null}
        </div>
        <SettingsSwitch label={label} checked={checked} disabled onChange={() => undefined} />
      </div>
      {children && checked ? <div className="mt-3 border-t border-zinc-100 pt-3">{children}</div> : null}
    </div>
  );
}

function SummaryCard({
  label,
  value,
  hint,
  icon: Icon,
  tone = "neutral",
}: {
  label: string;
  value: string;
  hint?: string;
  icon: LucideIcon;
  tone?: "neutral" | "ok" | "warn";
}) {
  const iconTone =
    tone === "ok"
      ? "bg-emerald-50 text-emerald-700"
      : tone === "warn"
        ? "bg-amber-50 text-amber-800"
        : "bg-primary/10 text-primary";
  return (
    <article className="flex min-w-0 items-start gap-3 rounded-xl border border-zinc-200 bg-white px-3.5 py-3 shadow-sm">
      <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-lg ${iconTone}`}>
        <Icon className="h-4 w-4" aria-hidden="true" />
      </span>
      <div className="min-w-0">
        <p className="text-[0.6875rem] font-medium uppercase tracking-wide text-zinc-500">{label}</p>
        <p className="mt-0.5 truncate text-base font-semibold text-zinc-900">{value}</p>
        {hint ? <p className="mt-0.5 text-[0.6875rem] text-zinc-500">{hint}</p> : null}
      </div>
    </article>
  );
}

function formatSynced(value?: string | null): string {
  if (!value?.trim()) return "—";
  const formatted = formatDateTime(value);
  return formatted || value;
}

export function SecuritySessionPanel({
  session,
  offline = false,
  activation = null,
  registerStatus = null,
  timezone,
  settingsUpdatedAt,
  entitlementRevision,
  onNavigate,
}: {
  session: CashierSession;
  offline?: boolean;
  activation?: TerminalStatus | null;
  registerStatus?: SyncState | null;
  timezone?: string | null;
  settingsUpdatedAt?: string | null;
  entitlementRevision?: number | null;
  onNavigate: (id: string) => void;
}) {
  const version = useAppVersion();
  const [tab, setTab] = useState<SecurityTabId>("overview");
  const [events, setEvents] = useState<AuditLogRow[]>([]);
  const [eventsState, setEventsState] = useState<"idle" | "loading" | "ready" | "error" | "denied">("idle");
  const [eventsMessage, setEventsMessage] = useState<string | null>(null);
  const [eventsCached, setEventsCached] = useState(false);

  const canAudit = session.user.permissions.includes(Permission.AuditRead);
  const permissionGroups = useMemo(
    () => summarizePermissions(session.user.permissions),
    [session.user.permissions],
  );
  const sensitive = useMemo(
    () => sensitivePermissionsHeld(session.user.permissions),
    [session.user.permissions],
  );

  const syncTone =
    offline || registerStatus?.tone === "offline"
      ? "warn"
      : registerStatus?.tone === "pending"
        ? "busy"
        : "ok";
  const syncLabel = offline
    ? "Offline · local session rules"
    : registerStatus?.label
      ? registerStatus.label
      : "Synced with Business Pro";

  const loadEvents = () => {
    if (!canAudit) {
      setEventsState("denied");
      setEventsMessage("audit:read is required to load security events.");
      return;
    }
    if (offline) {
      setEventsState(events.length > 0 ? "ready" : "error");
      setEventsCached(events.length > 0);
      setEventsMessage(
        events.length > 0
          ? "Showing previously loaded security events."
          : "Security events need a live connection to Business Pro.",
      );
      return;
    }
    setEventsState("loading");
    setEventsMessage(null);
    const from = new Date();
    from.setDate(from.getDate() - 7);
    void fetchAuditPage(
      {
        from: from.toISOString(),
        action_type: [...SECURITY_EVENT_TYPES],
      },
      0,
      8,
    )
      .then((page) => {
        setEvents(page.rows);
        setEventsCached(false);
        setEventsState("ready");
      })
      .catch((error: unknown) => {
        setEventsState(events.length > 0 ? "ready" : "error");
        setEventsCached(events.length > 0);
        setEventsMessage(
          error instanceof Error
            ? error.message
            : "Security events could not be loaded.",
        );
      });
  };

  useEffect(() => {
    if (tab !== "events" && tab !== "overview") return;
    loadEvents();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- reload when tab/offline/permission changes
  }, [tab, offline, canAudit]);

  const eventColumns: DataTableColumn<AuditLogRow>[] = [
    {
      id: "when",
      header: "When",
      cell: (row) => (
        <span className="tabular-nums text-xs text-zinc-700">
          {formatDateTime(row.occurred_at, timezone ?? undefined) || row.occurred_at}
        </span>
      ),
    },
    {
      id: "actor",
      header: "Actor",
      cell: (row) => <span className="text-xs font-medium">{row.user_name ?? "System"}</span>,
    },
    {
      id: "action",
      header: "Action",
      cell: (row) => (
        <span className="text-xs font-semibold">{actionLabel(row.action_type, row.action)}</span>
      ),
    },
    {
      id: "module",
      header: "Module",
      cell: (row) => <span className="text-xs text-zinc-600">{moduleLabel(row.target_entity)}</span>,
    },
  ];

  const overviewCards = (
    <div className="grid min-w-0 gap-3 sm:grid-cols-2 xl:grid-cols-5">
      <SummaryCard
        label="Session"
        value={session.mode === "offline" ? "Offline" : "Online"}
        hint={sessionStatusLabel(session.mode)}
        icon={Shield}
        tone={session.mode === "offline" ? "warn" : "ok"}
      />
      <SummaryCard
        label="Authentication"
        value="PIN unlock"
        hint={authMethodLabel(session.mode)}
        icon={KeyRound}
      />
      <SummaryCard
        label="Signed in"
        value={session.user.full_name}
        hint={session.user.role_name}
        icon={UserRound}
      />
      <SummaryCard
        label="Register"
        value={activation?.register_code?.trim() || "—"}
        hint={activation?.activated ? "Activated" : "Not activated"}
        icon={MonitorSmartphone}
        tone={activation?.activated ? "ok" : "warn"}
      />
      <SummaryCard
        label="Policy sync"
        value={entitlementRevision != null ? `r${entitlementRevision}` : "—"}
        hint={formatSynced(settingsUpdatedAt)}
        icon={Fingerprint}
      />
    </div>
  );

  return (
    <div className="flex min-w-0 flex-col gap-4" data-settings-security-session>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <SettingsOwnershipBadge>
          Business Pro owns roles and portal credentials. This register shows the active session and fixed unlock
          rules. Lock Register stays in the outer sidebar.
        </SettingsOwnershipBadge>
        <SettingsStatus tone={syncTone}>{syncLabel}</SettingsStatus>
      </div>

      <AxizTabs
        ariaLabel="Security and session sections"
        activeTab={tab}
        onChange={(id) => setTab(id as SecurityTabId)}
        tabs={SECURITY_TABS.map((item) => ({ id: item.id, label: item.label }))}
      />

      {tab === "overview" ? (
        <div className="flex min-w-0 flex-col gap-4">
          {overviewCards}
          <div className="grid min-w-0 gap-4 xl:grid-cols-2">
            <SettingsCard title="Current session" description="Live register unlock. No online token is issued from this page.">
              <dl className="grid min-w-0 gap-3 text-sm sm:grid-cols-2">
                <div>
                  <dt className="text-zinc-500">User</dt>
                  <dd className="font-semibold">{session.user.full_name}</dd>
                </div>
                <div>
                  <dt className="text-zinc-500">Username</dt>
                  <dd className="font-semibold">{session.user.username}</dd>
                </div>
                <div>
                  <dt className="text-zinc-500">Role</dt>
                  <dd className="font-semibold">{session.user.role_name}</dd>
                </div>
                <div>
                  <dt className="text-zinc-500">Branch scope</dt>
                  <dd className="font-semibold">{branchScopeLabel(session.user.store_id)}</dd>
                </div>
                <div>
                  <dt className="text-zinc-500">Unlocked at</dt>
                  <dd className="font-semibold tabular-nums">
                    {formatUnlockAt(session.unlocked_at, timezone)}
                  </dd>
                </div>
                <div>
                  <dt className="text-zinc-500">Auth method</dt>
                  <dd className="font-semibold">{authMethodLabel(session.mode)}</dd>
                </div>
              </dl>
              {session.mode === "offline" ? (
                <p className="mt-3 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
                  Offline unlock never issues an online access token. Cached authentication stays on this register
                  until an online unlock refreshes permissions.
                </p>
              ) : null}
            </SettingsCard>
            <SettingsCard title="Register identity" description="Activation and entitlement from this till.">
              <dl className="grid min-w-0 gap-3 text-sm sm:grid-cols-2">
                <div>
                  <dt className="text-zinc-500">Branch</dt>
                  <dd className="font-semibold">
                    {activation?.store_name || activation?.store_code || "—"}
                  </dd>
                </div>
                <div>
                  <dt className="text-zinc-500">Register</dt>
                  <dd className="font-semibold">{activation?.register_code || "—"}</dd>
                </div>
                <div>
                  <dt className="text-zinc-500">Activation</dt>
                  <dd className="font-semibold">
                    <SettingsStatus tone={activation?.activated ? "ok" : "warn"}>
                      {activation?.activated ? "Activated" : "Not activated"}
                    </SettingsStatus>
                  </dd>
                </div>
                <div>
                  <dt className="text-zinc-500">Entitlement</dt>
                  <dd className="font-semibold">{entitlementLabel(activation?.entitlement_code)}</dd>
                </div>
                <div>
                  <dt className="text-zinc-500">App version</dt>
                  <dd className="font-semibold">v{version}</dd>
                </div>
                <div>
                  <dt className="text-zinc-500">Shell</dt>
                  <dd className="font-semibold">{inTauri() ? "Native register" : "Browser preview"}</dd>
                </div>
              </dl>
            </SettingsCard>
          </div>
        </div>
      ) : null}

      {tab === "authentication" ? (
        <div className="grid min-w-0 gap-4 xl:grid-cols-2">
          <SettingsCard title="Register unlock" description="Fixed PIN rules on this till. Not editable here.">
            <div className="flex flex-col gap-3">
              <PolicyRow
                label="PIN authentication"
                checked
                hint="Register unlock uses a 4-digit PIN with Argon2id. Plaintext never leaves the unlock form."
              >
                <SettingsFormGrid>
                  <SettingsField label="PIN length">
                    <SettingsTextInput value={String(REGISTER_PIN_LENGTH)} readOnly />
                  </SettingsField>
                  <SettingsField label="Failed attempt lockout">
                    <SettingsTextInput
                      value={`${REGISTER_PIN_MAX_ATTEMPTS} attempts · ${REGISTER_PIN_LOCKOUT_MINUTES} min`}
                      readOnly
                    />
                  </SettingsField>
                </SettingsFormGrid>
              </PolicyRow>
              <PolicyRow
                label="Offline cached unlock"
                checked
                hint="Uses the local verifier cache for this register only. Never issues a bearer token."
              />
              <PolicyRow
                label="Two-factor authentication (2FA)"
                checked={false}
                unavailable
                hint="Tenant 2FA / SMS OTP is not implemented for POS unlock."
              />
            </div>
          </SettingsCard>
          <SettingsCard title="Portal credentials" description="Business Pro owns portal password rules.">
            <div className="flex flex-col gap-3">
              <PolicyRow
                label="Portal password minimum"
                checked
                hint="Business Pro account passwords require at least 10 characters. Managed in Business Pro, not on this screen."
              >
                <SettingsFormGrid>
                  <SettingsField label="Minimum length">
                    <SettingsTextInput value="10" readOnly />
                  </SettingsField>
                  <SettingsField label="Password expiry">
                    <SettingsTextInput value="Unavailable" readOnly />
                  </SettingsField>
                </SettingsFormGrid>
              </PolicyRow>
              <PolicyRow
                label="Online lockout"
                checked
                hint="Online PIN/password failures use the platform server lockout (defaults 5 attempts / 15 minutes). Not a tenant setting API."
              />
              <p className="text-xs text-zinc-500">
                Staff PIN provisioning and resets stay under{" "}
                <button
                  type="button"
                  className="font-semibold text-primary underline-offset-2 hover:underline"
                  onClick={() => onNavigate("staff")}
                >
                  Staff &amp; permissions
                </button>
                .
              </p>
            </div>
          </SettingsCard>
        </div>
      ) : null}

      {tab === "sessions" ? (
        <div className="grid min-w-0 gap-4 xl:grid-cols-2">
          <SettingsCard title="Session behavior" description="Effective register session rules.">
            <div className="flex flex-col gap-3">
              <PolicyRow
                label="Register session persistence"
                checked
                hint={`The local session profile can be restored for up to ${REGISTER_SESSION_HOURS} hours. Online API calls after restart still need an online unlock with a bearer token.`}
              >
                <SettingsFormGrid>
                  <SettingsField label="Persistence window">
                    <SettingsTextInput value={`${REGISTER_SESSION_HOURS} hours`} readOnly />
                  </SettingsField>
                  <SettingsField label="Idle auto-logout">
                    <SettingsTextInput value="—" readOnly />
                  </SettingsField>
                </SettingsFormGrid>
              </PolicyRow>
              <PolicyRow
                label="Remember login on this device"
                checked={false}
                unavailable
                hint="Not implemented as a tenant or register setting."
              />
              <PolicyRow
                label="Single session per user"
                checked={false}
                unavailable
                hint="Not a register-enforced setting."
              />
              <PolicyRow
                label="Auto sign-out after shift close"
                checked={false}
                unavailable
                hint="Not a security-policy setting on this register."
              />
            </div>
          </SettingsCard>
          <SettingsCard title="Lock register" description="Session lock stays in the outer POS sidebar.">
            <div className="flex items-start gap-3 rounded-xl border border-zinc-200 bg-white px-3 py-3">
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-zinc-100 text-zinc-700">
                <Lock className="h-4 w-4" aria-hidden="true" />
              </span>
              <div className="min-w-0 text-sm">
                <p className="font-semibold text-zinc-900">Use Lock Register in the outer sidebar</p>
                <p className="mt-1 text-xs text-zinc-500">
                  This page does not duplicate the lock action. Locking clears the local session; it does not change
                  Business Pro roles or passwords.
                </p>
              </div>
            </div>
            <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
              <div>
                <dt className="text-zinc-500">Current status</dt>
                <dd className="font-semibold">
                  <SettingsStatus tone={session.mode === "offline" ? "warn" : "ok"}>
                    {sessionStatusLabel(session.mode)}
                  </SettingsStatus>
                </dd>
              </div>
              <div>
                <dt className="text-zinc-500">Last unlock</dt>
                <dd className="font-semibold tabular-nums">{formatUnlockAt(session.unlocked_at, timezone)}</dd>
              </div>
            </dl>
          </SettingsCard>
        </div>
      ) : null}

      {tab === "access" ? (
        <div className="grid min-w-0 gap-4 xl:grid-cols-2">
          <SettingsCard
            title="Effective access"
            description="Read-only summary of this signed-in user. Role editing stays in Staff & permissions / Business Pro Roles."
          >
            <dl className="grid min-w-0 gap-3 text-sm sm:grid-cols-2">
              <div>
                <dt className="text-zinc-500">Role</dt>
                <dd className="font-semibold">{session.user.role_name}</dd>
              </div>
              <div>
                <dt className="text-zinc-500">Permissions</dt>
                <dd className="font-semibold tabular-nums">{session.user.permissions.length}</dd>
              </div>
              <div>
                <dt className="text-zinc-500">Branch scope</dt>
                <dd className="font-semibold">{branchScopeLabel(session.user.store_id)}</dd>
              </div>
              <div>
                <dt className="text-zinc-500">Register access</dt>
                <dd className="font-semibold">{activation?.register_code || "This register"}</dd>
              </div>
            </dl>
            <ul className="mt-4 grid gap-2 sm:grid-cols-2">
              {permissionGroups.map((group) => (
                <li
                  key={group.id}
                  className="flex items-center justify-between rounded-xl border border-zinc-100 bg-zinc-50 px-3 py-2 text-sm"
                >
                  <span className="font-medium text-zinc-800">{group.label}</span>
                  <span className="tabular-nums text-zinc-500">{group.count}</span>
                </li>
              ))}
            </ul>
            <button
              type="button"
              className="mt-4 inline-flex h-9 items-center rounded-xl border border-zinc-200 px-3 text-xs font-semibold text-zinc-700 hover:bg-zinc-50"
              onClick={() => onNavigate("staff")}
            >
              Open Staff &amp; permissions
            </button>
          </SettingsCard>
          <SettingsCard title="Sensitive operations" description="Operations this role may perform on the register.">
            {sensitive.length === 0 ? (
              <p className="text-sm text-zinc-500">No sensitive operational permissions are present on this session.</p>
            ) : (
              <ul className="flex flex-col gap-2">
                {sensitive.map((item) => (
                  <li
                    key={item}
                    className="flex items-center gap-2 rounded-xl border border-zinc-100 bg-zinc-50 px-3 py-2 text-sm font-medium text-zinc-800"
                  >
                    <ShieldAlert className="h-3.5 w-3.5 text-amber-700" aria-hidden="true" />
                    {item}
                  </li>
                ))}
              </ul>
            )}
          </SettingsCard>
        </div>
      ) : null}

      {tab === "policies" ? (
        <div className="grid min-w-0 gap-4 xl:grid-cols-2">
          <SettingsCard title="Authentication policies" description="Facts only. Unsupported capabilities stay unavailable.">
            <div className="flex flex-col gap-3">
              <PolicyRow label="Require supervisor authorization (void / refund / discount)" checked={false} unavailable hint="Manager overrides use existing POS flows, not a toggle on this page." />
              <PolicyRow label="Mask sensitive data on screen" checked={false} unavailable hint="Not a tenant security setting exposed to POS." />
              <PolicyRow label="Allow user switch without full logout" checked={false} unavailable hint="Not implemented." />
              <PolicyRow label="Log security events to audit trail" checked hint="Login, overrides, and related events write through the existing audit pipeline when authorized." />
              <PolicyRow label="Restrict access by this register only" checked hint="Cached offline unlock is bound to this register. Branch scope follows the signed-in user." />
            </div>
          </SettingsCard>
          <SettingsCard title="Ownership" description="What Business Pro controls vs this register.">
            <ul className="flex flex-col gap-2 text-sm text-zinc-700">
              <li className="rounded-xl border border-zinc-100 bg-zinc-50 px-3 py-2">
                <span className="font-semibold">Business Pro:</span> roles, portal passwords, user lifecycle, till rules,
                audit history.
              </li>
              <li className="rounded-xl border border-zinc-100 bg-zinc-50 px-3 py-2">
                <span className="font-semibold">This register:</span> PIN unlock, local lockout, session lock, device
                activation sealed storage.
              </li>
              <li className="rounded-xl border border-zinc-100 bg-zinc-50 px-3 py-2">
                <span className="font-semibold">Never synced as ordinary settings:</span> PIN verifiers, passwords, private
                keys, bearer tokens.
              </li>
            </ul>
          </SettingsCard>
        </div>
      ) : null}

      {tab === "device" ? (
        <SettingsCard title="Device & protected storage" description="Register security posture. Secrets are never shown.">
          <dl className="grid min-w-0 gap-3 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-zinc-500">Register ID</dt>
              <dd className="truncate font-mono text-xs font-semibold">{activation?.register_id || "—"}</dd>
            </div>
            <div>
              <dt className="text-zinc-500">Register code</dt>
              <dd className="font-semibold">{activation?.register_code || "—"}</dd>
            </div>
            <div>
              <dt className="text-zinc-500">Tenant</dt>
              <dd className="font-semibold">{activation?.tenant_name || activation?.tenant_slug || "—"}</dd>
            </div>
            <div>
              <dt className="text-zinc-500">Readiness</dt>
              <dd className="font-semibold">{entitlementLabel(activation?.readiness)}</dd>
            </div>
            <div>
              <dt className="text-zinc-500">Protected storage</dt>
              <dd className="font-semibold">
                {inTauri() ? "Windows DPAPI seals activation credentials" : "Browser preview · no DPAPI seal"}
              </dd>
            </div>
            <div>
              <dt className="text-zinc-500">PIN verifiers</dt>
              <dd className="font-semibold">Local Argon2 digests · never displayed</dd>
            </div>
            <div>
              <dt className="text-zinc-500">Last policy sync</dt>
              <dd className="font-semibold tabular-nums">{formatSynced(settingsUpdatedAt)}</dd>
            </div>
            <div>
              <dt className="text-zinc-500">Connection</dt>
              <dd className="font-semibold">
                <SettingsStatus tone={syncTone}>{syncLabel}</SettingsStatus>
              </dd>
            </div>
          </dl>
          {registerStatus?.title ? (
            <p className="mt-3 text-xs text-zinc-500">{registerStatus.title}</p>
          ) : null}
        </SettingsCard>
      ) : null}

      {tab === "events" ? (
        <SettingsCard
          title="Recent security events"
          description="Immutable Business Pro audit entries (last 7 days). Editing is not available."
          action={
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={offline || eventsState === "loading" || !canAudit}
                onClick={() => loadEvents()}
                className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-3 text-xs font-semibold text-zinc-700 hover:bg-zinc-50 disabled:opacity-50"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${eventsState === "loading" ? "animate-spin" : ""}`} aria-hidden="true" />
                Refresh
              </button>
              <button
                type="button"
                onClick={() => onNavigate("audit")}
                className="inline-flex h-9 items-center rounded-xl bg-primary px-3 text-xs font-semibold text-white hover:bg-primary/90"
              >
                Open Audit trail
              </button>
            </div>
          }
        >
          {eventsMessage ? (
            <p role="status" className="mb-3 text-sm text-amber-900">
              {eventsMessage}
              {eventsCached ? " Cached rows are shown where available." : ""}
            </p>
          ) : null}
          {eventsState === "denied" ? (
            <p className="text-sm text-zinc-500">Your role does not include audit:read.</p>
          ) : (
            <DataTable
              aria-label="Recent security events"
              columns={eventColumns}
              data={events}
              getRowId={(row) => row.id}
              isLoading={eventsState === "loading" && events.length === 0}
              emptyState={{
                title: "No recent security events",
                description: canAudit
                  ? "No login, override, or related events matched in the last 7 days."
                  : "Audit access is required.",
              }}
            />
          )}
          <p className="mt-3 text-xs text-zinc-500">
            Showing {SECURITY_EVENT_TYPES.map((type) => AUDIT_ACTION_LABELS[type]).join(", ")}. Full history remains in
            Audit trail.
          </p>
        </SettingsCard>
      ) : null}

      <SettingsCard title="Synchronization & ownership" description="Append-only audit and register-local session state.">
        <dl className="grid min-w-0 gap-3 text-sm sm:grid-cols-2 xl:grid-cols-4">
          <div>
            <dt className="text-zinc-500">Last synced</dt>
            <dd className="font-semibold tabular-nums">{formatSynced(settingsUpdatedAt)}</dd>
          </div>
          <div>
            <dt className="text-zinc-500">Status</dt>
            <dd className="font-semibold">
              <SettingsStatus tone={syncTone}>{syncLabel}</SettingsStatus>
            </dd>
          </div>
          <div>
            <dt className="text-zinc-500">Config version</dt>
            <dd className="font-semibold">{entitlementRevision != null ? `r${entitlementRevision}` : "—"}</dd>
          </div>
          <div>
            <dt className="text-zinc-500">Ownership</dt>
            <dd className="font-semibold">Business Pro (Authoritative)</dd>
          </div>
        </dl>
        <p className="mt-3 text-xs text-zinc-500">
          Local session lock state and device secrets are register-specific. Stale Business Pro revisions are rejected by
          the existing settings snapshot rules. This page has no Save or Discard controls.
        </p>
      </SettingsCard>
    </div>
  );
}
