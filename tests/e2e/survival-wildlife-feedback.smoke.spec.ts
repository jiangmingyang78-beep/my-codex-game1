import { type Page } from "@playwright/test";
import { expect, test } from "./browser-fixture";

const hare = { x: 1, y: 26, id: "1301" };
const fox = { x: 11, y: -31, id: "11,-31" };
const fur = "cailiao-0020";
const berries = "shiwu-0005";
const fish = "shiwu-0014";

async function restoreAtNest(page: Page, nest: typeof hare, stocked = false) {
  const title = page.locator('[data-ocid="title.survival_button"]');
  await page.goto("/");
  await title.click();
  await page.locator("#openWorld").click();
  await page.locator("#seedInput").fill("52");
  await page.locator("#createWorld").click();
  await expect(page.locator("#worldSeed")).toContainText("52");
  await page.locator("#saveFarm").click();
  const key = await page.evaluate(() =>
    Object.keys(localStorage).find(
      (id) => id.includes("emberwood-survival-1") && id.endsWith("-52"),
    ),
  );
  if (!key) throw new Error("Missing disposable Survival save");
  await page.goto("/");
  await page.evaluate(({ key, nest, stocked, berries, fish, fur }) => {
    const file = JSON.parse(localStorage.getItem(key) ?? "null");
    file.hero.x = nest.x * 16 + 8;
    file.hero.y = (nest.y + 4) * 16 + 8;
    const { survival } = file;
    survival.stock[fur] = 0;
    survival.stock["shiwu-0004"] = 0;
    survival.stock[berries] = stocked ? 2 : 0;
    survival.stock[fish] = stocked ? 2 : 0;
    survival.quickbar[1] = fish;
    survival.wildFeed[nest.id] = 0;
    localStorage.setItem(key, JSON.stringify(file));
  }, { key, nest, stocked, berries, fish, fur });
  await title.click();
  await expect(page.locator("#worldSeed")).toContainText("52");
  const clickNest = async (hover = false) => {
    const box = await page.locator("#game").boundingBox();
    if (!box) throw new Error("Missing Survival canvas");
    const x = box.x + box.width / 2;
    const y = box.y + (48 * box.height) / 224;
    if (hover) await page.mouse.move(x, y);
    else await page.mouse.click(x, y);
  };
  const save = () => page.locator("#saveFarm").click();
  const read = () => page.evaluate((key) =>
    JSON.parse(localStorage.getItem(key) ?? "null").survival, key);
  return { clickNest, save, read, message: page.locator("#message") };
}

test("a wildlife reward stays on the ground until the player reaches it", async ({ page }) => {
  await page.addInitScript(() => {
    const draw = CanvasRenderingContext2D.prototype.fillText;
    CanvasRenderingContext2D.prototype.fillText = function (...args) {
      if (this.canvas.id === "game" && args[0] === "Grass Hare")
        Reflect.set(window, "testGrassHareCursor", true);
      return draw.apply(this, args);
    };
  });
  const { clickNest, save, read, message } = await restoreAtNest(page, hare);
  await clickNest(true);
  await expect
    .poll(() => page.evaluate(() => Reflect.get(window, "testGrassHareCursor")))
    .toBe(true);
  await clickNest();
  await expect(message).toHaveText("Grass Hare dropped Soft Fur. Move closer to pick it up.");
  expect((await read()).groundItems[hare.id].items[fur]).toBe(1);
  expect((await read()).stock[fur]).toBe(0);
  await page.waitForTimeout(550);
  await save();
  expect((await read()).stock[fur]).toBe(0);
  await page.keyboard.down("w");
  try {
    await expect(page.locator("#pickupList")).toContainText("Soft Fur");
  } finally {
    await page.keyboard.up("w");
  }
  await save();
  const collected = await read();
  expect(collected.stock[fur]).toBe(1);
  expect(collected.groundItems[hare.id]).toBeUndefined();
  expect(collected.wildFeed[hare.id]).toBeUndefined();
});

test("a fox with no food says which two foods it accepts", async ({ page }) => {
  const { clickNest, read, message } = await restoreAtNest(page, fox);
  await clickNest();
  await expect.poll(async () => (await read()).groundItems[fox.id]?.items[fur]).toBe(1);
  await clickNest();
  await expect(message).toHaveText("Feed Snow Fox with Frostberries or Glow Icefish.");
  const denied = await read();
  expect(denied.wildFeed[fox.id]).toBeUndefined();
  expect(denied.stock[berries]).toBe(0);
  expect(denied.stock[fish]).toBe(0);
});

test("a fed fox names the exact food and does not consume it twice", async ({ page }) => {
  const { clickNest, save, read, message } = await restoreAtNest(page, fox, true);
  await clickNest();
  await expect.poll(async () => (await read()).groundItems[fox.id]?.items[fur]).toBe(1);
  await page.keyboard.press("2");
  await clickNest();
  await expect(message).toHaveText("Fed Snow Fox with Glow Icefish. Soft Fur in 24 s.");
  const fed = await read();
  expect(fed.stock[berries]).toBe(2);
  expect(fed.stock[fish]).toBe(1);
  const readyAt = fed.wildFeed[fox.id];
  expect(readyAt - fed.age).toBeCloseTo(24);
  await clickNest();
  await expect(message).toHaveText(/^Snow Fox is already fed\. Soft Fur in \d+ s\.$/);
  await save();
  const repeated = await read();
  expect(repeated.stock[fish]).toBe(1);
  expect(repeated.wildFeed[fox.id]).toBe(readyAt);
});
