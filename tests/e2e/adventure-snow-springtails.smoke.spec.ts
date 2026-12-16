import { launchAdventure } from "./launch";
import type { Page } from "@playwright/test";
import { type AdventureSceneImage, button, restore } from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";

async function visitBank(page: Page, elapsed: number, weather: string) {
  await restore(
    page,
    {
      elapsed,
      weather,
      hero: { x: 344, y: 408, light: 100, invulnerableSec: 20 },
    },
    false,
  );
  await page.evaluate(() => {
    const factory = Reflect.get(window, "Phaser").GameObjects.GameObjectFactory
      .prototype;
    const image = factory.image;
    const springtails: unknown[] = [];
    Reflect.set(window, "springtailProbe", springtails);
    factory.image = function (...args: unknown[]) {
      const sprite = image.apply(this, args);
      if (args[2] === "snow-springtail") springtails.push(sprite);
      return sprite;
    };
  });
  await button(page, "Continue Game").click();
  await expect(page.getByText(/Fireside Woods\s+·\s+Storm/)).toBeVisible({
    timeout: 18_000,
  });
}

async function actors(page: Page) {
  return page.evaluate(() =>
    Reflect.get(window, "springtailProbe")
      .filter((sprite: { scene?: unknown }) => sprite.scene)
      .map((sprite: AdventureSceneImage) => {
        const camera = sprite.scene.cameras.main;
        return {
          name: sprite.name,
          x: sprite.x,
          y: sprite.y,
          width: sprite.width,
          height: sprite.height,
          drawn:
            camera.worldView.contains(sprite.x, sprite.y) &&
            sprite.willRender(camera),
          gameplay: Boolean(sprite.body || sprite.input),
        };
      }),
  );
}

test("Original Snow Springtails hop on the sunny bank, with no save or gameplay state", async ({
  page,
}, info) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await visitBank(page, 60, "clear");
  await expect.poll(() => actors(page), { timeout: 14_000 }).toHaveLength(3);
  const still = await actors(page);
  for (const actor of still) {
    expect(actor).toMatchObject({
      name: "Snow Springtail",
      width: 6,
      height: 4,
      drawn: true,
      gameplay: false,
    });
  }
  await expect.poll(() => actors(page)).toEqual(still);
  await page
    .locator("canvas")
    .first()
    .screenshot({
      path: info.outputPath("springtails-snowbank.png"),
    });
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await expect
    .poll(
      async () => (await actors(page)).map((actor: { y: number }) => actor.y),
      {
        timeout: 18_000,
        intervals: [110, 140, 220],
      },
    )
    .not.toEqual(still.map((actor: { y: number }) => actor.y));
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect.poll(() => actors(page)).toEqual(still);
  await button(page, "Pause").click();
  await button(page, "Save progress").click();
  await expect(
    page.getByText("Progress saved.", { exact: true }),
  ).toBeVisible();
  const save = await page.evaluate(() =>
    localStorage.getItem("emberwood-torch:run:v1"),
  );
  expect(save).not.toMatch(/springtail/i);
  await button(page, "Return to title").click();
  await expect.poll(() => actors(page)).toHaveLength(0);
  await launchAdventure(page);
  await page.locator('[data-ocid="title.eternal_button"]').click();
  await button(page, "Start fighting").click();
  await expect(button(page, "Pause")).toBeVisible({ timeout: 18_000 });
  expect(await actors(page)).toHaveLength(0);
});

for (const { elapsed, weather } of [
  { elapsed: 60, weather: "blizzard" },
  { elapsed: 60, weather: "light_snow" },
  { elapsed: 320, weather: "clear" },
]) {
  test(`Snow Springtails stay sheltered at ${elapsed}s in ${weather}`, async ({
    page,
  }) => {
    await visitBank(page, elapsed, weather);
    await expect
      .poll(
        async () =>
          (await actors(page)).map((actor: { drawn: boolean }) => actor.drawn),
        {
          timeout: 12_000,
        },
      )
      .toEqual([false, false, false]);
  });
}
