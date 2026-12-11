import type { ModifierGroup } from "@ai-pos/shared-types";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import {
  AddonGroupDetails,
  AddonModalFooter,
  AddonModalHeader,
  AddonOptionsEditor,
  AddonPriceSummary,
  AddonSelectionRules,
  AddonValidationSummary,
} from "./addonModal";
import { ModifiersPageHeader } from "./ModifiersPageHeader";
import { ModifierRowIdentity } from "./ModifierRow";
import { ModifierStatusBadge } from "./ModifierStatusBadge";
import { ModifierTypeBadge } from "./ModifierTypeBadge";
import {
  EMPTY_MODIFIER_FILTERS,
  MODIFIER_OPTIONS_MAX,
  activeOptionCount,
  assignedItemCount,
  filterModifiers,
  modifierKind,
  modifierPageCopy,
  modifiersApplicable,
  modifiersForActiveProfile,
  toCents,
  validateModifierDraft,
  validateModifierDraftFields,
} from "./modifierMetrics";

const cheese: ModifierGroup = {
  id: "mod-cheese",
  name: "Extra Cheese",
  min_select: 0,
  max_select: 3,
  position: 0,
  is_active: true,
  options: [
    { id: "o1", name: "Cheddar", price_delta_cents: 100, is_default: false, is_active: true, position: 0 },
    { id: "o2", name: "Mozzarella", price_delta_cents: 150, is_default: true, is_active: true, position: 1 },
    { id: "o3", name: "Swiss", price_delta_cents: 200, is_default: false, is_active: false, position: 2 },
  ],
  product_ids: ["p1", "p2"],
};

const spice: ModifierGroup = {
  id: "mod-spice",
  name: "Spice Level",
  min_select: 1,
  max_select: 1,
  position: 1,
  is_active: true,
  options: [
    { id: "s1", name: "Mild", price_delta_cents: 0, is_default: true, is_active: true, position: 0 },
    { id: "s2", name: "Hot", price_delta_cents: 0, is_default: false, is_active: true, position: 1 },
  ],
  product_ids: [],
};

const toppings: ModifierGroup = {
  id: "mod-top",
  name: "Toppings",
  min_select: 1,
  max_select: 4,
  position: 2,
  is_active: false,
  options: [
    { id: "t1", name: "Onion", price_delta_cents: 50, is_default: false, is_active: true, position: 0 },
  ],
  product_ids: ["p3"],
};

describe("modifier profile scoping", () => {
  it("fails closed when the profile is unavailable or modifiers are not applicable", () => {
    const caps = new Set(["menu_modifiers"]);
    expect(modifiersForActiveProfile([cheese], "restaurant", false, caps)).toEqual([]);
    expect(modifiersApplicable("grocery", caps)).toBe(false);
    expect(modifiersApplicable("electronics_wholesale", caps)).toBe(false);
    expect(modifiersApplicable("pharmacy", caps)).toBe(false);
    expect(modifiersApplicable("not-a-profile", caps)).toBe(false);
    expect(modifiersForActiveProfile([cheese], "grocery", true, caps)).toEqual([]);
  });

  it("requires menu_modifiers on food profiles", () => {
    expect(modifiersApplicable("restaurant", new Set())).toBe(false);
    expect(modifiersApplicable("cafe", new Set(["menu_modifiers"]))).toBe(true);
    expect(modifiersApplicable("quick_service", new Set(["menu_modifiers"]))).toBe(true);
    expect(modifiersForActiveProfile([cheese, spice], "restaurant", true, new Set(["menu_modifiers"]))).toHaveLength(2);
  });
});

describe("modifier filters and metrics", () => {
  it("derives type from min/max and filters by search, status, kind and assignment", () => {
    expect(modifierKind(cheese)).toBe("addon");
    expect(modifierKind(spice)).toBe("choice");
    expect(modifierKind(toppings)).toBe("multi");
    expect(activeOptionCount(cheese)).toBe(2);
    expect(assignedItemCount(spice)).toBe(0);

    expect(filterModifiers([cheese, spice, toppings], "cheese", EMPTY_MODIFIER_FILTERS).map((row) => row.id)).toEqual([
      "mod-cheese",
    ]);
    expect(filterModifiers([cheese, spice, toppings], "", { ...EMPTY_MODIFIER_FILTERS, activity: "inactive" }).map((row) => row.id)).toEqual([
      "mod-top",
    ]);
    expect(filterModifiers([cheese, spice, toppings], "", { ...EMPTY_MODIFIER_FILTERS, kind: "choice" }).map((row) => row.id)).toEqual([
      "mod-spice",
    ]);
    expect(filterModifiers([cheese, spice, toppings], "", { ...EMPTY_MODIFIER_FILTERS, items: "empty" }).map((row) => row.id)).toEqual([
      "mod-spice",
    ]);
  });

  it("validates drafts and parses currency precision", () => {
    expect(toCents("2.50")).toBe(250);
    expect(toCents("-1.00")).toBe(-100);
    expect(toCents("1.234")).toBeNull();
    expect(
      validateModifierDraft({
        name: "Milk",
        minSelect: "0",
        maxSelect: "1",
        options: [
          { name: "Whole", price: "0", is_default: true },
          { name: "Whole", price: "0.50", is_default: false },
        ],
      }),
    ).toMatch(/duplicate/i);
    expect(
      validateModifierDraft({
        name: "Milk",
        minSelect: "2",
        maxSelect: "1",
        options: [{ name: "Whole", price: "0", is_default: false }],
      }),
    ).toMatch(/cannot require more/i);
    expect(modifierPageCopy("cafe").subtitle).toMatch(/drink/i);
    expect(modifierPageCopy("quick_service").subtitle).toMatch(/meal/i);
  });
});

describe("modifier building blocks", () => {
  it("renders header, identity, type and status badges", () => {
    expect(
      renderToStaticMarkup(
        <ModifiersPageHeader
          title="Modifiers"
          subtitle="Manage item modifiers such as add-ons, extras and custom options for menu items."
          canAdd
          online
          onAdd={() => undefined}
        />,
      ),
    ).toContain("New Modifier");
    expect(renderToStaticMarkup(<ModifierRowIdentity group={cheese} />)).toContain("Extra Cheese");
    expect(renderToStaticMarkup(<ModifierTypeBadge kind="addon" />)).toContain("Add-on");
    expect(renderToStaticMarkup(<ModifierStatusBadge active />)).toContain("Active");
  });
});

describe("add-ons modal redesign", () => {
  it("returns field-level validation errors for names, limits and defaults", () => {
    const errors = validateModifierDraftFields({
      name: "",
      minSelect: "3",
      maxSelect: "1",
      options: [
        { name: "Extra cheese", price: "0", is_default: true },
        { name: "Extra cheese", price: "1.999", is_default: true },
      ],
    });
    expect(errors.name).toMatch(/name/i);
    expect(errors.maxSelect).toMatch(/cannot require more/i);
    expect(errors.optionNames?.[1]).toMatch(/duplicate/i);
    expect(errors.optionPrices?.[1]).toMatch(/prices/i);

    const defaults = validateModifierDraftFields({
      name: "Add-ons",
      minSelect: "0",
      maxSelect: "1",
      options: [
        { name: "A", price: "0", is_default: true },
        { name: "B", price: "0", is_default: true },
      ],
    });
    expect(defaults.defaults).toMatch(/default/i);
    expect(MODIFIER_OPTIONS_MAX).toBe(40);
  });

  it("renders modal chrome, group details, options and summary", () => {
    expect(
      renderToStaticMarkup(
        <AddonModalHeader title="Edit Add-ons" description="Options the cashier picks." onClose={() => undefined} />,
      ),
    ).toContain("Edit Add-ons");
    expect(
      renderToStaticMarkup(
        <AddonGroupDetails
          name="Add-ons"
          isActive
          minSelect="0"
          maxSelect="5"
          onNameChange={() => undefined}
          onActiveChange={() => undefined}
          onMinChange={() => undefined}
          onMaxChange={() => undefined}
        />,
      ),
    ).toContain("Group name");
    expect(
      renderToStaticMarkup(
        <AddonSelectionRules
          minSelect="0"
          maxSelect="5"
          onMinChange={() => undefined}
          onMaxChange={() => undefined}
        />,
      ),
    ).toContain("0 = optional");
    expect(
      renderToStaticMarkup(
        <AddonOptionsEditor
          options={[
            { name: "Extra cheese", price: "0.00", is_default: false },
            { name: "Extra sauce", price: "0.00", is_default: false },
          ]}
          currency="AED"
          onChange={() => undefined}
        />,
      ),
    ).toContain("Add Option");
    expect(
      renderToStaticMarkup(
        <AddonPriceSummary
          name="Add-ons"
          minSelect="0"
          maxSelect="5"
          options={[{ name: "Extra cheese", price: "1.00", is_default: true }]}
          currency="AED"
        />,
      ),
    ).toContain("Price change");
    expect(
      renderToStaticMarkup(
        <AddonValidationSummary errors={{ name: "Name the group, e.g. Milk or Size." }} />,
      ),
    ).toContain("Fix these before saving");
    expect(
      renderToStaticMarkup(
        <AddonModalFooter busy={false} canSave onCancel={() => undefined} onSave={() => undefined} />,
      ),
    ).toContain("Save changes");
  });
});
