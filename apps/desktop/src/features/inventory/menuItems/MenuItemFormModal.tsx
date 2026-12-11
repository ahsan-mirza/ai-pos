import { ProductDrawer } from "../productForm";
import type { WorkspaceAccess } from "../panels";
import type { ProductRow } from "../api";

/** Shared create/edit form — Business Pro field definitions via ProductDrawer / shared-types. */
export function MenuItemFormModal({
  access,
  product,
  onClose,
  onSaved,
}: {
  access: WorkspaceAccess;
  product: ProductRow | null;
  onClose: () => void;
  onSaved: (text: string) => void;
}) {
  return <ProductDrawer access={access} product={product} onClose={onClose} onSaved={onSaved} />;
}
