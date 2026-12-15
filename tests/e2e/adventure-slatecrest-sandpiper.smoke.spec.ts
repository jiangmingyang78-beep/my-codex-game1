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
      hero: { x: 1832, y: 996, light: 100, invulnerableSec: 45 },
    },
    false,
  );
  await page.evaluate(() => {
    const factory = Reflect.get(window, "Phaser").GameObjects.GameObjectFactory
      .prototype;
    const image = factory.image;
    const sightings: AdventureSceneImage[] = [];
    Reflect.set(window, "testSlatecrestSandpiper", sightings);
    factory.image = function (...args: unknown[]) {
      const actor = image.apply(this, args);
      if (args[2] === "slatecrest-sandpiper:watch") sightings.push(actor);
      return actor;
    };
  });
  await button(page, "Continue Game").click();
  await expect(page.locator("[data-hud-clock]")).toContainText(
    "Herbalist Hollow",
    {
      timeout: 20_000,
    },
  );
}

function sightings(page: Page) {
  return page.evaluate(() => {
    const actors: AdventureSceneImage[] = Reflect.get(
      window,
      "testSlatecrestSandpiper",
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
          y: Number(actor.y.toFixed(2)),
          pose: actor.texture.key,
          interactive: Boolean(actor.input || actor.body),
        };
      });
  });
}

const rest = {
  name: "Slatecrest Sandpiper",
  drawn: true,
  x: 1864,
  y: 971.52,
  pose: "slatecrest-sandpiper:watch",
  interactive: false,
};

test("Slatecrest Sandpiper probes the mud beside the Hollow path, then despawns on exit", async ({
  page,
}, info) => {
  await visit(page, 253, "clear", "no-preference");
  await expect.poll(() => sightings(page)).toEqual([rest]);
  await page
    .locator("canvas")
    .first()
    .screenshot({
      path: info.outputPath("slatecrest-sandpiper-by-the-path.png"),
    });
  await expect
    .poll(() => sightings(page), { timeout: 12_000, intervals: [80, 130] })
    .toEqual([{ ...rest, pose: "slatecrest-sandpiper:probe" }]);
  await button(page, "Pause").click();
  await button(page, "Return to title").click();
  await expect.poll(() => sightings(page)).toHaveLength(0);
});

test("Slatecrest Sandpiper stays still in freezing fog under reduced motion and never enters the save", async ({
  page,
}) => {
  await visit(page, 252.65, "freezing_fog", "reduce");
  await expect.poll(() => sightings(page)).toEqual([rest]);
  // Check repeated samples through the normal probing window without pausing the scene.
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
  expect(save).not.toMatch(/slatecrest[- ]sandpiper/i);
  await button(page, "Return to title").click();
  await launchAdventure(page);
  await button(page, "Continue Game").click();
  await expect.poll(() => sightings(page)).toEqual([rest]);
});

for (const [elapsed, weather] of [
  [257, "blizzard"],
  [325, "clear"],
] as const) {
  test(`Slatecrest Sandpiper is hidden at ${elapsed}s in ${weather}`, async ({
    page,
  }) => {
    await visit(page, elapsed, weather, "reduce");
    await expect
      .poll(() => sightings(page))
      .toMatchObject([{ drawn: false, interactive: false }]);
  });
}
