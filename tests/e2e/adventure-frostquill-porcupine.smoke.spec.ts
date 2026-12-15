import { launchAdventure } from "./launch";
import type { Page } from "@playwright/test";
import { button, restore } from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";

const name = "Frostquill Porcupine";
const watch = "frostquill-porcupine:watch";
const gnaw = "frostquill-porcupine:gnaw";

async function visitSnowyBank(page: Page, elapsed: number, weather: string) {
  await restore(
    page,
    {
      elapsed,
      weather,
      camp: 3,
      hero: { x: 840, y: 968, light: 100, invulnerableSec: 20 },
    },
    false,
  );
  await page.evaluate((texture) => {
    const factory = Reflect.get(window, "Phaser").GameObjects.GameObjectFactory
      .prototype;
    const add = factory.image;
    factory.image = function (...args: unknown[]) {
      const sprite = add.apply(this, args);
      if (args[2] === texture) Reflect.set(window, "porcupineActor", sprite);
      return sprite;
    };
  }, watch);
  await button(page, "Continue Game").click();
  await expect(page.getByText(/Frozen Brook Logging Camp\s+·\s+Storm/)).toBeVisible({
    timeout: 18_000,
  });
}

const actor = (page: Page) =>
  page.evaluate(() => {
    const sprite = Reflect.get(window, "porcupineActor");
    if (!sprite?.scene) return null;
    const { name, x, y, width, height, texture } = sprite;
    const camera = sprite.scene.cameras.main;
    return {
      name,
      x,
      y,
      width,
      height,
      key: texture.key,
      inFrame: camera.worldView.contains(x, y) && sprite.willRender(camera),
      interactive: Boolean(sprite.body || sprite.input),
    };
  });

test("Frostquill visits the snowy pine after dark and does not enter the save", async ({
  page,
}, info) => {
  test.setTimeout(105_000);
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await visitSnowyBank(page, 320, "clear");
  await expect.poll(() => actor(page), { timeout: 18_000 }).toMatchObject({
    name,
    x: 820,
    y: 969.6,
    width: 16,
    height: 11,
    inFrame: true,
    interactive: false,
  });
  await expect
    .poll(async () => (await actor(page))?.key, { timeout: 12_000 })
    .toBe(gnaw);
  const path = info.outputPath("frostquill-brook-night.png");
  await page.locator("canvas").first().screenshot({ path });
  await info.attach("Frostquill beside its pine", { path, contentType: "image/png" });
  await expect
    .poll(async () => (await actor(page))?.key, { timeout: 12_000 })
    .toBe(watch);
  await button(page, "Pause").click();
  await button(page, "Save progress").click();
  const read = () => page.evaluate(() => localStorage.getItem("emberwood-torch:run:v1"));
  await expect.poll(async () => JSON.parse((await read())!).state.elapsedSec)
    .toBeGreaterThanOrEqual(320);
  expect(await read()).not.toMatch(/frostquill|porcupine/i);
  await button(page, "Return to title").click();
  await expect.poll(() => actor(page)).toBeNull();
  await launchAdventure(page, { timeout: 18_000 });
  await page.locator('[data-ocid="title.eternal_button"]').click();
  await expect(button(page, "Start fighting")).toBeVisible();
  await button(page, "Start fighting").click();
  await expect(button(page, "Pause")).toBeVisible({ timeout: 18_000 });
  expect(await actor(page)).toBeNull();
});

test("Reduced motion leaves Frostquill in its resting pose through light snow", async ({
  page,
}) => {
  test.setTimeout(100_000);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await visitSnowyBank(page, 321, "light_snow");
  await expect.poll(() => actor(page), { timeout: 18_000 }).toMatchObject({
    inFrame: true,
    key: watch,
  });
  const poses = await page.evaluate(async () => {
    const sprite = Reflect.get(window, "porcupineActor");
    const events = sprite.scene.events;
    const seen = new Set<string>();
    const record = () => seen.add(sprite.texture.key);
    events.on("postupdate", record);
    try {
      await new Promise((resolve) => setTimeout(resolve, 4300));
    } finally {
      events.off("postupdate", record);
    }
    return [...seen];
  });
  expect(poses).toEqual([watch]);
});

for (const { elapsed, weather } of [
  { elapsed: 33, weather: "clear" },
  { elapsed: 322, weather: "blizzard" },
]) {
  test(`Frostquill shelters at ${elapsed}s in ${weather}`, async ({ page }) => {
    test.setTimeout(95_000);
    await visitSnowyBank(page, elapsed, weather);
    await expect.poll(() => actor(page), { timeout: 18_000 }).toMatchObject({
      inFrame: false,
    });
  });
}
