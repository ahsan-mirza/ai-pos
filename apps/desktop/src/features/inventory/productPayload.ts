/**
 * Register product drawer payloads. Schema and validation live in `@ai-pos/shared-types`
 * so Business Pro and POS stay aligned.
 */
export {
  POS_PRODUCT_FIELDS,
  centsFromPrice,
  emptyProductForm,
  isMenuSkuHidden,
  pharmacyBody,
  productCreateBody,
  productFormSections,
  productUpdateBody,
  resolvedSku,
  specsGenerateLabel,
  validateProductForm,
  type ProductBodyOptions,
  type ProductFormState,
} from "@ai-pos/shared-types";
