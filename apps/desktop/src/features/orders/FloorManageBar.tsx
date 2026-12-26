import type { DiningArea, DiningTable } from "@ai-pos/shared-types";
import { useState } from "react";
import { ui } from "../../components/shell/tokens";

export interface TableDraft {
  localId: string | null;
  areaId: string;
  label: string;
  seats: number;
  shape: "square" | "round" | "rect";
  x: number;
  y: number;
  w: number;
  h: number;
  isActive: boolean;
  revision?: number | null;
}

function freeCell(area: DiningArea | undefined): { x: number; y: number } {
  const taken = (x: number, y: number) =>
    area?.tables.some((table) => x < table.x + table.w && x + 2 > table.x && y < table.y + table.h && y + 2 > table.y) ?? false;
  for (let y = 0; y < 12; y += 2) {
    for (let x = 0; x < 16; x += 2) {
      if (!taken(x, y)) return { x, y };
    }
  }
  return { x: 0, y: 0 };
}

export function emptyDraft(areas: DiningArea[]): TableDraft {
  const area = areas.find((item) => item.is_active) ?? areas[0];
  const cell = freeCell(area);
  const count = areas.reduce((sum, item) => sum + item.tables.length, 0);
  return {
    localId: null,
    areaId: area?.id ?? "",
    label: `T${count + 1}`,
    seats: 4,
    shape: "square",
    x: cell.x,
    y: cell.y,
    w: 2,
    h: 2,
    isActive: true,
    revision: null,
  };
}

export function draftFrom(table: DiningTable): TableDraft {
  return {
    localId: table.id,
    areaId: table.area_id,
    label: table.label,
    seats: table.seats,
    shape: table.shape,
    x: table.x,
    y: table.y,
    w: table.w,
    h: table.h,
    isActive: table.is_active,
    revision: table.revision ?? 1,
  };
}

export function FloorManageBar({
  areas,
  draft,
  busy,
  onDraft,
  onSave,
  onDelete,
  onClose,
}: {
  areas: DiningArea[];
  draft: TableDraft;
  busy: boolean;
  onDraft: (draft: TableDraft) => void;
  onSave: () => void;
  onDelete: () => void;
  onClose: () => void;
}) {
  const [confirmDelete, setConfirmDelete] = useState(false);
  return (
    <form
      className="rounded-2xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900"
      onSubmit={(event) => {
        event.preventDefault();
        onSave();
      }}
    >
      <div className="mb-3 flex items-center justify-between gap-2">
        <p className="text-sm font-semibold">{draft.localId ? `Edit ${draft.label}` : "Add table"}</p>
        <button type="button" className="text-xs font-semibold underline" onClick={onClose}>
          Done
        </button>
      </div>
      <div className="grid gap-2 sm:grid-cols-4">
        <label className="text-xs font-medium">
          Name
          <input
            required
            maxLength={16}
            value={draft.label}
            onChange={(event) => onDraft({ ...draft, label: event.target.value })}
            className={`mt-1 h-10 w-full rounded-xl px-2 ${ui.input}`}
          />
        </label>
        <label className="text-xs font-medium">
          Seats
          <input
            type="number"
            min={1}
            max={50}
            value={draft.seats}
            onChange={(event) => onDraft({ ...draft, seats: Number(event.target.value) || 1 })}
            className={`mt-1 h-10 w-full rounded-xl px-2 ${ui.input}`}
          />
        </label>
        <label className="text-xs font-medium">
          Shape
          <select
            value={draft.shape}
            onChange={(event) => onDraft({ ...draft, shape: event.target.value as TableDraft["shape"] })}
            className={`mt-1 h-10 w-full rounded-xl px-2 ${ui.input}`}
          >
            <option value="square">Square</option>
            <option value="round">Round</option>
            <option value="rect">Rectangle</option>
          </select>
        </label>
        <label className="text-xs font-medium">
          Area
          <select
            value={draft.areaId}
            onChange={(event) => onDraft({ ...draft, areaId: event.target.value })}
            className={`mt-1 h-10 w-full rounded-xl px-2 ${ui.input}`}
          >
            {areas.length === 0 ? <option value="">Main Hall</option> : null}
            {areas.map((area) => (
              <option key={area.id} value={area.id}>
                {area.name}
              </option>
            ))}
          </select>
        </label>
      </div>
      <label className="mt-3 flex items-center gap-2 text-xs font-medium">
        <input type="checkbox" checked={!draft.isActive} onChange={(event) => onDraft({ ...draft, isActive: !event.target.checked })} />
        Out of service
      </label>
      <div className="mt-3 flex flex-wrap gap-2">
        <button type="submit" disabled={busy} className={`${ui.secondaryAction} h-10 px-4`}>
          Save table
        </button>
        {draft.localId ? (
          confirmDelete ? (
            <button type="button" disabled={busy} className={`${ui.secondaryAction} h-10 px-4`} onClick={onDelete}>
              Confirm delete
            </button>
          ) : (
            <button type="button" disabled={busy} className={`${ui.secondaryAction} h-10 px-4`} onClick={() => setConfirmDelete(true)}>
              Delete table
            </button>
          )
        ) : null}
      </div>
    </form>
  );
}
