import { Field, control } from "../../ui";
import { PriceListAvailabilitySwitch } from "../PriceListAvailabilitySwitch";
import { PriceListPriorityField } from "./PriceListPriorityField";
import { PriceListValidityEditor } from "./PriceListValidityEditor";
import { ProfilePricingOptions } from "./ProfilePricingOptions";
import type { ProfilePriceListGuidance } from "./priceListProfile";

export function PriceListDetailsForm({
  name,
  priority,
  active,
  from,
  to,
  guidance,
  onName,
  onPriority,
  onActive,
  onFrom,
  onTo,
}: {
  name: string;
  priority: string;
  active: boolean;
  from: string;
  to: string;
  guidance: ProfilePriceListGuidance | null;
  onName: (value: string) => void;
  onPriority: (value: string) => void;
  onActive: (value: boolean) => void;
  onFrom: (value: string) => void;
  onTo: (value: string) => void;
}) {
  return (
    <div className="space-y-5">
      <div>
        <h3 className="text-lg font-semibold text-zinc-900 dark:text-zinc-50">Basic details</h3>
        <p className="text-sm text-zinc-500">Set the name, priority and validity of this price list.</p>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Price list name" required>
          <input
            className={control}
            value={name}
            maxLength={120}
            autoFocus
            placeholder="e.g., Weekend Special"
            onChange={(event) => onName(event.target.value)}
          />
        </Field>
        <PriceListPriorityField value={priority} onChange={onPriority} />
      </div>
      <PriceListValidityEditor from={from} to={to} onFrom={onFrom} onTo={onTo} />
      <div className="flex min-h-11 flex-wrap items-center justify-between gap-3 rounded-xl border border-zinc-200 px-3 py-2 dark:border-zinc-800">
        <div className="min-w-0">
          <p className="text-sm font-medium text-zinc-900 dark:text-zinc-50">Active</p>
          <p className="text-xs text-zinc-500">Inactive lists are kept but never applied at checkout.</p>
        </div>
        <PriceListAvailabilitySwitch checked={active} label="Active" tone="primary" onChange={onActive} />
      </div>
      <ProfilePricingOptions guidance={guidance} />
    </div>
  );
}
