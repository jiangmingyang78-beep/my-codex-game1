import type { Page } from "@playwright/test";
import { button, restore } from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";

const coil = "blueglass-ice-worm:coil";
const reach = "blueglass-ice-worm:reach";

async function visitIce(page: Page, elapsed: number, weather: string) {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await restore(
    page,
    {
      camp: 3,
      elapsed,
      weather,
      hero: { x: 1176, y: 840, light: 100, invulnerableSec: 30 },
    },
    false,
  );
  await page.evaluate((key) => {
    const factory = Reflect.get(window, "Phaser").GameObjects.GameObjectFactory
      .prototype;
    const addImage = factory.image;
    factory.image = function (...args: unknown[]) {
      const sprite = addImage.apply(this, args);
      if (args[2] === key) Reflect.set(window, "testBlueglassWorm", sprite);
      return sprite;
    };
  }, coil);
  await button(page, "Continue Game").click();
  await expect(page.locator("[data-hud-clock]")).toContainText(
    "Frozen Brook Logging Camp",
    { timeout: 20000 },
  );
}

function actor(page: Page) {
  return page.evaluate(() => {
    const worm = Reflect.get(window, "testBlueglassWorm");
    if (!worm?.scene) return null;
    const camera = worm.scene.cameras.main;
    return {
      name: worm.name,
      width: worm.width,
      height: worm.height,
      x: worm.x,
      y: worm.y,
      pose: worm.texture.key,
      flip: worm.flipX,
      interactive: Boolean(worm.body || worm.input),
      drawn:
        camera.worldView.contains(worm.x, worm.y) && worm.willRender(camera),
    };
  });
}

test("Blueglass Ice Worm surfaces at night and creeps along the ice seam", async ({
  page,
}, info) => {
  await visitIce(page, 325, "clear");
  const still = {
    name: "Blueglass Ice Worm",
    width: 13,
    height: 7,
    x: 1192,
    y: 840,
    pose: coil,
    flip: false,
    interactive: false,
    drawn: true,
  };
  await expect.poll(() => actor(page)).toEqual(still);
  await page
    .locator("canvas")
    .first()
    .screenshot({ path: info.outputPath("blueglass-ice-worm.png") });
  await page.emulateMedia({ reducedMotion: "no-preference" });
  const motion = await page.evaluate(async () => {
    const worm = Reflect.get(window, "testBlueglassWorm");
    const xs = new Set<number>();
    const poses = new Set<string>();
    const flips = new Set<boolean>();
    const record = () => {
      xs.add(worm.x);
      poses.add(worm.texture.key);
      flips.add(worm.flipX);
    };
    worm.scene.events.on("postupdate", record);
    try {
      await new Promise((resolve) => setTimeout(resolve, 6900));
    } finally {
      worm.scene.events.off("postupdate", record);
    }
    return { xs: [...xs], poses: [...poses], flips: [...flips] };
  });
  expect(motion.xs).toEqual(expect.arrayContaining([1192, 1195]));
  expect(motion.xs.every((x) => x >= 1192 && x <= 1195)).toBe(true);
  expect(motion.poses).toEqual(expect.arrayContaining([coil, reach]));
  expect(motion.flips).toEqual(expect.arrayContaining([true, false]));
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect.poll(() => actor(page)).toEqual(still);
  await button(page, "Pause").click();
  await button(page, "Save progress").click();
  await expect(
    page.getByText("Progress saved.", { exact: true }),
  ).toBeVisible();
  const save = await page.evaluate(() =>
    localStorage.getItem("emberwood-torch:run:v1"),
  );
  expect(save).toBeTruthy();
  expect(save).not.toMatch(/blueglass[- ]ice[- ]worm/i);
  await button(page, "Return to title").click();
  await expect.poll(() => actor(page)).toBeNull();
});

for (const [elapsed, weather, drawn] of [
  [325, "light_snow", true],
  [325, "blizzard", false],
  [40, "clear", false],
] as const) {
  test(`Blueglass Ice Worm visibility in ${weather} at ${elapsed}s`, async ({
    page,
  }) => {
    await visitIce(page, elapsed, weather);
    await expect
      .poll(() => actor(page))
      .toMatchObject({ name: "Blueglass Ice Worm", drawn, interactive: false });
  });
}
