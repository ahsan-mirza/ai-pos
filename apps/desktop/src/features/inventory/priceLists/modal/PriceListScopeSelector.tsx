import { PRICE_LIST_SCOPE_LABELS, type PriceListScope } from "@ai-pos/shared-types";
import { useEffect, useState } from "react";
import {
  inventoryApi,
  type PriceListCustomerRow,
  type PriceListGroupRow,
  type StoreRow,
} from "../../api";
import { Field, control } from "../../ui";
import type { ProfilePriceListGuidance } from "./priceListProfile";

export function PriceListScopeSelector({
  scope,
  target,
  stores,
  groups,
  online,
  locked,
  guidance,
  onScope,
  onTarget,
}: {
  scope: PriceListScope;
  target: string;
  stores: readonly StoreRow[];
  groups: readonly PriceListGroupRow[];
  online: boolean;
  locked?: boolean;
  guidance: ProfilePriceListGuidance | null;
  onScope: (scope: PriceListScope) => void;
  onTarget: (target: string) => void;
}) {
  const [customers, setCustomers] = useState<PriceListCustomerRow[]>([]);
  const scopes = guidance?.preferredScopes ?? (Object.keys(PRICE_LIST_SCOPE_LABELS) as PriceListScope[]);

  useEffect(() => {
    if (scope !== "customer" || !online) return;
    let cancelled = false;
    void inventoryApi
      .priceListCustomers()
      .then((rows) => {
        if (!cancelled) setCustomers(rows);
      })
      .catch(() => {
        if (!cancelled) setCustomers([]);
      });
    return () => {
      cancelled = true;
    };
  }, [online, scope]);

  const targets =
    scope === "customer"
      ? customers.map((row) => ({
          value: row.id,
          label: row.code ? `${row.company_name || row.name} (${row.code})` : row.company_name || row.name,
        }))
      : scope === "group"
        ? groups.map((row) => ({ value: row.id, label: row.name }))
        : scope === "store"
          ? stores.map((row) => ({ value: row.id, label: row.name }))
          : [];

  return (
    <div className="space-y-5">
      <div>
        <h3 className="text-lg font-semibold text-zinc-900 dark:text-zinc-50">Applicability</h3>
        <p className="text-sm text-zinc-500">Choose branch, customer group or business-wide eligibility.</p>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Applies to" required>
          <select
            className={control}
            value={scope}
            disabled={locked}
            onChange={(event) => {
              onScope(event.target.value as PriceListScope);
              onTarget("");
            }}
          >
            {scopes.map((value) => (
              <option key={value} value={value}>
                {PRICE_LIST_SCOPE_LABELS[value]}
              </option>
            ))}
          </select>
        </Field>
        {scope === "global" ? (
          <p className="self-end text-sm text-zinc-500">Applies to every customer at every branch.</p>
        ) : (
          <Field label={scope === "store" ? "Branch" : scope === "group" ? "Customer group" : "Customer"} required>
            <select className={control} value={target} disabled={locked} onChange={(event) => onTarget(event.target.value)}>
              <option value="">Choose…</option>
              {targets.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </Field>
        )}
      </div>
    </div>
  );
}
