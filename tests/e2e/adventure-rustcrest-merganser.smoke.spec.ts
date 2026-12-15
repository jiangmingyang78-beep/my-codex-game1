import { launchAdventure } from "./launch";
import type { Page } from "@playwright/test";
import { button, restore } from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";

const rest = "rustcrest-merganser:rest";
const preen = "rustcrest-merganser:preen";

async function visitBank(page: Page, elapsed: number, weather: string) {
  await restore(
    page,
    {
      elapsed,
      weather,
      camp: 3,
      hero: { x: 1400, y: 968, light: 100, invulnerableSec: 25 },
    },
    false,
  );
  await page.evaluate((key) => {
    const factory = Reflect.get(window, "Phaser").GameObjects.GameObjectFactory
      .prototype;
    const create = factory.image;
    factory.image = function (...args: unknown[]) {
      const sprite = create.apply(this, args);
      if (args[2] === key) Reflect.set(window, "merganser", sprite);
      return sprite;
    };
  }, rest);
  await button(page, "Continue Game").click();
  await expect(
    page.getByText(/Frozen Brook Logging Camp\s+·\s+Storm/),
  ).toBeVisible();
}

function actor(page: Page) {
  return page.evaluate(() => {
    const bird = Reflect.get(window, "merganser");
    if (!bird?.scene) return null;
    const camera = bird.scene.cameras.main;
    return {
      name: bird.name,
      x: bird.x,
      y: bird.y,
      width: bird.width,
      height: bird.height,
      key: bird.texture.key,
      visible: bird.visible,
      inFrame:
        camera.worldView.contains(bird.x, bird.y) && bird.willRender(camera),
      interactive: Boolean(bird.input || bird.body),
      count: bird.scene.children.list.filter(
        (child: { name: string }) => child.name === bird.name,
      ).length,
    };
  });
}

test("the live Rustcrest Merganser rests and preens without entering the save", async ({
  page,
}, info) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await visitBank(page, 30, "clear");
  await expect
    .poll(() => actor(page))
    .toMatchObject({
      name: "Rustcrest Merganser",
      x: 1368,
      y: 970,
      width: 15,
      height: 10,
      count: 1,
      inFrame: true,
      interactive: false,
    });
  await page
    .locator("canvas")
    .first()
    .screenshot({
      path: info.outputPath("merganser-eastern-ice-bank.png"),
    });
  await expect
    .poll(async () => (await actor(page))?.key, { timeout: 8500 })
    .toBe(preen);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect.poll(async () => (await actor(page))?.key).toBe(rest);

  await button(page, "Pause").click();
  await button(page, "Save progress").click();
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          JSON.parse(localStorage.getItem("emberwood-torch:run:v1")!).state
            .elapsedSec,
      ),
    )
    .toBeGreaterThan(30);
  const save = await page.evaluate(() =>
    localStorage.getItem("emberwood-torch:run:v1"),
  );
  expect(save).not.toMatch(/rustcrest|merganser/i);

  await button(page, "Return to title").click();
  await expect.poll(() => actor(page)).toBeNull();
  await launchAdventure(page);
  await button(page, "Continue Game").click();
  await expect
    .poll(() => actor(page))
    .toMatchObject({ key: rest, count: 1, inFrame: true });
});

for (const { weather, elapsed, visible } of [
  { weather: "light_snow", elapsed: 34.5, visible: true },
  { weather: "blizzard", elapsed: 30, visible: false },
  { weather: "clear", elapsed: 400, visible: false },
]) {
  test(`merganser stays still or shelters at ${weather}, clock ${elapsed}`, async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await visitBank(page, elapsed, weather);
    await expect
      .poll(() => actor(page))
      .toMatchObject({ key: rest, visible, inFrame: visible });
  });
}
