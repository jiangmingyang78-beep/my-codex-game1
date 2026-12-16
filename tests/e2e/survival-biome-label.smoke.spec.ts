import { expect, test } from "./browser-fixture";

test("Survival HUD labels follow the active site's biome after loading", async ({
  page,
}) => {
  const slot = "emberwood-survival-1:g6-42";
  const url = "/survival.html";
  await page.clock.install();
  await page.goto(url);
  await page.locator("#openWorld").click();
  await page.locator("#seedInput").fill("42");
  await page.locator("#createWorld").click();
  await expect(page.locator("#mapCoordinates")).toHaveText("5, 16");
  await page.locator("#saveFarm").click();

  for (const [x, y, name] of [
    [51, -23, "Willowbraid Delta"],
    [-19, -73, "Lamploom Hollows"],
    [-48, -81, "Glasswind Ridge"],
  ] as const) {
    await page.goto("/env.json");
    await page.evaluate(
      ({ slot, x, y }) => {
        const saved = localStorage.getItem(slot);
        if (!saved) throw new Error("Missing temporary Seed 42 save");
        const world = JSON.parse(saved);
        Object.assign(world.hero, { x: x * 16 + 8, y: y * 16 + 8 });
        localStorage.setItem(slot, JSON.stringify(world));
      },
      { slot, x, y },
    );
    await page.goto(url);
    await expect(page.locator("#mapCoordinates")).toHaveText(`${x}, ${y}`);
    await expect(page.locator("#zone")).toHaveText(name);
    // An unchanged player position remains in the same named biome.
    await page.clock.runFor(400);
    await expect(page.locator("#zone")).toHaveText(name);
  }
});
