import { describe, expect, it } from "vitest";
import {
  canManageStaff,
  filterStaffRows,
  pinIsAcceptable,
  roleAccessScope,
  roleKeyFunctions,
  roleRegisterAccess,
  grantableRoleNames,
  rolesActorMayGrant,
  seatLabel,
  staffActiveLabel,
  staffInitials,
  staffStatus,
  type StaffRow,
} from "./staffAccess";

const row = (patch: Partial<StaffRow>): StaffRow => ({
  name: "Nora",
  username: "nora",
  role: "Cashier",
  branch: "Downtown",
  provisioning: "pending",
  active: true,
  ...patch,
});

describe("staff access", () => {
  it("shows a local cashier as pending rather than globally active", () => {
    expect(staffStatus(row({}))).toBe("LOCAL ACTIVE · PENDING SERVER PROVISIONING");
    expect(staffStatus(row({ provisioning: "server" }))).toBe("SERVER ACTIVE");
    expect(staffStatus(row({ provisioning: "rejected", active: false }))).toBe("PROVISIONING REJECTED");
    expect(staffStatus(row({ provisioning: "pending", active: false }))).toBe("DISABLED LOCALLY");
  });

  it("lets a store manager manage staff and refuses a cashier and platform admin", () => {
    expect(canManageStaff("Store Manager", ["users:create", "pos:access"])).toBe(true);
    expect(canManageStaff("Super Admin", ["users:create"])).toBe(true);
    expect(canManageStaff("Cashier", ["pos:access"])).toBe(false);
    expect(canManageStaff("Platform Super Admin", ["users:create"])).toBe(false);
    expect(seatLabel(2, 5)).toBe("2 / 5");
    expect(rolesActorMayGrant("Store Manager")).toEqual(["Cashier"]);
    expect(rolesActorMayGrant("Super Admin")).toEqual(["Cashier", "Store Manager"]);
    expect(rolesActorMayGrant("Cashier")).toEqual([]);
    expect(
      grantableRoleNames("Super Admin", ["pos:access", "pos:discount"], [
        { name: "Cashier", permissions: ["pos:access"] },
        { name: "Floor Lead", permissions: ["pos:access", "pos:discount"] },
        { name: "Super Admin", permissions: ["pos:access"] },
      ]),
    ).toEqual(["Cashier", "Floor Lead"]);
    expect(pinIsAcceptable("1357")).toBe(true);
    expect(pinIsAcceptable("12")).toBe(false);
    expect(staffInitials("Amina Malik")).toBe("AM");
    expect(staffActiveLabel(true)).toBe("Active");
    expect(staffActiveLabel(false)).toBe("Inactive");
    expect(roleAccessScope("Cashier")).toContain("POS");
    expect(roleRegisterAccess("Cashier")).toContain("This register");
    expect(roleKeyFunctions("Store Manager")).toContain("Staff");
    expect(
      filterStaffRows(
        [
          { full_name: "Amina", username: "amina", role_name: "Cashier", is_active: 1 },
          { full_name: "Sam", username: "sam", role_name: "Store Manager", is_active: 0 },
        ],
        "sam",
        "all",
      ),
    ).toHaveLength(1);
  });
});
