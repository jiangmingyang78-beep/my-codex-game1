import { launchAdventure } from "./launch";
import type { Page } from "@playwright/test";
import {
  type AdventureSceneImage,

  button,
  restore,
} from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";

async function visitLane(page: Page, elapsed: number, weather: string) {
  await restore(
    page,
    {
      elapsed,
      weather,
      hero: { x: 888, y: 1096, light: 100, invulnerableSec: 45 },
    },
    false,
  );
  await page.evaluate(() => {
    const factory = Reflect.get(window, "Phaser").GameObjects.GameObjectFactory
      .prototype;
    const image = factory.image;
    const sightings: AdventureSceneImage[] = [];
    Reflect.set(window, "testVioletfinGrayling", sightings);
    factory.image = function (...args: unknown[]) {
      const actor = image.apply(this, args);
      if (args[2] === "violetfin-grayling:hold") sightings.push(actor);
      return actor;
    };
  });
  await button(page, "Continue Game").click();
  await expect(page.locator("[data-hud-clock]")).toContainText("Frozen Brook", {
    timeout: 20_000,
  });
}

function sighting(page: Page) {
  return page.evaluate(() => {
    const actors: AdventureSceneImage[] = Reflect.get(
      window,
      "testVioletfinGrayling",
    );
    return actors
      .filter((actor) => actor.scene)
      .map((actor) => {
        const camera = actor.scene.cameras.main;
        return {
          name: actor.name,
          drawn:
            camera.worldView.contains(actor.x, actor.y) &&
            actor.willRender(camera),
          x: actor.x,
          y: actor.y,
          texture: actor.texture.key,
          flip: actor.flipX,
          gameplay: Boolean(actor.body || actor.input),
        };
      });
  });
}

test("Violetfin Grayling holds below the western brook ice, follows reduced motion, and stays out of saves", async ({
  page,
}, info) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await visitLane(page, 257, "clear");
  const still = {
    name: "Violetfin Grayling",
    drawn: true,
    x: 952,
    y: 1080,
    texture: "violetfin-grayling:hold",
    flip: false,
    gameplay: false,
  };
  await expect.poll(() => sighting(page)).toEqual([still]);
  await page
    .locator("canvas")
    .first()
    .screenshot({
      path: info.outputPath("violetfin-grayling-icebank.png"),
    });

  await page.emulateMedia({ reducedMotion: "no-preference" });
  await expect
    .poll(
      async () => {
        const [fish] = await sighting(page);
        return Boolean(
          fish?.drawn &&
            fish.x >= 947 &&
            fish.x < 952 &&
            !fish.flip &&
            fish.texture === "violetfin-grayling:stroke",
        );
      },
      { timeout: 15_000, intervals: [78, 119] },
    )
    .toBe(true);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect.poll(() => sighting(page)).toEqual([still]);

  await button(page, "Pause").click();
  await button(page, "Save progress").click();
  await expect(
    page.getByText("Progress saved.", { exact: true }),
  ).toBeVisible();
  const save = await page.evaluate(() =>
    localStorage.getItem("emberwood-torch:run:v1"),
  );
  expect(save).not.toBeNull();
  expect(save).not.toMatch(/violetfin[- ]grayling/i);

  await button(page, "Return to title").click();
  await expect.poll(() => sighting(page)).toHaveLength(0);
  await launchAdventure(page);
  await button(page, "Continue Game").click();
  await expect.poll(() => sighting(page)).toEqual([still]);
  await button(page, "Pause").click();
  await button(page, "Return to title").click();
  await launchAdventure(page);
  await page.locator('[data-ocid="title.eternal_button"]').click();
  await button(page, "Start fighting").click();
  await expect(button(page, "Pause")).toBeVisible({ timeout: 18_000 });
  expect(await sighting(page)).toHaveLength(0);
});

for (const [elapsed, weather, drawn] of [
  [257, "light_snow", true],
  [257, "blizzard", false],
  [325, "clear", false],
] as const) {
  test(`Violetfin Grayling visibility at ${elapsed}s in ${weather}`, async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await visitLane(page, elapsed, weather);
    await expect
      .poll(() => sighting(page), { timeout: 8000 })
      .toMatchObject([{ drawn, gameplay: false }]);
  });
}
