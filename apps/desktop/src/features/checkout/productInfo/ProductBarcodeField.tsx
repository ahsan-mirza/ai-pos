import { Barcode, Check, Copy } from "lucide-react";
import { useState } from "react";
import { ProductInfoField } from "./ProductInfoField";
import { MISSING } from "./productInfoLabels";

export function ProductBarcodeField({ barcode }: { barcode: string }) {
  const [copied, setCopied] = useState(false);
  const value = barcode.trim();
  const available = value !== "";

  const copy = async () => {
    if (!available) return;
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      setCopied(false);
    }
  };

  return (
    <ProductInfoField
      icon={Barcode}
      label="Barcode"
      value={available ? value : MISSING.available}
      action={
        available ? (
          <button
            type="button"
            aria-label={copied ? "Barcode copied" : "Copy barcode"}
            title={copied ? "Copied" : "Copy barcode"}
            onClick={() => void copy()}
            className="box-border inline-flex h-11 w-11 items-center justify-center rounded-xl text-zinc-500 transition-colors hover:bg-zinc-100 hover:text-zinc-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/60 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
          >
            {copied ? <Check className="h-4 w-4 text-emerald-600" aria-hidden="true" /> : <Copy className="h-4 w-4" aria-hidden="true" />}
          </button>
        ) : null
      }
    />
  );
}
