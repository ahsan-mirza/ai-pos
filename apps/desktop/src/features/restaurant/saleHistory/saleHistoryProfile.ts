import type { BusinessProfile } from "@ai-pos/shared-types";
import type { RegisterCapabilities } from "../../../lib/capabilities";

/** Fail closed: without a verified profile snapshot, hide profile-specific channel chrome. */
export function saleHistoryProfileReady(capabilities: RegisterCapabilities): boolean {
  return capabilities.available;
}

export function saleHistoryShowsChannel(capabilities: RegisterCapabilities): boolean {
  if (!capabilities.available) return false;
  return (
    capabilities.foodAndBeverage ||
    capabilities.profile === "wholesale_retail" ||
    capabilities.profile === "laundry" ||
    capabilities.profile === "quick_service"
  );
}

/** Channel filter choices for the active tenant only — never a cross-profile mix. */
export function saleHistoryChannelOptions(capabilities: RegisterCapabilities): { value: string; label: string }[] {
  if (!capabilities.available) return [{ value: "", label: "All channels" }];
  if (capabilities.foodAndBeverage) {
    return [
      { value: "", label: "All channels" },
      { value: "Dine-In", label: "Dine-In" },
      { value: "Takeaway", label: "Takeaway" },
      { value: "Delivery", label: "Delivery" },
      { value: "Sales", label: "Sales" },
      { value: "Retail", label: "Retail" },
    ];
  }
  if (capabilities.profile === "laundry") {
    return [
      { value: "", label: "All channels" },
      { value: "Laundry", label: "Laundry" },
      { value: "Sales", label: "Sales" },
      { value: "Retail", label: "Retail" },
    ];
  }
  if (capabilities.profile === "wholesale_retail") {
    return [
      { value: "", label: "All channels" },
      { value: "Wholesale", label: "Wholesale" },
      { value: "Retail", label: "Retail" },
      { value: "Sales", label: "Sales" },
    ];
  }
  return [
    { value: "", label: "All channels" },
    { value: "Sales", label: "Sales" },
    { value: "Retail", label: "Retail" },
    { value: "Wholesale", label: "Wholesale" },
  ];
}

export function saleHistorySubtitle(profile: BusinessProfile | null, available: boolean): string {
  if (!available) {
    return "View, search, and manage completed bills. Prices shown are the saved sale prices at the time of billing.";
  }
  if (profile === "restaurant" || profile === "cafe" || profile === "quick_service") {
    return "View, search, and manage completed bills. Dine-in, takeaway and delivery totals use the prices saved at billing.";
  }
  if (profile === "laundry") {
    return "View, search, and manage completed bills. Job and service prices are the amounts saved at billing.";
  }
  if (profile === "electronics_wholesale") {
    return "View, search, and manage completed bills. Serial and warranty details stay on the saved invoice lines where recorded.";
  }
  return "View, search, and manage completed bills. Prices shown are the saved sale prices at the time of billing.";
}
