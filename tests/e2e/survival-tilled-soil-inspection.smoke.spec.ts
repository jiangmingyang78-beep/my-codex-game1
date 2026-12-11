import { expect, test } from "./browser-fixture";

for (const hasSeeds of [true, false]) {
  test(`F1 explains how to sow tilled soil (seeds in pack: ${hasSeeds})`, async ({
    page,
  }) => {
    await page.goto("/");
    await page.locator('[data-ocid="title.survival_button"]').click();
    await page.locator("#openWorld").click();
    await page.locator("#seedInput").fill("52");
    await page.locator("#createWorld").click();
    await expect(page.locator("#mapCoordinates")).toHaveText("5, 16");
    const canvas = page.locator("#game");
    const point = async () => {
      const bounds = await canvas.boundingBox();
      if (!bounds) throw new Error("Survival canvas is missing");
      return {
        x: bounds.x + (176 * bounds.width) / 384,
        y: bounds.y + bounds.height / 2,
      };
    };
    const at = await point();
    await page.mouse.click(at.x, at.y, { button: "right" });
    await expect(page.locator("#message")).toContainText("Soil tilled");
    await page.locator("#saveFarm").click();
    const key = await page.evaluate(() => {
      const key = Object.keys(localStorage).find((key) =>
        /^emberwood-survival-1:g\d+-52$/.test(key),
      );
      if (!key) throw new Error("Disposable seed 52 save is missing");
      return key;
    });
    const stockAndPlot = () =>
      page.evaluate((key) => {
        const { survival } = JSON.parse(localStorage.getItem(key) ?? "null");
        return {
          seeds: survival.stock["cailiao-0004"],
          crop: survival.plots["804"].crop,
        };
      }, key);
    if (!hasSeeds) {
      await page.goto("/env.json");
      await page.evaluate((key) => {
        const save = JSON.parse(localStorage.getItem(key) ?? "null");
        save.survival.stock["cailiao-0004"] = 0;
        localStorage.setItem(key, JSON.stringify(save));
      }, key);
      await page.goto("/survival.html");
      await expect(page.locator("#mapCoordinates")).toHaveText("5, 16");
    }

    const before = await stockAndPlot();
    expect(before.crop).toBeNull();
    expect(before.seeds > 0).toBe(hasSeeds);
    const inspectAt = await point();
    await page.mouse.move(inspectAt.x, inspectAt.y);
    await page.keyboard.press("F1");
    const details = page.getByRole("complementary", { name: "World details" });
    await expect(details.getByRole("heading")).toHaveText("Tilled soil");
    await expect(details.locator("dd")).toHaveText([
      String(before.seeds),
      hasSeeds ? "Use Hand on this plot to plant 1 Seed." : "Find Seeds before planting.",
    ]);
    await page.keyboard.press("Escape");
    await page.locator("#saveFarm").click();
    expect(await stockAndPlot()).toEqual(before);

    await page.mouse.click(inspectAt.x, inspectAt.y);
    await page.locator("#saveFarm").click();
    expect(await stockAndPlot()).toEqual(
      hasSeeds ? { seeds: before.seeds - 1, crop: "zuowu-0001" } : before,
    );
    if (hasSeeds) {
      await page.mouse.move(inspectAt.x, inspectAt.y);
      await page.keyboard.press("F1");
      await expect(details.getByRole("heading")).toHaveText("Wheat Plant");
    }
  });
}
