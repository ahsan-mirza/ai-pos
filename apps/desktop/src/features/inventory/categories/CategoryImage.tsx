import { Layers } from "lucide-react";
import { ProductPhoto } from "../../checkout/ProductPhoto";

/** Category thumb. Tenant category image upload is not exposed on the POS API; shows image_key when present. */
export function CategoryImage({
  imageKey,
  name,
  size = "md",
}: {
  imageKey?: string | null;
  name: string;
  size?: "sm" | "md";
}) {
  const dim = size === "sm" ? "h-[2rem] w-[2rem]" : "h-[2.5rem] w-[2.5rem]";
  return (
    <span
      className={`relative flex ${dim} shrink-0 items-center justify-center overflow-hidden rounded-full bg-zinc-100 text-zinc-400 dark:bg-zinc-800 dark:text-zinc-500`}
      aria-hidden={imageKey ? undefined : true}
      title={name}
    >
      <Layers className="h-[1rem] w-[1rem]" aria-hidden="true" />
      {imageKey ? <ProductPhoto src={imageKey} className="absolute inset-0 h-full w-full object-cover" /> : null}
    </span>
  );
}
