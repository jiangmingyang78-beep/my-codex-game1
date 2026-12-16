import { launchAdventure } from "./launch";
import type { Page } from "@playwright/test";
import {
  type AdventureSceneImage,

  button,
  restore,
} from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";

const rest = "snowbell-cranefly:folded";
const raised = "snowbell-cranefly:raised";

async function enterBank(
  page: Page,
  elapsed: number,
  weather: string,
  reducedMotion: "reduce" | "no-preference" = "no-preference",
) {
  await page.emulateMedia({ reducedMotion });
  await restore(
    page,
    {
      elapsed,
      weather,
      camp: 3,
      hero: { x: 1368, y: 888, light: 100, invulnerableSec: 45 },
    },
    false,
  );
  await page.evaluate((rest) => {
    const factory = Reflect.get(window, "Phaser").GameObjects.GameObjectFactory
      .prototype;
    const image = factory.image;
    factory.image = function (...args: unknown[]) {
      const sprite = image.apply(this, args);
      if (args[2] === rest) Reflect.set(window, "snowbellTestSprite", sprite);
      return sprite;
    };
  }, rest);
  await button(page, "Continue Game").click();
  await expect(page.locator("[data-hud-clock]")).toContainText("Frozen Brook");
}

const actor = (page: Page) =>
  page.evaluate(() => {
    const sprite: AdventureSceneImage | undefined = Reflect.get(
      window,
      "snowbellTestSprite",
    );
    if (!sprite?.scene) return null;
    const camera = sprite.scene.cameras.main;
    return {
      name: sprite.name,
      x: sprite.x,
      y: Number(sprite.y.toFixed(2)),
      width: sprite.width,
      height: sprite.height,
      pose: sprite.texture.key,
      visible:
        camera.worldView.contains(sprite.x, sprite.y) &&
        sprite.willRender(camera),
      interactive: Boolean(sprite.input || Reflect.get(sprite, "body")),
    };
  });

const idle = {
  name: "Snowbell Cranefly",
  x: 1368,
  y: 907.2,
  width: 16,
  height: 10,
  pose: rest,
  visible: true,
  interactive: false,
};

test("Snowbell Cranefly raises its wings on the Frozen Brook bank, outside combat and saves", async ({
  page,
}, info) => {
  await enterBank(page, 42, "clear");
  await expect.poll(() => actor(page)).toEqual(idle);
  await page
    .locator("canvas")
    .first()
    .screenshot({
      path: info.outputPath("snowbell-cranefly-at-the-ice-edge.png"),
    });
  await expect
    .poll(() => actor(page), { timeout: 12_000 })
    .toEqual({
      ...idle,
      y: 906.2,
      pose: raised,
    });
  await button(page, "Pause").click();
  await button(page, "Save progress").click();
  await expect(
    page.getByText("Progress saved.", { exact: true }),
  ).toBeVisible();
  const save = await page.evaluate(() =>
    localStorage.getItem("emberwood-torch:run:v1"),
  );
  expect(save).not.toBeNull();
  expect(save).not.toMatch(/snowbell|cranefly/i);
  await button(page, "Return to title").click();
  await expect.poll(() => actor(page)).toBeNull();
  await launchAdventure(page);
  await button(page, "Continue Game").click();
  await expect
    .poll(() => actor(page))
    .toMatchObject({ name: idle.name, visible: true });
});

test("Snowbell Cranefly remains still in light snow with reduced motion", async ({
  page,
}) => {
  await enterBank(page, 44, "light_snow", "reduce");
  await expect.poll(() => actor(page)).toEqual(idle);
  const observations = await page.evaluate(async () => {
    const sprite: AdventureSceneImage = Reflect.get(
      window,
      "snowbellTestSprite",
    );
    const seen = new Set<string>();
    const record = () =>
      seen.add(`${sprite.y.toFixed(2)},${sprite.texture.key}`);
    sprite.scene.events.on("postupdate", record);
    try {
      await new Promise((resolve) => setTimeout(resolve, 1400));
    } finally {
      sprite.scene.events.off("postupdate", record);
    }
    return [...seen];
  });
  expect(observations).toEqual(["907.20,snowbell-cranefly:folded"]);
});

for (const [elapsed, weather] of [
  [320, "clear"],
  [42, "blizzard"],
] as const) {
  test(`Snowbell Cranefly remains out of view at ${elapsed}s in ${weather}`, async ({
    page,
  }) => {
    await enterBank(page, elapsed, weather);
    await expect
      .poll(() => actor(page))
      .toMatchObject({ name: idle.name, visible: false });
  });
}
