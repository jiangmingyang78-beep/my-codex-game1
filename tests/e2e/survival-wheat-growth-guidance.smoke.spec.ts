import { expect, test } from "./browser-fixture";

for (const [scenario, age, water, growth, weather, nextStep] of [
  ["dry daylight", 20, 0, 7, "clear", "Use the Watering Can on this plot."],
  ["dry night", 164, 0, 7, "clear", "Water the soil, then wait for daylight."],
  ["wet night", 164, 25, 7, "clear", "Wait for daylight."],
  ["weather-watered night", 164, 0, 7, "ember_rain", "Wait for daylight."],
  ["wet daylight", 20, 25, 7, "clear", null],
  ["ripe dry night", 164, 0, 24, "clear", null],
] as const) {
  test(`wheat F1 shows the next action only when needed: ${scenario}`, async ({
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
      ({ age, water, growth, weather }) => {
        const slot = Object.keys(localStorage).find((key) =>
          /^emberwood-survival-1:g\d+-52$/.test(key),
        );
        if (!slot) throw new Error("Disposable seed 52 save is missing");
        const save = JSON.parse(localStorage.getItem(slot) ?? "null");
        save.survival.age = age;
        save.survival.weather = { weatherId: weather, remainingSec: 70 };
        save.survival.plots["804"] = { crop: "zuowu-0001", water, growth };
        localStorage.setItem(slot, JSON.stringify(save));
        return slot;
      },
      { age, water, growth, weather },
    );
    await page.goto("/survival.html");
    await expect(page.locator("#mapCoordinates")).toHaveText("5, 16");
    const canvas = await page.locator("#game").boundingBox();
    if (!canvas) throw new Error("Survival canvas is missing");
    const point = {
      x: canvas.x + (176 * canvas.width) / 384,
      y: canvas.y + canvas.height / 2,
    };
    await page.mouse.move(point.x, point.y);
    await page.keyboard.press("F1");
    const details = page.getByRole("complementary", { name: "World details" });
    await expect(details).toContainText("Wheat Plant");
    const line = (label: string) =>
      details
        .locator("dt", { hasText: new RegExp(`^${label}$`) })
        .locator("xpath=following-sibling::dd[1]");
    await expect(line("Daylight")).toHaveText(
      age === 20 ? "Daylight" : "Night",
    );
    await expect(line("Growth remaining")).toHaveText(
      growth === 24
        ? "Ready to harvest"
        : nextStep
          ? "Paused"
          : /^~\d+ s at current rate$/,
    );
    if (nextStep) await expect(line("Next step")).toHaveText(nextStep);
    else await expect(line("Next step")).toHaveCount(0);

    const checkpoint = async () => {
      await page.locator("#saveFarm").click();
      return page.evaluate((key) => {
        const state = JSON.parse(localStorage.getItem(key) ?? "null").survival;
        return {
          growth: state.plots["804"].growth,
          water: state.stock["cailiao-0005"],
        };
      }, key);
    };
    await page.keyboard.press("Escape");
    if (nextStep || growth === 24) {
      expect(await checkpoint()).toEqual({ growth, water: 6 });
    }
    if (scenario === "dry daylight") {
      await page
        .locator("#quickSlots")
        .getByRole("button", { name: /Watering Can/ })
        .click();
      await page.mouse.click(point.x, point.y);
      await expect
        .poll(async () => (await checkpoint()).growth)
        .toBeGreaterThan(growth);
      expect((await checkpoint()).water).toBe(5);
      await page.mouse.move(point.x, point.y);
      await page.keyboard.press("F1");
      await expect(line("Next step")).toHaveCount(0);
      await expect(line("Growth remaining")).toHaveText(
        /^~\d+ s at current rate$/,
      );
    }
  });
}
