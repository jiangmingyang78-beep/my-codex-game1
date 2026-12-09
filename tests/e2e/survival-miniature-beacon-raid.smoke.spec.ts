import { expect, test } from "./browser-fixture";

for (const inRange of [true, false]) {
  test(`Miniature Beacon describes the existing raid limit: ${inRange ? "inside" : "outside"}`, async ({
    page,
  }) => {
    test.setTimeout(75_000);
    await page.clock.install();
    await page.goto("/survival.html");
    await page.locator("#openWorld").click();
    await page.locator("#seedInput").fill("52");
    await page.locator("#createWorld").click();
    await expect(page.locator("#mapCoordinates")).toHaveText("5, 16");
    await page.locator("#saveFarm").click();
    await page.goto("/env.json");
    const key = await page.evaluate((inRange) => {
      const key = Object.keys(localStorage).find((entry) =>
        /^emberwood-survival-1:g\d+-52$/.test(entry),
      );
      if (!key) throw new Error("Missing disposable seed 52 world.");
      const file = JSON.parse(localStorage.getItem(key) ?? "null");
      const state = file.survival;
      state.age = 154;
      state.winterDay = 1;
      state.dawnWeatherShift = 0;
      state.peacefulNight = false;
      state.cozyMode = false;
      state.weather = { weatherId: "clear", remainingSec: 80 };
      state.raid = {
        day: 1,
        stage: "waiting",
        warning: 0,
        budget: 0,
        remaining: 0,
        retryAt: 0,
      };
      const cell = 16 * 50 + (inRange ? 4 : 26);
      state.builds[cell] = "jianzhu-0011";
      localStorage.setItem(key, JSON.stringify(file));
      return key;
    }, inRange);
    await page.goto("/survival.html");
    await expect(page.locator("#mapCoordinates")).toHaveText("5, 16");
    const beacon = page.locator("#beaconStatus");
    if (inRange) {
      await expect(beacon).toBeVisible();
      const canvas = await page.locator("#game").boundingBox();
      if (!canvas) throw new Error("Missing Survival game canvas.");
      await page.mouse.move(
        canvas.x + (176 * canvas.width) / 384,
        canvas.y + canvas.height / 2,
      );
      await page.keyboard.press("F1");
      const details = page.getByRole("complementary", {
        name: "World details",
      });
      await expect(details).toContainText("Miniature Beacon");
      await expect(details).toContainText("Light radius");
      await expect(details).toContainText("8.8 tiles");
      await expect(details).toContainText("Raid protection");
      await expect(details).toContainText(
        "18 tiles · Stay in range when the raid arrives to limit it to 1 raider.",
      );
      await page.keyboard.press("Escape");
    } else {
      await expect(beacon).toBeHidden();
    }
    // Seed 52's first raid arrives shortly after the saved age of 154 seconds.
    await page.clock.runFor(12_000);
    const budget = await page.evaluate((slot) => {
      document.querySelector<HTMLButtonElement>("#saveFarm")!.click();
      return JSON.parse(localStorage.getItem(slot)!).survival.raid.budget;
    }, key);
    expect(budget).toBe(inRange ? 1 : 3);
  });
}
