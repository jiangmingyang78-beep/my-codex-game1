import { launchAdventure } from "./launch";
import type { Page } from "@playwright/test";
import { button, restore } from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";

const open = "copperbark-pillbug:open";
const curled = "copperbark-pillbug:curled";

async function visit(page: Page, elapsed: number, weather: string) {
  await restore(
    page,
    {
      elapsed,
      weather,
      camp: 3,
      hero: { x: 1384, y: 506, light: 100, invulnerableSec: 45 },
    },
    false,
  );
  await page.evaluate((key) => {
    const factory = Reflect.get(window, "Phaser").GameObjects.GameObjectFactory
      .prototype;
    const image = factory.image;
    factory.image = function (...args: unknown[]) {
      const rendered = image.apply(this, args);
      if (args[2] === key) Reflect.set(window, "pillbugActor", rendered);
      return rendered;
    };
  }, open);
  await button(page, "Continue Game").click();
  await expect(page.getByText(/Old Mill\s+·\s+Storm/)).toBeVisible({
    timeout: 18_000,
  });
}

const actor = (page: Page) =>
  page.evaluate(() => {
    const sprite = Reflect.get(window, "pillbugActor");
    if (!sprite?.scene) return null;
    const camera = sprite.scene.cameras.main;
    return {
      name: sprite.name,
      x: sprite.x,
      y: Math.round(sprite.y * 10) / 10,
      width: sprite.width,
      height: sprite.height,
      key: sprite.texture.key,
      onScreen:
        camera.worldView.contains(sprite.x, sprite.y) &&
        sprite.willRender(camera),
      interactable: Boolean(sprite.input || sprite.body),
    };
  });

test("the Copperbark Pillbug curls near footsteps, opens again and stays out of the save", async ({
  page,
}, info) => {
  // Its motions are discrete poses, including when reduced motion is enabled.
  await page.emulateMedia({ reducedMotion: "reduce" });
  await visit(page, 320, "clear");
  await expect
    .poll(() => actor(page), { timeout: 12_000 })
    .toMatchObject({
      name: "Copperbark Pillbug",
      x: 1336,
      y: 505.6,
      width: 13,
      height: 9,
      key: open,
      onScreen: true,
      interactable: false,
    });
  await page
    .locator("canvas")
    .first()
    .screenshot({
      path: info.outputPath("copperbark-at-the-mill-wall.png"),
    });

  const moveUntil = async (key: "a" | "d", pose: string) => {
    await page.keyboard.down(key);
    try {
      await expect
        .poll(async () => (await actor(page))?.key, {
          intervals: [30, 45, 65],
        })
        .toBe(pose);
    } finally {
      await page.keyboard.up(key);
    }
  };
  await moveUntil("a", curled);
  await expect
    .poll(() => actor(page))
    .toMatchObject({
      x: 1336,
      y: 505.6,
      key: curled,
      onScreen: true,
    });
  await page
    .locator("canvas")
    .first()
    .screenshot({
      path: info.outputPath("copperbark-curled.png"),
    });
  await moveUntil("d", open);

  await button(page, "Pause").click();
  await button(page, "Save progress").click();
  await expect(page.getByText("Progress saved.")).toBeVisible();
  const saved = await page.evaluate(
    () => localStorage.getItem("emberwood-torch:run:v1") ?? "",
  );
  expect(saved).toContain('"elapsedSec":');
  expect(saved).not.toMatch(/copperbark|pillbug/i);

  await button(page, "Return to title").click();
  await expect.poll(() => actor(page)).toBeNull();
  await launchAdventure(page);
  await page.locator('[data-ocid="title.eternal_button"]').click();
  await button(page, "Start fighting").click();
  await expect(button(page, "Pause")).toBeVisible({ timeout: 18_000 });
  expect(await actor(page)).toBeNull();
});

for (const [elapsed, weather] of [
  [40, "clear"],
  [320, "blizzard"],
  [320, "light_snow"],
] as const) {
  test(`the Copperbark shelter state at ${elapsed}s in ${weather}`, async ({
    page,
  }) => {
    await visit(page, elapsed, weather);
    await expect
      .poll(() => actor(page), { timeout: 12_000 })
      .toMatchObject({
        name: "Copperbark Pillbug",
        onScreen: weather === "light_snow",
      });
  });
}
