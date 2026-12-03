import { expect, test } from "./browser-fixture";

test("generation-six saves restore folklore weather in the live Survival HUD", async ({ page }) => {
  const title = page.locator('[data-ocid="title.survival_button"]');
  await page.goto("/");
  await title.click();
  await page.locator("#openWorld").click();
  await page.locator("#seedInput").fill("52");
  await page.locator("#createWorld").click();
  await expect(page.locator("#worldSeed")).toHaveText("Seeds 52");
  await page.locator("#saveFarm").click();
  await page.goto("/");
  const key = "emberwood-survival-1:g6-52";
  await page.evaluate((slot) => {
    const save = JSON.parse(localStorage.getItem(slot)!);
    if (save.survival.generationVersion !== 6) throw new Error("The world is not generation six.");
    save.survival.age = 3;
    save.survival.myth.activeWeather = { id: "kitsune_sunshower", endsAtAgeSec: 60 };
    localStorage.setItem(slot, JSON.stringify(save));
  }, key);
  await title.click();
  await expect(page.locator("#weatherLabel")).toHaveText("Fox Wedding Sunshower");
  await page.locator("#saveFarm").click();
  const saved = await page.evaluate((slot) => JSON.parse(localStorage.getItem(slot)!).survival, key);
  expect(saved.myth.activeWeather).toEqual({ id: "kitsune_sunshower", endsAtAgeSec: 60 });
});
