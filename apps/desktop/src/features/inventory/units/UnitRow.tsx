import type { UnitRow as UnitRecord } from "../api";
import { UnitSymbol } from "./UnitSymbol";
import { unitConversionLabel } from "./unitMetrics";

export function UnitRowIdentity({ unit }: { unit: UnitRecord }) {
  return (
    <span className="flex min-w-0 items-center gap-[0.75rem]">
      <UnitSymbol shortName={unit.short_name} code={unit.code} />
      <span className="min-w-0 truncate font-medium text-zinc-900 dark:text-zinc-50">{unit.name}</span>
    </span>
  );
}

export function UnitCodeCell({ code }: { code: string }) {
  return <span className="font-mono text-xs text-zinc-600 dark:text-zinc-300">{code}</span>;
}

export function UnitConversionCell({ unit }: { unit: UnitRecord }) {
  return <span className="tabular-nums text-sm text-zinc-700 dark:text-zinc-200">{unitConversionLabel(unit)}</span>;
}

export function UnitProductCount({ count }: { count: number }) {
  return <span className="tabular-nums font-medium text-zinc-800 dark:text-zinc-100">{count}</span>;
}
