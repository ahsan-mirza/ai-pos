/** Named product create/edit modal pieces. Shell chrome is shared via `@ai-pos/ui`. */
export {
  ProductFormSection,
  ProductLiveSummary,
  ProductModalFooter,
  ProductModalHeader,
  ProductModalShell,
  ProductSectionNavigation,
  ProductValidationSummary,
  buildProductSectionNav,
  sectionIdForField,
} from "@ai-pos/ui";

export { MenuItemPhotoUploader as ProductPhotoUploader } from "../menuItems/MenuItemPhotoUploader";
export { PortionPricingEditor } from "../menuItems/PortionPricingEditor";
export { RecipeConfigurationPanel as RecipeConfigurationSection } from "../menuItems/RecipeConfigurationPanel";
export { ProductDrawer as ProductDetailsSectionHost } from "../productForm";
