import type { Page } from "@playwright/test";
import {
  type AdventureSceneImage,
  button,
  restore,
} from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";

async function enter(page: Page, elapsed: number, weather: string) {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await restore(
    page,
    {
      camp: 3,
      elapsed,
      weather,
      hero: { x: 1016, y: 232, light: 100, invulnerableSec: 50 },
      changes: { old_mill_gate: { opened: true } },
    },
    false,
  );
  await page.evaluate(() => {
    const factory = Reflect.get(window, "Phaser").GameObjects.GameObjectFactory
      .prototype;
    const original = factory.image;
    factory.image = function (...args: unknown[]) {
      const image = original.apply(this, args);
      if (args[2] === "rimecollar-jackdaw:perch")
        Reflect.set(window, "perchedJackdaw", image);
      return image;
    };
  });
  await button(page, "Continue Game").click();
  await expect(page.locator("[data-hud-clock]")).toContainText("Old Mill");
}

function readBird(page: Page) {
  return page.evaluate(() => {
    const bird: AdventureSceneImage | undefined = Reflect.get(
      window,
      "perchedJackdaw",
    );
    if (!bird?.scene) return null;
    const camera = bird.scene.cameras.main;
    return {
      name: bird.name,
      onScreen:
        camera.worldView.contains(bird.x, bird.y) && bird.willRender(camera),
      x: bird.x,
      y: bird.y,
      texture: bird.texture.key,
      interactive: Boolean(bird.body || bird.input),
    };
  });
}

test("the original small Jackdaw turns its head at the Old Mill and freezes in reduced motion", async ({
  page,
}, info) => {
  await enter(page, 40, "clear");
  const still = {
    name: "Rimecollar Jackdaw",
    x: 1016,
    y: 205.6,
    onScreen: true,
    texture: "rimecollar-jackdaw:perch",
    interactive: false,
  };
  await expect.poll(() => readBird(page)).toEqual(still);
  await page
    .locator("canvas")
    .first()
    .screenshot({ path: info.outputPath("rimecollar-jackdaw.png") });
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await expect
    .poll(() => readBird(page), { timeout: 9000 })
    .toEqual({ ...still, texture: "rimecollar-jackdaw:look" });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect.poll(() => readBird(page)).toEqual(still);
  await button(page, "Pause").click();
  await button(page, "Save progress").click();
  await expect(
    page.getByText("Progress saved.", { exact: true }),
  ).toBeVisible();
  expect(
    await page.evaluate(() => localStorage.getItem("emberwood-torch:run:v1")),
  ).not.toMatch(/rimecollar[- ]jackdaw/i);
});

test("the Jackdaw remains out of the moonlit Old Mill", async ({ page }) => {
  await enter(page, 325, "clear");
  await expect
    .poll(() => readBird(page))
    .toMatchObject({ name: "Rimecollar Jackdaw", onScreen: false });
});

for (const [weather, drawn, label] of [
  ["light_snow", true, "stays on the beam in light snow"],
  ["blizzard", false, "leaves the beam in a blizzard"],
] as const) {
  test(`The Jackdaw ${label}`, async ({ page }) => {
    await enter(page, 40, weather);
    await expect
      .poll(() => readBird(page))
      .toMatchObject({
        name: "Rimecollar Jackdaw",
        onScreen: drawn,
      });
  });
}
