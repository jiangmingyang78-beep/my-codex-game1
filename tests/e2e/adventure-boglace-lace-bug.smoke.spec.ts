import { launchAdventure } from "./launch";
import type { Page } from "@playwright/test";
import { button, restore } from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";

const rest = "boglace-bug:rest";
const step = "boglace-bug:step";

async function enter(page: Page, distance: number, weather: string, elapsed = 37) {
  await restore(page, {
    hero: { x: 1994 - distance, y: 1050, invulnerableSec: 40 },
    elapsed,
    weather,
  }, false);
  await page.evaluate((key) => {
    const factory = Reflect.get(window, "Phaser").GameObjects.GameObjectFactory.prototype;
    const original = factory.image;
    const matches: ReturnType<typeof original>[] = [];
    Reflect.set(window, "boglaceImages", matches);
    factory.image = function (...args: unknown[]) {
      const image = original.apply(this, args);
      if (args[2] === key) matches.push(image);
      return image;
    };
  }, rest);
  await button(page, "Continue Game").click();
}

const read = (page: Page) => page.evaluate(() =>
  (Reflect.get(window, "boglaceImages") ?? [])
    .filter((image) => image.scene)
    .map((image) => ({
      name: image.name,
      width: image.width,
      height: image.height,
      frame: image.texture.key,
      visible: image.scene.cameras.main.worldView.contains(image.x, image.y) &&
        image.willRender(image.scene.cameras.main),
      interactive: Boolean(image.input || image.body),
    })),
);

const sample = (page: Page) => page.evaluate(async () => {
  const [image] = Reflect.get(window, "boglaceImages");
  const scene = image.scene;
  const frames = new Set<string>();
  const update = () => { frames.add(image.texture.key); };
  update();
  scene.events.on("postupdate", update);
  await new Promise((resolve) => setTimeout(resolve, 1500));
  scene.events.off("postupdate", update);
  return [...frames].sort();
});

test("Boglace bug steps on the snowy bog margin and never enters the save", async ({ page }, info) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await enter(page, 60, "clear");
  await expect.poll(() => read(page)).toMatchObject([{
    name: "Boglace Lace Bug",
    width: 9, height: 7, visible: true, interactive: false,
  }]);
  expect(await sample(page)).toEqual([rest, step]);
  await page.screenshot({ path: info.outputPath("boglace-day.png") });
  await button(page, "Pause").click();
  await button(page, "Save progress").click();
  await expect(page.getByText(/Progress saved/i)).toBeVisible();
  const raw = await page.evaluate(() => localStorage.getItem("emberwood-torch:run:v1"));
  expect(raw).not.toMatch(/boglace/i);
  await button(page, "Return to title").click();
  await expect.poll(() => read(page)).toEqual([]);
  await launchAdventure(page);
  await button(page, "Continue Game").click();
  await expect.poll(() => read(page)).toMatchObject([{ visible: true }]);
});

for (const [distance, reduced, weather] of [
  [20, "no-preference", "clear"],
  [60, "reduce", "freezing_fog"],
] as const) {
  test(`Boglace bug holds still at distance ${distance}, ${reduced}`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: reduced });
    await enter(page, distance, weather);
    await expect.poll(() => read(page)).toMatchObject([{ visible: true, frame: rest }]);
    expect(await sample(page)).toEqual([rest]);
  });
}

test("Boglace bug stays hidden after dark", async ({ page }) => {
  await enter(page, 60, "clear", 320);
  await expect.poll(() => read(page)).toMatchObject([{ visible: false }]);
});
