import { launchAdventure } from "./launch";
import type { Page } from "@playwright/test";
import { button, restore } from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";

const watch = "reedbank-muskrat:watch";
const forage = "reedbank-muskrat:forage";
const actorKey = "reedbankMuskratProbe";

async function visitBrook(page: Page, elapsed: number, weather: string) {
  await restore(
    page,
    {
      elapsed,
      weather,
      camp: 3,
      hero: { x: 1048, y: 934, light: 100, invulnerableSec: 30 },
    },
    false,
  );
  await page.evaluate(
    ({ watch, actorKey }) => {
      const factory = Reflect.get(window, "Phaser").GameObjects
        .GameObjectFactory.prototype;
      const image = factory.image;
      factory.image = function (...args: unknown[]) {
        const sprite = image.apply(this, args);
        if (args[2] === watch) Reflect.set(window, actorKey, sprite);
        return sprite;
      };
    },
    { watch, actorKey },
  );
  await button(page, "Continue Game").click();
  await expect(page.getByText(/Frozen Brook Logging Camp\s+·/)).toBeVisible({
    timeout: 22_000,
  });
}

function actor(page: Page) {
  return page.evaluate((actorKey) => {
    const sprite = Reflect.get(window, actorKey);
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
      interacting: Boolean(sprite.body || sprite.input),
    };
  }, actorKey);
}

test("Reedbank Muskrat forages by the ice and stays out of the Adventure save", async ({
  page,
}, info) => {
  test.setTimeout(105_000);
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await visitBrook(page, 33, "clear");
  await expect
    .poll(() => actor(page), { timeout: 12_000 })
    .toMatchObject({
      name: "Reedbank Muskrat",
      x: 1080,
      y: 970,
      width: 18,
      height: 10,
      inFrame: true,
      interacting: false,
    });
  await expect.poll(async () => (await actor(page))?.key).toBe(watch);
  const path = info.outputPath("reedbank-muskrat.png");
  await page.locator("canvas").first().screenshot({ path });
  await info.attach("Reedbank Muskrat on the bog bank", {
    path,
    contentType: "image/png",
  });
  await expect
    .poll(async () => (await actor(page))?.key, { timeout: 12_000 })
    .toBe(forage);
  await button(page, "Pause").click();
  await button(page, "Save progress").click();
  const readSave = () =>
    page.evaluate(() => localStorage.getItem("emberwood-torch:run:v1"));
  await expect
    .poll(async () => JSON.parse((await readSave())!).state.elapsedSec)
    .toBeGreaterThan(33);
  expect(await readSave()).not.toMatch(/muskrat/i);

  await button(page, "Return to title").click();
  await expect.poll(() => actor(page)).toBeNull();
  await launchAdventure(page);
  await page.locator('[data-ocid="title.eternal_button"]').click();
  await button(page, "Start fighting").click();
  await expect(button(page, "Pause")).toBeVisible({ timeout: 20_000 });
  expect(await actor(page)).toBeNull();
});

test("Reduced motion keeps the muskrat still in light snowfall", async ({
  page,
}) => {
  test.setTimeout(100_000);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await visitBrook(page, 34, "light_snow");
  await expect
    .poll(() => actor(page))
    .toMatchObject({ inFrame: true, key: watch });
  const poses = await page.evaluate(async (actorKey) => {
    const sprite = Reflect.get(window, actorKey);
    const events = sprite.scene.events;
    const seen = new Set<string>();
    const record = () => seen.add(sprite.texture.key);
    events.on("postupdate", record);
    try {
      await new Promise((resolve) => setTimeout(resolve, 5500));
    } finally {
      events.off("postupdate", record);
    }
    return [...seen];
  }, actorKey);
  expect(poses).toEqual([watch]);
});

for (const [elapsed, weather] of [
  [322, "clear"],
  [34, "blizzard"],
] as const) {
  test(`Reedbank Muskrat shelters at ${elapsed}s in ${weather}`, async ({
    page,
  }) => {
    test.setTimeout(95_000);
    await visitBrook(page, elapsed, weather);
    await expect.poll(() => actor(page)).toMatchObject({ inFrame: false });
  });
}
