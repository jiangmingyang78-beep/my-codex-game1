import { launchAdventure } from "./launch";
import type { Page } from "@playwright/test";
import {
  type AdventureSceneImage,

  button,
  restore,
} from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";

const folded = "emberwing-wallcreeper:cling";
const fanned = "emberwing-wallcreeper:fan";

async function visitMill(page: Page, elapsed: number, weather: string) {
  await restore(
    page,
    {
      elapsed,
      weather,
      hero: { x: 1160, y: 592, light: 100, invulnerableSec: 45 },
    },
    false,
  );
  await page.evaluate((texture) => {
    const factory = Reflect.get(window, "Phaser").GameObjects.GameObjectFactory
      .prototype;
    const image = factory.image;
    const probes: AdventureSceneImage[] = [];
    Reflect.set(window, "emberwingWallcreeperProbe", probes);
    factory.image = function (...args: unknown[]) {
      const sprite = image.apply(this, args);
      if (args[2] === texture) probes.push(sprite);
      return sprite;
    };
  }, folded);
  await button(page, "Continue Game").click();
  await expect(page.locator("[data-hud-clock]")).toContainText("Old Mill", {
    timeout: 18_000,
  });
}

function birds(page: Page) {
  return page.evaluate(() =>
    (Reflect.get(window, "emberwingWallcreeperProbe") as AdventureSceneImage[])
      .filter((bird) => bird.scene)
      .map((bird) => {
        const camera = bird.scene.cameras.main;
        return {
          name: bird.name,
          x: bird.x,
          y: bird.y,
          width: bird.width,
          height: bird.height,
          drawn:
            camera.worldView.contains(bird.x, bird.y) &&
            bird.willRender(camera),
          key: bird.texture.key,
          gameplay: Boolean(bird.body || bird.input),
        };
      }),
  );
}

test("The Emberwing Wallcreeper clings to the Old Mill, flicks its wings, and never becomes gameplay state", async ({
  page,
}, info) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await visitMill(page, 74, "clear");
  const perched = {
    name: "Emberwing Wallcreeper",
    x: 1160,
    y: 558,
    width: 15,
    height: 11,
    drawn: true,
    key: folded,
    gameplay: false,
  };
  await expect.poll(() => birds(page)).toEqual([perched]);
  await page
    .locator("canvas")
    .first()
    .screenshot({ path: info.outputPath("wallcreeper-cling.png") });

  await page.emulateMedia({ reducedMotion: "no-preference" });
  await expect
    .poll(() => birds(page), { timeout: 12_000, intervals: [60, 80, 90] })
    .toEqual([{ ...perched, y: 556, key: fanned }]);
  await page
    .locator("canvas")
    .first()
    .screenshot({ path: info.outputPath("wallcreeper-fan.png") });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect.poll(() => birds(page)).toEqual([perched]);

  await button(page, "Pause").click();
  await button(page, "Save progress").click();
  await expect(
    page.getByText("Progress saved.", { exact: true }),
  ).toBeVisible();
  const bytes = await page.evaluate(() =>
    localStorage.getItem("emberwood-torch:run:v1"),
  );
  expect(JSON.parse(bytes!).state.elapsedSec).toBeGreaterThan(74);
  expect(bytes).not.toMatch(/emberwing|wallcreeper/i);

  await button(page, "Return to title").click();
  await expect.poll(() => birds(page)).toEqual([]);
  await launchAdventure(page);
  await button(page, "Continue Game").click();
  await expect.poll(() => birds(page), { timeout: 12_000 }).toEqual([perched]);
  await button(page, "Pause").click();
  await button(page, "Return to title").click();
  await launchAdventure(page);
  await page.locator('[data-ocid="title.eternal_button"]').click();
  await button(page, "Start fighting").click();
  await expect(button(page, "Pause")).toBeVisible({ timeout: 18_000 });
  await expect.poll(() => birds(page)).toEqual([]);
});

for (const [elapsed, weather, drawn] of [
  [74, "light_snow", true],
  [74, "blizzard", false],
  [320, "clear", false],
] as const) {
  test(`Wallcreeper visibility at ${elapsed}s in ${weather}`, async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await visitMill(page, elapsed, weather);
    await expect
      .poll(async () => (await birds(page)).map((bird) => bird.drawn))
      .toEqual([drawn]);
  });
}
