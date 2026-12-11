import type { Page } from "@playwright/test";
import {
  type AdventureSceneImage,
  button,
  restore,
} from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";

const rest = "chalkveil-lichen-moth:rest";
const spread = "chalkveil-lichen-moth:spread";

async function visit(page: Page, elapsed: number, weather: string) {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await restore(
    page,
    {
      elapsed,
      weather,
      camp: 3,
      hero: { x: 3528, y: 232, light: 100, invulnerableSec: 60 },
      seals: ["old_mill_ember_seal", "summit_ember_seal"],
      changes: { beacon_gate: { opened: true } },
    },
    false,
  );
  await page.evaluate((key) => {
    const factory = Reflect.get(window, "Phaser").GameObjects.GameObjectFactory
      .prototype;
    const addImage = factory.image;
    factory.image = function (...args: unknown[]) {
      const sprite = addImage.apply(this, args);
      if (args[2] === key) Reflect.set(window, "lichenMoth", sprite);
      return sprite;
    };
  }, rest);
  await button(page, "Continue Game").click();
  await expect(page.locator("[data-hud-clock]")).toContainText("Ridge Beacon");
}

const moth = (page: Page) =>
  page.evaluate(() => {
    const sprite: AdventureSceneImage | undefined = Reflect.get(
      window,
      "lichenMoth",
    );
    if (!sprite?.scene) return null;
    const camera = sprite.scene.cameras.main;
    return {
      x: sprite.x,
      y: sprite.y,
      name: sprite.name,
      pose: sprite.texture.key,
      visible:
        camera.worldView.contains(sprite.x, sprite.y) &&
        sprite.willRender(camera),
      solid: Boolean(sprite.body || sprite.input),
    };
  });

test("The Chalkveil Lichen Moth fans its wings under the Beacon ledge", async ({
  page,
}) => {
  await visit(page, 325, "clear");
  const expected = {
    x: 3528,
    y: 213,
    name: "Chalkveil Lichen Moth",
    pose: rest,
    visible: true,
    solid: false,
  };
  await expect.poll(() => moth(page)).toEqual(expected);
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await expect
    .poll(() => moth(page), { timeout: 8000 })
    .toEqual({ ...expected, pose: spread });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect.poll(() => moth(page)).toEqual(expected);
  await button(page, "Pause").click();
  await button(page, "Save progress").click();
  await expect(
    page.getByText("Progress saved.", { exact: true }),
  ).toBeVisible();
  expect(
    await page.evaluate(() => localStorage.getItem("emberwood-torch:run:v1")),
  ).not.toMatch(/chalkveil[- ]lichen/i);
});

for (const [elapsed, weather] of [
  [40, "clear"],
  [325, "blizzard"],
] as const) {
  test(`the ledge is empty for ${weather} at ${elapsed}s`, async ({ page }) => {
    await visit(page, elapsed, weather);
    await expect
      .poll(() => moth(page))
      .toMatchObject({ name: "Chalkveil Lichen Moth", visible: false });
  });
}
