import { CloudUpload, ImagePlus } from "lucide-react";
import { useRef, useState } from "react";
import type { PreparedBill } from "../compressBill";

function kilobytes(bytes: number): string {
  return `${Math.max(1, Math.ceil(bytes / 1024))} KB`;
}

export function ExpenseAttachmentUploader({
  bill,
  error,
  onPick,
  onClear,
}: {
  bill: PreparedBill | null;
  error?: string;
  onPick: (file: File) => void;
  onClear: () => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);
  const take = (file: File | undefined) => {
    if (file) onPick(file);
    if (input.current) input.current.value = "";
  };

  return (
    <div>
      <p className="mb-1 text-xs font-semibold text-zinc-600 dark:text-zinc-300">Attach bill / tax invoice</p>
      <input
        ref={input}
        className="sr-only"
        type="file"
        accept="image/jpeg,image/png,image/webp"
        onChange={(event) => take(event.target.files?.[0])}
      />
      {bill ? (
        <div
          className={`flex gap-3 rounded-2xl border bg-white p-3 dark:bg-zinc-900 ${
            error ? "border-red-400" : "border-zinc-200 dark:border-zinc-700"
          }`}
        >
          <img src={bill.previewUrl} alt="" className="h-24 w-20 shrink-0 rounded-xl bg-zinc-100 object-cover" />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold">{bill.fileName}</p>
            <p className="mt-1 text-xs text-zinc-500">
              {kilobytes(bill.originalBytes)} → {kilobytes(bill.compressedBytes)} · {bill.contentType}
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              <button
                type="button"
                className="box-border inline-flex h-11 items-center rounded-full bg-zinc-900 px-3 text-xs font-semibold text-white"
                onClick={() => input.current?.click()}
              >
                Replace
              </button>
              <button
                type="button"
                id="expense-bill"
                className="box-border inline-flex h-11 items-center rounded-full px-3 text-xs font-semibold text-zinc-600 ring-1 ring-zinc-300 dark:text-zinc-300 dark:ring-zinc-600"
                onClick={onClear}
              >
                Remove
              </button>
            </div>
          </div>
        </div>
      ) : (
        <button
          id="expense-bill"
          type="button"
          onClick={() => input.current?.click()}
          onDragOver={(event) => {
            event.preventDefault();
            setOver(true);
          }}
          onDragLeave={() => setOver(false)}
          onDrop={(event) => {
            event.preventDefault();
            setOver(false);
            take(event.dataTransfer.files[0]);
          }}
          className={`flex w-full flex-col items-center gap-2 rounded-2xl border border-dashed px-4 py-6 text-center transition-colors ${
            over ? "border-primary bg-primary/10" : "border-zinc-300 bg-white dark:border-zinc-700 dark:bg-zinc-900"
          } ${error ? "border-red-400" : ""}`}
        >
          <span className="flex h-11 w-11 items-center justify-center rounded-full bg-primary/10 text-primary">
            {over ? <CloudUpload size={20} aria-hidden="true" /> : <ImagePlus size={20} aria-hidden="true" />}
          </span>
          <span className="text-sm font-semibold text-zinc-800 dark:text-zinc-100">
            Drop the bill here, or <span className="text-primary">browse</span>
          </span>
          <span className="text-xs text-zinc-500">JPG, PNG or WebP (Max 10 MB)</span>
        </button>
      )}
      {error ? (
        <p role="alert" className="mt-1 text-xs font-medium text-red-700 dark:text-red-300">
          {error}
        </p>
      ) : null}
    </div>
  );
}
