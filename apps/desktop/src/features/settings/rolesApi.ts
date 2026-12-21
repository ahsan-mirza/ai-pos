import type { PermissionGroup, Role, RoleCreate, RoleUpdate } from "@ai-pos/shared-types";
import { retailCall } from "../../lib/retailClient";

export const rolesApi = {
  list: () => retailCall<Role[]>("GET", "/api/v1/roles"),
  permissions: () => retailCall<PermissionGroup[]>("GET", "/api/v1/roles/permissions"),
  create: (body: RoleCreate) => retailCall<Role>("POST", "/api/v1/roles", body),
  update: (id: string, body: RoleUpdate) => retailCall<Role>("PATCH", `/api/v1/roles/${id}`, body),
  remove: (id: string) => retailCall<void>("DELETE", `/api/v1/roles/${id}`),
};
