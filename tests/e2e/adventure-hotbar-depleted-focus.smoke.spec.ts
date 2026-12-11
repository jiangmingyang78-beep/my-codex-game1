import { button, restore } from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";

test("Consuming the last item with the keyboard moves focus to the next usable slot", async ({
  page,
}) => {
  await restore(page, {
    hero: { hunger: 35 },
    inventory: {
      berry: 2,
      ration: 1,
      warm_stew: 0,
      bandage: 0,
      roast_meat: 0,
      herb_salve: 0,
      resin_torch: 0,
      raw_meat: 0,
      herb: 0,
    },
  });
  const berries = button(page, /^Quick slot 1: Red Berries, quantity/);
  const ration = button(page, /^Quick slot 2: .*quantity/);
  await berries.focus();
  await page.keyboard.press("Enter");
  await expect(berries).toHaveAccessibleName(/quantity 1/);
  await expect(berries).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(berries).toBeDisabled();
  await expect(ration).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(ration).toBeDisabled();
  await expect(button(page, "Pause")).toBeFocused();
});

test("A refused use of one item does not move keyboard focus", async ({
  page,
}) => {
  await restore(page, { hero: { hp: 6 }, inventory: { bandage: 1 } });
  const bandage = button(page, /Quick slot 4: Bandage, quantity 1/);
  await bandage.focus();
  await page.keyboard.press("Enter");
  await expect(bandage).toBeEnabled();
  await expect(bandage).toBeFocused();
});
