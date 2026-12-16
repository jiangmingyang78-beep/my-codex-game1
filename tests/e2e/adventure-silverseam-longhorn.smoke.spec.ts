import { launchAdventure } from "./launch";
import type { Page } from "@playwright/test";
import { button, restore } from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";

const still = "silverseam-longhorn:rest";
const sweep = "silverseam-longhorn:sweep";
const saveKey = "emberwood-torch:run:v1";

async function visitMill(page: Page, elapsed: number, weather: string) {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await restore(
    page,
    {
      camp: 3,
      elapsed,
      weather,
      hero: { x: 1048, y: 596, light: 100, invulnerableSec: 60 },
    },
    false,
  );
  await page.evaluate((key) => {
    const factory = Reflect.get(window, "Phaser").GameObjects.GameObjectFactory
      .prototype;
    const image = factory.image;
    factory.image = function (...args: unknown[]) {
      const actor = image.apply(this, args);
      if (args[2] === key) Reflect.set(window, "longhornActor", actor);
      return actor;
    };
  }, still);
  await button(page, "Continue Game").click();
  await expect
    .poll(async () => (await inspect(page))?.region, { timeout: 45_000 })
    .toBe("old_mill");
}

function inspect(page: Page) {
  return page.evaluate(() => {
    const actor = Reflect.get(window, "longhornActor");
    if (!actor?.scene) return null;
    const camera = actor.scene.cameras.main;
    return {
      name: actor.name,
      region: actor.scene.session.state.regionId,
      x: actor.x,
      y: actor.y,
      dims: [actor.width, actor.height],
      interactive: Boolean(actor.body || actor.input),
      drawn:
        camera.worldView.contains(actor.x, actor.y) && actor.willRender(camera),
      key: actor.texture.key,
      count: actor.scene.children.list.filter(
        (child: { name: string }) => child.name === actor.name,
      ).length,
    };
  });
}

test("Silverseam strokes its antennae under a pine, remains still for reduced motion, and stays out of saves", async ({
  page,
}, info) => {
  await visitMill(page, 41, "clear");
  const expected = {
    name: "Silverseam Longhorn",
    region: "old_mill",
    x: 1016,
    y: 588,
    dims: [15, 9],
    interactive: false,
    drawn: true,
    key: still,
    count: 1,
  };
  await expect.poll(() => inspect(page), { timeout: 45_000 }).toEqual(expected);
  await page
    .locator("canvas")
    .first()
    .screenshot({ path: info.outputPath("silverseam.png") });
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await expect
    .poll(async () => (await inspect(page))?.key, {
      timeout: 9000,
      intervals: [50],
    })
    .toBe(sweep);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect.poll(() => inspect(page), { timeout: 45_000 }).toEqual(expected);
  await button(page, "Pause").click();
  await button(page, "Save progress").click();
  await expect(
    page.getByText("Progress saved.", { exact: true }),
  ).toBeVisible();
  const save = await page.evaluate((key) => localStorage.getItem(key), saveKey);
  expect(save).toBeTruthy();
  expect(save).not.toMatch(/silverseam|longhorn/i);
  await button(page, "Return to title").click();
  await launchAdventure(page);
  await button(page, "Continue Game").click();
  await expect.poll(() => inspect(page), { timeout: 45_000 }).toEqual(expected);
});

for (const [elapsed, weather] of [
  [41, "light_snow"],
  [325, "clear"],
] as const) {
  test(`Silverseam is not drawn at ${elapsed}s in ${weather}`, async ({
    page,
  }) => {
    await visitMill(page, elapsed, weather);
    await expect
      .poll(() => inspect(page))
      .toMatchObject({ count: 1, drawn: false });
  });
}
