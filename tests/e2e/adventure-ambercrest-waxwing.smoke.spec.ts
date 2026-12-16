import { launchAdventure } from "./launch";
import type { Page } from "@playwright/test";
import {
  type AdventureSceneImage,

  button,
  restore,
} from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";

const watch = "ambercrest-waxwing:watch";
const peck = "ambercrest-waxwing:peck";
const berry = "camp_edge_berry_4";

async function visitFireside(page: Page, elapsed: number, weather: string) {
  await restore(
    page,
    {
      elapsed,
      weather,
      camp: 1,
      hero: { x: 120, y: 246, light: 100, invulnerableSec: 20 },
      inventory: { berry: 0 },
    },
    false,
  );
  await page.evaluate((key) => {
    const factory = Reflect.get(window, "Phaser").GameObjects.GameObjectFactory
      .prototype;
    const original = factory.image;
    factory.image = function (...args: unknown[]) {
      const sprite = original.apply(this, args);
      if (args[2] === key) Reflect.set(window, "ambercrestActor", sprite);
      return sprite;
    };
  }, watch);
  await button(page, "Continue Game").click();
  await expect(page.getByText(/Fireside Woods\s+·\s+Storm/)).toBeVisible({
    timeout: 18_000,
  });
}

const readActor = (page: Page) =>
  page.evaluate(() => {
    const sprite = Reflect.get(window, "ambercrestActor");
    if (!sprite?.scene) return null;
    const { x, y, width, height, texture, name } = sprite;
    const camera = sprite.scene.cameras.main;
    return {
      name,
      x,
      y,
      width,
      height,
      texture: texture.key,
      onScreen: camera.worldView.contains(x, y) && sprite.willRender(camera),
      interactive: Boolean(sprite.body || sprite.input),
    };
  });

// Peck lasts 0.7 s every 3 s. Observe actual frames after motion resumes.
async function expectPeck(page: Page) {
  const observed = await page.evaluate(async (target) => {
    const sprite = Reflect.get(window, "ambercrestActor") as AdventureSceneImage;
    const events = sprite.scene.events;
    return new Promise<string | null>((resolve) => {
      const finish = (pose: string | null) => {
        clearTimeout(timeout);
        events.off("postupdate", sample);
        resolve(pose);
      };
      const sample = () => {
        if (sprite.visible && sprite.texture.key === target) finish(target);
      };
      const timeout = setTimeout(() => finish(null), 10_000);
      events.on("postupdate", sample);
    });
  }, peck);
  expect(observed).toBe(peck);
}

function readSave(page: Page) {
  return page.evaluate(() => {
    const raw = localStorage.getItem("emberwood-torch:run:v1");
    return raw ? JSON.parse(raw).state : null;
  });
}

test("Ambercrest visits the berry patch without consuming its real harvest", async ({
  page,
}, info) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await visitFireside(page, 60, "clear");
  await expect
    .poll(() => readActor(page), { timeout: 12_000 })
    .toMatchObject({
      name: "Ambercrest Waxwing",
      x: 120,
      y: 204,
      width: 13,
      height: 9,
      onScreen: true,
      interactive: false,
    });
  const currentTexture = async () => (await readActor(page))?.texture;
  await expectPeck(page);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect.poll(currentTexture).toBe(watch);
  const reducedPoses = await page.evaluate(async () => {
    const sprite = Reflect.get(window, "ambercrestActor");
    const seen = new Set<string>();
    const track = () => seen.add(sprite.texture.key as string);
    const events = sprite.scene.events;
    events.on("postupdate", track);
    try {
      await new Promise((resolve) => setTimeout(resolve, 3400));
    } finally {
      events.off("postupdate", track);
    }
    return [...seen];
  });
  expect(reducedPoses).toEqual([watch]);
  await page
    .locator("canvas")
    .first()
    .screenshot({ path: info.outputPath("ambercrest-fireside.png") });
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await expectPeck(page);

  // The normal gather action owns the berry transaction. The bird only reads it.
  const gather = page.getByRole("button", { name: /Collect Red Berries/i });
  await page.keyboard.down("ArrowUp");
  try {
    await expect(gather).toBeVisible({ timeout: 6000 });
  } finally {
    await page.keyboard.up("ArrowUp");
  }
  await gather.click();
  await expect.poll(() => readActor(page)).toMatchObject({ onScreen: false });
  await button(page, "Pause").click();
  await button(page, "Save progress").click();
  await expect
    .poll(async () => (await readSave(page))?.changesByObjectId?.[berry])
    .toMatchObject({ gathered: true });
  const saved = await readSave(page);
  expect(saved.inventory.berry).toBe(1);
  expect(JSON.stringify(saved)).not.toMatch(/ambercrest|waxwing/i);
  await button(page, "Return to title").click();
  await expect.poll(() => readActor(page)).toBeNull();

  await launchAdventure(page);
  await button(page, "Continue Game").click();
  await expect.poll(() => readActor(page)).toMatchObject({ onScreen: false });
  await button(page, "Pause").click();
  await button(page, "Return to title").click();
  await expect.poll(() => readActor(page)).toBeNull();
  await launchAdventure(page);
  await page.locator('[data-ocid="title.eternal_button"]').click();
  await button(page, "Start fighting").click();
  await expect(button(page, "Pause")).toBeVisible();
  expect(await readActor(page)).toBeNull();
});

for (const { elapsed, weather, visible } of [
  { elapsed: 60, weather: "light_snow", visible: true },
  { elapsed: 320, weather: "clear", visible: false },
  { elapsed: 60, weather: "blizzard", visible: false },
]) {
  test(`Ambercrest in ${weather} at ${elapsed}s is ${visible ? "perched" : "sheltered"}`, async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await visitFireside(page, elapsed, weather);
    await expect
      .poll(() => readActor(page))
      .toMatchObject({
        x: 120,
        y: 204,
        onScreen: visible,
        texture: watch,
      });
  });
}
