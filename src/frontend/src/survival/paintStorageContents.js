import { itemIcon } from "./itemSprites.js";
import { paintPackMarkup } from "./paintPackMarkup.js";

export function paintStorageContents(chest, stock, stockLabels) {
  paintPackMarkup(
    chest,
    Object.entries(stock)
      .filter(([, count]) => count > 0)
      .map(
        ([id, count]) =>
          `<button type="button" data-storage-item="${id}" data-lookup-item="${id}">${itemIcon(id)} ${stockLabels[id]} ×${count}</button>`,
      )
      .join(""),
  );
}
