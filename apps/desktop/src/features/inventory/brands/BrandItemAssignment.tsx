import type { BrandRow } from "../api";
import { Banner, Drawer, PrimaryButton, QuietButton } from "../ui";
import { brandDependencyCount } from "./brandMetrics";

/**
 * Explains why a brand cannot be deleted when products/models still reference it.
 * There is no brand move-and-delete API — reassignment must happen by updating models/products first.
 */
export function BrandItemAssignment({
  brand,
  showModels,
  online,
  onClose,
}: {
  brand: BrandRow;
  showModels: boolean;
  online: boolean;
  onClose: () => void;
}) {
  const products = brand.product_count ?? 0;
  const models = brand.model_count ?? 0;
  const total = brandDependencyCount(brand);

  return (
    <Drawer
      title={`Cannot delete ${brand.name}`}
      onClose={onClose}
      footer={
        <div className="flex flex-wrap justify-end gap-2">
          <QuietButton onClick={onClose}>Close</QuietButton>
          <PrimaryButton onClick={onClose} disabled={!online}>
            Understood
          </PrimaryButton>
        </div>
      }
    >
      <div className="space-y-4">
        <Banner tone="info">
          Brands cannot cascade-delete products, models, or history. Clear these assignments first, then delete the brand.
        </Banner>
        <p className="text-sm text-zinc-600 dark:text-zinc-300">
          {total === 1 ? "1 record still uses this brand." : `${total} records still use this brand.`}
        </p>
        <ul className="space-y-2 rounded-xl border border-zinc-200 px-3 py-3 text-sm dark:border-zinc-700">
          <li className="flex justify-between gap-3">
            <span className="text-zinc-600 dark:text-zinc-300">Products</span>
            <span className="font-semibold tabular-nums">{products}</span>
          </li>
          {showModels || models > 0 ? (
            <li className="flex justify-between gap-3">
              <span className="text-zinc-600 dark:text-zinc-300">Models</span>
              <span className="font-semibold tabular-nums">{models}</span>
            </li>
          ) : null}
        </ul>
        <p className="text-xs text-zinc-500">
          {showModels
            ? "Remove or reassign models under Models, then clear products that still name this brand."
            : "Reassign or remove products that still name this brand, then try again."}
        </p>
      </div>
    </Drawer>
  );
}
