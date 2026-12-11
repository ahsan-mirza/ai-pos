import type { LucideIcon } from "lucide-react";

export type ProductSectionStatus = "idle" | "current" | "complete" | "error";

export interface ProductSectionNavItem {
  id: string;
  label: string;
  status: ProductSectionStatus;
  icon?: LucideIcon;
}

export interface ProductLiveSummaryModel {
  title: string;
  category?: string | null;
  priceLabel?: string | null;
  portionCount?: number | null;
  recipeLabel?: string | null;
  /** How many modifier groups are linked; null hides the row. */
  modifiersLabel?: string | null;
  statusLabel?: string | null;
  statusTone?: "success" | "neutral" | "warning";
  branchLabel?: string | null;
  imageUrl?: string | null;
  imageAlt?: string;
}
