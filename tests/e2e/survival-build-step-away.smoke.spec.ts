import { expect, test } from "./browser-fixture";

test("Building tells the player to step away without charging for the failed placement", async ({ page }) => {
  const slot = "emberwood-survival-1:g6-52";
  await page.goto("/survival.html");
  await page.locator("#openWorld").click();
  await page.locator("#seedInput").fill("52");
  await page.locator("#createWorld").click();
  await expect(page.locator("#mapCoordinates")).toHaveText("5, 16");
  await page.locator("#saveFarm").click();
  await page.goto("/env.json");
  await page.evaluate((key) => {
    const file = JSON.parse(localStorage.getItem(key)!);
    Object.assign(file.hero, { x: 264, y: 264 });
    file.survival.stock["cailiao-0001"] = 10;
    file.survival.peacefulNight = true;
    localStorage.setItem(key, JSON.stringify(file));
  }, slot);
  await page.goto("/survival.html");
  await expect(page.locator("#mapCoordinates")).toHaveText("16, 16");
  const click = async (dx: number) => {
    const canvas = page.locator("#game");
    const rect = (await canvas.boundingBox())!;
    const width = await canvas.evaluate((c: HTMLCanvasElement) => c.width);
    await page.mouse.click(
      rect.x + (0.5 + dx / width) * rect.width,
      rect.y + rect.height / 2,
      { button: "right" },
    );
  };
  const selectWall = async () => {
    await page.keyboard.press("4");
    await page.locator("#blueprintBtn").click();
    await page.locator('#blueprintList [data-plan="wall"]').click();
  };
  const read = () => page.evaluate((key) => {
    const state = JSON.parse(localStorage.getItem(key)!).survival;
    return { wall: state.builds["816"], wood: state.stock["cailiao-0001"] };
  }, slot);
  await selectWall();
  await click(0);
  await expect(page.locator("#message")).toHaveText("Step away from that tile, then build.");
  await page.locator("#saveFarm").click();
  expect(await read()).toEqual({ wood: 10 });
  await page.goto("/env.json");
  await page.evaluate((key) => {
    const file = JSON.parse(localStorage.getItem(key)!);
    file.hero.x = 280;
    localStorage.setItem(key, JSON.stringify(file));
  }, slot);
  await page.goto("/survival.html");
  await expect(page.locator("#mapCoordinates")).toHaveText("17, 16");
  await selectWall();
  await click(-16);
  await expect(page.locator("#message")).toContainText("Built");
  await page.locator("#saveFarm").click();
  expect((await read()).wall).toBeDefined();
  expect((await read()).wood).toBeLessThan(10);
});
