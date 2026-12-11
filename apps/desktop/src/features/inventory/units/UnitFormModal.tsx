import { useState, type FormEvent } from "react";
import type { UnitRow } from "../api";
import { Banner } from "../ui";
import {
  UnitAdditionalDetails,
  UnitDetailsForm,
  UnitMeasurementSection,
  UnitModalFooter,
  UnitModalShell,
} from "./unitModal";
import { normalizeUnitCode, validateUnitCode, validateUnitFactor } from "./unitMetrics";

export function UnitFormModal({
  unit,
  online,
  onClose,
  onSave,
}: {
  unit: UnitRow | null;
  online: boolean;
  onClose: () => void;
  onSave: (body: Record<string, unknown>) => Promise<void>;
}) {
  const creating = unit === null;
  const [code, setCode] = useState(unit?.code ?? "");
  const [name, setName] = useState(unit?.name ?? "");
  const [shortName, setShortName] = useState(unit?.short_name ?? "");
  const [factor, setFactor] = useState(unit ? String(unit.factor) : "24");
  const [active, setActive] = useState(unit?.is_active !== false);
  const [error, setError] = useState<string | null>(null);
  const [codeError, setCodeError] = useState<string | null>(null);
  const [nameError, setNameError] = useState<string | null>(null);
  const [factorError, setFactorError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const title = creating ? "New Unit" : "Edit Unit";
  const descriptionCopy = creating
    ? "Create a measurement unit for items and stock"
    : "Update pack name, symbol and active status";

  async function save(event: FormEvent) {
    event.preventDefault();
    if (!online || busy) return;

    setCodeError(null);
    setNameError(null);
    setFactorError(null);
    setError(null);

    if (name.trim().length < 2) {
      setNameError("Name must be at least 2 characters.");
      return;
    }

    if (creating) {
      const codeProblem = validateUnitCode(code);
      if (codeProblem) {
        setCodeError(codeProblem);
        return;
      }
      const problem = validateUnitFactor(factor);
      if (problem) {
        setFactorError(problem);
        return;
      }
    }

    setBusy(true);
    try {
      if (creating) {
        await onSave({
          code: normalizeUnitCode(code),
          name: name.trim(),
          short_name: shortName.trim() || name.trim().slice(0, 8),
          factor: Number(factor),
        });
      } else {
        await onSave({
          name: name.trim(),
          short_name: shortName.trim() || name.trim().slice(0, 8),
          is_active: active,
        });
      }
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not save this unit.");
      setBusy(false);
      return;
    }
    setBusy(false);
  }

  return (
    <UnitModalShell
      title={title}
      description={descriptionCopy}
      onClose={onClose}
      footer={
        <UnitModalFooter busy={busy} canSave={online} saveLabel="Save Unit" onCancel={onClose} />
      }
    >
      <form id="unit-form" className="space-y-4" onSubmit={(event) => void save(event)} data-unit-modal="form">
        {!online ? <Banner tone="info">Unit changes need a live connection.</Banner> : null}
        {error ? <Banner tone="error">{error}</Banner> : null}

        <UnitDetailsForm
          creating={creating}
          code={creating ? code : (unit?.code ?? "")}
          name={name}
          shortName={shortName}
          active={active}
          codeError={codeError ?? undefined}
          nameError={nameError ?? undefined}
          onCodeChange={(value) => {
            setCode(value);
            setCodeError(null);
          }}
          onNameChange={(value) => {
            setName(value);
            setNameError(null);
          }}
          onShortNameChange={setShortName}
          onActiveChange={setActive}
        />

        <UnitMeasurementSection
          factor={factor}
          locked={!creating}
          factorError={factorError ?? undefined}
          symbol={shortName}
          name={name}
          onFactorChange={(value) => {
            setFactor(value);
            setFactorError(null);
          }}
        />

        <UnitAdditionalDetails products={unit?.products ?? 0} />
      </form>
    </UnitModalShell>
  );
}
