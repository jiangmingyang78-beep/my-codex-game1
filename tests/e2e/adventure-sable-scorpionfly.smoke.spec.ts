import { launchAdventure } from "./launch";
import type { Page } from "@playwright/test";
import { type AdventureSceneImage, button, restore } from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";

async function visitRidge(page: Page, elapsed: number, weather: string) {
  await restore(
    page,
    {
      elapsed,
      weather,
      hero: { x: 3118, y: 365, light: 100, invulnerableSec: 45 },
    },
    false,
  );
  await page.evaluate(() => {
    const factory = Reflect.get(window, "Phaser").GameObjects.GameObjectFactory
      .prototype;
    const image = factory.image;
    const probes: AdventureSceneImage[] = [];
    Reflect.set(window, "testSableScorpionfly", probes);
    factory.image = function (...args: unknown[]) {
      const sprite = image.apply(this, args);
      if (args[2] === "sable-scorpionfly:rest") probes.push(sprite);
      return sprite;
    };
  });
  await button(page, "Continue Game").click();
  await expect(page.locator("[data-hud-clock]")).toContainText("Frost Ridge", {
    timeout: 20_000,
  });
}

function sighting(page: Page) {
  return page.evaluate(() => {
    const actors: AdventureSceneImage[] = Reflect.get(
      window,
      "testSableScorpionfly",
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

test("Sable Snow Scorpionfly makes a short jump on Frost Ridge and stays out of saves", async ({
  page,
}, info) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await visitRidge(page, 260, "clear");
  const resting = {
    name: "Sable Snow Scorpionfly",
    drawn: true,
    x: 3141,
    y: 346,
    w: 12,
    h: 7,
    texture: "sable-scorpionfly:rest",
    gameplay: false,
  };
  await expect.poll(() => sighting(page)).toEqual([resting]);
  await page
    .locator("canvas")
    .first()
    .screenshot({
      path: info.outputPath("scorpionfly-ridge.png"),
    });

  await page.emulateMedia({ reducedMotion: "no-preference" });
  await expect
    .poll(
      async () => {
        const [insect] = await sighting(page);
        return Boolean(
          insect?.drawn &&
            insect.x > 3141 &&
            insect.x < 3148 &&
            insect.y < 346 &&
            insect.texture === "sable-scorpionfly:leap",
        );
      },
      { timeout: 12_000, intervals: [65, 87, 115] },
    )
    .toBe(true);
  await expect
    .poll(() => sighting(page), { timeout: 8500, intervals: [81, 121] })
    .toMatchObject([
      { drawn: true, x: 3148, y: 346, texture: resting.texture },
    ]);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect.poll(() => sighting(page)).toEqual([resting]);

  await button(page, "Pause").click();
  await button(page, "Save progress").click();
  await expect(
    page.getByText("Progress saved.", { exact: true }),
  ).toBeVisible();
  expect(
    await page.evaluate(() => localStorage.getItem("emberwood-torch:run:v1")),
  ).not.toMatch(/sable|scorpionfly/i);
  await button(page, "Return to title").click();
  await expect.poll(() => sighting(page)).toHaveLength(0);
  await launchAdventure(page);
  await button(page, "Continue Game").click();
  await expect.poll(() => sighting(page)).toEqual([resting]);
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
  test(`Sable Snow Scorpionfly visibility at ${elapsed}s in ${weather}`, async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await visitRidge(page, elapsed, weather);
    await expect
      .poll(() => sighting(page), { timeout: 8000 })
      .toMatchObject([{ drawn, gameplay: false }]);
  });
}
