export const LOCAL_PENDING = "LOCAL ACTIVE · PENDING SERVER PROVISIONING";

export interface StaffRow {
  name: string;
  username: string;
  role: string;
  branch: string;
  provisioning: "server" | "pending" | "accepted" | "rejected";
  active: boolean;
}

export function staffStatus(row: StaffRow): string {
  if (!row.active && row.provisioning === "rejected") return "PROVISIONING REJECTED";
  if (!row.active && row.provisioning === "pending") return "DISABLED LOCALLY";
  if (!row.active) return "DISABLED SERVER";
  if (row.provisioning === "pending") return LOCAL_PENDING;
  if (row.provisioning === "rejected") return "PROVISIONING REJECTED";
  if (row.provisioning === "accepted" || row.provisioning === "server") return "SERVER ACTIVE";
  return "AWAITING SERVER UPDATE";
}

export function canManageStaff(role: string, permissions: string[]): boolean {
  if (role === "Cashier" || role === "Platform Super Admin") return false;
  return permissions.includes("users:create") && (role === "Store Manager" || role === "Super Admin");
}

export function seatLabel(active: number, limit: number | null): string {
  if (limit == null) return `${active} active staff`;
  return `${active} / ${limit}`;
}

export function rolesActorMayGrant(role: string): string[] {
  if (role === "Super Admin") return ["Cashier", "Store Manager"];
  if (role === "Store Manager") return ["Cashier"];
  return [];
}

/** Roles the actor may assign on the register. Store Managers stay on Cashier; Super Admin uses permission subset. */
export function grantableRoleNames(
  actorRole: string,
  actorPermissions: string[],
  roles: readonly { name: string; permissions: string[] }[],
): string[] {
  if (actorRole === "Cashier" || actorRole === "Platform Super Admin") return [];
  if (actorRole === "Store Manager") return roles.some((role) => role.name === "Cashier") ? ["Cashier"] : ["Cashier"];
  if (actorRole !== "Super Admin") return [];
  const held = new Set(actorPermissions);
  return roles
    .filter((role) => role.name !== "Super Admin" && role.name !== "Platform Super Admin")
    .filter((role) => role.permissions.every((item) => held.has(item)))
    .map((role) => role.name);
}

export function pinIsAcceptable(pin: string): boolean {
  return pin.length === 4 && [...pin].every((item) => item >= "0" && item <= "9");
}

/** Two-letter badge from a display name. Never invents a staff code. */
export function staffInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  const first = parts[0] ?? "";
  if (parts.length === 1) return first.slice(0, 2).toUpperCase();
  const last = parts[parts.length - 1] ?? "";
  return `${first.charAt(0)}${last.charAt(0)}`.toUpperCase();
}

/** Register-known permission ceilings for grantable system roles (mirrors staff.rs). */
export function roleAccessScope(role: string): string {
  if (role === "Store Manager") return "POS, Staff, Stock";
  if (role === "Cashier") return "POS, Sales";
  if (role === "Super Admin") return "Business-wide (not grantable from this register)";
  return "See Business Pro Roles";
}

/** Effective till scope until Business Pro accepts the staff record. */
export function roleRegisterAccess(role: string): string {
  if (role === "Store Manager") return "This branch · authorized tills after sync";
  if (role === "Cashier") return "This register · then authorized tills after sync";
  return "Authorized registers only";
}

/** Short key-function labels for the POS access table (mirrors staff.rs ceilings). */
export function roleKeyFunctions(role: string): string {
  if (role === "Store Manager") return "Sales, Returns, Staff, Stock";
  if (role === "Cashier") return "Sales, Payments";
  return "See Business Pro";
}

/** Active / Inactive for the compact status column. Provisioning detail stays separate. */
export function staffActiveLabel(active: boolean): "Active" | "Inactive" {
  return active ? "Active" : "Inactive";
}

export function filterStaffRows<T extends { full_name: string; username: string; role_name: string; is_active: number }>(
  rows: readonly T[],
  query: string,
  status: "all" | "active" | "inactive",
): T[] {
  const needle = query.trim().toLowerCase();
  return rows.filter((row) => {
    if (status === "active" && row.is_active !== 1) return false;
    if (status === "inactive" && row.is_active === 1) return false;
    if (!needle) return true;
    return [row.full_name, row.username, row.role_name].some((value) => value.toLowerCase().includes(needle));
  });
}
