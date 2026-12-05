import type { Page } from "@playwright/test";
import { button, restore } from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";

const perch = "frostbark-nuthatch:perch";
const creep = "frostbark-nuthatch:creep";

async function visit(page: Page, elapsed: number, weather: string) {
  await restore(page, {
    elapsed,
    weather,
    camp: 3,
    hero: { x: 840, y: 968, light: 100, invulnerableSec: 30 },
  }, false);
  await page.evaluate((key) => {
    const factory = Reflect.get(window, "Phaser").GameObjects.GameObjectFactory.prototype;
    const add = factory.image;
    factory.image = function (...args: unknown[]) {
      const sprite = add.apply(this, args);
      if (args[2] === key) Reflect.set(window, "nuthatchActor", sprite);
      return sprite;
    };
  }, perch);
  await button(page, "Continue Game").click();
  await expect(button(page, "Pause")).toBeVisible({ timeout: 20_000 });
}

const actor = (page: Page) =>
  page.evaluate(() => {
    const sprite = Reflect.get(window, "nuthatchActor");
    if (!sprite?.scene) return null;
    const camera = sprite.scene.cameras.main;
    return {
      name: sprite.name,
      y: sprite.y,
      texture: sprite.texture.key,
      inFrame: camera.worldView.contains(sprite.x, sprite.y) && sprite.willRender(camera),
      interactive: Boolean(sprite.body || sprite.input),
    };
  });

test("Frostbark Nuthatch crawls on the Frozen Brook pine during daytime", async ({ page }, info) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await visit(page, 28, "clear");
  const sample = () => actor(page);
  await expect.poll(sample, { timeout: 14_000 }).toMatchObject({
    name: "Frostbark Nuthatch", inFrame: true, interactive: false,
  });
  await expect.poll(sample, { timeout: 14_000 }).toMatchObject({ texture: creep, y: 972 });
  const path = info.outputPath("frostbark-day.png");
  await page.locator("canvas").first().screenshot({ path });
  await info.attach("Frostbark on the pine", { path, contentType: "image/png" });
  await expect.poll(sample, { timeout: 14_000 }).toMatchObject({ texture: perch, y: 968 });
  await button(page, "Pause").click();
  await button(page, "Save progress").click();
  await expect(page.getByText("Progress saved.", { exact: true })).toBeVisible();
  const saved = await page.evaluate(() => localStorage.getItem("emberwood-torch:run:v1"));
  expect(saved).not.toMatch(/frostbark|nuthatch/i);
});

test("Frostbark Nuthatch is still with reduced motion", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await visit(page, 30, "light_snow");
  const sample = () => actor(page);
  await expect.poll(sample).toMatchObject({ texture: perch, y: 968, inFrame: true });
  await expect.poll(async () => {
    const seen = await page.evaluate(async () => {
      const sprite = Reflect.get(window, "nuthatchActor");
      const poses = new Set<string>();
      const record = () => poses.add(sprite.texture.key);
      sprite.scene.events.on("postupdate", record);
      try {
        await new Promise((resolve) => setTimeout(resolve, 2200));
      } finally {
        sprite.scene.events.off("postupdate", record);
      }
      return [...poses];
    });
    return seen;
  }).toEqual([perch]);
});

test("Frostbark Nuthatch shelters on a snowy night", async ({ page }) => {
  await visit(page, 320, "light_snow");
  await expect.poll(() => actor(page)).toMatchObject({ inFrame: false });
});
