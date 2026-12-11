import { unitSymbolTone } from "./unitMetrics";

/** Short symbol tile for a sell-pack unit (e.g. Pcs, Box). */
export function UnitSymbol({
  shortName,
  code,
  size = "md",
}: {
  shortName: string;
  code: string;
  size?: "sm" | "md";
}) {
  const dim = size === "sm" ? "h-[2rem] w-[2rem] text-[0.65rem]" : "h-[2.5rem] w-[2.5rem] text-xs";
  const label = (shortName || code).slice(0, 4);
  return (
    <span
      className={`inline-flex ${dim} shrink-0 items-center justify-center rounded-xl font-semibold ${unitSymbolTone(code)}`}
      aria-hidden="true"
      title={shortName || code}
    >
      {label}
    </span>
  );
}
