import { useState, type FormEvent } from "react";
import { catalogNameError, useAutoCode } from "../catalogRecord";
import type { CategoryRow, SubCategoryRow } from "../api";
import { Banner, Drawer, Field, PrimaryButton, QuietButton, control } from "../ui";
import { CategoryImageUploader } from "./CategoryImageUploader";

export type CategoryFormTarget =
  | { kind: "category"; category: CategoryRow | null }
  | { kind: "sub"; category: CategoryRow; sub: SubCategoryRow | null };

export function CategoryFormModal({
  target,
  online,
  onClose,
  onSave,
}: {
  target: CategoryFormTarget;
  online: boolean;
  onClose: () => void;
  onSave: (body: {
    name: string;
    code: string | null;
    description: string;
    is_active: boolean;
  }) => Promise<void>;
}) {
  const current =
    target.kind === "category" ? target.category : target.sub;
  const [name, setName] = useState(current?.name ?? "");
  const { code, setCode } = useAutoCode(name, current?.code ?? "");
  const [description, setDescription] = useState(
    target.kind === "category" ? (target.category?.description ?? "") : (target.sub?.description ?? ""),
  );
  const [active, setActive] = useState(current?.is_active !== false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const isSub = target.kind === "sub";
  const title = `${current ? "Edit" : "New"} ${isSub ? "sub-category" : "category"}`;
  const subtitle = isSub
    ? `Under ${target.category.name}`
    : "Top-level catalog group for this business.";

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
        is_active: active,
      });
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not save this category.");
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
          <PrimaryButton type="submit" form="category-form" disabled={busy || !online}>
            {busy ? "Saving…" : "Save"}
          </PrimaryButton>
        </div>
      }
    >
      <form id="category-form" className="space-y-4" onSubmit={(event) => void save(event)}>
        <p className="text-sm text-zinc-500">{subtitle}</p>
        {!online ? <Banner tone="info">Category changes need a live connection.</Banner> : null}
        {error ? <Banner tone="error">{error}</Banner> : null}
        {!isSub ? (
          <CategoryImageUploader imageKey={target.category?.image_key} name={name || "Category"} />
        ) : null}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Field label="Name" required error={error && name.trim().length < 2 ? error : undefined}>
            <input
              className={control}
              value={name}
              autoFocus
              placeholder={isSub ? "e.g. Laptops" : "e.g. Burgers"}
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
        <label className="flex min-h-11 items-center gap-3 text-sm">
          <input
            type="checkbox"
            className="h-5 w-5 rounded border-zinc-300 text-primary focus:ring-primary/40"
            checked={active}
            onChange={(event) => setActive(event.target.checked)}
          />
          <span>
            <span className="font-medium text-zinc-800 dark:text-zinc-100">Active</span>
            <span className="mt-0.5 block text-xs text-zinc-500">Inactive groups stay out of the product picker.</span>
          </span>
        </label>
      </form>
    </Drawer>
  );
}
