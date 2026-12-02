import { expect, test } from "./browser-fixture";

test("A survey camp teaches its recipe and the campfire cooks the recovered berries", async ({ page }) => {
  test.setTimeout(60_000);
  const start = page.locator('[data-ocid="title.survival_button"]');
  const pack = page.locator("#openPack");
  const recipe = page.locator('[data-craft="surveyGriddlecake"]');
  await page.goto("/");
  await start.click();
  await page.locator("#openWorld").click();
  await page.locator("#seedInput").fill("42");
  await page.locator("#createWorld").click();
  await expect(page.locator("#worldSeed")).toContainText("42");
  await pack.click();
  await expect(recipe).toBeDisabled();
  await expect(recipe).toContainText("Abandoned Survey Camp");
  await page.locator("#closePack").click();
  await page.locator("#saveFarm").click();

  async function resumeAt(x: number, y: number) {
    await page.goto("/");
    const key = await page.evaluate(({ x, y }) => {
      const key = Object.keys(localStorage).find((id) =>
        id.includes("emberwood-survival-1") && id.endsWith("-42"));
      if (!key) throw new Error("Missing seed 42 checkpoint");
      const save = JSON.parse(localStorage.getItem(key)!);
      Object.assign(save.hero, { x: x * 16 + 8, y: y * 16 + 8 });
      localStorage.setItem(key, JSON.stringify(save));
      return key;
    }, { x, y });
    await start.click();
    await expect(page.locator("#mapCoordinates")).toHaveText(`${x}, ${y}`);
    return key;
  }
  const key = await resumeAt(12, 45);
  await expect(page.locator('#landmarkTarget option[value="abandoned_survey_camp@0,1"]'))
    .toContainText("Abandoned Survey Camp");
  await page.keyboard.press("e");
  await expect(page.locator("#message")).toContainText("Survey Griddlecake recipe");
  const stock = () => page.evaluate((key) =>
    JSON.parse(localStorage.getItem(key)!).survival.stock, key);
  await expect.poll(async () => (await stock())["shiwu-0004"]).toBeGreaterThanOrEqual(2);
  await resumeAt(5, 16);
  await pack.click();
  await expect(recipe).toBeEnabled();
  const before = await stock();
  await recipe.click();
  await expect.poll(async () => (await stock())["shiwu-0018"]).toBe(1);
  expect((await stock())["shiwu-0004"]).toBe(before["shiwu-0004"] - 2);
  expect((await stock())["cailiao-0006"]).toBe(before["cailiao-0006"] - 1);
  await page.locator('[data-use="surveyGriddlecake"]').click();
  await expect(page.locator("#packStatus")).toContainText("Cold resistance 25 s");
  await page.reload();
  await expect(pack).toBeVisible();
  expect((await stock())["shiwu-0018"]).toBe(0);
  await pack.click();
  await expect(recipe).not.toContainText("investigate");
});

test("A camp can cook all four dishes through research and keep them after reload", async ({ page }) => {
  test.setTimeout(60_000);
  const start = page.locator('[data-ocid="title.survival_button"]');
  await page.goto("/");
  await start.click();
  await page.locator("#openWorld").click();
  await page.locator("#seedInput").fill("52");
  await page.locator("#createWorld").click();
  await expect(page.locator("#worldSeed")).toContainText("52");
  await page.locator("#saveFarm").click();
  await page.goto("/");
  const key = await page.evaluate(() => {
    const key = Object.keys(localStorage).find((id) =>
      id.includes("emberwood-survival-1") && id.endsWith("-52"));
    if (!key) throw new Error("Missing seed 52 checkpoint");
    const save = JSON.parse(localStorage.getItem(key)!);
    const s = save.survival;
    s.research = ["keji-0002", "keji-0004"];
    Object.assign(s.stock, {
      "cailiao-0006": 2, "cailiao-0005": 3, "cailiao-0014": 2,
      "shiwu-0007": 1, "shiwu-0014": 1, "shiwu-0004": 2,
    });
    for (const id of ["shiwu-0016", "shiwu-0017", "shiwu-0018", "shiwu-0019"])
      delete s.stock[id];
    localStorage.setItem(key, JSON.stringify(save));
    return key;
  });
  await start.click();
  await page.locator("#openPack").click();
  for (const id of ["grainPorridge", "icefishChowder", "surveyGriddlecake", "winterleafInfusion"]) {
    const button = page.locator(`[data-craft="${id}"]`);
    await button.click();
    await expect(page.locator("#packStatus")).toContainText("Crafted");
  }
  await page.reload();
  await expect(page.locator("#openPack")).toBeVisible();
  const saved = await page.evaluate((key) =>
    JSON.parse(localStorage.getItem(key)!).survival, key);
  expect(saved).toMatchObject({
    generationVersion: 5,
    encounterProgress: { spent: [] },
    stock: { "shiwu-0016": 1, "shiwu-0017": 1, "shiwu-0018": 1, "shiwu-0019": 1 },
  });
});
