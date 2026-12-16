import { expect, test } from "./browser-fixture";

const slot = "emberwood-survival-1:g6-52";
const url = "/survival.html";

test("Survival stock counts keep their HUD nodes until an optional item appears", async ({
  page,
}) => {
  await page.goto(url);
  await page.locator("#openWorld").click();
  await page.locator("#seedInput").fill("52");
  await page.locator("#createWorld").click();
  await expect(page.locator("#worldSeed")).toHaveText("Seeds 52");
  await page.locator("#saveFarm").click();
  await page.goto("/env.json");
  await page.evaluate((key) => {
    const save = JSON.parse(localStorage.getItem(key)!);
    save.survival.builds["804"] = "jianzhu-0012";
    save.survival.facilityStates["804"] = {
      hp: 40,
      stock: { "cailiao-0001": 4, "cailiao-0003": 1 },
    };
    Object.assign(save.survival.stock, {
      "cailiao-0001": 5,
      "cailiao-0003": 0,
    });
    localStorage.setItem(key, JSON.stringify(save));
  }, slot);
  await page.goto(url);
  await expect(page.locator("#mapCoordinates")).toHaveText("5, 16");
  const row = page.locator('#stock > [data-lookup-item="wood"]');
  const coal = page.locator('#stock > [data-lookup-item="coal"]');
  await expect(row.locator("b")).toHaveText("5");
  await expect(coal).toHaveCount(0);
  await row.evaluate((node) => Reflect.set(window, "stockWoodRow", node));

  const box = await page.locator("#game").boundingBox();
  if (!box) throw new Error("Missing Survival canvas");
  await page.mouse.click(
    box.x + (176 * box.width) / 384,
    box.y + box.height / 2,
  );
  await expect(page.locator("#storagePanel")).toBeVisible();
  await page.locator('#storageSlots [data-storage-item="wood"]').click();
  await expect(row.locator("b")).toHaveText("9");
  expect(
    await row.evaluate((node) => node === Reflect.get(window, "stockWoodRow")),
  ).toBe(true);

  await page.locator('#storageSlots [data-storage-item="coal"]').click();
  await expect(coal.locator("b")).toHaveText("1");
  await expect(row.locator("b")).toHaveText("9");
  await page
    .locator('#packStackSlots [data-pack-cell][data-lookup-item="coal"]')
    .first()
    .click({ modifiers: ["Shift"] });
  await expect(coal).toHaveCount(0);
  await expect(row.locator("b")).toHaveText("9");

  const saved = await page.evaluate((key) => {
    const { survival } = JSON.parse(localStorage.getItem(key)!);
    return {
      wood: survival.stock["cailiao-0001"],
      coal: survival.stock["cailiao-0003"],
      chestCoal: survival.facilityStates["804"].stock["cailiao-0003"],
    };
  }, slot);
  expect(saved).toEqual({ wood: 9, coal: 0, chestCoal: 1 });
});
