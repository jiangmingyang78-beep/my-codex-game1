import { launchAdventure } from "./launch";
import { button, restore } from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";

const description =
  "A short blade reforged from scrap with charcoal. While carried, adds 2 attack damage.";

test("Adventure shows the Blade bonus in the carried tooltip and the campfire recipe", async ({
  page,
}) => {
  await restore(page, {
    camp: 2,
    hero: { x: 264, y: 408 },
    inventory: { iron_blade: 1, iron_scrap: 3, charcoal: 2 },
  });
  const badge = button(page, "Charcoal-Tempered Blade");
  await expect(badge).toBeVisible();
  await badge.focus();
  const tooltip = page.getByRole("tooltip").filter({
    hasText: "Charcoal-Tempered Blade",
  });
  await expect(tooltip).toBeVisible();
  await expect(tooltip).toContainText(description, { timeout: 2500 });
  await expect(tooltip).not.toContainText(/cut through frost armor/i);

  await button(page, "Campfire: Craft").click();
  const panel = page.getByRole("dialog", { name: "Campfire crafting" });
  await panel.getByRole("searchbox").fill("Charcoal-Tempered Blade");
  const recipe = panel.getByRole("listitem").filter({
    has: page.getByRole("heading", {
      name: /Forge a Charcoal-Tempered Blade/,
    }),
  });
  await expect(recipe).toContainText(description);
});

test("Eternal equipment offers describe the same attack bonus", async ({
  page,
}) => {
  await page.goto("/");
  await launchAdventure(page);
  await page.locator('[data-ocid="title.eternal_button"]').click();
  const offer = page
    .getByRole("region", { name: "Eternal Mode loadout" })
    .getByRole("button", { name: /Charcoal-Tempered Blade/ });
  await expect(offer).toBeVisible();
  await expect(offer).toHaveAttribute("title", description, { timeout: 2500 });
  await offer.click();
  await expect(offer).toHaveAttribute("aria-pressed", "true");
});
