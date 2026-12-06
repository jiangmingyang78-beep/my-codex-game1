import { expect, test } from "./browser-fixture";

test("Mining names the exact dropped stacks before approach picks them up once", async ({
  page,
}) => {
  test.setTimeout(110_000);
  const title = page.locator('[data-ocid="title.survival_button"]');
  const save = page.locator("#saveFarm");
  const seed = page.locator("#worldSeed");
  await page.goto("/");
  await title.click();
  await page.locator("#openWorld").click();
  await page.locator("#seedInput").fill("42");
  await page.locator("#createWorld").click();
  await expect(seed).toContainText("42");
  await save.click();
  await page.goto("/");
  const key = await page.evaluate(() => {
    const key = Object.keys(localStorage).find((k) =>
      /^emberwood-survival-1:g\d+-42$/.test(k),
    )!;
    const file = JSON.parse(localStorage.getItem(key)!);
    // A clear segment east of the seed 42 copper vein at (-19, -6).
    file.hero = { x: -15 * 16 + 8, y: -6 * 16 + 8, hp: 6, dx: -1, dy: 0 };
    file.survival.stock["cailiao-0002"] = 0;
    file.survival.stock["cailiao-0009"] = 0;
    localStorage.setItem(key, JSON.stringify(file));
    return key;
  });
  await title.click();
  await expect(seed).toContainText("42");
  const canvas = await page.locator("#game").boundingBox();
  if (!canvas) throw new Error("Missing Survival canvas");
  await page.mouse.move(
    canvas.x + (128 * canvas.width) / 384,
    canvas.y + canvas.height / 2,
  );
  await page.mouse.down();
  const feedback = page.locator("#message");
  try {
    // Wait for completion, not merely the first mining hit.
    await expect(feedback).toContainText("dropped nearby", { timeout: 14_000 });
  } finally {
    await page.mouse.up();
  }
  await expect(feedback).toHaveText(
    "Stone ×2, Copper Ore ×1 dropped nearby. Move closer to pick it up.",
  );
  const read = () =>
    page.evaluate((key) => {
      const { survival } = JSON.parse(localStorage.getItem(key)!);
      return {
        pile: survival.groundItems["-19,-6"]?.items,
        stone: survival.stock["cailiao-0002"] ?? 0,
        copper: survival.stock["cailiao-0009"] ?? 0,
      };
    }, key);
  await save.click();
  expect(await read()).toEqual({
    pile: { "cailiao-0002": 2, "cailiao-0009": 1 },
    stone: 0,
    copper: 0,
  });
  await page.keyboard.down("a");
  try {
    await expect(page.locator("#pickupList")).toContainText("Copper Ore", {
      timeout: 10_000,
    });
  } finally {
    await page.keyboard.up("a");
  }
  await save.click();
  expect(await read()).toEqual({ pile: undefined, stone: 2, copper: 1 });
  await page.goto("/");
  await title.click();
  await expect(seed).toContainText("42");
  await save.click();
  expect(await read()).toEqual({ pile: undefined, stone: 2, copper: 1 });
});
