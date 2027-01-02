import { launchAdventure } from "./launch";
import type { Page } from "@playwright/test";
import { button, restore } from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";

const name = "Rimewire Stonefly";
const rest = "rimewire-stonefly:rest";
const step = "rimewire-stonefly:step";
const x = 1368;
const y = 922;

async function visitIceShelf(page: Page, elapsed: number, weather: string) {
  await restore(
    page,
    {
      elapsed,
      weather,
      camp: 3,
      hero: { x: 1416, y: 952, light: 100, invulnerableSec: 20 },
    },
    false,
  );
  await page.evaluate((key) => {
    const factory = Reflect.get(window, "Phaser").GameObjects.GameObjectFactory
      .prototype;
    const original = factory.image;
    factory.image = function (...args: unknown[]) {
      const sprite = original.apply(this, args);
      if (args[2] === key) Reflect.set(window, "rimewireActor", sprite);
      return sprite;
    };
  }, rest);
  await button(page, "Continue Game").click();
  await expect(
    page.getByText(/Frozen Brook Logging Camp\s+·\s+Storm/),
  ).toBeVisible({
    timeout: 18_000,
  });
}

const read = (page: Page) =>
  page.evaluate(() => {
    const sprite = Reflect.get(window, "rimewireActor");
    if (!sprite?.scene) return null;
    const { name, x, y, width, height, texture, flipX } = sprite;
    const camera = sprite.scene.cameras.main;
    return {
      name,
      x,
      y,
      width,
      height,
      texture: texture.key,
      flipX,
      onScreen: camera.worldView.contains(x, y) && sprite.willRender(camera),
      interactive: Boolean(sprite.body || sprite.input),
    };
  });

test("Rimewire crawls on its snowy bank, responds to live reduced motion and stays cosmetic", async ({
  page,
}, info) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await visitIceShelf(page, 40, "clear");
  await expect
    .poll(() => read(page), { timeout: 10_000 })
    .toMatchObject({
      name,
      y,
      width: 11,
      height: 7,
      onScreen: true,
      interactive: false,
    });
  const crawl = await page.evaluate(async () => {
    const sprite = Reflect.get(window, "rimewireActor");
    const events = sprite.scene.events;
    const positions = new Set<number>();
    const poses = new Set<string>();
    const record = () => {
      positions.add(sprite.x);
      poses.add(sprite.texture.key);
    };
    events.on("postupdate", record);
    try {
      // Poll until the full crawl cycle has been seen instead of sampling
      // a fixed wall-clock window: the game step is clamped, so under
      // SwiftShader load game time advances slower than wall time and a
      // fixed window can miss the extreme positions. The assertion below
      // still requires exactly the five positions and both poses.
      const deadline = Date.now() + 15_000;
      while ((positions.size < 5 || poses.size < 2) && Date.now() < deadline) {
        await new Promise((resolve) => setTimeout(resolve, 100));
      }
    } finally {
      events.off("postupdate", record);
    }
    return {
      positions: [...positions].sort((a, b) => a - b),
      poses: [...poses].sort(),
    };
  });
  expect(crawl.positions).toEqual([x - 2, x - 1, x, x + 1, x + 2]);
  expect(crawl.poses).toEqual([rest, step]);

  await page.emulateMedia({ reducedMotion: "reduce" });
  const standing = { x, texture: rest, flipX: false, onScreen: true };
  await expect.poll(() => read(page)).toMatchObject(standing);
  await page
    .locator("canvas")
    .first()
    .screenshot({
      path: info.outputPath("rimewire-daylight.png"),
    });
  expect(await read(page)).toMatchObject(standing);
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await expect
    .poll(async () => (await read(page))?.texture, { timeout: 8000 })
    .toBe(step);

  await button(page, "Pause").click();
  await button(page, "Save progress").click();
  const save = () =>
    page.evaluate(() => localStorage.getItem("emberwood-torch:run:v1"));
  await expect
    .poll(async () => JSON.parse((await save()) ?? "{}").state?.elapsedSec)
    .toBeGreaterThan(40);
  expect(await save()).not.toMatch(/rimewire|stonefly/i);
  await button(page, "Return to title").click();
  await expect.poll(() => read(page)).toBeNull();

  await launchAdventure(page);
  await page.locator('[data-ocid="title.eternal_button"]').click();
  await button(page, "Start fighting").click();
  await expect(button(page, "Pause")).toBeVisible();
  expect(await read(page)).toBeNull();
});

for (const { elapsed, weather, visible } of [
  { elapsed: 40, weather: "light_snow", visible: true },
  { elapsed: 320, weather: "clear", visible: false },
  { elapsed: 40, weather: "blizzard", visible: false },
]) {
  test(`Rimewire in ${weather} at ${elapsed}s is ${visible ? "visible" : "sheltered"}`, async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await visitIceShelf(page, elapsed, weather);
    await expect
      .poll(() => read(page))
      .toMatchObject({
        x,
        texture: rest,
        onScreen: visible,
      });
  });
}
