import { useState, type FormEvent } from "react";
import type { BrandRow } from "../api";
import { catalogNameError, useAutoCode } from "../catalogRecord";
import { Banner, Drawer, Field, PrimaryButton, QuietButton, control } from "../ui";
import { BrandLogoUploader } from "./BrandLogoUploader";

export function BrandFormModal({
  brand,
  online,
  onClose,
  onSave,
}: {
  brand: BrandRow | null;
  online: boolean;
  onClose: () => void;
  onSave: (body: { name: string; code: string | null; description: string }) => Promise<void>;
}) {
  const [name, setName] = useState(brand?.name ?? "");
  const { code, setCode } = useAutoCode(name, brand?.code ?? "");
  const [description, setDescription] = useState(brand?.description ?? "");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const title = brand ? `Edit ${brand.name}` : "New brand";

  async function save(event: FormEvent) {
    event.preventDefault();
    if (!online || busy) return;
    const problem = catalogNameError(name);
    if (problem) {
      setError(problem);
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await onSave({
        name: name.trim(),
        code: code.replace(/-$/, "") || null,
        description: description.trim(),
      });
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not save this brand.");
      setBusy(false);
      return;
    }
    setBusy(false);
  }

  return (
    <Drawer
      title={title}
      onClose={onClose}
      footer={
        <div className="flex flex-wrap justify-end gap-2">
          <QuietButton onClick={onClose} disabled={busy}>
            Cancel
          </QuietButton>
          <PrimaryButton type="submit" form="brand-form" disabled={busy || !online}>
            {busy ? "Saving…" : "Save"}
          </PrimaryButton>
        </div>
      }
    >
      <form id="brand-form" className="space-y-4" onSubmit={(event) => void save(event)}>
        <p className="text-sm text-zinc-500">One brand for the whole catalogue. Add models from Categories › sub-category where supported.</p>
        {!online ? <Banner tone="info">Brand changes need a live connection.</Banner> : null}
        {error ? <Banner tone="error">{error}</Banner> : null}
        <BrandLogoUploader name={name || "Brand"} />
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Field label="Name" required error={error && name.trim().length < 2 ? error : undefined}>
            <input
              className={control}
              value={name}
              autoFocus
              placeholder="e.g. Acme"
              onChange={(event) => setName(event.target.value)}
            />
          </Field>
          <Field label="Code" hint="Optional. Generated from the name if empty.">
            <input
              className={`${control} font-mono`}
              value={code}
              maxLength={32}
              spellCheck={false}
              autoComplete="off"
              onChange={(event) => setCode(event.target.value)}
            />
          </Field>
        </div>
        <Field label="Description">
          <input className={control} value={description} onChange={(event) => setDescription(event.target.value)} />
        </Field>
      </form>
    </Drawer>
  );
}
