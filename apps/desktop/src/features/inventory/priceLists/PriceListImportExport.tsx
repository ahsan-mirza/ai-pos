import { useState } from "react";
import { inventoryApi, inventoryError } from "../api";
import { Banner, Field, FormModal, PrimaryButton, QuietButton, control } from "../ui";

const TEMPLATE = "sku,price,discount_percent,min_qty\nABC-001,12.50,,1\nABC-002,,10,1\n";

export function PriceListImportExport({
  listId,
  listName,
  mode,
  online,
  onClose,
  onDone,
}: {
  listId: string;
  listName: string;
  mode: "import" | "export";
  online: boolean;
  onClose: () => void;
  onDone: (message: string) => void;
}) {
  const [csv, setCsv] = useState(TEMPLATE);
  const [replace, setReplace] = useState(true);
  const [skipped, setSkipped] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function runExport() {
    if (!online || busy) return;
    setBusy(true);
    setError(null);
    try {
      await inventoryApi.exportPriceListCsv(listId, listName);
      onDone("CSV downloaded.");
    } catch (caught) {
      setError(inventoryError(caught, "Could not export the CSV."));
    } finally {
      setBusy(false);
    }
  }

  async function runImport() {
    if (!online || busy) return;
    if (!csv.trim()) {
      setError("Paste CSV content or load a file.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const result = await inventoryApi.importPriceListCsv(listId, csv, replace);
      if (result.skipped.length) {
        setSkipped(result.skipped);
        setError(null);
      } else {
        onDone(`${result.imported} price${result.imported === 1 ? "" : "s"} imported.`);
      }
    } catch (caught) {
      setError(inventoryError(caught, "Could not import the CSV."));
    } finally {
      setBusy(false);
    }
  }

  if (mode === "export") {
    return (
      <FormModal
        title={`Export ${listName}`}
        subtitle="Downloads a CSV Excel can open. Columns: sku, price or discount_percent, optional min_qty."
        onClose={onClose}
        footer={
          <div className="flex justify-end gap-2">
            <QuietButton onClick={onClose}>Cancel</QuietButton>
            <PrimaryButton disabled={!online || busy} onClick={() => void runExport()}>
              {busy ? "Exporting…" : "Download CSV"}
            </PrimaryButton>
          </div>
        }
      >
        {error ? <Banner tone="error">{error}</Banner> : null}
      </FormModal>
    );
  }

  return (
    <FormModal
      title={`Import into ${listName}`}
      subtitle="Columns: sku, then price (e.g. 12.50) or discount_percent, and optionally min_qty."
      onClose={onClose}
      footer={
        <div className="flex justify-end gap-2">
          <QuietButton onClick={onClose}>Cancel</QuietButton>
          {skipped.length > 0 ? (
            <PrimaryButton
              onClick={() =>
                onDone(`Imported with ${skipped.length} skipped row${skipped.length === 1 ? "" : "s"}.`)
              }
            >
              Done
            </PrimaryButton>
          ) : (
            <PrimaryButton disabled={!online || busy} onClick={() => void runImport()}>
              {busy ? "Importing…" : "Import CSV"}
            </PrimaryButton>
          )}
        </div>
      }
    >
      <div className="space-y-4">
        <Field label="CSV">
          <textarea
            className={`${control} min-h-[12rem] font-mono text-xs`}
            value={csv}
            onChange={(event) => setCsv(event.target.value)}
          />
        </Field>
        <label className="inline-flex min-h-11 cursor-pointer items-center gap-2 text-sm">
          <input
            type="file"
            accept=".csv,text/csv,.xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
            className="sr-only"
            onChange={(event) => {
              const file = event.target.files?.[0];
              event.target.value = "";
              if (!file) return;
              void file.text().then(setCsv);
            }}
          />
          <span className="rounded-xl border border-zinc-300 px-3 py-2 dark:border-zinc-700">Load file…</span>
        </label>
        <label className="flex min-h-11 items-center gap-3 text-sm">
          <input type="checkbox" className="h-5 w-5" checked={replace} onChange={(event) => setReplace(event.target.checked)} />
          Replace existing lines for matching SKUs
        </label>
        {skipped.length > 0 ? (
          <Banner tone="info">
            Skipped {skipped.length}: {skipped.slice(0, 8).join("; ")}
            {skipped.length > 8 ? "…" : ""}
          </Banner>
        ) : null}
        {error ? <Banner tone="error">{error}</Banner> : null}
      </div>
    </FormModal>
  );
}
