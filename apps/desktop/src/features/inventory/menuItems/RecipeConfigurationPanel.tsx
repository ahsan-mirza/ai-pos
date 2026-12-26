/** Recipe association and prepared-item consumption mode. Business Pro owns this setting. */
export function RecipeConfigurationPanel({
  sellWithoutRecipe,
}: {
  sellWithoutRecipe: boolean;
}) {
  return (
    <fieldset id="product-section-recipe" className="sm:col-span-2 scroll-mt-4">
      <legend className="text-sm font-medium">Ingredient & Recipe Settings</legend>
      <p className="mt-2 text-sm font-medium">
        {sellWithoutRecipe ? "Prepared item — no recipe consumption" : "Recipe required for POS sale"}
      </p>
      <p className="mt-1 text-xs text-zinc-500">
        The ingredient requirement is set on the menu item in Business Pro. This register cannot change it.
      </p>
      {sellWithoutRecipe ? (
        <p className="mt-2 text-xs text-zinc-500">
          This item bypasses recipe ingredient consumption. An existing recipe stays saved and is not used on new orders
          while this is on.
        </p>
      ) : (
        <p className="mt-2 text-xs text-zinc-500">
          Raw ingredients stay on the Recipes tab. Portions share that recipe.
        </p>
      )}
    </fieldset>
  );
}
