import { launchAdventure } from "./launch";
import type { Page } from "@playwright/test";
import { button, restore } from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";

const still = "pineglass-strider:still";
const stroke = "pineglass-strider:stroke";
const savedRun = "emberwood-torch:run:v1";

async function enterHollow(page: Page, elapsed: number, weather: string) {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await restore(
    page,
    {
      camp: 3,
      elapsed,
      weather,
      hero: { x: 1976, y: 920, light: 100, invulnerableSec: 50 },
    },
    false,
  );
  await page.evaluate((key) => {
    const factory = Reflect.get(window, "Phaser").GameObjects.GameObjectFactory
      .prototype;
    const image = factory.image;
    factory.image = function (...args: unknown[]) {
      const sprite = image.apply(this, args);
      if (args[2] === key) Reflect.set(window, "pineglassStrider", sprite);
      return sprite;
    };
  }, still);
  await button(page, "Continue Game").click();
  await expect(page.locator("[data-hud-clock]")).toContainText(
    /Deadpine Herbalist Hollow/,
    { timeout: 20_000 },
  );
}

function actor(page: Page) {
  return page.evaluate(() => {
    const sprite = Reflect.get(window, "pineglassStrider");
    if (!sprite?.scene) return null;
    const camera = sprite.scene.cameras.main;
    return {
      name: sprite.name,
      x: sprite.x,
      y: sprite.y,
      width: sprite.width,
      height: sprite.height,
      pose: sprite.texture.key,
      flip: sprite.flipX,
      interactive: Boolean(sprite.input || sprite.body),
      inFrame:
        camera.worldView.contains(sprite.x, sprite.y) &&
        sprite.willRender(camera),
    };
  });
}

test("Pineglass Water Strider skitters on the Hollow pool and leaves no checkpoint entry", async ({
  page,
}, info) => {
  await enterHollow(page, 45, "clear");
  const fixed = {
    name: "Pineglass Water Strider",
    x: 2024,
    y: 920,
    width: 15,
    height: 9,
    pose: still,
    flip: false,
    interactive: false,
    inFrame: true,
  };
  await expect.poll(() => actor(page)).toEqual(fixed);
  await page
    .locator("canvas")
    .first()
    .screenshot({
      path: info.outputPath("pineglass-hollow.png"),
    });

  await page.emulateMedia({ reducedMotion: "no-preference" });
  const samples = await page.evaluate(async () => {
    const sprite = Reflect.get(window, "pineglassStrider");
    const poses = new Set<string>();
    const positions = new Set<number>();
    const record = () => {
      poses.add(sprite.texture.key);
      positions.add(sprite.x);
    };
    sprite.scene.events.on("postupdate", record);
    try {
      await new Promise((resolve) => setTimeout(resolve, 4800));
    } finally {
      sprite.scene.events.off("postupdate", record);
    }
    return { poses: [...poses], positions: [...positions] };
  });
  expect(samples.poses).toEqual(expect.arrayContaining([still, stroke]));
  expect(samples.positions).toEqual(expect.arrayContaining([2024, 2032]));
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect.poll(() => actor(page)).toEqual(fixed);

  await button(page, "Pause").click();
  await button(page, "Save progress").click();
  await expect(
    page.getByText("Progress saved.", { exact: true }),
  ).toBeVisible();
  const saved = await page.evaluate(
    (key) => localStorage.getItem(key),
    savedRun,
  );
  expect(saved).toBeTruthy();
  expect(saved).not.toMatch(/pineglass|strider/i);
  await button(page, "Return to title").click();
  await expect.poll(() => actor(page)).toBeNull();
  await launchAdventure(page);
  await button(page, "Continue Game").click();
  await expect.poll(() => actor(page)).toEqual(fixed);
});

for (const [weather, elapsed] of [
  ["light_snow", 45],
  ["clear", 325],
] as const) {
  test(`Pineglass Water Strider hides during ${elapsed > 100 ? "night" : weather}`, async ({
    page,
  }) => {
    await enterHollow(page, elapsed, weather);
    await expect.poll(() => actor(page)).toMatchObject({ inFrame: false });
  });
}
