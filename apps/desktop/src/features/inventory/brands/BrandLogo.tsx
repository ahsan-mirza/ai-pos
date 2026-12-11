import { brandInitials } from "./brandMetrics";

/** Brand mark. No tenant brand logo upload API — initials placeholder when no image exists. */
export function BrandLogo({
  name,
  size = "md",
}: {
  name: string;
  size?: "sm" | "md";
}) {
  const dim = size === "sm" ? "h-[2rem] w-[2rem] text-[0.65rem]" : "h-[2.5rem] w-[2.5rem] text-xs";
  return (
    <span
      className={`inline-flex ${dim} shrink-0 items-center justify-center rounded-xl bg-emerald-50 font-semibold text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-200`}
      aria-hidden="true"
      title={name}
    >
      {brandInitials(name)}
    </span>
  );
}
