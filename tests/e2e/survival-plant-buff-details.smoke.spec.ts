import { expect, test } from "./browser-fixture";

const slot = "emberwood-survival-1:g6-52";

for (const weather of ["clear", "ember_rain"] as const) {
  test(`F1 shows temporary plant boosts accurately in ${weather}`, async ({ page }) => {
    test.setTimeout(75_000);
    await page.clock.install();
    await page.goto("/survival.html");
    await page.locator("#openWorld").click();
    await page.locator("#seedInput").fill("52");
    await page.locator("#createWorld").click();
    const coords = page.locator("#mapCoordinates");
    await expect(coords).toHaveText("5, 16");
    await page.locator("#saveFarm").click();
    await page.goto("/env.json");
    await page.evaluate(({ slot, weather }) => {
      const save = JSON.parse(localStorage.getItem(slot)!);
      save.survival.weather = { weatherId: weather, remainingSec: 90 };
      save.survival.peacefulNight = true;
      save.survival.plants.push([
        "frost_pine", 5, 17, 0, 0, 4, false, 5, 8, 1.8, 0, 0, false,
      ]);
      localStorage.setItem(slot, JSON.stringify(save));
    }, { slot, weather });
    await page.goto("/survival.html");
    await expect(coords).toHaveText("5, 16");
    await page.clock.pauseAt(await page.evaluate(() => Date.now() + 500));
    const box = (await page.locator("#game").boundingBox())!;
    await page.mouse.move(
      box.x + box.width / 2,
      box.y + (128 * box.height) / 224,
    );
    await page.keyboard.press("F1");
    await page.clock.runFor(300);
    const panel = page.getByRole("complementary", { name: "World details" });
    await expect(panel.getByRole("heading", { name: /Frost/ })).toBeVisible();
    const row = (label: string) =>
      panel.getByText(label, { exact: true }).locator("xpath=following-sibling::dd[1]");
    const water = row("Water");
    const fertilizer = row("Fertilizer");

    if (weather === "clear")
      await expect(water).toHaveText(/^×1\.35 · [1-5] s left$/);
    else
      await expect(water).toHaveText("×1.35 · Watered by weather");
    await expect(fertilizer).toHaveText(/^×1\.8 · \d+ s left$/);
    await page.clock.runFor(5_600);
    if (weather === "clear")
      await expect(water).toHaveText("×1 · Dry");
    else
      await expect(water).toHaveText("×1.35 · Watered by weather");
    await page.clock.runFor(3_000);
    await expect(fertilizer).toHaveText("×1");
    await page.keyboard.press("Escape");
    await page.clock.resume();
    await page.locator("#saveFarm").click();
    const plant = await page.evaluate((slot) => {
      const { survival } = JSON.parse(localStorage.getItem(slot)!);
      return survival.plants.find(([id, x, y]: [string, number, number]) =>
        id === "frost_pine" && x === 5 && y === 17,
      );
    }, slot);
    expect(plant.slice(8, 10)).toEqual([0, 1]);
    expect(plant[7]).toBe(weather === "clear" ? 0 : 60);
    expect(plant[3]).toBeLessThan(2);
    expect(plant[4]).toBeGreaterThan(0);
  });
}

test("F1 distinguishes expiring frost protection from fire warmth in a blizzard", async ({
  page,
}) => {
  await page.goto("/survival.html");
  await page.locator("#openWorld").click();
  await page.locator("#seedInput").fill("52");
  await page.locator("#createWorld").click();
  await expect(page.locator("#mapCoordinates")).toHaveText("5, 16");
  await page.locator("#saveFarm").click();
  await page.goto("/env.json");
  await page.evaluate((key) => {
    const save = JSON.parse(localStorage.getItem(key)!);
    const world = save.survival;
    world.weather = { weatherId: "blizzard", remainingSec: 90 };
    world.fuel = 0;
    world.peacefulNight = true;
    world.stock["cailiao-0001"] = 8;
    world.plants.push([
      "frost_pine",
      5,
      17,
      0,
      0,
      4,
      false,
      0,
      0,
      1,
      4,
      0,
      false,
    ]);
    localStorage.setItem(key, JSON.stringify(save));
  }, slot);
  await page.goto("/survival.html");
  await expect(page.locator("#mapCoordinates")).toHaveText("5, 16");
  const box = (await page.locator("#game").boundingBox())!;
  const point = {
    x: box.x + box.width / 2,
    y: box.y + (128 * box.height) / 224,
  };
  const panel = page.getByRole("complementary", { name: "World details" });
  const warmth = panel
    .getByText("Warmth", { exact: true })
    .locator("xpath=following-sibling::dd[1]");
  const inspect = async () => {
    await page.mouse.move(point.x, point.y);
    await page.keyboard.press("F1");
    await expect(panel.getByRole("heading", { name: /Frost/ })).toBeVisible();
  };
  await inspect();
  await expect(warmth).toHaveText(/^×1\.35 · Frost protection: [1-4] s left$/);
  await expect(warmth).toHaveText("×1", { timeout: 45_000 });
  await page.keyboard.press("Escape");
  await page.locator("#openTech").click();
  await page.locator('#hearthControls button[data-fuel="wood"]').click();
  await page.locator("#closeTech").click();
  await inspect();
  await expect(warmth).toHaveText("×1.35 · Protected by nearby heat");
});
