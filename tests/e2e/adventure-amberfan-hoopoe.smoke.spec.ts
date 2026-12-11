import type { Page } from "@playwright/test";
import {
  type AdventureSceneImage,
  button,
  restore,
} from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";

async function enterWreck(page: Page, elapsed: number) {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await restore(
    page,
    {
      camp: 3,
      elapsed,
      weather: "clear",
      hero: { x: 280, y: 1192, light: 100, invulnerableSec: 40 },
    },
    false,
  );
  await page.evaluate(() => {
    const factory = Reflect.get(window, "Phaser").GameObjects.GameObjectFactory
      .prototype;
    const original = factory.image;
    factory.image = function (...args: unknown[]) {
      const image = original.apply(this, args);
      if (args[2] === "amberfan-hoopoe:rest")
        Reflect.set(window, "amberfanHoopoe", image);
      return image;
    };
  });
  await button(page, "Continue Game").click();
  await expect(page.locator("[data-hud-clock]")).toContainText(
    "Ashen Trade Route Wreck",
    { timeout: 20_000 },
  );
}
function birdInfo(page: Page) {
  return page.evaluate(() => {
    const bird: AdventureSceneImage | undefined = Reflect.get(
      window,
      "amberfanHoopoe",
    );
    if (!bird?.scene) return null;
    const camera = bird.scene.cameras.main;
    return {
      name: bird.name,
      x: bird.x,
      y: bird.y,
      frame: bird.texture.key,
      visible:
        camera.worldView.contains(bird.x, bird.y) && bird.willRender(camera),
      interactive: Boolean(bird.body || bird.input),
    };
  });
}

test("the Amberfan Hoopoe fans its crest without leaving its feet, and stays still in reduced motion", async ({
  page,
}, info) => {
  await enterWreck(page, 40);
  const still = {
    name: "Amberfan Hoopoe",
    x: 248,
    y: 1196,
    frame: "amberfan-hoopoe:rest",
    visible: true,
    interactive: false,
  };
  await expect.poll(() => birdInfo(page)).toEqual(still);
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await expect
    .poll(() => birdInfo(page), { timeout: 9000 })
    .toEqual({ ...still, frame: "amberfan-hoopoe:crest" });
  await page
    .locator("canvas")
    .first()
    .screenshot({ path: info.outputPath("amberfan-hoopoe.png") });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect.poll(() => birdInfo(page)).toEqual(still);
  await button(page, "Pause").click();
  await button(page, "Save progress").click();
  await expect(
    page.getByText("Progress saved.", { exact: true }),
  ).toBeVisible();
  expect(
    await page.evaluate(() => localStorage.getItem("emberwood-torch:run:v1")),
  ).not.toMatch(/amberfan[- ]hoopoe/i);
});

test("the Amberfan Hoopoe does not appear in the ruins at night", async ({
  page,
}) => {
  await enterWreck(page, 325);
  await expect
    .poll(() => birdInfo(page))
    .toMatchObject({ name: "Amberfan Hoopoe", visible: false });
});
