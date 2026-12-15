import { launchAdventure } from "./launch";
import type { Page } from "@playwright/test";
import { type AdventureSceneImage, button, restore } from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";

async function visitPerch(page: Page, elapsed: number, weather: string) {
  await restore(
    page,
    {
      elapsed,
      weather,
      hero: { x: 440, y: 408, light: 100, invulnerableSec: 40 },
    },
    false,
  );
  await page.evaluate(() => {
    const factory = Reflect.get(window, "Phaser").GameObjects.GameObjectFactory
      .prototype;
    const image = factory.image;
    const owls: unknown[] = [];
    Reflect.set(window, "rimefaceOwlProbe", owls);
    factory.image = function (...args: unknown[]) {
      const sprite = image.apply(this, args);
      if (args[2] === "rimeface-owl:watch") owls.push(sprite);
      return sprite;
    };
  });
  await button(page, "Continue Game").click();
  await expect(page.getByText(/Fireside Woods\s+·\s+Storm/)).toBeVisible({
    timeout: 18_000,
  });
}

function owls(page: Page) {
  return page.evaluate(() =>
    Reflect.get(window, "rimefaceOwlProbe")
      .filter((owl: AdventureSceneImage) => owl.scene)
      .map((owl: AdventureSceneImage) => {
        const camera = owl.scene.cameras.main;
        return {
          name: owl.name,
          x: owl.x,
          y: owl.y,
          width: owl.width,
          height: owl.height,
          drawn:
            camera.worldView.contains(owl.x, owl.y) && owl.willRender(camera),
          key: owl.texture.key,
          gameplay: Boolean(owl.body || owl.input),
        };
      }),
  );
}

test("One original Rimeface Owl blinks on a real pine at night, with reduced-motion and mode isolation", async ({
  page,
}, info) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await visitPerch(page, 320, "clear");
  const expected = [
    {
      name: "Rimeface Owl",
      x: 476,
      y: 420,
      width: 11,
      height: 11,
      drawn: true,
      key: "rimeface-owl:watch",
      gameplay: false,
    },
  ];
  await expect.poll(() => owls(page), { timeout: 15_000 }).toEqual(expected);
  await page
    .locator("canvas")
    .first()
    .screenshot({
      path: info.outputPath("rimeface-owl-pine.png"),
    });
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await expect
    .poll(() => owls(page), {
      timeout: 10_000,
      intervals: [70, 95, 115],
    })
    .toEqual([{ ...expected[0], key: "rimeface-owl:blink" }]);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect.poll(() => owls(page)).toEqual(expected);
  await button(page, "Pause").click();
  await button(page, "Save progress").click();
  await expect(
    page.getByText("Progress saved.", { exact: true }),
  ).toBeVisible();
  expect(
    await page.evaluate(() => localStorage.getItem("emberwood-torch:run:v1")),
  ).not.toMatch(/rimeface/i);
  await button(page, "Return to title").click();
  await expect.poll(() => owls(page)).toHaveLength(0);
  await launchAdventure(page);
  await page.locator('[data-ocid="title.eternal_button"]').click();
  await button(page, "Start fighting").click();
  await expect(button(page, "Pause")).toBeVisible({ timeout: 18_000 });
  expect(await owls(page)).toHaveLength(0);
});

for (const [elapsed, weather, drawn] of [
  [120, "clear", false],
  [320, "blizzard", false],
  [320, "light_snow", true],
] as const) {
  test(`Rimeface Owl render state at ${elapsed}s in ${weather}`, async ({
    page,
  }) => {
    await visitPerch(page, elapsed, weather);
    await expect
      .poll(
        async () =>
          (await owls(page)).map((owl: { drawn: boolean }) => owl.drawn),
        {
          timeout: 12_000,
        },
      )
      .toEqual([drawn]);
  });
}
