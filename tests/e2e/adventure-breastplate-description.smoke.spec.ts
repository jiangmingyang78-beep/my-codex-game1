import { launchAdventure } from "./launch";
import { button, restore } from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";

const description =
  "While carried, adds 2 maximum Health and reduces enemy damage by 1 (minimum 1 before other modifiers). No protection from hunger, darkness, or burning.";

test("Adventure describes what the Breastplate protects against", async ({
  page,
}) => {
  await restore(page, {
    camp: 3,
    hero: { x: 264, y: 408 },
    inventory: { iron_armor: 1, ingot: 2, fiber: 2 },
  });
  const badge = button(page, "Wrought-Iron Breastplate");
  await expect(badge).toBeVisible({ timeout: 18_000 });
  await badge.focus();
  await expect(page.getByRole("tooltip")).toContainText(description, {
    timeout: 3500,
  });
  await button(page, "Campfire: Craft").click();
  const panel = page.getByRole("dialog", { name: "Campfire crafting" });
  await panel.getByRole("searchbox").fill("Wrought-Iron Breastplate");
  const recipe = panel.getByRole("listitem").filter({
    has: page.getByRole("heading", {
      name: /Forge a Wrought-Iron Breastplate/,
    }),
  });
  await expect(recipe).toContainText(description);
});

test("Eternal offers the same Breastplate protection description", async ({
  page,
}) => {
  await page.goto("/");
  await launchAdventure(page);
  await page.locator('[data-ocid="title.eternal_button"]').click();
  const offer = page.getByRole("button", { name: /Wrought-Iron Breastplate/ });
  await expect(offer).toHaveAttribute("title", description, {
    timeout: 12_000,
  });
});

for (const equipped of [false, true]) {
  test(`Old Mill Ash Wolf first hit leaves ${equipped ? "4.6 Health with" : "3.6 Health without"} the Breastplate`, async ({
    page,
  }) => {
    await restore(page, {
      camp: 3,
      elapsed: 20,
      weather: "clear",
      hero: { x: 1384, y: 248, hp: 6, light: 60, hunger: 100 },
      inventory: { iron_armor: equipped ? 1 : 0, iron_buckler: 0 },
    });
    const health = page
      .locator("[data-hud-stat-label]")
      .filter({ hasText: /^Health / });
    await expect(health).toHaveText(equipped ? "Health 4.6" : "Health 3.6", {
      timeout: 15_000,
    });
  });
}
