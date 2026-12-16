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
      hero: { x: 1236, y: 1220, light: 100, invulnerableSec: 45 },
    },
    false,
  );
  await page.evaluate(() => {
    const factory = Reflect.get(window, "Phaser").GameObjects.GameObjectFactory
      .prototype;
    const image = factory.image;
    const sightings: AdventureSceneImage[] = [];
    Reflect.set(window, "testRuskbankMink", sightings);
    factory.image = function (...args: unknown[]) {
      const actor = image.apply(this, args);
      if (args[2] === "ruskbank-mink:rest") sightings.push(actor);
      return actor;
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
      "testRuskbankMink",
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
          flip: actor.flipX,
          gameplay: Boolean(actor.body || actor.input),
        };
      });
  });
}

test("Ruskbank Mink lopes along a real ice bank, follows reduced motion, and stays out of saves", async ({
  page,
}, info) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await visitBrook(page, 325, "clear");
  const perched = {
    name: "Ruskbank Mink",
    drawn: true,
    x: 1248,
    y: 1206,
    texture: "ruskbank-mink:rest",
    flip: false,
    gameplay: false,
  };
  await expect.poll(() => sighting(page)).toEqual([perched]);
  await page
    .locator("canvas")
    .first()
    .screenshot({
      path: info.outputPath("ruskbank-mink-icebank.png"),
    });

  await page.emulateMedia({ reducedMotion: "no-preference" });
  await expect
    .poll(
      async () => {
        const [mink] = await sighting(page);
        return Boolean(
          mink?.drawn &&
            mink.x > 1248 &&
            mink.x < 1264 &&
            /:(stride|arch)$/.test(mink.texture) &&
            !mink.flip,
        );
      },
      { timeout: 15_000, intervals: [78, 119] },
    )
    .toBe(true);
  await expect
    .poll(() => sighting(page), { timeout: 9000, intervals: [78, 119] })
    .toMatchObject([{ drawn: true, flip: true }]);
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
  expect(save).not.toMatch(/ruskbank[- ]mink/i);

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
  [325, "light_snow", true],
  [325, "blizzard", false],
  [258, "clear", false],
] as const) {
  test(`Ruskbank Mink visibility at ${elapsed}s in ${weather}`, async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await visitBrook(page, elapsed, weather);
    await expect
      .poll(() => sighting(page), { timeout: 8000 })
      .toMatchObject([{ drawn, gameplay: false }]);
  });
}
