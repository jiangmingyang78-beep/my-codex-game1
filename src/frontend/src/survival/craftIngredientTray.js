import { itemIcon } from "./itemSprites.js";
import { paintPackMarkup } from "./paintPackMarkup.js";

export function paintCraftIngredientTray(
  tray,
  id,
  count,
  recipes,
  stockLabels,
  stock,
) {
  paintPackMarkup(
    tray,
    id
      ? Object.entries(recipes[id].cost)
          .map(([item, perRecipe]) => {
            const need = perRecipe * count;
            const missing = Math.max(0, need - stock[item]);
            return `<li class="craft-slot${missing ? " craft-slot-missing" : ""}" data-lookup-item="${item}" aria-label="${stockLabels[item]}, need ${need}, missing ${missing}">${itemIcon(item)}<span>${stockLabels[item]} ×${need}</span>${missing ? `<b>−${missing}</b>` : ""}</li>`;
          })
          .join("")
      : "",
  );
}
