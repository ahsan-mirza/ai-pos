import { SavedPhotoGallery } from "../photoGallery";
import { ProductPhotos, type PendingPhoto } from "../productPhotos";

/** Image selection for new items; saved gallery for edits. Same validators as the product form. */
export function MenuItemPhotoUploader({
  productId,
  photos,
  mainKey,
  onChange,
}: {
  productId?: string | null;
  photos: PendingPhoto[];
  mainKey: string | null;
  onChange: (photos: PendingPhoto[], mainKey: string | null) => void;
}) {
  if (productId) return <SavedPhotoGallery productId={productId} />;
  return <ProductPhotos photos={photos} mainKey={mainKey} onChange={onChange} />;
}
