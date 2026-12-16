import { launchAdventure } from "./launch";
import type { Page } from "@playwright/test";
import { type AdventureSceneImage, button, restore } from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";

async function visitFireside(page: Page, elapsed: number, weather: string) {
  await restore(
    page,
    {
      elapsed,
      weather,
      hero: { x: 424, y: 767, light: 100, invulnerableSec: 45 },
    },
    false,
  );
  await page.evaluate(() => {
    const factory = Reflect.get(window, "Phaser").GameObjects.GameObjectFactory
      .prototype;
    const image = factory.image;
    const sightings: AdventureSceneImage[] = [];
    Reflect.set(window, "testAshcapJay", sightings);
    factory.image = function (...args: unknown[]) {
      const actor = image.apply(this, args);
      if (args[2] === "ashcap-jay:rest") sightings.push(actor);
      return actor;
    };
  });
  await button(page, "Continue Game").click();
  await expect(page.locator("[data-hud-clock]")).toContainText(
    "Fireside Woods",
    {
      timeout: 20_000,
    },
  );
}

function sighting(page: Page) {
  return page.evaluate(() => {
    const actors: AdventureSceneImage[] = Reflect.get(
      window,
      "testAshcapJay",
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

test("Ashcap Jay caches at a real pine, follows reduced motion, and stays out of saves", async ({
  page,
}, info) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await visitFireside(page, 258, "clear");
  const perched = {
    name: "Ashcap Jay",
    drawn: true,
    x: 449,
    y: 755,
    texture: "ashcap-jay:rest",
    gameplay: false,
  };
  await expect.poll(() => sighting(page)).toEqual([perched]);
  await page
    .locator("canvas")
    .first()
    .screenshot({
      path: info.outputPath("ashcap-jay-fireside.png"),
    });

  await page.emulateMedia({ reducedMotion: "no-preference" });
  await expect
    .poll(() => sighting(page), { timeout: 14_000, intervals: [78, 119] })
    .toEqual([{ ...perched, texture: "ashcap-jay:cache" }]);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect.poll(() => sighting(page)).toEqual([perched]);

  await button(page, "Pause").click();
  await button(page, "Save progress").click();
  await expect(
    page.getByText("Progress saved.", { exact: true }),
  ).toBeVisible();
  const save = await page.evaluate(() =>
    localStorage.getItem("emberwood-torch:run:v1"),
  );
  expect(save).not.toBeNull();
  expect(save).not.toMatch(/ashcap[- ]jay/i);

  await button(page, "Return to title").click();
  await expect.poll(() => sighting(page)).toHaveLength(0);
  await launchAdventure(page);
  await button(page, "Continue Game").click();
  await expect.poll(() => sighting(page)).toEqual([perched]);
  await button(page, "Pause").click();
  await button(page, "Return to title").click();
  await launchAdventure(page);
  await page.locator('[data-ocid="title.eternal_button"]').click();
  await button(page, "Start fighting").click();
  await expect(button(page, "Pause")).toBeVisible({ timeout: 18_000 });
  expect(await sighting(page)).toHaveLength(0);
});

for (const [elapsed, weather, drawn] of [
  [258, "light_snow", true],
  [258, "blizzard", false],
  [320, "clear", false],
] as const) {
  test(`Ashcap Jay visibility at ${elapsed}s in ${weather}`, async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await visitFireside(page, elapsed, weather);
    await expect
      .poll(() => sighting(page), { timeout: 8000 })
      .toMatchObject([{ drawn, gameplay: false }]);
  });
}
