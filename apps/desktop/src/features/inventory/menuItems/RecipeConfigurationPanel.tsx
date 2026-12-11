/** Recipe association and prepared-item consumption mode. Ingredient lines stay on the Recipes tab. */
export function RecipeConfigurationPanel({
  editing,
  sellWithoutRecipe,
  onChange,
}: {
  editing: boolean;
  sellWithoutRecipe: boolean;
  onChange: (sellWithoutRecipe: boolean) => void;
}) {
  return (
    <fieldset id="product-section-recipe" className="sm:col-span-2 scroll-mt-4">
      <legend className="text-sm font-medium">Ingredient & Recipe Settings</legend>
      <label className="mt-2 flex items-start gap-2 text-sm">
        <input
          type="checkbox"
          className="mt-1 h-5 w-5"
          role="switch"
          aria-checked={sellWithoutRecipe}
          checked={sellWithoutRecipe}
          onChange={(event) => {
            const next = event.target.checked;
            if (editing && next !== sellWithoutRecipe) {
              const confirmed = window.confirm(
                next
                  ? "Future orders will sell this item without using its recipe. Saved tickets and sales stay as they are."
                  : "Future orders will require this item's recipe. Saved tickets and sales stay as they are.",
              );
              if (!confirmed) return;
            }
            onChange(next);
          }}
        />
        <span>
          <span className="font-medium">Sell without recipe / ingredient consumption</span>
          <span className="mt-1 block text-xs text-zinc-500">
            Enable this for items that are already prepared or whose raw ingredients are managed separately. These items
            can be sold without recipe validation or raw-ingredient deduction.
          </span>
          <span className="mt-1 block text-xs font-medium">
            {sellWithoutRecipe ? "Prepared item — no recipe consumption" : "Recipe required for POS sale"}
          </span>
        </span>
      </label>
      {sellWithoutRecipe ? (
        <p className="mt-2 text-xs text-zinc-500">
          This item bypasses recipe ingredient consumption. An existing recipe stays saved and is not used on new orders
          while this is on.
        </p>
      ) : (
        <p className="mt-2 text-xs text-zinc-500">
          Add the raw ingredients on the Recipes tab. Portions share that recipe. The recipe stays in place if you later
          turn this on.
        </p>
      )}
    </fieldset>
  );
}
