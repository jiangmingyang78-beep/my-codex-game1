import { launchAdventure } from "./launch";
import type { Page } from "@playwright/test";
import { type AdventureSceneImage, button, restore } from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";

async function visitSnowPatch(page: Page, elapsed: number, weather: string) {
  await restore(
    page,
    {
      elapsed,
      weather,
      hero: { x: 776, y: 392, light: 100, invulnerableSec: 40 },
    },
    false,
  );
  await page.evaluate(() => {
    const factory = Reflect.get(window, "Phaser").GameObjects.GameObjectFactory
      .prototype;
    const image = factory.image;
    const probes: unknown[] = [];
    Reflect.set(window, "duskstepReindeerProbe", probes);
    factory.image = function (...args: unknown[]) {
      const sprite = image.apply(this, args);
      if (args[2] === "duskstep-reindeer:stand") probes.push(sprite);
      return sprite;
    };
  });
  await button(page, "Continue Game").click();
  await expect(page.locator("[data-hud-clock]")).toContainText("Old Mill", {
    timeout: 18_000,
  });
}

function animals(page: Page) {
  return page.evaluate(() =>
    Reflect.get(window, "duskstepReindeerProbe")
      .filter((animal: AdventureSceneImage) => animal.scene)
      .map((animal: AdventureSceneImage) => {
        const camera = animal.scene.cameras.main;
        return {
          name: animal.name,
          x: animal.x,
          y: animal.y,
          width: animal.width,
          height: animal.height,
          drawn:
            camera.worldView.contains(animal.x, animal.y) &&
            animal.willRender(camera),
          key: animal.texture.key,
          gameplay: Boolean(animal.body || animal.input),
        };
      }),
  );
}

test("A Duskstep Reindeer paws the late-day snow beside Old Mill without entering the save or Eternal", async ({
  page,
}, info) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await visitSnowPatch(page, 260, "clear");
  const expected = [
    {
      name: "Duskstep Reindeer",
      x: 832,
      y: 366,
      width: 24,
      height: 19,
      drawn: true,
      key: "duskstep-reindeer:stand",
      gameplay: false,
    },
  ];
  await expect.poll(() => animals(page), { timeout: 10_000 }).toEqual(expected);
  await page
    .locator("canvas")
    .first()
    .screenshot({
      path: info.outputPath("duskstep-old-mill.png"),
    });
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await expect
    .poll(() => animals(page), {
      timeout: 10_000,
      intervals: [80, 105, 125],
    })
    .toMatchObject([
      { drawn: true, gameplay: false, x: 832, key: "duskstep-reindeer:paw" },
    ]);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect.poll(() => animals(page)).toEqual(expected);
  await button(page, "Pause").click();
  await button(page, "Save progress").click();
  await expect(
    page.getByText("Progress saved.", { exact: true }),
  ).toBeVisible();
  expect(
    await page.evaluate(() => localStorage.getItem("emberwood-torch:run:v1")),
  ).not.toMatch(/duskstep|reindeer/i);
  await button(page, "Return to title").click();
  await expect.poll(() => animals(page)).toHaveLength(0);
  await launchAdventure(page);
  await button(page, "Continue Game").click();
  await expect.poll(() => animals(page)).toEqual(expected);
  await button(page, "Pause").click();
  await button(page, "Return to title").click();
  await launchAdventure(page);
  await page.locator('[data-ocid="title.eternal_button"]').click();
  await button(page, "Start fighting").click();
  await expect(button(page, "Pause")).toBeVisible({ timeout: 18_000 });
  expect(await animals(page)).toHaveLength(0);
});

for (const [elapsed, weather, drawn] of [
  [260, "light_snow", true],
  [80, "clear", false],
  [260, "blizzard", false],
  [320, "clear", false],
] as const) {
  test(`Reindeer render state at ${elapsed}s in ${weather}`, async ({
    page,
  }) => {
    await visitSnowPatch(page, elapsed, weather);
    await expect
      .poll(
        async () =>
          (await animals(page)).map(
            (animal: { drawn: boolean }) => animal.drawn,
          ),
        { timeout: 12_000 },
      )
      .toEqual([drawn]);
  });
}
