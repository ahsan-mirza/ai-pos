import type { DiningArea, DiningTable, Floor, TableStatus } from "@ai-pos/shared-types";

/** Cents that can be shown. Missing, null, and NaN become 0 so a table card never reads AEDNaN. */
export function finiteCents(value: unknown): number {
  const amount = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(amount)) return 0;
  return Math.max(0, Math.round(amount));
}

export function tableStatus(value: unknown): TableStatus {
  const status = String(value ?? "free").trim().toLowerCase();
  if (status === "bill") return "bill";
  if (status === "ordered") return "ordered";
  if (status === "seated" || status === "occupied") return "seated";
  return "free";
}

function normalizeTable(table: DiningTable): DiningTable {
  const status = tableStatus(table.status);
  return {
    ...table,
    status,
    open_cents: status === "free" ? 0 : finiteCents(table.open_cents),
    covers: Number.isFinite(table.covers) ? table.covers : 0,
  };
}

/** Floor payloads from older caches can omit the bill total or use FREE/OCCUPIED. */
export function normalizeFloor(floor: Floor): Floor {
  const areas = Array.isArray(floor.areas) ? floor.areas : [];
  return {
    ...floor,
    areas: areas.map((area: DiningArea) => ({
      ...area,
      tables: (Array.isArray(area.tables) ? area.tables : []).map(normalizeTable),
    })),
  };
}
