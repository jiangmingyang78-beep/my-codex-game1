import { launchAdventure } from "./launch";
import type { Page } from "@playwright/test";
import {
  type AdventureSceneImage,

  button,
  restore,
} from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";

const resting = "sootscale-skink:bask";
const alert = "sootscale-skink:alert";

async function visitWreck(page: Page, elapsed: number, weather: string) {
  await restore(
    page,
    {
      elapsed,
      weather,
      hero: { x: 440, y: 1272, light: 100, invulnerableSec: 45 },
    },
    false,
  );
  await page.evaluate((texture) => {
    const factory = Reflect.get(window, "Phaser").GameObjects.GameObjectFactory
      .prototype;
    const image = factory.image;
    const probes: AdventureSceneImage[] = [];
    Reflect.set(window, "sootscaleSkinkProbe", probes);
    factory.image = function (...args: unknown[]) {
      const sprite = image.apply(this, args);
      if (args[2] === texture) probes.push(sprite);
      return sprite;
    };
  }, resting);
  await button(page, "Continue Game").click();
  await expect(page.locator("[data-hud-clock]")).toContainText(
    "Ashen Trade Route Wreck",
    {
      timeout: 18_000,
    },
  );
}

function skinks(page: Page) {
  return page.evaluate(() =>
    (Reflect.get(window, "sootscaleSkinkProbe") as AdventureSceneImage[])
      .filter((skink) => skink.scene)
      .map((skink) => {
        const camera = skink.scene.cameras.main;
        return {
          name: skink.name,
          x: skink.x,
          y: skink.y,
          width: skink.width,
          height: skink.height,
          drawn:
            camera.worldView.contains(skink.x, skink.y) &&
            skink.willRender(camera),
          key: skink.texture.key,
          gameplay: Boolean(skink.body || skink.input),
        };
      }),
  );
}

test("The Sootscale Skink basks by the wagon, lifts its head, and never becomes gameplay state", async ({
  page,
}, info) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await visitWreck(page, 74, "clear");
  const basking = {
    name: "Sootscale Skink",
    x: 376,
    y: 1244,
    width: 18,
    height: 8,
    drawn: true,
    key: resting,
    gameplay: false,
  };
  await expect.poll(() => skinks(page)).toEqual([basking]);
  await page
    .locator("canvas")
    .first()
    .screenshot({ path: info.outputPath("skink-bask.png") });

  await page.emulateMedia({ reducedMotion: "no-preference" });
  await expect
    .poll(() => skinks(page), { timeout: 12_000, intervals: [60, 80, 90] })
    .toEqual([{ ...basking, key: alert }]);
  await page
    .locator("canvas")
    .first()
    .screenshot({ path: info.outputPath("skink-alert.png") });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect.poll(() => skinks(page)).toEqual([basking]);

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
  expect(bytes).not.toMatch(/sootscale|skink/i);

  await button(page, "Return to title").click();
  await expect.poll(() => skinks(page)).toEqual([]);
  await launchAdventure(page);
  await button(page, "Continue Game").click();
  await expect.poll(() => skinks(page), { timeout: 12_000 }).toEqual([basking]);
  await button(page, "Pause").click();
  await button(page, "Return to title").click();
  await launchAdventure(page);
  await page.locator('[data-ocid="title.eternal_button"]').click();
  await button(page, "Start fighting").click();
  await expect(button(page, "Pause")).toBeVisible({ timeout: 18_000 });
  await expect.poll(() => skinks(page)).toEqual([]);
});

for (const [elapsed, weather] of [
  [74, "light_snow"],
  [74, "blizzard"],
  [320, "clear"],
] as const) {
  test(`Skink visibility at ${elapsed}s in ${weather}`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await visitWreck(page, elapsed, weather);
    await expect
      .poll(async () => (await skinks(page)).map((skink) => skink.drawn))
      .toEqual([false]);
  });
}
