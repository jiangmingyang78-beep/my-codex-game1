import { launchAdventure } from "./launch";
import type { Page } from "@playwright/test";
import { button, restore } from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";

const name = "Silveroar Boatman";
const tuck = "silveroar-boatman:tuck";
const row = "silveroar-boatman:row";
const slot = "emberwood-torch:run:v1";

async function visitIce(page: Page, elapsed: number, weather: string) {
  await restore(
    page,
    {
      elapsed,
      weather,
      camp: 3,
      hero: { x: 1048, y: 1048, light: 100, invulnerableSec: 25 },
    },
    false,
  );
  await page.evaluate((key) => {
    const factory = Reflect.get(window, "Phaser").GameObjects.GameObjectFactory
      .prototype;
    const create = factory.image;
    factory.image = function (...args: unknown[]) {
      const sprite = create.apply(this, args);
      if (args[2] === key) Reflect.set(window, "boatmanActor", sprite);
      return sprite;
    };
  }, tuck);
  await button(page, "Continue Game").click();
  await expect(
    page.getByText(/Frozen Brook Logging Camp\s+·\s+Storm/),
  ).toBeVisible();
}

const actor = (page: Page) =>
  page.evaluate(() => {
    const sprite = Reflect.get(window, "boatmanActor");
    if (!sprite?.scene) return null;
    const camera = sprite.scene.cameras.main;
    return {
      x: sprite.x,
      y: sprite.y,
      name: sprite.name,
      width: sprite.width,
      height: sprite.height,
      depth: sprite.depth,
      key: sprite.texture.key,
      flip: sprite.flipX,
      count: sprite.scene.children.list.filter(
        (child: { name: string }) => child.name === sprite.name,
      ).length,
      interactive: Boolean(sprite.input || sprite.body),
      inFrame:
        camera.worldView.contains(sprite.x, sprite.y) &&
        sprite.willRender(camera),
    };
  });

test("Silveroar Boatman rows under the ice and stays out of saves and Eternal", async ({
  page,
}, info) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await visitIce(page, 32, "clear");
  await expect
    .poll(() => actor(page))
    .toMatchObject({
      name,
      y: 1080,
      width: 11,
      height: 7,
      count: 1,
      interactive: false,
      inFrame: true,
    });
  const first = await actor(page);
  expect(first?.depth).toBeGreaterThan(-0.6);
  expect(first?.depth).toBeLessThan(-0.5);
  const path = info.outputPath("silveroar-brook-day.png");
  await page.locator("canvas").first().screenshot({ path });
  await info.attach("Silveroar under the western ice", {
    path,
    contentType: "image/png",
  });
  const samples = await page.evaluate(async () => {
    const sprite = Reflect.get(window, "boatmanActor");
    const keys = new Set<string>();
    const positions = new Set<number>();
    const directions = new Set<boolean>();
    const record = () => {
      keys.add(sprite.texture.key);
      positions.add(sprite.x);
      directions.add(sprite.flipX);
    };
    sprite.scene.events.on("postupdate", record);
    try {
      await new Promise((resolve) => setTimeout(resolve, 6900));
    } finally {
      sprite.scene.events.off("postupdate", record);
    }
    return {
      keys: [...keys],
      positions: [...positions],
      directions: [...directions],
    };
  });
  expect(samples.keys).toEqual(expect.arrayContaining([tuck, row]));
  expect(samples.positions).toEqual(expect.arrayContaining([1016, 1021]));
  expect(samples.directions).toEqual(expect.arrayContaining([false, true]));
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect
    .poll(() => actor(page))
    .toMatchObject({ key: tuck, x: 1016, flip: false });
  await button(page, "Pause").click();
  await button(page, "Save progress").click();
  const saved = () => page.evaluate((key) => localStorage.getItem(key), slot);
  await expect
    .poll(async () => JSON.parse((await saved())!).state.elapsedSec)
    .toBeGreaterThan(32);
  expect(await saved()).not.toMatch(/silveroar|boatman/i);
  await button(page, "Return to title").click();
  await expect.poll(() => actor(page)).toBeNull();
  await launchAdventure(page);
  await button(page, "Continue Game").click();
  await expect
    .poll(() => actor(page))
    .toMatchObject({ name, count: 1, inFrame: true, x: 1016 });
  await button(page, "Pause").click();
  await button(page, "Return to title").click();
  await launchAdventure(page);
  await page.locator('[data-ocid="title.eternal_button"]').click();
  await button(page, "Start fighting").click();
  await expect(button(page, "Pause")).toBeVisible();
  expect(await actor(page)).toBeNull();
});

test("Silveroar Boatman stays still when reduced motion is enabled in light snow", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await visitIce(page, 31, "light_snow");
  await expect
    .poll(() => actor(page))
    .toMatchObject({ name, key: tuck, x: 1016, inFrame: true });
  const samples = await page.evaluate(async () => {
    const sprite = Reflect.get(window, "boatmanActor");
    const states = new Set<string>();
    const record = () =>
      states.add(`${sprite.texture.key}:${sprite.x}:${sprite.flipX}`);
    sprite.scene.events.on("postupdate", record);
    try {
      await new Promise((resolve) => setTimeout(resolve, 3400));
    } finally {
      sprite.scene.events.off("postupdate", record);
    }
    return [...states];
  });
  expect(samples).toEqual([`${tuck}:1016:false`]);
});

for (const [elapsed, weather] of [
  [32, "blizzard"],
  [320, "clear"],
] as const) {
  test(`Silveroar Boatman hides at ${elapsed}s in ${weather}`, async ({
    page,
  }) => {
    await visitIce(page, elapsed, weather);
    await expect
      .poll(() => actor(page))
      .toMatchObject({ name, inFrame: false });
  });
}
