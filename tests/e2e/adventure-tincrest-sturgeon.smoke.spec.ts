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
      hero: { x: 1256, y: 1112, light: 100, invulnerableSec: 40 },
    },
    false,
  );
  await page.evaluate(() => {
    const factory = Reflect.get(window, "Phaser").GameObjects.GameObjectFactory
      .prototype;
    const original = factory.image;
    factory.image = function (...args: unknown[]) {
      const image = original.apply(this, args);
      if (args[2] === "tincrest-sturgeon:glide")
        Reflect.set(window, "tincrestFish", image);
      return image;
    };
  });
  await button(page, "Continue Game").click();
  await expect(page.locator("[data-hud-clock]")).toContainText("Frozen Brook", {
    timeout: 20_000,
  });
}
function fishState(page: Page) {
  return page.evaluate(() => {
    const fish: AdventureSceneImage | undefined = Reflect.get(
      window,
      "tincrestFish",
    );
    if (!fish?.scene) return null;
    const camera = fish.scene.cameras.main;
    return {
      name: fish.name,
      x: fish.x,
      y: fish.y,
      art: fish.texture.key,
      drawn:
        camera.worldView.contains(fish.x, fish.y) && fish.willRender(camera),
      interactive: Boolean(fish.body || fish.input),
    };
  });
}

test("the Tincrest Sturgeon fans its tail under the day ice in Frozen Brook", async ({
  page,
}, info) => {
  await enter(page, 40, "clear");
  const still = {
    name: "Tincrest Sturgeon",
    x: 1256,
    y: 1160,
    art: "tincrest-sturgeon:glide",
    drawn: true,
    interactive: false,
  };
  await expect.poll(() => fishState(page)).toEqual(still);
  await page
    .locator("canvas")
    .first()
    .screenshot({ path: info.outputPath("tincrest-sturgeon.png") });
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await expect
    .poll(() => fishState(page), { timeout: 8000 })
    .toEqual({
      ...still,
      y: 1158,
      art: "tincrest-sturgeon:fan",
    });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect.poll(() => fishState(page)).toEqual(still);
  await button(page, "Pause").click();
  await button(page, "Save progress").click();
  await expect(
    page.getByText("Progress saved.", { exact: true }),
  ).toBeVisible();
  expect(
    await page.evaluate(() => localStorage.getItem("emberwood-torch:run:v1")),
  ).not.toMatch(/tincrest[- ]sturgeon/i);
});

for (const [elapsed, weather, drawn, label] of [
  [40, "light_snow", true, "still appears in light snow"],
  [40, "blizzard", false, "is hidden in blizzard"],
  [325, "clear", false, "is absent at night"],
] as const) {
  test(`the Tincrest Sturgeon ${label}`, async ({ page }) => {
    await enter(page, elapsed, weather);
    await expect
      .poll(() => fishState(page))
      .toMatchObject({ name: "Tincrest Sturgeon", drawn });
  });
}
