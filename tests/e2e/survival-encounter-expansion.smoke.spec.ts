import type { Page } from "@playwright/test";
import { expect, test } from "./browser-fixture";

async function startSurvival(page: Page) {
  await page.goto("/");
  await page.locator('[data-ocid="title.survival_button"]').click();
  await expect(page.locator("#openWorld")).toBeVisible();
}

test("Excavating a waystation requires a copper pick and persists once across reload", async ({
  page,
}) => {
  await startSurvival(page);
  await page.locator("#openWorld").click();
  await page.locator("#seedInput").fill("42");
  await page.locator("#createWorld").click();
  await expect(page.locator("#worldSeed")).toContainText("42");
  await page.locator("#saveFarm").click();

  // Start the next session on the waystation tile for this fixed seed.
  await page.goto("/");
  const key = await page.evaluate(() => {
    const key = Object.keys(localStorage).find(
      (entry) => entry.includes("emberwood-survival-1") && entry.endsWith("-42"),
    );
    if (!key) throw new Error("Missing seed 42 checkpoint");
    const save = JSON.parse(localStorage.getItem(key)!);
    save.hero.x = 26 * 16 + 8;
    save.hero.y = -52 * 16 + 8;
    localStorage.setItem(key, JSON.stringify(save));
    return key;
  });

  const site = "buried_waystation@0,-2";
  const option = page.locator(`#landmarkTarget option[value="${site}"]`);
  const message = page.locator("#message");
  const readSave = () =>
    page.evaluate((key) => JSON.parse(localStorage.getItem(key)!).survival, key);

  await page.locator('[data-ocid="title.survival_button"]').click();
  await expect(option).toHaveText("Buried Waystation · 26, -52");
  await expect(option.locator("..")).toHaveAttribute("label", "Unexplored sites");
  await page.locator("#landmarkTarget").selectOption(site);
  await page.locator("#saveFarm").focus();
  await page.keyboard.press("e");
  await expect(message).toContainText("Excavation requires a Copper Pickaxe");
  await expect(option.locator("..")).toHaveAttribute("label", "Unexplored sites");
  expect(await readSave()).toMatchObject({
    generationVersion: 6,
    encounterProgress: { discovered: [site], spent: [] },
  });
  const resinBefore = (await readSave()).stock["cailiao-0026"];

  await page.goto("/");
  await page.evaluate((key) => {
    const save = JSON.parse(localStorage.getItem(key)!);
    save.survival.stock["gongju-0007"] = 1;
    localStorage.setItem(key, JSON.stringify(save));
  }, key);
  await page.locator('[data-ocid="title.survival_button"]').click();
  await expect(option).toHaveText("Buried Waystation · 26, -52");
  await page.keyboard.press("e");
  await expect(message).toContainText("The trail tally is still legible.");
  await expect
    .poll(async () => (await readSave()).stock["cailiao-0026"])
    .toBe(resinBefore + 2);
  await expect(option.locator("..")).toHaveAttribute("label", "Explored sites");
  await expect(page.locator("#landmarkTarget")).toHaveValue(site);
  await expect(page.locator("#removeLandmark")).toBeDisabled();

  await startSurvival(page);
  await expect(option).toHaveText("Buried Waystation · 26, -52");
  await expect(option.locator("..")).toHaveAttribute("label", "Explored sites");
  await expect(page.locator("#landmarkTarget")).toHaveValue(site);
  await page.keyboard.press("e");
  await expect(message).toContainText("This site has already been explored.");
  expect(await readSave()).toMatchObject({
    encounterProgress: { discovered: [site], spent: [site] },
    stock: { "cailiao-0026": resinBefore + 2, "gongju-0007": 1 },
  });
});
