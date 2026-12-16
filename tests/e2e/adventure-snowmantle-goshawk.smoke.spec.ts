import { launchAdventure } from "./launch";
import type { Page } from "@playwright/test";
import { button, restore } from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";

const name = "Snowmantle Goshawk";
const watch = "snowmantle-goshawk:watch";
const scan = "snowmantle-goshawk:scan";

async function visitBrook(page: Page, elapsed: number, weather: string) {
  await restore(
    page,
    {
      elapsed,
      weather,
      camp: 2,
      hero: { x: 872, y: 872, light: 100, invulnerableSec: 20 },
    },
    false,
  );
  await page.evaluate((key) => {
    const factory = Reflect.get(window, "Phaser").GameObjects.GameObjectFactory
      .prototype;
    const original = factory.image;
    factory.image = function (...args: unknown[]) {
      const sprite = original.apply(this, args);
      if (args[2] === key) Reflect.set(window, "snowmantleGoshawk", sprite);
      return sprite;
    };
  }, watch);
  await button(page, "Continue Game").click();
  await expect(
    page.getByText(/Frozen Brook Logging Camp\s+·\s+Storm/),
  ).toBeVisible({
    timeout: 18_000,
  });
}

const actor = (page: Page) =>
  page.evaluate(() => {
    const sprite = Reflect.get(window, "snowmantleGoshawk");
    if (!sprite?.scene) return null;
    const { x, y, width, height, texture, name } = sprite;
    const camera = sprite.scene.cameras.main;
    return {
      name,
      x,
      y,
      width,
      height,
      key: texture.key,
      drawn: camera.worldView.contains(x, y) && sprite.willRender(camera),
      gameplay: Boolean(sprite.body || sprite.input),
      cameraX: camera.x + (x - camera.worldView.x) * camera.zoom,
      cameraY: camera.y + (y - camera.worldView.y) * camera.zoom,
      zoom: camera.zoom,
      canvasWidth: sprite.scene.game.canvas.width,
      canvasHeight: sprite.scene.game.canvas.height,
    };
  });

test("Snowmantle watches and scans on the real brook bank without affecting the save", async ({
  page,
}, info) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await visitBrook(page, 48, "clear");
  await expect
    .poll(() => actor(page), { timeout: 14_000 })
    .toMatchObject({
      name,
      x: 856,
      y: 844,
      width: 16,
      height: 17,
      drawn: true,
      gameplay: false,
    });
  await expect
    .poll(async () => (await actor(page))?.key, { timeout: 9000 })
    .toBe(scan);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect.poll(async () => (await actor(page))?.key).toBe(watch);
  const seen = await page.evaluate(async () => {
    const sprite = Reflect.get(window, "snowmantleGoshawk");
    const poses = new Set<string>();
    const sample = () => poses.add(sprite.texture.key as string);
    sprite.scene.events.on("postupdate", sample);
    try {
      await new Promise((resolve) => setTimeout(resolve, 4300));
    } finally {
      sprite.scene.events.off("postupdate", sample);
    }
    return [...poses];
  });
  expect(seen).toEqual([watch]);
  await page
    .locator("canvas")
    .first()
    .screenshot({
      path: info.outputPath("snowmantle-brook.png"),
    });
  await info.attach("Goshawk position in the production frame", {
    contentType: "application/json",
    body: JSON.stringify(await actor(page)),
  });

  await button(page, "Pause").click();
  await button(page, "Save progress").click();
  const save = () =>
    page.evaluate(() => localStorage.getItem("emberwood-torch:run:v1"));
  await expect
    .poll(async () => JSON.parse((await save()) ?? "{}").state?.elapsedSec)
    .toBeGreaterThan(48);
  expect(await save()).not.toMatch(/snowmantle|goshawk/i);
  await button(page, "Return to title").click();
  await expect.poll(() => actor(page)).toBeNull();
  await launchAdventure(page);
  await page.locator('[data-ocid="title.eternal_button"]').click();
  await button(page, "Start fighting").click();
  await expect(button(page, "Pause")).toBeVisible({ timeout: 18_000 });
  expect(await actor(page)).toBeNull();
});

for (const { elapsed, weather, visible } of [
  { elapsed: 60, weather: "light_snow", visible: true },
  { elapsed: 60, weather: "blizzard", visible: false },
  { elapsed: 321, weather: "clear", visible: false },
]) {
  test(`Snowmantle is ${visible ? "visible" : "sheltered"} at ${elapsed}s in ${weather}`, async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await visitBrook(page, elapsed, weather);
    await expect
      .poll(() => actor(page), { timeout: 12_000 })
      .toMatchObject({
        name,
        key: watch,
        drawn: visible,
      });
  });
}
