import { AxizTabs } from "@ai-pos/ui";

export type CustomerDirectoryTab = "customers" | "suppliers";

export function CustomerTabs({
  activeTab,
  onChange,
}: {
  activeTab: CustomerDirectoryTab;
  onChange: (tab: CustomerDirectoryTab) => void;
}) {
  return (
    <div data-customers="tabs">
      <AxizTabs
        ariaLabel="Directory"
        className="sticky top-0 z-10"
        tabs={[
          { id: "customers", label: "Customers" },
          { id: "suppliers", label: "Suppliers" },
        ]}
        activeTab={activeTab}
        onChange={(id) => onChange(id as CustomerDirectoryTab)}
      />
    </div>
  );
}
