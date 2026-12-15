import { expect, test } from "./browser-fixture";

const cell = "755";
const berries = "shiwu-0004";
const worldKey = "emberwood-survival-1:g6-52";

test("F1 shows live wild-forage regrowth and restores Harvest when the bush grows back", async ({
  page,
}) => {
  // The mock clock drives every render frame in the regrowth interval.
  test.setTimeout(60_000);
  await page.clock.install();
  const title = page.locator('[data-ocid="title.survival_button"]');
  const save = page.locator("#saveFarm");
  const detail = page.getByRole("complementary", { name: "World details" });
  const read = () =>
    page.evaluate((key) => {
      const raw = localStorage.getItem(key);
      if (!raw) throw new Error("Missing disposable Survival checkpoint");
      return JSON.parse(raw).survival;
    }, worldKey);
  const inspect = async () => {
    const game = page.locator("#game");
    const box = await game.boundingBox();
    if (!box) throw new Error("Survival canvas is missing");
    const width = await game.evaluate(
      (canvas: HTMLCanvasElement) => canvas.width,
    );
    await page.mouse.move(
      box.x + box.width / 2,
      box.y + box.height / 2 - (16 * box.width) / width,
    );
    await page.keyboard.press("F1");
  };

  await page.goto("/");
  await title.click();
  await page.locator("#openWorld").click();
  await page.locator("#seedInput").fill("52");
  await page.locator("#createWorld").click();
  await expect(page.locator("#worldSeed")).toContainText("52");
  await inspect();
  await expect(detail.getByText("Harvest", { exact: true })).toBeVisible();
  await expect(detail.getByText("Wild Berries ×2", { exact: true })).toBeVisible();
  await page.keyboard.press("Escape");
  await page.mouse.down();
  await page.mouse.up();
  await expect(page.locator("#message")).toHaveText(
    "Wild Berries ×2 dropped nearby. Move closer to collect.",
  );
  await expect(page.locator("#pickupList")).toContainText("Wild Berries");
  await save.click();
  const harvested = await read();
  const initial = Math.ceil(harvested.wildPlantTimers[cell] - harvested.age);
  expect(initial).toBeGreaterThan(10);
  expect(harvested.stock[berries]).toBe(2);
  expect(harvested.groundItems[cell]).toBeUndefined();

  await page.goto("/");
  await title.click();
  await expect(page.locator("#mapCoordinates")).toHaveText("5, 16");
  await inspect();
  const timer = detail.getByText(/^Ready in \d+ s$/);
  await expect(timer).toBeVisible();
  const remaining = Number((await timer.textContent())?.match(/\d+/)?.[0]);
  expect(remaining).toBeGreaterThan(0);
  expect(remaining).toBeLessThanOrEqual(initial);
  await page.keyboard.press("Escape");
  await save.click();
  const reloaded = await read();
  expect(reloaded.wildPlantTimers[cell]).toBe(harvested.wildPlantTimers[cell]);
  expect(reloaded.stock[berries]).toBe(2);

  // Advance the disposable checkpoint close to the original expiry; do not edit its timer.
  await page.goto("/env.json");
  await page.evaluate(
    ({ key, cell }) => {
      const raw = localStorage.getItem(key);
      if (!raw) throw new Error("Missing disposable Survival checkpoint");
      const file = JSON.parse(raw);
      file.survival.age = file.survival.wildPlantTimers[cell] - 6;
      localStorage.setItem(key, JSON.stringify(file));
    },
    { key: worldKey, cell },
  );
  await page.goto("/");
  await title.click();
  await expect(page.locator("#mapCoordinates")).toHaveText("5, 16");
  await inspect();
  await expect(timer).toBeVisible();
  // Step the real render/update loop without relying on wall-clock browser frame rate.
  await page.clock.pauseAt(await page.evaluate(() => Date.now() + 1_000));
  await page.clock.runFor(6_500);
  await expect(detail.getByText("Harvest", { exact: true })).toBeVisible();
  await page.clock.resume();
  await expect(timer).toBeHidden();
  await expect(detail.getByText("Wild Berries ×2", { exact: true })).toBeVisible();
  await page.keyboard.press("Escape");
  await save.click();
  expect((await read()).stock[berries]).toBe(2);
});
