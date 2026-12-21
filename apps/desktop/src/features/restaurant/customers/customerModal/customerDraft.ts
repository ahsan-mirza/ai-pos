export type CustomerModalTab = "general" | "commercial" | "tax" | "notes";

export const CUSTOMER_TABS: { id: CustomerModalTab; label: string }[] = [
  { id: "general", label: "General" },
  { id: "commercial", label: "Commercial" },
  { id: "tax", label: "Tax & Compliance" },
  { id: "notes", label: "Notes & Prefs" },
];

export const UAE_EMIRATES = [
  "Abu Dhabi",
  "Dubai",
  "Sharjah",
  "Ajman",
  "Umm Al Quwain",
  "Ras Al Khaimah",
  "Fujairah",
] as const;
