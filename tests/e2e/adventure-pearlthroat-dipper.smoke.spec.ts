import type { Page } from "@playwright/test";
import { button, restore } from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";

const watch = "pearlthroat-dipper:watch";
const bob = "pearlthroat-dipper:bob";
const saveKey = "emberwood-torch:run:v1";

async function visitBank(page: Page, elapsed: number, weather: string) {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await restore(
    page,
    {
      camp: 3,
      elapsed,
      weather,
      hero: { x: 1112, y: 904, light: 100, invulnerableSec: 30 },
    },
    false,
  );
  await page.evaluate((key) => {
    const factory = Reflect.get(window, "Phaser").GameObjects.GameObjectFactory
      .prototype;
    const createImage = factory.image;
    factory.image = function (...args: unknown[]) {
      const image = createImage.apply(this, args);
      if (args[2] === key) Reflect.set(window, "testDipper", image);
      return image;
    };
  }, watch);
  await button(page, "Continue Game").click();
  await expect(page.locator("[data-hud-clock]")).toContainText(
    "Frozen Brook Logging Camp",
    { timeout: 20000 },
  );
}

function bird(page: Page) {
  return page.evaluate(() => {
    const actor = Reflect.get(window, "testDipper");
    if (!actor?.scene) return null;
    const camera = actor.scene.cameras.main;
    return {
      name: actor.name,
      x: actor.x,
      y: actor.y,
      width: actor.width,
      height: actor.height,
      pose: actor.texture.key,
      interactive: Boolean(actor.body || actor.input),
      drawn:
        camera.worldView.contains(actor.x, actor.y) && actor.willRender(camera),
    };
  });
}

test("Pearlthroat Dipper bobs at the open marsh edge without moving its feet", async ({
  page,
}, info) => {
  await visitBank(page, 40, "clear");
  const still = {
    name: "Pearlthroat Dipper",
    x: 1112,
    y: 924,
    width: 14,
    height: 10,
    pose: watch,
    interactive: false,
    drawn: true,
  };
  await expect.poll(() => bird(page)).toEqual(still);
  await page
    .locator("canvas")
    .first()
    .screenshot({ path: info.outputPath("pearlthroat-dipper.png") });
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await expect
    .poll(() => bird(page), { timeout: 9000, intervals: [80, 95] })
    .toEqual({ ...still, pose: bob });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect.poll(() => bird(page)).toEqual(still);

  await button(page, "Pause").click();
  await button(page, "Save progress").click();
  await expect(
    page.getByText("Progress saved.", { exact: true }),
  ).toBeVisible();
  const save = await page.evaluate((key) => localStorage.getItem(key), saveKey);
  expect(save).toBeTruthy();
  expect(save).not.toMatch(/pearlthroat[- ]dipper/i);
  await button(page, "Return to title").click();
  await expect.poll(() => bird(page)).toBeNull();
});

for (const [elapsed, weather, drawn] of [
  [40, "light_snow", true],
  [40, "blizzard", false],
  [325, "clear", false],
] as const) {
  test(`Pearlthroat Dipper visibility in ${weather} at ${elapsed}s`, async ({
    page,
  }) => {
    await visitBank(page, elapsed, weather);
    await expect
      .poll(() => bird(page))
      .toMatchObject({ name: "Pearlthroat Dipper", drawn, interactive: false });
  });
}
