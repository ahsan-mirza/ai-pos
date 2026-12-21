import { Info } from "lucide-react";

export function ProductInfoFooter({ message = "This view does not change the order." }: { message?: string }) {
  return (
    <p className="flex items-start gap-2 text-[0.6875rem] leading-4 text-zinc-500 dark:text-zinc-400" data-product-info="footer">
      <Info size={14} aria-hidden="true" className="mt-0.5 shrink-0" />
      {message}
    </p>
  );
}
