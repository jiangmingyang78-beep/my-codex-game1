import { launchAdventure } from "./launch";
import type { Page } from "@playwright/test";
import { button, restore } from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";

const rest = "amberbank-wagtail:rest";
const flick = "amberbank-wagtail:tail-up";

async function enter(page: Page, weather: string, elapsed = 36) {
  await restore(page, {
    hero: { x: 1240, y: 875, light: 100, invulnerableSec: 40 },
    elapsed,
    weather,
  }, false);
  await page.evaluate((key) => {
    const factory = Reflect.get(window, "Phaser").GameObjects.GameObjectFactory.prototype;
    const original = factory.image;
    const matches: ReturnType<typeof original>[] = [];
    Reflect.set(window, "wagtailImages", matches);
    factory.image = function (...args: unknown[]) {
      const image = original.apply(this, args);
      if (args[2] === key) matches.push(image);
      return image;
    };
  }, rest);
  await button(page, "Continue Game").click();
}

const read = (page: Page) => page.evaluate(() =>
  (Reflect.get(window, "wagtailImages") ?? [])
    .filter((bird) => bird.scene)
    .map((bird) => ({
      name: bird.name,
      width: bird.width,
      height: bird.height,
      frame: bird.texture.key,
      visible: bird.scene.cameras.main.worldView.contains(bird.x, bird.y) &&
        bird.willRender(bird.scene.cameras.main),
      interactive: Boolean(bird.input || bird.body),
    })),
);

const sample = (page: Page) => page.evaluate(async () => {
  const [bird] = Reflect.get(window, "wagtailImages");
  const scene = bird.scene;
  const frames = new Set<string>();
  const update = () => { frames.add(bird.texture.key); };
  update();
  scene.events.on("postupdate", update);
  await new Promise((resolve) => setTimeout(resolve, 2400));
  scene.events.off("postupdate", update);
  return [...frames].sort();
});

test("The Amberbank Wagtail flicks its tail by the Frozen Brook and leaves no save data", async ({ page }, info) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await enter(page, "clear");
  await expect.poll(() => read(page)).toMatchObject([{
    name: "Amberbank Wagtail",
    width: 15, height: 9, visible: true, interactive: false,
  }]);
  expect(await sample(page)).toEqual([rest, flick]);
  await page.screenshot({ path: info.outputPath("wagtail-day.png") });
  await button(page, "Pause").click();
  await button(page, "Save progress").click();
  await expect(page.getByText(/Progress saved/i)).toBeVisible();
  const raw = await page.evaluate(() => localStorage.getItem("emberwood-torch:run:v1"));
  expect(raw).not.toMatch(/wagtail/i);
  await button(page, "Return to title").click();
  await expect.poll(() => read(page)).toEqual([]);
  await launchAdventure(page);
  await button(page, "Continue Game").click();
  await expect.poll(() => read(page)).toMatchObject([{ visible: true }]);
});

test("In light snow the wagtail holds its resting pose with reduced motion", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await enter(page, "light_snow");
  await expect.poll(() => read(page)).toMatchObject([{ visible: true, frame: rest }]);
  expect(await sample(page)).toEqual([rest]);
});

for (const [weather, elapsed] of [["clear", 320], ["blizzard", 36]] as const) {
  test(`The Amberbank Wagtail stays hidden with ${weather} at elapsed ${elapsed}`, async ({ page }) => {
    await enter(page, weather, elapsed);
    await expect.poll(() => read(page)).toMatchObject([{ visible: false }]);
  });
}
