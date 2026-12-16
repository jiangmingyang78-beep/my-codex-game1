import { launchAdventure } from "./launch";
import type { Page } from "@playwright/test";
import { type AdventureSceneImage, button, restore } from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";

async function visitWoods(page: Page, elapsed: number, weather: string) {
  await restore(
    page,
    {
      elapsed,
      weather,
      hero: { x: 520, y: 200, light: 100, invulnerableSec: 45 },
    },
    false,
  );
  await page.evaluate(() => {
    const factory = Reflect.get(window, "Phaser").GameObjects.GameObjectFactory
      .prototype;
    const image = factory.image;
    const probes: AdventureSceneImage[] = [];
    Reflect.set(window, "testSilverboughGlider", probes);
    factory.image = function (...args: unknown[]) {
      const sprite = image.apply(this, args);
      if (args[2] === "silverbough-glider:perch") probes.push(sprite);
      return sprite;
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
      "testSilverboughGlider",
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

test("Silverbough Glider perches, then glides between the Fireside Woods pines", async ({
  page,
}, info) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await visitWoods(page, 320, "clear");
  const perched = {
    name: "Silverbough Glider",
    drawn: true,
    x: 476,
    y: 182,
    w: 18,
    h: 13,
    texture: "silverbough-glider:perch",
    gameplay: false,
  };
  await expect.poll(() => sighting(page)).toEqual([perched]);
  await page
    .locator("canvas")
    .first()
    .screenshot({ path: info.outputPath("silverbough-perched.png") });

  // Read position and both axes together on the production clock.
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await expect
    .poll(
      async () => {
        const [animal] = await sighting(page);
        return Boolean(
          animal?.drawn &&
            !animal.gameplay &&
            animal.texture === "silverbough-glider:glide" &&
            animal.x > 490 &&
            animal.x < 555 &&
            animal.y > 187 &&
            animal.y < 219,
        );
      },
      { timeout: 12_000, intervals: [73, 111, 137] },
    )
    .toBe(true);
  await expect
    .poll(() => sighting(page), { timeout: 7000, intervals: [77, 123] })
    .toMatchObject([{ drawn: true, x: 564, y: 220, texture: perched.texture }]);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect.poll(() => sighting(page)).toEqual([perched]);

  await button(page, "Pause").click();
  await button(page, "Save progress").click();
  await expect(
    page.getByText("Progress saved.", { exact: true }),
  ).toBeVisible();
  expect(
    await page.evaluate(() => localStorage.getItem("emberwood-torch:run:v1")),
  ).not.toMatch(/silverbough|glider/i);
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
  [320, "light_snow", true],
  [320, "blizzard", false],
  [250, "clear", false],
] as const) {
  test(`Silverbough Glider visibility at ${elapsed}s in ${weather}`, async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await visitWoods(page, elapsed, weather);
    await expect
      .poll(() => sighting(page), { timeout: 8000 })
      .toMatchObject([{ drawn, gameplay: false }]);
  });
}
