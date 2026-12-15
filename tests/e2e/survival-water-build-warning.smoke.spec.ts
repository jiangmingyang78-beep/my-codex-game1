import { expect, test } from "./browser-fixture";

const slot = "emberwood-survival-1:g6-52";
test("Building on water explains the terrain and spends nothing", async ({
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
    save.survival.stock["cailiao-0001"] = 10;
    // Encode water (terrain id 5) at (4,16) in this test's disposable save.
    save.worldGrid.layers.terrain = [[0, 1, [0, 4, 7, 1, 0, 251]]];
    let hash = 0x811c9dc5;
    for (const code of JSON.stringify(save.worldGrid.layers))
      hash = Math.imul(hash ^ code.charCodeAt(0), 0x01000193);
    save.worldGrid.checksum = (hash >>> 0).toString(16).padStart(8, "0");
    localStorage.setItem(key, JSON.stringify(save));
  }, slot);
  await page.goto("/survival.html");
  await expect(page.locator("#mapCoordinates")).toHaveText("5, 16");
  await page.keyboard.press("4");
  await page.locator("#blueprintBtn").click();
  await page.locator('#blueprintList [data-plan="wall"]').click();
  const map = (await page.locator("#game").boundingBox())!;
  async function buildAt(dx: number, dy: number) {
    await page.mouse.click(
      map.x + ((192 + dx) * map.width) / 384,
      map.y + ((112 + dy) * map.height) / 224,
      { button: "right" },
    );
  }
  const read = () =>
    page.evaluate((key) => {
      const { survival } = JSON.parse(localStorage.getItem(key)!);
      return { wood: survival.stock["cailiao-0001"], builds: survival.builds };
    }, slot);
  const before = await read();
  expect(before.wood).toBe(10);
  await buildAt(-16, 0);
  await expect(page.locator("#message")).toHaveText(
    "Can't build on water. Choose solid ground.",
  );
  await page.locator("#saveFarm").click();
  expect(await read()).toEqual(before);

  await buildAt(-16, -16);
  await expect(page.locator("#message")).toHaveText("Built Wood Wall.");
  await expect.poll(async () => (await read()).wood).toBeLessThan(10);
});
