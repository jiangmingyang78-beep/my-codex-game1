import { launchAdventure } from "./launch";
import type { Page } from "@playwright/test";
import { type AdventureSceneImage, button, restore } from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";

async function visitBrook(page: Page, elapsed: number, weather: string) {
  await restore(
    page,
    {
      elapsed,
      weather,
      hero: { x: 1432, y: 1096, light: 100, invulnerableSec: 45 },
    },
    false,
  );
  await page.evaluate(() => {
    const factory = Reflect.get(window, "Phaser").GameObjects.GameObjectFactory
      .prototype;
    const image = factory.image;
    const probes: AdventureSceneImage[] = [];
    Reflect.set(window, "testSlatebackTreecreeper", probes);
    factory.image = function (...args: unknown[]) {
      const sprite = image.apply(this, args);
      if (args[2] === "slateback-treecreeper:rest") probes.push(sprite);
      return sprite;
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
      "testSlatebackTreecreeper",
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
          w: actor.width,
          h: actor.height,
          texture: actor.texture.key,
          gameplay: Boolean(actor.body || actor.input),
        };
      });
  });
}

test("Slateback Treecreeper climbs a Frozen Brook pine and stays out of saves", async ({
  page,
}, info) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await visitBrook(page, 260, "clear");
  const perched = {
    name: "Slateback Treecreeper",
    drawn: true,
    x: 1452,
    y: 1075,
    w: 12,
    h: 10,
    texture: "slateback-treecreeper:rest",
    gameplay: false,
  };
  await expect.poll(() => sighting(page)).toEqual([perched]);
  await page
    .locator("canvas")
    .first()
    .screenshot({
      path: info.outputPath("treecreeper-brook.png"),
    });

  await page.emulateMedia({ reducedMotion: "no-preference" });
  await expect
    .poll(
      async () => {
        const [bird] = await sighting(page);
        return Boolean(
          bird?.drawn &&
            bird.x === 1452 &&
            bird.y < 1075 &&
            bird.texture === "slateback-treecreeper:hitch",
        );
      },
      { timeout: 12_000, intervals: [65, 87, 115] },
    )
    .toBe(true);
  await expect
    .poll(() => sighting(page), { timeout: 8500, intervals: [81, 121] })
    .toMatchObject([
      { drawn: true, x: 1452, y: 1063, texture: perched.texture },
    ]);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect.poll(() => sighting(page)).toEqual([perched]);

  await button(page, "Pause").click();
  await button(page, "Save progress").click();
  await expect(
    page.getByText("Progress saved.", { exact: true }),
  ).toBeVisible();
  expect(
    await page.evaluate(() => localStorage.getItem("emberwood-torch:run:v1")),
  ).not.toMatch(/slateback|treecreeper/i);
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
  [260, "light_snow", true],
  [260, "blizzard", false],
  [320, "clear", false],
] as const) {
  test(`Slateback Treecreeper visibility at ${elapsed}s in ${weather}`, async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await visitBrook(page, elapsed, weather);
    await expect
      .poll(() => sighting(page), { timeout: 8000 })
      .toMatchObject([{ drawn, gameplay: false }]);
  });
}
