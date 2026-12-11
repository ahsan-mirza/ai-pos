import {
  portionCents,
  portionIssues,
  type MenuPriceOption,
  type PriceDraft,
  type PortionFieldError,
} from "@ai-pos/shared-types";

export type PortionChangeKind = "increase" | "decrease" | "unchanged" | "invalid";

export interface PortionBaseline {
  id: string;
  name: string;
  price_cents: number;
  is_active: boolean;
  position: number;
}

export interface PortionChangeStats {
  total: number;
  affected: number;
  increases: number;
  decreases: number;
  unchanged: number;
  invalid: number;
}

export interface PortionPreviewLine {
  id: string;
  name: string;
  beforeCents: number;
  afterCents: number | null;
  kind: PortionChangeKind;
  nameChanged: boolean;
  activeChanged: boolean;
  dirty: boolean;
}

/** Parse a portion price the same way shared validation expects (≤2 decimals, ≥0). */
export function parsePortionPriceCents(price: string): number | null {
  return portionCents(price);
}

/** Desktop save still requires a selling price greater than zero for portions. */
export function parsePortionSaveCents(price: string): number | null {
  const amount = Number(price);
  if (!Number.isFinite(amount) || amount <= 0) return null;
  if (!/^\d+(\.\d{1,2})?$/.test(price.trim())) return null;
  return Math.round(amount * 100);
}

export function draftsFromOptions(options: readonly MenuPriceOption[]): PriceDraft[] {
  return [...options]
    .sort((left, right) => left.position - right.position || left.name.localeCompare(right.name))
    .map((option) => ({
      id: option.id,
      name: option.name,
      price: (option.price_cents / 100).toFixed(2),
      active: option.is_active,
    }));
}

export function baselinesFromOptions(options: readonly MenuPriceOption[]): PortionBaseline[] {
  return [...options]
    .sort((left, right) => left.position - right.position || left.name.localeCompare(right.name))
    .map((option) => ({
      id: option.id,
      name: option.name,
      price_cents: option.price_cents,
      is_active: option.is_active,
      position: option.position,
    }));
}

export function movePortionDraft(rows: readonly PriceDraft[], index: number, direction: -1 | 1): PriceDraft[] {
  const target = index + direction;
  if (index < 0 || target < 0 || index >= rows.length || target >= rows.length) return [...rows];
  const next = [...rows];
  const [moved] = next.splice(index, 1);
  if (!moved) return [...rows];
  next.splice(target, 0, moved);
  return next;
}

export function portionPreviewLines(
  drafts: readonly PriceDraft[],
  baselines: readonly PortionBaseline[],
): PortionPreviewLine[] {
  return drafts.map((draft, index) => {
    const baseline = draft.id ? baselines.find((item) => item.id === draft.id) ?? null : null;
    const isNew = !baseline;
    const beforeCents = baseline?.price_cents ?? 0;
    const trimmedPrice = draft.price.trim();
    const afterCents = trimmedPrice === "" ? null : parsePortionPriceCents(draft.price);
    const nameChanged = draft.name.trim() !== (baseline?.name ?? "");
    const activeChanged = (draft.active !== false) !== (baseline?.is_active ?? true);

    let kind: PortionChangeKind = "unchanged";
    if (afterCents == null) kind = "invalid";
    else if (isNew) kind = "increase";
    else if (afterCents > beforeCents) kind = "increase";
    else if (afterCents < beforeCents) kind = "decrease";

    const dirty =
      isNew ||
      nameChanged ||
      activeChanged ||
      (afterCents != null && afterCents !== beforeCents) ||
      (afterCents == null && trimmedPrice !== "");

    return {
      id: draft.id ?? `new-${index}`,
      name: draft.name.trim() || `Portion ${index + 1}`,
      beforeCents,
      afterCents,
      kind,
      nameChanged,
      activeChanged,
      dirty,
    };
  });
}

export function portionChangeStats(lines: readonly PortionPreviewLine[]): PortionChangeStats {
  let increases = 0;
  let decreases = 0;
  let unchanged = 0;
  let invalid = 0;
  let affected = 0;
  for (const line of lines) {
    if (line.kind === "invalid") {
      invalid += 1;
      continue;
    }
    if (line.kind === "increase") increases += 1;
    else if (line.kind === "decrease") decreases += 1;
    else unchanged += 1;
    if (line.dirty) affected += 1;
  }
  return {
    total: lines.length,
    affected,
    increases,
    decreases,
    unchanged,
    invalid,
  };
}

export function hasDirtyPortionChanges(
  drafts: readonly PriceDraft[],
  baselines: readonly PortionBaseline[],
): boolean {
  const draftIds = new Set(drafts.flatMap((draft) => (draft.id ? [draft.id] : [])));
  if (baselines.some((baseline) => !draftIds.has(baseline.id))) return true;
  if (drafts.some((draft) => !draft.id && (draft.name.trim() !== "" || draft.price.trim() !== ""))) return true;
  const existingDrafts = drafts.filter((draft) => draft.id);
  if (existingDrafts.some((draft, index) => draft.id !== baselines[index]?.id)) return true;
  return portionPreviewLines(drafts, baselines).some((line) => line.dirty);
}

export function fieldErrorsByKey(issues: readonly PortionFieldError[]): Record<string, string> {
  const map: Record<string, string> = {};
  for (const issue of issues) {
    if (!(issue.key in map)) map[issue.key] = issue.message;
  }
  return map;
}

export function validatePortionDrafts(drafts: readonly PriceDraft[]): {
  issues: PortionFieldError[];
  byKey: Record<string, string>;
  listError: string | null;
} {
  const issues = portionIssues(drafts, parsePortionSaveCents);
  const byKey = fieldErrorsByKey(issues);
  return {
    issues,
    byKey,
    listError: byKey.list ?? null,
  };
}

/** Detect whether server options moved away from the baselines we started editing. */
export function stalePortionBaselines(
  baselines: readonly PortionBaseline[],
  server: readonly MenuPriceOption[],
): boolean {
  if (baselines.length !== server.length) return true;
  const byId = new Map(server.map((option) => [option.id, option]));
  for (const baseline of baselines) {
    const current = byId.get(baseline.id);
    if (!current) return true;
    if (current.price_cents !== baseline.price_cents) return true;
    if (current.name !== baseline.name) return true;
    if (current.is_active !== baseline.is_active) return true;
  }
  return false;
}
