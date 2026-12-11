import { businessIdentityError, type BusinessSettings } from "@ai-pos/shared-types";
import { CountryField, countryOption } from "@ai-pos/ui";
import { useEffect, useId, useRef, useState } from "react";
import { syncBusinessCurrency } from "../checkout/currency";
import { RetailRequestError, retailCall } from "../../lib/retailClient";
import { settingsAuditSummary } from "./settingsAudit";
import {
  SettingsField,
  SettingsFormGrid,
  SettingsSaveBar,
  SettingsSection,
  SettingsStatus,
  SettingsTextInput,
} from "./settingsUi";

interface IdentityConflict {
  entitlement_revision?: number;
  legal_name?: string | null;
  updated_by_name?: string | null;
}

function text(value: string | null | undefined, empty = "Not set"): string {
  const trimmed = value?.trim() ?? "";
  return trimmed === "" ? empty : trimmed;
}

function sameIdentity(
  settings: BusinessSettings | null,
  legalName: string,
  legalNameAr: string,
  country: string,
  location: string,
): boolean {
  return (
    (settings?.legal_name ?? "") === legalName.trim() &&
    (settings?.legal_name_ar ?? "") === legalNameAr.trim() &&
    (settings?.country ?? "") === country.trim() &&
    (settings?.location ?? "") === location.trim()
  );
}

export function BusinessIdentityPanel({
  settings,
  storeCode,
  canManage,
  restrictedReason,
  offline,
  onSaved,
  onReload,
}: {
  settings: BusinessSettings | null;
  storeCode?: string;
  canManage: boolean;
  restrictedReason: string;
  offline: boolean;
  onSaved: (settings: BusinessSettings) => void;
  onReload: () => void;
}) {
  const legalId = useId();
  const arabicId = useId();
  const locationId = useId();
  const legalRef = useRef<HTMLInputElement>(null);
  const arabicRef = useRef<HTMLInputElement>(null);
  const locationRef = useRef<HTMLInputElement>(null);
  const countryWrapRef = useRef<HTMLDivElement>(null);
  const [legalName, setLegalName] = useState(settings?.legal_name ?? "");
  const [legalNameAr, setLegalNameAr] = useState(settings?.legal_name_ar ?? "");
  const [country, setCountry] = useState(settings?.country ?? "");
  const [location, setLocation] = useState(settings?.location ?? "");
  const [touched, setTouched] = useState(false);
  const [remote, setRemote] = useState(false);
  const touchedRef = useRef(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldError, setFieldError] = useState<{ field: "legalName" | "legalNameAr" | "country" | "location"; message: string } | null>(null);
  const [conflict, setConflict] = useState<IdentityConflict | null>(null);
  const [saved, setSaved] = useState(false);
  const serverKey = [
    settings?.entitlement_revision ?? 0,
    settings?.updated_at ?? "",
    settings?.legal_name ?? "",
    settings?.legal_name_ar ?? "",
    settings?.country ?? "",
    settings?.location ?? "",
  ].join("|");

  useEffect(() => {
    if (touchedRef.current) {
      setRemote(true);
      return;
    }
    setLegalName(settings?.legal_name ?? "");
    setLegalNameAr(settings?.legal_name_ar ?? "");
    setCountry(settings?.country ?? "");
    setLocation(settings?.location ?? "");
    setRemote(false);
    setSaved(false);
    setError(null);
    setFieldError(null);
  }, [serverKey, settings]);

  const revision = settings?.entitlement_revision ?? 0;
  const dirty = touched && !sameIdentity(settings, legalName, legalNameAr, country, location);
  const statusTone = !canManage
    ? "neutral"
    : offline
      ? "warn"
      : conflict || remote
        ? "warn"
        : busy
          ? "busy"
          : dirty
            ? "warn"
            : saved
              ? "ok"
              : settings
                ? "ok"
                : "neutral";
  const status = !canManage
    ? "Read only"
    : offline
      ? "Offline"
      : conflict
        ? "Conflict"
        : remote
          ? "Pending sync"
          : busy
            ? "Saving"
            : dirty
              ? "Unsaved"
              : saved
                ? "Saved"
                : settings
                  ? "Synced"
                  : "Waiting";

  const markDirty = () => {
    touchedRef.current = true;
    setTouched(true);
    setSaved(false);
    setError(null);
    setFieldError(null);
  };

  const discard = () => {
    touchedRef.current = false;
    setTouched(false);
    setRemote(false);
    setConflict(null);
    setError(null);
    setFieldError(null);
    setSaved(false);
    setLegalName(settings?.legal_name ?? "");
    setLegalNameAr(settings?.legal_name_ar ?? "");
    setCountry(settings?.country ?? "");
    setLocation(settings?.location ?? "");
  };

  const focusInvalid = (field: "legalName" | "legalNameAr" | "country" | "location") => {
    if (field === "legalName") legalRef.current?.focus();
    else if (field === "legalNameAr") arabicRef.current?.focus();
    else if (field === "location") locationRef.current?.focus();
    else countryWrapRef.current?.querySelector<HTMLElement>("button")?.focus();
  };

  const validate = (): string | null => {
    const validation = businessIdentityError({ legalName, legalNameAr, location });
    if (validation) {
      if (validation.toLowerCase().includes("arabic")) {
        setFieldError({ field: "legalNameAr", message: validation });
        focusInvalid("legalNameAr");
      } else if (validation.toLowerCase().includes("location")) {
        setFieldError({ field: "location", message: validation });
        focusInvalid("location");
      } else {
        setFieldError({ field: "legalName", message: validation });
        focusInvalid("legalName");
      }
      return validation;
    }
    const countryCode = country.trim();
    if (countryCode !== "" && !countryOption(countryCode)) {
      const message = "Choose a country from the list.";
      setFieldError({ field: "country", message });
      focusInvalid("country");
      return message;
    }
    setFieldError(null);
    return null;
  };

  const save = async () => {
    if (busy) return;
    setSaved(false);
    setConflict(null);
    if (!canManage) {
      setError(restrictedReason);
      return;
    }
    if (offline) {
      setError("This register is offline. The business identity was not changed.");
      return;
    }
    const validation = validate();
    if (validation) {
      setError(validation);
      return;
    }
    if (revision < 1) {
      setError("Business settings have not loaded, so this change was not sent.");
      return;
    }
    if (!dirty) return;
    setBusy(true);
    setError(null);
    try {
      const next = await retailCall<BusinessSettings>("PUT", "/api/v1/settings/identity", {
        legal_name: legalName.trim(),
        legal_name_ar: legalNameAr.trim() === "" ? null : legalNameAr.trim(),
        country: country.trim() === "" ? null : country.trim(),
        location: location.trim() === "" ? null : location.trim(),
        expected_revision: revision,
      });
      touchedRef.current = false;
      setTouched(false);
      setRemote(false);
      setSaved(true);
      onSaved(next);
      void syncBusinessCurrency().catch(() => undefined);
    } catch (caught) {
      if (caught instanceof RetailRequestError && caught.code === "stale_settings") {
        setConflict((caught.details ?? null) as IdentityConflict | null);
        setRemote(true);
        setError(caught.message);
      } else if (caught instanceof RetailRequestError && caught.offline) {
        setError("This register is offline. The business identity was not changed.");
      } else if (caught instanceof RetailRequestError && (caught.status === 403 || caught.code === "forbidden")) {
        setError(caught.message || restrictedReason);
      } else {
        setError(caught instanceof Error ? caught.message : "The business identity was not saved.");
      }
    } finally {
      setBusy(false);
    }
  };

  const code = storeCode?.trim() || text(settings?.store_code, "");

  return (
    <SettingsSection
      title="Business identity"
      description="Basic business information shared with every branch."
      action={<SettingsStatus tone={statusTone}>{status}</SettingsStatus>}
    >
      {canManage ? (
        <SettingsFormGrid>
          <SettingsField
            label="Legal name"
            required
            htmlFor={legalId}
            error={fieldError?.field === "legalName" ? fieldError.message : null}
          >
            <SettingsTextInput
              id={legalId}
              inputRef={legalRef}
              value={legalName}
              disabled={busy || offline}
              invalid={fieldError?.field === "legalName"}
              onChange={(value) => {
                markDirty();
                setLegalName(value);
              }}
            />
          </SettingsField>
          <SettingsField
            label="Legal name in Arabic"
            htmlFor={arabicId}
            error={fieldError?.field === "legalNameAr" ? fieldError.message : null}
          >
            <SettingsTextInput
              id={arabicId}
              inputRef={arabicRef}
              value={legalNameAr}
              dir="auto"
              disabled={busy || offline}
              invalid={fieldError?.field === "legalNameAr"}
              onChange={(value) => {
                markDirty();
                setLegalNameAr(value);
              }}
            />
          </SettingsField>
          <div ref={countryWrapRef} className="min-w-0 [&_.field-md]:w-full [&_button]:h-11 [&_button]:rounded-xl [&_button]:border-zinc-200 [&_button]:bg-white [&_button]:px-3 [&_button]:py-0">
            <CountryField
              label="Country"
              value={country}
              disabled={busy || offline}
              onChange={(iso) => {
                markDirty();
                setCountry(iso);
              }}
            />
            {fieldError?.field === "country" ? (
              <p role="alert" className="mt-1 text-xs text-red-700">
                {fieldError.message}
              </p>
            ) : null}
          </div>
          <SettingsField
            label="Location"
            htmlFor={locationId}
            error={fieldError?.field === "location" ? fieldError.message : null}
          >
            <SettingsTextInput
              id={locationId}
              inputRef={locationRef}
              value={location}
              disabled={busy || offline}
              invalid={fieldError?.field === "location"}
              onChange={(value) => {
                markDirty();
                setLocation(value);
              }}
            />
          </SettingsField>
          {code ? (
            <SettingsField label="Store code" hint="Read only. Tenant sign-in code, not a branch setting.">
              <SettingsTextInput value={code} readOnly />
            </SettingsField>
          ) : null}
        </SettingsFormGrid>
      ) : (
        <dl className="grid gap-3 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-zinc-500">Legal name</dt>
            <dd className="font-semibold text-zinc-900">{text(settings?.legal_name, "Not registered")}</dd>
          </div>
          <div>
            <dt className="text-zinc-500">Legal name in Arabic</dt>
            <dd className="font-semibold text-zinc-900">{text(settings?.legal_name_ar)}</dd>
          </div>
          <div>
            <dt className="text-zinc-500">Country</dt>
            <dd className="font-semibold text-zinc-900">{text(settings?.country)}</dd>
          </div>
          <div>
            <dt className="text-zinc-500">Location</dt>
            <dd className="font-semibold text-zinc-900">{text(settings?.location)}</dd>
          </div>
          {code ? (
            <div>
              <dt className="text-zinc-500">Store code</dt>
              <dd className="font-semibold text-zinc-900">{code}</dd>
            </div>
          ) : null}
        </dl>
      )}

      <p className="mt-3 text-sm text-zinc-600">
        {canManage ? settingsAuditSummary(settings?.updated_at, settings?.updated_by_name, settings?.timezone) : restrictedReason}
      </p>
      {revision > 0 ? <p className="mt-1 text-xs text-zinc-500">Revision {revision}. The change source is stored on the audit event.</p> : null}
      {remote && !conflict ? (
        <p className="mt-2 text-sm text-amber-800">A newer save arrived while you were editing. Discard or reload before saving over it.</p>
      ) : null}
      {saved ? <p className="mt-2 text-sm text-emerald-700">Saved. The server accepted this revision.</p> : null}
      {error ? (
        <p role="alert" className="mt-2 text-sm text-red-700">
          {error}
        </p>
      ) : null}
      {conflict?.legal_name ? (
        <p className="mt-2 text-sm text-zinc-700">
          The server legal name is now {conflict.legal_name}
          {conflict.updated_by_name ? `, saved by ${conflict.updated_by_name}` : ""}.
        </p>
      ) : null}

      {canManage ? (
        <div className="mt-4 space-y-3">
          {conflict || remote ? (
            <button
              type="button"
              onClick={() => {
                discard();
                onReload();
              }}
              className="box-border inline-flex h-10 items-center rounded-xl border border-zinc-300 px-3 text-sm font-semibold text-zinc-800 hover:bg-zinc-50"
            >
              Reload current values
            </button>
          ) : null}
          <SettingsSaveBar
            dirty={dirty || Boolean(conflict) || remote}
            busy={busy}
            canSave={dirty && !offline && revision > 0 && !conflict}
            onDiscard={discard}
            onSave={() => void save()}
          />
        </div>
      ) : null}
    </SettingsSection>
  );
}
