import { CategoryImage } from "./CategoryImage";

/**
 * Category image preview for the form.
 * POS/Business Pro tenant category image upload is not available on `/api/v1/categories` —
 * this control displays an existing `image_key` only and does not invent an upload path.
 */
export function CategoryImageUploader({
  imageKey,
  name,
}: {
  imageKey?: string | null;
  name: string;
}) {
  return (
    <div className="flex items-center gap-3 rounded-xl border border-dashed border-zinc-300 bg-zinc-50 px-3 py-3 dark:border-zinc-700 dark:bg-zinc-900/60">
      <CategoryImage imageKey={imageKey} name={name || "Category"} />
      <div className="min-w-0 text-sm">
        <p className="font-medium text-zinc-800 dark:text-zinc-100">Category image</p>
        <p className="text-xs text-zinc-500">
          {imageKey ? "Showing the image already on this category." : "Image upload is managed in Business Pro when available."}
        </p>
      </div>
    </div>
  );
}
