import { UnitCodeField } from "./UnitCodeField";
import { UnitNameField } from "./UnitNameField";
import { UnitStatusSwitch } from "./UnitStatusSwitch";
import { UnitSymbolField } from "./UnitSymbolField";

export function UnitDetailsForm({
  creating,
  code,
  name,
  shortName,
  active,
  codeError,
  nameError,
  onCodeChange,
  onNameChange,
  onShortNameChange,
  onActiveChange,
}: {
  creating: boolean;
  code: string;
  name: string;
  shortName: string;
  active: boolean;
  codeError?: string;
  nameError?: string;
  onCodeChange: (value: string) => void;
  onNameChange: (value: string) => void;
  onShortNameChange: (value: string) => void;
  onActiveChange: (value: boolean) => void;
}) {
  return (
    <section
      className="space-y-4 rounded-2xl border border-zinc-200 bg-zinc-50/80 p-4 dark:border-zinc-700 dark:bg-zinc-900/50"
      data-unit-modal="details"
    >
      <h3 className="text-sm font-semibold text-zinc-800 dark:text-zinc-100">Unit Details</h3>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <UnitCodeField
          value={code}
          locked={!creating}
          error={codeError}
          autoFocus={creating}
          onChange={onCodeChange}
        />
        <UnitNameField value={name} error={nameError} autoFocus={!creating} onChange={onNameChange} />
        <UnitSymbolField value={shortName} onChange={onShortNameChange} />
        <UnitStatusSwitch
          checked={active}
          disabled={creating}
          onChange={onActiveChange}
          label={creating ? "New units start active" : "Active"}
        />
      </div>
      {creating ? (
        <p className="text-xs text-zinc-500">New packs are active. Deactivate later from edit if products no longer use them.</p>
      ) : null}
    </section>
  );
}
