import { Permission, type PermissionGroup, type Role } from "@ai-pos/shared-types";
import { Lock, Plus, ShieldCheck, Trash2 } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useCapabilities } from "../../lib/capabilities";
import { RetailRequestError } from "../../lib/retailClient";
import { filterPermissionGroupsForProfile } from "./rolePermissionScope";
import { rolesApi } from "./rolesApi";
import {
  SettingsCard,
  SettingsField,
  SettingsFormGrid,
  SettingsSaveBar,
  SettingsTextInput,
} from "./settingsUi";

interface Draft {
  id: string | null;
  name: string;
  description: string;
  permissions: Set<Permission>;
  isSystem: boolean;
  discountLimit: string;
}

function emptyDraft(): Draft {
  return { id: null, name: "", description: "", permissions: new Set(), isSystem: false, discountLimit: "" };
}

function toDraft(role: Role): Draft {
  return {
    id: role.id,
    name: role.name,
    description: role.description,
    permissions: new Set(role.permissions),
    isSystem: role.is_system,
    discountLimit: role.max_discount_bps == null ? "" : String(role.max_discount_bps / 100),
  };
}

function limitBps(value: string): number | null | undefined {
  const trimmed = value.trim();
  if (trimmed === "") return null;
  if (!/^\d+(\.\d{1,2})?$/.test(trimmed)) return undefined;
  const bps = Math.round(Number(trimmed) * 100);
  return bps <= 10_000 ? bps : undefined;
}

function message(caught: unknown, fallback: string): string {
  if (caught instanceof RetailRequestError) return caught.message;
  if (caught instanceof Error && caught.message.trim()) return caught.message;
  return fallback;
}

export function RoleEditorPanel({
  actorPermissions,
  canManage,
  offline = false,
  onRolesChange,
}: {
  actorPermissions: string[];
  canManage: boolean;
  offline?: boolean;
  onRolesChange?: (roles: Role[]) => void;
}) {
  const { profile } = useCapabilities();
  const [roles, setRoles] = useState<Role[]>([]);
  const [groups, setGroups] = useState<PermissionGroup[]>([]);
  const [draft, setDraft] = useState<Draft>(emptyDraft);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const held = useMemo(() => new Set(actorPermissions), [actorPermissions]);
  const visibleGroups = useMemo(() => filterPermissionGroupsForProfile(groups, profile), [groups, profile]);
  const isSuperAdmin = draft.isSystem && draft.name === "Super Admin";
  const locked = !canManage || isSuperAdmin || offline;

  const load = useCallback(
    async (selectId?: string) => {
      const [roleRows, groupRows] = await Promise.all([rolesApi.list(), rolesApi.permissions()]);
      setRoles(roleRows);
      setGroups(groupRows);
      onRolesChange?.(roleRows);
      setDraft((current) => {
        const keep = selectId ?? current.id;
        if (keep) {
          const selected = roleRows.find((role) => role.id === keep);
          return selected ? toDraft(selected) : current;
        }
        return roleRows[0] ? toDraft(roleRows[0]) : emptyDraft();
      });
    },
    [onRolesChange],
  );

  useEffect(() => {
    if (offline) {
      setError("Connect to edit roles online.");
      return;
    }
    void load().catch((caught: unknown) => setError(message(caught, "Could not load roles.")));
  }, [load, offline]);

  const toggle = (permission: Permission) => {
    if (locked || !held.has(permission)) return;
    setDraft((current) => {
      const next = new Set(current.permissions);
      if (next.has(permission)) next.delete(permission);
      else next.add(permission);
      return { ...current, permissions: next };
    });
  };

  const toggleGroup = (group: PermissionGroup, on: boolean) => {
    if (locked) return;
    setDraft((current) => {
      const next = new Set(current.permissions);
      for (const item of group.permissions) {
        if (!held.has(item.key)) continue;
        if (on) next.add(item.key);
        else next.delete(item.key);
      }
      return { ...current, permissions: next };
    });
  };

  const save = async () => {
    if (draft.name.trim().length < 2) {
      setError("Role names need at least 2 characters.");
      return;
    }
    const maxDiscount = limitBps(draft.discountLimit);
    if (maxDiscount === undefined) {
      setError("Enter the discount limit as a percent from 0 to 100, or leave it blank.");
      return;
    }
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const permissions = [...draft.permissions].sort();
      const role =
        draft.id === null
          ? await rolesApi.create({
              name: draft.name.trim(),
              description: draft.description.trim(),
              permissions,
              max_discount_bps: maxDiscount,
            })
          : await rolesApi.update(draft.id, {
              ...(draft.isSystem ? {} : { name: draft.name.trim() }),
              description: draft.description.trim(),
              ...(isSuperAdmin ? {} : { permissions, max_discount_bps: maxDiscount }),
            });
      setNotice(`${role.name} saved.`);
      await load(role.id);
    } catch (caught) {
      setError(message(caught, "Could not save the role."));
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    if (draft.id === null || draft.isSystem) return;
    if (!window.confirm(`Delete the ${draft.name} role?`)) return;
    setBusy(true);
    setError(null);
    try {
      await rolesApi.remove(draft.id);
      setNotice(`${draft.name} deleted.`);
      setDraft(emptyDraft());
      await load();
    } catch (caught) {
      setError(message(caught, "Could not delete the role."));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="grid min-w-0 gap-4 lg:grid-cols-[14rem_minmax(0,1fr)]" data-settings-role-editor>
      <aside className="rounded-2xl border border-zinc-200 bg-zinc-950 p-3 text-white">
        <div className="mb-3 flex items-center justify-between gap-2">
          <h3 className="text-sm font-semibold">Roles</h3>
          {canManage && !offline ? (
            <button
              type="button"
              className="inline-flex h-8 items-center gap-1 rounded-lg bg-primary px-2 text-xs font-semibold"
              onClick={() => {
                setDraft(emptyDraft());
                setError(null);
                setNotice(null);
              }}
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              New
            </button>
          ) : null}
        </div>
        <ul className="space-y-1">
          {roles.map((role) => {
            const selected = draft.id === role.id;
            return (
              <li key={role.id}>
                <button
                  type="button"
                  onClick={() => {
                    setDraft(toDraft(role));
                    setError(null);
                    setNotice(null);
                  }}
                  className={`w-full rounded-xl px-2.5 py-2 text-left text-xs transition ${selected ? "bg-primary" : "bg-white/5 hover:bg-white/10"}`}
                >
                  <span className="flex items-center justify-between gap-2">
                    <span className="font-medium">{role.name}</span>
                    {role.is_system ? <Lock className="h-3 w-3 opacity-80" aria-label="System role" /> : null}
                  </span>
                  <span className={`mt-0.5 block tabular-nums ${selected ? "text-white/80" : "text-white/50"}`}>
                    {role.permissions.length} permissions · {role.user_count} users
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </aside>

      <SettingsCard
        icon={<ShieldCheck className="h-4 w-4" aria-hidden="true" />}
        title={draft.id === null ? "New role" : draft.name || "Role"}
        description={
          isSuperAdmin
            ? "Super Admin is locked on the register."
            : draft.isSystem
              ? "Built-in role. Permissions can be tuned; the name is fixed."
              : "Custom role with a full permission matrix."
        }
        action={
          canManage && !offline && draft.id !== null && !draft.isSystem ? (
            <button
              type="button"
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-zinc-300 px-3 text-xs font-semibold text-zinc-700"
              disabled={busy}
              onClick={() => void remove()}
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              Delete
            </button>
          ) : null
        }
      >
        <SettingsFormGrid>
          <SettingsField label="Name" required>
            <SettingsTextInput
              value={draft.name}
              disabled={locked || draft.isSystem}
              onChange={(value) => setDraft({ ...draft, name: value })}
            />
          </SettingsField>
          <SettingsField label="Description">
            <SettingsTextInput
              value={draft.description}
              disabled={locked}
              onChange={(value) => setDraft({ ...draft, description: value })}
            />
          </SettingsField>
          <SettingsField label="Discount limit (%)" hint="Blank uses the till rules default.">
            <SettingsTextInput
              value={draft.discountLimit}
              disabled={locked}
              onChange={(value) => setDraft({ ...draft, discountLimit: value })}
              inputMode="decimal"
              placeholder="Till rules default"
            />
          </SettingsField>
        </SettingsFormGrid>

        <div className="mt-4 grid gap-3 md:grid-cols-2">
          {visibleGroups.map((group) => {
            const all = group.permissions.every((item) => draft.permissions.has(item.key));
            return (
              <fieldset key={group.group} className="rounded-2xl border border-zinc-200 p-3">
                <div className="mb-2 flex items-center justify-between gap-2">
                  <legend className="text-sm font-semibold text-zinc-900">{group.group}</legend>
                  {!locked ? (
                    <button type="button" className="text-xs font-semibold text-primary" onClick={() => toggleGroup(group, !all)}>
                      {all ? "Clear" : "Select all"}
                    </button>
                  ) : null}
                </div>
                <ul className="space-y-1.5">
                  {group.permissions.map((item) => {
                    const checked = draft.permissions.has(item.key);
                    const grantable = held.has(item.key);
                    return (
                      <li key={item.key}>
                        <label className={`flex items-start gap-2 rounded-lg p-1.5 text-xs ${locked || !grantable ? "opacity-60" : "cursor-pointer hover:bg-zinc-50"}`}>
                          <input
                            type="checkbox"
                            className="mt-0.5 accent-primary"
                            checked={checked}
                            disabled={locked || !grantable}
                            onChange={() => toggle(item.key)}
                          />
                          <span>
                            <span className="block font-medium text-zinc-800">{item.label}</span>
                            <span className="block font-mono text-[0.625rem] text-zinc-400">{item.key}</span>
                          </span>
                        </label>
                      </li>
                    );
                  })}
                </ul>
              </fieldset>
            );
          })}
        </div>

        {notice ? <p className="mt-3 text-sm text-zinc-600">{notice}</p> : null}
        {error ? <p className="mt-3 text-sm text-rose-600">{error}</p> : null}
        {canManage && !offline && !isSuperAdmin ? (
          <SettingsSaveBar
            dirty
            busy={busy}
            canSave={!busy}
            onDiscard={() => {
              if (draft.id) {
                const selected = roles.find((role) => role.id === draft.id);
                if (selected) setDraft(toDraft(selected));
              } else setDraft(emptyDraft());
              setError(null);
              setNotice(null);
            }}
            onSave={() => void save()}
            saveLabel={draft.id === null ? "Create role" : "Save role"}
          />
        ) : null}
      </SettingsCard>
    </div>
  );
}
