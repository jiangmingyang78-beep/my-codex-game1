import { launchAdventure } from "./launch";
import type { Page } from "@playwright/test";
import { button, restore } from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";

const watch = "barkstripe-chipmunk:watch";
const sniff = "barkstripe-chipmunk:sniff";
const name = "Barkstripe Chipmunk";

async function visitWoods(page: Page, elapsed: number, weather: string) {
  await restore(
    page,
    {
      elapsed,
      weather,
      camp: 1,
      hero: { x: 584, y: 266, light: 100, invulnerableSec: 20 },
    },
    false,
  );
  await page.evaluate((key) => {
    const factory = Reflect.get(window, "Phaser").GameObjects.GameObjectFactory
      .prototype;
    const original = factory.image;
    factory.image = function (...args: unknown[]) {
      const sprite = original.apply(this, args);
      if (args[2] === key) Reflect.set(window, "barkstripeActor", sprite);
      return sprite;
    };
  }, watch);
  await button(page, "Continue Game").click();
  await expect(page.getByText(/Fireside Woods\s+·\s+Storm/)).toBeVisible({
    timeout: 18_000,
  });
}

const readActor = (page: Page) =>
  page.evaluate(() => {
    const sprite = Reflect.get(window, "barkstripeActor");
    if (!sprite?.scene) return null;
    const { x, y, width, height, texture, name } = sprite;
    const camera = sprite.scene.cameras.main;
    return {
      name,
      x,
      y,
      width,
      height,
      texture: texture.key,
      onScreen: camera.worldView.contains(x, y) && sprite.willRender(camera),
      interactive: Boolean(sprite.body || sprite.input),
    };
  });

test("Barkstripe peeks out in daylight, retires as the player approaches, and returns", async ({
  page,
}, info) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await visitWoods(page, 60, "clear");
  await expect
    .poll(() => readActor(page), { timeout: 10_000 })
    .toMatchObject({
      name,
      x: 568,
      y: 234,
      width: 15,
      height: 10,
      onScreen: true,
      interactive: false,
    });
  const currentTexture = async () => (await readActor(page))?.texture;
  await expect.poll(currentTexture, { timeout: 8500 }).toBe(sniff);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect.poll(currentTexture).toBe(watch);
  const quiet = await page.evaluate(async () => {
    const sprite = Reflect.get(window, "barkstripeActor");
    const poses = new Set<string>();
    const record = () => poses.add(sprite.texture.key as string);
    sprite.scene.events.on("postupdate", record);
    try {
      await new Promise((resolve) => setTimeout(resolve, 3300));
    } finally {
      sprite.scene.events.off("postupdate", record);
    }
    return [...poses];
  });
  expect(quiet).toEqual([watch]);
  await page
    .locator("canvas")
    .first()
    .screenshot({
      path: info.outputPath("barkstripe-woods.png"),
    });
  await page.emulateMedia({ reducedMotion: "no-preference" });

  for (const [key, onScreen] of [
    ["w", false],
    ["s", true],
  ] as const) {
    await page.keyboard.down(key);
    try {
      await expect
        .poll(() => readActor(page), { timeout: 6500 })
        .toMatchObject({
          onScreen,
        });
    } finally {
      await page.keyboard.up(key);
    }
  }

  const save = () =>
    page.evaluate(() => localStorage.getItem("emberwood-torch:run:v1"));
  await button(page, "Pause").click();
  await button(page, "Save progress").click();
  await expect
    .poll(async () => JSON.parse((await save()) ?? "{}").state?.elapsedSec)
    .toBeGreaterThan(60);
  expect(await save()).not.toMatch(/barkstripe|chipmunk/i);
  await button(page, "Return to title").click();
  await expect.poll(() => readActor(page)).toBeNull();
  await launchAdventure(page);
  await page.locator('[data-ocid="title.eternal_button"]').click();
  await button(page, "Start fighting").click();
  await expect(button(page, "Pause")).toBeVisible();
  expect(await readActor(page)).toBeNull();
});

for (const { elapsed, weather } of [
  { elapsed: 330, weather: "clear" },
  { elapsed: 60, weather: "light_snow" },
  { elapsed: 60, weather: "blizzard" },
]) {
  test(`Barkstripe stays sheltered at ${elapsed}s in ${weather}`, async ({
    page,
  }) => {
    await visitWoods(page, elapsed, weather);
    await expect
      .poll(() => readActor(page))
      .toMatchObject({
        name,
        texture: watch,
        onScreen: false,
      });
  });
}
