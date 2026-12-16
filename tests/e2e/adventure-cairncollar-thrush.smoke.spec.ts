import { launchAdventure } from "./launch";
import { writeFile } from "node:fs/promises";
import type { Page } from "@playwright/test";
import { button, restore } from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";

const watch = "cairncollar-thrush:watch";
const peck = "cairncollar-thrush:peck";

async function visitRidge(page: Page, elapsed: number, weather: string) {
  await restore(page, {
    elapsed,
    weather,
    camp: 3,
    hero: { x: 3070, y: 380, light: 90, invulnerableSec: 30 },
  }, false);
  await page.evaluate((texture) => {
    const factory = Reflect.get(window, "Phaser").GameObjects.GameObjectFactory
      .prototype;
    const add = factory.image;
    factory.image = function (...args: unknown[]) {
      const sprite = add.apply(this, args);
      if (args[2] === texture) Reflect.set(window, "ridgeThrush", sprite);
      return sprite;
    };
  }, watch);
  await button(page, "Continue Game").click();
  await expect(page.getByText(/Frost Ridge Trail\s+·\s+Storm/)).toBeVisible({
    timeout: 18_000,
  });
}

const actor = (page: Page) =>
  page.evaluate(() => {
    const sprite = Reflect.get(window, "ridgeThrush");
    if (!sprite?.scene) return null;
    const { name, x, y, width, height, texture } = sprite;
    const camera = sprite.scene.cameras.main;
    return {
      name,
      x,
      y,
      width,
      height,
      key: texture.key,
      inFrame: camera.worldView.contains(x, y) && sprite.willRender(camera),
      interactive: Boolean(sprite.body || sprite.input),
    };
  });

test("The Cairncollar Thrush looks up and pecks at the snow on Frost Ridge", async ({
  page,
}, info) => {
  test.setTimeout(100_000);
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await visitRidge(page, 40, "clear");
  await expect.poll(() => actor(page), { timeout: 18_000 }).toMatchObject({
    name: "Cairncollar Thrush",
    x: 3080,
    y: 350,
    width: 17,
    height: 11,
    inFrame: true,
    interactive: false,
  });
  for (const key of [watch, peck]) {
    // Each peck lasts 480 ms. Check and capture the same rendered frame.
    const frame = await page.evaluate((target) => {
      const sprite = Reflect.get(window, "ridgeThrush");
      const { game, cameras } = sprite.scene;
      return new Promise<string>((resolve, reject) => {
        const cleanup = () => {
          clearTimeout(timeout);
          game.events.off("postrender", sample);
        };
        const sample = () => {
          const camera = cameras.main;
          if (
            sprite.texture.key !== target ||
            !camera.worldView.contains(sprite.x, sprite.y) ||
            !sprite.willRender(camera)
          ) return;
          cleanup();
          resolve(game.canvas.toDataURL("image/png"));
        };
        const timeout = setTimeout(() => {
          cleanup();
          reject(new Error(`No visible ${target} frame within 15 seconds`));
        }, 15_000);
        game.events.on("postrender", sample);
      });
    }, key);
    await writeFile(
      info.outputPath(key.split(":")[1] + ".png"),
      Buffer.from(frame.split(",")[1], "base64"),
    );
  }
  await button(page, "Pause").click();
  await button(page, "Save progress").click();
  await expect(page.getByText("Progress saved.", { exact: true })).toBeVisible();
  const saved = await page.evaluate(() =>
    localStorage.getItem("emberwood-torch:run:v1"),
  );
  expect(JSON.parse(saved!).state.elapsedSec).toBeGreaterThan(40);
  expect(saved).not.toMatch(/cairncollar|thrush/i);
  await button(page, "Return to title").click();
  await expect.poll(() => actor(page)).toBeNull();
  await launchAdventure(page);
  await page.locator('[data-ocid="title.eternal_button"]').click();
  await expect(button(page, "Start fighting")).toBeVisible();
  expect(await actor(page)).toBeNull();
});

test("Light snow retains a static thrush in reduced motion", async ({
  page,
}) => {
  test.setTimeout(95_000);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await visitRidge(page, 40, "light_snow");
  await expect.poll(() => actor(page), { timeout: 18_000 }).toMatchObject({
    inFrame: true,
    key: watch,
  });
  const poses = await page.evaluate(async () => {
    const sprite = Reflect.get(window, "ridgeThrush");
    const events = sprite.scene.events;
    const seen = new Set<string>();
    const record = () => seen.add(sprite.texture.key);
    events.on("postupdate", record);
    try {
      await new Promise((resolve) => setTimeout(resolve, 5300));
    } finally {
      events.off("postupdate", record);
    }
    return [...seen];
  });
  expect(poses).toEqual([watch]);
});

for (const { elapsed, weather } of [
  { elapsed: 320, weather: "clear" },
  { elapsed: 45, weather: "blizzard" },
]) {
  test(`Thrush stays out of sight at ${elapsed}s in ${weather}`, async ({
    page,
  }) => {
    test.setTimeout(95_000);
    await visitRidge(page, elapsed, weather);
    await expect.poll(() => actor(page), { timeout: 18_000 }).toMatchObject({
      inFrame: false,
    });
  });
}
