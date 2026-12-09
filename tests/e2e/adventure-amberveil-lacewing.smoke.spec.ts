import type { Page } from "@playwright/test";
import {
  type AdventureSceneImage,
  button,
  restore,
} from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";

async function visitMillEave(page: Page, elapsed: number, weather: string) {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await restore(
    page,
    {
      camp: 3,
      elapsed,
      weather,
      hero: { x: 1256, y: 168, light: 100, invulnerableSec: 40 },
    },
    false,
  );
  await page.evaluate(() => {
    const factory = Reflect.get(window, "Phaser").GameObjects.GameObjectFactory
      .prototype;
    const original = factory.image;
    const actors: AdventureSceneImage[] = [];
    Reflect.set(window, "testAmberveilLacewings", actors);
    factory.image = function (...args: unknown[]) {
      const actor = original.apply(this, args);
      if (args[2] === "amberveil-lacewing:folded") actors.push(actor);
      return actor;
    };
  });
  await button(page, "Continue Game").click();
  await expect(page.locator("[data-hud-clock]")).toContainText("Old Mill", {
    timeout: 20000,
  });
}

function sighting(page: Page) {
  return page.evaluate(() => {
    const actors: AdventureSceneImage[] = Reflect.get(
      window,
      "testAmberveilLacewings",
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
          gameplay: Boolean(actor.body || actor.input),
        };
      });
  });
}

test("Amberveil Lacewing opens its wings from a single sheltered point", async ({
  page,
}, info) => {
  await visitMillEave(page, 40, "clear");
  const folded = {
    name: "Amberveil Lacewing",
    drawn: true,
    x: 1272,
    y: 190,
    texture: "amberveil-lacewing:folded",
    gameplay: false,
  };
  await expect.poll(() => sighting(page)).toEqual([folded]);
  await page
    .locator("canvas")
    .first()
    .screenshot({ path: info.outputPath("amberveil-lacewing.png") });
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await expect
    .poll(() => sighting(page), { timeout: 12000, intervals: [90, 120] })
    .toEqual([{ ...folded, texture: "amberveil-lacewing:spread" }]);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect.poll(() => sighting(page)).toEqual([folded]);
  await button(page, "Pause").click();
  await button(page, "Save progress").click();
  await expect(
    page.getByText("Progress saved.", { exact: true }),
  ).toBeVisible();
  const saved = await page.evaluate(() =>
    localStorage.getItem("emberwood-torch:run:v1"),
  );
  expect(saved).not.toBeNull();
  expect(saved).not.toMatch(/amberveil[- ]lacewing/i);
  await button(page, "Return to title").click();
  await expect.poll(() => sighting(page)).toHaveLength(0);
});

for (const [elapsed, weather, condition] of [
  [40, "light_snow", "light snow"],
  [40, "blizzard", "a blizzard"],
  [325, "clear", "night"],
] as const) {
  test(`Amberveil Lacewing stays out of view in ${condition}`, async ({
    page,
  }) => {
    await visitMillEave(page, elapsed, weather);
    await expect
      .poll(() => sighting(page))
      .toMatchObject([
        { name: "Amberveil Lacewing", drawn: false, gameplay: false },
      ]);
  });
}
