import { expect, test } from "./browser-fixture";

test("holding on an occupied Animal Pen explains why dismantling is blocked", async ({
  page,
}) => {
  await page.goto("/survival.html");
  await page.locator("#openWorld").click();
  await page.locator("#seedInput").fill("52");
  await page.locator("#createWorld").click();
  await page.locator("#saveFarm").click();
  await page.goto("/env.json");
  const { key, hero } = await page.evaluate(() => {
    const key = Object.keys(localStorage).find(
      (name) => name.includes("emberwood-survival-1") && name.endsWith("-52"),
    );
    if (!key) throw new Error("Missing temporary Survival save");
    const run = JSON.parse(localStorage.getItem(key)!);
    Object.assign(run.survival.stock, {
      "cailiao-0001": 12,
      "cailiao-0002": 4,
    });
    localStorage.setItem(key, JSON.stringify(run));
    return { key, hero: run.hero };
  });
  await page.goto("/survival.html");
  await expect(page.locator("#mapCoordinates")).toHaveText("5, 16");
  const box = (await page.locator("#game").boundingBox())!;
  const tile = { x: 4, y: 15 };
  const x = box.x + (192 + (tile.x + 0.5) * 16 - hero.x) * box.width / 384;
  const y = box.y + (112 + (tile.y + 0.5) * 16 - hero.y) * box.height / 224;
  await page.keyboard.press("4");
  await page.locator("#blueprintBtn").click();
  await page.locator('#blueprintList [data-plan="coop"]').click();
  await page.mouse.click(x, y, { button: "right" });
  const message = page.locator("#message");
  await expect(message).toHaveText("Built Animal Pen.");

  const read = async () =>
    page.evaluate((key) => {
      const { survival } = JSON.parse(localStorage.getItem(key)!);
      return {
        pen: survival.builds["754"],
        animals: survival.animals.map(({ home, kind }) => ({ home, kind })),
        stock: survival.stock,
        ground: survival.groundItems["754"],
      };
    }, key);
  await page.locator("#saveFarm").click();
  const before = await read();
  expect(before.pen).toBe("jianzhu-0006");
  expect(before.animals).toHaveLength(3);

  await page.mouse.move(x, y);
  await page.keyboard.press("F1");
  const details = page.getByRole("complementary", { name: "World details" });
  await expect(details).toContainText("Animal Pen");
  await expect(details.getByText("Hungry · Feed 1 Wheat", { exact: true })).toHaveCount(1);
  await page.keyboard.press("Escape");
  await expect(details).not.toBeVisible();
  await page.mouse.down();
  try {
    await expect(message).toHaveText("Cannot dismantle the Animal Pen while an animal lives there.");
  } finally {
    await page.mouse.up();
  }
  await page.locator("#saveFarm").click();
  expect(await read()).toEqual(before);
  await page.reload();
  await expect(page.locator("#mapCoordinates")).toHaveText("5, 16");
  await page.locator("#saveFarm").click();
  expect(await read()).toEqual(before);
});
