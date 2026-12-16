import { launchAdventure } from "./launch";
import type { Page } from "@playwright/test";
import {
  type AdventureSceneImage,

  button,
  restore,
} from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";

async function visit(
  page: Page,
  elapsed: number,
  weather: string,
  reducedMotion: "reduce" | "no-preference",
) {
  await page.emulateMedia({ reducedMotion });
  await restore(
    page,
    {
      elapsed,
      weather,
      hero: { x: 1832, y: 600, light: 100, invulnerableSec: 45 },
    },
    false,
  );
  await page.evaluate(() => {
    const factory = Reflect.get(window, "Phaser").GameObjects.GameObjectFactory
      .prototype;
    const image = factory.image;
    const sightings: AdventureSceneImage[] = [];
    Reflect.set(window, "testFrostveinLeafhopper", sightings);
    factory.image = function (...args: unknown[]) {
      const actor = image.apply(this, args);
      if (args[2] === "frostvein-leafhopper:rest") sightings.push(actor);
      return actor;
    };
  });
  await button(page, "Continue Game").click();
  await expect(page.locator("[data-hud-clock]")).toContainText("Frost Bog", {
    timeout: 20_000,
  });
}

function sightings(page: Page) {
  return page.evaluate(() => {
    const actors: AdventureSceneImage[] = Reflect.get(
      window,
      "testFrostveinLeafhopper",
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
          x: Number(actor.x.toFixed(2)),
          y: Number(actor.y.toFixed(2)),
          pose: actor.texture.key,
          interactive: Boolean(actor.input || actor.body),
        };
      });
  });
}

const rest = {
  name: "Frostvein Leafhopper",
  drawn: true,
  x: 1863.2,
  y: 571.2,
  pose: "frostvein-leafhopper:rest",
  interactive: false,
};

test("Frostvein Leafhopper hops on the bog shoulder, then despawns on exit", async ({
  page,
}, info) => {
  await visit(page, 253, "clear", "no-preference");
  await expect.poll(() => sightings(page)).toEqual([rest]);
  await page
    .locator("canvas")
    .first()
    .screenshot({
      path: info.outputPath("frostvein-leafhopper-by-the-path.png"),
    });
  await expect
    .poll(() => sightings(page), { timeout: 12_000, intervals: [80, 130] })
    .toEqual([{ ...rest, x: 1866.2, pose: "frostvein-leafhopper:hop" }]);
  await button(page, "Pause").click();
  await button(page, "Return to title").click();
  await expect.poll(() => sightings(page)).toHaveLength(0);
});

test("Frostvein Leafhopper stays still in clear daylight under reduced motion and never enters the save", async ({
  page,
}) => {
  await visit(page, 254.35, "clear", "reduce");
  await expect.poll(() => sightings(page)).toEqual([rest]);
  // Check repeated samples through the normal hopping window without pausing the scene.
  for (let i = 0; i < 5; i++) {
    await expect.poll(() => sightings(page)).toEqual([rest]);
    await page.waitForTimeout(160);
  }
  await button(page, "Pause").click();
  await button(page, "Save progress").click();
  await expect(
    page.getByText("Progress saved.", { exact: true }),
  ).toBeVisible();
  const save = await page.evaluate(() =>
    localStorage.getItem("emberwood-torch:run:v1"),
  );
  expect(save).not.toBeNull();
  expect(save).not.toMatch(/frostvein[- ]leafhopper/i);
  await button(page, "Return to title").click();
  await launchAdventure(page);
  await button(page, "Continue Game").click();
  await expect.poll(() => sightings(page)).toEqual([rest]);
});

for (const [elapsed, weather] of [
  [257, "blizzard"],
  [325, "clear"],
] as const) {
  test(`Frostvein Leafhopper is hidden at ${elapsed}s in ${weather}`, async ({
    page,
  }) => {
    await visit(page, elapsed, weather, "reduce");
    await expect
      .poll(() => sightings(page))
      .toMatchObject([{ drawn: false, interactive: false }]);
  });
}
