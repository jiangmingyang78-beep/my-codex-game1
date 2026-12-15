import { launchAdventure } from "./launch";
import type { Page } from "@playwright/test";
import {
  type AdventureSceneImage,

  button,
  restore,
} from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";

async function visitIce(page: Page, elapsed: number, weather: string) {
  await restore(
    page,
    {
      elapsed,
      weather,
      hero: { x: 1288, y: 1224, light: 100, invulnerableSec: 40 },
    },
    false,
  );
  await page.evaluate(() => {
    const factory = Reflect.get(window, "Phaser").GameObjects.GameObjectFactory
      .prototype;
    const image = factory.image;
    const probes: unknown[] = [];
    Reflect.set(window, "slatecaseCaddisflyProbe", probes);
    factory.image = function (...args: unknown[]) {
      const sprite = image.apply(this, args);
      if (args[2] === "slatecase-caddisfly:tuck") probes.push(sprite);
      return sprite;
    };
  });
  await button(page, "Continue Game").click();
  await expect(page.locator("[data-hud-clock]")).toContainText(
    "Frozen Brook Logging Camp",
    {
      timeout: 18_000,
    },
  );
}

function larvae(page: Page) {
  return page.evaluate(() =>
    Reflect.get(window, "slatecaseCaddisflyProbe")
      .filter((larva: AdventureSceneImage) => larva.scene)
      .map((larva: AdventureSceneImage) => {
        const camera = larva.scene.cameras.main;
        return {
          name: larva.name,
          x: larva.x,
          y: larva.y,
          width: larva.width,
          height: larva.height,
          drawn:
            camera.worldView.contains(larva.x, larva.y) &&
            larva.willRender(camera),
          key: larva.texture.key,
          gameplay: Boolean(larva.body || larva.input),
        };
      }),
  );
}

test("The Slatecase Caddisfly drags its stone case without entering saves or Eternal", async ({
  page,
}, info) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await visitIce(page, 80, "clear");
  const expected = [
    {
      name: "Slatecase Caddisfly",
      x: 1288,
      y: (74 + 0.65) * 16,
      width: 12,
      height: 8,
      drawn: true,
      key: "slatecase-caddisfly:tuck",
      gameplay: false,
    },
  ];
  await expect.poll(() => larvae(page), { timeout: 10_000 }).toEqual(expected);
  await page
    .locator("canvas")
    .first()
    .screenshot({
      path: info.outputPath("slatecase-caddisfly-frozen-brook.png"),
    });
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await expect
    .poll(() => larvae(page), {
      timeout: 10_000,
      intervals: [80, 105, 125],
    })
    .toEqual([
      expect.objectContaining({
        key: "slatecase-caddisfly:reach",
        drawn: true,
      }),
    ]);
  await expect
    .poll(async () =>
      (await larvae(page)).some((larva: { x: number }) => larva.x === 1290),
    )
    .toBe(true);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect.poll(() => larvae(page)).toEqual(expected);
  await button(page, "Pause").click();
  await button(page, "Save progress").click();
  await expect(
    page.getByText("Progress saved.", { exact: true }),
  ).toBeVisible();
  expect(
    await page.evaluate(() => localStorage.getItem("emberwood-torch:run:v1")),
  ).not.toMatch(/caddisfly/i);
  await button(page, "Return to title").click();
  await expect.poll(() => larvae(page)).toHaveLength(0);
  await launchAdventure(page);
  await button(page, "Continue Game").click();
  await expect.poll(() => larvae(page)).toEqual(expected);
  await button(page, "Pause").click();
  await button(page, "Return to title").click();
  await launchAdventure(page);
  await page.locator('[data-ocid="title.eternal_button"]').click();
  await button(page, "Start fighting").click();
  await expect(button(page, "Pause")).toBeVisible({ timeout: 18_000 });
  expect(await larvae(page)).toHaveLength(0);
});

for (const [elapsed, weather, drawn] of [
  [80, "light_snow", true],
  [80, "blizzard", false],
  [320, "clear", false],
] as const) {
  test(`Caddisfly render state at ${elapsed}s in ${weather}`, async ({
    page,
  }) => {
    await visitIce(page, elapsed, weather);
    await expect
      .poll(
        async () =>
          (await larvae(page)).map((larva: { drawn: boolean }) => larva.drawn),
        { timeout: 12_000 },
      )
      .toEqual([drawn]);
  });
}
