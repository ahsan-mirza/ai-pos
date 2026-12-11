import { Check, KeyRound, Plus, Shield, ShieldCheck, UserPlus, Users } from "lucide-react";
import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { DataTable, RowActionsMenu, type DataTableColumn, type RowActionItem } from "../../components/DataTable";
import {
  createRegisterStaff,
  disableRegisterStaff,
  editRegisterStaff,
  inTauri,
  listRegisterStaff,
  registerStaffSeats,
  resetRegisterStaffPin,
  submitStaffProvisioning,
  type RegisterStaffRow,
  type StaffSeatReport,
} from "../../lib/tauri";
import {
  filterStaffRows,
  pinIsAcceptable,
  roleAccessScope,
  roleKeyFunctions,
  roleRegisterAccess,
  rolesActorMayGrant,
  seatLabel,
  staffActiveLabel,
  staffInitials,
  staffStatus,
  type StaffRow,
} from "./staffAccess";
import {
  SettingsCard,
  SettingsField,
  SettingsFormGrid,
  SettingsOwnershipBadge,
  SettingsSelect,
  SettingsStatus,
  SettingsSwitch,
  SettingsTextInput,
} from "./settingsUi";

function asRow(row: RegisterStaffRow): StaffRow {
  return {
    name: row.full_name,
    username: row.username,
    role: row.role_name,
    branch: row.store_id,
    provisioning: row.provisioning_status as StaffRow["provisioning"],
    active: row.is_active === 1,
  };
}

function roleTone(role: string): string {
  if (role === "Store Manager") return "bg-violet-50 text-violet-800";
  if (role === "Cashier") return "bg-primary/10 text-primary";
  if (role === "Administrator" || role === "Super Admin") return "bg-sky-50 text-sky-800";
  return "bg-zinc-100 text-zinc-700";
}

type RoleSummary = { role: string; users: number; scope: string; registerAccess: string; keyFunctions: string };

export function StaffAccessPanel({
  actorRole,
  offline = false,
  settingsUpdatedAt,
}: {
  actorRole: string;
  offline?: boolean;
  settingsUpdatedAt?: string | null;
}) {
  const roles = rolesActorMayGrant(actorRole);
  const [rows, setRows] = useState<RegisterStaffRow[]>([]);
  const [seats, setSeats] = useState<StaffSeatReport | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "active" | "inactive">("all");
  const [adding, setAdding] = useState(false);
  const [username, setUsername] = useState("");
  const [fullName, setFullName] = useState("");
  const [roleName, setRoleName] = useState(roles[0] ?? "Cashier");
  const [pin, setPin] = useState("");
  const [editing, setEditing] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const [editRole, setEditRole] = useState("Cashier");
  const [resetFor, setResetFor] = useState<string | null>(null);
  const [nextPin, setNextPin] = useState("");
  const [busy, setBusy] = useState(false);
  const native = inTauri();
  const syncTone = offline ? "warn" : seats?.trusted ? "ok" : "warn";
  const syncLabel = offline ? "Offline" : seats?.trusted ? "Synced" : "Entitlement needed";
  const headerSync = offline ? "Offline" : seats?.trusted ? "Synced with Business Pro" : "Entitlement needed";

  const reload = useCallback(async () => {
    if (!native) return;
    const [people, seat] = await Promise.all([listRegisterStaff(), registerStaffSeats()]);
    setRows(people);
    setSeats(seat);
  }, [native]);

  useEffect(() => {
    void reload().catch((caught: unknown) => setError(caught instanceof Error ? caught.message : "Staff could not be loaded."));
  }, [reload]);

  const visible = useMemo(() => filterStaffRows(rows, query, statusFilter), [rows, query, statusFilter]);

  const roleSummary = useMemo<RoleSummary[]>(() => {
    return roles.map((role) => ({
      role,
      users: rows.filter((row) => row.role_name === role && row.is_active === 1).length,
      scope: roleAccessScope(role),
      registerAccess: roleRegisterAccess(role),
      keyFunctions: roleKeyFunctions(role),
    }));
  }, [roles, rows]);

  const pushProvision = async (fallback: string) => {
    try {
      await submitStaffProvisioning();
    } catch (caught) {
      const detail = caught instanceof Error ? caught.message : "";
      setNotice(detail || fallback);
    }
  };

  const create = async () => {
    if (!pinIsAcceptable(pin)) {
      setError("A register PIN is four digits.");
      return;
    }
    if (!fullName.trim() || !username.trim()) {
      setError("Enter a display name and username.");
      return;
    }
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const label = await createRegisterStaff({ username: username.trim(), fullName: fullName.trim(), roleName, pin });
      setPin("");
      setUsername("");
      setFullName("");
      setAdding(false);
      setNotice(label);
      await reload();
      await pushProvision(`${label} The server has not accepted this person yet.`);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : typeof caught === "string" && caught.trim() ? caught : "Staff could not be created.");
    } finally {
      setBusy(false);
    }
  };

  const staffColumns: DataTableColumn<RegisterStaffRow>[] = [
    {
      id: "code",
      header: "Code",
      cell: (row) => (
        <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-primary/10 text-[0.6875rem] font-bold text-primary">
          {staffInitials(row.full_name)}
        </span>
      ),
    },
    {
      id: "name",
      header: "Name",
      cell: (row) => (
        <div className="min-w-0">
          <p className="font-semibold text-zinc-900">{row.full_name}</p>
          <p className="truncate text-xs text-zinc-500">{row.username}</p>
        </div>
      ),
    },
    {
      id: "role",
      header: "Role",
      cell: (row) => <span className={`inline-flex rounded-full px-2.5 py-1 text-[0.6875rem] font-semibold ${roleTone(row.role_name)}`}>{row.role_name}</span>,
    },
    {
      id: "status",
      header: "Status",
      cell: (row) => {
        const active = row.is_active === 1;
        const detail = staffStatus(asRow(row));
        return (
          <div className="min-w-0">
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-800">
              <span className={`h-1.5 w-1.5 rounded-full ${active ? "bg-emerald-500" : "bg-zinc-400"}`} aria-hidden="true" />
              {staffActiveLabel(active)}
            </span>
            {detail !== "SERVER ACTIVE" && detail !== "DISABLED SERVER" ? (
              <p className="mt-0.5 max-w-[10rem] truncate text-[0.625rem] text-zinc-500" title={detail}>
                {detail}
              </p>
            ) : null}
          </div>
        );
      },
    },
    {
      id: "lastLogin",
      header: "Last login",
      cell: () => <span className="text-xs text-zinc-400">—</span>,
    },
    {
      id: "actions",
      header: "Actions",
      cell: (row) => {
        const actions: RowActionItem[] = [
          {
            id: "edit",
            label: "Edit",
            onSelect: () => {
              setEditing(row.user_id);
              setEditName(row.full_name);
              setEditRole(row.role_name);
              setResetFor(null);
              setAdding(false);
            },
          },
          {
            id: "pin",
            label: "Reset PIN",
            onSelect: () => {
              setResetFor(row.user_id);
              setNextPin("");
              setEditing(null);
              setAdding(false);
            },
          },
          {
            id: "disable",
            label: "Deactivate",
            tone: "danger",
            hidden: row.is_active !== 1,
            onSelect: () => {
              void disableRegisterStaff(row.user_id)
                .then(async () => {
                  await reload();
                  await pushProvision("Disabled on this register. The server has not accepted it yet.");
                })
                .catch((caught: unknown) => setError(caught instanceof Error ? caught.message : "Staff could not be disabled."));
            },
          },
        ];
        return <RowActionsMenu label={`Actions for ${row.full_name}`} actions={actions} />;
      },
    },
  ];

  const roleColumns: DataTableColumn<RoleSummary>[] = [
    {
      id: "role",
      header: "Role",
      cell: (row) => <span className={`font-semibold text-primary ${roleTone(row.role)} rounded-full px-2.5 py-1 text-[0.6875rem]`}>{row.role}</span>,
    },
    {
      id: "users",
      header: "Users",
      cell: (row) => (
        <span className="inline-flex items-center gap-1.5 tabular-nums text-zinc-700">
          <Users className="h-3.5 w-3.5 text-zinc-400" aria-hidden="true" />
          {row.users}
        </span>
      ),
    },
    { id: "scope", header: "Access scope", cell: (row) => <span className="text-xs text-zinc-600">{row.scope}</span> },
    {
      id: "status",
      header: "Status",
      cell: (row) => <SettingsSwitch label={`${row.role} grantable`} checked disabled onChange={() => undefined} />,
    },
    {
      id: "actions",
      header: "Actions",
      cell: (row) => (
        <RowActionsMenu
          label={`Actions for ${row.role}`}
          actions={[
            {
              id: "bp",
              label: "Edit in Business Pro",
              disabled: true,
              onSelect: () => undefined,
            },
          ]}
        />
      ),
    },
  ];

  const posRoleColumns: DataTableColumn<RoleSummary>[] = [
    {
      id: "select",
      header: "",
      cell: () => <input type="checkbox" disabled className="accent-primary" aria-label="Role row" />,
    },
    {
      id: "role",
      header: "Role",
      cell: (row) => <span className="font-semibold text-zinc-900">{row.role}</span>,
    },
    {
      id: "pos",
      header: "POS login",
      cell: () => (
        <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-emerald-50 text-emerald-600" aria-label="Allowed">
          <Check className="h-3.5 w-3.5" aria-hidden="true" />
        </span>
      ),
    },
    {
      id: "registers",
      header: "Register access",
      cell: (row) => <span className="text-xs text-zinc-600">{row.registerAccess}</span>,
    },
    {
      id: "functions",
      header: "Key functions",
      cell: (row) => <span className="text-xs text-zinc-600">{row.keyFunctions}</span>,
    },
  ];

  return (
    <div className="flex min-w-0 flex-col gap-4" data-settings-staff-permissions>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <SettingsOwnershipBadge>
          Role definitions stay in Business Pro. This register provisions Cashier / Store Manager through the offline staff outbox.
        </SettingsOwnershipBadge>
        <SettingsStatus tone={syncTone}>{headerSync}</SettingsStatus>
      </div>

      <div className="grid min-w-0 gap-4 xl:grid-cols-2">
        <SettingsCard
          icon={<Users className="h-4 w-4" aria-hidden="true" />}
          title="Staff"
          description={
            seats?.trusted
              ? `Seats ${seatLabel(seats.active, seats.limit)}. Local staff stay on this register until the server accepts them.`
              : "Staff seats need a trusted entitlement before create."
          }
          action={
            native ? (
              <button
                type="button"
                className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-primary px-3 text-xs font-semibold text-white hover:bg-primary-hover disabled:opacity-40"
                disabled={busy || (seats !== null && !seats.trusted)}
                onClick={() => {
                  setAdding(true);
                  setEditing(null);
                  setResetFor(null);
                }}
              >
                <UserPlus className="h-3.5 w-3.5" aria-hidden="true" />
                Add Staff
              </button>
            ) : null
          }
        >
          {!native ? (
            <p className="text-sm text-zinc-500">Open the AxizPOS window to create or change staff.</p>
          ) : (
            <>
              <div className="mb-3 grid gap-2 sm:grid-cols-2">
                <SettingsField label="Search">
                  <SettingsTextInput value={query} onChange={setQuery} placeholder="Search staff…" />
                </SettingsField>
                <SettingsField label="Status">
                  <SettingsSelect
                    value={statusFilter}
                    onChange={(value) => setStatusFilter(value as "all" | "active" | "inactive")}
                    options={[
                      { value: "all", label: "All Status" },
                      { value: "active", label: "Active" },
                      { value: "inactive", label: "Inactive" },
                    ]}
                  />
                </SettingsField>
              </div>
              <div className="min-w-0 overflow-x-auto">
                <DataTable
                  aria-label="Staff directory"
                  minWidth="40rem"
                  columns={staffColumns}
                  data={visible}
                  getRowId={(row) => row.user_id}
                  emptyState={{ title: "No staff on this register yet." }}
                />
              </div>
            </>
          )}
        </SettingsCard>

        <SettingsCard
          icon={<Shield className="h-4 w-4" aria-hidden="true" />}
          title="Roles & Permissions"
          description="Roles this actor may grant on the register. Custom matrices stay in Business Pro."
          action={
            <button
              type="button"
              disabled
              title="Role creation stays in Business Pro"
              className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-primary px-3 text-xs font-semibold text-white opacity-40"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              Add Role
            </button>
          }
        >
          <div className="min-w-0 overflow-x-auto">
            <DataTable
              aria-label="Grantable roles"
              minWidth="32rem"
              columns={roleColumns}
              data={roleSummary}
              getRowId={(row) => row.role}
              emptyState={{ title: "This sign-in cannot grant roles." }}
            />
          </div>
        </SettingsCard>

        <SettingsCard
          icon={<KeyRound className="h-4 w-4" aria-hidden="true" />}
          title="POS Access & Registers"
          description="Effective register access for grantable roles. Scope stays this branch until provisioned."
        >
          <SettingsFormGrid>
            <SettingsField label="Default role at POS" hint="New staff form defaults to the first grantable role.">
              <SettingsSelect
                readOnly
                value={roles[0] ?? "Cashier"}
                options={(roles.length ? roles : ["Cashier"]).map((role) => ({ value: role, label: role }))}
              />
            </SettingsField>
            <SettingsField label="Register access" hint="Offline staff unlock this terminal only until the server accepts them.">
              <SettingsSelect
                readOnly
                value="selected"
                options={[
                  { value: "selected", label: "Selected Registers" },
                  { value: "all", label: "All Registers" },
                ]}
              />
            </SettingsField>
            <SettingsField label="Session timeout (min)" hint="No idle logout setting on the register. PIN lockout is 5 minutes after 5 failures.">
              <SettingsTextInput value="—" readOnly />
            </SettingsField>
          </SettingsFormGrid>
          <div className="mt-3 min-w-0 overflow-x-auto">
            <DataTable
              aria-label="POS role access"
              minWidth="36rem"
              columns={posRoleColumns}
              data={roleSummary}
              getRowId={(row) => `pos-${row.role}`}
              emptyState={{ title: "No grantable POS roles." }}
            />
          </div>
        </SettingsCard>

        <SettingsCard
          icon={<ShieldCheck className="h-4 w-4" aria-hidden="true" />}
          title="Security & Policies"
          description="Hardcoded register PIN rules. Non-functional portal toggles are not editable here."
        >
          <div className="grid gap-2">
            <PolicyRow
              label="PIN policy"
              checked
              hint="Register unlock uses a 4-digit PIN with Argon2id. Plaintext never leaves the form."
            >
              <SettingsFormGrid>
                <SettingsField label="PIN length">
                  <SettingsTextInput value="4" readOnly />
                </SettingsField>
                <SettingsField label="Failed attempt lockout">
                  <SettingsTextInput value="5 attempts · 5 min" readOnly />
                </SettingsField>
              </SettingsFormGrid>
            </PolicyRow>
            <PolicyRow label="Two-factor authentication (2FA)" checked={false} hint="Not implemented on the register." />
            <PolicyRow label="Allow multiple login per user" checked={false} hint="Local unlock is per terminal session." />
            <PolicyRow label="Track user activity (audit log)" checked hint="Provisioning and sync events stay in the staff outbox." />
            <PolicyRow label="Require active staff for POS login" checked hint="Disabled or rejected staff cannot unlock." />
            <PolicyRow label="Auto logout on inactivity" checked={false} hint="Not a tenant setting on this register." />
            <PolicyRow label="Restrict login by IP / network" checked={false} hint="Not a register setting." />
          </div>
        </SettingsCard>
      </div>

      {(adding || editing || resetFor) && native ? (
        <SettingsCard title={adding ? "Add staff" : editing ? "Edit staff" : "Reset PIN"} description="PINs are hashed locally. Plaintext never leaves the form after submit.">
          {adding ? (
            <form
              className="grid gap-3"
              onSubmit={(event) => {
                event.preventDefault();
                void create();
              }}
            >
              <SettingsFormGrid>
                <SettingsField label="Display name" required>
                  <SettingsTextInput value={fullName} onChange={setFullName} disabled={busy} />
                </SettingsField>
                <SettingsField label="Username" required>
                  <SettingsTextInput value={username} onChange={setUsername} disabled={busy} />
                </SettingsField>
                <SettingsField label="Role" required>
                  <SettingsSelect
                    value={roleName}
                    disabled={busy}
                    onChange={setRoleName}
                    options={roles.map((role) => ({ value: role, label: role }))}
                  />
                </SettingsField>
                <SettingsField label="PIN" required hint="Four digits.">
                  <SettingsTextInput value={pin} onChange={setPin} disabled={busy} type="password" inputMode="numeric" autoComplete="new-password" />
                </SettingsField>
              </SettingsFormGrid>
              <div className="flex flex-wrap gap-2">
                <button type="button" className="h-9 rounded-xl border border-zinc-300 px-3 text-xs font-semibold" onClick={() => setAdding(false)}>
                  Cancel
                </button>
                <button type="submit" disabled={busy || (seats !== null && !seats.trusted)} className="h-9 rounded-xl bg-primary px-3 text-xs font-semibold text-white disabled:opacity-40">
                  {busy ? "Saving…" : "Create staff"}
                </button>
              </div>
            </form>
          ) : null}
          {editing ? (
            <form
              className="grid gap-3"
              onSubmit={(event) => {
                event.preventDefault();
                setBusy(true);
                void editRegisterStaff({ userId: editing, fullName: editName, roleName: editRole })
                  .then(async () => {
                    setEditing(null);
                    await reload();
                    await pushProvision("Saved on this register. The server has not accepted the change yet.");
                  })
                  .catch((caught: unknown) => setError(caught instanceof Error ? caught.message : "Staff could not be edited."))
                  .finally(() => setBusy(false));
              }}
            >
              <SettingsFormGrid>
                <SettingsField label="Display name" required>
                  <SettingsTextInput value={editName} onChange={setEditName} disabled={busy} />
                </SettingsField>
                <SettingsField label="Role" required>
                  <SettingsSelect
                    value={editRole}
                    disabled={busy}
                    onChange={setEditRole}
                    options={roles.map((role) => ({ value: role, label: role }))}
                  />
                </SettingsField>
              </SettingsFormGrid>
              <div className="flex flex-wrap gap-2">
                <button type="button" className="h-9 rounded-xl border border-zinc-300 px-3 text-xs font-semibold" onClick={() => setEditing(null)}>
                  Cancel
                </button>
                <button type="submit" disabled={busy} className="h-9 rounded-xl bg-primary px-3 text-xs font-semibold text-white disabled:opacity-40">
                  Save staff
                </button>
              </div>
            </form>
          ) : null}
          {resetFor ? (
            <form
              className="grid gap-3"
              onSubmit={(event) => {
                event.preventDefault();
                if (!pinIsAcceptable(nextPin)) {
                  setError("A register PIN is four digits.");
                  return;
                }
                setBusy(true);
                void resetRegisterStaffPin(resetFor, nextPin)
                  .then(async () => {
                    setNextPin("");
                    setResetFor(null);
                    setNotice("PIN reset on this register. Other registers receive it after the server accepts it.");
                    await pushProvision("PIN reset on this register. The server has not accepted it yet.");
                  })
                  .catch((caught: unknown) => setError(caught instanceof Error ? caught.message : "The PIN could not be reset."))
                  .finally(() => setBusy(false));
              }}
            >
              <SettingsField label="New PIN" required hint="Four digits. Never logged or shown after save.">
                <SettingsTextInput value={nextPin} onChange={setNextPin} disabled={busy} type="password" inputMode="numeric" autoComplete="new-password" />
              </SettingsField>
              <div className="flex flex-wrap gap-2">
                <button type="button" className="h-9 rounded-xl border border-zinc-300 px-3 text-xs font-semibold" onClick={() => setResetFor(null)}>
                  Cancel
                </button>
                <button type="submit" disabled={busy} className="h-9 rounded-xl bg-primary px-3 text-xs font-semibold text-white disabled:opacity-40">
                  Save PIN
                </button>
              </div>
            </form>
          ) : null}
        </SettingsCard>
      ) : null}

      <SettingsCard title="Synchronization & Ownership" description="Staff provisioning is separate from the sales sync queue.">
        <div className="flex min-w-0 flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <dl className="grid min-w-0 flex-1 gap-3 text-sm sm:grid-cols-2 xl:grid-cols-4">
            <div>
              <dt className="text-zinc-500">Last Synced</dt>
              <dd className="font-semibold tabular-nums">{formatSynced(settingsUpdatedAt)}</dd>
            </div>
            <div>
              <dt className="text-zinc-500">Status</dt>
              <dd>
                <SettingsStatus tone={syncTone}>{syncLabel}</SettingsStatus>
              </dd>
            </div>
            <div>
              <dt className="text-zinc-500">Seats</dt>
              <dd className="font-semibold">{seats ? seatLabel(seats.active, seats.limit) : "—"}</dd>
            </div>
            <div>
              <dt className="text-zinc-500">Ownership</dt>
              <dd className="font-semibold">
                Business Pro (Authoritative)
                <span className="mt-1 block">
                  <SettingsOwnershipBadge>Roles & ceilings · register provisioning</SettingsOwnershipBadge>
                </span>
              </dd>
            </div>
          </dl>
        </div>
        <p className="mt-3 text-xs text-zinc-500">
          Pending local staff remain durable in SQLite. Rejected events do not unlock other tills. PIN hashes are not displayed, logged, or synced unless the approved security path requires them.
        </p>
      </SettingsCard>

      {notice ? (
        <p role="status" className="rounded-xl bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          {notice}
        </p>
      ) : null}
      {error ? (
        <p role="alert" className="text-sm text-red-700">
          {error}
        </p>
      ) : null}
    </div>
  );
}

function PolicyRow({
  label,
  checked,
  hint,
  children,
}: {
  label: string;
  checked: boolean;
  hint?: string;
  children?: ReactNode;
}) {
  return (
    <div className="rounded-xl border border-zinc-100 bg-zinc-50 px-3 py-2.5">
      <div className="flex min-w-0 items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm font-medium text-zinc-900">{label}</p>
          {hint ? <p className="mt-0.5 text-[0.6875rem] leading-snug text-zinc-500">{hint}</p> : null}
        </div>
        <SettingsSwitch label={label} checked={checked} disabled onChange={() => undefined} />
      </div>
      {children && checked ? <div className="mt-3 border-t border-zinc-100 pt-3">{children}</div> : null}
    </div>
  );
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
