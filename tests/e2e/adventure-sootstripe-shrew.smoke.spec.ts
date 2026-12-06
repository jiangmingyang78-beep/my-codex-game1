import type { Page } from "@playwright/test";
import { button, restore } from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";

const baseX = 22 * 16 + 8 + 23;
const baseY = 76 * 16 + 8 + 7;

async function atWreck(page: Page, weather = "clear") {
  await restore(
    page,
    {
      elapsed: 38,
      camp: 2,
      weather,
      hero: {
        x: baseX,
        y: baseY + 40,
        hp: 6,
        light: 100,
        invulnerableSec: 30,
      },
    },
    false,
  );
  await page.evaluate(() => {
    const factory = Reflect.get(window, "Phaser").GameObjects.GameObjectFactory
      .prototype;
    const image = factory.image;
    factory.image = function (...args: unknown[]) {
      const sprite = image.apply(this, args);
      if (args[2] === "sootstripe-shrew:crouch") {
        Reflect.set(window, "wreckShrew", sprite);
      }
      return sprite;
    };
  });
  await button(page, "Continue Game").click();
}

const shrew = (page: Page) =>
  page.evaluate(() => {
    const sprite = Reflect.get(window, "wreckShrew");
    if (!sprite?.scene) return null;
    return {
      x: sprite.x,
      y: sprite.y,
      name: sprite.name,
      width: sprite.width,
      height: sprite.height,
      visible: sprite.willRender(sprite.scene.cameras.main),
      interactive: Boolean(sprite.body || sprite.input),
    };
  });

test("The original Sootstripe Shrew scurries beside the charred wagon", async ({
  page,
}, info) => {
  test.setTimeout(110_000);
  await atWreck(page);
  await expect
    .poll(() => shrew(page), { timeout: 18_000 })
    .toMatchObject({
      name: "Sootstripe Shrew",
      width: 13,
      height: 7,
      visible: true,
      interactive: false,
    });
  const walk = await page.evaluate(() => {
    const sprite = Reflect.get(window, "wreckShrew");
    const poses = new Set<string>();
    const xs = new Set<number>();
    const scene = sprite.scene;
    const sample = () => {
      poses.add(sprite.texture.key);
      xs.add(sprite.x);
    };
    scene.events.on("postupdate", sample);
    return new Promise<{ positions: number; poses: number }>((resolve) =>
      setTimeout(() => {
        scene.events.off("postupdate", sample);
        resolve({ positions: xs.size, poses: poses.size });
      }, 5000),
    );
  });
  expect(walk.positions).toBeGreaterThan(3);
  expect(walk.poses).toBe(2);
  await info.attach("wreck-sootstripe", {
    body: await page.locator("canvas").first().screenshot(),
    contentType: "image/png",
  });
  await button(page, "Pause").click();
  await button(page, "Save progress").click();
  expect(
    await page.evaluate(() => localStorage.getItem("emberwood-torch:run:v1")),
  ).not.toMatch(/sootstripe/i);
  await button(page, "Return to title").click();
  await expect.poll(() => shrew(page)).toBeNull();
});

test("Reduced motion keeps the shrew still; approach makes it retreat", async ({
  page,
}) => {
  test.setTimeout(95_000);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await atWreck(page);
  const still = { x: baseX, y: baseY, visible: true };
  await expect
    .poll(() => shrew(page), { timeout: 18_000 })
    .toMatchObject(still);
  const coords = await page.evaluate(() => {
    const sprite = Reflect.get(window, "wreckShrew");
    const steps: number[] = [];
    const sample = () => steps.push(sprite.x);
    const scene = sprite.scene;
    scene.events.on("postupdate", sample);
    return new Promise<number[]>((resolve) =>
      setTimeout(() => {
        scene.events.off("postupdate", sample);
        resolve([...new Set(steps)]);
      }, 2200),
    );
  });
  expect(coords).toEqual([baseX]);
  await page.keyboard.down("w");
  try {
    await expect.poll(() => shrew(page)).toMatchObject({ visible: false });
  } finally {
    await page.keyboard.up("w");
  }
  await page.keyboard.down("s");
  try {
    await expect.poll(() => shrew(page)).toMatchObject(still);
  } finally {
    await page.keyboard.up("s");
  }
});

test("The shrew stays in shelter in a blizzard", async ({ page }) => {
  test.setTimeout(95_000);
  await atWreck(page, "blizzard");
  await expect
    .poll(() => shrew(page), { timeout: 18_000 })
    .toMatchObject({ visible: false });
});
