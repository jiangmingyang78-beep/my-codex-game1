import { expect, test } from "./browser-fixture";

test("A mature Ashvattha Banyan distinguishes no materials from today's wish already spent", async ({
  page,
}) => {
  test.setTimeout(95_000);
  const start = page.locator('[data-ocid="title.survival_button"]');
  await page.goto("/");
  await start.click();
  await page.locator("#openWorld").click();
  await page.locator("#seedInput").fill("52");
  await page.locator("#createWorld").click();
  await expect(page.locator("#worldSeed")).toHaveText("Seeds 52");
  await page.locator("#saveFarm").click();
  await page.goto("/");
  const key = await page.evaluate(() => {
    const key = Object.keys(localStorage).find((id) =>
      /^emberwood-survival-1:g\d+-52$/.test(id),
    );
    if (!key) throw new Error("Missing seed 52");
    const file = JSON.parse(localStorage.getItem(key)!);
    file.hero = { x: 88, y: 248, hp: 6, dx: 1, dy: 0 };
    file.survival.plants = [["ashvattha_banyan", 9, 15, 2]];
    for (const id of ["cailiao-0001", "cailiao-0002", "cailiao-0006"]) {
      file.survival.stock[id] = 0;
    }
    localStorage.setItem(key, JSON.stringify(file));
    return key;
  });
  const enter = async () => {
    await start.click();
    await expect(page.locator("#mapCoordinates")).toHaveText("5, 15", {
      timeout: 14_000,
    });
  };
  const inspect = async () => {
    const box = (await page.locator("#game").boundingBox())!;
    await page.mouse.click(
      box.x + ((192 + 64) * box.width) / 384,
      box.y + box.height / 2,
    );
  };
  const read = () =>
    page.evaluate((key) => {
      const { survival } = JSON.parse(localStorage.getItem(key)!);
      return {
        stone: survival.stock["cailiao-0002"],
        wish: survival.myth.treesByTile?.["9,15"]?.lastWishDay ?? null,
        ground: survival.groundItems["759"]?.items ?? {},
      };
    }, key);

  const message = page.locator("#message");
  await enter();
  await inspect();
  await expect(message).toHaveText(
    "Bring Wood, Stone or Wheat to Ashvattha Banyan.",
  );
  await page.locator("#saveFarm").click();
  expect(await read()).toEqual({ stone: 0, wish: null, ground: {} });

  await page.goto("/");
  await page.evaluate((key) => {
    const file = JSON.parse(localStorage.getItem(key)!);
    file.survival.stock["cailiao-0002"] = 2;
    localStorage.setItem(key, JSON.stringify(file));
  }, key);
  await enter();
  await inspect();
  await expect(message).toHaveText(
    "Offered 1 Stone. Silverleaf Leaves ×1 dropped at the tree.",
  );
  const accepted = await read();
  expect(accepted.stone).toBe(1);
  expect(accepted.wish).toBe(1);
  expect(Object.values(accepted.ground)).toEqual([1]);

  await page.goto("/");
  await enter();
  await inspect();
  await expect(message).toHaveText(
    "Ashvattha Banyan has answered today. Return tomorrow.",
  );
  await page.locator("#saveFarm").click();
  expect(await read()).toEqual(accepted);
});
