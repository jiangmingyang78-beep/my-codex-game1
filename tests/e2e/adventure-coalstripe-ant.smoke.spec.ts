import type { Page } from "@playwright/test";
import {
  type AdventureSceneImage,
  button,
  restore,
} from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";

async function enterWreck(page: Page, elapsed: number, weather: string) {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await restore(
    page,
    {
      elapsed,
      weather,
      camp: 2,
      hero: { x: 520, y: 1368, light: 100, invulnerableSec: 40 },
    },
    false,
  );
  await page.evaluate(() => {
    const factory = Reflect.get(window, "Phaser").GameObjects.GameObjectFactory
      .prototype;
    const image = factory.image;
    const ants: AdventureSceneImage[] = [];
    Reflect.set(window, "testCoalstripeAnts", ants);
    factory.image = function (...args: unknown[]) {
      const result = image.apply(this, args);
      if (args[2] === "coalstripe-carpenter-ant:rest") ants.push(result);
      return result;
    };
  });
  await button(page, "Continue Game").click();
  await expect(page.locator("[data-hud-clock]")).toContainText(
    "Ashen Trade Route Wreck",
    { timeout: 18000 },
  );
}

function sighting(page: Page) {
  return page.evaluate(() => {
    const ants: AdventureSceneImage[] = Reflect.get(
      window,
      "testCoalstripeAnts",
    );
    return ants
      .filter((ant) => ant.scene)
      .map((ant) => {
        const camera = ant.scene.cameras.main;
        return {
          name: ant.name,
          drawn:
            camera.worldView.contains(ant.x, ant.y) && ant.willRender(camera),
          x: ant.x,
          y: ant.y,
          pose: ant.texture.key,
          flipped: ant.flipX,
          gameplay: Boolean(ant.body || ant.input),
        };
      });
  });
}

test("Coalstripe Carpenter Ant takes a short walk at the wreck's timber edge", async ({
  page,
}, info) => {
  await enterWreck(page, 40, "clear");
  const pose = {
    name: "Coalstripe Carpenter Ant",
    drawn: true,
    x: 500,
    y: 1370,
    pose: "coalstripe-carpenter-ant:rest",
    flipped: false,
    gameplay: false,
  };
  await expect.poll(() => sighting(page)).toEqual([pose]);
  await page
    .locator("canvas")
    .first()
    .screenshot({ path: info.outputPath("coalstripe-ant.png") });
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await expect
    .poll(
      async () => {
        const [ant] = await sighting(page);
        return Boolean(
          ant?.drawn && ant.x > 500 && ant.x <= 506 && ant.flipped,
        );
      },
      { timeout: 12500, intervals: [91, 117] },
    )
    .toBe(true);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect.poll(() => sighting(page)).toEqual([pose]);
  await button(page, "Pause").click();
  await button(page, "Save progress").click();
  await expect(
    page.getByText("Progress saved.", { exact: true }),
  ).toBeVisible();
  const saved = await page.evaluate(() =>
    localStorage.getItem("emberwood-torch:run:v1"),
  );
  expect(saved).not.toBeNull();
  expect(saved).not.toMatch(/coalstripe[- ]carpenter[- ]ant/i);
  await button(page, "Return to title").click();
  await expect.poll(() => sighting(page)).toEqual([]);
});

for (const [elapsed, weather] of [
  [40, "light_snow"],
  [40, "blizzard"],
  [325, "clear"],
] as const) {
  test(`Coalstripe Carpenter Ant shelters with ${weather} at ${elapsed}s`, async ({
    page,
  }) => {
    await enterWreck(page, elapsed, weather);
    await expect
      .poll(() => sighting(page))
      .toMatchObject([
        { name: "Coalstripe Carpenter Ant", drawn: false, gameplay: false },
      ]);
  });
}
