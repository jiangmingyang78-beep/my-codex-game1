import { expect, test } from "./browser-fixture";

for (const [weather, initialWater, moisture] of [
  ["ember_rain", 0, "Weather keeps soil moist"],
  ["clear", 25, /^Watered · \d+ s$/],
  ["clear", 0, "Dry"],
] as const) {
  test(`Wheat F1 distinguishes weather watering from stored soil moisture: ${weather}, ${initialWater}`, async ({
    page,
  }) => {
    await page.goto("/survival.html");
    await page.locator("#openWorld").click();
    await page.locator("#seedInput").fill("52");
    await page.locator("#createWorld").click();
    await expect(page.locator("#mapCoordinates")).toHaveText("5, 16");
    await page.locator("#saveFarm").click();
    await page.goto("/env.json");
    const key = await page.evaluate(
      ({ weather, initialWater }) => {
        const slot = Object.keys(localStorage).find((k) =>
          /^emberwood-survival-1:g\d+-52$/.test(k),
        );
        if (!slot) throw new Error("Expected disposable Survival world");
        const save = JSON.parse(localStorage.getItem(slot)!);
        save.survival.age = 20;
        save.survival.weather = { weatherId: weather, remainingSec: 70 };
        save.survival.plots["804"] = {
          crop: "zuowu-0001",
          growth: 0,
          water: initialWater,
        };
        localStorage.setItem(slot, JSON.stringify(save));
        return slot;
      },
      { weather, initialWater },
    );
    await page.goto("/survival.html");
    await expect(page.locator("#mapCoordinates")).toHaveText("5, 16");
    const game = (await page.locator("#game").boundingBox())!;
    await page.mouse.move(
      game.x + (176 * game.width) / 384,
      game.y + game.height / 2,
    );
    await page.keyboard.press("F1");
    const details = page.getByRole("complementary", { name: "World details" });
    await expect(details).toContainText("Wheat Plant");
    const line = (label: string) =>
      details
        .locator("dt", { hasText: new RegExp(`^${label}$`) })
        .locator("xpath=following-sibling::dd[1]");
    await expect(line("Moisture")).toHaveText(moisture);
    await expect(line("Weather")).toContainText(
      weather === "ember_rain" ? "Ashen Sleet" : "Clear",
    );
    await expect(line("Growth remaining")).toHaveText(
      moisture === "Dry" ? "Paused" : /^~\d+ s at current rate$/,
    );

    const checkpoint = async () => {
      await page.locator("#saveFarm").click();
      return page.evaluate(
        (key) => JSON.parse(localStorage.getItem(key)!).survival.plots["804"],
        key,
      );
    };
    if (weather === "ember_rain") {
      await expect
        .poll(checkpoint)
        .toMatchObject({ water: 12, growth: expect.any(Number) });
      await expect
        .poll(async () => (await checkpoint()).growth)
        .toBeGreaterThan(0);
      await expect(line("Moisture")).toHaveText(moisture);
    } else if (initialWater > 0) {
      await expect
        .poll(async () => (await checkpoint()).water)
        .toBeLessThan(initialWater);
      expect((await checkpoint()).growth).toBeGreaterThan(0);
    } else {
      expect(await checkpoint()).toMatchObject({ growth: 0, water: 0 });
    }
  });
}
