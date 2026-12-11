import { diffAuditValues, type AuditLogDetail, type AuditLogRow } from "@ai-pos/shared-types";
import { formatDateTime } from "@ai-pos/ui";
import { Monitor, X } from "lucide-react";
import { createPortal } from "react-dom";
import { SettingsCard, SettingsStatus } from "../settingsUi";
import {
  actionLabel,
  auditSeverity,
  moduleLabel,
  scrubSecrets,
  severityLabel,
  type AuditSeverity,
} from "./auditCategories";
import type { LoadState } from "./auditApi";

function severityTone(severity: AuditSeverity): "danger" | "warn" | "busy" {
  if (severity === "high") return "danger";
  if (severity === "medium") return "warn";
  return "busy";
}

function initials(name: string): string {
  return (
    name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]!.toUpperCase())
      .join("") || "?"
  );
}

function Meta({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0 rounded-xl bg-zinc-50 px-3 py-2.5">
      <p className="text-[0.6875rem] font-medium uppercase tracking-wide text-zinc-500">{label}</p>
      <div className="mt-0.5 truncate text-sm font-semibold text-zinc-900">{children}</div>
    </div>
  );
}

function DetailsBody({
  row,
  detail,
  timezone,
  registerCode,
}: {
  row: AuditLogRow;
  detail: LoadState<AuditLogDetail> | null;
  timezone?: string | null;
  registerCode?: string | null;
}) {
  const severity = auditSeverity(row);
  const entry = detail?.state === "ready" ? detail.data : detail?.data;
  const oldValues = scrubSecrets(entry?.old_values ?? null);
  const newValues = scrubSecrets(entry?.new_values ?? null);
  const details = scrubSecrets(entry?.details ?? null);
  const changes = diffAuditValues(oldValues, newValues).filter((item) => item.change !== "unchanged");
  const stamp = formatDateTime(row.occurred_at, timezone ?? undefined) || row.occurred_at;
  const zone = timezone?.trim() || "local";

  return (
    <div className="flex min-w-0 flex-col gap-3 text-sm">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="font-mono text-xs font-semibold text-zinc-500">
            {entry?.client_event_id ? `Event · ${entry.client_event_id.slice(0, 12)}` : `Event · ${row.id.slice(0, 8)}`}
          </p>
          <p className="mt-1 text-base font-semibold text-zinc-900">{actionLabel(row.action_type, row.action)}</p>
        </div>
        <SettingsStatus tone={severityTone(severity)}>{severityLabel(severity)}</SettingsStatus>
      </div>

      <div className="grid min-w-0 gap-2 sm:grid-cols-2">
        <Meta label="Date & time">
          {stamp}
          <span className="mt-0.5 block text-[0.6875rem] font-normal text-zinc-500">{zone}</span>
        </Meta>
        <Meta label="Actor">
          <span className="inline-flex items-center gap-2">
            <span className="grid h-7 w-7 place-items-center rounded-full bg-primary/10 text-[0.625rem] font-bold text-primary">
              {row.user_name ? initials(row.user_name) : "SY"}
            </span>
            <span className="min-w-0">
              <span className="block truncate">{row.user_name ?? "System"}</span>
              {row.user_role ? (
                <span className="block truncate text-[0.6875rem] font-normal text-zinc-500">{row.user_role}</span>
              ) : null}
            </span>
          </span>
        </Meta>
        <Meta label="Module">{moduleLabel(row.target_entity)}</Meta>
        <Meta label="Action">{actionLabel(row.action_type, row.action)}</Meta>
        <Meta label="Branch">{row.store_code ?? row.store_name ?? "All"}</Meta>
        <Meta label="Register">{registerCode?.trim() || "—"}</Meta>
        {row.ip_address ? <Meta label="IP address">{row.ip_address}</Meta> : null}
        <Meta label="Device">
          <span className="inline-flex items-center gap-1.5">
            <Monitor className="h-3.5 w-3.5 text-zinc-400" aria-hidden="true" />
            {row.client_device}
          </span>
        </Meta>
      </div>

      {(row.reason_notes || row.action) && (
        <div className="rounded-xl border border-zinc-200 px-3 py-2.5">
          <p className="text-[0.6875rem] font-medium uppercase tracking-wide text-zinc-500">Details</p>
          <p className="mt-1 whitespace-pre-wrap text-sm text-zinc-800">{row.reason_notes?.trim() || row.action}</p>
        </div>
      )}

      {row.target_entity_id ? (
        <div className="rounded-xl border border-zinc-200 px-3 py-2.5">
          <p className="text-[0.6875rem] font-medium uppercase tracking-wide text-zinc-500">Reference</p>
          <p className="mt-1 break-all font-mono text-xs text-zinc-800">{row.target_entity_id}</p>
        </div>
      ) : null}

      {detail?.state === "loading" && !entry ? (
        <p className="text-sm text-zinc-500">Loading event details…</p>
      ) : null}
      {detail?.state === "error" && !entry ? (
        <p role="alert" className="text-sm text-amber-800">
          {detail.message}
        </p>
      ) : null}
      {detail?.cached ? (
        <p className="text-xs text-amber-800">Showing cached event details.</p>
      ) : null}

      {changes.length > 0 ? (
        <div className="overflow-hidden rounded-xl border border-zinc-200">
          <div className="grid grid-cols-[minmax(0,0.9fr)_minmax(0,1fr)_minmax(0,1fr)] bg-zinc-900 px-3 py-2 text-[0.625rem] font-semibold uppercase tracking-wider text-white/70">
            <span>Field</span>
            <span>Before</span>
            <span>After</span>
          </div>
          <ul className="divide-y divide-zinc-100">
            {changes.slice(0, 12).map((change) => (
              <li
                key={change.field}
                className="grid grid-cols-[minmax(0,0.9fr)_minmax(0,1fr)_minmax(0,1fr)] gap-2 px-3 py-2 text-xs"
              >
                <span className="break-all font-mono font-semibold text-zinc-800">{change.field}</span>
                <span className="break-all text-zinc-500 line-through">
                  {change.before === undefined ? "—" : String(change.before)}
                </span>
                <span className="break-all font-medium text-primary">
                  {change.after === undefined ? "—" : String(change.after)}
                </span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {details && Object.keys(details).length > 0 ? (
        <div className="rounded-xl bg-zinc-50 px-3 py-2.5">
          <p className="text-[0.6875rem] font-medium uppercase tracking-wide text-zinc-500">Metadata</p>
          <pre className="mt-1 max-h-40 overflow-auto whitespace-pre-wrap break-all font-mono text-[0.6875rem] text-zinc-700">
            {JSON.stringify(details, null, 2)}
          </pre>
        </div>
      ) : null}

      <dl className="grid gap-1 text-xs text-zinc-500">
        <div className="flex justify-between gap-2">
          <dt>Event ID</dt>
          <dd className="truncate font-mono text-zinc-700">{row.id}</dd>
        </div>
        {entry?.request_path ? (
          <div className="flex justify-between gap-2">
            <dt>Request</dt>
            <dd className="truncate font-mono text-zinc-700">{entry.request_path}</dd>
          </div>
        ) : null}
      </dl>
    </div>
  );
}

export function AuditDetailsPanel({
  row,
  detail,
  timezone,
  registerCode,
  onClose,
  narrow,
}: {
  row: AuditLogRow;
  detail: LoadState<AuditLogDetail> | null;
  timezone?: string | null;
  registerCode?: string | null;
  onClose: () => void;
  narrow: boolean;
}) {
  const body = (
    <SettingsCard
      title="Event details"
      description="Read-only Business Pro audit entry."
      action={
        <button
          type="button"
          onClick={onClose}
          className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-zinc-500 hover:bg-zinc-100 hover:text-zinc-800"
          aria-label="Close event details"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      }
    >
      <DetailsBody row={row} detail={detail} timezone={timezone} registerCode={registerCode} />
    </SettingsCard>
  );

  if (!narrow) return body;

  return createPortal(
    <div className="fixed inset-0 z-[80] flex justify-end">
      <button type="button" className="absolute inset-0 bg-zinc-900/40" aria-label="Close details" onClick={onClose} />
      <div className="relative z-[81] flex h-full w-full max-w-[24rem] flex-col overflow-y-auto bg-white p-4 shadow-xl">
        {body}
      </div>
    </div>,
    document.body,
  );
}
