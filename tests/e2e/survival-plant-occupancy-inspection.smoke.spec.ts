import { expect, test } from "./browser-fixture";

for (const blocked of [false, true]) {
  test(`F1 preserves the plant growth forecast (player on tile: ${blocked})`, async ({
    page,
  }) => {
    await page.goto("/");
    const start = page.locator('[data-ocid="title.survival_button"]');
    await start.click();
    await page.locator("#openWorld").click();
    await page.locator("#seedInput").fill("52");
    await page.locator("#createWorld").click();
    const coords = page.locator("#mapCoordinates");
    await expect(coords).toHaveText("5, 16");
    await page.locator("#saveFarm").click();
    await page.goto("/env.json");
    await page.evaluate((blocked) => {
      const key = Object.keys(localStorage).find((key) =>
        /^emberwood-survival-1:g\d+-52$/.test(key),
      );
      if (!key) throw new Error("Seed 52 fixture is missing");
      const run = JSON.parse(localStorage.getItem(key)!);
      run.survival.weather = { weatherId: "clear", remainingSec: 90 };
      run.survival.plants.push([
        "frost_pine", 5, blocked ? 16 : 17, 1, 0, 4, false, 0, 0, 1, 0, 0, false,
      ]);
      localStorage.setItem(key, JSON.stringify(run));
    }, blocked);
    await page.goto("/survival.html");
    await expect(coords).toHaveText("5, 16");
    const box = (await page.locator("#game").boundingBox())!;
    await page.mouse.move(
      box.x + box.width / 2,
      box.y + ((blocked ? 112 : 128) * box.height) / 224,
    );
    await page.keyboard.press("F1");
    const details = page.getByRole("complementary", { name: "World details" });
    await expect(details.getByRole("heading", { name: /Frost/ })).toBeVisible();
    await expect(
      details.getByText("Growth remaining", { exact: true }).locator("xpath=following-sibling::dd[1]"),
    ).toHaveText(blocked ? "Paused · needs clear space" : /^~\d+ s at current rate$/);
  });
}
