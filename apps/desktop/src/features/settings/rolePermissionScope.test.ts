import { Permission, type PermissionGroup } from "@ai-pos/shared-types";
import { describe, expect, it } from "vitest";
import { filterPermissionGroupsForProfile } from "./rolePermissionScope";

const catalog: PermissionGroup[] = [
  {
    group: "Security",
    permissions: [{ key: Permission.AuditRead, label: "View and export the audit trail" }],
  },
  {
    group: "Delivery",
    permissions: [
      { key: Permission.DeliveryView, label: "View delivery connections" },
      { key: Permission.DeliveryManage, label: "Configure delivery providers" },
    ],
  },
  {
    group: "Pharmacy",
    permissions: [
      { key: Permission.PharmacyConfigure, label: "Pharmacy settings" },
      { key: Permission.PharmacyCatalogue, label: "Medicine master" },
    ],
  },
  {
    group: "Laundry",
    permissions: [
      { key: Permission.LaundryConfigure, label: "Laundry operating modes" },
      { key: Permission.LaundryOrdersCreate, label: "Take a laundry order" },
    ],
  },
  {
    group: "Point of sale",
    permissions: [
      { key: Permission.PosAccess, label: "Unlock a register and sell" },
      { key: Permission.PosOrders, label: "Open tables and tabs" },
      { key: Permission.PosTradeIn, label: "Buy used devices" },
      { key: Permission.KdsOperate, label: "Work kitchen display tickets" },
    ],
  },
];

describe("filterPermissionGroupsForProfile", () => {
  it("hides pharmacy and laundry for a cafe and keeps delivery and F&B POS keys", () => {
    const groups = filterPermissionGroupsForProfile(catalog, "cafe");
    const names = groups.map((group) => group.group);
    expect(names).toContain("Security");
    expect(names).toContain("Delivery");
    expect(names).toContain("Point of sale");
    expect(names).not.toContain("Pharmacy");
    expect(names).not.toContain("Laundry");
    const pos = groups.find((group) => group.group === "Point of sale");
    expect(pos?.permissions.map((item) => item.key)).toEqual([
      Permission.PosAccess,
      Permission.PosOrders,
      Permission.KdsOperate,
    ]);
  });

  it("keeps pharmacy for a pharmacy business and drops laundry", () => {
    const groups = filterPermissionGroupsForProfile(catalog, "pharmacy");
    const names = groups.map((group) => group.group);
    expect(names).toContain("Pharmacy");
    expect(names).not.toContain("Laundry");
    expect(names).not.toContain("Delivery");
  });

  it("keeps laundry for a laundry business", () => {
    const groups = filterPermissionGroupsForProfile(catalog, "laundry");
    expect(groups.map((group) => group.group)).toContain("Laundry");
    expect(groups.map((group) => group.group)).not.toContain("Pharmacy");
  });
});
