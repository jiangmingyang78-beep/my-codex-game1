import { launchAdventure } from "./launch";
import type { Page } from "@playwright/test";
import { button, restore } from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";

const firstPose = "adventure-marshglass-snail";
const sprite = {
  name: "Marshglass Snail",
  y: 888,
  width: 12,
  height: 8,
  interactive: false,
};

async function enter(page: Page, weather: string, elapsed = 41) {
  await restore(
    page,
    { hero: { x: 1832, y: 888, invulnerableSec: 20 }, elapsed, weather },
    false,
  );
  await page.evaluate((textureKey) => {
    const factory = Reflect.get(window, "Phaser").GameObjects.GameObjectFactory
      .prototype;
    const original = factory.image;
    const snails: ReturnType<typeof original>[] = [];
    Reflect.set(window, "marshglassSnails", snails);
    factory.image = function (...args: unknown[]) {
      const image = original.apply(this, args);
      if (args[2] === textureKey) snails.push(image);
      return image;
    };
  }, firstPose);
  await button(page, "Continue Game").click();
}

function view(page: Page) {
  return page.evaluate(() =>
    (Reflect.get(window, "marshglassSnails") ?? [])
      .filter((image) => image.scene)
      .map((image) => {
        const camera = image.scene.cameras.main;
        return {
          name: image.name,
          x: image.x,
          y: image.y,
          width: image.width,
          height: image.height,
          texture: image.texture.key,
          visible:
            camera.worldView.contains(image.x, image.y) &&
            image.willRender(camera),
          interactive: Boolean(image.input || image.body),
        };
      }),
  );
}

function observe(page: Page) {
  return page.evaluate(() => {
    const [snail] = Reflect.get(window, "marshglassSnails");
    const x = new Set<number>();
    const frames = new Set<string>();
    const directions = new Set<boolean>();
    const sample = () => {
      x.add(snail.x);
      frames.add(snail.texture.key);
      directions.add(snail.flipX);
    };
    sample();
    return new Promise<{ x: number[]; frames: string[]; directions: number }>(
      (resolve) => {
        snail.scene.events.on("postupdate", sample);
        setTimeout(() => {
          snail.scene.events.off("postupdate", sample);
          resolve({
            x: [...x],
            frames: [...frames].sort(),
            directions: directions.size,
          });
        }, 5200);
      },
    );
  });
}

test("The Marshglass Snail glides along the mud and returns once after Continue", async ({
  page,
}, info) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await enter(page, "clear");
  await expect
    .poll(() => view(page))
    .toMatchObject([{ ...sprite, visible: true }]);
  const motion = await observe(page);
  expect(motion.frames).toEqual([firstPose, `${firstPose}-glide`]);
  expect(motion.directions).toBe(2);
  expect(motion.x.length).toBeGreaterThan(1);
  expect(motion.x.every((x) => x >= 1814 && x <= 1818)).toBe(true);
  await page.screenshot({ path: info.outputPath("marshglass-snail.png") });

  const read = () =>
    page.evaluate(() => localStorage.getItem("emberwood-torch:run:v1"));
  const before = await read();
  await button(page, "Pause").click();
  await button(page, "Save progress").click();
  await expect.poll(read).not.toBe(before);
  const checkpoint = await read();
  expect(checkpoint).not.toMatch(/marshglass|snail/i);
  expect(JSON.parse(checkpoint ?? "{}").state.inventory).toEqual(
    JSON.parse(before ?? "{}").state.inventory,
  );
  await button(page, "Return to title").click();
  await expect.poll(() => view(page)).toEqual([]);
  await launchAdventure(page);
  await button(page, "Continue Game").click();
  await expect
    .poll(() => view(page))
    .toMatchObject([{ ...sprite, visible: true }]);
});

for (const setup of [
  { description: "at night", elapsed: 311, weather: "clear" },
  { description: "during a blizzard", elapsed: 41, weather: "blizzard" },
]) {
  test(`The Marshglass Snail stays hidden ${setup.description}`, async ({
    page,
  }) => {
    await enter(page, setup.weather, setup.elapsed);
    await expect
      .poll(() => view(page))
      .toMatchObject([{ ...sprite, visible: false }]);
  });
}

test("The snail is visible and still in light fog with reduced motion, and absent in Eternal", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await enter(page, "freezing_fog");
  await expect
    .poll(() => view(page))
    .toMatchObject([{ ...sprite, texture: firstPose, visible: true }]);
  expect(await observe(page)).toEqual({
    x: [1816],
    frames: [firstPose],
    directions: 1,
  });
  await button(page, "Pause").click();
  await button(page, "Return to title").click();
  await expect.poll(() => view(page)).toEqual([]);
  await launchAdventure(page);
  await page.locator('[data-ocid="title.eternal_button"]').click();
  await button(page, "Start fighting").click();
  await expect(button(page, "Pause")).toBeVisible();
  expect(await view(page)).toEqual([]);
});

test("stable Marshglass Snail frames do not rewrite visibility or orientation", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await enter(page, "clear");
  await expect.poll(() => view(page)).toMatchObject([{ visible: true }]);

  const counts = await page.evaluate(() => {
    const [snail] = Reflect.get(window, "marshglassSnails");
    const events = snail.scene.sys.events;
    const setVisible = snail.setVisible;
    const setFlipX = snail.setFlipX;
    let visibleWrites = 0;
    let flipWrites = 0;
    let flips = 0;
    let previousFlip = snail.flipX;
    let frames = 0;
    let alwaysVisible = snail.visible;
    snail.setVisible = function (value: boolean) {
      visibleWrites++;
      return setVisible.call(this, value);
    };
    snail.setFlipX = function (value: boolean) {
      flipWrites++;
      return setFlipX.call(this, value);
    };
    return new Promise((resolve) => {
      const sample = () => {
        if (snail.flipX !== previousFlip) flips++;
        previousFlip = snail.flipX;
        alwaysVisible = alwaysVisible && snail.visible;
        if (++frames < 24) return;
        events.off("postupdate", sample);
        snail.setVisible = setVisible;
        snail.setFlipX = setFlipX;
        resolve({
          visibleWrites,
          extraFlipWrites: flipWrites - flips,
          alwaysVisible,
        });
      };
      events.on("postupdate", sample);
    });
  });
  expect(counts).toEqual({
    visibleWrites: 0,
    extraFlipWrites: 0,
    alwaysVisible: true,
  });
});
