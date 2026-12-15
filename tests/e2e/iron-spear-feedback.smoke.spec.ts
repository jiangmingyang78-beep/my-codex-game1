import { launchAdventure } from "./launch";
import { button, restore } from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";

const copy =
  "While carried, sets base attack damage to 2 and attack range to 1.75 tiles. Hero and equipment damage bonuses still apply.";

test("Adventure Iron Spear tooltip describes base rather than final damage", async ({
  page,
}) => {
  await restore(page, { inventory: { iron_spear: 1, iron_blade: 1 } });
  const spear = button(page, "Iron Spear");
  await spear.focus();
  await expect(spear).toHaveAccessibleDescription(
    new RegExp(copy.replaceAll(".", "\\.")),
  );
  await expect(
    page.getByRole("tooltip").filter({ hasText: copy }),
  ).toBeVisible();
  await expect(button(page, "Charcoal-Tempered Blade")).toBeVisible();
});

test("Eternal preparation shows the same Iron Spear rule", async ({ page }) => {
  await page.goto("/");
  await launchAdventure(page);
  await page.locator('[data-ocid="title.eternal_button"]').click();
  const loadout = page.getByRole("region", { name: "Eternal Mode loadout" });
  const spear = loadout.getByRole("button", { name: /^Iron Spear\b/ });
  await expect(spear).toBeVisible();
  await expect(spear).toHaveAttribute("title", copy);
});
