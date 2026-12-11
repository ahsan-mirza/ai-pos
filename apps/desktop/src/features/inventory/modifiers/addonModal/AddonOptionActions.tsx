import { ArrowDown, ArrowUp, Pencil, Trash2 } from "lucide-react";

export function AddonOptionActions({
  index,
  total,
  canRemove,
  onMoveUp,
  onMoveDown,
  onFocusName,
  onRemove,
}: {
  index: number;
  total: number;
  canRemove: boolean;
  onMoveUp: () => void;
  onMoveDown: () => void;
  onFocusName: () => void;
  onRemove: () => void;
}) {
  return (
    <div className="flex shrink-0 items-center gap-0.5" data-addon-modal="option-actions">
      <button
        type="button"
        className="inline-flex h-11 w-11 items-center justify-center rounded-xl text-zinc-500 hover:bg-zinc-100 disabled:opacity-40 dark:hover:bg-zinc-800"
        aria-label={`Move option ${index + 1} up`}
        disabled={index === 0}
        onClick={onMoveUp}
      >
        <ArrowUp className="h-4 w-4" aria-hidden="true" />
      </button>
      <button
        type="button"
        className="inline-flex h-11 w-11 items-center justify-center rounded-xl text-zinc-500 hover:bg-zinc-100 disabled:opacity-40 dark:hover:bg-zinc-800"
        aria-label={`Move option ${index + 1} down`}
        disabled={index >= total - 1}
        onClick={onMoveDown}
      >
        <ArrowDown className="h-4 w-4" aria-hidden="true" />
      </button>
      <button
        type="button"
        className="inline-flex h-11 w-11 items-center justify-center rounded-xl text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800"
        aria-label={`Edit option ${index + 1} name`}
        onClick={onFocusName}
      >
        <Pencil className="h-4 w-4" aria-hidden="true" />
      </button>
      <button
        type="button"
        className="inline-flex h-11 w-11 items-center justify-center rounded-xl text-primary hover:bg-primary/10 disabled:opacity-40"
        aria-label={`Remove option ${index + 1}`}
        disabled={!canRemove}
        onClick={onRemove}
      >
        <Trash2 className="h-4 w-4" aria-hidden="true" />
      </button>
    </div>
  );
}
