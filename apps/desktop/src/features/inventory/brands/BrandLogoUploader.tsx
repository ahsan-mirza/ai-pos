import { BrandLogo } from "./BrandLogo";

/**
 * Brand logo preview for the form.
 * POS/Business Pro have no `/api/v1/brands/{id}/image` upload — initials only; do not invent logos.
 */
export function BrandLogoUploader({ name }: { name: string }) {
  return (
    <div className="flex items-center gap-3 rounded-xl border border-dashed border-zinc-300 bg-zinc-50 px-3 py-3 dark:border-zinc-700 dark:bg-zinc-900/60">
      <BrandLogo name={name || "Brand"} />
      <div className="min-w-0 text-sm">
        <p className="font-medium text-zinc-800 dark:text-zinc-100">Brand logo</p>
        <p className="text-xs text-zinc-500">Initials are shown until a brand image API is available.</p>
      </div>
    </div>
  );
}
