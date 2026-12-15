import { launchAdventure } from "./launch";
import { button, restore } from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";

test("Two seals direct the player to the last Campfire upgrade before the Beacon", async ({
  page,
}) => {
  await restore(page, {
    camp: 2,
    elapsed: 40,
    hero: { x: 264, y: 408 },
    inventory: { wood: 6, stone: 4, ingot: 1 },
    seals: ["old_mill_ember_seal", "summit_ember_seal"],
  });
  const objective = page.getByText(/^Objective:/).first();
  await expect(objective).toContainText("Ember Seal 2/2");
  await expect(objective).toContainText(
    "Upgrade the Campfire to Level 3 to open the Ridge Beacon gate",
  );

  await button(page, "Campfire: Craft").click();
  const modal = page.getByRole("dialog", { name: "Campfire crafting" });
  const recipe = modal.getByRole("listitem").filter({
    has: page.getByRole("heading", { name: "Upgrade Campfire to Level 3" }),
  });
  const craft = recipe.getByRole("button", { name: "Craft", exact: true });
  await expect(craft).toBeEnabled();
  await craft.click();
  await modal.getByRole("button", { name: "Close" }).click();
  await expect(objective).toContainText("Reach the east end of the ridge");
  await expect(objective).toContainText("Ember Seal 2/2");
  await button(page, "Pause").click();
  await button(page, "Save progress").click();
  await expect(
    page.getByRole("region", { name: "Pause menu" }).getByRole("status"),
  ).toHaveText("Progress saved.");
  await page.reload();
  await launchAdventure(page);
  await button(page, "Continue Game").click();
  await expect(objective).toContainText("Reach the east end of the ridge");
});
