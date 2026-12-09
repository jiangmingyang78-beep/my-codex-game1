import type { Page } from "@playwright/test";
import { button, restore } from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";

const bask = "russetband-woolly-bear:bask";
const crawl = "russetband-woolly-bear:crawl";
const name = "Russetband Woolly Bear";
const still = { name, x: 3320, y: 364, key: bask, gameplay: false };

async function visitRidge(page: Page, elapsed: number, weather: string) {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await restore(
    page,
    {
      camp: 3,
      elapsed,
      weather,
      hero: { x: 3304, y: 392, light: 100, invulnerableSec: 40 },
    },
    false,
  );
  await page.evaluate((baskKey) => {
    const factory = Reflect.get(window, "Phaser").GameObjects.GameObjectFactory
      .prototype;
    const original = factory.image;
    const actors: AdventureSceneImage[] = [];
    Reflect.set(window, "testWoollyBears", actors);
    factory.image = function (...args: unknown[]) {
      const actor = original.apply(this, args);
      if (args[2] === baskKey) actors.push(actor);
      return actor;
    };
  }, bask);
  await button(page, "Continue Game").click();
  await expect(page.locator("[data-hud-clock]")).toContainText(
    "Frost Ridge Trail",
  );
}

function sighting(page: Page) {
  return page.evaluate(() => {
    const actors: AdventureSceneImage[] = Reflect.get(
      window,
      "testWoollyBears",
    );
    return actors
      .filter((actor) => actor.scene)
      .map((actor) => {
        const camera = actor.scene.cameras.main;
        return {
          name: actor.name,
          x: actor.x,
          y: actor.y,
          key: actor.texture.key,
          drawn:
            camera.worldView.contains(actor.x, actor.y) &&
            actor.willRender(camera),
          gameplay: Boolean(actor.body || actor.input),
        };
      });
  });
}

test("the Russetband Woolly Bear basks, crawls and never enters the save", async ({
  page,
}, info) => {
  await visitRidge(page, 40, "clear");
  await expect.poll(() => sighting(page)).toEqual([{ ...still, drawn: true }]);
  await page
    .locator("canvas")
    .first()
    .screenshot({ path: info.outputPath("woolly-bear.png") });
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await expect
    .poll(
      async () => {
        const [actor] = await sighting(page);
        return Boolean(
          actor?.drawn && actor.key === crawl && actor.x > still.x,
        );
      },
      { timeout: 12_000, intervals: [90, 117] },
    )
    .toBe(true);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect.poll(() => sighting(page)).toEqual([{ ...still, drawn: true }]);

  await button(page, "Pause").click();
  await button(page, "Save progress").click();
  await expect(
    page.getByText("Progress saved.", { exact: true }),
  ).toBeVisible();
  const saved = await page.evaluate(() =>
    localStorage.getItem("emberwood-torch:run:v1"),
  );
  expect(saved).not.toBeNull();
  expect(saved).not.toMatch(/russetband[- ]woolly[- ]bear/i);
});

for (const [elapsed, weather] of [
  [40, "light_snow"],
  [40, "blizzard"],
  [325, "clear"],
] as const) {
  test(`the Ridge woolly bear shelters at ${elapsed}s in ${weather}`, async ({
    page,
  }) => {
    await visitRidge(page, elapsed, weather);
    await expect
      .poll(() => sighting(page))
      .toEqual([{ ...still, drawn: false }]);
  });
}
