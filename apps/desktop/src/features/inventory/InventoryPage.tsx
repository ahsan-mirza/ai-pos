import { Permission } from "@ai-pos/shared-types";
import { useEffect, useMemo, useState } from "react";
import { inTauri } from "../../lib/tauri";
import { useRegisterConnection } from "../sync/registerConnection";
import { PageFrame } from "../../components/shell/RegisterShell";
import type { CashierSession } from "../auth/session";
import { useCapabilities } from "../../lib/capabilities";
import { InventoryTabNavigation } from "./InventoryTabNavigation";
import { inventoryContentClass, inventoryWorkspaceClass } from "./layout";
import { inventoryConnectionNotice } from "./localCatalog";
import type { WorkspaceAccess } from "./panels";
import {
  BatchesPanel,
  BrandsPanel,
  CategoriesPanel,
  CountsPanel,
  ExpiryPanel,
  LotsPanel,
  ModelsPanel,
  ModifiersPanel,
  PriceChangesPanel,
  PriceListsPanel,
  PricingPanel,
  ProductsPanel,
  PurchaseOrdersPanel,
  RecipesPanel,
  ReplenishmentPanel,
  SerialsPanel,
  StockAdjustmentsPanel,
  StockPanel,
  TransfersPanel,
  UnitsPanel,
} from "./panels";
import { INVENTORY_TAB_HANDOFF, inventoryTabs } from "./tabs";
import { Banner } from "./ui";

export function InventoryPage({ session }: { session: CashierSession }) {
  const { profile, enabled } = useCapabilities();
  const permissions = session.user.permissions;
  const tabs = useMemo(() => inventoryTabs(profile, enabled, permissions), [profile, enabled, permissions]);
  const [tab, setTab] = useState(tabs[0]?.id ?? "");
  const current = tabs.some((item) => item.id === tab) ? tab : (tabs[0]?.id ?? "");
  useEffect(() => {
    function applyHandoff() {
      try {
        const wanted = sessionStorage.getItem(INVENTORY_TAB_HANDOFF);
        if (!wanted) return;
        sessionStorage.removeItem(INVENTORY_TAB_HANDOFF);
        if (tabs.some((item) => item.id === wanted)) setTab(wanted);
      } catch {
        /* ignore */
      }
    }
    applyHandoff();
    window.addEventListener("ai-pos-inventory-tab", applyHandoff);
    return () => window.removeEventListener("ai-pos-inventory-tab", applyHandoff);
  }, [tabs]);
  const connection = useRegisterConnection();
  const online = !connection.offline;
  const [stockStale, setStockStale] = useState(false);
  useEffect(() => {
    if (online || !inTauri()) {
      setStockStale(false);
      return;
    }
    let cancelled = false;
    const read = () => {
      void import("@tauri-apps/api/core")
        .then((core) => core.invoke<{ stale?: boolean }>("local_stock_freshness"))
        .then((freshness) => {
          if (!cancelled) setStockStale(Boolean(freshness.stale));
        })
        .catch(() => {
          if (!cancelled) setStockStale(false);
        });
    };
    read();
    const timer = window.setInterval(read, 30_000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [online]);
  const allow = (permission: string) => permissions.includes(permission);
  const manage = allow(Permission.PortalInventoryManage);
  const pharmacyCatalogue = manage || allow(Permission.PharmacyCatalogue);
  const props = {
    online,
    storeId: session.user.store_id,
    manage,
    catalogAdmin: manage && session.user.store_id == null,
    pharmacy: profile === "pharmacy",
    pharmacyCatalogue,
    canAdjust: allow(Permission.InventoryAdjustStock),
    canPrice: allow(Permission.PortalPricingManage),
    weighed: enabled.has("weighed_items"),
    serialized: enabled.has("serial_tracking"),
    fashion: profile === "retail_fashion",
    fnb: profile === "restaurant" || profile === "cafe" || profile === "quick_service",
    recipes: enabled.has("recipes"),
    menuModifiers: enabled.has("menu_modifiers"),
    profile,
  };

  return (
    <PageFrame
      title="Inventory & Stock"
      sync={
        online
          ? { tone: "live", label: "Live", title: "Inventory changes use the server ledger." }
          : { tone: "offline", label: "Offline", title: "Local stock syncs in the background." }
      }
      drawer={null}
    >
      <div className={inventoryWorkspaceClass}>
        {tabs.length === 0 ? (
          <p className="p-4 text-sm text-zinc-600 dark:text-zinc-300">This sign-in cannot open inventory management.</p>
        ) : (
          <>
            <InventoryTabNavigation tabs={tabs} activeTab={current} onChange={setTab} />
            <div className={inventoryContentClass}>
              {!online && stockStale ? <Banner tone="info">{inventoryConnectionNotice(profile)}</Banner> : null}
              <Panel id={current} access={props} onOpenPurchaseOrders={() => setTab("purchase-orders")} />
            </div>
          </>
        )}
      </div>
    </PageFrame>
  );
}

function Panel({
  id,
  access,
  onOpenPurchaseOrders,
}: {
  id: string;
  access: WorkspaceAccess;
  onOpenPurchaseOrders?: () => void;
}) {
  switch (id) {
    case "stock":
      return <StockPanel access={access} onOpenPurchaseOrders={onOpenPurchaseOrders} />;
    case "products":
      return <ProductsPanel {...access} />;
    case "categories":
      return <CategoriesPanel {...access} />;
    case "brands":
      return <BrandsPanel {...access} />;
    case "models":
      return <ModelsPanel {...access} />;
    case "units":
      return <UnitsPanel {...access} />;
    case "modifiers":
      return <ModifiersPanel {...access} />;
    case "pricing":
      return <PricingPanel {...access} />;
    case "price-lists":
      return <PriceListsPanel {...access} />;
    case "price-changes":
      return <PriceChangesPanel {...access} />;
    case "batches":
    case "lots":
      return <BatchesPanel {...access} pharmacyLots={id === "lots"} />;
    case "expiry":
      return <ExpiryPanel {...access} />;
    case "recipes":
      return <RecipesPanel {...access} />;
    case "replenishment":
      return <ReplenishmentPanel {...access} />;
    case "counts":
      return <CountsPanel {...access} />;
    case "adjustments":
      return <StockAdjustmentsPanel {...access} />;
    case "purchase-orders":
      return <PurchaseOrdersPanel {...access} />;
    case "transfers":
      return <TransfersPanel {...access} />;
    case "serials":
      return <SerialsPanel {...access} />;
    case "supplier-returns":
    case "recalls":
    case "quarantine":
    case "release":
      return <LotsPanel {...access} mode={id} />;
    default:
      return null;
  }
}
