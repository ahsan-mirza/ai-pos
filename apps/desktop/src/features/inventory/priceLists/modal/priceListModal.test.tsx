import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { BusinessProfileBadge } from "./BusinessProfileBadge";
import { PriceListStepNavigation } from "./PriceListStepNavigation";
import { profilePriceListGuidance, PRICE_LIST_STEPS } from "./priceListProfile";

describe("profilePriceListGuidance", () => {
  it("returns restaurant tips without listing other business types", () => {
    const guidance = profilePriceListGuidance("restaurant");
    expect(guidance?.label).toMatch(/Restaurant/i);
    expect(guidance?.features.join(" ")).toMatch(/Menu items/i);
    expect(guidance?.features.join(" ")).not.toMatch(/PLU|IMEI|size\/colour/i);
  });

  it("returns null for an unknown profile instead of dumping every profile", () => {
    expect(profilePriceListGuidance("not-a-real-profile")).toBeNull();
    expect(profilePriceListGuidance(null)).toBeNull();
  });

  it("keeps grocery min-qty guidance without food portion notes", () => {
    const guidance = profilePriceListGuidance("grocery");
    expect(guidance?.showMinQty).toBe(true);
    expect(guidance?.portionsNote).toBeNull();
  });
});

describe("PriceListStepNavigation", () => {
  it("renders the four guided steps", () => {
    const html = renderToStaticMarkup(
      <PriceListStepNavigation step="details" furthest="details" onSelect={() => undefined} />,
    ).replace(/&amp;/g, "&");
    for (const step of PRICE_LIST_STEPS) {
      expect(html).toContain(step.label);
    }
  });
});

describe("BusinessProfileBadge", () => {
  it("shows only the active profile label", () => {
    const guidance = profilePriceListGuidance("cafe");
    expect(guidance).not.toBeNull();
    const html = renderToStaticMarkup(<BusinessProfileBadge guidance={guidance!} />);
    expect(html).toContain(guidance!.label);
    expect(html).not.toContain("Grocery");
    expect(html).not.toContain("Electronics");
    expect(html).not.toContain("Fashion");
  });
});
