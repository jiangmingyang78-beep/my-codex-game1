import { launchAdventure } from "./launch";
import type { Page } from "@playwright/test";
import { button, restore } from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";

const watch = "slatehorn-chamois:watch";
const nose = "slatehorn-chamois:nose";

async function visitRidge(page: Page, elapsed: number, weather: string) {
  await restore(page, {
    elapsed,
    weather,
    camp: 3,
    hero: { x: 2944, y: 382, light: 90, invulnerableSec: 30 },
  }, false);
  await page.evaluate((texture) => {
    const factory = Reflect.get(window, "Phaser").GameObjects.GameObjectFactory
      .prototype;
    const add = factory.image;
    factory.image = function (...args: unknown[]) {
      const sprite = add.apply(this, args);
      if (args[2] === texture) Reflect.set(window, "ridgeChamois", sprite);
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
    const sprite = Reflect.get(window, "ridgeChamois");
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

test("The Slatehorn Chamois watches and noses the snow on Frost Ridge", async ({
  page,
}, info) => {
  test.setTimeout(100_000);
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await visitRidge(page, 40, "clear");
  await expect.poll(() => actor(page), { timeout: 18_000 }).toMatchObject({
    name: "Slatehorn Chamois",
    x: 2968,
    y: 350,
    width: 19,
    height: 14,
    inFrame: true,
    interactive: false,
  });
  for (const key of [watch, nose]) {
    await expect.poll(async () => (await actor(page))?.key, {
      timeout: 15_000,
    }).toBe(key);
    await page.locator("canvas").first().screenshot({
      path: info.outputPath(key.split(":")[1] + ".png"),
    });
  }
  await button(page, "Pause").click();
  await button(page, "Save progress").click();
  await expect(page.getByText("Progress saved.", { exact: true })).toBeVisible();
  const saved = await page.evaluate(() =>
    localStorage.getItem("emberwood-torch:run:v1"),
  );
  expect(JSON.parse(saved!).state.elapsedSec).toBeGreaterThan(40);
  expect(saved).not.toMatch(/slatehorn|chamois/i);
  await button(page, "Return to title").click();
  await expect.poll(() => actor(page)).toBeNull();
  await launchAdventure(page);
  await page.locator('[data-ocid="title.eternal_button"]').click();
  await expect(button(page, "Start fighting")).toBeVisible();
  expect(await actor(page)).toBeNull();
});

test("Light snow retains a static chamois in reduced motion", async ({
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
    const sprite = Reflect.get(window, "ridgeChamois");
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
  test(`Chamois stays out of sight at ${elapsed}s in ${weather}`, async ({
    page,
  }) => {
    test.setTimeout(95_000);
    await visitRidge(page, elapsed, weather);
    await expect.poll(() => actor(page), { timeout: 18_000 }).toMatchObject({
      inFrame: false,
    });
  });
}
