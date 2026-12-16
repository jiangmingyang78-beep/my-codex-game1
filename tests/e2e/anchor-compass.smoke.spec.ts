import { expect, test } from "./browser-fixture";

test("Crafting the Anchor Compass displays a bearing to the Ridge Beacon", async ({ page }) => {
  test.setTimeout(90_000);
  const runKey = "emberwood-torch:run:v1";
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  const adventure = page.locator('[data-ocid="title.adventure_button"]');
  const compass = page.locator('[data-ocid="hud.anchor_compass"]');
  await page.goto("/");
  await adventure.click();
  await button("New Game").click();
  await expect(page.locator("canvas[data-test-webgl=ready]")).toBeVisible();
  await expect(compass).toHaveCount(0);
  await button("Pause").click();
  await button("Save progress").click();
  await expect.poll(() => page.evaluate((key) => localStorage.getItem(key), runKey)).not.toBeNull();
  const fixture = await page.evaluate((key) => {
    const save = JSON.parse(localStorage.getItem(key)!);
    Object.assign(save.state.hero, { x: 264, y: 408 });
    save.state.campLevel = 2;
    Object.assign(save.state.inventory, { ore: 1, ingot: 1, ember_dust: 1 });
    return JSON.stringify(save);
  }, runKey);
  await button("Return to title").click();
  await adventure.click();
  const chooser = page.waitForEvent("filechooser");
  await button("Import Save").click();
  await (await chooser).setFiles({
    name: "anchor-compass.json",
    mimeType: "application/json",
    buffer: Buffer.from(fixture),
  });
  await button("Replace Save").click();
  await expect(page.getByRole("status")).toHaveText(/Adventure save imported/);
  await button("Continue Game").click();
  await page.getByRole("button", { name: /^Campfire: craft(?: and upgrade)?$/i }).first().click();
  const crafting = page.getByRole("dialog", { name: "Campfire crafting" });
  await crafting.getByRole("searchbox").fill("Anchor Compass");
  await expect(crafting.getByRole("heading", { name: "Make an Anchor Compass" })).toBeVisible();
  await expect(crafting.getByText("Points toward the Ridge Beacon. Its glow strengthens as you approach.", { exact: true })).toBeVisible();
  await crafting.getByRole("button", { name: "Craft", exact: true }).click();
  await crafting.getByRole("button", { name: "Close", exact: true }).click();
  await expect(compass).toContainText(/Ridge Beacon · \d+ tiles/);
  await expect(compass.locator('[aria-hidden="true"]')).toHaveAttribute("style", /rotate\(.*deg\).*text-shadow/);
  await button("Pause").click();
  await page.getByText("Adventure milestones", { exact: true }).click();
  await expect(page.getByText("To do: Light the Ridge Beacon", { exact: true })).toBeVisible();
});
