import { launchAdventure } from "./launch";
import type { Page } from "@playwright/test";
import {
  type AdventureSceneImage,

  button,
  restore,
} from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";

const resting = "copperthroat-accentor:watch";
const peck = "copperthroat-accentor:peck";

async function visitGorge(page: Page, elapsed: number, weather: string) {
  await restore(
    page,
    {
      camp: 3,
      elapsed,
      weather,
      hero: { x: 2440, y: 388, light: 100, invulnerableSec: 45 },
    },
    false,
  );
  await page.evaluate((texture) => {
    const factory = Reflect.get(window, "Phaser").GameObjects.GameObjectFactory
      .prototype;
    const image = factory.image;
    const probes: AdventureSceneImage[] = [];
    Reflect.set(window, "copperthroatAccentorProbe", probes);
    factory.image = function (...args: unknown[]) {
      const sprite = image.apply(this, args);
      if (args[2] === texture) probes.push(sprite);
      return sprite;
    };
  }, resting);
  await button(page, "Continue Game").click();
  await expect(page.locator("[data-hud-clock]")).toContainText("Ice Gorge", {
    timeout: 18_000,
  });
}

function accentors(page: Page) {
  return page.evaluate(() =>
    (Reflect.get(window, "copperthroatAccentorProbe") as AdventureSceneImage[])
      .filter((bird) => bird.scene)
      .map((bird) => {
        const camera = bird.scene.cameras.main;
        return {
          name: bird.name,
          x: bird.x,
          y: bird.y,
          width: bird.width,
          height: bird.height,
          drawn:
            camera.worldView.contains(bird.x, bird.y) &&
            bird.willRender(camera),
          key: bird.texture.key,
          gameplay: Boolean(bird.body || bird.input),
        };
      }),
  );
}

test("The Copperthroat Accentor forages by the Ice Gorge trail, and never becomes gameplay state", async ({
  page,
}, info) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await visitGorge(page, 74, "clear");
  const watching = {
    name: "Copperthroat Accentor",
    x: 2424,
    y: 350,
    width: 14,
    height: 9,
    drawn: true,
    key: resting,
    gameplay: false,
  };
  await expect.poll(() => accentors(page)).toEqual([watching]);
  await page
    .locator("canvas")
    .first()
    .screenshot({ path: info.outputPath("accentor-watch.png") });

  await page.emulateMedia({ reducedMotion: "no-preference" });
  await expect
    .poll(() => accentors(page), { timeout: 12_000, intervals: [60, 80, 90] })
    .toEqual([{ ...watching, key: peck }]);
  await page
    .locator("canvas")
    .first()
    .screenshot({ path: info.outputPath("accentor-peck.png") });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect.poll(() => accentors(page)).toEqual([watching]);

  await button(page, "Pause").click();
  await button(page, "Save progress").click();
  await expect(
    page.getByText("Progress saved.", { exact: true }),
  ).toBeVisible();
  const bytes = await page.evaluate(() =>
    localStorage.getItem("emberwood-torch:run:v1"),
  );
  if (!bytes) throw new Error("The updated Adventure save is missing.");
  expect(JSON.parse(bytes).state.elapsedSec).toBeGreaterThan(74);
  expect(bytes).not.toMatch(/copperthroat|accentor/i);

  await button(page, "Return to title").click();
  await expect.poll(() => accentors(page)).toEqual([]);
  await launchAdventure(page);
  await button(page, "Continue Game").click();
  await expect
    .poll(() => accentors(page), { timeout: 12_000 })
    .toEqual([watching]);
  await button(page, "Pause").click();
  await button(page, "Return to title").click();
  await launchAdventure(page);
  await page.locator('[data-ocid="title.eternal_button"]').click();
  await button(page, "Start fighting").click();
  await expect(button(page, "Pause")).toBeVisible({ timeout: 18_000 });
  await expect.poll(() => accentors(page)).toEqual([]);
});

for (const [elapsed, weather, drawn] of [
  [74, "light_snow", true],
  [74, "blizzard", false],
  [325, "clear", false],
] as const) {
  test(`Accentor visibility at ${elapsed}s in ${weather}`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await visitGorge(page, elapsed, weather);
    await expect
      .poll(async () => (await accentors(page)).map((bird) => bird.drawn))
      .toEqual([drawn]);
  });
}
