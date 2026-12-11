import type { SeasonalEvent, SupplierLeadTime, Weekday } from "@ai-pos/shared-types";
import { useState } from "react";
import { Banner, Drawer, Field, PrimaryButton, QuietButton, control } from "../ui";

const WEEKDAYS: Weekday[] = ["MON", "TUE", "WED", "THU", "FRI", "SAT", "SUN"];

export function ReplenishmentSettingsModal({
  events,
  suppliers,
  online,
  onClose,
  onCreateEvent,
  onDeleteEvent,
  onSaveSupplier,
}: {
  events: readonly SeasonalEvent[];
  suppliers: readonly SupplierLeadTime[];
  online: boolean;
  onClose: () => void;
  onCreateEvent: (body: {
    name: string;
    starts_on: string;
    ends_on: string;
    uplift_bps: number;
  }) => Promise<void>;
  onDeleteEvent: (id: string) => Promise<void>;
  onSaveSupplier: (
    id: string,
    body: { lead_time_days: number; moq: number; pack_size: number; order_days: Weekday[] },
  ) => Promise<void>;
}) {
  const today = new Date().toISOString().slice(0, 10);
  const [name, setName] = useState("");
  const [starts, setStarts] = useState(today);
  const [ends, setEnds] = useState(today);
  const [uplift, setUplift] = useState("130");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function saveEvent() {
    if (!online || busy) return;
    const percent = Number(uplift);
    if (!name.trim()) {
      setError("Enter an event name.");
      return;
    }
    if (!Number.isFinite(percent) || percent < 0) {
      setError("Enter demand as a percentage of normal, e.g. 130.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await onCreateEvent({
        name: name.trim(),
        starts_on: starts,
        ends_on: ends,
        uplift_bps: Math.round(percent * 100),
      });
      setName("");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not save the event.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Drawer title="Replenishment Settings" wide onClose={onClose}>
      <div className="space-y-6" data-replenishment="settings">
        <p className="text-sm text-zinc-500">
          Seasonal events and supplier lead/MOQ/pack terms feed the canonical replenishment calculation. Recalculate
          after changes. Product min/max reorder levels stay on product/stock forms.
        </p>
        {!online ? <Banner tone="info">Settings need a live connection.</Banner> : null}
        {error ? <Banner tone="error">{error}</Banner> : null}

        <section className="space-y-3 rounded-2xl border border-zinc-200 bg-zinc-50/80 p-4 dark:border-zinc-700 dark:bg-zinc-900/50">
          <h3 className="text-sm font-semibold">Seasonal events</h3>
          <ul className="space-y-2">
            {events.length === 0 ? <li className="text-sm text-zinc-500">No events yet.</li> : null}
            {events.map((event) => (
              <li key={event.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-white px-3 py-2 text-sm dark:bg-zinc-950">
                <span>
                  <span className="font-medium">{event.name}</span>
                  <span className="ms-2 text-xs text-zinc-500">
                    {event.starts_on} → {event.ends_on} · {(event.uplift_bps / 100).toFixed(0)}%
                  </span>
                </span>
                <QuietButton
                  disabled={!online || busy}
                  onClick={() => {
                    void onDeleteEvent(event.id).catch((caught) =>
                      setError(caught instanceof Error ? caught.message : "Could not delete the event."),
                    );
                  }}
                >
                  Remove
                </QuietButton>
              </li>
            ))}
          </ul>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Field label="Name" required>
              <input className={control} value={name} onChange={(event) => setName(event.target.value)} />
            </Field>
            <Field label="Demand (% of normal)" required>
              <input className={control} inputMode="decimal" value={uplift} onChange={(event) => setUplift(event.target.value)} />
            </Field>
            <Field label="Starts" required>
              <input className={control} type="date" value={starts} onChange={(event) => setStarts(event.target.value)} />
            </Field>
            <Field label="Ends" required>
              <input className={control} type="date" value={ends} onChange={(event) => setEnds(event.target.value)} />
            </Field>
          </div>
          <PrimaryButton disabled={!online || busy} onClick={() => void saveEvent()}>
            {busy ? "Saving…" : "Add event"}
          </PrimaryButton>
        </section>

        <section className="space-y-3 rounded-2xl border border-zinc-200 bg-zinc-50/80 p-4 dark:border-zinc-700 dark:bg-zinc-900/50">
          <h3 className="text-sm font-semibold">Supplier terms</h3>
          {suppliers.length === 0 ? <p className="text-sm text-zinc-500">No suppliers yet.</p> : null}
          <ul className="space-y-3">
            {suppliers.map((supplier) => (
              <SupplierTermsRow key={supplier.id} supplier={supplier} online={online} onSave={onSaveSupplier} />
            ))}
          </ul>
        </section>
      </div>
    </Drawer>
  );
}

function SupplierTermsRow({
  supplier,
  online,
  onSave,
}: {
  supplier: SupplierLeadTime;
  online: boolean;
  onSave: (
    id: string,
    body: { lead_time_days: number; moq: number; pack_size: number; order_days: Weekday[] },
  ) => Promise<void>;
}) {
  const [lead, setLead] = useState(String(supplier.lead_time_days));
  const [moq, setMoq] = useState(String(supplier.moq));
  const [pack, setPack] = useState(String(supplier.pack_size));
  const [days, setDays] = useState<Weekday[]>([...supplier.order_days]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const dirty =
    Number(lead) !== supplier.lead_time_days ||
    Number(moq) !== supplier.moq ||
    Number(pack) !== supplier.pack_size ||
    days.join() !== supplier.order_days.join();

  async function save() {
    if (!online || busy) return;
    const values = [Number(lead), Number(moq), Number(pack)];
    if (values.some((value) => !Number.isInteger(value) || value < 1)) {
      setError("Lead time, minimum order and case size must be whole numbers ≥ 1.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await onSave(supplier.id, {
        lead_time_days: values[0]!,
        moq: values[1]!,
        pack_size: values[2]!,
        order_days: days,
      });
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not save terms.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <li className="space-y-2 rounded-xl bg-white p-3 dark:bg-zinc-950">
      <div>
        <p className="font-medium">{supplier.name}</p>
        <p className="font-mono text-xs text-zinc-500">{supplier.code}</p>
      </div>
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
        <Field label="Lead (days)">
          <input className={control} inputMode="numeric" value={lead} onChange={(event) => setLead(event.target.value.replace(/\D/g, ""))} />
        </Field>
        <Field label="Min order">
          <input className={control} inputMode="numeric" value={moq} onChange={(event) => setMoq(event.target.value.replace(/\D/g, ""))} />
        </Field>
        <Field label="Case size">
          <input className={control} inputMode="numeric" value={pack} onChange={(event) => setPack(event.target.value.replace(/\D/g, ""))} />
        </Field>
      </div>
      <div className="flex flex-wrap gap-1" role="group" aria-label={`Order days for ${supplier.name}`}>
        {WEEKDAYS.map((day) => {
          const on = days.includes(day);
          return (
            <button
              key={day}
              type="button"
              aria-pressed={on}
              className={`inline-flex h-9 min-w-9 items-center justify-center rounded-full px-2 text-xs font-semibold ${
                on ? "bg-primary text-white" : "bg-zinc-100 text-zinc-600 dark:bg-zinc-800"
              }`}
              onClick={() => setDays(on ? days.filter((value) => value !== day) : [...days, day])}
            >
              {day.slice(0, 2)}
            </button>
          );
        })}
      </div>
      {error ? <p className="text-xs text-red-600">{error}</p> : null}
      {dirty ? (
        <PrimaryButton disabled={!online || busy} onClick={() => void save()}>
          {busy ? "Saving…" : "Save terms"}
        </PrimaryButton>
      ) : null}
    </li>
  );
}
