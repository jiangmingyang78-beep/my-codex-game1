import { expect, test } from "./browser-fixture";

test.use({ hasTouch: true, viewport: { width: 820, height: 900 } });
test("Seed 52: touch building, coal filter, live movement and save restoration coexist", async ({
  page,
}) => {
  test.setTimeout(75_000);
  await page.goto("/survival.html");
  await page.locator("#openWorld").click();
  await page.locator("#seedInput").fill("52");
  await page.locator("#createWorld").click();
  await expect(page.locator("#worldSeed")).toHaveText("Seeds 52");
  const save = async () => {
    await page.locator("#saveFarm").tap();
    return page.evaluate(() => {
      const key = Object.keys(localStorage).find(
        (k) => k.startsWith("emberwood-survival-1") && k.endsWith("-52"),
      );
      if (!key) throw new Error("Seed 52 save missing");
      return JSON.parse(localStorage.getItem(key)!);
    });
  };
  const before = await save();
  const map = page.locator("#map");
  await expect
    .poll(() =>
      map.evaluate((el) => {
        const c = el as HTMLCanvasElement;
        const p = c
          .getContext("2d")!
          .getImageData(0, 0, c.width, c.height).data;
        let visible = 0;
        for (let i = 3; i < p.length; i += 4) if (p[i] !== 0) visible++;
        return visible;
      }),
    )
    .toBeGreaterThan(8000);
  const ore = page.locator("#oreFilter");
  await ore.selectOption("coal");
  const other = await ore
    .locator("option")
    .evaluateAll((opts) =>
      opts
        .map((o) => (o as HTMLOptionElement).value)
        .find((v) => v && v !== "coal"),
    );
  expect(other).toBeTruthy();
  await ore.selectOption(other!);
  await expect(ore).toHaveValue(other!);
  await ore.selectOption("");
  const wood = page
    .locator("#quickSlots")
    .getByRole("button", { name: /Wood/ });
  await expect(wood).toHaveCount(1);
  await wood.tap();
  const game = page.locator("#game");
  const metrics = await game.boundingBox();
  expect(metrics).not.toBeNull();
  await game.tap({
    position: {
      x: ((192 + 6.5 * 16 - before.hero.x) / 384) * metrics!.width,
      y: ((112 + 17.5 * 16 - before.hero.y) / 224) * metrics!.height,
    },
  });
  await expect(page.locator("#message")).toHaveText("Built Wood Floor.");
  const afterBuild = await save();
  const added = Object.keys(afterBuild.survival.builds).filter(
    (key) => !(key in before.survival.builds),
  );
  expect(added).toHaveLength(1);
  expect(afterBuild.survival.stock["cailiao-0001"]).toBe(
    before.survival.stock["cailiao-0001"] - 1,
  );
  const now = page.locator("#mapCoordinates");
  const initial = await now.textContent();
  await page.keyboard.down("d");
  try {
    await expect(now).not.toHaveText(initial!, { timeout: 8_000 });
  } finally {
    await page.keyboard.up("d");
  }
  const markers = page.locator("#landmarkTarget option");
  const marks = await markers.count();
  await page.locator("#addLandmark").tap();
  await expect(markers).toHaveCount(marks + 1);
  const afterMove = await save();
  expect(afterMove.hero.x).toBeGreaterThan(afterBuild.hero.x);
  await page.reload();
  await expect(page.locator("#worldSeed")).toHaveText("Seeds 52");
  await expect(markers).toHaveCount(marks + 1);
  const restored = await save();
  expect(restored.survival.builds[added[0]]).toBe(
    afterBuild.survival.builds[added[0]],
  );
  expect(restored.survival.landmarks).toEqual(afterMove.survival.landmarks);
  await page.locator("#removeLandmark").tap();
  await expect(markers).toHaveCount(marks);
});
