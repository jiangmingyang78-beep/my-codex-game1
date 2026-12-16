import { launchAdventure } from "./launch";
import type { Page } from "@playwright/test";
import { button, restore } from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";

const twig = "ashneedle:twig";
const step = "ashneedle:step";

async function visit(page: Page, weather: string, elapsed: number) {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await restore(
    page,
    {
      elapsed,
      weather,
      camp: 3,
      hero: { x: 568, y: 1288, light: 100, invulnerableSec: 50 },
    },
    false,
  );
  await page.evaluate((key) => {
    const factory = Reflect.get(window, "Phaser").GameObjects.GameObjectFactory
      .prototype;
    const image = factory.image;
    factory.image = function (...args: unknown[]) {
      const sprite = image.apply(this, args);
      if (args[2] === key) Reflect.set(window, "ashneedleActor", sprite);
      return sprite;
    };
  }, twig);
  await button(page, "Continue Game").click();
  await expect(page.locator("[data-hud-clock]")).toContainText(
    "Ashen Trade Route Wreck",
    { timeout: 20_000 },
  );
}

async function actor(page: Page) {
  return page.evaluate(() => {
    const sprite = Reflect.get(window, "ashneedleActor");
    if (!sprite?.scene) return null;
    const camera = sprite.scene.cameras.main;
    const hero = sprite.scene.session.state.hero;
    return {
      name: sprite.name,
      x: sprite.x,
      y: sprite.y,
      width: sprite.width,
      height: sprite.height,
      pose: sprite.texture.key,
      close: Math.hypot(sprite.x - hero.x, sprite.y - hero.y) <= 40,
      interactive: Boolean(sprite.body || sprite.input),
      drawn:
        camera.worldView.contains(sprite.x, sprite.y) &&
        sprite.willRender(camera),
    };
  });
}

async function poses(page: Page) {
  return page.evaluate(async () => {
    const sprite = Reflect.get(window, "ashneedleActor");
    const seen = new Set();
    const record = () => seen.add(sprite.texture.key);
    sprite.scene.events.on("postupdate", record);
    try {
      await new Promise((resolve) => setTimeout(resolve, 3_300));
    } finally {
      sprite.scene.events.off("postupdate", record);
    }
    return [...seen];
  });
}

test("Ashneedle sways from afar but becomes a twig as the player walks close", async ({
  page,
}, info) => {
  await visit(page, "clear", 65);
  await expect
    .poll(() => actor(page))
    .toEqual({
      name: "Ashneedle Twig Mimic",
      x: 488,
      y: 1288,
      width: 12,
      height: 15,
      pose: twig,
      close: false,
      interactive: false,
      drawn: true,
    });
  await page
    .locator("canvas")
    .first()
    .screenshot({
      path: info.outputPath("ashneedle-on-plank.png"),
    });
  await page.emulateMedia({ reducedMotion: "no-preference" });
  expect(await poses(page)).toEqual(expect.arrayContaining([twig, step]));
  await page.keyboard.down("a");
  try {
    await expect.poll(async () => (await actor(page))?.close).toBe(true);
  } finally {
    await page.keyboard.up("a");
  }
  expect(await poses(page)).toEqual([twig]);

  await button(page, "Pause").click();
  await button(page, "Save progress").click();
  await expect(
    page.getByText("Progress saved.", { exact: true }),
  ).toBeVisible();
  const data = await page.evaluate(() =>
    localStorage.getItem("emberwood-torch:run:v1"),
  );
  expect(data).toBeTruthy();
  expect(data).not.toMatch(/ashneedle|twig mimic/i);
  await button(page, "Return to title").click();
  await expect.poll(() => actor(page)).toBeNull();
  await launchAdventure(page);
  await button(page, "Continue Game").click();
  await expect
    .poll(() => actor(page))
    .toMatchObject({ close: true, pose: twig, drawn: true });
});

for (const [weather, elapsed] of [
  ["light_snow", 65],
  ["clear", 325],
] as const) {
  test(`Ashneedle hides in ${elapsed > 100 ? "night" : weather}`, async ({
    page,
  }) => {
    await visit(page, weather, elapsed);
    await expect.poll(() => actor(page)).toMatchObject({ drawn: false });
  });
}
