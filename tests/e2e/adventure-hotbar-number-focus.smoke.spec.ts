import { button, restore } from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";

test("A number shortcut keeps keyboard navigation after the focused slot runs out", async ({
  page,
}) => {
  await restore(page, {
    hero: { hunger: 35 },
    inventory: {
      berry: 1,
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
  await page.keyboard.down("1");
  try {
    await expect(berries).toBeDisabled();
  } finally {
    await page.keyboard.up("1");
  }
  await expect(ration).toBeFocused();
  await expect(ration).toHaveAccessibleName(/quantity 1$/);
  await page.keyboard.down("2");
  try {
    await expect(ration).toBeDisabled();
  } finally {
    await page.keyboard.up("2");
  }
  await expect(button(page, "Pause")).toBeFocused();
});

test("A number shortcut on another slot does not move the current focus", async ({
  page,
}) => {
  await restore(page, {
    hero: { hunger: 35 },
    inventory: { berry: 1, ration: 1 },
  });
  const berries = button(page, /^Quick slot 1: Red Berries, quantity/);
  const ration = button(page, /^Quick slot 2: .*quantity/);
  await ration.focus();
  await page.keyboard.down("1");
  try {
    await expect(berries).toBeDisabled();
  } finally {
    await page.keyboard.up("1");
  }
  await expect(ration).toBeFocused();
  await expect(ration).toHaveAccessibleName(/quantity 1$/);
});
