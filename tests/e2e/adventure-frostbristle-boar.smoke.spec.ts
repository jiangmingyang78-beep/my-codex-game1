import type { Page } from "@playwright/test";
import {
  type AdventureSceneImage,
  button,
  restore,
} from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";

const watch = "frostbristle-boar:watch";
const root = "frostbristle-boar:root";

async function visitBank(page: Page, elapsed: number, weather: string) {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await restore(
    page,
    {
      camp: 3,
      elapsed,
      weather,
      hero: { x: 1992, y: 408, light: 100, invulnerableSec: 60 },
    },
    false,
  );
  await page.evaluate((key) => {
    const factory = Reflect.get(window, "Phaser").GameObjects.GameObjectFactory
      .prototype;
    const image = factory.image;
    factory.image = function (...args: unknown[]) {
      const sprite = image.apply(this, args);
      if (args[2] === key) Reflect.set(window, "frostbristleProbe", sprite);
      return sprite;
    };
  }, watch);
  await button(page, "Continue Game").click();
  await expect(page.locator("[data-hud-clock]")).toContainText(
    /Shadowed Frost Bog/,
  );
}

function inspect(page: Page) {
  return page.evaluate(() => {
    const sprite = Reflect.get(
      window,
      "frostbristleProbe",
    ) as AdventureSceneImage;
    if (!sprite?.scene) return null;
    const camera = sprite.scene.cameras.main;
    return {
      name: sprite.name,
      width: sprite.width,
      height: sprite.height,
      x: sprite.x,
      pose: sprite.texture.key,
      drawn:
        camera.worldView.contains(sprite.x, sprite.y) &&
        sprite.willRender(camera),
      interactive: Boolean(sprite.body || sprite.input),
    };
  });
}

test("Frostbristle Boar roots on a snowy bank without becoming a combat or save entity", async ({
  page,
}, info) => {
  await visitBank(page, 43, "clear");
  const still = {
    name: "Frostbristle Boar",
    width: 20,
    height: 12,
    x: 1992,
    pose: watch,
    drawn: true,
    interactive: false,
  };
  await expect.poll(() => inspect(page)).toEqual(still);
  await page
    .locator("canvas")
    .first()
    .screenshot({ path: info.outputPath("frostbristle-boar.png") });
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await expect
    .poll(() => inspect(page), { timeout: 12_000, intervals: [230, 280] })
    .toMatchObject({
      pose: root,
      drawn: true,
      interactive: false,
    });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect.poll(() => inspect(page)).toEqual(still);
  await button(page, "Pause").click();
  await button(page, "Save progress").click();
  await expect(
    page.getByText("Progress saved.", { exact: true }),
  ).toBeVisible();
  const save = await page.evaluate(() =>
    localStorage.getItem("emberwood-torch:run:v1"),
  );
  expect(save).toBeTruthy();
  expect(save).not.toMatch(/frostbristle|\bboar\b/i);
  await button(page, "Return to title").click();
  await expect.poll(() => inspect(page)).toBeNull();
});

for (const [elapsed, weather, drawn] of [
  [44, "light_snow", true],
  [44, "blizzard", false],
  [325, "clear", false],
] as const) {
  test(`Frostbristle Boar visibility at ${elapsed}s in ${weather}`, async ({
    page,
  }) => {
    await visitBank(page, elapsed, weather);
    await expect
      .poll(() => inspect(page))
      .toMatchObject({
        name: "Frostbristle Boar",
        drawn,
        interactive: false,
        pose: watch,
      });
  });
}
